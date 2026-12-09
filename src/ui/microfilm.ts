// 缩微胶片阅读器（ch2_mechanics §4.5）：取景窗显示当前帧，←/→ 转一格（按住连转 0.25 s/格），E 阅读，Esc 离开。
// 帧图（cu_mf_fXX）还没出时用阅读器特写当底、帧文字压在取景窗里。不给数值奖励，只给线索。
import type { InputMap } from '../core/input';
import type { Modal, ModalStack } from './modals';
import { h } from './dom';
import { closeupImg } from './closeup';
import { MicrofilmReader, type MicrofilmReel } from '../game/ch2/scenes';

export interface MicrofilmHost {
  hasClue(id: string): boolean;
  /** 读到目标帧：给线索、播反应对白（关闭后） */
  onRead(clue: string, frameId: string): void;
  /** 空转太久：琼耳语 */
  onIdle(): void;
  sfx?(id: 'step' | 'read'): void;
  /** 关闭后（播读帧反应对白） */
  onClosed?(): void;
}

export class MicrofilmModal implements Modal {
  el: HTMLElement;
  readonly reader: MicrofilmReader;
  private view: HTMLElement;
  private count: HTMLElement;
  private dot: HTMLElement;
  private line: HTMLElement;
  private hold = 0;
  private holdDir: -1 | 1 | 0 = 0;
  constructor(private stack: ModalStack, reel: MicrofilmReel, private host: MicrofilmHost, private T: { repeat_step_s: number; idle_hint_s: number }) {
    this.reader = new MicrofilmReader(reel, (c) => host.hasClue(c));
    this.view = h('div', { class: 'mf-view' });
    this.count = h('span', { class: 'mf-count' });
    this.dot = h('span', { class: 'mf-dot' }, '●');
    this.line = h('div', { class: 'mf-line' });
    const knobL = h('div', { class: 'mf-knob' }, '◀'), knobR = h('div', { class: 'mf-knob' }, '▶');
    knobL.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.turn(-1); });
    knobR.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.turn(1); });
    this.view.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.read(); });
    const bg = closeupImg('cu_library_microfilm', 'mf-bg');
    this.el = h('div', { class: 'closeup microfilm' },
      h('div', { class: 'mf-wrap' }, ...(bg ? [bg] : []), this.view,
        h('div', { class: 'mf-bar' }, knobL, h('span', {}, this.count, this.dot), knobR),
        this.line,
        h('div', { class: 'cu-foot' }, '←/→ 转动旋钮（按住连转）　E 阅读这一帧　Esc 离开')));
    this.render();
  }

  private render(): void {
    const f = this.reader.frame, n = this.reader.reel.frames.length;
    this.view.replaceChildren(...[closeupImg(f.image ?? null, 'mf-frame')].filter((x): x is HTMLElement => !!x), h('div', { class: 'mf-text' }, f.text));
    this.count.textContent = `${String(this.reader.idx + 1).padStart(2, '0')}/${String(n).padStart(2, '0')}`;
    this.dot.style.visibility = this.reader.marked ? 'visible' : 'hidden';
  }
  turn(dir: -1 | 1): void { this.reader.turn(dir); this.host.sfx?.('step'); this.line.textContent = ''; this.render(); }
  read(): void {
    const f = this.reader.frame;
    const clue = this.reader.read();
    this.host.sfx?.('read');
    if (clue) { this.line.textContent = '……就是这一帧。'; this.host.onRead(clue, f.id); }
    else this.line.textContent = f.clue ? '（已经记下了）' : '（没什么特别的）';
  }
  onClose(): void { this.host.onClosed?.(); }
  update(inp: InputMap, dt: number): void {
    const l = inp.isDown('move_left'), r = inp.isDown('move_right');
    const dir: -1 | 1 | 0 = l && !r ? -1 : r && !l ? 1 : 0;
    if (dir && dir !== this.holdDir) { this.turn(dir); this.hold = -this.T.repeat_step_s; }
    else if (dir) { this.hold += dt; if (this.hold >= this.T.repeat_step_s) { this.hold = 0; this.turn(dir); } }
    this.holdDir = dir;
    if (inp.justDown('interact')) this.read();
    if (!this.reader.complete() && this.reader.tickIdle(dt, this.T.idle_hint_s)) this.host.onIdle();
    if (inp.justDown('cancel') || inp.justDown('pause')) this.stack.close(this);
  }
}
