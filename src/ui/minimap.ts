// 悬浮小地图（GDD §11 #56）：右下角常驻，和 M 键手绘地图同一种铅笔风格。
// 以玩家为中心显示附近约 20×14 格；标出玩家、目标（星号）、出口；目标不在视野里时在边框上画红色箭头。
// N 键收起/展开，设置存在 localStorage。暗面里用"底片"效果。
import type { ParsedMap } from '../world/tiled';
import type { ExitEdge } from '../world/guide';
import { h, uiRoot } from './dom';
import { pencil, rngOf, solidOf, wallSegments } from './sketch_map';

const CELL = 12;              // 小地图上一格的像素
const VW = 20, VH = 14;       // 视野（格）
const CW = VW * CELL, CH = VH * CELL;
const INK = 'rgba(52,48,44,0.9)', INK_SOFT = 'rgba(52,48,44,0.22)', RED = 'rgba(200,36,24,0.95)', BLUE = 'rgba(30,60,170,1)';
const KEY = 'mistpine_minimap';

export function readMinimapSetting(): boolean { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } }
export function writeMinimapSetting(on: boolean): void { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 无痕模式等 */ } }

export interface MinimapInfo {
  map: ParsedMap;
  dark: boolean;
  player: { x: number; y: number };
  /** 当前地图上要指的点（目标或通往目标的出口），世界坐标 */
  guide: { x: number; y: number; kind: 'target' | 'exit'; label: string } | null;
  exits: ExitEdge[];
  name(mapId: string): string;
  visited: Set<string>;
}

/** 视野左上角（格）：以玩家为中心，贴住地图边；地图比视野小就居中 */
export function minimapView(mapW: number, mapH: number, px: number, py: number): { x: number; y: number } {
  const fit = (size: number, view: number, p: number) => (size <= view ? (size - view) / 2 : Math.max(0, Math.min(size - view, p - view / 2)));
  return { x: fit(mapW, VW, px), y: fit(mapH, VH, py) };
}

/** 从视野中心指向 (tx,ty) 的射线和视野边框（内缩 m）的交点 */
export function edgePoint(cx: number, cy: number, tx: number, ty: number, w: number, hgt: number, m: number): { x: number; y: number; angle: number } {
  const dx = tx - cx, dy = ty - cy;
  const angle = Math.atan2(dy, dx);
  const sx = dx ? (w / 2 - m) / Math.abs(dx) : Infinity, sy = dy ? (hgt / 2 - m) / Math.abs(dy) : Infinity;
  const s = Math.min(sx, sy);
  return { x: cx + dx * s, y: cy + dy * s, angle };
}

export class Minimap {
  readonly el: HTMLElement;
  private canvas: HTMLCanvasElement;
  private label: HTMLElement;
  private base: { key: string; c: HTMLCanvasElement } | null = null;
  private acc = 1;
  on = readMinimapSetting();

