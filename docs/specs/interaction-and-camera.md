# Specification: Camera Presets, Controls, Interaction & UI/i18n

Canonical code sources:
- Camera presets & pointer lock guards: [`src/state/cameraMode.ts`](../../src/state/cameraMode.ts), [`src/world/controls/cameraRig.ts`](../../src/world/controls/cameraRig.ts), [`src/world/PlayerController.tsx`](../../src/world/PlayerController.tsx)
- Input handlers: [`src/world/controls/keyboard.ts`](../../src/world/controls/keyboard.ts), [`src/world/controls/lockedMouse.ts`](../../src/world/controls/lockedMouse.ts), [`src/world/controls/freePointer.ts`](../../src/world/controls/freePointer.ts), [`src/world/controls/mouseControls.ts`](../../src/world/controls/mouseControls.ts), [`src/world/controls/wheelHotbar.ts`](../../src/world/controls/wheelHotbar.ts)
- Direct action logic: [`src/world/directActions.ts`](../../src/world/directActions.ts), [`src/world/crosshairTarget.ts`](../../src/world/crosshairTarget.ts), [`src/app/interact.ts`](../../src/app/interact.ts)
- HUD & modals: [`src/ui/HudOverlay.tsx`](../../src/ui/HudOverlay.tsx), [`src/ui/PlayOverlay.tsx`](../../src/ui/PlayOverlay.tsx), [`src/ui/Toolbar.tsx`](../../src/ui/Toolbar.tsx), [`src/ui/HaulHud.tsx`](../../src/ui/HaulHud.tsx), [`src/ui/ArtifactStage.tsx`](../../src/ui/ArtifactStage.tsx), [`src/ui/MobileControls.tsx`](../../src/ui/MobileControls.tsx)
- i18n: [`src/i18n/index.ts`](../../src/i18n/index.ts), [`src/i18n/en.ts`](../../src/i18n/en.ts) (`en-a.ts`–`en-d.ts`)

---

## 1. Unified 4-Preset Camera System (`cameraMode.ts`)

`CAMERA_MODE_ORDER` defines four persisted presets (`localStorage` key `tabtown-camera-mode`, default `'2.5d'`), synchronized with legacy `viewMode` and `isFirstPerson`:

| Mode | Legacy Mapping | Pointer Lock? | Controls & Role |
| --- | --- | --- | --- |
| `'2.5d'` | `iso25d`, `isFirstPerson: false` | **No** (cursor-only) | Click ground to walk, click actors/bubbles to inspect/reply, `K` to attack the nearest living being, RMB artifact to open `ArtifactStage`, drag to orbit, `Alt + Wheel` or `+/-` zoom (`18..48m`). |
| `'3d'` | `visitor`, `isFirstPerson: false` | **Yes** (desktop) | MC-style third-person camera (`THIRD_PERSON_DIST = 4.2`), centered reticle, LMB attack/gather, RMB direct interact/use. |
| `'1p'` | `visitor`, `isFirstPerson: true` | **Yes** (desktop) | First-person view with `FirstPersonHand.tsx` viewmodel, centered reticle, same MC-style LMB/RMB actions as `'3d'`. |
| `'overview'` | `observer`, `isFirstPerson: false` | **Yes** (desktop) | Cursor-free spectator free-fly: `WASD` fly, `Space` ascend, `Shift` descend (altitude clamped `10..48m`, pitch `-0.25..1.35 rad`). Never clicks/attacks/opens objects; RMB drag pans when unlocked. |

