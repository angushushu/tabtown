import { addressedTo, FACE_TO_FACE_M, MAX_CONVERSATION_DISTANCE_M } from '../../packages/core/src/agent/conversation';
import { checkActiveNavigationTarget, resolveGotoTarget, type GotoResolution } from '../../packages/core/src/agent/pathfinding';
import { artifactToLandmarkBase, isLandmarkEligible } from '../../packages/core/src/protocol/landmarks';
import {
  formatSmallvilleObjectLine,
  gardenStateAt,
  getSmallvilleTemplate,
  inferActivityKind,
  isNearActiveMic,
  isNearCampfire,
} from '../../packages/core/src/protocol/smallvilleCatalog';
import {
  canAcceptBallotCommit,
  canAcceptBallotReveal,
  computeCommitHash,
  generateSaltHex,
  tallyBallot,
  type BallotCommit,
  type BallotPoll,
  type BallotReveal,
} from '../../packages/core/src/protocol/commitReveal';
import {
  computeChunkMerkleRoot,
  signCheckpoint,
  verifyCheckpoint,
  type ChunkCheckpoint,
} from '../../packages/core/src/protocol/checkpoint';
import {
  createDeviceCert,
  createKeyRotation,
  verifyDeviceCert,
  verifyKeyRotation,
  type DeviceCert,
} from '../../packages/core/src/protocol/identityCert';
import {
  powChallengeForArtifact,
  powChallengeForBallot,
  powChallengeForVote,
  resolvePowBits,
  shouldRequireArtifactPow,
  solvePow,
  verifyPow,
  type PowStamp,
} from '../../packages/core/src/protocol/pow';
import {
  computeCid,
  inferRelicForm,
  isMediaRelicMeta,
  normalizeExt,
  STARTER_ARCHIVE_POS,
  STARTER_GUIDE_MD,
  STARTER_GUIDE_TITLE,
  STARTER_LULLABY_TITLE,
  STARTER_MEDIA_IDS,
  STARTER_RELIC_IDS,
  validatePointerUri,
  validateRelicPayload,
  type MediaRelicMeta,
  type RelicForm,
  type RelicKind,
} from '../../packages/core/src/protocol/mediaRelic';
import { itemIdForRelicForm } from '../../packages/core/src/protocol/items';
import {
  BOOKSHELF_CAPACITY,
  emptyBookshelf,
  emptyGramophone,
  emptyLectern,
  evaluateGramophoneState,
} from '../../packages/core/src/protocol/stations';
import { buildStarterLullabyMidi, parseSmfMidi, parseSmfMidiSafe } from '../../packages/core/src/protocol/midiParser';
import { createSpatialGramophoneController } from '../audio/gramophoneAudio';
import { playHarvestPop, playHaulDrop, playHaulRotate, playHaulStrain, playLampClick, playVinylNeedle, playWarmChord, playWaterChime } from '../audio/foley';
import { defaultMediaBlobStore } from '../state/mediaBlobStore';
import { createMediaTransfer, type MediaTransferMessage } from '../state/mediaTransfer';
import { buildPlayerSnapshot, createPlayerPersistence, hydratePlayerState, loadPlayerState, type PersistedPlayerStateV1 } from '../state/playerPersistence';
import { buildChronicleEntries } from '../state/chronicle';
import { kvGet } from '../crypto/idb';
import { floorAt } from '../world/blockWalls';
import { mountedMicroGroups } from '../world/microTransforms';
import { heightAt } from '../world/relief';
import { resolveCarriedArtifactPlacement } from '../world/directActions';
import { markChunkObstaclesDirty } from '../world/route';
import { createCoalescedScheduler } from '../state/syncCoalesce';
import { naturalWonderBaseEntry } from '../world/worldSeeds';
import { cachedSeedArtifacts } from '../world/seedCache';
import { forgetActorLabelCache } from '../world/actorLabelCache';
import { filterHiddenArtifacts, hiddenArtifactIds, hideArtifactLocally, unhideArtifactLocally } from '../state/hiddenArtifacts';
import { pointer } from '../world/pointer';
import { describeCommandError } from './commandCopy';
import { keyLabel } from '../state/keymap';
import { pickReviveItem, reviveFailureText } from './reviveItem';
import { canSoloCrawlHome, hasNearbyRescuer, soloEscapeDropQty, soloEscapeRemainingMs, SOLO_ESCAPE_HP } from './soloEscape';
import {
  applyHaulRotation,
  checkHaulPlacementBlocked,
  clampHaulOffset,
  evaluateSession,
  haulPlacementReason,
  nudgeHaulOffset,
  resolveRotatedAgainstBuildings,
  snapHaulCardinal,
  stepHaulRotation,
  type HaulSession,
} from './haulRuntime';
import {
  applyArtifactDamage,
  applyArtifactRepair,
  canHaulArtifact,
  canPocketArtifact,
  computeArtifactDamage,
  computeSalvageDrops,
  DAMAGE_COOLDOWN_MS,
  HAUL_POSE_INTERVAL_MS,
  isCivicLandmark,
  resolveArtifactPhysics,
  slottedRelicsOf,
  withResolvedPhysics,
} from '../../packages/core/src/protocol/physics';
import {
  resolveArtifactCollider,
  type PlacedCollider,
} from '../../packages/core/src/protocol/collision';
import { artifactWorldPos } from '../../packages/core/src/protocol/artifactView';
import { isArtifactSolid } from '../../packages/core/src/protocol/artifactSolid';
import { resolveCollisions, setLiveColliderProvider, type Collider } from '../world/layout';
import { isSeedBuildingInPlace, seedFootprintOf } from '../../packages/core/src/seeds/staticObstacles';
import { actorVisualSnapshot } from '../world/actorVisualDebug';
import { createAgentController } from '../agent/agentController';
import { browserArtifactCopy, browserItemLabel } from '../agent/artifactText';
import { itemName } from './itemCopy';
import { actorDisplayName } from './actorCopy';
import type { EngineConfig } from '../agent/types';
import { clipAtSentence, stripThinking, TRACE_REPLAY_COUNT, TRACE_SUMMARY_LOCAL_CHARS, TRACE_SUMMARY_WIRE_CHARS } from '../../packages/core/src/thinking';
import { kvSet } from '../crypto/idb';
import { closeStartupWrites, isStartupWriteClosed } from '../crypto/writeGate';
import { sanitizeName, saveIdentity, type Identity } from '../crypto/identity';
import { createSigner } from '../crypto/signing';
import { createSovereignIdentity, saveSovereignIdentity, setSovereignDeployment, type SovereignIdentity } from '../crypto/sovereign';
import { createAoiManager, type AoiChange } from '../net/aoiManager';
import { type ServeMode } from '../net/policy';
import type { RelayConfig } from '../net/relays';
import { probeReach } from '../net/reach';
import type { TurnServer } from '../net/turn';
import { createTransport, type AuthedLink } from '../net/transport';
import type { ReputationState } from '../net/reputation';
import { buildAgentCard } from './agentCard';
import { actorIdFor, isActorOn, speaksFor, createMovementValidator, createRateLimiter, isValidTransit, RATE_RULES } from '../net/validator';
import { actors, applyTransform, createActor, interpolateRemotes, toPacket, type ActorRuntime } from '../state/actors';
import { pushArc } from '../state/arcs';
import { hasLiveModel, patchIfChanged, patchTown, pushChat, showToast, useTownStore, type ChatEntry, type TownState } from '../state/useTownStore';
import type { PreferenceChange } from '../state/preferences';
import { packMemorySlice, parseMemorySlice } from '../state/memorySlice';
import { clarityAt, clarityStep, garble } from '../state/hearing';
import { requiredOf } from '../state/overlays';
import { pushRipple } from '../state/ripples';
import { createYjsWorld, type Restoration } from '../state/yjsWorld';
import { computeMetabolicSnapshot, evaluateConstraint, mutateArtifactIfAllowed, recordWitnessReceipt, transferArtifactIfAllowed, validateAndCreateArtifact, type WitnessReceipt } from '../../packages/core/src/protocol/v2_1';
import {
  addSlotToInventory,
  canOpenContainer,
  CONTAINER_BASE_DURABILITY,
  CONTAINER_RANGE_M,
  craftItemInInventory,
  equipInventorySlot,
  GATHER_RANGE_M,
  GIVE_RANGE_M,
  heldItemIdOf,
  PICKUP_RANGE_M,
  pickKoDrops,
  removeSlotFromInventory,
  RESOURCE_RESPAWN_MS,
  consumeItemCount,
  resourceNodesForChunk,
  retainUnspilledSlots,
  spillContainerSlots,
  stowOrDrop,
  type ContainerKind,
  type ContainerLockKind,
  type CraftableItemId,
  type GroundItemRecord,
  type ItemId,
  type ItemSlot,
  type PhysicalContainer,
} from '../../packages/core/src/protocol/items';
import { canReviveItem, DISTRESS_COOLDOWN_MS, DISTRESS_RANGE_M, REVIVE_RANGE_SLACK_M, WEAK_HP } from '../../packages/core/src/protocol/vitals';
import { SYSTEM_PEER } from '../../packages/core/src/protocol/world';
import {
  applyHarvestPlot,
  canHarvestPlot,
  CROP_REACH_M,
  cropTypeForSeed,
  evaluateCropStage,
  harvestYieldsOf,
  isCorePlantable,
  makeCropPlotId,
  PLANT_RANGE_M,
  seedItemForCrop,
  type CropPlotRecord,
  type CropType,
} from '../../packages/core/src/protocol/farming';
import {
  applyCollectAnimal,
  applyFeedAnimal,
  applyHuntAnimal,
  COLLECT_RANGE_M,
  createOffspring,
  electChunkShepherd,
  FEED_RANGE_M,
  findBreedingPairs,
  HUNT_RANGE_M,
  isFavoriteFood,
  livingCount,
  MAX_ANIMALS_PER_CHUNK,
  nextWanderWaypoint,
  recoverySpawn,
  WAYPOINT_INTERVAL_MS,
  yieldReady,
  type AnimalRecord,
} from '../../packages/core/src/protocol/ecology';
import { isPlantableGround } from '../world/layout';
import { poseOf, setWaypoint, syncSeedPoses } from '../world/ecologyRuntime';
import { consumeFromPack, craftWorkbenchRecipe, decaySelf, insertSmelterSlot, stationOf, takeSmelterSlot, validateRevive, vitalsFromStore, addSlotToInventory as addStack } from './survival';
import {
  buildIncidentEvidence,
  createPoiseTracker,
  DAMAGE_PROP_RANGE_M,
  DAMAGE_PROP_STAMINA_COST,
  HEAR_COMBAT_RADIUS_M,
  HEAR_PILFER_RADIUS_M,
  MAX_POISE,
  MAX_STAMINA,
  PILFER_RANGE_M,
  POISE_REGEN_DELAY_MS,
  POISE_REGEN_PER_SEC,
  propDamageFor,
  STAMINA_REGEN_PER_SEC,
  STRIKE_RANGE_M,
  type IncidentEvidence,
} from '../../packages/core/src/protocol/conflict';
import { BLUEPRINT_SPECS, blueprintCells } from '../../packages/core/src/protocol/blueprints';
import type { SemanticArtifact, AgentCard, ArtifactAccessRule, ArtifactParentKind, BeckonIntent, BulletinNote, ChatPayload, ChunkKey, EphemeralTransformPacket, LinkPayload, MetabolicSnapshot, PeerId, PortalTransit, SignedClaim, SignedEnvelope, Vec3 } from '../types/protocol';
import {
  ACTOR_TIMEOUT_MS,
  BUBBLE_MS,
  CHUNK_SIZE,
  chunkAt,
  chunkCenter,
  MAX_BELL_TEXT,
  MAX_CHAT_LENGTH,
  PROXIMITY_RADIUS,
  TRANSFORM_HZ, RITUAL_RADIUS } from '../types/world';
import { LANDMARKS, portalArrival } from '../world/layout';
import { createArchaeology } from './archaeology';
import type { StrikeError } from '../../packages/core/src/protocol/strike';
import { createCombat } from './combat';
import { createBackpack } from './backpack';
import { createBuilder, TOWN_CHUNK } from './builder';
import { createMason } from './mason';
import { createExchange } from './exchange';
import { createFirstSeen } from './firstSeen';
import { createMaterials } from './materials';
import { createDelegation, type StoredDelegation } from './delegation';
import { createMemoryKeeper } from './memoryKeeper';
import { createBody } from './body';
import { setCollisionBlockObserver, type MoveTarget } from './movement';
import { PIANO_HEAR_RANGE_M, DISTRESS_HEAR_RANGE_M, CROUCH_STEALTH_RANGE_M, CHAT_PROXIMITY_RADIUS_M, collectHeardSounds, rankArtifactsBySalience } from '../../packages/core/src/protocol/salience';
import { summarizeStationForAgents } from '../../packages/core/src/protocol/stations';
import { emptyInventory, BACKPACK_SLOTS, type ActorInventory } from '../../packages/core/src/protocol/items';
import { claimableOutputOf, createOutputClaimCoordinator, OUTPUT_CLAIM_WINDOW_MS, type OutputClaimCoordinator } from '../../packages/core/src/protocol/production';
import { outputClaimWinnerFor } from '../../packages/core/src/protocol/artifactClaims';
import { artifactMutatePayload } from '../../packages/core/src/protocol/artifactMutate';
import { homeChunkOf } from '../../packages/core/src/protocol/artifactSync';
import { encodeBuildingRot } from '../../packages/core/src/protocol/townWorldSeeds';
import { MAX_ARTIFACTS_PER_AUTHOR } from '../../packages/core/src/protocol/constants';
import { redeemOutputClaim } from '../../packages/core/src/protocol/outputClaimFlow';
import { createSharedMutationCoordinator, sharedRecordRevision, SHARED_MUTATION_WINDOW_MS, type SharedMutationStamp } from '../../packages/core/src/protocol/sharedResource';
import { withSharedOp } from '../../packages/core/src/protocol/sharedOps';
import { resolveInteractionRadius } from '../../packages/core/src/protocol/traits';
import { createHaulLease, evaluateHaulLease, isHaulLeaseActive, refreshHaulLease, renewHaulLeaseOnReceipt } from '../../packages/core/src/protocol/haulLease';
import { type TraitActionId, type WorldActorContext, type WorldCommand, type WorldCommandOutcome, type WorldCommandSnapshot, type WorldCommandValidation } from '../../packages/core/src/protocol/commands';
import { browserCommandEntryOf, runBrowserWorldCommand, validateBrowserWorldCommand, type BrowserCommandEntry } from './worldCommandGateway';
import { seatNear } from './seats';
import { createAutopilot, RESUME_MS } from './autopilot';
import { playEffect } from './sounds';
import { castsResident, castsSelf, cleanCasting, saveCasting, type Casting } from '../state/cast';
import { createMutualAid } from './mutualAid';
import { createNatives, type NativeDraft } from './natives';
import { createNativeStage } from './nativeStage';
import { cleanRental, saveRental } from '../state/rental';
import { stageOf } from '../state/decay';
import type { ComputeRentalConfig, NativeId } from '../../packages/core/src/protocol/v2_2';
import { createOwnDevices, type StoredDevices } from './ownDevices';
import { arrivalOf, effectivePortals, gateNear, isTownAnchor, portalForArtifact } from './portals';
import { createPostcards } from './postcards';
import { charactersWithin, crosshairSpots, cycleNearbyTarget, findNearby } from './proximity';
import { createQuizPool } from './quizPool';
import { createRecital } from './recital';
import { createRitual } from './ritual';
import { createSocial, type StoredMutes } from './social';
import { createTuring, type Guess } from './turing';
import { createVoice } from './voice';
import { createZone } from './zone';
import { t } from '../i18n';
import { guardReadOnly } from './readOnlyGuard';

const STATS_MS = 500;
const RITUAL_TICK_MS = 200;
const MAX_STEP_S = 0.1;
/** 本人、一位居民、两位帮手，报时人另带一对小精灵 */
const MAX_ACTORS_PER_PEER = 6;
const ANTI_ENTROPY_MS = 20_000;
const PORTAL_COOLDOWN_MS = 5_000;
/** 先让已签名的传送事件抵达，再发送新坐标 */
const PORTAL_LEAD_MS = 200;
const TALK_RADIUS = 8;
const BECKON_MS = 2_500;
const IDLE_TALK_RULE = { limit: RATE_RULES.chat.limit - 2, windowMs: RATE_RULES.chat.windowMs };
const BECKON_COOLDOWN_MS = 3_000;
const NATIVE_STEP_MS = 2_000;
/** 真人在这个距离内开口，身边的原住民会听进去 */
const NATIVE_EARSHOT_M = 8;
const REDEEMED_KEY = 'tabtown-native-redeemed';
const RITUAL_HAIL_M = 12;
/** 走到线索附近即视为找到；久未抵达则指引线自行消散 */
const LEAD_REACHED_M = 4;
const LEAD_TTL_MS = 5 * 60_000;
/** 同一位旅人的光波间隔，防止有人反复灌入数据刷屏 */
const RIPPLE_COOLDOWN_MS = 30_000;
/** 等新区块从 IndexedDB 载入后再与见闻比对 */
const CHUNK_SETTLE_MS = 1_500;
export const SEEDING_KEY = 'is-seeding';

export interface StoredTownState {
  mutes: StoredMutes;
  reputation: Partial<ReputationState>;
  isSeeding: boolean;
  delegation: StoredDelegation;
  devices: StoredDevices;
  /** 本次标签页会话的随机标识 */
  device: string;
  turn: readonly TurnServer[];
  materials: unknown;
  claims: unknown;
  sovereign?: SovereignIdentity | null;
  /** 停用后仍留在本机的公民公钥，供设置页删除 */
  sovereignKeyPeerId?: PeerId | null;
  roomId?: string;
  /** 启动前从 IndexedDB/localStorage 预载的本地玩家个人状态 */
  playerState?: PersistedPlayerStateV1 | null;
}

