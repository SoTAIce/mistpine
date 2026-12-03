// 西奥的手绘地图（GDD §11 #46）：M 打开。用 Tiled 的碰撞层画成铅笔草图；只画去过的地方，标出目标和玩家。
// Tab / ←→ 在"当前地图"和"小镇总览"之间切换；暗面里打开是"底片"效果。
import type { InputMap } from '../core/input';
import type { ParsedMap } from '../world/tiled';
import { findObject, routeToMap, type ExitEdge, type MapRect } from '../world/guide';
import { h } from './dom';
import type { Modal, ModalStack } from './modals';

export interface SketchInfo {
  curMap: string;
  dark: boolean;
  player: { x: number; y: number };
  visited: Set<string>;
  target: { map: string; object: string } | null;
  maps: Map<string, ParsedMap>;
  edges: ExitEdge[];
  layout: Map<string, MapRect>;
  name(mapId: string): string;
}

const W = 864, H = 420;
const INK = 'rgba(52,48,44,0.85)', INK_SOFT = 'rgba(52,48,44,0.28)', RED = 'rgba(190,40,30,0.9)', BLUE = 'rgba(30,60,160,0.95)';

function hash(s: string): number { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return x >>> 0; }
export function rngOf(seed: string): () => number {
  let a = hash(seed);
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** 一笔铅笔线：两遍、带轻微抖动和出头 */
export function pencil(ctx: CanvasRenderingContext2D, r: () => number, x0: number, y0: number, x1: number, y1: number, width = 1.4, passes = 2): void {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const ux = (x1 - x0) / len, uy = (y1 - y0) / len;
  for (let p = 0; p < passes; p++) {
    const j = () => (r() - 0.5) * 1.6;
    const over = 1 + r() * 2.5;
    const ax = x0 - ux * over + j(), ay = y0 - uy * over + j();
    const bx = x1 + ux * over + j(), by = y1 + uy * over + j();
    const bend = (r() - 0.5) * Math.min(3, len * 0.04);
    ctx.lineWidth = width * (p ? 0.7 : 1);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2 - uy * bend, (ay + by) / 2 + ux * bend, bx, by);
    ctx.stroke();
  }
}

/** 碰撞格的轮廓线段（合并成长线，格坐标） */
export function wallSegments(w: number, h: number, solid: (x: number, y: number) => boolean): [number, number, number, number][] {
  const seg: [number, number, number, number][] = [];
  const S = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && solid(x, y);
  for (let y = 0; y <= h; y++) {
    let start = -1;
    for (let x = 0; x <= w; x++) {
      const edge = x < w && S(x, y - 1) !== S(x, y) && (y > 0 && y < h);
      if (edge && start < 0) start = x;
      if (!edge && start >= 0) { seg.push([start, y, x, y]); start = -1; }
    }
  }
  for (let x = 0; x <= w; x++) {
    let start = -1;
    for (let y = 0; y <= h; y++) {
      const edge = y < h && S(x - 1, y) !== S(x, y) && (x > 0 && x < w);
      if (edge && start < 0) start = y;
      if (!edge && start >= 0) { seg.push([x, start, x, y]); start = -1; }
    }
  }
  return seg;
}

export function solidOf(m: ParsedMap, dark: boolean): (x: number, y: number) => boolean {
  const col = m.tiles[dark ? 'dark_collision' : 'real_collision'] ?? m.tiles.real_collision ?? [];
  return (x, y) => (col[y * m.width + x] ?? -1) >= 0;
}

export class SketchMapModal implements Modal {
  el: HTMLElement;
  private canvas: HTMLCanvasElement;
  private titleEl: HTMLElement;
  private mode: 'local' | 'town' = 'local';

  constructor(private stack: ModalStack, private info: SketchInfo) {
    this.canvas = h('canvas', { width: String(W), height: String(H), class: 'sketch-canvas' });
    this.titleEl = h('h2', {});
    this.el = h('div', { class: `panel menu sketch${info.dark ? ' negative' : ''}` }, this.titleEl, h('div', { class: 'sketch-wrap' }, this.canvas),
      h('div', { class: 'foot' }, 'Tab / ←→ 切换 当前地图 ⇄ 小镇总览　M / Esc 关闭　　● 你　★ 目标'));
    this.draw();
  }

