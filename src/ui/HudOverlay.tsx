import { Suspense, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../i18n';
import { useTown } from '../app/context';
import { cancelReviveHold, executeDirectDismantle, executeDirectHaul, executeDropHeld, interact, noteDismantleKeyRelease, undoPendingDismantle } from '../app/interact';
import { resumePendingDismantles } from '../app/pendingDismantleStore';
import { decideGlobalKeyEAction, decideGlobalKeyFAction } from '../world/directActions';
import { isActionKey, isBrowserShortcut, createFocusNavigation } from '../state/keymap';
import { isInputFocused, stepBuildRotation } from '../state/ux';
import { patchTown, showToast, useTownStore, type MeshLayers } from '../state/useTownStore';
import { ChatPanel } from './ChatPanel';
import { InventoryHotbar } from './InventoryHotbar';
import { VitalsHud } from './VitalsHud';
import { MobileControls } from './MobileControls';
import { Crosshair, Hotbar, NearbyPrompt, RegionTitle } from './PlayOverlay';
import { PoseMenu } from './PoseMenu';
import { Banner, RitualHud } from './RitualHud';
import { StatusCard } from './StatusCard';
import { Toolbar, toggleBuild, toggleMesh, togglePoseMenu } from './Toolbar';
import {
  ActorCard,
  ArchiveMintModal,
  BellModal,
  BuildToolbar,
  BulletinModal,
  ChronicleDrawer,
  ClaimsModal,
  ContainerModal,
  DebugPanel,
  HaulHud,
  LandmarkModal,
  LibraryModal,
  MediaStationModal,
  NoteBoxModal,
  Onboarding,
  PixelBoardModal,
  PortalModal,
  PostcardModal,
  RelicModal,
  SettingsModal,
  SignModal,
  StationHost,
  TownMapModal,
  TuringStallModal,
} from './lazyPanels';
import { hasSeenOnboarding } from './onboardingState';
import { EscapeCancelsLoading } from './openPanels';
import { useTopDialog } from './topDialog';

const useHotkeys = () => {
  const town = useTown();
  useEffect(() => {
    const focusNavigation = createFocusNavigation();
    const onKeyUp = (e: KeyboardEvent) => {
      if (isActionKey('dismantle', e)) noteDismantleKeyRelease();
      if (isActionKey('interact', e)) cancelReviveHold();
    };
    const onKey = (e: KeyboardEvent) => {
      // P1-4：系统自动重复的按键不是新的按键动作（长按 Delete/F/Q 不再连环触发）。
      if (e.repeat) return;
      if (focusNavigation.onKeyDown(e)) return;
      // P1-13：带 Ctrl / Meta / Alt 的组合键一律交还浏览器（Ctrl+F/C/V/+/-/W 等）。
      if (isBrowserShortcut(e)) return;
      const {
        panel,
        cameraMode,
        nearby,
        isBuilding,
        isPoseMenuOpen,
        isChatSheetOpen,
        isCraftOpen,
        inspectedRelicId,
        inspectedArtifactId,
        mediaStationId,
        stationModalId,
        containerModalId,
        isChronicleOpen,
        isArchiveMintOpen,
        activeHauls,
      } = useTownStore.getState();
      if (
        isInputFocused(e.target, document.activeElement, panel)
        || inspectedRelicId
        || inspectedArtifactId
        || mediaStationId
        || stationModalId
        || containerModalId
        || isChronicleOpen
        || isArchiveMintOpen
      ) return;
      const isLeadingHaul = activeHauls.some((h) => h.leaderId === town.peerId);
      const myHaul = activeHauls.find((h) => h.leaderId === town.peerId || h.helperIds.includes(town.peerId));
      const isSeated = town.body.isSeated();
      if (isActionKey('distress', e) && useTownStore.getState().vitalState === 'downed') { const err = town.distressCall(); if (err) showToast(err); }
      // 每个视角只有一个互动入口：F 只属于 2.5D，其它视角用右键。
      else if (isActionKey('interact', e) && cameraMode === '2.5d' && !isLeadingHaul) {
        const action = decideGlobalKeyFAction({ isLeadingHaul, hasInteractTarget: Boolean(nearby || isSeated) });
        if (action === 'interact') interact(town, { shiftKey: e.shiftKey });
        else if (action === 'consume_held') { const err = town.consumeHeld(); if (err) showToast(err); }
      }
      else if (isActionKey('inventory', e)) {
        const action = decideGlobalKeyEAction({ isCraftOpen, isLeadingHaul });
        if (action === 'close_craft') patchTown({ isCraftOpen: false });
        else if (action === 'finish_haul') interact(town, { shiftKey: e.shiftKey });
        else patchTown({ isCraftOpen: true });
      }
      else if (isActionKey('drop', e) && !isLeadingHaul) {
        if (!executeDropHeld(town, { wholeStack: e.shiftKey })) return;
      }
      else if (isActionKey('attack', e) && cameraMode !== 'overview' && !isLeadingHaul) { const err = town.attackNearest(); if (err) showToast(err); }
      else if (isActionKey('haul', e)) executeDirectHaul(town);
      else if (isActionKey('dismantle', e)) executeDirectDismantle(town);
      else if (isActionKey('build', e)) toggleBuild();
      else if (isActionKey('rotateBuild', e) && isBuilding && !isLeadingHaul) patchTown((s) => ({ buildRotY: stepBuildRotation(s.buildRotY, 45) }));
      else if (isActionKey('meshOverlay', e)) toggleMesh();
      else if (isActionKey('switchTarget', e)) {
        // P1-7：只在 2.5D 切换附近目标；其它视角以准星为准。
        if (cameraMode === '2.5d' && !isBuilding) town.cycleNearbyTarget();
        else return;
      }
      else if (isActionKey('cancel', e) && isCraftOpen) patchTown({ isCraftOpen: false });
      else if (isActionKey('cancel', e) && isChatSheetOpen) patchTown({ isChatSheetOpen: false });
      else if (isActionKey('cancel', e) && isPoseMenuOpen) togglePoseMenu();
      else if (isActionKey('cancel', e) && isBuilding) toggleBuild();
      else if (isActionKey('cancel', e) && myHaul) {
        // P1-22：Esc 取消搬运，物件放回起点；帮手按 Esc 退出合搬。
        const err = town.cancelHaul(myHaul.artifactId);
        if (err) showToast(err);
      }
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerdown', focusNavigation.onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerdown', focusNavigation.onPointerDown, true);
    };
  }, [town]);
};

