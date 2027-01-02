import { describe, expect, test } from 'vitest';
import {
  buildCoreAffordances,
  mapAffordanceToTapTool,
  MAX_AFFORDANCES,
  type AffordanceArtifact,
  type AffordanceHaul,
  type AffordanceHeardLine,
  type AffordanceKind,
  type AffordanceMindState,
  type AffordanceNearbyActor,
  type AffordancePerception,
  type CoreAffordanceOption,
} from '../packages/core/src/index';
import { buildRuntimeAffordances, createMind } from '../src/agent/engines/fsmEngine';
import type { Perception } from '../src/agent/types';
import { mulberry32 } from '../src/world/random';

const NOW = 1_000_000;
const RNG = () => 0.5;
const ORIGIN = { x: 0, y: 0, z: 0 };
const MIND: AffordanceMindState = { greeted: {}, readIds: [], answeredIds: [] };

const baseMe = (patch: Partial<AffordancePerception> = {}): AffordancePerception => ({
  name: '小满',
  chunk: '0_0',
  pos: ORIGIN,
  home: { x: 0, z: 0 },
  timeLabel: '10:00',
  isTownSquare: false,
  nearby: [],
  heard: [],
  artifacts: [],
  ruins: [],
  notes: [],
  questions: [],
  furniture: [],
  ...patch,
});

const art = (
  patch: Partial<AffordanceArtifact> & Pick<AffordanceArtifact, 'artifactId'>,
): AffordanceArtifact => ({
  name: patch.artifactId,
  accessRule: 'public',
  stateText: '',
  dist: 1,
  x: 0,
  z: 1,
  ...patch,
});

const landmark = (
  artifactId: string,
  dist: number,
  tags: readonly string[] = ['warm_up'],
): AffordanceArtifact => art({
  artifactId,
  name: `地标-${artifactId}`,
  dist,
  x: dist,
  z: 0,
  tags,
});

const landmarks5 = (): AffordanceArtifact[] => [
  landmark('l1', 20),
  landmark('l2', 12),
  landmark('l3', 18),
  landmark('l4', 13),
  landmark('l5', 19),
];

const nearLamp = (artifactId: string, dist = 1.2): AffordanceArtifact => art({
  artifactId,
  name: `路灯-${artifactId}`,
  propKind: 'lamp',
  accessRule: 'public',
  stateText: 'off',
  lit: false,
  dist,
  x: dist,
  z: 0,
});

const planningMenu = (
  me: AffordancePerception,
  over: { headless?: boolean; planning?: boolean; now?: number } = {},
): CoreAffordanceOption[] => buildCoreAffordances(me, MIND, {
  now: over.now ?? NOW,
  rng: RNG,
  headless: over.headless ?? true,
  planning: over.planning ?? true,
});

const normalize = <T>(value: T): unknown => JSON.parse(JSON.stringify(value));

/* ------------------------------------------------------------------ */
/* Fixtures #1–#13 (also used by the #18 non-planning baseline)        */
/* ------------------------------------------------------------------ */

const fixture1 = (): AffordancePerception => baseMe({
  hunger: 20,
  hp: 100,
  packSlots: [{ slotIndex: 0, itemId: 'bread', qty: 1 }],
  artifacts: [art({
    artifactId: 'stove_far_1',
    name: '炉灶',
    catalogId: 'cooking_stove',
    stateText: '空闲',
    stationSummary: 'input=empty output=empty',
    dist: 12,
    x: 12,
    z: 0,
  })],
});

const fixture2 = (): AffordancePerception => baseMe({
  ownerPeerId: 'me_peer',
  hunger: 20,
  hp: 80,
  packSlots: [
    { slotIndex: 0, itemId: 'bandage', qty: 1 },
    { slotIndex: 1, itemId: 'bread', qty: 1 },
    { slotIndex: 2, itemId: 'timber', qty: 1 },
  ],
  nearby: [{ id: 'downed_2', name: '倒地的阿禾', dist: 1.2, pos: { x: 1.2, z: 0 }, vitalState: 'downed' }],
  heard: [{
    id: 'heard_2',
    fromId: 'human_2',
    fromKind: 'human',
    fromName: '阿青',
    text: '谁来帮帮我？',
    isAddressed: true,
  }],
  activeHauls: [{
    artifactId: 'haul_2',
    leaderId: 'other_peer',
    x: 6,
    z: 0,
    dist: 5,
    massKg: 40,
    totalForce: 10,
    loadRatio: 0.5,
    strain01: 0.7,
    canMove: false,
    hungerDrainPerMin: 1,
  }],
  artifacts: [
    art({ artifactId: 'damaged_2', name: '破木椅', accessRule: 'private', durabilityRatio: 0.5, dist: 1.5, x: 1.5, z: 0 }),
    ...landmarks5(),
  ],
});

const fixture3 = (): AffordancePerception => {
  const base = fixture2();
  return {
    ...base,
    nearby: [
      { id: 'friend_3', name: '阿青', kind: 'human', dist: 1, pos: { x: 0, z: 1 } },
      ...(base.nearby ?? []),
    ],
    artifacts: [...(base.artifacts ?? []), nearLamp('lamp_3')],
  };
};

const fixture4 = (): AffordancePerception => baseMe({
  artifacts: landmarks5(),
  ruins: [{ id: 'ruin_4', name: '旧井', chunk: '0_0', x: 5, z: 5 }],
  blueprints: [{ id: 'bp_4', name: '共鸣蓝图', chunk: '0_0', x: 6, z: 6 }],
});

const fixture5 = (): AffordancePerception => baseMe({
  artifacts: [
    landmark('l1', 20),
    landmark('l2', 12),
    landmark('l3', 18),
    landmark('l4', 13),
    landmark('l5', 19),
    landmark('l6', 14),
    landmark('l7', 17),
    landmark('l8', 15),
  ],
});

const fixture6 = (): AffordancePerception => baseMe({
  artifacts: [nearLamp('lamp_6', 1)],
});

const fixture7 = (): AffordancePerception => baseMe({
  artifacts: [
    art({ artifactId: 'lamp_far_7', name: '远灯', propKind: 'lamp', stateText: 'off', lit: false, dist: 10, x: 10, z: 0 }),
    art({
      artifactId: 'lamp_broken_7', name: '已拆的灯', propKind: 'lamp', stateText: 'off', lit: false,
      dist: 0.5, x: 0.5, z: 0, dismantled: true,
    }),
    art({ artifactId: 'lamp_near_7', name: '近灯', propKind: 'lamp', stateText: 'off', lit: true, dist: 1.5, x: 1.5, z: 0 }),
  ],
});

const fixture8 = (): AffordancePerception => baseMe({
  artifacts: [
    art({ artifactId: 'lamp_far_8', name: '远灯', propKind: 'lamp', stateText: 'off', lit: false, dist: 10, x: 10, z: 0 }),
  ],
});

