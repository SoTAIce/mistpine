// 第三章场景机关的运行时：东门软时钟、座位反射练习、四个小面板。规则在 game/ch3/*.ts，这里接到场景。
import type Phaser from 'phaser';
import type { GameScene } from './GameScene';
import { TILE, px } from '../core/units';
import { SoftClock } from '../game/ch3/soft_clock';
import { practiceSeat, type SeatPull } from '../game/ch3/seat';
import { ch3Tuning } from '../game/ch3/tuning';
import type { SymbolCard } from '../game/ch3/prologue';
import { BreathModal, DarkroomModal, LockModal, SymbolPickModal } from '../ui/ch3_modals';
import { CH3_TEXT as X } from '../story/ch3_text';

export const GATE_MAP = 'map_northridge_outskirts';
/** 随检查点回滚的变量（其余 vars 被抓后保留） */
export const CLOCK_USED_VAR = 'var_ch3_gate_used';
export const CLOCK_LEFT_VAR = 'var_ch3_gate_seconds_left';
export const CLOCK_CAUGHT_VAR = 'var_ch3_gate_caught';
export const SEAT_ID = 'chair_backroom_seat';

export class Ch3Live {
  clock: SoftClock | null = null;
  seat: { pull: SeatPull; from: { x: number; y: number }; tryNo: number; done: (tries: number, held: boolean) => void; miss: () => Promise<void>; waiting: boolean } | null = null;
  constructor(private s: GameScene) {}
  private get st() { return this.s.state; }
  private get T() { return ch3Tuning(); }

  onMapLoad(): void {
    this.seat = null;
    this.clock = null;
    const f = (x: string) => this.st.hasFlag(x);
    if (this.s.world?.id === GATE_MAP && f('flag_ch3_gate_open_card') && !f('flag_ch3_gate_entered')) this.makeClock();
  }

  // ── 软时钟 ──
  private makeClock(): void {
    const o = this.s.world?.obj('clock_gate') ?? this.s.world?.parsed.triggers.find((t) => t.type === 'soft_clock');
    const props = o ? ('def' in o ? o.def.props : o.props) : {};
    const c = new SoftClock(this.T.soft_clock, Number(props.window_s ?? this.T.soft_clock.gate_window_s));
    const preset = this.st.hasFlag('flag_ch3_roadblock_failed'), used = Number(this.st.getVar(CLOCK_USED_VAR) ?? 0);
    c.start(preset);
    c.rollback(Math.max(used, preset ? c.baseWindow : 0), Number(this.st.getVar(CLOCK_CAUGHT_VAR) ?? 0), preset);
    this.clock = c;
    this.saveClock();
  }
  startClock(): void { if (!this.clock) { this.st.setVar(CLOCK_USED_VAR, 0); this.makeClock(); } }
  private saveClock(): void {
    const c = this.clock!;
    this.st.d.vars[CLOCK_USED_VAR] = Math.round(c.used * 10) / 10;
    this.st.d.vars[CLOCK_LEFT_VAR] = c.secondsLeft;
  }
  /** 进门结算：按时 / 迟到各设一个 flag */
  stopClock(): void {
    const onTime = this.clock ? this.clock.stop() : !this.st.hasFlag('flag_ch3_gate_late');
    if (this.clock) this.saveClock();
    this.clock = null;
    this.st.setFlag(onTime ? 'flag_ch3_gate_on_time' : 'flag_ch3_gate_late');
  }
  /** 被发现回检查点：时钟已经按快照重建；回到了超时之前，就把"迟到"也撤掉（路障迟到的除外） */
  onCheckpointRestored(): void {
    if (this.clock?.status === 'running' && this.st.hasFlag('flag_ch3_gate_late')) this.st.setFlag('flag_ch3_gate_late', false);
  }

