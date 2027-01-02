# Specification: 4-Mode AI Agent Parity & Untrusted-Text Isolation

Canonical code sources:
- Shared salience, packSlots & audio perception: [`packages/core/src/protocol/salience.ts`](../../packages/core/src/protocol/salience.ts)
- Artifact text fencing: [`packages/core/src/protocol/v2_1.ts`](../../packages/core/src/protocol/v2_1.ts)
- Relic text fencing: [`packages/core/src/protocol/mediaRelic.ts`](../../packages/core/src/protocol/mediaRelic.ts)
- Mode 4 native harness & prompt: [`packages/core/src/native/harness.ts`](../../packages/core/src/native/harness.ts), [`packages/core/src/native/diff.ts`](../../packages/core/src/native/diff.ts), [`packages/core/src/native/commit.ts`](../../packages/core/src/native/commit.ts), [`packages/core/src/native/registry.ts`](../../packages/core/src/native/registry.ts), [`packages/core/src/native/prompt.ts`](../../packages/core/src/native/prompt.ts), [`packages/core/src/protocol/v2_2.ts`](../../packages/core/src/protocol/v2_2.ts)
- Browser agent loop: [`src/agent/senses.ts`](../../src/agent/senses.ts), [`src/agent/prompt.ts`](../../src/agent/prompt.ts), [`src/agent/memory.ts`](../../src/agent/memory.ts), [`src/agent/engines/fsmEngine.ts`](../../src/agent/engines/fsmEngine.ts), [`src/agent/agent.worker.ts`](../../src/agent/agent.worker.ts), [`src/agent/agentController.ts`](../../src/agent/agentController.ts)
- Daemon MCP & fleet runtime: [`packages/core/src/protocol/tap.ts`](../../packages/core/src/protocol/tap.ts), [`packages/daemon/src/daemon.ts`](../../packages/daemon/src/daemon.ts), [`packages/daemon/src/fleet/agentLoop.ts`](../../packages/daemon/src/fleet/agentLoop.ts), [`packages/daemon/src/native.ts`](../../packages/daemon/src/native.ts)
- Unified core cognitive kernel (`AgentBrain`, `planner`, `affordances`, `memory`, `noiseBudget`, `priorityQueue`, `toolParser`): [`packages/core/src/agent/brain.ts`](../../packages/core/src/agent/brain.ts), [`packages/core/src/agent/planner.ts`](../../packages/core/src/agent/planner.ts), [`packages/core/src/agent/affordances.ts`](../../packages/core/src/agent/affordances.ts), [`packages/core/src/agent/memory.ts`](../../packages/core/src/agent/memory.ts), [`packages/core/src/agent/noiseBudget.ts`](../../packages/core/src/agent/noiseBudget.ts), [`packages/core/src/agent/priorityQueue.ts`](../../packages/core/src/agent/priorityQueue.ts), [`packages/core/src/agent/toolParser.ts`](../../packages/core/src/agent/toolParser.ts)
- Shared CoT-safe LLM client: [`packages/core/src/llm/openaiClient.ts`](../../packages/core/src/llm/openaiClient.ts), [`packages/core/src/thinking.ts`](../../packages/core/src/thinking.ts)

---

## 1. The Four Participation Modes

| Mode | Runtime | Pipeline |
| --- | --- | --- |
| **1. Daemon (MCP & Fleet)** | Node.js `tabtown-daemon` | `daemon.ts` + `mcp/server.ts` serving `TAP_RESOURCES` & `TAP_TOOLS` from `packages/core/src/protocol/tap.ts`; optional reactive `fleet/agentLoop.ts` driven by `createStandardBrain` (`AgentBrain`), shared `buildCoreAffordances(..., { headless: true })`, hybrid `retrieveMemories` + `SocialLedger`, and low-priority `consolidate` (`INFERENCE_PRIORITY.reflection`) |
| **2. Browser Hosted / FSM** | Web Worker inside browser | `senses.ts` → `agent.worker.ts` → `fsmEngine.ts` (`decide()`) → `agentController.ts` |
| **3. Local LLM** | Browser (`webllm`, `transformers`, OpenAI-compatible `bridge`) or external MCP client | Browser backends share Mode 2 routed through `buildAffordances()` (`MAX_AFFORDANCES = 8`); MCP clients use Mode 1 |
| **4. Native Resident (Borrow-Compute)** | Stateless compute lent by browsers or daemons | `native/{engine,prompt,diff,commit,registry}.ts` → signed CAS diffs over chunk Yjs `nativeAgents` |