const fixture9 = (): AffordancePerception => baseMe({
  artifacts: [
    art({ artifactId: 'lamp_edge_9', name: '边界灯', propKind: 'lamp', stateText: 'off', lit: false, dist: 2.8, x: 2.8, z: 0 }),
    art({ artifactId: 'lamp_over_9', name: '超界灯', propKind: 'lamp', stateText: 'off', lit: false, dist: 2.81, x: 2.81, z: 0 }),
  ],
});

const fixture10 = (): AffordancePerception => baseMe({
  artifacts: [art({
    artifactId: 'lamp_wide_10', name: '大范围灯', propKind: 'lamp', interactionRadius: 5,
    stateText: 'off', lit: false, dist: 4, x: 4, z: 0,
  })],
});

const fixture11 = (): AffordancePerception => baseMe({
  artifacts: [
    nearLamp('lamp_11', 1),
    art({ artifactId: 'piano_11', name: '钢琴', catalogId: 'upright_piano', dist: 1.2, x: 1.2, z: 0 }),
    art({ artifactId: 'fountain_11', name: '喷泉', propKind: 'fountain', dist: 1.4, x: 1.4, z: 0 }),
    art({ artifactId: 'bench_11', name: '长椅', propKind: 'bench', occupied: false, dist: 1.6, x: 1.6, z: 0 }),
  ],
});

const fixture12 = (): AffordancePerception => baseMe({
  packSlots: [{ slotIndex: 0, itemId: 'raw_meat', qty: 1 }],
  artifacts: [art({
    artifactId: 'stove_far_12', name: '炉灶', catalogId: 'cooking_stove',
    stateText: '空闲', stationSummary: 'input=empty output=empty', dist: 12, x: 12, z: 0,
  })],
});

const fixture13 = (): AffordancePerception => baseMe({
  artifacts: [
    art({ artifactId: 'pebble_13', name: '小石块', accessRule: 'public', stateText: '静置', massKg: 5, dist: 1, x: 1, z: 0 }),
    landmark('l13_a', 15),
    landmark('l13_b', 18),
  ],
});

const baselineInputs = (): AffordancePerception[] => [
  fixture1(), fixture2(), fixture3(), fixture4(), fixture5(), fixture6(), fixture7(),
  fixture8(), fixture9(), fixture10(), fixture11(), fixture12(), fixture13(),
];

/* ------------------------------------------------------------------ */
/* #14 deterministic artifact ordering                                 */
/* ------------------------------------------------------------------ */

const determinismArtifacts = (): AffordanceArtifact[] => [
  landmark('lm_b', 12.5, ['warm_up']),
  landmark('lm_a', 12.5, ['bake_bread', 'warm_up']),
  landmark('lm_c', 14, ['store_item', 'take_item']),
  landmark('lm_d', 16, ['read_sign']),
  landmark('lm_e', 18, ['warm_up']),
  nearLamp('lamp_14', 1),
  art({ artifactId: 'piano_14', name: '钢琴', catalogId: 'upright_piano', dist: 1.2, x: 1.2, z: 0 }),
  art({ artifactId: 'fountain_14', name: '喷泉', propKind: 'fountain', dist: 1.4, x: 1.4, z: 0 }),
  art({ artifactId: 'bench_14', name: '长椅', propKind: 'bench', occupied: false, dist: 1.6, x: 1.6, z: 0 }),
  art({
    artifactId: 'gramophone_14', name: '留声机', catalogId: 'gramophone', dist: 2.1, x: 2.1, z: 0,
    stationSummary: 'Gramophone [empty]',
  }),
  art({
    artifactId: 'shelf_14', name: '书架', catalogId: 'bookshelf', dist: 2.2, x: 2.2, z: 0,
    relic: { title: '旧书', fade01: 1 },
  }),
  art({ artifactId: 'workbench_14', name: '工作台', catalogId: 'craft_workbench', dist: 2.4, x: 2.4, z: 0 }),
];

const determinismMe = (artifacts: AffordanceArtifact[]): AffordancePerception => baseMe({
  packSlots: [
    { slotIndex: 0, itemId: 'disc_relic', qty: 1, kind: 'midi', relicTitle: '圆舞曲' },
    { slotIndex: 1, itemId: 'book_relic', qty: 1, relicId: 'relic_14', relicTitle: '旧书' },
    { slotIndex: 2, itemId: 'wheat', qty: 2 },
  ],
  artifacts,
});

/* ------------------------------------------------------------------ */
/* #17 browser / daemon / headless parity                              */
/* ------------------------------------------------------------------ */

const parityCoreMe = (): AffordancePerception => baseMe({
  isTownSquare: true,
  packSlots: [
    { slotIndex: 0, itemId: 'disc_relic', qty: 1, kind: 'midi', relicTitle: '圆舞曲' },
    { slotIndex: 1, itemId: 'book_relic', qty: 1, relicId: 'relic_17', relicTitle: '旧书' },
  ],
  artifacts: [
    landmark('p_far_1', 14, ['warm_up']),
    landmark('p_far_2', 18, ['bake_bread', 'warm_up']),
    art({
      artifactId: 'p_gramophone', name: '留声机', catalogId: 'gramophone', dist: 2, x: 2, z: 0,
      stationSummary: 'Gramophone [empty]',
    }),
    art({
      artifactId: 'p_shelf', name: '书架', catalogId: 'bookshelf', dist: 2.2, x: 2.2, z: 0,
      relic: { title: '旧书', fade01: 1 },
    }),
    nearLamp('p_lamp', 1),
    art({ artifactId: 'p_piano', name: '钢琴', catalogId: 'upright_piano', dist: 1.2, x: 1.2, z: 0 }),
    art({ artifactId: 'p_fountain', name: '喷泉', propKind: 'fountain', dist: 1.4, x: 1.4, z: 0 }),
    art({ artifactId: 'p_bench', name: '长椅', propKind: 'bench', occupied: false, dist: 1.6, x: 1.6, z: 0 }),
  ],
  notes: [{ id: 'note_17', title: '公告', body: '欢迎来到小镇', author: '镇长', isMine: false }],
  questions: [{ id: 'q_17', title: '今天几号？', body: '', author: '镇长' }],
});

const parityBrowserMe = (): Perception => {
  const core = parityCoreMe();
  return {
    ...(core as unknown as Perception),
    agentId: 'me_17',
    kind: 'agent',
    persona: '测试居民',
    isMoving: false,
    knowledge: [],
    isHushed: false,
    activity: '',
    weatherLabel: '晴',
  };
};

type SeqOption = { kind: AffordanceKind; targetId?: string; artifact?: { artifactId: string } };
const sequenceOf = (menu: readonly SeqOption[]) =>
  menu.map((option) => ({
    kind: option.kind,
    target: option.targetId ?? option.artifact?.artifactId ?? null,
  }));
const withoutReadNote = <T extends { kind: AffordanceKind }>(sequence: readonly T[]): T[] =>
  sequence.filter((entry) => entry.kind !== 'read_note');

/* ------------------------------------------------------------------ */
/* #19 seeded property scenes                                          */
/* ------------------------------------------------------------------ */

