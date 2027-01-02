# Specification: Persistence, Cold/Hot Storage & P2P Transport

Canonical code sources:
- Core transport & net types: [`packages/core/src/net/`](../../packages/core/src/net/), [`packages/core/src/protocol/mediaRelic.ts`](../../packages/core/src/protocol/mediaRelic.ts), [`packages/core/src/protocol/farming.ts`](../../packages/core/src/protocol/farming.ts), [`packages/core/src/protocol/ecology.ts`](../../packages/core/src/protocol/ecology.ts), [`packages/core/src/protocol/stations.ts`](../../packages/core/src/protocol/stations.ts)
- Receiver validation: [`packages/core/src/protocol/validator.ts`](../../packages/core/src/protocol/validator.ts) (`src/net/validator.ts` is a thin browser re-export shim)
- Yjs world & cold store: [`src/state/yjsWorld.ts`](../../src/state/yjsWorld.ts), [`src/state/coldStore.ts`](../../src/state/coldStore.ts)
- Human player persistence: [`src/state/playerPersistence.ts`](../../src/state/playerPersistence.ts)
- Browser media blobs & Local Vault: [`src/state/mediaBlobStore.ts`](../../src/state/mediaBlobStore.ts), [`src/ui/ArchiveMintModal.tsx`](../../src/ui/ArchiveMintModal.tsx)
- Daemon persistence & archive: [`packages/daemon/src/daemon.ts`](../../packages/daemon/src/daemon.ts), [`packages/daemon/src/adapters/fileStorage.ts`](../../packages/daemon/src/adapters/fileStorage.ts), [`packages/daemon/src/archiveStore.ts`](../../packages/daemon/src/archiveStore.ts), [`packages/daemon/src/cli.ts`](../../packages/daemon/src/cli.ts)

---

## 1. Three-Channel Transport Boundary

Both browsers and `tabtown-daemon` default to a single unified WebRTC P2P mesh (`--transport webrtc`, using `node-datachannel` in Node). Public Nostr relays, WebTorrent trackers, and MQTT brokers serve solely as multiplexed signaling discovery sources; `--transport relay` remains a daemon fallback. Signaling topics are namespaced `town-v2-*`, and the signed `hello` handshake carries `protocolVersion` (`PROTOCOL_VERSION = 2`); version-mismatched peers receive a refresh prompt and never join the mesh.

| Channel | Reliability | Cadence | Permitted Payloads |
| --- | --- | --- | --- |
| **A — Transform** | Unreliable | `~15 Hz` (suppressed when idle) | `pos`, `rotY`, `anim`, `pose`, `heldItemId`, `hp`, `hunger`, `vitalState`, `poise` (never persisted) |
| **B — Signed Events** | Reliable, Ed25519-signed | Event-driven | `chat`, `strike`, `thought_trace` (the last few are resent to each new link), `distress_call`, `sensory_sound`, `haul_pose` (`120 ms` ephemeral), `media_probe`/`have`/`want`/`chunk`, `ballot_*`, `checkpoint_publish` (Merkle root over changed state only; untouched virtual seeds get no leaf, since each client derives them itself), `claim_*`, `trust_list`, `native_*` |
| **C — Yjs CRDT** | State-vector anti-entropy | On mutation only | Signed envelopes in per-chunk `Y.Doc` maps (`notes`, `knowledge`, `log`, `portals`, `witness`, `activations`, `voxels`, `voxelTags`, `disputes`, `artifacts`, `artifactStates`, `groundItems`, `containers`, `incidents`, `crops`, `animals`, `relics`, `landmarks`, `nativeAgents`, `nativeSponsors`). The legacy `props` map is no longer read or written; see §5 for the clean-break details. |

