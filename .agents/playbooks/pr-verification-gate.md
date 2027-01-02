# Playbook: Pre-PR Verification Gate

Run this gate before committing or opening a pull request. Every required command must pass with exit code `0`.

## 1. Core & Build Checks

- [ ] If anything under `packages/` changed, rebuild workspace packages first:
  ```bash
  npm run build:packages
  ```
- [ ] TypeScript strict check:
  ```bash
  npm run typecheck
  ```
  *(Must exit `0`.)*
- [ ] Full unit, integration, guardrail, and coverage check:
  ```bash
  npm run test:coverage
  ```
  *(All Vitest suites green — including `tests/architecture-invariants.test.ts` — and **all 4 metrics** `statements`, `branches`, `functions`, `lines` **≥ 80%** per `vite.config.ts`.)*
- [ ] Production build:
  ```bash
  npm run build
  ```
  *(Builds `tabtown-core` & `tabtown-daemon`, typechecks, and emits `dist/`.)*

## 2. Targeted Real WebRTC / Playwright E2E Verification

For any runtime change (networking, protocol, physics, hauling, persistence, camera, audio, UI, 3D), run the matching offline E2E script(s) using the local signaling relay:

```bash
TABTOWN_LOCAL_SIGNALING=1 node e2e/<suite>.mjs
```

Examples by area:
- Daemon ↔ browser WebRTC & MCP: `e2e/v23-webrtc-daemon.mjs`
- Unified physics / collisions: `e2e/v37-unified-physics.mjs`
- 4-mode AI agent loop: `e2e/v38-agent-loop.mjs`
- Attacks & public thoughts: `e2e/v41-attack-and-minds.mjs`
- First-person right-click on every station: `e2e/right-click-panels.mjs`
- Haul rotation & low-poly models: `e2e/v39-haul-rotation.mjs`
- Player persistence & Local Vault: `e2e/v396-player-persistence.mjs`
- Camera presets, MC controls & wheel hotbar: `e2e/v310-camera-mc-controls.mjs`
- Survival/workstations, ecology, archive, gramophone: `e2e/v33-survival-workshop.mjs`, `e2e/v34-ecology-breeding.mjs`, `e2e/v35-lost-media-archive.mjs`, `e2e/v36-physical-media-gramophone.mjs`

Confirm **0** protocol errors, **0** console errors, and **0** WebGL errors.

## 3. Live Visual & Responsive QA (for UI / 3D Changes)

- [ ] Desktop **`1280×720`** in **pure ZH mode**: zero hardcoded English UI copy, crisp lighting/framing, readable overlays.
- [ ] Mobile **`390×844`**: confirm `document.documentElement.scrollWidth <= window.innerWidth` (no horizontal overflow), zero overlapping controls, and no desktop hotkey hints shown mid-haul.

## 4. Redlines, Docs Sync & Cleanup

- [ ] Verify every redline in [AGENTS.md](../../AGENTS.md) (zero DOM/Three in `packages/core`, zero raw media bytes in Yjs, zero high-frequency Yjs writes, `<<<UNTRUSTED_WORLD_TEXT ...>>>` fencing, `+Z` orientation, `.dispose()`, ZH `t(...)` + EN dictionary).
- [ ] Update affected specification(s) in `docs/specs/` (and `docs/protocol-mcp.md` if `tap.ts` changed). Do not add volatile hardcoded counts to architecture/spec prose.
- [ ] Delete any temporary `scratch-*` scripts, ad-hoc screenshots, or debug log files (e.g., `output.txt`).
- [ ] Inspect `git status` and `git diff --stat` to confirm only intended files are modified.