const FOOD_ITEMS = ['cooked_meat', 'bread', 'cooked_egg', 'herb_tea', 'berry'] as const;
const REVIVE_ITEMS = ['bandage', 'cooked_meat', 'bread', 'herb_tea', 'cooked_egg'] as const;
const REPAIR_ITEMS = ['timber', 'stone', 'iron_ingot'] as const;
const HEAD_KINDS: ReadonlySet<AffordanceKind> = new Set<AffordanceKind>([
  'revive_actor', 'consume_item', 'finish_haul', 'assist_haul', 'repair_artifact', 'reply', 'greet',
]);

const propertyScene = (sceneIndex: number): { me: AffordancePerception; expectedHead: AffordanceKind[] } => {
  const rand = mulberry32(0x7a00 + sceneIndex);
  const chance = (p: number) => rand() < p;
  const int = (n: number) => Math.floor(rand() * n);
  const pick = <T>(items: readonly T[]): T => items[int(items.length)]!;
  let idSeq = 0;
  const nextId = (prefix: string) => `${prefix}_${sceneIndex}_${idSeq++}`;
  const artifacts: AffordanceArtifact[] = [];

  const landmarkCount = int(6);
  for (let i = 0; i < landmarkCount; i += 1) {
    const tags: string[] = [];
    if (chance(0.5)) tags.push('warm_up');
    if (chance(0.4)) tags.push('bake_bread');
    if (chance(0.3)) tags.push('store_item');
    if (!tags.length) tags.push('read_sign');
    artifacts.push(landmark(nextId('far'), 12 + int(9), tags));
  }

  const nearKinds = ['lamp', 'piano', 'fountain', 'bench'] as const;
  const nearCount = int(5);
  for (let i = 0; i < nearCount; i += 1) {
    const kind = pick(nearKinds);
    const dist = 0.5 + rand() * 3;
    const dismantled = chance(0.15);
    if (kind === 'lamp') {
      artifacts.push(art({ artifactId: nextId('lamp'), name: '路灯', propKind: 'lamp', dist, x: dist, z: 0, stateText: 'off', lit: false, dismantled }));
    } else if (kind === 'piano') {
      artifacts.push(art({ artifactId: nextId('piano'), name: '钢琴', catalogId: 'upright_piano', dist, x: dist, z: 0, dismantled }));
    } else if (kind === 'fountain') {
      artifacts.push(art({ artifactId: nextId('fountain'), name: '喷泉', propKind: 'fountain', dist, x: dist, z: 0, dismantled }));
    } else {
      artifacts.push(art({ artifactId: nextId('bench'), name: '长椅', propKind: 'bench', occupied: false, dist, x: dist, z: 0, dismantled }));
    }
  }

  if (chance(0.6)) {
    const dist = 0.8 + rand() * 1.5;
    artifacts.push(art({ artifactId: nextId('plain'), name: '小物件', dist, x: dist, z: 0, massKg: 5, stateText: '静置' }));
  }
  const hasDamaged = chance(0.5);
  if (hasDamaged) {
    const dist = 1 + rand() * 2;
    artifacts.push(art({
      artifactId: nextId('damaged'), name: '破损物', accessRule: 'private',
      durabilityRatio: 0.3, dist, x: dist, z: 0,
    }));
  }

  const packItems: Array<{ slotIndex: number; itemId: string; qty: number }> = [];
  const addItem = (itemId: string) => {
    if (!packItems.some((slot) => slot.itemId === itemId)) packItems.push({ slotIndex: packItems.length, itemId, qty: 1 });
  };
  if (chance(0.6)) addItem(pick(FOOD_ITEMS));
  if (chance(0.3)) addItem('bandage');
  if (chance(0.5)) addItem(pick(REPAIR_ITEMS));
  if (chance(0.3)) addItem('raw_meat');
  const pack = packItems.map((slot) => slot.itemId);

  const hunger = chance(0.45) ? 15 + int(25) : 70 + int(25);
  const hp = chance(0.25) ? 30 + int(20) : 75 + int(25);

  const nearby: AffordanceNearbyActor[] = [];
  const hasDowned = chance(0.45);
  if (hasDowned) nearby.push({ id: nextId('downed'), name: '倒地居民', dist: 1 + rand() * 2, pos: { x: 1, z: 0 }, vitalState: 'downed' });
  const hasFriend = chance(0.5);
  if (hasFriend) nearby.push({ id: nextId('friend'), name: '邻居', kind: 'agent', dist: 1 + rand() * 4, pos: { x: 0, z: 1 } });

  const heard: AffordanceHeardLine[] = chance(0.45)
    ? [{ id: nextId('heard'), fromId: nextId('human'), fromKind: chance(0.5) ? 'human' : 'agent', fromName: '路人', text: '有人吗？', isAddressed: true }]
    : [];

  const activeHauls: AffordanceHaul[] = [];
  const haulRoll = rand();
  if (haulRoll < 0.3) {
    activeHauls.push({
      artifactId: nextId('haul'), leaderId: 'me_peer', x: 5, z: 0, dist: 5, massKg: 30,
      totalForce: 10, loadRatio: 0.5, strain01: 0.6, canMove: false, hungerDrainPerMin: 1,
    });
  } else if (haulRoll < 0.55) {
    activeHauls.push({
      artifactId: nextId('haul'), leaderId: 'other_peer', x: 5, z: 0, dist: 5, massKg: 30,
      totalForce: 10, loadRatio: 0.5, strain01: 0.6, canMove: false, hungerDrainPerMin: 1,
    });
  }

  const crops = chance(0.5)
    ? [
      { id: nextId('crop'), cropType: 'wheat', ripe: true, dry: false, dist: 5, x: 5, z: 0 },
      ...(chance(0.5) ? [{ id: nextId('crop'), cropType: 'herb', ripe: false, dry: true, dist: 6, x: 6, z: 0 }] : []),
    ]
    : [];
  const fauna = chance(0.4)
    ? [{ id: nextId('fauna'), species: 'chicken', adult: true, love: false, yieldReady: chance(0.5), dist: 6, x: 6, z: 0 }]
    : [];
  const resources = chance(0.4)
    ? [{ nodeId: nextId('node'), itemId: 'stone', pos: { x: 4, z: 0 }, ready: true, dist: 4 }]
    : [];
  const ruins = chance(0.3) ? [{ id: nextId('ruin'), name: '遗迹', chunk: '0_0' as const, x: 8, z: 8 }] : [];
  const blueprints = chance(0.3) ? [{ id: nextId('bp'), name: '蓝图', chunk: '0_0' as const, x: 9, z: 9 }] : [];
  const isTownSquare = chance(0.5);
  const notes = isTownSquare ? [{ id: nextId('note'), title: '公告', body: '内容', author: '镇长', isMine: false }] : [];
  const questions = isTownSquare ? [{ id: nextId('q'), title: '问题', body: '', author: '镇长' }] : [];
  const furniture = chance(0.3) ? [{ prefabId: 'bench', x: 2, z: 2 }] : [];
  const anchor = chance(0.3) ? { id: nextId('anchor'), kind: 'plaza', x: 20, z: 20 } : undefined;
  const citizenKind = chance(0.3) ? 'sovereign_citizen' : undefined;

  const expectedHead: AffordanceKind[] = [];
  if (hasDowned && REVIVE_ITEMS.some((item) => pack.includes(item))) expectedHead.push('revive_actor');
  const canEat = hunger < 45 || hp < 55;
  const food = FOOD_ITEMS.find((item) => pack.includes(item))
    ?? (hp < 55 && pack.includes('bandage') ? 'bandage' : undefined);
  if (canEat && food) expectedHead.push('consume_item');
  const ownHaul = activeHauls.some((haul) => haul.leaderId === 'me_peer');
  const assistHaul = activeHauls.some((haul) => haul.leaderId !== 'me_peer' && haul.dist <= 14 && (haul.strain01 > 0.4 || !haul.canMove));
  if (ownHaul) expectedHead.push('finish_haul');
  else if (assistHaul) expectedHead.push('assist_haul');
  if (hasDamaged && REPAIR_ITEMS.some((item) => pack.includes(item))) expectedHead.push('repair_artifact');
  if (heard.length > 0) expectedHead.push('reply');
  if (nearby.some((actor) => actor.kind !== 'sprite' && actor.dist <= 6)) expectedHead.push('greet');

  const me = baseMe({
    ownerPeerId: 'me_peer',
    hunger,
    hp,
    packSlots: packItems,
    nearby,
    heard,
    activeHauls,
    artifacts,
    crops,
    fauna,
    resources,
    ruins,
    blueprints,
    notes,
    questions,
    furniture,
    isTownSquare,
    ...(anchor ? { anchor } : {}),
    ...(citizenKind ? { citizenKind } : {}),
  });
  return { me, expectedHead };
};

