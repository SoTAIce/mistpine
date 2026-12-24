// 叠影 AI 状态机（systems §4.3，data_schema §9）。纯逻辑：寻路、安全区判定由 env 注入。
import type { MonsterDef } from '../types/data';
import type { Pt } from '../world/pathfinding';
import { TILE } from '../core/units';

export type AIState = 'PATROL' | 'ALERT' | 'CHASE' | 'EDGE_WAIT' | 'SEARCH' | 'STUNNED' | 'RETREAT' | 'SCRIPTED_CHASE';

export interface BrainEnv {
  /** 像素坐标寻路，返回途经点（不含起点），安全区视为不可通行；找不到返回 null */
  findPath(from: Pt, to: Pt): Pt[] | null;
  isSafe(x: number, y: number): boolean;
  /** 安全区外、离 p 最近的可通行点（p 在安全区内时用） */
  nearestOutsideSafe(p: Pt): Pt | null;
  randomNear(p: Pt, radius: number): Pt | null;
  rng(): number;
}

export interface BrainInputs {
  /** 当前被手电照到的方式 */
  beam: 'none' | 'normal' | 'focus';
  /** 本帧脚下有灯突然亮起 */
  lamp_on_feet: boolean;
  /** 当前操控角色位置（退避方向、强制追逐目标） */
  player: Pt;
  speed_mul: number;
}

export class AfterimageBrain {
  state: AIState = 'PATROL';
  x: number;
  y: number;
  target: Pt | null = null;
  targetIsLure = false;
  path: Pt[] = [];
  /** 状态内计时（秒） */
  t = 0;
  /** ALERT 对焦剩余时间 */
  focus = 0;
  /** 到达目标后的静默计时 */
  quiet = 0;
  stunAccum = 0;
  sinceRetreat = Infinity;
  patrolIdx = 0;
  patrolPause = 0;
  searchLeft = 0;
  scriptedSpeed = 72;
  /** 本次僵直的时长（玛琳推开 2 s）；null = 用 def.timers.stun */
  stunTime: number | null = null;
  /** 最近一次听到声音的方向（UI 显示"）））"） */
  heardAt: Pt | null = null;
  heardTimer = 0;
  facing = 1;
  private repathTimer = 0;
  private resumeScripted = false;
  /** 剧本追逐中被声音引开（第 5 段 E2：菲利克斯打桥头的铃）：先去那里，到时再接着追 */
  scriptedLure: { pos: Pt; t: number } | null = null;

  constructor(readonly id: string, readonly def: MonsterDef, start: Pt, public patrol: Pt[], startState: AIState = 'PATROL') {
    this.x = start.x;
    this.y = start.y;
    this.state = startState;
    if (patrol.length) this.patrolIdx = this.nearestPatrolIdx();
  }

  // ───────── 感知 ─────────
  /** 声波圆环扩张到叠影位置时调用 */
  hear(pos: Pt, lure = false, env?: BrainEnv): void {
    this.heardAt = { ...pos };
    this.heardTimer = 1.2;
    switch (this.state) {
      case 'PATROL':
        this.enterAlert(pos, lure);
        break;
      case 'ALERT':
        this.enter('CHASE');
        this.setTarget(pos, lure);
        break;
      case 'CHASE':
        this.setTarget(pos, lure);
        this.quiet = 0;
        break;
      case 'SEARCH':
        this.enter('CHASE');
        this.setTarget(pos, lure);
        break;
      case 'EDGE_WAIT':
        if (!env || !env.isSafe(pos.x, pos.y) || lure) { this.enter('CHASE'); this.setTarget(pos, lure); }
        break;
      default:
        break; // STUNNED / RETREAT / SCRIPTED_CHASE 不响应
    }
  }

