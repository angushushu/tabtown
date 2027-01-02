import type { AgentAction, ArtifactBrief, BlueprintBrief, HeardLine, NoteBrief, Perception, RuinBrief } from '../types';
import {
  buildCoreAffordances,
  formatCoreOptionForTrace,
  MAX_AFFORDANCES,
  pickSmallvilleArtifact as pickCoreSmallvilleArtifact,
  type AffordanceLabels,
  type AffordanceArtifact,
  type CoreAffordanceOption,
  COUNTER_ATTACK_RANGE_M,
  HUNT_HUNGER,
} from '../../../packages/core/src/agent/affordances';
import { reachFor } from '../../../packages/core/src/agent/errand';
import { resolveInteractionRadius } from '../../../packages/core/src/protocol/traits';
import { ConversationManager, FACE_TO_FACE_M, MAX_DYADIC_TURNS, PAIR_COOLDOWN_MS } from '../../../packages/core/src/agent/conversation';
import { getSmallvilleTemplate } from '../../../packages/core/src/protocol/smallvilleCatalog';
import { ANIMAL_SPECS, isAnimalSpecies } from '../../../packages/core/src/protocol/ecology';
import { t } from '../../i18n';
import { browserArtifactAffordanceLabels, browserArtifactCopy } from '../artifactText';

/**
 * 居民的行动决策与 Affordance Menu（有限选项菜单）：
 * - 兼容规则状态机 decide()，供测试与兜底使用；
 * - 接入真模型时，内核结合感知动态生成 3–5 个合法选项（含铭记遗迹、附议、参与共鸣、跨区块探索），
 *   小模型只需单选 { choiceIndex, speech? }，外部强脑可扩展结构化工具调用。
 * - 会话管理器在进入工作线程前按距离、收件人和会话状态筛选发言。
 */

const GREET_RADIUS = FACE_TO_FACE_M;
const GREET_COOLDOWN_MS = PAIR_COOLDOWN_MS;
const SPEAK_GAP_MS = 2_500;
export const MAX_TURNS_WITH_AGENT = MAX_DYADIC_TURNS;
/** 对人即时回应；智能体之间保持自然流畅节奏 */
const AGENT_REPLY_GAP_MS = 2_200;
const READ_INTERVAL_MS = 70_000;
const FIRST_READ_MS = 9_000;
const ANSWER_INTERVAL_MS = 25_000;
const BUILD_INTERVAL_MS = 10 * 60_000;
const RESTORE_COOLDOWN_MS = 60_000;
const ARRIVE_RADIUS = 3;
const WANDER_RADIUS = 11;

const BOARD = { x: 7.2, z: -6.4 };
const LIBRARY = { x: -17, z: -10 };
const FAREWELL_RE = /(再见|拜拜|先走了|回头聊|下次聊|bye|goodbye|see you|later)/i;

export interface Mind {
  bornAt: number;
  restUntil: number;
  spokeAt: number;
  greeted: Record<string, number>;
  readIds: string[];
  answeredIds: string[];
  restoredIds?: string[];
  echoedIds?: string[];
  errand: { kind: 'read' | 'answer'; note: NoteBrief } | null;
  nextReadAt: number;
  nextAnswerAt: number;
  nextBuildAt: number;
  nextRestoreAt?: number;
}

export const createMind = (now: number): Mind => ({
  bornAt: now,
  restUntil: now + 1_500,
  spokeAt: 0,
  greeted: {},
  readIds: [],
  answeredIds: [],
  restoredIds: [],
  echoedIds: [],
  errand: null,
  nextReadAt: now + FIRST_READ_MS,
  nextAnswerAt: now + ANSWER_INTERVAL_MS / 2,
  nextBuildAt: now + BUILD_INTERVAL_MS / 2,
  nextRestoreAt: now + 10_000,
});

/** 交给大模型的一次开口：为什么说、对谁说 */
export interface SpeechRequest {
  kind: 'reply' | 'answer' | 'greet' | 'comment';
  toName: string;
  toId?: string;
  prompt: string;
  /** 该请求对应 actions 中的哪一项 */
  actionIndex: number;
  isSwarm?: boolean;
}

export interface Decision {
  mind: Mind;
  actions: AgentAction[];
  speech: SpeechRequest | null;
}

/** 有限选项菜单条目（浏览器小模型只需返回 choiceIndex 与可选短发言，享有与人类/MCP 一致的建造与物件创造权能） */
export type AffordanceOption = CoreAffordanceOption<ArtifactBrief, RuinBrief, BlueprintBrief, NoteBrief, HeardLine>;

type Rng = () => number;

const near = (me: Perception, p: { x: number; z: number }, radius: number) =>
  Math.hypot(me.pos.x - p.x, me.pos.z - p.z) < radius;

/** 轻量话题收敛检测：告别或高度重复时自然散场 */
export const decideRelicRestore = (me: Perception, mind: Mind, now: number): Decision | null => {
  if (now < (mind.nextRestoreAt ?? 0)) return null;
  const faded = (me.fadedRelics ?? [])
    .filter((r) => (r.tier === 'faded' || r.tier === 'forgotten') && r.dist <= 12)
    .sort((a, b) => a.dist - b.dist)[0];
  if (!faded) return null;
  return {
    mind: {
      ...mind,
      restUntil: now + 5_000,
      nextRestoreAt: now + RESTORE_COOLDOWN_MS,
      restoredIds: [...(mind.restoredIds ?? []), faded.id].slice(-30),
    },
    actions: [
      ...(faded.dist > 2.6 ? [{ type: 'goto' as const, x: faded.x, z: faded.z, isSlow: true }] : []),
      { type: 'restore_relic' as const, relicId: faded.id, x: faded.x, z: faded.z },
    ],
    speech: null,
  };
};

