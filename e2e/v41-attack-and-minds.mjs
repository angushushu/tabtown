// Unified attack (human ⇄ daemon agent ⇄ animal) and public thought traces over real WebRTC.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createReport, debug, launch, openTown, serveDist, sleep } from './harness.mjs';
import { signaling } from './local-signaling.mjs';

const CLI_PATH = resolve(import.meta.dirname, '../packages/daemon/dist/cli.js');
const ROOM_ID = `e2e-v41-${randomUUID().slice(0, 10)}`;
const until = async (test, timeoutMs) => {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const value = await test();
    if (value || Date.now() > end) return value;
    await sleep(250);
  }
};
const freePort = () => new Promise((ok, no) => {
  const s = createServer();
  s.once('error', no);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); });
});
const report = createReport(`unified attack & public minds E2E (room=${ROOM_ID})`);
const tmpDir = mkdtempSync(join(tmpdir(), 'tabtown-e2e-v41-'));
writeFileSync(join(tmpDir, 'key.json'), JSON.stringify({ displayName: 'Mina' }));
const discovery = await signaling(true);
const port = await freePort();
const mcp = async (method, params = {}) => {
  const res = await fetch(`http://127.0.0.1:${port}/mcp`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  return (await res.json()).result;
};
const call = async (name, args = {}) => JSON.parse((await mcp('tools/call', { name, arguments: args })).content[0].text);
const read = async (uri) => JSON.parse((await mcp('resources/read', { uri })).contents[0].text);
const daemon = spawn(process.execPath, [
  CLI_PATH, ...discovery.args, '--identity', join(tmpDir, 'key.json'), '--chunks', '0_0', '--room', ROOM_ID, '--mcp-port', String(port),
  '--archive-dir', join(tmpDir, 'archive'),
], { stdio: ['ignore', 'pipe', 'pipe'] });
let server;
let browser;
const state = (w, pick) => w.page.evaluate(`(() => { const s = window.__town.debug().state; return ${pick}; })()`);

try {
  await until(() => mcp('initialize').catch(() => null), 20_000);
  const me = await read('town://self');
  // Before anyone is watching: the trace must still reach whoever joins later.
  await call('emit_thought_trace', { summary: 'The oven is cold, timber first.', activeGoal: 'baking' });

  server = await serveDist({ isolateAppId: false });
  browser = await launch('chromium');
  const w = await openTown(browser, `${server.url}?room=${ROOM_ID}`, { relays: discovery.relays, name: 'Player' });
  await until(async () => (await debug(w)).links.some((l) => l.peerId === me.peerId && l.fast === 'open'), 45_000);
  const actorId = me.actorId;
  const traces = () => state(w, `(s.thoughtTraces[${JSON.stringify(actorId)}] ?? []).map((t) => t.summary)`);
  await until(async () => (await traces()).length > 0, 10_000);
  const replayed = await traces();
  report.check('a late visitor receives earlier thoughts', replayed.includes('The oven is cold, timber first.'), JSON.stringify(replayed));

  await sleep(20_500); // past the automatic-trace gap
  await call('move_to', { x: me.pos.x + 1, z: me.pos.z });
  await until(async () => (await traces()).length > replayed.length, 8_000);
  report.check('an MCP-driven action leaves a public trace', (await traces()).length > replayed.length, JSON.stringify(await traces()));

  // Human attacks the agent with the keyboard (default 2.5D view).
  const beside = async () => {
    const { pos } = await read('town://self');
    await w.page.evaluate(({ x, z }) => { Object.assign(window.__town.self.pos, { x: x + 1, z }); }, pos);
    await sleep(900);
  };
  const guide = w.page.locator('button', { hasText: '知道了' });
  if (await guide.count()) await guide.first().click().catch(() => {});
  await beside();
  await w.page.keyboard.press('KeyK');
  await until(async () => (await read('town://self')).vitals.hp < 100, 6_000);
  const hurt = await read('town://self');
  report.check('pressing K in 2.5D hurts a daemon agent', Math.round(hurt.vitals.hp) === 75, `hp=${hurt.vitals.hp} toast=${await state(w, 's.toast?.text ?? s.toast')}`);
  const nearby = await read('town://nearby');
  report.check('the agent knows who attacked it', nearby.some((n) => n.hostile), JSON.stringify(nearby.map((n) => [n.displayName, n.hostile])));
  const menu = await read('town://affordances');
  report.check('strike-back is on the agent menu', JSON.stringify(menu).includes('strike_actor'), JSON.stringify(menu).slice(0, 300));

  const { selfId } = await debug(w);
  const struck = await call('strike', { targetActorId: selfId });
  await until(async () => (await state(w, 's.hp')) < 100, 6_000);
  report.check('the agent can strike back at the human', struck.ok && (await state(w, 's.hp')) <= 75, JSON.stringify({ struck, hp: await state(w, 's.hp') }));
  report.check('hammering is limited by the shared cooldown', (await call('strike', { targetActorId: selfId })).error === 'strike_cooldown');

  // Creatures: the same key from the human, hunt_animal from the agent.
  const animal = await w.page.evaluate(async () => {
    const town = window.__town;
    const prey = town.debug().state.animals.find((a) => a.alive);
    if (!prey) return null;
    const hpOf = () => town.debug().state.animals.find((a) => a.id === prey.id).hp;
    const before = hpOf();
    let err = 'never';
    for (let i = 0; i < 20 && err; i += 1) {
      Object.assign(town.self.pos, { x: prey.x + Math.cos(i) * 2, z: prey.z + Math.sin(i) * 2 });
      err = town.huntAnimal(prey.id);
    }
    await new Promise((r) => setTimeout(r, 900));
    return { id: prey.id, x: prey.x, z: prey.z, before, after: hpOf(), err };
  });
  report.check('the human can attack an animal', animal && animal.after < animal.before, JSON.stringify(animal));
  await call('move_to', { x: animal.x, z: animal.z });
  const hunted = await until(async () => {
    const r = await call('hunt_animal', { animalId: animal.id });
    return r.ok || r.error !== 'too_far' ? r : null;
  }, 12_000);
  report.check('the agent can attack an animal', hunted?.ok === true, JSON.stringify(hunted).slice(0, 200));

  const errors = w.logs.filter((l) => /pageerror|THREE.WebGL|Error/i.test(l) && !/React DevTools/i.test(l));
  report.check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} finally {
  daemon.kill();
  await browser?.close().catch(() => {});
  await server?.close();
  await discovery.close?.();
  await sleep(500);
  try { rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the OS reaps its temp dir */ }
  report.end();
}
