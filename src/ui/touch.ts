// 触屏操作层（GDD §11 #57）：手机/平板上的虚拟摇杆和按钮。
// 只产出"动作名"（和键盘、手柄一样），游戏逻辑不知道输入来自哪里。
// 检测到触摸就显示，一按实体键盘就隐藏；网址带 ?touch 时强制显示（桌面上调试用）。
import { assetUrl } from './closeup';
import type { Action } from '../core/input';
import { h } from './dom';

export type TouchMode = 'play' | 'dialog' | 'menu' | 'aim' | 'hidden';

/** 每帧由 GameScene 告诉触屏层当前能做什么，用来显示/隐藏情境按钮 */
export interface TouchContext {
  mode: TouchMode;
  flashlight: boolean;
  camera: boolean;
  /** 当前角色的能力名，没有就是 null */
  ability: string | null;
  peek: boolean;
  bike: boolean;
  onBike: boolean;
  wait: boolean;
  radio: boolean;
  /** 面前有可互动对象（互动键亮起）：调查点用放大镜图标，其他用手形 */
  target?: 'lens' | 'hand' | null;
  /** 瞄准 / 读条时返回键上写什么（缺省"返回"） */
  back?: string;
  /** 没有东西可确定（读条中）：藏起互动键 */
  noConfirm?: boolean;
}

/** 摇杆位移 → 方向向量（长度 0..1）。dead 以内算没推 */
export function stickVector(dx: number, dy: number, radius: number, dead = 0.18): { x: number; y: number; m: number } {
  const d = Math.hypot(dx, dy);
  const m = Math.min(1, d / radius);
  if (m < dead || d === 0) return { x: 0, y: 0, m: 0 };
  return { x: (dx / d) * m, y: (dy / d) * m, m };
}

/** 推到这个比例以上就是跑 */
export const RUN_AT = 0.9;

export function touchWanted(search: string, coarse: boolean): boolean {
  const q = new URLSearchParams(search);
  if (q.has('notouch')) return false;
  return q.has('touch') || coarse;
}

interface Btn { el: HTMLElement; action: Action | (() => Action) }

export class TouchControls {
  readonly el: HTMLElement;
  active = false;
  private held = new Map<number, Action>();      // pointerId → 动作
  private taps = new Set<Action>();
  private stick = { x: 0, y: 0, m: 0 };
  private stickId: number | null = null;
  private origin = { x: 0, y: 0 };
  private zone: HTMLElement;
  private base: HTMLElement;
  private knob: HTMLElement;
  private btns: Record<string, Btn> = {};
  private mode: TouchMode = 'hidden';
  private triedFullscreen = false;
  private onToggle: ((on: boolean) => void) | null = null;

  constructor() {
    this.knob = h('div', { class: 'tc-knob' });
    this.base = h('div', { class: 'tc-base hidden' }, this.knob);
    this.zone = h('div', { class: 'tc-zone' }, this.base);
    const btn = (key: string, label: string, cls: string, action: Btn['action']) => {
      const el = h('div', { class: `tc-btn ${cls}`, 'data-k': key }, h('span', {}, label));
      this.btns[key] = { el, action };
      return el;
    };
    const right = h('div', { class: 'tc-right' },
      btn('interact', '互动', 'tc-big', 'interact'),
      btn('ability', '能力', 'tc-mid tc-ability', 'ability'),
      btn('flashlight', '手电', 'tc-mid tc-flash', 'flashlight'),
      btn('camera', '相机', 'tc-mid tc-camera', 'camera'),
    );
    const ctx = h('div', { class: 'tc-ctx' },
      btn('peek', '窥视', 'tc-pill', 'peek'),
      btn('wait', '等待/跟上', 'tc-pill', 'party_wait'),
      btn('bike', '骑车', 'tc-pill', 'bike'),
      btn('radio', '对讲机', 'tc-pill', 'radio'),
    );
    const menu = btn('menu', '☰', 'tc-menu', () => (this.mode === 'play' ? 'pause' : 'cancel'));
    const pad = h('div', { class: 'tc-pad' },
      btn('up', '▲', 'tc-arrow tc-a-up', 'move_up'), btn('left', '◀', 'tc-arrow tc-a-left', 'move_left'),
      btn('right', '▶', 'tc-arrow tc-a-right', 'move_right'), btn('down', '▼', 'tc-arrow tc-a-down', 'move_down'),
    );
    const rotate = h('div', { class: 'tc-rotate' }, '请把手机横过来');
    this.el = h('div', { class: 'touch-root hidden' }, this.zone, right, ctx, pad, menu, rotate);
    document.body.append(this.el);

    for (const b of Object.values(this.btns)) this.wireButton(b);
    this.zone.addEventListener('pointerdown', (e) => this.stickDown(e));
    this.zone.addEventListener('pointermove', (e) => this.stickMove(e));
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) this.zone.addEventListener(ev, (e) => this.stickUp(e as PointerEvent));

