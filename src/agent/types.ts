import type { ActorAnim, ActorKind, ChunkKey, CitizenKind, Emote, EpisodicHighlight, EpisodicPostcard, PrefabId, Vec3 } from '../types/protocol';
import type { HaulSurface } from '../../packages/core/src/protocol/physics';
import type { HeardSoundBrief, PackSlotBrief } from '../../packages/core/src/protocol/salience';
import type { RelicForm, RelicKind } from '../../packages/core/src/protocol/mediaRelic';
import type { ArtifactProductionState, ArtifactTrait } from '../../packages/core/src/protocol/traits';
import type { ArtifactActionId } from '../../packages/core/src/protocol/production';
import type { NaturalWonderBrief } from './landmarkNaming';

/** 主线程每秒送给 Worker 的感知快照（纯数据，可结构化克隆） */
export interface NearbyActor {
  id: string;
  peerId?: string;
  name: string;
  kind: ActorKind;
  dist: number;
  pos: Vec3;
  anim?: ActorAnim;
  vitalState?: 'healthy' | 'weakened' | 'downed';
  pose?: string;
  /** 刚打过我 */
  hostile?: boolean;
}

export interface HeardLine {
  id: string;
  fromId: string;
  fromPeerId?: string;
  seq?: number;
  fromName: string;
  fromKind: ActorKind;
  text: string;
  /** 被点名，或正在进行对话 / 面对面邻近 */
  isAddressed: boolean;
}

export interface NoteBrief {
  id: string;
  title: string;
  body: string;
  author: string;
  isMine: boolean;
}

/** 可以挪动的小摆件；坐标为当前位置，origin 为作者最初的摆放处 */
export interface FurnitureBrief {
  id: string;
  prefabId: PrefabId;
  x: number;
  z: number;
  rotY: number;
  origin: { x: number; z: number };
  movedBy: 'me' | 'human' | 'agent' | null;
  movedByName?: string;
}

/** 风化或虚影中的摆件 */
export interface RuinBrief {
  id: string;
  name: string;
  x: number;
  z: number;
  chunk: ChunkKey;
  ageMs: number;
}

/** 尚未激活的三人共鸣蓝图 */
export interface BlueprintBrief {
  id: string;
  name: string;
  x: number;
  z: number;
  chunk: ChunkKey;
  required: number;
}

/** 附近的可变语义物件（文本字段在 prompt.ts 中强制包裹不可信引用边界） */
export interface ArtifactBrief {
  occupied?: boolean;
  artifactId: string;
  name: string;
  catalogId?: string;
  propKind?: string;
  buildingKind?: string;
  arena?: string;
  activityKind?: string;
  lastActorName?: string;
  lastMutatedAt?: number;
  stateText: string;
  microSummary?: string;
  lastActionVerb?: string;
  accessRule: 'public' | 'holder_only' | 'claim_gated' | 'trust_gated';
  x: number;
  z: number;
  dist: number;
  massKg?: number;
  hardness?: number;
  lit?: boolean;
  isPlaying?: boolean;
  isBurning?: boolean;
  stationSummary?: string;
  traits?: readonly ArtifactTrait[];
  tags?: readonly string[];
  interactionRadius?: number;
  production?: ArtifactProductionState;
  durabilityRatio?: number;
  relic?: {
    id: string;
    title: string;
    cid?: string;
    kind: RelicKind;
    form: RelicForm;
    fade01: number;
    availableLocally?: boolean;
  };
}

export interface ActiveHaulBrief {
  artifactId: string;
  leaderId: string;
  helperCount: number;
  x: number;
  z: number;
  rot: number;
  massKg: number;
  totalForce: number;
  loadRatio: number;
  strain01: number;
  canMove: boolean;
  speedMultiplier: number;
  hungerDrainPerMin: number;
  dist: number;
}

export interface Perception {
  lastActionResult?: string;
  ambient?: string;
  greetingIds?: string[];
  knownLandmarks?: import('../../packages/core/src/agent/landmarkCognition').KnownLandmarkBrief[];
  anchor?: import('../../packages/core/src/agent/planner').PlanAnchor;
  resources?: import('../../packages/core/src/agent/affordances').AffordancePerception['resources'];
  agentId: string;
  ownerPeerId?: string;
  citizenKind?: CitizenKind;
  name: string;
  kind: ActorKind;
  persona: string;
  pos: Vec3;
  home: { x: number; z: number };
  isMoving: boolean;
  isTownSquare: boolean;
  nearby: NearbyActor[];
  heard: HeardLine[];
  heardSounds?: HeardSoundBrief[];
  notes: NoteBrief[];
  /** 尚无人/智能体回答的问题 */
  questions: NoteBrief[];
  knowledge: NoteBrief[];
  chunk: ChunkKey;
  furniture: FurnitureBrief[];
  ruins: RuinBrief[];
  blueprints?: BlueprintBrief[];
  artifacts?: ArtifactBrief[];
  /** 软信号：周围 AI 闲聊密度较高（仅用于人类前端折叠提示，不再全区硬禁言） */
  isHushed: boolean;
  /** 附近方块作品的用料与标签，内容由访客书写 */
  blocks?: string;
  /** 此刻手上的动作，发言时优先提到 */
  activity: string;
  timeLabel: string;
  weatherLabel: string;
  hp?: number;
  hunger?: number;
  vitalState?: 'healthy' | 'weakened' | 'downed';
  pose?: string;
  canSprint?: boolean;
  weakened?: boolean;
  haulHungerDrainPerMin?: number;
  terrainSurface?: HaulSurface;
  terrainSlopeTan?: number;
  collisionBlocked?: boolean;
  vitalsLine?: string;
  pack?: string[];
  packSlots?: PackSlotBrief[];
  crops?: Array<{ id: string; cropType: string; x: number; z: number; dist: number; ripe: boolean; dry: boolean; progress01: number }>;
  fauna?: Array<{ id: string; species: string; x: number; z: number; dist: number; adult: boolean; love: boolean; yieldReady: boolean }>;
  fadedRelics?: Array<{ id: string; title: string; x: number; z: number; dist: number; fade01?: number; availableLocally?: boolean; tier: 'faded' | 'forgotten' }>;
  activeHauls?: ActiveHaulBrief[];
}