export const isConversationConverged = (prevText: string | undefined, nextText: string): boolean => {
  const cleanNext = nextText.trim();
  if (!cleanNext) return true;
  if (prevText && FAREWELL_RE.test(prevText) && FAREWELL_RE.test(cleanNext)) return true;
  if (!prevText) return false;
  const a = prevText.trim().toLowerCase();
  const b = cleanNext.toLowerCase();
  return a === b || (a.length >= 6 && (a.includes(b) || b.includes(a)));
};

/** 旁听内容永不进入对话队列。 */
export const shouldAttend = (line: HeardLine, _rng?: Rng): boolean => line.isAddressed;

const pickSmallvilleArtifact = (me: Perception): ArtifactBrief | undefined =>
  pickCoreSmallvilleArtifact(me) as ArtifactBrief | undefined;

const decideReply = (me: Perception, mind: Mind, now: number, conversation?: ConversationManager): Decision | null => {
  const unheard = me.heard;
  const line = unheard.findLast(h => h.fromKind === 'human' && h.isAddressed) ?? unheard.findLast((h) => {
    if (h.fromKind === 'human') return h.isAddressed;
    if (!h.isAddressed) return false;
    if (now - mind.spokeAt < AGENT_REPLY_GAP_MS) return false;
    if (!conversation) return true;
    const state = conversation.getState(now);
    if (state === 'COOLDOWN' || state === 'INVITING') return false;
    const active = conversation.activePartnerId(now);
    if (active && active !== h.fromId) return false;
    const session = conversation.current(now);
    return !session || session.turns < MAX_TURNS_WITH_AGENT;
  });
  if (!line) return null;
  const topic = line.text.slice(0, 16);
  return {
    mind: {
      ...mind,
      spokeAt: now,
      restUntil: now + 4_000,
      greeted: { ...mind.greeted, [line.fromId]: now },
    },
    actions: [{ type: 'say', text: '', toId: line.fromId, topic, ...(line.id && { replyTo: line.id }) }],
    speech: { kind: 'reply', toName: line.fromName, toId: line.fromId, prompt: line.text, actionIndex: 0 },
  };
};

const decideGreeting = (me: Perception, mind: Mind, now: number): Decision | null => {
  if (now - mind.spokeAt < SPEAK_GAP_MS * 2) return null;
  const target = me.nearby.find((a) => a.kind !== 'sprite' && a.dist <= GREET_RADIUS && (me.greetingIds?.includes(a.id) ?? true) && now - (mind.greeted[a.id] ?? -Infinity) >= GREET_COOLDOWN_MS);
  if (!target) return null;
  const approach = target.dist > ARRIVE_RADIUS
    ? [{ type: 'goto' as const, x: target.pos.x + (me.pos.x - target.pos.x) * 0.35, z: target.pos.z + (me.pos.z - target.pos.z) * 0.35 }]
    : [];
  return {
    mind: { ...mind, spokeAt: now, restUntil: now + 5_000, greeted: { ...mind.greeted, [target.id]: now } },
    actions: [...approach, { type: 'wave' }, { type: 'say', text: '', toId: target.id, topic: t('问候') }],
    speech: { kind: 'greet', toName: target.name, toId: target.id, prompt: '', actionIndex: approach.length + 1 },
  };
};

const decideRuin = (me: Perception, mind: Mind, now: number): Decision | null => {
  if (now < (mind.nextRestoreAt ?? 0)) return null;
  const restored = new Set(mind.restoredIds ?? []);
  const ruin = me.ruins.find((r) => r.chunk === me.chunk && !restored.has(r.id));
  if (!ruin) return null;
  return {
    mind: { ...mind, nextRestoreAt: now + RESTORE_COOLDOWN_MS, restoredIds: [...restored, ruin.id].slice(-40), restUntil: now + 6_000 },
    actions: [{ type: 'restore_ruin', propId: ruin.id, x: ruin.x, z: ruin.z }],
    speech: null,
  };
};

const finishErrand = (me: Perception, mind: Mind, now: number): Decision | null => {
  const { errand } = mind;
  if (!errand) return null;
  const spot = errand.kind === 'read' ? BOARD : LIBRARY;
  if (!near(me, spot, ARRIVE_RADIUS)) {
    return me.isMoving ? { mind, actions: [], speech: null } : { mind, actions: [{ type: 'goto', ...spot }], speech: null };
  }
  const done = { ...mind, errand: null, spokeAt: now, restUntil: now + 4_000 };
  if (errand.kind === 'read') {
    return {
      mind: { ...done, readIds: [...mind.readIds, errand.note.id].slice(-50) },
      actions: [],
      speech: null,
    };
  }
  return {
    mind: { ...done, answeredIds: [...mind.answeredIds, errand.note.id].slice(-50) },
    actions: [{ type: 'answer', questionId: errand.note.id, title: errand.note.title, body: '' }],
    speech: { kind: 'answer', toName: errand.note.author, prompt: `${errand.note.title}\n${errand.note.body}`, actionIndex: 0 },
  };
};

const startErrand = (me: Perception, mind: Mind, now: number): Decision | null => {
  if (!me.isTownSquare) return null;
  const question = now >= mind.nextAnswerAt ? me.questions.find((q) => !mind.answeredIds.includes(q.id)) : undefined;
  if (question) {
    const next: Mind = { ...mind, errand: { kind: 'answer', note: question }, nextAnswerAt: now + ANSWER_INTERVAL_MS };
    return { mind: next, actions: [{ type: 'goto', ...LIBRARY }], speech: null };
  }
  const unread = now >= mind.nextReadAt ? me.notes.find((n) => !n.isMine && !mind.readIds.includes(n.id)) : undefined;
  if (!unread) return null;
  const next: Mind = { ...mind, errand: { kind: 'read', note: unread }, nextReadAt: now + READ_INTERVAL_MS };
  return { mind: next, actions: [{ type: 'goto', ...BOARD }], speech: null };
};