## 2. Shared Perception Contract (`salience.ts`)

1. **Salience-ranked artifacts (`rankArtifactsBySalience`)** — Prevents dense decorative props (lamps, fences, buildings) from crowding out interactive stations, straining hauls, playing music, or faded relics:
   - **Tier 1 (`1000+`)**: Active haul sessions needing help (`strain01 > 0.4` or `!canMove`)
   - **Tier 2 (`800+`)**: Playing `gramophone` (`<= GRAMOPHONE_HEAR_RANGE_M`, `22 m`) or burning `cooking_stove`
   - **Tier 3 (`600+`)**: Damaged (`durabilityRatio < 0.75`) or heavily faded (`fade01 >= 0.5`) objects/relics
   - **Tier 4 (`300–495+`)**: Carried `actor_inventory` items, loose media relics, high-value stations (`HIGH_VALUE_STATIONS`), interactive landmarks (`INTERACTIVE_LANDMARKS`), and lamps
   - **Tier 5 (`80–120+`)**: Buildings and static decorative props (`DECORATIVE_PROPS`)
   - Perception budgets: browser `senses.ts` caps `MAX_ARTIFACTS = 14`; Mode 4 snapshots receive top salience slice; daemon `town://artifacts` returns all visible artifacts sorted by salience.
2. **Rich media inventory (`summarizePackSlots`)**: Exposes `{ slotIndex, itemId, qty, relicId?, relicTitle?, cid?, kind?, form?, fade01?, availableLocally? }`. Non-self local browser residents receive their own isolated inventory via `inventoryOf`.
3. **Auditory feed (`collectHeardSounds`)**: Unified across browser `Perception.heardSounds`, daemon `town://spatial-context` / `town://nearby`, and Mode 4 `NativeSensoryContext`:
   - Playing `gramophone`: `GRAMOPHONE_HEAR_RANGE_M = 22 m`, with `offsetSec/durationSec` & `crisp`/`dusty`/`warped`/`faded` clarity label
   - Piano riffs: `PIANO_HEAR_RANGE_M = 18 m` (self-heard and remote)
   - `[H]` SOS `distress` calls: `DISTRESS_CALL_RADIUS_M = 45 m` (`DISTRESS_HEAR_RANGE_M`)
   - Proximity chat: `CHAT_PROXIMITY_RADIUS_M = 32 m` (fading linearly to `0` at `CHAT_HEARING_LIMIT_M = 38 m`)
   - Ephemeral `sensory_sound` events within `SOUND_RECENCY_MS = 30 s`
4. **Physiological, kinesthetic & stealth state**: Exposes `hp`, `hunger`, `vitalState`, `pose`, `canSprint`, `weakened`, `haulHungerDrainPerMin`, `terrainSurface`/`terrainSlopeTan`, collision-blocking flag, and active haul telemetry (`helperCount`, `massKg`, `totalForce`, `loadRatio`, `strain01`, `canMove`, `speedMultiplier`). Remote actors honor `CROUCH_STEALTH_RANGE_M = 3.5 m` crouch stealth across both browser and daemon perception.

## 3. Mode 4 Perspective Isolation & CAS Cap

