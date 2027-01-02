import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import * as Y from 'yjs';
import { bytesToBase64, createSigner, generateSecretKeyHex } from '../packages/core/src/index';
import {
  countItemInInventory,
  ITEM_SPECS,
  removeSlotFromInventory,
  resourceNodesForChunk,
  stowOrDrop,
  emptyInventory,
  type ActorInventory,
  type GroundItemRecord,
  type ItemSlot,
  type PhysicalContainer,
} from '../packages/core/src/protocol/items';
import { MAX_GROUND_ITEMS_PER_CHUNK } from '../packages/core/src/protocol/limits';
import { CROP_CONFIGS } from '../packages/core/src/protocol/farming';
import { buildPlayerSnapshot } from '../src/state/playerPersistence';
import type { PeerId, SignedEnvelope } from '../packages/core/src/protocol/types';
import type { ExtendedTransportAdapter } from '../packages/daemon/src/adapters/webrtc';
import { createChunkStore, chunkStatePath } from '../packages/daemon/src/adapters/chunkStore';
import { createFileStorage, createMemoryStorage } from '../packages/daemon/src/adapters/fileStorage';
import { createDaemonCitizen } from '../packages/daemon/src/daemon';
import type { TownClient } from '../src/app/townClient';
import { patchTown, useTownStore } from '../src/state/useTownStore';

const h = vi.hoisted(() => ({
  world: null as null | ReturnType<typeof import('../src/state/yjsWorld').createYjsWorld>,
  events: null as null | { onEvent: (env: unknown, link: unknown) => unknown },
  links: [] as Array<{ peerId: string; chunk: string; interest: string[] }>,
}));

vi.mock('../src/net/transport', () => ({
  createTransport: (_relays: unknown, _signer: unknown, events: never) => ((h.events = events), {
    start: async () => {}, stop: async () => {}, close: async () => {},
    links: () => h.links, linkOf: () => undefined, send: () => {},
    broadcast: (payload: unknown) => ({ seq: 1, signature: 'sig', payload }),
    setInterest: () => {}, setPrivateTopic: () => {}, onLinkUp: () => {}, onLinkDown: () => {},
    announceCitizen: () => {}, sendTransform: () => {}, probe: async () => 'hidden', stats: () => ({}),
  }),
}));

vi.mock('../src/state/yjsWorld', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/state/yjsWorld')>();
  return {
    ...actual,
    createYjsWorld: (deps: Parameters<typeof actual.createYjsWorld>[0]) => {
      const world = actual.createYjsWorld(deps);
      h.world = world;
      return world;
    },
  };
});

type Signer = ReturnType<typeof createSigner>;

const tempDirs: string[] = [];
const stops: Array<() => Promise<unknown>> = [];

afterEach(async () => {
  while (stops.length) await stops.pop()!().catch(() => {});
  while (tempDirs.length) rmSync(tempDirs.pop()!, { recursive: true, force: true });
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  h.links = [];
  patchTown({ artifacts: [], containers: [], groundItems: [], inventory: emptyInventory(), toast: null });
});

const tempDir = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'tabtown-v401-'));
  tempDirs.push(dir);
  return dir;
};

const signers = (n: number): Signer[] => Array.from({ length: n }, () => createSigner(generateSecretKeyHex()));

const inventoryWith = (...slots: ItemSlot[]): ActorInventory => {
  const inv = emptyInventory();
  slots.forEach((slot, i) => { inv.slots[i] = slot; });
  return inv;
};

const timber = (qty: number): ItemSlot => ({ kind: 'item', itemId: 'timber', qty });

const groundRecord = (id: string, owner: PeerId, x: number, z: number, slot: ItemSlot = timber(1)): GroundItemRecord => ({
  id, chunk: '0_0', pos: { x, y: 0, z }, slot, droppedByPeerId: owner, reason: 'drop', createdAt: Date.now(),
});