const SIT_CHANCE = 0.3;
const SIT_RADIUS = 6;

const wander = (me: Perception, mind: Mind, now: number, rng: Rng): Decision => {
  if (me.isTownSquare && now >= mind.nextBuildAt && me.kind === 'agent') {
    return { mind: { ...mind, nextBuildAt: now + BUILD_INTERVAL_MS }, actions: [{ type: 'build', prefabId: rng() < 0.5 ? 'tree' : 'bench' }], speech: null };
  }
  if (me.anchor && !near(me, me.anchor, 3)) {
    return { mind: { ...mind, restUntil: now + 5_000 }, actions: [{ type: 'goto', x: me.anchor.x, z: me.anchor.z }], speech: null };
  }
  const sv = pickSmallvilleArtifact(me);
  if (sv && rng() < 0.45) {
    const tpl = getSmallvilleTemplate(sv.catalogId);
    const qa = tpl?.quickActions[Math.floor(rng() * Math.max(1, (tpl.quickActions.length - 1)))] ?? tpl?.quickActions[0];
    if (qa) {
      return {
        mind: { ...mind, restUntil: now + 10_000 },
        actions: [
          { type: 'goto', x: sv.x, z: sv.z },
          { type: 'mutate_artifact', artifactId: sv.artifactId, actionVerb: qa.verb, newStateText: qa.stateText },
        ],
        speech: null,
      };
    }
  }
  const bench = me.furniture.find((f) => f.prefabId === 'bench' && near(me, f, SIT_RADIUS));
  if (bench && rng() < SIT_CHANCE) {
    return { mind: { ...mind, restUntil: now + 9_000 }, actions: [{ type: 'goto', x: bench.x, z: bench.z }, { type: 'gesture', anim: 'sit', ms: 8_000 }], speech: null };
  }
  const angle = rng() * Math.PI * 2;
  const radius = 5 + rng() * (WANDER_RADIUS - 5);
  return {
    mind: { ...mind, restUntil: now + 4_000 + rng() * 7_000 },
    actions: [{ type: 'goto', x: me.home.x + Math.cos(angle) * radius, z: me.home.z + Math.sin(angle) * radius }],
    speech: null,
  };
};

const approachThen = (me: Perception, at: { x: number; z: number }, action: AgentAction): AgentAction[] => [
  ...(Math.hypot(at.x - me.pos.x, at.z - me.pos.z) > reachFor(action.type) ? [{ type: 'goto' as const, x: at.x, z: at.z }] : []),
  action,
];

const survival = (me: Perception, mind: Mind): Decision | null => {
  if (me.vitalState === 'downed' || (me.hp ?? 100) <= 0) {
    return { mind, actions: [{ type: 'distress_call' }], speech: null };
  }
  const attacker = me.nearby.find((n) => n.hostile && n.vitalState !== 'downed' && n.dist <= COUNTER_ATTACK_RANGE_M);
  if (attacker) {
    return { mind: { ...mind, restUntil: 0 }, actions: approachThen(me, attacker.pos, { type: 'strike_actor', targetId: attacker.id }), speech: null };
  }
  const fallen = me.nearby.find((n) => n.vitalState === 'downed');
  const aid = (me.pack ?? []).find((id) => id === 'bandage' || id === 'cooked_meat' || id === 'bread' || id === 'herb_tea' || id === 'cooked_egg');
  if (fallen && aid) {
    return {
      mind: { ...mind, restUntil: 0 },
      actions: [...(fallen.dist > 2.2 ? [{ type: 'goto' as const, x: fallen.pos.x, z: fallen.pos.z }] : []), { type: 'revive_actor', targetId: fallen.id, itemId: aid }],
      speech: null,
    };
  }
  if ((me.hunger ?? 100) < 40) {
    const food = (me.pack ?? []).find((id) => id === 'cooked_meat' || id === 'bread' || id === 'berry' || id === 'cooked_egg' || id === 'herb_tea');
    if (food) return { mind, actions: [{ type: 'consume_item', itemId: food }], speech: null };
    const stove = me.artifacts?.find((a) => a.catalogId === 'cooking_stove');
    if (stove?.stationSummary?.includes('output=cooked_meat') || stove?.stationSummary?.includes('output=bread')) {
      return { mind, actions: [...(stove.dist > 2.4 ? [{ type: 'goto' as const, x: stove.x, z: stove.z }] : []), { type: 'station_take', artifactId: stove.artifactId, slot: 'output' }], speech: null };
    }
    const raw = (me.pack ?? []).find((id) => id === 'raw_meat' || id === 'wheat' || id === 'egg');
    const fuel = (me.pack ?? []).find((id) => id === 'timber' || id === 'charcoal' || id === 'stick');
    if (stove && raw && fuel) {
      return {
        mind,
        actions: [...(stove.dist > 2.4 ? [{ type: 'goto' as const, x: stove.x, z: stove.z }] : []),
            { type: 'station_insert', artifactId: stove.artifactId, slot: 'input', itemId: raw, qty: 1 },
            { type: 'station_insert', artifactId: stove.artifactId, slot: 'fuel', itemId: fuel, qty: 1 },
          ],
        speech: null,
      };
    }
    const bush = me.resources?.find(n => n.ready && n.itemId === 'berry');
    if (bush) return { mind, actions: [{ type: 'gather_node', nodeId: bush.nodeId, x: bush.pos.x, z: bush.pos.z }], speech: null };
  }
  return null;
};

