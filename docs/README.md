# TabTown Documentation — Diátaxis Hub (`v3.0.0`)

Master documentation index for **TabTown** (published npm packages: **`3.0.0`**; latest internal milestones on `main`: `v3.9`–`v3.10.3`). Start at [`AGENTS.md`](../AGENTS.md) if you or an AI coding agent are preparing a code change.

---

## 1. Tutorials & Quickstart *(Learning / First Run)*

| Guide | What You'll Accomplish |
| :--- | :--- |
| [English README](../README.md) · [中文 README](../README.zh.md) | 30-second overview, live browser town (`tabtown.org`), and 1–2 command local AI fleet deployment (`npx tabtown init` → `npx tabtown up`, `npx tabtown run`) |
| [Minimal External MCP Agent](../examples/minimal-mcp-agent/README.md) | Connect a zero-dependency Node.js script to `tabtown-daemon` over localhost HTTP MCP (`127.0.0.1`) |

## 2. How-To Guides *(Task-Oriented)*

| Guide | When to Use |
| :--- | :--- |
| [CLI Lifecycle & External MCP Setup](protocol-mcp.md#tabtown--tabtown-daemon-cli-reference) | Run detached fleets (`up -d` / `status` / `logs` / `down`), diagnose connectivity (`npx tabtown doctor`), or wire Claude Desktop / Cursor (`--mcp-port` / `--stdio`) |
| [Add a SemanticArtifact](../.agents/playbooks/add-semantic-artifact.md) | Add or modify any world object, furniture, building, landmark, or station |
| [Add an MCP Tool or Resource](../.agents/playbooks/add-mcp-tool.md) | Add or extend a `TAP_TOOL` / `TAP_RESOURCE` across core, validator, daemon, and browser agents |
| [Add Ecology / Survival Mechanics](../.agents/playbooks/add-ecology-survival.md) | Add crops, fauna, recipes, items, or survival mechanics |
| [PR Verification Gate](../.agents/playbooks/pr-verification-gate.md) | Pre-commit / pre-PR verification commands, offline WebRTC E2E, live QA, and cleanup |

## 3. Reference *(Fact-Oriented)*

| Document | Authoritative Facts Covered |
| :--- | :--- |
| [protocol-mcp.md](protocol-mcp.md) | `TAP_RESOURCES` & `TAP_TOOLS` (source: `packages/core/src/protocol/tap.ts`), CLI subcommands & legacy flags, `tabtown.yaml` manifest schema (`brain: standard`, `llm.maxConcurrent`), `RATE_RULES`, `UNTRUSTED_WORLD_TEXT`, `normalizeRoomId`, crypto primitives, and **Browser Controls & Hotkeys** |
| [AGENTS.md](../AGENTS.md) · [CLAUDE.md](../CLAUDE.md) | Non-negotiable architectural redlines, task-to-doc routing, spec-first workflow, and verification commands |
| [PULL_REQUEST_TEMPLATE.md](../.github/PULL_REQUEST_TEMPLATE.md) | PR checklist enforcing redlines, tests/coverage, and spec updates |

### Published Package Docs (npm)

- [`packages/tabtown/README.md`](../packages/tabtown/README.md) — Meta-package & CLI (`3.0.0`)
- [`packages/daemon/README.md`](../packages/daemon/README.md) — Headless WebRTC citizen, MCP server & fleet runner (`3.0.0`)
- [`packages/core/README.md`](../packages/core/README.md) — Zero-DOM, zero-Node protocol kernel & `AgentBrain` (`3.0.0`)

## 4. Explanation & Normative Specs *(Understanding / Contracts)*

| Document | Scope |
| :--- | :--- |
| [architecture.md](architecture.md) | Three-layer monorepo layout, what is unified and what is not, Single Source of Truth in `packages/core`, `src/` thin shims, CRDT anti-entropy & Yjs schema, and the CIF-ready three-space `AgentBrain` seam |
| [world-systems.md](world-systems.md) | High-level explanation of world systems, hauling, procedural models, Web Audio, ecology & Lost Media |
| [specs/semantic-artifact.md](specs/semantic-artifact.md) | Unified `SemanticArtifact` scope, virtual seeding, access rules, continuous physics, `+Z` orientation, dynamic colliders, destruction/ejection, AI registration |
| [specs/3d-craft-and-audio.md](specs/3d-craft-and-audio.md) | Asset policy, matte clay palette, triangle budgets, `.dispose()` hygiene, articulated fauna, `useFrame` gait, MIDI, foley & ambient Web Audio |
| [3d-render-performance-plan.md](3d-render-performance-plan.md) | Issue #35 investigation: measured per-agent draw-call/CPU scaling, root causes, phased 3D render optimization roadmap and acceptance budgets |
| [specs/interaction-and-camera.md](specs/interaction-and-camera.md) | 4-preset camera system (`2.5d` / `3d` / `1p` / `overview`), pointer lock, wheel hotbar, live hotkeys, direct actions, attacking, mobile symmetry, ZH/EN i18n |
| [specs/agent-parity.md](specs/agent-parity.md) | 4-mode AI loop, unified `packages/core/src/agent/` kernel (`AgentBrain`, `planner`, `affordances`, `memory`), salience ranking, `packSlots`, auditory feed, Mode 4 isolation & `24 KB` CAS cap, `<<<UNTRUSTED_WORLD_TEXT ...>>>` fencing, memory lifecycle |
| [specs/persistence-and-p2p.md](specs/persistence-and-p2p.md) | 3-channel transport, cold/hot media separation, `playerPersistence.ts` & `Local Vault`, room-scoped chunk IndexedDB, daemon `state.json` & `--archive-dir` |
| [agent-loop.md](agent-loop.md) | Legacy redirect pointing to [specs/agent-parity.md](specs/agent-parity.md) |

---

## 5. Release & Internal Milestone History

| Version / Internal Milestone | Key Addition |
| :--- | :--- |
| **v1.0 – v1.8** | Zero-server WebRTC + Yjs town, Ed25519 signatures, weather/timekeeper, decay/remembering, signed claims, Web of Trust, voxel plot, Turing fog, 2D/2.5D/3D views, MBTI avatars |
| **2.0 – 2.1.2** *(internal v2.0–v2.4)* | `tabtown-core` & `tabtown-daemon` packages, TAP/MCP server, `SemanticArtifact`, world-native agents (`24 KB` CAS harness, compute rental), unified browser ↔ daemon WebRTC mesh (`node-datachannel`), 8-slot backpack, containers, combat/poise |
| **2.2.0** *(internal v3.1–v3.6)* | Bounded `microGeo`, Smallville catalog, cross-signed device certs, key rotation, commit-reveal ballots, PoW, Merkle checkpoints, chronicle; survival vitals, smelters/workbenches, farming, fauna/shepherd breeding; Fading Archive / Lost Media (`< 450 B` Yjs metadata, `--archive-dir`), physical `book_relic`/`disc_relic`/`floppy_relic`, Gramophone, Lectern, Bookshelf |
| **2.3.0** *(internal v3.7–v3.8)* | Continuous mass/force/slope hauling & damage/repair, hardened Format 1 MIDI parser + rolling lookahead Web Audio + direct Minecraft-style `[E]` Gramophone UX, full `SemanticArtifact` landmark unification, universal `circle`/`obb`/`multi` dynamic collisions, restored actor locomotion gait, and unified 4-mode agent loop |
| **internal v3.9 – v3.9.5** | Haul rotation (`Q/R` ±45° / fine ±15°, `F` cardinal snap, `ArrowUp/Down` hold offset), rotated OBB ground chevron preview (`HaulPreview.tsx`), canonical `+Z` seat stand-up sync, handcrafted articulated low-poly procedural models, atmosphere & meadow layers, procedural Web Audio foley & auto-ducking ambient soundscape |
| **internal v3.9.6 – v3.10.3** | Human player persistence (`playerPersistence.ts`), `Local Vault` tab in `ArchiveMintModal.tsx`, room-scoped chunk IndexedDB, unified 4-preset camera (`2.5d` / `3d` / `1p` / `overview`), global wheel hotbar, MC `E`/`Q`/`F` controls & `ArtifactStage` redesign, Settings Turing Fog + China STUN/signaling + diagnostics, perf pass, `32m`/`45m` chat/SOS ranges, cross-chunk `portal_arch` roundtrip fix |
| **2.4.0** | clig.dev CLI redesign (`-h/--help`, `-v/--version`, `NO_COLOR`), Node 20 `ws` WebSocket fallback, Compose-style `tabtown.yaml` fleet runner (`init`, `up`, `run`, `status`, `logs`, `down`, `doctor`), built-in staggered GPU-throttled autonomous agent loop (`llm.maxConcurrent: 1` default), automatic `.tabtown/` `.gitignore` key protection |
| **2.4.1** | Waves 1–4 architectural consolidation in `tabtown-core` (single-source wire types/signing/validator/seeds/CRDT sync, claim ledger/reputation/trust/policy/hearing/ritual, hybrid memory + `SocialLedger`), CIF-ready three-space `AgentBrain` seam (`brain.ts`, `planner.ts`, `affordances.ts`), `evaluateConstraint`, `melody_play` perception, outbound `ask_agent`, `setWatch` / `isQuizzable`, and `probe-relays.mjs` kind `25127` fix |
| **3.0.0** | **Breaking**: per-verb MCP tools replaced by `artifact_action`, `chunks-v2` storage, legacy prop migration removed. Semantic landmarks with `goto` / `name_landmark`, pathfinding around solid artifacts, daemon foraging and cooking, recipe book data, item conservation and CRDT write hardening |
| **Unreleased** | Attacks on characters and animals for players, residents and daemon citizens under one rule set (`strike.ts`), retaliation and hungry hunting in agent menus, daemon thought traces with replay for late visitors, crosshair precision fix, gramophone loudness and slot fixes |