  constructor() {
    this.canvas = h('canvas', { width: String(CW), height: String(CH), class: 'mm-canvas' });
    this.label = h('div', { class: 'mm-label' });
    // 右上角的 ×：直接点掉小地图；关掉后右下角留一个小按钮，点它或按 N 再打开（GDD #62）
    const close = h('div', { class: 'mm-close', title: '隐藏小地图（N）' }, '×');
    close.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.toggle(); });
    this.el = h('div', { class: 'hud-minimap' }, this.canvas, close, this.label);
    this.chip = h('div', { class: 'mm-chip hidden', title: '显示小地图（N）' }, '🗺 小地图 N');
    this.chip.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.toggle(); });
    uiRoot().append(this.el, this.chip);
    this.setShown(false);
  }

  private chip: HTMLElement;
  private shown = false;
  toggle(): boolean { this.on = !this.on; writeMinimapSetting(this.on); this.setShown(this.shown); return this.on; }

  /** shown：当前场景允许显示（有地图、没有过场等）；最终是否可见还要看玩家开关 */
  setShown(shown: boolean): void {
    this.shown = shown;
    this.el.classList.toggle('hidden', !(shown && this.on));
    this.chip.classList.toggle('hidden', !(shown && !this.on));
  }

  update(dt: number, info: MinimapInfo): void {
    this.el.classList.toggle('negative', info.dark);
    this.acc += dt;
    if (this.acc < 0.08) return; // 约 12 帧/秒就够
    this.acc = 0;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    const m = info.map;
    const base = this.baseFor(m, info.dark);
    const pc = { x: info.player.x / m.tile, y: info.player.y / m.tile };
    const v = minimapView(m.width, m.height, pc.x, pc.y);
    ctx.fillStyle = '#e6dbbd';
    ctx.fillRect(0, 0, CW, CH);
    ctx.drawImage(base, -v.x * CELL, -v.y * CELL);
    const toC = (wx: number, wy: number) => ({ x: (wx / m.tile - v.x) * CELL, y: (wy / m.tile - v.y) * CELL });
    // 出口
    for (const e of info.exits) {
      const p = toC(e.x, e.y);
      if (p.x < -4 || p.y < -4 || p.x > CW + 4 || p.y > CH + 4) continue;
      ctx.fillStyle = 'rgba(52,48,44,0.75)';
      ctx.beginPath(); ctx.arc(Math.max(5, Math.min(CW - 5, p.x)), Math.max(5, Math.min(CH - 5, p.y)), 3, 0, Math.PI * 2); ctx.fill();
    }
    // 目标 / 出口指引
    const g = info.guide;
    if (g) {
      const p = toC(g.x, g.y);
      const inside = p.x >= 6 && p.y >= 6 && p.x <= CW - 6 && p.y <= CH - 6;
      if (inside) this.star(ctx, p.x, p.y, 6 + Math.sin(performance.now() / 200) * 1);
      else {
        const pp = toC(info.player.x, info.player.y);
        const e = edgePoint(pp.x, pp.y, p.x, p.y, CW, CH, 0);
        const ex = Math.max(10, Math.min(CW - 10, e.x)), ey = Math.max(10, Math.min(CH - 10, e.y));
        this.arrow(ctx, ex, ey, e.angle);
      }
    }
    // 玩家
    const pp = toC(info.player.x, info.player.y);
    ctx.fillStyle = BLUE; ctx.beginPath(); ctx.arc(pp.x, pp.y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = BLUE; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(pp.x, pp.y, 7, 0, Math.PI * 2); ctx.stroke();
    // 边框
    ctx.strokeStyle = 'rgba(52,48,44,0.8)'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, CW - 2, CH - 2);
    const lbl = g ? (g.kind === 'exit' ? `★ 往 ${g.label}` : '★ 目标在这张图上') : '';
    if (this.label.textContent !== lbl) this.label.textContent = lbl;
  }

  /** 整张地图的铅笔底图（每张图每层画一次） */
  private baseFor(m: ParsedMap, dark: boolean): HTMLCanvasElement {
    const key = `${m.id}|${dark}`;
    if (this.base?.key === key) return this.base.c;
    const c = document.createElement('canvas');
    c.width = m.width * CELL; c.height = m.height * CELL;
    const ctx = c.getContext('2d')!;
    const solid = solidOf(m, dark);
    const r = rngOf(key);
    ctx.fillStyle = '#ece2c6'; ctx.fillRect(0, 0, c.width, c.height);
    for (let k = 0; k < c.width * c.height / 120; k++) { ctx.fillStyle = `rgba(120,100,70,${0.05 + r() * 0.08})`; ctx.fillRect(r() * c.width, r() * c.height, 1 + r() * 2, 1); }
    // 实心部分排线
    ctx.save(); ctx.beginPath();
    for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (solid(x, y)) ctx.rect(x * CELL, y * CELL, CELL + 0.5, CELL + 0.5);
    ctx.clip();
    ctx.fillStyle = 'rgba(120,105,80,0.18)'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1;
    for (let d = -c.height; d < c.width + c.height; d += 4) { ctx.beginPath(); ctx.moveTo(d, 0); ctx.lineTo(d - c.height, c.height); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = INK;
    for (const [x0, y0, x1, y1] of wallSegments(m.width, m.height, solid)) pencil(ctx, r, x0 * CELL, y0 * CELL, x1 * CELL, y1 * CELL, 1.3, 1);
    this.base = { key, c };
    return c;
  }

  private star(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
    ctx.strokeStyle = RED; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k <= 5; k++) {
      const a = -Math.PI / 2 + (k * 4 * Math.PI) / 5;
      const px = x + Math.cos(a) * size, py = y + Math.sin(a) * size;
      if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y, size * 1.7, size * 1.45, 0.3, 0, Math.PI * 2); ctx.stroke();
  }

  private arrow(ctx: CanvasRenderingContext2D, x: number, y: number, a: number): void {
    const c = Math.cos(a), s = Math.sin(a);
    const pulse = 1 + Math.sin(performance.now() / 180) * 0.12;
    const A = 8 * pulse, B = 5 * pulse, C = 6 * pulse;
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.moveTo(x + c * A, y + s * A);
    ctx.lineTo(x - c * B - s * C, y - s * B + c * C);
    ctx.lineTo(x - c * B + s * C, y - s * B - c * C);
    ctx.closePath(); ctx.fill();
  }
}

/** 触屏布局：小地图的 top（像素，相对 HUD）= 目标框底边 + 4；放不下时上移，但不高于 4（A-15） */
export function touchMinimapTop(objBottom: number, hudH: number, mmH: number): number {
  const want = Math.round(objBottom + 4);
  const maxTop = Math.round(hudH * 0.62 - mmH); // 下面是右侧按钮区（相机 / 手电），留出来
  return Math.max(4, Math.min(want, Math.max(4, maxTop)));
}
