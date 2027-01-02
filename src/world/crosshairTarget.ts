import type { AnimalRecord } from '../../packages/core/src/protocol/ecology';
import type { CropPlotRecord } from '../../packages/core/src/protocol/farming';
import type { GroundItemRecord, PhysicalContainer, ResourceNode } from '../../packages/core/src/protocol/items';
import { resolveArtifactCollider } from '../../packages/core/src/protocol/collision';
import { isArtifactSolid } from '../../packages/core/src/protocol/artifactSolid';
import { resolveArtifactPhysics } from '../../packages/core/src/protocol/physics';
import { REACH } from '../../packages/core/src/protocol/reach';
import { resolveInteractionRadius } from '../../packages/core/src/protocol/traits';
import type { SemanticArtifact } from '../types/protocol';
import { artifactSpatialIndexOf, queryArtifactIndices } from '../state/artifactSpatialIndex';
import { WALL_M, wallSlabs, type RoomKind, type Slab } from './rooms';

/** 复用的候选下标缓冲（同步调用，无重入风险），避免每帧分配数组 */
const artifactCandidates: number[] = [];

export const CROSSHAIR_MAX_REACH_M = 4.5;
export const CROSSHAIR_AIM_ASSIST_M = 0.28;
/** P1-6：超出可及半径但在该范围内仍给出灰色的「再走近 X.X 米」提示。 */
export const CROSSHAIR_OUT_OF_REACH_HINT_M = 2.0;
/** 建筑墙体命中高度（米）。 */
export const BUILDING_WALL_HEIGHT_M = 3.2;

export interface Ray3 {
  origin: { x: number; y: number; z: number };
  direction: { x: number; y: number; z: number };
}

export interface CrosshairActorInput {
  id: string;
  name: string;
  pos: { x: number; y: number; z: number };
  vitalState?: 'healthy' | 'weakened' | 'downed';
  hp?: number;
  kind?: string;
}

/** 没有自己网格判定的可交互点（告示牌、合力之门、屋内座位等），给它一个准星判定球。 */
export interface CrosshairSpot {
  key: 'gate' | 'ruin' | 'sign' | 'landmark' | 'library' | 'haul' | 'seat';
  id: string | null;
  x: number;
  z: number;
  reach: number;
}

interface CrosshairMeta {
  /** 射线打中了但超出可及半径：只用于显示「再走近 X.X 米」，不可执行动作。 */
  outOfReach?: boolean;
  /** 还差多少米（outOfReach 为 true 时有效）。 */
  reachGapM?: number;
}

export type CrosshairTarget = (
  | { kind: 'artifact'; id: string; artifact: SemanticArtifact; dist: number }
  | { kind: 'animal'; id: string; animal: AnimalRecord; dist: number }
  | { kind: 'crop'; id: string; crop: CropPlotRecord; dist: number }
  | { kind: 'actor'; id: string; actor: CrosshairActorInput; isDowned: boolean; dist: number }
  | { kind: 'container'; id: string; container: PhysicalContainer; dist: number }
  | { kind: 'ground_item'; id: string; item: GroundItemRecord; dist: number }
  | { kind: 'node'; id: string; node: ResourceNode; dist: number }
  | { kind: 'spot'; id: string | null; key: CrosshairSpot['key']; pos: { x: number; z: number }; dist: number }
) & CrosshairMeta;

const raySphereHitDist = (
  ray: Ray3,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  maxReach: number,
): number | null => {
  const ocx = cx - ray.origin.x;
  const ocy = cy - ray.origin.y;
  const ocz = cz - ray.origin.z;
  const lenSq = ray.direction.x ** 2 + ray.direction.y ** 2 + ray.direction.z ** 2;
  if (lenSq < 1e-8) return null;
  const invLen = 1 / Math.sqrt(lenSq);
  const dx = ray.direction.x * invLen;
  const dy = ray.direction.y * invLen;
  const dz = ray.direction.z * invLen;
  const proj = ocx * dx + ocy * dy + ocz * dz;
  if (proj < -radius || proj > maxReach + radius) return null;
  const clamped = Math.max(0, proj);
  const px = ray.origin.x + dx * clamped - cx;
  const py = ray.origin.y + dy * clamped - cy;
  const pz = ray.origin.z + dz * clamped - cz;
  const perpSq = px * px + py * py + pz * pz;
  if (perpSq > radius * radius) return null;
  return clamped;
};