/** Records from four other identities that fill the chunk to `count` live ground items. */
const fillerRecords = (authors: Signer[], count = MAX_GROUND_ITEMS_PER_CHUNK) =>
  Array.from({ length: count }, (_, i) => {
    const author = authors[i % authors.length]!;
    return { author, record: groundRecord(`filler_${i}`, author.peerId, -28, -28) };
  });

const crate = (creator: PeerId, x: number, z: number, slots: ItemSlot[]): PhysicalContainer => ({
  id: 'v401_crate', kind: 'crate', chunk: '0_0', pos: { x, y: 0, z }, rotY: 0, creatorPeerId: creator,
  capacity: 10, durability: 1, maxDurability: 60, lockKind: 'unlocked',
  slots: Array.from({ length: 10 }, (_, i) => slots[i] ?? null),
  createdAt: 1_000, lastMutatedAt: 1_000,
});

// ---------- daemon ----------

const bootDaemon = async (inventory: ActorInventory, saved: Record<string, unknown> = {}) => {
  const remote = createSigner(generateSecretKeyHex());
  let handler: ((env: SignedEnvelope<unknown>, from: PeerId) => void) | null = null;
  const peers: PeerId[] = [];
  const transport = {
    kind: 'node-datachannel', appId: 'tabtown', roomId: 'v401-drops',
    start: async () => {}, stop: async () => {}, setChunks: () => {}, send: () => {}, broadcast: () => {},
    onMessage: (next: (env: SignedEnvelope<unknown>, from: PeerId) => void) => { handler = next; return () => { handler = null; }; },
    peers: () => peers,
    peerMeta: () => ({ chunk: '0_0', interest: ['0_0'], device: 'dev' }),
    sendTransform: () => {},
  } as unknown as ExtendedTransportAdapter;
  const storage = createMemoryStorage();
  await storage.set('state:citizen', { inventory, lastSavedAt: 0, ...saved });
  const secretKeyHex = generateSecretKeyHex();
  const peerId = createSigner(secretKeyHex).peerId;
  const daemon = await createDaemonCitizen({
    secretKeyHex, displayName: 'Keeper', chunks: ['0_0'], storage, transport, nativeStepMs: 0, antiEntropyMs: 0,
  });
  await daemon.start();
  stops.push(() => daemon.stop());
  const push = async (items: Array<{ author: Signer; record: GroundItemRecord }>, containers: PhysicalContainer[] = []) => {
    const doc = new Y.Doc();
    doc.transact(() => {
      for (const { author, record } of items) doc.getMap('groundItems').set(record.id, author.sign(record));
      for (const box of containers) doc.getMap('containers').set(box.id, remote.sign(box));
    });
    const env = remote.sign({ type: 'crdt_update', chunk: '0_0', update: bytesToBase64(Y.encodeStateAsUpdate(doc)) });
    handler?.(env as SignedEnvelope<unknown>, remote.peerId);
    await new Promise((resolve) => setTimeout(resolve, 400)); // remote updates reach the view on a coalesced refresh
  };
  const call = (name: string, args: Record<string, unknown> = {}) =>
    daemon.callTool(name, args) as Promise<{ ok: boolean; error?: string; data?: Record<string, unknown> }>;
  const inv = () => daemon.readResource('town://inventory') as ActorInventory;
  const selfAt = () => (daemon.readResource('town://self') as { pos: { x: number; z: number } }).pos;
  const receive = async (payload: Record<string, unknown>) => {
    handler?.(remote.sign(payload) as SignedEnvelope<unknown>, remote.peerId);
    await new Promise((resolve) => setTimeout(resolve, 20));
  };
  const pushRecord = async (mapName: string, record: { id: string }, author: Signer = remote) => {
    const doc = new Y.Doc();
    doc.getMap(mapName).set(record.id, author.sign(record));
    const env = remote.sign({ type: 'crdt_update', chunk: '0_0', update: bytesToBase64(Y.encodeStateAsUpdate(doc)) });
    handler?.(env as SignedEnvelope<unknown>, remote.peerId);
    await new Promise((resolve) => setTimeout(resolve, 100));
  };
  return { daemon, push, call, inv, selfAt, receive, pushRecord, storage, peerId, remoteId: remote.peerId, peers };
};

