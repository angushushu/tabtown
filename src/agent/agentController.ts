import {
  ConversationManager,
  FACE_TO_FACE_M,
  filterInboxForCitizen,
  sessionConvSignalPayload,
  toConvSignalPayload,
} from '../../packages/core/src/agent/conversation';
import { createErrandTracker, reachFor } from '../../packages/core/src/agent/errand';
import { activityForTool, matchGreetingToClock, townTimeLabel } from '../../packages/core/src/agent/grounding';
import { createKnownLandmarkStore, type KnownLandmarkStore } from '../../packages/core/src/agent/landmarkCognition';
import { checkActiveNavigationTarget, resolveGotoTarget } from '../../packages/core/src/agent/pathfinding';
import { resolveInteractionRadius } from '../../packages/core/src/protocol/traits';
import type { SemanticLandmark } from '../../packages/core/src/protocol/landmarks';
import { cleanAgentSpeech } from '../../packages/core/src/protocol/speech';
import { unnamedNaturalWondersNear } from './landmarkNaming';
import type { Builder } from '../app/builder';
import type { MemoryKeeper } from '../app/memoryKeeper';
import type { MoveTarget } from '../app/movement';
import { advance, type Walker } from '../app/navigate';
import type { Zone } from '../app/zone';
import { actors, showEmote, type ActorRuntime } from '../state/actors';
import { pushArc, SUPPORT_TOPIC } from '../state/arcs';
import { loadCasting } from '../state/cast';
import { stageOf } from '../state/decay';
import { clampBubble } from '../state/hearing';
import { voxelAtWorld } from '../state/voxelSync';
import { hasLiveModel, patchIfChanged, patchTown, showToast, useTownStore } from '../state/useTownStore';
import type { BeckonIntent, ChatPayload, ChunkKey, CitizenKind, EpisodicHighlight, LinkPayload, PeerId, PlacedProp, PrefabId } from '../types/protocol';
import { AGENT_SPEED, chunkAt, chunkCenter, PREFABS, PROXIMITY_RADIUS, RITUAL_RADIUS } from '../types/world';
import { answerTag } from '../types/tags';
import type { PostcardDelivery } from '../app/postcards';
import { findRoute, isClear } from '../world/route';
import { createNoiseBudget } from './noiseBudget';
import { createResidency } from './residency';
import { isCapableHost } from './residents';
import { seatFor, type Seat } from './rest';
import { createSenses } from './senses';
import { createSprites } from './sprites';
import type { AgentAction, ChatMessage, EngineConfig, FromWorker, Gesture, HeardLine, HighlightEvent, ProxyRequest, ToWorker } from './types';
import { lang, t } from '../i18n';

const PERCEIVE_MS = 1_000;
const RESIDENT_CHECK_MS = 3_000;
const WAVE_MS = 1_800;
const THINK_MS = 8_000;
/** P1-16: proxy thinking lasts until the reply arrives or the 60s request timeout — not 8s. */
const PROXY_THINK_MS = 60_000;
const BUILD_DISTANCE = 10;
/** Aim slightly inside an errand's reach so arrival tolerance never leaves the tool out of range. */
const REACH_MARGIN_M = 0.4;
const SLOW_RATIO = 0.55;
const BECKON_RANGE_M = 30;
const ASSIST_CHANCE = 0.9;
const ASSIST_MS = 40_000;
const CHEER_MS = 3_000;
const ACTIVITY_MS = 12_000;
const PORTAL_SIGHT_M = 10;
/** 模型只代玩了一小会儿就不写明信片 */
const POSTCARD_MIN_MS = 5 * 60_000;
const CIRCLE_SLOTS = 9;
const SLOT_GAP_M = 1.2;

/** 赶来凑人数：站到法阵里，直到点亮或等得太久 */
interface Assist {
  propId: string;
  until: number;
}

interface Puppet extends Walker {
  actor: ActorRuntime;
  citizenKind: CitizenKind;
  persona: string;
  home: { x: number; z: number };
  target: MoveTarget | null;
  isSlow: boolean;
  heard: HeardLine[];
  conversation: ConversationManager;
  errands: ReturnType<typeof createErrandTracker>;
  knownLandmarks: KnownLandmarkStore;
  wonderNamingAttempted: Set<string>;
  activeNavTargetId?: string;
  deferred?: AgentAction[];
  lastActionResult?: string;
  ambient?: string;
  proxyPending: number;
  waveUntil: number;
  thinkUntil: number;
  /** 手势在停下脚步后才开始计时 */
  gesture: { anim: Gesture; ms: number; until: number | null } | null;
  assist: Assist | null;
  activity: { text: string; until: number };
}

/** A successful action receipt whose detail the resident needs to remember (e.g. read_sign text). */
export interface ActionReceipt {
  receipt: string;
}
/** Browser actions return null on success, an error on rejection, void if unavailable, or a receipt. */
export type ActionOutcome = string | null | void | ActionReceipt | Promise<string | null | ActionReceipt>;