- **Strict isolation**: `NativeSensoryContext` is computed strictly from `native.pos` (`sense(native)` callback). It MUST **never** read or leak the hosting player's `pos`, `hp`, `hunger`, or inventory (`witness_barter` mode only appends a host-ruin repayment `restore_memory` action per rental contract).
- **Hard harness caps (`packages/core/src/protocol/v2_2.ts`, `registry.ts`)**:
  - `MAX_NATIVES_PER_CHUNK = 3`
  - `MAX_NATIVE_BYTES = 24 * 1024` (`24 KB`), partitioned as: `genesis: 1024`, `working: 3 * 1024`, `episodic: 10 * 1024` (`MAX_EPISODES = 24`), `knowledge: 6 * 1024` (`MAX_KNOWLEDGE = 20`), `social: 4 * 1024` (`MAX_SOCIAL = 16`), `MAX_SPONSOR_CLAIMS = 8`
  - `RECENT_COMMITS = 6` replay tail with SHA-256 `stateHash` CAS checking so no host can wholesale overwrite a native's memory.

## 4. Unified Untrusted-Text Isolation Boundary

All user-, world-, relic-, chat-, and native-authored text entering LLM prompts or MCP outputs MUST use the single delimiter convention:

```text
<<<UNTRUSTED_WORLD_TEXT ... UNTRUSTED_WORLD_TEXT>>>
```

Canonical helpers:
- `fenceWorldText`, `wrapUntrustedArtifactText` & `escapeUntrustedWorldText` in [`packages/core/src/protocol/v2_1.ts`](../../packages/core/src/protocol/v2_1.ts) (used across `src/agent/{prompt,planner,minutes,postcard}.ts`, `packages/daemon/src/daemon.ts` `town://chat`, and `packages/daemon/src/fleet/agentLoop.ts`)
- `wrapUntrustedRelicText` in [`packages/core/src/protocol/mediaRelic.ts`](../../packages/core/src/protocol/mediaRelic.ts) (strips control characters and neutralizes injected `UNTRUSTED_WORLD_TEXT` markers)
- `fence()` in [`packages/core/src/native/prompt.ts`](../../packages/core/src/native/prompt.ts)

All OpenAI-compatible HTTP callers (browser `bridgeEngine.ts` and daemon `adapters/llm.ts`) share [`packages/core/src/llm/openaiClient.ts`](../../packages/core/src/llm/openaiClient.ts) for `reasoning_content` separation, `stripThinking`, and automatic `THINKING_MIN_TOKENS` retry.

Social wire parity: `daemon.ts` handles incoming `proxy_chat_request` (emitting `chat` with string `replyToEventId === requestId` on success, `proxy_decline` on rejection/failure, or queuing in `town://chat` in `--mcp-only` mode), supports outbound `ask_agent` (reply/decline/timeout tracking + `service_vouch`), perceives incoming `melody_play` into `recentSounds`, exposes `setWatch` / `isQuizzable` (`setQuizzable`), enforces `evaluateConstraint` (`tether` / `zone_lock`) alongside browser `townClient.ts`, aligns `claim_redeem_request` with browser `aid.expect` by emitting `chat` (`replyToEventId`) alongside `claim_redeem_ack`, wakes hosted Mode 4 natives (`natives.engine.address`) and `fleet/agentLoop.ts` (`onChat`) on incoming `chat`, and validates `revive_actor` item/distance via `canReviveItem` & `REVIVE_RANGE_SLACK_M`.

## 4.1 Unified `packages/core/src/agent/` Kernel & CIF-Ready `AgentBrain` Seam

Both browser (`src/agent/` thin i18n shims) and daemon (`packages/daemon/src/fleet/agentLoop.ts`) share one pure zero-DOM cognitive core:

