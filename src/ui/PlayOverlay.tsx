import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { getSmallvilleTemplate } from '../../packages/core/src/protocol/smallvilleCatalog';
import { artifactTitle } from '../app/artifactCopy';
import { actorDisplayName } from '../app/actorCopy';
import { itemName } from '../app/itemCopy';
import { useTown } from '../app/context';
import { interact } from '../app/interact';
import { cancelReviveHold, getReviveHoldProgress, startReviveHold, subscribeReviveHold } from '../app/reviveHold';
import { stageOf, STAGE_LABEL } from '../state/decay';
import { actors } from '../state/actors';
import { useTownStore } from '../state/useTownStore';
import { interactKeyAction, keyLabel } from '../state/keymap';
import { masonryHintOf, type MasonryHint } from '../state/masonryHint';
import { DAMAGE_COOLDOWN_MS } from '../../packages/core/src/protocol/physics';
import { PREFABS } from '../types/world';
import { regionName } from '../world/biomes';
import { ITEM_VISUALS } from '../world/itemCatalog';
import { CROP_CONFIGS, evaluateCropStage } from '../../packages/core/src/protocol/farming';
import { ANIMAL_SPECS, isFavoriteFood, yieldReady } from '../../packages/core/src/protocol/ecology';
import { heldItemIdOf } from '../../packages/core/src/protocol/items';
import { isMcCameraMode, isTouchDevice } from '../state/cameraMode';
import { isAnyHudPanelOpen, isArtifactStageInputElement } from '../world/directActions';
import { pointer } from '../world/pointer';
import { VOXEL_PALETTE } from '../world/voxel';
import { lang, t } from '../i18n';

const RING_CIRCUMFERENCE = 2 * Math.PI * 13;

const masonryHintText = (hint: MasonryHint): string => {
  switch (hint) {
    case 'locked':
      return t('{0}拆 · {1}搭 · {2}吸管 · {3}换材质', keyLabel('pointerPrimary'), keyLabel('pointerSecondary'), keyLabel('pointerMiddle'), keyLabel('wheel'));
    case 'needsLock':
      return t('点击画面锁定准星 · 按 {0} 切换视角', keyLabel('cycleView'));
    case 'drag':
      return t('{0}搭，拖动连搭 · {1}吸管 · 材质在工具栏换', keyLabel('pointerPrimary'), keyLabel('pointerMiddle'));
    case 'dragErase':
      return t('按住{0}拆 · {1}吸管 · 材质在工具栏换', keyLabel('pointerPrimary'), keyLabel('pointerMiddle'));
    case 'touch':
      return t('点按搭，拖动连搭 · 材质在工具栏换');
    case 'touchErase':
      return t('按住拆 · 材质在工具栏换');
  }
};

