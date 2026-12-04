// 特写图、过场插图、线索卡配图（GDD §11 #59）。
// 图片放 public/assets/closeups/<名字>.webp（PNG 原图留作后备，src/tools/closeups_webp.py 转换）；
// 图还没画时，特写照样弹出（只有标题和文字），过场插图不显示。
// GDD #64 第 4 条：进图时后台预取本图特写（prefetchCloseups）；特写弹出时等图最多 CLOSEUP_WAIT_MS，图和字一起淡入。
import type { InputMap } from '../core/input';
import type { Modal, ModalStack } from './modals';
import { h, uiRoot } from './dom';

export interface CloseupDef {
  /** cu_<名字>，对应 public/assets/closeups/cu_<名字>.webp；可以没有 */
  image?: string;
  title: string;
  text?: string;
  /** 满足这个 flag 才弹特写 */
  requires_flag?: string;
  /** 只在第一次调查时弹（默认每次都弹） */
  once?: boolean;
  /** 叠在图上的 DOM 文字（GDD #64）：号码清单这类要清楚的字不画进图里 */
  overlay?: CloseupOverlay;
}

/**
 * 特写图上的文字层。坐标都是相对图片的比例（0–1），图怎么缩放字都跟着贴在原处。
 * - box: [左, 上, 宽]：文字块左上角和宽度
 * - lines: 每行一条
 * - strike: 哪几行（从 0 数）被划掉
 * - font: 'hand' 手写（默认）/ 'print' 打字机
 * - size: 字号，单位是"原生像素"（和 UI 其他字一样乘 --z），默认 5
 * - rotate: 整块旋转角度（度），默认 0
 * - color: 字的颜色，默认蓝黑墨水
 * - paper: true 时字下面垫一张小纸条（贴纸 / 标签），图上没有留空白时用
 */
export interface CloseupOverlay { box: [number, number, number]; lines: string[]; strike?: number[]; font?: 'hand' | 'print'; size?: number; rotate?: number; color?: string; /** 带一张小纸条底（贴纸、标签），图上没有空白处时用 */ paper?: boolean }

/** public/assets 下的文件地址（DOM 里用的界面图） */
export function assetUrl(file: string): string {
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  return `${base}assets/${file}`;
}

export function overlayEl(o: CloseupOverlay): HTMLElement {
  const el = h('div', { class: 'cu-overlay' + (o.font === 'print' ? ' print' : '') + (o.paper ? ' paper' : '') }, ...o.lines.map((l, i) => h('div', { class: o.strike?.includes(i) ? 'strike' : '' }, l)));
  el.style.left = `${o.box[0] * 100}%`; el.style.top = `${o.box[1] * 100}%`; el.style.width = `${o.box[2] * 100}%`;
  // --cu-k：放大查看时按图放大的倍数把字一起放大（平时 1）
  el.style.fontSize = `calc(var(--z) * ${o.size ?? 5}px * var(--cu-k, 1))`;
  if (o.rotate) el.style.transform = `rotate(${o.rotate}deg)`;
  if (o.color) el.style.color = o.color;
  return el;
}

/**
 * 放大查看（点图 / Z）：图按原比例铺到接近全屏，留一点边。W、H 是可用区域，ratio = 宽 / 高。
 * 返回图的显示宽高。
 */
export function zoomSize(W: number, H: number, ratio: number, margin = 0.04): { w: number; h: number } {
  const mw = W * (1 - margin * 2), mh = H * (1 - margin * 2);
  const w = Math.min(mw, mh * ratio);
  return { w, h: w / ratio };
}
/**
 * 有叠字的特写放大时对准叠字：整图先按 base（zoomSize 的结果）铺满，再放大到叠字块占可视区约 fill，
 * 最多 maxScale 倍；返回图的显示尺寸和左上角位置（相对可视区，图大于可视区时夹住不露边）。
 * ov = 叠字块在图里的比例 [左, 上, 宽, 高]。
 */
export function zoomFocus(VW: number, VH: number, base: { w: number; h: number }, ov: [number, number, number, number], fill = 0.6, maxScale = 4): { w: number; h: number; x: number; y: number } {
  const s = Math.max(1, Math.min(maxScale, (fill * VW) / Math.max(1e-6, ov[2] * base.w), (fill * VH) / Math.max(1e-6, ov[3] * base.h)));
  const w = base.w * s, h = base.h * s;
  const place = (view: number, size: number, c: number) => (size <= view ? (view - size) / 2 : Math.min(0, Math.max(view - size, view / 2 - c)));
  return { w, h, x: place(VW, w, (ov[0] + ov[2] / 2) * w), y: place(VH, h, (ov[1] + ov[3] / 2) * h) };
}
/** 放大键（键盘）。触屏点图；手柄暂不支持 */
export const ZOOM_KEY = 'z';