/** 射线进入球面的距离（不含辅助瞄准余量）；没有真正穿过球体时返回 null。 */
const raySphereEntryDist = (ray: Ray3, cx: number, cy: number, cz: number, radius: number, maxReach: number): number | null => {
  const closest = raySphereHitDist(ray, cx, cy, cz, radius, maxReach);
  if (closest === null) return null;
  const len = Math.hypot(ray.direction.x, ray.direction.y, ray.direction.z);
  const perpSq = (ray.origin.x + (ray.direction.x / len) * closest - cx) ** 2
    + (ray.origin.y + (ray.direction.y / len) * closest - cy) ** 2
    + (ray.origin.z + (ray.direction.z / len) * closest - cz) ** 2;
  return Math.max(0, closest - Math.sqrt(Math.max(0, radius * radius - perpSq)));
};

/** 射线与物件真实碰撞体的进入距离。碰撞体不是立体（地毯、遗物）时返回 null，由判定球兜底。 */
const rayColliderHit = (ray: Ray3, a: SemanticArtifact, groundY: number, maxReach: number): number | null => {
  const collider = resolveArtifactCollider(a);
  if (!a.pos || !('shape' in collider) || collider.shape === 'multi') return null;
  const halfW = collider.shape === 'obb' ? collider.halfW : collider.radius;
  const halfD = collider.shape === 'obb' ? collider.halfD : collider.radius;
  const rot = collider.shape === 'obb' ? collider.rot : 0;
  return rayWallPanelHit(ray, a.pos.x, groundY + collider.height / 2, a.pos.z, halfW, collider.height / 2, halfD, rot, maxReach);
};

const rayObbHitDist = (
  ray: Ray3,
  cx: number,
  cy: number,
  cz: number,
  hx: number,
  hy: number,
  hz: number,
  rotY: number,
  maxReach: number,
): number | null => {
  const lenSq = ray.direction.x ** 2 + ray.direction.y ** 2 + ray.direction.z ** 2;
  if (lenSq < 1e-8) return null;
  const invLen = 1 / Math.sqrt(lenSq);
  const dx = ray.direction.x * invLen;
  const dy = ray.direction.y * invLen;
  const dz = ray.direction.z * invLen;
  // Transform ray into portal local space (inverse Y rotation)
  const cos = Math.cos(-rotY);
  const sin = Math.sin(-rotY);
  const rx = ray.origin.x - cx;
  const ry = ray.origin.y - cy;
  const rz = ray.origin.z - cz;
  const ox = rx * cos - rz * sin;
  const oy = ry;
  const oz = rx * sin + rz * cos;
  const ldx = dx * cos - dz * sin;
  const ldy = dy;
  const ldz = dx * sin + dz * cos;

  const slabs: ReadonlyArray<[number, number, number]> = [
    [ox, ldx, hx],
    [oy, ldy, hy],
    [oz, ldz, hz],
  ];
  let tMin = -Infinity;
  let tMax = Infinity;
  for (const [o, d, half] of slabs) {
    if (Math.abs(d) < 1e-6) {
      if (o < -half || o > half) return null;
      continue;
    }
    const t1 = (-half - o) / d;
    const t2 = (half - o) / d;
    tMin = Math.max(tMin, Math.min(t1, t2));
    tMax = Math.min(tMax, Math.max(t1, t2));
    if (tMin > tMax) return null;
  }
  const hit = tMin >= 0 ? tMin : tMax >= 0 ? 0 : null;
  if (hit === null || hit > maxReach) return null;
  return hit;
};

