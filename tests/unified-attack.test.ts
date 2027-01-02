import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  applyStrike, buildCoreAffordances, createSigner, generateSecretKeyHex, HEADLESS_AFFORDANCE_TAP_TOOLS, isStrikeInReach,
  mapAffordanceToTapTool, silentWorkFallback, STAGGER_DURATION_MS, STRIKE_COOLDOWN_MS, validateStrike,
  type AffordancePerception, type StrikeAttacker, type TransportAdapter,
} from '../packages/core/src/index';
import { createMemoryStorage } from '../packages/daemon/src/adapters/fileStorage';
import { createLoopbackBus } from '../packages/daemon/src/adapters/transport';
import { createDaemonCitizen } from '../packages/daemon/src/daemon';
import { createAutonomousAgentLoop } from '../packages/daemon/src/fleet/agentLoop';
import { createConcurrencyQueue } from '../packages/daemon/src/fleet/llmQueue';
import { applyAffordance, createMind, decide } from '../src/agent/engines/fsmEngine';
import { createCombat, NATIVE_RECOVER_MS, type CombatDeps } from '../src/app/combat';
import { actors, createActor, type ActorRuntime } from '../src/state/actors';
import { perception } from './helpers';

const T = 1_800_000_000_000;
const PEER = 'a'.repeat(64);
const OTHER = 'b'.repeat(64);

const attacker = (over: Partial<StrikeAttacker> = {}): StrikeAttacker =>
  ({ id: 'me', pos: { x: 0, z: 0 }, staggeredUntil: 0, lastStrikeAt: 0, stamina: 100, ...over });
const target = { id: 'you', pos: { x: 1, z: 0 } };

describe('shared attack rules', () => {
  test.each([
    ['downed', attacker({ vitalState: 'downed' }), target],
    ['staggered', attacker({ staggeredUntil: T + 1 }), target],
    ['strike_cooldown', attacker({ lastStrikeAt: T - 100 }), target],
    ['low_stamina', attacker({ stamina: 5 }), target],
    ['target_not_found', attacker(), undefined],
    ['self_target', attacker(), { ...target, id: 'me' }],
    ['target_downed', attacker(), { ...target, vitalState: 'downed' }],
    ['too_far', attacker(), { ...target, pos: { x: 3, z: 0 } }],
  ])('refuses with %s', (error, from, to) => {
    expect(validateStrike(from, to, T)).toMatchObject({ ok: false, error });
  });

  test('a heavy tool hits harder', () => {
    expect(validateStrike(attacker(), target, T)).toEqual({ ok: true, damage: 25 });
    expect(validateStrike(attacker({ heldItemId: 'hammer' }), target, T)).toEqual({ ok: true, damage: 40 });
  });

  test('breaking poise knocks out exactly once and a faraway claim does not land', () => {
    const body = { vitals: { hp: 100, hunger: 100, state: 'healthy' as const, lastVitalSyncAt: T }, poise: 40, staggeredUntil: 0, lastHitAt: 0 };
    const first = applyStrike(body, 40, T);
    expect(first).toMatchObject({ isKnockedOut: true, body: { poise: 0, staggeredUntil: T + STAGGER_DURATION_MS, vitals: { hp: 60 } } });
    expect(applyStrike(first.body, 40, T + 2_000).isKnockedOut).toBe(false);
    expect(isStrikeInReach({ x: 4, z: 0 }, { x: 0, z: 0 })).toBe(true);
    expect(isStrikeInReach({ x: 30, z: 0 }, { x: 0, z: 0 })).toBe(false);
  });
});