- `V` cycles `2.5d → 3d → 1p → overview → 2.5d`.
- `O` toggles `'overview'` ↔ `'2.5d'`.
- View settings persist a **controls** preference (`mc` vs `drag`); `wantsLock` (and therefore automatic Pointer Lock) is true only when the active mode uses pointer lock **and** `controls === 'mc'`. Choosing `drag` keeps the cursor free for RMB-orbit camera control.
- `shouldReleasePointerLock()` immediately releases Pointer Lock whenever leaving `usesPointerLock` modes, opening any panel/modal/drawer/build bar/chat, or focusing a text input.
- **P6.4 zoom memory**: `2.5d` orbit distance (`18..48m`, default 31) and `overview` altitude (`10..48m`, stored as `dist = altitude / 0.85`, default 32) are remembered independently in `src/world/controls/zoomMemory.ts`; switching away and back restores the view's last zoom instead of resetting it. `3d` stays pinned at `THIRD_PERSON_DIST = 4.2`.
- **P6.4 auto-relock**: in `3d`/`1p` with `controls === 'mc'` on non-touch devices, closing the blocking overlay (panel, drawer, card, craft/chat sheet, container/station modal, postcard) by key or click re-requests Pointer Lock synchronously in that same user gesture (`src/world/controls/pointerLockPolicy.ts` + `lockedMouse.ts`). Intentional Esc unlock with nothing open stays unlocked; switching to `2.5d`/`overview` or `drag` never re-locks.
- `isTouchDevice()` (`pointer: coarse` or `innerWidth <= 768`) **never** calls `requestPointerLock()`.
- In `3d`/`1p`, camera occlusion uses per-wall slabs for enterable buildings (`cameraObstacles.ts`); pull-in is fast and release is damped so the view does not pop through walls.

## 2. Mouse, Wheel & Keyboard Bindings (Live Code)

### Mouse & Wheel
- **Global wheel hotbar (`wheelHotbar.ts`)**: Scrolling switches hotbar slots `1–8` across modes (with trackpad accumulation threshold `45`, cooldown `60 ms`, and strict scroll isolation inside modals/drawers/chat/inputs). When pointer-locked in voxel masonry mode, wheel cycles block materials instead.
- **`Alt + Wheel`**: Zooms camera distance in `'2.5d'` or `'overview'`.
- **MC-mode LMB (`decideMcLmbAction` in `mouseControls.ts`)**: Attack a character or animal, damage an object, or gather the crosshair target. **Haul safety**: when leading a haul, LMB is a strict no-op (`noop_hauling`).
- **MC-mode RMB (`decideMcRmbAction` in `mouseControls.ts`)**: Priority order — drop active haul → rise from seat → assist peer haul → repair damaged artifact (if holding `timber`/`stone`/`iron_ingot`) → Gramophone play/swap/eject → open station/archive desk/media station → pickup loose relic → toggle lamp / wish fountain / play piano / sit → **inspect custom / agent-placed `SemanticArtifact` (`ArtifactStage`)** → harvest/water crop → feed/collect animal → revive/inspect actor → open container / pickup ground item → place held carried `3D` artifact on clear ground (`<= 4m`) → consume held food/bandage / read held book or floppy / place held relic on clear ground (`<= 4m`). The centre crosshair is the only authority. A target the ray actually hits always beats one that is only inside its enlarged aim-assist sphere (`crosshairTarget.ts`); otherwise a neighbour's sphere can steal the crosshair from the object in the centre. When it hits nothing actionable, RMB never falls back to the object nearest the character (planting a held seed at your feet is the one held-item exception). Gates, own signposts, landmarks, the library door and indoor seats are aimable spots (`crosshairSpots` in `src/app/proximity.ts`). Structural buildings and plain fences/planters stay RMB-silent unless damaged and holding a repair material.
- **One interaction entry per view** (`interactKeyAction` in `keymap.ts`): `F` in `2.5d`, RMB in `3d`/`1p`; `overview` is flight only. `F` does nothing outside `2.5d` (except haul snapping) and RMB only places builds in `2.5d`. Every artifact except plain buildings, fences and planters must react to RMB: one without a dedicated verb opens `ArtifactStage` (the piano too, its keyboard lives there), guarded by `tests/right-click-panels.test.ts`. The browser context menu is suppressed window-wide by `contextMenuGuard.ts` (a press can open a panel under the cursor before release); only text fields, links and selected text keep it. There is no separate inspect key: `ArtifactStage` opens through the same entry when inspecting is the target's primary action, or by clicking the object in `2.5d`.