  private draw(): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    const i = this.info;
    this.titleEl.textContent = this.mode === 'local' ? `西奥的地图 · ${i.name(i.curMap)}` : '西奥的地图 · 雾松镇';
    this.paper(ctx);
    if (this.mode === 'local') this.drawLocal(ctx); else this.drawTown(ctx);
    if (i.dark) this.grain(ctx);
  }

  private paper(ctx: CanvasRenderingContext2D): void {
    const r = rngOf('paper');
    ctx.fillStyle = '#ece2c6';
    ctx.fillRect(0, 0, W, H);
    for (let k = 0; k < 900; k++) { ctx.fillStyle = `rgba(120,100,70,${0.05 + r() * 0.08})`; ctx.fillRect(r() * W, r() * H, 1 + r() * 2, 1); }
    // 横格本的淡线
    ctx.strokeStyle = 'rgba(90,120,170,0.13)'; ctx.lineWidth = 1;
    for (let y = 18; y < H; y += 22) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.65);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(90,60,20,0.22)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  private grain(ctx: CanvasRenderingContext2D): void {
    for (let k = 0; k < 3500; k++) { ctx.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.25})`; ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  }

  /** 把一张地图的墙画进 (ox,oy) 起、每像素 s 倍的区域 */
  private drawWalls(ctx: CanvasRenderingContext2D, m: ParsedMap, ox: number, oy: number, s: number, detail: boolean): void {
    const solid = solidOf(m, this.info.dark);
    const t = m.tile * s;
    const r = rngOf(m.id + (this.info.dark ? 'd' : 'r'));
    if (detail) {
      // 实心部分轻轻排线
      ctx.save();
      ctx.beginPath();
      for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (solid(x, y)) ctx.rect(ox + x * t, oy + y * t, t + 0.5, t + 0.5);
      ctx.clip();
      ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1;
      const span = m.width * t + m.height * t;
      for (let d = -m.height * t; d < span; d += 5) {
        ctx.beginPath(); ctx.moveTo(ox + d + (r() - 0.5), oy); ctx.lineTo(ox + d - m.height * t + (r() - 0.5) * 2, oy + m.height * t); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.strokeStyle = INK;
    for (const [x0, y0, x1, y1] of wallSegments(m.width, m.height, solid)) pencil(ctx, r, ox + x0 * t, oy + y0 * t, ox + x1 * t, oy + y1 * t, detail ? 1.5 : 1, detail ? 2 : 1);
    // 地图外框
    ctx.strokeStyle = 'rgba(52,48,44,0.5)';
    const bw = m.width * t, bh = m.height * t;
    pencil(ctx, r, ox, oy, ox + bw, oy, 1, 1); pencil(ctx, r, ox + bw, oy, ox + bw, oy + bh, 1, 1);
    pencil(ctx, r, ox + bw, oy + bh, ox, oy + bh, 1, 1); pencil(ctx, r, ox, oy + bh, ox, oy, 1, 1);
  }

  private star(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, label = ''): void {
    const r = rngOf(`star${Math.round(x)}${Math.round(y)}`);
    ctx.strokeStyle = RED; ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let k = 0; k <= 5; k++) {
      const a = -Math.PI / 2 + (k * 4 * Math.PI) / 5;
      const px = x + Math.cos(a) * size, py = y + Math.sin(a) * size;
      if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.stroke();
    // 圈两圈
    for (let p = 0; p < 2; p++) { ctx.beginPath(); ctx.ellipse(x + (r() - 0.5) * 2, y + (r() - 0.5) * 2, size * 1.9, size * 1.6, r(), 0, Math.PI * 2); ctx.stroke(); }
    if (label) this.text(ctx, label, x + size * 2.2, y - size * 1.4, RED, 14, 'left');
  }

  private dot(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.fillStyle = BLUE; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = BLUE; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke();
    this.text(ctx, '你', x + 11, y + 13, BLUE, 14, 'left');
  }

  private text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, color: string, size: number, align: CanvasTextAlign = 'center'): void {
    ctx.save();
    ctx.font = `${size}px "Zpix","SimSun","Songti SC",serif`;
    ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(236,226,198,0.85)'; ctx.strokeText(s, x, y);
    ctx.fillStyle = color; ctx.fillText(s, x, y);
    ctx.restore();
  }

  /** 走向目标时，在已去过的地图里能看到的最后一个出口 */
  private targetExit(): { edge: ExitEdge } | null {
    const i = this.info;
    if (!i.target || i.target.map === i.curMap) return null;
    const route = routeToMap(i.edges, i.curMap, i.target.map);
    if (!route) return null;
    let last: ExitEdge | null = null;
    for (const e of route) if (i.visited.has(e.from)) last = e;
    return last ? { edge: last } : null;
  }

  private drawLocal(ctx: CanvasRenderingContext2D): void {
    const i = this.info;
    const m = i.maps.get(i.curMap);
    if (!m) return;
    const pw = m.width * m.tile, ph = m.height * m.tile;
    const s = Math.min((W - 80) / pw, (H - 70) / ph);
    const ox = (W - pw * s) / 2, oy = (H - ph * s) / 2 + 6;
    this.drawWalls(ctx, m, ox, oy, s, true);
    // 出口：往外的小箭头 + 去处
    const r = rngOf(`${m.id}exits`);
    for (const e of i.edges.filter((x) => x.from === m.id)) {
      const ex = ox + e.x * s, ey = oy + e.y * s;
      const dx = e.x < pw * 0.15 ? -1 : e.x > pw * 0.85 ? 1 : 0, dy = dx ? 0 : e.y < ph / 2 ? -1 : 1;
      ctx.strokeStyle = INK;
      pencil(ctx, r, ex - dx * 10, ey - dy * 10, ex + dx * 10, ey + dy * 10, 1.3, 1);
      pencil(ctx, r, ex + dx * 10, ey + dy * 10, ex + dx * 4 - dy * 5, ey + dy * 4 - dx * 5, 1.3, 1);
      pencil(ctx, r, ex + dx * 10, ey + dy * 10, ex + dx * 4 + dy * 5, ey + dy * 4 + dx * 5, 1.3, 1);
      const label = i.visited.has(e.to) ? i.name(e.to) : '？';
      const lx = Math.min(W - 30, Math.max(30, ex + dx * 26)), ly = Math.min(H - 12, Math.max(12, ey + dy * 18 + (dy ? 0 : -12)));
      this.text(ctx, label, lx, ly, INK, 13);
    }
    // 目标
    if (i.target && i.target.map === m.id) {
      const p = findObject(m, i.target.object);
      if (p) this.star(ctx, ox + p.x * s, oy + p.y * s, 7);
    } else {
      const te = this.targetExit();
      if (te && te.edge.from === m.id) this.star(ctx, ox + te.edge.x * s, oy + te.edge.y * s, 6, `→ ${i.visited.has(i.target!.map) ? i.name(i.target!.map) : '？'}`);
    }
    this.dot(ctx, ox + i.player.x * s, oy + i.player.y * s);
  }

  private drawTown(ctx: CanvasRenderingContext2D): void {
    const i = this.info;
    const shown = [...i.layout.values()].filter((r) => i.visited.has(r.id) || r.id === i.curMap);
    if (!shown.length) return;
    const x0 = Math.min(...shown.map((r) => r.x)), y0 = Math.min(...shown.map((r) => r.y));
    const x1 = Math.max(...shown.map((r) => r.x + r.w)), y1 = Math.max(...shown.map((r) => r.y + r.h));
    const s = Math.min((W - 70) / (x1 - x0 || 1), (H - 60) / (y1 - y0 || 1), 0.9);
    const ox = (W - (x1 - x0) * s) / 2 - x0 * s, oy = (H - (y1 - y0) * s) / 2 - y0 * s + 4;
    const at = (mapId: string, px: number, py: number) => { const r = i.layout.get(mapId)!; return { x: ox + (r.x + px * r.scale) * s, y: oy + (r.y + py * r.scale) * s }; };
    // 连线（去过的两张图之间）
    const r = rngOf('town');
    ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(52,48,44,0.55)';
    for (const e of i.edges) {
      if (!i.layout.has(e.from) || !i.layout.has(e.to) || e.from > e.to) continue;
      if (!(i.visited.has(e.from) || e.from === i.curMap) || !(i.visited.has(e.to) || e.to === i.curMap)) continue;
      const back = i.edges.find((b) => b.from === e.to && b.to === e.from);
      const a = at(e.from, e.x, e.y), b = back ? at(e.to, back.x, back.y) : at(e.to, 0, 0);
      pencil(ctx, r, a.x, a.y, b.x, b.y, 1, 1);
    }
    ctx.restore();
    for (const rect of shown) {
      const m = i.maps.get(rect.id);
      if (!m) continue;
      const p = at(rect.id, 0, 0);
      this.drawWalls(ctx, m, p.x, p.y, rect.scale * s, false);
      if (rect.id === i.curMap) { ctx.fillStyle = 'rgba(30,60,160,0.07)'; ctx.fillRect(p.x, p.y, rect.w * s, rect.h * s); }
      // 室内小图的名字写在框外上方，免得挤在一起
      if (rect.scale < 1) this.text(ctx, i.name(rect.id), p.x + (rect.w * s) / 2, p.y - 8, INK, 12);
      else this.text(ctx, i.name(rect.id), p.x + (rect.w * s) / 2, p.y + (rect.h * s) / 2, INK, 15);
      // 通往没去过的地方：画个问号
      for (const e of i.edges) if (e.from === rect.id && !i.visited.has(e.to) && e.to !== i.curMap && i.layout.has(e.to)) { const q = at(rect.id, e.x, e.y); this.text(ctx, '？', q.x, q.y, 'rgba(52,48,44,0.6)', 13); }
    }
    if (i.target) {
      if (i.visited.has(i.target.map) && i.layout.has(i.target.map)) {
        const tm = i.maps.get(i.target.map);
        const p = tm && findObject(tm, i.target.object);
        if (p) { const q = at(i.target.map, p.x, p.y); this.star(ctx, q.x, q.y, 6); }
      } else {
        const te = this.targetExit();
        if (te && i.layout.has(te.edge.from)) { const q = at(te.edge.from, te.edge.x, te.edge.y); this.star(ctx, q.x, q.y, 6, '？'); }
      }
    }
    if (i.layout.has(i.curMap)) { const q = at(i.curMap, i.player.x, i.player.y); this.dot(ctx, q.x, q.y); }
  }

  update(inp: InputMap): void {
    if (inp.justDown('switch_next') || inp.justDown('switch_prev') || inp.justDown('move_left') || inp.justDown('move_right')) {
      this.mode = this.mode === 'local' ? 'town' : 'local';
      this.draw();
    }
    if (inp.justDown('map') || inp.justDown('cancel') || inp.justDown('pause')) this.stack.close(this);
  }
}