    // 对话框：点对话框本身也算"互动"（选项自己会处理点击）
    document.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('.dlg') && !t.closest('.choices')) this.taps.add('interact');
    });
    window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !this.active) this.setActive(true); }, true);
    window.addEventListener('keydown', () => { if (this.active && !new URLSearchParams(location.search).has('touch')) this.setActive(false); }, true);

    const coarse = typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;
    this.setActive(touchWanted(location.search, coarse));
  }

  /** 触屏开关时通知（HUD 要换提示文字和布局） */
  onActiveChange(fn: (on: boolean) => void): void { this.onToggle = fn; fn(this.active); }

  setActive(on: boolean): void {
    this.active = on;
    this.el.classList.toggle('hidden', !on);
    document.body.classList.toggle('touch-ui', on);
    if (!on) this.releaseAll();
    this.onToggle?.(on);
  }

  /** 外部（队伍头像、小地图）发一次轻点 */
  tap(a: Action): void { this.taps.add(a); }

  /** InputMap 每帧调用：本帧按住的动作 + 摇杆 */
  consume(): { down: Set<Action>; stick: { x: number; y: number } } {
    const down = new Set<Action>(this.taps);
    this.taps.clear();
    if (!this.active) return { down, stick: { x: 0, y: 0 } };
    for (const a of this.held.values()) down.add(a);
    if (this.mode === 'play' && this.stick.m >= RUN_AT) down.add('run');
    return { down, stick: { x: this.stick.x, y: this.stick.y } };
  }

  setContext(c: TouchContext): void {
    if (!this.active) return;
    if (c.mode !== this.mode) {
      this.mode = c.mode;
      this.el.dataset.mode = c.mode;
      if (c.mode !== 'play' && c.mode !== 'aim') this.stickUp(null);
    }
    const show = (k: string, on: boolean) => this.btns[k].el.classList.toggle('off', !on);
    const play = c.mode === 'play';
    show('flashlight', play && c.flashlight);
    show('camera', play && c.camera);
    show('ability', play && !!c.ability);
    show('peek', play && c.peek);
    show('wait', play && c.wait);
    show('bike', play && (c.bike || c.onBike));
    show('radio', play && c.radio);
    this.label('ability', c.ability ?? '能力');
    this.label('bike', c.onBike ? '下车' : '骑车');
    this.label('interact', c.mode === 'play' ? '互动' : c.mode === 'aim' ? '确定' : c.mode === 'dialog' ? '继续' : '确定');
    // 面前有可互动对象时互动键亮起，换成手形 / 放大镜图标（GDD #64，美术 icon_touch_interact_*）
    const lit = play && !!c.target, ie = this.btns.interact.el;
    ie.classList.toggle('lit', lit);
    const icon = lit ? c.target! : '';
    if (ie.dataset.icon !== icon) {
      ie.dataset.icon = icon;
      ie.style.backgroundImage = icon ? `url(${assetUrl(`icons/icon_touch_interact_${icon}.png`)})` : '';
    }
    show('interact', !c.noConfirm);
    this.label('menu', play ? '☰' : c.back ?? '返回');
    this.btns.menu.el.classList.toggle('cancel', !play && !!c.back);
  }

  /** 按钮脉动一次（0.6 s，不循环）：触屏玩家走近可选调查点时提示（GDD #64） */
  pulse(k: string): void {
    if (!this.active) return;
    const el = this.btns[k]?.el;
    if (!el) return;
    el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse');
  }

  private label(k: string, text: string): void {
    const s = this.btns[k].el.firstElementChild as HTMLElement;
    if (s.textContent !== text) s.textContent = text;
  }

  private wireButton(b: Btn): void {
    const el = b.el;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.maybeFullscreen();
      const a = typeof b.action === 'function' ? b.action() : b.action;
      try { el.setPointerCapture(e.pointerId); } catch { /* 旧浏览器 */ }
      this.held.set(e.pointerId, a);
      this.taps.add(a);
      el.classList.add('down');
    });
    const up = (e: PointerEvent) => { if (this.held.delete(e.pointerId)) el.classList.remove('down'); };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
  }

  private stickDown(e: PointerEvent): void {
    if (this.stickId !== null) return;
    e.preventDefault();
    this.maybeFullscreen();
    this.stickId = e.pointerId;
    try { this.zone.setPointerCapture(e.pointerId); } catch { /* 旧浏览器 */ }
    const r = this.zone.getBoundingClientRect();
    this.origin = { x: e.clientX - r.left, y: e.clientY - r.top };
    this.base.style.left = `${this.origin.x}px`;
    this.base.style.top = `${this.origin.y}px`;
    this.base.classList.remove('hidden');
    this.knob.style.transform = 'translate(-50%, -50%)';
  }

  private stickMove(e: PointerEvent): void {
    if (e.pointerId !== this.stickId) return;
    const r = this.zone.getBoundingClientRect();
    const radius = this.base.offsetWidth / 2 || 50;
    const dx = e.clientX - r.left - this.origin.x, dy = e.clientY - r.top - this.origin.y;
    this.stick = stickVector(dx, dy, radius);
    const d = Math.min(radius, Math.hypot(dx, dy));
    const a = Math.atan2(dy, dx);
    this.knob.style.transform = `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px))`;
    this.base.classList.toggle('run', this.stick.m >= RUN_AT);
  }

  private stickUp(e: PointerEvent | null): void {
    if (e && e.pointerId !== this.stickId) return;
    this.stickId = null;
    this.stick = { x: 0, y: 0, m: 0 };
    this.base.classList.add('hidden');
    this.base.classList.remove('run');
  }

  private releaseAll(): void {
    this.held.clear();
    this.taps.clear();
    this.stickUp(null);
    for (const b of Object.values(this.btns)) b.el.classList.remove('down');
  }

  /** 第一次碰按钮时尝试全屏 + 锁横屏（iPhone Safari 不支持就算了） */
  private maybeFullscreen(): void {
    if (this.triedFullscreen) return;
    this.triedFullscreen = true;
    if (new URLSearchParams(location.search).has('touch')) return; // 桌面调试不抢全屏
    const de = document.documentElement as HTMLElement & { requestFullscreen?: () => Promise<void> };
    void de.requestFullscreen?.().then(() => {
      const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      return o?.lock?.('landscape');
    }).catch(() => { /* 不支持 */ });
  }
}

/** 触屏"对讲机"按钮什么时候显示：静音中 / 有排队的来电 / 有人待命（能开对讲机菜单，和键盘 V 一致） */
export function touchRadioVisible(muted: boolean, queued: number, waiting: number): boolean {
  return muted || queued > 0 || waiting > 0;
}