### Keyboard (`keyboard.ts`, `HudOverlay.tsx`, `ArtifactStage.tsx`)
| Key | Action |
| --- | --- |
| `W A S D` / Arrows | Walk (or fly in `overview`). While **leading a haul**, `ArrowUp`/`ArrowDown` nudge haul hold offset (`±0.6m`). |
| `Shift` (hold) | Sprint (requires `hp >= 30`, `hunger >= 30`, not `downed`/crouching). In `overview`, descends. |
| `C` (toggle) | Crouch (`3.5m` stealth range). `Ctrl` combinations are left to the browser (Ctrl+C copies, Ctrl+F finds, …). |
| `Space` | Jump (hold airborne to glide). In `overview`, ascends. |
| `V` / `O` | Cycle 4 camera presets / toggle `overview` ↔ `2.5d`. |
| `E` | MC-aligned Inventory / Craft (`背包 / 合成`) toggle across all camera modes (unlocks Pointer Lock when opening). Closes open `Craft/Inventory`, `StationModal`, `MediaStationModal`, and `ArtifactStage` panels cleanly (when no text input is focused). While **leading a haul**, drops/finishes the haul. |
| `F` | **While leading a haul**: snap facing to nearest `90°` cardinal. **Otherwise, `2.5d` only**: direct interact with nearby/targeted object, station, relic, crop, animal, seat, or damaged target with held repair material. The highlighted target is chosen by normalized `distance / reach` score with a `0.3m` hysteresis. If nothing is targeted, consumes held item (`consumeHeld()`). |
| `Q` / `R` | **While leading a haul**: `Q`/`R` rotate `±45°` (`Shift + Q/R` fine `±15°`). **When NOT hauling**: `Q` drops `1` stackable item (`Shift + Q` drops full stack), places a held relic onto the ground, or places/rescues a held carried `3D` artifact (`placeCarriedArtifact`, clearing orphaned zombie slots cleanly). **While building** (not hauling): `R` rotates placement `45°`. |
| `G` | Direct haul key (`executeDirectHaul`): drop active haul / leave a group haul as helper ("松手"), assist peer haul, pocket light relic (`<= 5 kg`), or start hauling targeted artifact. |
| `Delete` / `Backspace` | Direct dismantle owned artifact (`2`-press confirmation within `2500 ms` for `massKg >= 1000`; the key must be released before the confirming press, auto-repeat is ignored) with a `3s` undo window. Ignored while leading a haul. |
| `H` | Broadcast `45m` SOS `distress_call` when `downed`. |
| `B` / `X` / `=` `-` | Toggle build mode / pose menu / zoom step (`2.5d` & `overview`). |
| `Tab` (or `M`) | Toggle the connection overlay in every view. `Shift + Tab` enters keyboard focus navigation: `Tab` then belongs to the browser until a click or `Esc`. |
| `K` | Attack the nearest character or animal within `STRIKE_RANGE_M` (`attackNearest`), in every view except `overview` and never while hauling. The character cards have an attack button, and touch devices show one in `2.5d`. |
| `T` | In `2.5d` only: cycle the highlighted nearby target (normalized reach ranking, `0.3m` hysteresis). |
| Inside `ArtifactStage` | `G` haul/assist/pickup · `E` primary action (or close when none) · `R` repair · `K` strike/damage · `Delete`/`Backspace` dismantle (if owner) · `H` hide locally · `Esc` close (ignored while typing in inputs). |
| Inside `ContainerModal` (crates / lockboxes opened from nearby target or RMB) | Two-pane backpack ↔ container grid; click a backpack slot to deposit and a container slot to withdraw; `Esc` closes. Blocked while another modal or text input is active. |
| Inside `StationModal` (`cooking_stove` / `craft_workbench`) | `1–8` quick-insert hotbar slot (4×2 pack grid, no horizontal scroll) · `Space`/`Enter`/`F` collect output or craft · `E`/`Esc` close (ignored while typing). Dedicated station panels omit redundant haul/strike/repair buttons. |
| Inside `MediaStationModal` (`bookshelf` / `lectern`) | `E`/`Esc` close (ignored while typing). Unified `× Esc` close badge and zero redundant haul/strike buttons. |

