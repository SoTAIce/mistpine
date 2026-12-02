// 地图指引（GDD §11 #46）：出入口连通图、跨图寻路、目标定位、小镇总览布局、屏幕边缘箭头。纯逻辑，可单测。
import type { ParsedMap } from './tiled';

export interface ExitEdge {
  /** 出口触发区 ID */
  id: string;
  from: string;
  to: string;
  /** 出口中心（px，所在地图坐标） */
  x: number;
  y: number;
  /** 需要的 flag（没有就是 undefined） */
  requires?: string;
}

export function exitEdges(maps: ParsedMap[]): ExitEdge[] {
  const out: ExitEdge[] = [];
  for (const m of maps) {
    for (const t of [...m.triggers, ...m.objects]) {
      if (t.type !== 'exit' || !t.props.to_map) continue;
      out.push({ id: t.id, from: m.id, to: String(t.props.to_map), x: t.x, y: t.y, requires: t.props.requires_flag ? String(t.props.requires_flag) : undefined });
    }
  }
  return out;
}

/** 广度优先：从 from 地图到 to 地图经过的出口序列；到不了返回 null，同一张图返回 [] */
export function routeToMap(edges: ExitEdge[], from: string, to: string, usable: (e: ExitEdge) => boolean = () => true): ExitEdge[] | null {
  if (from === to) return [];
  const prev = new Map<string, ExitEdge>();
  const seen = new Set([from]);
  const q = [from];
  while (q.length) {
    const cur = q.shift()!;
    for (const e of edges) {
      if (e.from !== cur || seen.has(e.to) || !usable(e)) continue;
      seen.add(e.to);
      prev.set(e.to, e);
      if (e.to === to) {
        const path: ExitEdge[] = [];
        for (let n = to; n !== from; n = prev.get(n)!.from) path.unshift(prev.get(n)!);
        return path;
      }
      q.push(e.to);
    }
  }
  return null;
}

/** 目标在别的地图上时该走的出口：先只走能走的出口（flag 满足），走不通再忽略 flag */
export function nextExitToward(edges: ExitEdge[], from: string, to: string, hasFlag: (f: string) => boolean = () => true): ExitEdge | null {
  const r = routeToMap(edges, from, to, (e) => !e.requires || hasFlag(e.requires)) ?? routeToMap(edges, from, to);
  return r && r.length ? r[0] : null;
}

/** 物件（或触发区）在地图里的位置 */
export function findObject(m: ParsedMap, id: string): { x: number; y: number; layer: string } | null {
  const o = m.objects.find((x) => x.id === id) ?? m.triggers.find((x) => x.id === id);
  return o ? { x: o.x, y: o.y, layer: o.layer } : null;
}

// ───────────────────────── 小镇总览布局 ─────────────────────────
export interface MapRect { id: string; x: number; y: number; w: number; h: number; scale: number }

type Side = 'left' | 'right' | 'top' | 'bottom';
function nearestSide(m: { w: number; h: number }, x: number, y: number): Side {
  const d: [Side, number][] = [['left', x], ['right', m.w - x], ['top', y], ['bottom', m.h - y]];
  return d.sort((a, b) => a[1] - b[1])[0][0];
}
const DIR: Record<Side, [number, number]> = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] };

/**
 * 以 root 为中心，沿出入口把相连的地图摆开：子地图贴在父地图出口那一侧，子地图的回程出口对准父地图的出口。
 * 小地图（室内，面积小于 small_tiles 格）缩小一半。重叠时沿出口方向往外推。坐标单位 = 像素（地图坐标）。
 */