export interface AgentDeps {
  nodeReadyAt?: ReadonlyMap<string, number>;
  landmarks?: () => readonly SemanticLandmark[];
  onActivity?: (actor: ActorRuntime, code: string) => void;
  peerId: PeerId;
  sovereignPeerId?: PeerId;
  /** 本次会话的设备标识，用于区分同一身份的多台设备 */
  device?: string;
  self: ActorRuntime;
  zone: Zone;
  builder: Builder;
  keeper: Pick<MemoryKeeper, 'restoreProp'>;
  chunk: () => ChunkKey;
  persona: () => string;
  speakAs: (actor: ActorRuntime, text: string, replyToEventId?: string, targetActorId?: string) => boolean | void;
  echoAs?: (actor: ActorRuntime, targetPeerId: PeerId, targetSeq: number) => void;
  travelAs?: (actor: ActorRuntime, cx: number, cz: number) => ActionOutcome;
  mutateArtifactAs?: (actor: ActorRuntime, artifactId: string, actionVerb: string, newStateText: string) => ActionOutcome;
  createArtifactAs?: (actor: ActorRuntime, draft: Extract<AgentAction, { type: 'create_artifact' }>) => ActionOutcome;
  buildBlueprintAs?: (actor: ActorRuntime, draft: Extract<AgentAction, { type: 'build_blueprint' }>) => ActionOutcome;
  placeVoxelAs?: (actor: ActorRuntime, x: number, y: number, z: number, material: number) => ActionOutcome;
  buildVoxelShelterAs?: (actor: ActorRuntime, x: number, z: number) => void;
  patchVoxelWallAs?: (actor: ActorRuntime, clusterId: string) => void;
  namePlaceAs?: (actor: ActorRuntime, clusterId: string, label: string) => void;
  onThoughtTrace?: (actor: ActorRuntime, trace: Extract<AgentAction, { type: 'thought_trace' }>) => void;
  survivalAs?: (actor: ActorRuntime, action: AgentAction) => ActionOutcome;
  physicsAs?: (actor: ActorRuntime, action: Extract<AgentAction, { type: 'assist_haul' | 'repair_artifact' | 'start_haul' | 'leave_haul' | 'finish_haul' | 'damage_artifact' | 'remove_artifact' }>) => ActionOutcome;
  artifactActionAs?: (
    actor: ActorRuntime,
    action: Extract<AgentAction, {
      type:
        | 'sit_artifact'
        | 'toggle_lamp'
        | 'wish_fountain'
        | 'play_piano'
        | 'gramophone_insert'
        | 'gramophone_eject'
        | 'gramophone_toggle'
        | 'shelf_insert'
        | 'shelf_take';
    }>,
  ) => ActionOutcome;
  inventoryOf?: (actor: ActorRuntime) => import('../../packages/core/src/protocol/items').ActorInventory;
  /** other 最近打过 victim */
  isHostile?: (victimId: string, otherId: string) => boolean;
  /** 倒地或失衡：只能原地躺着，最多呼救 */
  isHelpless?: (actor: ActorRuntime) => boolean;
  /** 一次代理推理完成 */
  onProxyReply: (request: ProxyRequest) => void;
  onProxyFailed: (request: ProxyRequest) => void;
  /** 托管期间的高光时刻与回归明信片 */
  onSnapshot: (highlight: EpisodicHighlight) => void;
  onPostcard: (delivery: PostcardDelivery) => void;
  broadcast: (payload: LinkPayload) => void;
  isHidden: (id: PeerId) => boolean;
  syncActorIds: () => void;
  onBeat: () => void;
}

const distance = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const face = (actor: ActorRuntime, to: { x: number; z: number }) => {
  actor.rotY = Math.atan2(to.x - actor.pos.x, to.z - actor.pos.z);
};