/**
 * Ray vs oriented box using Three.js Y-rotation convention
 * (local→world: x' = x·cos + z·sin, z' = -x·sin + z·cos), used for building wall panels.
 */
export const rayWallPanelHit = (
  ray: Ray3,
  cx: number,
  cy: number,
  cz: number,
  hx: number,
  hy: number,
  hz: number,
  rotY: number,
  maxReach: number,
): number | null => {
  const lenSq = ray.direction.x ** 2 + ray.direction.y ** 2 + ray.direction.z ** 2;
  if (lenSq < 1e-8) return null;
  const invLen = 1 / Math.sqrt(lenSq);
  const dx = ray.direction.x * invLen;
  const dy = ray.direction.y * invLen;
  const dz = ray.direction.z * invLen;
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const rx = ray.origin.x - cx;
  const ry = ray.origin.y - cy;
  const rz = ray.origin.z - cz;
  // world → local (inverse of Three.js Y rotation)
  const ox = rx * c - rz * s;
  const oy = ry;
  const oz = rx * s + rz * c;
  const ldx = dx * c - dz * s;
  const ldy = dy;
  const ldz = dx * s + dz * c;

  let tMin = 0;
  let tMax = maxReach;
  const slabs: ReadonlyArray<[number, number, number]> = [
    [ox, ldx, hx],
    [oy, ldy, hy],
    [oz, ldz, hz],
  ];
  for (const [o, d, half] of slabs) {
    if (Math.abs(d) < 1e-7) {
      if (o < -half || o > half) return null;
      continue;
    }
    let t1 = (-half - o) / d;
    let t2 = (half - o) / d;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }
  return tMin <= maxReach ? tMin : null;
};

const isPortalKind = (a: SemanticArtifact): boolean =>
  a.propKind === 'portal_arch'
  || a.propKind === 'portal'
  || a.propKind === 'portal_gate'
  || a.catalogId === 'portal_arch'
  || a.catalogId === 'portal_gate';

const artifactHitRadius = (a: SemanticArtifact): { r: number; midY: number; topY?: number } => {
  const key = a.buildingKind ?? a.propKind ?? a.station?.kind ?? a.catalogId ?? '';
  if (a.relic) return { r: 0.42, midY: 0.25 };
  switch (key) {
    case 'lamp':
    case 'street_lamp':
      return { r: 0.48, midY: 1.5 };
    case 'fountain':
      return { r: 2.8, midY: 0.9 };
    case 'gramophone':
      return { r: 0.62, midY: 0.72 };
    case 'lectern':
      return { r: 0.56, midY: 0.72 };
    case 'bookshelf':
    case 'library_bookshelf':
      return { r: 0.85, midY: 0.9 };
    case 'archive_desk':
    case 'craft_workbench':
    case 'cooking_stove':
      return { r: 0.88, midY: 0.65 };
    case 'bench':
      return { r: 0.9, midY: 0.48 };
    case 'chair':
    case 'stool':
      return { r: 0.48, midY: 0.4 };
    case 'upright_piano':
    case 'piano':
      return { r: 0.85, midY: 0.8 };
    default: {
      const fp = resolveArtifactPhysics(a).footprintRadiusM;
      const r = Math.max(0.45, Math.min(2.2, fp));
      const midY = a.buildingKind ? 1.4 : 0.65;
      // 细高的物件（画架、麦克风）一个球盖不住上半截，在顶部再补一个。
      const collider = resolveArtifactCollider(a);
      const height = 'height' in collider ? collider.height : 0;
      return height > midY + r ? { r, midY, topY: height - r } : { r, midY };
    }
  }
};

/** 玩家是否站在建筑占地内（室内不把整栋房子当准星目标，P1-5）。 */
export const isInsideBuildingFootprint = (artifact: SemanticArtifact, x: number, z: number): boolean => {
  if (!artifact.buildingKind || !artifact.pos) return false;
  const collider = resolveArtifactCollider(artifact);
  if (!('shape' in collider) || collider.shape !== 'obb') return false;
  const rot = artifact.rot ?? 0;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const dx = x - artifact.pos.x;
  const dz = z - artifact.pos.z;
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return Math.abs(lx) < collider.halfW && Math.abs(lz) < collider.halfD;
};

