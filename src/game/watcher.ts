// 现实层人类看守（systems §4.8）：视野扇形 + 视线，累计 0.8 s 被发现；只对 noise_target 被击中有反应。
// 第一章只用于学校 4.1 的奥蒂斯。判定豁免条件（GDD §11 #32）由宿主通过 exempt() 提供。
// 第三章（ch3_mechanics §12）：props.patrol 有路线就巡逻；type = searchlight 是固定位置、来回摆动的特殊看守。
import type { WObj, WorldMap } from './world';
import type { Pt } from '../world/pathfinding';
import { findPath } from '../world/pathfinding';
import { DATA } from '../data';
import { HALF_TILE, TILE, px } from '../core/units';
import { ch3Tuning } from './ch3/tuning';

const DIRS: Record<string, number> = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };

const RAD = Math.PI / 180;
/** "x,y;x,y" 格坐标 → 像素（格中心） */
export function parseTiles(v: unknown): Pt[] {
  return String(v ?? '').split(';').map((p) => p.split(',').map(Number)).filter((p) => p.length === 2 && p.every(Number.isFinite)).map(([x, y]) => ({ x: x * TILE + HALF_TILE, y: y * TILE + HALF_TILE }));
}
/** 探照灯三角波：t 秒时的角度（度）。period = 单程秒数 */
export function sweepAngle(from: number, to: number, period: number, t: number): number {
  const u = (t / period) % 2;
  return from + (to - from) * (u <= 1 ? u : 2 - u);
}

export interface WatchTarget { id: string; x: number; y: number }
/** 手动存档里记的看守状态（SaveData.watchers）。off_s = -1 表示永久关掉 */
export interface WatcherSave { x: number; y: number; dir: number; mode: Watcher['mode']; seq: number; turn: number; spot: number; leg: number; step: 1 | -1; pause: number; invest: number; path: Pt[]; sweep: number; off_s: number }

export class Watcher {
  enabled = true;
  readonly home: Pt;
  pos: Pt;
  dir: number;
  private seq: string[];
  private seqIdx = 0;
  private turnT = 0;
  spot = 0; // 累计被看见的秒数（0..spot_time）
  mode: 'stand' | 'investigate' | 'return' | 'patrol' | 'sweep' = 'stand';
  private path: Pt[] = [];
  private investT = 0;
  readonly fov: number;
  readonly range: number;
  // ── 巡逻（patrol）──
  readonly patrol: Pt[];
  private leg = 0; // 正走向（或停在）第几个巡逻点
  private step1: 1 | -1 = 1;
  private pauseT = 0;
  private readonly pause: number;
  private readonly speed: number;
  private readonly loop: boolean;
  // ── 探照灯（sweep）──
  readonly light: { from: number; to: number; period: number } | null = null;
  private sweepT = 0;
  /** 被干扰关掉还剩几秒；Infinity = 电闸拉掉，永久 */
  offT = 0;

  constructor(readonly o: WObj) {
    const W = DATA.tuning.watcher, X = ch3Tuning().watcher_extra, p = o.def.props;
    this.patrol = parseTiles(p.patrol);
    this.pause = Number(p.patrol_pause_s ?? X.patrol_pause_s);
    this.speed = Number(p.speed ?? X.patrol_speed);
    this.loop = p.patrol_mode !== 'pingpong';
    if (o.def.type === 'searchlight') {
      const [a, b] = String(p.sweep ?? '0,180').split(',').map(Number);
      this.light = { from: a, to: b, period: Number(p.sweep_period_s ?? X.searchlight_sweep_s) };
      this.home = parseTiles(p.pivot)[0] ?? { x: o.def.x, y: o.def.y };
      this.pos = { ...this.home };
      this.seq = [];
      this.dir = a * RAD;
      this.mode = 'sweep';
      this.fov = 2 * Number(p.half_angle_deg ?? X.searchlight_half_angle_deg) * RAD;
      this.range = Number(p.range_tiles ?? X.searchlight_range_tiles) * TILE;
      return;
    }
    this.home = { x: o.def.x, y: o.def.y };
    this.pos = { ...this.home };
    this.seq = String(o.def.props.facing_seq ?? 'down').split(',').map((s) => s.trim());
    this.dir = DIRS[this.seq[0]] ?? Math.PI / 2;
    this.fov = (Number(o.def.props.fov_deg ?? W.fov_deg) * Math.PI) / 180;
    this.range = W.range_tiles * TILE;
    if (this.patrol.length > 1) this.startPatrol();
  }

