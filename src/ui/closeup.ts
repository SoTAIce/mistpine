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
  el.style.fontSize = `calc(var(--z) * ${o.size ?? 5}px)`;
  if (o.rotate) el.style.transform = `rotate(${o.rotate}deg)`;
  if (o.color) el.style.color = o.color;
  return el;
}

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
    card = h('div', { class: 'cu-card' + (img ? '' : ' noimg') },
      img && def.overlay ? h('div', { class: 'cu-imgwrap' }, img, overlayEl(def.overlay)) : img,
      h('div', { class: 'cu-title' }, def.title),
      def.text ? h('div', { class: 'cu-text' }, def.text) : null,
      h('div', { class: 'cu-foot' }, 'E / Esc 关闭'));
    this.el = h('div', { class: 'closeup' }, card);
    if (!img) show(false);
    else setTimeout(() => show(false), CLOSEUP_WAIT_MS);
    this.el.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (this.t > 0.25) this.close(); });
  }
  private close(): void { this.stack.close(this); }
  onClose(): void { this.done?.(); }
  update(inp: InputMap, dt: number): void {
    this.t += dt;
    if (this.t < 0.25) return; // 防止调查那一下 E 直接把特写关掉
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