describe('#99 daemon ground writes keep items conserved', () => {
  test('drop_item refused by a full chunk leaves the backpack untouched', async () => {
    const d = await bootDaemon(inventoryWith(timber(4)));
    await d.push(fillerRecords(signers(4)));
    const res = await d.call('drop_item', { slotIndex: 0 });
    expect(res).toMatchObject({ ok: false, error: 'write_rejected' });
    expect(countItemInInventory(d.inv(), 'timber')).toBe(4);
  }, 30_000);

  test('partial pickup of another citizen stack moves the remainder exactly once', async () => {
    const d = await bootDaemon(inventoryWith(...Array.from({ length: 7 }, () => timber(16)), timber(14)));
    const [other] = signers(1);
    const at = d.selfAt();
    await d.push([{ author: other!, record: groundRecord('stack', other!.peerId, at.x, at.z, timber(5)) }]);
    const first = await d.call('pickup_item', { groundItemId: 'stack' });
    expect(first).toMatchObject({ ok: true, data: { remainder: 3 } });
    expect((await d.call('pickup_item', { groundItemId: 'stack' })).error).toBe('ground_item_not_found');
  }, 30_000);

  test('partial pickup whose remainder cannot be written changes nothing', async () => {
    const d = await bootDaemon(inventoryWith(...Array.from({ length: 7 }, () => timber(16)), timber(14)));
    const authors = signers(4);
    const at = d.selfAt();
    const [other] = signers(1);
    const target = { author: other!, record: groundRecord('stack', other!.peerId, at.x, at.z, timber(5)) };
    await d.push([target, ...fillerRecords(authors, MAX_GROUND_ITEMS_PER_CHUNK - 1)]);
    const res = await d.call('pickup_item', { groundItemId: 'stack' });
    expect(res).toMatchObject({ ok: false, error: 'write_rejected' });
    expect(countItemInInventory(d.inv(), 'timber')).toBe(126);
  }, 30_000);

  test('breaking a container keeps the slots whose drop was refused', async () => {
    const d = await bootDaemon(emptyInventory());
    const at = d.selfAt();
    await d.push(fillerRecords(signers(4)), [crate(signers(1)[0]!.peerId, at.x, at.z, [timber(3)])]);
    const res = await d.call('damage_prop', { targetKind: 'container', targetId: 'v401_crate' });
    expect(res.ok).toBe(true);
    const taken = await d.call('container_withdraw', { containerId: 'v401_crate', slotIndex: 0 });
    expect(taken.ok).toBe(true);
    expect(countItemInInventory(d.inv(), 'timber')).toBe(3);
  }, 30_000);
});

// ---------- browser ----------

class FakeWorker {
  onmessage: unknown = null;
  onerror: unknown = null;
  terminate() {}
  postMessage() {}
}

const createClient = async (playerState?: (peerId: PeerId) => unknown) => {
  vi.stubGlobal('Worker', FakeWorker);
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }), addEventListener: () => {}, removeEventListener: () => {} });
  vi.stubGlobal('navigator', { hardwareConcurrency: 8, language: 'zh-CN', languages: ['zh-CN'] });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  const secretKeyHex = generateSecretKeyHex();
  const signer = createSigner(secretKeyHex);
  const { createTownClient } = await import('../src/app/townClient');
  const client: TownClient = createTownClient(
    { peerId: signer.peerId, secretKeyHex, displayName: '掉落测试员', avatarSeed: 1, persona: '' },
    { nostr: [], torrent: [], mqtt: [], stun: [], turn: [], turnEndpoint: '' } as never,
    {
      mutes: { ids: [], names: {} }, reputation: {}, isSeeding: false,
      delegation: { mode: 'mutual', isPublishing: false, follows: [], credits: [] },
      devices: { isEnabled: false, preferences: {} }, device: 'abcdef', turn: [],
      materials: undefined, claims: undefined, playerState: playerState?.(signer.peerId), roomId: `v401-${Math.random().toString(36).slice(2, 10)}`,
    } as never,
  );
  stops.push(() => client.close());
  const debug = client.debug();
  const pos = { ...debug.actors.find((a) => a.id === debug.selfId)!.pos };
  return { client, signer, pos };
};