/** 特写弹出时最多等图多久（毫秒）；超时先出文字，图到了再淡入 */
export const CLOSEUP_WAIT_MS = 300;

export function closeupUrl(name: string, ext: 'webp' | 'png' = 'webp'): string {
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  return `${base}assets/closeups/${name}.${ext}`;
}

/** 已解析出的可用地址：先 webp，失败退回 png；都失败为 null（图还没画） */
const resolved = new Map<string, Promise<string | null>>();
const loadedNow = new Set<string>();

/** 加载一张图（webp → png），结果缓存；多次调用共用同一个请求 */
export function loadCloseup(name: string): Promise<string | null> {
  let p = resolved.get(name);
  if (p) return p;
  p = new Promise<string | null>((resolve) => {
    const tryUrl = (url: string, next: (() => void) | null) => {
      const im = new Image();
      im.onload = () => { loadedNow.add(name); resolve(url); };
      im.onerror = () => (next ? next() : resolve(null));
      im.src = url;
    };
    tryUrl(closeupUrl(name, 'webp'), () => tryUrl(closeupUrl(name, 'png'), null));
  });
  resolved.set(name, p);
  return p;
}

/** 后台预取（进图时调用）：不阻塞，按顺序一张张发，免得和地图加载抢带宽 */
export function prefetchCloseups(names: Iterable<string>): void {
  const list = [...new Set(names)].filter((n) => n && !resolved.has(n));
  const step = (i: number) => { if (i < list.length) void loadCloseup(list[i]).then(() => step(i + 1)); };
  step(0);
}

/** 这张图是否已经加载好（不发请求） */
export function closeupLoaded(name: string): boolean { return loadedNow.has(name); }

/** <img>：先用 webp，失败退回 png，再失败就整个藏起来。onReady 在图可用时调用 */
export function closeupImg(name: string | null | undefined, cls: string, onReady?: (ok: boolean) => void): HTMLElement | null {
  if (!name) return null;
  const img = h('img', { class: cls, alt: '' }) as HTMLImageElement;
  void loadCloseup(name).then((url) => {
    if (url) { img.src = url; if (img.complete) onReady?.(true); else img.addEventListener('load', () => onReady?.(true), { once: true }); }
    else { img.classList.add('hidden'); onReady?.(false); }
  });
  return img;
}

