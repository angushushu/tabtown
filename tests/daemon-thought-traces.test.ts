import { describe, expect, test } from 'vitest';
import { createSigner, generateSecretKeyHex, type SignedEnvelope, type ThoughtTracePayload, type TransportAdapter } from '../packages/core/src/index';
import { createMemoryStorage } from '../packages/daemon/src/adapters/fileStorage';
import { createLoopbackBus } from '../packages/daemon/src/adapters/transport';
import { createDaemonCitizen } from '../packages/daemon/src/daemon';
import { createAutonomousAgentLoop, traceSummaryOf } from '../packages/daemon/src/fleet/agentLoop';
import { createConcurrencyQueue } from '../packages/daemon/src/fleet/llmQueue';

type Sent = { to: string | null; payload: ThoughtTracePayload };
const LATE_PEER = 'c'.repeat(64);

const setup = async (transparency?: 'open_mind' | 'fog') => {
  const secretKeyHex = generateSecretKeyHex();
  const inner = createLoopbackBus().connect(createSigner(secretKeyHex).peerId);
  const sent: Sent[] = [];
  const note = (to: string | null, env: SignedEnvelope<unknown>) => {
    const payload = env.payload as ThoughtTracePayload;
    if (payload.type === 'thought_trace') sent.push({ to, payload });
  };
  let linkUp: ((peerId: string, meta: { interest: string[] }) => void) | undefined;
  let clock = 1_800_000_000_000;
  const transport = {
    ...inner,
    broadcast: (env: SignedEnvelope<unknown>) => { note(null, env); inner.broadcast(env); },
    send: (to: string, env: SignedEnvelope<unknown>) => { note(to, env); },
    onLinkUp: (fn: typeof linkUp) => { linkUp = fn; return () => { linkUp = undefined; }; },
  } as unknown as TransportAdapter;
  const citizen = await createDaemonCitizen({
    secretKeyHex, displayName: 'Mina', chunks: ['0_0'], storage: createMemoryStorage(), transport,
    nativeStepMs: 0, antiEntropyMs: 0, now: () => clock, ...(transparency ? { transparency } : {}),
  });
  await citizen.start();
  return { citizen, sent, join: () => linkUp?.(LATE_PEER, { interest: [] }), advance: (ms: number) => { clock += ms; } };
};

const loopWith = (citizen: Awaited<ReturnType<typeof setup>>['citizen'], reply: string) => createAutonomousAgentLoop({
  citizen, persona: 'baker', intervalSec: 60, llmQueue: createConcurrencyQueue(1), generate: async () => reply,
});

describe('daemon citizens publish their mind', () => {
  test('every autonomous decision broadcasts the thought behind it', async () => {
    const { citizen, sent } = await setup();
    await loopWith(citizen, JSON.stringify({ tool: 'move_to', args: { x: 3, z: 4 }, thought: 'The oven is cold, I will fetch timber.' })).tickOnce();
    expect(sent.map((s) => s.payload.summary)).toEqual(['The oven is cold, I will fetch timber.']);
    await citizen.stop();
  });

  test('inline reasoning and silent observations are published too', async () => {
    const { citizen, sent } = await setup();
    await loopWith(citizen, '<think>Nobody is around yet.</think>{"tool":"move_to","args":{"x":2,"z":2}}').tickOnce();
    await loopWith(citizen, '{"thought":"I would rather listen for a while."}').tickOnce();
    expect(sent.map((s) => s.payload.summary)).toEqual(['Nobody is around yet.', 'I would rather listen for a while.']);
    await citizen.stop();
  });

  test('a model that says nothing still shows what it decided to do', () => {
    expect(traceSummaryOf(undefined, { tool: 'artifact_action', args: { action: 'bake_bread', artifactId: 'stove_1' } })).toBe('bake_bread stove_1');
    expect(traceSummaryOf(null, { tool: 'move_to', args: { x: 1, z: -2 } })).toBe('move_to (1.0, -2.0)');
    expect(traceSummaryOf('', undefined)).toBe('');
  });

  test('visitors who arrive later receive the recent traces directly', async () => {
    const { citizen, sent, join } = await setup();
    for (let i = 0; i < 12; i += 1) await citizen.callTool('emit_thought_trace', { summary: `thought ${i}`, activeGoal: 'baking' });
    sent.length = 0;
    join();
    expect(sent.every((s) => s.to === LATE_PEER)).toBe(true);
    expect(sent.map((s) => s.payload.summary)).toEqual(Array.from({ length: 8 }, (_, i) => `thought ${i + 4}`));
    await citizen.stop();
  });

  test('MCP-driven actions leave a trace without flooding or overriding an explicit one', async () => {
    const { citizen, sent, advance } = await setup();
    await citizen.callTool('move_to', { x: 1, z: 1 });
    await citizen.callTool('move_to', { x: 2, z: 1 });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.payload).toMatchObject({ activeGoal: 'walking' });
    advance(60_000);
    await citizen.callTool('emit_thought_trace', { summary: 'Heading home', activeGoal: 'rest' });
    await citizen.callTool('move_to', { x: 3, z: 1 });
    expect(sent.map((s) => s.payload.summary).at(-1)).toBe('Heading home');
    await citizen.stop();
  });

  test('a fog citizen never publishes anything', async () => {
    const { citizen, sent, join } = await setup('fog');
    await citizen.callTool('move_to', { x: 1, z: 1 });
    await loopWith(citizen, '{"tool":"move_to","args":{"x":3,"z":4},"thought":"secret"}').tickOnce();
    join();
    expect(sent).toEqual([]);
    await citizen.stop();
  });
});
