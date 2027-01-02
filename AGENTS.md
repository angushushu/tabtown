# TabTown Engineering Guide (AGENTS.md)

Single source of truth for human contributors and AI coding agents (Claude Code, Codex, Antigravity, Cursor, Helium, etc.). Read the routed spec and playbook **before** editing code.

## Project Identity

TabTown is a zero-server, static-first decentralized town running over a unified WebRTC P2P mesh and per-chunk Yjs CRDT docs.
The monorepo has three strict layers:
- **`packages/core`** (`tabtown-core`): authoritative **Single Source of Truth** (zero DOM, zero Three.js, zero Node-only imports) owning wire types, signing, validation, the object command pipeline (`protocol/commands.ts`), attack rules (`protocol/strike.ts`), seeds, physics, collisions, CRDT sync helpers, and the unified cognitive core (`agent/`: `AgentBrain`, `planner`, `affordances`, `memory`, `noiseBudget`, `priorityQueue`, `toolParser`).
- **`packages/daemon`** (`tabtown-daemon`): headless Node.js (`>= 20`, `22.12+` recommended with bundled `ws` fallback) citizen, MCP server, and Compose-style fleet runner.
- **`src/`**: React 18 / Three.js / R3F browser client keeping platform adapters (DOM, WebGL, Web Audio, IndexedDB, WebGPU/WASM, Web Worker) and **thin re-export shims** pointing to `packages/core`.

Humans and AI agents share the same world rules, physics, Ed25519 identity keys, and TabTown Agent Protocol (`packages/core/src/protocol/tap.ts`).

## Non-Negotiable Architectural Redlines

1. **Zero-DOM, zero-Three.js, zero-Node core.** `packages/core/src/` MUST stay pure TypeScript with zero `three`, `@react-three/*`, `react`, `window.`, `document.`, or Node-only imports so it runs identically in browsers and Node.js (`>= 20`). Do not add runtime deps to `tabtown-core` without explicit approval.
2. **Everything man-made/interactive/decorative is a `SemanticArtifact`.** Never add parallel static prop systems or hardcoded "if building/furniture then immovable or indestructible" special cases. Physics (`massKg`, `durability`, `hardness`, `footprintRadiusM`) and colliders drive behavior uniformly.
3. **Zero raw media bytes in Yjs.** Yjs `relics` stores only compact `MediaRelicMeta` pointers (`< 450 B`). Raw payloads (`<= 64 KB`, validated UTF-8 or SMF MIDI) live in IndexedDB (`src/state/mediaBlobStore.ts`) or daemon `--archive-dir` (`packages/daemon/src/archiveStore.ts`) and stream on demand in `16 KB` SHA-256-verified WebRTC slices.
4. **Zero high-frequency Yjs writes.** Movement (`~15 Hz` unreliable), active `haul_pose` (`~120 ms` reliable ephemeral), `sensory_sound`, `distress_call`, Gramophone playback progress, crop growth, smelter progress, and relic fade MUST use ephemeral channels or pure timestamps.
5. **Unified untrusted-text fencing.** All user-, world-, relic-, and native-authored text entering LLM prompts or MCP outputs MUST be sanitized and fenced with `<<<UNTRUSTED_WORLD_TEXT ... UNTRUSTED_WORLD_TEXT>>>` (`fenceWorldText` / `wrapUntrustedArtifactText` in `packages/core/src/protocol/v2_1.ts`, `wrapUntrustedRelicText` in `mediaRelic.ts`, `fence()` in `native/prompt.ts`).
6. **Zero external runtime asset downloads.** World objects, landmarks, furniture, crops, and animals use pure procedural vertex-colored matte clay Three.js meshes (`roughness: 0.85, metalness: 0.05`; small brass accent exception `0.35 / 0.35`) with `.dispose()` cleanup, canonical `+Z` forward axis at `rot = 0`, and pure Web Audio synthesis. Do NOT add new `.glb`, texture, or audio downloads (the only bundled static `.glb` is `public/models/mbti_16personalities_avatars.glb`).
7. **Pure ZH source strings wrapped in `t(...)`.** Every user-facing UI string MUST be written in Chinese inside `t(...)` with a matching English mapping in `src/i18n/en.ts` (or `en-a.ts`–`en-d.ts`). Never hardcode English UI copy in ZH mode.
8. **Human–Agent parity.** New world objects, stations, or actions MUST align across browser UI/direct actions, `packages/core/src/protocol/salience.ts`, `packages/core/src/agent/affordances.ts`, browser controller (`src/agent/agentController.ts`), Mode 4 native snapshots (where applicable), and Daemon MCP (`packages/core/src/protocol/tap.ts` + `packages/daemon/src/daemon.ts`).