describe('attack choices for agents', () => {
  const menu = (over: Partial<AffordancePerception>) => buildCoreAffordances({
    name: 'n', persona: 'p', ownerPeerId: PEER, chunk: '0_0', pos: { x: 0, y: 0, z: 0 }, home: { x: 0, z: 0 }, timeLabel: '09:00',
    isTownSquare: true, nearby: [], heard: [], ruins: [], notes: [], questions: [], furniture: [], ...over,
  } as AffordancePerception, { greeted: {}, readIds: [], answeredIds: [] }, { now: T, headless: true, autonomous: true, rng: () => 0.5, planning: true });
  const bully = { id: 'bully', name: 'Bully', kind: 'agent', dist: 1.5, pos: { x: 1.5, z: 0 } };
  const boar = { id: 'boar1', species: 'boar', adult: true, love: false, yieldReady: false, dist: 2, x: 2, z: 0 };

  test('a counter-attack appears only after being hit, and maps to strike', () => {
    expect(menu({ nearby: [bully] }).some((o) => o.kind === 'strike_actor')).toBe(false);
    const option = menu({ nearby: [{ ...bully, hostile: true }] }).find((o) => o.kind === 'strike_actor')!;
    expect(mapAffordanceToTapTool(option, '', { x: 0, y: 0, z: 0 })).toEqual({ tool: 'strike', args: { targetActorId: 'bully' } });
    expect(mapAffordanceToTapTool(option, '', { x: 20, y: 0, z: 0 })?.tool).toBe('move_to');
  });

  test('hunting appears only when hungry without food', () => {
    expect(menu({ fauna: [boar], hunger: 90 }).some((o) => o.kind === 'hunt_animal')).toBe(false);
    expect(menu({ fauna: [boar], hunger: 50, pack: ['bread'] }).some((o) => o.kind === 'hunt_animal')).toBe(false);
    const option = menu({ fauna: [boar], hunger: 50 }).find((o) => o.kind === 'hunt_animal')!;
    expect(mapAffordanceToTapTool(option, '', { x: 0, y: 0, z: 0 })).toEqual({ tool: 'hunt_animal', args: { animalId: 'boar1' } });
  });

  test('violence is never the silent default, but every attack tool stays reachable', () => {
    expect(silentWorkFallback([{ kind: 'strike_actor' }, { kind: 'hunt_animal' }])).toBeUndefined();
    expect(HEADLESS_AFFORDANCE_TAP_TOOLS.has('strike') && HEADLESS_AFFORDANCE_TAP_TOOLS.has('hunt_animal')).toBe(true);
  });

  test('the browser engine strikes back and maps both options to actions', () => {
    const me = perception({ nearby: [{ ...bully, kind: 'agent', pos: { x: 1.5, y: 0, z: 0 }, hostile: true }], pos: { x: 0, y: 0, z: 0 } });
    expect(decide(me, createMind(T), T).actions).toContainEqual({ type: 'strike_actor', targetId: 'bully' });
    const far = decide({ ...me, nearby: [{ ...me.nearby[0]!, pos: { x: 6, y: 0, z: 0 }, dist: 6 }] }, createMind(T), T);
    expect(far.actions.map((a) => a.type)).toEqual(['goto', 'strike_actor']);
    const act = (kind: 'strike_actor' | 'hunt_animal') =>
      applyAffordance(me, createMind(T), { kind, index: 0, label: '', targetId: 'id1', x: 1, z: 0 }, '', T).actions;
    expect(act('strike_actor')).toEqual([{ type: 'strike_actor', targetId: 'id1' }]);
    expect(act('hunt_animal')).toEqual([{ type: 'hunt_animal', animalId: 'id1' }]);
  });
});