  /** 从离现在位置最近的巡逻点接着走 */
  private startPatrol(): void {
    let best = 0;
    this.patrol.forEach((q, i) => { if (Math.hypot(q.x - this.pos.x, q.y - this.pos.y) < Math.hypot(this.patrol[best].x - this.pos.x, this.patrol[best].y - this.pos.y)) best = i; });
    this.leg = best;
    this.step1 = !this.loop && best === this.patrol.length - 1 ? -1 : 1;
    this.pauseT = 0;
    this.mode = 'patrol';
  }
  private nextLeg(): number {
    const n = this.patrol.length;
    if (this.loop) return (this.leg + 1) % n;
    if (this.leg + this.step1 < 0 || this.leg + this.step1 >= n) this.step1 = this.step1 === 1 ? -1 : 1;
    return this.leg + this.step1;
  }
  private patrolStep(dt: number): void {
    const X = ch3Tuning().watcher_extra, q = this.patrol[this.leg];
    const d = Math.hypot(q.x - this.pos.x, q.y - this.pos.y), sp = px(this.speed) * dt;
    if (d > sp) {
      this.dir = Math.atan2(q.y - this.pos.y, q.x - this.pos.x);
      this.pos.x += ((q.x - this.pos.x) / d) * sp; this.pos.y += ((q.y - this.pos.y) / d) * sp;
      return;
    }
    this.pos = { ...q };
    this.pauseT += dt;
    // 出发前先转过去，给玩家看清"他要往这边走了"
    if (this.pauseT >= this.pause - X.turn_ahead_s) { const n = this.patrol[this.nextLeg()]; this.dir = Math.atan2(n.y - q.y, n.x - q.x); }
    if (this.pauseT >= this.pause) { this.leg = this.nextLeg(); this.pauseT = 0; }
  }