/** 特写：图 + 标题 + 一两句说明，按 E / Esc 关 */
export class CloseupModal implements Modal {
  el: HTMLElement;
  private t = 0;
  private wrap: HTMLElement | null = null;
  private zoomEl: HTMLElement | null = null;
  private zoomReq = false;
  private onKey = (e: KeyboardEvent) => { if (e.key.toLowerCase() === ZOOM_KEY && !e.repeat) { this.zoomReq = true; e.preventDefault(); } };
  constructor(private stack: ModalStack, def: CloseupDef, private done?: () => void) {
    // 图和字一起淡入（GDD #64）：图在 CLOSEUP_WAIT_MS 内到了 → 整张卡带图淡入；
    // 超时 → 先淡入文字卡，图到了再单独淡入（不再"字先出、图后跳出来"）；图不存在 → 文字卡
    let shown = false, card: HTMLElement;
    const show = (withImg: boolean) => {
      if (shown) { if (withImg) img?.classList.add('cu-img-in'); return; }
      shown = true;
      if (withImg) img?.classList.add('cu-img-in');
      card.classList.add('cu-in');
    };
    const img = closeupImg(def.image, 'cu-img', (ok) => { if (ok) show(true); else { card.classList.add('noimg'); show(false); } });
    // 图还没到时先按比例占位（cu_/cg_ 3:2，card_/photo_ 1:1），图到了原地淡入，卡片不跳
    if (img && def.image) img.style.aspectRatio = /^(card|photo)_/.test(def.image) ? '1 / 1' : '3 / 2';
    this.wrap = img && def.overlay ? h('div', { class: 'cu-imgwrap' }, img, overlayEl(def.overlay)) : img;
    card = h('div', { class: 'cu-card' + (img ? '' : ' noimg') },
      this.wrap,
      h('div', { class: 'cu-title' }, def.title),
      def.text ? h('div', { class: 'cu-text' }, def.text) : null,
      h('div', { class: 'cu-foot' }, img ? 'E / Esc 关闭　Z / 点图 放大' : 'E / Esc 关闭'));
    this.el = h('div', { class: 'closeup' }, card);
    if (!img) show(false);
    else setTimeout(() => show(false), CLOSEUP_WAIT_MS);
    // 点图放大；放大时点哪里都收回；其他地方点一下关闭
    this.wrap?.addEventListener('pointerdown', (e) => { if (this.zoomEl) return; e.stopPropagation(); if (this.t > 0.25) this.zoom(true); });
    this.el.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (this.zoomEl) { this.zoom(false); return; } if (this.t > 0.25) this.close(); });
    window.addEventListener('keydown', this.onKey, true);
  }
  private close(): void { this.stack.close(this); }
  onClose(): void { window.removeEventListener('keydown', this.onKey, true); this.done?.(); }
  get zoomed(): boolean { return !!this.zoomEl; }
  /** 放大查看（GDD #64 遗留裁决）：复制图和叠字铺到接近全屏，叠字按放大倍数一起放大 */
  zoom(on: boolean): void {
    if (!on) { this.zoomEl?.remove(); this.zoomEl = null; return; }
    const img = this.wrap?.tagName === 'IMG' ? (this.wrap as HTMLImageElement) : this.wrap?.querySelector('img');
    if (this.zoomEl || !this.wrap || !img || !img.classList.contains('cu-img-in') || !img.naturalWidth) return; // 图还没到就不放大
    const layer = h('div', { class: 'cu-zoom' });
    const view = h('div', { class: 'cu-zoom-view' });
    const copy = this.wrap.cloneNode(true) as HTMLElement;
    view.append(copy);
    layer.append(view, h('div', { class: 'cu-foot cu-zoom-foot' }, 'Z / Esc / 点一下 收回'));
    this.el.append(layer);
    const VW = view.clientWidth, VH = view.clientHeight;
    const base = zoomSize(VW, VH, img.naturalWidth / img.naturalHeight, 0.02);
    // 有叠字：对准叠字放大到能看清（手机横屏上格雷家号码清单要读得出数字）
    const ovEl = this.wrap.querySelector('.cu-overlay') as HTMLElement | null;
    const iw = Math.max(1, img.offsetWidth), ih = Math.max(1, img.offsetHeight);
    const f = ovEl ? zoomFocus(VW, VH, base, [ovEl.offsetLeft / iw, ovEl.offsetTop / ih, ovEl.offsetWidth / iw, ovEl.offsetHeight / ih])
      : { ...base, x: (VW - base.w) / 2, y: (VH - base.h) / 2 };
    const ci = (copy.tagName === 'IMG' ? copy : copy.querySelector('img')) as HTMLImageElement;
    Object.assign(ci.style, { width: `${f.w}px`, height: `${f.h}px`, maxWidth: 'none', maxHeight: 'none', aspectRatio: 'auto' });
    Object.assign(copy.style, { position: 'absolute', left: `${f.x}px`, top: `${f.y}px` });
    copy.style.setProperty('--cu-k', String(f.w / iw));
    this.zoomEl = layer;
  }
  update(inp: InputMap, dt: number): void {
    this.t += dt;
    const zr = this.zoomReq; this.zoomReq = false;
    if (this.t < 0.25) return; // 防止调查那一下 E 直接把特写关掉
    if (this.zoomEl) { if (zr || inp.justDown('interact') || inp.justDown('cancel') || inp.justDown('pause')) this.zoom(false); return; }
    if (zr) { this.zoom(true); return; }
    if (inp.justDown('interact') || inp.justDown('cancel') || inp.justDown('pause')) this.close();
  }
}

// ── 过场插图：对白行写 "cg": "cg_<名字>"，到 "cg": null 或对白结束为止 ──
let cgEl: HTMLElement | null = null;
export function setCg(name: string | null): void {
  if (!name) { cgEl?.remove(); cgEl = null; return; }
  if (cgEl?.dataset.name === name) return;
  cgEl?.remove();
  const img = closeupImg(name, 'cg-img');
  cgEl = h('div', { class: 'cg-layer', 'data-name': name }, img);
  uiRoot().prepend(cgEl);
}
