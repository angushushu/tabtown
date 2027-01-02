/**
 * Spatial public Gramophone playback controller.
 * Driven purely by Yjs timestamp state (`evaluateGramophoneState`) + distance attenuation (4m..22m).
 * Never writes playback ticks to Yjs, unlocks a shared AudioContext synchronously on user gesture,
 * and reports missing-blob / corrupt-MIDI errors once per cooldown instead of failing silently.
 */
import { computeFadeForProfile } from '../../packages/core/src/protocol/fading';
import { parseSmfMidiSafe } from '../../packages/core/src/protocol/midiParser';
import { evaluateGramophoneState, type GramophoneState } from '../../packages/core/src/protocol/stations';
import { isSoundAudible, onAudioStateChange } from '../state/audioState';
import {
  createMidiPlayer,
  getSharedAudioContext,
  unlockGramophoneAudio,
  type MidiPlayer,
} from './midiPlayer';

export const GRAMOPHONE_FULL_DIST_M = 4;
export const GRAMOPHONE_MAX_DIST_M = 22;
const RETRY_ERROR_COOLDOWN_MS = 8_000;

export const gramophoneGainForDistance = (distM: number): number => {
  if (!Number.isFinite(distM) || distM <= GRAMOPHONE_FULL_DIST_M) return 1;
  if (distM >= GRAMOPHONE_MAX_DIST_M) return 0;
  const t = 1 - (distM - GRAMOPHONE_FULL_DIST_M) / (GRAMOPHONE_MAX_DIST_M - GRAMOPHONE_FULL_DIST_M);
  return Math.max(0, Math.min(1, t * t));
};

export interface GramophoneSnapshot {
  artifactId: string;
  x: number;
  z: number;
  state: GramophoneState;
}

export type GramophoneErrorKind = 'no_seeders' | 'parse_error';

export interface GramophoneStatus {
  unlocked: boolean;
  muted: boolean;
  activeId: string | null;
  activeCid: string | null;
  activeTitle: string | null;
  playing: boolean;
  currentSec: number;
  durationSec: number;
  noteCount: number;
  activeVoices: number;
  cursorIdx: number;
  audioState: AudioContextState | 'unavailable';
  lastError: { kind: GramophoneErrorKind; title: string; cid: string } | null;
}

export interface SpatialGramophoneController {
  sync: (
    playerPos: { x: number; z: number },
    gramophones: readonly GramophoneSnapshot[],
    fetchBytes: (cid: string) => Promise<Uint8Array | null>,
    nowMs?: number,
  ) => void;
  setMuted: (muted: boolean) => void;
  isMuted: () => boolean;
  unlock: () => void;
  getStatus: () => GramophoneStatus;
  dispose: () => void;
}

