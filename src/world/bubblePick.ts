import { actors, type ActorRuntime } from '../state/actors';
import { t } from '../i18n';
import { useTownStore } from '../state/useTownStore';
import { heightAt } from './relief';

// Only render local translations of known codes. Never draw arbitrary remote labels.
const ACTIVITIES = new Map([
  ['walking', '🚶 ' + t('赶路中')], ['farming', '🌾 ' + t('照料农田')], ['fighting', '⚔️ ' + t('还手中')], ['hunting', '🏹 ' + t('打猎中')], ['watering', '💧 ' + t('浇水中')],
  ['gathering', '🧺 ' + t('采集材料')], ['cooking', '🍲 ' + t('料理中')], ['crafting', '🛠️ ' + t('制作中')],
  ['reading', '📖 ' + t('整理书架')], ['resting', '🪑 ' + t('小憩中')], ['chatting', '💬 ' + t('交谈中')],
  ['music', '🎵 ' + t('演奏中')], ['repairing', '🔧 ' + t('修缮中')], ['hauling', '📦 ' + t('搬运中')],
  ['working', '🧰 ' + t('忙碌中')],
]);
const ACTIVITY_TTL_MS = 20_000;

export const activityLabelFor = (activity: { code: string; updatedAt: number } | undefined, now: number) => {
  return activity && Math.abs(now - activity.updatedAt) < ACTIVITY_TTL_MS ? ACTIVITIES.get(activity.code) : undefined;
};

export const activityLabel = (id: string, now: number) =>
  activityLabelFor(useTownStore.getState().agentCards[id]?.activity, now);

/** 气泡底边的高度，和角色头顶的名牌错开 */
export const BUBBLE_Y = 2.48;
export const SPEAK_NEAR_M = 2.8;
export const BUBBLE_LIFT_M = 0.62;
export const ACTIVITY_LIFT_M = 0.46;

export const isSpeaking = (actor: ActorRuntime, now: number): boolean =>
  !!actor.bubble && now < actor.bubbleUntil && actor.kind !== 'sprite';

/** 附近几个人同时说话时，后开口的气泡往上抬，避免叠在一起 */
export const bubbleLift = (actor: ActorRuntime, now: number, status = activityLabel(actor.id, now)): number => {
  // Picking and rendering must reserve the same space above a live activity pill.
  let lift = status ? ACTIVITY_LIFT_M : 0;
  if (!isSpeaking(actor, now)) return lift;
  for (const other of actors.values()) {
    if (other.id >= actor.id || !isSpeaking(other, now)) continue;
    if (Math.hypot(other.pos.x - actor.pos.x, other.pos.z - actor.pos.z) <= SPEAK_NEAR_M) lift += BUBBLE_LIFT_M;
  }
  return lift;
};

export const bubbleAnchor = (actor: ActorRuntime, now: number): { x: number; y: number; z: number; radius: number } | null => {
  if (!isSpeaking(actor, now) || !actor.bubble) return null;
  const lines = Math.min(4, Math.max(1, Math.ceil(actor.bubble.length / 18)));
  const ground = heightAt(actor.pos.x, actor.pos.z) + actor.pos.y;
  return {
    x: actor.pos.x,
    y: ground + BUBBLE_Y + bubbleLift(actor, now) + 0.18 * lines,
    z: actor.pos.z,
    radius: 0.52 + lines * 0.16,
  };
};