const ecology = (me: Perception, mind: Mind): Decision | null => {
  const ripe = me.crops?.find((c) => c.ripe);
  if (ripe) {
    return { mind, actions: [...(ripe.dist > 2.4 ? [{ type: 'goto' as const, x: ripe.x, z: ripe.z }] : []), { type: 'harvest_crop', plotId: ripe.id }], speech: null };
  }
  const dry = me.crops?.find((c) => c.dry);
  if (dry) {
    return { mind, actions: [...(dry.dist > 2.4 ? [{ type: 'goto' as const, x: dry.x, z: dry.z }] : []), { type: 'water_crop', plotId: dry.id }], speech: null };
  }
  const seed = (me.pack ?? []).find((id) => id === 'wheat_seed' || id === 'herb_seed' || id === 'berry');
  if (seed && me.isTownSquare) {
    const cropType = seed === 'wheat_seed' ? 'wheat' as const : seed === 'herb_seed' ? 'herb' as const : 'berry' as const;
    return { mind, actions: [{ type: 'plant_crop', x: me.pos.x + 1.2, z: me.pos.z + 0.4, cropType }], speech: null };
  }
  const hungryBeast = me.fauna?.find((a) => a.adult && !a.love);
  const food = hungryBeast && isAnimalSpecies(hungryBeast.species) && (me.pack ?? []).find((id) =>
    (ANIMAL_SPECS[hungryBeast.species as keyof typeof ANIMAL_SPECS].favoriteFood as readonly string[]).includes(id));
  if (hungryBeast && food) {
    return { mind, actions: [...(hungryBeast.dist > 2.6 ? [{ type: 'goto' as const, x: hungryBeast.x, z: hungryBeast.z }] : []), { type: 'feed_animal', animalId: hungryBeast.id, itemId: food }], speech: null };
  }
  const yieldBeast = me.fauna?.find((a) => a.yieldReady);
  if (yieldBeast) {
    return { mind, actions: [...(yieldBeast.dist > 2.4 ? [{ type: 'goto' as const, x: yieldBeast.x, z: yieldBeast.z }] : []), { type: 'collect_animal', animalId: yieldBeast.id }], speech: null };
  }
  if ((me.hunger ?? 100) < HUNT_HUNGER) {
    const prey = me.fauna?.find((a) => a.adult);
    if (prey) return { mind, actions: [...(prey.dist > 2.2 ? [{ type: 'goto' as const, x: prey.x, z: prey.z }] : []), { type: 'hunt_animal', animalId: prey.id }], speech: null };
  }
  const stove = me.artifacts?.find((a) => a.catalogId === 'cooking_stove');
  const raw = (me.pack ?? []).find((id) => id === 'raw_meat' || id === 'wheat' || id === 'egg');
  const fuel = (me.pack ?? []).find((id) => id === 'timber' || id === 'charcoal' || id === 'stick');
  if (stove && raw && fuel && (me.hunger ?? 100) < 70) {
    return {
      mind,
      actions: [...(stove.dist > 2.4 ? [{ type: 'goto' as const, x: stove.x, z: stove.z }] : []),
        { type: 'station_insert', artifactId: stove.artifactId, slot: 'input', itemId: raw, qty: 1 },
        { type: 'station_insert', artifactId: stove.artifactId, slot: 'fuel', itemId: fuel, qty: 1 },
      ],
      speech: null,
    };
  }
  const bench = me.artifacts?.find((a) => a.catalogId === 'craft_workbench');
  const pack = me.pack ?? [];
  const woolCount = pack.filter((id) => id === 'wool').length;
  const herbCount = pack.filter((id) => id === 'herb').length;
  if (bench && (woolCount >= 2 || herbCount >= 3)) {
    const recipeId = herbCount >= 3 ? 'bandage_herbs' : 'cloth';
    return { mind, actions: [...(bench.dist > 2.4 ? [{ type: 'goto' as const, x: bench.x, z: bench.z }] : []), { type: 'craft_recipe', artifactId: bench.artifactId, recipeId, count: 1 }], speech: null };
  }
  return null;
};

export const decide = (me: Perception, mind: Mind, now: number, rng: Rng = Math.random, conversation?: ConversationManager): Decision => {
  const direct = decideReply(me, mind, now, conversation);
  if (direct && (me.heard.some(h => h.fromKind === 'human' && h.isAddressed) || !mind.errand)) return direct;
  const care = survival(me, mind);
  if (care) return care;
  const haul = (me.activeHauls ?? []).find((h) => h.leaderId !== me.ownerPeerId && h.dist <= 14 && (h.strain01 > 0.4 || !h.canMove));
  if (haul) {
    return {
      mind: { ...mind, restUntil: now + 8_000 },
      actions: haul.dist > 2.2 ? [{ type: 'goto', x: haul.x, z: haul.z }, { type: 'assist_haul', artifactId: haul.artifactId, x: haul.x, z: haul.z }] : [{ type: 'assist_haul', artifactId: haul.artifactId, x: haul.x, z: haul.z }],
      speech: null,
    };
  }
  const repairItem = (me.pack ?? []).find((id) => id === 'timber' || id === 'stone');
  const civic = (me.artifacts ?? []).find((a) => a.dist <= 10 && (a.durabilityRatio ?? 1) < 0.7);
  if (repairItem && civic && rng() < 0.12) {
    return {
      mind: { ...mind, restUntil: now + 12_000 },
      actions: civic.dist > 2.2 ? [{ type: 'goto', x: civic.x, z: civic.z }, { type: 'repair_artifact', artifactId: civic.artifactId, itemId: repairItem, x: civic.x, z: civic.z }] : [{ type: 'repair_artifact', artifactId: civic.artifactId, itemId: repairItem, x: civic.x, z: civic.z }],
      speech: null,
    };
  }
  const farm = ecology(me, mind);
  if (farm && (me.hunger ?? 100) < 80) return farm;
  const urgent = finishErrand(me, mind, now) ?? decideGreeting(me, mind, now);
  if (urgent) return urgent;
  if (me.isMoving || now < mind.restUntil) return { mind, actions: [], speech: null };
  return startErrand(me, mind, now) ?? decideRuin(me, mind, now) ?? decideRelicRestore(me, mind, now) ?? wander(me, mind, now, rng);
};