const Toast = () => {
  const toast = useTownStore((s) => s.toast);
  const action = useTownStore((s) => s.toastAction);
  const town = useTown();
  const areaRef = useRef<HTMLDivElement>(null);
  const dialog = useTopDialog();
  // P3-4: render in the browser top layer via the Popover API so native <dialog>
  // backdrops and modal overlays can never dim or cover toast feedback.
  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    if (area.getAttribute('popover') !== 'manual') area.setAttribute('popover', 'manual');
    try {
      if (toast) {
        // 顶层按打开先后排序：先收起再打开，才会排到刚弹出的弹窗上面。
        if (typeof area.hidePopover === 'function' && area.matches(':popover-open')) area.hidePopover();
        if (typeof area.showPopover === 'function') area.showPopover();
      } else if (typeof area.hidePopover === 'function' && area.matches(':popover-open')) {
        area.hidePopover();
      }
    } catch {
      /* older browsers: CSS fixed + high z-index fallback still keeps the toast readable */
    }
  }, [toast, dialog]);
  const content = (
    <div ref={areaRef} className="toast-area" role="status" data-toast-layer="popover">
      {toast && (
        <p className="toast">
          {toast}
          {action?.kind === 'undo_dismantle' && (
            <button type="button" className="toast-action" onClick={() => { undoPendingDismantle(town, action.artifactId); }}>
              {action.label}
            </button>
          )}
        </p>
      )}
    </div>
  );
  // 弹窗开着时，弹窗外面的按钮都点不到，所以把提示条放进弹窗里。
  return dialog ? createPortal(content, dialog) : content;
};

/** P1-15：降帧时明确告诉玩家原因（仅编译模型与推理期间出现，下载模型时不降帧）。 */
const InferringNotice = () => {
  const isInferring = useTownStore((s) => s.isInferring);
  if (!isInferring) return null;
  return <p className="inferring-notice" role="status">{t('小镇居民在思考，画面暂时降到 30 帧')}</p>;
};