const fillWorld = () => {
  const world = h.world!;
  for (const { author, record } of fillerRecords(signers(4))) {
    expect(world.putGroundItem('0_0', record, author)).toBe(true);
  }
};

describe('#99 browser ground writes keep items conserved', () => {
  test('dropItem refused by a full chunk keeps the backpack and reports the failure', async () => {
    const { client } = await createClient();
    fillWorld();
    patchTown({ inventory: inventoryWith(timber(4)) });
    expect(client.dropItem(0)).toBe('写入失败，操作未生效');
    expect(countItemInInventory(useTownStore.getState().inventory, 'timber')).toBe(4);
  }, 30_000);

  test('partial pickup of another citizen stack replaces the record with the remainder', async () => {
    const { client, pos } = await createClient();
    const [other] = signers(1);
    const record = groundRecord('stack', other!.peerId, pos.x, pos.z, timber(5));
    expect(h.world!.putGroundItem('0_0', record, other!)).toBe(true);
    patchTown({ inventory: inventoryWith(...Array.from({ length: 7 }, () => timber(16)), timber(14)), groundItems: [record] });
    expect(client.pickupGroundItem('stack')).toBeNull();
    const map = h.world!.docOf('0_0')!.getMap<SignedEnvelope<GroundItemRecord>>('groundItems');
    expect(map.has('stack')).toBe(false);
    expect([...map.values()].map((env) => env.payload.slot.kind === 'item' && env.payload.slot.qty)).toEqual([3]);
  }, 30_000);

  test('breaking a container keeps the slots whose drop was refused', async () => {
    const { client, signer, pos } = await createClient();
    fillWorld();
    const box = crate(signer.peerId, pos.x, pos.z, [timber(3)]);
    expect(h.world!.putContainer('0_0', box, signer)).toBe(true);
    patchTown({ containers: [box], stamina: 100 });
    expect(client.damageContainer(box.id)).toBeNull();
    const env = h.world!.docOf('0_0')!.getMap<SignedEnvelope<PhysicalContainer>>('containers').get(box.id)!;
    expect(env.payload.slots[0]).toEqual(timber(3));
    expect(env.payload.durability).toBe(1);
  }, 30_000);
});

// ---------- remaining ground writes ----------

const fullBackpack = () => inventoryWith(...Array.from({ length: 8 }, () => timber(16)));
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const total = (inv: ActorInventory, itemId: string) => countItemInInventory(inv, itemId as never);

const ripeWheat = (owner: PeerId, x: number, z: number) => ({
  id: 'v401_plot', chunkKey: '0_0' as const, x, z, cropType: 'wheat' as const,
  plantedAt: 1, plantedBy: owner, createdAt: 1, authorPeerId: owner,
});

describe('stowOrDrop', () => {
  test('stows what fits, offers only the rest to the ground and hands back what it refuses', () => {
    const offered: ItemSlot[] = [];
    const res = stowOrDrop(inventoryWith(...Array.from({ length: 7 }, () => timber(16)), timber(14)), [timber(5)], (rest) => {
      offered.push(rest);
      return false;
    });
    expect(total(res.inventory, 'timber')).toBe(128);
    expect(offered).toEqual([timber(3)]);
    expect(res.held).toEqual([timber(3)]);
    expect(stowOrDrop(fullBackpack(), [timber(2)], () => true).held).toEqual([]);
  });
});

