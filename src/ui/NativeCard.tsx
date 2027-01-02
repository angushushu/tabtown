import { useTown } from '../app/context';
import { patchTown, showToast, useTownStore } from '../state/useTownStore';
import type { NativeSwarmHarness } from '../../packages/core/src/protocol/v2_2';
import { t } from '../i18n';

const SPONSOR_TICKS = 5;

const Lines = ({ title, items }: { title: string; items: readonly string[] }) => (
  <>
    <p className="hint">{title}</p>
    {items.length ? <ul className="mind-stream">{items.map((text, i) => <li key={`${i}-${text}`}><p>{text}</p></li>)}</ul> : <p className="hint">{t('暂无')}</p>}
  </>
);

/** 原住民的透视抽屉：当值算力与整个工作区都公开可读 */
export const NativeCard = ({ native }: { native: NativeSwarmHarness }) => {
  const town = useTown();
  const isPreferred = useTownStore((s) => !!s.rental.preferredNativeIds?.includes(native.nativeId));
  const preferred = useTownStore((s) => s.rental.preferredNativeIds);
  const { genesisCore: core, workingWorkspace: work } = native;
  const host = native.lastExecutorPeerId;
  const sponsor = () => showToast(town.sponsorNative(native.nativeId, SPONSOR_TICKS) ?? t('已赞助 {0} 次推理', SPONSOR_TICKS));
  const prefer = () => {
    town.setRental({ enabled: true, pricingMode: 'public_charity', preferredNativeIds: [...(preferred ?? []), native.nativeId] });
    showToast(t('已列为优先托管'));
  };
  return (
    <section className="card actor-card inspector" aria-label={t('名片')}>
      <header>
        <span className="inspector-title">
          <strong>{core.name}</strong>
          <em className="mini-pill">WORLD-NATIVE</em>
          {native.status === 'dormant' && <em className="mini-pill">{t('休眠')}</em>}
        </span>
        <button type="button" className="link" onClick={() => patchTown({ inspectedId: null })}>{t('收起')}</button>
      </header>
      <div className="stack">
        <dl className="facts">
          <dt>{t('当值算力')}</dt>
          <dd data-testid="native-host">{host ? <><code>{host.slice(0, 12)}…</code> · {native.lastModelLabel}{host === town.peerId ? t('（本机）') : ''}</> : t('还没有人接单')}</dd>
          <dt>{t('工作区版本')}</dt><dd>{native.stateVersion}</dd>
          <dt>{t('赞助券')}</dt><dd>{native.sponsorClaimIds.length}</dd>
        </dl>
        <div className="row wrap">
          <button type="button" data-testid="attack-actor" onClick={() => { const err = town.strikeActor(native.nativeId); if (err) showToast(err); }}>{t('攻击')}</button>
          <button type="button" onClick={sponsor}>{t('赞助算力券')}</button>
          <button type="button" aria-pressed={isPreferred} disabled={isPreferred} onClick={prefer}>{t('优先公益托管')}</button>
          {host && host !== town.peerId && (
            <button type="button" onClick={() => town.setCredit(host, 'low_quality_host')}>{t('标记这台算力质量差')}</button>
          )}
        </div>
        <p className="hint">{core.temperament}</p>
        <Lines title={t('信念与准则')} items={core.coreValues} />
        <Lines title={t('长期目标')} items={work.longTermGoal ? [work.longTermGoal] : []} />
        <Lines title={t('今日计划')} items={work.dailyPlan} />
        <Lines title={t('悬念')} items={work.openHypotheses} />
        <Lines title={t('约定')} items={work.openObligations.map((o) => `${o.fulfilled ? '✓ ' : ''}${o.promiseText}`)} />
        <Lines title={t('长期认识')} items={native.consolidatedKnowledge.map((k) => `${k.topic}：${k.belief}`)} />
        <Lines title={t('近期经历')} items={[...native.episodicBuffer].reverse().map((e) => e.summary)} />
        <Lines title={t('人际账本')} items={native.socialLedger.map((e) => `${e.targetId.slice(0, 8)} · ${e.trustScore} · ${e.impression}`)} />
      </div>
    </section>
  );
};
