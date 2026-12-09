// 设置 → 按键（按键换绑）：每个动作两个键槽。↑↓ 选动作，←→ 选键槽，E 改键（再按一个键），Delete 清掉第二个键，
// 最后一行"恢复默认"。冲突时和原来用这个键的动作对调，并在底部提示。只改键盘；手柄先不换绑。
import type { InputMap } from '../core/input';
import type { Modal, ModalStack } from './modals';
import { h } from './dom';
import { REBINDABLE, SLOTS, assignKey, clearKey, keyLabel, locked, unbound, type Binds } from '../core/keybinds';

export interface KeybindHost {
  get(): Binds;
  defaults: Binds;
  /** 设新绑定（场景里重新注册按键、存 localStorage） */
  set(b: Binds): void;
  /** KeyboardEvent → Phaser 键名；认不出返回 null */
  nameOf(e: KeyboardEvent): string | null;
}

const LABEL = new Map(REBINDABLE);
const RESET_ROW = REBINDABLE.length;

export class KeybindMenu implements Modal {
  el: HTMLElement;
  private listEl: HTMLElement;
  private msgEl: HTMLElement;
  sel = 0;
  slot = 0;
  /** 正在等玩家按新键 */
  waiting = false;
  private t = 0;
  private onKey = (e: KeyboardEvent) => {
    if (!this.waiting) {
      if (e.key === 'Delete') { this.host.set(clearKey(this.host.get(), REBINDABLE[this.sel]?.[0] ?? '', this.slot)); this.render(); e.preventDefault(); }
      return;
    }
    // 等键时吞掉这一下，不让游戏收到
    e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
    if (e.repeat) return;
    if (e.key === 'Escape') { this.waiting = false; this.t = 0; this.msg('没改'); this.render(); return; }
    const name = this.host.nameOf(e);
    if (!name) { this.msg('这个键认不出来，换一个'); return; }
    const action = REBINDABLE[this.sel][0];
    const r = assignKey(this.host.get(), action, this.slot, name, (a) => LABEL.get(a) ?? a);
    this.waiting = false;
    this.t = 0; // 刚换上的键（比如把互动改成 K）这一下不能再算一次"互动"
    if (r.ok) this.host.set(r.binds);
    this.msg(r.msg || (r.ok ? `「${LABEL.get(action)}」= ${keyLabel(name)}` : ''), !!r.conflict || !r.ok);
    this.render();
  };

  constructor(private stack: ModalStack, private host: KeybindHost) {
    this.listEl = h('div', { class: 'list keybinds' });
    this.msgEl = h('div', { class: 'desc' }, '');
    this.el = h('div', { class: 'panel menu keybind-menu' }, h('h2', {}, '按键'), this.listEl, this.msgEl,
      h('div', { class: 'foot' }, '↑↓ 选　←→ 选键槽　E 改键　Delete 清掉　Esc 返回（手柄暂不能换绑）'));
    window.addEventListener('keydown', this.onKey, true);
    this.render();
  }

  private msg(s: string, warn = false): void { this.msgEl.textContent = s; this.msgEl.classList.toggle('warn', warn); }

  render(): void {
    const b = this.host.get();
    const none = new Set(unbound(b));
    this.listEl.innerHTML = '';
    REBINDABLE.forEach(([a, label], i) => {
      const slots = Array.from({ length: SLOTS }, (_, j) => {
        const k = b[a]?.[j];
        const cls = ['kb-slot', i === this.sel && j === this.slot ? 'on' : '', locked(a, j) ? 'locked' : '', i === this.sel && j === this.slot && this.waiting ? 'wait' : ''].join(' ');
        const el = h('span', { class: cls }, i === this.sel && j === this.slot && this.waiting ? '按新键…' : k ? keyLabel(k) : '—');
        el.addEventListener('click', (e) => { e.stopPropagation(); this.sel = i; this.slot = j; this.begin(); });
        return el;
      });
      const row = h('div', { class: ['item', i === this.sel ? 'sel' : '', none.has(a) ? 'picked' : ''].join(' ') }, h('span', {}, none.has(a) ? `${label}（没有键）` : label), h('span', { class: 'kb-slots' }, ...slots));
      row.addEventListener('mouseenter', () => { if (!this.waiting && this.sel !== i) { this.sel = i; this.render(); } });
      this.listEl.append(row);
    });
    const reset = h('div', { class: 'item' + (this.sel === RESET_ROW ? ' sel' : '') }, h('span', {}, '恢复默认'));
    reset.addEventListener('click', () => { this.sel = RESET_ROW; this.activate(); });
    this.listEl.append(reset);
    (this.listEl.children[this.sel] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' });
  }

  private begin(): void {
    const a = REBINDABLE[this.sel]?.[0];
    if (!a) return;
    if (locked(a, this.slot)) { this.msg('Esc 固定用来取消 / 暂停，可以改第二个键', true); this.render(); return; }
    this.waiting = true; this.msg('按一个键（Esc 取消）'); this.render();
  }

  private activate(): void {
    if (this.sel === RESET_ROW) { this.host.set(structuredClone(this.host.defaults)); this.msg('已恢复默认按键'); this.render(); return; }
    this.begin();
  }

  onClose(): void { window.removeEventListener('keydown', this.onKey, true); }

  update(inp: InputMap, dt: number): void {
    this.t += dt;
    if (this.waiting || this.t < 0.15) return;
    const n = RESET_ROW + 1;
    if (inp.justDown('move_down')) { this.sel = (this.sel + 1) % n; this.render(); }
    if (inp.justDown('move_up')) { this.sel = (this.sel + n - 1) % n; this.render(); }
    if (inp.justDown('move_left') || inp.justDown('move_right')) { this.slot = (this.slot + 1) % SLOTS; this.render(); }
    if (inp.justDown('interact')) this.activate();
    else if (inp.justDown('cancel') || inp.justDown('pause')) this.stack.close(this);
  }
}