/** Centered Minecraft-style reticle for `3D` and `1P` camera modes with live target hint and lock pill. */
export const Crosshair = () => {
  const isLocked = useTownStore((s) => s.isLocked);
  const cameraMode = useTownStore((s) => s.cameraMode);
  const isMasonry = useTownStore((s) => s.isBuilding && s.buildPrefab === 'voxel' && !s.buildCatalogId && !s.buildMicroSpec);
  const isBuilding = useTownStore((s) => s.isBuilding);
  const controls = useTownStore((s) => s.controls);
  const isErasing = useTownStore((s) => s.buildMaterial === 0 && s.buildBrush !== 'tag');
  const isPanelOpen = useTownStore(isAnyHudPanelOpen);
  const [isInputFocused, setInputFocused] = useState(false);
  const ringRef = useRef<SVGCircleElement>(null);
  const cooldownRef = useRef<SVGCircleElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [targetHint, setTargetHint] = useState('');
  const [targetMuted, setTargetMuted] = useState(false);

  useEffect(() => {
    const syncFocus = () => setInputFocused(isArtifactStageInputElement(document.activeElement));
    document.addEventListener('focusin', syncFocus);
    document.addEventListener('focusout', syncFocus);
    syncFocus();
    return () => {
      document.removeEventListener('focusin', syncFocus);
      document.removeEventListener('focusout', syncFocus);
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    let lastHint = '';
    let lastMuted = false;
    let lastCooldown = 0;
    const sync = () => {
      const cooldownRemaining = Math.max(0, pointer.cooldownUntil - Date.now());
      if (wrapRef.current) {
        wrapRef.current.dataset.target = pointer.isInteractable ? '1' : '0';
        wrapRef.current.dataset.mining = pointer.mineProgress > 0.01 ? '1' : '0';
        wrapRef.current.dataset.cooldown = cooldownRemaining > 0 ? '1' : '0';
      }
      if (ringRef.current) {
        ringRef.current.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - Math.min(1, pointer.mineProgress)));
      }
      // P1-8：连击冷却不再刷 toast，改为准星上的冷却圈从满到空地退去。
      if (cooldownRef.current) {
        const progress = Math.min(1, cooldownRemaining / DAMAGE_COOLDOWN_MS);
        cooldownRef.current.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - progress));
      }
      if (cooldownRemaining !== lastCooldown) {
        lastCooldown = cooldownRemaining;
        if (wrapRef.current) wrapRef.current.dataset.cooldown = cooldownRemaining > 0 ? '1' : '0';
      }
      if (pointer.crosshairHint !== lastHint || pointer.crosshairHintMuted !== lastMuted) {
        lastHint = pointer.crosshairHint;
        lastMuted = pointer.crosshairHintMuted;
        setTargetHint(lastHint);
        setTargetMuted(lastMuted);
      }
      raf = requestAnimationFrame(sync);
    };
    raf = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(raf);
  }, []);

  if (isPanelOpen || isInputFocused) return null;

  if (cameraMode === 'overview') {
    const touch = isTouchDevice();
    const overviewPill = isLocked
      ? t('鼠标转动视角 · {0} 飞行 · {1} 上升 · {2} 下降 · {3} 返回 2.5D', keyLabel('move'), keyLabel('jump'), keyLabel('sprint'), keyLabel('cycleView'))
      : touch
        ? t('拖动旋转视角 · 按 {0} 切换视角', keyLabel('cycleView'))
        : t('点击画面锁定飞行视角 · {0} 返回 2.5D', keyLabel('cycleView'));
    return (
      <p className="lock-hint">
        <span>{overviewPill}</span>
      </p>
    );
  }
  if (!isMcCameraMode(cameraMode)) return null;
  const touch = isTouchDevice();
  const statusPill = isMasonry
    ? masonryHintText(masonryHintOf({ isLocked, isTouch: touch, controls, isErasing }))
    : isBuilding && !isLocked
      ? ''
    : isBuilding
      ? t('{0}摆放 · {1} 旋转', keyLabel('pointerSecondary'), keyLabel('rotateBuild'))
      : isLocked
        ? t('{0} 敲击/采集 · {1} 互动/使用 · {2} 松开鼠标', keyLabel('pointerPrimary'), keyLabel('pointerSecondary'), keyLabel('cancel'))
        : touch
          ? t('拖动旋转视角 · 按 {0} 切换视角', keyLabel('cycleView'))
          : t('点击画面锁定准星 · 按 {0} 切换视角', keyLabel('cycleView'));

  return (
    <>
      <div ref={wrapRef} className="reticle" data-target="0" data-mining="0" data-cooldown="0" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="32" height="32">
          <circle className="reticle-cooldown" cx="16" cy="16" r="13" fill="none" strokeWidth="2.4"
            strokeDasharray={RING_CIRCUMFERENCE} strokeDashoffset={RING_CIRCUMFERENCE} ref={cooldownRef} />
          <circle className="reticle-ring" cx="16" cy="16" r="13" fill="none" strokeWidth="2.4"
            strokeDasharray={RING_CIRCUMFERENCE} strokeDashoffset={RING_CIRCUMFERENCE} ref={ringRef} />
          <circle className="reticle-dot" cx="16" cy="16" r="2.2" />
        </svg>
        <i className="reticle-cross" />
      </div>
      {targetHint && <p className={targetMuted ? 'crosshair-hint muted' : 'crosshair-hint'} role="status">{targetHint}</p>}
      {statusPill && (
        <p className="lock-hint">
          <span>{statusPill}</span>
        </p>
      )}
    </>
  );
};

