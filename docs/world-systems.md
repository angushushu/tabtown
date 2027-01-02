# World Systems Overview

This document gives a concise overview of TabTown's physical, ecological, media, audio, and rendering systems shared by humans and AI citizens. Normative engineering contracts live in:

- [specs/semantic-artifact.md](specs/semantic-artifact.md) — `SemanticArtifact` unification, continuous physics, `+Z` orientation, dynamic collisions, destruction/ejection
- [specs/3d-craft-and-audio.md](specs/3d-craft-and-audio.md) — low-poly procedural models, matte clay palette, articulated fauna, locomotion gait, MIDI/foley/ambient audio
- [specs/interaction-and-camera.md](specs/interaction-and-camera.md) — 4-preset cameras, pointer lock, wheel hotbar, direct actions, mobile symmetry, i18n

## 1. Unified `SemanticArtifact` World

Every man-made, interactive, or decorative object — buildings, plaza fountain, notice board, resonance bell, note box, portal arch, benches, street lamps, market stalls, upright piano, cooking stoves, workbenches, campfires, easels, ballot boxes, microphones, archive desk, gramophones, lecterns, bookshelves, loose media relics, and custom `microGeo` sculptures — is a unified `SemanticArtifact` synthesized virtually via `townWorldSeeds.ts`, `smallvilleCatalog.ts`, and the shared generators in `packages/core/src/seeds/` until mutated.

Natural terrain (`relief.ts`), wilderness harvest nodes, timestamped crops (`FarmingLayer`), and chunk fauna (`AnimalsLayer`) stay in dedicated layers while respecting all live `SemanticArtifact` colliders.

## 2. Dynamic Collisions & Continuous Hauling with Rotation

- **Shape-accurate colliders (`packages/core/src/protocol/collision.ts`)**: `circle`, `obb` (Three.js Y-rotation matching canonical `+Z` forward), `multi` pass-through archways (`portal_arch`, `portal_gate`), and `{ solid: false }` for `<= 5 kg` loose items / flat beds. Shared across player movement, remote validation, AI steering, and fauna (`src/world/ecologyRuntime.ts` via `resolveCollisions` in `src/world/layout.ts`).
- **Mass/force/slope hauling (`packages/core/src/protocol/physics.ts`, `src/app/haulRuntime.ts`)**: Actor force scales with `hp`, `hunger`, and posture (`downed = 0`); effective mass scales with surface and slope. Heavy loads strain (`strain01 = 1`, `canMove = false`) until helpers join. Active `haul_pose` streams every `120ms` with zero Yjs writes mid-move.
- **Rotation, offset & preview**: While hauling, `Q`/`R` rotate `±45°` (`Shift` fine `±15°`), `F` snaps to nearest `90°` cardinal, and `ArrowUp`/`ArrowDown` nudge hold offset (`±0.6m`). Rotation is blocked when `!canMove` (wobble cue). `HaulPreview.tsx` + `haulPreviewGeometry.ts` render a glowing rotated ground footprint outline and canonical `+Z` front chevron, synced with `seats.ts` front stand-up vectors.
- **Damage, salvage & Lost Media safety**: Reaching `0` durability marks the artifact `dismantled`, ejects slotted `MediaRelicMeta` onto the ground (never deleting CID blobs), drops bounded salvage, and emits `IncidentEvidence` when unauthorized or civic.

## 3. Procedural Low-Poly Craft, Atmosphere & Locomotion

- **Handcrafted procedural models**: `artifactModels.ts`, `landmarkGeometry.ts`, `cropModels.ts` (monotonic 4-stage growth), and `animalModels.ts` (articulated `body`/`head`/`legs`/`tail`, optional ears, juvenile proportions) use vertex-colored matte painted clay (`roughness: 0.85, metalness: 0.05`; small brass accent exception `0.35 / 0.35`) and expose `.dispose()`. The sole bundled local `.glb` is `public/models/mbti_16personalities_avatars.glb`.
- **Atmosphere & meadow**: `AtmosphereLayer.tsx`, `MeadowDecorLayer.tsx`, and `dropJuice.ts` enrich day/dusk/night ambiance and tactile feedback.
- **Client-side gait (`actorPose.ts`, `mbtiAvatars.ts`)**: Derives smoothed horizontal speed from frame-to-frame world position delta to drive idle breathing, walk, sprint, crouch-walk, weakened limp, haul grip/strain wobble, and flush bench sitting uniformly for local, remote, and AI actors.

## 4. Survival, Workstations & Ecology

- **Vitals (`vitals.ts`)**: `hp`, `hunger`, `state` (`healthy`/`weakened`/`downed`), `stamina`, `poise`. Sprint requires `hp >= 30` and `hunger >= 30`. Downed actors stay down (no auto-respawn) and broadcast `[H]` SOS `distress_call` (`45m`). Reloads freeze offline decay (`playerPersistence.ts`).
- **Attacking (`strike.ts`, `src/app/combat.ts`)**: Players, browser residents and daemon citizens can attack characters (`strike`) and animals (`hunt_animal`) under the same reach, cooldown, stamina and damage rules. Breaking a target's poise staggers it and makes it drop items. At `0` hp a character is downed until someone revives it. See [specs/agent-parity.md](specs/agent-parity.md#51-attacking-living-beings).
- **Workstations (`stations.ts`)**: `cooking_stove` (smelter) and `craft_workbench` settle strictly from `settledAt` timestamps.
- **Farming & fauna (`farming.ts`, `ecology.ts`)**: Timestamped `wheat`/`herb`/`berry` plots; chunk fauna (`chicken`, `sheep`, `rabbit`, `boar`) respects `MAX_ANIMALS_PER_CHUNK` and follows elected-shepherd waypoints.

## 5. Lost Media Archive, Procedural Audio & Direct Interactions

- **Cold/hot separation**: Yjs `relics` stores only `< 450 B` `MediaRelicMeta`; raw `<= 64 KB` blobs stay in IndexedDB (`tabtown-media-blobs`, `20 MB` unpinned LRU, accessible via `Local Vault` in `ArchiveMintModal.tsx`) or daemon `--archive-dir`, streaming on demand in `16 KB` SHA-256-verified WebRTC slices.
- **Audio stack**: Hardened Format 0/1 Running-Status parser (`midiParser.ts`), rolling lookahead MIDI synth (`midiPlayer.ts`), pure-timestamp spatial Gramophone (`gramophoneAudio.ts`, `4m–22m`), procedural foley SFX (`foley.ts`), and auto-ducking ambient soundscape (`ambient.ts`, `AmbientAudioDriver.tsx`).
- **Direct interaction**: Gramophone insert/swap/eject (`F` in `2.5d`, right-click in `3d`/`1p`), bench sit, lamp toggle, fountain wish, piano chord, held-material repair, direct haul (`G`), attack (`K`, or left-click on the crosshair target), dismantle (`Delete`), and 4-preset camera (`2.5d` / `3d` / `1p` / `overview`) with global wheel hotbar (`wheelHotbar.ts`). See [specs/interaction-and-camera.md](specs/interaction-and-camera.md).