describe('daemon fallbacks when the ground refuses a record', () => {
  const ground = () => fillerRecords(signers(4));

  test('gathering that would overflow is refused and the node stays ready', async () => {
    const node = resourceNodesForChunk('0_0').find((n) => n.yieldQty > 1)!;
    const bag = inventoryWith(...Array.from({ length: 7 }, () => timber(16)), { kind: 'item', itemId: node.itemId, qty: ITEM_SPECS[node.itemId].maxStack - 1 });
    const d = await bootDaemon(bag, { pos: { x: node.pos.x, y: 0, z: node.pos.z }, chunkKey: '0_0' });
    await d.push(ground());
    const before = total(d.inv(), node.itemId);
    expect(await d.call('gather_resource', { nodeId: node.nodeId })).toMatchObject({ ok: false, error: 'write_rejected' });
    expect(total(d.inv(), node.itemId)).toBe(before);
    expect((await d.call('gather_resource', { nodeId: node.nodeId })).error).toBe('write_rejected');
  }, 30_000);

  test('a gift that fits nowhere is held and written to the citizen save', async () => {
    const d = await bootDaemon(fullBackpack());
    await d.push(ground());
    await d.receive({ type: 'item_give', targetPeerId: d.peerId, slot: { kind: 'item', itemId: 'stone', qty: 3 } });
    await d.daemon.stop();
    const saved = await d.storage.get<{ held?: ItemSlot[] }>('state:citizen');
    expect(saved?.held).toEqual([{ kind: 'item', itemId: 'stone', qty: 3 }]);
  }, 30_000);

  test('held items return to the backpack as soon as it has room', async () => {
    const d = await bootDaemon(emptyInventory(), { held: [{ kind: 'item', itemId: 'stone', qty: 3 }] });
    await d.call('equip_slot', { slotIndex: 0 });
    await pause(400);
    expect(total(d.inv(), 'stone')).toBe(3);
  }, 30_000);

  test('only the part of a gift that does not fit is held', async () => {
    const d = await bootDaemon(inventoryWith(...Array.from({ length: 7 }, () => timber(16)), timber(14)));
    await d.push(ground());
    await d.receive({ type: 'item_give', targetPeerId: d.peerId, slot: timber(5) });
    expect(total(d.inv(), 'timber')).toBe(128);
    await d.daemon.stop();
    expect((await d.storage.get<{ held?: ItemSlot[] }>('state:citizen'))?.held).toEqual([timber(3)]);
  }, 30_000);

  test('a knockout keeps in the backpack whatever the ground refuses', async () => {
    const d = await bootDaemon(inventoryWith(timber(4), { kind: 'item', itemId: 'stone', qty: 2 }));
    await d.push(ground());
    const self = d.daemon.readResource('town://self') as { actorId: string };
    for (let i = 0; i < 3; i += 1) await d.receive({ type: 'strike', actorId: 'other:self', targetActorId: self.actorId, damage: 60, pos: { ...d.selfAt(), y: 0 }, chunk: '0_0' });
    expect(total(d.inv(), 'timber')).toBe(4);
    expect(total(d.inv(), 'stone')).toBe(2);
  }, 30_000);

  test('harvest overflow is held rather than lost', async () => {
    const almostFull = (itemId: 'wheat' | 'wheat_seed'): ItemSlot => ({ kind: 'item', itemId, qty: ITEM_SPECS[itemId].maxStack - 1 });
    const d = await bootDaemon(inventoryWith(...Array.from({ length: 6 }, () => timber(16)), almostFull('wheat'), almostFull('wheat_seed')));
    const at = d.selfAt();
    await d.push(ground());
    await d.pushRecord('crops', ripeWheat(d.remoteId, at.x, at.z));
    expect((await d.call('harvest_crop', { plotId: 'v401_plot' })).ok).toBe(true);
    await d.daemon.stop();
    const saved = await d.storage.get<{ held?: ItemSlot[] }>('state:citizen');
    expect(saved?.held).toEqual(CROP_CONFIGS.wheat.yieldItems.map((y) => ({ kind: 'item', itemId: y.itemId, qty: y.qty - 1 })));
  }, 30_000);

  test('a withdrawal that can no longer be delivered goes back into the container', async () => {
    const d = await bootDaemon(inventoryWith(...Array.from({ length: 7 }, () => timber(16))));
    const at = d.selfAt();
    const [other] = signers(1);
    await d.push(ground(), [{ ...crate(other!.peerId, at.x, at.z, [{ kind: 'item', itemId: 'stone', qty: 3 }]), durability: 60 }]);
    d.peers.push(other!.peerId);
    expect((await d.call('container_withdraw', { containerId: 'v401_crate', slotIndex: 0 })).ok).toBe(true);
    await d.receive({ type: 'item_give', targetPeerId: d.peerId, slot: timber(16) });
    await pause(700);
    expect(total(d.inv(), 'stone')).toBe(0);
    d.peers.length = 0;
    expect((await d.call('drop_item', { slotIndex: 0 })).ok).toBe(false);
    expect((await d.call('container_deposit', { containerId: 'v401_crate', slotIndex: 0 })).ok).toBe(true);
    const again = await d.call('container_withdraw', { containerId: 'v401_crate', slotIndex: 0 });
    expect(again).toMatchObject({ ok: true, data: { withdrew: { itemId: 'stone', qty: 3 } } });
  }, 30_000);
});

