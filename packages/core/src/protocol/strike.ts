import {
  STAGGER_DURATION_MS, STRIKE_COOLDOWN_MS, STRIKE_HIT_SLACK_M, STRIKE_RANGE_M, STRIKE_STAMINA_COST, strikeDamageFor,
} from './conflict.js';
import type { ItemId } from './items.js';
import { applyDamage, type ActorVitals } from './vitals.js';

/**
 * Attack resolution shared by the browser (`src/app/combat.ts`) and the daemon. Leaf module on purpose:
 * `conflict.ts` is reachable from `vitals.ts`, so importing vitals there would close an ESM cycle.
 */

export type StrikeError =
  | 'downed' | 'staggered' | 'strike_cooldown' | 'low_stamina'
  | 'target_not_found' | 'self_target' | 'target_downed' | 'too_far';

export interface StrikeAttacker {
  id: string;
  pos: { x: number; z: number };
  vitalState?: string;
  staggeredUntil: number;
  lastStrikeAt: number;
  stamina: number;
  heldItemId?: ItemId;
}

export interface StrikeTarget {
  id: string;
  pos: { x: number; z: number };
  vitalState?: string;
}

/** The one rule set for every attack on a character: human click, hosted resident, fleet agent or MCP call. */
export const validateStrike = (
  attacker: StrikeAttacker,
  target: StrikeTarget | undefined,
  now: number,
): { ok: true; damage: number } | { ok: false; error: StrikeError; distanceM?: number; cooldownMs?: number } => {
  if (attacker.vitalState === 'downed') return { ok: false, error: 'downed' };
  if (now < attacker.staggeredUntil) return { ok: false, error: 'staggered' };
  const sinceLast = now - attacker.lastStrikeAt;
  if (sinceLast < STRIKE_COOLDOWN_MS) return { ok: false, error: 'strike_cooldown', cooldownMs: STRIKE_COOLDOWN_MS - sinceLast };
  if (attacker.stamina < STRIKE_STAMINA_COST) return { ok: false, error: 'low_stamina' };
  if (!target) return { ok: false, error: 'target_not_found' };
  if (target.id === attacker.id) return { ok: false, error: 'self_target' };
  if (target.vitalState === 'downed') return { ok: false, error: 'target_downed' };
  const distanceM = Math.hypot(attacker.pos.x - target.pos.x, attacker.pos.z - target.pos.z);
  if (distanceM > STRIKE_RANGE_M) return { ok: false, error: 'too_far', distanceM };
  return { ok: true, damage: strikeDamageFor(attacker.heldItemId) };
};

/** Receiver-side check: a signed strike only lands when its claimed origin is plausibly within reach of the victim. */
export const isStrikeInReach = (from: { x: number; z: number }, victim: { x: number; z: number }): boolean =>
  Math.hypot(from.x - victim.x, from.z - victim.z) <= STRIKE_RANGE_M + STRIKE_HIT_SLACK_M;

export interface StrikeBody {
  vitals: ActorVitals;
  poise: number;
  staggeredUntil: number;
  lastHitAt: number;
}

/** Victim-side outcome shared by every body owner. `isKnockedOut` is true only on the hit that breaks poise. */
export const applyStrike = (body: StrikeBody, damage: number, now: number): { body: StrikeBody; isKnockedOut: boolean } => {
  const poise = Math.max(0, body.poise - Math.max(0, damage));
  const isKnockedOut = poise <= 0 && now >= body.staggeredUntil;
  return {
    isKnockedOut,
    body: {
      vitals: applyDamage(body.vitals, damage, now, 'combat'),
      poise,
      staggeredUntil: isKnockedOut ? now + STAGGER_DURATION_MS : body.staggeredUntil,
      lastHitAt: now,
    },
  };
};
