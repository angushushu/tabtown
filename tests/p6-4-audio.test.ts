import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildStarterLullabyMidi } from '../packages/core/src/protocol/midiParser';
import type { MediaRelicMeta } from '../packages/core/src/protocol/mediaRelic';
import { createAmbientSoundscape } from '../src/audio/ambient';
import { getMasterVolume, playFootstep, setMasterVolume } from '../src/audio/foley';
import { createSpatialGramophoneController, type GramophoneSnapshot } from '../src/audio/gramophoneAudio';
import { createMidiPlayer, unlockGramophoneAudio } from '../src/audio/midiPlayer';
import { createAmbience } from '../src/app/ambience';
import { playFrequency, playMelody, playPianoNote } from '../src/app/noteAudio';
import { playEffect } from '../src/app/sounds';
import {
  applyMasterGain,
  audioStateListenerCount,
  currentSoundContext,
  isAmbientAudible,
  isAudioMuted,
  isBackgroundMuted,
  isSoundAudible,
  masterOutput,
  onAudioStateChange,
  setAmbienceOn,
  setSoundOn,
  soundContext,
  unlockSoundContext,
} from '../src/state/audioState';

/* -------------------------------------------------------------------------- */
/* Fake Web Audio graph: tracks real connections and gain parameter values.   */
/* -------------------------------------------------------------------------- */

class FakeAudioParam {
  value: number;

  constructor(value = 0) {
    this.value = value;
  }

  setValueAtTime(value: number): this { this.value = value; return this; }
  linearRampToValueAtTime(value: number): this { this.value = value; return this; }
  exponentialRampToValueAtTime(value: number): this { this.value = value; return this; }
  setTargetAtTime(value: number): this { this.value = value; return this; }
  cancelScheduledValues(): this { return this; }
  cancelAndHoldAtTime(): this { return this; }
}

type FakeNodeKind = 'destination' | 'gain' | 'oscillator' | 'bufferSource' | 'biquad' | 'compressor' | 'panner';

class FakeNode {
  readonly id: number;
  readonly outputs = new Set<FakeNode>();
  readonly inputs = new Set<FakeNode>();

  constructor(readonly ctx: FakeAudioContext, readonly kind: FakeNodeKind) {
    this.id = ctx.nextNodeId;
    ctx.nextNodeId += 1;
    ctx.nodes.push(this);
  }

  connect(dest: FakeNode | FakeAudioParam): FakeNode | undefined {
    if (!(dest instanceof FakeNode)) return undefined;
    this.outputs.add(dest);
    dest.inputs.add(this);
    return dest;
  }

  disconnect(dest?: FakeNode | FakeAudioParam): void {
    if (dest instanceof FakeNode) {
      this.outputs.delete(dest);
      dest.inputs.delete(this);
      return;
    }
    for (const out of this.outputs) out.inputs.delete(this);
    this.outputs.clear();
  }
}

class FakeDestinationNode extends FakeNode {
  constructor(ctx: FakeAudioContext) { super(ctx, 'destination'); }
}

class FakeGainNode extends FakeNode {
  readonly gain = new FakeAudioParam(1);
  constructor(ctx: FakeAudioContext) { super(ctx, 'gain'); }
}

class FakeOscillatorNode extends FakeNode {
  type: OscillatorType = 'sine';
  readonly frequency = new FakeAudioParam(440);
  readonly detune = new FakeAudioParam(0);
  constructor(ctx: FakeAudioContext) { super(ctx, 'oscillator'); }
  start(): void { /* the fake graph only cares about connections */ }
  stop(): void { /* the fake graph only cares about connections */ }
}

class FakeBufferSourceNode extends FakeNode {
  buffer: FakeAudioBuffer | null = null;
  loop = false;
  readonly playbackRate = new FakeAudioParam(1);
  readonly detune = new FakeAudioParam(0);
  constructor(ctx: FakeAudioContext) { super(ctx, 'bufferSource'); }
  start(): void { /* the fake graph only cares about connections */ }
  stop(): void { /* the fake graph only cares about connections */ }
}