describe('browser fallbacks when the ground refuses a record', () => {
  const bag = () => useTownStore.getState().inventory;
  const deliver = (payload: Record<string, unknown>) => {
    const [other] = signers(1);
    h.events!.onEvent({ ...other!.sign(payload), senderPeerId: other!.peerId }, { peerId: other!.peerId });
  };
  const saveAt = (x: number, z: number, inventory: ActorInventory) => (peerId: PeerId) => buildPlayerSnapshot({
    actorId: peerId, inventory, pos: { x, y: 0, z }, chunkKey: '0_0',
    vitals: { hp: 100, hunger: 100, state: 'healthy', lastUpdatedAt: Date.now() },
  });

  test('gathering that would overflow is refused and the node stays ready', async () => {
    const node = resourceNodesForChunk('0_0').find((n) => n.yieldQty > 1)!;
    const inventory = inventoryWith(...Array.from({ length: 7 }, () => timber(16)), { kind: 'item', itemId: node.itemId, qty: ITEM_SPECS[node.itemId].maxStack - 1 });
    const live = await createClient(saveAt(node.pos.x, node.pos.z, inventory));
    fillWorld();
    patchTown({ inventory });
    expect(live.client.gatherNode(node.nodeId)).toBe('写入失败，操作未生效');
    expect(live.client.gatherNode(node.nodeId)).toBe('写入失败，操作未生效');
    expect(total(bag(), node.itemId)).toBe(total(inventory, node.itemId));
  }, 30_000);

  test('a gift that fits nowhere is held and returns when a slot frees', async () => {
    const { client } = await createClient();
    fillWorld();
    patchTown({ inventory: fullBackpack() });
    const me = client.debug().peerId;
    deliver({ type: 'item_give', targetPeerId: me, slot: { kind: 'item', itemId: 'stone', qty: 3 } });
    expect(total(bag(), 'stone')).toBe(0);
    patchTown((s) => ({ inventory: removeSlotFromInventory(s.inventory, 0).inventory }));
    await pause(0);
    expect(total(bag(), 'stone')).toBe(3);
  }, 30_000);

  test('a partly fitting gift drops only the remainder', async () => {
    const { client } = await createClient();
    patchTown({ inventory: inventoryWith(...Array.from({ length: 7 }, () => timber(16)), timber(14)) });
    deliver({ type: 'item_give', targetPeerId: client.debug().peerId, slot: timber(5) });
    const map = h.world!.docOf('0_0')!.getMap<SignedEnvelope<GroundItemRecord>>('groundItems');
    expect([...map.values()].map((env) => env.payload.slot.kind === 'item' && env.payload.slot.qty)).toEqual([3]);
  }, 30_000);

  test('held items are restored from the player save', async () => {
    const stone: ItemSlot = { kind: 'item', itemId: 'stone', qty: 3 };
    await createClient((peerId) => ({ ...saveAt(0, 0, emptyInventory())(peerId), held: [stone] }));
    await pause(0);
    expect(total(bag(), 'stone')).toBe(3);
  }, 30_000);

  test('a knockout keeps in the backpack whatever the ground refuses', async () => {
    const { client, pos } = await createClient();
    fillWorld();
    patchTown({ inventory: inventoryWith(timber(4), { kind: 'item', itemId: 'stone', qty: 2 }), poise: 1, staggeredUntil: 0 });
    deliver({ type: 'strike', actorId: 'other:self', targetActorId: client.debug().selfId, damage: 20, pos: { x: pos.x, y: 0, z: pos.z }, chunk: '0_0' });
    expect(useTownStore.getState().staggeredUntil).toBeGreaterThan(0);
    expect(total(bag(), 'timber')).toBe(4);
    expect(total(bag(), 'stone')).toBe(2);
    patchTown({ hp: 10 });
    deliver({ type: 'strike', actorId: 'other:self', targetActorId: client.debug().selfId, damage: 20, pos: { x: pos.x, y: 0, z: pos.z }, chunk: '0_0' });
    expect(useTownStore.getState().vitalState).toBe('downed');
    expect(client.self.pose).toBe('down');
  }, 30_000);

  test('crawling home keeps in the backpack whatever the ground refuses', async () => {
    const { client } = await createClient();
    fillWorld();
    patchTown({ inventory: inventoryWith(timber(4)), vitalState: 'downed', downedAt: 1 });
    expect(client.crawlBackToPlaza()).toBeNull();
    expect(total(bag(), 'timber')).toBe(4);
  }, 30_000);

  test('a withdrawal that can no longer be delivered goes back into the container', async () => {
    const { client, signer, pos } = await createClient();
    fillWorld();
    const box = { ...crate(signer.peerId, pos.x, pos.z, [{ kind: 'item', itemId: 'stone', qty: 3 }]), durability: 60 };
    expect(h.world!.putContainer('0_0', box, signer)).toBe(true);
    patchTown({ containers: [box], inventory: emptyInventory() });
    h.links = [{ peerId: signers(1)[0]!.peerId, chunk: '0_0', interest: [] }];
    expect(client.containerWithdraw(box.id, 0)).toBeNull();
    patchTown({ inventory: fullBackpack() });
    await pause(700);
    const env = h.world!.docOf('0_0')!.getMap<SignedEnvelope<PhysicalContainer>>('containers').get(box.id)!;
    expect(env.payload.slots.filter(Boolean)).toEqual([{ kind: 'item', itemId: 'stone', qty: 3 }]);
    expect(total(bag(), 'stone')).toBe(0);
  }, 30_000);

  test('a deposit that loses the race is returned even with no room anywhere', async () => {
    const { client, signer, pos } = await createClient();
    fillWorld();
    const box = { ...crate(signer.peerId, pos.x, pos.z, []), durability: 60 };
    expect(h.world!.putContainer('0_0', box, signer)).toBe(true);
    patchTown({ containers: [box], inventory: inventoryWith({ kind: 'item', itemId: 'stone', qty: 3 }) });
    const [rival] = signers(1);
    h.links = [{ peerId: rival!.peerId, chunk: '0_0', interest: [] }];
    expect(client.containerDeposit(box.id, 0)).toBeNull();
    patchTown({ inventory: fullBackpack() });
    const map = h.world!.docOf('0_0')!.getMap('containers');
    map.set(box.id, rival!.sign({ ...box, lastMutatedAt: Date.now() + 5_000 }));
    await pause(700);
    patchTown((s) => ({ inventory: removeSlotFromInventory(s.inventory, 0).inventory }));
    await pause(0);
    expect(total(bag(), 'stone')).toBe(3);
  }, 30_000);
});

