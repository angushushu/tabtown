import { summarizeMicroGeometry } from '../../packages/core/src/protocol/microGeometry';
import { gardenStateAt } from '../../packages/core/src/protocol/smallvilleCatalog';
import { summarizeStationForAgents } from '../../packages/core/src/protocol/stations';
import { artifactProductionView } from '../../packages/core/src/protocol/production';
import { resolveArtifactTraits, resolveInteractionRadius, artifactCapabilityTags } from '../../packages/core/src/protocol/traits';
import { resolveArtifactPhysics } from '../../packages/core/src/protocol/physics';
import { evaluateCropStage } from '../../packages/core/src/protocol/farming';
import { isAnimalAdult, yieldReady } from '../../packages/core/src/protocol/ecology';
import { computeFadeForProfile } from '../../packages/core/src/protocol/fading';
import { resourceNodesForChunk, type ActorInventory, type ResourceNode } from '../../packages/core/src/protocol/items';
import {
  collectHeardSounds,
  CROUCH_STEALTH_RANGE_M,
  rankArtifactsBySalience,
  summarizePackSlots,
  terrainSlopeTanAt,
  terrainSurfaceAt,
} from '../../packages/core/src/protocol/salience';
import { poseOf } from '../world/ecologyRuntime';
import { SpatialHashGrid } from '../../packages/core/src/protocol/spatialHash';
import type { SemanticArtifact } from '../../packages/core/src/protocol/v2_1';
import { heightAt } from '../world/relief';
import { TOWN_CHUNK } from '../app/builder';
import type { Zone } from '../app/zone';
import { actors, type ActorRuntime } from '../state/actors';
import { ageOf, stageAt, type DecayStage } from '../state/decay';
import { describePlot } from '../state/voxelSync';
import { canNudge } from '../state/overlays';
import { artifactWorldPos } from '../../packages/core/src/protocol/artifactView';
import { useTownStore } from '../state/useTownStore';
import { answerTag, QUESTION_TAG } from '../types/tags';
import type { BulletinNote, ChunkKey, CitizenKind, PeerId, PlacedProp } from '../types/protocol';
import { chunkAt, PREFABS, PROXIMITY_RADIUS } from '../types/world';
import { clockLabel, WEATHER_LABEL } from '../world/dayCycle';
import type { ArtifactBrief, BlueprintBrief, FurnitureBrief, HeardLine, NoteBrief, Perception, RuinBrief } from './types';

const MAX_BRIEFS = 12;
const MAX_ARTIFACTS = 14;
/** 物件候选的半径查询范围：与 rankArtifactsBySalience 的 maxDist 保持一致 */
const ARTIFACT_QUERY_RADIUS_M = 22;
const TAGGED_ARTIFACT_LIMIT = 8;
const MAX_FURNITURE = 40;
const DECAYING: readonly DecayStage[] = ['weathered', 'phantom'];
const COLLISION_BLOCK_TTL_MS = 3_000;
const FORAGE_NODE_ITEM_IDS: ReadonlySet<string> = new Set(['berry', 'egg', 'raw_meat', 'wheat', 'timber']);

/** 浏览器觅食感知：过滤五类可觅食物品，附就绪与相对距离，按 (dist, nodeId) 排序。 */
export const forageNodeBriefs = (
  nodes: readonly ResourceNode[],
  nodeReadyAt: ReadonlyMap<string, number> | undefined,
  nowMs: number,
  actorPos: { x: number; z: number },
) => nodes
  .filter((n) => FORAGE_NODE_ITEM_IDS.has(n.itemId))
  .map((n) => ({
    nodeId: n.nodeId,
    itemId: n.itemId,
    pos: n.pos,
    ready: (nodeReadyAt?.get(n.nodeId) ?? 0) <= nowMs,
    dist: Math.hypot(n.pos.x - actorPos.x, n.pos.z - actorPos.z),
  }))
  .sort((a, b) => a.dist - b.dist || (a.nodeId < b.nodeId ? -1 : a.nodeId > b.nodeId ? 1 : 0));

