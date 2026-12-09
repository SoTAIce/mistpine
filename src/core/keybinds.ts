// 按键换绑（HANDOVER 待办，2026-12-04 用户批准）：设置里"按键"页改键盘绑定，存 localStorage。
// 纯函数，不依赖 Phaser：键名用 Phaser KeyCodes 的名字（和 input_bindings.json 一样）。手柄先不换绑。

export const KEYBINDS_STORE = 'mistpine_keybinds';
/** 每个动作最多两个键 */
export const SLOTS = 2;

/** 可换绑的动作和中文名（顺序 = 设置页顺序）。cancel 的 Esc 固定（Esc 兼任暂停/关菜单），只能改第二个键 */
export const REBINDABLE: [string, string][] = [
  ['move_up', '向上'], ['move_down', '向下'], ['move_left', '向左'], ['move_right', '向右'],
  ['interact', '互动 / 确定'], ['cancel', '取消 / 退格'], ['run', '跑'],
  ['flashlight', '手电'], ['camera', '相机'], ['ability', '能力'], ['peek', '窥视'], ['zoom', '特写放大'],
  ['switch_next', '换下一个人'], ['switch_1', '切到 1 号'], ['switch_2', '切到 2 号'], ['switch_3', '切到 3 号'], ['switch_4', '切到 4 号'], ['switch_5', '切到 5 号'],
  ['party_wait', '等待 / 跟上'], ['bike', '骑车'], ['radio', '对讲机'], ['clue_board', '线索板'],
  ['inventory', '背包'], ['map', '地图'], ['minimap', '小地图'], ['dialogue_log', '对话记录'], ['pause', '暂停'],
];
/** 不能被换绑占用的键：Esc（暂停/关菜单）、Ctrl（Ctrl+M 静音）、F1 / ` （调试面板） */
export const RESERVED = new Set(['ESC', 'CTRL', 'F1', 'BACKTICK']);
/** 固定在某个动作某个槽位、不能改的键 */
export function locked(action: string, slot: number): boolean { return action === 'cancel' && slot === 0; }

export type Binds = Record<string, string[]>;

/** 合并默认绑定和存档里的改动；改动里的未知键名 / 保留键 / 未知动作丢掉 */
export function mergeBinds(defaults: Binds, saved: unknown, valid: (name: string) => boolean): Binds {
  const out: Binds = {};
  for (const [a, ks] of Object.entries(defaults)) out[a] = [...ks];
  if (!saved || typeof saved !== 'object') return out;
  const known = new Set(REBINDABLE.map(([a]) => a));
  for (const [a, ks] of Object.entries(saved as Record<string, unknown>)) {
    if (!known.has(a) || !Array.isArray(ks)) continue;
    const clean = ks.filter((k): k is string => typeof k === 'string' && valid(k) && !RESERVED.has(k)).slice(0, SLOTS);
    if (a === 'cancel') clean.unshift('ESC');
    out[a] = [...new Set(clean)].slice(0, SLOTS);
  }
  return out;
}

/** 只存和默认不同的动作 */
export function diffBinds(defaults: Binds, cur: Binds): Binds {
  const out: Binds = {};
  for (const [a, ks] of Object.entries(cur)) if (JSON.stringify(ks) !== JSON.stringify(defaults[a] ?? [])) out[a] = ks;
  return out;
}

/** 这个键现在绑在哪个动作上（排除 self） */
export function ownerOf(b: Binds, key: string, self?: string): string | null {
  for (const [a, ks] of Object.entries(b)) if (a !== self && ks.includes(key)) return a;
  return null;
}

export interface AssignResult { binds: Binds; ok: boolean; /** 被对调 / 拿走键的动作 */ conflict: string | null; msg: string }

/**
 * 把 key 设到 action 的第 slot 个键。冲突时和对方对调：对方拿到本槽原来的键（本槽原来没键，对方就少一个键）。
 * 保留键、锁定槽位不改。
 */
