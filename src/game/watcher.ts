// 现实层人类看守（systems §4.8）：视野扇形 + 视线，累计 0.8 s 被发现；只对 noise_target 被击中有反应。
// 第一章只用于学校 4.1 的奥蒂斯。判定豁免条件（GDD §11 #32）由宿主通过 exempt() 提供。
import type { WObj, WorldMap } from './world';
import type { Pt } from '../world/pathfinding';
import { findPath } from '../world/pathfinding';
import { DATA } from '../data';
import { HALF_TILE, TILE, px } from '../core/units';

const DIRS: Record<string, number> = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };

export interface WatchTarget { id: string; x: number; y: number }

export class Watcher {
  enabled = true;
  readonly home: Pt;
  pos: Pt;
  dir: number;
  private seq: string[];
  private seqIdx = 0;
  private turnT = 0;
  spot = 0; // 累计被看见的秒数（0..spot_time）
  mode: 'stand' | 'investigate' | 'return' = 'stand';
  private path: Pt[] = [];
  private investT = 0;
  readonly fov: number;
  readonly range: number;

  constructor(readonly o: WObj) {
    const W = DATA.tuning.watcher;
    this.home = { x: o.def.x, y: o.def.y };
    this.pos = { ...this.home };
    this.seq = String(o.def.props.facing_seq ?? 'down').split(',').map((s) => s.trim());
    this.dir = DIRS[this.seq[0]] ?? Math.PI / 2;
    this.fov = (Number(o.def.props.fov_deg ?? W.fov_deg) * Math.PI) / 180;
    this.range = W.range_tiles * TILE;
  }

  /** 弹弓打响 noise_target：走过去查看 10 s，再走回原位 */
  hear(p: Pt, world: WorldMap): void {
    if (!this.enabled) return;
    this.mode = 'investigate';
    this.investT = DATA.tuning.watcher.investigate_time;
    this.path = this.route(world, p);
  }

  private route(world: WorldMap, to: Pt): Pt[] {
    const T = (q: Pt) => ({ x: Math.floor(q.x / TILE), y: Math.floor(q.y / TILE) });
    const self = this.o.def.id;
    const pass = (x: number, y: number) => !world.tileSolid('layer_real', x, y) && !world.objectSolidExcept('layer_real', x, y, self);
    // 声源常在墙上/柜子上：找它旁边 2 格内能站的格
    const goal = T(to);
    let g = goal;
    outer: for (let r = 0; r <= 2; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (pass(goal.x + dx, goal.y + dy)) { g = { x: goal.x + dx, y: goal.y + dy }; break outer; }
    }
    const p = findPath(world.w, world.h, pass, T(this.pos), g);
    return (p ?? []).map((q) => ({ x: q.x * TILE + HALF_TILE, y: q.y * TILE + HALF_TILE }));
  }

  /** 返回本帧是否"刚刚发现"了某人 */
  update(dt: number, world: WorldMap, targets: WatchTarget[], exempt: (t: WatchTarget) => boolean): WatchTarget | null {
    if (!this.enabled) { this.spot = 0; return null; }
    const W = DATA.tuning.watcher;
    if (this.mode === 'stand') {
      this.turnT += dt;
      if (this.turnT >= W.turn_interval) { this.turnT = 0; this.seqIdx = (this.seqIdx + 1) % this.seq.length; this.dir = DIRS[this.seq[this.seqIdx]] ?? this.dir; }
    } else {
      const sp = px(48) * dt;
      const n = this.path[0];
      if (n) {
        const d = Math.hypot(n.x - this.pos.x, n.y - this.pos.y);
        this.dir = Math.atan2(n.y - this.pos.y, n.x - this.pos.x);
        if (d <= sp) { this.pos = { ...n }; this.path.shift(); } else { this.pos.x += ((n.x - this.pos.x) / d) * sp; this.pos.y += ((n.y - this.pos.y) / d) * sp; }
      } else if (this.mode === 'investigate') {
        this.investT -= dt;
        this.turnT += dt;
        if (this.turnT > 1.5) { this.turnT = 0; this.dir += Math.PI / 2; } // 四处张望
        if (this.investT <= 0) { this.mode = 'return'; this.path = this.route(world, this.home); }
      } else {
        this.mode = 'stand'; this.pos = { ...this.home }; this.seqIdx = 0; this.dir = DIRS[this.seq[0]] ?? this.dir; this.turnT = 0;
      }
    }
    // 视野
    let seen: WatchTarget | null = null;
    for (const t of targets) {
      if (exempt(t)) continue;
      if (this.sees(world, t)) { seen = t; break; }
    }
    if (seen) {
      this.spot += dt;
      if (this.spot >= W.spot_time) { this.spot = 0; return seen; }
    } else this.spot = Math.max(0, this.spot - dt);
    return null;
  }

  sees(world: WorldMap, t: Pt): boolean {
    const dx = t.x - this.pos.x, dy = t.y - this.pos.y;
    const d = Math.hypot(dx, dy);
    if (d > this.range) return false;
    let diff = Math.atan2(dy, dx) - this.dir;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (Math.abs(diff) > this.fov / 2) return false;
    return world.lineClear('layer_real', this.pos, t);
  }

  /** 正在沿路径走（动画用；到点后四处张望时算停下） */
  get moving(): boolean { return this.enabled && this.mode !== 'stand' && this.path.length > 0; }

  reset(): void {
    this.pos = { ...this.home }; this.mode = 'stand'; this.path = []; this.spot = 0; this.seqIdx = 0; this.turnT = 0;
    this.dir = DIRS[this.seq[0]] ?? this.dir;
  }
}
