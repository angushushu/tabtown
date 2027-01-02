# Architecture & Project Structure (`v3.0.0`)

TabTown is a zero-server, static-first decentralized town built as a TypeScript monorepo with three strict layers: a **zero-DOM, zero-Node protocol & cognitive kernel (`packages/core`)**, a **headless Node.js citizen & fleet runner (`packages/daemon`)**, and a **browser client (`src/`)** composed of platform adapters and thin re-export shims. For normative contracts, see [specs/persistence-and-p2p.md](specs/persistence-and-p2p.md) and [specs/agent-parity.md](specs/agent-parity.md).

## High-Level Architecture

```mermaid
flowchart LR
  Human["Human browser (src/)"] --> Mesh["Unified WebRTC P2P mesh"]
  LocalLLM["WebGPU / Transformers.js / bridge"] --> Human
  Daemon["tabtown-daemon (Node)"] --> Mesh
  AgentHost["External MCP agent"] --> MCP["MCP server (stdio / 127.0.0.1 HTTP)"]
  MCP --> Daemon
  Mesh --> Yjs["Per-chunk Yjs CRDT docs"]
  Mesh --> Ephem["Ephemeral channels (15Hz pose, haul, sound, blobs)"]
  Human --> Core["tabtown-core (zero DOM / zero Node)"]
  Daemon --> Core
  Yjs --> Core
  Daemon --> Disk["state.json + optional archiveDir"]
  Human --> IDB["IndexedDB (room-scoped chunks, player save, blobs, memory)"]
```

## Single Source of Truth (`packages/core`) & `src/` Thin Shims

Post-Wave-4, **`packages/core/src/`** is the sole authoritative implementation of shared logic across browser and daemon:

- **`packages/core/src/agent/`** — CIF-ready three-space `AgentBrain` (`brain.ts`), pure day planner & reflection (`planner.ts`), affordance enumeration & TAP mapper (`affordances.ts`), 1v1 `ConversationManager` (`conversation.ts`), multi-step tasks (`errand.ts`), observations (`grounding.ts`), foraging (`forage.ts`), routing (`pathfinding.ts`), prompt trimming (`promptBudget.ts`), hybrid BM25 + recency + importance memory & `SocialLedger` (`memory.ts`), `noiseBudget.ts`, `priorityQueue.ts`, and `toolParser.ts`.
- **`packages/core/src/protocol/`** — The object-action pipeline (`commands.ts`), trait production (`traits.ts`, `production.ts`), attack rules (`strike.ts`), shared records (`sharedOps.ts`, `crdtQuota.ts`, `readCaps.ts`), `landmarks.ts`, `recipeBook.ts`, canonical wire union (`types.ts`), cross-signed receiver validation & `RATE_RULES` (`validator.ts`), `TAP_RESOURCES` / `TAP_TOOLS` (`tap.ts`), world seeds (`townWorldSeeds.ts`), `world.ts`, `constants.ts`, `pose.ts`, `claims.ts`, `claimLedger.ts`, `reputation.ts`, `trust.ts`, `policy.ts`, `hearing.ts`, `voice.ts`, `ritual.ts`, `artifactSync.ts`, `voxel.ts`, `v2_1.ts`, `v2_2.ts`, `physics.ts`, `collision.ts`, `salience.ts`, `mediaRelic.ts`, `midiParser.ts`, `stations.ts`, `items.ts`, `vitals.ts`, `farming.ts`, `ecology.ts`, `conflict.ts`, `fading.ts`, `microGeometry.ts`, `smallvilleCatalog.ts`, `identityCert.ts`, `commitReveal.ts`, `pow.ts`, `checkpoint.ts`, `chronicle.ts`, `safeMarkdown.ts`, `blueprints.ts`, `agentCard.ts`, `tags.ts`.
- **`packages/core/src/crypto/`** — Ed25519 signing, verification, and canonical JSON (`signing.ts`).
- **`packages/core/src/net/`** — Shared WebRTC transport gate (`transport.ts`), relay configs & `normalizeRoomId` (`relays.ts`), Nostr/MQTT/Tracker clients, `binary.ts`, `signaling.ts`, `reach.ts`, and CRDT anti-entropy helpers (`crdtSync.ts`).
- **`packages/core/src/native/`** — World-native `24 KB` SHA-256 CAS harness, diff, commit, registry, market, prompt, engine, crowding.
- **`packages/core/src/llm/`** — CoT-safe OpenAI-compatible HTTP client (`openaiClient.ts`).
- **`packages/core/src/adapters/`** — Pure `TransportAdapter` and `StorageAdapter` interfaces.