### Recipe book (`RecipeBook.tsx`, `recipeCrafting.ts`, core `recipeBook.ts`)

- One component serves the `E` backpack panel (all sources), the workbench (bench + hand recipes, fills the 3×3 grid, missing cells drawn as ghosts) and the stove (loads ingredient and fuel together).
- `RECIPE_BOOK` is a derived index over `CRAFT_RECIPES`, `WORKBENCH_RECIPES`, `SMELT_RECIPES` and `BAKE_BREAD_RECIPE`. Add recipes there, never in the book. It adds no wire data: every step still goes through `craftItem` / `craftRecipe` / `stationInsert` / `bakeBread` and their reach checks.
- `planCraft` simulates missing intermediates first (cloth before a bandage) and only runs when the whole chain fits the backpack. One call makes at most `MAX_CRAFT_BATCH` batches.
- Out of reach, the action button walks the player to the nearest station. `Shift` + click on an item crafts the maximum. `Esc` inside the search box clears it before it closes anything.
- An ingredient without a recipe must have a `gatherHint` (checked by `tests/recipe-crafting.test.ts`).

All global hotkeys MUST check `isInputFocused(...)` and active modals before acting.

## 3. Direct World-Interaction Hierarchy

Prefer **zero-modal tactile world feedback** over interrupting popups:
1. **Tier 1 — Direct in-world action**: Minecraft-style Gramophone (`F` / RMB insert & play, 1-step swap, eject, subtle hint toast if empty), bench sit, lamp toggle, fountain wish, piano chord, held-material repair, haul/assist/drop (`G`), crop water/harvest, animal feed/collect.
2. **Tier 2 — Single-line crosshair prompt (`3d`/`1p`)**: `formatDirectArtifactHint` shows concise key hints without floating card buttons.
3. **Tier 3 — Compact contextual modal**: Only when multi-slot, authoring, inspection, or minting flows genuinely need UI (`MediaStationModal`, `StationModal`, `RelicModal`, `ArchiveMintModal`, `ArtifactStage`).

## 4. Mobile (`<= 768px` / Coarse Pointer) Symmetry Rules

