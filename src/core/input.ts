// 动作输入层：只读动作名（controls.md §8），按键来自 input_bindings.json。
import Phaser from 'phaser';
import type { InputBindings } from '../types/data';
import { PadHold } from './pad_hold';

export type Action =
  | 'move_up' | 'move_down' | 'move_left' | 'move_right' | 'interact' | 'cancel' | 'run' | 'camera'
  | 'flashlight' | 'ability' | 'peek' | 'switch_next' | 'switch_prev' | 'switch_1' | 'switch_2' | 'switch_3'
  | 'party_wait' | 'bike' | 'radio' | 'clue_board' | 'inventory' | 'pause' | 'debug' | 'map' | 'minimap' | 'dialogue_log' | 'zoom'
  | 'switch_4' | 'switch_5' | 'quick_item';

export interface TouchSource { consume(): { down: Set<Action>; stick: { x: number; y: number } } }

export class InputMap {
  private keys = new Map<string, Phaser.Input.Keyboard.Key[]>();
  private down = new Set<string>();
  private prev = new Set<string>();
  private heldSince = new Map<string, number>();
  private lastHeldMs = new Map<string, number>();
  /** 有菜单/对话打开时，Esc 当作 cancel；否则当作 pause */
  menuOpen = false;
  private now = 0;
  /** 两帧之间按下又松开的键（很快的轻按）也要算一次 */
  private tapped = new Set<number>();
  private gp: Phaser.Input.Gamepad.GamepadPlugin | null = null;
  private stick = { x: 0, y: 0 };
  /** 最后一次输入来自哪种设备（UI 提示用） */
  lastDevice: 'keyboard' | 'gamepad' | 'touch' = 'keyboard';
  private touch: TouchSource | null = null;
  private escWas = false;

  private bindings: InputBindings;
  /** 手柄短按 / 长按（Q-10：BACK 线索板 / 地图，十字键上 骑车 / 对话记录） */
  private padHold: PadHold;
  private ctrlKey: Phaser.Input.Keyboard.Key;
  /** Ctrl 是否按住（Ctrl+M 是静音，不打开地图：GDD §11 #48） */
  get ctrl(): boolean { return this.ctrlKey.isDown; }
  constructor(private kb: Phaser.Input.Keyboard.KeyboardPlugin, bindings: InputBindings, debugKeys = true) {
    this.bindings = bindings;
    this.padHold = new PadHold(bindings.gamepad_tap_hold ?? {}, bindings.hold_threshold_ms.pad_tap_hold ?? 500);
    this.ctrlKey = kb.addKey(Phaser.Input.Keyboard.KeyCodes.CTRL, false, false);
    this.debugKeys = debugKeys;
    this.rebind(bindings.keyboard);
    kb.on('keydown', (e: KeyboardEvent) => { if (kb.enabled) this.tapped.add(e.keyCode); });
  }

  private debugKeys: boolean;
  /** 当前键盘绑定（动作 → Phaser 键名） */
  get keyboard(): Record<string, string[]> { return this.bindings.keyboard; }
  /** 换绑（设置"按键"页）：去掉旧键，按新表重新注册。Ctrl 另外注册，不受影响 */
  rebind(keyboard: Record<string, string[]>): void {
    for (const ks of this.keys.values()) for (const k of ks) this.kb.removeKey(k, false);
    this.keys.clear();
    this.bindings = { ...this.bindings, keyboard };
    // 调试面板只在开发模式或 ?debug 时可用（GDD §11 #49）
    const all: Record<string, string[]> = { ...keyboard, ...(this.debugKeys ? { debug: ['F1', 'BACKTICK'] } : {}) };
    for (const [action, names] of Object.entries(all)) {
      const ks: Phaser.Input.Keyboard.Key[] = [];
      for (const n of names) {
        const code = (Phaser.Input.Keyboard.KeyCodes as Record<string, number>)[n];
        if (code === undefined) { console.warn(`[input] 未知按键名 ${n}`); continue; }
        ks.push(this.kb.addKey(code, true, false));
      }
      this.keys.set(action, ks);
    }
  }

  attachGamepad(gp: Phaser.Input.Gamepad.GamepadPlugin): void { this.gp = gp; }
  /** 触屏层（GDD §11 #57）：和手柄一样只给动作名和摇杆 */
  attachTouch(t: TouchSource): void { this.touch = t; }

  private pollTouch(): void {
    if (!this.touch) return;
    const t = this.touch.consume();
    if (t.down.size || t.stick.x || t.stick.y) this.lastDevice = 'touch';
    for (const a of t.down) this.down.add(a);
    if (t.stick.x || t.stick.y) { this.stick = { ...t.stick }; this.stickToDigital(); }
  }