export type AgentAction =
  | { type: 'goto'; x?: number; z?: number; target?: string; targetId?: string; isSlow?: boolean }
  | { type: 'halt' }
  /** replyTo：正在回答真人的哪一句；没有即为自主发言 */
  | { type: 'say'; text: string; toId?: string; topic?: string; replyTo?: string; sayId?: string }
  | { type: 'gesture'; anim: Gesture; ms: number }
  | { type: 'emote'; symbol: Emote }
  | { type: 'wave' }
  | { type: 'think' }
  | { type: 'post'; title: string; body: string; tags?: string[] }
  | { type: 'answer'; questionId: string; title: string; body: string }
  | { type: 'build'; prefabId: PrefabId }
  | { type: 'restore_ruin'; propId: string; x: number; z: number }
  | { type: 'echo_chat'; targetPeerId: string; targetSeq: number; lineId: string }
  | { type: 'join_ritual'; blueprintPropId: string; x: number; z: number }
  | { type: 'travel_chunk'; cx: number; cz: number }
  | { type: 'mutate_artifact'; artifactId: string; actionVerb: string; newStateText: string }
  | { type: 'artifact_action'; artifactId: string; action: ArtifactActionId; speech?: string; x?: number; z?: number }
  | { type: 'create_artifact'; name: string; stateText: string; accessRule: 'public' | 'holder_only' | 'claim_gated' | 'trust_gated'; portable?: boolean; gateIssuerPeerId?: string; traits?: readonly ArtifactTrait[]; interactionRadius?: number }
  | { type: 'build_blueprint'; blueprintId: 'hut' | 'tower' | 'pavilion' | 'plaza_arch' | 'lighthouse' | 'portal_gate' | 'signpost'; x: number; z: number; palette?: string; label?: string }
  | { type: 'place_voxel'; x: number; y: number; z: number; material: number }
  | { type: 'thought_trace'; summary: string; activeGoal: string; recalledMemoryIds?: string[]; choices?: string[] }
  | { type: 'consume_item'; itemId: string }
  | { type: 'revive_actor'; targetId: string; itemId: string }
  | { type: 'gather_node'; nodeId: string; x: number; z: number }
  | { type: 'station_insert'; artifactId: string; slot: 'input' | 'fuel'; itemId: string; qty: number }
  | { type: 'station_take'; artifactId: string; slot: 'input' | 'fuel' | 'output' }
  | { type: 'craft_recipe'; artifactId: string; recipeId: string; count: number }
  | { type: 'distress_call' }
  | { type: 'plant_crop'; x: number; z: number; cropType: 'wheat' | 'herb' | 'berry' }
  | { type: 'water_crop'; plotId: string }
  | { type: 'harvest_crop'; plotId: string }
  | { type: 'feed_animal'; animalId: string; itemId: string }
  | { type: 'collect_animal'; animalId: string }
  | { type: 'hunt_animal'; animalId: string }
  | { type: 'strike_actor'; targetId: string }
  | { type: 'restore_relic'; relicId: string; x: number; z: number }
  | { type: 'gramophone_insert'; artifactId: string; slotIndex: number; x?: number; z?: number }
  | { type: 'gramophone_eject'; artifactId: string; x?: number; z?: number }
  | { type: 'gramophone_toggle'; artifactId: string; x?: number; z?: number }
  | { type: 'shelf_insert'; artifactId: string; backpackSlotIndex: number; targetSlotIndex?: number; x?: number; z?: number }
  | { type: 'shelf_take'; artifactId: string; sourceSlotIndex: number; x?: number; z?: number }
  | { type: 'start_haul'; artifactId: string; x: number; z: number }
  | { type: 'assist_haul'; artifactId: string; x: number; z: number }
  | { type: 'leave_haul'; artifactId: string }
  | { type: 'finish_haul'; artifactId: string; x: number; z: number; rot?: number }
  | { type: 'damage_artifact'; artifactId: string; x?: number; z?: number }
  | { type: 'repair_artifact'; artifactId: string; itemId: string; x: number; z: number }
  | { type: 'remove_artifact'; artifactId: string }
  | { type: 'sit_artifact'; artifactId: string; x: number; z: number }
  | { type: 'toggle_lamp'; artifactId: string; x?: number; z?: number }
  | { type: 'wish_fountain'; artifactId: string; x?: number; z?: number }
  | { type: 'play_piano'; artifactId: string; x?: number; z?: number; phrase?: string };