/** 主线程与智能体 Worker 的桥接：汇集感知、执行动作、AFK 托管与主权公民。 */
export const createAgentController = (deps: AgentDeps) => {
  const { peerId, self, zone, builder } = deps;
  const worker = new Worker(new URL('./agent.worker.ts', import.meta.url), { type: 'module', name: `town-agents:${lang}` });
  const puppets = new Map<string, Puppet>();
  const budget = createNoiseBudget();
  const send = (message: ToWorker) => worker.postMessage(message);
  const senses = createSenses({
    peerId,
    zone,
    chunk: deps.chunk,
    isHidden: deps.isHidden,
    nodeReadyAt: deps.nodeReadyAt,
    isHushed: () => budget.isSpent(Date.now()),
    ...(deps.inventoryOf ? { inventoryOf: deps.inventoryOf } : {}),
    ...(deps.isHostile ? { isHostile: deps.isHostile } : {}),
  });
  const sprites = createSprites({
    peerId, device: deps.device, zone, builder, keeper: deps.keeper, senses, chunk: deps.chunk, broadcast: deps.broadcast, syncActorIds: deps.syncActorIds,
  });
  let afkSince: number | null = null;
  /** 这次托管期间模型是否真的替我活动过；没有就没有见闻可写 */
  let hasActed = false;
  let resting: (Walker & { seat: Seat; isSeated: boolean }) | null = null;
  let knownPortals = new Set<string>();
  const isNavigationTargetDestroyed = (targetId: string): boolean => {
    if (deps.landmarks && checkActiveNavigationTarget(targetId, deps.landmarks())) return true;
    const artifact = useTownStore.getState().artifacts.find((a) => a.artifactId === targetId);
    return Boolean(artifact && (artifact.dismantled || (artifact.physics?.durability ?? 1) <= 0));
  };

  const addPuppet = (actor: ActorRuntime, persona: string, citizenKind: CitizenKind = 'sovereign_citizen') => {
    const { x, z } = chunkCenter(deps.chunk());
    const conversation = new ConversationManager();
    conversation.setOnTimeout((session) => {
      deps.broadcast(sessionConvSignalPayload(actor.id, session, 'bye', 'idle_timeout'));
    });
    puppets.set(actor.id, {
      actor, citizenKind, persona, home: { x, z }, target: null, route: [], isSlow: false, heard: [],
      conversation, errands: createErrandTracker(), knownLandmarks: createKnownLandmarkStore(), wonderNamingAttempted: new Set(),
      proxyPending: 0, waveUntil: 0, thinkUntil: 0,
      gesture: null, assist: null, activity: { text: '', until: 0 },
    });
  };
  const dropPuppet = (id: string) => {
    puppets.get(id)?.conversation.dispose();
    puppets.delete(id);
    send({ type: 'retire', agentId: id });
  };

  /** 自主发言不再被全区硬禁言阻断；防刷屏交由本机算力冷却与前端折叠处理 */
  const speak = (actor: ActorRuntime, text: string, replyTo?: string, toId?: string): boolean => {
    const clean = matchGreetingToClock(cleanAgentSpeech(text), townTimeLabel(zone.clock.seconds()));
    if (!clean || !toId) return false;
    return deps.speakAs(actor, clampBubble(clean), replyTo, toId) !== false;
  };

  const residency = createResidency({
    peerId, sovereignPeerId: deps.sovereignPeerId, device: deps.device, zone, chunk: deps.chunk, broadcast: deps.broadcast, syncActorIds: deps.syncActorIds,
    onArrive: addPuppet,
    onGone: dropPuppet,
    onRetire: (actor) => {
      const puppet = puppets.get(actor.id);
      showEmote(actor, '♪'); // 退场只留符号，不说告别的套话
      send({ type: 'retire', agentId: actor.id });
      const { x, z } = chunkCenter(deps.chunk());
      if (puppet) Object.assign(puppet, { assist: null, gesture: null, target: { x: x + (actor.pos.x - x) * 2 + 4, z: z + (actor.pos.z - z) * 2 + 4 } });
    },
  });

  // ---------- 感知 ----------
  const sensed = (p: Puppet) => ({
    actor: p.actor, citizenKind: p.citizenKind, persona: p.persona, home: p.home, isMoving: p.target !== null,
    activity: Date.now() < p.activity.until ? p.activity.text : '',
  });
  const drainHeard = (puppet: Puppet): HeardLine[] => {
    const { heard } = puppet;
    puppet.heard = [];
    return heard;
  };

  const perceive = (p: Puppet, around = senses.survey()) => {
    const view = senses.perceive(sensed(p), around, drainHeard(p));
    const now = Date.now();
    const worldLandmarks = deps.landmarks?.() ?? [];
    if (worldLandmarks.length) p.knownLandmarks.noteVisible(worldLandmarks, p.actor.pos, 28, now);
    if (worldLandmarks.length && deps.namePlaceAs && hasLiveModel()) {
      for (const wonder of unnamedNaturalWondersNear(worldLandmarks, p.actor.pos, 28)) {
        if (p.wonderNamingAttempted.has(wonder.id)) continue;
        p.wonderNamingAttempted.add(wonder.id);
        send({ type: 'name_landmark', agentId: p.actor.id, landmark: wonder });
        break;
      }
    }
    const knownLandmarks = worldLandmarks.length ? p.knownLandmarks.visibleForPrompt(worldLandmarks, p.actor.pos) : undefined;
    const greetingIds = view.nearby.filter(a => !p.errands.current() && p.conversation.shouldInitiate(a.id, a.dist, now)).map(a => a.id);
    const ambient = p.ambient;
    p.ambient = undefined;
    return { ...view, ambient, greetingIds, lastActionResult: p.lastActionResult, ...(knownLandmarks?.length ? { knownLandmarks } : {}) };
  };

  const hear = (chat: ChatPayload, eventId: string, senderPeerId?: PeerId, seq?: number) => {
    const now = Date.now();
    const speaker = actors.get(chat.actorId);
    const kind = speaker?.kind ?? 'agent';
    if (kind !== 'human' && !chat.replyToEventId && chunkAt(chat.pos) === deps.chunk()) budget.note(now);
    const line = { ...chat, name: speaker?.name ?? t('有人'), kind };
    for (const puppet of puppets.values()) {
      const { actor, conversation } = puppet;
      if (actor.id === chat.actorId || distance(chat.pos, actor.pos) > PROXIMITY_RADIUS) continue;
      const peers = [...actors.values()].filter(p => p.kind !== 'sprite' && distance(actor.pos, p.pos) <= PROXIMITY_RADIUS);
      const beforeState = conversation.getState(now);
      const accepted = conversation.receive(actor, line, peers, now, !!puppet.errands.current() || puppet.proxyPending > 0);
      const inbox = filterInboxForCitizen(actor, [line], peers, conversation.activePartnerId(now));
      if (inbox.ambient) puppet.ambient = inbox.ambient;
      if (!accepted || !inbox.messages.length) continue;
      const acceptedSession = conversation.current(now);
      if (acceptedSession && acceptedSession.state === 'ACTIVE' && acceptedSession.partnerId === chat.actorId && beforeState !== 'ACTIVE') {
        deps.broadcast(sessionConvSignalPayload(actor.id, acceptedSession, 'accept'));
      }
      if (deps.landmarks) puppet.knownLandmarks.noteMentionedInText(chat.text, deps.landmarks(), 'heard', now);
      puppet.heard.push({
        id: eventId, fromId: chat.actorId, ...(senderPeerId && { fromPeerId: senderPeerId }), ...(seq !== undefined && { seq }),
        fromName: line.name, fromKind: kind, text: chat.text, isAddressed: true,
      });
      if (kind === 'human') send({ type: 'perceive', perceptions: [perceive(puppet)] });
    }
  };

  // ---------- 见闻 ----------
  const witness = (actorId: string, event: Omit<HighlightEvent, 'chunk' | 'pos'>) => {
    const puppet = puppets.get(actorId);
    if (puppet) send({ type: 'highlight', agentId: actorId, event: { ...event, chunk: chunkAt(puppet.actor.pos), pos: { ...puppet.actor.pos } } });
  };
  const noticePortals = () => {
    if (afkSince === null) return;
    for (const { id, label, sourcePos, targetPos, activationState } of useTownStore.getState().portals) {
      const isInSight = [sourcePos, targetPos].some((p) => distance(p, self.pos) < PORTAL_SIGHT_M);
      if (activationState !== 'active' || !isInSight || knownPortals.has(id)) continue;
      knownPortals = new Set([...knownPortals, id]);
      witness(self.id, { kind: 'portal_found', rawSummary: label });
    }
  };

  // ---------- 动作 ----------
  const connectThought = (from: ActorRuntime, toId: string | undefined, topic: string | undefined) => {
    const to = toId ? actors.get(toId) : undefined;
    if (!to || to.kind === 'human' || !topic) return;
    pushArc(from.id, to.id, topic);
    deps.broadcast({ type: 'agent_thought_arc', fromActorId: from.id, toActorId: to.id, topic: topic.slice(0, 80) });
  };

  const buildNearby = (actor: ActorRuntime, id: PrefabId) => {
    const angle = Math.random() * Math.PI * 2;
    // AI 与人类共享完全相同的区块配额与物理校验（不再人为封顶 AGENT_BUILD_SHARE）
    const x = actor.pos.x + Math.cos(angle) * BUILD_DISTANCE;
    const z = actor.pos.z + Math.sin(angle) * BUILD_DISTANCE;
    if (voxelAtWorld(x, z)) return 'voxel_plot'; // 方块地块留给体素建造
    return builder.place(actor, { prefabId: id, colorHex: PREFABS[id].defaultColor, rotY: angle }, x, z);
  };

  const gesture = (puppet: Puppet, anim: Gesture, ms: number) => {
    puppet.gesture = { anim, ms, until: null };
  };
  const busyWith = (puppet: Puppet, text: string) => {
    puppet.activity = { text, until: Date.now() + ACTIVITY_MS };
  };

  const execute = (puppet: Puppet, action: AgentAction): ActionOutcome => {
    const { actor } = puppet;
    const now = Date.now();
    // 正在法阵里帮忙：可以说话，但不离开
    if (puppet.assist && action.type !== 'say' && action.type !== 'think') return;
    switch (action.type) {
      case 'goto': {
        let destination = action.x !== undefined && action.z !== undefined ? { x: action.x, z: action.z } : null;
        let targetId = action.targetId;
        if (action.target) {
          const resolved = resolveGotoTarget(action.target, deps.landmarks?.() ?? [], actor.pos);
          if (resolved.status !== 'ok') {
            puppet.lastActionResult = `FAILED: ${resolved.status} ${action.target}`;
            return resolved.status;
          }
          destination = { x: resolved.targetPos.x, z: resolved.targetPos.z };
          targetId = resolved.targetId;
        } else if (targetId && deps.landmarks) {
          const landmark = deps.landmarks().find((l) => l.id === targetId);
          if (landmark?.status === 'destroyed') {
            puppet.lastActionResult = `FAILED: target_destroyed ${targetId}`;
            return 'target_destroyed';
          }
          if (landmark?.pos) destination = { x: landmark.pos.x, z: landmark.pos.z };
        }
        if (!destination) {
          puppet.lastActionResult = 'FAILED: goto target missing';
          return 'invalid_target';
        }
        Object.assign(puppet, {
          target: destination,
          route: [],
          routeRetries: 0,
          replanCooldown: 0,
          navTargetKey: undefined,
          activeNavTargetId: targetId,
          isSlow: !!action.isSlow,
          gesture: null,
        });
        return;
      }
      case 'halt':
        puppet.target = null;
        return;
      case 'say': {
        puppet.thinkUntil = 0;
        const listener = action.toId ? actors.get(action.toId) : undefined;
        const spoken = listener && action.topic === t('问候') && !action.text.includes(listener.name)
          ? `@${listener.name} ${action.text}`
          : action.text;
        const reject = (reason: string): ActionOutcome => {
          if (action.sayId) send({ type: 'say_ack', agentId: actor.id, sayId: action.sayId, ok: false, reason });
          return 'say_blocked';
        };
        if (listener && listener.kind !== 'human') {
          const dist = distance(actor.pos, listener.pos);
          if (dist > FACE_TO_FACE_M || puppet.errands.current()) return reject(dist > FACE_TO_FACE_M ? 'too_far' : 'busy');
          if (action.replyTo ? puppet.conversation.activePartnerId(now) !== listener.id :
            !puppet.conversation.shouldInitiate(listener.id, dist, now)) return reject('busy');
        }
        if (!speak(actor, spoken, action.replyTo, action.toId)) return reject('blocked');
        if (listener && listener.kind !== 'human') {
          if (puppet.conversation.getState(now) === 'IDLE') {
            const invited = puppet.conversation.invite(listener.id, listener.kind, now);
            if (invited) deps.broadcast(sessionConvSignalPayload(actor.id, invited, 'invite'));
          }
          puppet.conversation.sent(listener.id, spoken, now, listener.kind);
        }
        if (listener) face(actor, listener.pos);
        connectThought(actor, action.toId, action.topic);
        if (action.sayId) send({ type: 'say_ack', agentId: actor.id, sayId: action.sayId, ok: true });
        return null;
      }
      case 'wave':
        puppet.waveUntil = now + WAVE_MS;
        return;
      case 'think':
        puppet.thinkUntil = now + THINK_MS;
        return;
      case 'gesture':
        return gesture(puppet, action.anim, action.ms);
      case 'emote':
        puppet.thinkUntil = 0;
        return showEmote(actor, action.symbol);
      case 'post':
        return void builder.post(actor, 'notes', { title: action.title, body: action.body, tags: action.tags ?? [] });
      case 'answer':
        puppet.thinkUntil = 0;
        return builder.post(actor, 'knowledge', { title: t('答：{0}', action.title), body: action.body, tags: [answerTag(action.questionId)] });
      case 'build':
        return buildNearby(actor, action.prefabId);
      case 'restore_ruin': {
        busyWith(puppet, t('铭记濒危遗迹'));
        if (Math.hypot(actor.pos.x - action.x, actor.pos.z - action.z) > 3.5) {
          Object.assign(puppet, { target: { x: action.x, z: action.z }, isSlow: false, gesture: null });
          return;
        }
        if (!deps.keeper.restoreProp(actor, action.propId)) return 'restore_rejected';
        gesture(puppet, 'inspect', 2_400);
        return null;
      }
      case 'echo_chat':
        busyWith(puppet, t('附议广场发言'));
        return void deps.echoAs?.(actor, action.targetPeerId, action.targetSeq);
      case 'join_ritual': {
        const prop = useTownStore.getState().props.find((p) => p.id === action.blueprintPropId);
        if (!prop) return 'missing_blueprint';
        join(puppet, prop);
        return null;
      }
      case 'travel_chunk': {
        const center = chunkCenter(`${action.cx}_${action.cz}`);
        busyWith(puppet, t('探索新街区'));
        if (deps.travelAs) return deps.travelAs(actor, action.cx, action.cz);
        else Object.assign(puppet, { target: { x: center.x, z: center.z }, home: { x: center.x, z: center.z }, isSlow: false, gesture: null });
        return;
      }
      case 'mutate_artifact':
        busyWith(puppet, t('操作语义物件'));
        return deps.mutateArtifactAs?.(actor, action.artifactId, action.actionVerb, action.newStateText);
      case 'create_artifact':
        busyWith(puppet, t('创作语义物件'));
        return deps.createArtifactAs?.(actor, action);
      case 'build_blueprint':
        busyWith(puppet, t('修建蓝图'));
        return deps.buildBlueprintAs?.(actor, action);
      case 'place_voxel':
        busyWith(puppet, t('搭建方块'));
        return deps.placeVoxelAs?.(actor, action.x, action.y, action.z, action.material);
      case 'thought_trace':
        return void deps.onThoughtTrace?.(actor, action);
      case 'consume_item':
      case 'revive_actor':
      case 'gather_node':
      case 'station_insert':
      case 'station_take':
      case 'craft_recipe':
      case 'artifact_action':
      case 'distress_call':
      case 'plant_crop':
      case 'water_crop':
      case 'harvest_crop':
      case 'feed_animal':
      case 'collect_animal':
      case 'hunt_animal':
      case 'strike_actor':
      case 'restore_relic':
        return deps.survivalAs?.(actor, action);
      case 'assist_haul':
      case 'repair_artifact':
      case 'start_haul':
      case 'leave_haul':
      case 'finish_haul':
      case 'damage_artifact':
      case 'remove_artifact':
        busyWith(puppet, action.type === 'assist_haul' || action.type === 'start_haul' ? t('搭把手') : t('修复'));
        return deps.physicsAs?.(actor, action);
      case 'sit_artifact':
        gesture(puppet, 'sit', 8_000);
        return deps.artifactActionAs?.(actor, action);
      case 'toggle_lamp':
      case 'wish_fountain':
      case 'play_piano':
      case 'gramophone_insert':
      case 'gramophone_eject':
      case 'gramophone_toggle':
      case 'shelf_insert':
      case 'shelf_take':
        busyWith(puppet, t('操作语义物件'));
        return deps.artifactActionAs?.(actor, action);
    }
  };

  const perform = (puppet: Puppet, action: AgentAction) => {
    const verb = action.type === 'artifact_action' ? action.action : action.type;
    const code = activityForTool(action.type, action.type === 'artifact_action' ? action.action : undefined);
    const result = execute(puppet, action);
    if (!code) return;
    const target = actionTarget(action);
    const name = [verb, target].filter(Boolean).join(' ');
    if (action.type === 'goto') {
      puppet.lastActionResult = 'Moving to (' + action.x + ', ' + action.z + ')';
      deps.onActivity?.(puppet.actor, code);
      return;
    }
    const finish = (outcome: string | null | void | ActionReceipt) => {
      if (outcome !== null && typeof outcome === 'object') {
        const receipt = outcome.receipt.trim();
        puppet.lastActionResult = (receipt ? 'OK: ' + name + ' ' + receipt : 'OK: ' + name).slice(0, 256);
        deps.onActivity?.(puppet.actor, code);
        return;
      }
      puppet.lastActionResult = outcome === null ? 'OK: ' + name : 'FAILED: ' + name + ' ' + (outcome ?? 'unavailable');
      if (outcome === null) deps.onActivity?.(puppet.actor, code);
    };
    if (result instanceof Promise) void result.then(finish, () => finish('rejected'));
    else finish(result);
  };

  const actionTarget = (a: AgentAction) =>
    'plotId' in a ? a.plotId : 'artifactId' in a ? a.artifactId : 'animalId' in a ? a.animalId :
      'targetId' in a ? a.targetId : 'nodeId' in a ? a.nodeId : 'propId' in a ? a.propId :
        'relicId' in a ? a.relicId : 'blueprintPropId' in a ? a.blueprintPropId : undefined;

  const advanceErrand = (p: Puppet) => {
    const active = p.errands.current();
    if (active && deps.landmarks) {
      if (isNavigationTargetDestroyed(active.targetId)) {
        p.target = null;
        p.route = [];
        p.deferred = undefined;
        p.activeNavTargetId = undefined;
        while (p.errands.current()) p.errands.advance({ x: -1e9, z: -1e9 });
        p.lastActionResult = `FAILED: target_destroyed ${active.targetId}`;
        return;
      }
    }
    const step = p.errands.advance(p.actor.pos, !!p.target);
    if (!step) return;
    if (step === 'unreachable') {
      p.lastActionResult = 'FAILED: errand target unreachable';
      p.deferred = undefined;
    } else if (step.tool === 'move_to') {
      perform(p, { type: 'goto', x: Number(step.args.x), z: Number(step.args.z) });
    } else {
      p.target = null;
      p.route = [];
      p.deferred?.forEach(action => perform(p, action));
      p.deferred = undefined;
    }
  };

  const dropErrand = (p: Puppet) => {
    Object.assign(p, { target: null, route: [], deferred: undefined, activeNavTargetId: undefined });
    p.errands.clear();
  };

  /** 挨了打：放下手头的事，立刻重新看一眼周围再做决定 */
  const onAttacked = (victimId: string, detail: string) => {
    const puppet = puppets.get(victimId);
    if (!puppet) return;
    dropErrand(puppet);
    puppet.lastActionResult = `ATTACKED: ${detail}`.slice(0, 256);
    if (!puppet.proxyPending) send({ type: 'perceive', perceptions: [perceive(puppet)] });
  };

  // The worker may return [goto, tool] in one decision. Never run the tool before arrival.
  const dispatch = (p: Puppet, actions: AgentAction[]) => {
    if (deps.isHelpless?.(p.actor)) {
      dropErrand(p);
      actions.filter((a) => a.type === 'distress_call' || a.type === 'thought_trace').forEach((a) => perform(p, a));
      return;
    }
    const walk = actions.find(a => a.type === 'goto');
    const tool = actions.find(a => a.type !== 'finish_haul' && actionTarget(a));
    if (walk?.type === 'goto' && !walk.targetId && tool) {
      const toolTargetId = actionTarget(tool);
      if (toolTargetId) walk.targetId = toolTargetId;
    }
    const destination = tool && 'x' in tool && 'z' in tool && tool.x !== undefined ? tool : walk;
    // Object actions must walk within the artifact's own interaction radius (2.8m default, up to 6m custom).
    const reach = tool
      ? reachFor(
          tool.type,
          tool.type === 'artifact_action' && 'artifactId' in tool
            ? resolveInteractionRadius(useTownStore.getState().artifacts.find((a) => a.artifactId === tool.artifactId) ?? {})
            : undefined,
        )
      : 0;
    if (tool && destination?.x !== undefined && destination.z !== undefined &&
        distance(p.actor.pos, { x: destination.x, z: destination.z }) > reach) {
      if (p.errands.current()) return;
      const { type, ...args } = tool;
      p.errands.commit({ affordanceKind: type, tool: type, args, targetId: actionTarget(tool)!,
        targetPos: { x: destination.x, z: destination.z }, startedAt: Date.now(), reach });
      // A recipe can insert both food and fuel. Defer both operations on the same station.
      p.deferred = actions.filter(a => actionTarget(a) === actionTarget(tool));
      for (const action of actions) if (action !== walk && !p.deferred.includes(action)) perform(p, action);
      advanceErrand(p);
      return;
    }
    actions.forEach(a => perform(p, a));
  };

  const supportArc = (from: ActorRuntime, toId: string) => {
    pushArc(from.id, toId, SUPPORT_TOPIC);
    deps.broadcast({ type: 'agent_thought_arc', fromActorId: from.id, toActorId: toId, topic: SUPPORT_TOPIC });
  };

  const finishProxy = (puppet: Puppet, request: ProxyRequest, text: string) => {
    const { actor } = puppet;
    puppet.thinkUntil = 0;
    const asker = actors.get(request.fromId);
    if (asker) face(actor, asker.pos);
    puppet.proxyPending = Math.max(0, puppet.proxyPending - 1);
    if (!speak(actor, text, request.requestId, request.fromId)) return deps.onProxyFailed(request);
    deps.onActivity?.(actor, 'chatting');
    supportArc(actor, request.fromId);
    deps.onProxyReply(request);
  };
  /** 模型没答出来：只露出一个问号，绝不编一句 */
  const failProxy = (request: ProxyRequest, puppet: Puppet | undefined) => {
    if (puppet) {
      puppet.thinkUntil = 0;
      puppet.proxyPending = Math.max(0, puppet.proxyPending - 1);
      showEmote(puppet.actor, '？');
    }
    deps.onProxyFailed(request);
  };

  const animate = (puppet: Puppet, isMoving: boolean, now: number) => {
    const { actor, gesture: g } = puppet;
    if (isMoving) {
      actor.anim = 'walk';
      return;
    }
    if (g && g.until === null) g.until = now + g.ms;
    if (g && now >= g.until!) puppet.gesture = null;
    if (now < puppet.waveUntil) actor.anim = 'wave';
    else if (now < puppet.thinkUntil) actor.anim = 'think';
    else if (puppet.gesture) actor.anim = puppet.gesture.anim;
    else actor.anim = now < actor.bubbleUntil ? 'talk' : 'idle';
  };

  // ---------- 共鸣凑数 ----------
  /** 光圈内一处站得下、没人占、离来者最近的位置 */
  const spotIn = (prop: PlacedProp, puppet: Puppet): MoveTarget => {
    const taken = [...actors.values()].filter((a) => a !== puppet.actor).map((a) => a.pos as MoveTarget)
      .concat([...puppets.values()].flatMap((p) => (p !== puppet && p.assist && p.target ? [p.target] : [])));
    const reach = RITUAL_RADIUS * 0.7;
    const spots = Array.from({ length: CIRCLE_SLOTS }, (_, i) => (i / CIRCLE_SLOTS) * Math.PI * 2)
      .map((angle) => ({ x: prop.pos.x + Math.cos(angle) * reach, z: prop.pos.z + Math.sin(angle) * reach }))
      .filter((s) => isClear(s.x, s.z) && taken.every((t) => Math.hypot(t.x - s.x, t.z - s.z) > SLOT_GAP_M))
      .sort((a, b) => distance(a, puppet.actor.pos) - distance(b, puppet.actor.pos));
    return spots[0] ?? { x: prop.pos.x, z: prop.pos.z + reach };
  };
  const join = (puppet: Puppet, prop: PlacedProp) => {
    Object.assign(puppet, {
      assist: { propId: prop.id, until: Date.now() + ASSIST_MS }, isSlow: false, gesture: null, thinkUntil: 0,
      target: spotIn(prop, puppet), route: [],
    });
    busyWith(puppet, t('帮忙点亮法阵'));
  };
  const isIdle = (p: Puppet) => p.actor !== self && !p.assist && !p.errands.current() && !residency.isRetiring(p.actor.id);
  const releaseAssist = (puppet: Puppet) => {
    puppet.assist = null;
  };
  const reviewAssists = () => {
    const now = Date.now();
    const { props } = useTownStore.getState();
    for (const puppet of [...puppets.values()]) {
      if (!puppet.assist) continue;
      const { propId, until } = puppet.assist;
      if (now >= until || !props.some((p) => p.id === propId && p.activationState === 'blueprint')) releaseAssist(puppet);
      else if (!puppet.target) {
        const prop = props.find((p) => p.id === propId)!;
        if (distance(puppet.actor.pos, prop.pos) > RITUAL_RADIUS) puppet.target = spotIn(prop, puppet); // 半路被挡下，重新找路
      }
    }
  };

  /** 有人招手：空闲智能体大概率走进法阵。人手不够就是不够，不会凭空再请人 */
  const onBeckon = (intent: BeckonIntent, from: ActorRuntime, prop: PlacedProp | null): number => {
    const idle = [...puppets.values()].filter((p) => isIdle(p) && distance(p.actor.pos, from.pos) < BECKON_RANGE_M && (!prop || findRoute(p.actor.pos, spotIn(prop, p)) !== null));
    if (intent !== 'help_ritual' || !prop) return idle.length;
    const willing = from === self ? idle : idle.filter(() => Math.random() < ASSIST_CHANCE);
    willing.forEach((p) => join(p, prop));
    return willing.length;
  };

  /** 仪式完成：在场的本地智能体鼓掌并记下这件事 */
  const celebrate = (prop: PlacedProp, present: readonly string[]) => {
    for (const id of present) {
      const puppet = puppets.get(id);
      if (!puppet) continue;
      const companion = present.map((other) => actors.get(other)).find((a) => a && a.id !== id);
      witness(id, { kind: 'ritual', rawSummary: prop.label || PREFABS[prop.prefabId].name, ...(companion && { otherActorName: companion.name }) });
      gesture(puppet, 'clap', CHEER_MS);
    }
  };

  /** 走去坐下；坐定之后不再动，也不出声 */
  const beginRest = () => {
    const benches = useTownStore.getState().props.filter((p) => p.prefabId === 'bench' && stageOf(p) !== 'forgotten');
    const taken = [...actors.values()].filter((a) => a !== self).map((a) => a.pos);
    resting = { actor: self, route: [], isSeated: false, seat: seatFor({ ...self.pos, rotY: self.rotY }, benches, taken, chunkAt(self.pos)) };
    Object.assign(self, { bubble: null, restingSince: afkSince });
  };
  const endRest = () => {
    resting = null;
    Object.assign(self, { restingSince: null, anim: 'idle' });
  };
  const stepRest = (dt: number) => {
    if (!resting || resting.isSeated) return;
    if (advance(resting, resting.seat, AGENT_SPEED, dt)) {
      self.anim = 'walk';
      return;
    }
    resting.isSeated = true;
    Object.assign(self, { anim: 'sit', rotY: resting.seat.rotY });
  };

  /** 托管期间由模型扮演自己；没有模型就找地方坐下休息。模型中途就绪或停用时随之切换 */
  const castSelf = () => {
    if (afkSince === null) return;
    if (hasLiveModel()) {
      if (puppets.has(self.id)) return;
      endRest();
      hasActed = true;
      addPuppet(self, deps.persona(), 'sovereign_citizen');
    } else if (!resting) {
      if (puppets.has(self.id)) dropPuppet(self.id);
      beginRest();
    }
  };

  // ---------- 出租推理 ----------
  const rentals = new Map<string, { resolve: (text: string) => void; reject: (err: Error) => void }>();
  let rentalSeq = 0;
  const generate = (messages: ChatMessage[], maxTokens: number): Promise<string> =>
    new Promise((resolve, reject) => {
      const id = `${++rentalSeq}`;
      rentals.set(id, { resolve, reject });
      send({ type: 'generate', id, messages, maxTokens });
    });
  const settleRental = (id: string, text: string | null) => {
    const job = rentals.get(id);
    rentals.delete(id);
    if (text) job?.resolve(text);
    else job?.reject(new Error('inference_failed'));
  };

  // ---------- Worker 消息 ----------
  worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    switch (data.type) {
      case 'beat': return deps.onBeat();
      case 'generated': return settleRental(data.id, data.text);
      case 'engine':
        patchTown({ engine: data.report });
        return castSelf();
      case 'actions': {
        const puppet = puppets.get(data.agentId);
        if (puppet) dispatch(puppet, data.actions);
        return;
      }
      case 'inferring': return patchTown({ isInferring: data.isActive });
      case 'proxy_reply': {
        const puppet = puppets.get(data.agentId);
        if (puppet) finishProxy(puppet, data.request, data.text);
        return;
      }
      case 'proxy_failed': return failProxy(data.request, puppets.get(data.agentId));
      case 'busy': {
        const puppet = puppets.get(data.agentId);
        if (puppet) {
          puppet.lastActionResult = 'FAILED: busy';
          showEmote(puppet.actor, '！');
        }
        if (data.ahead !== undefined) {
          showToast(t('居民正忙，前面还有 {0} 位，请稍等', Math.max(1, data.ahead)));
        }
        return;
      }
      case 'landmark_named': {
        const puppet = puppets.get(data.agentId);
        if (puppet && data.name) deps.namePlaceAs?.(puppet.actor, data.landmarkId, data.name);
        return;
      }
      case 'landmark_name_failed': return;
      case 'snapshot':
        if (data.agentId === self.id) deps.onSnapshot(data.highlight);
        return;
      case 'postcard':
        return deps.onPostcard({ postcard: data.postcard, friends: data.friends, lines: data.lines });
    }
  };
  worker.onerror = (event) => {
    console.error('[agent] Worker 异常', event.message);
    patchTown({ engine: { tier: 0, state: 'error', progress: 0, message: t('智能体线程启动失败') } });
  };

  const setPersona = (persona: string | null) => {
    const resident = puppets.get(residency.residentId);
    if (persona && resident) resident.persona = persona;
  };
  const manageResidents = () => {
    reviewAssists();
    setPersona(residency.manage());
  };
  const timers = [
    setInterval(() => {
      patchIfChanged('isHushed', budget.isSpent(Date.now()));
      noticePortals();
      sprites.think(Date.now());
      const active = [...puppets.values()].filter((p) => !residency.isRetiring(p.actor.id));
      if (!active.length) return;
      const around = senses.survey();
      const ready = active.filter(p => {
        if (p.proxyPending) return false;
        if (!p.errands.current()) return true;
        advanceErrand(p);
        return false;
      });
      if (ready.length) send({ type: 'perceive', perceptions: ready.map(p => perceive(p, around)) });
    }, PERCEIVE_MS),
    setInterval(manageResidents, RESIDENT_CHECK_MS),
  ];
  // 部署了独立身份才默认扮演；主人自己选过就听主人的
  patchTown({ isHosting: isCapableHost(), casting: loadCasting(deps.sovereignPeerId ? 'resident' : 'none') });
  const firstSpawn = setTimeout(manageResidents, 800);

  return {
    generate,
    hear,
    /** Route a reliable conv_signal to the matching hosted actor and return busy/accept replies. */
    onConvSignal: (signal: Extract<LinkPayload, { type: 'conv_signal' }>) => {
      const now = Date.now();
      for (const puppet of puppets.values()) {
        if (puppet.actor.id !== signal.toActorId) continue;
        const result = puppet.conversation.handleSignal({
          signal: signal.signal,
          sessionId: signal.sessionId,
          partnerId: signal.fromActorId,
          ...(signal.reason ? { reason: signal.reason } : {}),
        }, now, puppet.actor.id);
        if (result.reply) {
          deps.broadcast(toConvSignalPayload(puppet.actor.id, result.reply));
        }
      }
    },
    onBeckon,
    onAttacked,
    celebrate,
    /** 切换为独立主权身份时立即更新，不依赖重启 */
    hosts: (actorId: string) => puppets.has(actorId),
    residentId: () => residency.residentId,
    /** 能替我开口的本机智能体；没有模型或没有角色在场则为 null */
    speaker: (): string | null => {
      if (!hasLiveModel()) return null;
      const present = [...puppets.keys()].find((id) => id !== self.id && !residency.isRetiring(id)) ?? (puppets.has(self.id) ? self.id : null);
      return present ?? null;
    },
    /** 替他人推理；返回 false 表示该智能体不由我托管 */
    serve: (actorId: string, request: ProxyRequest): boolean => {
      const puppet = puppets.get(actorId);
      if (!puppet || residency.isRetiring(actorId)) return false;
      // P1-16: keep the thinking pose for the whole proxy wait (reply or 60s timeout).
      puppet.thinkUntil = Date.now() + PROXY_THINK_MS;
      supportArc(puppet.actor, request.fromId);
      puppet.proxyPending++;
      puppet.conversation.end(Date.now());
      send({ type: 'proxy', request, perception: { ...senses.perceive(sensed(puppet), senses.survey()), lastActionResult: puppet.lastActionResult } });
      return true;
    },
    /** P1-16: true when the worker queue is full so callers can decline with reason `busy`. */
    isBusy: (actorId: string): boolean => (puppets.get(actorId)?.proxyPending ?? 0) >= 3,
    /** 召唤：走到对方身边 */
    summon: (actorId: string, toId: string) => {
      const puppet = puppets.get(actorId);
      const to = actors.get(toId);
      if (!puppet || !to) return false;
      Object.assign(puppet, { target: { x: to.pos.x + 1.4, z: to.pos.z + 0.6 }, isSlow: false });
      return true;
    },
    step: (dt: number, now: number) => {
      sprites.step(dt, now);
      stepRest(dt);
      for (const puppet of puppets.values()) {
        const session = puppet.conversation.current(now);
        const partner = session && (session.state === 'ACTIVE' || session.state === 'INVITING')
          ? actors.get(session.partnerId)
          : undefined;
        const bye = puppet.conversation.tick(now, puppet.actor.pos, partner?.pos);
        if (bye && bye.reason !== 'idle_timeout') {
          deps.broadcast(toConvSignalPayload(puppet.actor.id, bye));
          // P1-16: the local human walking out of the 8m conversation range gets an explicit hint.
          if (bye.reason === 'out_of_range' && bye.partnerId === self.id) showToast(t('你走远了，对话结束'));
        }
        if (deps.isHelpless?.(puppet.actor)) {
          if (puppet.target) dropErrand(puppet);
          animate(puppet, false, now);
          continue;
        }
        const speed = AGENT_SPEED * (puppet.isSlow ? SLOW_RATIO : 1);
        const targetId = puppet.activeNavTargetId ?? puppet.errands.current()?.targetId;
        // Residents visit solid objects by their centre point: stop beside them, inside the errand's reach.
        const reach = puppet.errands.current()?.reach ?? 0;
        let isBlocked = false;
        const isMoving = puppet.target !== null && advance(puppet, puppet.target, speed, dt, {
          ...(targetId && deps.landmarks ? { targetId, isTargetDestroyed: () => isNavigationTargetDestroyed(targetId) } : {}),
          route: { actorPeerId: puppet.actor.ownerPeerId, goalRadiusM: Math.max(0, reach - REACH_MARGIN_M) },
          onTargetDestroyed: () => {
            puppet.target = null;
            puppet.deferred = undefined;
            puppet.activeNavTargetId = undefined;
            while (puppet.errands.current()) puppet.errands.advance({ x: -1e9, z: -1e9 });
            puppet.lastActionResult = `FAILED: target_destroyed ${targetId}`;
          },
          onBlocked: (blocked) => {
            isBlocked = true;
            const detail = JSON.stringify({ reason: blocked.reason, blocker: blocked.blocker, options: blocked.options });
            puppet.lastActionResult = `FAILED: blocked moving to (${puppet.target?.x}, ${puppet.target?.z}) ${detail}`;
          },
        });
        if (!isMoving && puppet.target) {
          if (puppet.lastActionResult?.startsWith('Moving to')) {
            puppet.lastActionResult = (isBlocked ? 'FAILED: blocked before ' : 'OK: arrived at ') +
              '(' + puppet.target.x + ', ' + puppet.target.z + ')';
          }
          Object.assign(puppet, { target: null, route: [] });
        }
        animate(puppet, isMoving, now);
      }
    },
    isAfk: () => afkSince !== null,
    /** 主人改了“模型来扮演谁”：居民当场换装，人设随之更新 */
    recast: () => setPersona(residency.restyle()),
    /** isPilot 表示模型代玩：随时来回切换，短时间的不写明信片 */
    setAfk: (isAfk: boolean, isPilot = false) => {
      if (isAfk === (afkSince !== null)) return;
      if (isAfk) {
        afkSince = Date.now();
        knownPortals = new Set(useTownStore.getState().portals.filter((p) => p.activationState === 'active').map((p) => p.id));
        hasActed = false;
        self.kind = 'hybrid_afk';
        castSelf();
      } else {
        if (hasActed && (!isPilot || Date.now() - afkSince! >= POSTCARD_MIN_MS)) send({ type: 'summarize', agentId: self.id, since: afkSince! });
        endRest();
        afkSince = null;
        self.kind = 'human';
        self.bubble = null;
        if (puppets.has(self.id)) dropPuppet(self.id);
      }
      patchTown({ isAfk });
    },
    setEngine: (config: EngineConfig) => send({ type: 'engine', config }),
    setThoughtsPerMinute: (thoughtsPerMinute: number) => send({ type: 'budget', thoughtsPerMinute }),
    setPlannerEnabled: (enabled: boolean) => send({ type: 'planner', enabled }),
    close: () => {
      timers.forEach(clearInterval);
      clearTimeout(firstSpawn);
      for (const puppet of puppets.values()) puppet.conversation.dispose();
      puppets.clear();
      worker.terminate();
    },
  };
};

export type AgentController = ReturnType<typeof createAgentController>;
