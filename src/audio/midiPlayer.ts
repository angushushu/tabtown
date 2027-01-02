/**
 * Zero-dependency Cozy Web Audio MIDI Synth with rolling lookahead scheduling,
 * polyphony cap, warm DynamicsCompressor mastering, Channel 10 percussion clicks,
 * synchronous gesture unlock, and live fade degradation.
 * - fade01 = 0: crisp, clear music-box / soft Rhodes playback.
 * - fade01 > 0.35: warm low-pass rolloff (14000 -> 1400 Hz), gentle tape wow/flutter LFO,
 *   and ultra-soft analog hiss. Calling `setFade(0)` clears it up in real time!
 */
import { parseSmfMidi, type ParsedMidi } from '../../packages/core/src/protocol/midiParser';
import { currentSoundContext, masterOutput, unlockSoundContext } from '../state/audioState';

export const MAX_VOICES = 20;
export const LOOKAHEAD_WINDOW_SEC = 0.25;
export const SCHEDULER_INTERVAL_MS = 100;
/** 与街角钢琴（单音峰值约 0.28）同一响度档；和弦峰值由前级压缩器收住。 */
const MASTER_BASE_GAIN = 0.95;

export interface MidiPlayerState {
  playing: boolean;
  currentSec: number;
  durationSec: number;
  fade01: number;
  clarityPct: number;
  activeNotes: number[];
  activeVoices: number;
  noteCount: number;
  cursorIdx: number;
  audioState: AudioContextState | 'unavailable';
}

export interface MidiPlayerOptions {
  audioContext?: AudioContext | null;
  volume?: number;
}

export interface MidiPlayer {
  play: () => void;
  pause: () => void;
  stop: () => void;
  seek: (sec: number) => void;
  setFade: (fade01: number) => void;
  setVolume: (volume01: number) => void;
  getState: () => MidiPlayerState;
  dispose: () => void;
}

/**
 * Synchronously create/resume the shared Web AudioContext inside a user gesture
 * (pointerdown / keydown / [E] interaction) so browser autoplay policies never mute playback.
 */
export const unlockGramophoneAudio = (): AudioContext | null => unlockSoundContext();

export const getSharedAudioContext = (): AudioContext | null => currentSoundContext();

const midiNoteToFreq = (note: number): number => 440 * Math.pow(2, (note - 69) / 12);

const lowpassFreqForFade = (fade01: number): number => {
  const f = Math.min(1, Math.max(0, fade01));
  if (f <= 0.1) return 14_000;
  return Math.round(14_000 * Math.pow(1_400 / 14_000, f));
};

const firstNoteIndexAt = (notes: ParsedMidi['notes'], sec: number): number => {
  let lo = 0;
  let hi = notes.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (notes[mid]!.startSec < sec) lo = mid + 1;
    else hi = mid;
  }
  return lo;
};

interface ActiveVoice {
  endTime: number;
  stop: () => void;
}