  /** 摇杆推过一半也算方向键按下（菜单靠 move_* 选择） */
  private stickToDigital(): void {
    if (this.stick.y < -0.5) this.down.add('move_up');
    if (this.stick.y > 0.5) this.down.add('move_down');
    if (this.stick.x < -0.5) this.down.add('move_left');
    if (this.stick.x > 0.5) this.down.add('move_right');
  }

  /** 手柄（controls.md §2）：标准布局按钮编号 */
  private static PAD: Record<string, number> = {
    A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, L3: 10, R3: 11,
    DPAD_UP: 12, DPAD_DOWN: 13, DPAD_LEFT: 14, DPAD_RIGHT: 15,
  };

  private pollGamepad(): void {
    this.stick = { x: 0, y: 0 };
    const pad = this.gp?.total ? this.gp.getPad(0) : null;
    if (!pad || !this.bindings) { this.padHold.reset(); return; }
    const dz = this.bindings.stick_deadzone;
    const lx = pad.leftStick.x, ly = pad.leftStick.y;
    if (Math.hypot(lx, ly) > dz) { this.stick = { x: lx, y: ly }; this.lastDevice = 'gamepad'; }
    for (const [action, btn] of Object.entries(this.bindings.gamepad)) {
      const i = InputMap.PAD[btn];
      const b = i !== undefined ? pad.buttons[i] : undefined;
      if (b && (b.pressed || b.value > 0.5)) { this.down.add(action); this.lastDevice = 'gamepad'; }
    }
    const btnDown = (name: string) => { const b = pad.buttons[InputMap.PAD[name]]; return !!b && (b.pressed || b.value > 0.5); };
    for (const a of this.padHold.step(btnDown, this.now)) { this.down.add(a); this.lastDevice = 'gamepad'; }
    this.stickToDigital();
    // 手柄 B 在没菜单时也算 cancel；START 是 pause
  }

  /** 每帧开始时调用 */
  update(timeMs: number): void {
    this.now = timeMs;
    this.prev = this.down;
    this.down = new Set();
    for (const [action, ks] of this.keys) if (ks.some((k) => k.isDown || this.tapped.has(k.keyCode))) this.down.add(action);
    if (this.ctrl) this.down.delete('map');
    if (this.down.size) this.lastDevice = 'keyboard';
    this.pollGamepad();
    this.pollTouch();
    const escKey = this.keys.get('cancel')?.[0];
    const esc = !!escKey && (escKey.isDown || this.tapped.has(escKey.keyCode));
    this.tapped.clear();
    const shift = this.down.has('run');
    // Shift+Tab = switch_prev
    if (this.down.has('switch_next') && shift) { this.down.delete('switch_next'); this.down.add('switch_prev'); }
    // Esc：菜单中 = cancel；否则 = pause（Backspace 仍是 cancel）
    // 只在 Esc 刚按下的那一帧、且没有菜单时算 pause（否则关菜单的同一次按键会在下一帧又打开暂停）
    if (esc && !this.escWas && !this.menuOpen) this.down.add('pause');
    this.escWas = esc;
    for (const a of this.down) if (!this.prev.has(a)) this.heldSince.set(a, timeMs);
    for (const a of this.prev) if (!this.down.has(a)) {
      this.lastHeldMs.set(a, timeMs - (this.heldSince.get(a) ?? timeMs));
      this.heldSince.delete(a);
    }
  }

  isDown(a: Action): boolean { return this.down.has(a); }
  /** 有任何动作按着（发呆检测用） */
  anyDown(): boolean { return this.down.size > 0; }
  justDown(a: Action): boolean { return this.down.has(a) && !this.prev.has(a); }
  /** 这一帧有没有新按下的动作，或者正推着摇杆 */
  anyJustDown(): boolean { return !!(this.stick.x || this.stick.y) || [...this.down].some((a) => !this.prev.has(a)); }
  justUp(a: Action): boolean { return !this.down.has(a) && this.prev.has(a); }
  /** 当前按住了多久（ms），没按住返回 0 */
  heldMs(a: Action): number { const s = this.heldSince.get(a); return s === undefined ? 0 : this.now - s; }
  /** 刚松开时，这次按了多久 */
  releasedAfterMs(a: Action): number { return this.lastHeldMs.get(a) ?? 0; }

  axis(): { x: number; y: number } {
    if (this.stick.x || this.stick.y) {
      const m = Math.min(1, Math.hypot(this.stick.x, this.stick.y));
      const a = Math.atan2(this.stick.y, this.stick.x);
      return { x: Math.cos(a) * m, y: Math.sin(a) * m };
    }
    let x = 0, y = 0;
    if (this.isDown('move_left')) x -= 1;
    if (this.isDown('move_right')) x += 1;
    if (this.isDown('move_up')) y -= 1;
    if (this.isDown('move_down')) y += 1;
    if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; } // 斜向归一化
    return { x, y };
  }

  /** 防止文本框输入时触发游戏按键 */
  setEnabled(on: boolean): void { this.kb.enabled = on; if (!on) this.kb.resetKeys(); }
}