/** 建筑的墙体板块（本地坐标），与房间布局共用 wallSlabs；普通建筑用四面外墙。 */
export const buildingWallSlabs = (artifact: SemanticArtifact, hw: number, hd: number): Slab[] => {
  if (artifact.buildingKind === 'library' || artifact.buildingKind === 'house' || artifact.buildingKind === 'cottage') {
    const roomKind: RoomKind = artifact.buildingKind === 'library' ? 'library' : 'house';
    return wallSlabs(roomKind, [hw * 2, BUILDING_WALL_HEIGHT_M, hd * 2]);
  }
  const t = WALL_M / 2;
  return [
    { x: -hw + t, z: 0, hx: t, hz: hd },
    { x: hw - t, z: 0, hx: t, hz: hd },
    { x: 0, z: -hd + t, hx: hw, hz: t },
    { x: 0, z: hd - t, hx: hw, hz: t },
  ];
};

/** 射线与建筑墙体板块的最近命中距离；不在任何墙板上返回 null。 */
export const rayHitBuildingWalls = (
  artifact: SemanticArtifact,
  ray: Ray3,
  baseY: number,
  maxDist: number,
): number | null => {
  if (!artifact.buildingKind || !artifact.pos) return null;
  const collider = resolveArtifactCollider(artifact);
  if (!('shape' in collider) || collider.shape !== 'obb') return null;
  const rot = artifact.rot ?? 0;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const cy = baseY + BUILDING_WALL_HEIGHT_M / 2;
  let best: number | null = null;
  for (const slab of buildingWallSlabs(artifact, collider.halfW, collider.halfD)) {
    const wx = artifact.pos.x + slab.x * c + slab.z * s;
    const wz = artifact.pos.z - slab.x * s + slab.z * c;
    const hit = rayWallPanelHit(ray, wx, cy, wz, slab.hx, BUILDING_WALL_HEIGHT_M / 2, slab.hz, rot, maxDist);
    if (hit !== null && (best === null || hit < best)) best = hit;
  }
  return best;
};

/**
 * Pure NDC-(0,0) center crosshair target resolver with gentle aim-assist tolerance.
 * 每个目标类别统一用 REACH 表里的可及半径（P1-6）；建筑用墙体板块而非中心球，
 * 玩家在建筑内部时跳过该建筑（P1-5）；传入 includeOutOfReach 时，超距但射线命中的目标
 * 会带 outOfReach/reachGapM 返回，仅用于灰色「再走近 X.X 米」提示。
 */