class FakeBiquadFilterNode extends FakeNode {
  type: BiquadFilterType = 'lowpass';
  readonly frequency = new FakeAudioParam(350);
  readonly Q = new FakeAudioParam(1);
  readonly gain = new FakeAudioParam(0);
  readonly detune = new FakeAudioParam(0);
  constructor(ctx: FakeAudioContext) { super(ctx, 'biquad'); }
}

class FakeCompressorNode extends FakeNode {
  readonly threshold = new FakeAudioParam(-24);
  readonly knee = new FakeAudioParam(30);
  readonly ratio = new FakeAudioParam(12);
  readonly attack = new FakeAudioParam(0.003);
  readonly release = new FakeAudioParam(0.25);
  readonly reduction = 0;
  constructor(ctx: FakeAudioContext) { super(ctx, 'compressor'); }
}

class FakePannerNode extends FakeNode {
  readonly pan = new FakeAudioParam(0);
  constructor(ctx: FakeAudioContext) { super(ctx, 'panner'); }
}

class FakeAudioBuffer {
  readonly numberOfChannels: number;
  readonly length: number;
  readonly sampleRate: number;
  readonly duration: number;
  private readonly channels: Float32Array[];

  constructor(channels: number, length: number, sampleRate: number) {
    this.numberOfChannels = channels;
    this.length = Math.max(1, Math.floor(length));
    this.sampleRate = sampleRate;
    this.duration = this.length / sampleRate;
    this.channels = Array.from({ length: channels }, () => new Float32Array(this.length));
  }

  getChannelData(channel: number): Float32Array {
    const data = this.channels[channel];
    if (!data) throw new RangeError(`bad channel ${channel}`);
    return data;
  }
}

class FakeAudioContext {
  readonly nodes: FakeNode[] = [];
  nextNodeId = 1;
  readonly destination: FakeDestinationNode;
  state: AudioContextState = 'running';
  currentTime = 0;
  readonly sampleRate = 44100;

  constructor() {
    this.destination = new FakeDestinationNode(this);
  }

  createGain(): FakeGainNode { return new FakeGainNode(this); }
  createOscillator(): FakeOscillatorNode { return new FakeOscillatorNode(this); }
  createBufferSource(): FakeBufferSourceNode { return new FakeBufferSourceNode(this); }
  createBiquadFilter(): FakeBiquadFilterNode { return new FakeBiquadFilterNode(this); }
  createDynamicsCompressor(): FakeCompressorNode { return new FakeCompressorNode(this); }
  createStereoPanner(): FakePannerNode { return new FakePannerNode(this); }
  createBuffer(channels: number, length: number, sampleRate: number): FakeAudioBuffer {
    return new FakeAudioBuffer(channels, length, sampleRate);
  }
  resume(): Promise<void> { this.state = 'running'; return Promise.resolve(); }
  close(): Promise<void> { this.state = 'closed'; return Promise.resolve(); }
}

/** Fake document with a writable `hidden` and observable listener counts. */
class FakeDocument extends EventTarget {
  hidden: boolean;
  visibilityState: DocumentVisibilityState;
  private readonly counts = new Map<string, number>();

  constructor(hidden = false) {
    super();
    this.hidden = hidden;
    this.visibilityState = hidden ? 'hidden' : 'visible';
  }

  override addEventListener(
    type: string,
    callback: EventListenerOrEventListenerObject | null,
    options?: AddEventListenerOptions | boolean,
  ): void {
    this.counts.set(type, (this.counts.get(type) ?? 0) + 1);
    super.addEventListener(type, callback, options);
  }

  override removeEventListener(
    type: string,
    callback: EventListenerOrEventListenerObject | null,
    options?: EventListenerOptions | boolean,
  ): void {
    this.counts.set(type, Math.max(0, (this.counts.get(type) ?? 0) - 1));
    super.removeEventListener(type, callback, options);
  }

  listenerCount(type: string): number { return this.counts.get(type) ?? 0; }

  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.visibilityState = hidden ? 'hidden' : 'visible';
    this.dispatchEvent(new Event('visibilitychange'));
  }
}