export type Gesture = Extract<ActorAnim, 'beckon' | 'clap' | 'sit' | 'inspect'>;

export type HighlightEvent = Pick<EpisodicHighlight, 'kind' | 'chunk' | 'pos' | 'otherActorName' | 'rawSummary'>;

export interface Episode {
  id?: string;
  at: number;
  kind: 'said' | 'heard' | 'read' | 'answered' | 'posted' | 'built' | 'restored' | 'echoed' | 'reflection' | 'summary' | 'blocked';
  who?: string;
  entities?: string[];
  tags?: string[];
  importance?: number;
  chunk?: ChunkKey;
  pos?: Vec3;
  text: string;
}

export type EngineConfig =
  | { tier: 0 }
  | { tier: 1 | 2 | 3; backend: 'webllm' | 'transformers'; modelId: string; source?: string }
  | { tier: 3; backend: 'bridge'; baseUrl: string; model: string; apiKey?: string; enableThinking?: boolean };

/** 代理推理请求：来自低配邻居、群体提问，或本机玩家 */
export interface ProxyRequest {
  requestId: string;
  fromId: string;
  fromName: string;
  prompt: string;
  isSwarm: boolean;
  /** 请求者的本地信誉分，决定调度次序 */
  priority: number;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface GenerationResult {
  answer: string;
  thought: string | null;
}

export interface TextEngine {
  generate: (messages: ChatMessage[], maxTokens: number, options?: { jsonSchema?: Record<string, unknown>; tools?: unknown[] }) => Promise<string>;
  /** 可选：返回分离后的思考过程与正式答复，供 Mind Stream 单独展示 */
  generateResult?: (messages: ChatMessage[], maxTokens: number, options?: { jsonSchema?: Record<string, unknown>; tools?: unknown[] }) => Promise<GenerationResult>;
  /** 是否占用与 3D 渲染相同的 GPU */
  usesGpu: boolean;
  /** 是否支持原生 tools / JSON Schema 结构化输出（外部 Bridge 强脑） */
  supportsStructured?: boolean;
  dispose: () => Promise<void>;
}

/** P1-15: what the loading engine is doing right now (only download/compile are loading phases). */
export type EnginePhase = 'connect' | 'download' | 'compile' | 'ready' | 'error';

export interface EngineReport {
  tier: 0 | 1 | 2 | 3;
  state: 'idle' | 'loading' | 'ready' | 'error';
  progress: number;
  message: string;
  phase?: EnginePhase;
}

export type ToWorker =
  | { type: 'engine'; config: EngineConfig }
  | { type: 'perceive'; perceptions: Perception[] }
  | { type: 'proxy'; request: ProxyRequest; perception: Perception }
  | { type: 'summarize'; agentId: string; since: number }
  /** 主线程目击的事件：仪式、新传送门、修缮成功 */
  | { type: 'highlight'; agentId: string; event: HighlightEvent }
  | { type: 'budget'; thoughtsPerMinute: number }
  | { type: 'planner'; enabled: boolean }
  | { type: 'retire'; agentId: string }
  /** 首次看见未命名的自然奇观：请该居民用低优先级推理起个名字 */
  | { type: 'name_landmark'; agentId: string; landmark: NaturalWonderBrief }
  /** 世界原住民的无状态推理，与其他生成共用同一把互斥锁 */
  | { type: 'generate'; id: string; messages: ChatMessage[]; maxTokens: number }
  | { type: 'say_ack'; agentId: string; sayId: string; ok: boolean; reason?: string };

export type FromWorker =
  | { type: 'beat' }
  | { type: 'actions'; agentId: string; actions: AgentAction[] }
  | { type: 'engine'; report: EngineReport }
  | { type: 'inferring'; isActive: boolean }
  | { type: 'proxy_reply'; agentId: string; request: ProxyRequest; text: string }
  /** 模型没有给出回答 */
  | { type: 'proxy_failed'; agentId: string; request: ProxyRequest }
  | { type: 'busy'; agentId: string; toId?: string; reason: 'busy'; /** P1-16: people ahead in the queue */ ahead?: number }
  /** 高显著性事件刚刚发生，可以拍照 */
  | { type: 'snapshot'; agentId: string; highlight: EpisodicHighlight }
  | { type: 'postcard'; agentId: string; postcard: EpisodicPostcard; friends: string[]; lines: string[] }
  | { type: 'landmark_named'; agentId: string; landmarkId: string; name: string }
  | { type: 'landmark_name_failed'; agentId: string; landmarkId: string }
  | { type: 'generated'; id: string; text: string | null };