/** Material hotbar shown when pointer-locked in plot-build mode. */
export const Hotbar = () => {
  const isShown = useTownStore((s) => s.isLocked && s.isBuilding && s.buildPrefab === 'voxel' && !s.buildCatalogId && !s.buildMicroSpec);
  const material = useTownStore((s) => s.buildMaterial);
  const blocks = useTownStore((s) => s.blocks);
  if (!isShown) return null;
  return (
    <div className="hotbar card" aria-label={t('材质')}>
      {VOXEL_PALETTE.slice(1).map((spec, i) => (
        <span key={spec.name} className={material === i + 1 ? 'slot active' : 'slot'} style={{ background: spec.color }} title={spec.name}>{i < 9 && <small>{i + 1}</small>}</span>
      ))}
      <b>{blocks}</b>
    </div>
  );
};

const REGION_MS = 3_600;
export const RegionTitle = () => {
  const name = useTownStore((s) => regionName(s.chunk));
  const [shown, setShown] = useState('');
  useEffect(() => {
    setShown(name);
    const timer = setTimeout(() => setShown(''), REGION_MS);
    return () => clearTimeout(timer);
  }, [name]);
  return shown ? <p key={shown} className="region-title" role="status">{shown}</p> : null;
};

const NEARBY_LABEL = {
  bulletin: t('看公告板'),
  library: t('进图书馆'),
  portal: t('用传送门'),
  gate: t('穿过传送门'),
  landmark: t('看看里面'),
  bell: t('敲响钟楼'),
  turing: t('玩图灵摊位'),
  notebox: t('玩音符盒'),
  seat: t('坐下'),
  sign: t('改写告示牌'),
} as const;

