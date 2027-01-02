import type { ChunkKey, PeerId } from '../adapters/index.js';
import { isPeerId } from './agentCard.js';
import type { GatherableItemId, ItemId } from './items.js';
import { WORLD_COORD_LIMIT } from './world.js';
import { REACH } from './reach.js';

/**
 * TabTown v2.4: Natural Physical Conflict, Structural Damage,
 * Witness Poise Verification, and Verifiable IncidentEvidence. Strictly zero-DOM.
 */

export const STRIKE_RANGE_M = REACH.attack;
export const STRIKE_COOLDOWN_MS = 1_200;
export const STRIKE_STAMINA_COST = 20;
export const BASE_STRIKE_POISE = 25;
export const TOOL_STRIKE_BONUS = 15;
export const MAX_POISE = 100;
export const MAX_STAMINA = 100;
export const POISE_REGEN_PER_SEC = 5;
export const STAMINA_REGEN_PER_SEC = 10;
export const POISE_REGEN_DELAY_MS = 3_500;
export const STAGGER_DURATION_MS = 20_000;

/** Extra reach a victim grants the attacker's signed position to absorb interpolation and network lag. */
export const STRIKE_HIT_SLACK_M = 2;
/** How long a citizen remembers who hit it; only remembered attackers are offered as a counter-attack target. */
export const HOSTILE_MEMORY_MS = 90_000;

export const DAMAGE_PROP_RANGE_M = REACH.damageProp;
export const DAMAGE_PROP_COOLDOWN_MS = 450;
export const DAMAGE_PROP_STAMINA_COST = 15;
export const BASE_PROP_DAMAGE = 20;
export const TOOL_PROP_DAMAGE = 38;
export const PILFER_RANGE_M = 2.2;
export const SALVAGE_MIN_RATIO = 0.4;
export const SALVAGE_RATIO_SPAN = 0.21;

export const HEAR_PILFER_RADIUS_M = 16;
export const HEAR_COMBAT_RADIUS_M = 32;

export type IncidentKind = 'strike' | 'damage_prop' | 'pilfer' | 'combat_desync';

export interface IncidentEvidence {
  id: string;
  kind: IncidentKind;
  perpetratorPeerId: PeerId;
  targetId: string;
  chunk: ChunkKey;
  pos: { x: number; y: number; z: number };
  eventSeq: number;
  eventSignature: string;
  detail: string;
  ts: number;
}

export const isHeavyTool = (heldItemId?: ItemId | string): boolean =>
  heldItemId === 'hammer' || heldItemId === 'crowbar' || heldItemId === 'stone_axe';

export const strikeDamageFor = (heldItemId?: ItemId): number =>
  BASE_STRIKE_POISE + (isHeavyTool(heldItemId) ? TOOL_STRIKE_BONUS : 0);

export const propDamageFor = (heldItemId?: ItemId): number =>
  isHeavyTool(heldItemId) ? TOOL_PROP_DAMAGE : BASE_PROP_DAMAGE;

export const effectiveDurability = (
  base: number,
  metabolicTier?: 'faint' | 'steady' | 'vivid' | 'resonant',
): number => {
  const mult =
    metabolicTier === 'resonant' ? 1.6 :
    metabolicTier === 'vivid' ? 1.3 :
    metabolicTier === 'faint' ? 0.6 : 1.0;
  return Math.max(10, Math.round(base * mult));
};

/** Deterministic raw material spill fraction in [0.4, 0.6] when a prop/structure breaks. */
export const spillMaterialsOnBreak = (
  cost: Partial<Record<GatherableItemId, number>>,
  seed = 1,
): Array<{ itemId: GatherableItemId; qty: number }> => {
  const ratio = SALVAGE_MIN_RATIO + ((Math.abs(seed) % Math.round(SALVAGE_RATIO_SPAN * 100)) / 100);
  const out: Array<{ itemId: GatherableItemId; qty: number }> = [];
  for (const [id, count] of Object.entries(cost)) {
    const qty = Math.max(1, Math.round((count ?? 0) * ratio));
    if ((count ?? 0) > 0) out.push({ itemId: id as GatherableItemId, qty });
  }
  return out;
};

export const buildIncidentEvidence = (input: IncidentEvidence): IncidentEvidence => ({
  ...input,
  id: input.id.slice(0, 96),
  targetId: input.targetId.slice(0, 96),
  detail: input.detail.slice(0, 140),
});