export type SensesPerception = Perception & { forageNodes: ReturnType<typeof forageNodeBriefs> };

/**
 * 物件空间索引：以 artifacts 数组引用为版本键，数组变化（创建/搬运/销毁/改位）时增量同步。
 * alwaysIds 收纳不能靠半径剔除的物件（无坐标依赖父物件、随身携带、留声机），保证排序结果与全表扫描一致。
 */
interface ArtifactIndexCache {
  source: readonly SemanticArtifact[] | null;
  grid: SpatialHashGrid<string>;
  positions: Map<string, { x: number; z: number }>;
  byId: Map<string, SemanticArtifact>;
  alwaysIds: string[];
}
const artifactIndex: ArtifactIndexCache = {
  source: null,
  grid: new SpatialHashGrid<string>(),
  positions: new Map(),
  byId: new Map(),
  alwaysIds: [],
};

const syncArtifactIndex = (artifacts: readonly SemanticArtifact[]): ArtifactIndexCache => {
  const c = artifactIndex;
  if (c.source === artifacts) return c;
  const seen = new Set<string>();
  const byId = new Map<string, SemanticArtifact>();
  const alwaysIds: string[] = [];
  for (const a of artifacts) {
    byId.set(a.artifactId, a);
    seen.add(a.artifactId);
    if (a.pos && !a.dismantled) {
      const prev = c.positions.get(a.artifactId);
      if (!prev || prev.x !== a.pos.x || prev.z !== a.pos.z) {
        c.grid.upsert(a.artifactId, a.pos.x, a.pos.z, 0);
        c.positions.set(a.artifactId, { x: a.pos.x, z: a.pos.z });
      }
    } else {
      c.grid.remove(a.artifactId);
      c.positions.delete(a.artifactId);
    }
    if (!a.dismantled && (!a.pos || a.parentKind === 'actor_inventory' || a.station?.kind === 'gramophone')) alwaysIds.push(a.artifactId);
  }
  const stale: string[] = [];
  for (const id of c.positions.keys()) if (!seen.has(id)) stale.push(id);
  for (const id of stale) {
    c.grid.remove(id);
    c.positions.delete(id);
  }
  c.source = artifacts;
  c.byId = byId;
  c.alwaysIds = alwaysIds;
  return c;
};

export interface Sensed {
  actor: ActorRuntime;
  persona: string;
  home: { x: number; z: number };
  isMoving: boolean;
  activity: string;
  citizenKind?: CitizenKind;
}

export interface SensesDeps {
  nodeReadyAt?: ReadonlyMap<string, number>;
  peerId: PeerId;
  zone: Zone;
  chunk: () => ChunkKey;
  isHidden: (id: PeerId) => boolean;
  isHushed: () => boolean;
  /** Optional per-actor inventory provider so non-self residents see their own slots cleanly. */
  inventoryOf?: (actor: ActorRuntime) => ActorInventory;
  isHostile?: (victimId: string, otherId: string) => boolean;
}

/** 所有智能体共用的环境快照：每轮感知只算一次 */
export interface Surroundings {
  questions: NoteBrief[];
  cards: NoteBrief[];
  notes: NoteBrief[];
  ruins: RuinBrief[];
  blueprints: BlueprintBrief[];
  props: PlacedProp[];
  /** 这片街区里的方块作品，没有则为空 */
  blocks: string;
}