/* -------------------------------------------------------------------------- */
/* Harness helpers                                                            */
/* -------------------------------------------------------------------------- */

let doc: FakeDocument;
let ctx: FakeAudioContext;
let master: FakeGainNode;
let cleanups: Array<() => void> = [];

const defer = (fn: () => void): void => { cleanups.push(fn); };
const mark = (): number => ctx.nextNodeId;
const isSource = (node: FakeNode): boolean => node.kind === 'oscillator' || node.kind === 'bufferSource';
const sourcesSince = (id: number): FakeNode[] => ctx.nodes.filter((node) => node.id >= id && isSource(node));
const sourcesBetween = (from: number, to: number): FakeNode[] =>
  ctx.nodes.filter((node) => node.id >= from && node.id < to && isSource(node));

/** Maximum gain product over every path from the given sources to ctx.destination. */
const maxEffectiveGain = (sources: readonly FakeNode[]): number => {
  const visit = (node: FakeNode, product: number, trail: Set<FakeNode>): number => {
    if (node === ctx.destination) return product;
    if (trail.has(node)) return 0;
    trail.add(node);
    const level = node instanceof FakeGainNode ? Math.max(0, node.gain.value) : 1;
    let best = 0;
    for (const next of node.outputs) best = Math.max(best, visit(next, product * level, trail));
    trail.delete(node);
    return best;
  };
  let best = 0;
  for (const source of sources) best = Math.max(best, visit(source, 1, new Set()));
  return best;
};

const expectAudible = (sources: readonly FakeNode[]): void => {
  expect(sources.length).toBeGreaterThan(0);
  expect(maxEffectiveGain(sources)).toBeGreaterThan(0);
};
const expectSilent = (sources: readonly FakeNode[]): void => {
  expect(maxEffectiveGain(sources)).toBe(0);
};

const flush = async (): Promise<void> => {
  for (let i = 0; i < 8; i += 1) await Promise.resolve();
};

const setupAudio = (hidden = false): void => {
  doc = new FakeDocument(hidden);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('AudioContext', FakeAudioContext);
  setMasterVolume(1);
  setSoundOn(true);
  setAmbienceOn(true);
  const unlocked = unlockSoundContext();
  expect(unlocked).toBeInstanceOf(FakeAudioContext);
  ctx = unlocked as unknown as FakeAudioContext;
  const gate = masterOutput(unlocked as AudioContext);
  expect(gate).not.toBeNull();
  master = gate as unknown as FakeGainNode;
};

const AMBIENT_INPUT = {
  fountainDistM: 3,
  campfireDistM: Number.POSITIVE_INFINITY,
  night01: 0,
  gramophonePlaying: false,
};
const APP_AMBIENCE_SCENE = { night: 0, isRaining: true, isIndoors: false, waterM: 2, green: 1 };

const makeDisc = (): MediaRelicMeta => ({
  id: 'disc-p64',
  chunkKey: '0_0',
  x: 0,
  z: 0,
  title: 'Master Gate Waltz',
  kind: 'midi',
  form: 'disc',
  ext: '.mid',
  cid: 'd'.repeat(64),
  byteLength: 120,
  authorId: '1'.repeat(64),
  authorName: 'Tester',
  createdAt: 1000,
  lastTouchedAt: 1000,
});

const makeGramophoneSnapshot = (): GramophoneSnapshot[] => {
  const now = Date.now();
  return [{
    artifactId: 'sv_0_0_gramophone',
    x: 0,
    z: 0,
    state: {
      disc: makeDisc(),
      playing: true,
      // Land ~0.2s before a lullaby note so the lookahead window always schedules one.
      startedAt: now - 1190,
      durationSec: 30,
      loop: true,
    },
  }];
};