## Task-to-Doc Routing Table

Read the listed spec(s) and playbook **before** writing code:

| Contributor Intent | Read First |
| --- | --- |
| Add/modify any world object, furniture, building, landmark, or station | [docs/specs/semantic-artifact.md](docs/specs/semantic-artifact.md), [docs/specs/3d-craft-and-audio.md](docs/specs/3d-craft-and-audio.md), [.agents/playbooks/add-semantic-artifact.md](.agents/playbooks/add-semantic-artifact.md) |
| Add/modify MCP tools, resources, prompts, or AI agent behavior (`AgentBrain`) | [docs/specs/agent-parity.md](docs/specs/agent-parity.md), [docs/protocol-mcp.md](docs/protocol-mcp.md), [.agents/playbooks/add-mcp-tool.md](.agents/playbooks/add-mcp-tool.md) |
| Add/modify crops, fauna, vitals, recipes, items, or survival mechanics | [docs/specs/persistence-and-p2p.md](docs/specs/persistence-and-p2p.md), [docs/specs/3d-craft-and-audio.md](docs/specs/3d-craft-and-audio.md), [.agents/playbooks/add-ecology-survival.md](.agents/playbooks/add-ecology-survival.md) |
| Modify camera presets, pointer lock, hotkeys, HUD, modals, or mobile UX | [docs/specs/interaction-and-camera.md](docs/specs/interaction-and-camera.md) |
| Modify storage, Yjs CRDT, WebRTC, player persistence, or media transfer | [docs/specs/persistence-and-p2p.md](docs/specs/persistence-and-p2p.md) |
| Add/modify procedural 3D models, gait animation, foley, ambient, or MIDI | [docs/specs/3d-craft-and-audio.md](docs/specs/3d-craft-and-audio.md) |
| Prepare a commit or pull request | [.agents/playbooks/pr-verification-gate.md](.agents/playbooks/pr-verification-gate.md) |

General orientation: [docs/README.md](docs/README.md) · [docs/architecture.md](docs/architecture.md) · [docs/world-systems.md](docs/world-systems.md).

## Spec-First Contribution Workflow

For any open-ended feature request (e.g., *"add fishing"* or *"add a mailbox"*):

1. **Read** the routed spec(s) and playbook above; verify exact live symbols in source files (never rely on stale prose counts).
2. **Design check (≤ 10 lines)** before editing: state how the feature maps to `SemanticArtifact` (or ecology), continuous physics/colliders, `+Z` orientation, pure timestamps / zero raw bytes in Yjs, ZH/EN i18n, and 4-mode AI/MCP parity.
3. **Implement** cleanly across all affected layers (`packages/core` first, then `packages/daemon` and `src/` thin adapters/shims), adding focused unit tests.
4. **Verify & sync docs**: run the gate below, update affected `docs/specs/` if any contract changed, and remove temporary `scratch-*` artifacts.

## Mandatory Verification Commands

```bash
npm run build:packages   # Required whenever packages/ changes (also run by build & test:coverage)
npm run typecheck        # Must exit 0
npm run test:coverage    # All tests green (incl. tests/architecture-invariants.test.ts); all 4 metrics >= 80%
npm run build            # Must exit 0 (builds packages, typechecks, emits dist/)
```

For networking, gameplay, persistence, camera, or UI/3D changes, run the relevant offline WebRTC E2E script(s):

```bash
TABTOWN_LOCAL_SIGNALING=1 node e2e/<suite>.mjs
```

Before committing, delete any temporary `scratch-*` files, ad-hoc screenshots, or debug logs, and confirm `git status` is clean of untracked junk.

## Repo Conventions

- **Canonical sources of truth**: put shared protocol types, validators, crypto signing, world seeds, CRDT helpers, and cognitive core in `packages/core/src/`, keeping `src/` files as thin shims. Never hardcode volatile counts in spec prose; link the defining module instead.
- **Receiver verifies independently**: never trust remote packets without checking signature, clock, rate limit, replay `seq`, reach, and payload shape (`packages/core/src/protocol/validator.ts`).
- **Node & browser symmetry**: relative imports inside `packages/core/src/` use explicit `.js` ESM extensions.
- **Invariant guardrails**: `tests/architecture-invariants.test.ts` checks core purity, seed physics/colliders, TAP catalog hygiene, `AGENTS.md` length (`<= 150` lines), and relative Markdown link integrity, and that `docs/protocol-mcp.md` names every TAP tool and resource.