  /** 剧本：听见有人应声，转头盯着 sec 秒（之后由宿主决定追不追） */
  focusOn(pos: Pt, sec: number): void {
    this.enter('ALERT');
    this.focus = sec;
    this.setTarget(pos, false);
  }
  /** 剧本追逐到此为止：从最近的节点接着巡逻 */
  endScripted(): void {
    if (this.state !== 'SCRIPTED_CHASE') return;
    this.patrolIdx = this.nearestPatrolIdx();
    this.enter('PATROL');
  }

  startScriptedChase(speed: number): void {
    this.scriptedSpeed = speed;
    this.enter('SCRIPTED_CHASE');
  }

  // ───────── 主循环 ─────────
  update(dt: number, inp: BrainInputs, env: BrainEnv): void {
    const T = this.def.timers;
    this.heardTimer = Math.max(0, this.heardTimer - dt);
    this.sinceRetreat += dt;
    this.t += dt;

    // 光的反应（任何状态）
    if (this.def.light.lamp_on_feet_retreat && inp.lamp_on_feet && this.state !== 'RETREAT') {
      this.enter('RETREAT');
    }
    if (inp.beam === 'focus' && this.state !== 'STUNNED' && this.state !== 'RETREAT') {
      this.stunAccum += dt;
      if (this.stunAccum >= this.def.light.focus_stun_time) {
        this.resumeScripted = this.state === 'SCRIPTED_CHASE';
        this.enter('STUNNED');
      }
    } else this.stunAccum = Math.max(0, this.stunAccum - dt);

    const S = this.def.speed;
    let speed = 0;
    switch (this.state) {
      case 'PATROL': {
        speed = S.patrol;
        if (!this.patrol.length) break;
        if (this.patrolPause > 0) { this.patrolPause -= dt; speed = 0; break; }
        const node = this.patrol[this.patrolIdx];
        if (this.moveToward(node, speed * inp.speed_mul, dt, env)) {
          this.patrolPause = T.patrol_node_pause;
          this.patrolIdx = (this.patrolIdx + 1) % this.patrol.length;
          this.path = [];
        }
        break;
      }
      case 'ALERT': {
        if (this.focus > 0) { this.focus -= dt; break; }
        speed = S.alert;
        if (!this.target) { this.enter('SEARCH'); break; }
        if (this.moveToward(this.target, speed * inp.speed_mul, dt, env)) {
          if (this.targetIsLure) { this.enter('EDGE_WAIT'); break; }
          this.quiet += dt;
          if (this.quiet >= T.alert_linger) this.enter('SEARCH');
        }
        break;
      }
      case 'CHASE': {
        speed = S.chase;
        if (!this.target) { this.enter('SEARCH'); break; }
        if (this.moveToward(this.target, speed * inp.speed_mul, dt, env)) {
          if (this.targetIsLure || this.targetWasSafe) { this.enter('EDGE_WAIT'); break; }
          this.quiet += dt;
          if (this.quiet >= T.chase_arrive_wait) this.enter('SEARCH');
        }
        break;
      }
      case 'EDGE_WAIT': {
        speed = S.edge_wait;
        if (this.t >= (this.targetIsLure ? this.def.light.flicker_linger : T.edge_wait)) { this.enter('SEARCH'); break; }
        if (!this.targetIsLure) {
          if (!this.target || this.moveToward(this.target, speed * inp.speed_mul, dt, env)) {
            const p = env.randomNear({ x: this.x, y: this.y }, TILE);
            this.target = p && !env.isSafe(p.x, p.y) ? p : null;
            this.path = [];
          }
        }
        break;
      }
      case 'SEARCH': {
        speed = S.search;
        if (this.t >= T.search) { this.patrolIdx = this.nearestPatrolIdx(); this.enter('PATROL'); break; }
        if (!this.target || this.moveToward(this.target, speed * inp.speed_mul, dt, env)) {
          if (this.searchLeft-- > 0) {
            this.target = env.randomNear({ x: this.x, y: this.y }, T.search_radius_tiles * TILE);
            this.path = [];
          } else this.target = null;
        }
        break;
      }
      case 'STUNNED': {
        if (this.t >= (this.stunTime ?? T.stun)) {
          this.stunTime = null;
          if (this.resumeScripted) { this.resumeScripted = false; this.enter('SCRIPTED_CHASE'); }
          else this.enter('RETREAT');
        }
        break;
      }
      case 'RETREAT': {
        speed = S.retreat;
        if (this.t >= T.retreat) { this.sinceRetreat = 0; this.patrolIdx = this.nearestPatrolIdx(); this.enter('PATROL'); break; }
        if (!this.target) this.pickRetreatTarget(inp.player);
        if (this.target) this.moveToward(this.target, speed * inp.speed_mul, dt, env);
        break;
      }
      case 'SCRIPTED_CHASE': {
        const lure = this.scriptedLure;
        if (lure) {
          lure.t -= dt;
          if (lure.t <= 0) { this.scriptedLure = null; this.path = []; }
          else { this.moveToward(lure.pos, this.scriptedSpeed * inp.speed_mul, dt, env, true); break; }
        }
        this.repathTimer -= dt;
        if (this.repathTimer <= 0) { this.path = []; this.repathTimer = 0.3; }
        this.moveToward(inp.player, this.scriptedSpeed * inp.speed_mul, dt, env, true);
        break;
      }
    }
    void speed;
  }

