# Playbook: Add or Modify a `SemanticArtifact`

Read [docs/specs/semantic-artifact.md](../../docs/specs/semantic-artifact.md) and [docs/specs/3d-craft-and-audio.md](../../docs/specs/3d-craft-and-audio.md) before starting. Every man-made, interactive, or decorative world object MUST follow this checklist — never introduce parallel static prop systems.

## 1. Core Schema, Physics, Collider & Starter Seeds (Zero-DOM)

- [ ] **Physics defaults** — Add/verify the kind's `{ massKg, durability, maxDurability, hardness, footprintRadiusM }` entry in `catalogPhysics()` inside [`packages/core/src/protocol/physics.ts`](../../packages/core/src/protocol/physics.ts). Confirm no hardcoded "immovable/indestructible" checks exist.
- [ ] **Collider shape** — Add/verify the matching entry in `resolveArtifactCollider()` inside [`packages/core/src/protocol/collision.ts`](../../packages/core/src/protocol/collision.ts):
  - `{ solid: false }` for `<= 5 kg` pocketables, loose relics, or flat beds.
  - `circle`, `obb` (matching local width/depth and Three.js Y-rotation), or `multi` (pass-through archways).
- [ ] **Workstation / Catalog (if applicable)** — Add timestamp-settled state helpers in [`packages/core/src/protocol/stations.ts`](../../packages/core/src/protocol/stations.ts) and catalog metadata in [`packages/core/src/protocol/smallvilleCatalog.ts`](../../packages/core/src/protocol/smallvilleCatalog.ts).
- [ ] **Starter seed (if part of baseline town)** — Add deterministic virtual seed in [`packages/core/src/protocol/townWorldSeeds.ts`](../../packages/core/src/protocol/townWorldSeeds.ts) (or `packages/core/src/seeds/townBuildings.ts` / `worldSeeds.ts`; never seed only in `src/`, the daemon must see it too). Ensure `physics` and `resolveArtifactCollider` validate cleanly.
- [ ] **ESM extension discipline** — Use `.js` extensions on relative imports inside `packages/core/src/`.

## 2. Procedural Low-Poly 3D Model (`+Z` Forward)

- [ ] **Model factory** — Author a pure procedural vertex-colored factory in [`src/world/artifactModels.ts`](../../src/world/artifactModels.ts) or [`src/world/landmarkGeometry.ts`](../../src/world/landmarkGeometry.ts) using primitives from [`src/world/geometry.ts`](../../src/world/geometry.ts).
- [ ] **Canonical orientation** — Orient the front face strictly toward local **`+Z`** at `rot = 0` (matching OBB, `haulPreviewGeometry.ts`, and `seats.ts`).
- [ ] **Materials & budget** — Use matte clay (`roughness: 0.85, metalness: 0.05`); limit brass/metal accent material (`0.35 / 0.35`) to small hardware details. Target ~100–350 tris for furniture/props, `< 700` tris for hero landmarks.
- [ ] **Disposal** — Return `.dispose()` from the factory, pass `dispose={null}` on manually managed `<mesh>`, and call `model.dispose()` in `useEffect` cleanup inside [`src/world/ArtifactsLayer.tsx`](../../src/world/ArtifactsLayer.tsx) or [`src/world/ArtifactPropsLayer.tsx`](../../src/world/ArtifactPropsLayer.tsx).
- [ ] **Destruction ejection** — If the object slots `MediaRelicMeta`, update `slottedRelicsOf()` in `physics.ts` so reaching `0` durability safely ejects relics onto the ground without deleting CID blobs.

## 3. Direct Interaction, Proximity, Seats & Haul Alignment

- [ ] **Direct tactile handler** — Wire direct `F` (`2.5d`) / RMB (`3d`, `1p`) behavior in [`src/app/interact.ts`](../../src/app/interact.ts), [`src/world/directActions.ts`](../../src/world/directActions.ts), and [`src/world/controls/mouseControls.ts`](../../src/world/controls/mouseControls.ts) before adding any modal.
- [ ] **Proximity prompt** — Register in [`src/app/proximity.ts`](../../src/app/proximity.ts) and [`src/ui/PlayOverlay.tsx`](../../src/ui/PlayOverlay.tsx).
- [ ] **Seating (if sittable)** — Update `seatSpotsForArtifact()` in [`src/app/seats.ts`](../../src/app/seats.ts) using canonical `+Z` front stand-up (`standUpPositionForSeat`).
- [ ] **Client wiring** — Wire mutation/action methods in [`src/app/townClient.ts`](../../src/app/townClient.ts) and placement UI (if buildable) in [`src/app/builder.ts`](../../src/app/builder.ts) / `src/ui/BuildToolbar.tsx`.
- [ ] **Haul preview** — Confirm [`src/world/haulPreviewGeometry.ts`](../../src/world/haulPreviewGeometry.ts) matches the live collider footprint and `+Z` chevron.

## 4. UI & Pure ZH/EN i18n

- [ ] Wrap every new user-facing string in `t('中文原文')` (pure ZH source keys).
- [ ] Add matching English mappings in [`src/i18n/en.ts`](../../src/i18n/en.ts) (or `en-a.ts`–`en-d.ts`).
- [ ] Keep mobile (`<= 768px`) clean: no horizontal overflow, `>= 44×44px` touch buttons, no desktop hotkey spam on touch.

## 5. 4-Mode AI & MCP Parity

- [ ] **Salience ranking** — Classify in `HIGH_VALUE_STATIONS`, `INTERACTIVE_LANDMARKS`, or `DECORATIVE_PROPS` inside [`packages/core/src/protocol/salience.ts`](../../packages/core/src/protocol/salience.ts).
- [ ] **Browser agent** — Wire sensing/actions in [`src/agent/senses.ts`](../../src/agent/senses.ts), [`src/agent/engines/fsmEngine.ts`](../../src/agent/engines/fsmEngine.ts) (`buildAffordances()`), and [`src/agent/agentController.ts`](../../src/agent/agentController.ts) using the acting actor's own coordinates & inventory.
- [ ] **Mode 4 natives** — Ensure any world text stays fenced with `<<<UNTRUSTED_WORLD_TEXT ... UNTRUSTED_WORLD_TEXT>>>`; update [`packages/core/src/native/prompt.ts`](../../packages/core/src/native/prompt.ts) if new action/cue applies.
- [ ] **Daemon MCP** — Update [`packages/core/src/protocol/tap.ts`](../../packages/core/src/protocol/tap.ts) (e.g., `catalogId` enum or new tool — see [add-mcp-tool.md](add-mcp-tool.md)) and [`packages/daemon/src/daemon.ts`](../../packages/daemon/src/daemon.ts).

## 6. Tests & Verification

- [ ] Add unit tests covering physics defaults, collider shape/rotation, damage/repair/dismantle/ejection, geometry validity & `.dispose()`, and i18n keys.
- [ ] Run [.agents/playbooks/pr-verification-gate.md](pr-verification-gate.md) (including `npm run test:coverage` and relevant E2E suite).