describe('browser combat', () => {
  const spawn = (id: string, isLocal: boolean, kind: ActorRuntime['kind'] = 'agent', x = 1) => {
    const actor = createActor({ id, ownerPeerId: isLocal ? PEER : OTHER, kind, name: id, avatarSeed: 1, pos: { x, y: 0, z: 0 } }, isLocal);
    actors.set(id, actor);
    return actor;
  };
  const setup = () => {
    const self = spawn('self', true, 'human', 0);
    let state = { stamina: 100, body: { vitals: { hp: 100, hunger: 100, state: 'healthy' as const, lastVitalSyncAt: T }, poise: 100, staggeredUntil: 0, lastHitAt: 0 } } as ReturnType<CombatDeps['readSelf']>;
    const deps = {
      self, readSelf: () => state,
      writeSelf: vi.fn<CombatDeps['writeSelf']>((body) => { state = { ...state, body }; }),
      spendSelfStamina: vi.fn<CombatDeps['spendSelfStamina']>((cost) => { state = { ...state, stamina: state.stamina - cost }; }),
      isNative: (id: string) => id.startsWith('native'), publish: vi.fn(), onKnockout: vi.fn(), onAttacked: vi.fn(),
    };
    return { self, deps, combat: createCombat(deps), selfState: () => state };
  };
  beforeEach(() => actors.clear());
  afterEach(() => actors.clear());

  const pummel = (combat: ReturnType<typeof createCombat>, by: ActorRuntime, id: string, times: number) => {
    for (let i = 0; i < times; i += 1) expect(combat.strikeAs(by, id, T + i * STRIKE_COOLDOWN_MS).ok).toBe(true);
    return T + (times - 1) * STRIKE_COOLDOWN_MS;
  };

  test('a human can beat down a locally hosted resident, who drops items and remembers', () => {
    const { self, deps, combat } = setup();
    const resident = spawn('resident', true);
    const at = pummel(combat, self, 'resident', 4);
    expect(resident).toMatchObject({ hp: 0, vitalState: 'downed', pose: 'down', isStaggered: true });
    expect(deps.onKnockout).toHaveBeenCalledOnce();
    expect(deps.publish).toHaveBeenCalledTimes(4);
    expect(combat.isHostile('resident', 'self', at)).toBe(true);
    expect(combat.isHelpless(resident)).toBe(true);
    expect(combat.strikeAs(self, 'resident', at + 5_000)).toMatchObject({ error: 'target_downed' });
    combat.tick(at + STAGGER_DURATION_MS + 1);
    expect(resident.vitalState).toBe('downed'); // 居民要等人来救
  });

  test('a resident can hit the human back under the same cooldown and stamina rules', () => {
    const { combat, selfState, deps } = setup();
    const resident = spawn('resident', true);
    pummel(combat, resident, 'self', 1);
    expect(selfState().body).toMatchObject({ poise: 75, vitals: { hp: 75 } });
    expect(combat.strikeAs(resident, 'self', T + 10)).toMatchObject({ error: 'strike_cooldown' });
    expect(deps.onAttacked).toHaveBeenCalledWith(expect.objectContaining({ id: 'self' }), 'resident', 25, true);
    expect(deps.spendSelfStamina).not.toHaveBeenCalled();
  });

  test('remote bodies are settled by their own owner; sprites are out of bounds', () => {
    const { self, combat, deps } = setup();
    const remote = spawn('remote', false);
    spawn('sprite', true, 'sprite');
    expect(combat.strikeAs(self, 'remote', T).ok).toBe(true);
    expect(remote.hp).toBeUndefined();
    expect(deps.onAttacked).not.toHaveBeenCalled();
    expect(combat.strikeAs(self, 'sprite', T + 5_000)).toMatchObject({ error: 'target_not_found' });
  });

  test('incoming strikes land only from plausible reach and only on bodies settled here', () => {
    const { combat } = setup();
    const resident = spawn('resident', true);
    spawn('remote', false);
    const from = (x: number, targetActorId: string) => combat.receive({ actorId: 'foe', targetActorId, damage: 25, pos: { x, y: 0, z: 0 } }, T);
    expect(from(50, 'resident')).toBe(false);
    expect(from(1, 'remote')).toBe(false);
    expect(from(1, 'resident')).toBe(true);
    expect(resident.hp).toBe(75);
  });

  test('ownerless natives get knocked down by every witness and recover on their own', () => {
    const { self, combat } = setup();
    const native = spawn('native_1', false);
    const at = pummel(combat, self, 'native_1', 4);
    expect(native.vitalState).toBe('downed');
    combat.tick(at + NATIVE_RECOVER_MS);
    expect(native).toMatchObject({ hp: 100, vitalState: 'healthy', pose: 'none', isStaggered: false });
  });

  test('a boar wound costs blood but leaves no grudge; departed actors are forgotten', () => {
    const { self, combat, selfState, deps } = setup();
    const resident = spawn('resident', true);
    combat.wound(self, 8, T);
    expect(selfState().body).toMatchObject({ poise: 100, vitals: { hp: 92 } });
    combat.wound(resident, 200, T);
    expect(resident).toMatchObject({ vitalState: 'downed', pose: 'down' });
    expect(deps.onAttacked).not.toHaveBeenCalled();
    Object.assign(resident, { vitalState: 'healthy', hp: 100 });
    pummel(combat, self, 'resident', 1);
    actors.delete('resident');
    combat.tick(T);
    expect(combat.isHostile('resident', 'self', T)).toBe(false);
  });
});