const LayerBar = () => {
  const isMeshVisible = useTownStore((s) => s.isMeshVisible);
  const layers = useTownStore((s) => s.meshLayers);
  if (!isMeshVisible) return null;
  const toggle = (key: keyof MeshLayers) => patchTown((s) => ({ meshLayers: { ...s.meshLayers, [key]: !s.meshLayers[key] } }));
  const items: [keyof MeshLayers, string][] = [
    ['network', t('算力网络')],
    ['economy', t('承诺函经济')],
    ['trust', t('信用派系')],
    ['entropy', t('存在熵增')],
  ];
  return (
    <div className="card layer-bar" role="group" aria-label={t('态势图层')}>
      {items.map(([key, label]) => (
        <button key={key} type="button" aria-pressed={layers[key]} onClick={() => toggle(key)}>{label}</button>
      ))}
    </div>
  );
};

export const HudOverlay = () => {
  const panel = useTownStore((s) => s.panel);
  const isBuilding = useTownStore((s) => s.isBuilding);
  const isLocked = useTownStore((s) => s.isLocked);
  const postcard = useTownStore((s) => s.postcard);
  const isChronicleOpen = useTownStore((s) => s.isChronicleOpen);
  const inspectedRelicId = useTownStore((s) => s.inspectedRelicId);
  const isArchiveMintOpen = useTownStore((s) => s.isArchiveMintOpen);
  const mediaStationId = useTownStore((s) => s.mediaStationId);
  const stationModalId = useTownStore((s) => s.stationModalId);
  const containerModalId = useTownStore((s) => s.containerModalId);
  const inspectedId = useTownStore((s) => s.inspectedId);
  const inspectedArtifactId = useTownStore((s) => s.inspectedArtifactId);
  const hasHaul = useTownStore((s) => s.activeHauls.length > 0);
  const [showOnboarding] = useState(() => !hasSeenOnboarding());
  const town = useTown();
  useHotkeys();
  useEffect(() => resumePendingDismantles(
    town,
    () => new Set(useTownStore.getState().artifacts.map((a) => a.artifactId)),
  ), [town]);
  return (
    <div className="hud" data-chronicle-open={isChronicleOpen ? '1' : '0'} data-building={isBuilding ? '1' : '0'}>
      <StatusCard />
      {showOnboarding && <Suspense fallback={null}><Onboarding /></Suspense>}
      <Toolbar />
      <MobileControls />
      <PoseMenu />
      <Hotbar />
      <Crosshair />
      <RegionTitle />
      {/* P3-5: one bottom grid owns every docked block; top row holds contextual cues,
          the lower rows dock chat / vitals / hotbar without independent offsets. */}
      <div className="hud-bottom">
        <div className="hud-bottom-top">
          <NearbyPrompt />
          <Suspense fallback={null}>
            {isBuilding && !isLocked && <BuildToolbar />}
          </Suspense>
          {hasHaul && <Suspense fallback={null}><HaulHud /></Suspense>}
        </div>
        <ChatPanel />
        <VitalsHud />
        <InventoryHotbar />
      </div>
      <RitualHud />
      <LayerBar />
      {(inspectedId || inspectedArtifactId) && <Suspense fallback={null}><ActorCard /></Suspense>}
      {isChronicleOpen && <Suspense fallback={null}><ChronicleDrawer /></Suspense>}
      <Banner />
      <InferringNotice />
      <Toast />
      <Suspense fallback={<div className="lazy-fallback" role="status">{t('载入中…')}<EscapeCancelsLoading /></div>}>
        {panel === 'bulletin' && <BulletinModal />}
        {panel === 'library' && <LibraryModal />}
        {panel === 'portal' && <PortalModal />}
        {panel === 'landmark' && <LandmarkModal />}
        {panel === 'map' && <TownMapModal />}
        {panel === 'settings' && <SettingsModal />}
        {panel === 'bell' && <BellModal />}
        {panel === 'claims' && <ClaimsModal />}
        {panel === 'debug' && <DebugPanel />}
        {panel === 'pixel' && <PixelBoardModal />}
        {panel === 'turing' && <TuringStallModal />}
        {inspectedRelicId && <RelicModal />}
        {isArchiveMintOpen && <ArchiveMintModal />}
        {mediaStationId && <MediaStationModal />}
        {containerModalId && <ContainerModal />}
        {stationModalId && <StationHost />}
        {panel === 'notebox' && <NoteBoxModal />}
        {panel === 'sign' && <SignModal />}
        {postcard && <PostcardModal key={postcard.postcard.id} delivery={postcard} />}
      </Suspense>
    </div>
  );
};