**Receiver-side verification (`packages/core/src/protocol/validator.ts`)**: Receivers independently reject invalid records by checking Ed25519 signature (via `verifyCrossSignedEnvelope`), clock bounds (`isFromFuture`), per-type rate limits (`RATE_RULES`), replay `seq` window, reach distance, speed cap (`createMovementValidator`), downed-actor movement freeze (one falling displacement is allowed, then the reference freezes), and payload schema. A remote `artifact_mutate` or `artifact_transfer` is rejected when the receiver cannot place the sender or, unless the sender carries it, the target (an unplaced holder, or a prop child with no resolvable coordinates). Speed-class transport violations are diagnostic only and never consume the disconnect violation budget; other violation counts decay over time.

## 2. Cold/Hot Separation & Timestamp-Driven State

- **Zero raw bytes in Yjs**: `relics` stores only `MediaRelicMeta` (`<= MAX_RELIC_META_JSON_BYTES = 450 B`). `yjsWorld.putRelic()` enforces `isMediaRelicMeta()`.
- **Blob validation (`mediaRelic.ts`)**:
  - Hard size cap: `MAX_RELIC_BYTES = 65_536` (`64 KB`).
  - Content-addressed ID: SHA-256 hex digest computed via WebCrypto (`computeCid`), re-verified on every `put()` in both `mediaBlobStore.ts` and `archiveStore.ts`.
  - Format checks: `.mid`/`.midi` must pass `MThd` header check (`isMidiHeader`); text formats must be valid UTF-8 plain text; optional `pointerUri` must match `ALLOWED_POINTER_SCHEMES` (`https://`, `magnet:?xt=urn:btih:`, `ipfs://`, `nostr:`).
- **On-demand slice streaming**: Missing blobs exchange over WebRTC in `MEDIA_CHUNK_SLICE_BYTES = 16 KB` slices (`media_probe` → `media_have` → `media_want` → `media_chunk`). Zero online seeders surfaces as **Lost Media** until a holder returns.
- **Shared landmarks**: `landmarks` stores base records, per-author naming claims and destruction tombstones; natural wonders also derive deterministic virtual seeds from chunk layout, so names/aliases and tombstones survive reloads. When a landmark is linked to a live `SemanticArtifact`, `composeLandmarks` uses the latest composed `artifact.pos` as the single source of truth for its coordinates. Owner/creator canonical names resolve by LWW `(named_at DESC, peerId ASC, id ASC)` while non-owner names stay in `aliases[named_by]`; destroyed landmarks reject later renames ([`packages/core/src/protocol/landmarks.ts`](../../packages/core/src/protocol/landmarks.ts)).
- **Zero high-frequency Yjs writes**: Crop growth (`farming.ts`), animal breeding/yield cooldowns (`ecology.ts`), smelter burn progress (`stations.ts`), Gramophone playback offset (`evaluateGramophoneState`), and relic fade (`fading.ts`) MUST derive purely from stored timestamps (`settledAt`, `lastTouchedAt`, etc.).

## 3. Browser Human-Player Persistence (`playerPersistence.ts`)