  private targetWasSafe = false;

  private enterAlert(pos: Pt, lure: boolean): void {
    this.enter('ALERT');
    this.focus = this.sinceRetreat < this.def.timers.alert_focus_after_retreat_window
      ? this.def.timers.alert_focus_after_retreat : this.def.timers.alert_focus;
    this.setTarget(pos, lure);
  }

  private setTarget(pos: Pt, lure: boolean): void {
    this.target = { ...pos };
    this.targetIsLure = lure;
    this.targetWasSafe = false;
    this.quiet = 0;
    this.path = [];
  }

  enter(s: AIState): void {
    this.state = s;
    this.t = 0;
    this.quiet = 0;
    this.path = [];
    if (s === 'SEARCH') { this.searchLeft = this.def.timers.search_points; this.target = null; }
    if (s === 'STUNNED') this.stunAccum = 0;
    if (s === 'RETREAT') this.target = null; // 在下一帧由 pickRetreatTarget 设定
    if (s === 'PATROL' || s === 'SCRIPTED_CHASE') { this.target = null; this.targetIsLure = false; }
    if (s === 'EDGE_WAIT' && !this.targetIsLure) this.target = null;
  }

  /** 玛琳推开（ch2 §2.2）：击退 + 僵直；剧本追逐僵直后继续追，普通追逐进 RETREAT */
  shove(dx: number, dy: number, stun: number): void {
    this.x += dx; this.y += dy;
    this.path = [];
    this.resumeScripted = this.state === 'SCRIPTED_CHASE';
    this.enter('STUNNED');
    this.stunTime = stun;
  }

  /**
   * 剧本定身 sec 秒（第 5 段交给雷恩点灯）：追击中的 → 僵直；已经被推开、僵直完要接着追的 → 僵直延长到至少 sec。
   * 12-16 实机测试 P-16：以前只定 SCRIPTED_CHASE 的，刚被玛琳推开的那只（STUNNED）不算，僵直一结束就在读条中抓到雷恩。
   */
  freezeScripted(sec: number): boolean {
    if (this.state === 'SCRIPTED_CHASE') { this.shove(0, 0, sec); return true; }
    if (this.state === 'STUNNED' && this.resumeScripted) { this.stunTime = Math.max(this.stunTime ?? 0, this.t + sec); return true; } // 僵直按进状态后的 t 计
    return false;
  }

