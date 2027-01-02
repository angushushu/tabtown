import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { resourceNodesForChunk } from '../../packages/core/src/protocol/items';
import { useTown } from '../app/context';
import { playEffect } from '../app/sounds';
import { artifactTitle } from '../app/artifactCopy';
import { actorDisplayName } from '../app/actorCopy';
import { t } from '../i18n';
import { actors } from '../state/actors';
import { isMcCameraMode } from '../state/cameraMode';
import { useTownStore } from '../state/useTownStore';
import { CROP_CONFIGS, evaluateCropStage } from '../../packages/core/src/protocol/farming';
import { ANIMAL_SPECS, isFavoriteFood, yieldReady } from '../../packages/core/src/protocol/ecology';
import { heldItemIdOf } from '../../packages/core/src/protocol/items';
import { lang } from '../i18n';
import { clampPitch, createCameraRig, facingOf, THIRD_PERSON_DIST, type Rig, type SolidBox2D } from './controls/cameraRig';
import { attachFreePointer } from './controls/freePointer';
import { attachKeyboard } from './controls/keyboard';
import { attachLockedMouse } from './controls/lockedMouse';
import { createPicker, type Picker } from './controls/picker';
import {
  createZoomMemory,
  getZoomDistance,
  overviewAltitudeToDist,
  overviewDistToAltitude,
  scaleZoomDistance,
  setZoomDistance,
  zoomModeForCamera,
} from './controls/zoomMemory';
import { fixturePanelOf } from './controls/mouseControls';
import { resolveCrosshairTarget, type CrosshairActorInput, type CrosshairTarget, type Ray3 } from './crosshairTarget';
import { clampOverviewAltitude, clampOverviewPitch, formatDirectArtifactHint } from './directActions';
import { pointer } from './pointer';
import { heightAt } from './relief';
import { air } from './atmosphere';
import { cameraObstaclesForBuilding } from './cameraObstacles';

const MARKER_MS = 500;

/** 重建画布（换画质）时保留视角 */
const rig: Rig = { yaw: Math.PI / 4, pitch: 0.6, dist: 31 };

/** P3-9：各视角独立记忆的缩放（2.5D 轨道距离 / 俯瞰高度映射）；3D 固定 4.2m，1P 无缩放。 */
const zoomMemory = createZoomMemory();

const spotLabel = (key: string): string => ({
  bulletin: t('看公告板'), library: t('进图书馆'), bell: t('敲响钟楼'), turing: t('玩图灵摊位'), notebox: t('玩音符盒'),
  gate: t('穿过传送门'), landmark: t('看看里面'), sign: t('改写告示牌'), seat: t('坐下'), ruin: t('铭记'), haul: t('搭把手合搬'),
} as Record<string, string>)[key] ?? t('互动');

const formatCrosshairHint = (target: CrosshairTarget | null, peerId: string): string => {
  if (!target) return '';
  if (target.outOfReach) return t('再走近 {0} 米', (target.reachGapM ?? 0).toFixed(1));
  const st = useTownStore.getState();
  const inv = st.inventory;
  const heldId = heldItemIdOf(inv);
  switch (target.kind) {
    case 'spot':
      return t('右键 {0}', spotLabel(target.key));
    case 'artifact': {
      const fixture = fixturePanelOf(target.artifact);
      if (fixture) return t('右键 {0}', spotLabel(fixture));
      return formatDirectArtifactHint({
        artifact: target.artifact,
        title: artifactTitle(target.artifact),
        inventory: inv,
        activeHauls: st.activeHauls,
        peerId,
      });
    }
    case 'crop': {
      const name = lang === 'en' ? CROP_CONFIGS[target.crop.cropType].labelEn : CROP_CONFIGS[target.crop.cropType].labelZh;
      return evaluateCropStage(target.crop, Date.now()).isRipe ? t('右键 收获{0}', name) : t('右键 浇水{0}', name);
    }
    case 'animal': {
      const name = lang === 'en' ? ANIMAL_SPECS[target.animal.species].labelEn : ANIMAL_SPECS[target.animal.species].labelZh;
      if (heldId && isFavoriteFood(target.animal.species, heldId)) return t('右键 喂食{0} · 左键 攻击', name);
      if (yieldReady(target.animal, Date.now())) return t('右键 收取 · 左键 攻击');
      return t('左键 攻击 {0}', name);
    }
    case 'actor':
      return target.isDowned ? t('右键 救助 {0}', actorDisplayName(target.actor.name)) : t('右键 查看名片 · 左键 攻击');
    case 'container':
      return t('右键 打开容器 · 左键 敲击');
    case 'ground_item':
      return t('右键 拾取');
    case 'node':
      return t('左键 采集');
  }
};