/** 把世界状态整理成可结构化克隆的感知数据 */
export const createSenses = ({ peerId, zone, chunk, isHidden, isHushed, inventoryOf, isHostile, nodeReadyAt }: SensesDeps) => {
  const brief = (n: BulletinNote): NoteBrief => ({
    id: n.id, title: n.title, body: n.body, author: n.authorName, isMine: n.authorPeerId === peerId,
  });

  const survey = (): Surroundings => {
    const { knowledge, notes, props } = useTownStore.getState();
    const answered = new Set(knowledge.filter((k) => k.authorKind !== 'human').flatMap((k) => k.tags));
    return {
      props,
      blocks: describePlot(useTownStore.getState().plots[chunk()]),
      questions: knowledge.filter((k) => k.tags.includes(QUESTION_TAG) && !answered.has(answerTag(k.id))).slice(0, MAX_BRIEFS).map(brief),
      cards: knowledge.filter((k) => k.tags.length === 0).map(brief),
      notes: notes.slice(0, MAX_BRIEFS).map(brief),
      ruins: props
        .filter((p) => p.activationState !== 'blueprint')
        .map((p) => ({ p, ageMs: ageOf(p) }))
        .filter(({ ageMs }) => DECAYING.includes(stageAt(ageMs)))
        .sort((a, b) => b.ageMs - a.ageMs)
        .slice(0, MAX_BRIEFS)
        .map(({ p, ageMs }) => ({ id: p.id, name: p.label || PREFABS[p.prefabId].name, x: p.pos.x, z: p.pos.z, chunk: chunkAt(p.pos), ageMs })),
      blueprints: props
        .filter((p) => p.activationState === 'blueprint')
        .slice(0, MAX_BRIEFS)
        .map((p) => ({ id: p.id, name: p.label || PREFABS[p.prefabId].name, x: p.pos.x, z: p.pos.z, chunk: chunkAt(p.pos), required: p.requiredResonators ?? 3 })),
    };
  };

  const moverOf = (movedBy: string | undefined, me: ActorRuntime): Pick<FurnitureBrief, 'movedBy' | 'movedByName'> => {
    if (!movedBy) return { movedBy: null };
    if (movedBy === me.id) return { movedBy: 'me' };
    const mover = actors.get(movedBy);
    return { movedBy: mover?.kind === 'human' ? 'human' : 'agent', ...(mover && { movedByName: mover.name }) };
  };

  const furnitureFor = (me: ActorRuntime, props: readonly PlacedProp[]): FurnitureBrief[] =>
    props
      .filter((p) => canNudge(p) && chunkAt(p.pos) === chunkAt(me.pos) && stageAt(ageOf(p)) !== 'forgotten')
      .slice(0, MAX_FURNITURE)
      .map((p) => {
        const origin = p.originPos ?? p.pos;
        return { id: p.id, prefabId: p.prefabId, x: p.pos.x, z: p.pos.z, rotY: p.rotY, origin: { x: origin.x, z: origin.z }, ...moverOf(p.movedBy, me) };
      });

  const artifactBriefs = (actor: ActorRuntime, nowMs: number): ArtifactBrief[] => {
    const { artifacts, activeHauls, mediaSeedersByCid } = useTownStore.getState();
    const isBlobAvailable = (cid: string) => (mediaSeedersByCid[cid] ?? 0) > 0;
    // 1) 半径查询取候选，再并入不能按距离剔除的物件（搬运中、随身、留声机、无坐标）
    const index = syncArtifactIndex(artifacts);
    const candidates: SemanticArtifact[] = [];
    const seen = new Set<string>();
    const pushCandidate = (id: string) => {
      if (seen.has(id)) return;
      const a = index.byId.get(id);
      if (!a) return;
      seen.add(id);
      candidates.push(a);
    };
    for (const id of index.grid.queryRadius(actor.pos.x, actor.pos.z, ARTIFACT_QUERY_RADIUS_M)) pushCandidate(id);
    for (const id of index.alwaysIds) pushCandidate(id);
    for (const h of activeHauls) pushCandidate(h.artifactId);
    // 2) 对候选做 salience 排序，再仅对最终 Top-14 构造完整 brief
    const ranked = rankArtifactsBySalience(candidates, actor.pos, activeHauls, nowMs, {
      maxDist: 22,
      fallbackPos: (a) => artifactWorldPos(a, artifacts),
      isBlobAvailable,
    });
    const scored = ranked.map((r) => {
      const traits = resolveArtifactTraits(r.artifact);
      const tags = artifactCapabilityTags({ ...r.artifact, traits });
      return { r, traits, tags };
    });
    const tagged = scored.filter((s) => s.tags.length > 0 && s.r.dist <= 22).slice(0, TAGGED_ARTIFACT_LIMIT);
    const taggedSet = new Set(tagged);
    const ordered = [...tagged, ...scored.filter((s) => !taggedSet.has(s))].slice(0, MAX_ARTIFACTS);
    const briefs = ordered.map(({ r, traits, tags }) => {
      const a = r.artifact;
      const physics = resolveArtifactPhysics(a);
      const stateText = a.catalogId === 'garden_bed' ? gardenStateAt(a.stateText, a.lastMutatedAt, nowMs) : a.stateText;
      const stationSummary = summarizeStationForAgents(a, nowMs);
      const productionView = artifactProductionView(a, nowMs);
      const production = {
        ...(a.production ?? {}),
        ...(productionView.output ? { output: productionView.output } : {}),
        ...(productionView.fuel ? { fuel: productionView.fuel } : {}),
        ...(productionView.contents.length ? { contents: productionView.contents } : {}),
        ...(productionView.message !== undefined ? { message: productionView.message } : {}),
      };
      const relicMeta = a.relic
        ?? (a.station?.kind === 'gramophone' ? a.station.gramophone.disc : null)
        ?? (a.station?.kind === 'lectern' ? a.station.lectern.relic : null)
        ?? null;
      return {
        artifactId: a.artifactId,
        name: a.name,
        ...(a.catalogId && { catalogId: a.catalogId }),
        ...(a.propKind && { propKind: a.propKind }),
        ...(a.buildingKind && { buildingKind: a.buildingKind }),
        ...(a.arena && { arena: a.arena }),
        ...(a.activityKind && { activityKind: a.activityKind }),
        ...(a.lastActorName && { lastActorName: a.lastActorName }),
        lastMutatedAt: a.lastMutatedAt,
        stateText,
        ...(a.microGeo && { microSummary: summarizeMicroGeometry(a.microGeo) }),
        ...(a.lastActionVerb && { lastActionVerb: a.lastActionVerb }),
        accessRule: a.accessRule,
        x: r.x,
        z: r.z,
        dist: r.dist,
        massKg: physics.massKg,
        hardness: physics.hardness,
        durabilityRatio: r.durabilityRatio,
        ...(a.propKind === 'bench' && a.pos && { occupied: [...actors.values()].some(other =>
          (other.anim === 'sit' || other.pose === 'sit') && Math.hypot(other.pos.x - a.pos!.x, other.pos.z - a.pos!.z) < 1.5) }),
        ...(r.lit !== undefined && { lit: r.lit }),
        ...(r.isPlaying && { isPlaying: true }),
        ...(r.isBurning && { isBurning: true }),
        ...(stationSummary && { stationSummary }),
        ...(traits.length && { traits }),
        ...(tags.length && { tags }),
        interactionRadius: resolveInteractionRadius(a),
        ...(Object.keys(production).length && { production }),
        ...(a.station && { station: a.station }),
        ...(relicMeta && {
          relic: {
            id: relicMeta.id,
            title: relicMeta.title,
            ...(relicMeta.cid && { cid: relicMeta.cid }),
            kind: relicMeta.kind,
            form: relicMeta.form,
            fade01: r.fade01 ?? computeFadeForProfile(relicMeta.lastTouchedAt, nowMs, relicMeta.kind === 'midi' ? 'midi_tape' : 'text_ink').fade01,
            ...(relicMeta.cid && { availableLocally: isBlobAvailable(relicMeta.cid) }),
          },
        }),
      };
    });
    return briefs;
  };

  const perceive = ({ actor, persona, home, isMoving, activity, citizenKind }: Sensed, around: Surroundings, heard: HeardLine[] = []): SensesPerception => {
    const nowMs = Date.now();
    const state = useTownStore.getState();
    const isBlobAvailable = (cid: string) => (state.mediaSeedersByCid[cid] ?? 0) > 0;
    const inv = actor.isLocal
      ? (inventoryOf ? inventoryOf(actor) : state.inventory)
      : null;
    const packSlots = inv ? summarizePackSlots(inv, nowMs, isBlobAvailable) : [];
    const hp = actor.hp ?? 100;
    const hunger = actor.hunger ?? 100;
    const vitalState = actor.vitalState ?? 'healthy';
    const weakened = vitalState === 'weakened' || hp < 20 || hunger <= 0;
    const canSprint = vitalState !== 'downed' && hp >= 30 && hunger >= 30;
    const myHaul = state.activeHauls.find((h) => h.leaderId === actor.ownerPeerId || h.helperIds.includes(actor.ownerPeerId));
    const haulHungerDrainPerMin = myHaul ? myHaul.hungerDrainPerMin : 0;
    const pose = actor.pose && actor.pose !== 'none' ? actor.pose : 'stand';
    const terrainSurface = terrainSurfaceAt(actor.pos.x, actor.pos.z);
    const fx = Math.sin(actor.rotY);
    const fz = Math.cos(actor.rotY);
    const terrainSlopeTan = terrainSlopeTanAt(actor.pos.x, actor.pos.z, actor.pos.x + fx, actor.pos.z + fz, heightAt);
    const collisionBlocked = actor.isLocal && actor.id.endsWith(':self') && (nowMs - state.collisionBlockedAt < COLLISION_BLOCK_TTL_MS);

    const fadedRelics = state.relics
      .map((r) => {
        const fade = computeFadeForProfile(r.lastTouchedAt, nowMs, r.kind === 'midi' ? 'midi_tape' : 'text_ink');
        const dist = Math.hypot(r.x - actor.pos.x, r.z - actor.pos.z);
        return {
          id: r.id,
          title: r.title,
          x: r.x,
          z: r.z,
          dist,
          fade01: fade.fade01,
          ...(r.cid && { availableLocally: isBlobAvailable(r.cid) }),
          tier: fade.tier,
        };
      })
      .filter((r): r is typeof r & { tier: 'faded' | 'forgotten' } => (r.tier === 'faded' || r.tier === 'forgotten') && r.dist <= 22)
      .sort((a, b) => b.fade01 - a.fade01 || a.dist - b.dist)
      .slice(0, 8);

    const heardSounds = collectHeardSounds({
      observerPos: actor.pos,
      artifacts: state.artifacts,
      soundEvents: state.soundEvents,
      nowMs,
      selfPeerId: actor.ownerPeerId,
      limit: 8,
    });

    const vitalsParts = [`HP: ${Math.round(hp)}/100`, `Hunger: ${Math.round(hunger)}/100`, `Pose: ${pose}`];
    if (!canSprint) vitalsParts.push('[LOW - cannot sprint]');
    if (weakened) vitalsParts.push('[WEAKENED]');
    if (haulHungerDrainPerMin > 0) vitalsParts.push(`[HaulDrain: ${haulHungerDrainPerMin.toFixed(1)}/min]`);

    const forageNodes = forageNodeBriefs(resourceNodesForChunk(chunkAt(actor.pos)), nodeReadyAt, nowMs, actor.pos);
    const result: SensesPerception = {
      agentId: actor.id,
      ownerPeerId: actor.ownerPeerId,
      ...(citizenKind && { citizenKind }),
      name: actor.name,
      kind: actor.kind,
      persona,
      pos: { ...actor.pos },
      home,
      isMoving,
      isTownSquare: chunk() === TOWN_CHUNK,
      heard,
      heardSounds,
      chunk: chunkAt(actor.pos),
      activity,
      isHushed: isHushed(),
      nearby: [...actors.values()]
        .filter((a) => a.id !== actor.id && a.kind !== 'sprite' && !isHidden(a.ownerPeerId))
        .map((a) => ({ id: a.id, peerId: a.ownerPeerId, name: a.name, kind: a.kind, pos: { ...a.pos }, anim: a.anim, dist: Math.hypot(a.pos.x - actor.pos.x, a.pos.z - actor.pos.z), vitalState: a.vitalState, pose: a.pose, ...(isHostile?.(actor.id, a.id) && { hostile: true }) }))
        .filter((a) => a.dist < (a.pose === 'crouch' ? CROUCH_STEALTH_RANGE_M : PROXIMITY_RADIUS))
        .sort((a, b) => a.dist - b.dist)
        .slice(0, MAX_BRIEFS),
      notes: around.notes,
      questions: around.questions,
      knowledge: around.cards,
      ruins: around.ruins,
      blueprints: around.blueprints,
      artifacts: artifactBriefs(actor, nowMs),
      activeHauls: state.activeHauls.map((haul) => ({
        artifactId: haul.artifactId,
        leaderId: haul.leaderId,
        helperCount: haul.helperIds.length,
        x: haul.x,
        z: haul.z,
        rot: haul.rot,
        massKg: haul.massKg,
        totalForce: haul.totalForce,
        loadRatio: haul.loadRatio,
        strain01: haul.strain01,
        canMove: haul.canMove,
        speedMultiplier: haul.speedMultiplier,
        hungerDrainPerMin: haul.hungerDrainPerMin,
        dist: Math.hypot(haul.x - actor.pos.x, haul.z - actor.pos.z),
      })),
      fadedRelics,
      furniture: furnitureFor(actor, around.props),
      ...(around.blocks && { blocks: around.blocks }),
      timeLabel: clockLabel(zone.clock.seconds()),
      weatherLabel: WEATHER_LABEL[zone.clock.weather()],
      hp,
      hunger,
      vitalState,
      pose,
      canSprint,
      weakened,
      haulHungerDrainPerMin,
      terrainSurface,
      terrainSlopeTan,
      collisionBlocked,
      vitalsLine: vitalsParts.join(' '),
      pack: packSlots.map((s) => s.itemId),
      packSlots,
      resources: resourceNodesForChunk(chunkAt(actor.pos)).map(n => ({
        ...n, ready: (nodeReadyAt?.get(n.nodeId) ?? 0) <= nowMs, dist: Math.hypot(n.pos.x - actor.pos.x, n.pos.z - actor.pos.z),
      })).filter(n => n.dist <= 14).sort((a, b) => a.dist - b.dist),
      forageNodes,
      crops: state.crops
        .map((c) => {
          const view = evaluateCropStage(c, nowMs);
          return { id: c.id, cropType: c.cropType, x: c.x, z: c.z, dist: Math.hypot(c.x - actor.pos.x, c.z - actor.pos.z), ripe: view.isRipe, dry: !view.isWatered && !view.isRipe, progress01: view.progress01 };
        })
        .filter((c) => c.dist <= 18)
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 8),
      fauna: state.animals
        .filter((a) => a.alive)
        .map((a) => {
          const p = poseOf(a);
          return { id: a.id, species: a.species, x: p.x, z: p.z, dist: Math.hypot(p.x - actor.pos.x, p.z - actor.pos.z), adult: isAnimalAdult(a, nowMs), love: (a.loveUntil ?? 0) > nowMs, yieldReady: yieldReady(a, nowMs) };
        })
        .filter((a) => a.dist <= 18)
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 8),
    };
    return result;
  };

  return { survey, perceive, furnitureFor };
};
export type Senses = ReturnType<typeof createSenses>;
