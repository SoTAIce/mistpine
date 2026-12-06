// 预告片的 DOM 层：字卡、对白框、特写卡。和画面一起被整页截图录下。
// 不用 CSS 动画 / transition（它们按真实时间走，逐帧渲染时对不上）：透明度、打字进度都由 director 每帧算好再写进去。
import { h } from '../../ui/dom';
import { closeupImg } from '../../ui/closeup';

export const TRAILER_CSS = `
#trailer-ui { position: absolute; inset: 0; pointer-events: none; z-index: 50; overflow: hidden; }
#trailer-ui .tcard { position: absolute; left: 0; right: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
  color: #f2ead8; letter-spacing: 0.18em; text-shadow: 0 0 0.25em rgba(0,0,0,0.9), 0 0 0.6em rgba(255,90,60,0.35); white-space: pre-wrap; line-height: 1.25; }
#trailer-ui .tcard .sub { font-size: 0.38em; letter-spacing: 0.3em; color: #c9c0aa; margin-top: 0.5em; }
#trailer-ui .tdlg { position: absolute; display: flex; background: rgba(10, 10, 16, 0.92); border: 1px solid #3a3a4a; box-shadow: 0 0 0 2px #000; }
#trailer-ui .tdlg .portrait { flex: 0 0 auto; background: #333 center / cover no-repeat; border: 1px solid #555; }
#trailer-ui .tdlg .body { flex: 1; min-width: 0; }
#trailer-ui .tdlg .name { color: #ffd84a; }
#trailer-ui .tdlg .text { color: #e8e4d8; white-space: pre-wrap; }
#trailer-ui .tcu { position: absolute; left: 50%; top: 50%; background: rgba(12, 11, 9, 0.94); border: 1px solid #4a4436; box-shadow: 0 0 0 2px #000; text-align: center; color: #e8e4d8; }
#trailer-ui .tcu img { display: block; width: 100%; }
#trailer-ui .tcu .title { color: #ffd84a; }
`;

/** 画布像素 → 页面像素的比例（截图时页面 = 画布尺寸，k = 1） */
export type Px = (canvasPx: number) => string;

interface CardState { el: HTMLElement; t0: number; dur: number }

export class TrailerUi {
  readonly root: HTMLElement;
  private cards: CardState[] = [];
  private dlg: { el: HTMLElement; text: HTMLElement; full: string; t0: number; dur: number; cps: number } | null = null;
  private cu: { el: HTMLElement; t0: number; dur: number } | null = null;

  constructor(private vertical: boolean) {
    const style = document.createElement('style');
    style.textContent = TRAILER_CSS;
    document.head.append(style);
    this.root = h('div', { id: 'trailer-ui' });
    document.getElementById('stage')!.append(this.root);
  }

  clear(): void {
    this.cards.forEach((c) => c.el.remove()); this.cards = [];
    this.dlg?.el.remove(); this.dlg = null;
    this.cu?.el.remove(); this.cu = null;
  }

  card(text: string, now: number, dur: number, px: Px, opts: { pos?: 'center' | 'top' | 'bottom'; size?: number; sub?: string }): void {
    const pos = opts.pos ?? (this.vertical ? 'top' : 'center');
    const size = opts.size ?? (this.vertical ? 104 : 110);
    const el = h('div', { class: 'tcard' }, text, opts.sub ? h('div', { class: 'sub' }, opts.sub) : null);
    el.style.fontSize = px(size);
    if (pos === 'center') { el.style.top = '0'; el.style.bottom = '0'; }
    else if (pos === 'top') { el.style.top = this.vertical ? '12%' : '8%'; }
    else { el.style.bottom = this.vertical ? '12%' : '10%'; }
    el.style.opacity = '0';
    this.root.append(el);
    this.cards.push({ el, t0: now, dur });
  }

  dialogue(name: string, text: string, portrait: { url?: string; color: string } | null, now: number, dur: number, cps: number, px: Px): void {
    this.dlg?.el.remove();
    const pEl = h('div', { class: 'portrait' });
    if (portrait?.url) pEl.style.backgroundImage = `url(${portrait.url})`;
    pEl.style.backgroundColor = portrait?.color ?? '#333';
    const tEl = h('div', { class: 'text' });
    const el = h('div', { class: 'tdlg' }, portrait ? pEl : null, h('div', { class: 'body' }, h('div', { class: 'name' }, name), tEl));
    // 尺寸按游戏对白框（.dlg）的比例：视野 320 单位里左右各留 8、底 6、头像 32
    const u = (n: number) => px(n * (this.vertical ? 3.375 : 6));
    Object.assign(el.style, { left: u(8), right: u(8), bottom: this.vertical ? '22%' : u(6), minHeight: u(46), padding: `${u(4)} ${u(6)}`, gap: u(5), fontSize: u(8), lineHeight: '1.35' });
    Object.assign(pEl.style, { width: u(32), height: u(32) });
    (el.querySelector('.name') as HTMLElement).style.fontSize = u(7);
    if (this.vertical) { el.style.fontSize = px(8 * 4.6); pEl.style.width = pEl.style.height = px(32 * 4.2); el.style.minHeight = px(46 * 4.2); }
    el.style.opacity = '0';
    this.root.append(el);
    this.dlg = { el, text: tEl, full: text, t0: now, dur, cps };
  }

  /** 特写卡：图加载完成时 resolve（逐帧导出时等它，免得某一帧图还没出来） */
  closeup(image: string | null, title: string, now: number, dur: number, px: Px): Promise<void> {
    this.cu?.el.remove();
    let resolve!: () => void;
    const ready = new Promise<void>((r) => { resolve = r; });
    const img = closeupImg(image, 'tcu-img', () => resolve());
    if (!img) resolve();
    const el = h('div', { class: 'tcu' }, img, h('div', { class: 'title' }, title));
    const w = this.vertical ? 900 : 760;
    Object.assign(el.style, { width: px(w), padding: px(18), fontSize: px(40) });
    el.style.opacity = '0';
    this.root.append(el);
    this.cu = { el, t0: now, dur };
    return ready;
  }

  /** 每帧：按当前时间算透明度、打字进度 */
  update(now: number): void {
    const fade = (t0: number, dur: number, fin = 0.18, fout = 0.18) => {
      const t = now - t0;
      if (t < 0) return 0;
      return Math.max(0, Math.min(1, t / fin, (dur - t) / fout));
    };
    this.cards = this.cards.filter((c) => {
      if (now - c.t0 > c.dur) { c.el.remove(); return false; }
      const a = fade(c.t0, c.dur);
      c.el.style.opacity = a.toFixed(3);
      c.el.style.transform = `scale(${(1.04 - 0.04 * Math.min(1, (now - c.t0) / 0.3)).toFixed(4)})`;
      return true;
    });
    if (this.dlg) {
      const d = this.dlg, t = now - d.t0;
      if (t > d.dur) { d.el.remove(); this.dlg = null; }
      else {
        d.el.style.opacity = fade(d.t0, d.dur, 0.12, 0.12).toFixed(3);
        d.text.textContent = d.full.slice(0, Math.max(0, Math.floor((t - 0.1) * d.cps)));
      }
    }
    if (this.cu) {
      const c = this.cu, t = now - c.t0;
      if (t > c.dur) { c.el.remove(); this.cu = null; }
      else {
        c.el.style.opacity = fade(c.t0, c.dur, 0.25, 0.15).toFixed(3);
        c.el.style.transform = `translate(-50%, -50%) scale(${(0.94 + 0.06 * Math.min(1, t / 0.4) + 0.02 * (t / c.dur)).toFixed(4)})`;
      }
    }
  }
}