export function assignKey(b: Binds, action: string, slot: number, key: string, label: (a: string) => string = (a) => a): AssignResult {
  if (RESERVED.has(key)) return { binds: b, ok: false, conflict: null, msg: `${keyLabel(key)} 是固定键，不能用` };
  if (locked(action, slot)) return { binds: b, ok: false, conflict: null, msg: 'Esc 固定用来取消 / 暂停' };
  const next: Binds = {};
  for (const [a, ks] of Object.entries(b)) next[a] = [...ks];
  const mine = next[action] ?? (next[action] = []);
  const old = mine[slot];
  if (old === key) return { binds: b, ok: true, conflict: null, msg: '' };
  const other = ownerOf(next, key, action);
  if (mine.includes(key)) { // 同一动作另一个槽位已经是这个键：两槽对调
    const j = mine.indexOf(key); mine[j] = old as string; mine[slot] = key;
    next[action] = mine.filter(Boolean);
    return { binds: next, ok: true, conflict: null, msg: '' };
  }
  let msg = '';
  if (other) {
    const ok = next[other];
    const i = ok.indexOf(key);
    if (old && !locked(other, i)) ok[i] = old; else ok.splice(i, 1);
    msg = old ? `${keyLabel(key)} 原来是「${label(other)}」的键，已和它对调（它现在用 ${keyLabel(old)}）` : `${keyLabel(key)} 原来是「${label(other)}」的键，已从它那里移走`;
    if (!next[other].length) msg += `；「${label(other)}」现在没有键`;
  }
  if (slot >= mine.length) mine.push(key); else mine[slot] = key;
  return { binds: next, ok: true, conflict: other, msg };
}

/** 清掉第 slot 个键（至少留一个键；锁定槽位不清） */
export function clearKey(b: Binds, action: string, slot: number): Binds {
  const ks = b[action] ?? [];
  if (locked(action, slot) || ks.length <= 1 || slot >= ks.length) return b;
  return { ...b, [action]: ks.filter((_, i) => i !== slot) };
}

/** 没有键的动作（设置页标红） */
export function unbound(b: Binds): string[] { return REBINDABLE.map(([a]) => a).filter((a) => !(b[a]?.length)); }

const LABEL: Record<string, string> = {
  UP: '↑', DOWN: '↓', LEFT: '←', RIGHT: '→', SPACE: '空格', SHIFT: 'Shift', TAB: 'Tab', ESC: 'Esc', BACKSPACE: 'Backspace',
  ENTER: 'Enter', CTRL: 'Ctrl', ALT: 'Alt', ZERO: '0', ONE: '1', TWO: '2', THREE: '3', FOUR: '4', FIVE: '5', SIX: '6', SEVEN: '7', EIGHT: '8', NINE: '9',
  BACKTICK: '`', COMMA: ',', PERIOD: '.', FORWARD_SLASH: '/', BACK_SLASH: '\\', SEMICOLON: ';', QUOTES: "'", OPEN_BRACKET: '[', CLOSED_BRACKET: ']', MINUS: '-', PLUS: '=',
  CAPS_LOCK: 'CapsLock', DELETE: 'Delete', INSERT: 'Insert', HOME: 'Home', END: 'End', PAGE_UP: 'PgUp', PAGE_DOWN: 'PgDn',
};
/** 给玩家看的键名 */
export function keyLabel(name: string): string {
  if (LABEL[name]) return LABEL[name];
  const m = /^NUMPAD_(\w+)$/.exec(name);
  if (m) return `小键盘${LABEL[m[1]] ?? m[1]}`;
  return name.length === 1 ? name : name.charAt(0) + name.slice(1).toLowerCase();
}
/** 动作的键盘键（显示用），如 "E / 空格" */
export function actionKeys(b: Binds, action: string, max = SLOTS): string {
  const ks = (b[action] ?? []).slice(0, max).map(keyLabel);
  return ks.length ? ks.join(' / ') : '—';
}

/** KeyboardEvent.keyCode → Phaser 键名（反查 KeyCodes 表）；同一个码有多个名字时取第一个 */
export function nameForKeyCode(codes: Record<string, number>, keyCode: number): string | null {
  for (const [n, c] of Object.entries(codes)) if (c === keyCode) return n;
  return null;
}

// ── 当前绑定（全局一份，界面文字用） ──
let current: Binds | null = null;
export function setCurrentBinds(b: Binds): void { current = b; }
export function currentBinds(): Binds | null { return current; }
/** 界面提示用：当前绑定的第一个键名；没初始化时用 fallback */
export function k1(action: string, fallback: string): string {
  const k = current?.[action]?.[0];
  return k ? keyLabel(k) : fallback;
}

export function readSavedBinds(): unknown {
  try { const s = localStorage.getItem(KEYBINDS_STORE); return s ? JSON.parse(s) : null; } catch { return null; }
}
export function writeSavedBinds(defaults: Binds, cur: Binds): void {
  try {
    const d = diffBinds(defaults, cur);
    if (Object.keys(d).length) localStorage.setItem(KEYBINDS_STORE, JSON.stringify(d)); else localStorage.removeItem(KEYBINDS_STORE);
  } catch { /* 无痕模式 */ }
}