export const isIncidentEvidence = (v: unknown): v is IncidentEvidence => {
  const e = v as Partial<IncidentEvidence> | null;
  return !!e &&
    typeof e.id === 'string' && e.id.length >= 1 && e.id.length <= 96 &&
    (e.kind === 'strike' || e.kind === 'damage_prop' || e.kind === 'pilfer' || e.kind === 'combat_desync') &&
    isPeerId(e.perpetratorPeerId) &&
    typeof e.targetId === 'string' && e.targetId.length >= 1 && e.targetId.length <= 96 &&
    typeof e.chunk === 'string' && /^-?\d{1,3}_-?\d{1,3}$/.test(e.chunk) &&
    !!e.pos &&
    typeof e.pos.x === 'number' && Number.isFinite(e.pos.x) && Math.abs(e.pos.x) <= WORLD_COORD_LIMIT &&
    typeof e.pos.y === 'number' && Number.isFinite(e.pos.y) &&
    typeof e.pos.z === 'number' && Number.isFinite(e.pos.z) && Math.abs(e.pos.z) <= WORLD_COORD_LIMIT &&
    typeof e.eventSeq === 'number' && Number.isSafeInteger(e.eventSeq) &&
    typeof e.eventSignature === 'string' && e.eventSignature.length >= 1 && e.eventSignature.length <= 128 &&
    typeof e.detail === 'string' && e.detail.length <= 140 &&
    typeof e.ts === 'number' && Number.isFinite(e.ts);
};

interface TrackedActorPoise {
  poise: number;
  lastHitAt: number;
  staggerDueAt: number | null;
  observedStagger: boolean;
}

/**
 * Independent P2P witness tracker: verifies signed `strike` hits against expected poise.
 * If a target fails to enter `staggered` within grace window after verifiable KO hits,
 * witnesses emit `combat_desync` and can downgrade local trust.
 */
export const createPoiseTracker = (graceMs = 3_000) => {
  const tracked = new Map<string, TrackedActorPoise>();

  const currentEntry = (actorId: string, now: number): TrackedActorPoise => {
    const existing = tracked.get(actorId);
    if (!existing) {
      const fresh: TrackedActorPoise = { poise: MAX_POISE, lastHitAt: 0, staggerDueAt: null, observedStagger: false };
      tracked.set(actorId, fresh);
      return fresh;
    }
    if (existing.staggerDueAt === null && now - existing.lastHitAt > POISE_REGEN_DELAY_MS) {
      const elapsedS = (now - (existing.lastHitAt + POISE_REGEN_DELAY_MS)) / 1000;
      existing.poise = Math.min(MAX_POISE, existing.poise + elapsedS * POISE_REGEN_PER_SEC);
      if (existing.poise >= MAX_POISE) existing.observedStagger = false;
    }
    return existing;
  };

  return {
    recordHit: (targetActorId: string, damage: number, now: number): { poise: number; expectedStagger: boolean } => {
      const entry = currentEntry(targetActorId, now);
      entry.lastHitAt = now;
      entry.poise = Math.max(0, entry.poise - Math.max(1, damage));
      const expectedStagger = entry.poise === 0;
      if (expectedStagger && entry.staggerDueAt === null) {
        entry.staggerDueAt = now + graceMs;
        entry.observedStagger = false;
      }
      return { poise: entry.poise, expectedStagger };
    },
    observeStagger: (targetActorId: string, isStaggered: boolean): void => {
      const entry = tracked.get(targetActorId);
      if (!entry) return;
      if (isStaggered) {
        entry.observedStagger = true;
        entry.staggerDueAt = null;
        entry.poise = 0;
      }
    },
    checkDesyncs: (now: number): string[] => {
      const violators: string[] = [];
      for (const [actorId, entry] of tracked) {
        if (entry.staggerDueAt !== null && now >= entry.staggerDueAt && !entry.observedStagger) {
          violators.push(actorId);
          entry.staggerDueAt = null;
          entry.poise = MAX_POISE;
        }
      }
      return violators;
    },
    poiseOf: (targetActorId: string, now: number): number => currentEntry(targetActorId, now).poise,
    reset: (targetActorId: string): void => {
      tracked.delete(targetActorId);
    },
  };
};