export const createSpatialGramophoneController = (
  opts: { onError?: (kind: GramophoneErrorKind, discTitle: string, cid: string) => void } = {},
): SpatialGramophoneController => {
  let muted = false;
  let unlocked = false;
  let activeId: string | null = null;
  let activeCid: string | null = null;
  let activeTitle: string | null = null;
  let player: MidiPlayer | null = null;
  let syncEpoch = 0;
  let latestSnapshots: readonly GramophoneSnapshot[] = [];
  let latestPos: { x: number; z: number } = { x: 0, z: 0 };
  let latestFetch: ((cid: string) => Promise<Uint8Array | null>) | null = null;
  let lastError: GramophoneStatus['lastError'] = null;
  const loadingCids = new Set<string>();
  const failedAt = new Map<string, number>();
  let audible = isSoundAudible();

  const isCoolingDown = (cid: string, nowMs: number): boolean => {
    const at = failedAt.get(cid);
    return at !== undefined && nowMs - at < RETRY_ERROR_COOLDOWN_MS;
  };

  const stopActive = () => {
    syncEpoch += 1;
    player?.dispose();
    player = null;
    activeId = null;
    activeCid = null;
    activeTitle = null;
  };

  const reportError = (kind: GramophoneErrorKind, title: string, cid: string, nowMs: number) => {
    lastError = { kind, title, cid };
    failedAt.set(cid, nowMs);
    opts.onError?.(kind, title, cid);
  };

  const unlock = () => {
    unlocked = true;
    unlockGramophoneAudio();
  };

  const sync = (
    playerPos: { x: number; z: number },
    gramophones: readonly GramophoneSnapshot[],
    fetchBytes: (cid: string) => Promise<Uint8Array | null>,
    nowMs = Date.now(),
  ) => {
    latestSnapshots = gramophones;
    latestPos = playerPos;
    latestFetch = fetchBytes;
    if (muted || !unlocked || !isSoundAudible()) {
      if (player) stopActive();
      return;
    }

    let best: { g: GramophoneSnapshot; dist: number; offsetSec: number } | null = null;
    for (const g of gramophones) {
      const view = evaluateGramophoneState(g.state, nowMs);
      if (!view.isPlaying || !g.state.disc?.cid) continue;
      const dist = Math.hypot(playerPos.x - g.x, playerPos.z - g.z);
      if (dist > GRAMOPHONE_MAX_DIST_M) continue;
      // 读不出来的唱片在冷却期内不占名额，让旁边能播的那台出声。
      if (isCoolingDown(g.state.disc.cid, nowMs)) continue;
      if (!best || dist < best.dist) {
        best = { g, dist, offsetSec: view.offsetSec };
      }
    }

    if (!best) {
      if (player) stopActive();
      return;
    }

    const disc = best.g.state.disc!;
    const cid = disc.cid!;
    const fade = computeFadeForProfile(disc.lastTouchedAt, nowMs, 'midi_tape').fade01;
    const distGain = gramophoneGainForDistance(best.dist);

    if (activeId === best.g.artifactId && activeCid === cid && player) {
      player.setFade(fade);
      player.setVolume(distGain);
      const ps = player.getState();
      if (!ps.playing && best.g.state.loop && ps.noteCount > 0) {
        player.seek(best.offsetSec);
        player.play();
      } else if (Math.abs(ps.currentSec - best.offsetSec) > 1.2) {
        player.seek(best.offsetSec);
      }
      return;
    }

    if (loadingCids.has(cid)) return;

    const myEpoch = ++syncEpoch;
    const targetId = best.g.artifactId;
    loadingCids.add(cid);
    void fetchBytes(cid)
      .then((bytes) => {
        loadingCids.delete(cid);
        if (myEpoch !== syncEpoch || muted || !unlocked || !isSoundAudible()) return;
        const fresh = latestSnapshots.find((g) => g.artifactId === targetId);
        if (!fresh || fresh.state.disc?.cid !== cid) return;
        const liveNow = Date.now();
        const liveView = evaluateGramophoneState(fresh.state, liveNow);
        if (!liveView.isPlaying) return;

        if (!bytes) {
          reportError('no_seeders', disc.title, cid, liveNow);
          return;
        }
        const parsed = parseSmfMidiSafe(bytes);
        if (parsed.error || parsed.notes.length === 0 || parsed.totalDurationSec <= 0) {
          reportError('parse_error', disc.title, cid, liveNow);
          return;
        }

        const freshDist = Math.hypot(latestPos.x - fresh.x, latestPos.z - fresh.z);
        if (freshDist > GRAMOPHONE_MAX_DIST_M) return;

        lastError = null;
        failedAt.delete(cid);
        player?.dispose();
        player = createMidiPlayer(parsed, computeFadeForProfile(disc.lastTouchedAt, liveNow, 'midi_tape').fade01, undefined, {
          audioContext: getSharedAudioContext(),
          volume: gramophoneGainForDistance(freshDist),
        });
        activeId = targetId;
        activeCid = cid;
        activeTitle = disc.title;
        player.seek(liveView.offsetSec);
        player.play();
      })
      .catch(() => {
        loadingCids.delete(cid);
        if (myEpoch === syncEpoch) reportError('no_seeders', disc.title, cid, Date.now());
      });
  };

  /** 静音或标签页回来时，按最近一次同步到的现场状态重新拉起留声机 */
  const refresh = () => {
    if (unlocked && !muted && isSoundAudible() && latestFetch) {
      sync(latestPos, latestSnapshots, latestFetch);
    }
  };

  const unsubscribeAudio = onAudioStateChange(() => {
    if (!isSoundAudible()) {
      audible = false;
      if (player) stopActive();
      return;
    }
    if (audible) return;
    audible = true;
    refresh();
  });

  const getStatus = (): GramophoneStatus => {
    const ps = player?.getState();
    return {
      unlocked,
      muted,
      activeId,
      activeCid,
      activeTitle,
      playing: ps?.playing ?? false,
      currentSec: ps?.currentSec ?? 0,
      durationSec: ps?.durationSec ?? 0,
      noteCount: ps?.noteCount ?? 0,
      activeVoices: ps?.activeVoices ?? 0,
      cursorIdx: ps?.cursorIdx ?? 0,
      audioState: ps?.audioState ?? getSharedAudioContext()?.state ?? 'unavailable',
      lastError,
    };
  };

  return {
    sync,
    setMuted: (m) => {
      const wasMuted = muted;
      muted = m;
      if (muted) stopActive();
      else if (wasMuted) refresh();
    },
    isMuted: () => muted,
    unlock,
    getStatus,
    dispose: () => {
      unsubscribeAudio();
      latestFetch = null;
      stopActive();
    },
  };
};