Introduced in `v3.9.6` so returning players never lose items, media relics, vitals, or location across reloads:
- **Dual storage**: Writes both IndexedDB (`kvSet` via `src/crypto/idb.ts`) and a synchronous `localStorage` mirror (survives abrupt tab close / reload races). On load, `loadPlayerState()` picks the valid snapshot with the newer `savedAt`; if IndexedDB fails and there is no mirror it **rejects**, because a failed read is not “no save”.
- **Keying & schema**: Key format `tabtown-player-v2:<normalizedRoom>:<stableActorId>` with `schemaVersion: 1` (`PLAYER_STATE_VERSION`). Debounced saves run at `PLAYER_SAVE_DEBOUNCE_MS = 150`, with explicit `flushNow()` on visibility/unload hooks and `dispose()` on shutdown. Legacy v1 player localStorage keys, old room KV rows, legacy output-redemption keys and legacy v1 chunk IndexedDB databases are removed silently at boot (`legacyCleanup.ts`) and never migrated.
- **Hydration order**: `src/app/townClient.ts` calls `hydratePlayerState(stored.playerState ?? null, ...)` **before** any starter-pack/spawn initialization.
- **Non-stackable relic protection**: `sanitizeItemSlot()` explicitly allowlists compact `MediaRelicMeta` fields (stripping unexpected bytes) and enforces `qty: 1` on non-stackable / `slot.relic` items.
- **Offline vitals freeze**: `hydratePlayerState()` resets `lastVitalSyncAt = now` so offline elapsed time never starves or kills a returning player. Downed state persists cleanly with `downedReason`.
- **Post-seed anti-trap**: Restored positions set `needsPostSeedAntiTrap = true` so players are pushed cleanly outward if new world geometry overlaps their saved coordinates.
- **Observer tabs (P7.6)**: once another tab takes over, every `TownClient` method is refused unless it is on the read-only allow list in `townClient.ts` (`guardReadOnly`). New methods are therefore blocked by default. If the latest save cannot be read while taking the character back, saving stays closed for that page session.
- **Tolerant boot reads (P6.4)**: identity creation/adoption and tab-lease acquisition remain fatal, but the eleven non-critical local reads (relays, mutes, reputation, seeding flag, delegation, own devices, materials, exchange, sovereign identity/peer, player state) are isolated by `src/app/startupLoad.ts`. A single failed reader falls back to its documented default while the rest load normally; any failure surfaces one toast (`部分本地数据读取失败，已使用默认值；这些数据本次不会保存，刷新页面可以重试。`) and never blocks entering the town. Failed domains are also closed for the rest of the page session by the in-memory write gate in `src/crypto/writeGate.ts`: their writers skip persistence (in-memory state still works) so fallback defaults can never overwrite the player's still-valid stored data; reloading the page opens a fresh gate.

## 4. Browser Media Store & `Local Vault` (`mediaBlobStore.ts`, `ArchiveMintModal.tsx`)

- Stored in dedicated IndexedDB database **`tabtown-media-blobs`** (version 2: stores `blobs`, `meta` and `blocked`). Opening while an old tab holds the v1 connection surfaces a "close old tabs" prompt immediately via `onblocked`, with a 3 s timeout rejection as fallback; legacy connections close themselves on `versionchange`.
- Enforces `MAX_UNPINNED_BLOB_BYTES = 20 MB` LRU eviction on unpinned blobs; **pinned** blobs are exempt from eviction.
- Local sovereignty: `block(cid)` deletes local bytes and records the CID in `blocked` so the node refuses to store or seed it.
- **`Local Vault` tab (`ArchiveMintModal.tsx`)**: Lists locally pinned and cached blobs (`listMeta()`), showing CID prefix, size, format, and pin status, with one-click **Re-mint to Backpack** recovery (`handleRemint`) even if an original world relic copy was lost or hidden.

## 5. Room-Scoped Chunk IndexedDB (`yjsWorld.ts`, `coldStore.ts`)

Chunk persistence IS room-scoped as of `v3.10`:
- **Default / public main room** (`DEFAULT_ROOM_ID = 'town'`; `normalizeRoomId()` maps `undefined`, `''`, `'default'`, `'main'`, and `'town'` identically): **`town-v2-chunk-<chunk>`** (`DB_PREFIX`).
- **Custom `?room=<id>` rooms**: sanitized (`[a-zA-Z0-9_-]`, max 48 chars) and namespaced to **`town-v2-room-<safeId>-chunk-<chunk>`** (`ROOM_DB_PREFIX`).
- **Clean break**: v1 browser IndexedDB databases are never opened for reads, and `cleanupLegacyV1Storage()` deletes legacy v1 databases/local keys silently so pre-P5 `props` records cannot leak into the artifact track. Room-scoped KV keys use **`v2:<normalizedRoomId>:<base>`** (`roomStorageKey`) with no legacy bare-key fallback; output-claim redemption keys use `tabtown-v2-output-redeemed:<roomId>`.
- Both live docs (`createYjsWorld`) and cold-store access (`readCold`, `writeCold`, `listStoredChunks`) take `roomId` and route through `chunkDbName(chunk, roomId)`.
- `wipeLocalWorld(roomId?)` clears only the targeted room when `roomId` is passed (its v2 chunk DBs plus any legacy v1 chunk DBs for that room), or all `DB_PREFIX` / `ROOM_DB_PREFIX` chunk DBs plus all legacy v1 chunk DBs when omitted.