export const createTownClient = (initialIdentity: Identity, relays: RelayConfig, stored: StoredTownState) => {
  let identity = initialIdentity;
  let sovereign: SovereignIdentity | null = stored.sovereign ?? null;
  const sovereignSigner = sovereign ? createSigner(sovereign.secretKeyHex) : null;
  patchTown({ sovereignPeerId: sovereign?.peerId ?? null, sovereignKeyPeerId: sovereign?.peerId ?? stored.sovereignKeyPeerId ?? null });
  const signer = createSigner(identity.secretKeyHex);
  const { peerId } = signer;
  const { device } = stored;
  const movement = createMovementValidator();
  const chatLimiter = createRateLimiter();
  const timers: ReturnType<typeof setInterval>[] = [];
  const joystick = { x: 0, y: 0 };
  let nextPortalAt = 0;
  let beckonUntil = 0;
  let leadUntil = 0;
  let isTyping = false;
  let settleTimer: ReturnType<typeof setTimeout> | undefined;
  let engineConfig: EngineConfig = { tier: 0 };
  let lastSentAt = 0;
  let lastBeat = performance.now();

  const zone = createZone(signer, () => transport, device, {
    beacon: () => natives.all().filter((n) => n.chunk === aoi.current())
      .map((n) => ({ nativeId: n.nativeId, stateVersion: n.stateVersion, sponsorWeight: n.sponsorClaimIds.length })),
    onBeacon: () => natives.discover(),
  });
  const social = createSocial(stored.mutes, {
    peerId, transport: () => transport, currentChunk: () => aoi.current(), reputation: () => aid.reputation, opinion: (id) => delegation.opinion(id),
  });
  let trustedByHolder: ((holder: PeerId) => ReadonlySet<PeerId> | undefined) | undefined;
  const world = createYjsWorld({
    signer,
    links: () => transport.links(),
    send: (link, payload) => transport.send(link, payload),
    onChange: () => remoteWorldSync.schedule(),
    onRestored: (restoration) => onRestored(restoration),
    onServed: (link) => aid.onSeeded(link.peerId),
    onCold: (payload, link) => backpack.onCold(payload, link),
    roomId: stored.roomId,
    trustedBy: (holder) => trustedByHolder?.(holder),
  });
  const aid = createMutualAid(stored.reputation, {
    peerId,
    selfActorId: actorIdFor(peerId, 'self', device),
    priorityOf: (id, hasClaim) => delegation.priority({
      score: aid.reputation.standing(id).score, isTrusted: aid.reputation.isTrusted(id), opinion: delegation.creditOf(id), hasClaim,
    }),
    transport: () => transport,
    agents: () => agents,
    chunk: () => aoi.current(),
    isMuted: social.isMuted,
    isHosting: () => useTownStore.getState().isHosting,
    isBusy: (targetActorId) => agents.isBusy(targetActorId),
    roomId: stored.roomId,
    onProxyTimeout: (requestId) => {
      exchange.onServed(requestId, false);
      showToast(t('对方没有回应，请稍后再试'));
    },
  });
  const backpack = createBackpack({
    world: () => world,
    transport: () => transport,
    peerId,
    isSeeding: () => useTownStore.getState().isSeeding,
    onSeeded: aid.thankSeeder,
    onServed: aid.onSeeded,
    onRuins: (link, digest) => archaeology.onRuins(link, digest),
    roomId: stored.roomId,
  });
  backpack.load().catch((err: unknown) => console.warn('[backpack] 读取失败', err));

  const delegation = createDelegation(stored.delegation, {
    peerId, transport: () => transport, displayName: () => identity.displayName,
    stances: () => ({ trusted: aid.reputation.pinned(), muted: social.mutedList() }),
  });
  trustedByHolder = (holder) => delegation.trustedBy(holder);

  /** 灯塔 = 邻居们的回执达标，且此刻仍愿意托管智能体或保存备份 */
  const isLighthouse = () => {
    const { isHosting, isSeeding } = useTownStore.getState();
    return (isHosting || isSeeding) && aid.reputation.standing(peerId).isLighthouse;
  };
  const builder = createBuilder(world, peerId, { isLighthouse, isBuiltOver: (x, z, radius) => mason.isBuiltOver(x, z, radius) });

  // ---------- v3.5/v3.6 Unified Lost Media Archive (strictly cold/hot separated from Yjs) ----------
  let starterRelics: MediaRelicMeta[] = [];
  let starterMediaArtifacts: SemanticArtifact[] = [];
  const peerRelics = new Map<string, MediaRelicMeta>();
  const relicTouchOverlay = new Map<string, { lastTouchedAt: number; pointerVerifiedAt?: number }>();
  const spatialGramophone = createSpatialGramophoneController({
    onError: (kind) => {
      if (kind === 'no_seeders') showToast(t('当前无在线做种节点，无法读取唱片音频'));
      else showToast(t('无法解析此 MIDI 文件（未检测到有效音符）'));
    },
  });
  const unlockAudioOnce = () => {
    spatialGramophone.unlock();
    globalThis.removeEventListener?.('pointerdown', unlockAudioOnce);
    globalThis.removeEventListener?.('keydown', unlockAudioOnce);
  };
  globalThis.addEventListener?.('pointerdown', unlockAudioOnce, { once: true });
  globalThis.addEventListener?.('keydown', unlockAudioOnce, { once: true });

  const syncSpatialGramophones = () => {
    const gramophones = useTownStore.getState().artifacts
      .filter((a) => a.station?.kind === 'gramophone' && a.pos)
      .map((a) => ({
        artifactId: a.artifactId,
        x: a.pos!.x,
        z: a.pos!.z,
        state: a.station!.kind === 'gramophone' ? a.station!.gramophone : emptyGramophone(),
      }));
    spatialGramophone.sync(self.pos, gramophones, async (cid) => {
      const local = await defaultMediaBlobStore.get(cid);
      if (local) return local;
      return mediaTransfer.requestBlob(cid, 1_500);
    });
  };
  const gramophoneTimer = setInterval(syncSpatialGramophones, 400);
  void gramophoneTimer;
  const mediaTransfer = createMediaTransfer({
    store: defaultMediaBlobStore,
    sendToPeer: (targetPeerId, msg) => {
      const link = transport.linkOf(targetPeerId);
      if (link) transport.send(link, msg as LinkPayload);
    },
    broadcast: (msg) => {
      for (const link of transport.links()) transport.send(link, msg as LinkPayload);
    },
    onSeedersChange: (cid, count) => {
      patchTown((s) => ({
        mediaSeedersByCid: { ...s.mediaSeedersByCid, [cid]: count },
      }));
    },
    onLostRediscovered: (cid) => {
      const found = useTownStore.getState().relics.find((r) => r.cid === cid);
      if (found) {
        const ts = Date.now();
        patchTown((s) => ({
          rediscoveredRelics: [
            ...s.rediscoveredRelics.slice(-39),
            { id: `${cid}:${Math.floor(ts / 60_000)}`, cid, title: found.title, ts },
          ],
        }));
        showToast(t('重获失落媒体信号：{0}！', found.title));
      }
    },
  });

  const remoteWorldSync = createCoalescedScheduler(64, () => syncWorldView());
  // ---------- P0-1 deterministic shared-resource redemption guard ----------
  const sharedMutationGuard = createSharedMutationCoordinator({
    hasPeers: () => transport.links().length > 0,
    windowMs: SHARED_MUTATION_WINDOW_MS,
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
    currentRaw: (stamp) => world.rawEntry(stamp.chunk, stamp.collection, stamp.id),
  });
  const sharedMutationStamp = (
    collection: SharedMutationStamp['collection'],
    chunk: ChunkKey,
    id: string,
    revision: number,
    opId: string,
  ): SharedMutationStamp => ({
    collection, chunk, id, actorPeerId: peerId, revision, opId,
  });
  const newSharedOpId = (): string => crypto.randomUUID().slice(0, 13);
  const sharedMutationLose = (message: string) => {
    syncWorldView();
    showToast(message);
  };
  const nextSharedTime = (previous: number): number => Math.max(Date.now(), previous + 1);
  const artifactWriteErrorText = (fallback = t('写入失败，操作未生效')): string => {
    const reason = world.artifactWriteError();
    if (reason === 'full_author') return t('这个区块你已经摆了 {0} 件，先拆一件', MAX_ARTIFACTS_PER_AUTHOR);
    if (reason === 'full_chunk') return t('这个区块已经摆满了');
    return fallback;
  };
  // 未变化的 artifact 复用旧对象：否则每次世界同步都会让所有 React.memo 世界节点失效并整层重渲染。
  const artifactIdentity = new Map<string, { source: SemanticArtifact; sig: string; stable: SemanticArtifact }>();
  /** Last complete record of artifacts carried in the local backpack, even after their home chunk leaves the AOI window. */
  const carriedArtifactCache = new Map<string, SemanticArtifact>();
  const updateCarriedPins = () => {
    const state = useTownStore.getState();
    const carriedIds = new Set<string>();
    for (const slot of state.inventory.slots) if (slot?.kind === 'artifact') carriedIds.add(slot.artifactId);
    const chunksToPin = new Set<ChunkKey>();
    for (const artifact of state.artifacts) {
      if (carriedIds.has(artifact.artifactId)) chunksToPin.add(homeChunkOf(artifact));
    }
    for (const id of carriedIds) {
      const cached = carriedArtifactCache.get(id);
      if (cached) chunksToPin.add(homeChunkOf(cached));
    }
    world.setPinnedChunks([...chunksToPin]);
  };
  const artifactSignature = (artifact: SemanticArtifact): string =>
    JSON.stringify(artifact, (key, value) => (key === 'physics' ? undefined : value));
  const resolveOnce = (artifact: SemanticArtifact): SemanticArtifact =>
    artifact.physics ? artifact : withResolvedPhysics(artifact);
  const stabilizeArtifact = (artifact: SemanticArtifact): SemanticArtifact => {
    const hit = artifactIdentity.get(artifact.artifactId);
    if (hit && hit.source === artifact) return hit.stable;
    const sig = artifactSignature(artifact);
    if (hit && hit.sig === sig) {
      hit.source = artifact;
      return hit.stable;
    }
    artifactIdentity.set(artifact.artifactId, { source: artifact, sig, stable: artifact });
    return artifact;
  };
  // P3.3 同步门控：窗口、打开区块的视图引用、活跃搬运、可见性行（peers）与关系覆盖层全部未变，
  // 且上次发布的切片仍是 store 中的同一引用时，整段重建（O(N) 过滤/映射 + 深比较）可以跳过。
  type WorldViewGate = {
    keys: readonly string[];
    views: readonly unknown[];
    deps: readonly unknown[];
    artifacts: readonly SemanticArtifact[];
    published: readonly (readonly [string, unknown])[];
  };
  let worldViewGate: WorldViewGate | null = null;
  const sameRefs = (a: readonly unknown[], b: readonly unknown[]): boolean => {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
    return true;
  };
  const publishedIntact = (gate: WorldViewGate): boolean => {
    const state = useTownStore.getState() as unknown as Record<string, unknown>;
    return gate.published.every(([key, value]) => state[key] === value);
  };
  const syncWorldView = () => {
    remoteWorldSync.cancel();
    world.flushView();
    const town = world.view(TOWN_CHUNK);
    const curChunk = aoi.current();
    const windowKeys = aoi.window();
    const hiddenIds = hiddenArtifactIds();
    const hiddenSig = hiddenIds.join('\u0001');
    const carriedIds = new Set<string>();
    for (const slot of useTownStore.getState().inventory.slots) {
      if (slot?.kind === 'artifact') carriedIds.add(slot.artifactId);
    }
    const carriedSig = [...carriedIds].join('\u0001');
    const gateKeys: ChunkKey[] = [...windowKeys, TOWN_CHUNK, curChunk];
    const gateViews = gateKeys.map((key) => world.view(key));
    const gateDeps: unknown[] = [useTownStore.getState().activeHauls, useTownStore.getState().peers, starterRelics, starterMediaArtifacts, hiddenSig, carriedSig];
    for (const [id, relic] of peerRelics) gateDeps.push(id, relic);
    for (const [id, touch] of relicTouchOverlay) gateDeps.push(id, touch);
    const gate = worldViewGate;
    if (gate && sameRefs(gate.keys, gateKeys) && sameRefs(gate.views, gateViews) && sameRefs(gate.deps, gateDeps) && publishedIntact(gate)) {
      // 门控命中：输入未变，切片保持原引用；仅重跑非切片副作用。
      patchIfChanged('hiddenArtifactIds', hiddenIds);
      const hitDestroyed = new Set(
        world.allArtifacts()
          .filter((a) => a.dismantled || (a.physics?.durability ?? 1) <= 0)
          .map((a) => a.artifactId),
      );
      patchIfChanged('removedArtifactIds', [...new Set([...hitDestroyed, ...hiddenIds])]);
      observeOutputClaims(gate.artifacts);
      mason.sync();
      natives.sync();
      if (windowKeys.includes(TOWN_CHUNK)) exchange.onDisputes(town.disputes);
      return;
    }
    const published: [string, unknown][] = [];
    const publish = <K extends keyof TownState>(key: K, value: TownState[K]) => {
      patchIfChanged(key, value);
      published.push([key, useTownStore.getState()[key]]);
    };
    const visible = (n: BulletinNote) => !social.isHidden(n.authorPeerId);
    // yjsWorld 已经解析过物理属性；种子缓存也在入库前解析，缺失时只补一次。
    const crdtArtifacts = world.allArtifacts()
      .map(resolveOnce)
      .filter((a) => !social.isHidden(a.creatorPeerId));
    const destroyedIds = new Set(crdtArtifacts.filter((a) => a.dismantled || (a.physics?.durability ?? 1) <= 0).map((a) => a.artifactId));
    const removedIds = new Set<string>([...destroyedIds, ...hiddenIds]);
    const mergedMap = new Map<string, typeof crdtArtifacts[number]>();
    for (const a of crdtArtifacts) {
      if (destroyedIds.has(a.artifactId)) continue;
      const prev = mergedMap.get(a.artifactId);
      if (!prev || a.lastMutatedAt >= prev.lastMutatedAt) mergedMap.set(a.artifactId, a);
    }
    const existingIds = new Set([...mergedMap.keys(), ...destroyedIds]);
    for (const chunkKey of aoi.window()) {
      // Loaded archive stations carry the starter disc/book. Prefer them over empty world seeds,
      // while signed state (including an ejected disc or dismantled station) always wins.
      if (chunkKey === '0_0') {
        for (const sm of starterMediaArtifacts) {
          // yjsWorld already lists untouched (empty) seeds; only a real signed change outranks the stocked one.
          const live = mergedMap.get(sm.artifactId);
          if (destroyedIds.has(sm.artifactId) || (live && live.lastMutatedAt > 0)) continue;
          mergedMap.set(sm.artifactId, resolveOnce(sm));
          existingIds.add(sm.artifactId);
        }
      }
      // 纯函数种子按区块缓存，同一批种子对象跨同步复用（不再每次重建对象/时间戳）。
      for (const seeded of cachedSeedArtifacts(chunkKey)) {
        if (existingIds.has(seeded.artifactId)) continue;
        mergedMap.set(seeded.artifactId, seeded);
        existingIds.add(seeded.artifactId);
      }
    }
    const nextGround = world.allGroundItems();
    const nextContainers = world.allContainers();
    const nextCrops = aoi.window().flatMap((key) => world.view(key).crops);
    const nextAnimals = aoi.window().flatMap((key) => world.view(key).animals);
    const mergedRelics = new Map<string, MediaRelicMeta>();
    for (const r of starterRelics) mergedRelics.set(r.id, r);
    for (const r of peerRelics.values()) {
      if (social.isHidden(r.authorId)) continue;
      const prev = mergedRelics.get(r.id);
      if (!prev || r.lastTouchedAt >= prev.lastTouchedAt) mergedRelics.set(r.id, r);
    }
    for (const r of world.allRelics()) {
      if (social.isHidden(r.authorId)) continue;
      const prev = mergedRelics.get(r.id);
      if (!prev || r.lastTouchedAt >= prev.lastTouchedAt) mergedRelics.set(r.id, r);
    }
    for (const [id, touch] of relicTouchOverlay) {
      const cur = mergedRelics.get(id);
      if (!cur || touch.lastTouchedAt <= cur.lastTouchedAt) continue;
      mergedRelics.set(id, {
        ...cur,
        lastTouchedAt: touch.lastTouchedAt,
        ...(touch.pointerVerifiedAt ? { pointerVerifiedAt: Math.max(cur.pointerVerifiedAt ?? 0, touch.pointerVerifiedAt) } : {}),
      });
    }
    const activeHauls = useTownStore.getState().activeHauls;
    const haulById = activeHauls.length ? new Map(activeHauls.map((h) => [h.artifactId, h])) : null;
    const baseArtifacts = filterHiddenArtifacts(
      [...mergedMap.values()]
        .map(stabilizeArtifact)
        .filter((a) => !a.dismantled)
        .map((artifact) => {
          if (!haulById || !artifact.pos) return artifact;
          const haul = haulById.get(artifact.artifactId);
          if (!haul) return artifact;
          return { ...artifact, pos: { ...artifact.pos, x: haul.x, z: haul.z }, rot: haul.rot };
        }),
    );
    for (const id of [...carriedArtifactCache.keys()]) if (!carriedIds.has(id)) carriedArtifactCache.delete(id);
    for (const artifact of baseArtifacts) if (carriedIds.has(artifact.artifactId)) carriedArtifactCache.set(artifact.artifactId, artifact);
    const carriedExtras = [...carriedIds]
      .filter((id) => !baseArtifacts.some((artifact) => artifact.artifactId === id))
      .map((id) => carriedArtifactCache.get(id))
      .filter((artifact): artifact is SemanticArtifact => !!artifact);
    const nextArtifacts = carriedExtras.length ? [...baseArtifacts, ...carriedExtras] : baseArtifacts;
    if (artifactIdentity.size > 2048) {
      const keep = new Set(nextArtifacts.map((a) => a.artifactId));
      for (const id of artifactIdentity.keys()) if (!keep.has(id)) artifactIdentity.delete(id);
    }
    // 逐切片比较，只写入真正变化的部分；未变化的数组保持旧引用，避免订阅者无谓重渲染。
    // P5: world.view(...).props is already a pure projection of live artifacts + witness/activation
    // overlays (no legacy Yjs props track), so blueprints/ritual state stay correct in the store.
    publish('props', world.allProps().filter((p) => !social.isHidden(p.creatorPeerId) && !destroyedIds.has(`prop_${p.id}`)));
    publish('notes', town.notes.filter(visible));
    publish('knowledge', town.knowledge.filter(visible));
    publish('portals', effectivePortals(world.portals().filter((a) => !social.isHidden(a.creatorPeerId))));
    publish('worldLog', world.view(curChunk).log.filter((e) => !social.isHidden(e.authorPeerId)));
    publish('artifacts', nextArtifacts);
    observeOutputClaims(nextArtifacts);
    publish('activeHauls', activeHauls);
    patchIfChanged('hiddenArtifactIds', hiddenIds);
    patchIfChanged('removedArtifactIds', [...removedIds]);
    publish('groundItems', nextGround);
    publish('containers', nextContainers);
    publish('incidents', world.allIncidents().slice(-60));
    publish('crops', nextCrops);
    publish('animals', nextAnimals);
    publish('relics', [...mergedRelics.values()]);
    {
      // Haul preview positions are ephemeral state overlays: the landmark index must
      // follow the same live artifact coordinates the renderer sees.
      const artifactById = new Map(nextArtifacts.map((a) => [a.artifactId, a]));
      publish('landmarks', world.allLandmarks()
        .map((lm) => {
          const live = artifactById.get(lm.id);
          return live?.pos ? { ...lm, pos: { ...live.pos } } : lm;
        })
        .filter((lm) => !removedIds.has(lm.id) && (!lm.ownerId || !social.isHidden(lm.ownerId))));
    }
    updateCarriedPins();
    worldViewGate = { keys: gateKeys, views: gateViews, deps: gateDeps, artifacts: nextArtifacts, published };
    mason.sync();
    natives.sync();
    if (aoi.window().includes(TOWN_CHUNK)) exchange.onDisputes(town.disputes);
  };

  // Carried artifacts sit on the nav grid: a haul write that moves or re-leads a session invalidates route obstacles.
  const hauls = new (class extends Map<string, HaulSession> {
    override set(key: string, value: HaulSession): this {
      const prev = this.get(key);
      if (!prev || prev.x !== value.x || prev.z !== value.z || prev.rot !== value.rot || prev.leaderId !== value.leaderId || prev.helperIds.join() !== value.helperIds.join()) {
        markChunkObstaclesDirty();
      }
      return super.set(key, value);
    }
    override delete(key: string): boolean {
      const had = super.delete(key);
      if (had) markChunkObstaclesDirty();
      return had;
    }
  })();
  let lastHaulPoseAt = 0;
  let haulYjsWrites = 0;
  let haulFollow = { x: 0, z: 0 };
  let lastDamageAt = 0;
  /** Recently expired or swept sessions stay resumable briefly for the same leader/sessionId. */
  const expiredHauls = new Map<string, { sessionId: string; leaderId: PeerId; at: number }>();
  const EXPIRED_HAUL_GRACE_MS = 30_000;
  const rememberExpiredHaul = (id: string, session: HaulSession, now: number) => {
    if (session.leaderId === peerId) return;
    expiredHauls.delete(id);
    expiredHauls.set(id, { sessionId: session.haulLease.sessionId, leaderId: session.leaderId, at: now });
    while (expiredHauls.size > 128) {
      const oldest = expiredHauls.keys().next().value;
      if (oldest === undefined) break;
      expiredHauls.delete(oldest);
    }
  };
  const publishHauls = () => {
    const now = Date.now();
    patchTown({ activeHauls: [...hauls.values()].filter((h) => isHaulLeaseActive(h.haulLease, now)) });
  };
  const artifactOf = (artifactId: string) => useTownStore.getState().artifacts.find((a) => a.artifactId === artifactId);
  const vitalsOf = (actor: { hp?: number; hunger?: number; vitalState?: string }) => ({
    hp: actor.hp ?? 100,
    hunger: actor.hunger ?? 100,
    state: (actor.vitalState === 'downed' || actor.vitalState === 'weakened' ? actor.vitalState : 'healthy') as 'healthy' | 'weakened' | 'downed',
    lastVitalSyncAt: Date.now(),
  });
  const crewOf = () => [...actors.values()].map((actor) => ({
    peerId: actor.ownerPeerId,
    vitals: vitalsOf(actor),
    posture: actor.pose === 'crouch' ? 'crouch' : 'stand',
    x: actor.pos.x,
    z: actor.pos.z,
  }));
  const chunkOfArtifact = (artifact: SemanticArtifact): ChunkKey => homeChunkOf(artifact);
  const newHaulSession = (
    artifact: SemanticArtifact,
    leaderId: PeerId,
    haulLease: HaulSession['haulLease'],
  ): HaulSession => ({
    artifactId: artifact.artifactId, leaderId, helperIds: [],
    x: artifact.pos?.x ?? 0, z: artifact.pos?.z ?? 0, rot: artifact.rot ?? 0,
    strain01: 0, speedMultiplier: 1, canMove: true, totalForce: 0, loadRatio: 0,
    massKg: resolveArtifactPhysics(artifact).massKg, hungerDrainPerMin: 0, haulLease,
  });
  const sweepHauls = (now = Date.now()): boolean => {
    let changed = false;
    for (const [id, session] of [...hauls]) {
      const connected = session.leaderId === peerId || transport.links().some((l) => l.peerId === session.leaderId);
      if (isHaulLeaseActive(session.haulLease, now) && connected) continue;
      hauls.delete(id);
      if (connected) rememberExpiredHaul(id, session, now);
      else expiredHauls.delete(id);
      changed = true;
    }
    for (const [id, entry] of [...expiredHauls]) {
      if (now - entry.at > EXPIRED_HAUL_GRACE_MS) expiredHauls.delete(id);
    }
    if (changed) {
      publishHauls();
      syncWorldView();
    }
    return changed;
  };
  const dropPeerHauls = (gonePeerId: PeerId) => {
    let changed = false;
    for (const [id, session] of [...hauls]) {
      if (session.leaderId === gonePeerId) {
        hauls.delete(id);
        expiredHauls.delete(id);
        changed = true;
      } else if (session.helperIds.includes(gonePeerId)) {
        hauls.set(id, { ...session, helperIds: session.helperIds.filter((p) => p !== gonePeerId) });
        changed = true;
      }
    }
    if (changed) {
      publishHauls();
      syncWorldView();
    }
  };

  const startHaul = (artifactId: string): string | null => {
    if (self.vitalState === 'downed') return t('倒下时没法动手');
    const artifact = artifactOf(artifactId);
    if (!artifact?.pos) return t('找不到这件东西');
    if (artifact.accessRule !== 'public' && artifact.holderPeerId !== peerId) return t('现在搬不动');
    if (!canHaulArtifact(artifact)) return t('这件东西固定在地上，搬不动');
    const physics = resolveArtifactPhysics(artifact);
    if (Math.hypot(self.pos.x - artifact.pos.x, self.pos.z - artifact.pos.z) > physics.footprintRadiusM + 2.4) return t('再走近一点');
    if ([...hauls.values()].some((h) => h.leaderId === peerId)) return t('你已经在搬运了');
    if (canPocketArtifact(artifact)) return pickupArtifactSafe(artifactId);
    {
      const existing = hauls.get(artifactId);
      if (existing && !evaluateHaulLease({ kind: 'start_haul', sender: peerId, now: Date.now(), session: existing }).ok) {
        return t('现在搬不动');
      }
    }
    const initOffset = clampHaulOffset(
      Math.hypot(self.pos.x - artifact.pos.x, self.pos.z - artifact.pos.z),
      physics.footprintRadiusM,
    );
    const startedAt = Date.now();
    // P1.3: short-lived leader lease. New haul requests cannot overwrite an unexpired lease.
    const haulLease = createHaulLease(`${artifactId}:${peerId.slice(0, 12)}:${startedAt}`, peerId, startedAt);
    const session: HaulSession = {
      artifactId, leaderId: peerId, helperIds: [], x: artifact.pos.x, z: artifact.pos.z, rot: artifact.rot ?? 0,
      strain01: 0, speedMultiplier: 1, canMove: true, totalForce: 0, loadRatio: 0, massKg: physics.massKg, hungerDrainPerMin: 0,
      holdOffsetM: initOffset,
      haulLease,
      originX: artifact.pos.x, originZ: artifact.pos.z, originRot: artifact.rot ?? 0,
    };
    haulFollow = { x: self.pos.x, z: self.pos.z };
    hauls.set(artifactId, evaluateSession(artifact, session, crewOf(), session.x, session.z));
    publishHauls();
    broadcast({ type: 'start_haul', artifactId, chunk: chunkOfArtifact(artifact), haulLease });
    return null;
  };

  const sendHaulPoseNow = (session: HaulSession) => {
    const now = Date.now();
    lastHaulPoseAt = now;
    const haulLease = refreshHaulLease(
      session.haulLease,
      now,
    );
    hauls.set(session.artifactId, { ...session, haulLease });
    for (const link of transport.links()) {
      transport.send(link, {
        type: 'haul_pose', artifactId: session.artifactId, leaderId: peerId, helperIds: session.helperIds, haulLease,
        x: session.x, z: session.z, rot: session.rot, strain01: session.strain01,
      });
    }
  };

  const rotateHaul = (deltaRad: number, isSnap = false): string | null => {
    const session = [...hauls.values()].find((h) => h.leaderId === peerId);
    if (!session) return null;
    const artifact = artifactOf(session.artifactId);
    if (!artifact) return null;
    const probed = evaluateSession(artifact, session, crewOf(), session.x, session.z);
    const next = applyHaulRotation(probed, stepHaulRotation(probed.rot, deltaRad), Date.now());
    hauls.set(session.artifactId, next.session);
    publishHauls();
    syncWorldView();
    if (next.blocked) {
      playHaulStrain();
      showToast(t('太重了，转不动，喊人来搭把手'));
      return 'cannot_move';
    }
    playHaulRotate(isSnap);
    sendHaulPoseNow(next.session);
    return null;
  };

  const snapHaulFacing = (): string | null => {
    const session = [...hauls.values()].find((h) => h.leaderId === peerId);
    if (!session) return null;
    const targetRot = snapHaulCardinal(self.rotY);
    return rotateHaul(targetRot - session.rot, true);
  };

  const nudgeHaul = (deltaM: number): string | null => {
    const session = [...hauls.values()].find((h) => h.leaderId === peerId);
    if (!session) return null;
    const artifact = artifactOf(session.artifactId);
    if (!artifact) return null;
    const physics = resolveArtifactPhysics(artifact);
    const probed = evaluateSession(artifact, session, crewOf(), session.x, session.z);
    if (!probed.canMove) {
      hauls.set(session.artifactId, { ...probed, strainWobbleUntil: Date.now() + 380 });
      publishHauls();
      playHaulStrain();
      showToast(t('太重了，移不动，喊人来搭把手'));
      return 'cannot_move';
    }
    const prevOffset = probed.holdOffsetM ?? clampHaulOffset(
      Math.hypot(probed.x - self.pos.x, probed.z - self.pos.z),
      physics.footprintRadiusM,
    );
    const nextOffset = nudgeHaulOffset(prevOffset, deltaM, physics.footprintRadiusM);
    const dx = probed.x - self.pos.x;
    const dz = probed.z - self.pos.z;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 0.05 ? dx / dist : Math.sin(self.rotY);
    const dirZ = dist > 0.05 ? dz / dist : Math.cos(self.rotY);
    const targetX = self.pos.x + dirX * nextOffset;
    const targetZ = self.pos.z + dirZ * nextOffset;
    const safe = resolveRotatedAgainstBuildings(artifact, targetX, targetZ, probed.rot, useTownStore.getState().artifacts);
    const updated: HaulSession = { ...probed, x: safe.x, z: safe.z, holdOffsetM: nextOffset };
    hauls.set(session.artifactId, updated);
    publishHauls();
    syncWorldView();
    sendHaulPoseNow(updated);
    return null;
  };

  const pickupArtifactSafe = (artifactId: string): string | null => {
    const api = liveClient;
    return api ? api.pickupArtifact(artifactId) : t('找不到这件东西');
  };

  const assistHaul = (artifactId: string, actor = self): string | null => {
    if ((actor.vitalState ?? 'healthy') === 'downed') return t('倒下时没法动手');
    const session = hauls.get(artifactId);
    const artifact = artifactOf(artifactId);
    if (!session || !artifact) return t('没有正在进行的搬运');
    const physics = resolveArtifactPhysics(artifact);
    if (Math.hypot(actor.pos.x - session.x, actor.pos.z - session.z) > physics.footprintRadiusM + 3) return t('再走近一点');
    const helperId = actor.ownerPeerId;
    // 不可变更新：hauls 的 Map.set 以 helperIds 变化判定导航障碍失效（成为帮手的本机玩家会忽略该物件的碰撞）。
    const next = session.leaderId !== helperId && !session.helperIds.includes(helperId)
      ? { ...session, helperIds: [...session.helperIds, helperId] }
      : session;
    hauls.set(artifactId, next);
    publishHauls();
    broadcast({ type: 'assist_haul', artifactId, chunk: chunkOfArtifact(artifact), haulLease: session.haulLease });
    return null;
  };

  const finishHaul = (artifactId: string, overridePos?: { x: number; z: number }, overrideRot?: number): string | null => {
    const session = hauls.get(artifactId);
    if (!session) return t('没有正在进行的搬运');
    if (session.leaderId !== peerId) {
      hauls.set(artifactId, { ...session, helperIds: session.helperIds.filter((id) => id !== peerId) });
      publishHauls();
      broadcast({ type: 'leave_haul', artifactId, chunk: aoi.current(), haulLease: session.haulLease });
      return null;
    }
    const artifact = artifactOf(artifactId);
    if (!artifact) return t('找不到这件东西');
    const finalRot = overrideRot ?? session.rot;
    const safe = resolveRotatedAgainstBuildings(
      artifact,
      overridePos?.x ?? session.x,
      overridePos?.z ?? session.z,
      finalRot,
      useTownStore.getState().artifacts,
    );
    const holderPos = artifact.holderPeerId === peerId ? self.pos : [...actors.values()].find((a) => a.ownerPeerId === artifact.holderPeerId && a.id.endsWith(':self'))?.pos;
    // P1-22：先校验墙体/约束再写记录、删会话；失败时会话保留，玩家可以继续搬或换个位置。
    const blockedReason = haulPlacementReason(artifact, safe.x, safe.z, finalRot, useTownStore.getState().artifacts, { holderPos });
    if (blockedReason) return blockedReason;
    const writeRot = encodeBuildingRot(artifact, finalRot);
    const targetChunk = chunkAt({ x: safe.x, z: safe.z });
    const home = homeChunkOf(artifact);
    const now = Date.now();
    const next: SemanticArtifact = {
      ...artifact,
      parentKind: 'chunk_ground',
      parentId: targetChunk,
      homeChunk: home,
      pos: { x: safe.x, y: 0, z: safe.z },
      rot: writeRot,
      lastMutatedAt: now,
    };
    const saved: SemanticArtifact = { ...next, homeChunk: targetChunk };
    const written = targetChunk !== home
      ? world.migrateArtifact(targetChunk, next, signer)
      : world.putArtifact(home, saved, signer);
    if (!written) return artifactWriteErrorText();
    hauls.delete(artifactId);
    publishHauls();
    haulYjsWrites += 1;
    broadcast({ type: 'finish_haul', artifactId, x: safe.x, z: safe.z, rot: writeRot, chunk: targetChunk, haulLease: session.haulLease });
    playHaulDrop();
    syncWorldView();
    resolveAntiTrapSelf();
    return null;
  };

  /** P1-22：Esc 取消搬运——队长把物件放回原处，帮手退出合搬。 */
  const cancelHaulFn = (artifactId?: string): string | null => {
    const session = artifactId
      ? hauls.get(artifactId)
      : [...hauls.values()].find((h) => h.leaderId === peerId || h.helperIds.includes(peerId));
    if (!session) return null;
    if (session.leaderId !== peerId) {
      hauls.set(session.artifactId, { ...session, helperIds: session.helperIds.filter((id) => id !== peerId) });
      publishHauls();
      broadcast({ type: 'leave_haul', artifactId: session.artifactId, chunk: aoi.current(), haulLease: session.haulLease });
      showToast(t('已退出合搬'));
      return null;
    }
    const originX = session.originX ?? session.x;
    const originZ = session.originZ ?? session.z;
    const originRot = session.originRot ?? session.rot;
    const err = finishHaul(session.artifactId, { x: originX, z: originZ }, originRot);
    if (err) return err;
    showToast(t('已取消搬运，物件放回原处'));
    return null;
  };

  const tickHauls = (dt: number) => {
    const now = Date.now();
    if (self.vitalState === 'downed') {
      const leading = [...hauls.values()].find((h) => h.leaderId === peerId);
      if (leading) finishHaul(leading.artifactId);
      return;
    }
    for (const [id, session] of [...hauls]) {
      const artifact = artifactOf(id);
      if (!artifact) {
        hauls.delete(id);
        if (session.leaderId === peerId) showToast(t('搬动物件已不在当前视野，已中止搬运'));
        continue;
      }
      if (session.leaderId !== peerId) continue;
      const live = hauls.get(id) ?? session;
      const merged = { ...live, helperIds: [...new Set([...session.helperIds, ...live.helperIds])] };
      const dx = self.pos.x - haulFollow.x;
      const dz = self.pos.z - haulFollow.z;
      const probe = evaluateSession(artifact, merged, crewOf(), merged.x, merged.z);
      let evaluated = probe;
      if (!probe.canMove) {
        self.pos.x = haulFollow.x;
        self.pos.z = haulFollow.z;
        evaluated = { ...probe, x: session.x, z: session.z };
      } else {
        const step = probe.speedMultiplier;
        let nextX = session.x + dx * step;
        let nextZ = session.z + dz * step;
        // Prevent dragging a non-building artifact's rotated OBB corners inside a solid building wall
        if (!artifact.buildingKind) {
          const safe = resolveRotatedAgainstBuildings(artifact, nextX, nextZ, session.rot, useTownStore.getState().artifacts);
          nextX = safe.x;
          nextZ = safe.z;
        }
        if (!aoi.window().includes(chunkAt({ x: nextX, z: nextZ }))) {
          const err = finishHaul(id);
          showToast(err ?? t('快搬出加载范围了，已自动放下'));
          continue;
        }
        evaluated = evaluateSession(artifact, session, crewOf(), nextX, nextZ);
        if (Math.hypot(dx, dz) > 0) {
          self.pos.x = haulFollow.x + dx * step;
          self.pos.z = haulFollow.z + dz * step;
        }
        haulFollow = { x: self.pos.x, z: self.pos.z };
      }
      hauls.set(id, evaluated);
      const hunger = Math.max(0, (self.hunger ?? 100) - evaluated.hungerDrainPerMin * dt / 60);
      self.hunger = hunger;
      patchTown({ hunger });
      if (now - lastHaulPoseAt >= HAUL_POSE_INTERVAL_MS) {
        lastHaulPoseAt = now;
        const haulLease = refreshHaulLease(
          evaluated.haulLease,
          now,
        );
        hauls.set(id, { ...evaluated, haulLease });
        for (const link of transport.links()) {
          transport.send(link, {
            type: 'haul_pose', artifactId: id, leaderId: peerId, helperIds: evaluated.helperIds, haulLease,
            x: evaluated.x, z: evaluated.z, rot: evaluated.rot, strain01: evaluated.strain01,
          });
        }
      }
    }
    publishHauls();
    syncWorldView();
  };

  const resolveAntiTrapSelf = (ignoreIds?: ReadonlySet<string>) => {
    const pushed = resolveCollisions(self.pos.x, self.pos.z, 0.45, self.pos.y, ignoreIds ? { ignoreIds } : undefined);
    self.pos.x = pushed.x;
    self.pos.z = pushed.z;
  };

  const buildLiveColliders = (chunk?: ChunkKey): PlacedCollider[] => {
    const items: PlacedCollider[] = [];
    const now = Date.now();
    for (const artifact of useTownStore.getState().artifacts) {
      if (!artifact.pos || artifact.parentKind !== 'chunk_ground') continue;
      const haul = hauls.get(artifact.artifactId);
      const liveHaul = haul && isHaulLeaseActive(haul.haulLease, now) ? haul : undefined;
      const x = liveHaul?.x ?? artifact.pos.x;
      const z = liveHaul?.z ?? artifact.pos.z;
      if (chunk && artifact.parentId !== chunk && chunkAt({ x, z }) !== chunk) continue;
      const rot = liveHaul?.rot ?? artifact.rot ?? 0;
      const collider = resolveArtifactCollider({ ...artifact, pos: { ...artifact.pos, x, z }, rot });
      if (!collider.solid) continue;
      items.push({ artifactId: artifact.artifactId, x, z, rot, collider });
    }
    return items;
  };

  let colliderCacheArtifacts: SemanticArtifact[] | null = null;
  let colliderCacheContainers: PhysicalContainer[] | null = null;
  let colliderCacheRemoved: string[] | null = null;
  let colliderCacheKey = '';
  let colliderCache = new Map<ChunkKey, { skipFootprints: { x: number; z: number; r: number }[]; extras: Collider[] }>();
  const buildLiveColliderPatch = (chunk: ChunkKey) => {
    const now = Date.now();
    const center = chunkCenter(chunk);
    const skipFootprints: { x: number; z: number; r: number }[] = [];
    const extras: Collider[] = [];
    const removedIds = useTownStore.getState().removedArtifactIds;
    for (const removedId of removedIds) {
      const origin = seedFootprintOf(removedId, chunk);
      if (origin) skipFootprints.push({ x: origin.x - center.x, z: origin.z - center.z, r: origin.r });
    }
    const ignored = new Set<string>();
    const seatedId = body.seatedArtifactId?.();
    if (seatedId) ignored.add(seatedId);
    for (const h of hauls.values()) {
      if (h.leaderId === peerId || h.helperIds.includes(peerId)) ignored.add(h.artifactId);
    }

    for (const artifact of useTownStore.getState().artifacts) {
      if (!artifact.pos || artifact.parentKind !== 'chunk_ground') continue;
      const haul = hauls.get(artifact.artifactId);
      const x = haul?.x ?? artifact.pos.x;
      const z = haul?.z ?? artifact.pos.z;
      const rot = haul?.rot ?? artifact.rot ?? 0;
      const physics = resolveArtifactPhysics(artifact);
      const solid = isArtifactSolid(artifact, now);
      const isInChunk = artifact.parentId === chunk || chunkAt({ x, z }) === chunk;
      const origin = seedFootprintOf(artifact.artifactId, chunk);
      const ox = origin?.x ?? x;
      const oz = origin?.z ?? z;
      const navMeta = {
        ownerId: artifact.creatorPeerId,
        destructible: Number.isFinite(physics.maxDurability) && physics.durability > 0,
        kind: artifact.buildingKind ?? artifact.propKind ?? artifact.catalogId ?? artifact.station?.kind ?? 'artifact',
      };

      if (artifact.buildingKind) {
        if (!solid) {
          if (origin) skipFootprints.push({ x: ox - center.x, z: oz - center.z, r: origin.r });
          continue;
        }
        if (origin && !isSeedBuildingInPlace(artifact, origin, { x, z, rot }, now)) {
          skipFootprints.push({ x: ox - center.x, z: oz - center.z, r: origin.r });
          if (!artifact.dismantled && physics.durability > 0 && !ignored.has(artifact.artifactId)) {
            const col = resolveArtifactCollider({ ...artifact, pos: { ...artifact.pos, x, z }, rot });
            if (col.solid && col.shape === 'obb') {
              extras.push({ type: 'obb', x, z, hx: col.halfW, hz: col.halfD, rot: col.rot, id: artifact.artifactId, ...navMeta });
            }
          }
        }
        continue;
      }

      if (origin) {
        skipFootprints.push({ x: ox - center.x, z: oz - center.z, r: origin.r });
      }
      if (!isInChunk || !solid || ignored.has(artifact.artifactId)) continue;
      const col = resolveArtifactCollider({ ...artifact, pos: { ...artifact.pos, x, z }, rot });
      if (!col.solid) continue;
      if (col.shape === 'circle') {
        extras.push({ type: 'circle', x, z, r: col.radius, id: artifact.artifactId, ...navMeta });
      } else if (col.shape === 'obb') {
        extras.push({ type: 'obb', x, z, hx: col.halfW, hz: col.halfD, rot: col.rot, id: artifact.artifactId, ...navMeta });
      } else {
        for (const part of col.parts) {
          const c = Math.cos(rot);
          const s = Math.sin(rot);
          const wx = x + part.ox * c + part.oz * s;
          const wz = z - part.ox * s + part.oz * c;
          if (part.shape === 'circle') extras.push({ type: 'circle', x: wx, z: wz, r: part.radius, id: artifact.artifactId, ...navMeta });
          else extras.push({ type: 'obb', x: wx, z: wz, hx: part.halfW, hz: part.halfD, rot: rot + part.rot, id: artifact.artifactId, ...navMeta });
        }
      }
    }

    for (const cont of useTownStore.getState().containers) {
      if (cont.chunk !== chunk || cont.durability <= 0) continue;
      extras.push({ type: 'obb', x: cont.pos.x, z: cont.pos.z, hx: 0.46, hz: 0.42, rot: cont.rotY, id: `container_${cont.id}`, destructible: true, kind: 'container' });
    }
    return { skipFootprints, extras };
  };
  // 碰撞查询（玩家/动物/生态每帧多次）按「artifacts/containers 引用 + 搬运/就座状态」缓存；
  // 静止世界里同一区块只构建一次碰撞列表，而不是每次碰撞检测都全量重算。
  setLiveColliderProvider((chunk) => {
    const state = useTownStore.getState();
    let key = body.seatedArtifactId?.() ?? '';
    if (hauls.size) {
      key += '|';
      for (const h of hauls.values()) key += `${h.artifactId}:${h.x.toFixed(2)}:${h.z.toFixed(2)}:${h.rot.toFixed(3)};`;
    }
    if (colliderCacheArtifacts !== state.artifacts || colliderCacheContainers !== state.containers ||
      colliderCacheRemoved !== state.removedArtifactIds || colliderCacheKey !== key) {
      colliderCacheArtifacts = state.artifacts;
      colliderCacheContainers = state.containers;
      colliderCacheRemoved = state.removedArtifactIds;
      colliderCacheKey = key;
      colliderCache = new Map();
    }
    let patch = colliderCache.get(chunk);
    if (!patch) {
      patch = buildLiveColliderPatch(chunk);
      colliderCache.set(chunk, patch);
    }
    return patch;
  });
  // Artifact, container, or voxel-plot writes can change any chunk's nav obstacles (route obstacleRevision).
  const unsubNavObstacles = useTownStore.subscribe((state, prev) => {
    if (state.artifacts !== prev.artifacts || state.containers !== prev.containers || state.plots !== prev.plots ||
      state.removedArtifactIds !== prev.removedArtifactIds) {
      markChunkObstaclesDirty();
    }
  });

  /** Pure loose-relic artifact builder: unique id per drop so a tombstone never hides a later drop. */
  const buildLooseRelic = (artifact: SemanticArtifact, relic: ReturnType<typeof slottedRelicsOf>[number], index: number): SemanticArtifact => {
    const base = artifact.pos ?? self.pos;
    return {
      artifactId: `eject_${relic.id.slice(0, 36)}_${newSharedOpId()}`.slice(0, 64),
      name: relic.title.slice(0, 32),
      catalogId: 'media_relic',
      parentKind: 'chunk_ground',
      parentId: chunkOfArtifact(artifact),
      pos: { x: base.x + 0.6 + index * 0.4, y: 0, z: base.z + 0.4 },
      creatorPeerId: peerId,
      holderPeerId: peerId,
      stateText: relic.title.slice(0, 120),
      accessRule: 'public',
      portable: true,
      createdAt: Date.now(),
      lastMutatedAt: Date.now(),
      lastWitnessedAt: Date.now(),
      recentWitnesses: [],
      historyTail: [],
      relic: { ...relic, x: base.x + 0.6, z: base.z + 0.4 },
    };
  };
  const commitLooseRelic = (loose: SemanticArtifact): boolean => world.putArtifact(homeChunkOf(loose), loose);
  const registerLooseRelic = (artifact: SemanticArtifact, loose: SemanticArtifact): void => {
    if (!loose.relic) return;
    if (loose.relic.authorId === peerId) world.putRelic(chunkOfArtifact(artifact), loose.relic);
    else peerRelics.set(loose.relic.id, loose.relic);
  };
  const writeLooseRelic = (artifact: SemanticArtifact, relic: ReturnType<typeof slottedRelicsOf>[number], index: number): boolean => {
    const loose = buildLooseRelic(artifact, relic, index);
    if (!commitLooseRelic(loose)) return false;
    registerLooseRelic(artifact, loose);
    return true;
  };
  const ejectRelics = (artifact: SemanticArtifact, relicsToDrop: ReturnType<typeof slottedRelicsOf>) => {
    relicsToDrop.forEach((relic, index) => { writeLooseRelic(artifact, relic, index); });
  };

  /** Portal anchors live in Yjs `portals`; every dismantle/deplete path funnels through here. */
  const removePortalForArtifact = (artifact: SemanticArtifact): void => {
    if (artifact.propKind !== 'portal_gate') return;
    const anchor = portalForArtifact(artifact, world.portals());
    if (!anchor) return;
    void world.removePortal(anchor).catch((err: unknown) => console.warn('[portal] 移除锚点失败', err));
  };

  const damageArtifact = (artifactId: string, toolItemId?: string): string | null => {
    if (self.vitalState === 'downed') return t('倒下时没法动手');
    const now = Date.now();
    const artifact = artifactOf(artifactId);
    if (!artifact?.pos) return describeCommandError('NOT_FOUND', t('敲击'));
    const physics = resolveArtifactPhysics(artifact);
    const held = toolItemId ?? heldItemIdOf(useTownStore.getState().inventory) ?? undefined;
    const verdict = validateWorldCommand(
      worldCommandSnapshot(),
      actorCommandContext(self, { now, lastDamageAt, damageCooldownMs: DAMAGE_COOLDOWN_MS }),
      { type: 'damage_artifact', actorId: self.id, artifactId, ...(held ? { toolItemId: held } : {}) },
    );
    if (!verdict.ok) {
      // P1-8：连击冷却交给准星冷却圈，不弹 toast 刷屏。
      if (verdict.code === 'ON_COOLDOWN') {
        pointer.cooldownUntil = now + Math.max(1, verdict.cooldownRemainingMs ?? DAMAGE_COOLDOWN_MS);
      }
      return describeCommandError(verdict, t('敲击'));
    }
    pointer.cooldownUntil = now + DAMAGE_COOLDOWN_MS;
    lastDamageAt = now;
    const damage = computeArtifactDamage({ attackerVitals: vitalsOf(self), toolItemId: held, hardness: physics.hardness });
    const result = applyArtifactDamage(withResolvedPhysics(artifact), damage, now, { actorId: peerId });
    if (!world.putArtifact(chunkOfArtifact(artifact), result.artifact)) return artifactWriteErrorText();
    haulYjsWrites += 1;
    broadcast({ type: 'damage_artifact', artifactId, ...(held && { toolItemId: held }), chunk: chunkOfArtifact(artifact) });
    if (result.destroyed) {
      removePortalForArtifact(artifact);
      if (isLandmarkEligible(artifact)) {
        world.destroyLandmark(chunkOfArtifact(artifact), { landmarkId: artifact.artifactId, destroyedAt: now, ruinPos: artifact.pos });
      }
      ejectRelics(artifact, result.ejected);
      for (const drop of computeSalvageDrops(physics.massKg, physics.hardness)) {
        receiveSlot({ kind: 'item', itemId: drop.itemId, qty: drop.qty }, artifact.pos);
      }
      const owner = artifact.creatorPeerId === peerId || artifact.holderPeerId === peerId;
      if (!owner || isCivicLandmark(artifact)) {
        const env = publish({ type: 'damage_artifact', artifactId, chunk: chunkOfArtifact(artifact) });
        logIncident(buildIncidentEvidence({
          id: `dmg:${artifactId}:${now}`, kind: 'damage_prop', perpetratorPeerId: peerId, targetId: artifactId,
          chunk: chunkOfArtifact(artifact), pos: { ...artifact.pos }, eventSeq: env.seq, eventSignature: env.signature,
          detail: `damage_artifact dmg=${Math.round(damage)}`, ts: now,
        }));
      }
      world.addLog(chunkOfArtifact(artifact), { id: `chr:${artifactId}:${now}`, text: `${self.name} ${t('损坏了')} ${artifact.name}`.slice(0, 120), authorPeerId: peerId, createdAt: now });
    }
    syncWorldView();
    return null;
  };

  const repairArtifact = (artifactId: string, itemId: string): string | null => {
    const artifact = artifactOf(artifactId);
    if (!artifact?.pos) return describeCommandError('NOT_FOUND', t('修复'));
    const now = Date.now();
    const verdict = validateWorldCommand(worldCommandSnapshot(), actorCommandContext(self, { now }), {
      type: 'repair_artifact', actorId: self.id, artifactId, itemId,
    });
    if (!verdict.ok) return describeCommandError(verdict, t('修复'));
    const repaired = applyArtifactRepair(withResolvedPhysics(artifact), itemId, now, { actorId: peerId });
    if (!repaired.ok) return t('材料不够');
    const nextInv = consumeItemCount(useTownStore.getState().inventory, itemId as never, 1);
    if (!nextInv) return t('材料不够');
    if (!transferWithWorld(self, nextInv, () => world.putArtifact(chunkOfArtifact(artifact), repaired.artifact))) {
      return artifactWriteErrorText();
    }
    haulYjsWrites += 1;
    broadcast({ type: 'repair_artifact', artifactId, itemId, chunk: chunkOfArtifact(artifact) });
    syncWorldView();
    return null;
  };

  const removeArtifactClean = (artifactId: string): string | null => {
    const artifact = artifactOf(artifactId);
    if (!artifact) return describeCommandError('NOT_FOUND', t('拆除'));
    const verdict = validateWorldCommand(worldCommandSnapshot(), actorCommandContext(self), {
      type: 'dismantle_artifact', actorId: self.id, artifactId,
    });
    if (!verdict.ok) return describeCommandError(verdict, t('拆除'));
    const physics = resolveArtifactPhysics(artifact);
    const gone = { ...withResolvedPhysics(artifact), dismantled: true, lastMutatedAt: Date.now(), physics: { ...physics, durability: 0 } };
    if (!world.putArtifact(chunkOfArtifact(artifact), gone)) return artifactWriteErrorText();
    removePortalForArtifact(artifact);
    if (isLandmarkEligible(artifact)) {
      world.destroyLandmark(chunkOfArtifact(artifact), { landmarkId: artifact.artifactId, destroyedAt: gone.lastMutatedAt, ruinPos: artifact.pos });
    }
    haulYjsWrites += 1;
    ejectRelics(artifact, slottedRelicsOf(artifact));
    broadcast({ type: 'remove_artifact', artifactId, chunk: chunkOfArtifact(artifact) });
    syncWorldView();
    return null;
  };

  // Deterministic starter relics placed beside the Town Archive Desk in 0_0
  let needsPostSeedAntiTrap = false;
  void (async () => {
    const lullabyBytes = buildStarterLullabyMidi();
    const guideBytes = new TextEncoder().encode(STARTER_GUIDE_MD);
    const [lullabyCid, guideCid] = await Promise.all([computeCid(lullabyBytes), computeCid(guideBytes)]);
    await Promise.all([
      defaultMediaBlobStore.put(lullabyCid, lullabyBytes, { pinned: true, title: STARTER_LULLABY_TITLE, ext: '.mid', kind: 'midi' }),
      defaultMediaBlobStore.put(guideCid, guideBytes, { pinned: true, title: STARTER_GUIDE_TITLE, ext: '.md', kind: 'text' }),
    ].map((task) => task.catch((err: unknown) => {
      // A blocked/denied local media DB must not abort the rest of starter world setup.
      console.warn('[media] starter blob could not be stored locally', err);
      return { ok: false };
    })));
    const seededAt = Date.now() - 4 * 3_600_000;
    const lullabyMeta: MediaRelicMeta = {
      id: STARTER_RELIC_IDS.lullaby,
      chunkKey: '0_0',
      x: STARTER_ARCHIVE_POS.gramophone.x,
      z: STARTER_ARCHIVE_POS.gramophone.z,
      title: t('小镇摇篮曲'),
      kind: 'midi',
      form: 'disc',
      ext: '.mid',
      cid: lullabyCid,
      byteLength: lullabyBytes.byteLength,
      authorId: SYSTEM_PEER,
      authorName: t('小镇档案馆'),
      createdAt: seededAt,
      lastTouchedAt: seededAt,
    };
    const guideMeta: MediaRelicMeta = {
      id: STARTER_RELIC_IDS.guide,
      chunkKey: '0_0',
      x: STARTER_ARCHIVE_POS.lectern.x,
      z: STARTER_ARCHIVE_POS.lectern.z,
      title: t('小镇档案馆指南'),
      kind: 'text',
      form: 'book',
      ext: '.md',
      cid: guideCid,
      byteLength: guideBytes.byteLength,
      authorId: SYSTEM_PEER,
      authorName: t('小镇档案馆'),
      createdAt: seededAt,
      lastTouchedAt: seededAt,
    };
    starterRelics = [lullabyMeta, guideMeta];
    const baseArt = (id: string, name: string, catalogId: string, pos: { x: number; z: number }, station: SemanticArtifact['station']): SemanticArtifact => ({
      artifactId: id,
      name,
      catalogId,
      arena: 'plaza',
      activityKind: catalogId === 'gramophone' ? 'music' : 'read',
      parentKind: 'chunk_ground',
      parentId: '0_0',
      pos: { x: pos.x, y: 0, z: pos.z },
      creatorPeerId: SYSTEM_PEER,
      holderPeerId: SYSTEM_PEER,
      stateText: name,
      accessRule: 'public',
      portable: false,
      createdAt: 0,
      lastMutatedAt: 0,
      lastWitnessedAt: 0,
      recentWitnesses: [],
      historyTail: [],
      station,
    });
    const parsedLullaby = parseSmfMidi(lullabyBytes);
    starterMediaArtifacts = [
      baseArt(STARTER_MEDIA_IDS.archive_desk, 'Archive Desk', 'archive_desk', STARTER_ARCHIVE_POS.archive_desk, { kind: 'archive_desk' }),
      baseArt(STARTER_MEDIA_IDS.gramophone, 'Gramophone', 'gramophone', STARTER_ARCHIVE_POS.gramophone, {
        kind: 'gramophone',
        gramophone: { ...emptyGramophone(), disc: lullabyMeta, durationSec: parsedLullaby.totalDurationSec, playing: false, startedAt: null, loop: true },
      }),
      baseArt(STARTER_MEDIA_IDS.lectern, 'Lectern', 'lectern', STARTER_ARCHIVE_POS.lectern, {
        kind: 'lectern',
        lectern: { ...emptyLectern(), relic: guideMeta },
      }),
      baseArt(STARTER_MEDIA_IDS.bookshelf, 'Bookshelf', 'bookshelf', STARTER_ARCHIVE_POS.bookshelf, {
        kind: 'bookshelf',
        bookshelf: emptyBookshelf(),
      }),
    ];
    syncWorldView();
    if (needsPostSeedAntiTrap) {
      needsPostSeedAntiTrap = false;
      resolveAntiTrapSelf();
    }
  })();

  const syncActorIds = () => patchIfChanged('actorIds', [...actors.keys()]);

  // ---------- 本地角色（在任何默认新手包初始化前先恢复持久化状态） ----------
  const jitter = () => (Math.random() - 0.5) * 6;
  const hydrated = hydratePlayerState(stored.playerState ?? null, Date.now(), {
    pos: () => ({ x: LANDMARKS.spawn.x + jitter(), y: 0, z: LANDMARKS.spawn.z + jitter() / 3 }),
  });
  needsPostSeedAntiTrap = hydrated.restoredFromSave;
  const self = createActor(
    {
      id: actorIdFor(peerId, 'self', device),
      ownerPeerId: peerId,
      kind: 'human',
      name: identity.displayName,
      avatarSeed: identity.avatarSeed,
      pos: hydrated.pos,
    },
    true,
  );
  self.hp = hydrated.vitals.hp;
  self.hunger = hydrated.vitals.hunger;
  self.vitalState = hydrated.vitals.state;
  if (hydrated.vitals.state === 'downed') self.pose = 'down';
  patchTown({
    inventory: hydrated.inventory,
    hp: hydrated.vitals.hp,
    hunger: hydrated.vitals.hunger,
    vitalState: hydrated.vitals.state,
    lastVitalSyncAt: hydrated.vitals.lastVitalSyncAt,
    downedReason: hydrated.vitals.downedReason,
    downedAt: hydrated.vitals.state === 'downed' ? (hydrated.vitals.downedAt ?? hydrated.vitals.lastVitalSyncAt) : null,
  });
  actors.set(self.id, self);

  let lastGroundedPos = { x: self.pos.x, y: self.pos.y, z: self.pos.z };
  let lastSavedPos = { ...lastGroundedPos };
  const playerPersistence = createPlayerPersistence({ roomId: stored.roomId, actorId: peerId });
  const leaseModeWritable = (mode: TownState['tabLeaseMode']): boolean => mode === 'active' || mode === 'guest';
  let leaseWritable = leaseModeWritable(useTownStore.getState().tabLeaseMode);
  let leasePrepared = false;
  if (!leaseWritable) playerPersistence.pause();
  /** 背包和地面都放不下的物品，按角色暂存，腾出空位即归还；只有本人的那份写进存档。 */
  const heldBack = new Map<string, ItemSlot[]>(hydrated.held ? [[self.id, hydrated.held]] : []);
  const capturePlayerSnapshot = () => {
    const s = useTownStore.getState();
    return buildPlayerSnapshot({
      roomId: stored.roomId,
      actorId: peerId,
      inventory: s.inventory,
      selectedSlot: s.inventory.heldSlot,
      vitals: {
        hp: s.hp,
        hunger: s.hunger,
        state: s.vitalState,
        // P0-7：倒地时把“倒地时刻”写进存档，刷新后 60 秒逃生计时不重置。
        lastUpdatedAt: s.vitalState === 'downed' && s.downedAt != null ? s.downedAt : s.lastVitalSyncAt,
        ...(s.downedReason && { downedReason: s.downedReason }),
      },
      pos: lastGroundedPos,
      chunkKey: chunkAt(lastGroundedPos),
      held: heldBack.get(self.id),
    });
  };
  const unsubPlayerState = useTownStore.subscribe((state, prev) => {
    if (
      state.inventory !== prev.inventory ||
      state.hp !== prev.hp ||
      state.hunger !== prev.hunger ||
      state.vitalState !== prev.vitalState ||
      state.downedReason !== prev.downedReason
    ) {
      playerPersistence.schedule(capturePlayerSnapshot());
    }
    // 延后一拍：调用方可能正在“扣背包→写世界→失败回滚”，中途塞回会被回滚抹掉。
    if (state.inventory !== prev.inventory && heldBack.has(self.id)) queueMicrotask(() => reclaimHeld());
  });
  if (heldBack.size) queueMicrotask(() => reclaimHeld());
  let hiddenAt: number | null = null;
  const onPageHide = () => {
    // Redeem or refund what is still waiting; timers never fire after the page is gone.
    sharedMutationGuard.settleAll();
    void playerPersistence.flushNow(capturePlayerSnapshot());
  };
  const onVisibilityChange = () => {
    if (document.hidden) {
      hiddenAt = Date.now();
      void playerPersistence.flushNow(capturePlayerSnapshot());
    } else if (hiddenAt !== null) {
      hiddenAt = null;
      patchTown({ lastVitalSyncAt: Date.now() });
    }
  };
  globalThis.addEventListener?.('pagehide', onPageHide);
  globalThis.document?.addEventListener?.('visibilitychange', onVisibilityChange);
  const body = createBody(self, Date.now, () => {
    const s = useTownStore.getState();
    return {
      hp: s.hp,
      hunger: s.hunger,
      state: s.vitalState,
      lastVitalSyncAt: s.lastVitalSyncAt,
      ...(s.vitalState === 'downed' && { downedReason: s.downedReason ?? 'hazard', downedAt: s.lastVitalSyncAt }),
    };
  }, () => markChunkObstaclesDirty(aoi.current()));
  if (hydrated.restoredFromSave) {
    resolveAntiTrapSelf();
    lastGroundedPos = { x: self.pos.x, y: self.pos.y, z: self.pos.z };
    lastSavedPos = { ...lastGroundedPos };
  }
  const applyReloadedPlayerState = (persisted: PersistedPlayerStateV1) => {
    const next = hydratePlayerState(persisted, Date.now(), { pos: () => ({ ...self.pos }) });
    self.pos.x = next.pos.x;
    self.pos.y = next.pos.y;
    self.pos.z = next.pos.z;
    self.hp = next.vitals.hp;
    self.hunger = next.vitals.hunger;
    self.vitalState = next.vitals.state;
    self.pose = next.vitals.state === 'downed' ? 'down' : (self.pose === 'down' ? 'none' : self.pose);
    body.reset();
    lastGroundedPos = { x: self.pos.x, y: self.pos.y, z: self.pos.z };
    lastSavedPos = { ...lastGroundedPos };
    if (next.held) heldBack.set(self.id, next.held);
    else heldBack.delete(self.id);
    patchTown({
      inventory: next.inventory,
      hp: next.vitals.hp,
      hunger: next.vitals.hunger,
      vitalState: next.vitals.state,
      lastVitalSyncAt: next.vitals.lastVitalSyncAt,
      downedReason: next.vitals.downedReason,
      downedAt: next.vitals.state === 'downed' ? (next.vitals.downedAt ?? next.vitals.lastVitalSyncAt) : null,
    });
    aoi.update(self.pos);
    resolveAntiTrapSelf();
  };
  /** 读不到最新存档时，宁可本次不保存，也不能用这个旧标签页里的背包覆盖它。 */
  const reloadSavedPlayer = async (): Promise<PersistedPlayerStateV1 | null> => {
    try {
      return await loadPlayerState(stored.roomId, peerId);
    } catch (err) {
      console.warn('[playerPersistence] 接管时读取存档失败，本次不再保存', err);
      closeStartupWrites(['playerState']);
      showToast(t('没能读到最新存档，这次的改动不会保存；刷新页面可以重试'));
      return null;
    }
  };
  /** P1-1: read the tab-holder's latest persisted state before this tab regains the lease. */
  const prepareLeaseReacquire = async (): Promise<void> => {
    const persisted = await reloadSavedPlayer();
    if (!leaseModeWritable(useTownStore.getState().tabLeaseMode)) {
      if (persisted) applyReloadedPlayerState(persisted);
    }
    leasePrepared = true;
  };
  const onLeaseModeChanged = (mode: TownState['tabLeaseMode']) => {
    if (leaseModeWritable(mode)) {
      if (leaseWritable) return;
      if (leasePrepared) {
        leasePrepared = false;
        leaseWritable = true;
        playerPersistence.resume();
        return;
      }
      // Defensive path: a lease became active without prepareLeaseReacquire.
      leaseWritable = false;
      playerPersistence.pause();
      void reloadSavedPlayer().then((persisted) => {
        if (useTownStore.getState().tabLeaseMode !== mode) return;
        if (persisted) applyReloadedPlayerState(persisted);
        leaseWritable = true;
        playerPersistence.resume();
      });
      return;
    }
    leaseWritable = false;
    leasePrepared = false;
    playerPersistence.pause();
    body.input.x = 0;
    body.input.z = 0;
    body.reset();
  };
  const unsubLease = useTownStore.subscribe((state, prev) => {
    if (state.tabLeaseMode !== prev.tabLeaseMode) onLeaseModeChanged(state.tabLeaseMode);
  });
  const materials = createMaterials(stored.materials, Date.now, stored.roomId);
  // v2.4: physical vitals, resource cooldowns, and witness poise anti-cheat tracker
  const nodeReadyAt = new Map<string, number>();
  const poiseTracker = createPoiseTracker();
  let lastStaminaAt = Date.now();
  let lastHitAt = 0;
  let lastDistressAt = 0;
  /** P1-16：当前对话对象；走出 8m 时给“你走远了，对话结束”的明确提示。 */
  let dialoguePartner: { actorId: string; near: boolean } | null = null;
  let lastSprintHintAt = 0;
  let survivalOnline = true;
  const syncSelfHeld = () => {
    const inv = useTownStore.getState().inventory;
    self.heldItemId = heldItemIdOf(inv);
    const held = inv.slots[inv.heldSlot];
    self.heldArtifactId = held?.kind === 'artifact' ? held.artifactId : undefined;
    self.poise = Math.round(useTownStore.getState().poise);
    self.isStaggered = Date.now() < useTownStore.getState().staggeredUntil;
  };
  const regenVitals = (at = Date.now()) => {
    const s = useTownStore.getState();
    const dtS = Math.max(0, (at - lastStaminaAt) / 1000);
    lastStaminaAt = at;
    const auraMult = isNearCampfire(self.pos, s.artifacts) ? 2.5 : 1;
    const stamina = Math.min(MAX_STAMINA, s.stamina + dtS * STAMINA_REGEN_PER_SEC * auraMult);
    const isStag = at < s.staggeredUntil;
    const poise = !isStag && at - lastHitAt > POISE_REGEN_DELAY_MS
      ? Math.min(MAX_POISE, s.poise + dtS * POISE_REGEN_PER_SEC * auraMult)
      : s.poise;
    if (Math.abs(stamina - s.stamina) > 0.4 || Math.abs(poise - s.poise) > 0.4) {
      patchTown({ stamina, poise });
    }
    syncSelfHeld();
    const moving = Math.hypot(body.input.x, body.input.z) > 0.05;
    const online = survivalOnline && (typeof document === 'undefined' || !document.hidden);
    const decayed = decaySelf(vitalsFromStore(s), at, {
      isMoving: moving,
      isSprinting: body.controls.isRunning && moving,
      isCrouching: body.controls.isCrouching,
      isOnline: online,
    }, self.pos, s.artifacts);
    const latest = useTownStore.getState();
    if (latest.lastVitalSyncAt !== s.lastVitalSyncAt || latest.hp !== s.hp || latest.hunger !== s.hunger || latest.vitalState !== s.vitalState) {
      self.hp = latest.hp;
      self.hunger = latest.hunger;
      self.vitalState = latest.vitalState;
      if (latest.vitalState === 'downed') {
        body.halt();
        self.pose = 'down';
      }
      return;
    }
    if (decayed.hp !== s.hp || decayed.hunger !== s.hunger || decayed.state !== s.vitalState || decayed.lastVitalSyncAt !== s.lastVitalSyncAt) {
      const nextDownedAt = decayed.state === 'downed' ? (s.downedAt ?? decayed.downedAt ?? decayed.lastVitalSyncAt) : null;
      patchTown({
        hp: decayed.hp,
        hunger: decayed.hunger,
        vitalState: decayed.state,
        lastVitalSyncAt: decayed.lastVitalSyncAt,
        downedAt: nextDownedAt,
        ...(decayed.downedReason && { downedReason: decayed.downedReason }),
      });
    }
    self.hp = decayed.hp;
    self.hunger = decayed.hunger;
    self.vitalState = decayed.state;
    if (decayed.state === 'downed') {
      body.halt();
      self.pose = 'down';
    }
  };
  // Physical slots retain only the signed artifact id. A container is a prop mount.
  const moveArtifact = (id:string, targetKind:ArtifactParentKind, targetId:string, pos?:Vec3):string|null => {
    const state = useTownStore.getState();
    const a = state.artifacts.find(item => item.artifactId === id);
    if (!a) return t('找不到这个物件');
    const now = Date.now();
    const verdict = validateWorldCommand(worldCommandSnapshot(), actorCommandContext(self), {
      type: 'transfer_artifact', actorId: self.id, artifactId: id, targetKind, targetId, ...(pos ? { pos } : {}),
    });
    if (!verdict.ok) return describeCommandError(verdict, t('搬动'));
    const result = transferArtifactIfAllowed(a, targetKind, targetId, pos, 0, state.artifacts, now, peerId);
    if (!result.ok) return result.error;
    const home = homeChunkOf(result.artifact);
    const targetChunk = targetKind === 'chunk_ground' && result.artifact.pos ? chunkAt(result.artifact.pos) : home;
    const saved: SemanticArtifact = targetChunk !== home
      ? { ...result.artifact, homeChunk: targetChunk, parentId: targetChunk }
      : { ...result.artifact, homeChunk: home };
    const written = targetChunk !== home
      ? world.migrateArtifact(targetChunk, result.artifact, signer)
      : world.putArtifact(home, saved, signer);
    if (!written) return artifactWriteErrorText();
    if (targetKind === 'actor_inventory') carriedArtifactCache.set(id, saved);
    else carriedArtifactCache.delete(id);
    patchTown(s => ({ artifacts:s.artifacts.map(old => old.artifactId === id ? saved : old) }));
    updateCarriedPins();
    broadcast({ type:'artifact_transfer', artifactId:id, targetKind, targetId, ...(pos && {pos}), chunk:homeChunkOf(saved) });
    return null;
  };
  const pickupArtifact = (id:string):string|null => {
    const {artifacts,inventory,staggeredUntil} = useTownStore.getState();
    if (Date.now()<staggeredUntil) return t('失衡中，无法行动');
    const a = artifacts.find(item => item.artifactId === id && item.parentKind === 'chunk_ground');
    if (!a?.pos) return t('找不到这个物件');
    if (a.relic) return liveClient ? liveClient.pickupRelicArtifact(id) : t('找不到该媒体物件');
    if (!canPocketArtifact(a)) return t('太重了，按 {0} 拖拽搬运', keyLabel('haul'));
    const added = addSlotToInventory(inventory,{kind:'artifact',artifactId:id,name:a.name});
    if (!added.ok) return t('背包已满');
    const err = moveArtifact(id,'actor_inventory',peerId);
    if (err) return err;
    patchTown({inventory:{...added.inventory,heldSlot:added.slotIndex}});
    updateCarriedPins();
    syncSelfHeld();
    return null;
  };
  const placeCarriedArtifact = (slotIndex: number, targetPos?: { x: number; z: number }): string | null => {
    const state = useTownStore.getState();
    if (Date.now() < state.staggeredUntil) return t('失衡中，无法行动');
    const carriedSlot = state.inventory.slots[slotIndex];
    const decision = resolveCarriedArtifactPlacement(state.inventory.slots[slotIndex], state.artifacts);
    if (decision.type === 'not_artifact') return t('该格不是微雕物件');
    const rem = removeSlotFromInventory(state.inventory, slotIndex, 1);
    if (!rem.ok) return t('该格为空');
    if (decision.type === 'clear_orphan') {
      patchTown({ inventory: rem.inventory });
      if (carriedSlot?.kind === 'artifact') carriedArtifactCache.delete(carriedSlot.artifactId);
      updateCarriedPins();
      syncSelfHeld();
      showToast(t('已清理失效物件槽位'));
      return null;
    }
    const art = decision.artifact;
    const rawX = targetPos?.x ?? self.pos.x + Math.sin(self.rotY) * 1.15;
    const rawZ = targetPos?.z ?? self.pos.z + Math.cos(self.rotY) * 1.15;
    const phys = resolveArtifactPhysics(art);
    const radius = Math.max(0.45, Math.min(1.2, phys.footprintRadiusM * 0.5));
    const safe = resolveCollisions(rawX, rawZ, radius, self.pos.y, { ignoreIds: new Set([art.artifactId]) });
    const safePos: Vec3 = { x: safe.x, y: heightAt(safe.x, safe.z), z: safe.z };
    const targetChunk = chunkAt(safePos);
    if (!decision.useLegacyForceGround) {
      const err = moveArtifact(art.artifactId, 'chunk_ground', targetChunk, safePos);
      if (err) return err;
    } else {
      const grounded: SemanticArtifact = {
        ...art,
        parentKind: 'chunk_ground',
        parentId: targetChunk,
        pos: safePos,
        lastMutatedAt: Date.now(),
      };
      const home = homeChunkOf(art);
      const migrated = targetChunk !== home;
      const saved: SemanticArtifact = migrated ? { ...grounded, homeChunk: targetChunk } : { ...grounded, homeChunk: home };
      const written = migrated
        ? world.migrateArtifact(targetChunk, grounded, signer)
        : world.putArtifact(home, saved, signer);
      if (!written) return artifactWriteErrorText();
      patchTown((s) => ({
        artifacts: s.artifacts.map((old) => (old.artifactId === art.artifactId ? saved : old)),
      }));
    }
    patchTown({ inventory: rem.inventory });
    carriedArtifactCache.delete(art.artifactId);
    updateCarriedPins();
    syncSelfHeld();
    resolveAntiTrapSelf();
    showToast(t('已将「{0}」放回地面', art.name));
    return null;
  };
  const dropToGround = (slot: ItemSlot, dropPos: Vec3, reason: GroundItemRecord['reason'] = 'drop', chunk = chunkAt(dropPos)) => {
    if (slot.kind === 'artifact') return moveArtifact(slot.artifactId,'chunk_ground',chunk,dropPos);
    const rec: GroundItemRecord = {
      id: crypto.randomUUID(),
      chunk,
      pos: { x: dropPos.x, y: 0, z: dropPos.z },
      slot,
      droppedByPeerId: peerId,
      reason,
      createdAt: Date.now(),
    };
    if (!world.putGroundItem(chunk, rec)) return t('写入失败，操作未生效');
    patchTown((s) => ({ groundItems: [...s.groundItems, rec] }));
    return rec;
  };
  const setHeld = (actorId: string, held: ItemSlot[]) => {
    if (held.length) heldBack.set(actorId, held);
    else heldBack.delete(actorId);
    if (actorId === self.id) playerPersistence.schedule(capturePlayerSnapshot());
  };
  /** 只往背包里还；地面在收下时已经试过了。 */
  const reclaimHeld = (actor: ActorRuntime = self) => {
    const held = heldBack.get(actor.id);
    if (!held || (actor.id === self.id && !leaseWritable)) return;
    const res = stowOrDrop(inventoryOfActor(actor), held, () => false);
    if (res.inventory === inventoryOfActor(actor)) return;
    setHeld(actor.id, res.held);
    setInventoryOfActor(actor, res.inventory);
  };
  /** 赠物、退款、已到手的产出没有“原处”可退：背包 → 地面 → 暂存。 */
  const receiveSlot = (slot: ItemSlot, dropPos: Vec3 = self.pos, reason: GroundItemRecord['reason'] = 'drop', chunk = chunkAt(dropPos), actor: ActorRuntime = self) => {
    const res = stowOrDrop(inventoryOfActor(actor), [slot], (rest) => typeof dropToGround(rest, dropPos, reason, chunk) !== 'string');
    if (res.held.length) {
      setHeld(actor.id, [...(heldBack.get(actor.id) ?? []), ...res.held]);
      if (actor.id === self.id) showToast(t('背包和地面都放不下，物品先替你收着，腾出空位就归还'));
    }
    setInventoryOfActor(actor, res.inventory);
    return !res.held.length;
  };
  const artifactBurstByPeer = new Map<PeerId, number[]>();

  /** P1-6：按目标 id 采集资源点；未指定 id 时沿用“最近可用资源点”。 */
  const gatherResourceNode = (nodeId?: string): string | null => {
    const now = Date.now();
    const state = useTownStore.getState();
    if (now < state.staggeredUntil) return t('失衡中，无法行动');
    const chunk = aoi.current();
    const ready = resourceNodesForChunk(chunk).filter((n) => (nodeReadyAt.get(n.nodeId) ?? 0) <= now);
    const hit = nodeId
      ? ready.find((n) => n.nodeId === nodeId)
      : ready
        .map((n) => ({ n, d: Math.hypot(self.pos.x - n.pos.x, self.pos.z - n.pos.z) }))
        .filter((x) => x.d <= GATHER_RANGE_M)
        .sort((a, b) => a.d - b.d)[0]?.n;
    if (nodeId) {
      if (!hit) return t('这个资源点刚刚被采走了');
      const distance = Math.hypot(self.pos.x - hit.pos.x, self.pos.z - hit.pos.z);
      if (distance > GATHER_RANGE_M) {
        return describeCommandError({ code: 'OUT_OF_RANGE', distanceM: distance, requiredRadiusM: GATHER_RANGE_M }, t('采集'));
      }
    }
    if (!hit) return t('3 米内没有可采集的资源点');
    const added = addSlotToInventory(state.inventory, { kind: 'item', itemId: hit.itemId, qty: hit.yieldQty });
    if (added.slotIndex < 0) return t('背包已满');
    if (added.remainder > 0) {
      const rest = dropToGround({ kind: 'item', itemId: hit.itemId, qty: added.remainder }, hit.pos, 'harvest', chunk);
      if (typeof rest === 'string') return rest;
    }
    nodeReadyAt.set(hit.nodeId, now + RESOURCE_RESPAWN_MS);
    patchTown({ inventory: added.inventory });
    syncSelfHeld();
    showToast(t('采集到 {0} ×{1}', itemName(hit.itemId), hit.yieldQty - added.remainder));
    return null;
  };

  /** P1-6：按目标 id 拾取地面物品。 */
  const pickupGroundRecord = (groundItemId: string): string | null => {
    const state = useTownStore.getState();
    if (Date.now() < state.staggeredUntil) return t('失衡中，无法行动');
    const item = state.groundItems.find((g) => g.id === groundItemId);
    if (!item) return t('脚边没有可拾取的物品');
    const distance = Math.hypot(self.pos.x - item.pos.x, self.pos.z - item.pos.z);
    if (distance > PICKUP_RANGE_M) {
      return describeCommandError({ code: 'OUT_OF_RANGE', distanceM: distance, requiredRadiusM: PICKUP_RANGE_M }, t('拾取'));
    }
    const added = addSlotToInventory(state.inventory, item.slot);
    if (added.slotIndex < 0) return t('背包已满');
    // 先改世界再改背包。地面记录归掉落者签名，拾不完的余量另写一条本人的记录，而不是改别人的。
    if (added.remainder > 0 && item.slot.kind === 'item') {
      const rest = dropToGround({ ...item.slot, qty: added.remainder }, item.pos, item.reason, item.chunk);
      if (typeof rest === 'string') return rest;
    }
    if (!world.removeGroundItem(item.chunk, item.id)) return t('写入失败，操作未生效');
    patchTown((s) => ({ inventory: added.inventory, groundItems: s.groundItems.filter((x) => x.id !== item.id) }));
    syncSelfHeld();
    return null;
  };

  /** 谁打中谁都由这里结算：真人、托管分身与本机居民共用一套规则 */
  const combat = createCombat({
    self,
    readSelf: (now) => {
      regenVitals(now);
      const s = useTownStore.getState();
      return { stamina: s.stamina, body: { vitals: vitalsFromStore(s), poise: s.poise, staggeredUntil: s.staggeredUntil, lastHitAt } };
    },
    writeSelf: (next, isKnockedOut, now) => {
      const before = useTownStore.getState();
      const { vitals } = next;
      const isDown = vitals.state === 'downed';
      lastHitAt = next.lastHitAt;
      patchTown({
        hp: vitals.hp,
        hunger: vitals.hunger,
        vitalState: vitals.state,
        lastVitalSyncAt: vitals.lastVitalSyncAt,
        downedAt: isDown ? (before.downedAt ?? vitals.downedAt ?? now) : null,
        ...(vitals.downedReason && { downedReason: vitals.downedReason }),
        poise: next.poise,
        staggeredUntil: next.staggeredUntil,
      });
      Object.assign(self, { hp: vitals.hp, hunger: vitals.hunger, vitalState: vitals.state });
      playEffect('hurt');
      if (isDown) {
        body.halt();
        self.pose = 'down';
        if (before.vitalState !== 'downed') showToast(t('你倒下了，等待别人来救'));
      }
      if (isKnockedOut) {
        const ko = pickKoDrops(before.inventory);
        patchTown({ inventory: ko.inventory });
        scatterKoDrops(self, ko.dropped);
        showToast(t('失衡倒地 20 秒！'));
      }
      syncSelfHeld();
    },
    spendSelfStamina: (cost) => patchTown((s) => ({ stamina: Math.max(0, s.stamina - cost) })),
    isNative: (id) => stage.has(id),
    publish: (attacker, target, damage, now) => {
      const chunk = chunkAt(attacker.pos);
      const env = publish({ type: 'strike', actorId: attacker.id, targetActorId: target.id, damage, pos: { ...attacker.pos }, chunk });
      emitSound('strike', target.id, attacker.pos, HEAR_COMBAT_RADIUS_M);
      logIncident(buildIncidentEvidence({
        id: `strike:${env.seq}:${attacker.ownerPeerId.slice(0, 8)}`,
        kind: 'strike',
        perpetratorPeerId: attacker.ownerPeerId,
        targetId: target.id,
        chunk,
        pos: { ...attacker.pos },
        eventSeq: env.seq,
        eventSignature: env.signature,
        detail: `strike dmg=${damage}`,
        ts: now,
      }));
    },
    onKnockout: (actor) => {
      const ko = pickKoDrops(inventoryOfActor(actor));
      setInventoryOfActor(actor, ko.inventory);
      scatterKoDrops(actor, ko.dropped);
    },
    onAttacked: (victim, attackerId, damage, isFirstBlow) => {
      const name = actorDisplayName(actors.get(attackerId)?.name ?? t('有人'));
      if (victim === self && isFirstBlow) showToast(t('{0} 打了你', name));
      agents.onAttacked(victim.id, `${name} -${damage}HP`);
    },
  });
  const scatterKoDrops = (actor: ActorRuntime, dropped: readonly ItemSlot[]) => dropped.forEach((slot, idx) => {
    const angle = (idx / Math.max(1, dropped.length)) * Math.PI * 2;
    const spot = { x: actor.pos.x + Math.cos(angle) * 0.9, y: 0, z: actor.pos.z + Math.sin(angle) * 0.9 };
    // 地面拒收的物品留在背包里，回到刚腾出的格子。
    if (typeof dropToGround(slot, spot, 'ko_drop', chunkAt(spot)) === 'string') {
      setInventoryOfActor(actor, addSlotToInventory(inventoryOfActor(actor), slot).inventory);
    }
  });
  const STRIKE_ERROR_TEXT: Record<StrikeError, string> = {
    downed: t('倒下时没法动手'), staggered: t('失衡中，无法行动'), strike_cooldown: t('挥击冷却中'), low_stamina: t('体力不足'),
    target_not_found: t('2.6 米内没有目标'), self_target: t('2.6 米内没有目标'), target_downed: t('对方已经倒下了'), too_far: t('再走近一点'),
  };
  /** 主人出手攻击一个角色；返回给人看的失败原因 */
  const strikeActorTarget = (actorId: string): string | null => {
    const res = combat.strikeAs(self, actorId);
    if (res.ok) {
      playEffect('hit');
      return null;
    }
    return res.error === 'too_far'
      ? describeCommandError({ code: 'OUT_OF_RANGE', distanceM: res.distanceM, requiredRadiusM: STRIKE_RANGE_M }, t('攻击'))
      : STRIKE_ERROR_TEXT[res.error];
  };

  /** P1-6：按目标 id 敲击容器；未指定时保留“先物件后容器”的最近逻辑。 */
  const damageContainerTarget = (containerId?: string): string | null => {
    const at = Date.now();
    const state = useTownStore.getState();
    if (at < state.staggeredUntil) return t('失衡中，无法行动');
    regenVitals(at);
    if (useTownStore.getState().stamina < DAMAGE_PROP_STAMINA_COST) return t('体力不足');
    const dmg = propDamageFor(self.heldItemId);
    if (!containerId) {
      const struck = state.artifacts
        .filter((a) => a.pos && Math.hypot(self.pos.x - a.pos.x, self.pos.z - a.pos.z) <= resolveInteractionRadius(a))
        .sort((a, b) => Math.hypot(self.pos.x - a.pos!.x, self.pos.z - a.pos!.z) - Math.hypot(self.pos.x - b.pos!.x, self.pos.z - b.pos!.z))[0];
      if (struck) return damageArtifact(struck.artifactId, self.heldItemId ?? undefined);
    }
    const cont = containerId
      ? state.containers.find((c) => c.id === containerId)
      : state.containers
        .map((c) => ({ c, d: Math.hypot(self.pos.x - c.pos.x, self.pos.z - c.pos.z) }))
        .filter((x) => x.d <= DAMAGE_PROP_RANGE_M && x.c.durability > 0)
        .sort((a, b) => a.d - b.d)[0]?.c;
    if (!cont || cont.durability <= 0) return t('3 米内没有可破坏的物件或容器');
    if (containerId) {
      const distance = Math.hypot(self.pos.x - cont.pos.x, self.pos.z - cont.pos.z);
      if (distance > DAMAGE_PROP_RANGE_M) {
        return describeCommandError({ code: 'OUT_OF_RANGE', distanceM: distance, requiredRadiusM: DAMAGE_PROP_RANGE_M }, t('敲击'));
      }
    }
    self.lastSwingAt = at;
    patchTown((s) => ({ stamina: Math.max(0, s.stamina - DAMAGE_PROP_STAMINA_COST) }));
    const nextDur = Math.max(0, cont.durability - dmg);
    const opId = newSharedOpId();
    const updated: PhysicalContainer = withSharedOp({
      ...cont,
      durability: nextDur,
      lastMutatedAt: nextSharedTime(cont.lastMutatedAt),
      ...(nextDur <= 0 ? { lockKind: 'unlocked' as const, slots: Array.from({ length: cont.capacity }, () => null) } : {}),
    }, opId);
    if (!world.putContainer(cont.chunk, updated)) return t('写入失败，操作未生效');
    syncWorldView();
    const stamp = sharedMutationStamp('containers', cont.chunk, cont.id, sharedRecordRevision('containers', updated), opId);
    sharedMutationGuard.schedule(stamp, () => {
      if (nextDur <= 0) {
        const unspilled = spillContainerSlots(cont).filter((s, i) => typeof dropToGround(s, { x: cont.pos.x + (i % 3) * 0.5, y: 0, z: cont.pos.z + Math.floor(i / 3) * 0.5 }, 'spill', cont.chunk) === 'string');
        if (unspilled.length) {
          const kept = withSharedOp({ ...retainUnspilledSlots(updated, unspilled), lastMutatedAt: nextSharedTime(updated.lastMutatedAt) }, newSharedOpId());
          if (!world.putContainer(cont.chunk, kept)) console.warn('[town] 容器掉落与回写均失败', cont.id, unspilled);
          showToast(t('写入失败，操作未生效'));
        }
      }
      emitSound('damage_prop', cont.id, cont.pos, HEAR_COMBAT_RADIUS_M);
      syncWorldView();
    }, () => sharedMutationLose(t('操作失败：被别人抢先一步')));
    const env = transport.broadcast({ type: 'damage_prop', targetKind: 'container', targetId: cont.id, damage: dmg, pos: { ...cont.pos }, chunk: cont.chunk });
    logIncident(buildIncidentEvidence({ id: `dmg:${env.seq}:${peerId.slice(0, 8)}`, kind: 'damage_prop', perpetratorPeerId: peerId, targetId: cont.id, chunk: cont.chunk, pos: { ...cont.pos }, eventSeq: env.seq, eventSignature: env.signature, detail: `damage_prop container dmg=${dmg}`, ts: at }));
    return null;
  };

  const logIncident = (inc: IncidentEvidence) => {
    world.addIncident(inc.chunk, inc);
    patchTown((s) => ({ incidents: [...s.incidents.filter((x) => x.id !== inc.id), inc].slice(-60) }));
  };
    const emitSound = (kind: string, targetId: string | undefined, atPos: Vec3, radiusM: number, label?: string) => {
      const evt = { kind, actorPeerId: peerId, actorName: self.name, ...(targetId && { targetId }), ...(label && { label }), pos: { ...atPos }, radiusM, ts: Date.now() };
      patchTown((s) => ({ soundEvents: [...s.soundEvents, evt].slice(-30) }));
      broadcast({ type: 'sensory_sound', kind, actorPeerId: peerId, ...(targetId && { targetId }), ...(label && { label }), pos: evt.pos, radiusM, ts: evt.ts });
    };
    /** Hand a slot to the player; what does not fit lands at their feet, so nothing is ever lost. */
    const giveSlotToSelf = (slot: ItemSlot): string | null => {
      const added = addSlotToInventory(useTownStore.getState().inventory, slot);
      const feet = { x: self.pos.x, y: 0, z: self.pos.z };
      if (slot.kind === 'artifact') {
        const moved = added.ok ? moveArtifact(slot.artifactId, 'actor_inventory', peerId) : dropToGround(slot, feet);
        if (typeof moved === 'string') return moved;
      }
      if (slot.kind === 'item' && added.remainder > 0) {
        const rest = dropToGround({ ...slot, qty: added.remainder }, feet);
        if (typeof rest === 'string') return rest;
      }
      if (added.slotIndex >= 0) patchTown({ inventory: added.inventory });
      if (added.remainder > 0) showToast(t('背包满了，放在了脚边'));
      syncWorldView();
      syncSelfHeld();
      return null;
    };
    /** Undo on top of the CURRENT record; writing an old snapshot back would erase later operations. */
    const returnSlotToContainer = (origin: PhysicalContainer, slot: ItemSlot): void => {
      const now = useTownStore.getState().containers.find((c) => c.id === origin.id);
      const free = now ? now.slots.findIndex((s) => s === null) : -1;
      const restored = now && free >= 0 && world.putContainer(now.chunk, withSharedOp({
        ...now,
        slots: now.slots.map((s, i) => (i === free ? slot : s)),
        lastMutatedAt: nextSharedTime(now.lastMutatedAt),
      }, newSharedOpId()));
      if (!restored && typeof dropToGround(slot, { ...origin.pos }, 'spill', origin.chunk) === 'string' && slot.kind === 'item') {
        receiveSlot(slot, { ...origin.pos }, 'spill', origin.chunk);
      }
      syncWorldView();
    };
    const withdrawFromContainer = (containerId: string, slotIndex: number): string | null => {
      const cont = useTownStore.getState().containers.find((c) => c.id === containerId);
      if (!cont) return t('找不到容器');
      if (Math.hypot(self.pos.x - cont.pos.x, self.pos.z - cont.pos.z) > CONTAINER_RANGE_M) return t('距离太远');
      const inv = useTownStore.getState().inventory;
      const hasValidClaim = Boolean(exchange.claimFrom(cont.gateIssuerPeerId ?? cont.creatorPeerId));
      const hasPositiveTrust = Boolean(delegation.trustedBy(cont.creatorPeerId)?.has(peerId));
      if (!canOpenContainer(cont, peerId, inv, { hasValidClaim, hasPositiveTrust })) return t('容器已上锁');
      const item = cont.slots[slotIndex];
      if (!item) return t('空槽位');
      const added = addSlotToInventory(inv, item);
      if (!added.ok) return t('背包已满');
      const nextSlots = [...cont.slots];
      nextSlots[slotIndex] = null;
      const opId = newSharedOpId();
      const updated: PhysicalContainer = withSharedOp(
        { ...cont, slots: nextSlots, lastMutatedAt: nextSharedTime(cont.lastMutatedAt) },
        opId,
      );
      if (!world.putContainer(cont.chunk, updated)) return t('写入失败，操作未生效');
      syncWorldView();
      const stamp = sharedMutationStamp('containers', cont.chunk, cont.id, sharedRecordRevision('containers', updated), opId);
      sharedMutationGuard.schedule(stamp, () => {
        const err = giveSlotToSelf(item);
        if (err) {
          returnSlotToContainer(cont, item);
          showToast(err);
          return;
        }
        emitSound('container_withdraw', cont.id, cont.pos, HEAR_PILFER_RADIUS_M);
      }, () => sharedMutationLose(t('操作失败：被别人抢先一步')));
      return null;
    };
  const exchange = createExchange(stored.claims, {
    signer, materials, transport: () => transport, displayName: () => identity.displayName, isHidden: social.isHidden,
    serve: aid.serveClaim, expect: aid.expect, publishDispute: (record) => world.addDispute(TOWN_CHUNK, record),
    roomId: stored.roomId,
  });
  const mason = createMason({ world, peerId, self, isHidden: social.isHidden, materials });

  /** 独立主权公民的动作用它自己的密钥签名，其余用主人的 */
  const signerFor = (owner: PeerId) => (sovereignSigner?.peerId === owner ? sovereignSigner : signer);
  const publish = (payload: LinkPayload) => transport.broadcast(payload, undefined,
    sovereignSigner && speaksFor(payload, sovereignSigner.peerId) ? sovereignSigner : signer);
  const broadcast = (payload: LinkPayload) => void publish(payload);
  /** 主人或自家居民：居民用自己的密钥发言，但对主人来说不是外人 */
  const isOwnPeer = (id: PeerId) => id === peerId || id === sovereignSigner?.peerId;
  const keeper = createMemoryKeeper({ world, peerId, self, broadcast, onKept: () => materials.earn('remember') });
  const ritual = createRitual({ world, peerId, broadcast, isHidden: social.isHidden, onLit: (prop, present) => {
    agents.celebrate(prop, present);
    if (Math.hypot(prop.pos.x - self.pos.x, prop.pos.z - self.pos.z) < RITUAL_HAIL_M) materials.earn('ritual');
  } });
  const voice = createVoice({ peerId, broadcast });
  const turing = createTuring();
  const quiz = createQuizPool();
  const recital = createRecital({ self, chunk: () => aoi.current(), broadcast, positionOf: (id) => actors.get(id) });
  const postcards = createPostcards(() => devices.offerSoon());
  const archaeology = createArchaeology({
    self, current: () => aoi.current(), carriedRuins: backpack.ruinCount, hasNeighbors: () => transport.links().some((l) => l.chunk === TOWN_CHUNK),
  });

  const say = (actor: ActorRuntime, text: string) => {
    actor.bubble = text;
    actor.bubbleUntil = Date.now() + BUBBLE_MS;
  };

  // ---------- 世界原住民 ----------
  const stage = createNativeStage((executor) => {
    if (executor === peerId) return self.id;
    const link = transport.linkOf(executor);
    return link ? actorIdFor(executor, 'self', link.device) : null;
  });
  const readRedeemed = (): string[] => {
    try {
      const raw = JSON.parse(localStorage.getItem(REDEEMED_KEY) ?? '[]') as unknown;
      return Array.isArray(raw) ? raw.filter((k): k is string => typeof k === 'string') : [];
    } catch {
      return [];
    }
  };
  const showNatives = () => patchTown({ natives: natives.all() });
  const natives = createNatives({
    signer,
    transport: () => transport,
    docOf: (chunk) => world.docOf(chunk),
    chunk: () => aoi.current(),
    window: () => aoi.window(),
    displayName: () => identity.displayName,
    position: () => self.pos,
    config: () => useTownStore.getState().rental,
    model: () => {
      const { tier, state } = useTownStore.getState().engine;
      if (!tier || state !== 'ready' || engineConfig.tier === 0) return null;
      return { label: engineConfig.backend === 'bridge' ? engineConfig.model : engineConfig.modelId, tier };
    },
    generate: (messages, maxTokens) => agents.generate(messages, maxTokens),
    trustOf: (id) => (aid.reputation.isTrusted(id) ? 1 : delegation.creditOf(id) > 0 ? 0.5 : 0),
    isLowQuality: (id) => delegation.creditOf(id) < 0,
    hostRuins: () => useTownStore.getState().props
      .filter((p) => p.creatorPeerId === peerId && stageOf(p) !== 'fresh')
      .map((p) => ({ kind: 'prop' as const, id: p.id })),
    isVital: () => useTownStore.getState().metabolicByPeer[peerId]?.tier !== 'faint',
    cradle: () => {
      const inRing = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z) <= RITUAL_RADIUS;
      const prop = useTownStore.getState().props
        .find((p) => p.prefabId === 'native_cradle' && p.activationState !== 'blueprint' && inRing(p.pos, self.pos));
      if (!prop) return null;
      const linked = new Set(transport.links().map((link) => link.peerId));
      const others = [...actors.values()]
        .filter((a) => a.kind !== 'sprite' && linked.has(a.ownerPeerId) && !social.isHidden(a.ownerPeerId) && inRing(a.pos, prop.pos))
        .map((a) => a.ownerPeerId);
      return { id: prop.id, others: [...new Set(others)] };
    },
    onInvite: (cradleInvite) => patchTown({ cradleInvite }),
    onBorn: (name) => showToast(t('三人共鸣，{0} 在这里醒来了', name)),
    reward: (executor) => void exchange.issue({
      to: executor, kind: 'proxy_inference', amount: 1, description: t('为世界原住民提供算力的回报'), isTransferable: true, isOneTime: true, days: 7,
    }),
    sense: (native) => {
      // Strictly centered on native.pos: NEVER reads self.pos, self.hp, self.hunger, or host inventory.
      const st = useTownStore.getState();
      const nowMs = Date.now();
      const ranked = rankArtifactsBySalience(st.artifacts, native.pos, st.activeHauls, nowMs, { maxDist: 22 }).slice(0, 6);
      const nearbyArtifacts = ranked.map((r) => ({
        artifactId: r.artifact.artifactId,
        name: r.artifact.name,
        kind: r.artifact.catalogId ?? r.artifact.propKind ?? r.artifact.buildingKind ?? 'artifact',
        stateText: r.artifact.stateText,
        durabilityRatio: r.durabilityRatio,
        ...(summarizeStationForAgents(r.artifact, nowMs) ? { stationSummary: summarizeStationForAgents(r.artifact, nowMs) } : {}),
        dist: r.dist,
        x: r.x,
        z: r.z,
      }));
      const nearbyActors = [...actors.values()]
        .filter((a) => a.id !== native.nativeId && a.kind !== 'sprite' && !social.isHidden(a.ownerPeerId))
        .map((a) => ({
          name: a.name,
          pose: a.pose && a.pose !== 'none' ? a.pose : 'stand',
          vitalState: a.vitalState ?? 'healthy',
          dist: Math.hypot(a.pos.x - native.pos.x, a.pos.z - native.pos.z),
        }))
        .filter((a) => a.dist <= (a.pose === 'crouch' ? CROUCH_STEALTH_RANGE_M : 12))
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 6);
      const heardSounds = collectHeardSounds({
        observerPos: native.pos,
        artifacts: st.artifacts,
        soundEvents: st.soundEvents,
        nowMs,
        limit: 4,
      }).map((s) => s.text);
      return { nearbyArtifacts, nearbyActors, heardSounds };
    },
    onTick: (native, env) => {
      stage.tick(native, env);
      if (env.senderPeerId !== peerId) return;
      for (const action of env.payload.worldActions) {
        if (action.type === 'restore_memory') {
          if (action.targetKind === 'prop') {
            keeper.restoreProp(self, action.targetId);
          } else if (action.targetKind === 'note') {
            const note = useTownStore.getState().notes.find((n) => n.id === action.targetId);
            if (note) keeper.restoreNote(note);
          } else if (action.targetKind === 'relic') {
            liveClient?.restoreRelic(action.targetId, false);
          } else if (action.targetKind === 'artifact') {
            const art = artifactOf(action.targetId);
            if (art?.relic) liveClient?.restoreRelic(art.relic.id, false);
            else if (art) {
              const updated: SemanticArtifact = { ...art, lastWitnessedAt: Date.now(), lastMutatedAt: Date.now() };
              if (world.putArtifact(chunkOfArtifact(art), updated)) syncWorldView();
            }
          }
        } else if (action.type === 'artifact_mutate') {
          const existing = artifactOf(action.artifactId);
          if (!existing?.pos) continue;
          const distM = Math.hypot(native.pos.x - existing.pos.x, native.pos.z - existing.pos.z);
          if (distM > 6) continue;
          const res = mutateArtifactIfAllowed(existing, {
            actorPeerId: peerId,
            actorName: native.genesisCore.name,
            actionVerb: action.actionVerb,
            newStateText: action.newStateText,
            activityKind: inferActivityKind(action.newStateText, existing.catalogId),
            distanceM: 0,
            now: Date.now(),
          });
          if (!res.ok) continue;
          if (!world.putArtifact(chunkOfArtifact(existing), res.artifact)) continue;
          patchTown((s) => ({ artifacts: s.artifacts.map((a) => (a.artifactId === existing.artifactId ? res.artifact : a)) }));
          broadcast(artifactMutatePayload(res.artifact, chunkOfArtifact(existing), {
            actionVerb: res.artifact.lastActionVerb ?? action.actionVerb,
            lastActorName: native.genesisCore.name,
          }));
          if (existing.catalogId === 'upright_piano' || action.actionVerb === 'play') {
            emitSound('piano', existing.artifactId, existing.pos, PIANO_HEAR_RANGE_M, action.newStateText.slice(0, 48));
          }
        }
      }
    },
    onChange: showNatives,
    redeemed: readRedeemed(),
    saveRedeemed: (ledger) => {
      try { localStorage.setItem(REDEEMED_KEY, JSON.stringify(ledger)); } catch { /* 隐私模式下只在本次有效 */ }
    },
  });
  const hearNatives = (chat: ChatPayload, speaker: PeerId, kind: string) => {
    for (const native of natives.visible()) {
      if (chat.actorId === native.nativeId) continue;
      const route = addressedTo({ id: native.nativeId, name: native.genesisCore.name },
        { ...chat, kind, name: actors.get(chat.actorId)?.name ?? '' }, [...actors.values()]);
      if (route === 'other') continue;
      const isNamed = route === 'self' && (kind === 'human' || Math.hypot(chat.pos.x - native.pos.x, chat.pos.z - native.pos.z) <= FACE_TO_FACE_M);
      const isClose = kind === 'human' && Math.hypot(chat.pos.x - native.pos.x, chat.pos.z - native.pos.z) <= NATIVE_EARSHOT_M;
      if (isNamed || isClose) natives.address(native.nativeId, speaker, actors.get(chat.actorId)?.name ?? t('有人'), chat.text);
    }
  };

  // ---------- 远端角色 ----------
  const residentInventories = new Map<string, ActorInventory>();
  const outputClaimCoordinators = new Map<string, OutputClaimCoordinator>();
  const removeActor = (id: string) => {
    const actor = actors.get(id);
    if (!actor || !actors.delete(id)) return;
    movement.forget(id);
    forgetActorLabelCache(id);
    outputClaimCoordinators.delete(id);
    residentInventories.delete(id);
    const st = useTownStore.getState();
    if (st.agentCards[id] !== undefined || st.thoughtTraces[id] !== undefined) {
      patchTown((s) => {
        const agentCards = { ...s.agentCards };
        const thoughtTraces = { ...s.thoughtTraces };
        delete agentCards[id];
        delete thoughtTraces[id];
        return { agentCards, thoughtTraces };
      });
    }
    syncActorIds();
    let changed = false;
    for (const [artifactId, session] of [...hauls]) {
      if (id.endsWith(':self') && session.leaderId === actor.ownerPeerId) {
        hauls.delete(artifactId);
        expiredHauls.delete(artifactId);
        changed = true;
      } else if (session.helperIds.includes(actor.ownerPeerId)) {
        hauls.set(artifactId, { ...session, helperIds: session.helperIds.filter((p) => p !== actor.ownerPeerId) });
        changed = true;
      }
    }
    if (changed) {
      publishHauls();
      syncWorldView();
    }
  };

  const onTransform = (packet: EphemeralTransformPacket, link: AuthedLink) => {
    if (social.isHidden(link.peerId)) return;
    const canSprint = (packet.hp ?? 100) >= 30 && (packet.hunger ?? 100) >= 30 && packet.vitalState !== 'downed';
    const downed = packet.vitalState === 'downed' || packet.hp === 0;
    if (!movement.accept(packet.actorId, packet.pos, {
      downed,
      sprinting: packet.pose === 1,
      canSprint,
    })) {
      const fallen = actors.get(packet.actorId);
      if (downed && fallen) {
        fallen.hp = packet.hp ?? 0;
        fallen.hunger = packet.hunger ?? fallen.hunger;
        fallen.vitalState = 'downed';
        fallen.pose = 'down';
      }
      return transport.reportViolation(link, 'speed');
    }
    const existing = actors.get(packet.actorId);
    if (packet.isStaggered) poiseTracker.observeStagger(packet.actorId, true);
    if (existing) {
      applyTransform(existing, packet, Date.now());
      return;
    }
    const owned = [...actors.values()].filter((a) => isActorOn(a.id, link)).length;
    if (owned >= MAX_ACTORS_PER_PEER) return;
    const actor = createActor(
      { ...packet, id: packet.actorId, name: packet.displayName },
      false,
    );
    applyTransform(actor, packet, Date.now());
    actors.set(actor.id, actor);
    syncActorIds();
  };

  /** 拉黑或共识折叠生效时，立即移除其角色与已显示的发言 */
  const purgeHidden = () => {
    for (const actor of [...actors.values()]) {
      if (!actor.isLocal && social.isHidden(actor.ownerPeerId)) removeActor(actor.id);
    }
    const { chat } = useTownStore.getState();
    const visible = chat.filter((c) => c.peerId === peerId || !social.isHidden(c.peerId));
    if (visible.length !== chat.length) patchTown({ chat: visible });
  };

  // ---------- 聊天 ----------
  /** 全区发言在本区块内总是清晰；近场发言随距离渐弱，0 即听不见 */
  const clarityOf = (chat: ChatPayload): number =>
    chat.channel === 'chunk'
      ? Number(chunkAt(chat.pos) === aoi.current())
      : clarityStep(clarityAt(Math.hypot(chat.pos.x - self.pos.x, chat.pos.z - self.pos.z)));

  const receiveChat = (chat: ChatPayload, env: SignedEnvelope<LinkPayload>) => {
    const eventId = `${env.senderPeerId.slice(0, 8)}-${env.seq}`;
    agents.hear(chat, eventId, env.senderPeerId, env.seq); // 分身与居民以自己的位置判断能否听见
    hearNatives(chat, env.senderPeerId, actors.get(chat.actorId)?.kind ?? 'human');
    const isMyAnswer = aid.onReply(env.senderPeerId, chat.replyToEventId);
    const actor = actors.get(chat.actorId);
    if (actor?.kind === 'sprite') return; // 小精灵不会说话
    if (isMyAnswer && actor) dialoguePartner = { actorId: actor.id, near: true };
    const entry: ChatEntry = {
      id: eventId,
      seq: env.seq,
      actorId: chat.actorId,
      ...(chat.targetActorId ? { targetActorId: chat.targetActorId } : {}),
      ...(chat.targetName ? { targetName: chat.targetName } : {}),
      peerId: env.senderPeerId,
      name: actor?.name ?? t('远处的人'),
      kind: actor?.kind ?? 'human',
      text: chat.text,
      channel: chat.channel,
      at: env.timestamp,
      isSelf: env.senderPeerId === peerId && chat.actorId === self.id,
      pos: chat.pos,
      isAiChatter: !!actor && actor.kind !== 'human' && !chat.replyToEventId,
    };
    // 自己没听清也要记下：别人附议凑满两次后，这句话会传遍全区
    if (chat.channel === 'proximity' && chunkAt(chat.pos) === aoi.current()) voice.record(env.senderPeerId, env.seq, { entry, pos: chat.pos, at: Date.now() });
    const clarity = isMyAnswer ? 1 : clarityOf(chat);
    if (clarity <= 0) return;
    if (chat.isQuizzable && !entry.isSelf && !isOwnPeer(env.senderPeerId) && clarity === 1 && actor) {
      quiz.offer({ id: eventId, peerId: env.senderPeerId, kind: actor.kind, text: chat.text, names: [...actors.values()].map((a) => a.name) });
    }
    if (actor) say(actor, chat.text); // 头顶气泡由渲染层按实时距离处理
    pushChat({ ...entry, text: garble(chat.text, clarity) });
  };

  const speakAs = (actor: ActorRuntime, rawText: string, channel: ChatPayload['channel'] = 'proximity', replyToEventId?: string, targetActorId?: string) => {
    const text = rawText.trim().slice(0, MAX_CHAT_LENGTH);
    if (!text) return;
    // v2.0：每个 actorId 独立限频桶，托管 AI 与人类主人互不挤占额度
    const bucket = actor.id;
    if (actor !== self && !replyToEventId && !chatLimiter.allow(`idle:${bucket}`, IDLE_TALK_RULE)) return;
    // 同区智能体的寒暄和互相应答共用这一段额度；回答真人提问不受影响
    const chatReply = !!replyToEventId && /^[0-9a-f]{8}-\d+$/i.test(replyToEventId);
    if (actor.kind !== 'human' && (!replyToEventId || chatReply) && (!targetActorId || actors.get(targetActorId)?.kind !== 'human')) {
      const now = Date.now();
      const recent = useTownStore.getState().chat.filter((line) => line.kind !== 'human' && now - line.at < 60_000);
      if (recent.length >= 12 || recent.filter((line) => now - line.at < 15_000).length >= 4) return;
    }
    if (!chatLimiter.allow(`chat:${bucket}`, RATE_RULES.chat)) {
      if (actor === self && !agents.isAfk()) showToast(t('说得太快了，歇一会儿再发'));
      return;
    }
    const onMic = isNearActiveMic(actor.pos, useTownStore.getState().artifacts);
    const finalChannel: ChatPayload['channel'] = onMic ? 'chunk' : channel;
    const finalText = onMic && !text.startsWith('🎙') ? `🎙 ${text}`.slice(0, MAX_CHAT_LENGTH) : text;
    const targetName = targetActorId && actors.get(targetActorId)?.name;
    const payload: ChatPayload = { type: 'chat', actorId: actor.id, ...(targetActorId && { targetActorId }), ...(targetName && { targetName }), channel: finalChannel, text: finalText, pos: { ...actor.pos }, ...(replyToEventId && { replyToEventId }), ...(useTownStore.getState().isQuizzable && { isQuizzable: true as const }) };
    receiveChat(payload, publish(payload));
    say(actor, finalText);
    // P1-14：自言自语时明确告诉玩家——附近没有人能听见（麦克风全区广播除外）。
    if (actor === self) {
      const others = [...actors.values()].filter((a) => a.id !== self.id && a.kind !== 'sprite');
      const heard = finalChannel === 'chunk'
        ? others.length > 0
        : others.some((a) => a.vitalState !== 'downed' && Math.hypot(a.pos.x - self.pos.x, a.pos.z - self.pos.z) <= CHAT_PROXIMITY_RADIUS_M);
      if (!heard) showToast(t('附近没有人听到'));
    }
    return true;
  };

  /** 向智能体提问只点对点发送，自己的聊天栏里留一行记录 */
  const echoQuestion = (text: string, targetName: string) => {
    say(self, text);
    pushChat({
      id: crypto.randomUUID(), seq: 0, actorId: self.id, peerId, name: self.name, kind: self.kind, text: t('（对{0}）{1}', targetName, text),
      channel: 'proximity', at: Date.now(), isSelf: true,
    });
  };
  const askAgents = (everyone: readonly { id: string; name: string }[], rawText: string) => {
    const text = rawText.trim();
    if (!text || !everyone.length) return;
    // 原住民没有自己的节点：当面说出口，由当值宿主应答
    const native = everyone.find((a) => natives.has(a.id));
    if (native) {
      dialoguePartner = { actorId: native.id, near: true };
      return speakAs(self, `@${native.name} ${text}`, 'proximity', undefined, native.id);
    }
    const targets = everyone.filter((t) => actors.get(t.id)?.kind !== 'human' && !natives.has(t.id));
    // 对方是真人时就当面说；迷雾模式下两种情形看起来一样
    if (!targets.length) return speakAs(self, everyone.length > 1 ? text : `${everyone[0]!.name}，${text}`, 'proximity', undefined, everyone.length === 1 ? everyone[0]!.id : undefined);
    if (!chatLimiter.allow('ask', RATE_RULES.chat)) return showToast(t('问得太快了，歇一会儿再发'));
    const isSwarm = targets.length > 1;
    const sent = isSwarm ? aid.askSwarm(targets.map((t) => t.id), text) : Number(aid.askAgent(targets[0]!.id, text));
    if (!sent) return showToast(t('对方刚刚离开，没有收到你的问题'));
    dialoguePartner = { actorId: targets[0]!.id, near: true };
    echoQuestion(text, isSwarm ? t('身边的大家') : targets[0]!.name);
  };

  /** 角色交给分身时，主人不能借它的名义公开发言；要说话先收回控制 */
  const speakAsOwner = (send: () => void) => {
    if (agents.isAfk()) return showToast(t('角色托管中，收回控制后才能发言'));
    send();
  };

  // ---------- 记忆重现 ----------
  const rippledAt = new Map<PeerId, number>();
  const onRestored = ({ link, chunk, count, isCarrier }: Restoration) => {
    aid.thankSeeder(link.peerId, chunk);
    if (!isCarrier || social.isHidden(link.peerId) || !aoi.window().includes(chunk)) return;
    if (Date.now() - (rippledAt.get(link.peerId) ?? 0) < RIPPLE_COOLDOWN_MS) return;
    rippledAt.set(link.peerId, Date.now());
    const carrier = actors.get(actorIdFor(link.peerId, 'self', link.device));
    const origin = carrier?.pos ?? self.pos;
    pushRipple(origin.x, origin.z);
      showToast(t('旅人 {0} 带回了 {1} 条遗失的街区记忆', actorDisplayName(carrier?.name ?? t('远方来客')), count));
  };

  // ---------- 网络 ----------
  const onTransit = (payload: PortalTransit) => {
    const anchor = world.portals().find((a) => a.id === payload.portalId && isTownAnchor(a) && a.activationState === 'active' && !social.isHidden(a.creatorPeerId));
    if (isValidTransit(payload, anchor, movement.position(payload.actorId))) movement.allowTeleport(payload.actorId, payload.toPos);
  };
  const onBeckon = (actorId: string, intent: BeckonIntent) => {
    const actor = actors.get(actorId);
    if (actor) agents.onBeckon(intent, actor, ritual.nearestTo(actor.pos, RITUAL_HAIL_M));
  };
  const recordWitnessLink = (witnessPeerId: PeerId, targetPeerId: PeerId, targetPos?: Vec3) => {
    if (witnessPeerId === targetPeerId) return;
    witnessed.set(targetPeerId, recordWitnessReceipt(witnessed.get(targetPeerId) ?? [], { witnessPeerId, kind: 'restore_or_mutate', ts: Date.now() }));
    patchTown((s) => ({
      witnessLinks: [...s.witnessLinks.filter((w) => Date.now() - w.ts < 300_000), { witnessPeerId, targetPeerId, ...(targetPos && { targetPos }), ts: Date.now() }].slice(-48),
    }));
  };
  const witnessed = new Map<PeerId, WitnessReceipt[]>();
  const firstSeen = createFirstSeen(peerId);
  const syncMetabolism = (now: number) => {
    const peerIds = new Set<PeerId>([peerId, ...transport.links().map((l) => l.peerId)]);
    const next: Record<string, MetabolicSnapshot> = {};
    for (const id of peerIds) {
      next[id] = computeMetabolicSnapshot(
        witnessed.get(id) ?? [],
        { weightOf: (wp) => (aid.reputation.isTrusted(wp) ? 1.0 : delegation.creditOf(wp) > 0 ? 0.5 : 0) },
        now,
        firstSeen.of(id, now),
        id,
      );
    }
    patchIfChanged('metabolicByPeer', next);
  };

  /**
   * 接收方独立判距：除发送者随身的物件外，发送者与目标都要能定位，否则返回 undefined。
   * 有自身坐标的物件返回 0，由 validateWorldCommand 按交互半径判距。
   */
  const remoteDistanceTo = (artifact: SemanticArtifact, senderPeerId: PeerId, sender: { pos: { x: number; z: number } } | undefined): number | undefined => {
    const holderId = artifact.parentKind === 'actor_inventory' ? artifact.parentId : undefined;
    if (holderId === senderPeerId) return 0;
    const spot = holderId === undefined ? artifactWorldPos(artifact, useTownStore.getState().artifacts)
      : holderId === peerId ? self.pos
        : [...actors.values()].find((a) => a.ownerPeerId === holderId && a.id.endsWith(':self'))?.pos;
    if (!sender || !spot) return undefined;
    return artifact.pos ? 0 : Math.hypot(sender.pos.x - spot.x, sender.pos.z - spot.z);
  };

  const onEvent = (env: SignedEnvelope<LinkPayload>, link: AuthedLink) => {
    const { payload, senderPeerId } = env;
    if (social.isHidden(senderPeerId)) return undefined; // 被隔离者的任何数据都不处理、不转发
    switch (payload.type) {
      case 'chat': return receiveChat(payload, env);
      case 'portal_jump': return void movement.allowTeleport(payload.actorId, portalArrival(payload.to));
      case 'portal_transit': return onTransit(payload);
      case 'service_vouch':
        if (payload.providerPeerId === peerId) materials.earn('thanks');
        return aid.onVouch(env);
      case 'proxy_chat_request': return aid.onRequest(payload, link);
      case 'conv_signal': {
        if (payload.signal === 'bye' && payload.reason === 'out_of_range' && payload.toActorId === self.id) {
          showToast(t('你走远了，对话结束'));
          if (dialoguePartner && dialoguePartner.actorId === payload.fromActorId) dialoguePartner = null;
        }
        return agents.onConvSignal(payload);
      }
      case 'chunk_digest_gossip': return backpack.hear(payload, link);
      case 'restore_memory': {
        const prop = payload.targetKind === 'prop' ? useTownStore.getState().props.find((p) => p.id === payload.targetId) : undefined;
        if (prop) recordWitnessLink(senderPeerId, prop.creatorPeerId, prop.pos);
        return keeper.onRemote(payload);
      }
      case 'ritual_pulse': return ritual.onPulse(payload);
      case 'bell_broadcast': return voice.onBell(payload, senderPeerId);
      case 'chat_echo':
        recordWitnessLink(senderPeerId, payload.targetPeerId);
        return voice.onEcho(payload, senderPeerId);
      case 'device_cert': {
        const res = verifyDeviceCert(payload.cert);
        if (!res.ok) return undefined;
        return undefined;
      }
      case 'key_rotation': {
        if (!verifyKeyRotation(payload.rotation).ok) return undefined;
        return undefined;
      }
      case 'ballot_create': {
        const poll = payload.poll;
        const bits = resolvePowBits();
        const commitNow = () => patchTown((s) => ({
          ballots: [...s.ballots.filter((b) => b.pollId !== poll.pollId), poll],
        }));
        if (bits <= 0) return commitNow();
        if (!poll.pow || poll.pow.bits < bits) return undefined;
        void verifyPow(powChallengeForBallot(poll.pollId, poll.creatorMasterId), poll.pow.nonce, bits).then((ok) => {
          if (ok) commitNow();
        }).catch(() => {});
        return undefined;
      }
      case 'ballot_commit': {
        const s = useTownStore.getState();
        const poll = s.ballots.find((b) => b.pollId === payload.commit.pollId);
        const existing = s.ballotCommits.find((c) => c.pollId === payload.commit.pollId && c.masterId === payload.commit.masterId);
        if (!canAcceptBallotCommit(poll, payload.commit, existing, Date.now())) return undefined;
        const bits = resolvePowBits();
        const storeCommit = () => patchTown((st) => {
          const curPoll = st.ballots.find((b) => b.pollId === payload.commit.pollId);
          const curExisting = st.ballotCommits.find((c) => c.pollId === payload.commit.pollId && c.masterId === payload.commit.masterId);
          if (!canAcceptBallotCommit(curPoll, payload.commit, curExisting, Date.now())) return {};
          return {
            ballotCommits: [
              ...st.ballotCommits.filter((c) => !(c.pollId === payload.commit.pollId && c.masterId === payload.commit.masterId)),
              payload.commit,
            ],
          };
        });
        if (bits <= 0) return storeCommit();
        if (!payload.commit.pow || payload.commit.pow.bits < bits) return undefined;
        void verifyPow(powChallengeForVote(payload.commit.pollId, payload.commit.masterId), payload.commit.pow.nonce, bits).then((ok) => {
          if (ok) storeCommit();
        }).catch(() => {});
        return undefined;
      }
      case 'ballot_reveal': {
        const s = useTownStore.getState();
        const poll = s.ballots.find((b) => b.pollId === payload.reveal.pollId);
        if (!canAcceptBallotReveal(poll, payload.reveal, Date.now())) return undefined;
        return patchTown((st) => ({
          ballotReveals: [
            ...st.ballotReveals.filter((r) => !(r.pollId === payload.reveal.pollId && r.masterId === payload.reveal.masterId)),
            payload.reveal,
          ],
        }));
      }
      case 'checkpoint_publish': {
        const s = useTownStore.getState();
        const cp = payload.checkpoint;
        if (!verifyCheckpoint(cp).ok) return undefined;
        void (async () => {
          const tallies = await Promise.all(
            s.ballots.map((poll) => tallyBallot(poll, s.ballotCommits, s.ballotReveals)),
          );
          const { merkleRoot } = await computeChunkMerkleRoot({
            chunkKey: cp.chunkKey,
            artifacts: s.artifacts.filter((a) => !a.pos || chunkAt(a.pos) === cp.chunkKey),
            props: s.props.filter((p) => chunkAt(p.pos) === cp.chunkKey),
            containers: s.containers.filter((c) => c.chunk === cp.chunkKey),
            ballotTallies: tallies,
          });
          const check = verifyCheckpoint(cp, merkleRoot);
          if (!check.ok || check.diverged) return;
          patchTown((st) => ({
            checkpoints: [
              ...st.checkpoints.filter((c) => !(c.chunkKey === cp.chunkKey && c.epoch === cp.epoch)),
              cp,
            ].slice(-12),
          }));
        })().catch(() => {});
        return undefined;
      }
      case 'artifact_create': {
        const nowAt = Date.now();
        const recent = (artifactBurstByPeer.get(senderPeerId) ?? []).filter((ts) => nowAt - ts < 5 * 60_000);
        const created = validateAndCreateArtifact({ ...payload.artifact, now: nowAt }, useTownStore.getState().artifacts);
        if (!created.ok) return undefined;
        const powBits = resolvePowBits();
        const pow = (payload as { pow?: PowStamp }).pow;
        if (shouldRequireArtifactPow(recent, nowAt) && powBits > 0) {
          if (!pow || pow.bits < powBits) return undefined;
          void verifyPow(powChallengeForArtifact(created.artifact.artifactId, senderPeerId), pow.nonce, powBits).then((ok) => {
            if (!ok) return;
            artifactBurstByPeer.set(senderPeerId, [...recent, nowAt]);
            patchTown((s) => ({ artifacts: [...s.artifacts.filter((a) => a.artifactId !== created.artifact.artifactId), created.artifact] }));
          }).catch(() => {});
          return undefined;
        }
        artifactBurstByPeer.set(senderPeerId, [...recent, nowAt]);
        return patchTown((s) => ({ artifacts: [...s.artifacts.filter((a) => a.artifactId !== created.artifact.artifactId), created.artifact] }));
      }
      case 'artifact_mutate': {
        const existing = useTownStore.getState().artifacts.find((a) => a.artifactId === payload.artifactId);
        if (!existing) return undefined;
        const propPos = artifactWorldPos(existing, useTownStore.getState().artifacts);
        const actor = actors.get(actorIdFor(senderPeerId, 'self', link.device));
        const remoteDistanceM = remoteDistanceTo(existing, senderPeerId, actor);
        if (remoteDistanceM === undefined) return undefined;
        const now = Date.now();
        const verdict = validateWorldCommand(
          { artifacts: useTownStore.getState().artifacts },
          {
            actorPeerId: senderPeerId,
            ...(actor?.name || payload.lastActorName ? { actorName: payload.lastActorName ?? actor?.name } : {}),
            ...(actor ? { pos: { x: actor.pos.x, z: actor.pos.z } } : {}),
            ...(payload.attachedClaim ? { attachedClaim: payload.attachedClaim } : {}),
            trustOf: (holder) => delegation.trustedBy(holder),
            now,
          },
          {
            type: 'mutate_artifact', artifactId: payload.artifactId, actionVerb: payload.actionVerb,
            newStateText: payload.newStateText, microGeo: payload.microGeo,
            ...(payload.attachedClaim ? { attachedClaim: payload.attachedClaim } : {}),
          },
        );
        if (!verdict.ok) return undefined;
        const res = mutateArtifactIfAllowed(existing, {
          actorPeerId: senderPeerId, actionVerb: payload.actionVerb, newStateText: payload.newStateText, microGeo: payload.microGeo,
          activityKind: payload.activityKind ?? inferActivityKind(payload.newStateText, existing.catalogId),
          actorName: payload.lastActorName ?? actor?.name,
          distanceM: remoteDistanceM, now, attachedClaim: payload.attachedClaim as never,
          holderPositiveTrust: delegation.trustedBy(existing.holderPeerId),
        });
        if (!res.ok) return undefined;
        const merged: SemanticArtifact = {
          ...res.artifact,
          ...(Array.isArray(payload.traits) ? { traits: payload.traits } : {}),
          ...(typeof payload.interactionRadius === 'number' ? { interactionRadius: payload.interactionRadius } : {}),
          ...(payload.production ? { production: payload.production } : {}),
          ...(payload.station ? { station: payload.station } : {}),
        };
        if (res.witnessed) recordWitnessLink(senderPeerId, merged.creatorPeerId, propPos);
        return patchTown((s) => ({ artifacts: s.artifacts.map((a) => (a.artifactId === merged.artifactId ? merged : a)) }));
      }
      case 'artifact_transfer': {
        const existing = useTownStore.getState().artifacts.find((a) => a.artifactId === payload.artifactId);
        if (!existing) return undefined;
        const senderActor = actors.get(actorIdFor(senderPeerId, 'self', link.device));
        const remoteDistanceM = remoteDistanceTo(existing, senderPeerId, senderActor);
        if (remoteDistanceM === undefined) return undefined;
        const verdict = validateWorldCommand(
          { artifacts: useTownStore.getState().artifacts },
          {
            actorPeerId: senderPeerId,
            ...(senderActor ? { pos: { x: senderActor.pos.x, z: senderActor.pos.z } } : {}),
            trustOf: (holder) => delegation.trustedBy(holder),
            now: Date.now(),
          },
          {
            type: 'transfer_artifact', artifactId: payload.artifactId,
            targetKind: payload.targetKind, targetId: payload.targetId,
            ...(payload.pos ? { pos: payload.pos } : {}),
          },
        );
        if (!verdict.ok) return undefined;
        const res = transferArtifactIfAllowed(existing, payload.targetKind, payload.targetId, payload.pos, remoteDistanceM, useTownStore.getState().artifacts, Date.now(), senderPeerId);
        if (!res.ok) return undefined;
        const a = res.artifact;
        patchTown(s => ({artifacts:s.artifacts.map(old => old.artifactId===a.artifactId ? a : old)}));
        if (a.parentKind==='actor_inventory' && a.parentId===peerId && a.portable) {
          const inv = useTownStore.getState().inventory;
          if (inv.slots.some(slot => slot?.kind==='artifact' && slot.artifactId===a.artifactId)) return undefined;
          const added = addSlotToInventory(inv,{kind:'artifact',artifactId:a.artifactId,name:a.name});
          if (added.ok) patchTown({inventory:added.inventory});
          else moveArtifact(a.artifactId,'chunk_ground',aoi.current(),self.pos);
          syncSelfHeld();
        }
        return undefined;
      }
      case 'gesture_beckon': return onBeckon(payload.actorId, payload.intent);
      case 'actor_leave': return removeActor(payload.actorId);
      case 'agent_thought_arc': return pushArc(payload.fromActorId, payload.toActorId, payload.topic);
      case 'arbiter_heartbeat': return zone.onHeartbeat(payload, link);
      case 'mute_signal':
        social.recordSignal(senderPeerId, payload.targetPeerId, payload.muted);
        purgeHidden();
        return syncWorldView();
      case 'self_sync': return devices.receive(payload, link);
      case 'trust_list':
        delegation.onList(env);
        refreshTrust();
        return syncWorldView();
      case 'melody_play': return void recital.onRemote(payload);
      case 'proxy_decline':
        // P1-16：拒绝原因各有各的说法，不再一律说成“只替信任的人推理”。
        if (aid.onDecline(senderPeerId, payload.requestId)) {
          showToast(payload.reason === 'failed'
            ? t('对方的模型没能答出来，换个问法再试')
            : payload.reason === 'busy'
              ? t('对方正忙，前面还有人在等，请稍后再问')
              : payload.reason === 'not_hosted'
                ? t('对方现在没有可用的居民模型来回答')
                : payload.reason === 'untrusted'
                  ? t('对方现在只替自己信任的人推理')
                  : t('对方婉拒了这次提问'));
        }
        return undefined;
      case 'proxy_ack':
        if (aid.onAck(senderPeerId, payload.requestId)) showToast(t('对方答应了，正在过来'));
        return undefined;
      case 'claim_transfer':
      case 'claim_redeem_request':
      case 'claim_redeem_ack': return exchange.onEvent(payload, link);
      case 'agent_card':
        return patchTown((s) => ({ agentCards: { ...s.agentCards, [payload.card.actorId]: payload.card } }));
      case 'thought_trace':
        return patchTown((s) => {
          if (s.agentCards[payload.actorId]?.transparency === 'fog') return s;
          // 重新连上时对方会补发最近几条，已经有的不重复记。
          if (s.thoughtTraces[payload.actorId]?.some((seen) => seen.ts === payload.ts)) return s;
          const summary = stripThinking(payload.summary).trim().slice(0, 280);
          if (!summary) return s;
          const cleanTrace = { ...payload, summary, activeGoal: stripThinking(payload.activeGoal).trim().slice(0, 140) };
          return {
            thoughtTraces: {
              ...s.thoughtTraces,
              [payload.actorId]: [...(s.thoughtTraces[payload.actorId] ?? []), cleanTrace].slice(-30),
            },
          };
        });
      case 'crdt_state_vector':
      case 'crdt_update':
      case 'sync_frame': return world.receive(payload, link);
      case 'media_probe':
      case 'media_have':
      case 'media_want':
      case 'media_chunk':
        return void mediaTransfer.handleMessage(senderPeerId, payload as MediaTransferMessage);
      case 'mint_relic':
        if (isMediaRelicMeta(payload.relic) && payload.relic.authorId === senderPeerId) {
          // Never re-sign a peer's relic into Yjs with our own key; Yjs receives the author-signed entry via crdt_update.
          const prev = peerRelics.get(payload.relic.id);
          if (!prev || payload.relic.lastTouchedAt >= prev.lastTouchedAt) peerRelics.set(payload.relic.id, payload.relic);
          if (payload.relic.cid) {
            const cid = payload.relic.cid;
            void defaultMediaBlobStore.get(cid).then((b) => { if (!b) mediaTransfer.probe(cid); });
          }
          syncWorldView();
        }
        return undefined;
      case 'restore_relic': {
        const target = useTownStore.getState().relics.find((r) => r.id === payload.relicId);
        if (target) {
          const now = Date.now();
          const prevTouch = relicTouchOverlay.get(target.id);
          relicTouchOverlay.set(target.id, {
            lastTouchedAt: Math.max(prevTouch?.lastTouchedAt ?? 0, now),
            ...(payload.verifyPointer && target.pointerUri ? { pointerVerifiedAt: now } : prevTouch?.pointerVerifiedAt ? { pointerVerifiedAt: prevTouch.pointerVerifiedAt } : {}),
          });
          patchTown((s) => ({
            relicRestoreFlash: { ...s.relicRestoreFlash, [target.id]: now },
          }));
          syncWorldView();
        }
        return undefined;
      }
      case 'copy_relic':
        if (isMediaRelicMeta(payload.newRelic) && payload.newRelic.authorId === senderPeerId) {
          const prev = peerRelics.get(payload.newRelic.id);
          if (!prev || payload.newRelic.lastTouchedAt >= prev.lastTouchedAt) peerRelics.set(payload.newRelic.id, payload.newRelic);
          if (payload.newRelic.cid) {
            const cid = payload.newRelic.cid;
            void defaultMediaBlobStore.get(cid).then((b) => { if (!b) mediaTransfer.probe(cid); });
          }
          syncWorldView();
        }
        return undefined;
      case 'gramophone_insert':
      case 'gramophone_eject':
      case 'gramophone_toggle':
      case 'shelf_insert':
      case 'shelf_take':
      case 'place_relic_artifact':
      case 'pickup_relic_artifact':
        syncWorldView();
        return undefined;
      case 'native_lease_bid':
      case 'native_tick_commit':
      case 'native_claim_redeem':
      case 'native_doc_request':
      case 'native_doc_state':
      case 'native_cosign_request':
      case 'native_cosign': return natives.receive(env as never, link);
      case 'item_give': {
        if (payload.targetPeerId !== peerId || payload.slot.kind==='artifact') return undefined;
        // 暂存时保留那条提示，不要被“收到物品”盖掉。
        if (receiveSlot(payload.slot)) showToast(t('收到物品：{0}', itemName(payload.slot.itemId)));
        return undefined;
      }
      case 'sensory_sound': {
        const hearers = [self.pos, ...natives.visible().map((n) => n.pos)];
        const inRange = hearers.some((p) => Math.hypot(payload.pos.x - p.x, payload.pos.z - p.z) <= payload.radiusM);
        if (!inRange) return undefined;
        const senderActor = [...actors.values()].find((a) => a.ownerPeerId === senderPeerId && a.id.endsWith(':self'));
        const actorName = senderActor?.name ?? senderPeerId.slice(0, 8);
        patchTown((s) => ({
          soundEvents: [
            ...s.soundEvents,
            {
              kind: payload.kind,
              actorPeerId: senderPeerId,
              actorName,
              ...(payload.targetId && { targetId: payload.targetId }),
              ...(payload.label && { label: payload.label }),
              pos: payload.pos,
              radiusM: payload.radiusM,
              ts: payload.ts,
            },
          ].slice(-30),
        }));
        return undefined;
      }
      case 'strike': {
        const attacker = actors.get(payload.actorId);
        if (attacker) attacker.lastSwingAt = Date.now();
        const at = Date.now();
        logIncident(buildIncidentEvidence({
          id: `strike:${env.seq}:${senderPeerId.slice(0, 8)}`,
          kind: 'strike',
          perpetratorPeerId: senderPeerId,
          targetId: payload.targetActorId,
          chunk: payload.chunk,
          pos: payload.pos,
          eventSeq: env.seq,
          eventSignature: env.signature,
          detail: `strike dmg=${payload.damage}`,
          ts: at,
        }));
        // 原住民的伤由每个见证者自己演算，没有“该失衡却不失衡”的主人可追究
        if (!stage.has(payload.targetActorId)) poiseTracker.recordHit(payload.targetActorId, payload.damage, at);
        combat.receive(payload, at);
        return undefined;
      }
      case 'revive_actor': {
        if (!canReviveItem(payload.itemId)) return undefined;
        if (payload.targetActorId !== self.id) {
          const target = actors.get(payload.targetActorId);
          if (target && Math.hypot(payload.pos.x - target.pos.x, payload.pos.z - target.pos.z) <= REVIVE_RANGE_SLACK_M) {
            target.vitalState = 'healthy';
            target.hp = payload.itemId === 'bandage' ? 40 : 25;
            if (target.pose === 'down') target.pose = 'none';
          }
          return undefined;
        }
        if (Math.hypot(payload.pos.x - self.pos.x, payload.pos.z - self.pos.z) > REVIVE_RANGE_SLACK_M) return undefined;
        const s = useTownStore.getState();
        if (s.vitalState !== 'downed' && s.hp > 0) return undefined;
        const hp = payload.itemId === 'bandage' ? 40 : 25;
        const hunger = Math.max(s.hunger, payload.itemId === 'bandage' ? 20 : 35);
        patchTown({ hp, hunger, vitalState: 'healthy', lastVitalSyncAt: Date.now(), downedReason: undefined, downedAt: null });
        self.hp = hp;
        self.hunger = hunger;
        self.vitalState = 'healthy';
        self.pose = 'none';
        showToast(t('有人把你救起来了'));
        return undefined;
      }
      case 'distress_call': {
        const who = actors.get(payload.actorId);
        if (who) {
          who.bubble = t('需要帮助！（倒下了）');
          who.bubbleUntil = Date.now() + 4_000;
        }
        patchTown((s) => ({
          soundEvents: [
            ...s.soundEvents,
            {
              kind: 'distress',
              actorPeerId: senderPeerId,
              actorName: who?.name ?? senderPeerId.slice(0, 8),
              targetId: payload.actorId,
              pos: payload.pos,
              radiusM: DISTRESS_HEAR_RANGE_M,
              ts: Date.now(),
            },
          ].slice(-30),
        }));
        if (Math.hypot(payload.pos.x - self.pos.x, payload.pos.z - self.pos.z) <= DISTRESS_RANGE_M) {
        showToast(t('{0} 倒下了，需要帮助', actorDisplayName(who?.name ?? t('有人'))));
        }
        return undefined;
      }
      case 'station_insert':
      case 'station_take':
      case 'craft_recipe':
      case 'consume_item':
      case 'plant_crop':
      case 'water_crop':
      case 'harvest_crop':
      case 'feed_animal':
      case 'collect_animal':
      case 'hunt_animal':
        return undefined;
      case 'animal_waypoints': {
        if (payload.shepherdPeerId !== senderPeerId) return undefined;
        for (const pt of payload.points) setWaypoint(pt.id, pt.x, pt.z);
        return undefined;
      }
      case 'start_haul': {
        const artifact = artifactOf(payload.artifactId);
        const now = Date.now();
        const existing = hauls.get(payload.artifactId);
        // P1.3: reject a new haul request while an unexpired leader lease is active.
        const verdict = evaluateHaulLease({
          kind: 'start_haul', sender: env.senderPeerId, now, session: existing, lease: payload.haulLease,
        });
        if (!verdict.ok) return undefined;
        if (artifact?.pos) {
          const haulLease = renewHaulLeaseOnReceipt({ ...payload.haulLease, leaderId: env.senderPeerId }, now);
          const physics = resolveArtifactPhysics(artifact);
          expiredHauls.delete(payload.artifactId);
          hauls.set(payload.artifactId, {
            artifactId: payload.artifactId, leaderId: env.senderPeerId, helperIds: [],
            x: artifact.pos.x, z: artifact.pos.z, rot: artifact.rot ?? 0,
            strain01: 0, speedMultiplier: 1, canMove: true, totalForce: 0, loadRatio: 0, massKg: physics.massKg, hungerDrainPerMin: 0,
            haulLease,
          });
          publishHauls();
        }
        return undefined;
      }
      case 'assist_haul': {
        const session = hauls.get(payload.artifactId);
        if (!session) return undefined;
        const verdict = evaluateHaulLease({
          kind: 'assist_haul', sender: env.senderPeerId, now: Date.now(), session, lease: payload.haulLease,
        });
        if (!verdict.ok) return undefined;
        if (!session.helperIds.includes(env.senderPeerId) && session.leaderId !== env.senderPeerId) {
          hauls.set(payload.artifactId, { ...session, helperIds: [...session.helperIds, env.senderPeerId] });
          publishHauls();
        }
        return undefined;
      }
      case 'leave_haul': {
        const session = hauls.get(payload.artifactId);
        if (!session) return undefined;
        const verdict = evaluateHaulLease({
          kind: 'leave_haul', sender: env.senderPeerId, now: Date.now(), session, lease: payload.haulLease,
        });
        if (!verdict.ok) return undefined;
        if (session?.leaderId === env.senderPeerId) {
          hauls.delete(payload.artifactId);
          expiredHauls.delete(payload.artifactId);
        }
        else if (session) hauls.set(payload.artifactId, { ...session, helperIds: session.helperIds.filter((id) => id !== env.senderPeerId) });
        publishHauls();
        syncWorldView();
        return undefined;
      }
      case 'finish_haul': {
        const art = artifactOf(payload.artifactId);
        const session = hauls.get(payload.artifactId);
        // P0-3: finishes with a valid leader lease are accepted even after local sweep/expiry.
        const verdict = evaluateHaulLease({
          kind: 'finish_haul', sender: env.senderPeerId, now: Date.now(), session, lease: payload.haulLease,
        });
        if (!verdict.ok) return undefined;
        if (session && art) {
          const holderPos = art.holderPeerId === peerId ? self.pos : [...actors.values()].find((a) => a.ownerPeerId === art.holderPeerId && a.id.endsWith(':self'))?.pos;
          if (evaluateConstraint(art.constraint, { x: payload.x, y: 0, z: payload.z }, holderPos, Date.now()).status === 'violated') return undefined;
        }
        expiredHauls.delete(payload.artifactId);
        if (session) {
          hauls.delete(payload.artifactId);
          publishHauls();
          syncWorldView();
        }
        return undefined;
      }
      case 'haul_pose': {
        const now = Date.now();
        let prev = hauls.get(payload.artifactId);
        if (!prev) {
          const tomb = expiredHauls.get(payload.artifactId);
          const artifact = artifactOf(payload.artifactId);
          if (
            tomb && artifact?.pos &&
            tomb.sessionId === payload.haulLease.sessionId &&
            tomb.leaderId === payload.haulLease.leaderId &&
            tomb.leaderId === env.senderPeerId
          ) {
            prev = newHaulSession(artifact, tomb.leaderId, { ...payload.haulLease, expiresAt: 0 });
            hauls.set(payload.artifactId, prev);
            expiredHauls.delete(payload.artifactId);
          }
        }
        if (!prev) return undefined;
        // P1.3: only the current, unexpired leader may drive the haul.
        const verdict = evaluateHaulLease({
          kind: 'haul_pose', sender: env.senderPeerId, now, session: prev, lease: payload.haulLease,
          announcedLeaderId: payload.leaderId,
        });
        if (!verdict.ok) return undefined;
        // Receiver-local renewal: sender clock skew never expires or resurrects a lease.
        const haulLease = renewHaulLeaseOnReceipt(prev.haulLease, now);
        if (verdict.renewOnly) {
          // Resume the same session/leader, but keep stored coordinates until an in-lease pose arrives.
          hauls.set(payload.artifactId, { ...prev, haulLease });
          publishHauls();
          return undefined;
        }
        hauls.set(payload.artifactId, {
          ...prev,
          artifactId: payload.artifactId,
          leaderId: prev.leaderId,
          helperIds: payload.helperIds,
          x: payload.x,
          z: payload.z,
          rot: payload.rot,
          strain01: payload.strain01,
          haulLease,
          speedMultiplier: prev?.speedMultiplier ?? 0,
          canMove: payload.strain01 < 1,
          totalForce: prev?.totalForce ?? 0,
          loadRatio: prev?.loadRatio ?? 0,
          massKg: prev?.massKg ?? 0,
          hungerDrainPerMin: prev?.hungerDrainPerMin ?? 0,
        });
        publishHauls();
        return undefined;
      }
      case 'damage_artifact':
      case 'repair_artifact':
      case 'remove_artifact':
        syncWorldView();
        return undefined;
      case 'damage_prop': {
        logIncident(buildIncidentEvidence({
          id: `dmg:${env.seq}:${senderPeerId.slice(0, 8)}`,
          kind: 'damage_prop',
          perpetratorPeerId: senderPeerId,
          targetId: payload.targetId,
          chunk: payload.chunk,
          pos: payload.pos,
          eventSeq: env.seq,
          eventSignature: env.signature,
          detail: `damage_prop ${payload.targetKind} dmg=${payload.damage}`,
          ts: Date.now(),
        }));
        return undefined;
      }
      case 'pilfer': {
        logIncident(buildIncidentEvidence({
          id: `pilfer:${env.seq}:${senderPeerId.slice(0, 8)}`,
          kind: 'pilfer',
          perpetratorPeerId: senderPeerId,
          targetId: payload.targetId,
          chunk: payload.chunk,
          pos: payload.pos,
          eventSeq: env.seq,
          eventSignature: env.signature,
          detail: `pilfer ${payload.targetKind}:${payload.slotIndex}`,
          ts: Date.now(),
        }));
        if (payload.targetKind === 'actor' && payload.targetId === self.id && Date.now() < useTownStore.getState().staggeredUntil) {
          const rem = removeSlotFromInventory(useTownStore.getState().inventory, payload.slotIndex);
          if (rem.ok && rem.removed) {
            if (rem.removed.kind === 'artifact' && moveArtifact(rem.removed.artifactId,'actor_inventory',senderPeerId)) return undefined;
            patchTown({ inventory: rem.inventory });
            syncSelfHeld();
            transport.send(link, { type: 'item_give', targetPeerId: senderPeerId, slot: rem.removed });
          }
        }
        return undefined;
      }
      default: return undefined;
    }
  };

  const transport = createTransport(relays, signer, {
    onLinkUp: (link) => {
      world.syncWith(link);
      natives.discover([link]);
      backpack.share([link]);
      delegation.share(link);
      devices.onLinkUp(link);
      if (sovereignSigner) transport.announceCitizen(sovereignSigner, link);
      publishCards();
      shareRecentTraces(link.peerId);
      social.shareVotes((targetPeerId) => {
        if (targetPeerId !== link.peerId) transport.send(link, { type: 'mute_signal', targetPeerId, muted: true });
      });
    },
    onLinkDown: (link) => {
      if (!transport.linkOf(link.peerId)) backpack.forgetPeer(link.peerId);
      mediaTransfer.forgetPeer(link.peerId);
      dropPeerHauls(link.peerId);
      for (const actor of [...actors.values()]) if (!actor.isLocal && isActorOn(actor.id, link)) removeActor(actor.id);
    },
    onInterest: (link) => world.syncWith(link),
    onTransform,
    onEvent,
    onPulse: zone.onPulse,
    onProtocolMismatch: () => {
      showToast(t('对方客户端版本不一致，请刷新页面后再连接'));
    },
  }, { device, roomId: stored.roomId, turn: stored.turn, probe: probeReach });

  // ---------- 我的名单与我的设备 ----------
  /** 名单变化后，立即重算谁可见、谁有分数 */
  const refreshTrust = () => {
    purgeHidden();
    patchIfChanged('peers', social.rows());
    syncWorldView();
  };
  const applyPreference = ({ kind, peerId: id, value }: PreferenceChange) => {
    if (kind === 'follow') delegation.follow(id, value);
    else if (kind === 'trust') {
      aid.reputation.setTrusted(id, value > 0);
      aid.save();
    } else {
      social.setMuted(id, value > 0);
      const link = transport.linkOf(id);
      if (!value && link) world.syncWith(link); // 补回隔离期间忽略的世界改动
    }
    if (kind !== 'follow') delegation.republish();
    refreshTrust();
  };
  const devices = createOwnDevices(stored.devices, {
    peerId, secretKeyHex: identity.secretKeyHex, transport: () => transport, backpack, apply: applyPreference,
    existing: [
      ...stored.mutes.ids.map((id) => ({ kind: 'mute' as const, peerId: id, value: 1 })),
      ...aid.reputation.pinned().map((id) => ({ kind: 'trust' as const, peerId: id, value: 1 })),
    ],
  });
  devices.start();
  const decide = (change: PreferenceChange) => {
    applyPreference(change);
    devices.record(change);
  };

  const isAlone = () => zone.online() === 1;
  const settleHaulsForWindow = (nextWindow: readonly ChunkKey[]) => {
    for (const [id, session] of [...hauls]) {
      const art = artifactOf(id);
      const sessionChunk = chunkAt({ x: session.x, z: session.z });
      const outside = !art || !nextWindow.includes(sessionChunk) || !nextWindow.includes(homeChunkOf(art));
      if (!outside) continue;
      if (session.leaderId === peerId && art) {
        const safePos = nextWindow.includes(sessionChunk)
          ? { x: session.x, z: session.z }
          : { x: self.pos.x, z: self.pos.z };
        const err = finishHaul(id, safePos);
        showToast(err ?? t('快搬出加载范围了，已自动放下'));
      } else {
        hauls.delete(id);
      }
    }
    publishHauls();
  };
  const onChunkChange = (change: AoiChange) => {
    world.preloadWindow(change.window);
    settleHaulsForWindow(change.window);
    backpack.pack(isAlone());
    zone.enter(change.current);
    transport.setInterest(change.current, change.window);
    // Recompute before closing old chunks: a carried artifact's home chunk must stay open for a later migration.
    updateCarriedPins();
    world.setWindow(change.window);
    patchTown({ chunk: change.current, window: change.window });
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      materials.enter(change.current, change.current === TOWN_CHUNK);
      backpack.enter(change.window);
      backpack.share(transport.links().filter((l) => l.chunk === change.current));
      archaeology.onReturn();
    }, CHUNK_SETTLE_MS);
  };
  const aoi = createAoiManager(onChunkChange);

  const buildLocalCard = (actor: ActorRuntime): AgentCard =>
    buildAgentCard(actor, { isSelf: actor === self, selfBio: identity.persona, engine: engineConfig });
  /** 心智轨迹只广播不入世界，后来的人看不到之前的；连上时把自家角色最近几条补给他。 */
  const shareRecentTraces = (toPeerId: PeerId) => {
    const { thoughtTraces, isTuring } = useTownStore.getState();
    if (isTuring) return;
    const mine = [...actors.values()].filter((a) => a.isLocal && a.kind !== 'sprite' && thoughtTraces[a.id]?.length);
    const each = Math.max(1, Math.floor(TRACE_REPLAY_COUNT / Math.max(1, mine.length)));
    for (const actor of mine) {
      for (const trace of thoughtTraces[actor.id]!.slice(-each)) {
        transport.broadcast(
          { ...trace, summary: clipAtSentence(trace.summary, TRACE_SUMMARY_WIRE_CHARS) },
          (link) => link.peerId === toPeerId,
          signerFor(actor.ownerPeerId),
        );
      }
    }
  };
  const publishCards = () => {
    for (const actor of actors.values()) {
      if (!actor.isLocal || actor.kind === 'sprite') continue;
      const card = buildLocalCard(actor);
      patchTown((s) => ({ agentCards: { ...s.agentCards, [card.actorId]: card } }));
      if (sovereignSigner && actor.ownerPeerId === sovereignSigner.peerId) {
        transport.broadcast({ type: 'agent_card', card }, undefined, sovereignSigner);
      } else {
        broadcast({ type: 'agent_card', card });
      }
    }
  };

  let liveClient: TownClient | null = null;
  let lastBlockedPushAt = 0;
  setCollisionBlockObserver((actor, blockerId) => {
    if (actor !== self) return;
    const at = Date.now();
    if (at - lastBlockedPushAt < 500) return;
    lastBlockedPushAt = at;
    patchTown({ collisionBlockedAt: at, lastBlockedBy: blockerId });
  });
  const inventoryOfActor = (actor: ActorRuntime): ActorInventory => {
    if (actor.id === self.id) return useTownStore.getState().inventory;
    let inv = residentInventories.get(actor.id);
    if (!inv) {
      inv = emptyInventory(BACKPACK_SLOTS);
      residentInventories.set(actor.id, inv);
    }
    return inv;
  };
  const setInventoryOfActor = (actor: ActorRuntime, inv: ActorInventory) => {
    if (actor.id === self.id) {
      patchTown({ inventory: inv });
      syncSelfHeld();
    } else {
      residentInventories.set(actor.id, inv);
      if (heldBack.has(actor.id)) queueMicrotask(() => reclaimHeld(actor));
    }
  };
  /** Actor backpack and world change together: restore the backpack when the sync world write is refused. */
  const transferWithWorld = (actor: ActorRuntime, next: ActorInventory, write: () => boolean): boolean => {
    const before = inventoryOfActor(actor);
    setInventoryOfActor(actor, next);
    if (write()) return true;
    setInventoryOfActor(actor, before);
    return false;
  };

  // ---------- P1.2 Claim-by-Receipt: exclusive output redemption ----------
  // Durable idempotency keys (room-scoped) so a page refresh after redeeming can never grant twice.
  const OUTPUT_REDEEMED_KEY = `tabtown-v2-output-redeemed:${stored.roomId}`;
  const readRedeemedOutputs = (): string[] => {
    try {
      if (typeof localStorage === 'undefined') return [];
      const raw = localStorage.getItem(OUTPUT_REDEEMED_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === 'string' && x.length > 0).slice(-1024)
        : [];
    } catch {
      return [];
    }
  };
  const saveRedeemedOutputs = (ids: Iterable<string>): void => {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(OUTPUT_REDEEMED_KEY, JSON.stringify([...ids].slice(-1024)));
    } catch {
      // Private mode: the in-memory key still prevents duplicates for this session.
    }
  };
  const redeemedOutputBatches = new Set<string>(readRedeemedOutputs());
  let observingOutputClaims = false;
  const outputClaimCoordinatorFor = (actor: ActorRuntime): OutputClaimCoordinator => {
    let coordinator = outputClaimCoordinators.get(actor.id);
    if (!coordinator) {
      coordinator = createOutputClaimCoordinator({
        selfActorId: actor.ownerPeerId,
        windowMs: OUTPUT_CLAIM_WINDOW_MS,
        initialRedeemed: [...redeemedOutputBatches],
        onRedeemed: (batchId) => {
          redeemedOutputBatches.add(batchId);
          saveRedeemedOutputs(redeemedOutputBatches);
        },
        hasPeers: () => transport.links().length > 0,
        now: () => Date.now(),
        setTimer: (fn, ms) => setTimeout(fn, ms),
        clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
        currentArtifact: (artifactId) => {
          world.flushView();
          return artifactOf(artifactId);
        },
        onRedeem: (artifact, batchId, _winner, output) => redeemOutputBatchForActor(actor, artifact, batchId, output),
        // P1-9：结果落地时告诉玩家是被谁抢先了（只对真人自己的领取提示）。
        onClaimLost: (artifact, _batchId, winner) => {
          if (actor.id !== self.id) return;
          clearPendingOutputClaim(artifact.artifactId);
          const winnerName = winner
            ? actorDisplayName([...actors.values()].find((a) => a.ownerPeerId === winner.claimedBy)?.name ?? winner.claimedBy.slice(0, 6))
            : t('别人');
      showToast(t('被 {0} 抢先了一步', winnerName));
        },
      });
      outputClaimCoordinators.set(actor.id, coordinator);
    }
    return coordinator;
  };
  const clearPendingOutputClaim = (artifactId: string): void => {
    if (!useTownStore.getState().pendingOutputClaims[artifactId]) return;
    patchTown((s) => {
      if (!s.pendingOutputClaims[artifactId]) return s;
      const next = { ...s.pendingOutputClaims };
      delete next[artifactId];
      return { pendingOutputClaims: next };
    });
  };
  /**
   * P1-9: write a claim_only receipt first; never mutate inventory or production state optimistically.
   * Returns whether the redemption is still waiting for the convergence window (`pending`).
   */
  const claimOutputForActor = (actor: ActorRuntime, artifact: SemanticArtifact, chunk: ChunkKey): { error: string | null; pending: boolean } => {
    const base = withResolvedPhysics(artifact);
    const now = Date.now();
    const claimable = claimableOutputOf(base, now);
    if (!claimable) return { error: describeCommandError({ code: 'LOCKED_PRECONDITION', reason: 'nothing_to_take' }, t('领取')), pending: false };
    // P1-9: check backpack space BEFORE writing any claim receipt (`output` used to swallow wins).
    const inventory = inventoryOfActor(actor);
    const fits = addSlotToInventory(inventory, { kind: 'item', itemId: claimable.itemId, qty: claimable.qty });
    if (fits.remainder > 0 || fits.slotIndex < 0) {
      return { error: describeCommandError({ code: 'LOCKED_PRECONDITION', reason: 'backpack_full' }, t('领取')), pending: false };
    }
    if (!world.putArtifactClaim(chunk, artifact, claimable.batchId, signerFor(actor.ownerPeerId), now, { reuseExisting: true })) {
      return { error: artifactWriteErrorText(), pending: false };
    }
    world.flushView();
    syncWorldView();
    const coordinator = outputClaimCoordinatorFor(actor);
    const stillPending = coordinator.pendingBatchId(artifact.artifactId) === claimable.batchId && !coordinator.isRedeemed(claimable.batchId);
    return { error: null, pending: stillPending };
  };
  /** P1-9: self claim with a UI "claiming…" pending flag while peers converge. */
  const claimSelfOutput = (artifactId: string, artifact: SemanticArtifact): { error: string | null; pending: boolean } => {
    const res = claimOutputForActor(self, artifact, chunkOfArtifact(artifact));
    if (res.error) return res;
    if (res.pending) {
      patchTown((s) => ({ pendingOutputClaims: { ...s.pendingOutputClaims, [artifactId]: true } }));
    }
    return res;
  };
  /** Runs only after composeArtifacts elected this actor as the unique winner for batchId. */
  const redeemOutputBatchForActor = (
    actor: ActorRuntime,
    artifact: SemanticArtifact,
    batchId: string,
    output?: { itemId: ItemId; qty: number },
  ): boolean => {
    const current = artifactOf(artifact.artifactId) ?? artifact;
    if (outputClaimWinnerFor(current, batchId)?.claimedBy !== actor.ownerPeerId) return false;
    const chunk = chunkOfArtifact(current);
    const redemption = redeemOutputClaim({
      artifact: current,
      inventory: inventoryOfActor(actor),
      actorId: actor.ownerPeerId,
      actorName: actor.name,
      batchId,
      chunk,
      now: Date.now(),
      copy: browserArtifactCopy(),
    });
    if (!redemption) return false;
    if (!transferWithWorld(actor, redemption.inventory, () => world.putArtifact(chunk, redemption.artifact, signerFor(actor.ownerPeerId)))) {
      return false;
    }
    world.pruneArtifactClaims(chunk, current.artifactId);
    broadcast(redemption.event);
    if (actor.id === self.id) {
      patchTown((s) => ({ artifacts: s.artifacts.map((a) => (a.artifactId === current.artifactId ? redemption.artifact : a)) }));
      clearPendingOutputClaim(current.artifactId);
      const label = output ? browserItemLabel(output.itemId) : t('产物');
      showToast(t('已收进背包：{0} ×{1}', label, output?.qty ?? 1));
    }
    world.flushView();
    syncWorldView();
    return true;
  };
  function observeOutputClaims(artifacts: readonly SemanticArtifact[]) {
    if (observingOutputClaims) return;
    observingOutputClaims = true;
    try {
      const localActors = [self, ...[...actors.values()].filter((a) => isOwnPeer(a.ownerPeerId))];
      for (const artifact of artifacts) {
        const hasPending = localActors.some((actor) => outputClaimCoordinators.get(actor.id)?.pendingBatchId(artifact.artifactId) != null);
        if (!artifact.claimWinners?.length && !hasPending) continue;
        const merged = withResolvedPhysics(artifact);
        for (const actor of localActors) {
          if (!outputClaimCoordinators.has(actor.id) && !artifact.claimWinners?.some((w) => w.claimedBy === actor.ownerPeerId)) continue;
          outputClaimCoordinatorFor(actor).observe(merged);
        }
      }
    } finally {
      observingOutputClaims = false;
    }
  }

  // ---------- P1.4 WorldCommand: ONE validator for human, resident and Worker Agent ----------
  const worldCommandSnapshot = (): WorldCommandSnapshot => ({ artifacts: useTownStore.getState().artifacts });
  const actorCommandContext = (actor: ActorRuntime, extra: Partial<WorldActorContext> = {}): WorldActorContext => ({
    actorPeerId: actor.ownerPeerId,
    actorId: actor.id,
    actorName: actor.name,
    pos: { x: actor.pos.x, z: actor.pos.z },
    inventory: inventoryOfActor(actor),
    trustOf: (holder) => delegation.trustedBy(holder),
    claimFor: (artifact) => exchange.claimFrom(artifact.gateIssuerPeerId ?? artifact.constraint?.bailIssuerPeerId),
    now: Date.now(),
    copy: browserArtifactCopy(),
    ...extra,
  });
  type CommitResult = { ok: true; artifact: SemanticArtifact } | { ok: false; error: string };
  /** Persist a core-applied production/trait outcome and announce it to peers. */
  const commitActorCommandOutcome = (
    actor: ActorRuntime,
    artifact: SemanticArtifact,
    outcome: WorldCommandOutcome,
    opts: { notify?: boolean; silent?: boolean; attachedClaim?: SignedClaim } = {},
  ): CommitResult => {
    const reference = outcome.artifact ?? artifact;
    const chunk = chunkOfArtifact(artifact);
    const write = () => world.putArtifact(chunk, reference, signerFor(actor.ownerPeerId), opts.attachedClaim);
    const written = outcome.inventory ? transferWithWorld(actor, outcome.inventory, write) : write();
    if (!written) return { ok: false, error: artifactWriteErrorText() };
    if (actor.id === self.id) {
      patchTown((s) => ({ artifacts: s.artifacts.map((a) => (a.artifactId === reference.artifactId ? reference : a)) }));
    }
    if (opts.notify !== false) {
      broadcast(artifactMutatePayload(reference, chunk, {
        actionVerb: reference.lastActionVerb ?? 'use',
        lastActorName: actor.name,
      }));
    }
    if (!opts.silent) syncWorldView();
    return { ok: true, artifact: reference };
  };
  /** Validate a self-issued trait verb through the ONE WorldCommand pipeline. */
  const validateSelfTraitAction = (
    artifactId: string,
    action: TraitActionId,
    extra: Partial<Extract<WorldCommand, { type: 'artifact_action' }>> = {},
  ): WorldCommandValidation =>
    validateWorldCommand(worldCommandSnapshot(), actorCommandContext(self), {
      type: 'artifact_action', actorId: self.id, artifactId, action, ...extra,
    });
  const browserEntryFor = (actor: ActorRuntime): BrowserCommandEntry => browserCommandEntryOf(actor, self.id);
  /** Entry-tagged wrapper: human is the default; residents/Worker Agents pass their own entry. */
  const validateWorldCommand = (
    snapshot: WorldCommandSnapshot,
    ctx: WorldActorContext,
    cmd: WorldCommand,
    entry: BrowserCommandEntry = 'human',
  ): WorldCommandOutcome => validateBrowserWorldCommand(entry, snapshot, ctx, cmd).outcome;
  const executeWorldCommand = (
    snapshot: WorldCommandSnapshot,
    ctx: WorldActorContext,
    cmd: WorldCommand,
    entry: BrowserCommandEntry = 'human',
  ): WorldCommandOutcome => runBrowserWorldCommand(entry, snapshot, ctx, cmd).outcome;

  // ---------- 智能体 ----------
  const agents = createAgentController({
    peerId,
    ...(sovereign && { sovereignPeerId: sovereign.peerId }),
    device,
    self,
    zone,
    builder,
    chunk: () => aoi.current(),
    persona: () => identity.persona,
    nodeReadyAt,
    landmarks: () => world.allLandmarks(),
    namePlaceAs: (actor, clusterId, label) => {
      const lm = world.allLandmarks().find((l) => l.id === clusterId);
      const chunk = lm ? chunkAt(lm.pos) : aoi.current();
      if (lm?.source === 'natural') world.putLandmark(chunk, naturalWonderBaseEntry(lm), signerFor(actor.ownerPeerId));
      world.proposeLandmarkName(chunk, { landmarkId: clusterId, name: label, namedBy: actor.id, namedAt: Date.now() }, signerFor(actor.ownerPeerId));
      syncWorldView();
    },
    speakAs: (actor, text, replyTo, targetId) => !!speakAs(actor, text, 'proximity', replyTo, targetId),
    onActivity: (actor, code) => {
      const activity = { code, updatedAt: Date.now() };
      const card = { ...buildLocalCard(actor), activity };
      patchTown(s => ({ agentCards: { ...s.agentCards, [actor.id]: card } }));
      transport.broadcast({ type: 'agent_card', card }, undefined, signerFor(actor.ownerPeerId));
    },
    echoAs: (_actor, targetPeerId, targetSeq) => {
      const target = useTownStore.getState().chat.find((c) => c.peerId === targetPeerId && c.seq === targetSeq);
      if (target) voice.echo(target);
    },
    travelAs: (actor, cx, cz) => {
      const destKey = `${cx}_${cz}` as ChunkKey;
      const dest = chunkCenter(destKey);
      if (actor === self) {
        actor.pos.x = dest.x;
        actor.pos.z = dest.z;
        movement.allowTeleport(actor.id, actor.pos);
        aoi.update(actor.pos);
      } else {
        actor.pos.x = dest.x;
        actor.pos.z = dest.z;
        if (sovereignSigner && actor.ownerPeerId === sovereignSigner.peerId) {
          transport.broadcast({ type: 'agent_card', card: buildLocalCard(actor) }, undefined, sovereignSigner);
        }
      }
      return null;
    },
    mutateArtifactAs: (actor, artifactId, actionVerb, newStateText) => {
      const existing = useTownStore.getState().artifacts.find((a) => a.artifactId === artifactId);
      if (!existing) return;
      const spot = artifactWorldPos(existing, useTownStore.getState().artifacts);
      const command: WorldCommand = { type: 'mutate_artifact', actorId: actor.id, artifactId, actionVerb, newStateText };
      const verdict = validateWorldCommand(worldCommandSnapshot(), actorCommandContext(actor), command, browserEntryFor(actor));
      if (!verdict.ok) return describeCommandError(verdict, t('修改'));
      const res = mutateArtifactIfAllowed(existing, {
        actorPeerId: actor.ownerPeerId, actorName: actor.name, actionVerb, newStateText, distanceM: 0, now: Date.now(),
      });
      if (!res.ok) return res.error;
      const home = homeChunkOf(res.artifact);
      if (!world.putArtifact(home, res.artifact, signerFor(actor.ownerPeerId))) return 'write_rejected';
      patchTown((s) => ({ artifacts: s.artifacts.map((a) => (a.artifactId === artifactId ? res.artifact : a)) }));
      if (res.witnessed) recordWitnessLink(actor.ownerPeerId, res.artifact.creatorPeerId, spot);
      transport.broadcast(artifactMutatePayload(res.artifact, home, {
        actionVerb,
        newStateText,
        lastActorName: actor.name,
      }), undefined, signerFor(actor.ownerPeerId));
      if (existing.catalogId === 'upright_piano' || actionVerb === 'play') {
        emitSound('piano', existing.artifactId, spot ?? actor.pos, PIANO_HEAR_RANGE_M, newStateText.slice(0, 48));
      }
      return null;
    },
    createArtifactAs: (actor, draft) => {
      const targetChunk = chunkAt(actor.pos);
      const created = validateAndCreateArtifact({
        artifactId: crypto.randomUUID(),
        name: draft.name,
        parentKind: 'chunk_ground',
        parentId: targetChunk,
        pos: { ...actor.pos },
        creatorPeerId: actor.ownerPeerId,
        stateText: draft.stateText,
        accessRule: draft.accessRule,
        ...(draft.gateIssuerPeerId ? { gateIssuerPeerId: draft.gateIssuerPeerId } : {}),
        ...(draft.traits ? { traits: draft.traits } : {}),
        ...(draft.interactionRadius !== undefined ? { interactionRadius: draft.interactionRadius } : {}),
        portable: Boolean(draft.portable),
        now: Date.now(),
      }, useTownStore.getState().artifacts);
      if (!created.ok) return created.error;
      const home = homeChunkOf(created.artifact);
      if (!world.putArtifact(home, created.artifact, signerFor(actor.ownerPeerId))) return 'write_rejected';
      if (isLandmarkEligible(created.artifact)) {
        const base = artifactToLandmarkBase(created.artifact, home, { source: 'built' });
        if (base) world.putLandmark(home, base, signerFor(actor.ownerPeerId));
      }
      patchTown((s) => ({ artifacts: [...s.artifacts, created.artifact] }));
      const { recentWitnesses: _rw, historyTail: _ht, ...wire } = created.artifact;
      transport.broadcast({ type: 'artifact_create', artifact: wire, chunk: home }, undefined, signerFor(actor.ownerPeerId));
      return null;
    },
    buildBlueprintAs: (actor, draft) => {
      const spec = BLUEPRINT_SPECS[draft.blueprintId];
      if (!spec) return;
      if (spec.kind === 'prefab') {
        const prefabId = draft.blueprintId === 'lighthouse' || draft.blueprintId === 'portal_gate' || draft.blueprintId === 'signpost' ? draft.blueprintId : 'signpost';
        return builder.place(actor, { prefabId, colorHex: spec.defaultColor, rotY: 0, ...(draft.label ? { label: draft.label } : {}) }, draft.x, draft.z);
      }
      const cells = blueprintCells(draft.blueprintId, draft.palette);
      for (const c of cells.slice(0, 12)) {
        const gx = Math.max(0, Math.min(15, 6 + c.dx));
        const gy = Math.max(0, Math.min(15, c.dy));
        const gz = Math.max(0, Math.min(15, 6 + c.dz));
        const error = mason.placeVoxelAt(aoi.current(), gx, gy, gz, c.material);
        if (error) return error;
      }
      return null;
    },
    placeVoxelAs: (_actor, x, y, z, material) => {
      return mason.placeVoxelAt(aoi.current(), x, y, z, material);
    },
    inventoryOf: inventoryOfActor,
    isHostile: combat.isHostile,
    isHelpless: combat.isHelpless,
    physicsAs: (actor, action) => {
      if (action.type === 'assist_haul') {
        return assistHaul(action.artifactId, actor);
      }
      if (action.type === 'repair_artifact') {
        if (actor.id === self.id) {
          return repairArtifact(action.artifactId, action.itemId);
        }
        const art = artifactOf(action.artifactId);
        if (!art?.pos) return;
        const verdict = validateWorldCommand(worldCommandSnapshot(), actorCommandContext(actor), {
          type: 'repair_artifact', actorId: actor.id, artifactId: action.artifactId, itemId: action.itemId,
        }, browserEntryFor(actor));
        if (!verdict.ok) return describeCommandError(verdict, t('修复'));
        const repaired = applyArtifactRepair(withResolvedPhysics(art), action.itemId, Date.now(), { actorId: actor.ownerPeerId });
        if (!repaired.ok) return repaired.error;
        const nextInv = consumeItemCount(inventoryOfActor(actor), action.itemId as never, 1);
        if (!nextInv) return 'missing_item';
        if (!transferWithWorld(actor, nextInv, () => world.putArtifact(chunkOfArtifact(art), repaired.artifact, signerFor(actor.ownerPeerId)))) {
          return artifactWriteErrorText('write_rejected');
        }
        broadcast({ type: 'repair_artifact', artifactId: action.artifactId, itemId: action.itemId, chunk: chunkOfArtifact(art) });
        syncWorldView();
        return null;
      }
      if (actor.id === self.id) {
        if (action.type === 'start_haul') return startHaul(action.artifactId);
        else if (action.type === 'finish_haul' || action.type === 'leave_haul') return finishHaul(action.artifactId);
        else if (action.type === 'damage_artifact') return damageArtifact(action.artifactId);
        else if (action.type === 'remove_artifact') return removeArtifactClean(action.artifactId);
      }
    },
    artifactActionAs: (actor, action) => {
      const api = liveClient;
      if (!api) return;
      const target = artifactOf(action.artifactId);
      if (!target) return 'artifact_not_found';
      const ctx = actorCommandContext(actor);
      const runTrait = (command: Extract<WorldCommand, { type: 'artifact_action' }>): string | null => {
        const outcome = executeWorldCommand(worldCommandSnapshot(), ctx, command, browserEntryFor(actor));
        if (!outcome.ok) return describeCommandError(outcome, t('操作'));
        if (!outcome.applied || !outcome.artifact) return null;
        const committed = commitActorCommandOutcome(actor, target, outcome);
        if (!committed.ok) return committed.error;
        if (command.action === 'play_piano') {
          emitSound('piano', target.artifactId, target.pos ?? actor.pos, PIANO_HEAR_RANGE_M, String(outcome.detail?.phrase ?? 'C4 E4 G4 C5').slice(0, 48));
        }
        return null;
      };
      if (action.type === 'toggle_lamp') return runTrait({ type: 'artifact_action', actorId: actor.id, artifactId: action.artifactId, action: 'toggle_lamp' });
      if (action.type === 'wish_fountain') return runTrait({ type: 'artifact_action', actorId: actor.id, artifactId: action.artifactId, action: 'wish_fountain' });
      if (action.type === 'play_piano') return runTrait({ type: 'artifact_action', actorId: actor.id, artifactId: action.artifactId, action: 'play_piano', ...(action.phrase ? { phrase: action.phrase } : {}) });
      if (action.type === 'sit_artifact') {
        const seat = seatNear(actor);
        if (!seat || seat.artifactId !== action.artifactId) return 'seat_unavailable';
        if (actor === self) body.sitOn(seat);
        else Object.assign(actor, { pos: { x: seat.x, y: actor.pos.y, z: seat.z }, rotY: seat.rotY, anim: 'sit' });
        return null;
      }
      // Adapter-backed trait verbs still pass the SAME core validator before their resource effects.
      const adapterCommand: WorldCommand | null = (() => {
        switch (action.type) {
          case 'gramophone_insert': return { type: 'artifact_action', actorId: actor.id, artifactId: action.artifactId, action: 'gramophone_insert', slotIndex: action.slotIndex };
          case 'gramophone_eject': return { type: 'artifact_action', actorId: actor.id, artifactId: action.artifactId, action: 'gramophone_eject' };
          case 'gramophone_toggle': return { type: 'artifact_action', actorId: actor.id, artifactId: action.artifactId, action: 'gramophone_toggle' };
          case 'shelf_insert': return { type: 'artifact_action', actorId: actor.id, artifactId: action.artifactId, action: 'shelf_insert', backpackSlotIndex: action.backpackSlotIndex, targetSlotIndex: action.targetSlotIndex };
          case 'shelf_take': return { type: 'artifact_action', actorId: actor.id, artifactId: action.artifactId, action: 'shelf_take', sourceSlotIndex: action.sourceSlotIndex };
          default: return null;
        }
      })();
      if (adapterCommand && adapterCommand.type === 'artifact_action' && adapterCommand.action === 'gramophone_toggle') {
        return runTrait(adapterCommand);
      }
      if (actor.id !== self.id) return;
      if (adapterCommand) {
        const verdict = validateWorldCommand(worldCommandSnapshot(), ctx, adapterCommand, browserEntryFor(actor));
        if (!verdict.ok) return describeCommandError(verdict, t('操作'));
      }
      if (action.type === 'gramophone_insert') return api.gramophoneInsert(action.artifactId, action.slotIndex);
      else if (action.type === 'gramophone_eject') return api.gramophoneEject(action.artifactId);
      else if (action.type === 'shelf_insert') return api.shelfInsert(action.artifactId, action.backpackSlotIndex, action.targetSlotIndex);
      else if (action.type === 'shelf_take') return api.shelfTake(action.artifactId, action.sourceSlotIndex);
    },
    survivalAs: (actor, action) => {
      const api = liveClient;
      if (!api) return;
      if (action.type === 'artifact_action') {
        const artifact = artifactOf(action.artifactId);
        if (!artifact) return 'artifact_not_found';
        const command: WorldCommand = {
          type: 'artifact_action', actorId: actor.id, artifactId: action.artifactId, action: action.action,
          ...(action.speech ? { speech: action.speech } : {}),
        };
        const ctx = actorCommandContext(actor);
        if (action.action === 'take_output') {
          // Claim-by-Receipt: validate first, then write the receipt; inventory changes only on redemption.
          const verdict = validateWorldCommand(worldCommandSnapshot(), ctx, command, browserEntryFor(actor));
          if (!verdict.ok) return describeCommandError(verdict, t('领取'));
          return claimOutputForActor(actor, artifact, chunkOfArtifact(artifact)).error;
        }
        const outcome = executeWorldCommand(worldCommandSnapshot(), ctx, command, browserEntryFor(actor));
        if (!outcome.ok) return describeCommandError(outcome, t('操作'));
        if (outcome.applied && outcome.artifact) {
          const attachedClaim = artifact.accessRule === 'claim_gated' ? exchange.claimFrom(artifact.gateIssuerPeerId) : undefined;
          const committed = commitActorCommandOutcome(actor, artifact, outcome, { attachedClaim });
          if (!committed.ok) return committed.error;
          if (actor.id === self.id) syncSelfHeld();
        }
        // Read-only successes (e.g. read_sign) change nothing in the world but still carry the
        // receipt content the resident needs to act on; mutations keep their receipt as well.
        const receipt = outcome.receipt?.trim();
        return receipt ? { receipt } : null;
      }
      // Restore relic works for any local actor (self or resident)
      if (action.type === 'restore_relic') {
        return api.restoreRelic(action.relicId, false);
      }
      if (action.type === 'gather_node') {
        const chunk = chunkAt(actor.pos);
        const node = resourceNodesForChunk(chunk).find(n => n.nodeId === action.nodeId);
        if (!node || (nodeReadyAt.get(node.nodeId) ?? 0) > Date.now()) return 'node_unavailable';
        if (Math.hypot(actor.pos.x - node.pos.x, actor.pos.z - node.pos.z) > GATHER_RANGE_M) return 'too_far';
        const added = addStack(inventoryOfActor(actor), { kind: 'item', itemId: node.itemId, qty: node.yieldQty });
        if (added.slotIndex < 0) return 'backpack_full';
        if (added.remainder && typeof dropToGround({ kind: 'item', itemId: node.itemId, qty: added.remainder }, node.pos, 'harvest', chunk) === 'string') return 'write_rejected';
        nodeReadyAt.set(node.nodeId, Date.now() + RESOURCE_RESPAWN_MS);
        setInventoryOfActor(actor, added.inventory);
        return null;
      }
      // Shared world actions that work for both self and local resident actors using the acting actor's own inventory/vitals
      if (actor.id !== self.id) {
        const inv = inventoryOfActor(actor);
        if ('artifactId' in action) {
          const station = artifactOf(action.artifactId);
        if (!station?.pos || Math.hypot(actor.pos.x - station.pos.x, actor.pos.z - station.pos.z) > resolveInteractionRadius(station)) return 'too_far';
        }
        if (action.type === 'consume_item') {
          const used = consumeFromPack(inv, vitalsOf(actor), action.itemId, Date.now());
          if (!used.ok) return used.error;
          setInventoryOfActor(actor, used.inventory);
          actor.hp = used.vitals.hp;
          actor.hunger = used.vitals.hunger;
          actor.vitalState = used.vitals.state;
          broadcast({ type: 'consume_item', actorId: actor.id, itemId: action.itemId as never });
        } else if (action.type === 'distress_call' && actor.vitalState === 'downed') {
          actor.bubble = t('需要帮助！（倒下了）');
          actor.bubbleUntil = Date.now() + 4_000;
          broadcast({ type: 'distress_call', actorId: actor.id, pos: { ...actor.pos }, chunk: aoi.current() });
          emitSound('distress', actor.id, actor.pos, DISTRESS_HEAR_RANGE_M);
        } else if (action.type === 'revive_actor') {
          const target = actors.get(action.targetId);
          if (!target) return 'actor_not_found';
          const ok = validateRevive(
            { id: actor.id, vitals: vitalsOf(actor), pos: actor.pos },
            { id: target.id, vitals: vitalsOf(target), pos: target.pos },
            action.itemId,
          );
          if (!ok.ok) return ok.error;
          const nextInv = consumeItemCount(inv, action.itemId as never, 1);
          if (!nextInv) return 'missing_item';
          setInventoryOfActor(actor, nextInv);
          broadcast({ type: 'revive_actor', actorId: actor.id, targetActorId: target.id, itemId: action.itemId as never, pos: { ...actor.pos }, chunk: aoi.current() });
        } else if (action.type === 'water_crop') {
          const plot = useTownStore.getState().crops.find((c) => c.id === action.plotId);
          if (!plot) return 'plot_not_found';
          if (Math.hypot(actor.pos.x - plot.x, actor.pos.z - plot.z) > CROP_REACH_M) return 'too_far';
          const now = nextSharedTime(plot.createdAt);
          if (!world.putCrop(plot.chunkKey, { ...plot, wateredAt: now, createdAt: now, authorPeerId: actor.ownerPeerId }, signerFor(actor.ownerPeerId))) return 'write_rejected';
          broadcast({ type: 'water_crop', actorId: actor.id, plotId: plot.id, chunk: plot.chunkKey });
          syncWorldView();
        } else if (action.type === 'harvest_crop') {
          const plot = useTownStore.getState().crops.find((c) => c.id === action.plotId);
          if (!plot) return 'plot_not_found';
          if (Math.hypot(actor.pos.x - plot.x, actor.pos.z - plot.z) > CROP_REACH_M) return 'too_far';
          const now = nextSharedTime(plot.createdAt);
          const ready = canHarvestPlot(plot, now);
          if (!ready.ok) return ready.error;
          const yields = harvestYieldsOf(plot);
          for (const y of yields) {
            const added = addStack(inv, { kind: 'item', itemId: y.itemId, qty: y.qty });
            if (added.slotIndex < 0 || added.remainder > 0) return 'backpack_full';
          }
          const opId = newSharedOpId();
          const next = withSharedOp(applyHarvestPlot(plot, now, actor.ownerPeerId), opId);
          if (!world.putCrop(plot.chunkKey, next, signerFor(actor.ownerPeerId))) return 'write_rejected';
          const stamp: SharedMutationStamp = {
            collection: 'crops', chunk: plot.chunkKey, id: plot.id, actorPeerId: actor.ownerPeerId,
            revision: sharedRecordRevision('crops', next), opId,
          };
          sharedMutationGuard.schedule(stamp, () => {
            for (const y of yields) receiveSlot({ kind: 'item', itemId: y.itemId, qty: y.qty }, { x: plot.x, y: 0, z: plot.z }, 'harvest', plot.chunkKey, actor);
            broadcast({ type: 'harvest_crop', actorId: actor.id, plotId: plot.id, chunk: plot.chunkKey });
            syncWorldView();
          }, () => {
            syncWorldView();
            if (actor.id === self.id) showToast(t('操作失败：被别人抢先一步'));
          });
        } else if (action.type === 'plant_crop') {
          if (Math.hypot(actor.pos.x - action.x, actor.pos.z - action.z) > PLANT_RANGE_M) return 'too_far';
          const seedItem = seedItemForCrop(action.cropType);
          const nextInv = consumeItemCount(inv, seedItem, 1);
          if (!nextInv) return 'missing_item';
          const now = Date.now();
          const chunk = aoi.current();
          const plot: CropPlotRecord = { id: makeCropPlotId(chunk, action.cropType, actor.ownerPeerId, now, action.x, action.z), chunkKey: chunk, x: action.x, z: action.z, cropType: action.cropType, plantedAt: now, plantedBy: actor.ownerPeerId, createdAt: now, authorPeerId: actor.ownerPeerId };
          if (!world.putCrop(chunk, plot, signerFor(actor.ownerPeerId))) return 'write_rejected';
          setInventoryOfActor(actor, nextInv);
          broadcast({ type: 'plant_crop', actorId: actor.id, x: action.x, z: action.z, cropType: action.cropType, chunk });
          syncWorldView();
        } else if (action.type === 'feed_animal') {
          const animal = useTownStore.getState().animals.find((a) => a.id === action.animalId);
          if (!animal) return 'animal_not_found';
          const fed = applyFeedAnimal(animal, action.itemId, nextSharedTime(animal.createdAt), actor.ownerPeerId);
          if (!fed.ok) return fed.error;
          const nextInv = consumeItemCount(inv, action.itemId as never, 1);
          if (!nextInv) return 'missing_item';
          const opId = newSharedOpId();
          const fedAnimal = withSharedOp(fed.animal, opId);
          if (!world.putAnimal(animal.chunkKey, fedAnimal, signerFor(actor.ownerPeerId))) return 'write_rejected';
          setInventoryOfActor(actor, nextInv);
          const stamp: SharedMutationStamp = {
            collection: 'animals', chunk: animal.chunkKey, id: animal.id, actorPeerId: actor.ownerPeerId,
            revision: sharedRecordRevision('animals', fedAnimal), opId,
          };
          sharedMutationGuard.schedule(stamp, () => {
            broadcast({ type: 'feed_animal', actorId: actor.id, animalId: animal.id, itemId: action.itemId as never, chunk: animal.chunkKey });
            syncWorldView();
          }, () => {
            receiveSlot({ kind: 'item', itemId: action.itemId as never, qty: 1 }, { ...actor.pos }, 'drop', undefined, actor);
            syncWorldView();
            if (actor.id === self.id) showToast(t('操作失败：被别人抢先一步'));
          });
        } else if (action.type === 'collect_animal') {
          const animal = useTownStore.getState().animals.find((a) => a.id === action.animalId);
          if (!animal) return 'animal_not_found';
          const got = applyCollectAnimal(animal, nextSharedTime(animal.createdAt), actor.ownerPeerId);
          if (!got.ok) return got.error;
          const added = addStack(inv, { kind: 'item', itemId: got.itemId, qty: got.qty });
          if (added.slotIndex < 0 || added.remainder > 0) return 'backpack_full';
          const opId = newSharedOpId();
          const collected = withSharedOp(got.animal, opId);
          if (!world.putAnimal(animal.chunkKey, collected, signerFor(actor.ownerPeerId))) return 'write_rejected';
          const stamp: SharedMutationStamp = {
            collection: 'animals', chunk: animal.chunkKey, id: animal.id, actorPeerId: actor.ownerPeerId,
            revision: sharedRecordRevision('animals', collected), opId,
          };
          sharedMutationGuard.schedule(stamp, () => {
            receiveSlot({ kind: 'item', itemId: got.itemId, qty: got.qty }, { x: animal.x, y: 0, z: animal.z }, 'harvest', animal.chunkKey, actor);
            broadcast({ type: 'collect_animal', actorId: actor.id, animalId: animal.id, chunk: animal.chunkKey });
            syncWorldView();
          }, () => {
            syncWorldView();
            if (actor.id === self.id) showToast(t('操作失败：被别人抢先一步'));
          });
        } else if (action.type === 'station_insert') {
          const art = artifactOf(action.artifactId);
          if (!art) return 'artifact_not_found';
          const settled = stationOf(art, Date.now());
          if (settled.station?.kind !== 'smelter') return 'invalid_station';
          const put = insertSmelterSlot(settled.station.smelter, action.slot, action.itemId, action.qty, Date.now());
          if (!put.ok) return put.error;
          const nextInv = consumeItemCount(inv, action.itemId as never, action.qty);
          if (!nextInv) return 'missing_item';
          const nextArt = { ...settled, station: { kind: 'smelter' as const, smelter: put.state }, lastMutatedAt: Date.now() };
          const home = homeChunkOf(nextArt);
          if (!world.putArtifact(home, nextArt, signerFor(actor.ownerPeerId))) return artifactWriteErrorText('write_rejected');
          setInventoryOfActor(actor, nextInv);
          broadcast({ type: 'station_insert', actorId: actor.id, artifactId: action.artifactId, slot: action.slot, itemId: action.itemId as never, qty: action.qty, chunk: home });
          syncWorldView();
        } else if (action.type === 'station_take') {
          const art = artifactOf(action.artifactId);
          if (!art) return 'artifact_not_found';
          if (action.slot === 'output') return claimOutputForActor(actor, art, chunkOfArtifact(art)).error;
          const settled = stationOf(art, Date.now());
          if (settled.station?.kind !== 'smelter') return 'invalid_station';
          const took = takeSmelterSlot(settled.station.smelter, action.slot, Date.now());
          if (!took.ok) return took.error;
          const added = addStack(inv, { kind: 'item', itemId: took.stack.itemId, qty: took.stack.qty });
          if (added.remainder > 0) return 'backpack_full';
          const nextArt = { ...settled, station: { kind: 'smelter' as const, smelter: took.state }, lastMutatedAt: Date.now() };
          const home = homeChunkOf(nextArt);
          if (!world.putArtifact(home, nextArt, signerFor(actor.ownerPeerId))) return artifactWriteErrorText('write_rejected');
          setInventoryOfActor(actor, added.inventory);
          broadcast({ type: 'station_take', actorId: actor.id, artifactId: action.artifactId, slot: action.slot, chunk: home });
          syncWorldView();
        } else if (action.type === 'craft_recipe') {
          const made = craftWorkbenchRecipe(inv, action.recipeId, action.count);
          if (!made.ok) return made.error;
          setInventoryOfActor(actor, made.inventory);
          broadcast({ type: 'craft_recipe', actorId: actor.id, artifactId: action.artifactId, recipeId: action.recipeId, count: action.count, chunk: aoi.current() });
        } else if (action.type === 'strike_actor') {
          const res = combat.strikeAs(actor, action.targetId);
          if (!res.ok) return res.error;
        } else if (action.type === 'hunt_animal') {
          return huntAs(actor, action.animalId);
        } else return 'unsupported_action';
        return null;
      }
      if (action.type === 'consume_item') return api.consumeItem(action.itemId);
      else if (action.type === 'revive_actor') return api.reviveNearest();
      else if (action.type === 'distress_call') return api.distressCall();
      else if (action.type === 'station_insert') return api.stationInsert(action.artifactId, action.slot, action.itemId, action.qty);
      else if (action.type === 'station_take') return api.stationTake(action.artifactId, action.slot);
      else if (action.type === 'craft_recipe') return api.craftRecipe(action.artifactId, action.recipeId, action.count);
      else if (action.type === 'plant_crop') return api.plantCrop(action.x, action.z, action.cropType);
      else if (action.type === 'water_crop') return api.waterCrop(action.plotId);
      else if (action.type === 'harvest_crop') return api.harvestCrop(action.plotId);
      else if (action.type === 'feed_animal') return api.feedAnimal(action.animalId, action.itemId);
      else if (action.type === 'collect_animal') return api.collectAnimal(action.animalId);
      else if (action.type === 'hunt_animal') return api.huntAnimal(action.animalId);
      else if (action.type === 'strike_actor') return api.strikeActor(action.targetId);
    },
    onThoughtTrace: (actor, trace) => {
      const summary = clipAtSentence(stripThinking(trace.summary).trim(), TRACE_SUMMARY_LOCAL_CHARS);
      if (!summary) return;
      const choices = trace.choices?.map((c) => stripThinking(c).trim().slice(0, 120)).filter(Boolean).slice(0, 8);
      const payload = {
        type: 'thought_trace' as const,
        actorId: actor.id,
        summary,
        activeGoal: stripThinking(trace.activeGoal).trim().slice(0, 140),
        ...(trace.recalledMemoryIds && { recalledMemoryIds: trace.recalledMemoryIds }),
        ...(choices?.length && { choices }),
        ts: Date.now(),
      };
      patchTown((s) => ({ thoughtTraces: { ...s.thoughtTraces, [actor.id]: [...(s.thoughtTraces[actor.id] ?? []), payload].slice(-30) } }));
      // 本机面板留全文；发出去的版本按线上上限在句末收住。
      if (!useTownStore.getState().isTuring) broadcast({ ...payload, summary: clipAtSentence(summary, TRACE_SUMMARY_WIRE_CHARS) });
    },
    onProxyReply: (request) => {
      aid.onServed(request);
      exchange.onServed(request.requestId, true);
    },
    onProxyFailed: (request) => {
      aid.onFailed(request);
      exchange.onServed(request.requestId, false);
    },
    keeper,
    onSnapshot: (highlight) => void postcards.snap(highlight),
    onPostcard: (delivery) => void postcards.deliver(delivery),
    broadcast,
    isHidden: social.isHidden,
    syncActorIds,
    // 页面在后台时 requestAnimationFrame 停摆，由 Worker 心跳接管模拟与保活
    onBeat: () => {
      const now = performance.now();
      if (document.hidden) tick((now - lastBeat) / 1000);
      lastBeat = now;
    },
  });

  // ---------- 模型代玩 ----------
  const setAfk = (isAfk: boolean, isPilot = false) => {
    body.reset();
    agents.setAfk(isAfk, isPilot);
  };
  const autopilot = createAutopilot({
    isWanted: () => castsSelf(useTownStore.getState().casting) && hasLiveModel(),
    isBusy: () => isTyping || useTownStore.getState().isBuilding,
    isAfk: () => agents.isAfk(),
    start: () => {
      setAfk(true, true);
      showToast(t('模型接手了你的角色。移动或点“收回控制”就能收回'));
    },
    stop: (isResuming) => {
      setAfk(false, true);
      showToast(isResuming ? t('角色还给你了。停手 {0} 秒后模型会接着来', RESUME_MS / 1000) : t('角色还给你了'));
    },
  });
  const setSovereignEnabled = async (enabled: boolean) => {
    sovereign = await setSovereignDeployment(enabled);
    patchTown({ sovereignPeerId: sovereign?.peerId ?? null, ...(sovereign && { sovereignKeyPeerId: sovereign.peerId }) });
    showToast(enabled ? t('已启用独立主权身份，刷新后生效') : t('已停用独立主权身份，刷新后生效'));
  };
  /** 模型来扮演谁；只存本机，不广播 */
  const setCasting = (patch: Partial<Casting>) => {
    const { casting } = useTownStore.getState();
    const next = cleanCasting({ ...casting, ...patch }, casting.role);
    saveCasting(next);
    patchTown({ casting: next });
    agents.recast();
    // 部署自己的智能体需要独立密钥；没有就现在生成（刷新后登场）
    if (patch.role && castsResident(next) && !sovereign) void setSovereignEnabled(true);
    if (patch.role && castsSelf(next)) autopilot.engage();
    autopilot.tick();
  };

  // ---------- 模拟主循环 ----------
  const stepSelf = (dt: number, now: number) => {
    const isMoving = body.step(dt);
    const isHauling = [...hauls.values()].some((h) => h.leaderId === peerId);
    if (isHauling) tickHauls(dt);
    if (isMoving) self.anim = 'walk';
    else if (now < beckonUntil) self.anim = 'beckon';
    else if (!isHauling) self.anim = isTyping ? 'think' : now < self.bubbleUntil ? 'talk' : 'idle';
  };

  const tick = (dtRaw: number) => {
    const now = Date.now();
    const dt = Math.min(dtRaw, MAX_STEP_S);
    if (!leaseWritable) {
      body.input.x = 0;
      body.input.z = 0;
    }
    if (Math.hypot(body.input.x, body.input.z) > 0.05) autopilot.touch();
    if (!agents.isAfk()) stepSelf(dt, now);
    const floor = floorAt(self.pos.x, self.pos.z, self.pos.y);
    if (Math.abs(self.pos.y - floor) <= 0.15) {
      lastGroundedPos = { x: self.pos.x, y: floor, z: self.pos.z };
      if (
        Math.hypot(lastGroundedPos.x - lastSavedPos.x, lastGroundedPos.z - lastSavedPos.z) > 0.15 ||
        Math.abs(lastGroundedPos.y - lastSavedPos.y) > 0.1
      ) {
        lastSavedPos = { ...lastGroundedPos };
        playerPersistence.schedule(capturePlayerSnapshot());
      }
    }
    agents.step(dt, now);
    interpolateRemotes(now);
    aoi.update(self.pos);
    if (now - lastSentAt < 1000 / TRANSFORM_HZ) return;
    lastSentAt = now;
    for (const actor of actors.values()) if (actor.isLocal) transport.sendTransform(toPacket(actor, now));
  };

  const pruneActors = (now: number) => {
    for (const actor of [...actors.values()]) {
      if (!actor.isLocal && now - actor.lastSeen > ACTOR_TIMEOUT_MS) removeActor(actor.id);
    }
  };

  let lastSeedKey = '';
  const syncStatus = () => {
    const now = Date.now();
    pruneActors(now);
    // 仅当角色集合或种子变化时重建映射（每次轮询重建对象会让每个 ActorMesh 订阅者被唤醒）
    let seedKey = '';
    const seedMap: Record<string, number> = {};
    for (const actor of actors.values()) { seedKey += `${actor.id}:${actor.avatarSeed};`; seedMap[actor.id] = actor.avatarSeed; }
    if (seedKey !== lastSeedKey) {
      lastSeedKey = seedKey;
      patchTown({ avatarSeeds: seedMap });
    }
    purgeHidden();
    zone.update(now);
    patchIfChanged('network', transport.stats());
    patchIfChanged('peers', social.rows());
    patchIfChanged('heatmap', zone.heatmap());
    patchIfChanged('worldTime', Math.floor(zone.clock.seconds()));
    patchIfChanged('weather', zone.clock.weather());
    patchIfChanged('arbiter', zone.arbiter()?.peerId ?? null);
    patchIfChanged('ownDevices', devices.count());
    patchIfChanged('isArbiter', zone.isLeading());
    if (!agents.isAfk()) keeper.tick(now);
    autopilot.tick();
    turing.watch();
    const { lead, isTuring } = useTownStore.getState();
    if (lead && (now > leadUntil || Math.hypot(lead.x - self.pos.x, lead.z - self.pos.z) < LEAD_REACHED_M)) patchTown({ lead: null });
    // P1-16：主动对话的居民走出 8m 时提示“你走远了，对话结束”。
    if (dialoguePartner) {
      const partner = actors.get(dialoguePartner.actorId);
      if (!partner) {
        dialoguePartner = null;
      } else if (Math.hypot(partner.pos.x - self.pos.x, partner.pos.z - self.pos.z) > MAX_CONVERSATION_DISTANCE_M) {
        if (dialoguePartner.near) showToast(t('你走远了，对话结束'));
        dialoguePartner = null;
      }
    }
    const { nearby, nearbyId } = findNearby(self, aoi.current(), keeper);
    patchIfChanged('nearby', nearby);
    patchIfChanged('nearbyId', nearbyId);
    patchIfChanged('nearbyAgents', charactersWithin(self, TALK_RADIUS, social.isHidden, isTuring));
    patchIfChanged('standing', {
      score: Math.round(aid.reputation.standing(peerId).score * 10) / 10,
      isLighthouse: isLighthouse(),
      quota: builder.quota(),
      used: builder.usedQuota(aoi.current()),
    });
    syncMetabolism(now);
    if (stage.sync(natives.visible(), social.isHidden, now)) syncActorIds();
  };

  const jump = (announcement: LinkPayload, dest: Vec3): boolean => {
    const now = Date.now();
    if (now < nextPortalAt) return false;
    nextPortalAt = now + PORTAL_COOLDOWN_MS;
    transport.broadcast(announcement);
    setTimeout(() => {
      self.pos.x = dest.x;
      self.pos.z = dest.z;
      body.reset();
    }, PORTAL_LEAD_MS);
    return true;
  };
  const teleport = (to: ChunkKey): boolean =>
    to !== aoi.current() && jump({ type: 'portal_jump', actorId: self.id, to }, portalArrival(to));
  /** 穿过共识传送门：两端坐标取自锚点，接收端会逐项核对 */
  const transit = (): boolean => {
    const gate = gateNear(useTownStore.getState().portals, self.pos);
    if (!gate) return true;
    const payload: PortalTransit = { type: 'portal_transit', actorId: self.id, portalId: gate.anchor.id, fromPos: gate.from, toPos: gate.to };
    return jump(payload, arrivalOf(gate.to));
  };
  let lastEngineConfig: EngineConfig | null = null;
  const setEngine = (config: EngineConfig) => {
    engineConfig = config;
    if (config.tier !== 0) lastEngineConfig = config;
    patchTown({
      engineBackend: config.tier === 0 ? 'none' : config.backend === 'bridge' ? 'bridge' : 'local',
    });
    agents.setEngine(config);
  };
  /** P1-15：出错后顶栏/设置里的“重试”重新加载上一次选的模型。 */
  const retryEngine = () => {
    if (lastEngineConfig) setEngine(lastEngineConfig);
  };

  /** 招手：附近有蓝图就请人来帮忙，否则只是打个招呼 */
  const beckon = () => {
    const now = Date.now();
    if (now - beckonUntil < BECKON_COOLDOWN_MS - BECKON_MS) return;
    beckonUntil = now + BECKON_MS;
    const prop = ritual.nearestTo(self.pos, RITUAL_HAIL_M);
    const intent: BeckonIntent = prop ? 'help_ritual' : 'follow_me';
    broadcast({ type: 'gesture_beckon', actorId: self.id, pos: { ...self.pos }, intent });
    const answered = agents.onBeckon(intent, self, prop);
    if (prop) showToast(answered ? t('{0} 位居民正赶来帮忙', answered) : t('要 {0} 人同时站进光圈，已向附近的人招手', requiredOf(prop)));
  };

  timers.push(
    setInterval(() => {
      sweepHauls();
      regenVitals();
      combat.tick();
      for (const violatorActorId of poiseTracker.checkDesyncs(Date.now())) {
        const actor = actors.get(violatorActorId);
        if (actor && !actor.isLocal) {
          logIncident(buildIncidentEvidence({
            id: `desync:${Date.now()}:${actor.ownerPeerId.slice(0, 8)}`,
            kind: 'combat_desync',
            perpetratorPeerId: actor.ownerPeerId,
            targetId: violatorActorId,
            chunk: chunkAt(actor.pos),
            pos: { ...actor.pos },
            eventSeq: 0,
            eventSignature: 'witness_detected',
            detail: 'combat_desync: failed to stagger after KO poise',
            ts: Date.now(),
          }));
        }
      }
    }, 500),
    setInterval(syncStatus, STATS_MS),
    setInterval(() => {
      void natives.step()
        .then(() => patchIfChanged('rentalStats', natives.stats()))
        .catch((err: unknown) => console.warn('[natives] 出租调度失败', err));
    }, NATIVE_STEP_MS),
    setInterval(() => ritual.tick(Date.now(), self.pos), RITUAL_TICK_MS),
    // 反熵：定期与随机一位邻居对账，修复丢失的更新或彼此无法直连的节点间的差异
    setInterval(() => {
      const links = transport.links();
      const link = links[Math.floor(Math.random() * links.length)];
      if (link) world.syncWith(link);
      backpack.pack(isAlone()); // 定期记录，直接关掉页面也不会丢失见闻
      publishCards();
    }, ANTI_ENTROPY_MS),
  );

  aoi.update(self.pos);
  syncActorIds();
  patchTown({ status: 'ready', identity, isSeeding: stored.isSeeding, turnServers: stored.turn.length });

  let lastEcologyLogAt = 0;
  let lastEmptyAt = 0;
  const noteEcology = (text: string) => {
    const now = Date.now();
    if (now - lastEcologyLogAt < 45_000) return;
    lastEcologyLogAt = now;
    world.addLog(aoi.current(), { id: `eco:${now}:${peerId.slice(0, 6)}`, text, authorPeerId: peerId, createdAt: now });
  };
  const liveAnimals = (): AnimalRecord[] => {
    const list = useTownStore.getState().animals;
    syncSeedPoses(list);
    return list.map((a) => {
      const p = poseOf(a);
      return { ...a, x: p.x, z: p.z };
    });
  };
  const nearestAnimal = (range: number) =>
    liveAnimals()
      .filter((a) => a.alive)
      .map((a) => ({ a, d: Math.hypot(self.pos.x - a.x, self.pos.z - a.z) }))
      .filter((x) => x.d <= range)
      .sort((a, b) => a.d - b.d)[0]?.a;
  const plantAt = (x: number, z: number, cropType?: CropType): string | null => {
    const s = useTownStore.getState();
    if (s.vitalState === 'downed') return t('倒下时没法动手');
    const held = s.inventory.slots[s.inventory.heldSlot];
    const seed = cropType ?? (held?.kind === 'item' ? cropTypeForSeed(held.itemId) : null);
    if (!seed) return t('手里没有种子');
    const chunk = chunkAt({ x, z });
    if (Math.hypot(self.pos.x - x, self.pos.z - z) > PLANT_RANGE_M) return t('再走近一点');
    if (!isCorePlantable(chunk, x, z) || !isPlantableGround(x, z)) return t('这里不能播种');
    if (s.crops.some((c) => Math.hypot(c.x - x, c.z - z) < 0.9)) return t('这块地已经种了');
    const seedItem = seedItemForCrop(seed);
    const nextInv = consumeItemCount(s.inventory, seedItem, 1);
    if (!nextInv) return t('背包里没有这个');
    const now = Date.now();
    const plot: CropPlotRecord = {
      id: makeCropPlotId(chunk, seed, peerId, now, x, z),
      chunkKey: chunk, x, z, cropType: seed, plantedAt: now, plantedBy: peerId, createdAt: now, authorPeerId: peerId,
    };
    if (!world.putCrop(chunk, plot)) return t('写入失败，操作未生效');
    patchTown({ inventory: nextInv, crops: [...s.crops.filter((c) => c.id !== plot.id), plot] });
    syncSelfHeld();
    broadcast({ type: 'plant_crop', actorId: self.id, x, z, cropType: seed, chunk });
    showToast(t('种下了 {0}', itemName(seed)));
    return null;
  };
  const waterPlot = (plotId: string): string | null => {
    const s = useTownStore.getState();
    if (s.vitalState === 'downed') return t('倒下时没法动手');
    const plot = s.crops.find((c) => c.id === plotId);
    if (!plot) return t('找不到这块地');
    if (Math.hypot(self.pos.x - plot.x, self.pos.z - plot.z) > CROP_REACH_M) return t('再走近一点');
    const now = nextSharedTime(plot.createdAt);
    const next = { ...plot, wateredAt: now, createdAt: now, authorPeerId: peerId };
    if (!world.putCrop(plot.chunkKey, next)) return t('写入失败，操作未生效');
    patchTown((st) => ({ crops: st.crops.map((c) => (c.id === plotId ? next : c)) }));
    broadcast({ type: 'water_crop', actorId: self.id, plotId, chunk: plot.chunkKey });
    playWaterChime();
    showToast(t('浇了水'));
    return null;
  };
  const harvestPlot = (plotId: string): string | null => {
    const s = useTownStore.getState();
    if (s.vitalState === 'downed') return t('倒下时没法动手');
    const plot = s.crops.find((c) => c.id === plotId);
    if (!plot) return t('找不到这块地');
    if (Math.hypot(self.pos.x - plot.x, self.pos.z - plot.z) > CROP_REACH_M) return t('再走近一点');
    const now = nextSharedTime(plot.createdAt);
    const ready = canHarvestPlot(plot, now);
    if (!ready.ok) return t('还没成熟');
    const yields = harvestYieldsOf(plot);
    for (const y of yields) {
      const added = addStack(s.inventory, { kind: 'item', itemId: y.itemId, qty: y.qty });
      if (added.remainder > 0 || added.slotIndex < 0) return t('背包已满');
    }
    const opId = newSharedOpId();
    const next = withSharedOp(applyHarvestPlot(plot, now, peerId), opId);
    if (!world.putCrop(plot.chunkKey, next)) return t('写入失败，操作未生效');
    syncWorldView();
    const stamp = sharedMutationStamp('crops', plot.chunkKey, plot.id, sharedRecordRevision('crops', next), opId);
    sharedMutationGuard.schedule(stamp, () => {
      for (const y of yields) receiveSlot({ kind: 'item', itemId: y.itemId, qty: y.qty }, { x: plot.x, y: 0, z: plot.z }, 'harvest', plot.chunkKey);
      broadcast({ type: 'harvest_crop', actorId: self.id, plotId, chunk: plot.chunkKey });
      playHarvestPop();
      const label = yields.map((y) => t('+{0} {1}', y.qty, itemName(y.itemId))).join(t('、'));
      showToast(label);
      noteEcology(t('Bountiful wheat harvest'));
      syncWorldView();
    }, () => sharedMutationLose(t('操作失败：被别人抢先一步')));
    return null;
  };
  const feedOne = (animalId: string, itemId: string): string | null => {
    const s = useTownStore.getState();
    if (s.vitalState === 'downed') return t('倒下时没法动手');
    const animal = liveAnimals().find((a) => a.id === animalId);
    const durable = s.animals.find((a) => a.id === animalId);
    if (!animal || !durable) return t('身边没有动物');
    if (Math.hypot(self.pos.x - animal.x, self.pos.z - animal.z) > FEED_RANGE_M) return t('再走近一点');
    const now = nextSharedTime(durable.createdAt);
    const fed = applyFeedAnimal(durable, itemId, now, peerId);
    if (!fed.ok) return t('它不吃这个');
    const nextInv = consumeItemCount(s.inventory, itemId as never, 1);
    if (!nextInv) return t('背包里没有这个');
    const opId = newSharedOpId();
    const fedAnimal = withSharedOp(fed.animal, opId);
    if (!world.putAnimal(durable.chunkKey, fedAnimal)) return t('写入失败，操作未生效');
    patchTown({ inventory: nextInv });
    syncSelfHeld();
    syncWorldView();
    const stamp = sharedMutationStamp('animals', durable.chunkKey, durable.id, sharedRecordRevision('animals', fedAnimal), opId);
    sharedMutationGuard.schedule(stamp, () => {
      broadcast({ type: 'feed_animal', actorId: self.id, animalId, itemId: itemId as never, chunk: durable.chunkKey });
      playWarmChord();
      showToast(t('喂过了'));
      syncWorldView();
    }, () => {
      receiveSlot({ kind: 'item', itemId: itemId as never, qty: 1 });
      sharedMutationLose(t('操作失败：被别人抢先一步'));
    });
    return null;
  };
  const collectOne = (animalId: string): string | null => {
    const s = useTownStore.getState();
    const animal = liveAnimals().find((a) => a.id === animalId);
    const durable = s.animals.find((a) => a.id === animalId);
    if (!animal || !durable) return t('身边没有动物');
    if (Math.hypot(self.pos.x - animal.x, self.pos.z - animal.z) > COLLECT_RANGE_M) return t('再走近一点');
    const now = nextSharedTime(durable.createdAt);
    const got = applyCollectAnimal(durable, now, peerId);
    if (!got.ok) return t('还不能收取');
    const added = addStack(s.inventory, { kind: 'item', itemId: got.itemId, qty: got.qty });
    if (added.slotIndex < 0) return t('背包已满');
    const opId = newSharedOpId();
    const collected = withSharedOp(got.animal, opId);
    if (!world.putAnimal(durable.chunkKey, collected)) return t('写入失败，操作未生效');
    syncWorldView();
    const stamp = sharedMutationStamp('animals', durable.chunkKey, durable.id, sharedRecordRevision('animals', collected), opId);
    sharedMutationGuard.schedule(stamp, () => {
      receiveSlot({ kind: 'item', itemId: got.itemId, qty: got.qty }, { x: animal.x, y: 0, z: animal.z }, 'harvest', durable.chunkKey);
      broadcast({ type: 'collect_animal', actorId: self.id, animalId, chunk: durable.chunkKey });
      showToast(t('收取到 {0} ×{1}', itemName(got.itemId), got.qty));
      syncWorldView();
    }, () => sharedMutationLose(t('操作失败：被别人抢先一步')));
    return null;
  };
  const huntAs = (actor: ActorRuntime, animalId: string): string | null => {
    const isSelf = actor === self;
    if (combat.isHelpless(actor)) return isSelf ? t('倒下时没法动手') : 'downed';
    const animal = liveAnimals().find((a) => a.id === animalId);
    const durable = useTownStore.getState().animals.find((a) => a.id === animalId);
    if (!animal || !durable) return isSelf ? t('身边没有猎物') : 'animal_not_found';
    if (Math.hypot(actor.pos.x - animal.x, actor.pos.z - animal.z) > HUNT_RANGE_M) return isSelf ? t('再走近一点') : 'too_far';
    const now = nextSharedTime(durable.createdAt);
    const hit = applyHuntAnimal(durable, now, actor.ownerPeerId);
    if (!hit.ok) return isSelf ? t('已经倒下了') : hit.error;
    const opId = newSharedOpId();
    const struck = withSharedOp(hit.animal, opId);
    if (!world.putAnimal(durable.chunkKey, struck, signerFor(actor.ownerPeerId))) return isSelf ? t('写入失败，操作未生效') : 'write_rejected';
    Object.assign(actor, { lastSwingAt: Date.now(), rotY: Math.atan2(animal.x - actor.pos.x, animal.z - actor.pos.z) });
    if (isSelf) playEffect('hit');
    syncWorldView();
    const stamp: SharedMutationStamp = {
      collection: 'animals', chunk: durable.chunkKey, id: durable.id, actorPeerId: actor.ownerPeerId,
      revision: sharedRecordRevision('animals', struck), opId,
    };
    sharedMutationGuard.schedule(stamp, () => {
      if (hit.died && hit.drop) receiveSlot({ kind: 'item', itemId: hit.drop.itemId, qty: hit.drop.qty }, { x: animal.x, y: 0, z: animal.z }, 'harvest', animal.chunkKey, actor);
      if (hit.retaliation > 0) {
        combat.wound(actor, hit.retaliation);
        if (isSelf) showToast(t('野猪顶了你一下'));
      }
      broadcast({ type: 'hunt_animal', actorId: actor.id, animalId, chunk: durable.chunkKey });
      syncWorldView();
    }, () => {
      syncWorldView();
      if (isSelf) sharedMutationLose(t('操作失败：被别人抢先一步'));
    });
    return null;
  };
  const huntOne = (animalId: string): string | null => huntAs(self, animalId);
  /** 攻击够得着的最近活物，不分角色和动物（K 键与触屏攻击键） */
  const attackNearest = (): string | null => {
    self.lastSwingAt = Date.now();
    const distanceTo = (p: { x: number; z: number }) => Math.hypot(self.pos.x - p.x, self.pos.z - p.z);
    const people = [...actors.values()]
      .filter((a) => a !== self && a.kind !== 'sprite' && a.vitalState !== 'downed' && !social.isHidden(a.ownerPeerId))
      .map((a) => ({ d: distanceTo(a.pos), attack: () => strikeActorTarget(a.id) }));
    const beasts = liveAnimals().filter((a) => a.alive).map((a) => ({ d: distanceTo(a), attack: () => huntOne(a.id) }));
    const nearest = [...people, ...beasts].filter((x) => x.d <= STRIKE_RANGE_M).sort((a, b) => a.d - b.d)[0];
    if (nearest) return nearest.attack();
    playEffect('swing');
    return t('2.6 米内没有目标');
  };
  const ecologyInteract = (): string | null => {
    const s = useTownStore.getState();
    const held = s.inventory.slots[s.inventory.heldSlot];
    const heldId = held?.kind === 'item' ? held.itemId : undefined;
    if (s.nearby === 'plant' && heldId) {
      const preview = s.plantPreview;
      return plantAt(preview?.x ?? self.pos.x + Math.sin(self.rotY), preview?.z ?? self.pos.z + Math.cos(self.rotY));
    }
    if (s.nearby === 'crop' && s.nearbyId) {
      const plot = s.crops.find((c) => c.id === s.nearbyId);
      if (!plot) return t('找不到这块地');
      return evaluateCropStage(plot, Date.now()).isRipe ? harvestPlot(plot.id) : waterPlot(plot.id);
    }
    if (s.nearby === 'animal' && s.nearbyId) {
      const animal = liveAnimals().find((a) => a.id === s.nearbyId);
      if (!animal) return t('身边没有动物');
      if (heldId && isFavoriteFood(animal.species, heldId)) return feedOne(animal.id, heldId);
      if (yieldReady(animal, Date.now())) return collectOne(animal.id);
      return t('靠近后可以喂食、收取或打猎');
    }
    return t('身边没有可互动的农牧目标');
  };

  timers.push(setInterval(() => {
    const now = Date.now();
    const chunk = aoi.current();
    const animals = liveAnimals().filter((a) => a.chunkKey === chunk);
    const cards = useTownStore.getState().agentCards;
    const online = [
      { peerId, isDaemon: false },
      ...transport.links().map((l) => ({
        peerId: l.peerId,
        isDaemon: Object.values(cards).some((c) => c.peerId === l.peerId && c.runtime === 'headless_mcp'),
      })),
    ];
    const shepherd = electChunkShepherd(online);
    if (shepherd !== peerId) return;
    const posed = animals.map((a) => ({ ...a, ...poseOf(a) }));
    for (const [a, b] of findBreedingPairs(posed, now)) {
      if (livingCount(useTownStore.getState().animals.filter((x) => x.chunkKey === chunk)) >= MAX_ANIMALS_PER_CHUNK) break;
      const born = createOffspring(a, b, now, peerId);
      if (world.putAnimal(chunk, born.parentA) && world.putAnimal(chunk, born.parentB) && world.putAnimal(chunk, born.baby)) {
        noteEcology(`A baby ${born.baby.species} was born in the ${chunk} meadow`);
      }
    }
    if (livingCount(animals) < 3) lastEmptyAt ||= now;
    else lastEmptyAt = 0;
    const recovered = recoverySpawn(chunk, animals, now, lastEmptyAt || undefined, peerId);
    if (recovered) {
      if (world.putAnimal(chunk, recovered)) lastEmptyAt = 0;
    }
    const points = posed.filter((a) => a.alive).map((a) => nextWanderWaypoint(a, now, posed));
    for (const pt of points) setWaypoint(pt.id, pt.x, pt.z);
    if (points.length) broadcast({ type: 'animal_waypoints', chunk, ts: now, shepherdPeerId: peerId, points });
  }, WAYPOINT_INTERVAL_MS));

  const parseGramophoneDiscMedia = async (disc: MediaRelicMeta): Promise<{ ok: true; durationSec: number } | { ok: false; error: string }> => {
    if (!disc.cid) return { ok: false, error: t('当前无在线做种节点，无法读取唱片音频') };
    const bytes = (await defaultMediaBlobStore.get(disc.cid)) ?? await mediaTransfer.requestBlob(disc.cid, 1_500);
    if (!bytes) return { ok: false, error: t('当前无在线做种节点，无法读取唱片音频') };
    const parsed = parseSmfMidiSafe(bytes);
    if (parsed.error || parsed.notes.length === 0 || parsed.totalDurationSec <= 0) {
      return { ok: false, error: t('无法解析此 MIDI 文件（未检测到有效音符）') };
    }
    return { ok: true, durationSec: Math.max(1, Math.min(600, parsed.totalDurationSec)) };
  };
  const gramophoneChangedMessage = (): string => t('唱片或留声机已变化，请重试');
  const sameRelicIdentity = (a: MediaRelicMeta | null | undefined, b: MediaRelicMeta): boolean =>
    !!a && a.id === b.id && a.cid === b.cid;

  const client = {
    peerId,
    roomId: stored.roomId,
    self,
    input: body.input,
    body,
    joystick,
    clock: zone.clock,
    builder,
    mason,
    isHidden: social.isHidden,
    isArbiterActor: (actor: ActorRuntime): boolean => {
      const arbiter = zone.arbiter();
      return !!arbiter && actor.id === actorIdFor(arbiter.peerId, 'self', arbiter.device);
    },
    buildAt: (x: number, z: number, rotY: number) => {
      const mode = useTownStore.getState().buildPrefab;
      if (mode === 'nudge') {
        const nearest = useTownStore.getState().artifacts
          .filter((a) => a.pos && Math.hypot(a.pos.x - x, a.pos.z - z) < Math.max(2.2, resolveArtifactPhysics(a).footprintRadiusM + 1.2))
          .sort((a, b) => Math.hypot(a.pos!.x - x, a.pos!.z - z) - Math.hypot(b.pos!.x - x, b.pos!.z - z))[0];
        if (nearest) {
          const err = startHaul(nearest.artifactId);
          if (err) showToast(err);
          return;
        }
      }
      if (mode === 'remove') {
        const nearest = useTownStore.getState().artifacts
          .filter((a) => a.pos && Math.hypot(a.pos.x - x, a.pos.z - z) < Math.max(2.2, resolveArtifactPhysics(a).footprintRadiusM + 1.2))
          .sort((a, b) => Math.hypot(a.pos!.x - x, a.pos!.z - z) - Math.hypot(b.pos!.x - x, b.pos!.z - z))[0];
        if (nearest) {
          const err = removeArtifactClean(nearest.artifactId);
          if (err) showToast(err);
          return;
        }
      }
      if (mode !== 'voxel') return builder.click(self, x, z, rotY);
      const problem = mason.stackAt(x, z);
      if (problem) showToast(problem);
    },
    post: (collection: 'notes' | 'knowledge', draft: Pick<BulletinNote, 'title' | 'body' | 'tags'>) =>
      builder.post(self, collection, draft),
    setMuted: (id: PeerId, isMuted: boolean) => decide({ kind: 'mute', peerId: id, value: Number(isMuted) }),
    teleport: (to: ChunkKey) => {
      if (!teleport(to)) showToast(t('传送门还在充能，请稍候'));
    },
    transit: () => {
      if (!transit()) showToast(t('传送门还在充能，请稍候'));
    },
    ask: (target: { id: string; name: string }, text: string) => speakAsOwner(() => askAgents([target], text)),
    /** 群体提问：由身边多位智能体各自作答 */
    askSwarm: (text: string) => speakAsOwner(() => askAgents(charactersWithin(self, PROXIMITY_RADIUS, social.isHidden, true), text)),
    /** 本区块内可召唤的智能体 */
    summonable: () => charactersWithin(self, CHUNK_SIZE, social.isHidden, false),
    summon: (target: { id: string; name: string }) =>
      showToast(aid.summon(target.id) ? t('已请 {0} 过来', actorDisplayName(target.name)) : t('{0} 刚刚离开了', actorDisplayName(target.name))),
    setTrusted: (id: PeerId, isTrusted: boolean) => decide({ kind: 'trust', peerId: id, value: Number(isTrusted) }),
    /** 参考某人公开的名单；权重 0 即取消，影响立即消失 */
    followList: (id: PeerId, weight: number) => decide({ kind: 'follow', peerId: id, value: weight }),
    setServeMode: (mode: ServeMode) => delegation.setMode(mode),
    exchange,
    nameOf: social.nameOf,
    creditOf: delegation.creditOf,
    /** 记下某人守约或失信；开着公开名单时，参考我的人会跟着受影响 */
    setCredit: delegation.setCredit,
    setPublishingTrust: (isPublishing: boolean) => delegation.setPublishing(isPublishing),
    setSelfSync: devices.setEnabled,
    setSeeding: (isSeeding: boolean) => {
      patchTown({ isSeeding });
      if (isStartupWriteClosed('isSeeding')) return;
      kvSet(SEEDING_KEY, isSeeding).catch((err: unknown) => console.warn('[backpack] 设置保存失败', err));
    },
    packMemory: () => packMemorySlice(stored.roomId),
    /** 载入记忆切片，返回合并的区块数；逐条验签后才会显示 */
    absorbMemory: async (json: string): Promise<number> => {
      const slices = parseMemorySlice(json, stored.roomId);
      for (const [chunk, update] of slices) await world.absorb(chunk, update);
      return slices.length;
    },
    /** 渲染上下文丢失：立即卸下占用显卡的模型，把显存让回画面。返回是否真的卸下了模型 */
    releaseGpu: (): boolean => {
      if (engineConfig.tier === 0 || engineConfig.backend !== 'webllm') return false;
      setEngine({ tier: 0 });
      return true;
    },
    tick,
    transport,
    moveTo: (next: MoveTarget) => {
      autopilot.touch();
      body.moveTo(next);
    },
    /** Human UI semantic navigation: id / canonical name / alias / fuzzy, with live target destruction tracking. */
    gotoLandmark: (target: string | { x: number; z: number }): GotoResolution => {
      autopilot.touch();
      const resolved = resolveGotoTarget(target, world.allLandmarks(), self.pos);
      if (resolved.status !== 'ok') return resolved;
      const targetId = resolved.targetId;
      body.moveTo(
        { x: resolved.targetPos.x, z: resolved.targetPos.z },
        targetId ? {
          targetId,
          // 地标多半是实体：走到它旁边，而不是撞向中心。
          route: { goalRadiusM: 0 },
          isTargetDestroyed: () => {
            if (checkActiveNavigationTarget(targetId, world.allLandmarks())) return true;
            const artifact = useTownStore.getState().artifacts.find((a) => a.artifactId === targetId);
            return Boolean(artifact && (artifact.dismantled || (resolveArtifactPhysics(artifact).durability <= 0)));
          },
          onTargetDestroyed: () => showToast(t('目标已毁，停止前往')),
        } : undefined,
      );
      return resolved;
    },
    setAfk: (isAfk: boolean) => {
      if (!isAfk && autopilot.isPiloting()) return autopilot.touch();
      autopilot.touch();
      setAfk(isAfk);
    },
    /** 主人动手了：若正由模型代玩就收回来 */
    touch: autopilot.touch,
    setCasting,
    setRental: (patch: Partial<ComputeRentalConfig>) => {
      const rental = cleanRental({ ...useTownStore.getState().rental, ...patch });
      saveRental(rental);
      patchTown({ rental });
      natives.discover();
    },
    foundNative: (draft: NativeDraft) => natives.found(draft),
    gatherNative: (draft: NativeDraft) => natives.gather(draft),
    answerCradleInvite: (isAccepted: boolean) => {
      if (!isAccepted) return natives.declineInvite();
      showToast(natives.acceptInvite() ?? t('已签名，等其他人点头'));
    },
    sponsorNative: (id: NativeId, ticks: number) => natives.sponsor(id, ticks),
    setEngine,
    retryEngine,
    beckon,
    /** 在身边的长椅、凳子或床沿坐下 */
    sit: (at?: { x: number; z: number }) => {
      autopilot.touch();
      const seat = seatNear(self, at);
      if (!seat) return showToast(t('旁边没有空座位'));
      body.sitOn(seat);
      playEffect('sit');
    },
    crosshairSpots: () => crosshairSpots(self, aoi.current(), keeper),
    /** P1-7：2.5D 下按 Tab 在够得着的目标之间切换（归一化评分排序 + 0.3m 滞回）。 */
    cycleNearbyTarget: () => {
      const next = cycleNearbyTarget(self, aoi.current());
      if (next) patchTown({ nearby: next.nearby, nearbyId: next.nearbyId });
    },
    /** P0-7：是否已满足“单人倒地逃生”条件（倒地满 60 秒且附近无可用施救者）。 */
    canCrawlBackToPlaza: (): boolean => {
      const s = useTownStore.getState();
      return canSoloCrawlHome({
        vitalState: s.vitalState,
        downedAt: s.downedAt,
        rescuersNearby: hasNearbyRescuer(self.id, self.pos, actors.values()),
      });
    },
    /** P0-7：撑着爬回广场——回到出生点，以 25 血起身并掉落部分背包物。 */
    crawlBackToPlaza: (): string | null => {
      const s = useTownStore.getState();
      if (s.vitalState !== 'downed') return t('只有倒下时才能爬回广场');
      if (hasNearbyRescuer(self.id, self.pos, actors.values())) return t('附近有居民可以救你，先呼救等等看');
      if (!canSoloCrawlHome({ vitalState: s.vitalState, downedAt: s.downedAt, rescuersNearby: false })) {
        const remain = Math.ceil(soloEscapeRemainingMs(s.vitalState, s.downedAt) / 1000);
        return t('再撑 {0} 秒才能爬回广场', Math.max(1, remain));
      }
      const now = Date.now();
      // 掉落在倒地位置：每种可堆叠物掉一半（向上取整），单个物品与物件保留。
      const drops: Array<{ slot: ItemSlot; at: Vec3; index: number }> = [];
      const slots = s.inventory.slots.map((slot, index) => {
        if (!slot || slot.kind !== 'item') return slot;
        const dropQty = soloEscapeDropQty(slot.qty);
        if (dropQty <= 0) return slot;
        drops.push({
          index,
          slot: { kind: 'item', itemId: slot.itemId, qty: dropQty },
          at: { x: self.pos.x + ((drops.length % 3) - 1) * 0.6, y: 0, z: self.pos.z + 0.8 + Math.floor(drops.length / 3) * 0.4 },
        });
        return slot.qty - dropQty > 0 ? { ...slot, qty: slot.qty - dropQty } : null;
      });
      for (const d of drops) {
        // 地面拒收就整叠留下。
        if (typeof dropToGround(d.slot, d.at, 'drop') === 'string') slots[d.index] = s.inventory.slots[d.index]!;
      }
      const inventory: ActorInventory = { ...s.inventory, slots };
      const spawn = LANDMARKS.spawn;
      self.pos.x = spawn.x;
      self.pos.y = heightAt(spawn.x, spawn.z);
      self.pos.z = spawn.z;
      self.hp = SOLO_ESCAPE_HP;
      self.hunger = Math.max(s.hunger, 10);
      self.vitalState = 'healthy';
      self.pose = 'none';
      lastGroundedPos = { x: self.pos.x, y: self.pos.y, z: self.pos.z };
      lastSavedPos = { ...lastGroundedPos };
      body.halt();
      body.reset();
      patchTown({
        inventory, hp: self.hp, hunger: self.hunger, vitalState: 'healthy',
        lastVitalSyncAt: now, downedReason: undefined, downedAt: null,
      });
      syncSelfHeld();
      aoi.update(self.pos);
      resolveAntiTrapSelf();
      transport.sendTransform(toPacket(self, now));
      showToast(t('你撑着爬回了广场（生命 25）'));
      return null;
    },
    /** 铭记身边正在褪色的东西 */
    remember: () => {
      const prop = keeper.decayingNear(self.pos);
      if (prop) showToast(keeper.restoreProp(self, prop.id) ? t('它重新鲜活了起来') : t('刚刚才照看过，过一会儿再来'));
    },
    rememberNote: keeper.restoreNote,
    /** 敲钟：返回错误说明，成功为 null */
    ringBell: (rawText: string): string | null => {
      const text = rawText.trim().slice(0, MAX_BELL_TEXT);
      if (!text) return t('写一句想让大家听见的话');
      const wait = Math.ceil(voice.cooldownMs() / 1000);
      if (wait > 0) return t('钟声还没散，{0} 秒后再敲', wait);
      voice.ring(self.id, text);
      return null;
    },
    echo: voice.echo,
    playMelody: recital.perform,
    /** 人类与 AI 平权：在前端直接创建 / 操作 / 移交可变语义物件 */
    createArtifact: (draft: { pos?: Vec3; microGeo?: SemanticArtifact['microGeo']; catalogId?: string; arena?: string; activityKind?: string; name: string; stateText: string; accessRule: ArtifactAccessRule; portable?: boolean; parentKind?: ArtifactParentKind; parentId?: string; gateIssuerPeerId?: PeerId; traits?: SemanticArtifact['traits']; interactionRadius?: number }): string | null => {
      const parentKind = draft.parentKind ?? 'chunk_ground';
      const parentId = draft.parentId ?? (parentKind === 'chunk_ground' ? aoi.current() : peerId);
      const tpl = getSmallvilleTemplate(draft.catalogId);
      const finalState = draft.stateText || tpl?.defaultState || '';
      const draftInput = {
        artifactId: crypto.randomUUID(),
        name: draft.name || tpl?.nameEn || '',
        catalogId: tpl?.id ?? draft.catalogId,
        arena: tpl?.arena ?? draft.arena,
        activityKind: draft.activityKind ?? inferActivityKind(finalState, tpl?.id),
        lastActorName: self.name,
        microGeo: draft.microGeo ?? tpl?.microGeo,
        parentKind,
        parentId,
        ...(parentKind === 'chunk_ground' ? { pos: { ...(draft.pos ?? self.pos) } } : {}),
        creatorPeerId: peerId,
        stateText: finalState,
        accessRule: draft.accessRule,
        ...(draft.gateIssuerPeerId ? { gateIssuerPeerId: draft.gateIssuerPeerId } : {}),
        ...(draft.traits ? { traits: draft.traits } : {}),
        ...(draft.interactionRadius !== undefined ? { interactionRadius: draft.interactionRadius } : {}),
        portable: Boolean(draft.portable ?? tpl?.portable),
        now: Date.now(),
      };
      const verdict = validateWorldCommand(worldCommandSnapshot(), actorCommandContext(self), {
        type: 'create_artifact', actorId: self.id, draft: draftInput,
      });
      if (!verdict.ok || !verdict.created) return describeCommandError(verdict, t('制作'));
      const created = { ok: true as const, artifact: verdict.created };
      const home = homeChunkOf(created.artifact);
      const saved: SemanticArtifact = { ...created.artifact, homeChunk: home };
      if (!world.putArtifact(home, saved)) return artifactWriteErrorText();
      if (isLandmarkEligible(created.artifact)) {
        const lmChunk = chunkAt(created.artifact.pos ?? self.pos);
        const base = artifactToLandmarkBase(created.artifact, lmChunk, { source: 'built' });
        if (base) world.putLandmark(lmChunk, base);
      }
      // P1-11：目录物件放下后不再强制弹出检查面板（否则 3D 建造时立刻锁死 WASD）。
      patchTown((s) => ({ artifacts: [...s.artifacts, saved] }));
      resolveAntiTrapSelf();
      const { recentWitnesses: _rw, historyTail: _ht, ...wire } = created.artifact;
      broadcast({ type: 'artifact_create', artifact: wire, chunk: home });
      return null;
    },
    mutateArtifact: (artifactId: string, actionVerb: string, newStateText: string, microGeo?: SemanticArtifact['microGeo']): string | null => {
      const existing = useTownStore.getState().artifacts.find((a) => a.artifactId === artifactId);
      if (!existing) return describeCommandError('NOT_FOUND', t('修改'));
      const spot = artifactWorldPos(existing, useTownStore.getState().artifacts);
      const attachedClaim = existing.accessRule === 'claim_gated' || existing.constraint?.bailIssuerPeerId ? exchange.claimFrom(existing.gateIssuerPeerId ?? existing.constraint?.bailIssuerPeerId) : undefined;
      const now = Date.now();
      const ctx = actorCommandContext(self, { now, ...(attachedClaim ? { attachedClaim } : {}) });
      const verdict = validateWorldCommand(worldCommandSnapshot(), ctx, {
        type: 'mutate_artifact', actorId: self.id, artifactId, actionVerb, newStateText, microGeo,
        ...(attachedClaim ? { attachedClaim } : {}),
      });
      if (!verdict.ok) return describeCommandError(verdict, t('修改'));
      const activityKind = inferActivityKind(newStateText, existing.catalogId);
      const res = mutateArtifactIfAllowed(existing, { actorPeerId: peerId, actorName: self.name, actionVerb, newStateText, activityKind, microGeo, distanceM: 0, now, attachedClaim: attachedClaim as never });
      if (!res.ok) return res.error;
      const home = homeChunkOf(res.artifact);
      if (!world.putArtifact(home, res.artifact, signer, attachedClaim)) return artifactWriteErrorText();
      patchTown((s) => ({ artifacts: s.artifacts.map((a) => (a.artifactId === artifactId ? res.artifact : a)) }));
      if (res.witnessed) recordWitnessLink(peerId, res.artifact.creatorPeerId, spot);
      broadcast(artifactMutatePayload(res.artifact, home, {
        actionVerb: res.artifact.lastActionVerb ?? 'update',
        activityKind,
        lastActorName: self.name,
        ...(microGeo && res.artifact.microGeo ? { microGeo: res.artifact.microGeo } : {}),
        ...(attachedClaim ? { attachedClaim } : {}),
      }));
      if (existing.catalogId === 'upright_piano' || actionVerb === 'play') {
        emitSound('piano', existing.artifactId, spot ?? self.pos, PIANO_HEAR_RANGE_M, newStateText.slice(0, 48));
      }
      return null;
    },
    /** v2.4: 采集、合成、装备、丢弃、拾取、赠与、容器、自然冲突 */
    gatherNearest: (): string | null => gatherResourceNode(),
    gatherNode: (nodeId: string): string | null => gatherResourceNode(nodeId),
    craftItem: (itemId: CraftableItemId): string | null => {
      if (Date.now() < useTownStore.getState().staggeredUntil) return t('失衡中，无法行动');
      const res = craftItemInInventory(useTownStore.getState().inventory, itemId);
      if (!res.ok) return res.error === 'backpack_full' ? t('背包已满') : t('材料不足');
      patchTown({ inventory: res.inventory });
      syncSelfHeld();
      showToast(t('已合成 {0}', itemName(itemId)));
      return null;
    },
    equipSlot: (slotIndex: number) => {
      const res = equipInventorySlot(useTownStore.getState().inventory, slotIndex);
      if (!res.ok) return;
      patchTown({ inventory: res.inventory });
      syncSelfHeld();
    },
    dropItem: (slotIndex: number, qty?: number): string | null => {
      if (Date.now() < useTownStore.getState().staggeredUntil) return t('失衡中，无法行动');
      const curSlot = useTownStore.getState().inventory.slots[slotIndex];
      if (!curSlot) return t('该格为空');
      if (curSlot.kind === 'artifact') return placeCarriedArtifact(slotIndex);
      const rem = removeSlotFromInventory(useTownStore.getState().inventory, slotIndex, qty);
      if (!rem.ok || !rem.removed) return t('该格为空');
      const point = { x:self.pos.x+Math.sin(self.rotY)*.9,y:self.pos.y,z:self.pos.z+Math.cos(self.rotY)*.9 };
      const drop = dropToGround(rem.removed,point,'drop');
      if (typeof drop === 'string') return drop;
      patchTown({ inventory: rem.inventory });
      syncSelfHeld();
      return null;
    },
    placeCarriedArtifact,
    pickupArtifact,
    pickupNearest: (): string | null => {
      if (Date.now() < useTownStore.getState().staggeredUntil) return t('失衡中，无法行动');
      const item = useTownStore.getState().groundItems
        .map((g) => ({ g, d: Math.hypot(self.pos.x - g.pos.x, self.pos.z - g.pos.z) }))
        .filter((x) => x.d <= PICKUP_RANGE_M)
        .sort((a, b) => a.d - b.d)[0]?.g;
      const nearby = useTownStore.getState().artifacts.filter(a => a.portable && a.parentKind==='chunk_ground' && a.pos)
        .map(a => ({a,d:Math.hypot(a.pos!.x-self.pos.x,a.pos!.y-self.pos.y,a.pos!.z-self.pos.z)}))
        .filter(v => v.d<=PICKUP_RANGE_M).sort((a,b) => a.d-b.d)[0];
      if (nearby && (!item || nearby.d<=Math.hypot(item.pos.x-self.pos.x,item.pos.z-self.pos.z))) return pickupArtifact(nearby.a.artifactId);
      if (!item) return t('脚边没有可拾取的物品');
      return pickupGroundRecord(item.id);
    },
    pickupGroundItem: (groundItemId: string): string | null => pickupGroundRecord(groundItemId),
    giveItem: (targetPeerId: PeerId, slotIndex: number, qty?: number): string | null => {
      if (Date.now() < useTownStore.getState().staggeredUntil) return t('失衡中，无法行动');
      const target = [...actors.values()].find((a) => a.ownerPeerId === targetPeerId && a !== self);
      if (!target || Math.hypot(self.pos.x - target.pos.x, self.pos.z - target.pos.z) > GIVE_RANGE_M) return t('目标不在 3 米内');
      const rem = removeSlotFromInventory(useTownStore.getState().inventory, slotIndex, qty);
      if (!rem.ok || !rem.removed) return t('该格为空');
      const link = transport.links().find((l) => l.peerId === targetPeerId);
      if (!link) return t('未连接到对方');
      if (rem.removed.kind === 'artifact') {
        const err = moveArtifact(rem.removed.artifactId,'actor_inventory',targetPeerId);
        if (err) return err;
      }
      patchTown({ inventory: rem.inventory });
      syncSelfHeld();
      transport.send(link, { type: 'item_give', targetPeerId, slot: rem.removed });
      return null;
    },
    placeContainer: (slotIndex: number, lockKind: ContainerLockKind = 'unlocked'): string | null => {
      const inv = useTownStore.getState().inventory;
      const slot = inv.slots[slotIndex];
      if (!slot || slot.kind !== 'item' || (slot.itemId !== 'crate' && slot.itemId !== 'lockbox')) return t('请选择木箱或铁锁箱');
      const id = crypto.randomUUID();
      const cap = slot.itemId === 'lockbox' ? 8 : 10;
      const box: PhysicalContainer = {
        id,
        kind: slot.itemId as ContainerKind,
        chunk: aoi.current(),
        pos: { x: self.pos.x + Math.sin(self.rotY) * 1.1, y: 0, z: self.pos.z + Math.cos(self.rotY) * 1.1 },
        rotY: self.rotY,
        creatorPeerId: peerId,
        capacity: cap,
        durability: CONTAINER_BASE_DURABILITY,
        maxDurability: CONTAINER_BASE_DURABILITY,
        lockKind,
        ...(lockKind === 'key_locked' && { boundKeyId: id }),
        ...(lockKind === 'claim_gated' && { gateIssuerPeerId: peerId }),
        slots: Array.from({ length: cap }, () => null),
        createdAt: Date.now(),
        lastMutatedAt: Date.now(),
      };
      const rem = removeSlotFromInventory(inv, slotIndex, 1);
      if (!world.putContainer(box.chunk, box)) return t('写入失败，操作未生效');
      patchTown((s) => ({ inventory: rem.inventory, containers: [...s.containers, box] }));
      syncSelfHeld();
      return null;
    },
    containerDeposit: (containerId: string, slotIndex: number): string | null => {
      const cont = useTownStore.getState().containers.find((c) => c.id === containerId);
      if (!cont) return t('找不到容器');
      if (Math.hypot(self.pos.x - cont.pos.x, self.pos.z - cont.pos.z) > CONTAINER_RANGE_M) return t('距离太远');
      const inv = useTownStore.getState().inventory;
      const hasValidClaim = Boolean(exchange.claimFrom(cont.gateIssuerPeerId ?? cont.creatorPeerId));
      const hasPositiveTrust = Boolean(delegation.trustedBy(cont.creatorPeerId)?.has(peerId));
      if (!canOpenContainer(cont, peerId, inv, { hasValidClaim, hasPositiveTrust })) return t('容器已上锁');
      const emptyIdx = cont.slots.findIndex((s) => s === null);
      if (emptyIdx < 0) return t('容器已满');
      const rem = removeSlotFromInventory(inv, slotIndex);
      if (!rem.ok || !rem.removed) return t('该格为空');
      const nextSlots = [...cont.slots];
      nextSlots[emptyIdx] = rem.removed;
      const stored = rem.removed;
      // Mount an artifact first: if that fails nothing has been written yet.
      if (stored.kind === 'artifact') {
        const err = moveArtifact(stored.artifactId, 'prop', cont.id);
        if (err) return err;
      }
      const opId = newSharedOpId();
      const updated: PhysicalContainer = withSharedOp(
        { ...cont, slots: nextSlots, lastMutatedAt: nextSharedTime(cont.lastMutatedAt) },
        opId,
      );
      if (!world.putContainer(cont.chunk, updated)) {
        if (stored.kind === 'artifact') moveArtifact(stored.artifactId, 'actor_inventory', peerId);
        return t('写入失败，操作未生效');
      }
      // Reserve: the item leaves the backpack now and comes back only if the write loses.
      patchTown({ inventory: rem.inventory });
      syncSelfHeld();
      syncWorldView();
      const stamp = sharedMutationStamp('containers', cont.chunk, cont.id, sharedRecordRevision('containers', updated), opId);
      sharedMutationGuard.schedule(stamp, () => syncWorldView(), () => {
        if (stored.kind === 'artifact') giveSlotToSelf(stored);
        else receiveSlot(stored);
        sharedMutationLose(t('操作失败：被别人抢先一步'));
      });
      return null;
    },
    containerWithdraw: withdrawFromContainer,
    /** 攻击最近的活物（角色或动物） */
    attackNearest,
    strikeActor: (actorId: string): string | null => strikeActorTarget(actorId),
    damageNearest: (): string | null => damageContainerTarget(),
    damageContainer: (containerId: string): string | null => damageContainerTarget(containerId),
    pilferTarget: (targetKind: 'actor' | 'container', targetId: string, slotIndex: number): string | null => {
      if (Date.now() < useTownStore.getState().staggeredUntil) return t('失衡中，无法行动');
      if (targetKind === 'container') {
        const cont = useTownStore.getState().containers.find((c) => c.id === targetId);
        if (!cont || Math.hypot(self.pos.x - cont.pos.x, self.pos.z - cont.pos.z) > PILFER_RANGE_M) return t('目标不在 2.2 米内');
        if (cont.durability > 0 && cont.lockKind !== 'unlocked') return t('容器已上锁');
        return withdrawFromContainer(targetId, slotIndex);
      }
      const target = [...actors.values()].find((a) => a.id === targetId);
      if (!target || Math.hypot(self.pos.x - target.pos.x, self.pos.z - target.pos.z) > PILFER_RANGE_M) return t('目标不在 2.2 米内');
      const link = transport.links().find((l) => l.peerId === target.ownerPeerId);
      if (!link) return t('未连接到对方');
      transport.send(link, { type: 'pilfer', targetKind: 'actor', targetId, slotIndex, pos: { ...target.pos }, chunk: aoi.current() });
      emitSound('pilfer', targetId, target.pos, HEAR_PILFER_RADIUS_M);
      return null;
    },
    setThoughtsPerMinute: (n: number) => agents.setThoughtsPerMinute(n),
    setSovereignEnabled,
    isOwnPeer,
    rotateSovereignKey: async () => {
      sovereign = createSovereignIdentity();
      await saveSovereignIdentity(sovereign);
      patchTown({ sovereignPeerId: sovereign.peerId, sovereignKeyPeerId: sovereign.peerId });
      showToast(t('已轮换主权 AI 密钥，刷新后生效'));
    },
    deleteSovereignKey: async () => {
      await saveSovereignIdentity(null);
      sovereign = null;
      patchTown({ sovereignPeerId: null, sovereignKeyPeerId: null });
      showToast(t('已删除主权 AI 密钥，刷新后生效'));
    },
    /** 镇上的人同意匿名出题的发言 */
    quizCards: () => quiz.cards(social.isHidden),
    guess: (actorId: string, guess: Guess) => turing.guess(actorId, guess),
    reveal: turing.reveal,
    /** 循着明信片上的线索出发 */
    follow: (pos: Vec3) => {
      leadUntil = Date.now() + LEAD_TTL_MS;
      patchTown({ lead: { ...pos } });
    },
    setTyping: (value: boolean) => {
      if (value) autopilot.touch();
      isTyping = value;
    },
    /** 仅允许近场发言；全区广播须经广场钟楼（ring_bell）或两人附议（chat_echo）放大 */
    say: (text: string, _channel: ChatPayload['channel'] = 'proximity') => speakAsOwner(() => speakAs(self, text, 'proximity')),
    setPlannerEnabled: (enabled: boolean) => agents.setPlannerEnabled(enabled),
    updateProfile: async (patch: Partial<Pick<Identity, 'displayName' | 'avatarSeed' | 'persona'>>) => {
      identity = { ...identity, ...patch, displayName: sanitizeName(patch.displayName ?? identity.displayName) };
      self.name = identity.displayName;
      self.avatarSeed = identity.avatarSeed;
      patchTown({ identity });
      await saveIdentity(identity);
    },
    close: async () => {
      sharedMutationGuard.settleAll();
      unsubPlayerState();
      unsubNavObstacles();
      unsubLease();
      globalThis.removeEventListener?.('pagehide', onPageHide);
      globalThis.document?.removeEventListener?.('visibilitychange', onVisibilityChange);
      await playerPersistence.dispose(capturePlayerSnapshot());
      timers.forEach(clearInterval);
      clearTimeout(settleTimer);
      agents.close();
      aid.dispose();
      voice.close();
      recital.close();
      mason.close();
      devices.close();
      world.close();
      await transport.close();
      actors.clear();
    },
    prepareLeaseReacquire,
    /** v3.2 Protocol Hardening: Cross-signed device cert, Commit-Reveal ballots, PoW, Merkle checkpoint, Chronicle */
    getDeviceCert: (): DeviceCert => createDeviceCert(signer, signer.peerId, `web:${device}`),
    rotateMasterKey: async () => {
      const nextSecret = (await import('../crypto/signing')).generateSecretKeyHex();
      const nextSigner = createSigner(nextSecret);
      const rotation = createKeyRotation(signer, nextSigner);
      broadcast({ type: 'key_rotation', rotation });
      const nextIdentity: Identity = {
        ...identity,
        secretKeyHex: nextSecret,
        peerId: nextSigner.peerId,
      };
      await saveIdentity(nextIdentity);
      return { rotation, nextPeerId: nextIdentity.peerId };
    },
    createBallotPoll: async (draft: { question: string; options: string[]; commitDurationMs?: number; revealDurationMs?: number }): Promise<BallotPoll> => {
      const now = Date.now();
      const pollId = `poll-${crypto.randomUUID().slice(0, 12)}`;
      const powBits = resolvePowBits();
      const pow = await solvePow(powChallengeForBallot(pollId, peerId), powBits);
      const commitMs = Math.max(15_000, draft.commitDurationMs ?? 2 * 60_000);
      const revealMs = Math.max(15_000, draft.revealDurationMs ?? 2 * 60_000);
      const poll: BallotPoll = {
        pollId,
        question: draft.question.trim().slice(0, 120),
        options: draft.options.map((o) => o.trim().slice(0, 48)).filter(Boolean).slice(0, 5),
        creatorMasterId: peerId,
        createdAt: now,
        commitDeadline: now + commitMs,
        revealDeadline: now + commitMs + revealMs,
        pow,
      };
      patchTown((s) => ({ ballots: [...s.ballots.filter((b) => b.pollId !== poll.pollId), poll] }));
      broadcast({ type: 'ballot_create', poll, chunk: aoi.current() });
      return poll;
    },
    commitBallotVote: async (pollId: string, choice: number): Promise<BallotCommit> => {
      // P1-21：最早一票有效，重复提交会覆盖本地密钥导致揭票作废——这里直接拒绝。
      if (useTownStore.getState().ballotCommits.some((c) => c.pollId === pollId && c.masterId === peerId)) {
        throw new Error(t('已密封，不可更改'));
      }
      const salt = generateSaltHex(16);
      const commitHash = await computeCommitHash(pollId, peerId, choice, salt);
      const pow = await solvePow(powChallengeForVote(pollId, peerId), resolvePowBits());
      const commit: BallotCommit = { pollId, masterId: peerId, commitHash, ts: Date.now(), pow };
      const secrets = (await kvGet<Record<string, { choice: number; salt: string }>>('tabtown-ballot-secrets')) ?? {};
      secrets[pollId] = { choice, salt };
      await kvSet('tabtown-ballot-secrets', secrets);
      patchTown((s) => ({
        ballotCommits: [...s.ballotCommits.filter((c) => !(c.pollId === pollId && c.masterId === peerId)), commit],
      }));
      broadcast({ type: 'ballot_commit', commit, chunk: aoi.current() });
      return commit;
    },
    revealBallotVote: async (pollId: string, override?: { choice: number; salt: string }): Promise<BallotReveal | null> => {
      const secrets = (await kvGet<Record<string, { choice: number; salt: string }>>('tabtown-ballot-secrets')) ?? {};
      const saved = override ?? secrets[pollId];
      if (!saved) return null;
      const reveal: BallotReveal = { pollId, masterId: peerId, choice: saved.choice, salt: saved.salt, ts: Date.now() };
      patchTown((s) => ({
        ballotReveals: [...s.ballotReveals.filter((r) => !(r.pollId === pollId && r.masterId === peerId)), reveal],
      }));
      broadcast({ type: 'ballot_reveal', reveal, chunk: aoi.current() });
      return reveal;
    },
    publishCheckpoint: async (): Promise<ChunkCheckpoint> => {
      const s = useTownStore.getState();
      const chunkKey = aoi.current();
      const tallies = await Promise.all(
        s.ballots.map((poll) => tallyBallot(poll, s.ballotCommits, s.ballotReveals)),
      );
      const { merkleRoot, itemCount } = await computeChunkMerkleRoot({
        chunkKey,
        artifacts: s.artifacts.filter((a) => !a.pos || chunkAt(a.pos) === chunkKey),
        props: s.props.filter((p) => chunkAt(p.pos) === chunkKey),
        containers: s.containers.filter((c) => c.chunk === chunkKey),
        ballotTallies: tallies,
      });
      const prevEpoch = s.checkpoints.filter((c) => c.chunkKey === chunkKey).reduce((m, c) => Math.max(m, c.epoch), 0);
      const unsigned: ChunkCheckpoint = {
        chunkKey,
        epoch: prevEpoch + 1,
        timestamp: Date.now(),
        merkleRoot,
        itemCount,
        signatures: {},
      };
      const signed = signCheckpoint(signer, unsigned);
      patchTown((st) => ({ checkpoints: [...st.checkpoints, signed].slice(-12) }));
      broadcast({ type: 'checkpoint_publish', checkpoint: signed, chunk: chunkKey });
      return signed;
    },
    getChronicle: () => {
      const s = useTownStore.getState();
      return buildChronicleEntries({
        artifacts: s.artifacts,
        props: s.props,
        worldLog: s.worldLog,
        incidents: s.incidents,
        ballots: s.ballots.map((poll) => ({ poll })),
        checkpoints: s.checkpoints,
        crops: s.crops,
        animals: s.animals,
      });
    },
    hintSprintLock: () => {
      const now = Date.now();
      if (now - lastSprintHintAt < 8_000) return;
      lastSprintHintAt = now;
      showToast(t('太饿或受伤了，跑不动'));
    },
    consumeItem: (itemId: string): string | null => {
      const s = useTownStore.getState();
      if (s.vitalState === 'downed') return t('倒下时没法吃东西');
      const res = consumeFromPack(s.inventory, vitalsFromStore(s), itemId, Date.now());
      if (!res.ok) return res.error === 'not_consumable' ? t('这个不能吃') : t('背包里没有这个');
      patchTown({
        inventory: res.inventory, hp: res.vitals.hp, hunger: res.vitals.hunger, vitalState: res.vitals.state, lastVitalSyncAt: res.vitals.lastVitalSyncAt,
        downedAt: res.vitals.state === 'downed' ? (s.downedAt ?? res.vitals.downedAt ?? Date.now()) : null,
      });
      self.hp = res.vitals.hp;
      self.hunger = res.vitals.hunger;
      self.vitalState = res.vitals.state;
      syncSelfHeld();
      broadcast({ type: 'consume_item', actorId: self.id, itemId: itemId as never });
      return null;
    },
    consumeHeld: (): string | null => {
      const s = useTownStore.getState();
      const held = s.inventory.slots[s.inventory.heldSlot];
      if (!held || held.kind !== 'item') return t('手里没有能用的东西');
      if (s.vitalState === 'downed') return t('倒下时没法吃东西');
      const res = consumeFromPack(s.inventory, vitalsFromStore(s), held.itemId, Date.now());
      if (!res.ok) return res.error === 'not_consumable' ? t('这个不能吃') : t('背包里没有这个');
      patchTown({
        inventory: res.inventory, hp: res.vitals.hp, hunger: res.vitals.hunger, vitalState: res.vitals.state, lastVitalSyncAt: res.vitals.lastVitalSyncAt,
        downedAt: res.vitals.state === 'downed' ? (s.downedAt ?? res.vitals.downedAt ?? Date.now()) : null,
      });
      self.hp = res.vitals.hp;
      self.hunger = res.vitals.hunger;
      self.vitalState = res.vitals.state;
      syncSelfHeld();
      broadcast({ type: 'consume_item', actorId: self.id, itemId: held.itemId });
      return null;
    },
    reviveNearest: (actorId?: string): string | null => {
      const s = useTownStore.getState();
      if (s.vitalState === 'downed') return t('你自己也倒下了');
      const itemId = pickReviveItem(s.inventory);
      if (!itemId) return reviveFailureText('invalid_revive_item');
      const target = [...actors.values()]
        .filter((a) => a.id !== self.id && (!actorId || a.id === actorId) && (a.vitalState === 'downed' || a.hp === 0))
        .map((a) => ({ a, d: Math.hypot(self.pos.x - a.pos.x, self.pos.z - a.pos.z) }))
        .filter((x) => x.d <= REVIVE_RANGE_SLACK_M)
        .sort((a, b) => a.d - b.d)[0]?.a;
      if (!target) return t('身边没有倒下的人');
      const check = validateRevive(
        { id: self.id, vitals: vitalsFromStore(s), pos: self.pos },
        { id: target.id, vitals: { hp: target.hp ?? 0, hunger: target.hunger ?? 0, state: 'downed', lastVitalSyncAt: Date.now() }, pos: target.pos },
        itemId,
      );
      if (!check.ok) return reviveFailureText(check.error);
      const nextInv = consumeItemCount(s.inventory, itemId, 1);
      if (!nextInv) return reviveFailureText('invalid_revive_item');
      patchTown({ inventory: nextInv });
      target.hp = check.next.hp;
      target.hunger = check.next.hunger;
      target.vitalState = 'healthy';
      if (target.pose === 'down') target.pose = 'none';
      syncSelfHeld();
      broadcast({ type: 'revive_actor', actorId: self.id, targetActorId: target.id, itemId, pos: { ...self.pos }, chunk: aoi.current() });
      playWarmChord();
      showToast(t('救起了 {0}', actorDisplayName(target.name)));
      return null;
    },
    distressCall: (): string | null => {
      const s = useTownStore.getState();
      if (s.vitalState !== 'downed') return t('只有倒下时才能呼救');
      const now = Date.now();
      if (now - lastDistressAt < DISTRESS_COOLDOWN_MS) return t('呼救太频繁');
      lastDistressAt = now;
      self.bubble = t('需要帮助！（倒下了）');
      self.bubbleUntil = now + 4_000;
      broadcast({ type: 'distress_call', actorId: self.id, pos: { ...self.pos }, chunk: aoi.current() });
      broadcast({ type: 'sensory_sound', kind: 'distress', actorPeerId: peerId, pos: { ...self.pos }, radiusM: DISTRESS_RANGE_M, ts: now });
      return null;
    },
    stationInsert: (artifactId: string, slot: 'input' | 'fuel', itemId: string, qty: number): string | null => {
      const s = useTownStore.getState();
      if (s.vitalState === 'downed') return t('倒下时没法动手');
      const verdict = validateSelfTraitAction(artifactId, 'station_insert', { slot, itemId, qty });
      if (!verdict.ok) return describeCommandError(verdict, t('放入'));
      const artifact = s.artifacts.find((a) => a.artifactId === artifactId) ?? undefined;
      if (!artifact) return t('找不到这个物件');
      if (s.inventory.slots.reduce((n, slot) => n + (slot?.kind === 'item' && slot.itemId === itemId ? slot.qty : 0), 0) < qty) return t('背包里没有这个');
      const settled = stationOf(artifact, Date.now());
      if (settled.station?.kind !== 'smelter') return t('这不是炉灶');
      const put = insertSmelterSlot(settled.station.smelter, slot, itemId, qty, Date.now());
      if (!put.ok) return t('这个格子放不下');
      const nextInv = consumeItemCount(s.inventory, itemId as never, qty);
      if (!nextInv) return t('背包里没有这个');
      const next = { ...settled, station: { kind: 'smelter' as const, smelter: put.state }, lastMutatedAt: Date.now(), lastActionVerb: 'load' };
      const home = homeChunkOf(next);
      if (!transferWithWorld(self, nextInv, () => world.putArtifact(home, next))) return artifactWriteErrorText();
      patchTown((st) => ({ artifacts: st.artifacts.map((a) => (a.artifactId === artifactId ? next : a)) }));
      broadcast({ type: 'station_insert', actorId: self.id, artifactId, slot, itemId: itemId as never, qty, chunk: home });
      return null;
    },
    /** Player-side deterministic bake: same WorldCommand pipeline (range, flour, busy, cooldown, surface capacity) as residents/TAP. */
    bakeBread: (artifactId: string): string | null => {
      const s = useTownStore.getState();
      if (s.vitalState === 'downed') return t('倒下时没法动手');
      const artifact = artifactOf(artifactId);
      if (!artifact) return t('找不到这个物件');
      const command: WorldCommand = { type: 'artifact_action', actorId: self.id, artifactId, action: 'bake_bread' };
      const outcome = executeWorldCommand(worldCommandSnapshot(), actorCommandContext(self), command, browserEntryFor(self));
      if (!outcome.ok) return outcome.reason ?? outcome.code ?? 'command_rejected';
      if (!outcome.applied || !outcome.artifact) return null;
      const attachedClaim = artifact.accessRule === 'claim_gated' ? exchange.claimFrom(artifact.gateIssuerPeerId) : undefined;
      const committed = commitActorCommandOutcome(self, artifact, outcome, { attachedClaim });
      if (!committed.ok) return committed.error;
      syncSelfHeld();
      return null;
    },
    stationTake: (artifactId: string, slot: 'input' | 'fuel' | 'output'): string | null => {
      const s = useTownStore.getState();
      if (s.vitalState === 'downed') return t('倒下时没法动手');
      const verdict = validateSelfTraitAction(artifactId, 'station_take', { slot });
      if (!verdict.ok) return describeCommandError(verdict, t('取出'));
      const artifact = s.artifacts.find((a) => a.artifactId === artifactId);
      if (!artifact) return t('找不到这个物件');
      if (slot === 'output') {
        return claimSelfOutput(artifactId, artifact).error;
      }
      const settled = stationOf(artifact, Date.now());
      if (settled.station?.kind !== 'smelter') return t('这不是炉灶');
      const took = takeSmelterSlot(settled.station.smelter, slot, Date.now());
      if (!took.ok) return t('格子是空的');
      const added = addStack(s.inventory, { kind: 'item', itemId: took.stack.itemId, qty: took.stack.qty });
      if (added.remainder > 0) return t('背包已满');
      const next = { ...settled, station: { kind: 'smelter' as const, smelter: took.state }, lastMutatedAt: Date.now(), lastActionVerb: 'take' };
      const home = homeChunkOf(next);
      if (!transferWithWorld(self, added.inventory, () => world.putArtifact(home, next))) return artifactWriteErrorText();
      patchTown((st) => ({ artifacts: st.artifacts.map((a) => (a.artifactId === artifactId ? next : a)) }));
      broadcast({ type: 'station_take', actorId: self.id, artifactId, slot, chunk: home });
      return null;
    },
    /** P1-9：炉灶/工作台取成品——返回 pending 时界面显示“领取中…”，结果落地后再提示。 */
    stationTakeOutput: (artifactId: string): { error: string | null; pending: boolean } => {
      const s = useTownStore.getState();
      if (s.vitalState === 'downed') return { error: t('倒下时没法动手'), pending: false };
      const verdict = validateSelfTraitAction(artifactId, 'station_take', { slot: 'output' });
      if (!verdict.ok) return { error: describeCommandError(verdict, t('取出')), pending: false };
      const artifact = s.artifacts.find((a) => a.artifactId === artifactId);
      if (!artifact) return { error: t('找不到这个物件'), pending: false };
      return claimSelfOutput(artifactId, artifact);
    },
    craftRecipe: (artifactId: string, recipeId: string, count = 1): string | null => {
      const s = useTownStore.getState();
      if (s.vitalState === 'downed') return t('倒下时没法动手');
      const verdict = validateSelfTraitAction(artifactId, 'craft_recipe', { recipeId, count });
      if (!verdict.ok) return describeCommandError(verdict, t('制作'));
      const artifact = s.artifacts.find((a) => a.artifactId === artifactId);
      if (!artifact) return t('找不到这个物件');
      if (artifact.catalogId !== 'craft_workbench' && artifact.station?.kind !== 'workbench') return t('这不是工作台');
      const made = craftWorkbenchRecipe(s.inventory, recipeId, count);
      if (!made.ok) return made.error === 'backpack_full' ? t('背包已满') : t('材料不足');
      patchTown({ inventory: made.inventory });
      syncSelfHeld();
      broadcast({ type: 'craft_recipe', actorId: self.id, artifactId, recipeId, count, chunk: aoi.current() });
      showToast(t('已合成 {0}', itemName(made.output.itemId)));
      return null;
    },
    setSurvivalOnline: (online: boolean) => { survivalOnline = online; },
    debugSetVitals: (hp: number, hunger: number) => {
      const state = hp <= 0 ? 'downed' as const : hp < WEAK_HP || hunger <= 0 ? 'weakened' as const : 'healthy' as const;
      patchTown({
        hp, hunger, vitalState: state, lastVitalSyncAt: Date.now(),
        ...(state === 'downed' ? { downedReason: 'hazard' as const, downedAt: useTownStore.getState().downedAt ?? Date.now() } : { downedReason: undefined, downedAt: null }),
      });
      self.hp = hp;
      self.hunger = hunger;
      self.vitalState = state;
      if (state === 'downed') self.pose = 'down';
      transport.sendTransform(toPacket(self, Date.now()));
    },
    debugGive: (itemId: string, qty: number) => {
      const added = addStack(useTownStore.getState().inventory, { kind: 'item', itemId: itemId as never, qty });
      if (added.slotIndex >= 0) patchTown({ inventory: added.inventory });
      syncSelfHeld();
    },
    debugRipenCrop: (plotId: string) => {
      const plot = useTownStore.getState().crops.find((c) => c.id === plotId);
      if (!plot) return;
      const next = { ...plot, plantedAt: Date.now() - 400_000, lastHarvestedAt: undefined, wateredAt: Date.now(), createdAt: Date.now(), authorPeerId: peerId };
      if (world.putCrop(plot.chunkKey, next)) {
        patchTown((s) => ({ crops: s.crops.map((c) => (c.id === plotId ? next : c)) }));
      }
    },
    plantCrop: (x: number, z: number, cropType?: CropType): string | null => plantAt(x, z, cropType),
    waterCrop: (plotId: string): string | null => waterPlot(plotId),
    harvestCrop: (plotId: string): string | null => harvestPlot(plotId),
    feedAnimal: (animalId: string, itemId: string): string | null => feedOne(animalId, itemId),
    collectAnimal: (animalId: string): string | null => collectOne(animalId),
    huntAnimal: (animalId: string): string | null => huntOne(animalId),
    ecologyAct: (): string | null => ecologyInteract(),
    huntNearestAnimal: (): string | null => {
      const hit = nearestAnimal(HUNT_RANGE_M);
      return hit ? huntOne(hit.id) : t('身边没有猎物');
    },
    fetchRelicBytes: (cid: string): Promise<Uint8Array | null> => mediaTransfer.requestBlob(cid, 1_500),
    mintRelic: async (input: {
      title: string;
      kind: RelicKind;
      form?: RelicForm;
      ext: string;
      bytes?: Uint8Array;
      cid?: string;
      pointerUri?: string;
      x?: number;
      z?: number;
      intoBackpack?: boolean;
    }): Promise<string | null> => {
      const title = input.title.trim().slice(0, 80);
      if (!title) return t('Title is required');
      if (input.pointerUri) {
        const ptrCheck = validatePointerUri(input.pointerUri);
        if (!ptrCheck.ok) return ptrCheck.error ?? t('Invalid external pointer');
      }
      let cid = input.cid;
      let byteLength = 0;
      if (input.bytes) {
        const check = validateRelicPayload(input.ext, input.bytes);
        if (!check.ok) return check.error ?? t('Invalid relic payload');
        if (input.kind === 'midi') {
          const parsed = parseSmfMidiSafe(input.bytes);
          if (parsed.error || parsed.notes.length === 0) {
            return t('无法解析此 MIDI 文件（未检测到有效音符）');
          }
        }
        cid = await computeCid(input.bytes);
        byteLength = input.bytes.byteLength;
        const storedRes = await defaultMediaBlobStore.put(cid, input.bytes, {
          pinned: true,
          title,
          ext: normalizeExt(input.ext),
          kind: input.kind === 'midi' ? 'midi' : 'text',
        });
        if (!storedRes.ok) return storedRes.error ?? t('Failed to save relic locally');
      } else if (!input.pointerUri) {
        return t('Provide payload bytes or a valid external pointer');
      }
      const chunk = aoi.current();
      const now = Date.now();
      const relic: MediaRelicMeta = {
        id: `rel_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
        chunkKey: chunk,
        x: input.x ?? self.pos.x + 1.1,
        z: input.z ?? self.pos.z + 0.6,
        title,
        kind: input.kind,
        form: input.form ?? inferRelicForm(input.kind),
        ext: input.ext,
        ...(cid ? { cid } : {}),
        byteLength,
        authorId: peerId,
        authorName: self.name.slice(0, 24),
        createdAt: now,
        lastTouchedAt: now,
        ...(input.pointerUri ? { pointerUri: input.pointerUri.trim(), pointerVerifiedAt: now } : {}),
      };
      if (!isMediaRelicMeta(relic)) return t('Invalid relic metadata');
      world.putRelic(chunk, relic);
      // Grant non-stackable media item into backpack if requested or space available (unless explicit x,z passed)
      const wantBackpack = input.intoBackpack ?? (input.x === undefined && input.z === undefined);
      if (wantBackpack) {
        const inv = useTownStore.getState().inventory;
        const added = addSlotToInventory(inv, {
          kind: 'item',
          itemId: itemIdForRelicForm(relic.form),
          qty: 1,
          label: relic.title.slice(0, 32),
          relic,
        });
        if (added.ok) {
          patchTown({ inventory: added.inventory });
          syncSelfHeld();
        }
      }
      for (const link of transport.links()) {
        transport.send(link, { type: 'mint_relic', relic, chunk });
      }
      syncWorldView();
      return null;
    },
    restoreRelic: (relicId: string, verifyPointer = false): string | null => {
      const target = useTownStore.getState().relics.find((r) => r.id === relicId);
      if (!target) return t('Relic not found');
      const now = Date.now();
      const updated: MediaRelicMeta = {
        ...target,
        lastTouchedAt: now,
        ...(verifyPointer && target.pointerUri ? { pointerVerifiedAt: now } : {}),
      };
      if (target.authorId === peerId) {
        world.putRelic(target.chunkKey, updated);
      } else {
        relicTouchOverlay.set(relicId, {
          lastTouchedAt: now,
          ...(verifyPointer && target.pointerUri ? { pointerVerifiedAt: now } : {}),
        });
      }
      for (const link of transport.links()) {
        transport.send(link, { type: 'restore_relic', relicId, chunk: target.chunkKey, verifyPointer });
      }
      patchTown((s) => ({
        relicRestoreFlash: { ...s.relicRestoreFlash, [relicId]: now },
      }));
      syncWorldView();
      return null;
    },
    copyRelic: (sourceRelicId: string, x?: number, z?: number): string | null => {
      const src = useTownStore.getState().relics.find((r) => r.id === sourceRelicId);
      if (!src) return t('Source relic not found');
      const now = Date.now();
      const copy: MediaRelicMeta = {
        ...src,
        id: `rel_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
        x: x ?? self.pos.x + 0.9,
        z: z ?? self.pos.z + 0.9,
        authorId: peerId,
        authorName: self.name.slice(0, 24),
        createdAt: now,
        lastTouchedAt: now,
        copyOfId: src.id,
      };
      world.putRelic(copy.chunkKey, copy);
      for (const link of transport.links()) {
        transport.send(link, { type: 'copy_relic', sourceRelicId, newRelic: copy, chunk: copy.chunkKey });
      }
      syncWorldView();
      return null;
    },
    mediaTransferStats: () => ({
      seeders: mediaTransfer.seedersSnapshot(),
    }),
    // ---------- v3.6 Unified Physical Media Actions ----------
    placeRelicArtifact: (slotIndex: number, x?: number, z?: number): string | null => {
      const inv = useTownStore.getState().inventory;
      const slot = inv.slots[slotIndex];
      if (!slot || slot.kind !== 'item' || !slot.relic) return t('该槽位没有媒体物品');
      const px = x ?? self.pos.x + Math.sin(self.rotY) * 1.1;
      const pz = z ?? self.pos.z + Math.cos(self.rotY) * 1.1;
      const chunk = chunkAt({ x: px, z: pz });
      const now = Date.now();
      const relic: MediaRelicMeta = { ...slot.relic, chunkKey: chunk, x: px, z: pz };
      const art: SemanticArtifact = {
        artifactId: `relic_${relic.id.slice(0, 36)}_${newSharedOpId()}`.slice(0, 64),
        name: relic.title.slice(0, 32),
        catalogId: 'media_relic',
        parentKind: 'chunk_ground',
        parentId: chunk,
        homeChunk: chunk,
        pos: { x: px, y: 0, z: pz },
        creatorPeerId: peerId,
        holderPeerId: peerId,
        stateText: relic.title.slice(0, 120),
        accessRule: 'public',
        portable: true,
        createdAt: now,
        lastMutatedAt: now,
        lastWitnessedAt: now,
        recentWitnesses: [],
        historyTail: [],
        relic,
      };
      const removed = removeSlotFromInventory(inv, slotIndex, 1);
      if (!removed.ok) return t('取出失败');
      if (!transferWithWorld(self, removed.inventory, () => world.putArtifact(homeChunkOf(art), art))) return artifactWriteErrorText();
      patchTown((s) => ({ artifacts: [...s.artifacts.filter((a) => a.artifactId !== art.artifactId), art] }));
      if (relic.authorId === peerId) world.putRelic(chunk, relic);
      else peerRelics.set(relic.id, relic);
      for (const link of transport.links()) {
        transport.send(link, { type: 'place_relic_artifact', slotIndex, x: px, z: pz, chunk });
      }
      syncWorldView();
      return null;
    },
    pickupRelicArtifact: (artifactId: string): string | null => {
      const art = useTownStore.getState().artifacts.find((a) => a.artifactId === artifactId && a.relic);
      if (!art || !art.relic) return t('找不到该媒体物件');
      const inv = useTownStore.getState().inventory;
      const added = addSlotToInventory(inv, {
        kind: 'item',
        itemId: itemIdForRelicForm(art.relic.form),
        qty: 1,
        label: art.relic.title.slice(0, 32),
        relic: art.relic,
      });
      if (!added.ok) return t('背包已满');
      const gone: SemanticArtifact = {
        ...art,
        dismantled: true,
        lastMutatedAt: Date.now(),
        physics: { ...resolveArtifactPhysics(art), durability: 0 },
      };
      if (!transferWithWorld(self, added.inventory, () => world.putArtifact(homeChunkOf(art), gone))) return artifactWriteErrorText();
      patchTown((s) => ({ artifacts: s.artifacts.filter((a) => a.artifactId !== artifactId) }));
      for (const link of transport.links()) {
        transport.send(link, { type: 'pickup_relic_artifact', artifactId, chunk: aoi.current() });
      }
      syncWorldView();
      return null;
    },
    unlockGramophoneAudio: () => spatialGramophone.unlock(),
    gramophoneInsert: async (artifactId: string, slotIndex: number): Promise<string | null> => {
      spatialGramophone.unlock();
      const verdict = validateSelfTraitAction(artifactId, 'gramophone_insert', { slotIndex });
      if (!verdict.ok) return describeCommandError(verdict, t('放唱片'));
      const art = useTownStore.getState().artifacts.find((a) => a.artifactId === artifactId);
      if (!art || art.station?.kind !== 'gramophone') return t('找不到留声机');
      if (art.station.gramophone.disc) return t('留声机里已有唱片，请先取出');
      const inv = useTownStore.getState().inventory;
      const slot = inv.slots[slotIndex];
      if (!slot || slot.kind !== 'item' || slot.itemId !== 'disc_relic' || !slot.relic || slot.relic.kind !== 'midi') {
        return t('留声机只能放入黑胶唱片');
      }
      const disc = slot.relic;
      const machineDiscId: string | null = null;
      const media = await parseGramophoneDiscMedia(disc);
      if (!media.ok) return media.error;
      // Everything below is synchronous: revalidate and compare the exact snapshot captured before the await.
      const again = validateSelfTraitAction(artifactId, 'gramophone_insert', { slotIndex });
      if (!again.ok) return describeCommandError(again, t('放唱片'));
      const latestArt = useTownStore.getState().artifacts.find((a) => a.artifactId === artifactId);
      if (!latestArt || latestArt.station?.kind !== 'gramophone') return gramophoneChangedMessage();
      if ((latestArt.station.gramophone.disc?.id ?? null) !== machineDiscId) return gramophoneChangedMessage();
      const latestInv = useTownStore.getState().inventory;
      const latestSlot = latestInv.slots[slotIndex];
      if (!latestSlot || latestSlot.kind !== 'item' || latestSlot.itemId !== 'disc_relic' ||
        !sameRelicIdentity(latestSlot.relic, disc)) return gramophoneChangedMessage();
      const removed = removeSlotFromInventory(latestInv, slotIndex, 1);
      if (!removed.ok) return gramophoneChangedMessage();
      const now = Date.now();
      const updated: SemanticArtifact = {
        ...latestArt,
        lastMutatedAt: now,
        lastActorName: self.name.slice(0, 24),
        station: {
          kind: 'gramophone',
          gramophone: { disc, playing: true, startedAt: now, durationSec: media.durationSec, loop: true },
        },
      };
      const chunk = chunkOfArtifact(latestArt);
      if (!transferWithWorld(self, removed.inventory, () => world.putArtifact(chunk, updated))) return artifactWriteErrorText();
      patchTown((s) => ({ artifacts: s.artifacts.map((a) => (a.artifactId === artifactId ? updated : a)) }));
      broadcast({ type: 'gramophone_insert', artifactId, slotIndex, itemId: 'disc_relic', disc, durationSec: media.durationSec, chunk });
      playVinylNeedle();
      syncSpatialGramophones();
      return null;
    },
    gramophoneEject: (artifactId: string): string | null => {
      const verdict = validateSelfTraitAction(artifactId, 'gramophone_eject');
      if (!verdict.ok) return describeCommandError(verdict, t('取出唱片'));
      const art = useTownStore.getState().artifacts.find((a) => a.artifactId === artifactId);
      if (!art || art.station?.kind !== 'gramophone' || !art.station.gramophone.disc) return t('留声机是空的');
      const disc = art.station.gramophone.disc;
      const chunk = chunkOfArtifact(art);
      const inv = useTownStore.getState().inventory;
      const added = addSlotToInventory(inv, {
        kind: 'item',
        itemId: 'disc_relic',
        qty: 1,
        label: disc.title.slice(0, 32),
        relic: disc,
      });
      const dropped = !added.ok;
      let loose: SemanticArtifact | null = null;
      if (dropped) {
        // Write the fallback drop first; if the machine write is then refused, remove it again.
        loose = buildLooseRelic(art, disc, 0);
        if (!commitLooseRelic(loose)) return artifactWriteErrorText();
      }
      const now = Date.now();
      const updated: SemanticArtifact = {
        ...art,
        lastMutatedAt: now,
        station: { kind: 'gramophone', gramophone: emptyGramophone() },
      };
      const nextInv = dropped ? inv : added.inventory;
      if (!transferWithWorld(self, nextInv, () => world.putArtifact(chunk, updated))) {
        if (loose) {
          world.removeArtifact(loose.homeChunk ?? chunk, loose.artifactId);
          syncWorldView();
        }
        return artifactWriteErrorText();
      }
      if (loose) registerLooseRelic(art, loose);
      patchTown((s) => ({ artifacts: s.artifacts.map((a) => (a.artifactId === artifactId ? updated : a)) }));
      broadcast({ type: 'gramophone_eject', artifactId, chunk });
      syncSpatialGramophones();
      if (dropped) {
        showToast(t('背包已满，唱片已落在留声机旁'));
      }
      return null;
    },
    gramophoneSwap: async (artifactId: string, slotIndex: number): Promise<string | null> => {
      spatialGramophone.unlock();
      const art = useTownStore.getState().artifacts.find((a) => a.artifactId === artifactId);
      if (!art || art.station?.kind !== 'gramophone') return t('找不到留声机');
      const oldDisc = art.station.gramophone.disc;
      if (!oldDisc) return client.gramophoneInsert(artifactId, slotIndex);
      // With a disc already loaded, gramophone_insert's validator would reject: gate distance/access with eject first.
      const initial = validateSelfTraitAction(artifactId, 'gramophone_eject');
      if (!initial.ok) return describeCommandError(initial, t('换唱片'));
      const inv = useTownStore.getState().inventory;
      const slot = inv.slots[slotIndex];
      if (!slot || slot.kind !== 'item' || slot.itemId !== 'disc_relic' || !slot.relic || slot.relic.kind !== 'midi') {
        return t('留声机只能放入黑胶唱片');
      }
      const newDisc = slot.relic;
      const media = await parseGramophoneDiscMedia(newDisc);
      if (!media.ok) return media.error;
      // Re-read everything after the await; any drift rejects the swap without touching state.
      const again = validateSelfTraitAction(artifactId, 'gramophone_eject');
      if (!again.ok) return describeCommandError(again, t('换唱片'));
      const latestArt = useTownStore.getState().artifacts.find((a) => a.artifactId === artifactId);
      if (!latestArt || latestArt.station?.kind !== 'gramophone' || !sameRelicIdentity(latestArt.station.gramophone.disc, oldDisc)) {
        return gramophoneChangedMessage();
      }
      const latestInv = useTownStore.getState().inventory;
      const latestSlot = latestInv.slots[slotIndex];
      if (!latestSlot || latestSlot.kind !== 'item' || latestSlot.itemId !== 'disc_relic' ||
        !sameRelicIdentity(latestSlot.relic, newDisc)) return gramophoneChangedMessage();
      const removed = removeSlotFromInventory(latestInv, slotIndex, 1);
      if (!removed.ok) return gramophoneChangedMessage();
      const returned = addSlotToInventory(removed.inventory, {
        kind: 'item', itemId: 'disc_relic', qty: 1, label: oldDisc.title.slice(0, 32), relic: oldDisc,
      });
      const dropped = !returned.ok;
      let loose: SemanticArtifact | null = null;
      if (dropped) {
        loose = buildLooseRelic(latestArt, oldDisc, 0);
        if (!commitLooseRelic(loose)) return artifactWriteErrorText();
      }
      const now = Date.now();
      const chunk = chunkOfArtifact(latestArt);
      const updated: SemanticArtifact = {
        ...latestArt,
        lastMutatedAt: now,
        lastActorName: self.name.slice(0, 24),
        station: {
          kind: 'gramophone',
          gramophone: { disc: newDisc, playing: true, startedAt: now, durationSec: media.durationSec, loop: true },
        },
      };
      const nextInv = dropped ? removed.inventory : returned.inventory;
      if (!transferWithWorld(self, nextInv, () => world.putArtifact(chunk, updated))) {
        if (loose) {
          world.removeArtifact(loose.homeChunk ?? chunk, loose.artifactId);
          syncWorldView();
        }
        return artifactWriteErrorText();
      }
      if (loose) registerLooseRelic(latestArt, loose);
      patchTown((s) => ({ artifacts: s.artifacts.map((a) => (a.artifactId === artifactId ? updated : a)) }));
      broadcast({ type: 'gramophone_eject', artifactId, chunk });
      broadcast({ type: 'gramophone_insert', artifactId, slotIndex, itemId: 'disc_relic', disc: newDisc, durationSec: media.durationSec, chunk });
      playVinylNeedle();
      syncSpatialGramophones();
      if (dropped) showToast(t('背包已满，唱片已落在留声机旁'));
      return null;
    },
    gramophoneToggle: (artifactId: string): string | null => {
      spatialGramophone.unlock();
      const verdict = validateSelfTraitAction(artifactId, 'gramophone_toggle');
      if (!verdict.ok) return describeCommandError(verdict, t('播放'));
      const art = useTownStore.getState().artifacts.find((a) => a.artifactId === artifactId);
      if (!art || art.station?.kind !== 'gramophone' || !art.station.gramophone.disc) return t('尚未放入唱片');
      const now = Date.now();
      const g = art.station.gramophone;
      const view = evaluateGramophoneState(g, now);
      const nextPlaying = !view.isPlaying;
      const nextStartedAt = nextPlaying ? now - view.offsetSec * 1000 : null;
      const chunk = chunkOfArtifact(art);
      const updated: SemanticArtifact = {
        ...art,
        lastMutatedAt: now,
        station: {
          kind: 'gramophone',
          gramophone: { ...g, playing: nextPlaying, startedAt: nextStartedAt },
        },
      };
      if (!world.putArtifact(chunk, updated)) return artifactWriteErrorText();
      patchTown((s) => ({ artifacts: s.artifacts.map((a) => (a.artifactId === artifactId ? updated : a)) }));
      for (const link of transport.links()) {
        transport.send(link, { type: 'gramophone_toggle', artifactId, chunk });
      }
      syncSpatialGramophones();
      return null;
    },
    shelfInsert: (artifactId: string, backpackSlotIndex: number, targetSlotIndex?: number): string | null => {
      const verdict = validateSelfTraitAction(artifactId, 'shelf_insert', {
        backpackSlotIndex, ...(targetSlotIndex !== undefined ? { targetSlotIndex } : {}),
      });
      if (!verdict.ok) return describeCommandError(verdict, t('放上书架'));
      const art = useTownStore.getState().artifacts.find((a) => a.artifactId === artifactId);
      if (!art || (art.station?.kind !== 'bookshelf' && art.station?.kind !== 'lectern')) return t('找不到书架或讲台');
      const inv = useTownStore.getState().inventory;
      const slot = inv.slots[backpackSlotIndex];
      if (!slot || slot.kind !== 'item' || !slot.relic) return t('该槽位没有媒体物品');
      const now = Date.now();
      let updated: SemanticArtifact;
      if (art.station.kind === 'lectern') {
        if (slot.itemId === 'disc_relic') return t('讲台只能放置书籍或软盘');
        if (art.station.lectern.relic) return t('讲台上已有书籍');
        updated = { ...art, lastMutatedAt: now, station: { kind: 'lectern', lectern: { relic: slot.relic } } };
      } else {
        const slots = [...art.station.bookshelf.slots];
        const idx = targetSlotIndex !== undefined && slots[targetSlotIndex] === null
          ? targetSlotIndex
          : slots.findIndex((s) => s === null);
        if (idx < 0 || idx >= BOOKSHELF_CAPACITY) return t('书架已满');
        slots[idx] = slot.relic;
        updated = { ...art, lastMutatedAt: now, station: { kind: 'bookshelf', bookshelf: { slots } } };
      }
      const removed = removeSlotFromInventory(inv, backpackSlotIndex, 1);
      if (!removed.ok) return t('取出失败');
      const home = homeChunkOf(updated);
      if (!transferWithWorld(self, removed.inventory, () => world.putArtifact(home, updated))) return artifactWriteErrorText();
      patchTown((s) => ({ artifacts: s.artifacts.map((a) => (a.artifactId === artifactId ? updated : a)) }));
      for (const link of transport.links()) {
        transport.send(link, { type: 'shelf_insert', artifactId, backpackSlotIndex, targetSlotIndex, relic: slot.relic, chunk: home });
      }
      return null;
    },
    shelfTake: (artifactId: string, sourceSlotIndex: number): string | null => {
      const verdict = validateSelfTraitAction(artifactId, 'shelf_take', { sourceSlotIndex });
      if (!verdict.ok) return describeCommandError(verdict, t('取下'));
      const art = useTownStore.getState().artifacts.find((a) => a.artifactId === artifactId);
      if (!art || (art.station?.kind !== 'bookshelf' && art.station?.kind !== 'lectern')) return t('找不到书架或讲台');
      const inv = useTownStore.getState().inventory;
      let target: MediaRelicMeta | null = null;
      let updated: SemanticArtifact;
      if (art.station.kind === 'lectern') {
        target = art.station.lectern.relic;
        if (!target) return t('讲台是空的');
        updated = { ...art, lastMutatedAt: Date.now(), station: { kind: 'lectern', lectern: emptyLectern() } };
      } else {
        const slots = [...art.station.bookshelf.slots];
        target = slots[sourceSlotIndex] ?? null;
        if (!target) return t('该槽位是空的');
        slots[sourceSlotIndex] = null;
        updated = { ...art, lastMutatedAt: Date.now(), station: { kind: 'bookshelf', bookshelf: { slots } } };
      }
      const added = addSlotToInventory(inv, {
        kind: 'item',
        itemId: itemIdForRelicForm(target.form),
        qty: 1,
        label: target.title.slice(0, 32),
        relic: target,
      });
      if (!added.ok) return t('背包已满');
      const home = homeChunkOf(updated);
      if (!transferWithWorld(self, added.inventory, () => world.putArtifact(home, updated))) return artifactWriteErrorText();
      patchTown((s) => ({ artifacts: s.artifacts.map((a) => (a.artifactId === artifactId ? updated : a)) }));
      for (const link of transport.links()) {
        transport.send(link, { type: 'shelf_take', artifactId, sourceSlotIndex, chunk: home });
      }
      return null;
    },
    startHaul,
    assistHaul,
    finishHaul,
    /** P1-22：Esc / 松手取消搬运，队长把物件放回起点，帮手退出合搬。 */
    cancelHaul: cancelHaulFn,
    rotateHaul,
    snapHaulFacing,
    nudgeHaulOffset: nudgeHaul,
    isHaulBlocked: (artifactId: string) => {
      const session = hauls.get(artifactId);
      const artifact = artifactOf(artifactId);
      if (!session || !artifact) return false;
      return checkHaulPlacementBlocked(artifact, session.x, session.z, session.rot, useTownStore.getState().artifacts);
    },
    assistOrFinishHaul: (artifactId: string) => {
      const leading = [...hauls.values()].find((h) => h.leaderId === peerId);
      if (leading) return finishHaul(leading.artifactId);
      const session = hauls.get(artifactId);
      if (session && isHaulLeaseActive(session.haulLease, Date.now())) return assistHaul(artifactId);
      return startHaul(artifactId);
    },
    damageArtifact,
    repairArtifact,
    removeArtifact: removeArtifactClean,
    hideArtifact: (artifactId: string) => {
      hideArtifactLocally(artifactId);
      syncWorldView();
      return null;
    },
    /** P1-4：撤销拆除（未提交前）时恢复本地可见。 */
    unhideArtifact: (artifactId: string) => {
      unhideArtifactLocally(artifactId);
      syncWorldView();
      return null;
    },
    getColliders: () => {
      const items = buildLiveColliders();
      return { count: items.length, items };
    },
    toggleLamp: (artifactId: string): string | null => {
      const art = artifactOf(artifactId);
      if (!art) return describeCommandError('NOT_FOUND', t('点亮'));
      const outcome = executeWorldCommand(worldCommandSnapshot(), actorCommandContext(self), {
        type: 'artifact_action', actorId: self.id, artifactId, action: 'toggle_lamp',
      });
      if (!outcome.ok) return describeCommandError(outcome, t('点亮'));
      if (outcome.applied && outcome.artifact) {
        const committed = commitActorCommandOutcome(self, art, outcome);
        if (!committed.ok) return committed.error;
        const lit = Boolean(outcome.detail?.lit);
        playLampClick(lit);
        showToast(lit ? t('已点亮路灯') : t('已熄灭路灯'));
      }
      return null;
    },
    wishAtFountain: (artifactId: string): string | null => {
      const art = artifactOf(artifactId);
      if (!art) return describeCommandError('NOT_FOUND', t('许愿'));
      const outcome = executeWorldCommand(worldCommandSnapshot(), actorCommandContext(self), {
        type: 'artifact_action', actorId: self.id, artifactId, action: 'wish_fountain',
      });
      if (!outcome.ok) return describeCommandError(outcome, t('许愿'));
      if (outcome.applied && outcome.artifact) {
        const committed = commitActorCommandOutcome(self, art, outcome);
        if (!committed.ok) return committed.error;
        playWaterChime();
        showToast(t('水波荡开，许愿已传出'));
      }
      return null;
    },
    playPiano: (artifactId: string, phrase?: string): string | null => {
      const art = artifactOf(artifactId);
      if (!art) return describeCommandError('NOT_FOUND', t('弹奏'));
      const outcome = executeWorldCommand(worldCommandSnapshot(), actorCommandContext(self), {
        type: 'artifact_action', actorId: self.id, artifactId, action: 'play_piano', ...(phrase ? { phrase } : {}),
      });
      if (!outcome.ok) return describeCommandError(outcome, t('弹奏'));
      if (outcome.applied && outcome.artifact) {
        const committed = commitActorCommandOutcome(self, art, outcome);
        if (!committed.ok) return committed.error;
        emitSound('piano', art.artifactId, art.pos ?? self.pos, PIANO_HEAR_RANGE_M, String(outcome.detail?.phrase ?? 'C4 E4 G4 C5').slice(0, 48));
      }
      return null;
    },
    archiveDesk: (artifactId: string): string | null => {
      const art = artifactOf(artifactId);
      if (!art) return describeCommandError('NOT_FOUND', t('打开档案桌'));
      const verdict = validateWorldCommand(worldCommandSnapshot(), actorCommandContext(self), {
        type: 'artifact_action', actorId: self.id, artifactId, action: 'archive_desk_open',
      });
      return verdict.ok ? null : describeCommandError(verdict, t('打开档案桌'));
    },
    haulYjsWrites: () => haulYjsWrites,
    debug: () => ({
      peerId,
      selfId: self.id,
      chunk: aoi.current(),
      openDocs: world.openChunks(),
      carried: backpack.carriedChunks(),
      heightAt,
      gramophoneStatus: () => spatialGramophone.getStatus(),
      haulYjsWrites,
      activeHauls: [...hauls.values()],
      gardenStateAt,
      formatSmallvilleObjectLine,
      syncedArtifact: (id:string) => world.allArtifacts().find(a => a.artifactId===id),
      microY: (id:string) => mountedMicroGroups.get(id)?.position.y,
      links: transport.links().map((l) => ({ peerId: l.peerId, device: l.device, chunk: l.chunk, fast: l.fast?.readyState })),
      actors: [...actors.values()].map((a) => ({ id: a.id, name: a.name, kind: a.kind, anim: a.anim, pose: a.pose, pos: { ...a.pos }, bubble: a.bubble, emote: Date.now() < a.emoteUntil ? a.emote : null, restingSince: a.restingSince, hp: a.hp, hunger: a.hunger, vitalState: a.vitalState })),
      animalsLive: liveAnimals().map((a) => ({ id: a.id, species: a.species, x: a.x, z: a.z, alive: a.alive, bornAt: a.bornAt })),
      state: useTownStore.getState(),
      actorVisuals: actorVisualSnapshot(self.id),
    }),
  };
  // P1-1: a tab that lost the body lease is a read-only observer until it re-reads storage and regains the lease.
  const readOnlyClientMethods = [
    // 只读查询
    'isHidden', 'isArbiterActor', 'nameOf', 'creditOf', 'isOwnPeer', 'summonable', 'quizCards', 'canCrawlBackToPlaza',
    'getDeviceCert', 'getChronicle', 'getColliders', 'isHaulBlocked', 'haulYjsWrites', 'mediaTransferStats', 'fetchRelicBytes', 'packMemory', 'debug',
    // 只影响本机画面、声音和模型
    'follow', 'cycleNearbyTarget', 'hideArtifact', 'unhideArtifact', 'hintSprintLock', 'unlockGramophoneAudio',
    'setEngine', 'retryEngine', 'releaseGpu',
    // 生命周期
    'tick', 'close', 'prepareLeaseReacquire', 'setSurvivalOnline',
  ] as const satisfies readonly (keyof typeof client)[];
  const isLeaseWritable = () => leaseWritable;
  const observerText = () => t('当前窗口是只读观察者，无法操作');
  guardReadOnly(client, {
    allowed: new Set(readOnlyClientMethods),
    isWritable: isLeaseWritable,
    deniedText: observerText,
    deniedResults: { stationTakeOutput: (error) => ({ error, pending: false }) },
  });
  guardReadOnly(client.exchange, {
    allowed: new Set(['claimFrom', 'onDisputes', 'onEvent', 'onServed']),
    isWritable: isLeaseWritable,
    deniedText: observerText,
  });
  const builderBlocked = ['place', 'click', 'nudge', 'writeSign', 'post', 'removeNote'] as const;
  const builderApi = client.builder as unknown as Record<string, (...args: unknown[]) => unknown>;
  for (const name of builderBlocked) {
    const original = builderApi[name];
    if (typeof original !== 'function') continue;
    builderApi[name] = (...args: unknown[]) => {
      if (leaseWritable) return original(...args);
      if (name === 'nudge') return false;
      if (name === 'click' || name === 'removeNote') return undefined;
      return t('当前窗口是只读观察者，无法操作');
    };
  }
  const masonBlocked = ['begin', 'drag', 'hold', 'end', 'flush', 'stackAt', 'publishPixelBoard', 'tag', 'placeVoxelAt'] as const;
  const masonApi = client.mason as unknown as Record<string, (...args: unknown[]) => unknown>;
  for (const name of masonBlocked) {
    const original = masonApi[name];
    if (typeof original !== 'function') continue;
    masonApi[name] = (...args: unknown[]) => {
      if (leaseWritable) return original(...args);
      return t('当前窗口是只读观察者，无法操作');
    };
  }
  liveClient = client;
  return client;
};

export type TownClient = ReturnType<typeof createTownClient>;