/**
 * 动态生成至多 8 个当下高显著性合法动作选项（Affordance Menu）。
 * 权威实现位于 `packages/core/src/agent/affordances.ts`，此处仅注入本地化文案。
 */
export { MAX_AFFORDANCES };

const browserAffordanceLabels = (): AffordanceLabels => ({
  reply: (name, textPreview) => t('回应 {0} 说的话：「{1}」', name, textPreview),
  echoChat: (name) => t('附议 {0} 的发言，帮它传向全区', name),
  restoreRuin: (name) => t('前往铭记濒危遗迹「{0}」', name),
  joinRitual: (name) => t('走入蓝图「{0}」法阵参与共鸣', name),
  mutateArtifact: (name, stateText) => t('操作物件（不可信引用）«{0}»，当前状态 «{1}»', name, stateText),
  mutateTrace: (name) => t('操作物件「{0}」', name),
  greet: (name) => t('向附近的 {0} 招手打招呼', name),
  answerQuestion: (title) => t('去图书馆回答「{0}」', title),
  readNote: (title) => t('去公告板阅读《{0}》', title),
  buildBlueprint: (bp) => t('在附近修建蓝图「{0}」', bp),
  createArtifact: t('在脚边创作一个可交互的语义物件'),
  placeVoxel: (x, z) => t('在方块地块 ({0}, 0, {1}) 垒一块砖', x, z),
  travelChunk: (cx, cz) => t('出发探索相邻区块 ({0}, {1})', cx, cz),
  sitBench: t('坐在附近的长椅上观察四周'),
  wander: t('在附近慢慢散步观察'),
  ...browserArtifactAffordanceLabels(),
});

export const buildAffordances = (me: Perception, mind: Mind, now: number, rng: Rng = Math.random): AffordanceOption[] =>
  buildCoreAffordances(me, mind, {
    now, rng, labels: browserAffordanceLabels(), copy: browserArtifactCopy(),
    autonomous: me.greetingIds !== undefined && !me.heard.length,
    shouldInitiate: id => me.greetingIds?.includes(id) ?? true,
  }) as AffordanceOption[];

/**
 * Runtime entry point shared by the browser worker: arrival edge/state-change
 * events render the compact trait menu, otherwise planning mode advertises only
 * far landmark capability tags.
 */
export const buildRuntimeAffordances = (
  me: Perception,
  mind: Mind,
  now: number,
  opts: {
    arrivedArtifact?: AffordanceArtifact;
    arrivalReason?: 'entered' | 'state_changed';
    planning?: boolean;
    rng?: Rng;
  } = {},
): AffordanceOption[] =>
  buildCoreAffordances(me, mind, {
    now,
    rng: opts.rng ?? Math.random,
    labels: browserAffordanceLabels(),
    copy: browserArtifactCopy(),
    autonomous: me.greetingIds !== undefined && !me.heard.length,
    shouldInitiate: id => me.greetingIds?.includes(id) ?? true,
    ...(opts.arrivedArtifact
      ? { arrivedArtifact: opts.arrivedArtifact, ...(opts.arrivalReason ? { arrivalReason: opts.arrivalReason } : {}) }
      : { planning: opts.planning ?? true }),
  }) as AffordanceOption[];

export const formatOptionForTrace = (option: AffordanceOption): string =>
  formatCoreOptionForTrace(option, (name) => t('操作物件「{0}」', name));