// ---------- #100 ----------

const backups = (file: string): string[] => {
  const name = file.slice(dirname(file).length + 1);
  return readdirSync(dirname(file)).filter((f) => f.startsWith(`${name}.corrupt.`) && f.endsWith('.bak'));
};

describe('#100 unreadable persisted files are backed up before anything overwrites them', () => {
  test('a corrupt .ydoc is copied aside and loads as empty', () => {
    const rootDir = tempDir();
    const path = chunkStatePath(rootDir, 'v401', '0_0');
    mkdirSync(dirname(path), { recursive: true });
    const garbage = Buffer.from([255, 255, 255, 255, 1, 2, 3]);
    writeFileSync(path, garbage);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = createChunkStore({ rootDir, roomId: 'v401' });
    expect(store.loadSync('0_0')).toBeNull();
    const [backup] = backups(path);
    expect(readFileSync(join(dirname(path), backup!))).toEqual(garbage);
    expect(warn).toHaveBeenCalled();
  });

  test('a missing .ydoc is silent; an unreadable one warns without crashing', () => {
    const rootDir = tempDir();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = createChunkStore({ rootDir, roomId: 'v401' });
    expect(store.loadSync('0_0')).toBeNull();
    expect(warn).not.toHaveBeenCalled();
    mkdirSync(chunkStatePath(rootDir, 'v401', '1_0'), { recursive: true });
    expect(store.loadSync('1_0')).toBeNull();
    expect(warn).toHaveBeenCalled();
  });

  test('a corrupt state.json is backed up before the next write replaces it', async () => {
    const dir = tempDir();
    const path = join(dir, 'state.json');
    writeFileSync(path, '{"state:citizen": ', 'utf8');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const storage = createFileStorage(dir);
    expect(await storage.get('state:citizen')).toBeUndefined();
    await storage.set('state:mutes', []);
    const [backup] = backups(path);
    expect(readFileSync(join(dir, backup!), 'utf8')).toBe('{"state:citizen": ');
  });
});