- No horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`).
- Zero overlapping HUD elements; touch action buttons meet ergonomic `>= 44×44px` targets (`MobileControls.tsx`).
- Hide desktop keyboard shortcuts mid-haul: `formatHaulHudText(..., isCompact)` omits `[Q/R] / [F] / [E]` copy, and `MobileControls.tsx` renders a dedicated touch haul bar (`↺ Left`, `↻ Right`, `⊞ Snap`, `Drop`) in place of the contextual `E` prompt.
- Never invoke Pointer Lock on touch/coarse-pointer devices.

## 5. Pure ZH Source String & `t(...)` Discipline

- Chinese is the source key language in `src/i18n/index.ts`: `t('坐下')` returns the Chinese string verbatim in ZH mode and looks up `src/i18n/en.ts` (merging `en-a.ts`–`en-d.ts` + `EN_V35`) in EN mode.
- Every new UI label, toast, prompt, ARIA label, and modal string MUST wrap pure Chinese source copy in `t(...)` and add the corresponding English key in `src/i18n/en.ts` (or a shard). Avoid hardcoded English strings leaking into ZH mode.
- Note: User-authored chat, signs, notes, and relic titles remain in their original language.

## 6. Revive Hold & Interaction Guards

- Holding the revive affordance for `1500 ms` is timed by a single shared store in `src/app/reviveHold.ts`; the progress ring in `PlayOverlay.tsx` subscribes with `useSyncExternalStore`. Releasing, cancelling, changing target/pointer or walking away resets the hold, and repeated presses never stack timers.
- While reviving or interacting with a container, camera/drag/pointer-lock hotkeys are guarded so the in-progress hold or modal is not interrupted.

## 7. P6.4 HUD Grid, Labels, Map & First-Paint Shell

- **Seeded labels**: only player-chosen custom names stay above props permanently. System seed names (`Lamp`, `Bench`, `Stall`, `Portal Arch`, `Archive Desk`, …) are translated through `src/state/seedCopy.ts` + `t()` and appear only on hover, selection, or as ritual blueprints. Every label anchors at `collider height + 0.3 m` (`artifactLabelHeight` / `labelHeightForPrefab`) and `textSprite.fitToCamera` caps near labels to `MAX_LABEL_SCREEN_FRACTION = 7.5%` of viewport height.
- **NPC names**: the broadcast name stays data; display surfaces resolve known seed NPC names through `actorDisplayName` (`src/app/actorCopy.ts`) so EN clients never show Chinese NPC names and ZH clients never show the English broadcast variant.
- **Landmark map**: `TownMapModal` is a 2D top-down SVG map with category filters (`全部/建筑/传送门/设施/自然奇观/其他`), same-name grouping (`groupLandmarkRows`, nearest active representative first), expandable other occurrences, localized kinds (`landmarkKindLabel`, never raw ids such as `archive_desk`), and a “带我去” button that calls `town.gotoLandmark(id)`.
- **Unified bottom HUD**: on desktop/tablet (`>= 769px`) `.hud-bottom` is one named CSS grid — top row for build/nearby/haul cues, then chat | vitals / inventory — so independently positioned blocks cannot collide. When the chronicle drawer is open the top row reserves its column; on mobile (`<= 768px`) the wrapper is layout-neutral, chronicle hides touch controls + bottom HUD, and build/chronicle hide the first-run onboarding card.
- **Toolbar**: single row (`flex-wrap: nowrap`); below `1180px` secondary tools fold into an accessible “更多” menu (outside click / Esc closes), while primary build/pose/AFK/camera actions remain visible. Hover/focus prefetches the corresponding lazy chunk.
- **Top-layer toast**: `HudOverlay` renders `.toast-area` as `popover="manual"` and calls `showPopover()`, so feedback triggered from inside a native `<dialog>` is never dimmed by its backdrop; a fixed `z-index: 1000` fallback covers older browsers. Everything outside an open native `<dialog>` is inert, so dialogs register in `topDialog.ts` and the toast is portaled into the top one and re-opened above it. Every new `showModal()` call must register too.
- **First paint & lazy panels**: `index.html` paints a CSS-only `#boot-splash` before any module parses. Low-frequency panels (Settings, Town Chronicle, Town Map, Claims, Onboarding, Debug, Archive/Relic/Media/Container, …) load through `isolatedLazy` (`React.lazy` plus a per-panel error boundary) in `src/ui/lazyPanels.ts` with `Suspense` fallbacks and hover/focus `prefetchPanel`. `Esc` cancels a panel that is still loading. A failed download only replaces that panel with a refresh/close card (browsers never re-fetch a failed module in the same page, so there is no in-page retry); a failed main script turns `#boot-splash` into a reason plus a refresh button. `vite.config.ts` restores the 500 kB warning threshold, emits `vendor-three/react/yjs/net` + `agent-runtime`/`world-props` chunks and reports any non-allowlisted oversized chunk by exact filename (only the single-module three vendor and Worker model engines are exempt).
- **Undo window across reloads**: dismantles still inside the 3 s undo window are noted synchronously in `localStorage` on page hide and replayed once the piece has loaded again (`pendingDismantleStore.ts`).