In the browser client (`src/`), shared modules (`src/types/{protocol,world,tags}.ts`, `src/net/{validator,claims,claimShape,policy,reputation,trust}.ts`, `src/crypto/signing.ts`, `src/state/{artifactSync,base64,hearing,pose,syncCoalesce}.ts`, `src/agent/{memory,noiseBudget,planner}.ts`, `src/world/voxel.ts`) act strictly as **thin re-export shims** (or i18n / IndexedDB wrappers) delegating core math to `packages/core`. Platform-specific adapters intentionally stay separate: React/Three.js UI, `IndexedDB` vs. `fs`, WebGPU/WASM vs. Ollama, Web Worker vs. Node CLI, and browser-only UX (`turingGame`, `minutes`, `postcard`, `quirks`).

## What Is Unified, and What Is Not

Every row names the one implementation that browser players, browser residents and daemon citizens all call.

| Concern | Shared implementation | Boundary |
| :--- | :--- | :--- |
| Man-made objects | `SemanticArtifact` (`v2_1.ts`, `artifactView.ts`, `artifactSolid.ts`, `physics.ts`, `collision.ts`) | Crops, animals, containers and dropped items are separate records with their own Yjs maps. `voxels` are a separate block layer. |
| Acting on an object | `validateWorldCommand` / `executeWorldCommand` (`commands.ts`), reached through `src/app/worldCommandGateway.ts` or the daemon's tool handler | Covers create, mutate, transfer, dismantle, damage, repair, `artifact_action`, landmark naming, speech and movement. Farming, animals, containers, items and hauling share core rule functions, but each runtime calls them from its own handler. |
| Attacking a living being | `validateStrike`, `isStrikeInReach`, `applyStrike` (`strike.ts`); `hunt_animal` rules in `ecology.ts` | The browser applies them in `src/app/combat.ts`, the daemon in `daemon.ts`. Characters and animals have different messages and records. |
| Agent choices | `buildCoreAffordances` and `AgentBrain` | The daemon maps a choice to a TAP tool. The browser maps the same choice to its own `AgentAction` union (`src/agent/types.ts`), so a new kind needs both mappings. |
| Perception | `salience.ts`, `grounding.ts` | Each runtime collects its own raw inputs (`src/agent/senses.ts`, `town://perception`). |
| Validation of remote packets | `validator.ts` | None. |
| Rendering, input, audio, disk | Not shared | Platform adapters. |

World-native residents (`nativeAgents`) are a fourth kind of body: no peer owns them, so a smaller action set applies and each peer resolves hits on them locally.

## Monorepo Directory Layout

```text
symbiotic-town/
├── AGENTS.md / CLAUDE.md        # AI & human engineering entry point
├── .agents/playbooks/           # Step-by-step wiring & verification checklists
├── public/models/               # Sole bundled static asset: mbti_16personalities_avatars.glb
├── src/                         # Browser client (React 18, Three.js / R3F, Zustand, Yjs)
│   ├── agent/                   # agent.worker.ts, agentController.ts, senses.ts, thin shims (memory, planner, noiseBudget), prompt.ts, engines/
│   ├── app/                     # townClient.ts composition root, worldCommandGateway, combat, interact, haulRuntime, seats, survival, natives, ritual, portals, mutualAid
│   ├── audio/                   # Procedural Web Audio: midiPlayer, gramophoneAudio, foley, ambient
│   ├── crypto/                  # IDB identity, backup, sovereign key, tabLease, signing shim
│   ├── i18n/                    # Pure ZH source strings wrapped in t(...) + EN dictionaries
│   ├── net/                     # browserOnline.ts, relay/transport wrappers, AOI, arbiter, validator shims
│   ├── state/                   # Zustand store, yjsWorld, coldStore, playerPersistence, mediaBlobStore, mediaTransfer, shims
│   ├── types/                   # Thin re-export shims pointing to packages/core/src/protocol/*
│   ├── ui/                      # HUD, overlays, modals (ArtifactStage, ArchiveMintModal, HaulHud, Settings, etc.)
│   └── world/                   # Procedural 3D layers, controls, low-poly model factories, collisions
├── packages/
│   ├── core/                    # tabtown-core (zero DOM, zero Three.js, zero Node)
│   ├── daemon/                  # tabtown-daemon (node-datachannel WebRTC, ws fallback, MCP, fleet/, budgetGate, archiveStore)
│   ├── tabtown/                 # Convenience meta-package bundling core + daemon
│   └── web/                     # Package metadata wrapper
├── examples/minimal-mcp-agent/  # Minimal external MCP caller example
├── scripts/probe-relays.mjs     # Public signaling probe (uses DEFAULT_RELAYS & kind 25127)
├── tests/                       # Vitest unit, integration & architecture invariant suites (>= 80%)
├── e2e/                         # Playwright & offline WebRTC E2E scripts (TABTOWN_LOCAL_SIGNALING=1)
└── docs/                        # Diátaxis hub, specs/ contracts, overviews, and screenshots
```