describe('#98 a click claimed by an actor does not fall through to scenery', () => {
  test('scene handlers refuse a claimed click until the next press releases it', async () => {
    const { allowWorldClick, claimWorldClick, releaseWorldClick } = await import('../src/world/clickGuard');
    claimWorldClick();
    expect(allowWorldClick({ delta: 0 })).toBe(false);
    releaseWorldClick();
    expect(allowWorldClick({ delta: 0 })).toBe(true);
  });
});

describe('#98 checkpoint roots ignore untouched virtual seeds', () => {
  test('peers with different seed catalogues agree, but a changed seed still moves the root', async () => {
    const { computeChunkMerkleRoot } = await import('../packages/core/src/protocol/checkpoint');
    const { generateSeedTownArtifacts } = await import('../packages/core/src/protocol/townWorldSeeds');
    const seeds = generateSeedTownArtifacts('0_0');
    const bare = await computeChunkMerkleRoot({ chunkKey: '0_0' });
    expect(await computeChunkMerkleRoot({ chunkKey: '0_0', artifacts: seeds })).toEqual(bare);
    const changed = [{ ...seeds[0]!, stateText: 'repainted', lastMutatedAt: 5_000 }, ...seeds.slice(1)];
    const after = await computeChunkMerkleRoot({ chunkKey: '0_0', artifacts: changed });
    expect(after.itemCount).toBe(1);
    expect(after.merkleRoot).not.toBe(bare.merkleRoot);
  });
});