export const createMidiPlayer = (
  midiBytesOrParsed: Uint8Array | ParsedMidi,
  initialFade01 = 0,
  onStateChange?: (state: MidiPlayerState) => void,
  opts: MidiPlayerOptions = {},
): MidiPlayer => {
  const parsed: ParsedMidi =
    midiBytesOrParsed instanceof Uint8Array ? parseSmfMidi(midiBytesOrParsed) : midiBytesOrParsed;

  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let compressor: DynamicsCompressorNode | null = null;
  let lowpass: BiquadFilterNode | null = null;
  let hissGain: GainNode | null = null;
  let hissSource: AudioBufferSourceNode | null = null;
  let percBuffer: AudioBuffer | null = null;
  let activeVoices: ActiveVoice[] = [];
  let timerId: ReturnType<typeof setInterval> | null = null;

  let playing = false;
  let fade01 = Math.min(1, Math.max(0, initialFade01));
  let volume01 = Math.min(1, Math.max(0, opts.volume ?? 1));
  let offsetSec = 0;
  let startedAtCtxTime = 0;
  let startedWallMs = 0;
  let cursorIdx = 0;

  const ensureAudio = (): AudioContext | null => {
    if (ctx && ctx.state !== 'closed') return ctx;
    const audio = opts.audioContext && opts.audioContext.state !== 'closed'
      ? opts.audioContext
      : getSharedAudioContext();
    if (!audio) return null;
    const output = masterOutput(audio);
    if (!output) return null;

    lowpass = audio.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = lowpassFreqForFade(fade01);
    lowpass.Q.value = 0.7;

    compressor = audio.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.01;
    compressor.release.value = 0.15;

    masterGain = audio.createGain();
    masterGain.gain.value = MASTER_BASE_GAIN * volume01;

    lowpass.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(output);

    // Ultra-soft tape hiss buffer (only audible when fade01 > 0.35)
    const sampleRate = audio.sampleRate || 44100;
    const len = sampleRate * 2;
    const noiseBuf = audio.createBuffer(1, len, sampleRate);
    const data = noiseBuf.getChannelData(0);
    let b0 = 0;
    for (let i = 0; i < len; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.92 * b0 + white * 0.08;
      data[i] = b0;
    }
    hissGain = audio.createGain();
    hissGain.gain.value = 0;
    hissGain.connect(masterGain);
    hissSource = audio.createBufferSource();
    hissSource.buffer = noiseBuf;
    hissSource.loop = true;
    hissSource.connect(hissGain);
    hissSource.start();

    // Short white-noise buffer for soft Channel 10 percussion clicks
    const percLen = Math.max(128, Math.floor(sampleRate * 0.05));
    percBuffer = audio.createBuffer(1, percLen, sampleRate);
    const pd = percBuffer.getChannelData(0);
    for (let i = 0; i < percLen; i += 1) {
      pd[i] = (Math.random() * 2 - 1) * (1 - i / percLen);
    }

    ctx = audio;
    updateTapeEffects();
    return ctx;
  };

  const updateTapeEffects = () => {
    if (!ctx || !lowpass || !hissGain) return;
    const now = ctx.currentTime;
    lowpass.frequency.setTargetAtTime(lowpassFreqForFade(fade01), now, 0.08);
    const hissLevel = fade01 > 0.35 ? (fade01 - 0.35) * 0.045 * volume01 : 0;
    hissGain.gain.setTargetAtTime(hissLevel, now, 0.08);
  };

  const currentSec = (): number => {
    if (!playing) return offsetSec;
    const elapsed = ctx && ctx.state === 'running'
      ? Math.max(0, ctx.currentTime - startedAtCtxTime)
      : Math.max(0, (Date.now() - startedWallMs) / 1000);
    return Math.min(parsed.totalDurationSec, Math.max(0, offsetSec + elapsed));
  };

  const activeNotesAt = (sec: number): number[] => {
    const out: number[] = [];
    for (let i = Math.max(0, cursorIdx - 64); i < parsed.notes.length; i += 1) {
      const n = parsed.notes[i]!;
      if (n.startSec > sec) break;
      if (n.startSec <= sec && n.startSec + n.durationSec >= sec) out.push(n.note);
      if (out.length >= 8) break;
    }
    return out;
  };

  const getState = (): MidiPlayerState => {
    const sec = currentSec();
    return {
      playing,
      currentSec: sec,
      durationSec: parsed.totalDurationSec,
      fade01,
      clarityPct: Math.round((1 - fade01) * 100),
      activeNotes: playing ? activeNotesAt(sec) : [],
      activeVoices: activeVoices.length,
      noteCount: parsed.notes.length,
      cursorIdx,
      audioState: ctx?.state ?? 'unavailable',
    };
  };

  const emit = () => onStateChange?.(getState());

  const pruneAndCapVoices = (nowCtx: number) => {
    activeVoices = activeVoices.filter((v) => v.endTime > nowCtx);
    while (activeVoices.length >= MAX_VOICES) {
      const oldest = activeVoices.shift();
      try { oldest?.stop(); } catch { /* ignore already stopped */ }
    }
  };

  const stopVoices = () => {
    for (const v of activeVoices) {
      try { v.stop(); } catch { /* ignore already stopped */ }
    }
    activeVoices = [];
  };

  const schedulePercussion = (audio: AudioContext, dest: AudioNode, note: number, velocity: number, startTime: number) => {
    const peak = Math.min(0.14, (velocity / 127) * 0.12);
    if (note <= 38) {
      // Soft kick thump
      const osc = audio.createOscillator();
      const env = audio.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, startTime);
      osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.09);
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(peak * 1.1, startTime + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.1);
      osc.connect(env);
      env.connect(dest);
      const endTime = startTime + 0.11;
      osc.start(startTime);
      osc.stop(endTime);
      activeVoices.push({ endTime, stop: () => osc.stop() });
      return;
    }
    if (!percBuffer) return;
    const src = audio.createBufferSource();
    src.buffer = percBuffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = note >= 42 ? 2800 : 1200;
    const env = audio.createGain();
    env.gain.setValueAtTime(peak * 0.65, startTime);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.045);
    src.connect(filter);
    filter.connect(env);
    env.connect(dest);
    const endTime = startTime + 0.055;
    src.start(startTime);
    src.stop(endTime);
    activeVoices.push({ endTime, stop: () => src.stop() });
  };

  const scheduleWindow = () => {
    if (!playing) return;
    if (parsed.notes.length === 0 || parsed.totalDurationSec <= 0) {
      playing = false;
      if (timerId) { clearInterval(timerId); timerId = null; }
      emit();
      return;
    }
    const nowSec = currentSec();
    const horizon = nowSec + LOOKAHEAD_WINDOW_SEC;
    if (ctx && lowpass && ctx.state === 'running') {
      const nowCtx = ctx.currentTime;
      const baseCtx = startedAtCtxTime - offsetSec;

      while (cursorIdx < parsed.notes.length) {
        const n = parsed.notes[cursorIdx]!;
        if (n.startSec > horizon) break;
        cursorIdx += 1;
        // Skip notes already well in the past (e.g. after tab sleep)
        if (n.startSec + n.durationSec < nowSec - 0.05) continue;

        pruneAndCapVoices(nowCtx);
        const startTime = Math.max(nowCtx + 0.008, baseCtx + n.startSec);

        if (n.channel === 9) {
          schedulePercussion(ctx, lowpass, n.note, n.velocity, startTime);
          continue;
        }

        const dur = Math.max(0.05, Math.min(6, n.durationSec));
        const endTime = startTime + dur;

        const osc = ctx.createOscillator();
        const sub = ctx.createOscillator();
        const env = ctx.createGain();

        osc.type = n.channel === 1 ? 'sine' : 'triangle';
        sub.type = 'sine';
        const freq = midiNoteToFreq(n.note);
        osc.frequency.setValueAtTime(freq, startTime);
        sub.frequency.setValueAtTime(freq * 2, startTime);

        let lfo: OscillatorNode | null = null;
        if (fade01 > 0.35) {
          lfo = ctx.createOscillator();
          const lfoDepth = ctx.createGain();
          lfo.frequency.value = 1.6 + fade01 * 2.1;
          lfoDepth.gain.value = (fade01 - 0.35) * 28;
          lfo.connect(lfoDepth);
          lfoDepth.connect(osc.detune);
          lfoDepth.connect(sub.detune);
          lfo.start(startTime);
          lfo.stop(endTime + 0.22);
        }

        const peak = (Math.max(12, n.velocity) / 127) * (n.channel === 1 ? 0.14 : 0.2);
        const subGain = ctx.createGain();
        subGain.gain.value = n.channel === 1 ? 0.06 : 0.18;

        env.gain.setValueAtTime(0.0001, startTime);
        env.gain.linearRampToValueAtTime(peak, startTime + 0.015);
        env.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.42), startTime + Math.min(0.18, dur * 0.5));
        env.gain.exponentialRampToValueAtTime(0.0001, endTime + 0.18);

        osc.connect(env);
        sub.connect(subGain);
        subGain.connect(env);
        env.connect(lowpass);

        const voiceEnd = endTime + 0.22;
        osc.start(startTime);
        sub.start(startTime);
        osc.stop(voiceEnd);
        sub.stop(voiceEnd);
        activeVoices.push({
          endTime: voiceEnd,
          stop: () => {
            osc.stop();
            sub.stop();
            lfo?.stop();
          },
        });
      }
    } else {
      // Headless / suspended fallback: keep cursor advancing silently so state/seek stay exact.
      while (cursorIdx < parsed.notes.length && parsed.notes[cursorIdx]!.startSec <= horizon) {
        cursorIdx += 1;
      }
    }

    if (nowSec >= parsed.totalDurationSec - 0.02) {
      playing = false;
      offsetSec = 0;
      cursorIdx = 0;
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
      stopVoices();
    }
    emit();
  };

  const play = () => {
    if (parsed.notes.length === 0 || parsed.totalDurationSec <= 0) {
      emit();
      return;
    }
    const c = ensureAudio();
    if (c && c.state === 'suspended') {
      try { void c.resume(); } catch { /* ignore */ }
    }
    if (playing) return;
    if (offsetSec >= parsed.totalDurationSec - 0.05) offsetSec = 0;
    playing = true;
    cursorIdx = firstNoteIndexAt(parsed.notes, offsetSec);
    startedAtCtxTime = c ? c.currentTime : 0;
    startedWallMs = Date.now();
    scheduleWindow();
    if (!timerId) {
      timerId = setInterval(scheduleWindow, SCHEDULER_INTERVAL_MS);
    }
    emit();
  };

  const pause = () => {
    if (!playing) return;
    offsetSec = currentSec();
    playing = false;
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    stopVoices();
    emit();
  };

  const stop = () => {
    pause();
    offsetSec = 0;
    cursorIdx = 0;
    emit();
  };

  const seek = (sec: number) => {
    const clamped = Math.min(parsed.totalDurationSec, Math.max(0, sec));
    const wasPlaying = playing;
    if (wasPlaying) pause();
    offsetSec = clamped;
    cursorIdx = firstNoteIndexAt(parsed.notes, clamped);
    if (wasPlaying) play();
    else emit();
  };

  const setFade = (nextFade01: number) => {
    fade01 = Math.min(1, Math.max(0, nextFade01));
    updateTapeEffects();
    emit();
  };

  const setVolume = (nextVolume01: number) => {
    volume01 = Math.min(1, Math.max(0, nextVolume01));
    if (ctx && masterGain) {
      masterGain.gain.setTargetAtTime(MASTER_BASE_GAIN * volume01, ctx.currentTime, 0.06);
    }
    updateTapeEffects();
  };

  const dispose = () => {
    stop();
    if (hissSource) {
      try { hissSource.stop(); } catch { /* ignore */ }
      try { hissSource.disconnect(); } catch { /* ignore */ }
      hissSource = null;
    }
    try { hissGain?.disconnect(); } catch { /* ignore */ }
    try { lowpass?.disconnect(); } catch { /* ignore */ }
    try { compressor?.disconnect(); } catch { /* ignore */ }
    try { masterGain?.disconnect(); } catch { /* ignore */ }
    ctx = null;
    masterGain = null;
    compressor = null;
    lowpass = null;
    hissGain = null;
    percBuffer = null;
  };

  return { play, pause, stop, seek, setFade, setVolume, getState, dispose };
};
