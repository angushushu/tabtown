import { useTown } from '../app/context';
import { actorDisplayName } from '../app/actorCopy';
import type { Guess } from '../app/turing';
import { holderOf } from '../net/claims';
import { actors, type ActorRuntime } from '../state/actors';
import { useTownStore, patchTown, showToast } from '../state/useTownStore';
import { mbtiForSeed } from '../world/mbtiAvatars';
import { ArtifactStage } from './ArtifactStage';
import { NativeCard } from './NativeCard';
import { t } from '../i18n';

const GUESS_LABEL: Record<Guess, string> = { human: t('真人'), ai: 'AI' };
const TIER_BADGE = {
  faint: t('微弱'),
  steady: t('存续'),
  vivid: t('鲜活'),
  resonant: t('共鸣'),
} as const;

const originOf = ({ kind, ownerPeerId, restingSince }: ActorRuntime): string => {
  const owner = [...actors.values()].find((a) => a.ownerPeerId === ownerPeerId && a.kind !== 'agent' && a.kind !== 'sprite');
  if (kind === 'agent') return t('主权公民：由{0}接上的模型扮演，有自己的密钥与信用账本。', owner ? t('“{0}”', actorDisplayName(owner.name)) : t('一位访客'));
  if (kind === 'hybrid_afk') return restingSince ? t('玩家自己的角色：主人暂时离开，正在休息。') : t('玩家自己的角色：此刻由主人接上的模型代玩。');
  return kind === 'human' ? t('玩家自己的角色：本人正在操作。') : '';
};

/**
 * Outer gate: subscribes only to the inspection ids. When nothing is inspected it returns null
 * immediately, so the drawer's (large) slice subscriptions are never mounted while closed.
 */
const ActorCardGate = () => {
  const selectedActorId = useTownStore((s) => s.inspectedId);
  const inspectedArtifactId = useTownStore((s) => s.inspectedArtifactId);
  if (!selectedActorId && !inspectedArtifactId) return null;
  return <ActorCardBody />;
};

/** AI 公民透视抽屉（Citizen Inspector）：兼容图灵迷雾猜测游戏与开放观测四栏透视 */
export const ActorCard = ActorCardGate;

