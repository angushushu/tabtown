import { createCitizenMind, noteOutcome, readAgentResource } from './fleet/agentLoop.js';
import { randomUUID } from 'node:crypto';
import * as Y from 'yjs';
import {
  addSlotToInventory,
  addressedTo,
  cleanAgentSpeech,
  matchGreetingToClock,
  townTimeLabel,
  type ChatPayload,
  LANDMARKS_MAP_NAME,
  SYSTEM_PEER,
  artifactToLandmarkBase,
  checkActiveNavigationTarget,
  composeLandmarks,
  createChunkedNavGrid,
  seedLayoutOverrides,
  staticNavObstacles,
  validatePlacementClearance,
  wonderApproachRadiusM,
  destroyLandmarkInDoc,
  isLandmarkCrdtEntry,
  isLandmarkEligible,
  isLandmarkKindEligible,
  proposeLandmarkNameInDoc,
  resolveGotoTarget,
  seedLandmarksFromArtifacts,
  naturalWonderBaseEntry,
  naturalWonderLandmarks,
  syncLandmarkToDoc,
  type LandmarkCrdtEntry,
  type NavObstacle,
  type SemanticLandmark,
  applyConsume,
  applyDamage,
  canReviveItem,
  computeDecayedVitals,
  consumeItemCount,
  craftWorkbenchRecipe,
  defaultVitals,
  escapeUntrustedWorldText,
  evaluateConstraint,
  fenceWorldText,
  insertSmelterSlot,
  REVIVE_RANGE_SLACK_M,
  settleArtifactStation,
  stationForCatalog,
  summarizeStationForAgents,
  takeSmelterSlot,
  validateRevive,
  BACKPACK_SLOTS,
  base64ToBytes,
  BLUEPRINT_SPECS,
  blueprintCells,
  buildIncidentEvidence,
  bytesToBase64,
  canOpenContainer,
  computeMetabolicSnapshot,
  computeSelfRestoreTimestamp,
  computeSpatialContext,
  CONTAINER_BASE_DURABILITY,
  CONTAINER_RANGE_M,
  coreActorIdFor,
  craftItemInInventory,
  createPoiseTracker,
  createSigner,
  DAMAGE_PROP_RANGE_M,
  DAMAGE_PROP_STAMINA_COST,
  emptyInventory,
  endorseCoreClaim,
  equipInventorySlot,
  evictOverflowGroundItems,
  findCoreClaimConflict,
  GATHER_RANGE_M,
  generateSecretKeyHex,
  GIVE_RANGE_M,
  HEAR_COMBAT_RADIUS_M,
  HEAR_PILFER_RADIUS_M,
  heldItemIdOf,
  holderOfCoreClaim,
  isAgentCard,
  appraise,
  ACTOR_TIMEOUT_MS,
  ANTI_ENTROPY_MS,
  ARBITER_TIMEOUT_MS,
  BELL_COOLDOWN_MS,
  DAY_LENGTH_S,
  chunkDistance,
  chunkStateHash,
  CRDT_REFRESH_COALESCE_MS,
  createCoalescedScheduler,
  createSyncFrameReassembler,
  encodeCrdtUpdatePayloads,
  isAheadOf,
  normalizeRoomId,
  retrieveMemories,
  touchSocialLedger,
  type CoalescedScheduler,
  type CoreEpisode,
  type SocialLedger,
  BELL_LANDMARK_POS,
  BELL_REACH_M,
  BELL_SLACK_M,
  BUILD_QUOTA,
  BUILDS_PER_MINUTE,
  burn,
  canAcceptBallotCommit,
  canAcceptBallotReveal,
  CHUNK_SIZE,
  clarityAt,
  COLLECT_RANGE_M,
  createEchoLedger,
  createEnvelopeGate,
  createRateLimiter,
  createReputation,
  createRitualTracker,
  createTrustNetwork,
  CROP_REACH_M,
  dropHolding,
  ECHO_WINDOW_MS,
  EMPTY_LEDGER,
  encodeVoxelDeltaRle,
  FEED_RANGE_M,
  garble,
  give,
  HEARING_LIMIT,
  HUNT_RANGE_M,
  INTERACT_REACH_M,
  isDisputeRecord,
  isActivationRecord,
  isBulletinNote,
  isWitnessRecord,
  isExpired,
  isItemId,
  isPortalAnchor,
  type ItemId,
  isValidTransit,
  type Ledger,
  LIGHTHOUSE_BUILD_QUOTA,
  MAX_NAME_LENGTH,
  opinionOf,
  parseLedger,
  patchHolding,
  PLANT_RANGE_M,
  powChallengeForArtifact,
  priorityFor,
  RATE_RULES,
  rateRuleFor,
  receive,
  recordIssued,
  RESONATORS,
  RITUAL_PREFABS,
  resolveArtifactCollider,
  resolveCircleVsCircle,
  resolveCircleVsOBB,
  RITUAL_HOLD_MS,
  RITUAL_POSITION_SLACK_M,
  RITUAL_RADIUS,
  RITUAL_REMOTE_TTL_MS,
  schedulerToServeMode,
  shouldRequireArtifactPow,
  toStateRecord,
  composeArtifacts,
  homeChunkOf,
  isArtifactStateRecord,
  isChunkKey,
  toMigrationMarkerRecord,
  toMigrationSnapshotRecord,
  enforceReadCaps,
  isArtifactRecordFromFuture,
  type ArtifactRecord,
  artifactClaimReceiptId,
  isArtifactOutputClaim,
  resolveOutputClaimWinners,
  mergeDamageEvents,
  mergeRepairEvents,
  composeArtifactDurability,
  type ArtifactStateRecord,
  type ArtifactOutputClaim,
  type ArtifactOutputClaimWinner,
  evaluateHaulLease,
  createHaulLease,
  refreshHaulLease,
  isHaulLease,
  isHaulLeaseActive,
  renewHaulLeaseOnReceipt,
  type HaulLease,
  executeWorldCommand,
  validateWorldCommand,
  isTraitActionId,
  TRAIT_ACTION_HANDLERS,
  type TraitActionId,
  type WorldActorContext,
  type WorldCommand,
  type WorldCommandOutcome,
  type WorldCommandSnapshot,
  TRANSFORM_HZ,
  verifyPow,
  createChunkFirewall,
  writeCollectionEntry,
  writeCollectionEntryResult,
  pruneArtifactTombstones,
  isFinalDismantle,
  migrationSnapshotOwners,
  toMigratedStateRecord,
  type ChunkFirewall,
  type ReputationState,
  type Subscription,
  WEAK_HP,
  SPRINT_LOCK,
  WORLD_LIMIT,
  type DisputeRecord,
  type WitnessRecord,
  type ActivationRecord,
  type BulletinNote,
  type LinkPayload,
  type PortalAnchor,
  MAX_BIO_LENGTH,
  MAX_CHAT_LENGTH,
  MAX_CRDT_STATE_VECTOR_B64,
  MAX_CRDT_UPDATE_B64,
  MAX_MEDIA_CHUNKS,
  MAX_PROXY_PROMPT_LENGTH,
  MAX_RELIC_BYTES,
  MAX_REQUEST_ID_LENGTH,
  MEDIA_TRANSFER_TIMEOUT_MS,
  poseCode,
  poseFrom,
  isBlueprintId,
  isCoreClaimAuthentic,
  isCraftableItemId,
  isFiniteCoord,
  isGroundItemRecord,
  isIncidentEvidence,
  isItemSlot,
  isPeerId,
  isPhysicalContainer,
  isThoughtTrace,
  issueCoreClaim,
  MAX_POISE,
  MAX_STAMINA,
  mutateArtifactIfAllowed,
  applyArtifactAction,
  claimableOutputOf,
  type ClaimableOutput,
  createOutputClaimCoordinator,
  OUTPUT_CLAIM_WINDOW_MS,
  type OutputClaimCoordinator,
  createSharedMutationCoordinator,
  sharedRecordRevision,
  withSharedOp,
  SHARED_MUTATION_WINDOW_MS,
  type SharedMutationStamp,
  artifactMutatePayload,
  existingOutputClaimOf,
  planOutputClaimReceipt,
  outputClaimReceiptKeysToPrune,
  outputClaimWinnerFor,
  redeemOutputClaim,
  toConvSignalPayload,
  sessionConvSignalPayload,
  artifactProductionView,
  artifactCapabilityTags,
  resolveArtifactTraits,
  resolveInteractionRadius,
  isArtifactActionId,
  isArtifactStation,
  isArtifactProductionState,
  isInteractionRadius,
  normalizeArtifactTraits,
  pickKoDrops,
  PICKUP_RANGE_M,
  PREFAB_IDS,
  PILFER_RANGE_M,
  POISE_REGEN_DELAY_MS,
  POISE_REGEN_PER_SEC,
  propDamageFor,
  recordWitnessReceipt,
  removeSlotFromInventory,
  RESOURCE_RESPAWN_MS,
  resourceNodesForChunk,
  retainUnspilledSlots,
  spillContainerSlots,
  stowOrDrop,
  activityForTool,
  clipAtSentence,
  TRACE_REPLAY_COUNT,
  TRACE_SUMMARY_WIRE_CHARS,
  STAMINA_REGEN_PER_SEC,
  STRIKE_STAMINA_COST,
  strikeDamageFor,
  applyStrike,
  HOSTILE_MEMORY_MS,
  isStrikeInReach,
  validateStrike,
  stripThinking,
  transferArtifactIfAllowed,
  validateAndCreateArtifact,
  validateSchedulerMode,
  verifyEnvelope,
  wrapUntrustedArtifactText,
  type ActorInventory,
  type ComputeRentalConfig,
  type ContainerKind,
  type ContainerLockKind,
  type CoreTransformPacket,
  type GroundItemRecord,
  type IncidentEvidence,
  type ItemSlot,
  type PhysicalContainer,
  type PromptMessage,
  type AgentCapability,
  type AgentCard,
  type ArtifactAccessRule,
  type ArtifactActionId,
  type ArtifactConstraint,
  type ArtifactParentKind,
  type ChunkKey,
  type CoreSignedClaim,
  type CreditAttestationEntry,
  type PeerId,
  type SchedulerMode,
  type SemanticArtifact,
  MICRO_PRESETS, isWireMicroGeometry, summarizeMicroGeometry, computeMicroBounds,
  formatSmallvilleObjectLine,
  gardenStateAt,
  generateAllSeedArtifacts,
  encodeBuildingRot,
  normalizeSeedBuildingRot,
  applyArtifactDamage,
  applyArtifactRepair,
  computeArtifactDamage,
  computeSalvageDrops,
  evaluateHaulPhysics,
  resolveArtifactPhysics,
  withResolvedPhysics,
  canMoveArtifact,
  BOOKSHELF_CAPACITY,
  emptyBookshelf,
  emptyGramophone,
  emptyLectern,
  evaluateGramophoneState,
  itemIdForRelicForm,
  DAMAGE_COOLDOWN_MS,
  applyCollectAnimal,
  applyFeedAnimal,
  applyHarvestPlot,
  applyHuntAnimal,
  canHarvestPlot,
  composeAnimals,
  composeCropPlots,
  createOffspring,
  cropTypeForSeed,
  electChunkShepherd,
  evaluateCropStage,
  findBreedingPairs,
  harvestYieldsOf,
  isAnimalAdult,
  isAnimalRecord,
  isCorePlantable,
  isCropPlotRecord,
  isCropType,
  livingCount,
  makeCropPlotId,
  MAX_ANIMALS_PER_CHUNK,
  nextWanderWaypoint,
  recoverySpawn,
  seedItemForCrop,
  WAYPOINT_INTERVAL_MS,
  yieldReady,
  type AnimalRecord,
  type CropPlotRecord,
  getSmallvilleTemplate,
  inferActivityKind,
  isNearActiveMic,
  isNearCampfire,
  computeCommitHash,
  generateSaltHex,
  tallyBallot,
  computeChunkMerkleRoot,
  signCheckpoint,
  verifyCheckpoint,
  dedupeChronicle,
  powChallengeForBallot,
  powChallengeForVote,
  resolvePowBits,
  solvePow,
  type BallotCommit,
  type BallotPoll,
  type BallotReveal,
  type ChunkCheckpoint,
  type ChronicleEntry,
  type SignedEnvelope,
  type StorageAdapter,
  type TapToolResult,
  type ThoughtTracePayload,
  type TransportAdapter,
  type TransparencyMode,
  type Vec3,
  type WitnessKind,
  type WitnessReceipt,
  computeCid,
  computeFadeForProfile,
  inferRelicForm,
  inferRelicKind,
  isCidHex,
  isMediaRelicMeta,
  MEDIA_CHUNK_SLICE_BYTES,
  normalizeExt,
  parseSmfMidi,
  parseSmfMidiSafe,
  buildStarterLullabyMidi,
  collectHeardSounds,
  CROUCH_STEALTH_RANGE_M,
  DISTRESS_HEAR_RANGE_M,
  PIANO_HEAR_RANGE_M,
  rankArtifactsBySalience,
  STARTER_ARCHIVE_POS,
  STARTER_GUIDE_MD,
  STARTER_GUIDE_TITLE,
  STARTER_LULLABY_TITLE,
  STARTER_MEDIA_IDS,
  STARTER_RELIC_IDS,
  terrainSlopeTanAt,
  terrainSurfaceAt,
  validatePointerUri,
  validateRelicPayload,
  wrapUntrustedRelicText,
  type MediaRelicMeta,
} from 'tabtown-core';
import { createDaemonArchiveStore } from './archiveStore.js';
import { createChunkStore, createMemoryChunkStore, type ChunkStore } from './adapters/chunkStore.js';
import type { ExtendedTransportAdapter } from './adapters/webrtc.js';
import { createNativeHost } from './native.js';
import { createBudgetGate, type BudgetConfig, type BudgetGate, type BudgetUsage } from './sandbox/budgetGate.js';

type LoopbackLegacyPayload =
  | { type: 'move'; actorId: string; pos: Vec3 }
  | { type: 'place_voxel'; chunk: ChunkKey; x: number; y: number; z: number; material: number };

type DaemonEventPayload = LinkPayload | LoopbackLegacyPayload;

const LOOPBACK_LEGACY_TYPES = new Set(['move', 'place_voxel']);
const LEGACY_NATIVE_TYPES = new Set(['native_genesis', 'native_sponsor', 'native_lease_beacon']);

export interface DaemonChatEvent extends Pick<ChatPayload, 'targetActorId' | 'targetName'> {
  peerId: PeerId;
  actorId: string;
  name: string;
  kind: string;
  text: string;
  channel: 'proximity' | 'chunk';
  seq: number;
  ts: number;
  pos?: Vec3;
  replyToEventId?: string;
  isDirectQuestion?: boolean;
  requestId?: string;
}

export interface DaemonProxyRequest {
  requestId: string;
  fromPeerId: PeerId;
  fromName: string;
  promptText: string;
  isSwarm: boolean;
  targetActorId: string;
}

export interface DaemonOptions {
  secretKeyHex?: string;
  displayName?: string;
  bio?: string;
  modelLabel?: string;
  chunks?: ChunkKey[];
  lighthouse?: boolean;
  transparency?: TransparencyMode;
  budget?: Partial<BudgetConfig>;
  storage: StorageAdapter;
  transport: TransportAdapter;
  onProxyPrompt?: (prompt: string, fromPeerId: PeerId, claim?: CoreSignedClaim, maxTokens?: number) => Promise<string>;
  onProxyRequest?: (req: DaemonProxyRequest) => Promise<string | null>;
  /** When true (headless --mcp-only), keep unanswered proxy_chat_request questions in town://chat instead of auto-declining. */
  mcpOnlyProxyInbox?: boolean;
  /** Mark outgoing chat messages as quizzable for the opt-in Turing stall. */
  isQuizzable?: boolean;
  onChat?: (event: DaemonChatEvent) => void;
  onApprovalNeeded?: (tool: string, summary: string) => boolean;
  /** Optional override for periodic CRDT anti-entropy & stale-actor eviction cadence (default `ANTI_ENTROPY_MS = 20_000`). */
  antiEntropyMs?: number;
  /** Compute rental for world natives; needs `generate` to take any work */
  rental?: Partial<ComputeRentalConfig>;
  generate?: (messages: PromptMessage[], maxTokens: number) => Promise<string>;
  modelTier?: number;
  /** how often the daemon schedules native hosting; 0 = only via stepNatives() */
  nativeStepMs?: number;
  /** Optional clock override for deterministic decay / metabolism tests */
  now?: () => number;
  /** Optional filesystem directory for persistent Lost Media Archivist Mode */
  archiveDir?: string;
  /** Optional root directory for chunk `.ydoc` snapshots (defaults to file storage dirname). */
  dataDir?: string;
  /** Optional explicit chunk-store root directory overriding `dataDir`. */
  chunkStoreDir?: string;
  /** Room namespace for chunk snapshots; defaults to the transport's roomId or `town`. */
  roomId?: string;
  /** Debounce for chunk snapshot writes (defaults to 4000ms). */
  chunkFlushDebounceMs?: number;
}

interface ChatRecord extends Pick<ChatPayload, 'targetActorId' | 'targetName'> {
  peerId: PeerId;
  actorId: string;
  name: string;
  kind?: string;
  text: string;
  channel: 'proximity' | 'chunk';
  seq: number;
  ts: number;
  echoCount: number;
  echoedBy: Set<PeerId>;
  pos?: Vec3;
  replyToEventId?: string;
  isDirectQuestion?: boolean;
}

interface NoteRecord {
  id: string;
  title: string;
  body: string;
  tags: string[];
  authorPeerId: PeerId;
  createdAt: number;
  answers: Array<{ id: string; body: string; authorPeerId: PeerId; ts: number }>;
}

/** An action is traced automatically only when nothing explicit was said for this long. */
const AUTO_TRACE_GAP_MS = 20_000;
const DAY_FRESH_MS = 24 * 3_600_000;
const TRANSFORM_INTERVAL_MS = Math.round(1000 / TRANSFORM_HZ);
const MAX_TRANSFORM_STEP_SPEED = 12; // safely below browser's 15 m/s anti-cheat cap
const EMPTY_UPDATE_BYTES = 2;
const MAX_NAME_LEN = MAX_NAME_LENGTH;
const MAX_VOXEL_CELLS_PER_EDIT = 64;
const MAX_UNTRACKED_CHUNK_DOCS = 16;
const MAX_MEDIA_SLICE_B64 = Math.ceil((MEDIA_CHUNK_SLICE_BYTES * 4) / 3) + 8;
const memoryChunkStores = new WeakMap<object, Map<string, { store: ChunkStore; snapshots: Map<ChunkKey, Uint8Array> }>>();

const isBoundedChunkKey = (value: unknown): value is ChunkKey => {
  if (typeof value !== 'string' || !/^-?\d{1,3}_-?\d{1,3}$/.test(value)) return false;
  const [cx, cz] = value.split('_').map(Number);
  return Math.abs(cx!) <= 12 && Math.abs(cz!) <= 12;
};

const chunkAtPos = (p: Pick<Vec3, 'x' | 'z'>): ChunkKey =>
  `${Math.floor(p.x / CHUNK_SIZE + 0.5)}_${Math.floor(p.z / CHUNK_SIZE + 0.5)}`;

const chunkCoordsOf = (c: ChunkKey): [number, number] => {
  const [cx = 0, cz = 0] = c.split('_').map(Number);
  return [cx, cz];
};

/**
 * Map that reports every write (set / successful delete / clear) to `onWrite`.
 * Used for state whose derived projections (e.g. composed landmarks) are cached by revision.
 */
class RevisionMap<K, V> extends Map<K, V> {
  private readonly onWrite: () => void;

  constructor(onWrite: () => void) {
    super();
    this.onWrite = onWrite;
  }

  override set(key: K, value: V): this {
    this.onWrite();
    return super.set(key, value);
  }

  override delete(key: K): boolean {
    const had = super.delete(key);
    if (had) this.onWrite();
    return had;
  }

  override clear(): void {
    this.onWrite();
    super.clear();
  }
}

export const createDaemonCitizen = async (opts: DaemonOptions) => {
  const storedKey = await opts.storage.get<string>('identity:secretKeyHex');
  const secretKeyHex = opts.secretKeyHex ?? storedKey ?? generateSecretKeyHex();
  if (!storedKey) await opts.storage.set('identity:secretKeyHex', secretKeyHex);
  const now = opts.now ?? Date.now;
  const signer = createSigner(secretKeyHex, now);
  const peerId = signer.peerId;
  const actorId = `${peerId.slice(0, 24)}:self`;
  const budget: BudgetGate = createBudgetGate(
    opts.budget, now, opts.onApprovalNeeded,
    await opts.storage.get<BudgetUsage>('state:budgetUsage'),
    (usage) => void opts.storage.set('state:budgetUsage', usage),
  );

  const chunks: ChunkKey[] = opts.chunks?.length ? [...opts.chunks] : ['0_0'];
  const extTransport = opts.transport as ExtendedTransportAdapter;
  const isWebRtc = extTransport.kind === 'node-datachannel';
  let currentChunk: ChunkKey = chunks[0]!;
  let clockBase = (now() / 1000) % (DAY_LENGTH_S * 1000);
  let clockBaseAt = now();
  let clockPeer: PeerId | null = null;
  let clockSyncedAt = -Infinity;
  const worldTimeSeconds = () => clockBase + Math.max(0, (now() - clockBaseAt) / 1000);
  const currentTimeLabel = () => townTimeLabel(worldTimeSeconds());
  let pos: Vec3 = { x: 0, y: 0, z: 8 };
  let visualPos: Vec3 = { ...pos };
  let rotY = 0;
  let anim = 'idle';
  let pose: 'stand' | 'crouch' | 'sit' | 'down' = 'stand';
  let lastTransformStepAt = now() - TRANSFORM_INTERVAL_MS;
  let materials = (await opts.storage.get<number>('state:materials')) ?? 256;
  let isQuizzableNow = Boolean(opts.isQuizzable);
  let schedulerMode: SchedulerMode = 'claim_priority';
  let whitelistPeerIds: PeerId[] = [];
  let delegatedPolicyPeers: Array<{ peerId: PeerId; weight: number }> = [];
  const savedPolicy = await opts.storage.get<{ schedulerMode?: SchedulerMode; whitelistPeerIds?: PeerId[]; delegatedPolicyPeers?: Array<{ peerId: PeerId; weight: number }> }>('state:policy');
  if (savedPolicy?.schedulerMode && validateSchedulerMode(savedPolicy.schedulerMode)) schedulerMode = savedPolicy.schedulerMode;
  if (Array.isArray(savedPolicy?.whitelistPeerIds)) whitelistPeerIds = savedPolicy.whitelistPeerIds.filter(isPeerId);
  if (Array.isArray(savedPolicy?.delegatedPolicyPeers)) {
    delegatedPolicyPeers = savedPolicy.delegatedPolicyPeers.filter((p) => p && isPeerId(p.peerId) && typeof p.weight === 'number' && Number.isFinite(p.weight));
  }
  const savedMutes = (await opts.storage.get<PeerId[]>('state:mutes'))?.filter(isPeerId) ?? [];
  const savedRep = await opts.storage.get<Partial<ReputationState>>('state:reputation');
  const savedClaimLedger = await opts.storage.get<unknown>('state:claimLedger');
  let lastBellAt = 0;
  let lastPoiseCheckAt = now();
  const WITNESS_INTERVAL_MS = 10 * 60_000;
  const BUILD_REACH_M = 12;
  const peerJoinedAt = new Map<PeerId, number>();
  const artifactBurstByPeer = new Map<PeerId, number[]>();
  /** Artifacts whose in-memory entry is only a wire-notice preview; the durable Yjs replay supersedes it. */
  const previewArtifactIds = new Set<string>();
  const echoLedger = createEchoLedger<ChatRecord>();
  const ritualTracker = createRitualTracker();
  const trustNet = createTrustNetwork(savedMutes);
  const reputation = createReputation({
    self: peerId,
    isMuted: (id) => trustNet.isMuted(id),
    presenceMs: (id) => {
      const joined = peerJoinedAt.get(id);
      return joined === undefined ? 0 : Math.max(0, now() - joined);
    },
    now,
  }, savedRep ?? {});
  const pendingProxies = new Map<string, {
    provider: PeerId;
    at: number;
    timer: ReturnType<typeof setTimeout>;
    resolve: (res: { ok: boolean; reply?: string; reason?: string }) => void;
  }>();
  const isConstraintViolated = (art: SemanticArtifact, targetPos: Vec3 | undefined, bailClaim?: CoreSignedClaim): boolean => {
    if (!art.constraint || art.constraint.kind === 'none' || !targetPos) return false;
    const holderPos = art.holderPeerId === peerId ? pos : actorPos.get(art.holderPeerId);
    return evaluateConstraint(art.constraint, targetPos, holderPos, now(), bailClaim).status === 'violated';
  };

  interface DaemonMemoryEntry {
    id: string;
    ts: number;
    kind: string;
    summary: string;
    importance: number;
    entities?: PeerId[];
    chunk?: ChunkKey;
  }
  const MAX_DAEMON_MEMORY = 120;
  const savedSocialLedger = await opts.storage.get<SocialLedger>('state:socialLedger');
  let socialLedger: SocialLedger = savedSocialLedger && typeof savedSocialLedger === 'object' ? { ...savedSocialLedger } : {};
  const touchPeerSocial = (target: PeerId, patch: { note?: string; fulfilledDelta?: number; defaultedDelta?: number; bump?: boolean }) => {
    if (!isPeerId(target) || target === peerId) return;
    socialLedger = touchSocialLedger(socialLedger, target, { at: now(), ...patch });
    scheduleCitizenSave();
  };
  const savedCitizen = await opts.storage.get<{
    pos?: Vec3;
    chunkKey?: ChunkKey;
    pose?: 'stand' | 'crouch' | 'sit' | 'down';
    vitals?: ReturnType<typeof defaultVitals>;
    inventory?: ActorInventory;
    held?: ItemSlot[];
    lastSavedAt?: number;
  }>('state:citizen');
  if (savedCitizen?.pos && isFiniteCoord(savedCitizen.pos.x) && isFiniteCoord(savedCitizen.pos.z)) {
    pos = { x: savedCitizen.pos.x, y: Number(savedCitizen.pos.y) || 0, z: savedCitizen.pos.z };
    visualPos = { ...pos };
  }
  if (savedCitizen?.chunkKey && /^-?\d+_-?\d+$/.test(savedCitizen.chunkKey)) {
    currentChunk = savedCitizen.chunkKey;
  }
  if (savedCitizen?.pose === 'stand' || savedCitizen?.pose === 'crouch' || savedCitizen?.pose === 'sit' || savedCitizen?.pose === 'down') {
    pose = savedCitizen.pose;
  }
  const savedCreditLists = await opts.storage.get<[PeerId, CreditAttestationEntry[]][]>('state:creditLists');
  const savedMemory = await opts.storage.get<DaemonMemoryEntry[]>('state:episodicMemory');
  const episodicMemory: DaemonMemoryEntry[] = Array.isArray(savedMemory) ? savedMemory.slice(-MAX_DAEMON_MEMORY) : [];
  let saveCitizenTimer: ReturnType<typeof setTimeout> | undefined;

  const cards = new Map<string, AgentCard>();
  const actorPos = new Map<PeerId, Vec3>();
  const remoteActors = new Map<string, { actorId: string; ownerPeerId: PeerId; displayName: string; kind: string; pos: Vec3; anim: string; pose: string; lastSeen: number; hp?: number; hunger?: number; vitalState?: 'healthy' | 'weakened' | 'downed' }>();
  const cardOfPeer = (p: PeerId): AgentCard | undefined =>
    cards.get(`${p.slice(0, 24)}:self`) ?? [...cards.values()].find((c) => c.peerId === p);
  const actorOfPeer = (p: PeerId) =>
    remoteActors.get(`${p.slice(0, 24)}:self`) ?? [...remoteActors.values()].find((a) => a.ownerPeerId === p);
  const chunkDocs = new Map<ChunkKey, Y.Doc>();
  const chunkFirewalls = new Map<ChunkKey, ChunkFirewall>();
  const chunkRefreshers = new Map<ChunkKey, CoalescedScheduler>();
  const configuredChunkRoot = opts.chunkStoreDir ?? opts.dataDir ?? (opts.storage as { dataDir?: string }).dataDir;
  const transportRoomId = (opts.transport as unknown as { roomId?: string }).roomId;
  const chunkRoomId = normalizeRoomId(opts.roomId ?? transportRoomId);
  let chunkStore: ChunkStore;
  if (typeof configuredChunkRoot === 'string' && configuredChunkRoot.length > 0) {
    chunkStore = createChunkStore({
      rootDir: configuredChunkRoot,
      roomId: chunkRoomId,
      ...(opts.chunkFlushDebounceMs !== undefined ? { debounceMs: opts.chunkFlushDebounceMs } : {}),
    });
  } else {
    let byRoom = memoryChunkStores.get(opts.storage as object);
    if (!byRoom) {
      byRoom = new Map();
      memoryChunkStores.set(opts.storage as object, byRoom);
    }
    let entry = byRoom.get(chunkRoomId);
    if (!entry) {
      const snapshots = new Map<ChunkKey, Uint8Array>();
      entry = { store: createMemoryChunkStore(chunkRoomId, snapshots), snapshots };
      byRoom.set(chunkRoomId, entry);
    }
    chunkStore = entry.store;
  }
  const flushPendingChunkViews = () => {
    for (const r of chunkRefreshers.values()) {
      if (r.isPending()) r.flush();
    }
  };
  let antiEntropyTimer: ReturnType<typeof setInterval> | undefined;
  const evictStaleActors = (tnow = now()): number => {
    let evicted = 0;
    for (const [id, a] of remoteActors) {
      if (tnow - a.lastSeen > ACTOR_TIMEOUT_MS) {
        remoteActors.delete(id);
        if (a.actorId.endsWith(':self')) actorPos.delete(a.ownerPeerId);
        evicted += 1;
      }
    }
    return evicted;
  };
  const mind = createCitizenMind(opts.bio ?? '', now);
  const chat: ChatRecord[] = [];
  const chatListeners = new Set<(event: DaemonChatEvent) => void>();
  if (opts.onChat) chatListeners.add(opts.onChat);
  const notifyChatListeners = (event: DaemonChatEvent) => {
    for (const fn of chatListeners) {
      try { fn(event); } catch { /* listener failure must not break transport */ }
    }
  };
  const NATIVE_EARSHOT_M = 14;
  const emitReplyChat = (rawText: string, replyToEventId: string, targetActorId: string) => {
    const channel = 'proximity';
    const clean = matchGreetingToClock(cleanAgentSpeech(rawText, MAX_CHAT_LENGTH), currentTimeLabel());
    if (!clean) return null;
    const targetName = cards.get(targetActorId)?.displayName ?? remoteActors.get(targetActorId)?.displayName;
    const env = emit({ type: 'chat', actorId, channel, text: clean, pos, replyToEventId, targetActorId, ...(targetName ? { targetName } : {}) });
    noteOutcome(mind, 'say', {}, { ok: true });
    announceSelf();
    chat.push({
      peerId,
      actorId,
      name: displayName,
      kind: 'agent',
      text: clean,
      channel,
      seq: env.seq,
      ts: env.timestamp,
      echoCount: 0,
      echoedBy: new Set(),
      pos: { ...pos },
      replyToEventId, targetActorId, ...(targetName ? { targetName } : {}),
    });
    if (chat.length > 100) chat.shift();
    return env;
  };
  const board: NoteRecord[] = [];
  // Landmark dirty version (P3.3): bumped on every write to the maps that feed composeLandmarks.
  let landmarkRevision = 0;
  const bumpLandmarkRevision = (): void => { landmarkRevision += 1; };
  // P5 clean break: no legacy props map. Prop-like records are derived from live artifacts;
  // witnesses and activations are the only prop-keyed overlays kept here.
  const witnessAt = new Map<string, number>();
  const artifactActivation = new Map<string, { resonators: Set<string>; createdAt: number }>();
  const portals = new Map<string, PortalAnchor>();
  const creditLists = new Map<PeerId, CreditAttestationEntry[]>(Array.isArray(savedCreditLists) ? savedCreditLists : []);
  const disputes: DisputeRecord[] = [];
  const thoughts: ThoughtTracePayload[] = [];
  /** Own public traces kept for replay: traces are ephemeral broadcasts, so a later visitor would otherwise see none. */
  let ownTraces: readonly ThoughtTracePayload[] = [];
  let claimLedger: Ledger = savedClaimLedger ? parseLedger(savedClaimLedger) : EMPTY_LEDGER;
  const heldClaimById = (claimId: string): CoreSignedClaim | undefined =>
    claimLedger.holdings.find((h) => h.claim.terms.claimId === claimId)?.claim;
  const issuedById = (claimId: string) =>
    claimLedger.issued.find((i) => i.claim.terms.claimId === claimId);
  const subscriptionsNow = (): Subscription[] => {
    const out: Subscription[] = [];
    for (const d of delegatedPolicyPeers) {
      const entries = creditLists.get(d.peerId);
      if (entries) out.push({ weight: d.weight, list: { name: d.peerId.slice(0, 8), entries, at: now() } });
    }
    const ownEntries = creditLists.get(peerId);
    if (ownEntries?.length) out.push({ weight: 1, list: { name: displayName, entries: ownEntries, at: now() } });
    return out;
  };
  const isLighthouseNow = (): boolean => Boolean(opts.lighthouse) || reputation.standing(peerId).isLighthouse;
  const pendingRedeems = new Map<string, { resolve: (r: TapToolResult) => void; timer: ReturnType<typeof setTimeout> }>();
  const artifacts = new RevisionMap<string, SemanticArtifact>(bumpLandmarkRevision);
  const starterMediaArtifacts: SemanticArtifact[] = [];
  const incomingGate = createEnvelopeGate(now);
  const incomingLimiter = createRateLimiter(now);
  const incomingSyncFrames = createSyncFrameReassembler({ now });
  const legacySeenSeq = new Map<PeerId, number[]>();
  const daemonHauls = new Map<string, { artifactId: string; leaderId: PeerId; helperIds: PeerId[]; x: number; z: number; rot: number; strain01: number; canMove: boolean; speedMultiplier: number; totalForce: number; loadRatio: number; haulLease: HaulLease }>();
  const expiredDaemonHauls = new Map<string, { sessionId: string; leaderId: PeerId; at: number }>();
  const EXPIRED_DAEMON_HAUL_GRACE_MS = 30_000;
  const rememberExpiredDaemonHaul = (id: string, haul: { haulLease: HaulLease; leaderId: PeerId }, at: number) => {
    if (haul.leaderId === peerId) return;
    expiredDaemonHauls.set(id, { sessionId: haul.haulLease.sessionId, leaderId: haul.leaderId, at });
    while (expiredDaemonHauls.size > 128) {
      const oldest = expiredDaemonHauls.keys().next().value;
      if (oldest === undefined) break;
      expiredDaemonHauls.delete(oldest);
    }
  };
  const sweepDaemonHauls = (at = now()): void => {
    for (const [id, haul] of [...daemonHauls]) {
      const connected = haul.leaderId === peerId || opts.transport.peers().includes(haul.leaderId);
      if (isHaulLeaseActive(haul.haulLease, at) && connected) continue;
      daemonHauls.delete(id);
      if (connected) rememberExpiredDaemonHaul(id, haul, at);
      else expiredDaemonHauls.delete(id);
    }
    for (const [id, entry] of [...expiredDaemonHauls]) {
      if (at - entry.at > EXPIRED_DAEMON_HAUL_GRACE_MS) expiredDaemonHauls.delete(id);
    }
  };
  const dropPeerDaemonHauls = (gonePeerId: PeerId): void => {
    for (const [id, haul] of [...daemonHauls]) {
      if (haul.leaderId === gonePeerId) {
        daemonHauls.delete(id);
        expiredDaemonHauls.delete(id);
      } else if (haul.helperIds.includes(gonePeerId)) {
        haul.helperIds = haul.helperIds.filter((p) => p !== gonePeerId);
      }
    }
  };
  let lastArtifactDamageAt = 0;
  const voxels = new Map<string, { material: number; ownerPeerId: PeerId }>();
  const groundItems = new Map<string, GroundItemRecord>();
  const containers = new Map<string, PhysicalContainer>();
  const crops = new Map<string, CropPlotRecord>();
  // Loopback has no Y.Doc refresh to compose the community garden.
  if (!isWebRtc) for (const plot of composeCropPlots([], '0_0', now())) crops.set(plot.id, plot);
  const animals = new Map<string, AnimalRecord>();
  const archiveStore = createDaemonArchiveStore(opts.archiveDir ?? null);
  const relics = new Map<string, MediaRelicMeta>();
  const pendingMedia = new Map<string, { cid: string; fromPeerId: PeerId; total: number; slices: Map<number, Uint8Array>; timer: ReturnType<typeof setTimeout> }>();
  const syncRelicsFromDoc = (doc: Y.Doc) => {
    const map = doc.getMap<unknown>('relics');
    const valid: MediaRelicMeta[] = [];
    for (const [key, raw] of map.entries()) {
      const env = raw as SignedEnvelope<unknown> | undefined;
      if (!env || typeof env !== 'object' || !('payload' in env) || typeof env.senderPeerId !== 'string' || typeof env.signature !== 'string' || !verifyEnvelope(env)) continue;
      const candidate = env.payload;
      if (!isMediaRelicMeta(candidate) || candidate.id !== key || candidate.authorId !== env.senderPeerId) continue;
      valid.push(candidate);
    }
    for (const candidate of enforceReadCaps(valid, {
      collection: 'relics',
      authorOf: (r) => r.authorId,
      timestampOf: (r) => r.createdAt,
      idOf: (r) => r.id,
    })) {
      const prev = relics.get(candidate.id);
      if (!prev || candidate.lastTouchedAt >= prev.lastTouchedAt) relics.set(candidate.id, candidate);
      if (candidate.cid && !archiveStore.isBlocked(candidate.cid) && !archiveStore.has(candidate.cid)) {
        for (const p of opts.transport.peers()) {
          opts.transport.send(p, signer.sign({ type: 'media_probe', cid: candidate.cid }));
        }
      }
    }
  };
  const animalWaypoints = new Map<string, { x: number; z: number }>();
  let lastEmptyAt = 0;
  let shepherdTimer: ReturnType<typeof setInterval> | undefined;
  const incidents: IncidentEvidence[] = [];
  const ballotPolls = new Map<string, BallotPoll>();
  const ballotCommits = new Map<string, BallotCommit>();
  const ballotReveals = new Map<string, BallotReveal>();
  const ballotSecrets = new Map<string, { choice: number; salt: string }>();
  const checkpoints: ChunkCheckpoint[] = [];
  const buildChronicle = (): ChronicleEntry[] => {
    const out: ChronicleEntry[] = [];
    for (const a of artifacts.values()) {
      if (a.lastMutatedAt > 0 && a.stateText) {
        out.push({
          id: `art:${a.artifactId}:${a.lastMutatedAt}`,
          ts: a.lastMutatedAt,
          category: a.catalogId === 'ballot_box' ? 'civic' : 'creations',
          actorMasterId: a.holderPeerId,
          actorName: a.lastActorName || a.holderPeerId.slice(0, 8),
          summary: `${a.name}: ${a.stateText}`,
          verified: true,
          refId: a.artifactId,
        });
      }
    }
    for (const poll of ballotPolls.values()) {
      const sealed = [...ballotCommits.values()].filter((c) => c.pollId === poll.pollId).length;
      const revealed = [...ballotReveals.values()].filter((r) => r.pollId === poll.pollId).length;
      out.push({
        id: `ballot:${poll.pollId}:${revealed}`,
        ts: poll.createdAt,
        category: 'civic',
        actorMasterId: poll.creatorMasterId,
        actorName: poll.creatorMasterId.slice(0, 8),
        summary: `Poll “${poll.question}” (${sealed} sealed, ${revealed} revealed)`,
        verified: true,
        refId: poll.pollId,
      });
    }
    for (const cp of checkpoints) {
      out.push({
        id: `cp:${cp.chunkKey}:${cp.epoch}`,
        ts: cp.timestamp,
        category: 'checkpoints',
        actorMasterId: Object.keys(cp.signatures)[0] ?? 'system',
        actorName: `Merkle ×${Object.keys(cp.signatures).length}`,
        summary: `${cp.chunkKey} epoch #${cp.epoch} · ${cp.merkleRoot.slice(0, 12)}…`,
        verified: Object.keys(cp.signatures).length > 0,
        refId: cp.merkleRoot,
      });
    }
    return dedupeChronicle(out, 200);
  };
  const nodeReadyAt = new Map<string, number>();
  const presenceScores = new Map<PeerId, number>();
  const recentSounds: Array<{ kind: string; actorPeerId: PeerId; actorName?: string; targetId?: string; label?: string; pos: Vec3; radiusM: number; ts: number }> = [];
  const poiseTracker = createPoiseTracker();
  /** Who hit this citizen recently (actorId → time). Ephemeral: grudges are never written to Yjs. */
  const hostileAt = new Map<string, number>();
  const isHostile = (id: string | undefined): boolean =>
    id !== undefined && now() - (hostileAt.get(id) ?? -Infinity) < HOSTILE_MEMORY_MS;
  const attackListeners = new Set<(attacker: { actorId: string; name: string }) => void>();
  let inventory: ActorInventory = savedCitizen?.inventory && Array.isArray(savedCitizen.inventory.slots)
    ? savedCitizen.inventory
    : addSlotToInventory(emptyInventory(BACKPACK_SLOTS), { kind: 'item', itemId: 'timber', qty: 4 }).inventory;
  /** Items that neither the backpack nor the ground would take; they return as soon as there is room. */
  let held: ItemSlot[] = Array.isArray(savedCitizen?.held) ? savedCitizen.held.filter(isItemSlot) : [];
  const reclaimHeld = () => {
    if (!held.length) return;
    ({ inventory, held } = stowOrDrop(inventory, held, () => false));
  };
  let stamina = MAX_STAMINA;
  let poise = MAX_POISE;
  let lastStaminaAt = now();
  let lastHitAt = 0;
  let lastStrikeAt = 0;
  let staggeredUntil = 0;
  // Freeze offline decay across daemon restarts by refreshing lastVitalSyncAt on load
  let vitals: ReturnType<typeof defaultVitals> = savedCitizen?.vitals
    ? { ...savedCitizen.vitals, lastVitalSyncAt: now() }
    : defaultVitals(now());
  let lastDistressAt = 0;

  let citizenStateSaveWarned = false;
  const warnCitizenStateSave = (error: unknown): void => {
    if (citizenStateSaveWarned) return;
    citizenStateSaveWarned = true;
    console.warn('[citizen] 状态保存失败', error);
  };
  const flushCitizenState = async () => {
    if (saveCitizenTimer) {
      clearTimeout(saveCitizenTimer);
      saveCitizenTimer = undefined;
    }
    reclaimHeld();
    await opts.storage.set('state:citizen', {
      held,
      pos,
      chunkKey: currentChunk,
      pose,
      vitals,
      inventory,
      lastSavedAt: now(),
    });
    await opts.storage.set('state:creditLists', [...creditLists.entries()]);
    await opts.storage.set('state:episodicMemory', episodicMemory.slice(-MAX_DAEMON_MEMORY));
    await opts.storage.set('state:socialLedger', socialLedger);
    await opts.storage.set('state:claimLedger', claimLedger);
    await opts.storage.set('state:mutes', trustNet.mutedList());
    await opts.storage.set('state:reputation', reputation.snapshot());
    await opts.storage.set('state:policy', { schedulerMode, whitelistPeerIds, delegatedPolicyPeers });
    citizenStateSaveWarned = false;
  };
  const scheduleCitizenSave = () => {
    if (saveCitizenTimer) clearTimeout(saveCitizenTimer);
    saveCitizenTimer = setTimeout(() => { void flushCitizenState().catch(warnCitizenStateSave); }, 250);
  };
  const rememberEvent = (kind: string, summary: string, importance = 4, entities?: PeerId[]) => {
    episodicMemory.push({
      id: `mem_${now().toString(36)}_${randomUUID().slice(0, 6)}`,
      ts: now(),
      kind: kind.slice(0, 24),
      summary: summary.slice(0, 200),
      importance: Math.max(1, Math.min(10, Math.round(importance))),
      chunk: currentChunk,
      ...(entities?.length ? { entities: entities.slice(0, 8) } : {}),
    });
    if (episodicMemory.length > MAX_DAEMON_MEMORY) episodicMemory.splice(0, episodicMemory.length - MAX_DAEMON_MEMORY);
    scheduleCitizenSave();
  };
  const poseNameFromPacket = (code?: number): string => {
    const decoded = poseFrom(code);
    return decoded === 'none' ? 'stand' : decoded;
  };
  const packetPoseCode = (): number | undefined => {
    if (vitals.state === 'downed') return poseCode('down');
    if (pose === 'crouch') return poseCode('crouch');
    if (pose === 'sit') return poseCode('sit');
    return undefined;
  };
  const settleVitals = (motion?: { isMoving?: boolean; isSprinting?: boolean; isCrouching?: boolean }) => {
    vitals = computeDecayedVitals(vitals, now(), {
      isMoving: !!motion?.isMoving,
      isSprinting: !!motion?.isSprinting,
      isCrouching: !!motion?.isCrouching,
      isOnline: true,
      nearCampfire: isNearCampfire(pos, visibleArtifacts()),
    });
  };
  const isStaggered = (at = now()) => at < staggeredUntil;
  const regenVitals = (at = now()) => {
    const dtS = Math.max(0, (at - lastStaminaAt) / 1000);
    lastStaminaAt = at;
    const auraMult = isNearCampfire(pos, visibleArtifacts()) ? 2.5 : 1;
    stamina = Math.min(MAX_STAMINA, stamina + dtS * STAMINA_REGEN_PER_SEC * auraMult);
    if (!isStaggered(at) && at - lastHitAt > POISE_REGEN_DELAY_MS) {
      poise = Math.min(MAX_POISE, poise + dtS * POISE_REGEN_PER_SEC * auraMult);
    }
    settleVitals();
  };
  const dropGroundItem = (slot: ItemSlot, dropPos: Vec3, reason: GroundItemRecord['reason'] = 'drop', chunk: ChunkKey = currentChunk): GroundItemRecord | null => {
    const rec: GroundItemRecord = {
      id: randomUUID(),
      chunk,
      pos: { x: dropPos.x, y: 0, z: dropPos.z },
      slot,
      droppedByPeerId: peerId,
      reason,
      createdAt: now(),
    };
    if (isWebRtc) {
      const doc = ensureChunkDoc(chunk);
      const env = signer.sign(rec);
      if (!writeCollectionEntry(doc, 'groundItems', rec.id, env, { author: peerId })) return null;
    } else {
      const chunkItems = [...groundItems.values(), rec].filter((g) => g.chunk === chunk);
      for (const oldId of evictOverflowGroundItems(chunkItems)) groundItems.delete(oldId);
    }
    groundItems.set(rec.id, rec);
    return rec;
  };
  const deleteGroundItem = (id: string, chunk: ChunkKey) => {
    groundItems.delete(id);
    if (isWebRtc) ensureChunkDoc(chunk).getMap('groundItems').delete(id);
  };
  const saveContainer = (container: PhysicalContainer) => {
    containers.set(container.id, container);
    if (isWebRtc && !writeChunkRecord(container.chunk, 'containers', container)) {
      refreshChunkDocView(container.chunk, ensureChunkDoc(container.chunk));
      return false;
    }
    return true;
  };
  const recordIncident = (inc: IncidentEvidence) => {
    if (incidents.some((x) => x.id === inc.id)) return;
    incidents.push(inc);
    if (incidents.length > 80) incidents.shift();
    if (isWebRtc) writeChunkRecord(inc.chunk, 'incidents', { ...inc, createdAt: inc.ts });
  };
  const emitSound = (kind: string, targetId: string | undefined, atPos: Vec3, radiusM: number, label?: string) => {
    const evt = { kind, actorPeerId: peerId, actorName: displayName, ...(targetId && { targetId }), ...(label && { label }), pos: { ...atPos }, radiusM, ts: now() };
    recentSounds.push(evt);
    if (recentSounds.length > 60) recentSounds.shift();
    emit({ type: 'sensory_sound', kind, actorPeerId: peerId, ...(targetId && { targetId }), ...(label && { label }), pos: evt.pos, radiusM, ts: evt.ts });
  };
  const avatarSeed = Number.parseInt(peerId.slice(0, 8), 16) || 1;
  const shortDisplayName = (opts.displayName ?? `Citizen-${peerId.slice(0, 6)}`).slice(0, MAX_NAME_LEN);
  const firstSeen = new Map<PeerId, number>([
    [peerId, now()],
    ...((await opts.storage.get<[PeerId, number][]>('state:firstSeen')) ?? []),
  ]);
  const saveFirstSeen = () => void opts.storage.set('state:firstSeen', [...firstSeen].slice(-500));
  saveFirstSeen();
  const peerWitnesses = new Map<PeerId, WitnessReceipt[]>();

  const noteFirstSeen = (id: PeerId) => {
    if (firstSeen.has(id)) return;
    firstSeen.set(id, now());
    saveFirstSeen();
  };
  const recordPeerWitness = (targetPeerId: PeerId, witnessPeerId: PeerId, kind: WitnessKind) => {
    if (targetPeerId === witnessPeerId) return;
    const prev = peerWitnesses.get(targetPeerId) ?? [];
    peerWitnesses.set(targetPeerId, recordWitnessReceipt(prev, { witnessPeerId, kind, ts: now() }, now()));
  };
  const trustWeightOf = (candidate: PeerId): number => {
    const own = creditLists.get(peerId) ?? [];
    const direct = own.find((e) => e.target === candidate && e.stance === 1);
    if (direct) return 1.0;
    // Also honor 1-hop positive attestations from peers we directly trust
    for (const e of own) {
      if (e.stance !== 1) continue;
      const sub = creditLists.get(e.target)?.find((x) => x.target === candidate && x.stance === 1);
      if (sub) return 0.5;
    }
    return 0;
  };
  const positiveTrustOfHolder = (holder: PeerId): Set<PeerId> =>
    new Set((creditLists.get(holder) ?? []).filter((e) => e.stance === 1).map((e) => e.target));
  const metabolismOf = (targetPeerId: PeerId) => {
    noteFirstSeen(targetPeerId);
    const snap = computeMetabolicSnapshot(
      peerWitnesses.get(targetPeerId) ?? [],
      { weightOf: trustWeightOf },
      now(),
      firstSeen.get(targetPeerId)!,
      targetPeerId,
    );
    const fadingOwnedPropsCount = derivedProps().filter(
      (p) => !p.immortal && p.creatorPeerId === targetPeerId && (now() - p.lastWitnessedAt) * snap.decayRateMultiplier >= DAY_FRESH_MS,
    ).length;
    return {
      tier: snap.tier,
      localVitality: snap.localVitality,
      decayRateMultiplier: snap.decayRateMultiplier,
      recentWitnessCount: snap.recentUniqueWitnesses,
      inGracePeriod: snap.inGracePeriod,
      fadingOwnedPropsCount,
    };
  };
  const artifactDistance = (artifact: SemanticArtifact, fromPeerId: PeerId): number => {
    if (artifact.parentKind === 'actor_inventory' && artifact.parentId === fromPeerId) return 0;
    const fromPos = fromPeerId === peerId ? pos : actorPos.get(fromPeerId);
    // A sender we cannot place is out of reach (the local citizen always has `pos`).
    if (!fromPos || !isFiniteCoord(fromPos.x) || !isFiniteCoord(fromPos.z)) return Infinity;
    const targetPos = artifact.parentKind === 'chunk_ground'
      ? artifact.pos
      : artifact.parentKind === 'prop'
        ? findPropArtifact(artifact.parentId)?.pos ?? artifact.pos // building interiors hang off a building, not a prop
        : artifact.parentId === peerId
          ? pos
          : actorPos.get(artifact.parentId);
    // Nor may a remote sender reach a target we cannot place; local calls still treat it as adjacent.
    if (fromPeerId !== peerId && !(targetPos && isFiniteCoord(targetPos.x) && isFiniteCoord(targetPos.z))) return Infinity;
    return targetPos ? Math.hypot(fromPos.x - targetPos.x, fromPos.z - targetPos.z) : 0;
  };
  const microDetails = (a: SemanticArtifact) => a.microGeo ? {
    microSummary: summarizeMicroGeometry(a.microGeo), microBounds: computeMicroBounds(a.microGeo), partCount: a.microGeo.parts.length,
  } : {};
  const seedArtifacts = (chunk: ChunkKey, ids: ReadonlySet<string> = new Set()) => {
    const withHome = (artifact: SemanticArtifact): SemanticArtifact =>
      artifact.homeChunk ? artifact : { ...artifact, homeChunk: chunk };
    const base = generateAllSeedArtifacts(chunk, ids);
    if (chunk !== '0_0' || !starterMediaArtifacts.length) return base.map(withHome);
    const starterById = new Map(starterMediaArtifacts.map((s) => [s.artifactId, s]));
    const replaced = base.map((a) => (!ids.has(a.artifactId) && starterById.has(a.artifactId) ? starterById.get(a.artifactId)! : a));
    const seen = new Set(replaced.map((a) => a.artifactId));
    for (const sm of starterMediaArtifacts) {
      if (!ids.has(sm.artifactId) && !seen.has(sm.artifactId)) replaced.push(sm);
    }
    return replaced.map(withHome);
  };
  const findArtifact = (id: string): SemanticArtifact | undefined =>
    artifacts.get(id) ?? seedArtifacts(currentChunk).find((s) => s.artifactId === id);
  const landmarkEntries = new RevisionMap<string, LandmarkCrdtEntry>(bumpLandmarkRevision);
  let landmarkCache: { key: string; value: SemanticLandmark[] } | null = null;
  const navGrid = createChunkedNavGrid();
  interface ActiveNavigation {
    targetId?: string;
    targetName?: string | null;
    targetPos: Vec3;
    goalRadiusM: number;
    path: Vec3[];
    waypointIndex: number;
    ignoreIds?: ReadonlySet<string>;
    revision: number;
    startedAt: number;
    progressSamples?: Array<{ at: number; x: number; z: number }>;
    lastMoveVec?: { x: number; z: number } | null;
    reversals?: number[];
    progressReplans?: number;
  }
  let activeNav: ActiveNavigation | null = null;
  let navRevision = 0;
  let navSyncKey = '';
  let navSyncing = false;
  const navChunkSignatures = new Map<ChunkKey, string>();
  /** Nav grid chunks kept in sync; bounded by the untracked chunk-doc cache so docs are not thrashed. */
  const NAV_SYNC_MAX_CHUNKS = MAX_UNTRACKED_CHUNK_DOCS;
  let lastNavStepAt = now();
  const NAV_TICK_MS = 50;
  const NAV_WALK_SPEED_MPS = 2.2;
  const NAV_PROGRESS_WINDOW_MS = 2_000;
  const NAV_PROGRESS_MIN_M = 0.35;
  const NAV_MAX_PROGRESS_REPLANS = 2;
  const visibleArtifacts = () => {
    const stored = [...artifacts.values()].filter((a) => {
      if (a.dismantled || (a.physics?.durability ?? 1) <= 0) return false;
      if (a.parentKind === 'actor_inventory') return a.parentId === peerId || opts.transport.peers().includes(a.parentId);
      if (a.parentKind === 'chunk_ground') return a.parentId === currentChunk;
      const parent = artifacts.get(a.parentId)
        ?? artifacts.get(`prop_${a.parentId}`)
        ?? seedArtifacts(currentChunk).find((seed) => seed.artifactId === a.parentId || seed.artifactId === `prop_${a.parentId}`);
      const anchor = parent?.pos ?? a.pos;
      return !anchor || chunkAtPos(anchor) === currentChunk;
    });
    const ids = new Set([...artifacts.keys()]);
    return [...stored, ...seedArtifacts(currentChunk, ids)].map(withResolvedPhysics);
  };
  /** Prop id used by witnesses/activations/portals: artifacts are stored as `prop_<id>`. */
  const propIdOfArtifact = (artifact: SemanticArtifact): string =>
    artifact.artifactId.startsWith('prop_') ? artifact.artifactId.slice(5) : artifact.artifactId;
  /** Resolve a prop-shaped live artifact (seed or stored) by prop id or artifact id. */
  const findPropArtifact = (propId: string): SemanticArtifact | undefined =>
    visibleArtifacts().find((a) => !!a.propKind && !!a.pos && (a.artifactId === propId || a.artifactId === `prop_${propId}`));
  const isRitualProp = (propKind: string | undefined): boolean =>
    !!propKind && (RITUAL_PREFABS as readonly string[]).includes(propKind);
  const activationStateOf = (artifact: SemanticArtifact): 'active' | 'blueprint' => {
    if (!isRitualProp(artifact.propKind)) return 'active';
    const activation = artifactActivation.get(propIdOfArtifact(artifact));
    return activation && activation.resonators.size >= RESONATORS ? 'active' : 'blueprint';
  };
  interface DerivedProp {
    id: string;
    kind: string;
    label: string;
    pos: Vec3;
    chunk: ChunkKey;
    activationState: 'active' | 'blueprint';
    lastWitnessedAt: number;
    createdAt: number;
    creatorPeerId: PeerId;
    resonators: Set<string>;
    /** Timeless virtual seed prop (baseline town furniture): never a fading ruin. */
    immortal: boolean;
    artifact: SemanticArtifact;
  }
  /** Derived prop view (1:1 from live artifacts) for resources, rituals, ruins and checkpoints. */
  const derivedProps = (): DerivedProp[] => visibleArtifacts()
    .filter((a) => !!a.propKind && !!a.pos)
    .map((artifact) => {
      const id = propIdOfArtifact(artifact);
      const activation = artifactActivation.get(id);
      const immortal = artifact.createdAt === 0 && artifact.creatorPeerId === SYSTEM_PEER;
      return {
        id,
        kind: artifact.propKind!,
        label: artifact.name,
        pos: artifact.pos!,
        chunk: chunkAtPos(artifact.pos!),
        activationState: activationStateOf(artifact),
        lastWitnessedAt: Math.max(artifact.createdAt, witnessAt.get(id) ?? 0, activation?.createdAt ?? 0),
        createdAt: artifact.createdAt,
        creatorPeerId: artifact.creatorPeerId,
        resonators: activation ? new Set(activation.resonators) : new Set([artifact.creatorPeerId]),
        immortal,
        artifact,
      };
    });
  /** Checkpoint inputs must match the browser client leaf for leaf: composed artifacts (seeds included) and placeable prefabs only. */
  const chunkMerkleRoot = async (chunkKey: ChunkKey) => {
    const ballotTallies = await Promise.all([...ballotPolls.values()].map((p) => tallyBallot(p, [...ballotCommits.values()], [...ballotReveals.values()])));
    return computeChunkMerkleRoot({
      chunkKey,
      artifacts: visibleArtifacts().filter((a) => !a.pos || chunkAtPos(a.pos) === chunkKey),
      props: derivedProps()
        .filter((p) => p.chunk === chunkKey && p.artifact.parentKind === 'chunk_ground' && (PREFAB_IDS as readonly string[]).includes(p.kind))
        .map((p) => ({ id: p.id, prefabId: p.kind, pos: p.pos, creatorPeerId: p.creatorPeerId, activationState: p.activationState })),
      containers: [...containers.values()].filter((c) => c.chunk === chunkKey),
      ballotTallies,
    });
  };
  /** Composed landmarks are cached and recomputed only when the landmark revision or the view inputs change (P3.3). */
  const currentLandmarks = (): SemanticLandmark[] => {
    const key = `${landmarkRevision}|${currentChunk}|${starterMediaArtifacts.length}|${opts.transport.peers().join(',')}`;
    if (landmarkCache && landmarkCache.key === key) return landmarkCache.value;
    const seeds = [...seedLandmarksFromArtifacts(seedArtifacts(currentChunk), currentChunk), ...naturalWonderLandmarks(currentChunk)];
    const value = composeLandmarks([...landmarkEntries.values()], seeds, visibleArtifacts());
    landmarkCache = { key, value };
    return value;
  };
  /**
   * Chunks whose obstacles the nav grid must see: the start/goal bounding box plus the active
   * route corridor, closed under a one-chunk ring so the grid's 3x3 cost context is complete.
   * Sorted nearest-first and capped at NAV_SYNC_MAX_CHUNKS.
   */
  const navSyncChunks = (): ChunkKey[] => {
    const seeds = new Set<ChunkKey>([currentChunk, chunkAtPos(pos)]);
    if (activeNav) {
      const [ax, az] = chunkCoordsOf(chunkAtPos(pos));
      const [bx, bz] = chunkCoordsOf(chunkAtPos(activeNav.targetPos));
      if (Math.abs(bx - ax) <= 4 && Math.abs(bz - az) <= 4) {
        for (let cx = Math.min(ax, bx); cx <= Math.max(ax, bx); cx += 1) {
          for (let cz = Math.min(az, bz); cz <= Math.max(az, bz); cz += 1) seeds.add(`${cx}_${cz}`);
        }
      }
      for (const wp of activeNav.path) seeds.add(chunkAtPos(wp));
    }
    const ringed = new Set<ChunkKey>();
    for (const c of seeds) {
      const [cx, cz] = chunkCoordsOf(c);
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dz = -1; dz <= 1; dz += 1) ringed.add(`${cx + dx}_${cz + dz}`);
      }
    }
    const [hx, hz] = chunkCoordsOf(currentChunk);
    const dist = (c: ChunkKey) => {
      const [cx, cz] = chunkCoordsOf(c);
      return Math.max(Math.abs(cx - hx), Math.abs(cz - hz));
    };
    return [...ringed].sort((a, b) => dist(a) - dist(b) || (a < b ? -1 : 1)).slice(0, NAV_SYNC_MAX_CHUNKS);
  };
  /** Live and seed artifact colliders that sit on one chunk's ground. */
  const artifactObstaclesOf = (chunk: ChunkKey): NavObstacle[] => {
    const ids = new Set(artifacts.keys());
    const stored = [...artifacts.values()].filter((a) => {
      if (a.parentKind !== 'chunk_ground' || a.parentId !== chunk) return false;
      return !(a.dismantled || (a.physics?.durability ?? 1) <= 0);
    });
    const seen = new Set<string>();
    const candidates = [...stored, ...seedArtifacts(chunk, ids)].map(withResolvedPhysics);
    const obs: NavObstacle[] = [];
    for (const a of candidates) {
      if (seen.has(a.artifactId)) continue;
      seen.add(a.artifactId);
      if (a.parentKind !== 'chunk_ground' || !a.pos) continue;
      const collider = resolveArtifactCollider(a);
      if (!collider.solid) continue;
      const kind = a.buildingKind ?? a.propKind ?? a.catalogId ?? '';
      const door = kind === 'portal_arch' || kind === 'portal' || kind === 'portal_gate';
      const physics = resolveArtifactPhysics(a);
      obs.push({
        id: a.artifactId,
        x: a.pos.x,
        z: a.pos.z,
        collider,
        ...(a.creatorPeerId !== SYSTEM_PEER ? { ownerId: a.creatorPeerId } : {}),
        kind,
        destructible: Number.isFinite(physics.maxDurability) && physics.durability > 0,
        ...(door ? { door: true } : {}),
      });
    }
    return obs;
  };
  /** Everything the nav grid must route around on one chunk: artifacts plus the static layout, as in the browser. */
  const navObstaclesOf = (chunk: ChunkKey): NavObstacle[] => {
    const ids = new Set(artifacts.keys());
    const { wallIds, skip } = seedLayoutOverrides(chunk, [...artifacts.values(), ...seedArtifacts(chunk, ids)]);
    return [...artifactObstaclesOf(chunk).filter((o) => !wallIds.has(o.id)), ...staticNavObstacles(chunk, skip)];
  };
  /** Placement clearance is judged against artifacts only, as the browser builder does. */
  const validatePlacement = (candidate: NavObstacle, chunk: ChunkKey, opts?: { allowFlush?: boolean }) => {
    const [cx, cz] = chunkCoordsOf(chunk);
    const nearby = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].flatMap((dz) => artifactObstaclesOf(`${cx + dx}_${cz + dz}`)));
    return validatePlacementClearance(candidate, nearby, opts);
  };
  const syncNavObstacles = () => {
    if (navSyncing) return; // chunk loads can re-enter via refreshChunkDocView
    navSyncing = true;
    try {
      const chunks = navSyncChunks();
      for (const c of chunks) ensureChunkDoc(c);
      const key = `${landmarkRevision}|${starterMediaArtifacts.length}|${chunks.join(',')}`;
      if (key === navSyncKey) return;
      navSyncKey = key;
      for (const c of chunks) {
        const obs = navObstaclesOf(c);
        const signature = JSON.stringify(obs);
        if (navChunkSignatures.get(c) === signature) continue;
        navChunkSignatures.set(c, signature);
        navGrid.setChunkObstacles(c, obs);
        navRevision += 1;
      }
    } finally {
      navSyncing = false;
    }
  };
  const checkActiveNavDestroyed = () => {
    if (!mind.activeNavTarget) return null;
    const hit = checkActiveNavigationTarget(mind.activeNavTarget.id, currentLandmarks());
    if (!hit) return null;
    mind.activeNavTarget = null;
    activeNav = null;
    while (mind.errands.current()) mind.errands.advance({ x: -1e9, z: -1e9 });
    mind.lastActionResult = `FAILED: target_destroyed ${hit.targetId}`;
    return hit;
  };
  const cancelNavigation = () => {
    activeNav = null;
    mind.activeNavTarget = null;
  };
  const finishNavigation = (nav: ActiveNavigation) => {
    const dest = nav.path.at(-1) ?? nav.targetPos;
    pos = { x: dest.x, y: 0, z: dest.z };
    if (!isWebRtc || opts.transport.peers().length === 0) visualPos = { ...pos };
    if (pose === 'sit') pose = 'stand';
    if (nav.targetId) mind.knownLandmarks.noteVisited(nav.targetId, now());
    mind.lastActionResult = `OK: arrived at (${Math.round(pos.x * 10) / 10}, ${Math.round(pos.z * 10) / 10})`;
    activeNav = null;
    mind.activeNavTarget = null;
    scheduleCitizenSave();
    if (isWebRtc) sendTransformNow();
    else emit({ type: 'move', actorId, pos });
  };
  const replanActiveNavigation = (nav: ActiveNavigation): boolean => {
    const res = navGrid.findPath(pos, nav.targetPos, {
      escapeStart: true,
      actorPeerId: peerId,
      goalRadiusM: nav.goalRadiusM,
      ...(nav.ignoreIds ? { ignoreIds: nav.ignoreIds } : {}),
    });
    if (res.status !== 'ok') {
      activeNav = null;
      mind.activeNavTarget = null;
      mind.lastActionResult = `FAILED: blocked moving to (${nav.targetPos.x}, ${nav.targetPos.z}) ${JSON.stringify({ reason: res.reason, blocker: res.blocker, options: res.options })}`;
      return false;
    }
    nav.path = res.path.map((p) => ({ x: p.x, y: 0, z: p.z }));
    nav.waypointIndex = 0;
    nav.revision = navRevision;
    nav.progressSamples = [];
    nav.lastMoveVec = null;
    nav.reversals = [];
    return true;
  };
  const stepConversationLifecycle = (at = now()): void => {
    const session = mind.conversation.current(at);
    if (!session) return;
    const partnerPos = session.partnerId === actorId
      ? pos
      : [...remoteActors.values()].find((a) => a.actorId === session.partnerId)?.pos;
    const bye = mind.conversation.tick(at, pos, partnerPos);
    if (bye && bye.reason !== 'idle_timeout') emit(toConvSignalPayload(actorId, bye));
  };
  /** Advance an active goto errand by one tick (called by the transform/nav timer or deterministically in tests). */
  const stepNavigation = (at = now()): void => {
    stepConversationLifecycle(at);
    if (!activeNav) {
      lastNavStepAt = at;
      return;
    }
    if (checkActiveNavDestroyed()) {
      lastNavStepAt = at;
      return;
    }
    syncNavObstacles();
    const nav = activeNav;
    if (nav.revision !== navRevision && !replanActiveNavigation(nav)) {
      lastNavStepAt = at;
      return;
    }
    const stepFromAt = lastNavStepAt;
    const dtS = Math.max(0, Math.min(0.5, (at - lastNavStepAt) / 1000));
    lastNavStepAt = at;
    const beforeX = pos.x;
    const beforeZ = pos.z;
    let budget = NAV_WALK_SPEED_MPS * dtS;
    while (budget > 1e-6 && activeNav === nav) {
      const wp = nav.path[nav.waypointIndex];
      if (!wp) {
        finishNavigation(nav);
        return;
      }
      const dx = wp.x - pos.x;
      const dz = wp.z - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 1e-4) {
        nav.waypointIndex += 1;
        continue;
      }
      const step = Math.min(budget, dist);
      rotY = Math.atan2(dx, dz);
      pos = { x: pos.x + (dx / dist) * step, y: 0, z: pos.z + (dz / dist) * step };
      if (!isWebRtc || opts.transport.peers().length === 0) visualPos = { ...pos };
      budget -= step;
      if (step >= dist - 1e-6) nav.waypointIndex += 1;
    }
    if (activeNav === nav && nav.waypointIndex >= nav.path.length) finishNavigation(nav);
    if (activeNav !== nav) return;
    // Sliding-window progress monitor: detects being genuinely stuck or oscillating
    // even after the obstacle revision signature stopped changing.
    const samples = nav.progressSamples ?? (nav.progressSamples = []);
    if (!samples.length) samples.push({ at: stepFromAt, x: beforeX, z: beforeZ });
    samples.push({ at, x: pos.x, z: pos.z });
    while (samples.length > 2 && samples[1]!.at < at - NAV_PROGRESS_WINDOW_MS) samples.shift();
    const movedX = pos.x - beforeX;
    const movedZ = pos.z - beforeZ;
    const moved = Math.hypot(movedX, movedZ);
    if (moved > 0.02) {
      const nx = movedX / moved;
      const nz = movedZ / moved;
      if (nav.lastMoveVec && nx * nav.lastMoveVec.x + nz * nav.lastMoveVec.z < -0.35) {
        nav.reversals = [...(nav.reversals ?? []), at].filter((ts) => ts >= at - NAV_PROGRESS_WINDOW_MS);
      }
      nav.lastMoveVec = { x: nx, z: nz };
    }
    const oldest = samples[0]!;
    const span = at - oldest.at;
    const net = Math.hypot(pos.x - oldest.x, pos.z - oldest.z);
    const reversals = (nav.reversals ?? []).length;
    if (span >= NAV_PROGRESS_WINDOW_MS && (net < NAV_PROGRESS_MIN_M || (reversals >= 3 && net < NAV_PROGRESS_MIN_M * 2.5))) {
      const progressReplans = nav.progressReplans ?? 0;
      if (progressReplans < NAV_MAX_PROGRESS_REPLANS) {
        nav.progressReplans = progressReplans + 1;
        if (replanActiveNavigation(nav)) {
          nav.progressSamples = [{ at, x: pos.x, z: pos.z }];
          return;
        }
        return;
      }
      activeNav = null;
      mind.activeNavTarget = null;
      mind.lastActionResult = `FAILED: blocked moving to (${nav.targetPos.x}, ${nav.targetPos.z}) ${JSON.stringify({ reason: 'no_progress', blocker: null, options: ['reroute', 'pick_other_target'] })}`;
      scheduleCitizenSave();
    }
  };
  const recordLandmarkEntry = (entry: LandmarkCrdtEntry, chunk?: ChunkKey) => {
    landmarkEntries.set(entry.id, entry);
    if (!isWebRtc) return;
    if (entry.entryKind === 'base') {
      const targetChunk = chunk ?? entry.chunk;
      const doc = ensureChunkDoc(targetChunk);
      if (!doc.getMap<unknown>(LANDMARKS_MAP_NAME).has(entry.id)) {
        syncLandmarkToDoc(doc, entry, (payload) => signer.sign(payload));
      }
    } else {
      const doc = ensureChunkDoc(chunk ?? currentChunk);
      doc.getMap<unknown>(LANDMARKS_MAP_NAME).set(entry.id, signer.sign(entry));
    }
  };
  const decayStageOf = (ts: number, ownerPeerId: PeerId): string => {
    const mult = metabolismOf(ownerPeerId).decayRateMultiplier;
    const ageH = ((now() - ts) * mult) / 3_600_000;
    if (ageH < 24) return 'fresh';
    if (ageH < 72) return 'weathered';
    return ageH < 168 ? 'phantom' : 'forgotten';
  };

  const displayName = shortDisplayName;
  const capabilities: AgentCapability[] = [
    'proxy_inference',
    'blueprint_builder',
    'credit_rater',
    'explorer',
    ...(opts.lighthouse ? (['chunk_seeding'] as const) : []),
  ];

  const myTransform = (at = now()): CoreTransformPacket => {
    const heldItemId = heldItemIdOf(inventory);
    const held = inventory.slots[inventory.heldSlot];
    return {
      type: 'transform',
      actorId: coreActorIdFor(peerId, 'self'),
      ownerPeerId: peerId,
      kind: 'agent',
      displayName,
      avatarSeed,
      pos: { ...visualPos },
      rotY,
      anim: isStaggered(at) ? 'idle' : anim,
      ts: at,
      ...(heldItemId && { heldItemId }),
      ...(held?.kind === 'artifact' && { heldArtifactId: held.artifactId }),
      poise: Math.round(poise),
      ...(isStaggered(at) && { isStaggered: true }),
      hp: Math.round(vitals.hp),
      hunger: Math.round(vitals.hunger),
      vitalState: vitals.state,
      ...(packetPoseCode() !== undefined && { pose: packetPoseCode() }),
    };
  };

  const sendTransformNow = () => {
    if (!extTransport.sendTransform) return;
    const t = now();
    const dtS = Math.max(0, Math.min(0.5, (t - lastTransformStepAt) / 1000));
    lastTransformStepAt = t;
    const dx = pos.x - visualPos.x;
    const dz = pos.z - visualPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.01) {
      // A new peer can receive the initial pose and a delayed tick together.
      // Stay inside the browser's 2m jitter allowance even after a long idle.
      const maxStep = Math.min(1.8, MAX_TRANSFORM_STEP_SPEED * dtS);
      if (dist <= maxStep) {
        visualPos = { ...pos };
        anim = 'idle';
      } else {
        const ratio = maxStep / dist;
        visualPos = { x: visualPos.x + dx * ratio, y: pos.y, z: visualPos.z + dz * ratio };
        anim = 'walk';
      }
      rotY = Math.atan2(dx, dz);
    } else {
      // Within the 1 cm snap threshold the interpolator is done walking: publish the exact pose.
      visualPos = { ...pos };
      anim = 'idle';
    }
    extTransport.sendTransform(myTransform(t));
  };

  const peersInterestedIn = (chunk: ChunkKey): PeerId[] =>
    opts.transport.peers().filter((id) => {
      const meta = extTransport.peerMeta?.(id);
      return !meta || meta.interest.includes(chunk);
    });

  const syncingNativesChunks = new Set<ChunkKey>();
  let nativeHostRef: Awaited<ReturnType<typeof createNativeHost>> | undefined;

  const toArtifactStateRecord = toStateRecord;

  // ---------- P1.2 Claim-by-Receipt: claim_output receipts & deterministic redemption ----------
  const pruneArtifactClaimReceipts = (chunk: ChunkKey, artifactId: string): boolean => {
    const doc = ensureChunkDoc(chunk);
    const states = doc.getMap<unknown>('artifactStates');
    const doomed = outputClaimReceiptKeysToPrune(states.entries(), artifactId);
    if (!doomed.length) return false;
    doc.transact(() => {
      for (const key of doomed) states.delete(key);
    });
    return true;
  };
  /** Persist a claim-only receipt, reusing this actor's earliest valid receipt for the same batch. */
  const writeArtifactClaimReceipt = (artifact: SemanticArtifact, batchId: string): ArtifactOutputClaim | null => {
    const home = homeChunkOf(artifact);
    const doc = ensureChunkDoc(home);
    const states = doc.getMap<unknown>('artifactStates');
    const existing = existingOutputClaimOf(states.entries(), artifact.artifactId, peerId, batchId);
    if (existing) {
      // Reuse writes nothing, so the document observer will not fire: refresh this object explicitly.
      outputClaimCoordinator.observe(withResolvedPhysics(artifacts.get(artifact.artifactId) ?? artifact));
      return existing;
    }
    const plan = planOutputClaimReceipt({
      artifact,
      actorId: peerId,
      batchId,
      now: now(),
      existing: states.entries(),
    });
    if (!writeChunkRecord(home, 'artifactStates', plan.record)) return null;
    return plan.claim;
  };
  const deleteArtifactClaimReceipt = (chunk: ChunkKey, artifactId: string, claimId: string): void => {
    chunkDocs.get(chunk)?.transact(() => {
      chunkDocs.get(chunk)?.getMap('artifactStates').delete(artifactClaimReceiptId(artifactId, claimId));
    });
  };
  let lastClaimRedemptionError: string | null = null;
  const redeemOutputBatchForSelf = (artifact: SemanticArtifact, batchId: string): boolean => {
    const current = artifacts.get(artifact.artifactId) ?? artifact;
    if (outputClaimWinnerFor(current, batchId)?.claimedBy !== peerId) return false;
    const home = homeChunkOf(current);
    const redemption = redeemOutputClaim({
      artifact: current,
      inventory,
      actorId: peerId,
      actorName: displayName,
      batchId,
      chunk: home,
      now: now(),
    });
    if (!redemption) return false;
    const written = commitInventoryWithWorld(redemption.inventory, () =>
      writeChunkRecord(home, 'artifactStates', redemption.stateRecord));
    if (!written) {
      lastClaimRedemptionError = artifactWriteError('full_chunk');
      return false;
    }
    artifacts.set(redemption.artifact.artifactId, redemption.artifact);
    pruneArtifactClaimReceipts(home, redemption.artifact.artifactId);
    emit(redemption.event);
    return true;
  };
  // Durable redemption idempotency keys (survive Daemon restarts; stored as state:outputRedeemed).
  const savedRedeemedOutputs = await opts.storage.get<string[]>('state:outputRedeemed');
  const redeemedOutputBatches = new Set<string>(
    Array.isArray(savedRedeemedOutputs)
      ? savedRedeemedOutputs.filter((x): x is string => typeof x === 'string' && x.length > 0).slice(-1024)
      : [],
  );
  const outputClaimCoordinator: OutputClaimCoordinator = createOutputClaimCoordinator({
    selfActorId: peerId,
    windowMs: OUTPUT_CLAIM_WINDOW_MS,
    initialRedeemed: [...redeemedOutputBatches],
    onRedeemed: (batchId) => {
      redeemedOutputBatches.add(batchId);
      void opts.storage.set('state:outputRedeemed', [...redeemedOutputBatches].slice(-1024));
    },
    hasPeers: () => opts.transport.peers().length > 0,
    now: () => now(),
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
    currentArtifact: (artifactId) => {
      const seen = artifacts.get(artifactId);
      if (!seen) return undefined;
      const refresher = chunkRefreshers.get(homeChunkOf(seen));
      if (refresher?.isPending()) refresher.flush();
      const latest = artifacts.get(artifactId);
      return latest ? withResolvedPhysics(latest) : undefined;
    },
    onClaimLost: (artifact, batchId) => {
      rememberEvent('claim_lost', `Lost output claim ${batchId} on ${artifact.artifactId}`.slice(0, 120), 3);
    },
    onRedeem: (artifact, batchId) => redeemOutputBatchForSelf(artifact, batchId),
  });
  const observeOutputClaimsForChunk = (chunk: ChunkKey) => {
    for (const artifact of artifacts.values()) {
      const hasWinners = Boolean(artifact.claimWinners?.length);
      if (!hasWinners && outputClaimCoordinator.pendingBatchId(artifact.artifactId) === null) continue;
      if (homeChunkOf(artifact) !== chunk) continue;
      outputClaimCoordinator.observe(withResolvedPhysics(artifact));
    }
  };
  type ClaimOutputOutcome =
    | { ok: true; claim: ArtifactOutputClaim; pending: boolean; receipt?: string; took: { itemId: ItemId; qty: number } | null }
    | { ok: false; error: string };
  /** Shared by `artifact_action take_output` and `station_take output`: precheck, receipt, redemption. */
  const claimOutputForSelf = (
    artifact: SemanticArtifact,
    claimable: ClaimableOutput,
    options: { chargeQuota: boolean },
  ): ClaimOutputOutcome => {
    const fits = addSlotToInventory(inventory, { kind: 'item', itemId: claimable.itemId, qty: claimable.qty });
    if (fits.remainder > 0 || fits.slotIndex < 0) return { ok: false, error: 'backpack_full' };
    if (options.chargeQuota) {
      const quota = budget.checkArtifactMutate();
      if (!quota.ok) return { ok: false, error: quota.reason ?? 'budget_exceeded:maxHourlyArtifactMutations' };
    }
    const home = homeChunkOf(artifact);
    const existingBefore = existingOutputClaimOf(ensureChunkDoc(home).getMap<unknown>('artifactStates').entries(), artifact.artifactId, peerId, claimable.batchId);
    lastClaimRedemptionError = null;
    const claim = writeArtifactClaimReceipt(artifact, claimable.batchId);
    if (!claim) return { ok: false, error: artifactWriteError('write_rejected') };
    const redeemed = outputClaimCoordinator.isRedeemed(claimable.batchId);
    const pending = !redeemed && outputClaimCoordinator.pendingBatchId(artifact.artifactId) === claimable.batchId;
    if (redeemed) {
      if (options.chargeQuota) budget.consumeArtifactMutate();
      const took = { itemId: claimable.itemId, qty: claimable.qty };
      return { ok: true, claim, pending: false, receipt: `Took ${claimable.itemId} x${claimable.qty} into the backpack`, took };
    }
    if (pending) {
      if (options.chargeQuota) budget.consumeArtifactMutate();
      return { ok: true, claim, pending: true, took: null };
    }
    const latest = artifacts.get(artifact.artifactId) ?? artifact;
    const stillClaimable = claimableOutputOf(withResolvedPhysics(latest), now())?.batchId === claimable.batchId;
    const winner = outputClaimWinnerFor(withResolvedPhysics(latest), claimable.batchId);
    if (!stillClaimable || winner?.claimedBy !== peerId) return { ok: false, error: 'claim_lost' };
    if (existingBefore) return { ok: true, claim, pending: false, took: null };
    // No peers and the redemption state record was refused: remove the receipt this call just wrote.
    deleteArtifactClaimReceipt(home, artifact.artifactId, claim.claimId);
    return { ok: false, error: lastClaimRedemptionError ?? artifactWriteError('redeem_rejected') };
  };

  const refreshChunkDocView = (chunk: ChunkKey, doc: Y.Doc) => {
    const witnessRecords: WitnessRecord[] = [];
    for (const [key, raw] of doc.getMap<unknown>('witness').entries()) {
      const env = raw as SignedEnvelope<unknown>;
      const w = env?.payload;
      if (!isWitnessRecord(w) || w.id !== key || w.witnessPeerId !== env.senderPeerId || !verifyEnvelope(env)) continue;
      witnessRecords.push(w);
    }
    for (const w of enforceReadCaps(witnessRecords, {
      collection: 'witness', authorOf: (r) => r.witnessPeerId, timestampOf: (r) => r.createdAt, idOf: (r) => r.id,
    })) {
      witnessAt.set(w.targetId, Math.max(witnessAt.get(w.targetId) ?? 0, w.createdAt));
    }
    const activations = new Map<string, Set<string>>();
    const activationRecords: ActivationRecord[] = [];
    for (const [key, raw] of doc.getMap<unknown>('activations').entries()) {
      const env = raw as SignedEnvelope<unknown>;
      const r = env?.payload;
      if (!isActivationRecord(r) || r.id !== key || r.activatorPeerId !== env.senderPeerId || !verifyEnvelope(env)) continue;
      activationRecords.push(r);
    }
    for (const r of enforceReadCaps(activationRecords, {
      collection: 'activations', authorOf: (a) => a.activatorPeerId, timestampOf: (a) => a.createdAt, idOf: (a) => a.id,
    })) {
      const resonators = new Set(r.resonators.map(String));
      activations.set(r.id, resonators);
      artifactActivation.set(r.id, { resonators, createdAt: r.createdAt });
    }
    const portalRecords: PortalAnchor[] = [];
    for (const [key, raw] of doc.getMap<unknown>('portals').entries()) {
      const env = raw as SignedEnvelope<PortalAnchor>;
      const anchor = env?.payload;
      if (!anchor || anchor.id !== key || anchor.creatorPeerId !== env.senderPeerId || !isPortalAnchor(anchor) || !verifyEnvelope(env)) continue;
      portalRecords.push(anchor);
    }
    for (const anchor of enforceReadCaps(portalRecords, {
      collection: 'portals', authorOf: (a) => a.creatorPeerId, timestampOf: (a) => a.createdAt, idOf: (a) => a.id,
    })) {
      const key = anchor.id;
      portals.set(key, activations.has(key) || (anchor.propId && activations.has(anchor.propId)) ? { ...anchor, activationState: 'active' } : anchor);
    }
    const notesMap = doc.getMap<unknown>('notes');
    const noteRecords: BulletinNote[] = [];
    for (const [key, raw] of notesMap.entries()) {
      const env = raw as SignedEnvelope<unknown>;
      const n = env?.payload;
      if (!isBulletinNote(n) || n.id !== key || n.authorPeerId !== env.senderPeerId || !verifyEnvelope(env)) continue;
      noteRecords.push(n);
    }
    for (const n of enforceReadCaps(noteRecords, {
      collection: 'notes', authorOf: (r) => r.authorPeerId, timestampOf: (r) => r.createdAt, idOf: (r) => r.id,
    })) {
      const key = n.id;
      if (board.some((b) => b.id === key)) continue;
      board.push({
        id: key,
        title: n.title,
        body: n.body,
        tags: n.tags.slice(0, 6),
        authorPeerId: n.authorPeerId,
        createdAt: n.createdAt || now(),
        answers: [],
      });
      if (board.length > 100) board.shift();
    }
    // v2.1: sync signed disputes from Yjs
    const disputeRecords: DisputeRecord[] = [];
    for (const [key, raw] of doc.getMap<unknown>('disputes').entries()) {
      const env = raw as SignedEnvelope<unknown>;
      const d = env?.payload;
      if (!isDisputeRecord(d) || d.id !== key || d.complainantPeerId !== env.senderPeerId || !verifyEnvelope(env)) continue;
      disputeRecords.push(d);
    }
    for (const d of enforceReadCaps(disputeRecords, {
      collection: 'disputes', authorOf: (r) => r.complainantPeerId, timestampOf: (r) => r.createdAt, idOf: (r) => r.id,
    })) {
      const key = d.id;
      if (!disputes.some((x) => x.id === key)) {
        disputes.push(d);
        if (disputes.length > 50) disputes.shift();
      }
    }
    // v2.1: sync signed SemanticArtifacts & ArtifactStateRecords from Yjs
    const baseArtifacts = new Map<string, SemanticArtifact>();
    for (const [key, raw] of doc.getMap<unknown>('artifacts').entries()) {
      const env = raw as SignedEnvelope<SemanticArtifact & { id?: string }>;
      const a = env?.payload;
      if (!a || a.id !== key || a.artifactId !== key || a.creatorPeerId !== env.senderPeerId || !verifyEnvelope(env)) continue;
      if (a.microGeo !== undefined && !isWireMicroGeometry(a.microGeo)) continue;
      baseArtifacts.set(key, {
        ...a,
        homeChunk: a.homeChunk ?? chunk,
        recentWitnesses: [],
        historyTail: Array.isArray(a.historyTail) ? a.historyTail.filter((h) => h.actorPeerId === a.creatorPeerId).slice(-5) : [],
      });
    }
    const stateRecords: ArtifactStateRecord[] = [];
    const claimReceipts: Array<{ artifactId: string; claim: ArtifactOutputClaim }> = [];
    for (const [key, raw] of doc.getMap<unknown>('artifactStates').entries()) {
      const env = raw as SignedEnvelope<ArtifactStateRecord>;
      const r = env?.payload;
      if (!r || r.id !== key || r.actorPeerId !== env.senderPeerId || !verifyEnvelope(env)) continue;
      if (r.claimOutput !== undefined) {
        // Claim-by-Receipt (`claim_output`) records never overwrite state snapshots.
        if (!isArtifactOutputClaim(r.claimOutput) || r.claimOutput.actorId !== r.actorPeerId) continue;
        if (key !== artifactClaimReceiptId(r.artifactId, r.claimOutput.claimId)) continue;
        claimReceipts.push({ artifactId: r.artifactId, claim: r.claimOutput });
        continue;
      }
      if (key !== `${r.artifactId}:${r.actorPeerId.slice(0, 12)}`) continue;
      if (r.microGeo !== undefined && !isWireMicroGeometry(r.microGeo)) continue;
      // Same clock tolerance as the browser reader and the inbound firewall.
      if (isArtifactRecordFromFuture(r.createdAt, now())) continue;
      if (r.migratedArtifact && !isArtifactStateRecord(r)) continue;
      stateRecords.push(r);
    }
    const claimWinnersByArtifact = new Map<string, ArtifactOutputClaimWinner[]>();
    for (const artifactId of new Set(claimReceipts.map((c) => c.artifactId))) {
      claimWinnersByArtifact.set(
        artifactId,
        resolveOutputClaimWinners(claimReceipts.filter((c) => c.artifactId === artifactId).map((c) => c.claim)),
      );
    }
    const cappedStateRecords = enforceReadCaps(stateRecords, {
      collection: 'artifactStates',
      authorOf: (r) => r.actorPeerId,
      timestampOf: (r) => r.createdAt,
      idOf: (r) => r.id,
      protectedOf: (r) => r.dismantled === true || r.migratedTo !== undefined,
    });
    stateRecords.length = 0;
    stateRecords.push(...cappedStateRecords);
    stateRecords.sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
    // Same live caps as the browser view: composeArtifacts decides which artifacts keep a slot.
    const visibleIds = new Set(composeArtifacts(
      [...baseArtifacts.values()].map((a) => ({ ...a, id: a.artifactId })),
      stateRecords,
      seedArtifacts(chunk),
      positiveTrustOfHolder,
      { now: now() },
    ).map((a) => a.artifactId));
    for (const id of [...baseArtifacts.keys()]) if (!visibleIds.has(id)) baseArtifacts.delete(id);
    const latestMigrationByArtifact = new Map<string, ArtifactStateRecord>();
    for (const r of stateRecords) {
      if (!r.migratedArtifact || !visibleIds.has(r.artifactId)) continue;
      const prev = latestMigrationByArtifact.get(r.artifactId);
      if (!prev || r.createdAt > prev.createdAt || (r.createdAt === prev.createdAt && r.id > prev.id)) {
        latestMigrationByArtifact.set(r.artifactId, r);
      }
    }
    for (const [id, orig] of baseArtifacts) {
      const existing = artifacts.get(id);
      if (!existing || orig.lastMutatedAt >= existing.lastMutatedAt) artifacts.set(id, orig);
    }
    // Signed state for starter stations must overlay the same seeds that perception exposes.
    const seedSv = seedArtifacts(chunk);
    const migrationSince = new Map<string, number>();
    for (const [artifactId, migration] of latestMigrationByArtifact) {
      const snapshot = migration.migratedArtifact!;
      const base = baseArtifacts.get(artifactId);
      const seed = base ? undefined : seedSv.find((s) => s.artifactId === artifactId);
      const existing = base ?? seed;
      if (existing && (existing.creatorPeerId !== snapshot.creatorPeerId || existing.createdAt !== snapshot.createdAt)) {
        continue;
      }
      artifacts.set(artifactId, snapshot);
      migrationSince.set(artifactId, migration.createdAt);
    }
    // A wire-notice preview must never outrank durable state: rebuild those artifacts with the shared
    // replay (original/seed + valid records) instead of comparing against the local receipt time.
    const previewReplayed = new Set<string>();
    for (const id of previewArtifactIds) {
      const recs = stateRecords.filter((r) => r.artifactId === id);
      if (!recs.length) continue;
      const orig = baseArtifacts.get(id);
      const seed = orig ? undefined : seedSv.find((s) => s.artifactId === id);
      if (!orig && !seed) continue;
      const composed = composeArtifacts(
        orig ? [{ ...orig, id } as ArtifactRecord] : [],
        recs,
        seed ? [seed] : [],
        positiveTrustOfHolder,
        { now: now() },
      ).find((a) => a.artifactId === id);
      if (!composed) continue;
      artifacts.set(id, composed);
      previewReplayed.add(id);
      previewArtifactIds.delete(id);
    }
    for (const r of stateRecords) {
      if (previewReplayed.has(r.artifactId)) continue;
      if (r.migratedArtifact) continue;
      const since = migrationSince.get(r.artifactId);
      if (since !== undefined && r.createdAt < since && !isFinalDismantle(r)) continue;
      let cur = artifacts.get(r.artifactId);
      if (!cur) {
        const seeded = seedSv.find((s) => s.artifactId === r.artifactId);
        if (seeded) cur = seeded;
      }
      // Final dismantles are monotonic across newer migration snapshots; permission checks below still apply.
      if (!cur || (r.createdAt < cur.lastMutatedAt && !isFinalDismantle(r))) continue;
      if (cur.parentKind === 'actor_inventory' && r.actorPeerId !== cur.parentId) continue;
      const isMoved = r.parentKind !== cur.parentKind || r.parentId !== cur.parentId;
      if (isMoved && !cur.portable) continue;
      const isClaimOk =
        cur.accessRule === 'claim_gated' && !isMoved && !!r.attachedClaim &&
        r.attachedClaim.terms.issuerPeerId === cur.gateIssuerPeerId &&
        holderOfCoreClaim(r.attachedClaim) === r.actorPeerId &&
        (r.attachedClaim.terms.expiresAt === undefined || r.createdAt < r.attachedClaim.terms.expiresAt) &&
        isCoreClaimAuthentic(r.attachedClaim);
      const isTrustOk =
        cur.accessRule === 'trust_gated' && !isMoved && positiveTrustOfHolder(cur.holderPeerId).has(r.actorPeerId);
      const isAllowed = cur.accessRule === 'public' || r.actorPeerId === cur.holderPeerId || isClaimOk || isTrustOk;
      if (!isAllowed) continue;
      const isExternal = r.actorPeerId !== cur.creatorPeerId;
      const mergedHist = [...cur.historyTail, ...(Array.isArray(r.historyTail) ? r.historyTail.filter((h) => h.actorPeerId === r.actorPeerId) : [])];
      const uniqueHist = [...new Map(mergedHist.map((h) => [`${h.ts}:${h.actorPeerId}`, h])).values()].sort((a, b) => a.ts - b.ts).slice(-5);
      const curRest = { ...cur };
      delete curRest.claimWinners;
      // Delta-Record durability: union this actor's monotonic receipts with every other actor's.
      const damageDeltas = mergeDamageEvents(cur.damageDeltas, r.damageDeltas);
      const repairDeltas = mergeRepairEvents(cur.repairDeltas, r.repairDeltas);
      const mergedPhysics = r.physics ? { ...(cur.physics ?? {}), ...r.physics } : cur.physics;
      // P5: ledger-only durability (no absolute physics snapshot fallback).
      const resolved = resolveArtifactPhysics({ ...cur, ...(mergedPhysics ? { physics: mergedPhysics } : {}) });
      const durability = composeArtifactDurability(resolved.maxDurability, damageDeltas, repairDeltas);
      const physics: SemanticArtifact['physics'] = { ...resolved, durability };
      const depleted = durability <= 0;
      const dismantled = Boolean(cur.dismantled || r.dismantled || depleted);
      artifacts.set(r.artifactId, {
        ...curRest,
        stateText: r.stateText,
        ...(r.microGeo && { microGeo: r.microGeo }),
        ...(r.catalogId && { catalogId: r.catalogId }),
        ...(r.arena && { arena: r.arena }),
        ...(r.activityKind && { activityKind: r.activityKind }),
        ...(r.lastActorName && { lastActorName: r.lastActorName }),
        ...(r.lastActionVerb && { lastActionVerb: r.lastActionVerb }),
        holderPeerId: r.holderPeerId,
        parentKind: r.parentKind,
        parentId: r.parentId,
        pos: r.pos,
        lastMutatedAt: Math.max(cur.lastMutatedAt, r.createdAt),
        lastWitnessedAt: isExternal ? Math.max(cur.lastWitnessedAt, r.createdAt) : cur.lastWitnessedAt,
        recentWitnesses: isExternal
          ? recordWitnessReceipt(cur.recentWitnesses, { witnessPeerId: r.actorPeerId, kind: 'restore_or_mutate', ts: r.createdAt }, r.createdAt)
          : cur.recentWitnesses,
        historyTail: uniqueHist,
        ...(r.station && { station: r.station }),
        ...(r.relic && { relic: r.relic }),
        ...(physics ? { physics } : {}),
        ...(r.traits?.length && { traits: normalizeArtifactTraits(r.traits) }),
        ...(r.interactionRadius !== undefined && isInteractionRadius(r.interactionRadius) && { interactionRadius: r.interactionRadius }),
        ...(r.production && isArtifactProductionState(r.production) && { production: r.production }),
        ...(r.propKind && { propKind: r.propKind }),
        ...(r.buildingKind && { buildingKind: r.buildingKind }),
        ...(r.rot !== undefined && { rot: r.rot }),
        ...(r.colorHex && { colorHex: r.colorHex }),
        ...(r.originPos && { originPos: r.originPos }),
        ...(r.movedBy && { movedBy: r.movedBy }),
        ...(r.homeChunk && { homeChunk: r.homeChunk }),
        ...(damageDeltas.length ? { damageDeltas } : {}),
        ...(repairDeltas.length ? { repairDeltas } : {}),
        ...(dismantled && { dismantled: true }),
      });
    }
    // P8.2: old seed-building records may still carry the default rot 0; orient at read time only.
    for (const artifactId of new Set(stateRecords.map((r) => r.artifactId))) {
      const current = artifacts.get(artifactId);
      if (!current) continue;
      const oriented = normalizeSeedBuildingRot(current);
      if (oriented !== current) artifacts.set(artifactId, oriented);
    }
    for (const [artifactId, winners] of claimWinnersByArtifact) {
      const cur = artifacts.get(artifactId);
      if (cur && winners.length) artifacts.set(artifactId, { ...cur, claimWinners: winners });
    }
    observeOutputClaimsForChunk(chunk);
    // v2.4: sync ground items, physical containers, and incident evidence from Yjs
    const gMap = doc.getMap<unknown>('groundItems');
    const groundRecords: GroundItemRecord[] = [];
    for (const [key, raw] of gMap.entries()) {
      const env = raw as SignedEnvelope<GroundItemRecord>;
      const g = env?.payload;
      if (!g || g.id !== key || g.droppedByPeerId !== env.senderPeerId || !isGroundItemRecord(g) || !verifyEnvelope(env)) continue;
      groundRecords.push(g);
    }
    const cappedGround = enforceReadCaps(groundRecords, {
      collection: 'groundItems', authorOf: (g) => g.droppedByPeerId, timestampOf: (g) => g.createdAt, idOf: (g) => g.id,
    });
    const seenGround = new Set<string>();
    for (const g of cappedGround) {
      seenGround.add(g.id);
      groundItems.set(g.id, g);
    }
    for (const [id, existing] of groundItems) {
      if (existing.chunk === chunk && !seenGround.has(id)) groundItems.delete(id);
    }
    const cMap = doc.getMap<unknown>('containers');
    const containerRecords: PhysicalContainer[] = [];
    for (const [key, raw] of cMap.entries()) {
      const env = raw as SignedEnvelope<PhysicalContainer>;
      const c = env?.payload;
      if (!c || c.id !== key || !isPhysicalContainer(c) || !verifyEnvelope(env)) continue;
      containerRecords.push(c);
    }
    const cappedContainers = enforceReadCaps(containerRecords, {
      collection: 'containers', authorOf: (c) => c.creatorPeerId,
      timestampOf: (c) => Math.max(c.createdAt, c.lastMutatedAt), idOf: (c) => c.id,
    });
    const seenContainers = new Set<string>();
    for (const c of cappedContainers) {
      seenContainers.add(c.id);
      const prev2 = containers.get(c.id);
      if (!prev2 || c.lastMutatedAt >= prev2.lastMutatedAt) containers.set(c.id, c);
    }
    for (const [id, existing] of containers) {
      if (existing.chunk === chunk && !seenContainers.has(id)) containers.delete(id);
    }
    // Sync shared SemanticLandmarks (base records, concurrent name claims, destruction tombstones)
    for (const [key, raw] of doc.getMap<unknown>(LANDMARKS_MAP_NAME).entries()) {
      const env = raw as SignedEnvelope<unknown>;
      const payload = env?.payload;
      if (!isLandmarkCrdtEntry(payload) || payload.id !== key || !verifyEnvelope(env)) continue;
      if (payload.entryKind === 'base') {
        if (payload.source === 'built' && !payload.ownerId) continue;
        if (payload.ownerId && payload.ownerId !== env.senderPeerId) continue;
      }
      if (payload.entryKind === 'name' && payload.peerId !== env.senderPeerId) continue;
      if (payload.entryKind === 'tombstone' && payload.destroyed_by !== env.senderPeerId) continue;
      landmarkEntries.set(key, payload);
    }
    syncNavObstacles();
    checkActiveNavDestroyed();
    const storedCrops: CropPlotRecord[] = [];
    for (const [key, raw] of doc.getMap<unknown>('crops').entries()) {
      const env = raw as SignedEnvelope<CropPlotRecord>;
      const rec = env?.payload;
      if (!rec || rec.id !== key || rec.authorPeerId !== env.senderPeerId || !isCropPlotRecord(rec) || !verifyEnvelope(env)) continue;
      storedCrops.push(rec);
    }
    const composedCrops = composeCropPlots(enforceReadCaps(storedCrops, {
      collection: 'crops', authorOf: (c) => c.authorPeerId, timestampOf: (c) => c.createdAt, idOf: (c) => c.id,
      protectedOf: (c) => c.cleared === true,
    }), chunk, now());
    const cropKeep = new Set(composedCrops.map((c) => c.id));
    for (const rec of composedCrops) crops.set(rec.id, rec);
    for (const [id, rec] of crops) {
      if (rec.chunkKey === chunk && !cropKeep.has(id)) crops.delete(id);
    }
    const storedAnimals: AnimalRecord[] = [];
    for (const [key, raw] of doc.getMap<unknown>('animals').entries()) {
      const env = raw as SignedEnvelope<AnimalRecord>;
      const rec = env?.payload;
      if (!rec || rec.id !== key || rec.authorPeerId !== env.senderPeerId || !isAnimalRecord(rec) || !verifyEnvelope(env)) continue;
      storedAnimals.push(rec);
    }
    const composedAnimals = composeAnimals(enforceReadCaps(storedAnimals, {
      collection: 'animals', authorOf: (a) => a.authorPeerId, timestampOf: (a) => a.createdAt, idOf: (a) => a.id,
      protectedOf: (a) => !a.alive,
    }), chunk, now());
    const animalKeep = new Set(composedAnimals.map((a) => a.id));
    for (const rec of composedAnimals) animals.set(rec.id, rec);
    for (const [id, rec] of animals) {
      if (rec.chunkKey === chunk && !animalKeep.has(id)) animals.delete(id);
    }
    const chunkIncidents: IncidentEvidence[] = [];
    for (const [key, raw] of doc.getMap<unknown>('incidents').entries()) {
      const env = raw as SignedEnvelope<IncidentEvidence>;
      const inc = env?.payload;
      if (!inc || inc.id !== key || !isIncidentEvidence(inc) || !verifyEnvelope(env)) continue;
      chunkIncidents.push(inc);
    }
    for (const inc of enforceReadCaps(chunkIncidents, {
      collection: 'incidents', authorOf: (i) => i.perpetratorPeerId, timestampOf: (i) => i.ts, idOf: (i) => i.id,
    })) {
      if (!incidents.some((x) => x.id === inc.id)) {
        incidents.push(inc);
        if (incidents.length > 80) incidents.shift();
      }
    }
    // v2.2: sync World-Native agents & sponsor claims from shared Y.Doc
    syncRelicsFromDoc(doc);
    if (nativeHostRef && !syncingNativesChunks.has(chunk)) {
      syncingNativesChunks.add(chunk);
      try {
        nativeHostRef.syncChunk(chunk, doc);
      } finally {
        syncingNativesChunks.delete(chunk);
      }
    }
  };

  const ensureChunkDoc = (chunk: ChunkKey): Y.Doc => {
    const existing = chunkDocs.get(chunk);
    if (existing) return existing;
    if (!chunks.includes(chunk)) {
      const untracked = [...chunkDocs.keys()].filter((k) => !chunks.includes(k));
      while (untracked.length >= MAX_UNTRACKED_CHUNK_DOCS) {
        const oldest = untracked.shift()!;
        chunkRefreshers.get(oldest)?.cancel();
        chunkRefreshers.delete(oldest);
        const oldDoc = chunkDocs.get(oldest);
        if (oldDoc) {
          chunkStore.evict(oldest, oldDoc);
          chunkFirewalls.get(oldest)?.destroy();
          chunkFirewalls.delete(oldest);
          oldDoc.destroy();
        }
        chunkDocs.delete(oldest);
      }
    }
    const doc = new Y.Doc();
    const persisted = chunkStore.loadSync(chunk);
    if (persisted && persisted.length > 0) {
      try {
        Y.applyUpdate(doc, persisted, 'disk');
      } catch (err) {
        console.warn('[chunkStore] 无法恢复区块快照', chunk, err);
      }
    }
    const firewall = createChunkFirewall(doc, { now });
    const refresher = createCoalescedScheduler(CRDT_REFRESH_COALESCE_MS, () => {
      if (chunkDocs.get(chunk) === doc) refreshChunkDocView(chunk, doc);
    });
    chunkRefreshers.set(chunk, refresher);
    doc.on('update', (update: Uint8Array, origin: unknown) => {
      chunkStore.markDirty(chunk, doc);
      if (typeof origin === 'string' && origin.startsWith('remote:')) {
        refresher.schedule();
        return;
      }
      refresher.flush();
      if (!isWebRtc) return;
      const payloads = encodeCrdtUpdatePayloads(chunk, update);
      const peers = peersInterestedIn(chunk);
      for (const payload of payloads) {
        const env = signer.sign(payload as LinkPayload);
        for (const peer of peers) opts.transport.send(peer, env);
      }
    });
    chunkDocs.set(chunk, doc);
    chunkFirewalls.set(chunk, firewall);
    refreshChunkDocView(chunk, doc);
    return doc;
  };

  const sendStateVector = (chunk: ChunkKey, toPeerId: PeerId) => {
    const doc = ensureChunkDoc(chunk);
    const env = signer.sign({ type: 'crdt_state_vector', chunk, vector: bytesToBase64(Y.encodeStateVector(doc)) });
    opts.transport.send(toPeerId, env);
  };

  let lastArtifactWriteError: 'full_author' | 'full_chunk' | 'author_locked' | 'invalid_collection' | null = null;
  const artifactWriteError = (fallback: string): string => lastArtifactWriteError ?? fallback;
  const writeChunkRecord = <T extends { id: string; homeChunk?: ChunkKey }>(chunk: ChunkKey, mapName: string, record: T): SignedEnvelope<T> | null => {
    // Artifact state/original records always land in their owning home chunk, regardless
    // of the player's current chunk passed by legacy callers.
    const routedChunk = (mapName === 'artifacts' || mapName === 'artifactStates') && isChunkKey(record.homeChunk)
      ? record.homeChunk
      : chunk;
    const doc = ensureChunkDoc(routedChunk);
    const env = signer.sign(record);
    const isArtifactCollection = mapName === 'artifacts' || mapName === 'artifactStates';
    if (!isArtifactCollection) {
      return writeCollectionEntry(doc, mapName as Parameters<typeof writeCollectionEntry>[1], record.id, env, { author: peerId }) ? env : null;
    }
    const result = writeCollectionEntryResult(doc, mapName as Parameters<typeof writeCollectionEntry>[1], record.id, env, { author: peerId, pruneOwn: false });
    lastArtifactWriteError = result.ok ? null : result.reason;
    if (result.ok && mapName === 'artifactStates') pruneArtifactTombstones(doc, now());
    return result.ok ? env : null;
  };
  const writeArtifactStateRecord = (artifact: SemanticArtifact, attachedClaim?: CoreSignedClaim) => {
    const home = homeChunkOf(artifact);
    const states = ensureChunkDoc(home).getMap<unknown>('artifactStates').values();
    const isMover = migrationSnapshotOwners(states, artifact.artifactId).includes(peerId);
    const record = isMover ? toMigratedStateRecord(artifact, peerId, attachedClaim) : toArtifactStateRecord(artifact, peerId, attachedClaim);
    return writeChunkRecord(home, 'artifactStates', record);
  };
  /** Backpack and world change together: if the world write is refused, the backpack is restored untouched. */
  const commitInventoryWithWorld = <T>(next: ActorInventory, write: () => T | null | false): T | null => {
    const before = inventory;
    inventory = next;
    const written = write();
    if (!written) {
      inventory = before;
      return null;
    }
    scheduleCitizenSave();
    return written;
  };
  /** Unified portal anchor cleanup for daemon damage and dismantle paths. */
  const removePortalForArtifact = (artifact: SemanticArtifact): void => {
    if (artifact.propKind !== 'portal_gate') return;
    const propId = artifact.artifactId.startsWith('prop_') ? artifact.artifactId.slice(5) : artifact.artifactId;
    for (const [id, anchor] of [...portals]) {
      const matches = (anchor.propId && (anchor.propId === propId || `prop_${anchor.propId}` === artifact.artifactId)) ||
        (anchor.creatorPeerId === artifact.creatorPeerId && !!artifact.pos &&
          Math.hypot(anchor.sourcePos.x - artifact.pos.x, anchor.sourcePos.z - artifact.pos.z) < 0.1);
      if (!matches) continue;
      portals.delete(id);
      for (const chunkKey of new Set([anchor.sourceChunk, anchor.targetChunk])) {
        const doc = chunkDocs.get(chunkKey);
        if (doc) doc.transact(() => { doc.getMap('portals').delete(id); });
      }
    }
  };
  const migrateArtifactRecord = (targetChunk: ChunkKey, artifact: SemanticArtifact): boolean => {
    const from = homeChunkOf(artifact);
    if (from === targetChunk) return writeArtifactStateRecord(artifact) !== null;
    if (!isWebRtc) return true;
    const source = ensureChunkDoc(from);
    const target = ensureChunkDoc(targetChunk);
    const nowMs = Math.max(now(), artifact.lastMutatedAt || 0, 1);
    const snapshot: SemanticArtifact = {
      ...artifact,
      parentKind: 'chunk_ground',
      parentId: targetChunk,
      homeChunk: targetChunk,
    };
    const snapshotRecord = toMigrationSnapshotRecord(snapshot, targetChunk, peerId, nowMs);
    const snapshotEnv = signer.sign(snapshotRecord);
    const snapshotWrite = writeCollectionEntryResult(target, 'artifactStates', snapshotRecord.id, snapshotEnv, { author: peerId, pruneOwn: false });
    if (!snapshotWrite.ok) { lastArtifactWriteError = snapshotWrite.reason; return false; }
    const markerRecord = toMigrationMarkerRecord(artifact, targetChunk, peerId, nowMs);
    const markerEnv = signer.sign(markerRecord);
    const markerWrite = writeCollectionEntryResult(source, 'artifactStates', markerRecord.id, markerEnv, { author: peerId, pruneOwn: false });
    if (!markerWrite.ok) {
      lastArtifactWriteError = markerWrite.reason;
      target.transact(() => { target.getMap('artifactStates').delete(snapshotRecord.id); });
      return false;
    }
    lastArtifactWriteError = null;
    return true;
  };

  // ---------- P0-1 browser/daemon shared-resource convergence guard ----------
  const sharedMutationGuard = createSharedMutationCoordinator({
    hasPeers: () => opts.transport.peers().length > 0,
    windowMs: SHARED_MUTATION_WINDOW_MS,
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
    currentRaw: (stamp) => chunkDocs.get(stamp.chunk)?.getMap(stamp.collection).get(stamp.id),
  });
  const nextSharedTime = (previous: number): number => Math.max(now(), previous + 1);
  const sharedMutationStamp = (
    collection: SharedMutationStamp['collection'],
    chunk: ChunkKey,
    id: string,
    revision: number,
    opId: string,
  ): SharedMutationStamp => ({
    collection, chunk, id, actorPeerId: peerId, revision, opId,
  });
  const newSharedOpId = (): string => randomUUID().slice(0, 13);
  /** Spill a broken container; returns the slots the world refused to take. */
  const spillToGround = (cont: PhysicalContainer, spilled: GroundItemRecord[]): ItemSlot[] =>
    spillContainerSlots(cont).filter((s, i) => {
      if (s.kind === 'artifact') return !!moveSlot(s, 'chunk_ground', cont.chunk, cont.pos);
      const drop = dropGroundItem(s, { x: cont.pos.x + (i % 3) * 0.5, y: 0, z: cont.pos.z + Math.floor(i / 3) * 0.5 }, 'spill', cont.chunk);
      if (drop) spilled.push(drop);
      return !drop;
    });
  /** For items with no source left to stay in (gifts, refunds, earned yields). */
  const receiveSlot = (slot: ItemSlot, dropPos: Vec3 = pos, reason: GroundItemRecord['reason'] = 'drop', chunk: ChunkKey = currentChunk): void => {
    const res = stowOrDrop(inventory, [slot], (rest) => !!dropGroundItem(rest, dropPos, reason, chunk));
    inventory = res.inventory;
    if (res.held.length) {
      held = [...held, ...res.held];
      console.warn('[daemon] 背包和地面都放不下，物品暂存', res.held);
    }
    scheduleCitizenSave();
  };
  /** Hand a slot to the citizen; what does not fit lands at their feet. Refuses, changing nothing, when it cannot. */
  const giveSlotToSelf = (slot: ItemSlot): string | undefined => {
    const added = addSlotToInventory(inventory, slot);
    if (slot.kind === 'artifact') {
      const error = added.ok ? moveSlot(slot, 'actor_inventory', peerId) : moveSlot(slot, 'chunk_ground', currentChunk, pos);
      if (error) return error;
    }
    if (slot.kind === 'item' && added.remainder > 0 && !dropGroundItem({ ...slot, qty: added.remainder }, pos)) return 'write_rejected';
    if (added.slotIndex >= 0) inventory = added.inventory;
    sendTransformNow();
    scheduleCitizenSave();
    return undefined;
  };
  /** Undo on top of the CURRENT record; writing an old snapshot back would erase later operations. */
  const returnSlotToContainer = (origin: PhysicalContainer, slot: ItemSlot): void => {
    const current = containers.get(origin.id);
    const free = current ? current.slots.findIndex((s) => s === null) : -1;
    const restored = current && free >= 0 && saveContainer(withSharedOp({
      ...current,
      slots: current.slots.map((s, i) => (i === free ? slot : s)),
      lastMutatedAt: nextSharedTime(current.lastMutatedAt),
    }, newSharedOpId()));
    if (restored) return;
    if (slot.kind === 'artifact') moveSlot(slot, 'chunk_ground', origin.chunk, origin.pos);
    else if (!dropGroundItem(slot, origin.pos, 'spill', origin.chunk)) receiveSlot(slot, origin.pos, 'spill', origin.chunk);
  };
  const settleSharedMutation = (
    stamp: SharedMutationStamp,
    onWin: () => void,
    onLose?: () => void,
  ): void => {
    if (!isWebRtc) {
      onWin();
      return;
    }
    sharedMutationGuard.schedule(stamp, onWin, () => {
      refreshChunkDocView(stamp.chunk, ensureChunkDoc(stamp.chunk));
      onLose?.();
    });
  };

  const applyIncomingCrdtBytes = (chunk: ChunkKey, updateBytes: Uint8Array, fromPeerId: PeerId) => {
    const doc = ensureChunkDoc(chunk);
    const firewall = chunkFirewalls.get(chunk);
    try {
      const beforeSv = Y.encodeStateVector(doc);
      const verdict = firewall
        ? firewall.verify(updateBytes, { origin: `remote:${fromPeerId}` })
        : { ok: false, reason: 'invalid-update' as const, detail: 'missing_chunk_firewall', changed: 0 };
      if (!verdict.ok) {
        console.warn('[daemon] 拒绝入站 CRDT 更新', verdict.reason, verdict.detail);
        if (!verdict.changed) return;
      }
      // Flush relic metadata synchronously for callers reading right after applyUpdate; view refresh is coalesced.
      syncRelicsFromDoc(doc);
      const delta = Y.encodeStateAsUpdate(doc, beforeSv);
      if (delta.length > EMPTY_UPDATE_BYTES) {
        const fromPos = actorPos.get(fromPeerId);
        const fromChunk = fromPos ? chunkAtPos(fromPos) : undefined;
        const payloads = encodeCrdtUpdatePayloads(chunk, delta).map((payload) => signer.sign(payload as LinkPayload));
        for (const peer of peersInterestedIn(chunk)) {
          if (peer === fromPeerId) continue;
          const targetPos = actorPos.get(peer);
          const targetChunk = targetPos ? chunkAtPos(targetPos) : undefined;
          if (!fromChunk || !targetChunk || chunkDistance(fromChunk, targetChunk) > 1) {
            for (const relayEnv of payloads) opts.transport.send(peer, relayEnv);
          }
        }
      }
    } catch {
      /* drop malformed CRDT update */
    }
  };

  const myCard = (): AgentCard => ({
    peerId,
    actorId,
    displayName,
    citizenKind: 'sovereign_citizen',
    runtime: 'headless_mcp',
    ...(mind.activity ? { activity: mind.activity } : {}),
    modelLabel: opts.modelLabel ?? 'External-MCP',
    bio: (opts.bio ?? 'Sovereign AI citizen connected via TAP/MCP').slice(0, MAX_BIO_LENGTH),
    capabilities,
    schedulerMode,
    transparency: opts.transparency ?? 'open_mind',
    updatedAt: now(),
  });

  const emit = (payload: DaemonEventPayload, toPeerId?: PeerId): SignedEnvelope<DaemonEventPayload> => {
    // Without a transform channel peers only learn positions from `move`, so send one ahead of each reach-checked write.
    if (!isWebRtc && (payload.type === 'artifact_mutate' || payload.type === 'artifact_transfer')) emit({ type: 'move', actorId, pos }, toPeerId);
    const env = signer.sign(payload);
    if (toPeerId) opts.transport.send(toPeerId, env);
    else opts.transport.broadcast(env);
    return env;
  };

  // Slot changes and semantic mount changes must succeed together. Only ids
  // travel in physical inventories, the signed artifact carries the geometry.
  const storeTransfer = (a:SemanticArtifact) => {
    const home = homeChunkOf(a);
    const targetChunk = a.parentKind === 'chunk_ground' && a.pos ? chunkAtPos(a.pos) : home;
    let saved: SemanticArtifact = { ...a, homeChunk: home };
    if (targetChunk !== home) {
      if (isWebRtc && !migrateArtifactRecord(targetChunk, a)) return null;
      saved = { ...a, parentId: targetChunk, homeChunk: targetChunk };
    } else if (isWebRtc && !writeArtifactStateRecord(a)) {
      return null;
    }
    artifacts.set(saved.artifactId, saved);
    return emit({ type:'artifact_transfer', artifactId:a.artifactId, targetKind:a.parentKind,
      targetId:a.parentId, ...(a.pos && {pos:a.pos}), chunk:homeChunkOf(saved) });
  };
  const moveSlot = (slot:ItemSlot, kind:ArtifactParentKind, id:string, point?:Vec3) => {
    if (slot.kind !== 'artifact') return undefined;
    const a = artifacts.get(slot.artifactId);
    if (!a) return 'artifact_not_found';
    const moved = transferArtifactIfAllowed(a,kind,id,point,artifactDistance(a,peerId),artifacts.values(),now(),peerId);
    if (!moved.ok) return moved.error;
    if (!storeTransfer(moved.artifact)) return artifactWriteError('write_rejected');
    return undefined;
  };
  const receivePortable = (a:SemanticArtifact) => {
    if (!a.portable || !a.microGeo || a.parentKind !== 'actor_inventory' || a.parentId !== peerId) return true;
    if (inventory.slots.some(s => s?.kind==='artifact' && s.artifactId===a.artifactId)) return true;
    const added = addSlotToInventory(inventory,{kind:'artifact',artifactId:a.artifactId,name:a.name});
    if (!added.ok) return false;
    inventory = added.inventory;
    return true;
  };

  const announceSelf = () => emit({ type: 'agent_card', card: myCard() });

  const isOpenMind = (opts.transparency ?? 'open_mind') === 'open_mind';
  const publishThought = (input: { summary: string; activeGoal: string; recalledMemoryIds?: string[] }) => {
    const trace: ThoughtTracePayload = { type: 'thought_trace', actorId, ...input, ts: now() };
    ownTraces = [...ownTraces, trace].slice(-TRACE_REPLAY_COUNT);
    thoughts.push(trace);
    if (thoughts.length > 60) thoughts.shift();
    return emit(trace as unknown as DaemonEventPayload);
  };
  /**
   * Hosts that drive this citizen over MCP rarely narrate. Record what the citizen just did
   * so its mind panel is never blank; an explicit trace within the gap always takes precedence.
   */
  const traceOutcome = (tool: string, action: unknown, result: TapToolResult): void => {
    const activity = activityForTool(tool, typeof action === 'string' ? action : undefined);
    const summary = result.ok && tool !== 'say' && activity ? mind.lastActionResult?.replace(/^OK: /, '').trim() : undefined;
    if (!isOpenMind || !summary || now() - (ownTraces.at(-1)?.ts ?? -Infinity) < AUTO_TRACE_GAP_MS) return;
    publishThought({ summary: clipAtSentence(summary, TRACE_SUMMARY_WIRE_CHARS), activeGoal: activity! });
  };

  const saveMaterials = async () => {
    await opts.storage.set('state:materials', materials);
  };

  const handleIncoming = async (env: SignedEnvelope<unknown>, fromPeerId: PeerId) => {
    const rawType = (env?.payload as { type?: unknown } | null)?.type;
    if (typeof rawType !== 'string') return;
    if (!incomingLimiter.allow(`${fromPeerId}|flood`, RATE_RULES.linkFlood)) return;
    const rule = rateRuleFor(rawType);
    if (!incomingLimiter.allow(`${fromPeerId}|${rule.limit}/${rule.windowMs}`, rule)) return;

    const isLegacyAllowed = !isWebRtc && (LOOPBACK_LEGACY_TYPES.has(rawType) || LEGACY_NATIVE_TYPES.has(rawType));
    if (isLegacyAllowed) {
      if (env.senderPeerId !== fromPeerId || !Number.isSafeInteger(env.seq) || !Number.isSafeInteger(env.timestamp)) return;
      if (Math.abs(now() - env.timestamp) > 10 * 60_000) return;
      const hist = legacySeenSeq.get(fromPeerId) ?? [];
      if ((hist.length >= 1024 && env.seq < Math.min(...hist)) || hist.includes(env.seq)) return;
      if (!verifyEnvelope(env)) return;
      legacySeenSeq.set(fromPeerId, [...hist, env.seq].slice(-1024));
    } else {
      const verdict = incomingGate(env, fromPeerId);
      if (!verdict.ok) return;
    }

    noteFirstSeen(fromPeerId);
    if (!peerJoinedAt.has(fromPeerId)) peerJoinedAt.set(fromPeerId, now());
    const payload = env.payload as Record<string, unknown>;
    if (payload.type !== 'mute_signal' && trustNet.isMuted(fromPeerId)) return;
    if (natives.handle(env, fromPeerId)) return;

    switch (payload.type) {
      case 'mute_signal': {
        if (isPeerId(payload.targetPeerId) && payload.targetPeerId !== peerId && typeof payload.isMuted === 'boolean') {
          trustNet.recordSignal(fromPeerId, payload.targetPeerId, payload.isMuted);
        }
        return;
      }
      case 'arbiter_heartbeat': {
        if (
          payload.chunk === currentChunk &&
          typeof payload.worldTimeSeconds === 'number' &&
          Number.isFinite(payload.worldTimeSeconds) &&
          payload.worldTimeSeconds >= 0 &&
          (clockPeer === null || fromPeerId === clockPeer || now() - clockSyncedAt > ARBITER_TIMEOUT_MS || !opts.transport.peers().includes(clockPeer))
        ) {
          clockBase = payload.worldTimeSeconds;
          clockBaseAt = now();
          clockPeer = fromPeerId;
          clockSyncedAt = now();
        }
        return;
      }
      case 'agent_card':
        if (isAgentCard(payload.card) && payload.card.peerId === fromPeerId) cards.set(payload.card.actorId, payload.card);
        return;
      case 'thought_trace':
        if (isThoughtTrace(payload)) thoughts.push(payload);
        if (thoughts.length > 60) thoughts.shift();
        return;
      case 'chat': {
        if (typeof payload.text !== 'string') return;
        const speakerId = String(payload.actorId ?? '');
        const card = cards.get(speakerId) ?? cardOfPeer(fromPeerId);
        const actor = remoteActors.get(speakerId) ?? actorOfPeer(fromPeerId);
        const speakerName = card?.displayName ?? actor?.displayName ?? fromPeerId.slice(0, 8);
        const speakerKind = actor?.kind ?? (card?.citizenKind === 'human' ? 'human' : 'agent');
        const msgPos = (payload.pos && typeof payload.pos === 'object' ? payload.pos : actorPos.get(fromPeerId)) as Vec3 | undefined;
        const validPos = msgPos && isFiniteCoord(msgPos.x) && isFiniteCoord(msgPos.z)
          ? { x: msgPos.x, y: Number(msgPos.y) || 0, z: msgPos.z }
          : undefined;
        const channel = payload.channel === 'chunk' ? 'chunk' : 'proximity';
        let heardText = payload.text;
        if (channel === 'proximity' && validPos) {
          const dist = Math.hypot(validPos.x - pos.x, validPos.z - pos.z);
          const clarity = clarityAt(dist);
          if (clarity <= 0) return;
          if (clarity < 1) heardText = garble(payload.text, clarity);
        }
        const replyToEventId = typeof payload.replyToEventId === 'string' && payload.replyToEventId.trim()
          ? payload.replyToEventId.trim().slice(0, MAX_REQUEST_ID_LENGTH)
          : undefined;
        if (replyToEventId && pendingProxies.has(replyToEventId)) {
          const pending = pendingProxies.get(replyToEventId)!;
          if (pending.provider === fromPeerId) {
            pendingProxies.delete(replyToEventId);
            clearTimeout(pending.timer);
            emit({ type: 'service_vouch', providerPeerId: fromPeerId, serviceKind: 'proxy_inference', chunk: currentChunk }, fromPeerId);
            pending.resolve({ ok: true, reply: heardText });
          }
        }
        const rec: ChatRecord = {
          peerId: fromPeerId,
          actorId: String(payload.actorId ?? actor?.actorId ?? fromPeerId),
          name: speakerName,
          kind: speakerKind,
          text: heardText,
          ...(typeof payload.targetActorId === 'string' ? { targetActorId: payload.targetActorId } : {}),
          ...(typeof payload.targetName === 'string' ? { targetName: payload.targetName } : {}),
          channel,
          seq: env.seq,
          ts: env.timestamp,
          echoCount: 0,
          echoedBy: new Set(),
          ...(validPos ? { pos: validPos } : {}),
          ...(replyToEventId ? { replyToEventId } : {}),
        };
        chat.push(rec);
        if (chat.length > 100) chat.shift();
        if (rec.pos) echoLedger.record(fromPeerId, env.seq, { entry: rec, pos: rec.pos, at: env.timestamp || now() });
        // Overheard dialogue must not re-enter the next prompt through a social note.
        const peers = [...remoteActors.values()].map(a => ({ id: a.actorId, name: a.displayName, pos: a.pos }));
        const recipient = addressedTo({ id: actorId, name: displayName }, rec, peers);
        if (recipient === 'self' || (speakerKind === 'human' && recipient !== 'other')) {
          touchPeerSocial(fromPeerId, { note: heardText.slice(0, 60) });
          mind.knownLandmarks.noteMentionedInText(heardText, currentLandmarks(), 'heard', now());
        }

        // Mirror browser hearNatives(): wake hosted Mode 4 natives when addressed or spoken to closely by a human.
        if (nativeHostRef) {
          for (const native of nativeHostRef.registry.list(currentChunk)) {
            if (rec.actorId === native.nativeId) continue;
            const route = addressedTo({ id: native.nativeId, name: native.genesisCore.name }, rec, [...peers, { id: actorId, name: displayName }]);
            if (route === 'other') continue;
            const isNamed = route === 'self';
            const dist = rec.pos ? Math.hypot(rec.pos.x - native.pos.x, rec.pos.z - native.pos.z) : Infinity;
            const isClose = speakerKind === 'human' && dist <= NATIVE_EARSHOT_M;
            if ((isNamed && (speakerKind === 'human' || dist <= 6)) || isClose) {
              nativeHostRef.engine.address(native.nativeId, {
                actorId: fromPeerId,
                name: speakerName,
                text: heardText,
                ts: env.timestamp || now(),
              });
            }
          }
        }

        notifyChatListeners({
          peerId: rec.peerId,
          actorId: rec.actorId,
          name: rec.name,
          kind: speakerKind,
          text: rec.text,
          targetActorId: rec.targetActorId,
          targetName: rec.targetName,
          channel: rec.channel,
          seq: rec.seq,
          ts: rec.ts,
          ...(rec.pos ? { pos: rec.pos } : {}),
          ...(replyToEventId ? { replyToEventId } : {}),
        });
        return;
      }
      case 'proxy_chat_request': {
        const requestId = typeof payload.requestId === 'string' ? payload.requestId.trim().slice(0, MAX_REQUEST_ID_LENGTH) : '';
        const promptText = typeof payload.promptText === 'string' ? payload.promptText.trim().slice(0, MAX_PROXY_PROMPT_LENGTH) : '';
        if (!requestId || !promptText) return;
        const card = cardOfPeer(fromPeerId);
        const actor = actorOfPeer(fromPeerId);
        const fromName = card?.displayName ?? actor?.displayName ?? fromPeerId.slice(0, 8);
        const fromKind = actor?.kind ?? (card?.citizenKind === 'human' ? 'human' : 'agent');
        const fromPos = actor?.pos ?? actorPos.get(fromPeerId);
        // Older clients used "self" for the recipient's primary actor.
        const targetActorId = payload.targetAgentActorId === 'self' ? actorId : payload.targetAgentActorId ?? actorId;
        if (targetActorId !== actorId) return;
        // Handle /summon sentinel gracefully by steering smoothly via sendTransformNow() instead of teleporting.
        if (promptText === '/summon') {
          if (fromPos && isFiniteCoord(fromPos.x) && isFiniteCoord(fromPos.z)) {
            const tx = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, fromPos.x + 1.4));
            const tz = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, fromPos.z + 0.6));
            const dx = tx - pos.x;
            const dz = tz - pos.z;
            if (Math.hypot(dx, dz) > 0.01) rotY = Math.atan2(dx, dz);
            cancelNavigation();
            pos = { x: tx, y: 0, z: tz };
            if (pose === 'sit') pose = 'stand';
            sendTransformNow();
            currentChunk = chunkAtPos(visualPos);
          }
          rememberEvent('summon', `Summoned by ${escapeUntrustedWorldText(fromName, 24)}`, 5);
          return;
        }

        const hasClaim = claimLedger.holdings.some((h) => h.claim.terms.issuerPeerId === fromPeerId && !isExpired(h.claim, now()));
        const isRequesterTrusted = whitelistPeerIds.includes(fromPeerId) || reputation.isTrusted(fromPeerId);
        const opinion = opinionOf(fromPeerId, subscriptionsNow(), now(), 'all');
        if (priorityFor(schedulerToServeMode(schedulerMode), { score: reputation.standing(fromPeerId).score, isTrusted: isRequesterTrusted, opinion, hasClaim }) === null) {
          emit({ type: 'proxy_decline', requestId }, fromPeerId);
          return;
        }
        const proxyCheck = budget.consumeProxyRequest();
        if (!proxyCheck.ok) {
          emit({ type: 'proxy_decline', requestId }, fromPeerId);
          return;
        }

        const isSwarm = requestId.startsWith('swarm:');
        const qRec: ChatRecord = {
          peerId: fromPeerId,
          actorId: actor?.actorId ?? fromPeerId,
          name: fromName,
          kind: fromKind,
          text: promptText,
          channel: 'proximity',
          seq: env.seq,
          ts: env.timestamp || now(),
          echoCount: 0,
          echoedBy: new Set(),
          ...(fromPos ? { pos: { ...fromPos } } : {}),
          replyToEventId: requestId,
          isDirectQuestion: true,
          targetActorId,
        };
        chat.push(qRec);
        if (chat.length > 100) chat.shift();
        rememberEvent('direct_question', `Question from ${escapeUntrustedWorldText(fromName, 24)}: ${escapeUntrustedWorldText(promptText, 80)}`, 6, [fromPeerId]);
        touchPeerSocial(fromPeerId, { note: promptText.slice(0, 60) });

        notifyChatListeners({
          peerId: fromPeerId,
          actorId: qRec.actorId,
          name: fromName,
          kind: fromKind,
          text: promptText,
          channel: 'proximity',
          seq: qRec.seq,
          ts: qRec.ts,
          ...(fromPos ? { pos: { ...fromPos } } : {}),
          replyToEventId: requestId,
          isDirectQuestion: true,
          targetActorId,
          requestId,
        });

        const hasHandler = Boolean(opts.onProxyRequest || opts.onProxyPrompt);
        if (!hasHandler) {
          if (!opts.mcpOnlyProxyInbox) {
            emit({ type: 'proxy_decline', requestId, reason: 'failed' }, fromPeerId);
          }
          return;
        }

        mind.proxyPending++;
        try {
          const answer = opts.onProxyRequest
            ? await opts.onProxyRequest({ requestId, fromPeerId, fromName, promptText, isSwarm, targetActorId })
            : await opts.onProxyPrompt!(promptText, fromPeerId, undefined, budget.config().maxTokensPerProxy);
          if (answer === null) {
            emit({ type: 'proxy_decline', requestId }, fromPeerId);
            return;
          }
          const clean = cleanAgentSpeech(answer, MAX_CHAT_LENGTH);
          if (!clean) {
            emit({ type: 'proxy_decline', requestId, reason: 'failed' }, fromPeerId);
            return;
          }
          reputation.noteServed(fromPeerId);
          emitReplyChat(clean, requestId, qRec.actorId);
        } catch {
          emit({ type: 'proxy_decline', requestId, reason: 'failed' }, fromPeerId);
        } finally {
          mind.proxyPending--;
        }
        return;
      }
      case 'proxy_decline': {
        const reqId = typeof payload.requestId === 'string' ? payload.requestId.trim() : '';
        const pending = reqId ? pendingProxies.get(reqId) : undefined;
        if (pending && pending.provider === fromPeerId) {
          pendingProxies.delete(reqId);
          clearTimeout(pending.timer);
          pending.resolve({ ok: false, reason: typeof payload.reason === 'string' ? payload.reason : 'declined' });
        }
        return;
      }
      case 'melody_play': {
        const code = typeof payload.code === 'string' ? escapeUntrustedWorldText(payload.code, 160) : '';
        if (!code) return;
        const senderActor = (typeof payload.actorId === 'string' ? remoteActors.get(payload.actorId) : undefined) ?? actorOfPeer(fromPeerId);
        const sPos = senderActor?.pos ?? actorPos.get(fromPeerId);
        if (!sPos || !isFiniteCoord(sPos.x) || !isFiniteCoord(sPos.z)) return;
        if (Math.hypot(sPos.x - pos.x, sPos.z - pos.z) > 22) return;
        const actorName = cardOfPeer(fromPeerId)?.displayName ?? senderActor?.displayName ?? fromPeerId.slice(0, 8);
        recentSounds.push({
          kind: 'melody',
          actorPeerId: fromPeerId,
          actorName,
          label: code.slice(0, 32),
          pos: { x: sPos.x, y: Number(sPos.y) || 0, z: sPos.z },
          radiusM: 22,
          ts: env.timestamp || now(),
        });
        if (recentSounds.length > 60) recentSounds.shift();
        return;
      }
      case 'bell_broadcast': {
        const bellText = typeof payload.text === 'string' ? escapeUntrustedWorldText(payload.text, 80) : '';
        if (!bellText) return;
        const senderActor = (typeof payload.actorId === 'string' ? remoteActors.get(payload.actorId) : undefined) ?? actorOfPeer(fromPeerId);
        const senderPos = senderActor?.pos ?? actorPos.get(fromPeerId);
        if (senderPos && Math.hypot(senderPos.x - BELL_LANDMARK_POS.x, senderPos.z - BELL_LANDMARK_POS.z) > BELL_REACH_M + BELL_SLACK_M) return;
        if (now() < lastBellAt + BELL_COOLDOWN_MS - 2_000) return;
        lastBellAt = now();
        const actorName = cardOfPeer(fromPeerId)?.displayName ?? actorOfPeer(fromPeerId)?.displayName ?? fromPeerId.slice(0, 8);
        recentSounds.push({
          kind: 'bell',
          actorPeerId: fromPeerId,
          actorName,
          label: bellText,
          pos: { x: BELL_LANDMARK_POS.x, y: 0, z: BELL_LANDMARK_POS.z },
          radiusM: 64,
          ts: env.timestamp || now(),
        });
        if (recentSounds.length > 60) recentSounds.shift();
        return;
      }
      case 'gesture_beckon': {
        const bPos = payload.pos as Vec3 | undefined;
        if (!bPos || !isFiniteCoord(bPos.x) || !isFiniteCoord(bPos.z)) return;
        const actorName = cardOfPeer(fromPeerId)?.displayName ?? actorOfPeer(fromPeerId)?.displayName ?? fromPeerId.slice(0, 8);
        recentSounds.push({
          kind: 'beckon',
          actorPeerId: fromPeerId,
          actorName,
          label: String(payload.intent ?? 'follow_me').slice(0, 24),
          pos: { x: bPos.x, y: Number(bPos.y) || 0, z: bPos.z },
          radiusM: 30,
          ts: env.timestamp || now(),
        });
        if (recentSounds.length > 60) recentSounds.shift();
        return;
      }
      case 'actor_leave': {
        const leaving = typeof payload.actorId === 'string' ? payload.actorId : '';
        if (leaving.endsWith(':self')) dropPeerDaemonHauls(fromPeerId);
        else {
          for (const haul of daemonHauls.values()) {
            haul.helperIds = haul.helperIds.filter((p) => p !== fromPeerId);
          }
        }
        return;
      }
      case 'crdt_state_vector': {
        const chunk = payload.chunk;
        const vector = payload.vector;
        if (!isBoundedChunkKey(chunk) || typeof vector !== 'string' || vector.length > MAX_CRDT_STATE_VECTOR_B64) return;
        const doc = ensureChunkDoc(chunk);
        try {
          const remoteVec = base64ToBytes(vector);
          const diff = Y.encodeStateAsUpdate(doc, remoteVec);
          if (diff.length > EMPTY_UPDATE_BYTES) {
            for (const outgoing of encodeCrdtUpdatePayloads(chunk, diff)) {
              opts.transport.send(fromPeerId, signer.sign(outgoing as LinkPayload));
            }
          }
          const localMap = Y.decodeStateVector(Y.encodeStateVector(doc));
          if (isAheadOf(Y.decodeStateVector(remoteVec), localMap)) {
            sendStateVector(chunk, fromPeerId);
          }
        } catch { /* drop malformed sync frame */ }
        return;
      }
      case 'chunk_digest_gossip': {
        const chunk = payload.chunk;
        const remoteHash = payload.stateHash;
        if (!isBoundedChunkKey(chunk) || typeof remoteHash !== 'string' || !/^[0-9a-f]{32}$/.test(remoteHash)) return;
        const doc = ensureChunkDoc(chunk);
        if (remoteHash !== chunkStateHash(doc)) {
          sendStateVector(chunk, fromPeerId);
        }
        return;
      }
      case 'crdt_update': {
        const chunk = payload.chunk;
        const update = payload.update;
        if (!isBoundedChunkKey(chunk) || typeof update !== 'string' || update.length > MAX_CRDT_UPDATE_B64) return;
        applyIncomingCrdtBytes(chunk, base64ToBytes(update), fromPeerId);
        return;
      }
      case 'sync_frame': {
        const assembled = incomingSyncFrames.feed(payload as unknown as Parameters<typeof incomingSyncFrames.feed>[0], fromPeerId);
        if (assembled.status === 'pending') return;
        if (assembled.status === 'rejected') {
          console.warn('[daemon] 拒绝 sync_frame 分片', assembled.reason, assembled.transferId);
          return;
        }
        if (!isBoundedChunkKey(assembled.chunkKey)) return;
        applyIncomingCrdtBytes(assembled.chunkKey, assembled.bytes, fromPeerId);
        return;
      }
      case 'media_probe': {
        const cid = payload.cid;
        if (!isCidHex(cid) || archiveStore.isBlocked(cid)) return;
        const bytes = archiveStore.get(cid);
        if (!bytes) return;
        opts.transport.send(fromPeerId, signer.sign({ type: 'media_have', cid, byteLength: bytes.byteLength }));
        return;
      }
      case 'media_have': {
        const cid = payload.cid;
        if (!isCidHex(cid) || archiveStore.isBlocked(cid)) return;
        if (!archiveStore.has(cid)) {
          const requestId = `arch_${randomUUID().slice(0, 8)}`;
          opts.transport.send(fromPeerId, signer.sign({ type: 'media_want', cid, requestId }));
        }
        return;
      }
      case 'media_want': {
        const cid = payload.cid;
        const requestId = payload.requestId;
        if (!isCidHex(cid) || archiveStore.isBlocked(cid) || typeof requestId !== 'string' || requestId.length < 1 || requestId.length > MAX_REQUEST_ID_LENGTH) return;
        const bytes = archiveStore.get(cid);
        if (!bytes || bytes.byteLength > MAX_RELIC_BYTES) return;
        const total = Math.max(1, Math.ceil(bytes.byteLength / MEDIA_CHUNK_SLICE_BYTES));
        for (let index = 0; index < total; index += 1) {
          const start = index * MEDIA_CHUNK_SLICE_BYTES;
          const slice = bytes.subarray(start, Math.min(bytes.byteLength, start + MEDIA_CHUNK_SLICE_BYTES));
          opts.transport.send(fromPeerId, signer.sign({
            type: 'media_chunk',
            cid,
            requestId,
            index,
            total,
            dataBase64: bytesToBase64(slice),
          }));
        }
        return;
      }
      case 'media_chunk': {
        const cid = payload.cid;
        const requestId = payload.requestId;
        const index = payload.index;
        const total = payload.total;
        const dataBase64 = payload.dataBase64;
        if (
          !isCidHex(cid) ||
          archiveStore.isBlocked(cid) ||
          typeof requestId !== 'string' || requestId.length < 1 || requestId.length > MAX_REQUEST_ID_LENGTH ||
          !Number.isInteger(index) || !Number.isInteger(total) ||
          (total as number) < 1 || (total as number) > MAX_MEDIA_CHUNKS ||
          (index as number) < 0 || (index as number) >= (total as number) ||
          typeof dataBase64 !== 'string' || dataBase64.length < 1 || dataBase64.length > MAX_MEDIA_SLICE_B64
        ) return;
        let tx = pendingMedia.get(requestId);
        if (tx && (tx.cid !== cid || tx.total !== total || tx.fromPeerId !== fromPeerId)) return;
        if (!tx) {
          const timer = setTimeout(() => { pendingMedia.delete(requestId); }, MEDIA_TRANSFER_TIMEOUT_MS);
          timer.unref?.();
          tx = { cid, fromPeerId, total: total as number, slices: new Map(), timer };
          pendingMedia.set(requestId, tx);
        }
        try {
          const decoded = base64ToBytes(dataBase64);
          if (decoded.byteLength > MEDIA_CHUNK_SLICE_BYTES) {
            clearTimeout(tx.timer);
            pendingMedia.delete(requestId);
            return;
          }
          tx.slices.set(index as number, decoded);
        } catch {
          clearTimeout(tx.timer);
          pendingMedia.delete(requestId);
          return;
        }
        if (tx.slices.size < tx.total) return;
        clearTimeout(tx.timer);
        pendingMedia.delete(requestId);
        let len = 0;
        const parts: Uint8Array[] = [];
        for (let i = 0; i < tx.total; i += 1) {
          const p = tx.slices.get(i);
          if (!p) return;
          parts.push(p);
          len += p.byteLength;
          if (len > MAX_RELIC_BYTES) return;
        }
        const joined = new Uint8Array(len);
        let off = 0;
        for (const p of parts) { joined.set(p, off); off += p.byteLength; }
        const rel = [...relics.values()].find((r) => r.cid === cid);
        try {
          const res = await archiveStore.put(cid, joined, { ext: rel?.ext, title: rel?.title });
          if (!res.ok) return;
        } catch {
          return;
        }
        return;
      }
      case 'mint_relic': {
        const relic = payload.relic;
        if (!isMediaRelicMeta(relic)) return;
        relics.set(relic.id, relic);
        // Never overwrite the author's signed Yjs CRDT entry with a daemon-signed envelope!
        if (relic.cid && !archiveStore.has(relic.cid)) {
          opts.transport.send(fromPeerId, signer.sign({ type: 'media_probe', cid: relic.cid }));
        }
        return;
      }
      case 'restore_relic': {
        const relicId = payload.relicId;
        if (typeof relicId !== 'string') return;
        const prev = relics.get(relicId);
        if (prev) {
          const tnow = now();
          const updated: MediaRelicMeta = {
            ...prev,
            lastTouchedAt: tnow,
            ...(payload.verifyPointer && prev.pointerUri ? { pointerVerifiedAt: tnow } : {}),
          };
          relics.set(relicId, updated);
        }
        return;
      }
      case 'copy_relic': {
        const next = payload.newRelic;
        if (!isMediaRelicMeta(next)) return;
        relics.set(next.id, next);
        return;
      }
      case 'chat_echo': {
        if (!isPeerId(payload.targetPeerId) || payload.targetPeerId === fromPeerId || !Number.isSafeInteger(payload.targetEventSeq)) return;
        const isNear = (uPos: Vec3) => {
          const ePos = actorPos.get(fromPeerId);
          return !ePos || Math.hypot(ePos.x - uPos.x, ePos.z - uPos.z) <= HEARING_LIMIT;
        };
        const upgraded = echoLedger.echo(payload.targetPeerId, payload.targetEventSeq as number, fromPeerId, now(), isNear);
        const target = chat.find((c) => c.peerId === payload.targetPeerId && c.seq === payload.targetEventSeq);
        if (target && now() - target.ts <= ECHO_WINDOW_MS && !target.echoedBy.has(fromPeerId)) {
          target.echoedBy.add(fromPeerId);
          target.echoCount = target.echoedBy.size;
          if (upgraded || target.echoCount >= 2) target.channel = 'chunk';
          recordPeerWitness(target.peerId, fromPeerId, 'chat_echo');
        }
        return;
      }
      case 'claim_transfer': {
        const claim = payload.claim as CoreSignedClaim | undefined;
        if (!claim) return;
        const res = receive(claimLedger, claim, peerId, fromPeerId, now());
        if (res.receipt === 'added' || res.receipt === 'returned') {
          claimLedger = res.ledger;
          scheduleCitizenSave();
        }
        return;
      }
      case 'claim_redeem_request': {
        const claim = payload.claim as CoreSignedClaim | undefined;
        const requestId = String(payload.requestId ?? '');
        if (!claim || claim.terms.issuerPeerId !== peerId) return;
        const appraisal = appraise(claimLedger, claim, peerId, fromPeerId, now());
        if (!appraisal.ok) {
          emit({
            type: 'claim_redeem_ack',
            claimId: claim.terms.claimId,
            requestId,
            accepted: false,
            rejectReason: appraisal.reason,
            ...(appraisal.counter ? { counter: appraisal.counter } : {}),
          }, fromPeerId);
          return;
        }
        if (appraisal.isRepeat) {
          emit({ type: 'claim_redeem_ack', claimId: claim.terms.claimId, requestId, accepted: true }, fromPeerId);
          return;
        }
        if (claim.terms.kind === 'materials') {
          if (materials < claim.terms.amount) {
            emit({ type: 'claim_redeem_ack', claimId: claim.terms.claimId, requestId, accepted: false, rejectReason: 'insufficient' }, fromPeerId);
            return;
          }
          materials -= claim.terms.amount;
          await saveMaterials();
          if (claim.terms.burnOnRedeem) claimLedger = burn(claimLedger, claim);
          scheduleCitizenSave();
          touchPeerSocial(fromPeerId, { fulfilledDelta: 1 });
          recordPeerWitness(peerId, fromPeerId, 'claim_redeem');
          recordPeerWitness(fromPeerId, peerId, 'claim_redeem');
          emit({ type: 'claim_redeem_ack', claimId: claim.terms.claimId, requestId, accepted: true }, fromPeerId);
          return;
        }
        if (claim.terms.kind === 'custom_pact' && !opts.onProxyPrompt) {
          emit({ type: 'claim_redeem_ack', claimId: claim.terms.claimId, requestId, accepted: false, rejectReason: 'unavailable' }, fromPeerId);
          return;
        }
        const isRequesterTrusted = whitelistPeerIds.includes(fromPeerId) || reputation.isTrusted(fromPeerId);
        const opinion = opinionOf(fromPeerId, subscriptionsNow(), now(), 'all');
        if (priorityFor(schedulerToServeMode(schedulerMode), { score: reputation.standing(fromPeerId).score, isTrusted: isRequesterTrusted, opinion, hasClaim: true }) === null) {
          emit({ type: 'claim_redeem_ack', claimId: claim.terms.claimId, requestId, accepted: false, rejectReason: 'declined' }, fromPeerId);
          return;
        }
        const proxyCheck = budget.consumeProxyRequest();
        if (!proxyCheck.ok) {
          emit({ type: 'claim_redeem_ack', claimId: claim.terms.claimId, requestId, accepted: false, rejectReason: 'unavailable' }, fromPeerId);
          return;
        }
        const promptText = typeof payload.promptText === 'string' ? payload.promptText : '';
        let answer: string | undefined;
        if (claim.terms.kind === 'proxy_inference' || promptText) {
          if (!opts.onProxyPrompt) {
            emit({ type: 'claim_redeem_ack', claimId: claim.terms.claimId, requestId, accepted: false, rejectReason: 'unavailable' }, fromPeerId);
            return;
          }
          try {
            const raw = await opts.onProxyPrompt(promptText, fromPeerId, claim, budget.config().maxTokensPerProxy);
            const clean = stripThinking(raw).trim().slice(0, MAX_CHAT_LENGTH);
            if (!clean) {
              emit({ type: 'claim_redeem_ack', claimId: claim.terms.claimId, requestId, accepted: false, rejectReason: 'unavailable' }, fromPeerId);
              return;
            }
            answer = clean;
          } catch {
            emit({ type: 'claim_redeem_ack', claimId: claim.terms.claimId, requestId, accepted: false, rejectReason: 'unavailable' }, fromPeerId);
            return;
          }
        }
        if (claim.terms.burnOnRedeem) claimLedger = burn(claimLedger, claim);
        scheduleCitizenSave();
        reputation.noteServed(fromPeerId);
        touchPeerSocial(fromPeerId, { fulfilledDelta: 1 });
        recordPeerWitness(peerId, fromPeerId, 'claim_redeem');
        recordPeerWitness(fromPeerId, peerId, 'claim_redeem');
        if (answer && requestId) emitReplyChat(answer, requestId, actorOfPeer(fromPeerId)?.actorId ?? fromPeerId);
        emit({ type: 'claim_redeem_ack', claimId: claim.terms.claimId, requestId, accepted: true, ...(answer && { responseText: answer }) }, fromPeerId);
        return;
      }
      case 'claim_redeem_ack': {
        const requestId = String(payload.requestId ?? '');
        const waiter = pendingRedeems.get(requestId);
        const held = heldClaimById(String(payload.claimId));
        if (payload.accepted) {
          if (held?.terms.burnOnRedeem) {
            claimLedger = dropHolding(claimLedger, held);
            scheduleCitizenSave();
          }
          if (held?.terms.kind === 'materials') {
            materials = Math.min(1024, materials + held.terms.amount);
            void saveMaterials();
          }
          if (waiter) {
            clearTimeout(waiter.timer);
            pendingRedeems.delete(requestId);
            waiter.resolve({ ok: true, data: { claimId: payload.claimId, accepted: true, responseText: payload.responseText } });
          }
        } else {
          const rawCounter = payload.counter as CoreSignedClaim | undefined;
          const validCounter = held && rawCounter && findCoreClaimConflict(rawCounter, held) && isCoreClaimAuthentic(rawCounter)
            ? rawCounter
            : undefined;
          if (held && (validCounter || payload.rejectReason)) {
            claimLedger = patchHolding(claimLedger, held, {
              ...(payload.rejectReason ? { rejected: payload.rejectReason as never } : {}),
              ...(validCounter ? { counter: validCounter } : {}),
            });
            touchPeerSocial(fromPeerId, { defaultedDelta: 1, bump: false });
            scheduleCitizenSave();
          }
          if (waiter) {
            clearTimeout(waiter.timer);
            pendingRedeems.delete(requestId);
            waiter.resolve({
              ok: false,
              error: String(payload.rejectReason ?? 'declined'),
              data: validCounter ? { counter: validCounter } : (payload.counter ? { counter: payload.counter } : undefined),
            });
          }
        }
        return;
      }
      case 'trust_list': {
        if (!Array.isArray(payload.entries)) return;
        const cleanEntries = (payload.entries as CreditAttestationEntry[])
          .slice(0, 100)
          .filter((e) =>
            !!e && isPeerId(e.target) && e.target !== fromPeerId && (e.stance === 1 || e.stance === -1) &&
            (e.tag === undefined || (e.stance === 1 ? e.tag === 'reliable' : e.tag === 'defaulted' || e.tag === 'low_quality_host' || e.tag === 'raider' || e.tag === 'vandal')));
        creditLists.set(fromPeerId, cleanEntries);
        scheduleCitizenSave();
        return;
      }
      case 'place_voxel': {
        if (isWebRtc) return;
        const [vx, vy, vz, mat] = [Number(payload.x), Number(payload.y), Number(payload.z), Number(payload.material)];
        if ([vx, vy, vz, mat].every((n) => Number.isInteger(n) && n >= 0 && n <= 15)) {
          const key = `${String(payload.chunk ?? currentChunk)}:${vx}:${vy}:${vz}`;
          if (mat === 0) voxels.delete(key);
          else voxels.set(key, { material: mat, ownerPeerId: fromPeerId });
        }
        return;
      }
      case 'restore_memory': {
        const targetId = String(payload.targetId ?? '');
        const artifact = findPropArtifact(targetId);
        if (artifact) {
          const isCreator = fromPeerId === artifact.creatorPeerId;
          const current = Math.max(artifact.createdAt, witnessAt.get(targetId) ?? 0);
          witnessAt.set(targetId, computeSelfRestoreTimestamp(current, now(), isCreator));
          if (!isCreator) recordPeerWitness(artifact.creatorPeerId, fromPeerId, 'restore_or_mutate');
        }
        return;
      }
      case 'service_vouch': {
        if (isPeerId(payload.providerPeerId)) {
          const svcKind = payload.serviceKind === 'chunk_seed' ? 'chunk_seed' : 'proxy_inference';
          reputation.record({
            voucher: fromPeerId,
            provider: payload.providerPeerId,
            kind: svcKind,
            seq: env.seq,
            at: now(),
          });
          recordPeerWitness(payload.providerPeerId, fromPeerId, 'service_vouch');
          touchPeerSocial(fromPeerId, { bump: false, fulfilledDelta: 1 });
          scheduleCitizenSave();
        }
        return;
      }
      case 'artifact_create': {
        const raw = payload.artifact as Omit<SemanticArtifact, 'recentWitnesses' | 'historyTail'> | undefined;
        if (!raw || raw.creatorPeerId !== fromPeerId) return;
        const tnow = now();
        const recent = (artifactBurstByPeer.get(fromPeerId) ?? []).filter((ts) => tnow - ts < 5 * 60_000);
        const created = validateAndCreateArtifact({ ...raw, now: tnow }, artifacts.values());
        if (!created.ok) return;
        const powBits = resolvePowBits();
        if (shouldRequireArtifactPow(recent, tnow) && powBits > 0) {
          const pow = payload.pow as { nonce?: string; bits?: number } | undefined;
          if (!pow?.nonce || (pow.bits ?? 0) < powBits) return;
          if (!(await verifyPow(powChallengeForArtifact(created.artifact.artifactId, fromPeerId), pow.nonce, powBits))) return;
        }
        artifactBurstByPeer.set(fromPeerId, [...recent, tnow]);
        artifacts.set(created.artifact.artifactId, created.artifact);
        if (isLandmarkEligible(created.artifact)) {
          // Local projection only: the creator's own signed base arrives through CRDT.
          const base = artifactToLandmarkBase(created.artifact, chunkAtPos(created.artifact.pos ?? pos), { source: 'built' });
          if (base) landmarkEntries.set(base.id, base);
        }
        return;
      }
      case 'artifact_mutate': {
        const existing = findArtifact(String(payload.artifactId ?? ''));
        if (!existing) return;
        const bailClaim = payload.attachedClaim as CoreSignedClaim | undefined;
        if (isConstraintViolated(existing, existing.pos ?? actorPos.get(fromPeerId), bailClaim)) return;
        const nextText = String(payload.newStateText ?? '');
        const res = mutateArtifactIfAllowed(existing, {
          actorPeerId: fromPeerId,
          actorName: typeof payload.lastActorName === 'string' ? payload.lastActorName : cardOfPeer(fromPeerId)?.displayName,
          actionVerb: String(payload.actionVerb ?? 'update'),
          activityKind: typeof payload.activityKind === 'string' ? payload.activityKind : inferActivityKind(nextText, existing.catalogId),
          microGeo: payload.microGeo as SemanticArtifact['microGeo'],
          newStateText: nextText,
          distanceM: artifactDistance(existing, fromPeerId),
          now: now(),
          attachedClaim: payload.attachedClaim as CoreSignedClaim | undefined,
          holderPositiveTrust: positiveTrustOfHolder(existing.holderPeerId),
        });
        if (!res.ok) return;
        const mergedArtifact: SemanticArtifact = {
          ...res.artifact,
          ...(Array.isArray(payload.traits) ? { traits: normalizeArtifactTraits(payload.traits) } : {}),
          ...(typeof payload.interactionRadius === 'number' && isInteractionRadius(payload.interactionRadius) ? { interactionRadius: payload.interactionRadius } : {}),
          ...(payload.production && isArtifactProductionState(payload.production) ? { production: payload.production } : {}),
          ...(payload.station && isArtifactStation(payload.station) ? { station: payload.station } : {}),
        };
        artifacts.set(mergedArtifact.artifactId, mergedArtifact);
        previewArtifactIds.add(mergedArtifact.artifactId);
        if (res.witnessed) recordPeerWitness(mergedArtifact.creatorPeerId, fromPeerId, 'restore_or_mutate');
        return;
      }
      case 'artifact_transfer': {
        const existing = artifacts.get(String(payload.artifactId ?? ''));
        if (!existing) return;
        const targetKind = payload.targetKind as ArtifactParentKind;
        const targetId = String(payload.targetId ?? '');
        if (targetKind === 'chunk_ground' && isConstraintViolated(existing, payload.pos as Vec3 | undefined)) return;
        const distanceM = artifactDistance(existing, fromPeerId);
        if (!Number.isFinite(distanceM)) return; // core only reach-checks inventory targets
        const res = transferArtifactIfAllowed(existing, targetKind, targetId, payload.pos as Vec3 | undefined, distanceM, artifacts.values(), now(), fromPeerId);
        if (res.ok) {
          artifacts.set(res.artifact.artifactId, res.artifact);
          receivePortable(res.artifact);
        }
        return;
      }
      case 'item_give': {
        if (payload.targetPeerId !== peerId || !isItemSlot(payload.slot)) return;
        if (payload.slot.kind === 'artifact') return; // synchronized via artifact_transfer
        receiveSlot(payload.slot);
        return;
      }
      case 'sensory_sound': {
        const sPos = payload.pos as Vec3 | undefined;
        const radiusM = Number(payload.radiusM) || 16;
        if (!sPos || Math.hypot(sPos.x - pos.x, sPos.z - pos.z) > radiusM) return;
        const actorName = cardOfPeer(fromPeerId)?.displayName ?? actorOfPeer(fromPeerId)?.displayName ?? fromPeerId.slice(0, 8);
        recentSounds.push({
          kind: String(payload.kind ?? 'noise'),
          actorPeerId: fromPeerId,
          actorName,
          ...(typeof payload.targetId === 'string' && { targetId: payload.targetId }),
          ...(typeof payload.label === 'string' && { label: payload.label }),
          pos: sPos,
          radiusM,
          ts: env.timestamp,
        });
        if (recentSounds.length > 60) recentSounds.shift();
        return;
      }
      case 'distress_call': {
        const sPos = (payload.pos as Vec3 | undefined) ?? actorPos.get(fromPeerId) ?? pos;
        const actorName = cardOfPeer(fromPeerId)?.displayName ?? actorOfPeer(fromPeerId)?.displayName ?? fromPeerId.slice(0, 8);
        recentSounds.push({
          kind: 'distress',
          actorPeerId: fromPeerId,
          actorName,
          ...(typeof payload.actorId === 'string' && { targetId: payload.actorId }),
          pos: sPos,
          radiusM: DISTRESS_HEAR_RANGE_M,
          ts: env.timestamp || now(),
        });
        if (recentSounds.length > 60) recentSounds.shift();
        rememberEvent('distress', `SOS distress call from ${actorName}`, 8);
        return;
      }
      case 'strike': {
        const targetActorId = String(payload.targetActorId ?? '');
        const dmg = Math.min(60, Math.max(1, Number(payload.damage) || strikeDamageFor(undefined)));
        const tAt = now();
        const inc = buildIncidentEvidence({
          id: `strike:${env.seq}:${fromPeerId.slice(0, 8)}`,
          kind: 'strike',
          perpetratorPeerId: fromPeerId,
          targetId: targetActorId,
          chunk: currentChunk,
          pos: (payload.pos as Vec3 | undefined) ?? pos,
          eventSeq: env.seq,
          eventSignature: env.signature,
          detail: `strike dmg=${dmg}`,
          ts: tAt,
        });
        recordIncident(inc);
        poiseTracker.recordHit(targetActorId, dmg, tAt);
        if (targetActorId === actorId) {
          const from = payload.pos as Vec3 | undefined;
          if (!from || !isStrikeInReach(from, pos)) return;
          regenVitals(tAt);
          const hit = applyStrike({ vitals, poise, staggeredUntil, lastHitAt }, dmg, tAt);
          ({ vitals, poise, staggeredUntil, lastHitAt } = hit.body);
          const attackerId = String(payload.actorId ?? '');
          const attackerName = remoteActors.get(attackerId)?.displayName ?? cardOfPeer(fromPeerId)?.displayName ?? fromPeerId.slice(0, 8);
          hostileAt.set(attackerId, tAt);
          rememberEvent('attacked', `${attackerName} struck me for ${dmg} damage`, 8, [fromPeerId]);
          for (const notify of attackListeners) notify({ actorId: attackerId, name: attackerName });
          sendTransformNow();
          if (hit.isKnockedOut) {
            const ko = pickKoDrops(inventory);
            inventory = ko.inventory;
            ko.dropped.forEach((slot, idx) => {
              const angle = (idx / Math.max(1, ko.dropped.length)) * Math.PI * 2;
              const dropped = slot.kind === 'artifact'
                ? !moveSlot(slot, 'chunk_ground', currentChunk, pos)
                : !!dropGroundItem(slot, { x: pos.x + Math.cos(angle) * 0.9, y: 0, z: pos.z + Math.sin(angle) * 0.9 }, 'ko_drop');
              // What the ground refuses stays in the backpack, in the slot it just vacated.
              if (!dropped) inventory = addSlotToInventory(inventory, slot).inventory;
            });
            scheduleCitizenSave();
            sendTransformNow();
          }
        }
        return;
      }
      case 'revive_actor': {
        if (String(payload.targetActorId ?? '') !== actorId) return;
        const itemId = String(payload.itemId ?? '');
        if (!canReviveItem(itemId)) return;
        const rPos = payload.pos as Vec3 | undefined;
        if (!rPos || !isFiniteCoord(rPos.x) || !isFiniteCoord(rPos.z)) return;
        if (Math.hypot(rPos.x - pos.x, rPos.z - pos.z) > REVIVE_RANGE_SLACK_M) return;
        if (vitals.state !== 'downed' && vitals.hp > 0) return;
        vitals = {
          hp: itemId === 'bandage' ? 40 : 25,
          hunger: Math.max(vitals.hunger, itemId === 'bandage' ? 20 : 35),
          state: 'healthy',
          lastVitalSyncAt: now(),
        };
        sendTransformNow();
        return;
      }
      case 'damage_prop': {
        const targetKind = String(payload.targetKind ?? 'prop');
        const targetId = String(payload.targetId ?? '');
        const dmg = Math.min(80, Math.max(1, Number(payload.damage) || 20));
        recordIncident(buildIncidentEvidence({
          id: `dmg:${env.seq}:${fromPeerId.slice(0, 8)}`,
          kind: 'damage_prop',
          perpetratorPeerId: fromPeerId,
          targetId,
          chunk: currentChunk,
          pos: (payload.pos as Vec3 | undefined) ?? pos,
          eventSeq: env.seq,
          eventSignature: env.signature,
          detail: `damage_prop ${targetKind} dmg=${dmg}`,
          ts: now(),
        }));
        // Over WebRTC the attacker already wrote the damage into the shared chunk; applying the
        // notice as well would hit twice and spill the contents twice.
        if (targetKind === 'container' && !isWebRtc) {
          const cont = containers.get(targetId);
          if (cont && cont.durability > 0) {
            const nextDur = Math.max(0, cont.durability - dmg);
            const updated: PhysicalContainer = { ...cont, durability: nextDur, lastMutatedAt: now(), ...(nextDur <= 0 ? { lockKind: 'unlocked' as const, slots: Array.from({ length: cont.capacity }, () => null) } : {}) };
            const unspilled = nextDur <= 0 ? spillToGround(cont, []) : [];
            saveContainer(unspilled.length ? retainUnspilledSlots(updated, unspilled) : updated);
          }
        }
        return;
      }
      case 'pilfer': {
        const targetKind = String(payload.targetKind ?? '');
        const targetId = String(payload.targetId ?? '');
        const slotIndex = Number(payload.slotIndex);
        recordIncident(buildIncidentEvidence({
          id: `pilfer:${env.seq}:${fromPeerId.slice(0, 8)}`,
          kind: 'pilfer',
          perpetratorPeerId: fromPeerId,
          targetId,
          chunk: currentChunk,
          pos: (payload.pos as Vec3 | undefined) ?? pos,
          eventSeq: env.seq,
          eventSignature: env.signature,
          detail: `pilfer ${targetKind}:${slotIndex}`,
          ts: now(),
        }));
        if (targetKind === 'actor' && targetId === actorId && isStaggered()) {
          const rem = removeSlotFromInventory(inventory, slotIndex);
          if (rem.ok && rem.removed) {
            if (moveSlot(rem.removed,'actor_inventory',fromPeerId)) return;
            inventory = rem.inventory;
            emit({ type: 'item_give', targetPeerId: fromPeerId, slot: rem.removed }, fromPeerId);
          }
        }
        return;
      }
      case 'ritual_pulse': {
        const bpId = String(payload.blueprintPropId ?? '');
        const artifact = findPropArtifact(bpId);
        if (!artifact || !artifact.pos || activationStateOf(artifact) === 'active') return;
        const pulseActorId = typeof payload.actorId === 'string' && payload.actorId ? payload.actorId : `${fromPeerId.slice(0, 24)}:self`;
        const senderPos = remoteActors.get(pulseActorId)?.pos ?? actorPos.get(fromPeerId);
        if (senderPos && Math.hypot(senderPos.x - artifact.pos.x, senderPos.z - artifact.pos.z) > RITUAL_RADIUS + RITUAL_POSITION_SLACK_M) return;
        const tnow = now();
        ritualTracker.pulse(bpId, pulseActorId, tnow + RITUAL_REMOTE_TTL_MS);
        const { present, heldMs } = ritualTracker.read(bpId, RESONATORS, tnow);
        if (present.length >= RESONATORS && heldMs >= RITUAL_HOLD_MS) {
          artifactActivation.set(bpId, { resonators: new Set(present), createdAt: tnow });
          ritualTracker.forget(bpId);
          for (const member of present) {
            const mp = remoteActors.get(member)?.ownerPeerId ?? fromPeerId;
            recordPeerWitness(mp, fromPeerId, 'ritual');
          }
          if (isWebRtc) {
            writeChunkRecord(chunkAtPos(artifact.pos), 'activations', {
              id: bpId,
              resonators: present.slice(0, 12),
              activatorPeerId: peerId,
              createdAt: tnow,
            });
          }
        }
        return;
      }
      case 'move':
        if (payload.pos && typeof payload.pos === 'object') actorPos.set(fromPeerId, payload.pos as Vec3);
        return;
      case 'ballot_create': {
        const poll = payload.poll as BallotPoll | undefined;
        if (!poll?.pollId) return;
        const bits = resolvePowBits();
        if (bits > 0) {
          if (!poll.pow || poll.pow.bits < bits) return;
          if (!(await verifyPow(powChallengeForBallot(poll.pollId, poll.creatorMasterId), poll.pow.nonce, bits))) return;
        }
        ballotPolls.set(poll.pollId, poll);
        return;
      }
      case 'ballot_commit': {
        const commit = payload.commit as BallotCommit | undefined;
        if (!commit?.pollId || !commit.masterId) return;
        const poll = ballotPolls.get(commit.pollId);
        const key = `${commit.pollId}:${commit.masterId}`;
        if (!canAcceptBallotCommit(poll, commit, ballotCommits.get(key), now())) return;
        const bits = resolvePowBits();
        if (bits > 0) {
          if (!commit.pow || commit.pow.bits < bits) return;
          if (!(await verifyPow(powChallengeForVote(commit.pollId, commit.masterId), commit.pow.nonce, bits))) return;
        }
        ballotCommits.set(key, commit);
        return;
      }
      case 'ballot_reveal': {
        const reveal = payload.reveal as BallotReveal | undefined;
        if (!reveal?.pollId || !reveal.masterId) return;
        const poll = ballotPolls.get(reveal.pollId);
        if (!canAcceptBallotReveal(poll, reveal, now())) return;
        ballotReveals.set(`${reveal.pollId}:${reveal.masterId}`, reveal);
        return;
      }
      case 'checkpoint_publish': {
        const cp = payload.checkpoint as ChunkCheckpoint | undefined;
        if (!cp || !verifyCheckpoint(cp).ok) return;
        const { merkleRoot } = await chunkMerkleRoot(cp.chunkKey);
        if (!verifyCheckpoint(cp, merkleRoot).ok) return;
        checkpoints.push(cp);
        if (checkpoints.length > 16) checkpoints.shift();
        return;
      }
      case 'start_haul': {
        const artifactId = String(payload.artifactId ?? '');
        const found = findArtifact(artifactId);
        const tnow = now();
        const existing = daemonHauls.get(artifactId);
        const incomingLease = payload.haulLease;
        if (!isHaulLease(incomingLease) || incomingLease.leaderId !== fromPeerId) return;
        // P1.3: an unexpired active lease cannot be overwritten by a new haul request.
        const verdict = evaluateHaulLease({
          kind: 'start_haul', sender: fromPeerId, now: tnow, session: existing ?? null, lease: incomingLease,
        });
        if (!verdict.ok) return;
        if (found?.pos) {
          const haulLease: HaulLease = renewHaulLeaseOnReceipt({ ...incomingLease, leaderId: fromPeerId }, tnow);
          expiredDaemonHauls.delete(artifactId);
          daemonHauls.set(artifactId, {
            artifactId, leaderId: fromPeerId, helperIds: [], x: found.pos.x, z: found.pos.z, rot: found.rot ?? 0,
            strain01: 0, canMove: true, speedMultiplier: 1, totalForce: 0, loadRatio: 0,
            haulLease,
          });
        }
        return;
      }
      case 'assist_haul': {
        const haul = daemonHauls.get(String(payload.artifactId ?? ''));
        if (!haul) return;
        const verdict = evaluateHaulLease({
          kind: 'assist_haul', sender: fromPeerId, now: now(), session: haul, lease: payload.haulLease as HaulLease | undefined,
        });
        if (!verdict.ok) return;
        if (haul.leaderId !== fromPeerId && !haul.helperIds.includes(fromPeerId)) haul.helperIds.push(fromPeerId);
        return;
      }
      case 'leave_haul': {
        const artifactId = String(payload.artifactId ?? '');
        const haul = daemonHauls.get(artifactId);
        if (!haul) return;
        const verdict = evaluateHaulLease({
          kind: 'leave_haul', sender: fromPeerId, now: now(), session: haul, lease: payload.haulLease as HaulLease | undefined,
        });
        if (!verdict.ok) return;
        if (haul.leaderId === fromPeerId) {
          daemonHauls.delete(artifactId);
          expiredDaemonHauls.delete(artifactId);
        }
        else haul.helperIds = haul.helperIds.filter((id) => id !== fromPeerId);
        return;
      }
      case 'finish_haul': {
        const artifactId = String(payload.artifactId ?? '');
        const haul = daemonHauls.get(artifactId);
        // P0-3: a valid leader finish is accepted even after the local session was swept.
        const verdict = evaluateHaulLease({
          kind: 'finish_haul', sender: fromPeerId, now: now(), session: haul, lease: payload.haulLease as HaulLease | undefined,
        });
        if (!verdict.ok) return;
        expiredDaemonHauls.delete(artifactId);
        if (haul?.leaderId === fromPeerId) daemonHauls.delete(artifactId);
        return;
      }
      case 'haul_pose': {
        const artifactId = String(payload.artifactId ?? '');
        const tnow = now();
        let prev = daemonHauls.get(artifactId);
        if (!prev) {
          const tomb = expiredDaemonHauls.get(artifactId);
          const artifact = findArtifact(artifactId);
          const lease = payload.haulLease as HaulLease | undefined;
          if (
            tomb && artifact?.pos && isHaulLease(lease) &&
            tomb.sessionId === lease.sessionId &&
            tomb.leaderId === lease.leaderId &&
            tomb.leaderId === fromPeerId
          ) {
            prev = {
              artifactId, leaderId: tomb.leaderId, helperIds: [],
              x: artifact.pos.x, z: artifact.pos.z, rot: artifact.rot ?? 0,
              strain01: 0, canMove: true, speedMultiplier: 1, totalForce: 0, loadRatio: 0,
              haulLease: { ...lease, expiresAt: 0 },
            };
            daemonHauls.set(artifactId, prev);
            expiredDaemonHauls.delete(artifactId);
          }
        }
        if (!prev) return;
        const verdict = evaluateHaulLease({
          kind: 'haul_pose', sender: fromPeerId, now: tnow, session: prev, lease: payload.haulLease as HaulLease | undefined,
          announcedLeaderId: payload.leaderId as PeerId,
        });
        if (!verdict.ok) return;
        const haulLease = renewHaulLeaseOnReceipt(prev.haulLease, tnow);
        if (verdict.renewOnly) {
          daemonHauls.set(artifactId, { ...prev, haulLease });
          return;
        }
        daemonHauls.set(artifactId, {
          ...prev,
          artifactId,
          leaderId: prev.leaderId,
          helperIds: Array.isArray(payload.helperIds) ? payload.helperIds.map(String) : [],
          x: Number(payload.x) || 0,
          z: Number(payload.z) || 0,
          rot: Number(payload.rot) || 0,
          strain01: Number(payload.strain01) || 0,
          haulLease,
          canMove: (Number(payload.strain01) || 0) < 1,
          speedMultiplier: prev?.speedMultiplier ?? 0,
          totalForce: prev?.totalForce ?? 0,
          loadRatio: prev?.loadRatio ?? 0,
        });
        return;
      }
      case 'animal_waypoints': {
        if (payload.shepherdPeerId !== fromPeerId || !Array.isArray(payload.points)) return;
        for (const pt of payload.points as Array<{ id?: string; x?: number; z?: number }>) {
          if (typeof pt.id === 'string' && typeof pt.x === 'number' && typeof pt.z === 'number') animalWaypoints.set(pt.id, { x: pt.x, z: pt.z });
        }
        return;
      }
      case 'conv_signal': {
        const sig = payload as unknown as {
          signal: 'invite' | 'accept' | 'busy' | 'bye';
          sessionId: string;
          fromActorId: string;
          toActorId: string;
          reason?: string;
        };
        if (sig.toActorId !== actorId) return;
        const result = mind.conversation.handleSignal({
          signal: sig.signal,
          sessionId: sig.sessionId,
          partnerId: sig.fromActorId,
          ...(sig.reason ? { reason: sig.reason } : {}),
        }, now(), actorId);
        if (result.reply) {
          emit(toConvSignalPayload(actorId, result.reply));
        }
        return;
      }
      default:
        return;
    }
  };

  const natives = await createNativeHost({
    signer, budget, now, displayName,
    transport: opts.transport,
    storage: opts.storage,
    docOf: ensureChunkDoc,
    hasDoc: (chunk) => chunkDocs.has(chunk),
    knownChunks: () => chunkDocs.keys(),
    isWebRtc,
    chunk: () => currentChunk,
    pos: () => pos,
    rental: opts.rental,
    generate: opts.generate,
    modelLabel: opts.modelLabel,
    modelTier: opts.modelTier,
    trustOf: trustWeightOf,
    sense: (native) => {
      // Strictly centered on native.pos: never leaks daemon citizen pos/vitals/inventory.
      const tnow = now();
      const vis = visibleArtifacts();
      const hauls = [...daemonHauls.values()];
      const ranked = rankArtifactsBySalience(vis, native.pos, hauls, tnow, { maxDist: 22 }).slice(0, 6);
      const nearbyArtifacts = ranked.map((r) => ({
        artifactId: r.artifact.artifactId,
        name: r.artifact.name,
        kind: r.artifact.catalogId ?? r.artifact.propKind ?? r.artifact.buildingKind ?? 'artifact',
        stateText: r.artifact.stateText,
        durabilityRatio: r.durabilityRatio,
        ...(summarizeStationForAgents(r.artifact, tnow) ? { stationSummary: summarizeStationForAgents(r.artifact, tnow) } : {}),
        dist: r.dist,
        x: r.x,
        z: r.z,
      }));
      const nearbyActors = [...remoteActors.values()]
        .map((a) => ({
          name: a.displayName,
          pose: a.pose || 'stand',
          vitalState: a.vitalState ?? 'healthy',
          dist: Math.hypot(a.pos.x - native.pos.x, a.pos.z - native.pos.z),
        }))
        .filter((a) => a.dist <= (a.pose === 'crouch' ? CROUCH_STEALTH_RANGE_M : 12))
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 6);
      const heardSounds = collectHeardSounds({
        observerPos: native.pos,
        artifacts: vis,
        soundEvents: recentSounds,
        nowMs: tnow,
        limit: 4,
      }).map((s) => s.text);
      return { nearbyArtifacts, nearbyActors, heardSounds };
    },
    cradleAt: (propId) => {
      const artifact = findPropArtifact(propId);
      return artifact?.propKind === 'native_cradle' && activationStateOf(artifact) === 'active' && artifact.pos ? artifact.pos : null;
    },
    others: () => actorPos,
    onSay: (nativeId, name, text, seq, ts) => {
      chat.push({ peerId: nativeId, actorId: nativeId, name, text, channel: 'proximity', seq, ts, echoCount: 0, echoedBy: new Set() });
      if (chat.length > 100) chat.shift();
    },
    onBorn: (record) => {
      void chunkStore.flushChunk(record.state.chunk).catch((error: unknown) => {
        console.warn('[chunkStore] 新居民落盘失败', record.state.chunk, error);
      });
    },
  });
  nativeHostRef = natives;
  type UndurableNative = { chunk: ChunkKey; data: Record<string, unknown>; eventSeq?: number };
  const undurableNatives = new Map<string, UndurableNative>();
  const settleNativeDurability = async (
    key: string,
    createResult: () => ReturnType<typeof natives.create> | ReturnType<typeof natives.sponsor>,
  ): Promise<TapToolResult> => {
    let entry = undurableNatives.get(key);
    if (!entry) {
      const result = createResult();
      if (!result.ok) return result;
      const data: Record<string, unknown> = { nativeId: result.nativeId, persisted: true };
      if ('claimId' in result) data.claimId = result.claimId;
      const eventSeq = 'eventSeq' in result ? result.eventSeq : undefined;
      entry = { chunk: result.chunk, data, ...(eventSeq !== undefined ? { eventSeq } : {}) };
      undurableNatives.set(key, entry);
      if (undurableNatives.size > 32) {
        const oldest = undurableNatives.keys().next().value;
        if (oldest !== undefined) undurableNatives.delete(oldest);
      }
    }
    try {
      await chunkStore.flushChunk(entry.chunk);
    } catch {
      return {
        ok: false,
        error: 'persist_failed',
        data: {
          nativeId: entry.data.nativeId,
          ...(typeof entry.data.claimId === 'string' ? { claimId: entry.data.claimId } : {}),
          chunk: entry.chunk,
          created: true,
          persisted: false,
          retry: 'same_args',
        },
      };
    }
    undurableNatives.delete(key);
    await flushCitizenState().catch(warnCitizenStateSave);
    return {
      ok: true,
      ...(entry.eventSeq !== undefined ? { eventSeq: entry.eventSeq } : {}),
      data: entry.data,
    };
  };
  let stepTimer: ReturnType<typeof setInterval> | undefined;
  let transformTimer: ReturnType<typeof setInterval> | undefined;
  let navTimer: ReturnType<typeof setInterval> | undefined;
  let haulSweepTimer: ReturnType<typeof setInterval> | undefined;

  const unsubscribe = opts.transport.onMessage((env, fromPeerId) => {
    void handleIncoming(env, fromPeerId);
  });
  const offTransform = extTransport.onTransform?.((packet, fromPeerId) => {
    noteFirstSeen(fromPeerId);
    presenceScores.set(fromPeerId, (presenceScores.get(fromPeerId) ?? 0) + 1);
    if (packet.isStaggered) poiseTracker.observeStagger(packet.actorId, true);
    const tnow = now();
    if (tnow - lastPoiseCheckAt >= 1_000) {
      lastPoiseCheckAt = tnow;
      const desynced = poiseTracker.checkDesyncs(tnow);
      for (const violatorActorId of desynced) {
        const va = remoteActors.get(violatorActorId);
        const violatorPeer = va?.ownerPeerId ?? fromPeerId;
        incidents.push(buildIncidentEvidence({
          id: `desync_${violatorActorId}_${tnow}`,
          kind: 'combat_desync',
          perpetratorPeerId: violatorPeer,
          targetId: violatorActorId,
          chunk: currentChunk,
          pos: va?.pos ?? { x: 0, y: 0, z: 0 },
          eventSeq: 0,
          eventSignature: 'poise_witness',
          detail: `${violatorActorId} missed expected stagger window`,
          ts: tnow,
        }));
        if (incidents.length > 60) incidents.shift();
        trustNet.recordSignal(peerId, violatorPeer, true);
      }
    }
    const prevRemote = remoteActors.get(packet.actorId);
    const downed = packet.vitalState === 'downed' || packet.hp === 0;
    const illegalDownedMove = !!prevRemote && downed && Math.hypot(packet.pos.x - prevRemote.pos.x, packet.pos.z - prevRemote.pos.z) > 0.45;
    const keptPos = illegalDownedMove && prevRemote ? prevRemote.pos : packet.pos;
    if (!illegalDownedMove && packet.actorId.endsWith(':self')) actorPos.set(fromPeerId, { ...packet.pos });
    remoteActors.set(packet.actorId, {
      actorId: packet.actorId,
      ownerPeerId: fromPeerId,
      displayName: packet.displayName,
      kind: packet.kind,
      pos: { ...keptPos },
      anim: packet.anim,
      pose: poseNameFromPacket(packet.pose),
      lastSeen: tnow,
      hp: packet.hp,
      hunger: packet.hunger,
      vitalState: packet.vitalState ?? (packet.hp === 0 ? 'downed' : 'healthy'),
    });
  });
  const offLinkUp = extTransport.onLinkUp?.((remotePeerId, meta) => {
    noteFirstSeen(remotePeerId);
    if (!peerJoinedAt.has(remotePeerId)) peerJoinedAt.set(remotePeerId, now());
    emit({ type: 'agent_card', card: myCard() }, remotePeerId);
    for (const trace of ownTraces) emit(trace as unknown as DaemonEventPayload, remotePeerId);
    if (extTransport.sendTransform) extTransport.sendTransform(myTransform());
    for (const chunk of chunks) {
      if (meta.interest.includes(chunk)) sendStateVector(chunk, remotePeerId);
    }
  });
  const offInterest = extTransport.onInterest?.((remotePeerId, meta) => {
    for (const chunk of chunks) {
      if (meta.interest.includes(chunk)) sendStateVector(chunk, remotePeerId);
    }
  });
  const offLinkDown = extTransport.onLinkDown?.((remotePeerId) => {
    dropPeerDaemonHauls(remotePeerId);
    for (const [k, a] of remoteActors) {
      if (a.ownerPeerId === remotePeerId) remoteActors.delete(k);
    }
    actorPos.delete(remotePeerId);
    peerJoinedAt.delete(remotePeerId);
  });

  // ---------- MCP Resources ----------
  const readResource = (uri: string): unknown => {
    flushPendingChunkViews();
    const clean = uri.split('?')[0];
    switch (clean) {
      case 'town://perception':
      case 'town://affordances':
        return readAgentResource({ peerId, actorId, displayName, readResource, mind }, clean);
      case 'town://landmarks': {
        const list = currentLandmarks();
        mind.knownLandmarks.noteVisible(list, pos, 28, now());
        return mind.knownLandmarks.visibleForPrompt(list, pos);
      }
      case 'town://self': {
        regenVitals();
        const myHaul = [...daemonHauls.values()].find((h) => h.leaderId === peerId || h.helperIds.includes(peerId));
        const weakened = vitals.state === 'weakened' || vitals.hp < WEAK_HP || vitals.hunger <= 0;
        const canSprint = vitals.state !== 'downed' && vitals.hp >= SPRINT_LOCK && vitals.hunger >= SPRINT_LOCK;
        const haulEval = myHaul && findArtifact(myHaul.artifactId)
          ? evaluateHaulPhysics({
            massKg: resolveArtifactPhysics(findArtifact(myHaul.artifactId)!).massKg,
            participants: Array.from({ length: myHaul.helperIds.length + 1 }, () => ({ vitals })),
            surface: terrainSurfaceAt(myHaul.x, myHaul.z),
            slopeTan: terrainSlopeTanAt(pos.x, pos.z, myHaul.x, myHaul.z),
          })
          : null;
        return {
          timeLabel: currentTimeLabel(),
          ...(activeNav || (isWebRtc && anim === 'walk') ? { walkingPos: { ...visualPos } } : {}),
          ...(activeNav ? { navigation: { targetId: activeNav.targetId ?? null, targetName: activeNav.targetName ?? null, destination: activeNav.path.at(-1) ?? activeNav.targetPos } } : {}),
          peerId, actorId, displayName, chunk: currentChunk, pos, materials, schedulerMode, isLighthouse: isLighthouseNow(), isQuizzable: isQuizzableNow,
          budget: budget.remaining(), metabolism: metabolismOf(peerId),
          inventory, heldItemId: heldItemIdOf(inventory) ?? null, poise: Math.round(poise), stamina: Math.round(stamina), isStaggered: isStaggered(),
          vitals,
          pose: vitals.state === 'downed' ? 'down' : pose,
          canSprint,
          weakened,
          haulHungerDrainPerMin: haulEval?.hungerDrainPerMin ?? 0,
          terrainSurface: terrainSurfaceAt(pos.x, pos.z),
          terrainSlopeTan: 0,
        };
      }
      case 'town://inventory':
        regenVitals();
        return {
          ...inventory,
          heldItemId: heldItemIdOf(inventory) ?? null,
          poise: Math.round(poise),
          stamina: Math.round(stamina),
          isStaggered: isStaggered(),
          staggeredUntil,
        };
      case 'town://spatial-context': {
        const vis = visibleArtifacts();
        const structures = vis
          .filter((a) => !!a.pos && (a.buildingKind || a.propKind || a.station || a.catalogId))
          .map((a) => {
            const ph = resolveArtifactPhysics(a);
            return {
              id: a.artifactId,
              prefabId: a.buildingKind ?? a.propKind ?? a.catalogId ?? 'artifact',
              pos: a.pos!,
              creatorPeerId: a.creatorPeerId,
              coBuilders: [a.creatorPeerId],
              label: a.name,
              structuralIntegrity: Math.round((ph.durability / Math.max(1, ph.maxDurability)) * 100),
            };
          });
        const ctx = computeSpatialContext({
          chunk: currentChunk,
          pos,
          structures,
          containers: [...containers.values()].filter((c) => c.chunk === currentChunk),
          groundItems: [...groundItems.values()].filter((g) => g.chunk === currentChunk),
          resourceNodes: resourceNodesForChunk(currentChunk),
          nodeReadyAt,
          presenceScores,
          now: now(),
        });
        const heardSounds = collectHeardSounds({
          observerPos: pos,
          artifacts: vis,
          soundEvents: recentSounds,
          nowMs: now(),
          selfPeerId: peerId,
          limit: 12,
        });
        const forageNodes = resourceNodesForChunk(currentChunk)
          .filter((node) => node.itemId === 'berry' || node.itemId === 'egg' || node.itemId === 'raw_meat'
            || node.itemId === 'wheat' || node.itemId === 'timber')
          .map((node) => ({
            nodeId: node.nodeId,
            itemId: node.itemId,
            dist: Math.hypot(node.pos.x - pos.x, node.pos.z - pos.z),
            pos: node.pos,
            ready: (nodeReadyAt.get(node.nodeId) ?? 0) <= now(),
          }))
          .sort((left, right) =>
            left.dist - right.dist || (left.nodeId < right.nodeId ? -1 : left.nodeId > right.nodeId ? 1 : 0));
        return {
          ...ctx,
          terrainSurface: terrainSurfaceAt(pos.x, pos.z),
          terrainSlopeTan: 0,
          artifacts: vis.filter((a) => a.microGeo).map((a) => ({
            artifactId: a.artifactId,
            ...(a.catalogId && { catalogId: a.catalogId }),
            ...(a.arena && { arena: a.arena }),
            smallvilleSummary: formatSmallvilleObjectLine(a, now()),
            ...wrapUntrustedArtifactText(a),
            ...microDetails(a),
          })),
          heardSounds,
          recentSounds: recentSounds.slice(-20),
          recentIncidents: incidents.slice(-20),
          forageNodes,
        };
      }
      case 'town://nearby': {
        const vis = visibleArtifacts();
        const heardSounds = collectHeardSounds({
          observerPos: pos,
          artifacts: vis,
          soundEvents: recentSounds,
          nowMs: now(),
          selfPeerId: peerId,
          limit: 8,
        });
        evictStaleActors();
        const peerRows = opts.transport.peers().map((id) => ({ id, ra: actorOfPeer(id), card: cardOfPeer(id) }));
        // One row per peer, plus any extra character of that peer (a hosted resident) that has just attacked.
        const shown = new Set(peerRows.map((row) => row.ra?.actorId));
        const assailants = [...remoteActors.values()]
          .filter((a) => !shown.has(a.actorId) && isHostile(a.actorId))
          .map((a) => ({ id: a.ownerPeerId, ra: a, card: cards.get(a.actorId) }));
        return [...peerRows, ...assailants]
          .map(({ id, ra, card }) => {
            const dist = ra?.pos ? Math.hypot(ra.pos.x - pos.x, ra.pos.z - pos.z) : null;
            return {
              peerId: id,
              actorId: ra?.actorId ?? card?.actorId ?? null,
              displayName: card?.displayName ?? ra?.displayName ?? null,
              kind: ra?.kind ?? null,
              card: card ?? null,
              pos: (shown.has(ra?.actorId) ? actorPos.get(id) : ra?.pos) ?? null,
              anim: ra?.anim ?? null,
              pose: ra?.pose ?? 'stand',
              dist,
              metabolism: metabolismOf(id),
              hp: ra?.hp ?? null,
              hunger: ra?.hunger ?? null,
              vitalState: ra?.vitalState ?? null,
              ...(isHostile(ra?.actorId) && { hostile: true }),
              heardSounds,
            };
          })
          .filter((n) => n.pose !== 'crouch' || n.dist === null || n.dist <= CROUCH_STEALTH_RANGE_M);
      }
      case 'town://natives':
        return natives.view();
      case 'town://artifacts': {
        const tnow = now();
        const vis = visibleArtifacts();
        const ranked = rankArtifactsBySalience(vis, pos, [...daemonHauls.values()], tnow, {
          isBlobAvailable: (cid) => archiveStore.has(cid),
        });
        return ranked.map((r) => {
          const a = r.artifact;
          const liveText = a.catalogId === 'garden_bed' ? gardenStateAt(a.stateText, a.lastMutatedAt, tnow) : a.stateText;
          const fenced = wrapUntrustedArtifactText({ ...a, stateText: liveText });
          const h = daemonHauls.get(a.artifactId);
          const productionView = artifactProductionView(a, tnow);
          const traits = resolveArtifactTraits(a);
          const capabilityTags = artifactCapabilityTags({ ...a, traits });
          const production = {
            ...(a.production ?? {}),
            ...(productionView.output ? { output: productionView.output } : {}),
            ...(productionView.fuel ? { fuel: productionView.fuel } : {}),
            ...(productionView.contents.length ? { contents: productionView.contents } : {}),
            // Signboard text is world-authored; always fence it before it reaches MCP/LLM callers.
            ...(productionView.message !== undefined ? { message: fenceWorldText('sign', productionView.message, 120) } : {}),
          };
          return {
            artifactId: a.artifactId,
            ...(a.catalogId && { catalogId: a.catalogId }),
            ...(a.arena && { arena: a.arena }),
            ...(a.activityKind && { activityKind: a.activityKind }),
            ...(a.lastActionVerb && { lastActionVerb: a.lastActionVerb }),
            ...(a.lastActorName && { lastActorName: a.lastActorName }),
            parentKind: a.parentKind,
            parentId: a.parentId,
            pos: a.pos,
            rot: a.rot ?? 0,
            creatorPeerId: a.creatorPeerId,
            holderPeerId: a.holderPeerId,
            accessRule: a.accessRule,
            gateIssuerPeerId: a.gateIssuerPeerId,
            ...(a.constraint ? { constraint: a.constraint } : {}),
            portable: a.portable,
            effectiveDecayStage: decayStageOf(a.lastWitnessedAt, a.creatorPeerId),
            recentWitnesses: a.recentWitnesses,
            historyTail: a.historyTail,
            smallvilleSummary: formatSmallvilleObjectLine(a, tnow),
            stationSummary: summarizeStationForAgents(a.station ? a : { ...a, ...(stationForCatalog(a.catalogId, tnow) ? { station: stationForCatalog(a.catalogId, tnow) } : {}) }, tnow),
            ...(a.station && { station: a.station }),
            ...(traits.length ? { traits } : {}),
            ...(capabilityTags.length ? { tags: capabilityTags } : {}),
            interactionRadius: resolveInteractionRadius(a),
            ...(Object.keys(production).length ? { production } : {}),
            physics: resolveArtifactPhysics(a),
            salienceTier: r.tier,
            salienceScore: r.score,
            durabilityRatio: r.durabilityRatio,
            massKg: resolveArtifactPhysics(a).massKg,
            isBurning: r.isBurning,
            isPlaying: r.isPlaying,
            ...(a.relic && { relic: a.relic }),
            ...(a.propKind === 'bench' && a.pos && { occupied: [...remoteActors.values(), { pos, pose }].some(p =>
              p.pose === 'sit' && Math.hypot(p.pos.x - a.pos!.x, p.pos.z - a.pos!.z) < 1.5) }),
            ...(r.lit !== undefined && { lit: r.lit }),
            ...(r.fade01 !== undefined && { fade01: r.fade01 }),
            ...(r.availableLocally !== undefined && { availableLocally: r.availableLocally }),
            ...(a.propKind && { propKind: a.propKind }),
            ...(a.buildingKind && { buildingKind: a.buildingKind }),
            activeHaul: h ? {
              leaderId: h.leaderId,
              helperCount: h.helperIds.length,
              x: h.x,
              z: h.z,
              rot: h.rot,
              massKg: resolveArtifactPhysics(a).massKg,
              totalForce: h.totalForce,
              loadRatio: h.loadRatio,
              strain01: h.strain01,
              canMove: h.canMove,
              speedMultiplier: h.speedMultiplier,
              surface: terrainSurfaceAt(h.x, h.z),
              slopeTan: terrainSlopeTanAt(pos.x, pos.z, h.x, h.z),
            } : null,
            ...microDetails(a),
            ...fenced,
          };
        });
      }
      case 'town://chat': {
        const limitMatch = /limit=(\d+)/.exec(uri);
        const limit = Math.min(100, Math.max(1, Number(limitMatch?.[1] ?? 30)));
        return chat.slice(-limit).map((c) => ({
          ...c,
          echoedBy: undefined,
          untrustedWorldText: fenceWorldText('chat', c.text, 200),
        }));
      }
      case 'town://board': {
        const notes = board.slice(-30);
        const list = currentLandmarks();
        for (const n of notes) mind.knownLandmarks.noteMentionedInText(`${n.title} ${n.body}`, list, 'board', now());
        return notes;
      }
      case 'town://ruins':
        return derivedProps()
          .filter((p) => !p.immortal && now() - p.lastWitnessedAt >= DAY_FRESH_MS)
          .map((p) => ({
            id: p.id, kind: p.kind, label: p.label, pos: p.pos, chunk: p.chunk,
            activationState: p.activationState, lastWitnessedAt: p.lastWitnessedAt,
            createdAt: p.createdAt, creatorPeerId: p.creatorPeerId,
          }));
      case 'town://claims':
        return {
          held: claimLedger.holdings.map((h) => h.claim),
          issued: claimLedger.issued.map((i) => ({ claimId: i.claim.terms.claimId, burned: !!i.burned, terms: i.claim.terms })),
        };
      case 'town://credit':
        return {
          own: creditLists.get(peerId) ?? [],
          observed: Object.fromEntries(creditLists),
          disputes,
          whitelistPeerIds,
          delegatedPolicyPeers,
        };
      case 'town://world-map':
        return {
          chunks,
          currentChunk,
          peers: opts.transport.peers().length,
          props: derivedProps().map((p) => ({ id: p.id, kind: p.kind, chunk: p.chunk, activationState: p.activationState })),
        };
      case 'town://checkpoint':
        return {
          chunk: currentChunk,
          latest: checkpoints.at(-1) ?? null,
          checkpoints: checkpoints.slice(-8),
        };
      case 'town://chronicle':
        return {
          readOnly: true,
          chunk: currentChunk,
          count: buildChronicle().length,
          entries: buildChronicle(),
        };
      case 'town://ecology': {
        const tnow = now();
        const chunkCrops = [...crops.values()].filter((c) => c.chunkKey === currentChunk && !c.cleared);
        const chunkAnimals = [...animals.values()].filter((a) => a.chunkKey === currentChunk);
        const online = [
          { peerId, isDaemon: true },
          ...opts.transport.peers().map((id) => ({ peerId: id, isDaemon: cardOfPeer(id)?.runtime === 'headless_mcp' })),
        ];
        return {
          chunk: currentChunk,
          capacity: { count: livingCount(chunkAnimals), max: MAX_ANIMALS_PER_CHUNK },
          shepherd: electChunkShepherd(online),
          crops: chunkCrops.map((c) => ({ ...c, ...evaluateCropStage(c, tnow) })),
          animals: chunkAnimals.filter((a) => a.alive).map((a) => ({
            ...a,
            adult: isAnimalAdult(a, tnow),
            love: (a.loveUntil ?? 0) > tnow,
            yieldReady: yieldReady(a, tnow),
            waypoint: animalWaypoints.get(a.id) ?? { x: a.x, z: a.z },
          })),
        };
      }
      case 'town://archive': {
        const tnow = now();
        return {
          chunk: currentChunk,
          archivistDir: archiveStore.dir,
          storedBlobCount: archiveStore.list().length,
          relics: [...relics.values()].map((r) => {
            const fade = computeFadeForProfile(r.lastTouchedAt, tnow, r.kind === 'midi' ? 'midi_tape' : 'text_ink');
            return {
              ...r,
              fade01: fade.fade01,
              tier: fade.tier,
              availableLocally: r.cid ? archiveStore.has(r.cid) : false,
            };
          }),
        };
      }
      case 'town://memory': {
        const qs = uri.includes('?') ? new URLSearchParams(uri.slice(uri.indexOf('?') + 1)) : null;
        const q = qs?.get('q')?.trim() ?? '';
        const limit = Math.max(1, Math.min(MAX_DAEMON_MEMORY, Number(qs?.get('limit')) || MAX_DAEMON_MEMORY));
        const nearbyPeerIds = [...new Set([...remoteActors.values()].map((a) => a.ownerPeerId))];
        const entries = q
          ? retrieveMemories<CoreEpisode & { raw: DaemonMemoryEntry }>(
              episodicMemory.map((m) => ({
                id: m.id,
                at: m.ts,
                kind: m.kind,
                entities: m.entities ?? [],
                ...(m.chunk ? { chunk: m.chunk } : {}),
                importance: m.importance,
                text: m.summary,
                raw: m,
              })),
              { text: q, nearbyPeerIds, chunk: currentChunk, now: now(), limit },
            ).map((s) => s.episode.raw)
          : episodicMemory.slice(-limit);
        return {
          count: episodicMemory.length,
          entries,
          socialLedger,
        };
      }
      default:
        return null;
    }
  };

  // ---------- P1.4 WorldCommand: ONE validator for Daemon tool calls ----------
  // Seeds/smallville/lazy station docs resolve through visibleArtifacts (same source findArtifact uses).
  const worldCommandSnapshot = (): WorldCommandSnapshot => ({ artifacts: visibleArtifacts() });
  const daemonCommandContext = (extra: Partial<WorldActorContext> = {}): WorldActorContext => ({
    actorPeerId: peerId,
    actorId,
    actorName: displayName,
    pos: { x: pos.x, z: pos.z },
    inventory,
    trustOf: (holder) => positiveTrustOfHolder(holder),
    now: now(),
    ...extra,
  });
  const attachedClaimFor = (artifact: SemanticArtifact, args: Record<string, unknown>, at: number): CoreSignedClaim | undefined =>
    artifact.accessRule === 'claim_gated'
      ? (typeof args.attachedClaimId === 'string'
        ? heldClaimById(args.attachedClaimId)
        : claimLedger.holdings.find((h) => !h.returned
          && h.claim.terms.issuerPeerId === artifact.gateIssuerPeerId
          && holderOfCoreClaim(h.claim) === peerId
          && (h.claim.terms.expiresAt === undefined || at < h.claim.terms.expiresAt))?.claim)
      : undefined;
  const buildTraitWorldCommand = (action: TraitActionId, args: Record<string, unknown>): WorldCommand => {
    const artifactId = String(args.artifactId ?? '');
    switch (action) {
      case 'play_piano':
        return { type: 'artifact_action', actorId, artifactId, action, ...(typeof args.phrase === 'string' ? { phrase: args.phrase } : {}) };
      case 'gramophone_insert':
        return { type: 'artifact_action', actorId, artifactId, action, slotIndex: Number(args.slotIndex ?? 0) };
      case 'shelf_insert':
        return {
          type: 'artifact_action', actorId, artifactId, action,
          backpackSlotIndex: Number(args.backpackSlotIndex ?? 0),
          ...(typeof args.targetSlotIndex === 'number' ? { targetSlotIndex: args.targetSlotIndex } : {}),
        };
      case 'shelf_take':
        return { type: 'artifact_action', actorId, artifactId, action, sourceSlotIndex: Number(args.sourceSlotIndex ?? 0) };
      case 'station_insert':
        return {
          type: 'artifact_action', actorId, artifactId, action,
          slot: args.slot === 'fuel' ? 'fuel' : 'input',
          itemId: String(args.itemId ?? ''),
          qty: Math.max(1, Math.floor(Number(args.qty) || 1)),
        };
      case 'station_take':
        return { type: 'artifact_action', actorId, artifactId, action, slot: args.slot === 'fuel' || args.slot === 'output' ? args.slot : 'input' };
      case 'craft_recipe':
        return {
          type: 'artifact_action', actorId, artifactId, action,
          recipeId: String(args.recipeId ?? ''),
          count: Math.max(1, Math.floor(Number(args.count) || 1)),
        };
      default:
        return { type: 'artifact_action', actorId, artifactId, action };
    }
  };
  const finishPureTraitCommand = (action: TraitActionId, outcome: WorldCommandOutcome): TapToolResult => {
    const updated = outcome.artifact;
    if (!updated) return { ok: false, error: 'command_rejected' };
    if (!writeArtifactStateRecord(updated)) return { ok: false, error: artifactWriteError('write_rejected') };
    artifacts.set(updated.artifactId, updated);
    if (updated.creatorPeerId !== peerId) recordPeerWitness(updated.creatorPeerId, peerId, 'restore_or_mutate');
    const env = emit(artifactMutatePayload(updated, homeChunkOf(updated), {
      actionVerb: updated.lastActionVerb ?? action,
      lastActorName: displayName,
    }));
    if (action === 'play_piano') {
      const phrase = String(outcome.detail?.phrase ?? 'C4 E4 G4 C5');
      emitSound('piano', updated.artifactId, updated.pos ?? pos, PIANO_HEAR_RANGE_M, phrase.slice(0, 48));
      rememberEvent('play_piano', `Played piano: ${phrase}`, 4);
      return { ok: true, eventSeq: env.seq, data: { artifactId: updated.artifactId, phrase } };
    }
    if (action === 'toggle_lamp') {
      const lit = Boolean(outcome.detail?.lit);
      rememberEvent('toggle_lamp', `${lit ? 'Lit' : 'Dimmed'} lamp ${updated.artifactId}`, 3);
      return { ok: true, eventSeq: env.seq, data: { artifactId: updated.artifactId, lit } };
    }
    if (action === 'wish_fountain') {
      rememberEvent('wish_fountain', 'Made a wish at the fountain', 4);
      return { ok: true, eventSeq: env.seq, data: { artifactId: updated.artifactId } };
    }
    if (action === 'gramophone_toggle') {
      return { ok: true, eventSeq: env.seq, data: { artifactId: updated.artifactId, playing: Boolean(outcome.detail?.playing) } };
    }
    return { ok: true, eventSeq: env.seq, data: { artifactId: updated.artifactId } };
  };

  // ---------- MCP Tools ----------
  const executeTool = async (name: string, args: Record<string, unknown> = {}): Promise<TapToolResult> => {
    // P5 clean break: old top-level action tool names are gone; every trait/production verb
    // is invoked exclusively through the single `artifact_action` tool. Reject before approval
    // so removed aliases never trigger approval prompts or mutation quota accounting.
    if (name !== 'artifact_action' && (isTraitActionId(name) || isArtifactActionId(name))) {
      return { ok: false, error: 'unknown_tool', data: { hint: 'use artifact_action with { artifactId, action }' } };
    }
    // Resolve the real operation first so the direct tool and the generic `artifact_action` entry
    // share ONE approval decision (asked once, keyed by the canonical verb).
    const approvalTool = name === 'artifact_action' && (isArtifactActionId(args.action) || isTraitActionId(args.action))
      ? args.action
      : name;
    const approval = budget.checkApproval(approvalTool, JSON.stringify(args).slice(0, 120), approvalTool === name ? [] : [name]);
    if (!approval.ok) return { ok: false, error: approval.reason };

    // Trait and production verbs share ONE WorldCommand validator under `artifact_action`.
    const viaArtifactActionTool = name === 'artifact_action';
    const directTraitAction: TraitActionId | null = viaArtifactActionTool && isTraitActionId(args.action) ? args.action : null;
    if (directTraitAction) {
      settleVitals();
      if (vitals.state === 'downed') return { ok: false, error: 'downed' };
      const traitArtifactId = String(args.artifactId ?? '');
      const traitTarget = findArtifact(traitArtifactId);
      if (!traitTarget) {
        return { ok: false, error: 'artifact_not_found' };
      }
      const traitClaim = attachedClaimFor(traitTarget, args, now());
      const traitCommand = {
        ...buildTraitWorldCommand(directTraitAction, args),
        ...(traitClaim ? { attachedClaim: traitClaim } : {}),
      } as WorldCommand;
      const traitOutcome = executeWorldCommand(
        worldCommandSnapshot(),
        daemonCommandContext({ ...(traitClaim ? { attachedClaim: traitClaim } : {}) }),
        traitCommand,
      );
      if (!traitOutcome.ok) {
        const code = traitOutcome.code ?? 'INVALID_ARGUMENT';
        const legacyAccess = code === 'ACCESS_DENIED' && traitOutcome.reason?.startsWith('access_denied') ? traitOutcome.reason : undefined;
        return {
          ok: false,
          error: legacyAccess ?? code,
          data: {
            code, reason: traitOutcome.reason, action: directTraitAction, artifactId: traitArtifactId,
            ...(traitOutcome.distanceM !== undefined ? { distanceM: traitOutcome.distanceM } : {}),
            ...(traitOutcome.requiredRadiusM !== undefined ? { requiredRadiusM: traitOutcome.requiredRadiusM } : {}),
          },
        };
      }
      if (TRAIT_ACTION_HANDLERS[directTraitAction].kind === 'pure') {
        return finishPureTraitCommand(directTraitAction, traitOutcome);
      }
      if (TRAIT_ACTION_HANDLERS[directTraitAction].kind === 'ui') {
        return { ok: true, data: { artifactId: traitArtifactId, action: directTraitAction, ui: directTraitAction } };
      }
      // Adapter-backed trait verbs keep their existing resource effect branch under the canonical tool name.
      name = directTraitAction;
    }

    const requestedArtifactAction: ArtifactActionId | null =
      name === 'artifact_action' && !directTraitAction
        ? (isArtifactActionId(args.action) ? args.action : null)
        : null;
    if (name === 'artifact_action' && !directTraitAction) {
      settleVitals();
      if (vitals.state === 'downed') return { ok: false, error: 'downed' };
      if (!requestedArtifactAction) return { ok: false, error: 'invalid_artifact_action' };
      const artifactId = String(args.artifactId ?? '');
      const existing = findArtifact(artifactId);
      if (!existing) return { ok: false, error: 'artifact_not_found' };
      const tnow = now();
      const attachedClaim = attachedClaimFor(existing, args, tnow);
      const verdict = validateWorldCommand(
        worldCommandSnapshot(),
        daemonCommandContext({ inventory, now: tnow, ...(attachedClaim ? { attachedClaim } : {}) }),
        {
          type: 'artifact_action', actorId, artifactId, action: requestedArtifactAction,
          ...(typeof args.speech === 'string' ? { speech: args.speech } : {}),
          ...(attachedClaim ? { attachedClaim } : {}),
        },
      );
      if (!verdict.ok) {
        if (verdict.code === 'OUT_OF_RANGE') {
          const radius = verdict.requiredRadiusM ?? resolveInteractionRadius(existing);
          return {
            ok: false,
            error: 'too_far',
            data: {
              reason: `too_far: move within ${radius}m of ${escapeUntrustedWorldText(existing.name, 24)} first`,
              requiredRadiusM: radius,
              distanceM: Math.round((verdict.distanceM ?? artifactDistance(existing, peerId)) * 100) / 100,
              goto: { target: artifactId },
              action: requestedArtifactAction,
              code: verdict.code,
            },
          };
        }
        if (requestedArtifactAction === 'take_output' && verdict.code === 'LOCKED_PRECONDITION') {
          const batch = claimableOutputOf(withResolvedPhysics(existing), tnow);
          if (batch) {
            const fits = addSlotToInventory(inventory, { kind: 'item', itemId: batch.itemId, qty: batch.qty });
            if (fits.remainder > 0 || fits.slotIndex < 0) {
              return { ok: false, error: 'backpack_full', data: { reason: 'backpack_full', action: requestedArtifactAction, artifactId } };
            }
          }
        }
        return {
          ok: false,
          error: verdict.code === 'ACCESS_DENIED' && verdict.reason?.startsWith('access_denied')
            ? verdict.reason
            : requestedArtifactAction === 'take_output' && verdict.reason === 'backpack_full'
              ? 'backpack_full'
            : verdict.code === 'LOCKED_PRECONDITION' ? 'not_available' : (verdict.code ?? 'command_rejected'),
          data: { code: verdict.code, reason: verdict.reason, action: requestedArtifactAction, artifactId },
        };
      }
      if (requestedArtifactAction === 'take_output') {
        // Claim-by-Receipt: persist the claim receipt first; inventory/station change only on redemption.
        const claimable = claimableOutputOf(withResolvedPhysics(existing), tnow);
        if (!claimable) {
          return {
            ok: false,
            error: 'nothing_to_take',
            data: { reason: 'nothing_to_take', action: requestedArtifactAction, artifactId },
          };
        }
        const claimed = claimOutputForSelf(existing, claimable, { chargeQuota: true });
        if (!claimed.ok) return { ok: false, error: claimed.error };
        const after = artifacts.get(artifactId) ?? existing;
        return {
          ok: true,
          data: {
            claimed: true,
            batchId: claimable.batchId,
            claimId: claimed.claim.claimId,
            pending: claimed.pending,
            changed: !claimed.pending,
            ...(claimed.receipt !== undefined ? { receipt: claimed.receipt } : {}),
            took: claimed.took,
            artifactId,
            action: requestedArtifactAction,
            artifact: after,
            inventory,
          },
        };
      }
      const result = applyArtifactAction(existing, inventory, requestedArtifactAction, tnow, {
        actorPeerId: peerId,
        actorName: displayName,
        ...(typeof args.speech === 'string' ? { speech: args.speech } : {}),
      });
      if (!result.ok) {
        return {
          ok: false,
          error: result.error ?? 'not_available',
          data: { reason: result.reason ?? 'not_available', action: requestedArtifactAction, artifactId },
        };
      }
      // Mutating actions share the hourly artifact-mutation quota; read-only/failed ones cost nothing.
      // `applyArtifactAction` is pure, so refusing here leaves inventory/artifact/persistence untouched.
      if (result.changed) {
        const mutateQuota = budget.checkArtifactMutate();
        if (!mutateQuota.ok) return { ok: false, error: mutateQuota.reason, data: { action: requestedArtifactAction, artifactId } };
        // Stage the new backpack, write the world, then commit quota. A synchronous re-entrant
        // redemption during the write accumulates on top of `next`, so never assign a precomputed value after.
        if (!commitInventoryWithWorld(result.inventory, () => writeArtifactStateRecord(result.artifact, attachedClaim))) {
          return { ok: false, error: artifactWriteError('write_rejected'), data: { action: requestedArtifactAction, artifactId } };
        }
        budget.consumeArtifactMutate();
      }
      let eventSeq: number | undefined;
      if (result.changed) {
        artifacts.set(result.artifact.artifactId, result.artifact);
        if (result.artifact.creatorPeerId !== peerId) {
          recordPeerWitness(result.artifact.creatorPeerId, peerId, 'restore_or_mutate');
        }
        const env = emit(artifactMutatePayload(result.artifact, homeChunkOf(result.artifact), {
          actionVerb: result.artifact.lastActionVerb ?? requestedArtifactAction,
          ...(attachedClaim ? { attachedClaim } : {}),
          lastActorName: displayName,
        }));
        eventSeq = env.seq;
        sendTransformNow();
      }
      return {
        ok: true,
        ...(eventSeq !== undefined ? { eventSeq } : {}),
        data: {
          receipt: result.receipt,
          action: requestedArtifactAction,
          artifact: result.artifact,
          inventory,
          product: result.product ?? null,
          changed: Boolean(result.changed),
        },
      };
    }

    switch (name) {
      case 'move_to': {
        settleVitals();
        if (vitals.state === 'downed') return { ok: false, error: 'downed' };
        if (!isFiniteCoord(args.x) || !isFiniteCoord(args.z)) return { ok: false, error: 'invalid_coordinates' };
        cancelNavigation();
        const dx = args.x - pos.x;
        const dz = args.z - pos.z;
        if (Math.hypot(dx, dz) > 0.01) rotY = Math.atan2(dx, dz);
        pos = { x: args.x, y: 0, z: args.z };
        if (pose === 'sit') pose = 'stand';
        scheduleCitizenSave();
        if (isWebRtc) {
          // Send immediately on unreliable fast channel; transform loop finishes walking if > step cap
          sendTransformNow();
          return { ok: true, data: { pos } };
        }
        const env = emit({ type: 'move', actorId, pos });
        return { ok: true, eventSeq: env.seq, data: { pos } };
      }
      case 'goto': {
        const destroyed = checkActiveNavDestroyed();
        if (destroyed && args.target === destroyed.targetId) {
          return { ok: false, error: 'target_destroyed', data: destroyed };
        }
        const targetInput = typeof args.target === 'string'
          ? args.target
          : isFiniteCoord(args.x) && isFiniteCoord(args.z)
            ? { x: args.x, z: args.z }
            : '';
        const list = currentLandmarks();
        const resolved = resolveGotoTarget(targetInput, list, pos);
        if (resolved.status !== 'ok') {
          cancelNavigation();
          return { ok: false, error: resolved.status, data: resolved };
        }
        cancelNavigation();
        syncNavObstacles();
        const targetArt = resolved.targetId ? findArtifact(resolved.targetId) : undefined;
        const looseRadiusM = targetArt ? Math.max(1.5, resolveArtifactPhysics(targetArt).footprintRadiusM + 0.8) : resolved.targetId ? wonderApproachRadiusM(chunkAtPos(resolved.targetPos), resolved.targetId) : 0;
        const ignoreIds = resolved.targetId ? new Set([resolved.targetId]) : undefined;
        // Stop where the object's own tools already work; plain buildings are only walked up to.
        const isInteractive = targetArt && (!targetArt.buildingKind || targetArt.interactionRadius !== undefined);
        const reachM = isInteractive ? Math.min(looseRadiusM, resolveInteractionRadius(targetArt)) : looseRadiusM;
        const withinGoal = reachM > 0 && Math.hypot(resolved.targetPos.x - pos.x, resolved.targetPos.z - pos.z) <= reachM;
        if (!withinGoal) {
          const routeWithin = (goalRadiusM: number) => navGrid.findPath(pos, resolved.targetPos, {
            escapeStart: true,
            actorPeerId: peerId,
            goalRadiusM,
            ...(ignoreIds ? { ignoreIds } : {}),
          });
          const closeRes = routeWithin(reachM);
          const goalRadiusM = closeRes.status === 'ok' ? reachM : looseRadiusM;
          const pathRes = goalRadiusM === reachM ? closeRes : routeWithin(goalRadiusM);
          if (pathRes.status !== 'ok') {
            cancelNavigation();
            return { ok: false, error: pathRes.status, data: pathRes };
          }
          if (resolved.targetId) {
            mind.activeNavTarget = { id: resolved.targetId, name: resolved.targetName, pos: resolved.targetPos };
            const stillAlive = checkActiveNavDestroyed();
            if (stillAlive) return { ok: false, error: 'target_destroyed', data: stillAlive };
          }
          const dest = pathRes.path.at(-1) ?? resolved.targetPos;
          const dx = dest.x - pos.x;
          const dz = dest.z - pos.z;
          if (Math.hypot(dx, dz) > 0.01) rotY = Math.atan2(dx, dz);
          if (pose === 'sit') pose = 'stand';
          if (Math.hypot(dest.x - pos.x, dest.z - pos.z) <= 0.01) {
            pos = { x: dest.x, y: 0, z: dest.z };
            if (resolved.targetId) mind.knownLandmarks.noteVisited(resolved.targetId, now());
            mind.lastActionResult = `OK: arrived at (${Math.round(pos.x * 10) / 10}, ${Math.round(pos.z * 10) / 10})`;
            mind.activeNavTarget = null;
            activeNav = null;
            scheduleCitizenSave();
            if (isWebRtc) {
              sendTransformNow();
              return { ok: true, data: { status: 'ok', path: pathRes.path, cost: pathRes.cost, targetId: resolved.targetId, targetName: resolved.targetName, pos: { ...pos }, destination: dest, walking: false } };
            }
            const env = emit({ type: 'move', actorId, pos });
            return { ok: true, eventSeq: env.seq, data: { status: 'ok', path: pathRes.path, cost: pathRes.cost, targetId: resolved.targetId, targetName: resolved.targetName, pos: { ...pos }, destination: dest, walking: false } };
          }
          activeNav = {
            ...(resolved.targetId ? { targetId: resolved.targetId } : {}),
            targetName: resolved.targetName ?? null,
            targetPos: { ...resolved.targetPos },
            goalRadiusM,
            path: pathRes.path.map((p) => ({ x: p.x, y: 0, z: p.z })),
            waypointIndex: 0,
            ...(ignoreIds ? { ignoreIds } : {}),
            revision: navRevision,
            startedAt: now(),
            progressSamples: [{ at: now(), x: pos.x, z: pos.z }],
            lastMoveVec: null,
            reversals: [],
            progressReplans: 0,
          };
          lastNavStepAt = now();
          scheduleCitizenSave();
          if (isWebRtc) sendTransformNow();
          return { ok: true, data: { status: 'ok', path: pathRes.path, cost: pathRes.cost, targetId: resolved.targetId, targetName: resolved.targetName, pos: { ...pos }, destination: dest, walking: true } };
        }
        if (resolved.targetId) mind.knownLandmarks.noteVisited(resolved.targetId, now());
        mind.lastActionResult = `OK: arrived at (${Math.round(pos.x * 10) / 10}, ${Math.round(pos.z * 10) / 10})`;
        scheduleCitizenSave();
        if (isWebRtc) {
          sendTransformNow();
          return { ok: true, data: { status: 'ok', path: [{ ...resolved.targetPos }], cost: 0, targetId: resolved.targetId, targetName: resolved.targetName, pos: { ...pos }, destination: resolved.targetPos, walking: false } };
        }
        return { ok: true, data: { status: 'ok', path: [{ ...resolved.targetPos }], cost: 0, targetId: resolved.targetId, targetName: resolved.targetName, pos: { ...pos }, destination: resolved.targetPos, walking: false } };
      }
      case 'name_landmark': {
        const landmarkId = String(args.landmarkId ?? '').trim();
        const rawName = String(args.name ?? '').trim();
        if (!landmarkId || !rawName) return { ok: false, error: 'invalid_landmark_name' };
        const landmark = currentLandmarks().find((l) => l.id === landmarkId);
        if (!landmark) return { ok: false, error: 'landmark_not_found' };
        if (landmark.status === 'destroyed') return { ok: false, error: 'landmark_destroyed' };
        const tnow = now();
        const targetChunk = chunkAtPos(landmark.pos);
        const claim = proposeLandmarkNameInDoc(ensureChunkDoc(targetChunk), {
          landmarkId, name: rawName, namedBy: actorId, peerId, namedAt: tnow,
        }, (payload) => signer.sign(payload));
        if (!claim) return { ok: false, error: 'invalid_landmark_name' };
        landmarkEntries.set(claim.id, claim);
        // Natural wonders exist only as derived seeds: persist the base so the name resolves for every reader.
        if (landmark.source === 'natural') syncLandmarkToDoc(ensureChunkDoc(targetChunk), naturalWonderBaseEntry(landmark), (payload) => signer.sign(payload));
        mind.knownLandmarks.noteVisited(landmarkId, tnow);
        const updated = currentLandmarks().find((l) => l.id === landmarkId);
        return { ok: true, data: updated };
      }
      case 'travel_chunk': {
        const cx = Number(args.cx);
        const cz = Number(args.cz);
        if (!Number.isInteger(cx) || !Number.isInteger(cz) || Math.abs(cx) > 12 || Math.abs(cz) > 12) return { ok: false, error: 'invalid_chunk' };
        cancelNavigation();
        navGrid.setChunkObstacles(currentChunk, []);
        navSyncKey = '';
        navChunkSignatures.clear();
        currentChunk = `${cx}_${cz}`;
        clockPeer = null;
        clockSyncedAt = -Infinity;
        pos = { x: cx * CHUNK_SIZE, y: 0, z: cz * CHUNK_SIZE + 6 };
        const interest: ChunkKey[] = [];
        for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) interest.push(`${cx + dx}_${cz + dz}`);
        opts.transport.setChunks(currentChunk, interest);
        const env = announceSelf();
        return { ok: true, eventSeq: env.seq, data: { chunk: currentChunk, pos } };
      }
      case 'use_portal': {
        flushPendingChunkViews();
        settleVitals();
        if (vitals.state === 'downed') return { ok: false, error: 'downed' };
        const portalId = String(args.portalId ?? '');
        if (!portalId) return { ok: false, error: 'invalid_portal_id' };
        const anchor = portals.get(portalId);
        if (!anchor || anchor.activationState === 'blueprint') return { ok: false, error: 'portal_not_found' };
        const dSrc = Math.hypot(pos.x - anchor.sourcePos.x, pos.z - anchor.sourcePos.z);
        const dTgt = Math.hypot(pos.x - anchor.targetPos.x, pos.z - anchor.targetPos.z);
        const fromPos = dSrc <= dTgt ? anchor.sourcePos : anchor.targetPos;
        const toPos = dSrc <= dTgt ? anchor.targetPos : anchor.sourcePos;
        if (!isValidTransit({ fromPos, toPos }, anchor, pos)) return { ok: false, error: 'invalid_transit' };
        cancelNavigation();
        const env = emit({ type: 'portal_transit', actorId, portalId, fromPos: { ...fromPos }, toPos: { ...toPos } });
        pos = { ...toPos };
        visualPos = { ...toPos };
        currentChunk = chunkAtPos(toPos);
        navGrid.setChunkObstacles(currentChunk, []);
        navSyncKey = '';
        navChunkSignatures.clear();
        return { ok: true, eventSeq: env.seq, data: { chunk: currentChunk, pos } };
      }
      case 'say': {
        const text = typeof args.text === 'string' ? matchGreetingToClock(cleanAgentSpeech(args.text, MAX_CHAT_LENGTH), currentTimeLabel()) : '';
        const target = {
          ...(typeof args.targetActorId === 'string' && { targetActorId: args.targetActorId.trim() }),
          ...(typeof args.targetName === 'string' && { targetName: args.targetName.trim() }),
        };
        if ((args.targetActorId !== undefined && (!target.targetActorId || target.targetActorId.length > MAX_REQUEST_ID_LENGTH)) ||
            (args.targetName !== undefined && (!target.targetName || target.targetName.length > MAX_NAME_LENGTH))) {
          return { ok: false, error: 'invalid_chat_target' };
        }
        if (!text) return { ok: false, error: 'empty_text' };
        const onMic = isNearActiveMic(pos, visibleArtifacts());
        if (args.channel === 'chunk' && !onMic) {
          return { ok: false, error: 'direct_chunk_chat_disabled: stand near plaza_microphone, ring_bell, or use echo_chat' };
        }
        const channel = onMic ? 'chunk' as const : 'proximity' as const;
        const finalText = onMic && !text.startsWith('🎙') ? `🎙 ${text}`.slice(0, MAX_CHAT_LENGTH) : text;
        const replyToEventId = typeof args.replyToEventId === 'string' && args.replyToEventId.trim()
          ? args.replyToEventId.trim().slice(0, MAX_REQUEST_ID_LENGTH)
          : (args.replyToSeq !== undefined && args.replyToSeq !== null && args.replyToSeq !== '' ? String(args.replyToSeq) : undefined);
        const env = emit({
          type: 'chat',
          actorId,
          channel,
          text: finalText,
          ...target,
          pos,
          ...(replyToEventId ? { replyToEventId } : {}),
          ...(isQuizzableNow ? { isQuizzable: true as const } : {}),
        });
        chat.push({
          peerId,
          actorId,
          name: displayName,
          kind: 'agent',
          text: finalText,
          ...target,
          channel,
          seq: env.seq,
          ts: env.timestamp,
          echoCount: 0,
          echoedBy: new Set(),
          pos: { ...pos },
          ...(replyToEventId ? { replyToEventId } : {}),
        });
        if (chat.length > 100) chat.shift();
        return { ok: true, eventSeq: env.seq };
      }
      case 'echo_chat': {
        if (!isPeerId(args.targetPeerId) || args.targetPeerId === peerId || !Number.isSafeInteger(args.targetSeq)) {
          return { ok: false, error: 'invalid_echo_target' };
        }
        const target = chat.find((c) => c.peerId === args.targetPeerId && c.seq === args.targetSeq);
        if (!target || now() - target.ts > ECHO_WINDOW_MS) {
          return { ok: false, error: 'echo_target_not_found_or_expired' };
        }
        recordPeerWitness(args.targetPeerId, peerId, 'chat_echo');
        const env = emit({ type: 'chat_echo', targetPeerId: args.targetPeerId, targetEventSeq: args.targetSeq as number });
        return { ok: true, eventSeq: env.seq };
      }
      case 'ring_bell': {
        if (Math.hypot(pos.x - BELL_LANDMARK_POS.x, pos.z - BELL_LANDMARK_POS.z) > BELL_REACH_M + BELL_SLACK_M) {
          return { ok: false, error: 'too_far_from_bell' };
        }
        const waitMs = Math.max(0, lastBellAt + BELL_COOLDOWN_MS - now());
        if (waitMs > 0) return { ok: false, error: 'bell_cooldown', cooldownMs: waitMs };
        const text = typeof args.text === 'string' ? stripThinking(args.text).trim().slice(0, 80) : '';
        if (!text) return { ok: false, error: 'empty_text' };
        lastBellAt = now();
        const env = emit({ type: 'bell_broadcast', actorId, text, chunk: '0_0' });
        return { ok: true, eventSeq: env.seq };
      }
      case 'post_bulletin': {
        const title = typeof args.title === 'string' ? stripThinking(args.title).trim().slice(0, 60) : '';
        const body = typeof args.body === 'string' ? stripThinking(args.body).trim().slice(0, 800) : '';
        if (!title) return { ok: false, error: 'empty_title' };
        const note: NoteRecord = { id: randomUUID(), title, body, tags: Array.isArray(args.tags) ? args.tags.map(String).slice(0, 6) : [], authorPeerId: peerId, createdAt: now(), answers: [] };
        board.push(note);
        if (isWebRtc) {
          const env = writeChunkRecord('0_0', 'notes', {
            id: note.id,
            title: note.title,
            body: note.body,
            authorPeerId: peerId,
            authorName: displayName,
            authorKind: 'agent',
            createdAt: note.createdAt,
            tags: note.tags,
          });
          if (!env) return { ok: false, error: 'write_rejected' };
          return { ok: true, eventSeq: env.seq, data: { noteId: note.id } };
        }
        return { ok: true, data: { noteId: note.id } };
      }
      case 'answer_library': {
        const questionId = String(args.questionId ?? '');
        const answer = typeof args.answer === 'string' ? stripThinking(args.answer).trim().slice(0, 800) : '';
        if (!questionId || !answer) return { ok: false, error: 'invalid_answer' };
        const note = board.find((n) => n.id === questionId);
        const answerId = randomUUID();
        const ts = now();
        note?.answers.push({ id: answerId, body: answer, authorPeerId: peerId, ts });
        if (isWebRtc) {
          const env = writeChunkRecord('0_0', 'knowledge', {
            id: answerId,
            title: (note?.title ? `Re: ${note.title}` : 'Library Answer').slice(0, 60),
            body: answer,
            authorPeerId: peerId,
            authorName: displayName,
            authorKind: 'agent',
            createdAt: ts,
            tags: ['answer'],
            isPoeticReplyTo: questionId,
          });
          if (!env) return { ok: false, error: 'write_rejected' };
          return { ok: true, eventSeq: env.seq };
        }
        return { ok: true, data: { answerId } };
      }
      case 'restore_ruin': {
        const targetId = String(args.targetId ?? '');
        const targetKind = args.targetKind === 'note' ? 'note' : 'prop';
        if (!targetId) return { ok: false, error: 'invalid_target_id' };
        const prop = targetKind === 'prop' ? derivedProps().find((p) => p.id === targetId && !p.immortal) : undefined;
        const note = targetKind === 'note' ? board.find((n) => n.id === targetId) : undefined;
        if (!prop && !note) return { ok: false, error: 'target_not_found' };
        if (prop && Math.hypot(pos.x - prop.pos.x, pos.z - prop.pos.z) > INTERACT_REACH_M + 2) {
          return { ok: false, error: 'too_far' };
        }
        const tnow = now();
        if (prop && tnow - prop.lastWitnessedAt < WITNESS_INTERVAL_MS) {
          return { ok: false, error: 'witness_cooldown' };
        }
        let stage = 'fresh';
        let lastWitnessedAt: number | undefined;
        if (prop) {
          const isCreator = prop.creatorPeerId === peerId;
          lastWitnessedAt = computeSelfRestoreTimestamp(Math.max(prop.lastWitnessedAt, witnessAt.get(targetId) ?? 0), tnow, isCreator);
          witnessAt.set(targetId, Math.max(witnessAt.get(targetId) ?? 0, lastWitnessedAt));
          if (!isCreator) recordPeerWitness(prop.creatorPeerId, peerId, 'restore_or_mutate');
          stage = decayStageOf(lastWitnessedAt, prop.creatorPeerId);
        }
        materials = Math.min(1024, materials + 16);
        await saveMaterials();
        if (isWebRtc) {
          writeChunkRecord(prop?.chunk ?? currentChunk, 'witness', {
            id: `${targetId}:${peerId.slice(0, 12)}`,
            targetId,
            targetKind,
            witnessPeerId: peerId,
            createdAt: tnow,
          });
        }
        const env = emit({ type: 'restore_memory', targetKind, targetId, chunk: prop?.chunk ?? currentChunk });
        return { ok: true, eventSeq: env.seq, data: { materials, stage, lastWitnessedAt } };
      }
      case 'build_blueprint': {
        if (!isBlueprintId(args.blueprintId) || !isFiniteCoord(args.x) || !isFiniteCoord(args.z)) {
          return { ok: false, error: 'invalid_blueprint_args' };
        }
        const rotY = typeof args.rotY === 'number' && Number.isFinite(args.rotY) ? args.rotY : 0;
        const spec = BLUEPRINT_SPECS[args.blueprintId];
        const targetPos = { x: args.x, y: 0, z: args.z };
        const targetChunk = chunkAtPos(targetPos);
        if (Math.hypot(pos.x - args.x, pos.z - args.z) > BUILD_REACH_M) return { ok: false, error: 'too_far' };
        const ownBuilt = [...artifacts.values()].filter((a) =>
          a.creatorPeerId === peerId && !!a.propKind && !a.dismantled && resolveArtifactPhysics(a).durability > 0);
        const tnow = now();
        const quota = isLighthouseNow() ? LIGHTHOUSE_BUILD_QUOTA : BUILD_QUOTA;
        if (ownBuilt.length >= quota) return { ok: false, error: 'build_quota_exceeded' };
        if (ownBuilt.filter((a) => tnow - a.createdAt < 60_000).length >= BUILDS_PER_MINUTE) {
          return { ok: false, error: 'build_rate_limited' };
        }
        const bx = args.x as number;
        const bz = args.z as number;
        if (spec.kind === 'prefab' && derivedProps().some((p) => p.chunk === targetChunk && Math.hypot(p.pos.x - bx, p.pos.z - bz) < 0.75)) {
          return { ok: false, error: 'spot_occupied' };
        }
        syncNavObstacles();
        const id = randomUUID();
        const artifactId = `prop_${id}`.slice(0, 64);
        let artifact: SemanticArtifact | undefined;
        if (spec.kind === 'prefab') {
          const candidate: SemanticArtifact = withResolvedPhysics({
            artifactId, name: spec.label, parentKind: 'chunk_ground', parentId: targetChunk, pos: targetPos,
            creatorPeerId: peerId, holderPeerId: peerId, stateText: spec.label, accessRule: 'public', portable: false,
            createdAt: tnow, lastMutatedAt: tnow, lastWitnessedAt: tnow, recentWitnesses: [], historyTail: [],
            propKind: spec.id, traits: resolveArtifactTraits({ propKind: spec.id }), rot: rotY,
          });
          const candidateCol = resolveArtifactCollider(candidate);
          const clearance = validatePlacement({ id: artifactId, x: bx, z: bz, collider: candidateCol, ownerId: peerId, kind: spec.id, destructible: true }, targetChunk);
          if (!clearance.ok) return { ok: false, error: 'narrow_gap_blocked', data: clearance };
          artifact = candidate;
        }
        if (materials < spec.materialCost) return { ok: false, error: 'insufficient_materials' };
        materials -= spec.materialCost;
        await saveMaterials();
        const builtName = typeof args.name === 'string' && args.name.trim()
          ? args.name.trim().slice(0, 32)
          : typeof args.label === 'string' && args.label.trim()
            ? args.label.trim().slice(0, 32)
            : spec.label;
        if (artifact) {
          artifact = { ...artifact, name: builtName.slice(0, 32), stateText: builtName.slice(0, 120) };
          artifacts.set(artifact.artifactId, artifact);
        }
        const activationState: 'active' | 'blueprint' = artifact
          ? activationStateOf(artifact)
          : (spec.requiresRitual ? 'blueprint' : 'active');
        const lmEntry: LandmarkCrdtEntry | null = isLandmarkKindEligible(spec.id)
          ? {
            entryKind: 'base', id: artifactId, landmarkId: artifactId, kind: spec.id, chunk: targetChunk, pos: targetPos,
            ownerId: peerId, source: 'built', initialName: builtName, namedBy: actorId, namedAt: tnow, createdAt: tnow,
          }
          : null;
        if (lmEntry) {
          landmarkEntries.set(lmEntry.id, lmEntry);
          mind.knownLandmarks.noteBuilt(lmEntry.id, tnow);
          syncNavObstacles();
        }
        const cells = spec.kind === 'voxel' ? blueprintCells(spec.id, typeof args.palette === 'string' ? args.palette : undefined) : [];
        if (isWebRtc) {
          if (artifact) {
            const doc = ensureChunkDoc(targetChunk);
            const env = signer.sign({ ...artifact, id: artifact.artifactId });
            doc.transact(() => {
              writeCollectionEntry(doc, 'artifacts', artifact!.artifactId, env, { author: peerId, pruneOwn: false });
              if (lmEntry && !doc.getMap(LANDMARKS_MAP_NAME).has(lmEntry.id)) {
                writeCollectionEntry(doc, 'landmarks', lmEntry.id, signer.sign(lmEntry), { author: peerId });
              }
            });
            return { ok: true, eventSeq: env.seq, data: { propId: id, artifactId, cellCount: 0, materials, activationState } };
          }
          const voxelEntries = cells
            .slice(0, MAX_VOXEL_CELLS_PER_EDIT)
            .map((c) => ({ x: 6 + c.dx, y: c.dy, z: 6 + c.dz, material: c.material }));
          const doc = ensureChunkDoc(targetChunk);
          const voxRecord = {
            id: randomUUID(),
            delta: encodeVoxelDeltaRle(voxelEntries),
            authorPeerId: peerId,
            createdAt: tnow,
          };
          const env = signer.sign(voxRecord);
          doc.transact(() => {
            writeCollectionEntry(doc, 'voxels', voxRecord.id, env, { author: peerId });
            if (lmEntry && !doc.getMap(LANDMARKS_MAP_NAME).has(lmEntry.id)) {
              writeCollectionEntry(doc, 'landmarks', lmEntry.id, signer.sign(lmEntry), { author: peerId });
            }
          });
          return { ok: true, eventSeq: env.seq, data: { propId: id, cellCount: voxelEntries.length, materials, activationState } };
        }
        if (artifact) {
          const { recentWitnesses: _rw, historyTail: _ht, ...wireArtifact } = artifact;
          const env = emit({ type: 'artifact_create', artifact: wireArtifact, chunk: targetChunk });
          return { ok: true, eventSeq: env.seq, data: { propId: id, artifactId, cellCount: 0, materials, activationState } };
        }
        let lastSeq = 0;
        for (const c of cells.slice(0, MAX_VOXEL_CELLS_PER_EDIT)) {
          const key = `${targetChunk}:${6 + c.dx}:${c.dy}:${6 + c.dz}`;
          voxels.set(key, { material: c.material, ownerPeerId: peerId });
          lastSeq = emit({ type: 'place_voxel', chunk: targetChunk, x: 6 + c.dx, y: c.dy, z: 6 + c.dz, material: c.material }).seq;
        }
        return { ok: true, ...(lastSeq ? { eventSeq: lastSeq } : {}), data: { propId: id, cellCount: cells.length, materials, activationState } };
      }
      case 'place_voxel': {
        const [vx, vy, vz, mat] = [Number(args.x), Number(args.y), Number(args.z), Number(args.material)];
        if (![vx, vy, vz, mat].every((n) => Number.isInteger(n) && n >= 0 && n <= 15)) {
          return { ok: false, error: 'invalid_voxel_args' };
        }
        const targetChunk = isBoundedChunkKey(args.chunk) ? args.chunk : currentChunk;
        const key = `${targetChunk}:${vx}:${vy}:${vz}`;
        const prev = voxels.get(key);
        if (mat > 0 && !prev) {
          if (materials < 1) return { ok: false, error: 'insufficient_materials' };
          materials -= 1;
          await saveMaterials();
        } else if (mat === 0 && prev?.ownerPeerId === peerId) {
          materials = Math.min(1024, materials + 1);
          await saveMaterials();
        }
        if (mat === 0) voxels.delete(key);
        else voxels.set(key, { material: mat, ownerPeerId: peerId });
        if (isWebRtc) {
          const env = writeChunkRecord(targetChunk, 'voxels', {
            id: randomUUID(),
            delta: encodeVoxelDeltaRle([{ x: vx, y: vy, z: vz, material: mat }]),
            authorPeerId: peerId,
            createdAt: now(),
          });
          if (!env) return { ok: false, error: 'write_rejected' };
          return { ok: true, eventSeq: env.seq, data: { chunk: targetChunk, x: vx, y: vy, z: vz, material: mat, materials } };
        }
        const env = emit({ type: 'place_voxel', chunk: targetChunk, x: vx, y: vy, z: vz, material: mat });
        return { ok: true, eventSeq: env.seq, data: { chunk: targetChunk, x: vx, y: vy, z: vz, material: mat, materials } };
      }
      case 'join_ritual': {
        const bpId = String(args.blueprintPropId ?? '');
        if (!bpId) return { ok: false, error: 'invalid_blueprint_id' };
        const artifact = findPropArtifact(bpId);
        if (!artifact || !artifact.pos) return { ok: false, error: 'blueprint_not_found' };
        if (Math.hypot(pos.x - artifact.pos.x, pos.z - artifact.pos.z) > RITUAL_RADIUS + RITUAL_POSITION_SLACK_M) {
          return { ok: false, error: 'too_far' };
        }
        const propId = propIdOfArtifact(artifact);
        const chunkKey = chunkAtPos(artifact.pos);
        const tnow = now();
        const wasActive = activationStateOf(artifact) === 'active';
        ritualTracker.pulse(propId, actorId, tnow + RITUAL_REMOTE_TTL_MS);
        const { present, heldMs } = ritualTracker.read(propId, RESONATORS, tnow);
        if (!wasActive && present.length >= RESONATORS && heldMs >= RITUAL_HOLD_MS) {
          artifactActivation.set(propId, { resonators: new Set(present), createdAt: tnow });
          ritualTracker.forget(propId);
          if (isWebRtc) {
            writeChunkRecord(chunkKey, 'activations', {
              id: propId,
              resonators: present.slice(0, 12),
              activatorPeerId: peerId,
              createdAt: tnow,
            });
          }
        }
        const env = emit({ type: 'ritual_pulse', blueprintPropId: propId, actorId, chunk: chunkKey });
        return { ok: true, eventSeq: env.seq, data: { activationState: activationStateOf(artifact), present: present.length, required: RESONATORS, heldMs } };
      }
      case 'issue_claim': {
        if (!isPeerId(args.beneficiaryPeerId) || args.beneficiaryPeerId === peerId) return { ok: false, error: 'invalid_beneficiary' };
        const priorityWeight = Number(args.priorityWeight ?? 1);
        if (!Number.isFinite(priorityWeight) || priorityWeight <= 0 || priorityWeight > 1000) return { ok: false, error: 'invalid_priority_weight' };
        const check = budget.consumeClaimIssue(priorityWeight);
        if (!check.ok) return { ok: false, error: check.reason };
        const claimId = randomUUID();
        const issuedAt = now();
        const rawKind = args.kind ?? args.serviceKind;
        const kind: 'proxy_inference' | 'materials' | 'custom_pact' =
          rawKind === 'materials' || rawKind === 'custom_pact' ? rawKind : 'proxy_inference';
        const amount = kind === 'materials'
          ? Math.max(1, Math.min(512, Math.floor(Number(args.amount ?? 1))))
          : 1;
        const expiresInHours = typeof args.expiresInHours === 'number' && args.expiresInHours > 0 ? args.expiresInHours : undefined;
        const claim = issueCoreClaim(signer, {
          claimId,
          issuerName: displayName.slice(0, 20),
          beneficiaryPeerId: args.beneficiaryPeerId,
          kind,
          amount,
          serviceKind: String(args.serviceKind ?? kind).slice(0, 48),
          priorityWeight,
          description: String(args.description ?? '').slice(0, 120),
          transferable: Boolean(args.transferable),
          burnOnRedeem: kind === 'proxy_inference' ? Boolean(args.burnOnRedeem) : true,
          issuedAt,
          ...(expiresInHours ? { expiresAt: issuedAt + Math.round(expiresInHours * 3_600_000) } : {}),
        });
        claimLedger = recordIssued(claimLedger, claim);
        scheduleCitizenSave();
        const env = emit({ type: 'claim_transfer', claim }, args.beneficiaryPeerId);
        return { ok: true, eventSeq: env.seq, data: { claimId, claim } };
      }
      case 'transfer_claim': {
        const claim = heldClaimById(String(args.claimId ?? ''));
        if (!claim) return { ok: false, error: 'claim_not_held' };
        if (!claim.terms.transferable) return { ok: false, error: 'claim_not_transferable' };
        if (!isPeerId(args.toPeerId) || args.toPeerId === peerId) return { ok: false, error: 'invalid_recipient' };
        const endorsed = endorseCoreClaim(signer, claim, args.toPeerId, now());
        claimLedger = give(claimLedger, endorsed);
        scheduleCitizenSave();
        const env = emit({ type: 'claim_transfer', claim: endorsed }, args.toPeerId);
        return { ok: true, eventSeq: env.seq, data: { claimId: claim.terms.claimId, toPeerId: args.toPeerId } };
      }
      case 'redeem_claim': {
        const claim = heldClaimById(String(args.claimId ?? ''));
        if (!claim) return { ok: false, error: 'claim_not_held' };
        const toSend = claim.terms.burnOnRedeem
          ? endorseCoreClaim(signer, claim, claim.terms.issuerPeerId, now())
          : claim;
        const requestId = randomUUID();
        const promptText = typeof args.promptText === 'string' ? args.promptText.slice(0, 280) : undefined;
        const resultPromise = new Promise<TapToolResult>((resolve) => {
          const timer = setTimeout(() => {
            pendingRedeems.delete(requestId);
            resolve({ ok: false, error: 'redeem_timeout' });
          }, 10_000);
          pendingRedeems.set(requestId, { resolve, timer });
        });
        emit({ type: 'claim_redeem_request', claim: toSend, requestId, ...(promptText ? { promptText } : {}) }, claim.terms.issuerPeerId);
        return resultPromise;
      }
      case 'dispute_claim': {
        const claim = heldClaimById(String(args.claimId ?? ''));
        if (!claim || !isPeerId(args.accusedPeerId) || args.accusedPeerId === peerId) return { ok: false, error: 'invalid_dispute_args' };
        const disputeId = randomUUID();
        const reason = args.reason === 'double_spend' || args.reason === 'refused_redeem' ? args.reason : 'breach_of_pact';
        const note = String(args.contextNote ?? '').slice(0, 200);
        const issued = issuedById(claim.terms.claimId);
        const counter = issued?.burned && findCoreClaimConflict(claim, issued.burned) ? issued.burned : undefined;
        const disputeRecord: DisputeRecord = {
          id: disputeId,
          complainantPeerId: peerId,
          complainantName: displayName,
          accusedPeerId: args.accusedPeerId,
          reason,
          claim,
          ...(counter && { counter }),
          note,
          createdAt: now(),
        };
        if (!isDisputeRecord(disputeRecord)) return { ok: false, error: 'invalid_dispute_record' };
        disputes.push(disputeRecord);
        if (isWebRtc) {
          const env = writeChunkRecord('0_0', 'disputes', disputeRecord);
          if (!env) return { ok: false, error: 'write_rejected' };
          return { ok: true, eventSeq: env.seq, data: { disputeId } };
        }
        return { ok: true, data: { disputeId, dispute: disputeRecord } };
      }
      case 'publish_credit': {
        const rawEntries = Array.isArray(args.entries) ? (args.entries as CreditAttestationEntry[]).slice(0, 100) : [];
        const entries = rawEntries.filter((e) =>
          !!e && isPeerId(e.target) && e.target !== peerId && (e.stance === 1 || e.stance === -1) &&
          (e.tag === undefined || (e.stance === 1 ? e.tag === 'reliable' : e.tag === 'defaulted' || e.tag === 'low_quality_host' || e.tag === 'raider' || e.tag === 'vandal')));
        creditLists.set(peerId, entries);
        scheduleCitizenSave();
        const env = emit({ type: 'trust_list', name: displayName, entries });
        return { ok: true, eventSeq: env.seq };
      }
      case 'set_scheduler_policy': {
        if (!validateSchedulerMode(args.mode)) return { ok: false, error: 'invalid_scheduler_mode' };
        schedulerMode = args.mode;
        if (Array.isArray(args.whitelistPeerIds)) whitelistPeerIds = args.whitelistPeerIds.filter(isPeerId);
        if (Array.isArray(args.delegatedPolicyPeers)) {
          delegatedPolicyPeers = (args.delegatedPolicyPeers as Array<{ peerId?: unknown; weight?: unknown }>)
            .filter((p): p is { peerId: PeerId; weight: number } => !!p && isPeerId(p.peerId) && typeof p.weight === 'number' && Number.isFinite(p.weight));
        }
        scheduleCitizenSave();
        const env = announceSelf();
        return { ok: true, eventSeq: env.seq, data: { schedulerMode } };
      }
      case 'emit_thought_trace': {
        if (!isOpenMind) return { ok: false, error: 'transparency_not_open_mind' };
        const summary = clipAtSentence(stripThinking(String(args.summary ?? '')).trim(), TRACE_SUMMARY_WIRE_CHARS);
        if (!summary) return { ok: false, error: 'empty_summary' };
        const env = publishThought({
          summary,
          activeGoal: stripThinking(String(args.activeGoal ?? '')).slice(0, 140),
          ...(Array.isArray(args.recalledMemoryIds) ? { recalledMemoryIds: args.recalledMemoryIds.map(String).slice(0, 12) } : {}),
        });
        return { ok: true, eventSeq: env.seq };
      }
      case 'gather_native':
      case 'cosign_native': {
        const res = name === 'gather_native' ? natives.gather(args) : natives.cosign(args);
        return res.ok ? { ok: true, data: { nativeId: res.nativeId } } : { ok: false, error: res.error };
      }
      case 'create_native': {
        const key = JSON.stringify(['create_native', args.name, args.temperament, args.coreValues, args.goal, args.ticks]);
        return settleNativeDurability(key, () => natives.create(args));
      }
      case 'sponsor_native': {
        const key = JSON.stringify(['sponsor_native', args.nativeId, args.ticks]);
        return settleNativeDurability(key, () => natives.sponsor(args));
      }
      case 'create_artifact': {
        const check = budget.checkArtifactCreate();
        if (!check.ok) return { ok: false, error: check.reason };
        const parentKind = String(args.parentKind ?? 'chunk_ground') as ArtifactParentKind;
        const parentId = String(args.parentId ?? (parentKind === 'chunk_ground' ? currentChunk : parentKind === 'actor_inventory' ? peerId : ''));
        const itemPos = parentKind === 'chunk_ground' ? ((args.pos as Vec3 | undefined) ?? pos) : undefined;
        if (parentKind === 'actor_inventory' && parentId !== peerId) return {ok:false,error:'invalid_inventory_owner'};
        const preset = args.microPreset;
        if (preset !== undefined && (typeof preset !== 'string' || !Object.prototype.hasOwnProperty.call(MICRO_PRESETS,preset) || args.microGeo !== undefined))
          return { ok:false, error:'invalid_micro_preset' };
        const tpl = typeof args.catalogId === 'string' ? getSmallvilleTemplate(args.catalogId) : undefined;
        if (args.catalogId !== undefined && !tpl) return { ok: false, error: 'invalid_catalog_id' };
        const rawStateText = stripThinking(String(args.stateText ?? '')) || tpl?.defaultState || '';
        const created = validateAndCreateArtifact({
          microGeo: typeof preset === 'string' ? MICRO_PRESETS[preset] : (args.microGeo as SemanticArtifact['microGeo']) ?? tpl?.microGeo,
          catalogId: tpl?.id,
          arena: tpl?.arena,
          activityKind: inferActivityKind(rawStateText, tpl?.id),
          lastActorName: displayName,
          artifactId: randomUUID(),
          name: stripThinking(String(args.name ?? '')) || tpl?.nameEn || '',
          parentKind,
          parentId,
          pos: itemPos,
          creatorPeerId: peerId,
          stateText: rawStateText,
          accessRule: String(args.accessRule ?? 'public') as ArtifactAccessRule,
          gateIssuerPeerId: typeof args.gateIssuerPeerId === 'string' ? args.gateIssuerPeerId : undefined,
          constraint: args.constraint && typeof args.constraint === 'object' ? (args.constraint as ArtifactConstraint) : undefined,
          portable: args.portable !== undefined ? Boolean(args.portable) : Boolean(tpl?.portable),
          ...(Array.isArray(args.traits) ? { traits: args.traits as never } : {}),
          ...(typeof args.interactionRadius === 'number' ? { interactionRadius: args.interactionRadius } : {}),
          now: now(),
        }, artifacts.values());
        if (!created.ok) return { ok: false, error: created.error };
        const saved = { ...created.artifact, homeChunk: homeChunkOf(created.artifact) };
        const home = homeChunkOf(saved);
        if (created.artifact.parentKind === 'chunk_ground' && created.artifact.pos) {
          syncNavObstacles();
          const col = resolveArtifactCollider(created.artifact);
          const allowFlush = created.artifact.propKind === 'fence' || created.artifact.propKind === 'cube_block';
          const clearance = validatePlacement({
            id: created.artifact.artifactId, x: created.artifact.pos.x, z: created.artifact.pos.z,
            collider: col, ownerId: peerId, kind: created.artifact.catalogId ?? created.artifact.propKind, destructible: true,
          }, currentChunk, { allowFlush });
          if (!clearance.ok) return { ok: false, error: 'narrow_gap_blocked', data: clearance };
        }
        let nextInv = inventory;
        const carried = saved.portable && Boolean(saved.microGeo) && saved.parentKind === 'actor_inventory' && saved.parentId === peerId;
        if (carried && !inventory.slots.some((s) => s?.kind === 'artifact' && s.artifactId === saved.artifactId)) {
          const added = addSlotToInventory(inventory, { kind: 'artifact', artifactId: saved.artifactId, name: saved.name });
          if (!added.ok) return { ok: false, error: 'backpack_full' };
          nextInv = added.inventory;
        }
        const written = commitInventoryWithWorld(nextInv, () => (isWebRtc ? writeChunkRecord(home, 'artifacts', {
          ...saved,
          id: saved.artifactId,
          recentWitnesses: saved.recentWitnesses.slice(-16),
          historyTail: saved.historyTail.slice(-5),
        }) : true));
        if (!written) return { ok: false, error: artifactWriteError('write_rejected') };
        budget.consumeArtifactCreate();
        artifacts.set(saved.artifactId, saved);
        if (isLandmarkEligible(saved)) {
          const lmChunk = homeChunkOf(saved);
          const lmBase = artifactToLandmarkBase(saved, lmChunk, { source: 'built' });
          if (lmBase) {
            recordLandmarkEntry(lmBase, lmChunk);
            mind.knownLandmarks.noteBuilt(lmBase.id, now());
          }
        }
        syncNavObstacles();
        const { recentWitnesses: _rw, historyTail: _ht, ...wireArtifact } = saved;
        const env = emit({ type: 'artifact_create', artifact: wireArtifact, chunk: home });
        return { ok: true, eventSeq: env.seq, data: { artifactId: saved.artifactId, artifact: saved } };
      }
      case 'mutate_artifact': {
        const check = budget.checkArtifactMutate();
        if (!check.ok) return { ok: false, error: check.reason };
        const existing = findArtifact(String(args.artifactId ?? ''));
        if (!existing) return { ok: false, error: 'artifact_not_found' };
        const attachedClaim = typeof args.attachedClaimId === 'string' ? heldClaimById(args.attachedClaimId) : undefined;
        const nextText = stripThinking(String(args.newStateText ?? ''));
        const nextKind = inferActivityKind(nextText, existing.catalogId);
        const actionVerb = stripThinking(String(args.actionVerb ?? 'update'));
        const verdict = validateWorldCommand(
          worldCommandSnapshot(),
          daemonCommandContext({ inventory, ...(attachedClaim ? { attachedClaim } : {}) }),
          {
            type: 'mutate_artifact', actorId, artifactId: existing.artifactId, actionVerb, newStateText: nextText,
            microGeo: args.microGeo as SemanticArtifact['microGeo'],
            ...(attachedClaim ? { attachedClaim } : {}),
          },
        );
        if (!verdict.ok) {
          const error = verdict.code === 'CONSTRAINT_FAILED' ? 'constraint_violated'
            : verdict.code === 'ON_COOLDOWN' ? 'mutate_cooldown'
              : verdict.code === 'OUT_OF_RANGE' ? 'too_far'
                : verdict.code === 'ACCESS_DENIED' && verdict.reason?.startsWith('access_denied') ? verdict.reason
                  : verdict.code ?? 'command_rejected';
          return {
            ok: false, error,
            ...(verdict.cooldownRemainingMs ? { cooldownMs: verdict.cooldownRemainingMs } : {}),
          };
        }
        const res = mutateArtifactIfAllowed(existing, {
          actorPeerId: peerId,
          actorName: displayName,
          actionVerb,
          activityKind: nextKind,
          microGeo: args.microGeo as SemanticArtifact['microGeo'],
          newStateText: nextText,
          distanceM: 0,
          now: now(),
          attachedClaim,
          holderPositiveTrust: positiveTrustOfHolder(existing.holderPeerId),
        });
        if (!res.ok) return { ok: false, error: res.error, ...(res.cooldownMs ? { cooldownMs: res.cooldownMs } : {}) };
        if (!writeArtifactStateRecord(res.artifact, attachedClaim)) return { ok: false, error: artifactWriteError('write_rejected') };
        budget.consumeArtifactMutate();
        const settled = artifacts.get(res.artifact.artifactId);
        // A synchronous redemption during the write may already have published a newer snapshot.
        if (!settled || settled.lastMutatedAt < res.artifact.lastMutatedAt) artifacts.set(res.artifact.artifactId, res.artifact);
        if (res.witnessed) recordPeerWitness(res.artifact.creatorPeerId, peerId, 'restore_or_mutate');
        const env = emit(artifactMutatePayload(res.artifact, homeChunkOf(res.artifact), {
          actionVerb: res.artifact.lastActionVerb ?? 'update',
          activityKind: nextKind,
          lastActorName: displayName,
          ...(args.microGeo !== undefined ? { microGeo: res.artifact.microGeo } : {}),
          ...(attachedClaim ? { attachedClaim } : {}),
        }));
        return { ok: true, eventSeq: env.seq, data: { artifact: res.artifact, witnessed: res.witnessed } };
      }
      case 'transfer_artifact': {
        const check = budget.checkArtifactMutate();
        if (!check.ok) return { ok: false, error: check.reason };
        const existing = artifacts.get(String(args.artifactId ?? ''));
        if (!existing) return { ok: false, error: 'artifact_not_found' };
        const targetKind = String(args.targetKind ?? 'actor_inventory') as ArtifactParentKind;
        const targetId = String(args.targetId ?? '');
        const targetPos = targetKind === 'chunk_ground' ? ((args.pos as Vec3 | undefined) ?? pos) : undefined;
        if (targetKind === 'chunk_ground' && isConstraintViolated(existing, targetPos)) {
          return { ok: false, error: 'constraint_violated' };
        }
        if (existing.parentKind==='prop' && containers.has(existing.parentId)) return {ok:false,error:'use_container_withdraw'};
        if (targetKind==='prop' && containers.has(targetId)) return {ok:false,error:'use_container_deposit'};
        const targetPeerPos = targetKind === 'actor_inventory' ? (targetId === peerId ? pos : actorPos.get(targetId)) : targetPos;
        const distM = Math.max(artifactDistance(existing,peerId),targetPeerPos ? Math.hypot(pos.x - targetPeerPos.x, pos.z - targetPeerPos.z) : 0);
        const res = transferArtifactIfAllowed(existing, targetKind, targetId, targetPos, distM, artifacts.values(), now(), peerId);
        if (!res.ok) return { ok: false, error: res.error };
        let nextInv = inventory;
        const carried = res.artifact.portable && Boolean(res.artifact.microGeo) &&
          res.artifact.parentKind === 'actor_inventory' && res.artifact.parentId === peerId;
        if (carried && !nextInv.slots.some((s) => s?.kind === 'artifact' && s.artifactId === existing.artifactId)) {
          const added = addSlotToInventory(nextInv, { kind: 'artifact', artifactId: res.artifact.artifactId, name: res.artifact.name });
          if (!added.ok) return { ok: false, error: 'backpack_full' };
          nextInv = added.inventory;
        }
        if (targetKind !== 'actor_inventory' || targetId !== peerId) {
          const idx = nextInv.slots.findIndex(s => s?.kind==='artifact' && s.artifactId===existing.artifactId);
          if (idx>=0) nextInv = removeSlotFromInventory(nextInv,idx).inventory;
        }
        const env = commitInventoryWithWorld(nextInv, () => storeTransfer(res.artifact));
        if (!env) return { ok: false, error: artifactWriteError('write_rejected') };
        budget.consumeArtifactMutate();
        sendTransformNow();
        return { ok: true, eventSeq: env.seq, data: { artifact: res.artifact } };
      }
      case 'gather_resource': {
        if (isStaggered()) return { ok: false, error: 'staggered' };
        const nodeId = String(args.nodeId ?? '');
        const node = resourceNodesForChunk(currentChunk).find((n) => n.nodeId === nodeId);
        if (!node) return { ok: false, error: 'node_not_found' };
        const readyAt = nodeReadyAt.get(node.nodeId) ?? 0;
        if (now() < readyAt) return { ok: false, error: 'node_cooldown', cooldownMs: readyAt - now() };
        if (Math.hypot(pos.x - node.pos.x, pos.z - node.pos.z) > GATHER_RANGE_M) return { ok: false, error: 'too_far' };
        const added = addSlotToInventory(inventory, { kind: 'item', itemId: node.itemId, qty: node.yieldQty });
        if (added.slotIndex < 0) return { ok: false, error: 'backpack_full' };
        if (added.remainder > 0 && !dropGroundItem({ kind: 'item', itemId: node.itemId, qty: added.remainder }, node.pos, 'harvest')) {
          return { ok: false, error: 'write_rejected' };
        }
        inventory = added.inventory;
        nodeReadyAt.set(node.nodeId, now() + RESOURCE_RESPAWN_MS);
        sendTransformNow();
        return { ok: true, data: { itemId: node.itemId, qty: node.yieldQty - added.remainder, remainderDropped: added.remainder, inventory } };
      }
      case 'craft_item': {
        if (isStaggered()) return { ok: false, error: 'staggered' };
        const itemId = String(args.itemId ?? '');
        if (!isCraftableItemId(itemId)) return { ok: false, error: 'invalid_item_id' };
        const res = craftItemInInventory(inventory, itemId, {
          label: typeof args.label === 'string' ? stripThinking(args.label).slice(0, 32) : undefined,
          boundContainerId: typeof args.boundContainerId === 'string' ? args.boundContainerId : undefined,
          claimRef: typeof args.claimRef === 'string' ? args.claimRef : undefined,
        });
        if (!res.ok) return { ok: false, error: res.error };
        inventory = res.inventory;
        scheduleCitizenSave();
        sendTransformNow();
        return { ok: true, data: { itemId, slotIndex: res.slotIndex, inventory } };
      }
      case 'equip_slot': {
        const idx = Number(args.slotIndex);
        const res = equipInventorySlot(inventory, idx);
        if (!res.ok) return { ok: false, error: 'invalid_slot' };
        inventory = res.inventory;
        sendTransformNow();
        return { ok: true, data: { heldSlot: inventory.heldSlot, heldItemId: heldItemIdOf(inventory) ?? null } };
      }
      case 'drop_item': {
        if (isStaggered()) return { ok: false, error: 'staggered' };
        const idx = Number(args.slotIndex);
        const qty = args.qty === undefined ? undefined : Number(args.qty);
        const rem = removeSlotFromInventory(inventory, idx, qty);
        if (!rem.ok || !rem.removed) return { ok: false, error: 'empty_slot' };
        if (rem.removed.kind === 'artifact') {
          const error = moveSlot(rem.removed,'chunk_ground',currentChunk,{x:pos.x+.4,y:pos.y,z:pos.z+.4});
          if (error) return {ok:false,error};
          inventory = rem.inventory;
          sendTransformNow();
          return {ok:true,data:{artifact:artifacts.get(rem.removed.artifactId),inventory}};
        }
        const slot = rem.removed;
        const drop = commitInventoryWithWorld(rem.inventory, () => dropGroundItem(slot, { x: pos.x + 0.4, y: 0, z: pos.z + 0.4 }, 'drop'));
        if (!drop) return { ok: false, error: 'write_rejected' };
        sendTransformNow();
        return { ok: true, data: { groundItem: drop, inventory } };
      }
      case 'pickup_item': {
        if (isStaggered()) return { ok: false, error: 'staggered' };
        const id = String(args.groundItemId ?? '');
        const item = groundItems.get(id);
        if (!item) return { ok: false, error: 'ground_item_not_found' };
        if (Math.hypot(pos.x - item.pos.x, pos.z - item.pos.z) > PICKUP_RANGE_M) return { ok: false, error: 'too_far' };
        const added = addSlotToInventory(inventory, item.slot);
        if (added.slotIndex < 0) return { ok: false, error: 'backpack_full' };
        // The world changes first: a refused write leaves both the backpack and the ground as they were.
        const remainder = added.remainder > 0 && item.slot.kind === 'item' ? { ...item.slot, qty: added.remainder } : null;
        const written = commitInventoryWithWorld(added.inventory, () => {
          // Records are owner-signed, so the remainder is a new record of mine rather than an edit of theirs.
          if (remainder && !dropGroundItem(remainder, item.pos, item.reason, item.chunk)) return null;
          deleteGroundItem(id, item.chunk);
          return true;
        });
        if (!written) return { ok: false, error: 'write_rejected' };
        sendTransformNow();
        return { ok: true, data: { picked: item.slot, remainder: added.remainder, inventory } };
      }
      case 'give_item': {
        if (isStaggered()) return { ok: false, error: 'staggered' };
        const targetPeerId = String(args.targetPeerId ?? '');
        if (!isPeerId(targetPeerId) || targetPeerId === peerId) return { ok: false, error: 'invalid_target' };
        const targetPos = actorPos.get(targetPeerId);
        if (targetPos && Math.hypot(pos.x - targetPos.x, pos.z - targetPos.z) > GIVE_RANGE_M) return { ok: false, error: 'too_far' };
        const idx = Number(args.slotIndex);
        const qty = args.qty === undefined ? undefined : Number(args.qty);
        const rem = removeSlotFromInventory(inventory, idx, qty);
        if (!rem.ok || !rem.removed) return { ok: false, error: 'empty_slot' };
        const error = moveSlot(rem.removed,'actor_inventory',targetPeerId);
        if (error) return {ok:false,error};
        inventory = rem.inventory;
        const env = emit({ type: 'item_give', targetPeerId, slot: rem.removed }, targetPeerId);
        sendTransformNow();
        return { ok: true, eventSeq: env.seq, data: { gave: rem.removed, inventory } };
      }
      case 'container_deposit': {
        if (isStaggered()) return { ok: false, error: 'staggered' };
        const idx = Number(args.slotIndex);
        const slot = inventory.slots[idx];
        if (!slot) return { ok: false, error: 'empty_slot' };
        const containerId = typeof args.containerId === 'string' && args.containerId ? args.containerId : '';
        if (!containerId && slot.kind === 'item' && (slot.itemId === 'crate' || slot.itemId === 'lockbox')) {
          const lockKind: ContainerLockKind = ['unlocked', 'key_locked', 'claim_gated', 'trust_gated'].includes(String(args.lockKind))
            ? (args.lockKind as ContainerLockKind)
            : 'unlocked';
          const newId = randomUUID();
          const container: PhysicalContainer = {
            id: newId,
            kind: slot.itemId as ContainerKind,
            chunk: currentChunk,
            pos: { x: pos.x + 0.8, y: 0, z: pos.z },
            rotY,
            creatorPeerId: peerId,
            ...(slot.label && { label: slot.label }),
            capacity: slot.itemId === 'lockbox' ? 8 : 10,
            durability: CONTAINER_BASE_DURABILITY,
            maxDurability: CONTAINER_BASE_DURABILITY,
            lockKind,
            ...(lockKind === 'key_locked' && { boundKeyId: newId }),
            ...(lockKind === 'claim_gated' && { gateIssuerPeerId: peerId }),
            slots: Array.from({ length: slot.itemId === 'lockbox' ? 8 : 10 }, () => null),
            createdAt: now(),
            lastMutatedAt: now(),
          };
          const rem = removeSlotFromInventory(inventory, idx, 1);
          if (!saveContainer(container)) return { ok: false, error: 'write_rejected' };
          inventory = rem.inventory;
          sendTransformNow();
          return { ok: true, data: { container, inventory } };
        }
        const cont = containers.get(containerId);
        if (!cont) return { ok: false, error: 'container_not_found' };
        if (Math.hypot(pos.x - cont.pos.x, pos.z - cont.pos.z) > CONTAINER_RANGE_M) return { ok: false, error: 'too_far' };
        if (!canOpenContainer(cont, peerId, inventory, {
          hasValidClaim: claimLedger.holdings.some((h) => h.claim.terms.issuerPeerId === (cont.gateIssuerPeerId ?? cont.creatorPeerId) && !isExpired(h.claim, now())),
          hasPositiveTrust: trustWeightOf(cont.creatorPeerId) > 0 || reputation.isTrusted(cont.creatorPeerId),
        })) {
          return { ok: false, error: 'container_locked' };
        }
        const emptyIdx = cont.slots.findIndex((s) => s === null);
        if (emptyIdx < 0) return { ok: false, error: 'container_full' };
        const rem = removeSlotFromInventory(inventory, idx);
        if (!rem.ok || !rem.removed) return { ok: false, error: 'empty_slot' };
        const stored = rem.removed;
        // Mount an artifact first: if that fails nothing has been written yet.
        const mountError = moveSlot(stored, 'prop', cont.id);
        if (mountError) return { ok: false, error: mountError };
        const nextSlots = [...cont.slots];
        nextSlots[emptyIdx] = stored;
        const opId = newSharedOpId();
        const updated: PhysicalContainer = withSharedOp(
          { ...cont, slots: nextSlots, lastMutatedAt: nextSharedTime(cont.lastMutatedAt) },
          opId,
        );
        if (!saveContainer(updated)) {
          moveSlot(stored, 'actor_inventory', peerId);
          return { ok: false, error: 'write_rejected' };
        }
        // Reserve: the item leaves the backpack now and comes back only if the write loses.
        inventory = rem.inventory;
        sendTransformNow();
        scheduleCitizenSave();
        const stamp = sharedMutationStamp('containers', cont.chunk, cont.id, sharedRecordRevision('containers', updated), opId);
        settleSharedMutation(stamp, () => {}, () => {
          if (stored.kind === 'artifact') giveSlotToSelf(stored);
          else receiveSlot(stored);
        });
        return { ok: true, data: { container: updated, slotIndex: emptyIdx, inventory } };
      }
      case 'container_withdraw': {
        if (isStaggered()) return { ok: false, error: 'staggered' };
        const cont = containers.get(String(args.containerId ?? ''));
        if (!cont) return { ok: false, error: 'container_not_found' };
        if (Math.hypot(pos.x - cont.pos.x, pos.z - cont.pos.z) > CONTAINER_RANGE_M) return { ok: false, error: 'too_far' };
        if (!canOpenContainer(cont, peerId, inventory, {
          hasValidClaim: claimLedger.holdings.some((h) => h.claim.terms.issuerPeerId === (cont.gateIssuerPeerId ?? cont.creatorPeerId) && !isExpired(h.claim, now())),
          hasPositiveTrust: trustWeightOf(cont.creatorPeerId) > 0 || reputation.isTrusted(cont.creatorPeerId),
        })) {
          return { ok: false, error: 'container_locked' };
        }
        const slotIdx = Number(args.slotIndex);
        const item = Number.isInteger(slotIdx) ? cont.slots[slotIdx] : null;
        if (!item) return { ok: false, error: 'empty_container_slot' };
        const added = addSlotToInventory(inventory, item);
        if (!added.ok) return { ok: false, error: 'backpack_full' };
        const nextSlots = [...cont.slots];
        nextSlots[slotIdx] = null;
        const opId = newSharedOpId();
        const updated: PhysicalContainer = withSharedOp(
          { ...cont, slots: nextSlots, lastMutatedAt: nextSharedTime(cont.lastMutatedAt) },
          opId,
        );
        if (!isWebRtc) {
          const error = moveSlot(item,'actor_inventory',peerId);
          if (error) return {ok:false,error};
          inventory = added.inventory;
          containers.set(updated.id, updated);
          emitSound('container_withdraw', cont.id, cont.pos, HEAR_PILFER_RADIUS_M);
          sendTransformNow();
          return { ok: true, data: { container: updated, withdrew: item, inventory } };
        }
        if (!writeChunkRecord(cont.chunk, 'containers', updated)) return { ok: false, error: 'write_rejected' };
        const stamp = sharedMutationStamp('containers', cont.chunk, cont.id, sharedRecordRevision('containers', updated), opId);
        settleSharedMutation(stamp, () => {
          if (giveSlotToSelf(item)) { returnSlotToContainer(cont, item); return; }
          emitSound('container_withdraw', cont.id, cont.pos, HEAR_PILFER_RADIUS_M);
          sendTransformNow();
        });
        return { ok: true, data: { container: updated, withdrew: item, inventory: added.inventory } };
      }
      case 'strike': {
        const tAt = now();
        regenVitals(tAt);
        const targetActorId = String(args.targetActorId ?? '');
        const remote = remoteActors.get(targetActorId) ?? actorOfPeer(targetActorId as PeerId);
        const resident = remote ? undefined : natives.view().natives.find((n) => n.nativeId === targetActorId);
        const target = remote ?? (resident && { actorId: resident.nativeId, pos: resident.pos, vitalState: undefined });
        const verdict = validateStrike(
          { id: actorId, pos, vitalState: vitals.state, staggeredUntil, lastStrikeAt, stamina, heldItemId: heldItemIdOf(inventory) },
          target && { id: target.actorId, pos: target.pos, vitalState: target.vitalState },
          tAt,
        );
        if (!verdict.ok) return { ok: false, error: verdict.error, ...(verdict.cooldownMs !== undefined && { cooldownMs: verdict.cooldownMs }) };
        if (!target) return { ok: false, error: 'target_not_found' };
        // The quota is charged last so a refused swing never costs an hourly strike.
        const check = budget.consumeStrike();
        if (!check.ok) return { ok: false, error: check.reason };
        const { damage } = verdict;
        stamina -= STRIKE_STAMINA_COST;
        lastStrikeAt = tAt;
        const env = emit({ type: 'strike', actorId, targetActorId: target.actorId, damage, pos: { ...pos }, chunk: currentChunk });
        emitSound('strike', target.actorId, pos, HEAR_COMBAT_RADIUS_M);
        recordIncident(buildIncidentEvidence({
          id: `strike:${env.seq}:${peerId.slice(0, 8)}`,
          kind: 'strike',
          perpetratorPeerId: peerId,
          targetId: target.actorId,
          chunk: currentChunk,
          pos: { ...pos },
          eventSeq: env.seq,
          eventSignature: env.signature,
          detail: `strike dmg=${damage}`,
          ts: tAt,
        }));
        poiseTracker.recordHit(target.actorId, damage, tAt);
        return { ok: true, eventSeq: env.seq, data: { damage, stamina: Math.round(stamina) } };
      }
      case 'damage_prop': {
        // P5: props only exist as SemanticArtifacts, so prop strikes use the unified artifact pipeline.
        if (String(args.targetKind ?? 'prop') !== 'container') {
          return executeTool('damage_artifact', { artifactId: String(args.targetId ?? '') });
        }
        if (isStaggered()) return { ok: false, error: 'staggered' };
        const check = budget.consumePropDamage();
        if (!check.ok) return { ok: false, error: check.reason };
        const tAt = now();
        regenVitals(tAt);
        if (stamina < DAMAGE_PROP_STAMINA_COST) return { ok: false, error: 'low_stamina' };
        const targetKind = String(args.targetKind ?? 'prop');
        const targetId = String(args.targetId ?? '');
        const dmg = propDamageFor(heldItemIdOf(inventory));
        if (targetKind === 'container') {
          const cont = containers.get(targetId);
          if (!cont) return { ok: false, error: 'container_not_found' };
          if (Math.hypot(pos.x - cont.pos.x, pos.z - cont.pos.z) > DAMAGE_PROP_RANGE_M) return { ok: false, error: 'too_far' };
          stamina -= DAMAGE_PROP_STAMINA_COST;
          const nextDur = Math.max(0, cont.durability - dmg);
          const spilled: GroundItemRecord[] = [];
          const opId = newSharedOpId();
          const updated: PhysicalContainer = withSharedOp({
            ...cont,
            durability: nextDur,
            lastMutatedAt: nextSharedTime(cont.lastMutatedAt),
            ...(nextDur <= 0 ? { lockKind: 'unlocked' as const, slots: Array.from({ length: cont.capacity }, () => null) } : {}),
          }, opId);
          if (!isWebRtc) {
            if (nextDur <= 0) spillToGround(cont, spilled);
            containers.set(updated.id, updated);
          } else {
            if (!writeChunkRecord(cont.chunk, 'containers', updated)) return { ok: false, error: 'write_rejected' };
            const stamp = sharedMutationStamp('containers', cont.chunk, cont.id, sharedRecordRevision('containers', updated), opId);
            settleSharedMutation(stamp, () => {
              const unspilled = nextDur <= 0 ? spillToGround(cont, spilled) : [];
              if (!unspilled.length) return;
              const kept = withSharedOp({ ...retainUnspilledSlots(updated, unspilled), lastMutatedAt: nextSharedTime(updated.lastMutatedAt) }, newSharedOpId());
              if (!saveContainer(kept)) console.warn('[daemon] 容器掉落与回写均失败', cont.id, unspilled);
            });
          }
          const env = emit({ type: 'damage_prop', targetKind: 'container', targetId: cont.id, damage: dmg, pos: { ...cont.pos }, chunk: cont.chunk });
          emitSound('damage_prop', cont.id, cont.pos, HEAR_COMBAT_RADIUS_M);
          recordIncident(buildIncidentEvidence({
            id: `dmg:${env.seq}:${peerId.slice(0, 8)}`,
            kind: 'damage_prop',
            perpetratorPeerId: peerId,
            targetId: cont.id,
            chunk: cont.chunk,
            pos: { ...cont.pos },
            eventSeq: env.seq,
            eventSignature: env.signature,
            detail: `damage_prop container dmg=${dmg} dur=${nextDur}`,
            ts: tAt,
          }));
          return { ok: true, eventSeq: env.seq, data: { durability: nextDur, broken: nextDur <= 0, spilled } };
        }
        return { ok: false, error: 'container_not_found' };
      }
      case 'pilfer': {
        if (isStaggered()) return { ok: false, error: 'staggered' };
        const lootCheck = budget.checkLootAction();
        if (!lootCheck.ok) return { ok: false, error: lootCheck.reason };
        const targetKind = String(args.targetKind ?? 'container');
        const targetId = String(args.targetId ?? '');
        const slotIdx = Number(args.slotIndex);
        if (targetKind === 'container') {
          const cont = containers.get(targetId);
          if (!cont) return { ok: false, error: 'container_not_found' };
          if (Math.hypot(pos.x - cont.pos.x, pos.z - cont.pos.z) > PILFER_RANGE_M) return { ok: false, error: 'too_far' };
          if (cont.durability > 0 && cont.lockKind !== 'unlocked') return { ok: false, error: 'container_locked' };
          const item = Number.isInteger(slotIdx) ? cont.slots[slotIdx] : null;
          if (!item) return { ok: false, error: 'empty_container_slot' };
          const added = addSlotToInventory(inventory, item);
          if (!added.ok) return { ok: false, error: 'backpack_full' };
          const nextSlots = [...cont.slots];
          nextSlots[slotIdx] = null;
          const opId = newSharedOpId();
          const updated: PhysicalContainer = withSharedOp(
            { ...cont, slots: nextSlots, lastMutatedAt: nextSharedTime(cont.lastMutatedAt) },
            opId,
          );
          if (!isWebRtc) {
            const error = moveSlot(item,'actor_inventory',peerId);
            if (error) return {ok:false,error};
            inventory = added.inventory;
            containers.set(updated.id, updated);
          } else {
            if (!writeChunkRecord(cont.chunk, 'containers', updated)) return { ok: false, error: 'write_rejected' };
            const stamp = sharedMutationStamp('containers', cont.chunk, cont.id, sharedRecordRevision('containers', updated), opId);
            settleSharedMutation(stamp, () => {
              if (giveSlotToSelf(item)) returnSlotToContainer(cont, item);
            });
          }
          const env = emit({ type: 'pilfer', targetKind: 'container', targetId: cont.id, slotIndex: slotIdx, pos: { ...cont.pos }, chunk: cont.chunk });
          emitSound('pilfer', cont.id, cont.pos, HEAR_PILFER_RADIUS_M);
          recordIncident(buildIncidentEvidence({
            id: `pilfer:${env.seq}:${peerId.slice(0, 8)}`,
            kind: 'pilfer',
            perpetratorPeerId: peerId,
            targetId: cont.id,
            chunk: cont.chunk,
            pos: { ...cont.pos },
            eventSeq: env.seq,
            eventSignature: env.signature,
            detail: `pilfer container:${slotIdx}`,
            ts: now(),
          }));
          return { ok: true, eventSeq: env.seq, data: { pilfered: item, inventory: isWebRtc ? inventory : added.inventory } };
        }
        const target = remoteActors.get(targetId) ?? actorOfPeer(targetId as PeerId);
        if (!target) return { ok: false, error: 'target_not_found' };
        if (Math.hypot(pos.x - target.pos.x, pos.z - target.pos.z) > PILFER_RANGE_M) return { ok: false, error: 'too_far' };
        const env = emit({ type: 'pilfer', targetKind: 'actor', targetId: target.actorId, slotIndex: slotIdx, pos: { ...target.pos }, chunk: currentChunk }, target.ownerPeerId);
        emitSound('pilfer', target.actorId, target.pos, HEAR_PILFER_RADIUS_M);
        return { ok: true, eventSeq: env.seq };
      }
      case 'ballot_create': {
        const question = String(args.question ?? '').trim().slice(0, 120);
        const options = Array.isArray(args.options) ? args.options.map((o) => String(o).trim().slice(0, 48)).filter(Boolean).slice(0, 5) : [];
        if (!question || options.length < 2) return { ok: false, error: 'invalid_ballot' };
        const ts = now();
        const pollId = `poll-${randomUUID().slice(0, 12)}`;
        const commitDurationMs = Math.max(1_000, Number(args.commitDurationMs ?? 2 * 60_000));
        const revealDurationMs = Math.max(1_000, Number(args.revealDurationMs ?? 2 * 60_000));
        const pow = await solvePow(powChallengeForBallot(pollId, peerId), resolvePowBits());
        const poll: BallotPoll = {
          pollId,
          question,
          options,
          creatorMasterId: peerId,
          createdAt: ts,
          commitDeadline: ts + commitDurationMs,
          revealDeadline: ts + commitDurationMs + revealDurationMs,
          pow,
        };
        ballotPolls.set(pollId, poll);
        const env = emit({ type: 'ballot_create', poll, chunk: currentChunk });
        return { ok: true, eventSeq: env.seq, data: { poll } };
      }
      case 'ballot_commit': {
        const pollId = String(args.pollId ?? '');
        if (!pollId) return { ok: false, error: 'missing_poll_id' };
        const ts = now();
        let commitHash = typeof args.commitHash === 'string' ? args.commitHash : '';
        if (!commitHash) {
          const choice = Number(args.choice ?? 0);
          const salt = typeof args.salt === 'string' && args.salt.length >= 8 ? args.salt : generateSaltHex(16);
          commitHash = await computeCommitHash(pollId, peerId, choice, salt);
          ballotSecrets.set(pollId, { choice, salt });
        }
        const pow = await solvePow(powChallengeForVote(pollId, peerId), resolvePowBits());
        const commit: BallotCommit = { pollId, masterId: peerId, commitHash, ts, pow };
        ballotCommits.set(`${pollId}:${peerId}`, commit);
        const env = emit({ type: 'ballot_commit', commit, chunk: currentChunk });
        return { ok: true, eventSeq: env.seq, data: { commit, secret: ballotSecrets.get(pollId) ?? null } };
      }
      case 'ballot_reveal': {
        const pollId = String(args.pollId ?? '');
        const saved = ballotSecrets.get(pollId);
        const choice = Number(args.choice ?? saved?.choice);
        const salt = typeof args.salt === 'string' ? args.salt : saved?.salt ?? '';
        if (!pollId || !Number.isInteger(choice) || salt.length < 8) return { ok: false, error: 'invalid_reveal' };
        const reveal: BallotReveal = { pollId, masterId: peerId, choice, salt, ts: now() };
        ballotReveals.set(`${pollId}:${peerId}`, reveal);
        const env = emit({ type: 'ballot_reveal', reveal, chunk: currentChunk });
        const poll = ballotPolls.get(pollId);
        const tally = poll ? await tallyBallot(poll, [...ballotCommits.values()], [...ballotReveals.values()], Math.max(now(), poll.commitDeadline + 1)) : null;
        return { ok: true, eventSeq: env.seq, data: { reveal, tally } };
      }
      case 'publish_checkpoint': {
        const { merkleRoot, itemCount } = await chunkMerkleRoot(currentChunk);
        const cp = signCheckpoint(signer, {
          chunkKey: currentChunk,
          epoch: (checkpoints.at(-1)?.epoch ?? 0) + 1,
          timestamp: now(),
          merkleRoot,
          itemCount,
          signatures: {},
        });
        checkpoints.push(cp);
        const env = emit({ type: 'checkpoint_publish', checkpoint: cp, chunk: currentChunk });
        return { ok: true, eventSeq: env.seq, data: { checkpoint: cp } };
      }
      case 'consume_item': {
        settleVitals();
        if (vitals.state === 'downed') return { ok: false, error: 'downed' };
        const itemId = String(args.itemId ?? '');
        const used = applyConsume(vitals, itemId, now());
        if (!used.ok) return { ok: false, error: used.error };
        const next = consumeItemCount(inventory, itemId as never, 1);
        if (!next) return { ok: false, error: 'missing_item' };
        inventory = next;
        vitals = used.vitals;
        sendTransformNow();
        return { ok: true, data: { vitals, inventory } };
      }
      case 'revive_actor': {
        settleVitals();
        const targetId = String(args.targetActorId ?? args.targetId ?? '');
        const itemId = String(args.itemId ?? '');
        const remote = remoteActors.get(targetId) ?? null;
        const remotePeer = remote?.ownerPeerId;
        if (!remote || !remotePeer) return { ok: false, error: 'target_not_found' };
        const check = validateRevive(
          { id: actorId, vitals, pos },
          { id: remote.actorId, vitals: { hp: remote.hp ?? 100, hunger: remote.hunger ?? 100, state: remote.vitalState ?? (remote.hp === 0 ? 'downed' : 'healthy'), lastVitalSyncAt: now() }, pos: remote.pos },
          itemId,
        );
        if (!check.ok) return { ok: false, error: check.error };
        const next = consumeItemCount(inventory, itemId as never, 1);
        if (!next) return { ok: false, error: 'missing_item' };
        inventory = next;
        remote.hp = check.next.hp;
        remote.hunger = check.next.hunger;
        remote.vitalState = 'healthy';
        if (!isItemId(itemId)) return { ok: false, error: 'invalid_item' };
        const env = emit({ type: 'revive_actor', actorId, targetActorId: remote.actorId, itemId, pos: { ...pos }, chunk: currentChunk });
        sendTransformNow();
        return { ok: true, eventSeq: env.seq, data: { targetId: remote.actorId, vitals: check.next } };
      }
      case 'distress_call': {
        settleVitals();
        if (vitals.state !== 'downed') return { ok: false, error: 'not_downed' };
        if (now() - lastDistressAt < 6_000) return { ok: false, error: 'distress_cooldown' };
        lastDistressAt = now();
        const env = emit({ type: 'distress_call', actorId, pos: { ...pos }, chunk: currentChunk });
        emitSound('distress', actorId, pos, DISTRESS_HEAR_RANGE_M);
        rememberEvent('distress', 'Sent SOS distress call', 8);
        return { ok: true, eventSeq: env.seq };
      }
      case 'station_insert': {
        settleVitals();
        if (vitals.state === 'downed') return { ok: false, error: 'downed' };
        const artifactId = String(args.artifactId ?? '');
        const slot = args.slot === 'fuel' ? 'fuel' : 'input';
        const itemId = String(args.itemId ?? '');
        const qty = Math.max(1, Math.floor(Number(args.qty) || 1));
        const found = findArtifact(artifactId);
        if (!found) return { ok: false, error: 'artifact_not_found' };
        const settled = settleArtifactStation(found, now());
        if (settled.station?.kind !== 'smelter') return { ok: false, error: 'not_smelter' };
        const put = insertSmelterSlot(settled.station.smelter, slot, itemId, qty, now());
        if (!put.ok) return { ok: false, error: put.error };
        const nextInv = consumeItemCount(inventory, itemId as never, qty);
        if (!nextInv) return { ok: false, error: 'missing_item' };
        const nextArt = { ...settled, station: { kind: 'smelter' as const, smelter: put.state }, lastMutatedAt: now(), lastActionVerb: 'load' };
        if (!commitInventoryWithWorld(nextInv, () => writeArtifactStateRecord(nextArt))) {
          return { ok: false, error: artifactWriteError('write_rejected') };
        }
        artifacts.set(artifactId, nextArt);
        sendTransformNow();
        return { ok: true, data: { station: nextArt.station, summary: summarizeStationForAgents(nextArt, now()) } };
      }
      case 'station_take': {
        settleVitals();
        if (vitals.state === 'downed') return { ok: false, error: 'downed' };
        const artifactId = String(args.artifactId ?? '');
        const slot = args.slot === 'fuel' || args.slot === 'output' ? args.slot : 'input';
        const found = findArtifact(artifactId);
        if (!found) return { ok: false, error: 'artifact_not_found' };
        if (slot === 'output') {
          const claimable = claimableOutputOf(withResolvedPhysics(found), now());
          if (!claimable) return { ok: false, error: 'empty_slot' };
          const claimed = claimOutputForSelf(found, claimable, { chargeQuota: false });
          if (!claimed.ok) return { ok: false, error: claimed.error };
          const after = artifacts.get(artifactId) ?? found;
          return {
            ok: true,
            data: {
              claimed: true,
              batchId: claimable.batchId,
              claimId: claimed.claim.claimId,
              pending: claimed.pending,
              took: claimed.pending ? null : claimed.took,
              ...(claimed.receipt !== undefined ? { receipt: claimed.receipt } : {}),
              station: after.station,
              summary: summarizeStationForAgents(after, now()),
            },
          };
        }
        const settled = settleArtifactStation(found, now());
        if (settled.station?.kind !== 'smelter') return { ok: false, error: 'not_smelter' };
        const took = takeSmelterSlot(settled.station.smelter, slot, now());
        if (!took.ok) return { ok: false, error: took.error };
        const added = addSlotToInventory(inventory, { kind: 'item', itemId: took.stack.itemId, qty: took.stack.qty });
        if (added.remainder > 0) return { ok: false, error: 'backpack_full' };
        const nextArt = { ...settled, station: { kind: 'smelter' as const, smelter: took.state }, lastMutatedAt: now(), lastActionVerb: 'take' };
        if (!commitInventoryWithWorld(added.inventory, () => writeArtifactStateRecord(nextArt))) {
          return { ok: false, error: artifactWriteError('write_rejected') };
        }
        artifacts.set(artifactId, nextArt);
        sendTransformNow();
        return { ok: true, data: { took: took.stack, station: nextArt.station, summary: summarizeStationForAgents(nextArt, now()) } };
      }
      case 'craft_recipe': {
        settleVitals();
        if (vitals.state === 'downed') return { ok: false, error: 'downed' };
        const artifactId = String(args.artifactId ?? '');
        const recipeId = String(args.recipeId ?? '');
        const count = Math.max(1, Math.floor(Number(args.count) || 1));
        const found = findArtifact(artifactId);
        if (!found) return { ok: false, error: 'artifact_not_found' };
        if (found.catalogId !== 'craft_workbench' && found.station?.kind !== 'workbench') return { ok: false, error: 'not_workbench' };
        const made = craftWorkbenchRecipe(inventory, recipeId, count);
        if (!made.ok) return { ok: false, error: made.error };
        inventory = made.inventory;
        scheduleCitizenSave();
        sendTransformNow();
        return { ok: true, data: { output: made.output, inventory } };
      }
      case 'plant_crop': {
        settleVitals();
        if (vitals.state === 'downed') return { ok: false, error: 'downed' };
        const x = Number(args.x);
        const z = Number(args.z);
        const cropType = isCropType(args.cropType) ? args.cropType : cropTypeForSeed(String(heldItemIdOf(inventory) ?? ''));
        if (!cropType || !Number.isFinite(x) || !Number.isFinite(z)) return { ok: false, error: 'invalid_plant' };
        if (Math.hypot(pos.x - x, pos.z - z) > PLANT_RANGE_M) return { ok: false, error: 'too_far' };
        if (!isCorePlantable(currentChunk, x, z)) return { ok: false, error: 'invalid_ground' };
        const collidesBuilding = visibleArtifacts().some((a) => {
          if (!a.pos || a.dismantled) return false;
          const col = resolveArtifactCollider(a);
          if (!col.solid) return false;
          if (col.shape === 'circle') {
            const out = resolveCircleVsCircle(x, z, 0.45, a.pos.x, a.pos.z, col.radius);
            return out.x !== x || out.z !== z;
          }
          if (col.shape === 'obb') {
            const out = resolveCircleVsOBB(x, z, 0.45, a.pos.x, a.pos.z, col.halfW, col.halfD, col.rot);
            return out.x !== x || out.z !== z;
          }
          return col.parts.some((part) => {
            const px = a.pos!.x + part.ox;
            const pz = a.pos!.z + part.oz;
            if (part.shape === 'circle') {
              const out = resolveCircleVsCircle(x, z, 0.45, px, pz, part.radius);
              return out.x !== x || out.z !== z;
            }
            const out = resolveCircleVsOBB(x, z, 0.45, px, pz, part.halfW, part.halfD, part.rot);
            return out.x !== x || out.z !== z;
          });
        });
        if (collidesBuilding) return { ok: false, error: 'invalid_ground' };
        if ([...crops.values()].some((c) => c.chunkKey === currentChunk && !c.cleared && Math.hypot(c.x - x, c.z - z) < 0.9)) return { ok: false, error: 'occupied' };
        const seedItem = seedItemForCrop(cropType);
        const nextInv = consumeItemCount(inventory, seedItem, 1);
        if (!nextInv) return { ok: false, error: 'missing_seed' };
        const tnow = now();
        const plot: CropPlotRecord = {
          id: makeCropPlotId(currentChunk, cropType, peerId, tnow, x, z),
          chunkKey: currentChunk, x, z, cropType, plantedAt: tnow, plantedBy: peerId, createdAt: tnow, authorPeerId: peerId,
        };
        if (isWebRtc && !writeChunkRecord(currentChunk, 'crops', plot)) return { ok: false, error: 'write_rejected' };
        inventory = nextInv;
        crops.set(plot.id, plot);
        emit({ type: 'plant_crop', actorId, x, z, cropType, chunk: currentChunk });
        return { ok: true, data: { plot } };
      }
      case 'water_crop': {
        settleVitals();
        if (vitals.state === 'downed') return { ok: false, error: 'downed' };
        const plotId = String(args.plotId ?? '');
        const plot = crops.get(plotId);
        if (!plot || plot.cleared) return { ok: false, error: 'plot_not_found' };
        if (Math.hypot(pos.x - plot.x, pos.z - plot.z) > CROP_REACH_M) return { ok: false, error: 'too_far' };
        const tnow = nextSharedTime(plot.createdAt);
        const next = { ...plot, wateredAt: tnow, createdAt: tnow, authorPeerId: peerId };
        if (isWebRtc && !writeChunkRecord(currentChunk, 'crops', next)) return { ok: false, error: 'write_rejected' };
        crops.set(plotId, next);
        emit({ type: 'water_crop', actorId, plotId, chunk: currentChunk });
        return { ok: true, data: { plot: next, stage: evaluateCropStage(next, tnow) } };
      }
      case 'harvest_crop': {
        settleVitals();
        if (vitals.state === 'downed') return { ok: false, error: 'downed' };
        const plotId = String(args.plotId ?? '');
        const plot = crops.get(plotId);
        if (!plot) return { ok: false, error: 'plot_not_found' };
        if (Math.hypot(pos.x - plot.x, pos.z - plot.z) > CROP_REACH_M) return { ok: false, error: 'too_far' };
        const tnow = nextSharedTime(plot.createdAt);
        const ready = canHarvestPlot(plot, tnow);
        if (!ready.ok) return { ok: false, error: ready.error };
        const yields = harvestYieldsOf(plot);
        let checkInv = inventory;
        for (const y of yields) {
          const added = addSlotToInventory(checkInv, { kind: 'item', itemId: y.itemId, qty: y.qty });
          if (added.slotIndex < 0) return { ok: false, error: 'backpack_full' };
          checkInv = added.inventory;
        }
        const opId = newSharedOpId();
        const next = withSharedOp(applyHarvestPlot(plot, tnow, peerId), opId);
        if (!isWebRtc) {
          let invNow = inventory;
          for (const y of yields) invNow = addSlotToInventory(invNow, { kind: 'item', itemId: y.itemId, qty: y.qty }).inventory;
          inventory = invNow;
          crops.set(plotId, next);
          emit({ type: 'harvest_crop', actorId, plotId, chunk: currentChunk });
        } else {
          if (!writeChunkRecord(currentChunk, 'crops', next)) return { ok: false, error: 'write_rejected' };
          crops.set(plotId, next);
          const stamp = sharedMutationStamp('crops', currentChunk, plotId, sharedRecordRevision('crops', next), opId);
          settleSharedMutation(stamp, () => {
            for (const y of yields) receiveSlot({ kind: 'item', itemId: y.itemId, qty: y.qty }, { x: plot.x, y: 0, z: plot.z }, 'harvest');
            emit({ type: 'harvest_crop', actorId, plotId, chunk: currentChunk });
            scheduleCitizenSave();
          });
        }
        return { ok: true, data: { yields, plot: next } };
      }
      case 'feed_animal': {
        settleVitals();
        if (vitals.state === 'downed') return { ok: false, error: 'downed' };
        const animalId = String(args.animalId ?? '');
        const itemId = String(args.itemId ?? '');
        const animal = animals.get(animalId) ?? composeAnimals([], currentChunk).find((a) => a.id === animalId);
        if (!animal) return { ok: false, error: 'animal_not_found' };
        const wp = animalWaypoints.get(animalId) ?? animal;
        if (Math.hypot(pos.x - wp.x, pos.z - wp.z) > FEED_RANGE_M) return { ok: false, error: 'too_far' };
        const fed = applyFeedAnimal(animal, itemId, nextSharedTime(animal.createdAt), peerId);
        if (!fed.ok) return { ok: false, error: fed.error };
        const nextInv = consumeItemCount(inventory, itemId as never, 1);
        if (!nextInv) return { ok: false, error: 'missing_item' };
        const opId = newSharedOpId();
        const fedAnimal = withSharedOp(fed.animal, opId);
        if (isWebRtc && !writeChunkRecord(currentChunk, 'animals', fedAnimal)) return { ok: false, error: 'write_rejected' };
        // Reserve: the food leaves the backpack now and comes back only if the write loses.
        inventory = nextInv;
        animals.set(animalId, fedAnimal);
        scheduleCitizenSave();
        const stamp = sharedMutationStamp('animals', currentChunk, animalId, sharedRecordRevision('animals', fedAnimal), opId);
        settleSharedMutation(stamp, () => {
          emit({ type: 'feed_animal', actorId, animalId, itemId: itemId as ItemId, chunk: currentChunk });
        }, () => { receiveSlot({ kind: 'item', itemId: itemId as ItemId, qty: 1 }); });
        return { ok: true, data: { animal: fed.animal } };
      }
      case 'collect_animal': {
        settleVitals();
        if (vitals.state === 'downed') return { ok: false, error: 'downed' };
        const animalId = String(args.animalId ?? '');
        const animal = animals.get(animalId) ?? composeAnimals([], currentChunk).find((a) => a.id === animalId);
        if (!animal) return { ok: false, error: 'animal_not_found' };
        const wp = animalWaypoints.get(animalId) ?? animal;
        if (Math.hypot(pos.x - wp.x, pos.z - wp.z) > COLLECT_RANGE_M) return { ok: false, error: 'too_far' };
        const got = applyCollectAnimal(animal, nextSharedTime(animal.createdAt), peerId);
        if (!got.ok) return { ok: false, error: got.error };
        const added = addSlotToInventory(inventory, { kind: 'item', itemId: got.itemId, qty: got.qty });
        if (added.slotIndex < 0) return { ok: false, error: 'backpack_full' };
        if (!isWebRtc) {
          inventory = added.inventory;
          animals.set(animalId, got.animal);
          emit({ type: 'collect_animal', actorId, animalId, chunk: currentChunk });
        } else {
          const opId = newSharedOpId();
          const collected = withSharedOp(got.animal, opId);
          if (!writeChunkRecord(currentChunk, 'animals', collected)) return { ok: false, error: 'write_rejected' };
          animals.set(animalId, collected);
          const stamp = sharedMutationStamp('animals', currentChunk, animalId, sharedRecordRevision('animals', collected), opId);
          settleSharedMutation(stamp, () => {
            receiveSlot({ kind: 'item', itemId: got.itemId, qty: got.qty }, { x: animal.x, y: 0, z: animal.z }, 'harvest');
            emit({ type: 'collect_animal', actorId, animalId, chunk: currentChunk });
            scheduleCitizenSave();
          });
        }
        return { ok: true, data: { itemId: got.itemId, qty: got.qty, animal: got.animal } };
      }
      case 'hunt_animal': {
        settleVitals();
        if (vitals.state === 'downed') return { ok: false, error: 'downed' };
        const animalId = String(args.animalId ?? '');
        const animal = animals.get(animalId) ?? composeAnimals([], currentChunk).find((a) => a.id === animalId);
        if (!animal) return { ok: false, error: 'animal_not_found' };
        const wp = animalWaypoints.get(animalId) ?? animal;
        if (Math.hypot(pos.x - wp.x, pos.z - wp.z) > HUNT_RANGE_M) return { ok: false, error: 'too_far' };
        const hit = applyHuntAnimal(animal, nextSharedTime(animal.createdAt), peerId);
        if (!hit.ok) return { ok: false, error: hit.error };
        const applyHuntOutcome = () => {
          if (hit.died && hit.drop) receiveSlot({ kind: 'item', itemId: hit.drop.itemId, qty: hit.drop.qty }, { x: animal.x, y: 0, z: animal.z }, 'harvest');
          if (hit.retaliation > 0) vitals = applyDamage(vitals, hit.retaliation, now(), 'combat');
          emit({ type: 'hunt_animal', actorId, animalId, chunk: currentChunk });
          sendTransformNow();
          scheduleCitizenSave();
        };
        const opId = newSharedOpId();
        const struck = withSharedOp(hit.animal, opId);
        if (!isWebRtc) {
          animals.set(animalId, struck);
          applyHuntOutcome();
        } else {
          if (!writeChunkRecord(currentChunk, 'animals', struck)) return { ok: false, error: 'write_rejected' };
          animals.set(animalId, struck);
          const stamp = sharedMutationStamp('animals', currentChunk, animalId, sharedRecordRevision('animals', struck), opId);
          settleSharedMutation(stamp, applyHuntOutcome);
        }
        return { ok: true, data: { animal: hit.animal, drop: hit.drop ?? null, retaliation: hit.retaliation, vitals } };
      }
      case 'mint_relic': {
        const title = String(args.title ?? '').trim().slice(0, 80);
        if (!title) return { ok: false, error: 'missing_title' };
        const ext = normalizeExt(String(args.ext ?? (typeof args.dataBase64 === 'string' ? '.mid' : '.md')));
        const pointerUri = typeof args.pointerUri === 'string' && args.pointerUri.trim() ? args.pointerUri.trim() : undefined;
        if (pointerUri && !validatePointerUri(pointerUri).ok) return { ok: false, error: 'invalid_pointer_uri' };
        let bytes: Uint8Array | undefined;
        if (typeof args.dataBase64 === 'string' && args.dataBase64.length > 0) {
          try {
            bytes = base64ToBytes(args.dataBase64);
          } catch {
            return { ok: false, error: 'invalid_base64' };
          }
        } else if (typeof args.text === 'string' && args.text.length > 0) {
          bytes = new TextEncoder().encode(args.text);
        }
        let cid: string | undefined;
        let byteLength = 0;
        if (bytes) {
          if (bytes.byteLength > MAX_RELIC_BYTES) return { ok: false, error: 'payload_too_large' };
          if (ext === '.mid') {
            const parsedMidi = parseSmfMidiSafe(bytes);
            if (parsedMidi.error || parsedMidi.noteCount <= 0) return { ok: false, error: 'invalid_midi' };
          }
          const check = validateRelicPayload(ext, bytes);
          if (!check.ok) return { ok: false, error: check.error ?? 'invalid_payload' };
          cid = await computeCid(bytes);
          byteLength = bytes.byteLength;
          await archiveStore.put(cid, bytes, { ext, title });
        } else if (!pointerUri) {
          return { ok: false, error: 'missing_payload_or_pointer' };
        }
        const kind = inferRelicKind(ext, !!bytes, !!pointerUri);
        const form = (args.form === 'book' || args.form === 'disc' || args.form === 'floppy') ? args.form : inferRelicForm(kind);
        const tnow = now();
        const relic: MediaRelicMeta = {
          id: `rel_${tnow.toString(36)}_${randomUUID().slice(0, 6)}`,
          chunkKey: currentChunk,
          x: typeof args.x === 'number' ? args.x : pos.x + 1,
          z: typeof args.z === 'number' ? args.z : pos.z + 1,
          title,
          kind,
          form,
          ext,
          ...(cid ? { cid } : {}),
          byteLength,
          authorId: peerId,
          authorName: displayName,
          createdAt: tnow,
          lastTouchedAt: tnow,
          ...(pointerUri ? { pointerUri, pointerVerifiedAt: tnow } : {}),
        };
        if (!isMediaRelicMeta(relic)) return { ok: false, error: 'invalid_relic_meta' };
        relics.set(relic.id, relic);
        if (isWebRtc) writeChunkRecord(currentChunk, 'relics', relic);
        emit({ type: 'mint_relic', relic, chunk: currentChunk });
        return { ok: true, data: { relic } };
      }
      case 'read_relic': {
        const relicId = String(args.relicId ?? '');
        const relic = relics.get(relicId);
        if (!relic) return { ok: false, error: 'relic_not_found' };
        const tnow = now();
        const fade = computeFadeForProfile(relic.lastTouchedAt, tnow, relic.kind === 'midi' ? 'midi_tape' : 'text_ink');
        const bytes = relic.cid ? archiveStore.get(relic.cid) : null;
        if (relic.cid && !bytes) {
          for (const p of opts.transport.peers()) {
            opts.transport.send(p, signer.sign({ type: 'media_probe', cid: relic.cid }));
          }
          return { ok: true, data: { relic, fade01: fade.fade01, tier: fade.tier, status: 'lost_or_fetching' } };
        }
        if (relic.kind === 'midi' && bytes) {
          try {
            const parsed = parseSmfMidi(bytes);
            return {
              ok: true,
              data: {
                relic,
                fade01: fade.fade01,
                tier: fade.tier,
                midiSummary: { noteCount: parsed.notes.length, durationSec: parsed.totalDurationSec, tracks: parsed.trackCount },
              },
            };
          } catch {
            return { ok: false, error: 'invalid_midi' };
          }
        }
        const text = bytes ? new TextDecoder('utf-8', { fatal: false }).decode(bytes) : '';
        return {
          ok: true,
          data: {
            relic,
            fade01: fade.fade01,
            tier: fade.tier,
            ...(bytes ? { untrustedRelicText: wrapUntrustedRelicText(text, 600) } : {}),
          },
        };
      }
      case 'restore_relic': {
        const relicId = String(args.relicId ?? '');
        const relic = relics.get(relicId);
        if (!relic) return { ok: false, error: 'relic_not_found' };
        const tnow = now();
        const verifyPointer = args.verifyPointer === true;
        const updated: MediaRelicMeta = {
          ...relic,
          lastTouchedAt: tnow,
          ...(verifyPointer && relic.pointerUri ? { pointerVerifiedAt: tnow } : {}),
        };
        relics.set(relicId, updated);
        if (isWebRtc) writeChunkRecord(updated.chunkKey, 'relics', updated);
        emit({ type: 'restore_relic', relicId, chunk: updated.chunkKey, verifyPointer });
        return { ok: true, data: { relic: updated, fade01: 0 } };
      }
      case 'copy_relic': {
        const sourceRelicId = String(args.sourceRelicId ?? '');
        const src = relics.get(sourceRelicId);
        if (!src) return { ok: false, error: 'relic_not_found' };
        const tnow = now();
        const copy: MediaRelicMeta = {
          ...src,
          id: `rel_${tnow.toString(36)}_${randomUUID().slice(0, 6)}`,
          x: typeof args.x === 'number' ? args.x : pos.x + 1,
          z: typeof args.z === 'number' ? args.z : pos.z + 1,
          authorId: peerId,
          authorName: displayName,
          createdAt: tnow,
          lastTouchedAt: tnow,
          copyOfId: src.id,
        };
        relics.set(copy.id, copy);
        if (isWebRtc) writeChunkRecord(copy.chunkKey, 'relics', copy);
        emit({ type: 'copy_relic', sourceRelicId, newRelic: copy, chunk: copy.chunkKey });
        return { ok: true, data: { relic: copy } };
      }
      case 'start_haul':
      case 'assist_haul':
      case 'leave_haul':
      case 'finish_haul':
      case 'damage_artifact':
      case 'repair_artifact':
      case 'remove_artifact':
      case 'gramophone_insert':
      case 'gramophone_eject':
      case 'gramophone_toggle':
      case 'shelf_insert':
      case 'shelf_take':
      case 'pickup_relic_artifact':
      case 'place_relic_artifact': {
        settleVitals();
        if (vitals.state === 'downed') return { ok: false, error: 'downed' };
        const artifactId = String(args.artifactId ?? '');
        const found = artifactId ? findArtifact(artifactId) : undefined;
        if (name !== 'place_relic_artifact' && !found) return { ok: false, error: 'artifact_not_found' };
        const art = found ? withResolvedPhysics(found) : undefined;
        const physics = art ? resolveArtifactPhysics(art) : null;
        const dist = art ? artifactDistance(art, peerId) : 0;
        if (name === 'start_haul') {
          if (!art || !physics || !canMoveArtifact(art, peerId)) return { ok: false, error: 'forbidden' };
          if (dist > physics.footprintRadiusM + 2.4) return { ok: false, error: 'too_far' };
          const existingHaul = daemonHauls.get(art.artifactId);
          if (existingHaul && existingHaul.leaderId !== peerId &&
            !evaluateHaulLease({ kind: 'start_haul', sender: peerId, now: now(), session: existingHaul }).ok) {
            return { ok: false, error: 'lease_active' };
          }
          const ax = art.pos?.x ?? pos.x;
          const az = art.pos?.z ?? pos.z;
          const surface = terrainSurfaceAt(ax, az);
          const slopeTan = terrainSlopeTanAt(pos.x, pos.z, ax, az);
          const haul = evaluateHaulPhysics({
            massKg: physics.massKg,
            participants: [{ vitals }],
            surface,
            slopeTan,
          });
          const startedAt = now();
          const haulLease = createHaulLease(`${art.artifactId}:${peerId.slice(0, 12)}:${startedAt}`, peerId, startedAt);
          daemonHauls.set(art.artifactId, {
            artifactId: art.artifactId, leaderId: peerId, helperIds: [], x: ax, z: az, rot: art.rot ?? 0,
            strain01: haul.strain01, canMove: haul.canMove, speedMultiplier: haul.speedMultiplier, totalForce: haul.totalForce, loadRatio: haul.loadRatio,
            haulLease,
          });
          const env = emit({ type: 'start_haul', artifactId: art.artifactId, chunk: currentChunk, haulLease });
          return { ok: true, eventSeq: env.seq, data: { haul: { ...daemonHauls.get(art.artifactId)!, surface, slopeTan, hungerDrainPerMin: haul.hungerDrainPerMin } } };
        }
        if (name === 'assist_haul') {
          const haul = daemonHauls.get(artifactId);
          if (!haul) return { ok: false, error: 'no_haul' };
          if (!evaluateHaulLease({ kind: 'assist_haul', sender: peerId, now: now(), session: haul, lease: haul.haulLease }).ok) {
            return { ok: false, error: 'lease_expired' };
          }
          if (!physics || dist > physics.footprintRadiusM + 3) return { ok: false, error: 'too_far' };
          if (haul.leaderId !== peerId && !haul.helperIds.includes(peerId)) haul.helperIds.push(peerId);
          const helpers = haul.helperIds.length;
          const surface = terrainSurfaceAt(haul.x, haul.z);
          const slopeTan = terrainSlopeTanAt(pos.x, pos.z, haul.x, haul.z);
          const evaled = evaluateHaulPhysics({
            massKg: physics?.massKg ?? 1,
            participants: Array.from({ length: helpers + 1 }, () => ({ vitals })),
            surface,
            slopeTan,
          });
          haul.totalForce = evaled.totalForce;
          haul.loadRatio = evaled.loadRatio;
          haul.canMove = evaled.canMove;
          haul.speedMultiplier = evaled.speedMultiplier;
          haul.strain01 = evaled.strain01;
          const env = emit({ type: 'assist_haul', artifactId, chunk: currentChunk, haulLease: haul.haulLease });
          return { ok: true, eventSeq: env.seq, data: { haul: { ...haul, surface, slopeTan, hungerDrainPerMin: evaled.hungerDrainPerMin } } };
        }
        if (name === 'leave_haul' || name === 'finish_haul') {
          const haul = daemonHauls.get(artifactId);
          if (!haul) return { ok: false, error: 'no_haul' };
          if (name === 'finish_haul' && haul.leaderId !== peerId) return { ok: false, error: 'not_leader' };
          if (haul.leaderId === peerId) haul.haulLease = refreshHaulLease(haul.haulLease, now());
          const leaseVerdict = evaluateHaulLease({
            kind: name === 'finish_haul' ? 'finish_haul' : 'leave_haul', sender: peerId, now: now(), session: haul,
            lease: haul.haulLease,
          });
          if (!leaseVerdict.ok) return { ok: false, error: leaseVerdict.reason };
          const x = typeof args.x === 'number' ? args.x : haul.x;
          const z = typeof args.z === 'number' ? args.z : haul.z;
          const rot = typeof args.rot === 'number' && Number.isFinite(args.rot) ? args.rot : haul.rot;
          let savedRot = rot;
          if (art && isConstraintViolated(art, { x, y: 0, z })) {
            return { ok: false, error: 'constraint_violated' };
          }
          let finishChunk: ChunkKey = currentChunk;
          let savedArt: SemanticArtifact | undefined;
          if (art && (name === 'finish_haul' || haul.leaderId === peerId)) {
            const targetChunk = chunkAtPos({ x, z });
            const home = homeChunkOf(art);
            savedRot = encodeBuildingRot(art, rot);
            const next: SemanticArtifact = {
              ...art,
              parentKind: 'chunk_ground',
              parentId: targetChunk,
              homeChunk: home,
              pos: { x, y: 0, z },
              rot: savedRot,
              lastMutatedAt: now(),
            };
            if (isWebRtc) {
              const wrote = targetChunk !== home ? migrateArtifactRecord(targetChunk, next) : writeArtifactStateRecord(next) !== null;
              if (!wrote) return { ok: false, error: artifactWriteError('write_rejected') };
            }
            savedArt = { ...next, homeChunk: targetChunk };
            finishChunk = targetChunk;
          }
          if (haul.leaderId === peerId) {
            daemonHauls.delete(artifactId);
          } else {
            haul.helperIds = haul.helperIds.filter((id) => id !== peerId);
          }
          if (savedArt) {
            artifacts.set(artifactId, savedArt);
            syncNavObstacles();
          }
          const env = name === 'finish_haul'
            ? emit({ type: 'finish_haul', artifactId, x, z, rot: savedRot, chunk: finishChunk, haulLease: haul.haulLease })
            : emit({ type: 'leave_haul', artifactId, chunk: currentChunk, haulLease: haul.haulLease });
          return { ok: true, eventSeq: env.seq, data: { x, z, rot: savedRot } };
        }
        if (name === 'damage_artifact') {
          if (!art || !physics) return { ok: false, error: 'artifact_not_found' };
          const verdict = validateWorldCommand(
            worldCommandSnapshot(),
            daemonCommandContext({ inventory, lastDamageAt: lastArtifactDamageAt, damageCooldownMs: DAMAGE_COOLDOWN_MS }),
            { type: 'damage_artifact', actorId, artifactId },
          );
          if (!verdict.ok) {
            return {
              ok: false,
              error: verdict.code === 'ON_COOLDOWN' ? 'cooldown' : verdict.code === 'OUT_OF_RANGE' ? 'too_far'
                : verdict.code === 'ACCESS_DENIED' ? 'access_denied' : verdict.code ?? 'command_rejected',
              data: { code: verdict.code, reason: verdict.reason },
            };
          }
          lastArtifactDamageAt = now();
          const tool = typeof args.toolItemId === 'string' ? args.toolItemId : heldItemIdOf(inventory) ?? undefined;
          const dmg = computeArtifactDamage({ attackerVitals: vitals, toolItemId: tool, hardness: physics.hardness });
          const hit = applyArtifactDamage(art, dmg, now(), { actorId: peerId });
          if (!writeArtifactStateRecord(hit.artifact)) return { ok: false, error: artifactWriteError('write_rejected') };
          artifacts.set(artifactId, hit.artifact);
          if (hit.destroyed) {
            removePortalForArtifact(art);
            if (isLandmarkEligible(art)) {
              const tomb = destroyLandmarkInDoc(ensureChunkDoc(chunkAtPos(art.pos ?? pos)), {
                landmarkId: art.artifactId, destroyedBy: peerId, destroyedAt: now(), ruinPos: art.pos ?? pos,
              }, (payload) => signer.sign(payload));
              landmarkEntries.set(tomb.id, tomb);
              checkActiveNavDestroyed();
            }
            syncNavObstacles();
            for (const relic of hit.ejected) {
              const loose = withResolvedPhysics({
                ...art,
                artifactId: `eject_${relic.id.slice(0, 36)}_${randomUUID().slice(0, 13)}`.slice(0, 64),
                name: relic.title.slice(0, 32),
                catalogId: 'media_relic',
                relic,
                portable: true,
                station: undefined,
                creatorPeerId: peerId,
                holderPeerId: peerId,
                pos: { x: (art.pos?.x ?? pos.x) + 0.7, y: 0, z: art.pos?.z ?? pos.z },
                lastMutatedAt: now(),
              });
              const looseChunk = chunkAtPos(loose.pos ?? pos);
              const looseSaved = { ...loose, parentId: looseChunk, homeChunk: looseChunk };
              if (isWebRtc && !writeChunkRecord(looseChunk, 'artifacts', { ...looseSaved, id: looseSaved.artifactId })) return { ok: false, error: artifactWriteError('write_rejected') };
              artifacts.set(looseSaved.artifactId, looseSaved);
            }
            for (const drop of computeSalvageDrops(physics.massKg, physics.hardness)) {
              const added = addSlotToInventory(inventory, { kind: 'item', itemId: drop.itemId, qty: drop.qty });
              if (added.ok) inventory = added.inventory;
            }
          }
          const env = emit({ type: 'damage_artifact', artifactId, ...(tool && { toolItemId: tool }), chunk: homeChunkOf(hit.artifact) });
          return { ok: true, eventSeq: env.seq, data: { durability: hit.artifact.physics?.durability, destroyed: hit.destroyed, ejected: hit.ejected } };
        }
        if (name === 'repair_artifact') {
          if (!art || !physics) return { ok: false, error: 'artifact_not_found' };
          const itemId = String(args.itemId ?? 'timber');
          const verdict = validateWorldCommand(
            worldCommandSnapshot(),
            daemonCommandContext({ inventory }),
            { type: 'repair_artifact', actorId, artifactId, itemId },
          );
          if (!verdict.ok) {
            return {
              ok: false,
              error: verdict.code === 'OUT_OF_RANGE' ? 'too_far'
                : verdict.code === 'LOCKED_PRECONDITION' ? (verdict.reason ?? 'not_available')
                  : verdict.code === 'INVALID_STATE' ? 'artifact_destroyed' : verdict.code ?? 'command_rejected',
              data: { code: verdict.code, reason: verdict.reason },
            };
          }
          const repaired = applyArtifactRepair(art, itemId, now(), { actorId: peerId });
          if (!repaired.ok) return { ok: false, error: repaired.error };
          const nextInv = consumeItemCount(inventory, itemId as never, 1);
          if (!nextInv) return { ok: false, error: 'missing_item' };
          if (!commitInventoryWithWorld(nextInv, () => writeArtifactStateRecord(repaired.artifact))) {
            return { ok: false, error: artifactWriteError('write_rejected') };
          }
          artifacts.set(artifactId, repaired.artifact);
          const env = emit({ type: 'repair_artifact', artifactId, itemId, chunk: homeChunkOf(repaired.artifact) });
          return { ok: true, eventSeq: env.seq, data: { durability: repaired.artifact.physics?.durability } };
        }
        if (name === 'remove_artifact') {
          if (!art) return { ok: false, error: 'artifact_not_found' };
          const verdict = validateWorldCommand(worldCommandSnapshot(), daemonCommandContext(), {
            type: 'dismantle_artifact', actorId, artifactId,
          });
          if (!verdict.ok) {
            return {
              ok: false,
              error: verdict.code === 'ACCESS_DENIED' ? 'not_owner' : verdict.code ?? 'command_rejected',
              data: { code: verdict.code, reason: verdict.reason },
            };
          }
          const gone = { ...art, dismantled: true, lastMutatedAt: now(), physics: { ...resolveArtifactPhysics(art), durability: 0 } };
          if (!writeArtifactStateRecord(gone)) return { ok: false, error: artifactWriteError('write_rejected') };
          artifacts.set(artifactId, gone);
          removePortalForArtifact(art);
          if (isLandmarkEligible(art)) {
            const tomb = destroyLandmarkInDoc(ensureChunkDoc(chunkAtPos(art.pos ?? pos)), {
              landmarkId: art.artifactId, destroyedBy: peerId, destroyedAt: now(), ruinPos: art.pos ?? pos,
            }, (payload) => signer.sign(payload));
            landmarkEntries.set(tomb.id, tomb);
            checkActiveNavDestroyed();
          }
          syncNavObstacles();
          const env = emit({ type: 'remove_artifact', artifactId, chunk: homeChunkOf(gone) });
          return { ok: true, eventSeq: env.seq };
        }
        if (name === 'gramophone_insert') {
          if (!art || art.station?.kind !== 'gramophone') return { ok: false, error: 'not_gramophone' };
          if (art.station.gramophone.disc) return { ok: false, error: 'gramophone_occupied' };
          if (dist > (physics?.footprintRadiusM ?? 0.7) + 2.4) return { ok: false, error: 'too_far' };
          const slotIndex = Number(args.slotIndex ?? 0);
          const slot = inventory.slots[slotIndex];
          if (!slot || slot.kind !== 'item' || slot.itemId !== 'disc_relic' || !slot.relic || slot.relic.kind !== 'midi') {
            return { ok: false, error: 'need_midi_disc' };
          }
          const relicBytes = slot.relic.cid ? archiveStore.get(slot.relic.cid) : null;
          if (!relicBytes) return { ok: false, error: 'missing_midi_bytes' };
          const parsedMidi = parseSmfMidiSafe(relicBytes);
          if (parsedMidi.error || parsedMidi.totalDurationSec <= 0) return { ok: false, error: 'invalid_midi' };
          const removed = removeSlotFromInventory(inventory, slotIndex, 1);
          if (!removed.ok) return { ok: false, error: 'missing_item' };
          const rawDuration = parsedMidi.totalDurationSec;
          const durationSec = Number.isFinite(rawDuration) && rawDuration > 0 ? Math.max(1, Math.min(600, rawDuration)) : 1;
          const startedAt = now();
          const updated = withResolvedPhysics({
            ...art,
            lastMutatedAt: startedAt,
            lastActorName: displayName.slice(0, 24),
            station: { kind: 'gramophone', gramophone: { disc: slot.relic, playing: true, startedAt, durationSec, loop: true } },
          });
          if (!commitInventoryWithWorld(removed.inventory, () => writeArtifactStateRecord(updated))) {
            return { ok: false, error: artifactWriteError('write_rejected') };
          }
          artifacts.set(updated.artifactId, updated);
          const env = emit({ type: 'gramophone_insert', artifactId, slotIndex, itemId: 'disc_relic', disc: slot.relic, durationSec, chunk: homeChunkOf(updated) });
          return { ok: true, eventSeq: env.seq, data: { artifactId, station: updated.station } };
        }
        if (name === 'gramophone_eject') {
          if (!art || art.station?.kind !== 'gramophone' || !art.station.gramophone.disc) return { ok: false, error: 'gramophone_empty' };
          if (dist > (physics?.footprintRadiusM ?? 0.7) + 2.4) return { ok: false, error: 'too_far' };
          const disc = art.station.gramophone.disc;
          const added = addSlotToInventory(inventory, { kind: 'item', itemId: 'disc_relic', qty: 1, label: disc.title.slice(0, 32), relic: disc });
          if (!added.ok) return { ok: false, error: 'inventory_full' };
          const updated = withResolvedPhysics({ ...art, lastMutatedAt: now(), station: { kind: 'gramophone', gramophone: emptyGramophone() } });
          if (!commitInventoryWithWorld(added.inventory, () => writeArtifactStateRecord(updated))) {
            return { ok: false, error: artifactWriteError('write_rejected') };
          }
          artifacts.set(updated.artifactId, updated);
          const env = emit({ type: 'gramophone_eject', artifactId, chunk: homeChunkOf(updated) });
          return { ok: true, eventSeq: env.seq, data: { artifactId, disc } };
        }
        if (name === 'gramophone_toggle') {
          if (!art || art.station?.kind !== 'gramophone' || !art.station.gramophone.disc) return { ok: false, error: 'gramophone_empty' };
          if (dist > (physics?.footprintRadiusM ?? 0.7) + 2.4) return { ok: false, error: 'too_far' };
          const g = art.station.gramophone;
          const view = evaluateGramophoneState(g, now());
          const playing = !view.isPlaying;
          const updated = withResolvedPhysics({
            ...art,
            lastMutatedAt: now(),
            station: { kind: 'gramophone', gramophone: { ...g, playing, startedAt: playing ? now() - view.offsetSec * 1000 : null } },
          });
          if (!writeArtifactStateRecord(updated)) return { ok: false, error: artifactWriteError('write_rejected') };
          artifacts.set(updated.artifactId, updated);
          const env = emit({ type: 'gramophone_toggle', artifactId, chunk: homeChunkOf(updated) });
          return { ok: true, eventSeq: env.seq, data: { playing } };
        }
        if (name === 'shelf_insert') {
          if (!art || (art.station?.kind !== 'bookshelf' && art.station?.kind !== 'lectern')) return { ok: false, error: 'not_shelf' };
          if (dist > (physics?.footprintRadiusM ?? 0.9) + 2.4) return { ok: false, error: 'too_far' };
          const backpackSlotIndex = Number(args.backpackSlotIndex ?? 0);
          const slot = inventory.slots[backpackSlotIndex];
          if (!slot || slot.kind !== 'item' || !slot.relic) return { ok: false, error: 'need_relic' };
          let updated: SemanticArtifact;
          if (art.station.kind === 'lectern') {
            if (slot.itemId === 'disc_relic') return { ok: false, error: 'lectern_rejects_disc' };
            if (art.station.lectern.relic) return { ok: false, error: 'lectern_occupied' };
            updated = withResolvedPhysics({ ...art, lastMutatedAt: now(), station: { kind: 'lectern', lectern: { relic: slot.relic } } });
          } else {
            const slots = [...(art.station.bookshelf.slots.length === BOOKSHELF_CAPACITY ? art.station.bookshelf.slots : emptyBookshelf().slots)];
            const target = typeof args.targetSlotIndex === 'number' && slots[args.targetSlotIndex] === null ? args.targetSlotIndex : slots.findIndex((s) => s === null);
            if (target < 0) return { ok: false, error: 'shelf_full' };
            slots[target] = slot.relic;
            updated = withResolvedPhysics({ ...art, lastMutatedAt: now(), station: { kind: 'bookshelf', bookshelf: { slots } } });
          }
          const removed = removeSlotFromInventory(inventory, backpackSlotIndex, 1);
          if (!removed.ok) return { ok: false, error: 'missing_item' };
          if (!commitInventoryWithWorld(removed.inventory, () => writeArtifactStateRecord(updated))) {
            return { ok: false, error: artifactWriteError('write_rejected') };
          }
          artifacts.set(updated.artifactId, updated);
          const env = emit({ type: 'shelf_insert', artifactId, backpackSlotIndex, ...(typeof args.targetSlotIndex === 'number' ? { targetSlotIndex: args.targetSlotIndex } : {}), relic: slot.relic, chunk: homeChunkOf(updated) });
          return { ok: true, eventSeq: env.seq, data: { artifactId, station: updated.station } };
        }
        if (name === 'shelf_take') {
          if (!art || (art.station?.kind !== 'bookshelf' && art.station?.kind !== 'lectern')) return { ok: false, error: 'not_shelf' };
          if (dist > (physics?.footprintRadiusM ?? 0.9) + 2.4) return { ok: false, error: 'too_far' };
          const sourceSlotIndex = Number(args.sourceSlotIndex ?? 0);
          let relic = null as MediaRelicMeta | null;
          let updated: SemanticArtifact;
          if (art.station.kind === 'lectern') {
            relic = art.station.lectern.relic;
            if (!relic) return { ok: false, error: 'slot_empty' };
            updated = withResolvedPhysics({ ...art, lastMutatedAt: now(), station: { kind: 'lectern', lectern: emptyLectern() } });
          } else {
            const slots = [...art.station.bookshelf.slots];
            relic = slots[sourceSlotIndex] ?? null;
            if (!relic) return { ok: false, error: 'slot_empty' };
            slots[sourceSlotIndex] = null;
            updated = withResolvedPhysics({ ...art, lastMutatedAt: now(), station: { kind: 'bookshelf', bookshelf: { slots } } });
          }
          const added = addSlotToInventory(inventory, { kind: 'item', itemId: itemIdForRelicForm(relic.form), qty: 1, label: relic.title.slice(0, 32), relic });
          if (!added.ok) return { ok: false, error: 'inventory_full' };
          if (!commitInventoryWithWorld(added.inventory, () => writeArtifactStateRecord(updated))) {
            return { ok: false, error: artifactWriteError('write_rejected') };
          }
          artifacts.set(updated.artifactId, updated);
          const env = emit({ type: 'shelf_take', artifactId, sourceSlotIndex, chunk: homeChunkOf(updated) });
          return { ok: true, eventSeq: env.seq, data: { relic } };
        }
        if (name === 'pickup_relic_artifact') {
          if (!art?.relic) return { ok: false, error: 'not_loose_relic' };
          if (dist > (physics?.footprintRadiusM ?? 0.35) + 2.4) return { ok: false, error: 'too_far' };
          const added = addSlotToInventory(inventory, { kind: 'item', itemId: itemIdForRelicForm(art.relic.form), qty: 1, label: art.relic.title.slice(0, 32), relic: art.relic });
          if (!added.ok) return { ok: false, error: 'inventory_full' };
          const gone = withResolvedPhysics({ ...art, dismantled: true, lastMutatedAt: now(), physics: { ...resolveArtifactPhysics(art), durability: 0 } });
          if (!commitInventoryWithWorld(added.inventory, () => writeArtifactStateRecord(gone))) {
            return { ok: false, error: artifactWriteError('write_rejected') };
          }
          artifacts.set(artifactId, gone);
          const env = emit({ type: 'pickup_relic_artifact', artifactId, chunk: homeChunkOf(gone) });
          return { ok: true, eventSeq: env.seq, data: { relic: art.relic } };
        }
        if (name === 'place_relic_artifact') {
          const slotIndex = Number(args.slotIndex ?? 0);
          const slot = inventory.slots[slotIndex];
          if (!slot || slot.kind !== 'item' || !slot.relic) return { ok: false, error: 'need_relic' };
          const x = Number(args.x ?? pos.x);
          const z = Number(args.z ?? pos.z);
          if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 850 || Math.abs(z) > 850) return { ok: false, error: 'bad_pose' };
          const removed = removeSlotFromInventory(inventory, slotIndex, 1);
          if (!removed.ok) return { ok: false, error: 'missing_item' };
          const placedChunk = chunkAtPos({ x, z });
          const placed = withResolvedPhysics({
            artifactId: `relic_${slot.relic.id.slice(0, 36)}_${randomUUID().slice(0, 13)}`.slice(0, 64),
            name: slot.relic.title.slice(0, 32),
            catalogId: 'media_relic',
            parentKind: 'chunk_ground',
            parentId: placedChunk,
            homeChunk: placedChunk,
            pos: { x, y: 0, z },
            creatorPeerId: peerId,
            holderPeerId: peerId,
            stateText: slot.relic.title.slice(0, 120),
            accessRule: 'public',
            portable: true,
            createdAt: now(),
            lastMutatedAt: now(),
            lastWitnessedAt: now(),
            recentWitnesses: [],
            historyTail: [],
            relic: { ...slot.relic, x, z },
          });
          const written = commitInventoryWithWorld(removed.inventory, () =>
            (isWebRtc ? writeChunkRecord(placedChunk, 'artifacts', { ...placed, id: placed.artifactId }) : true));
          if (!written) return { ok: false, error: artifactWriteError('write_rejected') };
          artifacts.set(placed.artifactId, placed);
          if (isWebRtc && placed.relic && placed.relic.authorId === peerId) writeChunkRecord(placedChunk, 'relics', placed.relic);
          const env = emit({ type: 'place_relic_artifact', slotIndex, x, z, chunk: placedChunk });
          return { ok: true, eventSeq: env.seq, data: { artifactId: placed.artifactId } };
        }
        return { ok: false, error: `unknown_tool:${name}` };
      }
      case 'sit': {
        settleVitals();
        if (vitals.state === 'downed') return { ok: false, error: 'downed' };
        if (args.stand === true) {
          pose = 'stand';
          anim = 'idle';
          scheduleCitizenSave();
          sendTransformNow();
          return { ok: true, data: { pose } };
        }
        const artifactId = typeof args.artifactId === 'string' ? args.artifactId : '';
        const target = artifactId
          ? findArtifact(artifactId)
          : visibleArtifacts().find((a) => (a.propKind === 'bench' || a.propKind === 'chair' || a.propKind === 'stool') && a.pos && Math.hypot(a.pos.x - pos.x, a.pos.z - pos.z) <= 4);
        if (!target?.pos) return { ok: false, error: 'seat_not_found' };
        if (artifactDistance(target, peerId) > 4) return { ok: false, error: 'too_far' };
        pos = { x: target.pos.x, y: 0, z: target.pos.z };
        visualPos = { ...pos };
        pose = 'sit';
        anim = 'sit';
        scheduleCitizenSave();
        sendTransformNow();
        rememberEvent('sit', `Sat on ${target.name}`, 3);
        return { ok: true, data: { pose, artifactId: target.artifactId } };
      }
      case 'record_memory': {
        const summary = stripThinking(String(args.summary ?? '')).trim().slice(0, 200);
        if (!summary) return { ok: false, error: 'empty_summary' };
        const kind = String(args.kind ?? 'note').slice(0, 24);
        const importance = Math.max(1, Math.min(10, Math.round(Number(args.importance) || 5)));
        rememberEvent(kind, summary, importance);
        await flushCitizenState();
        return { ok: true, data: { count: episodicMemory.length } };
      }
      case 'ask_agent': {
        const promptText = typeof args.promptText === 'string' ? stripThinking(args.promptText).trim().slice(0, MAX_PROXY_PROMPT_LENGTH) : '';
        if (!promptText) return { ok: false, error: 'empty_prompt' };
        const actorArg = typeof args.targetActorId === 'string' ? args.targetActorId.trim() : '';
        const targetActor = actorArg ? remoteActors.get(actorArg) : undefined;
        const targetPeerId = isPeerId(args.targetPeerId)
          ? args.targetPeerId
          : (targetActor ? targetActor.ownerPeerId : undefined);
        if (!targetPeerId || targetPeerId === peerId) return { ok: false, error: 'invalid_target' };
        const targetAgentActorId = actorArg || actorOfPeer(targetPeerId)?.actorId || `${targetPeerId.slice(0, 24)}:self`;
        const requestId = randomUUID();
        const timeoutMs = Math.max(100, Math.min(60_000, Math.round(Number(args.timeoutMs) || 15_000)));
        const outcomePromise = new Promise<{ ok: boolean; reply?: string; reason?: string }>((resolve) => {
          const timer = setTimeout(() => {
            pendingProxies.delete(requestId);
            resolve({ ok: false, reason: 'timeout' });
          }, timeoutMs);
          timer.unref?.();
          pendingProxies.set(requestId, { provider: targetPeerId, at: now(), timer, resolve });
        });
        const env = emit({ type: 'proxy_chat_request', targetAgentActorId, promptText, requestId }, targetPeerId);
        const outcome = await outcomePromise;
        if (!outcome.ok) {
          return {
            ok: false,
            eventSeq: env.seq,
            error: outcome.reason === 'timeout' ? 'timeout' : 'proxy_declined',
            data: { requestId, provider: targetPeerId, reason: outcome.reason },
          };
        }
        return {
          ok: true,
          eventSeq: env.seq,
          data: { requestId, provider: targetPeerId, reply: outcome.reply ?? '' },
        };
      }
      default:
        return { ok: false, error: `unknown_tool:${name}` };
    }
  };

  const callTool = async (name: string, args: Record<string, unknown> = {}): Promise<TapToolResult> => {
    reclaimHeld();
    const result = await executeTool(name, args);
    const previous = mind.activity;
    noteOutcome(mind, name, args, result);
    traceOutcome(name, args.action, result);
    if (mind.activity !== previous) announceSelf();
    return result;
  };

  return {
    peerId,
    actorId,
    displayName,
    mind,
    card: myCard,
    budget,
    start: async () => {
      // Seed deterministic Archive Corner relics & starter station states matching browser client
      if (!starterMediaArtifacts.length) {
        const lullabyBytes = buildStarterLullabyMidi();
        const guideBytes = new TextEncoder().encode(STARTER_GUIDE_MD);
        const [lullabyCid, guideCid] = await Promise.all([computeCid(lullabyBytes), computeCid(guideBytes)]);
        if (!archiveStore.has(lullabyCid)) await archiveStore.put(lullabyCid, lullabyBytes, { ext: '.mid', title: STARTER_LULLABY_TITLE });
        if (!archiveStore.has(guideCid)) await archiveStore.put(guideCid, guideBytes, { ext: '.md', title: STARTER_GUIDE_TITLE });
        const seededAt = now() - 4 * 3_600_000;
        const lullabyMeta: MediaRelicMeta = {
          id: STARTER_RELIC_IDS.lullaby, chunkKey: '0_0',
          x: STARTER_ARCHIVE_POS.gramophone.x, z: STARTER_ARCHIVE_POS.gramophone.z,
          title: STARTER_LULLABY_TITLE, kind: 'midi', form: 'disc', ext: '.mid',
          cid: lullabyCid, byteLength: lullabyBytes.byteLength,
          authorId: '0'.repeat(64), authorName: 'Town Archive', createdAt: seededAt, lastTouchedAt: seededAt,
        };
        const guideMeta: MediaRelicMeta = {
          id: STARTER_RELIC_IDS.guide, chunkKey: '0_0',
          x: STARTER_ARCHIVE_POS.lectern.x, z: STARTER_ARCHIVE_POS.lectern.z,
          title: STARTER_GUIDE_TITLE, kind: 'text', form: 'book', ext: '.md',
          cid: guideCid, byteLength: guideBytes.byteLength,
          authorId: '0'.repeat(64), authorName: 'Town Archive', createdAt: seededAt, lastTouchedAt: seededAt,
        };
        if (!relics.has(lullabyMeta.id)) relics.set(lullabyMeta.id, lullabyMeta);
        if (!relics.has(guideMeta.id)) relics.set(guideMeta.id, guideMeta);
        const parsedLullaby = parseSmfMidiSafe(lullabyBytes);
        const baseArt = (id: string, name: string, catalogId: string, at: { x: number; z: number }, station: SemanticArtifact['station']): SemanticArtifact =>
          withResolvedPhysics({
            artifactId: id, name, catalogId, arena: 'plaza', activityKind: catalogId === 'gramophone' ? 'music' : 'read',
            parentKind: 'chunk_ground', parentId: '0_0', pos: { x: at.x, y: 0, z: at.z },
            creatorPeerId: '0'.repeat(64), holderPeerId: '0'.repeat(64), stateText: name,
            accessRule: 'public', portable: false, createdAt: 0, lastMutatedAt: 0, lastWitnessedAt: 0,
            recentWitnesses: [], historyTail: [], station,
          });
        starterMediaArtifacts.push(
          baseArt(STARTER_MEDIA_IDS.archive_desk, 'Archive Desk', 'archive_desk', STARTER_ARCHIVE_POS.archive_desk, { kind: 'archive_desk' }),
          baseArt(STARTER_MEDIA_IDS.gramophone, 'Gramophone', 'gramophone', STARTER_ARCHIVE_POS.gramophone, {
            kind: 'gramophone',
            gramophone: { ...emptyGramophone(), disc: lullabyMeta, durationSec: Math.max(1, parsedLullaby.totalDurationSec), playing: false, startedAt: null, loop: true },
          }),
          baseArt(STARTER_MEDIA_IDS.lectern, 'Lectern', 'lectern', STARTER_ARCHIVE_POS.lectern, {
            kind: 'lectern',
            lectern: { ...emptyLectern(), relic: guideMeta },
          }),
          baseArt(STARTER_MEDIA_IDS.bookshelf, 'Bookshelf', 'bookshelf', STARTER_ARCHIVE_POS.bookshelf, {
            kind: 'bookshelf',
            bookshelf: emptyBookshelf(),
          }),
        );
      }
      for (const c of chunks) ensureChunkDoc(c);
      mind.conversation.setOnTimeout((session) => {
        emit(sessionConvSignalPayload(actorId, session, 'bye', 'idle_timeout'));
      });
      await opts.transport.start();
      opts.transport.setChunks(currentChunk, chunks);
      announceSelf();
      if (extTransport.sendTransform) {
        transformTimer = setInterval(() => {
          if (opts.transport.peers().length > 0) sendTransformNow();
        }, TRANSFORM_INTERVAL_MS);
      }
      haulSweepTimer = setInterval(() => sweepDaemonHauls(), 500);
      (haulSweepTimer as { unref?: () => void }).unref?.();
      navTimer = setInterval(() => stepNavigation(), NAV_TICK_MS);
      (navTimer as { unref?: () => void }).unref?.();
      const stepMs = opts.nativeStepMs ?? 2_000;
      if (stepMs > 0) stepTimer = setInterval(() => void natives.step(), stepMs);
      const aeMs = opts.antiEntropyMs ?? ANTI_ENTROPY_MS;
      if (aeMs > 0) {
        antiEntropyTimer = setInterval(() => {
          const tnow = now();
          evictStaleActors(tnow);
          const peers = opts.transport.peers();
          if (peers.length === 0) return;
          for (const chunk of chunks) {
            const doc = ensureChunkDoc(chunk);
            const digest = {
              type: 'chunk_digest_gossip' as const,
              chunk,
              propCount: Math.min(doc.getMap('artifacts').size, 300),
              stateHash: chunkStateHash(doc),
              updatedAt: tnow,
            };
            const digestEnv = signer.sign(digest);
            for (const p of peersInterestedIn(chunk)) {
              opts.transport.send(p, digestEnv);
              sendStateVector(chunk, p);
            }
          }
        }, aeMs);
      }
      shepherdTimer = setInterval(() => {
        const tnow = now();
        const online = [
          { peerId, isDaemon: true },
          ...opts.transport.peers().map((id) => ({ peerId: id, isDaemon: cardOfPeer(id)?.runtime === 'headless_mcp' })),
        ];
        if (electChunkShepherd(online) !== peerId) return;
        const live = [...animals.values()].filter((a) => a.chunkKey === currentChunk);
        const posed = live.map((a) => ({ ...a, ...(animalWaypoints.get(a.id) ?? { x: a.x, z: a.z }) }));
        for (const [a, b] of findBreedingPairs(posed, tnow)) {
          if (livingCount(live) >= MAX_ANIMALS_PER_CHUNK) break;
          const born = createOffspring(a, b, tnow, peerId);
          const wrote = !isWebRtc || (
            writeChunkRecord(currentChunk, 'animals', born.parentA) !== null &&
            writeChunkRecord(currentChunk, 'animals', born.parentB) !== null &&
            writeChunkRecord(currentChunk, 'animals', born.baby) !== null
          );
          if (wrote) {
            animals.set(born.parentA.id, born.parentA);
            animals.set(born.parentB.id, born.parentB);
            animals.set(born.baby.id, born.baby);
          }
        }
        if (livingCount(live) < 3) lastEmptyAt ||= tnow;
        else lastEmptyAt = 0;
        const recovered = recoverySpawn(currentChunk, live, tnow, lastEmptyAt || undefined, peerId);
        if (recovered) {
          if (!isWebRtc || writeChunkRecord(currentChunk, 'animals', recovered) !== null) {
            animals.set(recovered.id, recovered);
            lastEmptyAt = 0;
          }
        }
        const points = posed.filter((a) => a.alive).map((a) => nextWanderWaypoint(a, tnow, posed));
        for (const pt of points) animalWaypoints.set(pt.id, { x: pt.x, z: pt.z });
        if (points.length) emit({ type: 'animal_waypoints', chunk: currentChunk, ts: tnow, shepherdPeerId: peerId, points });
      }, WAYPOINT_INTERVAL_MS);
    },
    stop: async () => {
      // Redeem or refund what is still waiting before the citizen state is flushed.
      sharedMutationGuard.settleAll();
      if (transformTimer) clearInterval(transformTimer);
      if (haulSweepTimer) clearInterval(haulSweepTimer);
      if (navTimer) clearInterval(navTimer);
      if (stepTimer) clearInterval(stepTimer);
      if (shepherdTimer) clearInterval(shepherdTimer);
      if (antiEntropyTimer) clearInterval(antiEntropyTimer);
      mind.conversation.dispose();
      incomingSyncFrames.clear();
      for (const r of chunkRefreshers.values()) r.cancel();
      chunkRefreshers.clear();
      await flushCitizenState().catch(warnCitizenStateSave);
      for (const w of pendingRedeems.values()) clearTimeout(w.timer);
      pendingRedeems.clear();
      for (const p of pendingProxies.values()) {
        clearTimeout(p.timer);
        p.resolve({ ok: false, reason: 'stopped' });
      }
      pendingProxies.clear();
      for (const tx of pendingMedia.values()) clearTimeout(tx.timer);
      pendingMedia.clear();
      unsubscribe();
      offTransform?.();
      offLinkUp?.();
      offInterest?.();
      offLinkDown?.();
      await chunkStore.dispose().catch((err: unknown) => {
        const failures = (err as { failures?: Array<{ chunk?: string }> }).failures ?? [];
        const keys = failures.map((failure) => failure.chunk).filter(Boolean).join(', ');
        console.warn(`[chunkStore] 关闭前落盘失败${keys ? `: ${keys}` : ''}`, err);
      });
      for (const firewall of chunkFirewalls.values()) firewall.destroy();
      chunkFirewalls.clear();
      for (const doc of chunkDocs.values()) doc.destroy();
      chunkDocs.clear();
      await opts.transport.stop();
    },
    readResource,
    callTool,
    /** Fires when a strike actually lands on this citizen, so a host can react at once. */
    onAttacked: (listener: (attacker: { actorId: string; name: string }) => void): (() => void) => {
      attackListeners.add(listener);
      return () => void attackListeners.delete(listener);
    },
    onChat: (listener: (event: DaemonChatEvent) => void): (() => void) => {
      chatListeners.add(listener);
      return () => { chatListeners.delete(listener); };
    },
    stepNatives: () => natives.step(),
    /** Deterministically advance an active interpolated goto traversal (same path as the nav timer). */
    stepNavigation: (at?: number) => stepNavigation(at),
    setWatch: (watchChunks: ChunkKey[]) => {
      extTransport.setWatch?.([...watchChunks]);
    },
    setQuizzable: (enabled: boolean) => {
      isQuizzableNow = Boolean(enabled);
    },
    /** Snapshot export compatible with IPFS/Nostr archival pinning */
    exportSnapshot: async () => {
      const payload = Buffer.from(JSON.stringify({
        chunk: currentChunk,
        props: derivedProps().map((p) => ({ id: p.id, kind: p.kind, label: p.label, pos: p.pos, chunk: p.chunk, activationState: p.activationState, creatorPeerId: p.creatorPeerId, createdAt: p.createdAt })),
        board, ts: now(),
      }), 'utf8');
      return opts.storage.exportSnapshot?.(currentChunk, payload);
    },
  };
};

export type DaemonCitizen = Awaited<ReturnType<typeof createDaemonCitizen>>;
export { resolveNodeWebSocket, type ResolvedWebSocket } from './adapters/wsFallback.js';
export {
  CITIZEN_PRESETS,
  DEFAULT_OLLAMA_BASE_URL,
  DEFAULT_STATE_DIR,
  citizenPaths,
  ensureGitignore,
  findManifestPath,
  loadManifest,
  renderManifestJson,
  renderManifestYaml,
  slugifyCitizenId,
  validateManifest,
  type CitizenManifest,
  type FleetLlmConfig,
  type FleetManifest,
} from './fleet/manifest.js';
export {
  createConcurrencyQueue,
  preflightLlm,
  probeLlmModels,
  type ConcurrencyQueue,
  type LlmPreflightVerdict,
  type LlmProbeResult,
} from './fleet/llmQueue.js';
export {
  buildAgentMessages,
  buildAutonomousSnapshot,
  buildProxyReplyMessages,
  createAutonomousAgentLoop,
  parseAgentDecision,
  type AgentLoopOptions,
  type AutonomousSnapshot,
} from './fleet/agentLoop.js';
export { fenceWorldText } from 'tabtown-core';
export {
  getFleetStatus,
  preflightFleet,
  readFleetLogs,
  startDetachedFleet,
  startFleet,
  stopDetachedFleet,
  type FleetCitizenEntry,
  type FleetPidRecord,
  type FleetStatusInfo,
  type RunningFleet,
  type StartFleetOptions,
} from './fleet/runner.js';
export {
  formatDoctorReport,
  runDoctor,
  type DoctorCheck,
  type DoctorOptions,
  type DoctorReport,
} from './fleet/doctor.js';
export { runInit, type InitOptions, type InitResult } from './fleet/initWizard.js';
