# Specification: 3D Procedural Craft, Animation & Web Audio

Canonical code sources:
- Procedural primitives & factories: [`src/world/geometry.ts`](../../src/world/geometry.ts), [`src/world/artifactModels.ts`](../../src/world/artifactModels.ts), [`src/world/landmarkGeometry.ts`](../../src/world/landmarkGeometry.ts), [`src/world/cropModels.ts`](../../src/world/cropModels.ts), [`src/world/animalModels.ts`](../../src/world/animalModels.ts), [`src/world/haulPreviewGeometry.ts`](../../src/world/haulPreviewGeometry.ts)
- Rendering layers: [`src/world/ArtifactsLayer.tsx`](../../src/world/ArtifactsLayer.tsx), [`src/world/ArtifactPropsLayer.tsx`](../../src/world/ArtifactPropsLayer.tsx), [`src/world/BuildingsLayer.tsx`](../../src/world/BuildingsLayer.tsx), [`src/world/AnimalsLayer.tsx`](../../src/world/AnimalsLayer.tsx), [`src/world/FarmingLayer.tsx`](../../src/world/FarmingLayer.tsx), [`src/world/FirstPersonHand.tsx`](../../src/world/FirstPersonHand.tsx)
- Locomotion & avatars: [`src/world/actorPose.ts`](../../src/world/actorPose.ts), [`src/world/mbtiAvatars.ts`](../../src/world/mbtiAvatars.ts)
- Audio engines: [`src/audio/midiPlayer.ts`](../../src/audio/midiPlayer.ts), [`src/audio/gramophoneAudio.ts`](../../src/audio/gramophoneAudio.ts), [`src/audio/foley.ts`](../../src/audio/foley.ts), [`src/audio/ambient.ts`](../../src/audio/ambient.ts), [`src/world/AmbientAudioDriver.tsx`](../../src/world/AmbientAudioDriver.tsx)

---

## 1. Asset Sourcing Policy

- **Zero external runtime downloads** for world geometry, textures, or audio: do NOT add external CDN URLs, `.glb`/`.gltf` props, image textures, or `.mp3`/`.wav`/`.ogg` audio files.
- All furniture, stations, relics, landmarks, crops, animals, and atmosphere particles are synthesized procedurally from Three.js primitives (`box`, `cone`, `cylinder`, `lathe`, `pebble`, `speck`, `torus`, `gable`, `mergeParts`).
- **Sole existing bundled `.glb` exception**: `public/models/mbti_16personalities_avatars.glb` (Taniachi Fractal, `CC-BY-NC-SA-4.0`), loaded locally via `./models/mbti_16personalities_avatars.glb` in `src/world/mbtiAvatars.ts`. Do not add further `.glb` assets for world props.
- **Avatar GLB scene props**: the GLB is a diorama whose table, lectern, sword, cake, book, umbrella and insects share the character skeletons. `finalizeTemplates` drops them through `stripSceneProps` ([`src/world/avatarSceneProps.ts`](../../src/world/avatarSceneProps.ts)) before bounds, far proxies and mesh merging; held and worn accessories stay. Far proxies MUST bake skinned vertex positions, because bind-pose accessories float away from the hands.

## 2. Material Palette & Aesthetic Rules

- **Primary matte painted clay material** (shared across `ArtifactsLayer.tsx`, `AnimalsLayer.tsx`, `FarmingLayer.tsx`):
  ```ts
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 })
  ```
- **Small brass / metallic accent exception**: Only for compact hardware details (gramophone horn/tonearm, book clasps, floppy metal shutter, brass trims). Use a split mesh (`SplitArtifactModel`: `solid` + optional `brass`):
  ```ts
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.35 })
  ```
- Emissive accents (lamp glass, burning embers, love hearts, water glints, haul preview outline) stay restrained and cozy. Avoid dark glossy plastics or harsh neon palettes.

## 3. Canonical Orientation, Triangle Budgets & `.dispose()` Hygiene

- **Canonical `+Z` forward**: Every model's face, door, beak, keyboard, or decorative front MUST point toward local **`+Z`** at `rot = 0` so meshes align with OBB colliders, haul chevron previews, and seat stand-up vectors (see [semantic-artifact.md](semantic-artifact.md)).
- **Shared artifact visuals**: `src/world/artifactVisuals.ts` owns wear tinting, label anchors and shadow rules for `ArtifactsLayer`, `ArtifactPropsLayer` and `BuildingsLayer`; `SelectionRing.tsx` is the single selection ring across all three. Building geometry is batched per chunk (`buildingBatches.ts`), while actively hauled prefabs leave the batch and render their own lift/drag animation.
- **Low-poly triangle budgets** (verify with unit geometry checks like `tests/v39-haul-rotation-models.test.ts`):
  - Furniture, loose relics, crops, animals: target **~100–350 triangles**.
  - Hero landmarks (`fountain`, `bell`, `board`, etc.): target **< 700 triangles**.
  - Crop stages (`0` seed → `1` sprout → `2` growing → `3` ripe): **monotonically increasing** height/volume/detail across stages.
- **Shared geometry caching & disposal**:
  - Share immutable `THREE.MeshStandardMaterial` instances at module scope rather than allocating per-instance materials in React render.
  - Memoize merged `BufferGeometry` per model key/props and pass `dispose={null}` on `<mesh>` when managed manually.
  - Every factory returning geometries (`SplitArtifactModel`, `AnimalModelGeos`, `CropBedLibrary`, `HaulPreviewGeos`) MUST expose `.dispose()`, and React layers MUST invoke it in `useEffect(() => () => model.dispose(), [model])`.