export const useNearbyPrompt = () => {
  const town = useTown();
  const [isSeated, setIsSeated] = useState(() => town.body.isSeated());
  useEffect(() => {
    const id = window.setInterval(() => {
      const next = town.body.isSeated();
      setIsSeated((prev) => (prev === next ? prev : next));
    }, 120);
    return () => window.clearInterval(id);
  }, [town]);
  const nearby = useTownStore((s) => s.nearby);
  const nearbyId = useTownStore((s) => s.nearbyId);
  const ruin = useTownStore((s) => (s.nearby === 'ruin' ? s.props.find((p) => p.id === s.nearbyId) : undefined));
  const artifact = useTownStore((s) => (s.nearby === 'artifact' ? s.artifacts.find((a) => a.artifactId === s.nearbyId) : undefined));
  const groundItem = useTownStore((s) => (s.nearby === 'pickup' ? s.groundItems.find((g) => g.id === s.nearbyId) : undefined));
  const container = useTownStore((s) => (s.nearby === 'container' ? s.containers.find((c) => c.id === s.nearbyId) : undefined));
  const inv = useTownStore((s) => s.inventory);

  const relic = useTownStore((s) => (s.nearby === 'relic' ? s.relics.find((r) => r.id === s.nearbyId) : undefined));
  if (isSeated) {
    return { icon: '🧍', shortLabel: t('起身'), text: t('起身') };
  }
  if (!nearby) return null;
  if (nearby === 'ruin') {
    if (!ruin) return null;
    const stage = stageOf(ruin);
    return {
      icon: '✨',
      shortLabel: stage === 'forgotten' ? t('复原') : t('铭记'),
      text: `${stage === 'forgotten' ? t('考古复原') : t('铭记')}${t('：')}${ruin.label || PREFABS[ruin.prefabId].name}${stage === 'phantom' ? t('，正在从集体记忆中淡出') : t('（{0}）', STAGE_LABEL[stage])}`,
    };
  }
  if (nearby === 'revive') {
    const who = actorDisplayName(nearbyId ? actors.get(nearbyId)?.name ?? t('有人') : t('有人'));
    return { icon: '✚', shortLabel: t('救助'), text: t('救助 {0}（绷带或熟食）', who) };
  }
  if (nearby === 'haul') {
    const hauled = useTownStore.getState().artifacts.find((a) => a.artifactId === nearbyId);
    return { icon: '🤝', shortLabel: t('搭把手'), text: t('搭把手合搬「{0}」', hauled ? artifactTitle(hauled) : t('物件')) };
  }
  if (nearby === 'artifact') {
    if (!artifact) return null;
    if (artifact.station?.kind === 'gramophone' || artifact.catalogId === 'gramophone') {
      const loaded = artifact.station?.kind === 'gramophone' ? artifact.station.gramophone.disc : null;
      const held = inv.slots[inv.heldSlot];
      const heldDisc = held?.kind === 'item' && held.itemId === 'disc_relic' && held.relic?.kind === 'midi' ? held.relic : null;
      if (!loaded && heldDisc) {
        return { icon: '💿', shortLabel: t('放唱片'), text: t('放上唱片「{0}」', heldDisc.title) };
      }
      if (loaded && heldDisc && heldDisc.id !== loaded.id) {
        return { icon: '🔄', shortLabel: t('换唱片'), text: t('换上唱片「{0}」', heldDisc.title) };
      }
      if (loaded) {
        return { icon: '⏏', shortLabel: t('弹唱片'), text: t('弹出唱片「{0}」', loaded.title) };
      }
      return { icon: '📻', shortLabel: t('留声机'), text: t('留声机（手持黑胶唱片按 {0} 播放）', keyLabel(interactKeyAction(useTownStore.getState().cameraMode))) };
    }
    if (artifact.station?.kind === 'lectern' || artifact.catalogId === 'lectern') {
      return { icon: '📖', shortLabel: t('讲台'), text: t('打开讲台') };
    }
    if (artifact.station?.kind === 'bookshelf' || artifact.catalogId === 'bookshelf') {
      return { icon: '📚', shortLabel: t('书架'), text: t('打开书架') };
    }
    if (artifact.station?.kind === 'archive_desk' || artifact.catalogId === 'archive_desk') {
      return { icon: '📚', shortLabel: t('归档'), text: t('打开档案桌') };
    }
    if (artifact.relic) {
      const r = artifact.relic;
      if (r.kind === 'midi') return { icon: '💿', shortLabel: t('查看'), text: t('查看 “{0}”', r.title) };
      if (r.kind === 'pointer') return { icon: '💾', shortLabel: t('查看'), text: t('查看 “{0}”', r.title) };
      return { icon: '📖', shortLabel: t('阅读'), text: t('阅读 “{0}”', r.title) };
    }
    const tpl = getSmallvilleTemplate(artifact.catalogId);
    const firstQa = tpl?.quickActions[0];
    const actionLabel = firstQa ? (lang === 'en' ? firstQa.labelEn : firstQa.labelZh) : t('动手');
    const title = artifactTitle(artifact);
    const emoji = tpl?.activityKind === 'brew' ? '☕' : tpl?.activityKind === 'cook' ? '🍲' : tpl?.activityKind === 'music' ? '🎹' : tpl?.activityKind === 'paint' ? '🎨' : tpl?.activityKind === 'speak' ? '🎙' : tpl?.activityKind === 'garden' ? '🌿' : '✦';
    const detail = `${tpl ? actionLabel : t('使用')} · ${title}`;
    return {
      icon: emoji,
      shortLabel: tpl ? actionLabel : t('互动'),
      text: detail.length > 36 ? `${detail.slice(0, 35)}…` : detail,
    };
  }
  if (nearby === 'pickup') {
    if (!groundItem) return null;
    const label = groundItem.slot.kind === 'item'
      ? `${itemName(groundItem.slot.itemId)} ×${groundItem.slot.qty}`
      : groundItem.slot.name;
    return { icon: '✋', shortLabel: t('拾取'), text: t('拾取 {0}', label) };
  }
  if (nearby === 'gather') {
    const label = nearbyId && nearbyId in ITEM_VISUALS ? itemName(nearbyId) : t('资源');
    return { icon: '⛏', shortLabel: t('采集'), text: t('采集 {0}', label) };
  }
  if (nearby === 'crop') {
    const plot = useTownStore.getState().crops.find((c) => c.id === nearbyId);
    if (!plot) return null;
    const view = evaluateCropStage(plot, Date.now());
    const name = lang === 'en' ? CROP_CONFIGS[plot.cropType].labelEn : CROP_CONFIGS[plot.cropType].labelZh;
    if (view.isRipe) return { icon: '🌾', shortLabel: t('收获'), text: t('收获{0}', name) };
    return { icon: '💧', shortLabel: t('浇水'), text: t('浇水 {0}（{1}%）', name, Math.round(view.progress01 * 100)) };
  }
  if (nearby === 'animal') {
    const animal = useTownStore.getState().animals.find((a) => a.id === nearbyId);
    if (!animal) return null;
    const spec = ANIMAL_SPECS[animal.species];
    const name = lang === 'en' ? spec.labelEn : spec.labelZh;
    const held = heldItemIdOf(useTownStore.getState().inventory);
    if (held && isFavoriteFood(animal.species, held)) return { icon: '❤', shortLabel: t('喂食'), text: t('喂{0}（繁殖）', name) };
    if (yieldReady(animal, Date.now()) && animal.species === 'sheep') return { icon: '☁', shortLabel: t('剪毛'), text: t('剪羊毛') };
    if (yieldReady(animal, Date.now()) && animal.species === 'chicken') return { icon: '🥚', shortLabel: t('捡蛋'), text: t('捡鸡蛋') };
    return { icon: '🐾', shortLabel: name, text: t('{0}攻击 · 手持爱吃的食物可喂', keyLabel(isMcCameraMode(useTownStore.getState().cameraMode) ? 'pointerPrimary' : 'attack')) };
  }
  if (nearby === 'plant') {
    return { icon: '🌱', shortLabel: t('播种'), text: t('播种') };
  }
  if (nearby === 'archive_desk') {
    return { icon: '📚', shortLabel: t('归档'), text: t('打开档案桌') };
  }
  if (nearby === 'relic') {
    if (!relic) return null;
    if (relic.kind === 'midi') return { icon: '📼', shortLabel: t('播放'), text: t('播放 “{0}”', relic.title) };
    if (relic.kind === 'pointer') return { icon: '💾', shortLabel: t('查看'), text: t('查看 “{0}”', relic.title) };
    return { icon: '📖', shortLabel: t('阅读'), text: t('阅读 “{0}”', relic.title) };
  }
  if (nearby === 'container') {
    const name = container?.kind === 'lockbox' ? t('铁锁箱') : t('木箱');
    return { icon: '📦', shortLabel: t('打开'), text: t('打开{0}', name) };
  }
  const label = NEARBY_LABEL[nearby as keyof typeof NEARBY_LABEL];
  if (!label) return null;
  const icon = nearby === 'seat' ? '🪑' : nearby === 'bell' ? '🔔' : nearby === 'bulletin' ? '📋' : nearby === 'library' ? '📚' : '✦';
  return { icon, shortLabel: label, text: label };
};