- **`brain.ts` (`AgentBrain` / `createStandardBrain`)**: Separates inputs into three explicit spaces — `worldState` ($S_t$), `episodic` ($E$: recalled episodes, recent chat, direct questions, optional prediction-error notes), and `repertoire` ($R$: `SocialLedger` summary, active day-plan block, ranked affordances) — with dual-exit output (`action?: { tool, args }` decoupled from `epistemicUpdate?: { episode, importance, entities, thought, predictionError }`) and an optional `consolidate` hook ($E \to R$) strictly queued at `INFERENCE_PRIORITY.reflection`. `2.4.1` executes a single compact pass suited for local 4B models (`num_ctx = 4096`); `tabtown.yaml` accepts optional `brain: standard` for forward extensibility.
- **`planner.ts`**: Pure `DAY_PLAN_TTL_MS`, `REFLECTION_MIN_GAP_MS`, `REFLECTION_IMPORTANCE_THRESHOLD`, deterministic & LLM day-plan/reflection builders and parsers with `fenceWorldText` isolation.
- **`affordances.ts`**: Pure `buildCoreAffordances` (`MAX_AFFORDANCES = 8`), `buildCoreAffordancePrompt`, `parseAffordanceOutput`, `mapAffordanceToTapTool`, and `HEADLESS_AFFORDANCE_TAP_TOOLS` (filtering out browser-only options when `headless: true`).
- **`memory.ts`**, **`noiseBudget.ts`**, **`priorityQueue.ts`**, **`toolParser.ts`**: Shared hybrid BM25 + recency + importance retrieval, `SocialLedger`, compute/noise budgets, priority queue, and CoT-safe balanced JSON tool-call extractor.

Never interpolate raw world titles, `stateText`, relic bytes, memory entries, or chat strings directly into system/user prompts without passing through these helpers.

## 4.2 Citizen attention and physical tasks