  /** 剧本追逐中引开 sec 秒（不在剧本追逐里不生效，返回 false） */
  lureScripted(pos: Pt, sec: number): boolean {
    if (this.state !== 'SCRIPTED_CHASE' && !(this.state === 'STUNNED' && this.resumeScripted)) return false;
    this.scriptedLure = { pos: { ...pos }, t: sec };
    this.path = [];
    this.heardAt = { ...pos };
    this.heardTimer = 1.2;
    return true;
  }

  /** 剧本引开 / 站位提前结束，接着追玩家 */
  endScriptedLure(): void { this.scriptedLure = null; this.path = []; }

  /** 剧本摆位（第 5 段 E1）：瞬移到 p，状态不变 */
  teleport(p: Pt): void {
    this.x = p.x; this.y = p.y;
    this.path = [];
  }

  /** 退避：去离玩家最远的巡逻节点（宿主在 enter RETREAT 后调用） */
  pickRetreatTarget(player: Pt): void {
    if (this.state !== 'RETREAT' || this.target || !this.patrol.length) return;
    let best = this.patrol[0], bd = -1;
    for (const p of this.patrol) {
      const d = Math.hypot(p.x - player.x, p.y - player.y);
      if (d > bd) { bd = d; best = p; }
    }
    this.target = { ...best };
  }

  private nearestPatrolIdx(): number {
    let bi = 0, bd = Infinity;
    this.patrol.forEach((p, i) => {
      const d = Math.hypot(p.x - this.x, p.y - this.y);
      if (d < bd) { bd = d; bi = i; }
    });
    return bi;
  }

  /** 沿寻路路径走向 goal，到达返回 true。direct=true 时寻路失败也直线逼近。 */
  private moveToward(goal: Pt, speed: number, dt: number, env: BrainEnv, direct = false): boolean {
    const dist = Math.hypot(goal.x - this.x, goal.y - this.y);
    if (dist < 2) return true;
    if (!this.path.length) {
      let g = goal;
      if (this.def.light.avoid_safe_zones && env.isSafe(goal.x, goal.y)) {
        const o = env.nearestOutsideSafe(goal);
        if (!o) return true;
        g = o;
        if (this.state === 'CHASE') this.targetWasSafe = true;
        if (this.target && (this.state === 'CHASE' || this.state === 'ALERT')) this.target = o;
        if (Math.hypot(g.x - this.x, g.y - this.y) < 2) return true;
      }
      const p = env.findPath({ x: this.x, y: this.y }, g);
      if (!p || !p.length) {
        if (!direct) return true; // 去不了就当作到了（进入下一状态）
        this.path = [g];
      } else {
        this.path = p;
        this.path[this.path.length - 1] = { ...g };
      }
    }
    let move = speed * dt;
    while (move > 0 && this.path.length) {
      const n = this.path[0];
      const dx = n.x - this.x, dy = n.y - this.y;
      const d = Math.hypot(dx, dy);
      if (d <= move) {
        this.x = n.x; this.y = n.y; move -= d; this.path.shift();
      } else {
        this.x += (dx / d) * move; this.y += (dy / d) * move;
        if (Math.abs(dx) > 0.5) this.facing = dx > 0 ? 1 : -1;
        move = 0;
      }
    }
    return this.path.length === 0 && Math.hypot(goal.x - this.x, goal.y - this.y) < 4 || (this.path.length === 0 && this.targetWasSafe);
  }

  /** 存档/快照 */
  snapshot(): Record<string, unknown> {
    return { x: this.x, y: this.y, state: this.state, patrolIdx: this.patrolIdx };
  }
  restore(s: Record<string, unknown>): void {
    this.x = Number(s.x); this.y = Number(s.y);
    this.state = (s.state as AIState) ?? 'PATROL';
    if (this.state === 'SCRIPTED_CHASE' || this.state === 'STUNNED') this.state = 'PATROL';
    this.patrolIdx = Number(s.patrolIdx) || 0;
    this.path = []; this.target = null; this.t = 0; this.patrolPause = 0; this.stunAccum = 0;
    this.scriptedLure = null;
  }
}