  /** 巡逻路线离某点最近的距离（铁桶引谁过去） */
  routeDist(p: Pt): number {
    return this.patrol.slice(1).reduce((m, b, i) => {
      const a = this.patrol[i], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
      const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
      return Math.min(m, Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y));
    }, Infinity);
  }

  /** 关灯：雷恩干扰 sec 秒后自己亮回来；电闸传 Infinity */
  turnOff(sec: number): void { this.offT = Math.max(this.offT, sec); this.spot = 0; }
  get lit(): boolean { return !!this.light && this.offT <= 0; }

  /** 弹弓打响 noise_target：走过去查看 10 s，再走回原位 */
  hear(p: Pt, world: WorldMap): void {
    if (!this.enabled || this.light) return;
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
    if (this.light) {
      this.sweepT += dt; // 灭着也照样转，亮回来时位置接得上
      this.dir = sweepAngle(this.light.from, this.light.to, this.light.period, this.sweepT) * RAD;
      if (this.offT > 0) { this.offT = Math.max(0, this.offT - dt); this.spot = 0; return null; }
    } else if (this.mode === 'patrol') this.patrolStep(dt);
    else if (this.mode === 'stand') {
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
        if (this.investT <= 0) { this.mode = 'return'; this.path = this.route(world, this.backTo()); }
      } else if (this.patrol.length > 1) this.startPatrol();
      else {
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

  /** 查看完回哪里：巡逻的回最近的巡逻点，站岗的回原位 */
  private backTo(): Pt {
    if (this.patrol.length < 2) return this.home;
    return this.patrol.reduce((b, q) => (Math.hypot(q.x - this.pos.x, q.y - this.pos.y) < Math.hypot(b.x - this.pos.x, b.y - this.pos.y) ? q : b));
  }

  /** 探照灯装在屋顶（实心格）上：视线从光束离开那栋房子的地方算起 */
  private eye(world: WorldMap, t: Pt): Pt {
    if (!this.light) return this.pos;
    const d = Math.hypot(t.x - this.pos.x, t.y - this.pos.y), n = Math.ceil(d / 4);
    for (let i = 0; i < n; i++) {
      const q = { x: this.pos.x + ((t.x - this.pos.x) * i) / n, y: this.pos.y + ((t.y - this.pos.y) * i) / n };
      if (!world.tileSolid('layer_real', Math.floor(q.x / TILE), Math.floor(q.y / TILE))) return q;
    }
    return t;
  }

  /** 朝某个角度看，最远看到多少像素（画扇形用，和 sees 的遮挡一致） */
  private sightLen(world: WorldMap, an: number): number {
    const step = 2, cx = Math.cos(an), cy = Math.sin(an);
    const T = (v: number) => Math.floor(v / TILE), x0 = T(this.pos.x), y0 = T(this.pos.y);
    let out = !this.light; // 探照灯装在屋顶上：先出了那栋房子再算
    for (let d = step; d < this.range; d += step) {
      const tx = T(this.pos.x + cx * d), ty = T(this.pos.y + cy * d);
      const solid = world.tileSolid('layer_real', tx, ty) || ((tx !== x0 || ty !== y0) && world.sightBlockerAt('layer_real', tx, ty));
      if (!solid) out = true; else if (out) return d;
    }
    return this.range;
  }
  /** 地上那片视野的轮廓。world 传 null = 不算遮挡（第一、二章照旧画整个扇形） */
  viewShape(world: WorldMap | null): Pt[] {
    const n = world ? 40 : 8, out: Pt[] = [{ ...this.pos }];
    for (let i = 0; i <= n; i++) {
      const an = this.dir - this.fov / 2 + (this.fov * i) / n, r = world ? this.sightLen(world, an) : this.range;
      out.push({ x: this.pos.x + Math.cos(an) * r, y: this.pos.y + Math.sin(an) * r });
    }
    return out;
  }

  toSave(): WatcherSave {
    return {
      x: this.pos.x, y: this.pos.y, dir: this.dir, mode: this.mode, seq: this.seqIdx, turn: this.turnT, spot: this.spot, leg: this.leg, step: this.step1, pause: this.pauseT,
      invest: this.investT, path: this.path.map((p) => ({ ...p })), sweep: this.sweepT, off_s: this.offT === Infinity ? -1 : this.offT,
    };
  }
  restore(s: WatcherSave): void {
    this.pos = { x: s.x, y: s.y }; this.dir = s.dir; this.mode = s.mode; this.seqIdx = s.seq; this.turnT = s.turn; this.spot = s.spot;
    this.leg = Math.min(s.leg, Math.max(0, this.patrol.length - 1)); this.step1 = s.step; this.pauseT = s.pause;
    this.investT = s.invest; this.path = s.path.map((p) => ({ ...p })); this.sweepT = s.sweep; this.offT = s.off_s < 0 ? Infinity : s.off_s;
  }

  sees(world: WorldMap, t: Pt): boolean {
    const dx = t.x - this.pos.x, dy = t.y - this.pos.y;
    const d = Math.hypot(dx, dy);
    if (d > this.range) return false;
    let diff = Math.atan2(dy, dx) - this.dir;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (Math.abs(diff) > this.fov / 2) return false;
    return world.lineClear('layer_real', this.eye(world, t), t);
  }

  /** 正在沿路径走（动画用；到点后四处张望时算停下） */
  get moving(): boolean { return this.enabled && (this.mode === 'patrol' ? this.pauseT === 0 : this.mode !== 'stand' && this.path.length > 0); }

  reset(): void {
    this.pos = { ...this.home }; this.mode = 'stand'; this.path = []; this.spot = 0; this.seqIdx = 0; this.turnT = 0;
    this.dir = DIRS[this.seq[0]] ?? this.dir;
    if (this.light) { this.mode = 'sweep'; this.sweepT = 0; this.offT = this.offT === Infinity ? Infinity : 0; }
    else if (this.patrol.length > 1) this.startPatrol();
  }
}