export const NearbyPrompt = () => {
  const town = useTown();
  const prompt = useNearbyPrompt();
  const nearby = useTownStore((s) => s.nearby);
  const cameraMode = useTownStore((s) => s.cameraMode);
  const isBuilding = useTownStore((s) => s.isBuilding);
  const [hasCrosshairHint, setHasCrosshairHint] = useState(false);
  const hold = useSyncExternalStore(subscribeReviveHold, getReviveHoldProgress, getReviveHoldProgress);
  useEffect(() => {
    if (!isMcCameraMode(cameraMode)) {
      setHasCrosshairHint(false);
      return;
    }
    const id = window.setInterval(() => setHasCrosshairHint(!!pointer.crosshairHint), 120);
    return () => window.clearInterval(id);
  }, [cameraMode]);
  useEffect(() => () => cancelReviveHold(), []);
  if (!prompt || isBuilding || cameraMode === 'overview' || (isMcCameraMode(cameraMode) && (hasCrosshairHint || (!isTouchDevice() && nearby !== 'plant')))) return null;
  return (
    <button
      type="button"
      className={`nearby card${nearby === 'revive' ? ' revive-hold' : ''}`}
      onClick={() => { if (nearby !== 'revive') interact(town); }}
      onPointerDown={() => { if (nearby === 'revive') startReviveHold(town); }}
      onPointerUp={cancelReviveHold}
      onPointerLeave={cancelReviveHold}
      onPointerCancel={cancelReviveHold}
    >
      {nearby === 'revive' && <i className="revive-ring" style={{ ['--p' as string]: hold }} />}
      {cameraMode === '2.5d' ? <kbd>{keyLabel('interact')}</kbd> : <kbd>{keyLabel('pointerSecondary')}</kbd>} <span>{prompt.text}</span>
    </button>
  );
};