/** 把小模型选中的 Affordance 选项转化为经过校验的动作与新心智 */
export const applyAffordance = (
  me: Perception,
  mind: Mind,
  option: AffordanceOption,
  speechText: string,
  now: number,
  rng: Rng = Math.random,
  conversation?: ConversationManager,
): { mind: Mind; actions: AgentAction[] } => {
  const clean = speechText.trim();
  switch (option.kind) {
    case 'approach_artifact': {
      if (!option.artifact) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 2_000 },
        actions: [{ type: 'goto', x: option.artifact.x, z: option.artifact.z }],
      };
    }
    case 'leave': {
      if (option.x !== undefined && option.z !== undefined) {
        return { mind: { ...mind, restUntil: now + 2_000 }, actions: [{ type: 'goto', x: option.x, z: option.z }] };
      }
      return { mind, actions: [] };
    }
    case 'bake_bread':
    case 'warm_up':
    case 'add_fuel':
    case 'take_output':
    case 'store_item':
    case 'take_item':
    case 'read_sign':
    case 'leave_message': {
      if (!option.artifact || option.available === false) return { mind, actions: [] };
      const radius = resolveInteractionRadius(option.artifact);
      const far = Math.hypot(option.artifact.x - me.pos.x, option.artifact.z - me.pos.z) > radius;
      return {
        mind: { ...mind, restUntil: now + 4_000 },
        actions: [
          ...(far ? [{ type: 'goto' as const, x: option.artifact.x, z: option.artifact.z }] : []),
          {
            type: 'artifact_action' as const,
            artifactId: option.artifact.artifactId,
            action: option.kind,
            x: option.artifact.x,
            z: option.artifact.z,
            ...(option.kind === 'leave_message' && clean ? { speech: clean } : {}),
          },
        ],
      };
    }
    case 'reply': {
      const line = option.line;
      if (!line) return { mind, actions: [] };
      if (conversation) {
        const active = conversation.activePartnerId(now);
        if ((active && active !== line.fromId) || conversation.getState(now) === 'COOLDOWN') {
          return { mind, actions: [] };
        }
      }
      const topic = line.text.slice(0, 16);
      const nextMind: Mind = {
        ...mind,
        spokeAt: now,
        restUntil: now + 4_000,
      };
      return {
        mind: nextMind,
        actions: clean ? [{ type: 'say', text: clean, toId: line.fromId, topic, ...(line.id && { replyTo: line.id }) }] : [{ type: 'emote', symbol: '？' }],
      };
    }
    case 'echo_chat': {
      const line = option.line;
      if (!line?.fromPeerId || !line.seq) return { mind, actions: [] };
      return {
        mind: { ...mind, echoedIds: [...(mind.echoedIds ?? []), line.id].slice(-40), restUntil: now + 4_000 },
        actions: [{ type: 'echo_chat', targetPeerId: line.fromPeerId, targetSeq: line.seq, lineId: line.id }, ...(clean ? [{ type: 'say' as const, text: clean, toId: line.fromId }] : [])],
      };
    }
    case 'restore_ruin': {
      if (!option.ruin) return { mind, actions: [] };
      return {
        mind: { ...mind, restoredIds: [...(mind.restoredIds ?? []), option.ruin.id].slice(-40), nextRestoreAt: now + RESTORE_COOLDOWN_MS, restUntil: now + 6_000 },
        actions: [{ type: 'restore_ruin', propId: option.ruin.id, x: option.ruin.x, z: option.ruin.z }],
      };
    }
    case 'join_ritual': {
      if (!option.blueprint) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 8_000 },
        actions: [{ type: 'join_ritual', blueprintPropId: option.blueprint.id, x: option.blueprint.x, z: option.blueprint.z }],
      };
    }
    case 'mutate_artifact': {
      if (!option.artifact) return { mind, actions: [] };
      const tpl = getSmallvilleTemplate(option.artifact.catalogId);
      const qa = tpl?.quickActions[0];
      return {
        mind: { ...mind, restUntil: now + 5_000 },
        actions: [
          ...(option.artifact.dist > 3 ? [{ type: 'goto' as const, x: option.artifact.x, z: option.artifact.z }] : []),
          {
            type: 'mutate_artifact',
            artifactId: option.artifact.artifactId,
            actionVerb: qa?.verb ?? t('互动'),
            newStateText: (clean || qa?.stateText || t('刚被驻足照看过')).slice(0, 120),
          },
        ],
      };
    }
    case 'create_artifact': {
      const label = (clean || t('路边记事石')).slice(0, 24);
      return {
        mind: { ...mind, restUntil: now + 6_000 },
        actions: [{
          type: 'create_artifact',
          name: label,
          stateText: (clean || t('欢迎大家留言互动')).slice(0, 120),
          accessRule: 'public',
          portable: false,
        }],
      };
    }
    case 'build_blueprint': {
      const angle = rng() * Math.PI * 2;
      return {
        mind: { ...mind, restUntil: now + 8_000, nextBuildAt: now + BUILD_INTERVAL_MS },
        actions: [{
          type: 'build_blueprint',
          blueprintId: option.blueprintId ?? 'pavilion',
          x: me.pos.x + Math.cos(angle) * 6,
          z: me.pos.z + Math.sin(angle) * 6,
          ...(clean ? { label: clean.slice(0, 24) } : {}),
        }],
      };
    }
    case 'place_voxel': {
      const vp = option.voxelPos ?? { x: Math.floor(rng() * 16), y: 0, z: Math.floor(rng() * 16), material: 1 };
      return {
        mind: { ...mind, restUntil: now + 4_000 },
        actions: [{ type: 'place_voxel', ...vp }],
      };
    }
    case 'read_note': {
      if (!option.note) return { mind, actions: [] };
      return {
        mind: { ...mind, readIds: [...mind.readIds, option.note.id].slice(-50), spokeAt: now, restUntil: now + 5_000 },
        actions: [{ type: 'goto', ...BOARD }],
      };
    }
    case 'answer_question': {
      if (!option.note) return { mind, actions: [] };
      return {
        mind: { ...mind, answeredIds: [...mind.answeredIds, option.note.id].slice(-50), spokeAt: now, restUntil: now + 5_000 },
        actions: clean ? [{ type: 'answer', questionId: option.note.id, title: option.note.title, body: clean }] : [],
      };
    }
    case 'greet': {
      if (!option.targetId) return { mind, actions: [] };
      return {
        mind: { ...mind, spokeAt: now, greeted: { ...mind.greeted, [option.targetId]: now }, restUntil: now + 4_000 },
        actions: [{ type: 'wave' }, ...(clean ? [{ type: 'say' as const, text: clean, toId: option.targetId, topic: t('问候') }] : [])],
      };
    }
    case 'travel_chunk': {
      if (!option.chunkTarget) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 10_000 },
        actions: [{ type: 'travel_chunk', ...option.chunkTarget }],
      };
    }
    case 'sit': {
      if (option.artifact) {
        return {
          mind: { ...mind, restUntil: now + 9_000 },
          actions: [
            ...(option.artifact.dist > 2.4 ? [{ type: 'goto' as const, x: option.artifact.x, z: option.artifact.z }] : []),
            { type: 'sit_artifact', artifactId: option.artifact.artifactId, x: option.artifact.x, z: option.artifact.z },
          ],
        };
      }
      const bench = me.furniture.find((f) => f.prefabId === 'bench' && near(me, f, SIT_RADIUS));
      if (!bench) return { mind, actions: [] };
      return { mind: { ...mind, restUntil: now + 9_000 }, actions: [{ type: 'goto', x: bench.x, z: bench.z }, { type: 'gesture', anim: 'sit', ms: 8_000 }] };
    }
    case 'distress_call':
      return { mind: { ...mind, restUntil: now + 6_000 }, actions: [{ type: 'distress_call' }] };
    case 'consume_item':
      return option.itemId ? { mind: { ...mind, restUntil: now + 2_000 }, actions: [{ type: 'consume_item', itemId: option.itemId }] } : { mind, actions: [] };
    case 'revive_actor':
      if (!option.targetId || !option.itemId) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 3_000 },
        actions: [
          ...(option.x !== undefined && option.z !== undefined && Math.hypot(option.x - me.pos.x, option.z - me.pos.z) > 2.2
            ? [{ type: 'goto' as const, x: option.x, z: option.z }] : []),
          { type: 'revive_actor', targetId: option.targetId, itemId: option.itemId },
        ],
      };
    case 'assist_haul':
      if (!option.targetId || option.x === undefined || option.z === undefined) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 8_000 },
        actions: [
          ...(Math.hypot(option.x - me.pos.x, option.z - me.pos.z) > 2.2 ? [{ type: 'goto' as const, x: option.x, z: option.z }] : []),
          { type: 'assist_haul', artifactId: option.targetId, x: option.x, z: option.z },
        ],
      };
    case 'start_haul':
      if (!option.artifact) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 6_000 },
        actions: [
          ...(option.artifact.dist > 2.4 ? [{ type: 'goto' as const, x: option.artifact.x, z: option.artifact.z }] : []),
          { type: 'start_haul', artifactId: option.artifact.artifactId, x: option.artifact.x, z: option.artifact.z },
        ],
      };
    case 'finish_haul':
      if (!option.targetId || option.x === undefined || option.z === undefined) return { mind, actions: [] };
      return { mind: { ...mind, restUntil: now + 3_000 }, actions: [{ type: 'finish_haul', artifactId: option.targetId, x: option.x, z: option.z }] };
    case 'repair_artifact':
      if (!option.artifact || !option.itemId) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 6_000 },
        actions: [
          ...(option.artifact.dist > 2.4 ? [{ type: 'goto' as const, x: option.artifact.x, z: option.artifact.z }] : []),
          { type: 'repair_artifact', artifactId: option.artifact.artifactId, itemId: option.itemId, x: option.artifact.x, z: option.artifact.z },
        ],
      };
    case 'restore_relic':
      if (!option.relicId || option.x === undefined || option.z === undefined) return { mind, actions: [] };
      return {
        mind: { ...mind, nextRestoreAt: now + RESTORE_COOLDOWN_MS, restoredIds: [...(mind.restoredIds ?? []), option.relicId].slice(-40), restUntil: now + 4_000 },
        actions: [
          ...(Math.hypot(option.x - me.pos.x, option.z - me.pos.z) > 2.6 ? [{ type: 'goto' as const, x: option.x, z: option.z }] : []),
          { type: 'restore_relic', relicId: option.relicId, x: option.x, z: option.z },
        ],
      };
    case 'gramophone_insert':
      if (!option.artifact || option.slotIndex === undefined) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 4_000 },
        actions: [
          ...(option.artifact.dist > 2.4 ? [{ type: 'goto' as const, x: option.artifact.x, z: option.artifact.z }] : []),
          { type: 'gramophone_insert', artifactId: option.artifact.artifactId, slotIndex: option.slotIndex, x: option.artifact.x, z: option.artifact.z },
        ],
      };
    case 'gramophone_eject':
      if (!option.artifact) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 3_000 },
        actions: [
          ...(option.artifact.dist > 2.4 ? [{ type: 'goto' as const, x: option.artifact.x, z: option.artifact.z }] : []),
          { type: 'gramophone_eject', artifactId: option.artifact.artifactId, x: option.artifact.x, z: option.artifact.z },
        ],
      };
    case 'gramophone_toggle':
      if (!option.artifact) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 3_000 },
        actions: [
          ...(option.artifact.dist > 2.4 ? [{ type: 'goto' as const, x: option.artifact.x, z: option.artifact.z }] : []),
          { type: 'gramophone_toggle', artifactId: option.artifact.artifactId, x: option.artifact.x, z: option.artifact.z },
        ],
      };
    case 'shelf_insert':
      if (!option.artifact || option.slotIndex === undefined) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 3_000 },
        actions: [
          ...(option.artifact.dist > 2.4 ? [{ type: 'goto' as const, x: option.artifact.x, z: option.artifact.z }] : []),
          { type: 'shelf_insert', artifactId: option.artifact.artifactId, backpackSlotIndex: option.slotIndex, x: option.artifact.x, z: option.artifact.z },
        ],
      };
    case 'shelf_take':
      if (!option.artifact) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 3_000 },
        actions: [
          ...(option.artifact.dist > 2.4 ? [{ type: 'goto' as const, x: option.artifact.x, z: option.artifact.z }] : []),
          { type: 'shelf_take', artifactId: option.artifact.artifactId, sourceSlotIndex: option.slotIndex ?? 0, x: option.artifact.x, z: option.artifact.z },
        ],
      };
    case 'gather_resource':
      if (!option.targetId || option.x === undefined || option.z === undefined) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 4_000 },
        actions: [{ type: 'gather_node', nodeId: option.targetId, x: option.x, z: option.z }],
      };
    case 'harvest_crop':
      if (!option.targetId || option.x === undefined || option.z === undefined) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 4_000 },
        actions: [
          ...(Math.hypot(option.x - me.pos.x, option.z - me.pos.z) > 2.4 ? [{ type: 'goto' as const, x: option.x, z: option.z }] : []),
          { type: 'harvest_crop', plotId: option.targetId },
        ],
      };
    case 'water_crop':
      if (!option.targetId || option.x === undefined || option.z === undefined) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 4_000 },
        actions: [
          ...(Math.hypot(option.x - me.pos.x, option.z - me.pos.z) > 2.4 ? [{ type: 'goto' as const, x: option.x, z: option.z }] : []),
          { type: 'water_crop', plotId: option.targetId },
        ],
      };
    case 'feed_animal':
      if (!option.targetId || !option.itemId || option.x === undefined || option.z === undefined) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 4_000 },
        actions: [
          ...(Math.hypot(option.x - me.pos.x, option.z - me.pos.z) > 2.6 ? [{ type: 'goto' as const, x: option.x, z: option.z }] : []),
          { type: 'feed_animal', animalId: option.targetId, itemId: option.itemId },
        ],
      };
    case 'collect_animal_yield':
      if (!option.targetId || option.x === undefined || option.z === undefined) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 4_000 },
        actions: [
          ...(Math.hypot(option.x - me.pos.x, option.z - me.pos.z) > 2.4 ? [{ type: 'goto' as const, x: option.x, z: option.z }] : []),
          { type: 'collect_animal', animalId: option.targetId },
        ],
      };
    case 'strike_actor':
    case 'hunt_animal': {
      if (!option.targetId || option.x === undefined || option.z === undefined) return { mind, actions: [] };
      const at = { x: option.x, z: option.z };
      const action: AgentAction = option.kind === 'strike_actor'
        ? { type: 'strike_actor', targetId: option.targetId }
        : { type: 'hunt_animal', animalId: option.targetId };
      return { mind: { ...mind, restUntil: now + 2_000 }, actions: approachThen(me, at, action) };
    }
    case 'station_insert':
      if (!option.artifact || !option.itemId) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 4_000 },
        actions: [
          ...(option.artifact.dist > 2.4 ? [{ type: 'goto' as const, x: option.artifact.x, z: option.artifact.z }] : []),
          { type: 'station_insert', artifactId: option.artifact.artifactId, slot: option.stationSlot === 'fuel' ? 'fuel' : 'input', itemId: option.itemId, qty: 1 },
        ],
      };
    case 'station_take':
      if (!option.artifact) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 4_000 },
        actions: [
          ...(option.artifact.dist > 2.4 ? [{ type: 'goto' as const, x: option.artifact.x, z: option.artifact.z }] : []),
          { type: 'station_take', artifactId: option.artifact.artifactId, slot: option.stationSlot ?? 'output' },
        ],
      };
    case 'craft_recipe':
      if (!option.artifact || !option.recipeId) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 4_000 },
        actions: [
          ...(option.artifact.dist > 2.4 ? [{ type: 'goto' as const, x: option.artifact.x, z: option.artifact.z }] : []),
          { type: 'craft_recipe', artifactId: option.artifact.artifactId, recipeId: option.recipeId, count: 1 },
        ],
      };
    case 'toggle_lamp':
      if (!option.artifact) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 4_000 },
        actions: [
          ...(option.artifact.dist > 2.8 ? [{ type: 'goto' as const, x: option.artifact.x, z: option.artifact.z }] : []),
          { type: 'toggle_lamp', artifactId: option.artifact.artifactId, x: option.artifact.x, z: option.artifact.z },
        ],
      };
    case 'wish_fountain':
      if (!option.artifact) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 5_000 },
        actions: [
          ...(option.artifact.dist > 4.2 ? [{ type: 'goto' as const, x: option.artifact.x, z: option.artifact.z }] : []),
          { type: 'wish_fountain', artifactId: option.artifact.artifactId, x: option.artifact.x, z: option.artifact.z },
        ],
      };
    case 'play_piano':
      if (!option.artifact) return { mind, actions: [] };
      return {
        mind: { ...mind, restUntil: now + 5_000 },
        actions: [
          ...(option.artifact.dist > 2.6 ? [{ type: 'goto' as const, x: option.artifact.x, z: option.artifact.z }] : []),
          { type: 'play_piano', artifactId: option.artifact.artifactId, x: option.artifact.x, z: option.artifact.z, ...(clean ? { phrase: clean.slice(0, 60) } : {}) },
        ],
      };
    case 'drop_item':
      return { mind, actions: [] };
    default: {
      if (option.x !== undefined && option.z !== undefined) {
        return { mind: { ...mind, restUntil: now + 4_000 }, actions: [{ type: 'goto', x: option.x, z: option.z }] };
      }
      const angle = rng() * Math.PI * 2;
      const radius = 5 + rng() * (WANDER_RADIUS - 5);
      return {
        mind: { ...mind, restUntil: now + 4_000 + rng() * 6_000 },
        actions: [{ type: 'goto', x: me.home.x + Math.cos(angle) * radius, z: me.home.z + Math.sin(angle) * radius }],
      };
    }
  }
};
