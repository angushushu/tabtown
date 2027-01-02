/** 把原住民工作区搬上画面：角色、气泡、聊天与“脑波光束” */
import type { NativeId, NativeSwarmHarness, NativeTickCommitPayload } from '../../packages/core/src/protocol/v2_2';
import { actors, createActor } from '../state/actors';
import { NATIVE_TOPIC, pushArc } from '../state/arcs';
import { pushChat } from '../state/useTownStore';
import type { PeerId, SignedEnvelope, Vec3 } from '../types/protocol';
import { BUBBLE_MS } from '../types/world';

/** 光束起点找不到宿主角色时，从原住民头顶的天空垂下 */
export const skyAnchor = (nativeId: string): string => `sky:${nativeId}`;

const seedOf = (id: NativeId): number => parseInt(id.slice(7, 13), 16);

export const createNativeStage = (hostActorOf: (executor: PeerId) => string | null) => {
  const onStage = new Set<string>();

  const sync = (natives: readonly NativeSwarmHarness[], isHidden: (id: PeerId) => boolean, now: number) => {
    const present = new Set<string>();
    for (const n of natives) {
      if (n.genesisCore.founderPeerIds.every(isHidden)) continue;
      const id = n.nativeId;
      present.add(id);
      const actor = actors.get(id) ??
        createActor({ id, ownerPeerId: id, kind: 'agent', name: n.genesisCore.name, avatarSeed: seedOf(id), pos: n.pos }, false);
      actors.set(id, actor);
      // 休眠的原住民盘膝打坐
      Object.assign(actor, { lastSeen: now, anim: n.status === 'dormant' ? 'sit' : now < actor.bubbleUntil ? 'talk' : 'idle' });
    }
    for (const id of onStage) if (!present.has(id)) actors.delete(id);
    const isChanged = present.size !== onStage.size || [...present].some((id) => !onStage.has(id));
    onStage.clear();
    present.forEach((id) => onStage.add(id));
    return isChanged;
  };

  const tick = (native: NativeSwarmHarness, env: SignedEnvelope<NativeTickCommitPayload>) => {
    const actor = actors.get(native.nativeId);
    if (!actor) return;
    const executor = env.payload.receipt.executorPeerId;
    pushArc(hostActorOf(executor) ?? skyAnchor(native.nativeId), native.nativeId, NATIVE_TOPIC);
    for (const action of env.payload.worldActions) {
      if (action.type === 'move_toward') {
        const dx = action.x - actor.pos.x;
        const dz = action.z - actor.pos.z;
        const dist = Math.hypot(dx, dz);
        const step = Math.min(dist, 6);
        if (dist > 0.05) {
          actor.pos.x += (dx / dist) * step;
          actor.pos.z += (dz / dist) * step;
          actor.rotY = Math.atan2(dx, dz);
          actor.anim = 'walk';
        }
        continue;
      }
      if (action.type === 'sit') {
        actor.anim = 'sit';
        continue;
      }
      if (action.type !== 'say') continue;
      Object.assign(actor, { bubble: action.text, bubbleUntil: Date.now() + BUBBLE_MS });
      const pos: Vec3 = { ...actor.pos };
      pushChat({
        id: `${executor.slice(0, 8)}-${env.seq}`, seq: env.seq, actorId: actor.id, peerId: executor, name: actor.name, kind: 'agent',
        text: action.text, channel: 'proximity', at: env.timestamp, isSelf: false, pos, isAiChatter: true,
      });
    }
  };

  return { sync, tick, has: (actorId: string): boolean => onStage.has(actorId) };
};
