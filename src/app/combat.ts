import {
  HOSTILE_MEMORY_MS, MAX_POISE, MAX_STAMINA, POISE_REGEN_DELAY_MS, POISE_REGEN_PER_SEC, STAMINA_REGEN_PER_SEC, STRIKE_STAMINA_COST,
} from '../../packages/core/src/protocol/conflict';
import { applyStrike, isStrikeInReach, validateStrike, type StrikeBody, type StrikeError } from '../../packages/core/src/protocol/strike';
import { applyDamage, MAX_HP, MAX_HUNGER, type ActorVitals } from '../../packages/core/src/protocol/vitals';
import { actors, showEmote, type ActorRuntime } from '../state/actors';
import type { Vec3 } from '../types/protocol';

/** 原住民没有主人替它结算伤口：在场的每个客户端按同一条签名攻击各自演算，倒下这么久后自己爬起来 */
export const NATIVE_RECOVER_MS = 20_000;

interface SelfState { body: StrikeBody; stamina: number }

export interface CombatDeps {
  self: ActorRuntime;
  /** 主人的身体存在 store 里（含存档），这里只负责读和写回 */
  readSelf: (now: number) => SelfState;
  writeSelf: (body: StrikeBody, isKnockedOut: boolean, now: number) => void;
  spendSelfStamina: (cost: number) => void;
  isNative: (actorId: string) => boolean;
  /** 命中后向全镇广播签名事件、声响与见证记录 */
  publish: (attacker: ActorRuntime, target: ActorRuntime, damage: number, now: number) => void;
  /** 本机居民被打到失衡：掉落背包里的东西 */
  onKnockout: (actor: ActorRuntime) => void;
  /** 本机角色挨了打：叫醒它的头脑 */
  onAttacked: (victim: ActorRuntime, attackerId: string, damage: number, isFirstBlow: boolean) => void;
}

interface Resident { stamina: number; poise: number; staggeredUntil: number; lastHitAt: number; regenAt: number; downedAt: number | null }

export type StrikeOutcome = { ok: true; target: ActorRuntime } | { ok: false; error: StrikeError; distanceM?: number };

const vitalsOf = (actor: ActorRuntime, now: number): ActorVitals => ({
  hp: actor.hp ?? MAX_HP, hunger: actor.hunger ?? MAX_HUNGER, state: actor.vitalState ?? 'healthy', lastVitalSyncAt: now,
});

/**
 * 人与智能体共用的角色攻击结算：真人、托管分身、本机居民出手都走 `strikeAs`，
 * 挨打都走 `receive`。规则本身在 core 的 `strike.ts`，daemon 用的是同一份。
 */