/* ------------------------------------------------------------------ */
/* Tests                                                               */
/* ------------------------------------------------------------------ */

describe('P8.5B planning menu (#76 + #77)', () => {
  test('#1 urgent consume stays ahead of a 12m landmark approach', () => {
    const menu = planningMenu(fixture1());
    expect(menu[0]?.kind).toBe('consume_item');
    const approach = menu.find((option) => option.kind === 'approach_artifact');
    expect(approach).toBeDefined();
    expect(approach!.index).toBeGreaterThan(menu[0]!.index);
  });

  test('#2 urgent, cooperative, and reply layers all survive landmark pressure', () => {
    const menu = planningMenu(fixture2());
    expect(menu.slice(0, 5).map((option) => option.kind)).toEqual([
      'revive_actor', 'consume_item', 'assist_haul', 'repair_artifact', 'reply',
    ]);
    expect(menu).toHaveLength(8);
    expect(menu.at(-1)?.kind).toBe('wander');
  });

  test('#3 adding a greetable person and a near lamp yields the six-item head, lamp, then wander', () => {
    const menu = planningMenu(fixture3());
    expect(menu.slice(0, 6).map((option) => option.kind)).toEqual([
      'revive_actor', 'consume_item', 'assist_haul', 'repair_artifact', 'reply', 'greet',
    ]);
    expect(menu[6]?.kind).toBe('toggle_lamp');
    expect(menu[7]?.kind).toBe('wander');
    expect(menu).toHaveLength(8);
  });

  test('#4 five landmarks and three other actions keep five approaches, two others, and wander', () => {
    const menu = planningMenu(fixture4());
    expect(menu.filter((option) => option.kind === 'approach_artifact')).toHaveLength(5);
    expect(menu.filter((option) => option.kind !== 'approach_artifact' && option.kind !== 'wander')).toHaveLength(2);
    expect(menu.at(-1)?.kind).toBe('wander');
  });

  test('#5 eight landmarks advertise exactly the five nearest', () => {
    const menu = planningMenu(fixture5());
    const approached = menu.filter((option) => option.kind === 'approach_artifact');
    expect(approached).toHaveLength(5);
    expect(approached.map((option) => option.targetId)).toEqual(['l2', 'l4', 'l6', 'l8', 'l7']);
  });

  test('#6 a public untagged lamp one meter away is toggleable and maps to artifact_action', () => {
    const me = fixture6();
    const menu = planningMenu(me);
    const toggle = menu.find((option) => option.kind === 'toggle_lamp');
    expect(toggle).toBeDefined();
    expect(toggle?.artifact?.artifactId).toBe('lamp_6');
    expect(mapAffordanceToTapTool(toggle!, '', ORIGIN)).toEqual({
      tool: 'artifact_action',
      args: { artifactId: 'lamp_6', action: 'toggle_lamp' },
    });
  });

  test('#7 far, dismantled, and near lamps resolve to the single usable near lamp', () => {
    const menu = planningMenu(fixture7());
    const toggles = menu.filter((option) => option.kind === 'toggle_lamp');
    expect(toggles).toHaveLength(1);
    expect(toggles[0]?.artifact?.artifactId).toBe('lamp_near_7');
    expect(mapAffordanceToTapTool(toggles[0]!, '', ORIGIN)).toEqual({
      tool: 'artifact_action',
      args: { artifactId: 'lamp_near_7', action: 'toggle_lamp' },
    });
  });

  test('#8 a lamp ten meters away is never offered', () => {
    const menu = planningMenu(fixture8());
    expect(menu.some((option) => option.kind === 'toggle_lamp')).toBe(false);
  });

  test('#9 the reach boundary is inclusive at 2.8m and exclusive at 2.81m', () => {
    const both = planningMenu(fixture9());
    const toggles = both.filter((option) => option.kind === 'toggle_lamp');
    expect(toggles).toHaveLength(1);
    expect(toggles[0]?.artifact?.artifactId).toBe('lamp_edge_9');

    const overOnly = planningMenu(baseMe({
      artifacts: [art({
        artifactId: 'lamp_over_9', name: '超界灯', propKind: 'lamp', stateText: 'off', lit: false,
        dist: 2.81, x: 2.81, z: 0,
      })],
    }));
    expect(overOnly.some((option) => option.kind === 'toggle_lamp')).toBe(false);
  });

  test('#10 a larger interaction radius cannot exceed reachFor for the lamp action', () => {
    const menu = planningMenu(fixture10());
    expect(menu.some((option) => option.kind === 'toggle_lamp')).toBe(false);
  });

  test('#11 near lamp, piano, fountain, and bench produce exactly two local options', () => {
    const menu = planningMenu(fixture11());
    const localKinds = new Set<AffordanceKind>([
      'gramophone_insert', 'gramophone_toggle', 'shelf_insert', 'shelf_take',
      'toggle_lamp', 'play_piano', 'wish_fountain', 'sit',
    ]);
    const local = menu.filter((option) => localKinds.has(option.kind));
    expect(local).toHaveLength(2);
    expect(local.map((option) => option.kind)).toEqual(['toggle_lamp', 'play_piano']);
  });

  test('residents start a silent gramophone but never pause or eject one that is playing', () => {
    const kinds = (stationSummary: string, isPlaying?: boolean) => {
      const me = baseMe({ artifacts: [art({ artifactId: 'g', name: '留声机', catalogId: 'gramophone', dist: 2, x: 2, z: 0, stationSummary, ...(isPlaying === undefined ? {} : { isPlaying }) })] });
      return [true, false].flatMap((planning) =>
        buildCoreAffordances(me, { greeted: {}, readIds: [], answeredIds: [] }, { now: 0, rng: () => 0, headless: true, planning })
          .map((o) => o.kind).filter((k) => k.startsWith('gramophone')));
    };
    expect(kinds('Gramophone [playing "x" 0:01/0:08]')).toEqual([]);
    expect(kinds('', true)).toEqual([]);
    expect(kinds('Gramophone [paused "x" 0:01/0:08]')).toEqual(['gramophone_toggle', 'gramophone_toggle', 'gramophone_eject']);
  });

  test('#12 a 12m stove hides station actions and baking even with raw meat packed', () => {
    const menu = planningMenu(fixture12());
    expect(menu.some((option) => ['station_insert', 'station_take', 'bake_bread'].includes(option.kind))).toBe(false);
  });

  test('#13 a near light haulable object hides start_haul and exposes one trailing mutate_artifact', () => {
    const menu = planningMenu(fixture13());
    expect(menu.some((option) => option.kind === 'start_haul')).toBe(false);
    const mutations = menu.filter((option) => option.kind === 'mutate_artifact');
    expect(mutations).toHaveLength(1);
    expect(mutations[0]?.artifact?.artifactId).toBe('pebble_13');
    const approachIndexes = menu.filter((option) => option.kind === 'approach_artifact').map((option) => option.index);
    expect(approachIndexes.length).toBeGreaterThan(0);
    for (const index of approachIndexes) expect(mutations[0]!.index).toBeGreaterThan(index);
  });

  test('#14 twenty artifact permutations produce deeply equal planning menus', () => {
    const base = determinismArtifacts();
    const snapshots: string[] = [];
    for (let run = 0; run < 20; run += 1) {
      const shuffled = [...base];
      const shuffleRng = mulberry32(0x9000 + run);
      for (let i = shuffled.length - 1; i > 0; i -= 1) {
        const j = Math.floor(shuffleRng() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
      }
      const menu = planningMenu(determinismMe(shuffled));
      snapshots.push(JSON.stringify(menu));
    }
    expect(new Set(snapshots).size).toBe(1);
    expect(snapshots).toHaveLength(20);
  });

  test('#15 equal-distance landmarks sort by artifactId ascending', () => {
    const menu = planningMenu(baseMe({
      artifacts: [landmark('zeta_15', 12), landmark('alpha_15', 12)],
    }));
    expect(menu.filter((option) => option.kind === 'approach_artifact').map((option) => option.targetId))
      .toEqual(['alpha_15', 'zeta_15']);
  });

  test('#16 a downed citizen only receives distress_call', () => {
    const menu = planningMenu(baseMe({
      vitalState: 'downed',
      hp: 20,
      artifacts: [...landmarks5(), nearLamp('lamp_16', 1)],
    }));
    expect(menu.map((option) => option.kind)).toEqual(['distress_call']);
  });

  test('#17 headless, visible, browser runtime, and daemon planning menus share one kind/target sequence except read_note', () => {
    const coreHeadless = planningMenu(parityCoreMe(), { headless: true });
    const coreVisible = planningMenu(parityCoreMe(), { headless: false });
    const browser = buildRuntimeAffordances(parityBrowserMe(), createMind(NOW), NOW, { planning: true, rng: RNG });
    const daemon = buildCoreAffordances(parityCoreMe(), MIND, {
      now: NOW, rng: RNG, headless: true, autonomous: true, shouldInitiate: () => true, planning: true,
    });

    const headlessSeq = sequenceOf(coreHeadless);
    const visibleSeq = sequenceOf(coreVisible);
    const browserSeq = sequenceOf(browser);
    const daemonSeq = sequenceOf(daemon);

    expect(visibleSeq.some((entry) => entry.kind === 'read_note')).toBe(true);
    expect(browserSeq.some((entry) => entry.kind === 'read_note')).toBe(true);
    expect(headlessSeq.some((entry) => entry.kind === 'read_note')).toBe(false);
    expect(daemonSeq.some((entry) => entry.kind === 'read_note')).toBe(false);

    expect(withoutReadNote(headlessSeq)).toEqual(withoutReadNote(visibleSeq));
    expect(withoutReadNote(browserSeq)).toEqual(withoutReadNote(daemonSeq));
    expect(withoutReadNote(browserSeq)).toEqual(withoutReadNote(visibleSeq));
    expect(withoutReadNote(daemonSeq)).toEqual(withoutReadNote(headlessSeq));
  });

  test('#18 non-planning output for inputs #1–#13 matches the pre-change snapshot exactly', () => {
    const menus = baselineInputs().map((me) => normalize(planningMenu(me, { planning: false })));
    expect(menus).toEqual(PRE_CHANGE_NON_PLANNING_BASELINES);
  });

  test('#19 seeded property scenes satisfy menu shape, layer, and exit invariants', () => {
    for (let scene = 0; scene < 300; scene += 1) {
      const { me, expectedHead } = propertyScene(scene);
      const menu = buildCoreAffordances(me, MIND, {
        now: NOW, rng: mulberry32(0xbeef + scene), headless: true, planning: true,
      });
      expect(menu.length, `scene ${scene} length`).toBeLessThanOrEqual(MAX_AFFORDANCES);
      expect(menu.map((option) => option.index), `scene ${scene} indexes`)
        .toEqual(menu.map((_, index) => index));
      expect(menu.slice(0, expectedHead.length).map((option) => option.kind), `scene ${scene} head prefix`)
        .toEqual(expectedHead);
      expect(menu.filter((option) => HEAD_KINDS.has(option.kind)).map((option) => option.kind), `scene ${scene} head set`)
        .toEqual(expectedHead);
      expect(
        menu.some((option) => ['start_haul', 'station_insert', 'station_take', 'gramophone_eject'].includes(option.kind)),
        `scene ${scene} hidden kinds`,
      ).toBe(false);
      const wanders = menu.filter((option) => option.kind === 'wander');
      expect(wanders.length, `scene ${scene} wander count`).toBeLessThanOrEqual(1);
      if (wanders.length > 0) expect(menu.at(-1)?.kind, `scene ${scene} wander last`).toBe('wander');
    }
  });
});

const PRE_CHANGE_NON_PLANNING_BASELINES: readonly unknown[] = [
  [
    {
      "kind": "consume_item",
      "label": "Use bread to recover vitals",
      "itemId": "bread",
      "index": 0
    },
    {
      "kind": "mutate_artifact",
      "label": "Interact with artifact \"炉灶\" (state: \"空闲\")",
      "requiresSpeech": true,
      "artifact": {
        "name": "炉灶",
        "accessRule": "public",
        "stateText": "空闲",
        "dist": 12,
        "x": 12,
        "z": 0,
        "artifactId": "stove_far_1",
        "catalogId": "cooking_stove",
        "stationSummary": "input=empty output=empty"
      },
      "index": 1
    },
    {
      "kind": "build_blueprint",
      "label": "Build blueprint \"plaza_arch\" nearby",
      "blueprintId": "plaza_arch",
      "index": 2
    },
    {
      "kind": "create_artifact",
      "label": "Create a small interactive artifact nearby",
      "requiresSpeech": true,
      "index": 3
    },
    {
      "kind": "place_voxel",
      "label": "Place a voxel block at (8, 0, 8)",
      "voxelPos": {
        "x": 8,
        "y": 0,
        "z": 8,
        "material": 4
      },
      "index": 4
    },
    {
      "kind": "wander",
      "label": "Stroll around and observe the plaza",
      "index": 5
    }
  ],
  [
    {
      "kind": "revive_actor",
      "label": "Revive downed 倒地的阿禾 with bandage",
      "targetId": "downed_2",
      "targetName": "倒地的阿禾",
      "itemId": "bandage",
      "x": 1.2,
      "z": 0,
      "index": 0
    },
    {
      "kind": "consume_item",
      "label": "Use bread to recover vitals",
      "itemId": "bread",
      "index": 1
    },
    {
      "kind": "assist_haul",
      "label": "Help haul haul_2 (70% strain)",
      "targetId": "haul_2",
      "x": 6,
      "z": 0,
      "index": 2
    },
    {
      "kind": "repair_artifact",
      "label": "Repair 破木椅 (50% HP) with timber",
      "artifact": {
        "name": "破木椅",
        "accessRule": "private",
        "stateText": "",
        "dist": 1.5,
        "x": 1.5,
        "z": 0,
        "artifactId": "damaged_2",
        "durabilityRatio": 0.5
      },
      "itemId": "timber",
      "index": 3
    },
    {
      "kind": "reply",
      "label": "Reply to 阿青: \"谁来帮帮我？\"",
      "requiresSpeech": true,
      "targetName": "阿青",
      "targetId": "human_2",
      "line": {
        "id": "heard_2",
        "fromId": "human_2",
        "fromKind": "human",
        "fromName": "阿青",
        "text": "谁来帮帮我？",
        "isAddressed": true
      },
      "index": 4
    },
    {
      "kind": "greet",
      "label": "Wave and greet 倒地的阿禾 nearby",
      "requiresSpeech": true,
      "targetName": "倒地的阿禾",
      "targetId": "downed_2",
      "index": 5
    },
    {
      "kind": "build_blueprint",
      "label": "Build blueprint \"plaza_arch\" nearby",
      "blueprintId": "plaza_arch",
      "index": 6
    },
    {
      "kind": "wander",
      "label": "Stroll around and observe the plaza",
      "index": 7
    }
  ],
  [
    {
      "kind": "revive_actor",
      "label": "Revive downed 倒地的阿禾 with bandage",
      "targetId": "downed_2",
      "targetName": "倒地的阿禾",
      "itemId": "bandage",
      "x": 1.2,
      "z": 0,
      "index": 0
    },
    {
      "kind": "consume_item",
      "label": "Use bread to recover vitals",
      "itemId": "bread",
      "index": 1
    },
    {
      "kind": "assist_haul",
      "label": "Help haul haul_2 (70% strain)",
      "targetId": "haul_2",
      "x": 6,
      "z": 0,
      "index": 2
    },
    {
      "kind": "repair_artifact",
      "label": "Repair 破木椅 (50% HP) with timber",
      "artifact": {
        "name": "破木椅",
        "accessRule": "private",
        "stateText": "",
        "dist": 1.5,
        "x": 1.5,
        "z": 0,
        "artifactId": "damaged_2",
        "durabilityRatio": 0.5
      },
      "itemId": "timber",
      "index": 3
    },
    {
      "kind": "reply",
      "label": "Reply to 阿青: \"谁来帮帮我？\"",
      "requiresSpeech": true,
      "targetName": "阿青",
      "targetId": "human_2",
      "line": {
        "id": "heard_2",
        "fromId": "human_2",
        "fromKind": "human",
        "fromName": "阿青",
        "text": "谁来帮帮我？",
        "isAddressed": true
      },
      "index": 4
    },
    {
      "kind": "toggle_lamp",
      "label": "Light street lamp",
      "artifact": {
        "name": "路灯-lamp_3",
        "accessRule": "public",
        "stateText": "off",
        "dist": 1.2,
        "x": 1.2,
        "z": 0,
        "artifactId": "lamp_3",
        "propKind": "lamp",
        "lit": false
      },
      "index": 5
    },
    {
      "kind": "mutate_artifact",
      "label": "Interact with artifact \"路灯-lamp_3\" (state: \"off\")",
      "requiresSpeech": true,
      "artifact": {
        "name": "路灯-lamp_3",
        "accessRule": "public",
        "stateText": "off",
        "dist": 1.2,
        "x": 1.2,
        "z": 0,
        "artifactId": "lamp_3",
        "propKind": "lamp",
        "lit": false
      },
      "index": 6
    },
    {
      "kind": "greet",
      "label": "Wave and greet 阿青 nearby",
      "requiresSpeech": true,
      "targetName": "阿青",
      "targetId": "friend_3",
      "index": 7
    }
  ],
  [
    {
      "kind": "restore_ruin",
      "label": "Inspect and restore fading ruin \"旧井\"",
      "ruin": {
        "id": "ruin_4",
        "name": "旧井",
        "chunk": "0_0",
        "x": 5,
        "z": 5
      },
      "index": 0
    },
    {
      "kind": "join_ritual",
      "label": "Join the resonance circle for blueprint \"共鸣蓝图\"",
      "blueprint": {
        "id": "bp_4",
        "name": "共鸣蓝图",
        "chunk": "0_0",
        "x": 6,
        "z": 6
      },
      "index": 1
    },
    {
      "kind": "build_blueprint",
      "label": "Build blueprint \"plaza_arch\" nearby",
      "blueprintId": "plaza_arch",
      "index": 2
    },
    {
      "kind": "create_artifact",
      "label": "Create a small interactive artifact nearby",
      "requiresSpeech": true,
      "index": 3
    },
    {
      "kind": "place_voxel",
      "label": "Place a voxel block at (8, 0, 8)",
      "voxelPos": {
        "x": 8,
        "y": 0,
        "z": 8,
        "material": 4
      },
      "index": 4
    },
    {
      "kind": "wander",
      "label": "Stroll around and observe the plaza",
      "index": 5
    }
  ],
  [
    {
      "kind": "build_blueprint",
      "label": "Build blueprint \"plaza_arch\" nearby",
      "blueprintId": "plaza_arch",
      "index": 0
    },
    {
      "kind": "create_artifact",
      "label": "Create a small interactive artifact nearby",
      "requiresSpeech": true,
      "index": 1
    },
    {
      "kind": "place_voxel",
      "label": "Place a voxel block at (8, 0, 8)",
      "voxelPos": {
        "x": 8,
        "y": 0,
        "z": 8,
        "material": 4
      },
      "index": 2
    },
    {
      "kind": "wander",
      "label": "Stroll around and observe the plaza",
      "index": 3
    }
  ],
  [
    {
      "kind": "toggle_lamp",
      "label": "Light street lamp",
      "artifact": {
        "name": "路灯-lamp_6",
        "accessRule": "public",
        "stateText": "off",
        "dist": 1,
        "x": 1,
        "z": 0,
        "artifactId": "lamp_6",
        "propKind": "lamp",
        "lit": false
      },
      "index": 0
    },
    {
      "kind": "mutate_artifact",
      "label": "Interact with artifact \"路灯-lamp_6\" (state: \"off\")",
      "requiresSpeech": true,
      "artifact": {
        "name": "路灯-lamp_6",
        "accessRule": "public",
        "stateText": "off",
        "dist": 1,
        "x": 1,
        "z": 0,
        "artifactId": "lamp_6",
        "propKind": "lamp",
        "lit": false
      },
      "index": 1
    },
    {
      "kind": "start_haul",
      "label": "Haul 路灯-lamp_6",
      "artifact": {
        "name": "路灯-lamp_6",
        "accessRule": "public",
        "stateText": "off",
        "dist": 1,
        "x": 1,
        "z": 0,
        "artifactId": "lamp_6",
        "propKind": "lamp",
        "lit": false
      },
      "index": 2
    },
    {
      "kind": "build_blueprint",
      "label": "Build blueprint \"plaza_arch\" nearby",
      "blueprintId": "plaza_arch",
      "index": 3
    },
    {
      "kind": "create_artifact",
      "label": "Create a small interactive artifact nearby",
      "requiresSpeech": true,
      "index": 4
    },
    {
      "kind": "place_voxel",
      "label": "Place a voxel block at (8, 0, 8)",
      "voxelPos": {
        "x": 8,
        "y": 0,
        "z": 8,
        "material": 4
      },
      "index": 5
    },
    {
      "kind": "wander",
      "label": "Stroll around and observe the plaza",
      "index": 6
    }
  ],
  [
    {
      "kind": "toggle_lamp",
      "label": "Light street lamp",
      "artifact": {
        "name": "远灯",
        "accessRule": "public",
        "stateText": "off",
        "dist": 10,
        "x": 10,
        "z": 0,
        "artifactId": "lamp_far_7",
        "propKind": "lamp",
        "lit": false
      },
      "index": 0
    },
    {
      "kind": "mutate_artifact",
      "label": "Interact with artifact \"已拆的灯\" (state: \"off\")",
      "requiresSpeech": true,
      "artifact": {
        "name": "已拆的灯",
        "accessRule": "public",
        "stateText": "off",
        "dist": 0.5,
        "x": 0.5,
        "z": 0,
        "artifactId": "lamp_broken_7",
        "propKind": "lamp",
        "lit": false,
        "dismantled": true
      },
      "index": 1
    },
    {
      "kind": "start_haul",
      "label": "Haul 已拆的灯",
      "artifact": {
        "name": "已拆的灯",
        "accessRule": "public",
        "stateText": "off",
        "dist": 0.5,
        "x": 0.5,
        "z": 0,
        "artifactId": "lamp_broken_7",
        "propKind": "lamp",
        "lit": false,
        "dismantled": true
      },
      "index": 2
    },
    {
      "kind": "build_blueprint",
      "label": "Build blueprint \"plaza_arch\" nearby",
      "blueprintId": "plaza_arch",
      "index": 3
    },
    {
      "kind": "create_artifact",
      "label": "Create a small interactive artifact nearby",
      "requiresSpeech": true,
      "index": 4
    },
    {
      "kind": "place_voxel",
      "label": "Place a voxel block at (8, 0, 8)",
      "voxelPos": {
        "x": 8,
        "y": 0,
        "z": 8,
        "material": 4
      },
      "index": 5
    },
    {
      "kind": "wander",
      "label": "Stroll around and observe the plaza",
      "index": 6
    }
  ],
  [
    {
      "kind": "toggle_lamp",
      "label": "Light street lamp",
      "artifact": {
        "name": "远灯",
        "accessRule": "public",
        "stateText": "off",
        "dist": 10,
        "x": 10,
        "z": 0,
        "artifactId": "lamp_far_8",
        "propKind": "lamp",
        "lit": false
      },
      "index": 0
    },
    {
      "kind": "build_blueprint",
      "label": "Build blueprint \"plaza_arch\" nearby",
      "blueprintId": "plaza_arch",
      "index": 1
    },
    {
      "kind": "create_artifact",
      "label": "Create a small interactive artifact nearby",
      "requiresSpeech": true,
      "index": 2
    },
    {
      "kind": "place_voxel",
      "label": "Place a voxel block at (8, 0, 8)",
      "voxelPos": {
        "x": 8,
        "y": 0,
        "z": 8,
        "material": 4
      },
      "index": 3
    },
    {
      "kind": "wander",
      "label": "Stroll around and observe the plaza",
      "index": 4
    }
  ],
  [
    {
      "kind": "toggle_lamp",
      "label": "Light street lamp",
      "artifact": {
        "name": "边界灯",
        "accessRule": "public",
        "stateText": "off",
        "dist": 2.8,
        "x": 2.8,
        "z": 0,
        "artifactId": "lamp_edge_9",
        "propKind": "lamp",
        "lit": false
      },
      "index": 0
    },
    {
      "kind": "mutate_artifact",
      "label": "Interact with artifact \"边界灯\" (state: \"off\")",
      "requiresSpeech": true,
      "artifact": {
        "name": "边界灯",
        "accessRule": "public",
        "stateText": "off",
        "dist": 2.8,
        "x": 2.8,
        "z": 0,
        "artifactId": "lamp_edge_9",
        "propKind": "lamp",
        "lit": false
      },
      "index": 1
    },
    {
      "kind": "start_haul",
      "label": "Haul 边界灯",
      "artifact": {
        "name": "边界灯",
        "accessRule": "public",
        "stateText": "off",
        "dist": 2.8,
        "x": 2.8,
        "z": 0,
        "artifactId": "lamp_edge_9",
        "propKind": "lamp",
        "lit": false
      },
      "index": 2
    },
    {
      "kind": "build_blueprint",
      "label": "Build blueprint \"plaza_arch\" nearby",
      "blueprintId": "plaza_arch",
      "index": 3
    },
    {
      "kind": "create_artifact",
      "label": "Create a small interactive artifact nearby",
      "requiresSpeech": true,
      "index": 4
    },
    {
      "kind": "place_voxel",
      "label": "Place a voxel block at (8, 0, 8)",
      "voxelPos": {
        "x": 8,
        "y": 0,
        "z": 8,
        "material": 4
      },
      "index": 5
    },
    {
      "kind": "wander",
      "label": "Stroll around and observe the plaza",
      "index": 6
    }
  ],
  [
    {
      "kind": "toggle_lamp",
      "label": "Light street lamp",
      "artifact": {
        "name": "大范围灯",
        "accessRule": "public",
        "stateText": "off",
        "dist": 4,
        "x": 4,
        "z": 0,
        "artifactId": "lamp_wide_10",
        "propKind": "lamp",
        "interactionRadius": 5,
        "lit": false
      },
      "index": 0
    },
    {
      "kind": "mutate_artifact",
      "label": "Interact with artifact \"大范围灯\" (state: \"off\")",
      "requiresSpeech": true,
      "artifact": {
        "name": "大范围灯",
        "accessRule": "public",
        "stateText": "off",
        "dist": 4,
        "x": 4,
        "z": 0,
        "artifactId": "lamp_wide_10",
        "propKind": "lamp",
        "interactionRadius": 5,
        "lit": false
      },
      "index": 1
    },
    {
      "kind": "start_haul",
      "label": "Haul 大范围灯",
      "artifact": {
        "name": "大范围灯",
        "accessRule": "public",
        "stateText": "off",
        "dist": 4,
        "x": 4,
        "z": 0,
        "artifactId": "lamp_wide_10",
        "propKind": "lamp",
        "interactionRadius": 5,
        "lit": false
      },
      "index": 2
    },
    {
      "kind": "build_blueprint",
      "label": "Build blueprint \"plaza_arch\" nearby",
      "blueprintId": "plaza_arch",
      "index": 3
    },
    {
      "kind": "create_artifact",
      "label": "Create a small interactive artifact nearby",
      "requiresSpeech": true,
      "index": 4
    },
    {
      "kind": "place_voxel",
      "label": "Place a voxel block at (8, 0, 8)",
      "voxelPos": {
        "x": 8,
        "y": 0,
        "z": 8,
        "material": 4
      },
      "index": 5
    },
    {
      "kind": "wander",
      "label": "Stroll around and observe the plaza",
      "index": 6
    }
  ],
  [
    {
      "kind": "toggle_lamp",
      "label": "Light street lamp",
      "artifact": {
        "name": "路灯-lamp_11",
        "accessRule": "public",
        "stateText": "off",
        "dist": 1,
        "x": 1,
        "z": 0,
        "artifactId": "lamp_11",
        "propKind": "lamp",
        "lit": false
      },
      "index": 0
    },
    {
      "kind": "wish_fountain",
      "label": "Make a wish at the fountain",
      "artifact": {
        "name": "喷泉",
        "accessRule": "public",
        "stateText": "",
        "dist": 1.4,
        "x": 1.4,
        "z": 0,
        "artifactId": "fountain_11",
        "propKind": "fountain"
      },
      "index": 1
    },
    {
      "kind": "play_piano",
      "label": "Play a short melody on the piano",
      "artifact": {
        "name": "钢琴",
        "accessRule": "public",
        "stateText": "",
        "dist": 1.2,
        "x": 1.2,
        "z": 0,
        "artifactId": "piano_11",
        "catalogId": "upright_piano"
      },
      "index": 2
    },
    {
      "kind": "sit",
      "label": "Sit on the nearby bench",
      "artifact": {
        "name": "长椅",
        "accessRule": "public",
        "stateText": "",
        "dist": 1.6,
        "x": 1.6,
        "z": 0,
        "artifactId": "bench_11",
        "propKind": "bench",
        "occupied": false
      },
      "index": 3
    },
    {
      "kind": "mutate_artifact",
      "label": "Interact with artifact \"钢琴\" (state: \"\")",
      "requiresSpeech": true,
      "artifact": {
        "name": "钢琴",
        "accessRule": "public",
        "stateText": "",
        "dist": 1.2,
        "x": 1.2,
        "z": 0,
        "artifactId": "piano_11",
        "catalogId": "upright_piano"
      },
      "index": 4
    },
    {
      "kind": "start_haul",
      "label": "Haul 路灯-lamp_11",
      "artifact": {
        "name": "路灯-lamp_11",
        "accessRule": "public",
        "stateText": "off",
        "dist": 1,
        "x": 1,
        "z": 0,
        "artifactId": "lamp_11",
        "propKind": "lamp",
        "lit": false
      },
      "index": 5
    },
    {
      "kind": "build_blueprint",
      "label": "Build blueprint \"plaza_arch\" nearby",
      "blueprintId": "plaza_arch",
      "index": 6
    },
    {
      "kind": "wander",
      "label": "Stroll around and observe the plaza",
      "index": 7
    }
  ],
  [
    {
      "kind": "station_insert",
      "label": "Load raw_meat into cooking stove",
      "artifact": {
        "name": "炉灶",
        "accessRule": "public",
        "stateText": "空闲",
        "dist": 12,
        "x": 12,
        "z": 0,
        "artifactId": "stove_far_12",
        "catalogId": "cooking_stove",
        "stationSummary": "input=empty output=empty"
      },
      "itemId": "raw_meat",
      "stationSlot": "input",
      "index": 0
    },
    {
      "kind": "mutate_artifact",
      "label": "Interact with artifact \"炉灶\" (state: \"空闲\")",
      "requiresSpeech": true,
      "artifact": {
        "name": "炉灶",
        "accessRule": "public",
        "stateText": "空闲",
        "dist": 12,
        "x": 12,
        "z": 0,
        "artifactId": "stove_far_12",
        "catalogId": "cooking_stove",
        "stationSummary": "input=empty output=empty"
      },
      "index": 1
    },
    {
      "kind": "build_blueprint",
      "label": "Build blueprint \"plaza_arch\" nearby",
      "blueprintId": "plaza_arch",
      "index": 2
    },
    {
      "kind": "create_artifact",
      "label": "Create a small interactive artifact nearby",
      "requiresSpeech": true,
      "index": 3
    },
    {
      "kind": "place_voxel",
      "label": "Place a voxel block at (8, 0, 8)",
      "voxelPos": {
        "x": 8,
        "y": 0,
        "z": 8,
        "material": 4
      },
      "index": 4
    },
    {
      "kind": "wander",
      "label": "Stroll around and observe the plaza",
      "index": 5
    }
  ],
  [
    {
      "kind": "mutate_artifact",
      "label": "Interact with artifact \"小石块\" (state: \"静置\")",
      "requiresSpeech": true,
      "artifact": {
        "name": "小石块",
        "accessRule": "public",
        "stateText": "静置",
        "dist": 1,
        "x": 1,
        "z": 0,
        "artifactId": "pebble_13",
        "massKg": 5
      },
      "index": 0
    },
    {
      "kind": "start_haul",
      "label": "Haul 小石块",
      "artifact": {
        "name": "小石块",
        "accessRule": "public",
        "stateText": "静置",
        "dist": 1,
        "x": 1,
        "z": 0,
        "artifactId": "pebble_13",
        "massKg": 5
      },
      "index": 1
    },
    {
      "kind": "build_blueprint",
      "label": "Build blueprint \"plaza_arch\" nearby",
      "blueprintId": "plaza_arch",
      "index": 2
    },
    {
      "kind": "create_artifact",
      "label": "Create a small interactive artifact nearby",
      "requiresSpeech": true,
      "index": 3
    },
    {
      "kind": "place_voxel",
      "label": "Place a voxel block at (8, 0, 8)",
      "voxelPos": {
        "x": 8,
        "y": 0,
        "z": 8,
        "material": 4
      },
      "index": 4
    },
    {
      "kind": "wander",
      "label": "Stroll around and observe the plaza",
      "index": 5
    }
  ]
];
