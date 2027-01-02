import { describe, expect, test } from 'vitest';
import { emptyInventory } from '../packages/core/src/protocol/items';
import { generateAllSeedArtifacts } from '../packages/core/src/index';
import type { SemanticArtifact } from '../src/types/protocol';
import { shouldBlockContextMenu } from '../src/world/controls/contextMenuGuard';
import { resolveCrosshairTarget } from '../src/world/crosshairTarget';
import { decideMcRmbAction } from '../src/world/controls/mouseControls';
import { getPrimaryActionLabel } from '../src/world/directActions';
import { createFocusNavigation, KEYMAP } from '../src/state/keymap';

const rightClick = (artifact: SemanticArtifact) => decideMcRmbAction({
  leadingHaulId: null, isSeated: false, target: { kind: 'artifact', id: artifact.artifactId, artifact, dist: 1.5 },
  inventory: emptyInventory(8), hp: 100, hunger: 100, canPlant: false, playerPos: { x: 0, z: 0 },
});
const seeds = generateAllSeedArtifacts('0_0');
const byCatalog = (id: string) => seeds.find((a) => a.catalogId === id)!;

describe('right-click opens something on every usable object', () => {
  test('the piano opens its keyboard instead of playing one chord', () => {
    const piano = byCatalog('upright_piano');
    expect(rightClick(piano)).toEqual({ type: 'inspect_artifact', artifactId: piano.artifactId });
  });

  test.each(['ballot_box', 'espresso_machine', 'campfire_hearth', 'garden_bed'])('%s opens its panel', (id) => {
    expect(rightClick(byCatalog(id)).type).toBe('inspect_artifact');
  });

  test('only plain buildings and fences stay silent, and whatever reacts also says so', () => {
    for (const a of seeds) {
      const isPlain = Boolean(a.buildingKind) || a.propKind === 'fence' || a.propKind === 'planter';
      expect(rightClick(a).type === 'noop', a.artifactId).toBe(isPlain);
      if (!isPlain && a.catalogId !== 'gramophone') expect(getPrimaryActionLabel(a, emptyInventory(8)), a.artifactId).not.toBeNull();
    }
  });
});

test.each(['painting_easel', 'plaza_microphone'])('the crosshair finds the upper half of a tall %s', (id) => {
  const artifact = byCatalog(id);
  const { x, z } = artifact.pos!;
  const look = (y: number) => resolveCrosshairTarget({
    ray: { origin: { x, y, z: z + 1.8 }, direction: { x: 0, y: 0, z: -1 } }, playerPos: { x, y: 0, z: z + 1.8 },
    artifacts: [artifact], actors: [], crops: [], animals: [],
  });
  for (const y of [0.3, 0.9, 1.5]) expect(look(y)?.id, `height ${y}`).toBe(artifact.artifactId);
  expect(look(2.2)).toBeNull();
});

describe('browser context menu', () => {
  const el = (tagName: string, extra: object = {}) => ({ tagName, closest: (sel: string) => (sel.includes(tagName.toLowerCase()) ? {} : null), ...extra }) as unknown as EventTarget;

  test('is blocked over the world, panels and dialogs', () => {
    for (const tag of ['CANVAS', 'DIV', 'BUTTON', 'DIALOG', 'HTML']) expect(shouldBlockContextMenu({ target: el(tag), startedInWorld: false, hasSelection: false }), tag).toBe(true);
    expect(shouldBlockContextMenu({ target: null, startedInWorld: false, hasSelection: false })).toBe(true);
  });

  test('stays available for typing, links and selected text', () => {
    for (const tag of ['INPUT', 'TEXTAREA', 'A']) expect(shouldBlockContextMenu({ target: el(tag), startedInWorld: false, hasSelection: false }), tag).toBe(false);
    expect(shouldBlockContextMenu({ target: el('P'), startedInWorld: false, hasSelection: true })).toBe(false);
  });

  test('a press that began in the world never opens it, even when a text field appears under the cursor', () => {
    expect(shouldBlockContextMenu({ target: el('INPUT'), startedInWorld: true, hasSelection: true })).toBe(true);
  });
});

test('Shift+Tab hands Tab to the browser until a click or Esc', () => {
  const nav = createFocusNavigation();
  const press = (code: string, shiftKey = false) => nav.onKeyDown({ code, shiftKey });
  expect(press('Tab')).toBe(false);
  expect([press('Tab', true), press('Tab'), press('KeyW'), press('Tab')]).toEqual([true, true, false, true]);
  nav.onPointerDown();
  expect(press('Tab')).toBe(false);
  press('Tab', true);
  press('Escape');
  expect(press('Tab')).toBe(false);
});

test('Tab toggles the connection overlay and target switching has its own key', () => {
  expect(KEYMAP.meshOverlay.label).toBe('Tab');
  expect(KEYMAP.meshOverlay.codes).toContain('Tab');
  const taken = Object.entries(KEYMAP).filter(([, b]) => (b.codes as readonly string[]).some((c) => (KEYMAP.switchTarget.codes as readonly string[]).includes(c)));
  expect(taken.map(([k]) => k)).toEqual(['switchTarget']);
});

describe('the crosshair picks what it is actually pointing at', () => {
  const aimAt = (id: string, from: { dx: number; dz: number }) => {
    const target = byCatalog(id).pos!;
    const origin = { x: target.x + from.dx, y: 1.62, z: target.z + from.dz };
    return resolveCrosshairTarget({
      ray: { origin, direction: { x: -from.dx, y: 0.9 - origin.y, z: -from.dz } }, playerPos: { ...origin, y: 0 },
      artifacts: seeds, actors: [], crops: [], animals: [],
    })?.id;
  };

  test.each([
    ['front', 0, 1.8], ['front right, past the market stall', 0.69, 1.66], ['behind the lamp', 1.66, -0.69],
    ['front left, past the desk', -1.27, 1.27], ['back', 0, -1.8],
  ])('neighbours never steal the piano from the %s', (_, dx, dz) => {
    expect(aimAt('upright_piano', { dx, dz })).toBe(byCatalog('upright_piano').artifactId);
  });

  test('a near miss still snaps to the closest object', () => {
    const lamp = seeds.find((a) => a.propKind === 'lamp')!;
    const { x, z } = lamp.pos!;
    const hit = resolveCrosshairTarget({
      ray: { origin: { x: x + 0.5, y: 1.5, z: z + 1.8 }, direction: { x: 0, y: 0, z: -1 } }, playerPos: { x: x + 0.5, y: 0, z: z + 1.8 },
      artifacts: [lamp], actors: [], crops: [], animals: [],
    });
    expect(hit?.id).toBe(lamp.artifactId);
  });
});
