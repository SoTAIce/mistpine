// 第三章【座位反射】的两种场合（ch3_mechanics §8.3、§8.4）：隧道岔口的罗盘、池厅西奥握手。
// 被拉期间：看守不看（director.watcherEnabled）、互动键只用来牵手；按住时牵手的人会自动跟着她走，一根手指就够。
import type Phaser from 'phaser';
import type { GameScene } from './GameScene';
import { TILE, px } from '../core/units';
import { compassSeat, SeatPull, type Vec } from '../game/ch3/seat';
import { ch3Tuning } from '../game/ch3/tuning';
import { CH3_TEXT as X, dlgText } from '../story/ch3_text';

export interface ForkState { id: string; goal: Vec; call: Vec; repeatS: number; calls: number; t: number; pull: SeatPull | null; radio: string }

export class Ch3Compass {
  fork: ForkState | null = null;
  private pool: { pull: SeatPull; done: (held: boolean) => void } | null = null;
  private rejoinT = 0;
  constructor(private s: GameScene) {}
  private get T() { return ch3Tuning().seat; }
  private get wren() { return this.s.memberById('char_wren'); }
  private get pull(): SeatPull | null { return this.pool?.pull ?? this.fork?.pull ?? null; }
  get busy(): boolean { return !!this.pull?.busy; }
  /** 岔口可以换人来牵；池厅只能是西奥 */
  get canSwitch(): boolean { return !this.pool; }
  reset(): void { this.fork = null; this.pool = null; this.rejoinT = 0; }

  startFork(f: Omit<ForkState, 'calls' | 't' | 'pull'>): void { this.fork = { ...f, calls: 0, t: 0, pull: null }; this.call(); }
  private call(): void {
    const f = this.fork!, w = this.wren!, s = this.s;
    f.calls++; f.t = 0;
    if (s.active === w) { // 她被拉走时玩家管不了她：换到离得最近的人
      const m = s.members.filter((x) => x !== w && x.layer === w.layer && !x.hidden).sort((p, q) => Math.hypot(p.x - w.x, p.y - w.y) - Math.hypot(q.x - w.x, q.y - w.y))[0];
      if (m) s.forceActive(m.id);
    }
    if (w !== s.active) w.mode = 'wait';
    f.pull = compassSeat(this.T, f.goal, TILE);
    f.pull.start();
    s.hud.subtitle(f.calls > 1 ? dlgText('dlg_ch3_pa_repeat') : X.seat_cue_pa, 2.5);
  }
  /** 池厅：4 秒走到主座前，西奥按住就牵住。返回有没有牵住 */
  poolHold(goal: Vec, walkS = 4): Promise<boolean> {
    const w = this.wren;
    if (!w) return Promise.resolve(false);
    return new Promise((resolve) => {
      const pull = new SeatPull({ preCue: this.T.pre_cue_s, speed: Math.hypot(goal.x - w.x, goal.y - w.y) / walkS, holdS: this.T.hold_s, maxPx: Infinity, goal });
      pull.start();
      this.pool = { pull, done: (held) => { this.pool = null; resolve(held); } };
    });
  }

  private near(): boolean {
    const w = this.wren, a = this.s.active;
    return !!w && a !== w && a.layer === w.layer && !a.hidden && Math.hypot(a.x - w.x, a.y - w.y) <= this.T.hold_range_tiles * TILE + 1;
  }
  get prompt(): string | null {
    if (!this.busy) return null;
    return this.near() ? '按住 <b>E</b> 牵住她的手' : '走到雷恩身边';
  }

  update(dt: number, holding: boolean): void {
    const s = this.s, w = this.wren, f = this.fork, p = this.pull;
    if (!w) return;
    if (this.rejoinT > 0 && !this.busy && (this.rejoinT -= dt) <= 0 && w !== s.active && w.mode === 'wait' && !w.hidden) w.mode = 'follow';
    if (p?.busy) {
      // 前奏的 2 秒里她先走到喇叭底下（岔口才有）
      if (f && p === f.pull && p.phase === 'pre_cue') this.walk(w, f.call, this.T.pull_speed * 2 * dt);
      const hold = holding && this.near(), x0 = w.x, y0 = w.y;
      const ev = p.step(dt, w, hold);
      w.moving = p.phase === 'pulled' && (w.x !== x0 || w.y !== y0);
      if (w.moving) w.setFacingFromVec(w.x - x0, w.y - y0);
      if (hold && Math.hypot(s.active.x - w.x, s.active.y - w.y) > 1.1 * TILE) this.walk(s.active, w, this.T.pull_speed * 1.2 * dt);
      if (ev === 'pull_start') s.hud.toast(X.seat_pull_walk);
      if (ev !== 'held' && ev !== 'arrived') return;
      w.moving = false;
      if (this.pool) { this.pool.done(ev === 'held'); return; }
      s.hud.subtitle(ev === 'held' ? `${dlgText(`dlg_ch3_compass_hold_${s.active.id.slice(5)}`)} ${dlgText('dlg_ch3_pa_hold')}` : dlgText('dlg_ch3_pa_arrived'), 5);
      f!.pull = null; f!.t = 0;
      this.rejoinT = 4; // 站一会儿让人看清她停在哪边，再跟上
      return;
    }
    if (!f) return;
    f.t += dt;
    if (f.calls >= 3) { if (f.t >= 5) { this.s.radio(f.radio); this.fork = null; } return; }
    if (f.t < f.repeatS) return;
    const atCall = w.layer === 'layer_real' && s.active.layer === 'layer_real' && !w.hidden && !s.active.hidden && Math.hypot(w.x - f.call.x, w.y - f.call.y) <= 3 * TILE && s.members.some((m) => m !== w && m.layer === w.layer);
    if (atCall) this.call();
  }
  private walk(m: { x: number; y: number; layer: 'layer_real' | 'layer_dark' }, to: Vec, step: number): void {
    const dx = to.x - m.x, dy = to.y - m.y, d = Math.hypot(dx, dy);
    if (d < 1) return;
    const k = Math.min(step, d) / d, nx = m.x + dx * k, ny = m.y + dy * k;
    if (!this.s.world!.boxBlocked(m.layer, nx, ny)) { m.x = nx; m.y = ny; }
  }

  render(g: Phaser.GameObjects.Graphics): void {
    const p = this.pull, w = this.wren;
    if (!p || !w || p.phase !== 'pulled') return;
    const y = w.y - px(40);
    g.lineStyle(2, 0xffffff, 0.35).strokeCircle(w.x, y, px(6));
    if (p.progress > 0) g.lineStyle(3, 0xffd84a, 1).beginPath().arc(w.x, y, px(6), -Math.PI / 2, -Math.PI / 2 + p.progress * Math.PI * 2).strokePath();
  }
}
