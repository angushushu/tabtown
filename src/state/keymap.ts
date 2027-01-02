/**
 * 全仓唯一键位来源（P1-3 / P1-13）。
 *
 * 界面上的键位提示（`<kbd>`、`[G]`、`按 F`）和键盘事件分发都从这里取值；
 * 不要在其它文件里写死键名或按键码。新增/调整键位只改这一张表。
 */
import { t } from '../i18n';
import type { CameraMode } from './cameraMode';

export interface KeyBinding {
  /** `KeyboardEvent.code` 列表（纯展示项可以为空）。 */
  readonly codes: readonly string[];
  /** 展示给玩家的键帽文字；口令类文案已在 t() 里本地化。 */
  readonly label: string;
  /** 仅用于合并展示（如 `W A S D`），不参与按键分发。 */
  readonly hintOnly?: boolean;
}

export const KEYMAP = {
  // —— 移动 ——
  moveForward: { codes: ['KeyW', 'ArrowUp'], label: 'W' },
  moveBackward: { codes: ['KeyS', 'ArrowDown'], label: 'S' },
  moveLeft: { codes: ['KeyA', 'ArrowLeft'], label: 'A' },
  moveRight: { codes: ['KeyD', 'ArrowRight'], label: 'D' },
  move: { codes: ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'], label: 'W A S D', hintOnly: true },
  sprint: { codes: ['ShiftLeft', 'ShiftRight'], label: 'Shift' },
  crouch: { codes: ['KeyC'], label: 'C' },
  jump: { codes: ['Space'], label: 'Space' },

  // —— 全局动作 ——
  interact: { codes: ['KeyF'], label: 'F' },
  inventory: { codes: ['KeyE'], label: 'E' },
  drop: { codes: ['KeyQ'], label: 'Q' },
  haul: { codes: ['KeyG'], label: 'G' },
  dismantle: { codes: ['Delete', 'Backspace'], label: 'Del' },
  build: { codes: ['KeyB'], label: 'B' },
  rotateBuild: { codes: ['KeyR'], label: 'R' },
  poseMenu: { codes: ['KeyX'], label: 'X' },
  cycleView: { codes: ['KeyV'], label: 'V' },
  toggleOverview: { codes: ['KeyO'], label: 'O' },
  zoomIn: { codes: ['Equal', 'NumpadAdd'], label: '+' },
  zoomOut: { codes: ['Minus', 'NumpadSubtract'], label: '-' },
  /** 连接透视：Tab 为主，M 仍可用。用键盘在界面里移动焦点时 Tab 让给浏览器（见 HudOverlay）。 */
  meshOverlay: { codes: ['Tab', 'KeyM'], label: 'Tab' },
  chat: { codes: ['Enter'], label: 'Enter' },
  distress: { codes: ['KeyH'], label: 'H' },
  /** 攻击够得着的最近活物；2.5D 的主要攻击键，其它视角也可用（准星左键更精确）。 */
  attack: { codes: ['KeyK'], label: 'K' },
  /** P1-7：2.5D 下切换当前高亮目标。 */
  switchTarget: { codes: ['KeyT'], label: 'T' },
  cancel: { codes: ['Escape'], label: 'Esc' },

  // —— 搬运 ——
  haulRotateCw: { codes: ['KeyQ'], label: 'Q' },
  haulRotateCcw: { codes: ['KeyR'], label: 'R' },
  haulSnap: { codes: ['KeyF'], label: 'F' },
  haulRaise: { codes: ['ArrowUp'], label: '↑' },
  haulLower: { codes: ['ArrowDown'], label: '↓' },

  // —— 物件检查面板（ArtifactStage） ——
  artifactPrimary: { codes: ['KeyE'], label: 'E' },
  artifactRepair: { codes: ['KeyR'], label: 'R' },
  artifactDamage: { codes: ['KeyK'], label: 'K' },
  artifactHide: { codes: ['KeyH'], label: 'H' },

  // —— 炉灶 / 工作台面板 ——
  stationSlotRange: { codes: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'], label: '1-8' },
  stationConfirm: { codes: ['Space', 'Enter', 'KeyF'], label: 'Space' },

  // —— 鼠标与展示型提示 ——
  pointerPrimary: { codes: [], label: t('左键'), hintOnly: true },
  pointerSecondary: { codes: [], label: t('右键'), hintOnly: true },
  pointerMiddle: { codes: [], label: t('中键'), hintOnly: true },
  wheel: { codes: [], label: t('滚轮'), hintOnly: true },
  pianoKeys: { codes: [], label: '1-8 / A S D F G H J K', hintOnly: true },
} as const satisfies Record<string, KeyBinding>;

export type KeyAction = keyof typeof KEYMAP;

/** 每个视角只有一个互动入口：2.5D 用 F，其它视角用右键（俯瞰只飞行，不操作物件）。 */
export const interactKeyAction = (mode: CameraMode): KeyAction => (mode === '2.5d' ? 'interact' : 'pointerSecondary');

/** 键帽文字（`<kbd>` 与占位符插值都用它）。 */
export const keyLabel = (action: KeyAction): string => KEYMAP[action].label;

/** 行内键位标签，例如 `[G]`、`[左键]`。 */
export const keyTag = (action: KeyAction): string => `[${keyLabel(action)}]`;

/** 两个键的组合展示，例如 `E / Esc`。 */
export const keyCombo = (...actions: KeyAction[]): string => actions.map(keyLabel).join(' / ');

/** 判断按键码是否属于某动作（运行时唯一入口）。 */
export const isKeyCode = (action: KeyAction, code: string): boolean =>
  (KEYMAP[action].codes as readonly string[]).includes(code);

/** 键盘事件是否是某动作。 */
export const isActionKey = (action: KeyAction, e: Pick<KeyboardEvent, 'code'>): boolean => isKeyCode(action, e.code);

/**
 * P1-13：带 Ctrl / Meta / Alt 的组合键一律让给浏览器（复制、粘贴、查找、缩放、关闭标签页等）。
 * 移动、下蹲、交互都不再吃这些修饰键；Shift 冲刺除外（不算在这里）。
 */
export const isBrowserShortcut = (e: { ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; code?: string }): boolean =>
  Boolean(e.ctrlKey || e.metaKey || e.altKey);

/**
 * Tab 平时是游戏键。按 Shift+Tab 进入界面的键盘焦点导航，此后 Tab 归浏览器，直到点一下鼠标或按取消键。
 * 不能用 :focus-visible 判断：鼠标点过的按钮在任意按键之后也会变成 focus-visible。
 */
export const createFocusNavigation = () => {
  let isActive = false;
  return {
    onPointerDown: () => { isActive = false; },
    /** 返回 true 表示这次按键应交给浏览器移动焦点 */
    onKeyDown: (e: { code: string; shiftKey: boolean }): boolean => {
      if (isKeyCode('cancel', e.code)) isActive = false;
      if (e.code !== 'Tab') return false;
      if (e.shiftKey) isActive = true;
      return isActive;
    },
  };
};

/** 当前按住的键是否是四个移动方向之一（用于持续按键状态清理）。 */
export const isMovementCode = (code: string): boolean =>
  (['moveForward', 'moveBackward', 'moveLeft', 'moveRight'] as const).some((action) => isKeyCode(action, code));

/** 方向键 → 移动向量（相机相对）。由 KEYMAP 生成，避免与提示表漂移。 */
export const MOVEMENT_VECTORS: Readonly<Record<string, readonly [number, number]>> = Object.fromEntries([
  ...KEYMAP.moveForward.codes.map((code) => [code, [0, 1] as const]),
  ...KEYMAP.moveBackward.codes.map((code) => [code, [0, -1] as const]),
  ...KEYMAP.moveLeft.codes.map((code) => [code, [-1, 0] as const]),
  ...KEYMAP.moveRight.codes.map((code) => [code, [1, 0] as const]),
]);

/** 全部键位提示里出现过的键名（供文案扫描单测核对）。 */
export const KEY_LABELS: readonly string[] = [...new Set(Object.values(KEYMAP).map((b) => b.label))];