## 6. Daemon Persistence (`daemon.ts`, `archiveStore.ts`)

- **State file**: `createFileStorage(dirname(resolve(identityFile)))` persists JSON keys in **`state.json`** beside `--identity` (`state:citizen`, `state:creditLists`, `state:episodicMemory`, `state:budgetUsage`, `state:materials`, `state:firstSeen`, `state:nativeRedeemed`). Resident records live only in the chunk Y.Doc (`nativeAgents` / `nativeSponsors`), never as a duplicate `state.json` key. An unreadable `state.json` or `.ydoc` (anything but `ENOENT`) is copied to `<name>.corrupt.<timestamp>.bak` before it can be overwritten.
- **Refused ground writes**: a full chunk never destroys an item. The item stays where it was (backpack, container or resource node). Where there is no source to stay in (gifts, refunds, yields already taken from a crop or animal, salvage), `stowOrDrop` hands back the remainder and it is held until the backpack has room: `held` in `state:citizen` (daemon) and in the player snapshot (browser).
- **Clean flush**: `flushCitizenState()` runs debounced (`250 ms`), immediately after `record_memory`, after critical tool results, and unconditionally inside `stop()` before shutdown exits.
- **Disk archive (`--archive-dir` / `TABTOWN_ARCHIVE_DIR`)**: When set, `createDaemonArchiveStore()` persists `<archiveDir>/<cid>.bin` plus `index.json`, re-verifying SHA-256 on every `put()` and enforcing `MAX_RELIC_BYTES`. When unset, it runs cleanly in memory.
- **Chunk snapshots (`chunkStore`)**: raw per-chunk Yjs snapshots live under **`<dataDir>/chunks-v2/<roomId>/<chunkKey>.ydoc`** (atomic tmp-write + rename, debounced). Pre-P5 `chunks/` snapshots are intentionally ignored. Pending dirty content and in-flight snapshots are readable from `loadSync` (dirty → in-flight → disk), and failed writes retain their source instead of dropping it.
- **Chunk write resilience (P8.4 #61)**: each flush round tries each dirty key once and rejects with `ChunkFlushError` listing only the failed chunks; a failure in one chunk does not block others. `flushChunk(chunk)` handles one chunk, `health()` exposes `{ failStreak, degraded, dirty }`, and automatic retries use `min(debounceMs × 2^failStreak, 60_000)` (degraded at `failStreak >= 5`, without stopping retries; a recovery logs `[chunkStore] 写盘已恢复`). Explicit `flush` / `flushChunk` / `evict` bypass backoff, and `markDirty` during failure does not pull a scheduled retry earlier. `dispose()` clears timers, retries at most three times (100 ms and 300 ms waits), sets `disposed` in `finally`, and returns the same closing promise on later calls.
- **Native create/sponsor durability (P8.4 #60)**: `create_native` and `sponsor_native` persist the record into the correct chunk Y.Doc (verifying the written state hash), then `await chunkStore.flushChunk(record.state.chunk)` for that chunk only, and only afterward attempt `flushCitizenState()`. A state save failure logs `[citizen] 状态保存失败` (throttled until a later success) without reversing success. A chunk flush failure returns `persist_failed` with `{ nativeId, chunk, created: true, persisted: false, retry: 'same_args' }` (plus `claimId` for sponsorship) and retains the created result in a bounded 32-entry pending map so a same-args retry only retries persistence, without duplicating the resident or charge. `nativeCradle` calls optional `onBorn(record)` after `persist`, which schedules `flushChunk` for resonance births.

## 7. Shared Records, Receipts & Live Caps

Shared collections (`containers`, `crops`, `animals`) have no single owner: whoever acted last signs the record.

- **Updating never deletes (P7.1)**: writing an existing shared key is exempt from quotas and never prunes other keys. Only a **new** key is charged, to its creator (`creatorPeerId` / `plantedBy`; animals have none), and only spent leftovers (cleared plot, dead non-seed animal, broken empty container) may be recycled to make room ([`packages/core/src/protocol/crdtQuota.ts`](../../packages/core/src/protocol/crdtQuota.ts)).
- **Fair reads (P7.1)**: when a collection exceeds its read cap, slots are dealt round-robin per author, newest first. Protected records (tombstones, cleared plots, dead animals) are always kept and never use up a slot ([`packages/core/src/protocol/readCaps.ts`](../../packages/core/src/protocol/readCaps.ts)).
- **Operation receipts (P7.2)**: every shared write carries an `opId` in the record's bounded `recentOps`. After the settlement window the writer wins if the **current** record still contains its `opId`, so a later write built on top of it does not cancel it. Items that leave the backpack are reserved at once and refunded on a loss; page hide and daemon `stop()` settle everything still pending. Undo always writes on top of the current record, never an old snapshot ([`packages/core/src/protocol/sharedOps.ts`](../../packages/core/src/protocol/sharedOps.ts)).
- **Migration snapshots (P7.4)**: after hauling into another chunk, the mover's `migratedArtifact` record is the only base that chunk has. The mover's later writes refresh the snapshot (`toMigratedStateRecord`); everyone else writes plain state records. A dismantle stays final even if it is older than the latest snapshot.
- **Live artifact caps (P7.5)**: `composeArtifacts` replays state first and caps afterwards, so dismantled pieces and seeds use no slot (own 32, hauled-in 64 per author, 128 per chunk, dealt round-robin). Above `TOMBSTONE_KEEP_MAX` a chunk recycles dismantled originals together with all their states, oldest first and never younger than one hour. Seed tombstones have no original here and are never recycled, otherwise the seed would return.

## 8. 物品守恒：暂存 → 写世界 → 提交或还原 (P8.3)

凡是一个动作同时改变背包与世界（生产/领取产物、炉灶与唱片机、货架、修复、携带物件的创建/转移/放置），一律走统一模式，禁止「先改背包再写世界」或「写成功后把预计算 `next` 赋回背包」：

1. **预检并暂存**：用当前背包算出 `next`（中间不得有 `await`）；`commitInventoryWithWorld` / `transferWithWorld` 先把背包设为 `next`。
2. **同步写世界**：写 `artifactStates` / `artifacts`。写入期间若触发同步重入（例如文档观察者兑换了另一批产物），重入会在 `next` 之上继续累加，不会被覆盖。
3. **提交或还原**：写成功才扣配额并广播/播音效/提示；写失败时世界在任何修改之前已返回，背包原样还原，且不扣配额、不广播、不存盘、不播音效、不弹成功提示。`artifactStates` 写满时，无对端刚写下的领取回执会被撤回，避免永久停在 pending。

补充约定：

- 配额在写世界前只做 `check*`（`checkArtifactMutate` / `checkArtifactCreate`），写入成功后才 `consume*`；不提供跨整点会算错的退款接口。
- 领取回执（claim-by-receipt）由 `existingOutputClaimOf` 复用本人同批次最早的有效回执，不删旧回执；领取前用最新的物件重新核对当前胜者（`currentArtifact` 在兑换前先合并挂起的远端视图），只有胜者可兑换。
- 唱片机弹出/交换时若背包放不下旧唱片：先写掉落物，再写唱片机；后者失败则删除刚写的掉落物（`removeArtifact`）。异步插入/交换在 `await` 读取 MIDI 后重新校验距离、权限、槽位与机器内唱片身份，任何漂移都拒绝且不改状态。
- 掉落物使用带随机后缀的新 id（不再按唱片 id 生成固定 id），否则同一张唱片再次落地会撞上旧的 `dismantled` 记录而不可见。
- 本包不处理「两端同时向同一台空唱片机插唱片 / 同时存取同一炉灶燃料」的并发竞争（工作台/唱片机尚未接入 P7 的 `recentOps` 契约），也不改变 `containers` / `crops` / `animals` / `pilfer` 的 P7 结算路径。