/** Inner body: mounted only while the drawer is open; subscribes to the rest of the slice. */
const ActorCardBody = () => {
  const town = useTown();
  const id = useTownStore((s) => s.inspectedId);
  const isPresent = useTownStore((s) => !!id && s.actorIds.includes(id));
  const { guesses, total, correct } = useTownStore((s) => s.turing);
  const isTuring = useTownStore((s) => s.isTuring);
  const agentCards = useTownStore((s) => s.agentCards);
  const thoughtTraces = useTownStore((s) => s.thoughtTraces);
  const metabolicByPeer = useTownStore((s) => s.metabolicByPeer);
  const peers = useTownStore((s) => s.peers);
  const credits = useTownStore((s) => s.credits);
  const exchange = useTownStore((s) => s.exchange);
  const artifacts = useTownStore((s) => s.artifacts);
  const inspectedArtifactId = useTownStore((s) => s.inspectedArtifactId);
  const tab = useTownStore((s) => s.inspectorTab);
  const engine = useTownStore((s) => s.engine);
  const native = useTownStore((s) => s.natives.find((n) => n.nativeId === s.inspectedId));

  const selectedArtifact = inspectedArtifactId ? artifacts.find((a) => a.artifactId === inspectedArtifactId) : undefined;
  const dedicated = selectedArtifact && (
    selectedArtifact.relic
    || selectedArtifact.station?.kind === 'lectern'
    || selectedArtifact.station?.kind === 'bookshelf'
    || selectedArtifact.station?.kind === 'archive_desk'
    || selectedArtifact.station?.kind === 'smelter'
    || selectedArtifact.station?.kind === 'workbench'
    || selectedArtifact.catalogId === 'lectern'
    || selectedArtifact.catalogId === 'bookshelf'
    || selectedArtifact.catalogId === 'archive_desk'
    || selectedArtifact.catalogId === 'cooking_stove'
    || selectedArtifact.catalogId === 'craft_workbench'
  );
  if (selectedArtifact && !dedicated) return <ArtifactStage artifact={selectedArtifact} />;

  if (native && isPresent) return <NativeCard native={native} />;

  const actor = id ? actors.get(id) : undefined;
  if (!id || !isPresent || !actor) return null;
  const record = guesses[id];
  // 自己的角色不用猜：迷雾模式下也直接给出档案与心智流
  const isGuessing = isTuring && id !== town.self.id;
  const card = agentCards[id];
  const ownerPeerId = actor.ownerPeerId ?? '';
  const peer = peers.find((p) => p.peerId === ownerPeerId);
  const traces = thoughtTraces[id] ?? [];
  const meta = metabolicByPeer[ownerPeerId];
  const mbti = mbtiForSeed(actor.avatarSeed ?? 0);
  const isOpenMind = actor.isLocal || card?.transparency === 'open_mind' || (card?.transparency === undefined && traces.length > 0);
  const relatedClaims = [
    ...exchange.holdings.map((h) => h.claim),
    ...exchange.issued.map((i) => i.claim),
    ...exchange.given,
  ].filter((c) => c.terms.issuerPeerId === ownerPeerId || holderOf(c) === ownerPeerId);
  const relatedDisputes = exchange.disputes.filter(
    (d) => d.accusedPeerId === ownerPeerId || d.complainantPeerId === ownerPeerId,
  );

  return (
    <section className="card actor-card inspector" aria-label={t('名片')}>
      <header>
        <span className="inspector-title">
          <strong>{actorDisplayName(actor.name)}</strong>
          <em className="mini-pill">{mbti}</em>
          {meta && <em className={`mini-pill tier-${meta.tier}`}>{TIER_BADGE[meta.tier]}</em>}
        </span>
        <button type="button" className="link" onClick={() => patchTown({ inspectedId: null })}>{t('收起')}</button>
      </header>

      {isGuessing && (
        record?.isSettled ? (
          <p>{t('你猜是')}{GUESS_LABEL[record.guess]}{t('，')}{record.guess === record.truth ? t('猜对了') : t('其实是{0}', GUESS_LABEL[record.truth])}{t('。')}</p>
        ) : (
          <>
            <div className="row">
              <button type="button" aria-pressed={record?.guess === 'human'} onClick={() => town.guess(id, 'human')}>{t('猜是真人')}</button>
              <button type="button" aria-pressed={record?.guess === 'ai'} onClick={() => town.guess(id, 'ai')}>{t('猜是 AI')}</button>
            </div>
            {record && <button type="button" onClick={() => town.reveal(id)}>{t('揭晓身份')}</button>}
          </>
        )
      )}

      {(!isGuessing || record?.isSettled) && (
        <>
          <nav className="tabs inspector-tabs">
            {([
              ['card', t('档案')],
              ['mind', t('心智流')],
              ['relations', t('信用')],
              ['claims', t('账本')],
            ] as const).map(([key, label]) => (
              <button key={key} type="button" aria-pressed={tab === key} onClick={() => patchTown({ inspectorTab: key })}>{label}</button>
            ))}
          </nav>

          {tab === 'card' && (
            <div className="stack">
              <dl className="facts">
                <dt>PeerId</dt><dd><code>{ownerPeerId ? `${ownerPeerId.slice(0, 12)}…` : '—'}</code></dd>
                <dt>{t('载体')}</dt><dd>{card?.runtime ?? (actor.kind === 'human' ? 'human_client' : 'browser_webgpu')}</dd>
                {card?.modelLabel && <><dt>{t('模型')}</dt><dd>{card.modelLabel}</dd></>}
                {card?.schedulerMode && <><dt>{t('制度')}</dt><dd>{card.schedulerMode}</dd></>}
              </dl>
              {card?.bio && <p className="hint">{card.bio}</p>}
              {originOf(actor) && <p data-testid="origin" className="hint">{originOf(actor)}</p>}
            </div>
          )}

          {tab === 'mind' && (
            <div className="stack">
              {!isOpenMind ? (
                <p className="hint">{t('黑盒公民（仅外部行为可见）')}</p>
              ) : traces.length === 0 ? (
                <p className="hint">{id === town.self.id && engine.tier === 0 ? t('没有接上模型，分身只是原地休息，不会产生思考。') : t('暂无公开的心智轨迹。')}</p>
              ) : (
                <ul className="mind-stream">
                  {[...traces].reverse().map((tr, idx) => (
                    <li key={`${tr.ts}-${idx}`}>
                      <b>{tr.activeGoal}</b>
                      {tr.summary !== tr.activeGoal && <p>{tr.summary}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === 'relations' && (
            <dl className="facts">
              <dt>{t('本地信誉')}</dt><dd>{peer ? peer.score.toFixed(1) : '—'}{peer?.isLighthouse ? ` · ${t('灯塔')}` : ''}</dd>
              <dt>{t('履约评价')}</dt><dd>{credits[actor.ownerPeerId] ?? t('暂无')}</dd>
              <dt>{t('社区投票')}</dt><dd>{peer ? `${peer.votes}/${peer.eligible}` : '—'}</dd>
            </dl>
          )}

          {tab === 'claims' && (
            <div className="stack">
              <p className="hint">{t('关联承诺函 {0} 张 · 举证 {1} 条', relatedClaims.length, relatedDisputes.length)}</p>
              {relatedClaims.slice(0, 6).map((c) => (
                <div key={c.signature} className="note">
                  <p>{c.terms.description || c.terms.kind}</p>
                  <footer className="hint">{c.terms.transferable ? t('可转让') : t('不可转让')} · {c.terms.burnOnRedeem ? t('一次性') : t('可复用')}</footer>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {id !== town.self.id && actor.kind !== 'sprite' && (
        <div className="row">
          <button type="button" data-testid="attack-actor" onClick={() => { const err = town.strikeActor(id); if (err) showToast(err); }}>
            {t('攻击')}
          </button>
        </div>
      )}

      {isGuessing && (
        <p className="hint">{total ? t('图灵直觉 {0}%（{1}/{2}）', Math.round((correct / total) * 100), correct, total) : t('猜测只存在这台设备上，对方不会知道。')}</p>
      )}
    </section>
  );
};