afterEach(() => {
  for (const fn of cleanups.reverse()) {
    try { fn(); } catch { /* keep tearing down the rest */ }
  }
  cleanups = [];
  setSoundOn(true);
  setAmbienceOn(true);
  currentSoundContext()?.close();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/* -------------------------------------------------------------------------- */
/* Tests                                                                      */
/* -------------------------------------------------------------------------- */

describe('P6.4 unified mute gate', () => {
  it('derives global and ambient audibility from the switches and tab visibility', () => {
    setupAudio();
    expect(isAudioMuted()).toBe(false);
    expect(isSoundAudible()).toBe(true);
    expect(isAmbientAudible()).toBe(true);
    expect(getMasterVolume()).toBe(1);
    expect(masterOutput(ctx as unknown as AudioContext)).toBe(master);
    expect(currentSoundContext()).toBe(ctx as unknown as AudioContext);

    setAmbienceOn(false);
    expect(isAudioMuted()).toBe(false);
    expect(isSoundAudible()).toBe(true);
    expect(isAmbientAudible()).toBe(false);
    expect(master.gain.value).toBe(1);

    setAmbienceOn(true);
    setSoundOn(false);
    expect(isAudioMuted()).toBe(true);
    expect(isSoundAudible()).toBe(false);
    expect(isAmbientAudible()).toBe(false);
    expect(master.gain.value).toBe(0);

    setSoundOn(true);
    expect(master.gain.value).toBe(1);
    doc.hidden = true;
    expect(isBackgroundMuted()).toBe(true);
    expect(isAudioMuted()).toBe(true);
    expect(isSoundAudible()).toBe(false);
    expect(isAmbientAudible()).toBe(false);
    applyMasterGain();
    expect(master.gain.value).toBe(0);
    doc.hidden = false;
    applyMasterGain();
    expect(master.gain.value).toBe(1);
  });

  it('mutes playEffect, foley and note/piano/melody paths through the shared master and restores them on unmute', () => {
    setupAudio();
    const start = mark();
    const effectStart = mark();
    playEffect('tap');
    playEffect('land');
    expectAudible(sourcesSince(effectStart));
    const footstepStart = mark();
    playFootstep('stone');
    playFootstep('grass', true);
    expectAudible(sourcesSince(footstepStart));
    const noteStart = mark();
    playFrequency(440);
    playPianoNote(261.63);
    const melody = playMelody([0, 3, 5]);
    defer(() => melody.stop());
    expectAudible(sourcesSince(noteStart));
    const sources = sourcesSince(start);
    expectAudible(sources);

    setSoundOn(false);
    expect(master.gain.value).toBe(0);
    expectSilent(sources);
    expectSilent(sourcesSince(start));

    // Triggering while muted must not create any audible path either.
    const mutedStart = mark();
    playEffect('jump');
    playFootstep('grass');
    playFrequency(523.25);
    playPianoNote(523.25);
    const mutedMelody = playMelody([1, 2]);
    defer(() => mutedMelody.stop());
    expectSilent(sourcesSince(mutedStart));

    // Unmute: the gate opens again for both in-flight and newly triggered sources.
    setSoundOn(true);
    expect(master.gain.value).toBe(1);
    expectAudible(sources);
    const restoredStart = mark();
    playEffect('tap');
    playFootstep('stone');
    playFrequency(330);
    playPianoNote(330);
    expectAudible(sourcesSince(restoredStart));
  });

  it('routes spatial ambient and app ambience through the shared master and mutes both on global mute', () => {
    setupAudio();
    const start = mark();
    const scape = createAmbientSoundscape();
    defer(() => scape.dispose());
    scape.update(AMBIENT_INPUT);
    const scapeEnd = mark();
    expectAudible(sourcesBetween(start, scapeEnd));
    const appAmbience = createAmbience(ctx as unknown as AudioContext);
    defer(() => appAmbience.close());
    appAmbience.update(APP_AMBIENCE_SCENE);
    expectAudible(sourcesSince(scapeEnd));
    const ambientSources = sourcesSince(start);
    expectAudible(ambientSources);

    setSoundOn(false);
    expect(master.gain.value).toBe(0);
    expectSilent(ambientSources);
    // Engines that tick while muted must also turn their own output down.
    scape.update(AMBIENT_INPUT);
    appAmbience.update(APP_AMBIENCE_SCENE);
    expectSilent(ambientSources);

    setSoundOn(true);
    expect(master.gain.value).toBe(1);
    scape.update(AMBIENT_INPUT);
    appAmbience.update(APP_AMBIENCE_SCENE);
    expectAudible(sourcesSince(start));
  });

  it('mutes a direct MIDI player through the shared master and restores it on unmute', () => {
    setupAudio();
    const midi = createMidiPlayer(buildStarterLullabyMidi(), 0, undefined, {
      audioContext: ctx as unknown as AudioContext,
      volume: 1,
    });
    defer(() => midi.dispose());
    const start = mark();
    midi.play();
    expect(midi.getState().playing).toBe(true);
    const sources = sourcesSince(start);
    expectAudible(sources);

    setSoundOn(false);
    expect(master.gain.value).toBe(0);
    expectSilent(sources);

    setSoundOn(true);
    expect(master.gain.value).toBe(1);
    expectAudible(sources);
  });

  it('mutes the gramophone player, stops it while muted/hidden, and resumes it from live state when sound returns', async () => {
    setupAudio();
    const controller = createSpatialGramophoneController();
    defer(() => controller.dispose());
    controller.unlock();
    const snap = makeGramophoneSnapshot();
    const fetchBytes = async (): Promise<Uint8Array> => buildStarterLullabyMidi();

    const start = mark();
    controller.sync({ x: 0, z: 0 }, snap, fetchBytes, Date.now());
    await flush();
    expect(controller.getStatus().playing).toBe(true);
    const firstSources = sourcesSince(start);
    expectAudible(firstSources);

    // Global mute: shared gate drops to 0 and the controller tears the player down.
    setSoundOn(false);
    expect(master.gain.value).toBe(0);
    expect(controller.getStatus().playing).toBe(false);
    expect(controller.getStatus().activeId).toBeNull();
    expectSilent(firstSources);

    const mutedStart = mark();
    controller.sync({ x: 0, z: 0 }, snap, fetchBytes, Date.now());
    await flush();
    expect(controller.getStatus().playing).toBe(false);
    expectSilent(sourcesSince(mutedStart));

    // Unmute: the controller's audio-state subscription re-syncs and plays again.
    setSoundOn(true);
    await flush();
    expect(master.gain.value).toBe(1);
    expect(controller.getStatus().playing).toBe(true);
    expectAudible(sourcesSince(mutedStart));

    // Hidden tab: pause/mute, then restore automatically when visible.
    doc.setHidden(true);
    expect(isBackgroundMuted()).toBe(true);
    expect(master.gain.value).toBe(0);
    expect(controller.getStatus().playing).toBe(false);
    expectSilent(sourcesSince(mutedStart));

    const visibleStart = mark();
    doc.setHidden(false);
    await flush();
    expect(isBackgroundMuted()).toBe(false);
    expect(master.gain.value).toBe(1);
    expect(controller.getStatus().playing).toBe(true);
    expectAudible(sourcesSince(visibleStart));
  });
});

describe('P6.4 visibility and ambience-only controls', () => {
  it('automatically silences every source while document.hidden and restores ambient + one-shots on visible', () => {
    setupAudio();
    const start = mark();
    const scape = createAmbientSoundscape();
    defer(() => scape.dispose());
    scape.update(AMBIENT_INPUT);
    const appAmbience = createAmbience(ctx as unknown as AudioContext);
    defer(() => appAmbience.close());
    appAmbience.update(APP_AMBIENCE_SCENE);
    playEffect('tap');
    playFootstep('stone');
    playPianoNote(261.63);
    const allSources = sourcesSince(start);
    expectAudible(allSources);

    doc.setHidden(true);
    expect(isBackgroundMuted()).toBe(true);
    expect(master.gain.value).toBe(0);
    expectSilent(allSources);

    // Engines ticking in the background and fresh one-shots must stay silent.
    scape.update(AMBIENT_INPUT);
    appAmbience.update(APP_AMBIENCE_SCENE);
    expectSilent(sourcesSince(start));
    const hiddenStart = mark();
    playEffect('jump');
    playFootstep('grass');
    playFrequency(440);
    playPianoNote(440);
    expectSilent(sourcesSince(hiddenStart));

    doc.setHidden(false);
    expect(isBackgroundMuted()).toBe(false);
    expect(master.gain.value).toBe(1);
    // The engines react to visibilitychange themselves, even before their next tick.
    expectAudible(sourcesSince(start));
    // Ambient components re-tick on visibilitychange; restore their own gain too.
    scape.update(AMBIENT_INPUT);
    appAmbience.update(APP_AMBIENCE_SCENE);
    expectAudible(sourcesSince(start));
    const visibleStart = mark();
    playEffect('tap');
    playFootstep('stone');
    playFrequency(330);
    expectAudible(sourcesSince(visibleStart));
  });

  it('setAmbienceOn(false) silences only ambient while effects, notes and the global gate stay live', () => {
    setupAudio();
    const ambientStart = mark();
    const scape = createAmbientSoundscape();
    defer(() => scape.dispose());
    scape.update(AMBIENT_INPUT);
    const appAmbience = createAmbience(ctx as unknown as AudioContext);
    defer(() => appAmbience.close());
    appAmbience.update(APP_AMBIENCE_SCENE);
    const ambientEnd = mark();
    const ambientSources = sourcesBetween(ambientStart, ambientEnd);
    expectAudible(ambientSources);

    const fxStart = ambientEnd;
    playEffect('tap');
    playFootstep('stone');
    playFrequency(440);
    playPianoNote(330);
    const fxSources = sourcesSince(fxStart);
    expectAudible(fxSources);

    setAmbienceOn(false);
    expect(isAmbientAudible()).toBe(false);
    expect(isSoundAudible()).toBe(true);
    expect(master.gain.value).toBe(1); // global gate untouched
    // Engines react to the audio-state event immediately, before their next poll tick.
    expectSilent(sourcesBetween(ambientStart, ambientEnd));
    scape.update(AMBIENT_INPUT);
    appAmbience.update(APP_AMBIENCE_SCENE);
    expectSilent(sourcesBetween(ambientStart, ambientEnd));
    expectAudible(fxSources); // already playing non-ambient sounds continue

    const whileOff = mark();
    playEffect('tap');
    playFootstep('grass');
    playFrequency(392);
    playPianoNote(392);
    expectAudible(sourcesSince(whileOff));

    setAmbienceOn(true);
    expectAudible(sourcesBetween(ambientStart, ambientEnd));
    scape.update(AMBIENT_INPUT);
    appAmbience.update(APP_AMBIENCE_SCENE);
    expectAudible(sourcesBetween(ambientStart, ambientEnd));
    expect(master.gain.value).toBe(1);
  });

  it('cleans up audio-state subscriptions and rebinds the single visibility listener', () => {
    setupAudio();
    expect(doc.listenerCount('visibilitychange')).toBe(1);
    const seen = vi.fn();
    const unsubscribe = onAudioStateChange(seen);
    expect(audioStateListenerCount()).toBe(1);
    doc.setHidden(true);
    expect(seen).toHaveBeenCalledTimes(1);
    unsubscribe();
    expect(audioStateListenerCount()).toBe(0);
    doc.setHidden(false);
    expect(seen).toHaveBeenCalledTimes(1);
    expect(doc.listenerCount('visibilitychange')).toBe(1);

    // Ambient engines subscribe too and release their subscriptions on close/dispose.
    const scape = createAmbientSoundscape();
    const appAmbience = createAmbience(ctx as unknown as AudioContext);
    expect(audioStateListenerCount()).toBe(2);
    expect(doc.listenerCount('visibilitychange')).toBe(1);
    scape.dispose();
    appAmbience.close();
    expect(audioStateListenerCount()).toBe(0);

    // A controller subscribes to the central state, not the document.
    const controller = createSpatialGramophoneController();
    expect(audioStateListenerCount()).toBe(1);
    expect(doc.listenerCount('visibilitychange')).toBe(1);
    controller.dispose();
    expect(audioStateListenerCount()).toBe(0);
    expect(doc.listenerCount('visibilitychange')).toBe(1);

    // Swapping documents removes the old listener before binding the new one.
    const nextDoc = new FakeDocument();
    vi.stubGlobal('document', nextDoc);
    const unsubscribeNext = onAudioStateChange(() => {});
    expect(doc.listenerCount('visibilitychange')).toBe(0);
    expect(nextDoc.listenerCount('visibilitychange')).toBe(1);
    unsubscribeNext();
    nextDoc.setHidden(true);
    nextDoc.setHidden(false);
  });
});

describe('two gramophones in earshot', () => {
  it('plays the readable one when the nearer record has no seeders', async () => {
    setupAudio();
    const controller = createSpatialGramophoneController();
    defer(() => controller.dispose());
    controller.unlock();
    const [good] = makeGramophoneSnapshot();
    const lost: GramophoneSnapshot = {
      ...good!, artifactId: 'lost', x: 1,
      state: { ...good!.state, disc: { ...good!.state.disc!, id: 'lost', cid: 'f'.repeat(64) } },
    };
    const snaps = [lost, { ...good!, x: 3 }];
    const fetchBytes = async (cid: string) => (cid === lost.state.disc!.cid ? null : buildStarterLullabyMidi());

    controller.sync({ x: 0, z: 0 }, snaps, fetchBytes, Date.now());
    await flush();
    expect(controller.getStatus().lastError?.kind).toBe('no_seeders');
    controller.sync({ x: 0, z: 0 }, snaps, fetchBytes, Date.now());
    await flush();
    expect(controller.getStatus()).toMatchObject({ activeId: good!.artifactId, playing: true });
  });
});

describe('P6.4 headless safety', () => {
  it('keeps the gesture policy: soundContext waits for user activation before creating a context', () => {
    currentSoundContext()?.close();
    vi.unstubAllGlobals();
    const activation = { hasBeenActive: false };
    vi.stubGlobal('navigator', { userActivation: activation });
    vi.stubGlobal('AudioContext', FakeAudioContext);

    expect(soundContext()).toBeNull();
    playEffect('tap'); // no context yet: must stay silent without creating one
    expect(currentSoundContext()).toBeNull();

    activation.hasBeenActive = true;
    const created = soundContext();
    expect(created).toBeInstanceOf(FakeAudioContext);
    expect(created).toBe(currentSoundContext());
    expect(unlockGramophoneAudio()).toBe(created);
  });

  it('never throws and creates no sound when AudioContext and document are unavailable', async () => {
    currentSoundContext()?.close();
    vi.unstubAllGlobals();
    setSoundOn(true);
    setAmbienceOn(true);
    expect(isBackgroundMuted()).toBe(false);
    expect(isSoundAudible()).toBe(true);
    expect(isAmbientAudible()).toBe(true);

    const unsubscribe = onAudioStateChange(() => {});
    unsubscribe();
    expect(audioStateListenerCount()).toBe(0);
    expect(unlockSoundContext()).toBeNull();

    setSoundOn(false);
    expect(isAudioMuted()).toBe(true);
    setSoundOn(true);
    setAmbienceOn(false);
    expect(isAmbientAudible()).toBe(false);
    setAmbienceOn(true);

    expect(() => {
      applyMasterGain();
      playEffect('tap');
      playFootstep('stone');
      playFrequency(440);
      playPianoNote(440);
      const melody = playMelody([0, 2]);
      melody.stop();
      const scape = createAmbientSoundscape();
      scape.update({ fountainDistM: 1, campfireDistM: 1, night01: 1, gramophonePlaying: false });
      scape.dispose();
    }).not.toThrow();

    const midi = createMidiPlayer(buildStarterLullabyMidi());
    expect(() => { midi.play(); }).not.toThrow();
    expect(midi.getState().audioState).toBe('unavailable');
    midi.dispose();

    const controller = createSpatialGramophoneController();
    controller.unlock();
    controller.sync({ x: 0, z: 0 }, makeGramophoneSnapshot(), async () => null, Date.now());
    await flush();
    expect(controller.getStatus().audioState).toBe('unavailable');
    controller.dispose();
  });
});