describe('daemon combat', () => {
  const ACTOR = (peer: string) => `${peer.slice(0, 24)}:self`;
  const setup = async () => {
    let clock = T;
    const foe = createSigner(generateSecretKeyHex(), () => clock);
    const bus = createLoopbackBus();
    const secretKeyHex = generateSecretKeyHex();
    const inner = bus.connect(createSigner(secretKeyHex).peerId);
    const foeLink = bus.connect(foe.peerId);
    await foeLink.start();
    let onTransform: ((packet: unknown, from: string) => void) | undefined;
    const transport = { ...inner, onTransform: (fn: typeof onTransform) => { onTransform = fn; return () => undefined; } } as unknown as TransportAdapter;
    const citizen = await createDaemonCitizen({
      secretKeyHex, displayName: 'Mina', chunks: ['0_0'], storage: createMemoryStorage(), transport, nativeStepMs: 0, antiEntropyMs: 0, now: () => clock,
    });
    await citizen.start();
    const { pos } = citizen.readResource('town://self') as { pos: { x: number; y: number; z: number } };
    const place = (dx: number, vitalState = 'healthy', actorId = ACTOR(foe.peerId)) => onTransform!({
      type: 'transform', actorId, ownerPeerId: foe.peerId, kind: 'agent', displayName: 'Foe', avatarSeed: 1,
      pos: { ...pos, x: pos.x + dx }, rotY: 0, anim: 'idle', ts: clock, hp: vitalState === 'downed' ? 0 : 100, vitalState,
    }, foe.peerId);
    const hit = (dx = 1, actorId = ACTOR(foe.peerId)) => foeLink.broadcast(foe.sign({
      type: 'strike', actorId, targetActorId: citizen.actorId, damage: 25, pos: { ...pos, x: pos.x + dx }, chunk: '0_0',
    }) as never);
    return { citizen, foe, place, hit, advance: (ms: number) => { clock += ms; }, strike: () => citizen.callTool('strike', { targetActorId: ACTOR(foe.peerId) }) };
  };
  const selfHp = (citizen: Awaited<ReturnType<typeof setup>>['citizen']) =>
    (citizen.readResource('town://self') as { vitals: { hp: number } }).vitals.hp;

  test('strike follows the shared rules and refuses a downed target', async () => {
    const { citizen, place, strike, advance } = await setup();
    place(1);
    expect(await strike()).toMatchObject({ ok: true, data: { damage: 25 } });
    expect(await strike()).toMatchObject({ ok: false, error: 'strike_cooldown' });
    advance(2_000);
    place(1, 'downed');
    expect(await strike()).toMatchObject({ ok: false, error: 'target_downed' });
    await citizen.stop();
  });

  test('a landed hit wakes the mind, marks the attacker and puts strike-back on the menu', async () => {
    const { citizen, place, hit, foe } = await setup();
    place(1);
    const prompts: string[] = [];
    const loop = createAutonomousAgentLoop({
      citizen, persona: 'guard', intervalSec: 600, initialDelayMs: 600_000, llmQueue: createConcurrencyQueue(1),
      generate: async (messages) => {
        prompts.push(messages.map((m) => m.content).join('\n'));
        const index = /(\d+)[^\n]*Strike back/.exec(prompts.at(-1)!)?.[1];
        return index ? `{"choiceIndex":${index},"thought":"Nobody hits me for free."}` : '{}';
      },
    });
    loop.start();
    const call = vi.spyOn(citizen, 'callTool');
    hit(60);
    expect(selfHp(citizen)).toBe(100);
    hit();
    expect(selfHp(citizen)).toBe(75);
    expect(citizen.readResource('town://nearby')).toMatchObject([{ actorId: ACTOR(foe.peerId), hostile: true }]);
    await vi.waitFor(() => expect(prompts.length).toBeGreaterThan(0));
    await vi.waitFor(() => expect(call).toHaveBeenCalledWith('strike', { targetActorId: ACTOR(foe.peerId) }));
    expect(call).toHaveBeenCalledWith('emit_thought_trace', expect.objectContaining({ summary: 'Nobody hits me for free.' }));
    loop.stop();
    await citizen.stop();
  });

  test('a second character of the same peer is listed once it attacks', async () => {
    const { citizen, place, hit, foe } = await setup();
    const resident = `${foe.peerId.slice(0, 24)}:agent1`;
    place(1);
    place(2, 'healthy', resident);
    expect(citizen.readResource('town://nearby')).toHaveLength(1);
    hit(2, resident);
    expect(citizen.readResource('town://nearby')).toMatchObject([{ actorId: ACTOR(foe.peerId) }, { actorId: resident, hostile: true }]);
    await citizen.stop();
  });
});