export const createCombat = (deps: CombatDeps) => {
  const residents = new Map<string, Resident>();
  const lastStrikeAt = new Map<string, number>();
  /** 受害者 → 攻击者 → 时间。只在内存里，不写进世界 */
  const grudges = new Map<string, Map<string, number>>();

  const residentOf = (actor: ActorRuntime, now: number): Resident => {
    const old = residents.get(actor.id)
      ?? { stamina: MAX_STAMINA, poise: MAX_POISE, staggeredUntil: 0, lastHitAt: 0, regenAt: now, downedAt: null };
    const dtS = Math.max(0, now - old.regenAt) / 1000;
    const canRegenPoise = now >= old.staggeredUntil && now - old.lastHitAt > POISE_REGEN_DELAY_MS;
    const next = {
      ...old,
      regenAt: now,
      stamina: Math.min(MAX_STAMINA, old.stamina + dtS * STAMINA_REGEN_PER_SEC),
      poise: canRegenPoise ? Math.min(MAX_POISE, old.poise + dtS * POISE_REGEN_PER_SEC) : old.poise,
    };
    residents.set(actor.id, next);
    return next;
  };

  const isHostile = (victimId: string, otherId: string, now = Date.now()): boolean =>
    now - (grudges.get(victimId)?.get(otherId) ?? -Infinity) < HOSTILE_MEMORY_MS;

  const landOn = (victim: ActorRuntime, attackerId: string, damage: number, now: number) => {
    const isFirstBlow = !isHostile(victim.id, attackerId, now);
    grudges.set(victim.id, new Map([...(grudges.get(victim.id) ?? []), [attackerId, now]]));
    if (victim === deps.self) {
      const hit = applyStrike(deps.readSelf(now).body, damage, now);
      deps.writeSelf(hit.body, hit.isKnockedOut, now);
    } else {
      const resident = residentOf(victim, now);
      const { body, isKnockedOut } = applyStrike({ ...resident, vitals: vitalsOf(victim, now) }, damage, now);
      const isDown = body.vitals.state === 'downed';
      residents.set(victim.id, {
        ...resident, poise: body.poise, staggeredUntil: body.staggeredUntil, lastHitAt: now, downedAt: isDown ? now : null,
      });
      Object.assign(victim, {
        hp: body.vitals.hp, hunger: body.vitals.hunger, vitalState: body.vitals.state,
        poise: body.poise, isStaggered: now < body.staggeredUntil,
        ...((isDown || isKnockedOut) && { pose: 'down' as const }),
      });
      if (isKnockedOut && victim.isLocal) deps.onKnockout(victim);
    }
    deps.onAttacked(victim, attackerId, damage, isFirstBlow);
  };

  /** 这具身体的伤由本机结算：主人、本机居民，以及没有主人的原住民 */
  const settlesHere = (actor: ActorRuntime): boolean =>
    actor.kind !== 'sprite' && (actor.isLocal || deps.isNative(actor.id));

  const strikeAs = (attacker: ActorRuntime, targetId: string, now = Date.now()): StrikeOutcome => {
    const isSelf = attacker === deps.self;
    const own = isSelf ? deps.readSelf(now) : undefined;
    const resident = isSelf ? undefined : residentOf(attacker, now);
    const found = actors.get(targetId);
    const target = found?.kind === 'sprite' ? undefined : found;
    const verdict = validateStrike({
      id: attacker.id, pos: attacker.pos, vitalState: attacker.vitalState, heldItemId: attacker.heldItemId,
      staggeredUntil: own?.body.staggeredUntil ?? resident!.staggeredUntil,
      stamina: own?.stamina ?? resident!.stamina,
      lastStrikeAt: lastStrikeAt.get(attacker.id) ?? 0,
    }, target, now);
    if (!verdict.ok) return { ok: false, error: verdict.error, ...(verdict.distanceM !== undefined && { distanceM: verdict.distanceM }) };
    if (!target) return { ok: false, error: 'target_not_found' };
    lastStrikeAt.set(attacker.id, now);
    Object.assign(attacker, { lastSwingAt: now, rotY: Math.atan2(target.pos.x - attacker.pos.x, target.pos.z - attacker.pos.z) });
    if (isSelf) deps.spendSelfStamina(STRIKE_STAMINA_COST);
    else residents.set(attacker.id, { ...resident!, stamina: resident!.stamina - STRIKE_STAMINA_COST });
    deps.publish(attacker, target, verdict.damage, now);
    showEmote(target, '！');
    // 自己发出的广播不会回到自己这里，本机结算的身体要就地落伤
    if (settlesHere(target)) landOn(target, attacker.id, verdict.damage, now);
    return { ok: true, target };
  };

  /** 别人签名的攻击到了：只结算归本机管、且确实够得着的身体 */
  const receive = (strike: { actorId: string; targetActorId: string; damage: number; pos: Vec3 }, now = Date.now()): boolean => {
    const victim = actors.get(strike.targetActorId);
    if (!victim || !settlesHere(victim) || !isStrikeInReach(strike.pos, victim.pos)) return false;
    landOn(victim, strike.actorId, strike.damage, now);
    return true;
  };

  /** 非角色造成的伤（野猪反击等）：只掉血，不动韧性也不记仇 */
  const wound = (actor: ActorRuntime, damage: number, now = Date.now()) => {
    if (actor === deps.self) {
      const { body } = deps.readSelf(now);
      return deps.writeSelf({ ...body, vitals: applyDamage(body.vitals, damage, now, 'combat') }, false, now);
    }
    const vitals = applyDamage(vitalsOf(actor, now), damage, now, 'combat');
    Object.assign(actor, { hp: vitals.hp, vitalState: vitals.state, ...(vitals.state === 'downed' && { pose: 'down' as const }) });
  };

  /** 失衡到点起身；原住民倒地一段时间后自行恢复 */
  const tick = (now = Date.now()) => {
    for (const [id, resident] of residents) {
      const actor = actors.get(id);
      if (!actor) {
        residents.delete(id);
        grudges.delete(id);
        lastStrikeAt.delete(id);
        continue;
      }
      const isRecovered = resident.downedAt !== null && deps.isNative(id) && now - resident.downedAt >= NATIVE_RECOVER_MS;
      if (isRecovered) {
        residents.set(id, { ...resident, downedAt: null, poise: MAX_POISE, staggeredUntil: 0 });
        Object.assign(actor, { hp: MAX_HP, vitalState: 'healthy' });
      }
      const isStaggered = !isRecovered && now < resident.staggeredUntil;
      const isDown = isStaggered || actor.vitalState === 'downed';
      if (actor.isStaggered !== isStaggered) actor.isStaggered = isStaggered;
      if (!isDown && actor.pose === 'down') actor.pose = 'none';
    }
  };

  const isHelpless = (actor: ActorRuntime): boolean => actor.vitalState === 'downed' || actor.isStaggered === true;

  return { strikeAs, receive, wound, tick, isHostile, isHelpless };
};

export type Combat = ReturnType<typeof createCombat>;