export function layoutOverview(maps: ParsedMap[], edges: ExitEdge[], root: string, opts: { gap?: number; small_tiles?: number } = {}): Map<string, MapRect> {
  const byId = new Map(maps.map((m) => [m.id, m]));
  // 间距按格子大小换算（16 像素格时是 24 / 16 / 4 像素）
  const u = (byId.get(root)?.tile ?? 16) / 16;
  const gap = opts.gap ?? 24 * u, small = opts.small_tiles ?? 400;
  const size = (m: ParsedMap) => ({ w: m.width * m.tile, h: m.height * m.tile });
  const out = new Map<string, MapRect>();
  const r0 = byId.get(root);
  if (!r0) return out;
  out.set(root, { id: root, x: 0, y: 0, ...size(r0), scale: 1 });
  const overlaps = (a: MapRect) => [...out.values()].some((b) => a.x < b.x + b.w + 4 * u && b.x < a.x + a.w + 4 * u && a.y < b.y + b.h + 4 * u && b.y < a.y + a.h + 4 * u);
  const q = [root];
  while (q.length) {
    const pid = q.shift()!;
    const p = out.get(pid)!, pm = byId.get(pid)!;
    for (const e of edges) {
      if (e.from !== pid || out.has(e.to)) continue;
      const cm = byId.get(e.to);
      if (!cm) continue;
      const side = nearestSide(size(pm), e.x, e.y);
      const [dx, dy] = DIR[side];
      const cs = cm.width * cm.height < small ? 0.5 : 1;
      const cw = size(cm).w * cs, ch = size(cm).h * cs;
      // 父出口在总览里的位置
      const px = p.x + e.x * p.scale, py = p.y + e.y * p.scale;
      // 子地图的回程出口（没有就用对边中点）
      const back = edges.find((b) => b.from === e.to && b.to === pid);
      const bx = (back ? back.x : side === 'left' ? cm.width * cm.tile : side === 'right' ? 0 : (cm.width * cm.tile) / 2) * cs;
      const by = (back ? back.y : side === 'top' ? cm.height * cm.tile : side === 'bottom' ? 0 : (cm.height * cm.tile) / 2) * cs;
      const r: MapRect = { id: e.to, x: px - bx, y: py - by, w: cw, h: ch, scale: cs };
      // 贴到出口那一侧之外
      if (dx < 0) r.x = p.x - gap - cw; if (dx > 0) r.x = p.x + p.w + gap;
      if (dy < 0) r.y = p.y - gap - ch; if (dy > 0) r.y = p.y + p.h + gap;
      for (let i = 0; i < 200 && overlaps(r); i++) { r.x += dx * 16 * u; r.y += dy * 16 * u; }
      out.set(e.to, r);
      q.push(e.to);
    }
  }
  return out;
}

// ───────────────────────── 屏幕边缘箭头 ─────────────────────────
export interface ArrowPlace { x: number; y: number; angle: number; onScreen: boolean }

/**
 * 目标箭头放在哪：目标在屏幕内（留 margin）时放在目标头顶；否则贴屏幕边缘，指向目标。
 * view = 相机可见区域（世界坐标），返回屏幕坐标。
 */
export function arrowPlacement(view: { x: number; y: number; w: number; h: number }, from: { x: number; y: number }, to: { x: number; y: number }, margin = 10): ArrowPlace {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const sx = to.x - view.x, sy = to.y - view.y;
  if (sx >= margin && sx <= view.w - margin && sy >= margin && sy <= view.h - margin) return { x: sx, y: sy, angle, onScreen: true };
  // 从玩家在屏幕上的位置沿方向射到内框边缘
  const ox = Math.min(Math.max(from.x - view.x, margin), view.w - margin), oy = Math.min(Math.max(from.y - view.y, margin), view.h - margin);
  const c = Math.cos(angle), s = Math.sin(angle);
  let t = Infinity;
  if (c > 1e-6) t = Math.min(t, (view.w - margin - ox) / c);
  if (c < -1e-6) t = Math.min(t, (margin - ox) / c);
  if (s > 1e-6) t = Math.min(t, (view.h - margin - oy) / s);
  if (s < -1e-6) t = Math.min(t, (margin - oy) / s);
  if (!isFinite(t)) t = 0;
  return { x: ox + c * t, y: oy + s * t, angle, onScreen: false };
}