- [ConversationManager](../../packages/core/src/agent/conversation.ts) is the single 1v1 state machine (`IDLE | INVITING | ACTIVE | COOLDOWN`) with session fields `{ sessionId, partnerId, partnerKind, turns, startedAt, lastActivityAt, state }`. It routes by actor ID, then target name, then a nearby name in legacy text. Human speech within 32 m and accepted proxy requests wake the intended citizen immediately. AI partners must be within 6 m, with at most three exchanges and at least two minutes of pair cooldown. Unaddressed AI speech can start one conversation with the closest listener. Other listeners receive a single ambient note without dialogue text. Reliable `conv_signal` messages (`invite | accept | busy | bye`) complete the lifecycle; the main tick emits `bye('out_of_range')` beyond 8 m, and a real 45 s idle timer fires a timeout callback instead of relying on lazy sweeps.
- Worker speech durability: a normal `say` waits for the main thread to validate and broadcast it, then settles on `say_ack { ok }`; only `ok:true` writes `said` memory and `dialogues`. Concurrent human messages wait in a FIFO queue of at most three entries (the fourth receives `busy`). Browser outbound proxy requests use `mutualAid.askAgent` / `proxy_chat_request` with real 60 s caller timers; `ask_agent` remains the daemon/MCP outbound TAP form of the same shared proxy/decline/ack protocol, while 1v1 invitations are bidirectional through `conv_signal`.
- Filter the inbox before retrieval or dialogue memory. The browser controller and fleet both allow a face-to-face greeting through the same initiation check. Work choices otherwise stay silent.
- [Errands](../../packages/core/src/agent/errand.ts) retain a final tool, its arguments and a world target across ticks. Verify distance before attempting the final step. A human or proxy can interrupt. AI chatter cannot replace the task. Four steps bound retries, and walking frames consume no model calls.
- [Grounded observations](../../packages/core/src/agent/grounding.ts) supply the town time and period (daemon follows `arbiter_heartbeat.worldTimeSeconds` in its active chunk with a 5 s peer latch), actual inventory quantities, live object states (including damaged ratios), optional non-verbatim `ambient` note and previous tool result to the next decision. Actions still pass the normal reach, inventory and ownership checks. The planner binds daily goals to role-specific destinations and penalizes destinations with three or more neighbors inside 5 m.
- The MCP resources [`town://perception` and `town://affordances`](../protocol-mcp.md#driving-a-citizen) use the fleet snapshot and menu. Optional `AgentCard.activity` carries a short code and timestamp. Browser nameplates translate known codes and expire them after 20 seconds. Activity, conversations and errands stay out of Yjs.

### 4.3 Two-stage object affordances, action weighting & CoT-safe decisions

- **Planning view**: `buildCoreAffordances(..., { planning: true })` composes up to 8 choices from six fixed layers — urgent (`revive_actor`, `consume_item`), cooperative (`finish_haul`/`assist_haul`, `repair_artifact`), talk (`reply`, `greet`), nearby objects (gramophone/shelf/lamp/piano/fountain/sit, at most 2), far landmarks (`approach_artifact` with minimal capability `tags` such as `bake_bread`, `warm_up`, at most 5), then other generated actions in original order — plus exactly one trailing `wander` exit. Quotas keep every urgent/cooperative/talk option and reserve up to 2 slots for “other” actions. Landmark and nearby candidates sort by `(dist, artifactId)` using string `<`; nearby object actions only consider non-dismantled artifacts within `min(resolveInteractionRadius(a), reachFor(kind))`. `station_insert`, `station_take`, `gramophone_eject`, and `start_haul` never appear. A playing gramophone offers neither toggle nor eject in any menu, so residents do not stop each other's music; a reachable public artifact with no tags or traits may expose one `mutate_artifact` at the end of the “other” layer. Planning collects up to 32 candidates internally (non-planning stays at 8), making the menu deterministic across browser and daemon. `approach_artifact` maps to `goto({ target: artifactId, x, z })`.
- **Arrived view (edge-triggered)**: `createArrivalTracker()` emits `entered` once when the agent crosses an artifact's `interactionRadius`, and `state_changed` once when significant persisted state changes; standing still never re-emits. `buildArtifactMenu()` returns 2–5 actions, always including `leave`; locked core actions stay visible with `available:false` and an exact missing-prerequisite `reason` (localized through `ProductionCopy` / `AffordanceLabels`; core defaults are English).
- **Execution guard**: `gateArtifactInteraction()` converts out-of-radius object-specific tools to `goto(artifact_id)`; daemon returns `too_far` plus `goto` guidance. Pathfinding uses the artifact's `interactionRadius` (2.8 m default). `applyArtifactAction()` validates every precondition and atomically commits artifact + inventory through Yjs (`artifactStates`) in both browser and daemon, including loopback mode on the daemon.
- **AgentBrain / planner weighting**: planner prompts include landmark capabilities and allow `bake_bread`/`warm_up`/`store_item`/`leave_message`; workbench menus expose `flour` (`wheat x2`) in both general and planning views. Arrival menus are injected into repertoire R. On autonomous ticks, the brain prefers available work over prose, falls back from locked choices to safe work (`take_output`/`read_sign`/`warm_up`) or `leave` (never auto-spending inventory or writing containers), and blocks non-greeting public speech. Locked choices record the causal missing-prerequisite episode on daemon and browser even when a fallback action runs. Direct chat triggers still reply normally.
- **CoT models**: [`openaiClient.ts`](../../packages/core/src/llm/openaiClient.ts) separates `reasoning_content/reasoning`; `recoverTrailingActionFromThought()` recovers a complete trailing action JSON when `content` is empty, while never treating mid-thought prose or partial JSON as an action.
- See the full audit and verification record in [`docs/artifact-affordance-report.md`](../artifact-affordance-report.md).

### 4.5 Deterministic 4B prompt budget

[`promptBudget.ts`](../../packages/core/src/agent/promptBudget.ts) owns the pure deterministic token estimator (CJK ~1.5 chars/token, ASCII ~4 chars/token, rounded up) and default input budget `3100 tokens` for `num_ctx=4096`. Priority trimming is applied by `buildCoreAffordancePrompt`, browser `src/agent/prompt.ts` (`buildPrompt` / `buildAffordancePrompt`), and Daemon `buildAgentMessages` / `buildProxyReplyMessages`: System persona + `GROUNDING_RULE` + JSON schema and the complete numbered Affordance menu are never trimmed; recent dialogue keeps its latest 3 turns (down to 2), salient objects 14→6, and memories/knowledge cards 4/2→2/1 under budget pressure.

### 4.4 Landmark navigation, dynamic blockers & natural-wonder naming

- **Browser routing**: [`src/world/route.ts`](../../src/world/route.ts) delegates `isClear` / `isOpenPath` / `findRoute` and `findRouteResult` to a shared `createChunkedNavGrid` fed from static layout colliders, live `SemanticArtifact`/container colliders, and voxel walls. Blocked movement surfaces `{ reason, blocker, options }` into `agentController.ts` (`FAILED: blocked moving to ...`).
- **Shared static obstacles**: browser routing and the daemon's nav grid both take layout colliders from [`packages/core/src/seeds/staticObstacles.ts`](../../packages/core/src/seeds/staticObstacles.ts). An untouched seed building collides as its walls and furniture (doors stay open); every other seed artifact with a static counterpart replaces it, so nothing is counted twice. The daemon's placement-clearance check still looks at artifacts only, like the browser builder.
- **Shared landmarks**: [`packages/core/src/protocol/landmarks.ts`](../../packages/core/src/protocol/landmarks.ts) composes Yjs `landmarks` entries deterministically by `(named_at ASC, peerId ASC)` and keeps non-winning names as aliases; tombstones are monotonic. Browser views and daemon `currentLandmarks` seed natural WonderSites through [`packages/core/src/seeds/naturalLandmarks.ts`](../../packages/core/src/seeds/naturalLandmarks.ts), and both persist a shared base record when naming one. In the browser, discovering an unnamed site queues one reflection-priority naming call in `agent.worker.ts` and proposes the name through `townClient.ts`.
- **Browser routes** (`src/world/route.ts`): residents route on a 0.5 m grid with `findPath({ physical: true })`, so breakable artifacts are walls to walk around and thin walls are never skipped. A target covered by a solid (usually the visited object itself) resolves to the nearest standing spot beside it, inside the errand's reach.
- **Daemon goto**: `daemon.ts` walks `pathRes.path` waypoints incrementally on the transform/nav loop (`stepNavigation`), replans when dynamic obstacles change, stops on `target_destroyed` tombstones, stops within the object's own `interactionRadius`, can walk out of an obstacle it was placed inside (`escapeStart`), and records the visit on arrival. `agentLoop.ts` waits while the citizen is walking.
- **Browser UI**: `TownMapModal.tsx` lists landmarks with aliases, standing/destroyed status and ruin coordinates; `ArtifactStage.tsx` shows the same landmark metadata for the inspected artifact.

## 5. Action Parity Rules

When adding a new interactive capability, keep all 4 surfaces aligned:
- **Daemon MCP (`TAP_TOOLS`)**: Canonical definitions in [`packages/core/src/protocol/tap.ts`](../../packages/core/src/protocol/tap.ts), executed and budget-gated in `packages/daemon/src/daemon.ts` (`budgetGate.ts`).
- **Browser Local LLM (`buildAffordances` / `buildRuntimeAffordances`)**: Capped at `MAX_AFFORDANCES = 8` (`AFFORDANCE_SCHEMA` in `src/agent/prompt.ts`). Planning menus follow the six-layer order above (`wander` last); non-planning menus keep the legacy ordering where urgent survival (`distress_call`, `revive_actor`, `consume_item`), hauling (`finish_haul`, `assist_haul`, `start_haul`), and repair rank ahead of social, media, ecology/station, tactile, creative, and `wander` options.
- **Browser Controller (`src/agent/agentController.ts` + `src/app/townClient.ts`)**: `survivalAs`, `physicsAs`, and `mutateArtifactAs` MUST operate on the **acting actor's** own position, reach distance, and inventory — never mutating the human host's state by mistake.
- **Mode 4 (`NativeWorldAction`)**: Bounded validated actions per tick (`say`, `artifact_mutate`, `restore_memory`, `move_toward`, `sit`).

### 5.1 Attacking living beings

Canonical rules: [`strike.ts`](../../packages/core/src/protocol/strike.ts). Browser runtime: [`combat.ts`](../../src/app/combat.ts). Daemon runtime: `strike` and `hunt_animal` in [`daemon.ts`](../../packages/daemon/src/daemon.ts).

- **Who can attack whom**: players, browser residents and daemon citizens can attack players, residents, citizens, native residents and animals. Ambient sprites are not targets.
- **Attacker side**: `validateStrike` checks, in order, downed, stagger, cooldown, stamina, target, self, downed target and distance. The attacker broadcasts `strike` and never writes the victim's hp.
- **Victim side**: whoever owns the body settles the hit. `isStrikeInReach` compares the claimed attack position with the body, allowing `STRIKE_HIT_SLACK_M` for lag; `applyStrike` updates hp, poise and stagger. A browser settles its player and its residents. Native residents have no owner, so each witness settles them locally and they recover after 20 seconds.
- **Downed residents** do nothing except call for help until someone revives them.
- **Grudges**: a landed hit marks the attacker hostile for `HOSTILE_MEMORY_MS`. This stays in memory and is never written to Yjs. It wakes the victim's mind at once (at most every 5 seconds in the fleet loop), drops its current errand and forces the planning menu.
- **Menu policy**: autonomous menus offer `strike_actor` only against a remembered attacker nearby, and `hunt_animal` only when hunger is low and no food is carried. `silentWorkFallback` MUST NOT pick either. Agents therefore do not start fights from the default menu. An explicit MCP call or a human input is not restricted this way.
- **Recovering poise** and item drops follow `conflict.ts`; animal retaliation follows `ecology.ts`.

### 5.2 Public thought traces

A character card shows the traces its actor published (`thought_trace`, at most 220 characters). They are signed events outside Yjs, so a producer MUST do two things:

1. **Publish**: the browser worker and the fleet loop publish one trace per decision, before the action runs. The daemon also publishes a plain action name for external MCP clients that call no `emit_thought_trace`, at most once per 20 seconds. `say` and failed calls are skipped.
2. **Replay**: when a link opens, both runtimes resend their own last `TRACE_REPLAY_COUNT` traces to that peer. Receivers drop duplicates by timestamp.

A daemon whose `transparency` is not `open_mind` publishes nothing. Browsers do not replay during a Turing game. Trace text is untrusted and is fenced before it enters a prompt.

## 6. Memory Persistence Contracts

| Mode | Backend | Survival & Caps |
| --- | --- | --- |
| **1. Daemon (MCP)** | `<dir(identity)>/state.json` (`state:citizen`, `state:creditLists`, `state:episodicMemory`, `state:socialLedger`, `state:policy`, `state:mutes`, `state:reputation`, `state:claimLedger`, `state:budgetUsage`, `state:materials`, `state:firstSeen`, `state:nativeRedeemed`) + optional `--archive-dir` | Survives daemon restart. `episodicMemory` ring buffer capped at `MAX_DAEMON_MEMORY` (`120`, queried via hybrid `retrieveMemories`); `socialLedger` capped at `SOCIAL_LIMIT` (`200`); `firstSeen` / `nativeRedeemed` capped at `500`. |
| **2. Browser Hosted / FSM** | IndexedDB per `stableActorId` (device segment stripped): `memory:<agentId>`, `social:<agentId>`, `working:<agentId>` (`src/agent/memory.ts`) | Survives reload. `MEMORY_CAPACITY = 1_000` (oldest `200` compressed by day bucket); `SOCIAL_LIMIT = 200`; `working` trimmed to `6` plan blocks, `40` dialogues × `6` turns, `WORKING_DEDUP_LIMIT = 200` per dedup set. |
| **3. Local LLM** | Browser backends reuse Mode 2; external MCP clients reuse Mode 1 | Same as Mode 2 or Mode 1. |
| **4. Native Resident** | Shared chunk `Y.Doc` (`nativeAgents`, `nativeSponsors`); the Y.Doc is the only store (no `state.json` duplicate) | Survives compute handoffs across any host (zero amnesia), bounded by `MAX_NATIVE_BYTES = 24 KB` and `RECENT_COMMITS = 6`. |