  // ── 座位反射练习 ──
  /** 返回试了几次、最后有没有牵住 */
  practice(miss: () => Promise<void>): Promise<{ tries: number; held: boolean }> {
    return new Promise((resolve) => {
      const w = this.s.memberById('char_wren'), seat = this.s.world?.obj(SEAT_ID);
      if (!w || !seat) { resolve({ tries: 0, held: false }); return; }
      this.seat = { pull: null as unknown as SeatPull, from: { x: w.x, y: w.y }, tryNo: 0, miss, waiting: false, done: (tries, held) => { this.seat = null; resolve({ tries, held }); } };
      this.nextTry();
    });
  }
  private nextTry(): void {
    const z = this.seat!, w = this.s.memberById('char_wren')!, o = this.s.world!.obj(SEAT_ID)!;
    z.tryNo++;
    z.waiting = false;
    w.x = z.from.x; w.y = z.from.y;
    this.s.world!.setObj(SEAT_ID, { state: 'empty' }, this.s.viewLayer);
    z.pull = practiceSeat(this.T.seat, z.tryNo, z.from, { x: o.def.x, y: o.def.y });
    z.pull.start();
    this.s.hud.subtitle(X.seat_cue, 2.5);
  }
  /** 口令响起到结束：互动键只用来牵手，不触发别的互动 */
  get seatBusy(): boolean { return !!this.seat; }
  private near(): boolean {
    const w = this.s.memberById('char_wren'), a = this.s.active;
    return !!w && a !== w && a.layer === w.layer && Math.hypot(a.x - w.x, a.y - w.y) <= this.T.seat.hold_range_tiles * TILE;
  }
  get seatPrompt(): string | null {
    if (!this.seat || this.seat.waiting) return null;
    return this.near() ? '按住 <b>E</b> 牵住她的手' : '走到雷恩身边';
  }

  /** 每帧（游戏在跑、玩家能操作时） */
  update(dt: number, holding: boolean): void {
    const c = this.clock;
    if (c) {
      for (const e of c.step(dt)) {
        if (e.kind === 'warn') { if (e.at >= 60) this.s.hud.subtitle(X.clock_60, 4); else this.s.hud.toast(X.clock_20); }
        else { this.s.hud.toast(X.clock_0); this.st.setFlag('flag_ch3_gate_late'); }
      }
      this.saveClock();
    }
    const z = this.seat, w = this.s.memberById('char_wren');
    if (!z || z.waiting || !w) return;
    const x0 = w.x, y0 = w.y;
    const ev = z.pull.step(dt, w, holding && this.near());
    w.moving = z.pull.phase === 'pulled';
    if (w.moving && (w.x !== x0 || w.y !== y0)) w.setFacingFromVec(w.x - x0, w.y - y0);
    if (ev === 'pull_start') this.s.hud.toast(X.seat_pull);
    else if (ev === 'held') { w.moving = false; z.done(z.tryNo, true); }
    else if (ev === 'arrived') {
      z.waiting = true; w.moving = false;
      this.s.world!.setObj(SEAT_ID, { state: 'occupied' }, this.s.viewLayer);
      this.s.hud.toast(X.seat_miss);
      void z.miss().then(() => { if (this.seat === z) this.nextTry(); });
    }
  }

  render(g: Phaser.GameObjects.Graphics): void {
    const z = this.seat, w = this.s.memberById('char_wren');
    if (!z || z.waiting || !w || z.pull.phase !== 'pulled') return;
    const y = w.y - px(40);
    g.lineStyle(2, 0xffffff, 0.35).strokeCircle(w.x, y, px(6));
    if (z.pull.progress > 0) g.lineStyle(3, 0xffd84a, 1).beginPath().arc(w.x, y, px(6), -Math.PI / 2, -Math.PI / 2 + z.pull.progress * Math.PI * 2).strokePath();
  }

  // ── 小面板 ──
  breath(): Promise<number> { return new Promise((r) => this.s.modals.push(new BreathModal(this.s.modals, this.T.breath, r))); }
  symbols(): Promise<{ r: 'right' | 'assisted'; first: SymbolCard[] }> { return new Promise((res) => this.s.modals.push(new SymbolPickModal(this.s.modals, (r, first) => res({ r, first })))); }
  openDarkroom(done: () => void): void { this.s.modals.push(new DarkroomModal(this.s.modals, this.T.darkroom, done)); }
  openLock(code: string, done: (auto: boolean) => void): void { this.s.modals.push(new LockModal(this.s.modals, code, this.T.lock4, done)); }
}