- **First-person viewmodel**: `FirstPersonHand.tsx` stays anchored inside the player collision cylinder (`z = -0.36m`, depth-tested) so held items do not clip through walls.

## 4. Articulated Animals & Actor Locomotion

### Articulated Animal Group Structure (`animalModels.ts`, `AnimalsLayer.tsx`)
Every species (`chicken`, `sheep_full`, `sheep_sheared`, `rabbit`, `boar`) builds an `AnimalModelGeos` with separate articulated parts and explicit `AnimalPartAnchors`:
- `body` + `head` (neck pivot) + `legs[]` (per-leg pivots) + `tail` (+ optional `earL` / `earR` pivots for rabbits/etc.).
- Juvenile (baby) proportions apply `babyHeadScale`, `babyBodyScale`, `babyLegScale`, and `babyTailScale` so babies read clearly as young animals rather than uniformly shrunk adults.
- `readyPos` marks the overhead indicator anchor when eggs/wool are ready to collect.

### Client-Side `useFrame` Gait & Posture (`actorPose.ts`)
- Locomotion runs purely client-side inside `useFrame` using persistent per-actor `Gait` refs (never writing animation phases to Yjs).
- Horizontal speed comes from actual frame-to-frame world position delta (`Math.hypot(dx, dz) / dt`, smoothed, ignoring teleports `> 2.5m`), so local humans, remote WebRTC peers, and AI agents animate identically.
- Persistent `walkPhase` drives non-conflicting states: idle breathing, walk, sprint (`speed >= 6.5` threshold), crouch/crouch-walk stealth, weakened asymmetric limp, cooperative haul grip/strain wobble, and bench sit flush on seat height.

## 5. Web Audio Engineering Rules

All audio is **100% procedural Web Audio API** with zero external audio files and zero warnings before user gesture or in headless/Node environments:

| Module | Responsibilities & Key Constants |
| --- | --- |
| [`src/audio/midiPlayer.ts`](../../src/audio/midiPlayer.ts) | Synchronous gesture unlock (`unlockGramophoneAudio()`), rolling lookahead scheduler (`SCHEDULER_INTERVAL_MS = 100`, `LOOKAHEAD_WINDOW_SEC = 0.25`), polyphony cap (`MAX_VOICES = 20`), mastering `DynamicsCompressor`, master gain `MASTER_BASE_GAIN` set so a disc is clearly louder than the ambience next to the machine, Channel 10 percussion safety, live fade lowpass (`14000 Hz → 1400 Hz`) + wow/flutter LFO |
| [`src/audio/gramophoneAudio.ts`](../../src/audio/gramophoneAudio.ts) | Pure-timestamp playback synced via `evaluateGramophoneState` (zero Yjs ticks), quadratic spatial attenuation (`GRAMOPHONE_FULL_DIST_M = 4` → `GRAMOPHONE_MAX_DIST_M = 22`), cooldown-throttled `no_seeders` / `parse_error` reporting. Only the nearest playing machine sounds; one whose disc cannot be read gives up that slot until its cooldown ends, so it does not silence the next machine |
| [`src/audio/foley.ts`](../../src/audio/foley.ts) | Gesture-safe procedural SFX reusing `soundContext()` in `src/app/sounds.ts`, persisted master volume (`tabtown-audio-vol`, default `0.35`): footsteps (`stone` vs `grass`), haul rotate/drop/strain, paper rustle, water chime, harvest pop, warm piano chord, lamp click, vinyl needle, repair chime |
| [`src/audio/ambient.ts`](../../src/audio/ambient.ts) + [`src/world/AmbientAudioDriver.tsx`](../../src/world/AmbientAudioDriver.tsx) | Filtered pink-noise fountain murmur (`<= 14m`), campfire crackle (`<= 10m`), daytime breeze ↔ night crickets crossfade (`ambientNightMix`), smart auto-ducking (`GRAMOPHONE_DUCK_FACTOR = 0.35`) whenever a nearby Gramophone plays |

- **SMF MIDI parsing**: All `.mid`/`.midi` decoding MUST go through the hardened parser [`packages/core/src/protocol/midiParser.ts`](../../packages/core/src/protocol/midiParser.ts) (Format 0/1, Running Status, `Note On vel=0` as `Note Off`, cross-track Set Tempo maps, SMPTE division fallback, unclosed-note clamping).
- Always unlock `AudioContext` synchronously inside pointer/key handlers (`interactWithGramophone`, `unlock`), and `.dispose()` scheduled nodes/timers on unmount.
- **P6.4 unified master gate**: [`src/state/audioState.ts`](../../src/state/audioState.ts) owns the single shared `AudioContext`, `masterOutput()` gain node and mute state. Every source — foley/effects (`src/app/sounds.ts`), piano/note-box/recital (`src/app/noteAudio.ts`), spatial ambient (`src/audio/ambient.ts`), app ambience (`src/app/ambience.ts`), and MIDI/Gramophone (`src/audio/midiPlayer.ts`, `src/audio/gramophoneAudio.ts`) — connects through the master gate. `setSoundOn(false)` drives the gate to `0` for all sources; `setAmbienceOn(false)` gates ambient only. A single `visibilitychange` binding mutes everything when `document.hidden`, ambient engines zero their mix and the Gramophone controller stops/resumes from live timestamps; subscribers unsubscribe on dispose. The Toolbar mute state follows `isSoundOn()` via `onAudioStateChange`.