/** P3.1：准星每帧复用的射线与角色输入，消除每帧 actors.map / 临时对象分配 */
const rayScratch: Ray3 = { origin: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 0, z: 0 } };
const actorSlots: CrosshairActorInput[] = [];
const actorInputs: CrosshairActorInput[] = [];
const fillActorInputs = (): CrosshairActorInput[] => {
  actorInputs.length = 0;
  let n = 0;
  for (const a of actors.values()) {
    let slot = actorSlots[n];
    if (!slot) {
      slot = { id: '', name: '', pos: { x: 0, y: 0, z: 0 } };
      actorSlots[n] = slot;
    }
    slot.id = a.id;
    slot.name = a.name;
    slot.pos = a.pos;
    slot.vitalState = a.vitalState;
    slot.hp = a.hp;
    slot.kind = a.kind;
    actorInputs.push(slot);
    n += 1;
  }
  return actorInputs;
};

export const PlayerController = () => {
  const town = useTown();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const canvas = useThree((s) => s.gl.domElement);
  const { update: moveCamera, jolt, resetDistance: resetCameraDistance } = useMemo(() => createCameraRig(town.self), [town]);
  const keyboard = useRef<ReturnType<typeof attachKeyboard> | null>(null);
  const picker = useRef<Picker | null>(null);
  const marker = useRef<THREE.Mesh>(null);
  const markerUntil = useRef(0);
  const wasAirborne = useRef(false);
  const observerPos = useRef(new THREE.Vector3(town.self.pos.x, 28, town.self.pos.z + 28));
  const wasOverview = useRef(false);
  const isoGoal = useRef(new THREE.Vector3());
  const cachedBoxes = useRef<{ at: number; boxes: SolidBox2D[] }>({ at: 0, boxes: [] });
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const centerNdc = useMemo(() => new THREE.Vector2(0, 0), []);

  /**
   * P3-9：滚轮 / 双指 / ± 键共用。按当前视角缩放并写入该视角的记忆：
   * - 2.5D：轨道距离 18..48m；
   * - 俯瞰：rig.dist 只是 observerPos.y / 0.85 的映射，缩放必须同步改实际高度，否则会被帧循环覆盖。
   */
  const zoom = (factor: number) => {
    const mode = zoomModeForCamera(useTownStore.getState().cameraMode);
    if (!mode) return;
    const dist = scaleZoomDistance(zoomMemory, mode, factor);
    rig.dist = dist;
    if (mode === 'overview') {
      const pos = observerPos.current;
      pos.y = clampOverviewAltitude(overviewDistToAltitude(dist), heightAt(pos.x, pos.z));
    }
  };

  useEffect(() => {
    const keys = attachKeyboard(town, zoom);
    keyboard.current = keys;
    return keys.detach;
  }, [town]);

  useEffect(() => {
    const pick = createPicker(canvas, camera, town);
    const mouse = attachLockedMouse({ canvas, town, rig, picker: pick, zoom });
    picker.current = pick;
    const onWalk = (ground: THREE.Vector3) => {
      marker.current?.position.set(ground.x, ground.y + 0.12, ground.z);
      markerUntil.current = performance.now() + MARKER_MS;
    };
    const onOverviewPan = (dx: number, dz: number) => {
      const { yaw } = rig;
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      const fwdX = -Math.sin(yaw);
      const fwdZ = -Math.cos(yaw);
      observerPos.current.x -= (rightX * dx + fwdX * -dz);
      observerPos.current.z -= (rightZ * dx + fwdZ * -dz);
    };
    const detach = attachFreePointer({ canvas, town, rig, picker: pick, mouse, zoom, onWalk, onOverviewPan });
    const unsubscribe = useTownStore.subscribe((s, before) => {
      if (s.cameraMode !== before.cameraMode) {
        if (s.cameraMode === '3d') {
          resetCameraDistance();
          rig.dist = THIRD_PERSON_DIST;
          rig.pitch = clampPitch(0.24, { isFirstPerson: false, isLocked: s.isLocked });
        } else if (s.cameraMode === '1p') {
          rig.pitch = clampPitch(0.0, { isFirstPerson: true, isLocked: s.isLocked });
        } else if (s.cameraMode === '2.5d') {
          rig.dist = getZoomDistance(zoomMemory, '2.5d');
          rig.pitch = 0.6;
        } else if (s.cameraMode === 'overview') {
          rig.dist = getZoomDistance(zoomMemory, 'overview');
          rig.pitch = clampOverviewPitch(0.68);
        }
      }
    });
    return () => {
      detach();
      mouse.detach();
      unsubscribe();
    };
  }, [camera, canvas, town, resetCameraDistance]);

  // 正常帧仍是一帧一步；低帧率大间隔时按 ≤0.1s 切片追加最多 2 步追赶，避免 <10fps 时模拟减速
  const stepSim = (dtRaw: number) => {
    let remaining = Math.min(Math.max(dtRaw, 0), 0.3);
    let steps = 0;
    while (remaining > 1e-4 && steps < 3) {
      const slice = Math.min(remaining, 0.1);
      town.tick(slice);
      remaining -= slice;
      steps += 1;
      if (remaining < 0.016) break;
    }
  };

  useFrame((_, dt) => {
    const { isLocked, isBuilding, cameraMode } = useTownStore.getState();
    const isFp = cameraMode === '1p';
    const isMc = isMcCameraMode(cameraMode);
    const { body, self } = town;
    const { yaw } = rig;
    const { right = 0, forward = 0, isRunning = false, isSpaceHeld = false, isShiftHeld = false } = keyboard.current?.read() ?? {};

    if (cameraMode === 'overview') {
      air.focus.value.w = 0;
      if (!wasOverview.current) {
        wasOverview.current = true;
        const remembered = getZoomDistance(zoomMemory, 'overview');
        observerPos.current.set(
          self.pos.x + Math.sin(yaw) * 28,
          clampOverviewAltitude(overviewDistToAltitude(remembered), heightAt(self.pos.x, self.pos.z)),
          self.pos.z + Math.cos(yaw) * 28,
        );
        rig.dist = remembered;
      }
      const stepDt = Math.min(dt, 0.1);
      const speed = 20 * stepDt;
      const fwdX = -Math.sin(yaw);
      const fwdZ = -Math.cos(yaw);
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      observerPos.current.x += (fwdX * forward + rightX * right) * speed;
      observerPos.current.z += (fwdZ * forward + rightZ * right) * speed;
      const vertical = (isSpaceHeld ? 1 : 0) - (isShiftHeld ? 1 : 0);
      observerPos.current.y = clampOverviewAltitude(
        observerPos.current.y + vertical * 18 * stepDt,
        heightAt(observerPos.current.x, observerPos.current.z),
      );
      // rig.dist 始终是 observerPos.y / 0.85 的映射；升降或滚轮缩放后写回记忆，下次进入俯瞰恢复。
      rig.dist = overviewAltitudeToDist(observerPos.current.y);
      setZoomDistance(zoomMemory, 'overview', rig.dist);
      town.input.x = 0;
      town.input.z = 0;
      stepSim(dt);
      rig.pitch = clampOverviewPitch(rig.pitch);
      const flat = Math.cos(rig.pitch);
      const rise = Math.sin(rig.pitch);
      camera.position.copy(observerPos.current);
      if (Math.abs(camera.fov - 50) > 0.05) {
        camera.fov += (50 - camera.fov) * (1 - Math.exp(-stepDt * 8));
        camera.updateProjectionMatrix();
      }
      camera.lookAt(
        observerPos.current.x + fwdX * flat * 22,
        observerPos.current.y - rise * 22,
        observerPos.current.z + fwdZ * flat * 22,
      );
      pointer.crosshair = null;
      pointer.crosshairHint = '';
      pointer.crosshairHintMuted = false;
      pointer.isInteractable = false;
      if (marker.current) marker.current.visible = false;
      return;
    }

    wasOverview.current = false;

    if (cameraMode === '2.5d') {
      const isoYaw = rig.yaw;
      const isoPitch = THREE.MathUtils.clamp(rig.pitch, 0.48, 0.88);
      const isoDist = getZoomDistance(zoomMemory, '2.5d');
      rig.pitch = isoPitch;
      rig.dist = isoDist;
      town.input.x = right * Math.cos(isoYaw) - forward * Math.sin(isoYaw);
      town.input.z = -right * Math.sin(isoYaw) - forward * Math.cos(isoYaw);
      body.controls.isRunning = isRunning;
      body.controls.facing = null;
      stepSim(dt);
      const targetX = self.pos.x;
      const targetY = self.pos.y + heightAt(self.pos.x, self.pos.z) + 1.1;
      const targetZ = self.pos.z;
      const [sin, cos] = [Math.sin(isoYaw), Math.cos(isoYaw)];
      const [flat, rise] = [Math.cos(isoPitch), Math.sin(isoPitch)];
      const ease = 1 - Math.exp(-Math.min(dt, 0.1) * 7.5);
      camera.position.lerp(isoGoal.current.set(targetX + sin * flat * isoDist, targetY + rise * isoDist, targetZ + cos * flat * isoDist), ease);
      if (Math.abs(camera.fov - 24) > 0.05) {
        camera.fov += (24 - camera.fov) * ease;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(targetX, targetY, targetZ);
      air.focus.value.set(targetX, targetY, targetZ, 1);
      pointer.crosshair = null;
      pointer.crosshairHint = '';
      pointer.crosshairHintMuted = false;
      if (marker.current) marker.current.visible = performance.now() < markerUntil.current;
      return;
    }

    // MC Third-Person (`3d`) or First-Person (`1p`): WASD strictly relative to look yaw
    town.input.x = right * Math.cos(yaw) - forward * Math.sin(yaw);
    town.input.z = -right * Math.sin(yaw) - forward * Math.cos(yaw);
    body.controls.isRunning = isRunning;
    body.controls.facing = isFp || (isLocked && isBuilding) ? facingOf(yaw) : null;
    stepSim(dt);
    if (wasAirborne.current !== body.isAirborne()) {
      wasAirborne.current = !wasAirborne.current;
      playEffect(wasAirborne.current ? 'jump' : 'land');
      if (!wasAirborne.current) jolt.land(body.landingSpeed());
    }

    // Cache solid building OBBs briefly for smooth 3D camera wall-collision pull-in
    let obstacles: SolidBox2D[] = [];
    if (cameraMode === '3d') {
      rig.dist = THIRD_PERSON_DIST;
      const nowMs = performance.now();
      if (nowMs - cachedBoxes.current.at > 150) {
        const list: SolidBox2D[] = [];
        const artMap = new Map(useTownStore.getState().artifacts.map((a) => [a.artifactId, a]));
        for (const item of town.getColliders().items) {
          const art = artMap.get(item.artifactId);
          if (!art?.buildingKind) continue;
          if (item.collider.solid && item.collider.shape === 'obb') {
            list.push(...cameraObstaclesForBuilding(
              art, item.x, item.z, item.collider.rot, item.collider.halfW, item.collider.halfD, item.collider.height,
            ));
          }
        }
        cachedBoxes.current = { at: nowMs, boxes: list };
      }
      obstacles = cachedBoxes.current.boxes;
    }

    moveCamera(camera, rig, { isFirstPerson: isFp, isLocked }, dt, !wasAirborne.current, obstacles);

    if (isMc) {
      picker.current?.aimCenter();
      raycaster.setFromCamera(centerNdc, camera);
      const st = useTownStore.getState();
      const ray = rayScratch;
      ray.origin.x = raycaster.ray.origin.x;
      ray.origin.y = raycaster.ray.origin.y;
      ray.origin.z = raycaster.ray.origin.z;
      ray.direction.x = raycaster.ray.direction.x;
      ray.direction.y = raycaster.ray.direction.y;
      ray.direction.z = raycaster.ray.direction.z;
      const target = resolveCrosshairTarget({
        ray,
        playerPos: self.pos,
        artifacts: st.artifacts,
        actors: fillActorInputs(),
        crops: st.crops,
        animals: st.animals,
        containers: st.containers,
        groundItems: st.groundItems,
        nodes: resourceNodesForChunk(st.chunk),
        heightOf: heightAt,
        selfActorId: self.id,
        spots: town.crosshairSpots(),
        includeOutOfReach: true,
      });
      // P1-6：超距目标只给灰色距离提示，不作为可执行准星目标。
      pointer.crosshair = target && !target.outOfReach ? target : null;
      pointer.crosshairHint = formatCrosshairHint(target, town.peerId);
      pointer.crosshairHintMuted = Boolean(target?.outOfReach);
      pointer.isInteractable = !!pointer.crosshair || !!pointer.plot?.hit.solid;
    }
    if (marker.current) marker.current.visible = false;
  });

  return (
    <mesh ref={marker} rotation-x={-Math.PI / 2} visible={false}>
      <ringGeometry args={[0.3, 0.42, 20]} />
      <meshBasicMaterial color="#fffaf0" transparent opacity={0.85} toneMapped={false} />
    </mesh>
  );
};