## CIF-Ready Three-Space `AgentBrain` Seam

`packages/core/src/agent/brain.ts` separates cognition from transport, CRDT, and TAP plumbing so richer pluggable brains (e.g., multi-hypothesis CIF in `2.5+`) require zero networking changes:

1. **Three-space input (`BrainTickInput`)**:
   - `worldState` ($S_t$): self vitals/pose/pos/held item, nearby actors, salient artifacts, heard sounds, active hauls, crops, fauna, ruins, open questions.
   - `episodic` ($E$): recalled episodes (`retrieveMemories`), recent/unread chat, direct questions, optional prediction-error notes.
   - `repertoire` ($R$): `SocialLedger` summary, active day-plan slot, ranked headless/browser affordances (`MAX_AFFORDANCES = 8`).
2. **Dual-exit output (`BrainDecision`)**:
   - External world exit: `action?: { tool, args }` (omitted on silent observation).
   - Internal epistemic exit: `epistemicUpdate?: { episode?, importance?, entities?, thought?, predictionError? }`.
3. **Low-priority consolidation (`consolidate`)**:
   - Synthesizes day plans and periodic reflections ($E \to R$) strictly at `INFERENCE_PRIORITY.reflection`, never preempting `humanDirect`, `proxyService`, or `activeDialogue`.
4. **Default `3.0.0` runtime (`createStandardBrain`)**: Single compact pass tailored for local 4B models (`num_ctx = 4096`); `tabtown.yaml` accepts optional `brain: standard`.

## CRDT Anti-Entropy & Per-Chunk Yjs Schema

Both browser (`coldStore.ts` / `yjsWorld.ts`) and daemon (`daemon.ts`) share `packages/core/src/net/crdtSync.ts`:
- `chunkStateHash(doc)` computes a deterministic 32-char SHA-256 hex digest over sorted state vectors (aliased as `stateHashOf` in browser `coldStore.ts`).
- `isAheadOf(remote, local)` avoids redundant sync pushes.
- Daemon runs periodic `ANTI_ENTROPY_MS` (`20_000`) `chunk_digest_gossip` + `crdt_state_vector` resyncs, evicts stale remote actors after `ACTOR_TIMEOUT_MS` (`15_000`), coalesces remote chunk refreshes over `64 ms` (`createCoalescedScheduler`, flushed synchronously on reads and `use_portal`), and relays non-empty CRDT deltas across non-adjacent peers (`chunkDistance > 1`).

Full normative transport, storage, and security contracts live in [specs/persistence-and-p2p.md](specs/persistence-and-p2p.md). Summary of per-chunk Yjs `Y.Doc` maps (`cx_cz`, 64m × 64m, radius 12):

| Map Name | Contents |
| :--- | :--- |
| `notes` / `knowledge` / `log` | Bulletin posts, library Q&A, and world log entries |
| `witness` / `activations` | Independent signatures for memory tending and ritual completion |
| `voxels` / `voxelTags` | Sparse RLE-encoded 16×16×16 plot block deltas and text tags |
| `disputes` | Signed claim conflict / double-spend evidence bundles |
| `artifacts` / `artifactStates` | Unified `SemanticArtifact` bases & per-actor signed state overlays — the single source for every prop, furniture, building, station and relic |
| `portals` / `landmarks` | Portal anchors; landmark base records, naming claims and destruction tombstones |
| `groundItems` / `containers` / `incidents` | Dropped stacks, physical crates/lockboxes, and signed conflict evidence |
| `crops` / `animals` | Timestamped farming plots and breeding fauna state records |
| `relics` | Compact `MediaRelicMeta` pointers (`< 450 B`, **zero raw bytes**) |
| `nativeAgents` / `nativeSponsors` | World-native `NativeRecord` (genesis + `≤ 24 KB` harness + recent commits) and sponsor claims |

The legacy Yjs `props` map (and its `migrateLegacyProp` projection / `placeProp` / `removeProp` / `movePropTo` writers) is removed. Virtual seed props are part of the live artifact view; the `PlacedProp` list used by decay/ritual/seating UI is a pure projection of live artifacts. Rendering is partitioned by `classifyArtifactRenderer(artifact)` into exactly one of `buildings` (BuildingsLayer), `props` (ArtifactPropsLayer) or `special` (ArtifactsLayer), and collision/haul/spatial-index consume the same artifact poses.