export const resolveCrosshairTarget = (input: {
  ray: Ray3;
  playerPos: { x: number; y: number; z: number };
  artifacts: readonly SemanticArtifact[];
  actors: readonly CrosshairActorInput[];
  crops: readonly CropPlotRecord[];
  animals: readonly AnimalRecord[];
  containers?: readonly PhysicalContainer[];
  groundItems?: readonly GroundItemRecord[];
  nodes?: readonly ResourceNode[];
  spots?: readonly CrosshairSpot[];
  heightOf?: (x: number, z: number) => number;
  maxReach?: number;
  aimAssist?: number;
  selfActorId?: string;
  /** P1-6：把超出可及半径的射线命中也返回（带 outOfReach 标记），用于灰色距离提示。 */
  includeOutOfReach?: boolean;
  now?: number;
}): CrosshairTarget | null => {
  const maxReach = input.maxReach ?? CROSSHAIR_MAX_REACH_M;
  const assist = input.aimAssist ?? CROSSHAIR_AIM_ASSIST_M;
  const h = input.heightOf ?? (() => 0);
  const now = input.now ?? Date.now();
  const camMax = maxReach + 6; // allows 3D over-shoulder camera behind player to reach <= maxReach from player
  const hintSpan = input.includeOutOfReach ? CROSSHAIR_OUT_OF_REACH_HINT_M : 0;
  let best: { target: CrosshairTarget; rayDist: number; isExact: boolean } | null = null;
  let nearMiss: { target: CrosshairTarget; rayDist: number; gap: number } | null = null;

  // 真正穿过物体的射线永远优先；辅助瞄准只在什么都没打中时兜底，
  // 否则旁边物件放宽后的判定球会抢走正对着的目标。
  const consider = (target: CrosshairTarget, rayDist: number, reach: number, isExact = true) => {
    const gap = target.dist - reach;
    if (gap <= 1e-9) {
      const wins = !best || (isExact === best.isExact ? rayDist < best.rayDist : isExact);
      if (wins) best = { target, rayDist, isExact };
      return;
    }
    if (!input.includeOutOfReach) return;
    const miss = { ...target, outOfReach: true, reachGapM: gap } as CrosshairTarget;
    if (!nearMiss || gap < nearMiss.gap - 1e-9 || (Math.abs(gap - nearMiss.gap) <= 1e-9 && rayDist < nearMiss.rayDist)) {
      nearMiss = { target: miss, rayDist, gap };
    }
  };
  const considerSphere = (target: CrosshairTarget, x: number, y: number, z: number, radius: number, reach: number) => {
    const exact = raySphereEntryDist(input.ray, x, y, z, radius, camMax);
    const rayD = exact ?? raySphereHitDist(input.ray, x, y, z, radius + assist, camMax);
    if (rayD !== null) consider(target, rayD, reach, exact !== null);
  };
  const distFromPlayer = (x: number, z: number) =>
    Math.hypot(x - input.playerPos.x, z - input.playerPos.z);

  // P3.1：先用空间网格按玩家位置圈出可交互候选（半径取所有门控的上界），再做精确射线判定。
  // 候选按原数组下标升序，保证与线性遍历的同距离平局裁决一致。
  const artifactIndex = artifactSpatialIndexOf(input.artifacts);
  const candidateReach = Math.max(maxReach + 2.2, artifactIndex.maxInteractionRadius) + hintSpan;
  queryArtifactIndices(artifactIndex, input.playerPos.x, input.playerPos.z, candidateReach, artifactCandidates, true);
  for (const idx of artifactCandidates) {
    const a = artifactIndex.source[idx]!;
    if (!isArtifactSolid(a, now) || !a.pos) continue;
    if (a.buildingKind) {
      // P1-5：室内不再把整栋房子当目标；室外只认墙体板块，不再用“中心球”。
      if (isInsideBuildingFootprint(a, input.playerPos.x, input.playerPos.z)) continue;
      const reach = resolveInteractionRadius(a);
      const dPlayer = distFromPlayer(a.pos.x, a.pos.z);
      if (dPlayer > reach + hintSpan) continue;
      const rayD = rayHitBuildingWalls(a, input.ray, h(a.pos.x, a.pos.z), camMax);
      if (rayD !== null) consider({ kind: 'artifact', id: a.artifactId, artifact: a, dist: dPlayer }, rayD, reach);
      continue;
    }
    if (isPortalKind(a)) {
      const reach = REACH.portal;
      const dPlayer = distFromPlayer(a.pos.x, a.pos.z);
      if (dPlayer > reach + hintSpan) continue;
      const gateHit = (pad: number) => rayObbHitDist(
        input.ray,
        a.pos!.x,
        h(a.pos!.x, a.pos!.z) + 1.75,
        a.pos!.z,
        2.15 + pad,
        1.85 + pad,
        0.95 + pad,
        a.rot ?? 0,
        camMax,
      );
      const exact = gateHit(0);
      const rayD = exact ?? gateHit(assist);
      if (rayD !== null) consider({ kind: 'artifact', id: a.artifactId, artifact: a, dist: dPlayer }, rayD, reach, exact !== null);
      continue;
    }
    const reach = resolveInteractionRadius(a);
    const dPlayer = distFromPlayer(a.pos.x, a.pos.z);
    if (dPlayer > reach + hintSpan) continue;
    const { r, midY, topY } = artifactHitRadius(a);
    const groundY = h(a.pos.x, a.pos.z);
    const hitAt = (y: number) => raySphereHitDist(input.ray, a.pos!.x, groundY + y, a.pos!.z, r + assist, camMax);
    const exact = rayColliderHit(input.ray, a, groundY, camMax);
    const rayD = exact ?? hitAt(midY) ?? (topY === undefined ? null : hitAt(topY));
    if (rayD !== null) consider({ kind: 'artifact', id: a.artifactId, artifact: a, dist: dPlayer }, rayD, reach, exact !== null);
  }

  for (const cont of input.containers ?? []) {
    if (cont.durability <= 0) continue;
    const dPlayer = distFromPlayer(cont.pos.x, cont.pos.z);
    if (dPlayer > REACH.container + hintSpan) continue;
    considerSphere({ kind: 'container', id: cont.id, container: cont, dist: dPlayer }, cont.pos.x, h(cont.pos.x, cont.pos.z) + 0.45, cont.pos.z, 0.58, REACH.container);
  }

  for (const g of input.groundItems ?? []) {
    const dPlayer = distFromPlayer(g.pos.x, g.pos.z);
    if (dPlayer > REACH.pickup + hintSpan) continue;
    considerSphere({ kind: 'ground_item', id: g.id, item: g, dist: dPlayer }, g.pos.x, h(g.pos.x, g.pos.z) + 0.25, g.pos.z, 0.4, REACH.pickup);
  }

  for (const crop of input.crops) {
    const dPlayer = distFromPlayer(crop.x, crop.z);
    if (dPlayer > REACH.crop + hintSpan) continue;
    considerSphere({ kind: 'crop', id: crop.id, crop, dist: dPlayer }, crop.x, h(crop.x, crop.z) + 0.35, crop.z, 0.5, REACH.crop);
  }

  for (const animal of input.animals) {
    if (!animal.alive) continue;
    const dPlayer = distFromPlayer(animal.x, animal.z);
    if (dPlayer > REACH.animal + hintSpan) continue;
    considerSphere({ kind: 'animal', id: animal.id, animal, dist: dPlayer }, animal.x, h(animal.x, animal.z) + 0.5, animal.z, 0.52, REACH.animal);
  }

  for (const actor of input.actors) {
    if (actor.id === input.selfActorId || actor.kind === 'sprite') continue;
    const dPlayer = distFromPlayer(actor.pos.x, actor.pos.z);
    const reach = actor.vitalState === 'downed' || actor.hp === 0 ? REACH.revive : REACH.attack;
    if (dPlayer > reach + hintSpan) continue;
    const isDowned = actor.vitalState === 'downed' || actor.hp === 0;
    const midY = isDowned ? 0.35 : 0.95;
    considerSphere({ kind: 'actor', id: actor.id, actor, isDowned, dist: dPlayer }, actor.pos.x, h(actor.pos.x, actor.pos.z) + actor.pos.y + midY, actor.pos.z, 0.55, reach);
  }

  for (const node of input.nodes ?? []) {
    const dPlayer = distFromPlayer(node.pos.x, node.pos.z);
    if (dPlayer > REACH.gather + hintSpan) continue;
    considerSphere({ kind: 'node', id: node.nodeId, node, dist: dPlayer }, node.pos.x, h(node.pos.x, node.pos.z) + 0.65, node.pos.z, 0.65, REACH.gather);
  }

  for (const spot of input.spots ?? []) {
    const dPlayer = distFromPlayer(spot.x, spot.z);
    if (dPlayer > spot.reach + hintSpan) continue;
    considerSphere({ kind: 'spot', id: spot.id, key: spot.key, pos: { x: spot.x, z: spot.z }, dist: dPlayer }, spot.x, h(spot.x, spot.z) + 0.6, spot.z, 0.7, spot.reach);
  }

  if (best) return (best as { target: CrosshairTarget }).target;
  return nearMiss ? (nearMiss as { target: CrosshairTarget }).target : null;
};
