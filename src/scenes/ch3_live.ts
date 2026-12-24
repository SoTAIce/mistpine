// 第三章场景机关的运行时：东门软时钟、座位反射练习、四个小面板。规则在 game/ch3/*.ts，这里接到场景。
import type Phaser from 'phaser';
import type { GameScene } from './GameScene';
import { TILE, px, texScale } from '../core/units';
import type { WObj } from '../game/world';
import type { Manifest } from '../assets/manifest';
import { ch3Decor, CH3_OWN_ART, type Ch3Decor } from '../game/ch3/decor';
import { SoftClock } from '../game/ch3/soft_clock';
import { practiceSeat, type SeatPull } from '../game/ch3/seat';
import { ch3Tuning } from '../game/ch3/tuning';
import type { SymbolCard } from '../game/ch3/prologue';
import { BreathModal, DarkroomModal, LockModal, SymbolPickModal } from '../ui/ch3_modals';
import { Ch3Lamps } from './ch3_lamps';
import { Ch3Compass } from './ch3_compass';
import { Ch3Pool } from './ch3_pool';
import { CH3_TEXT as X, dlgText } from '../story/ch3_text';

export const GATE_MAP = 'map_northridge_outskirts';
/** 随检查点回滚的变量（其余 vars 被抓后保留） */
export const CLOCK_USED_VAR = 'var_ch3_gate_used';
export const CLOCK_LEFT_VAR = 'var_ch3_gate_seconds_left';
export const CLOCK_CAUGHT_VAR = 'var_ch3_gate_caught';
export const SEAT_ID = 'chair_backroom_seat';

const B2_LIT_MAPS = ['map_station_tunnel', 'map_station_archive', 'map_tower_pool'];
const HIDE_GENERIC = ['hide_spot', 'door_locked', 'device', 'noise_target', 'pickup'];

export class Ch3Live {
  clock: SoftClock | null = null;
  seat: { pull: SeatPull; from: { x: number; y: number }; tryNo: number; done: (tries: number, held: boolean) => void; miss: () => Promise<void>; waiting: boolean } | null = null;
  readonly lamps: Ch3Lamps;
  readonly compass: Ch3Compass;
  readonly pool: Ch3Pool;
  constructor(private s: GameScene) { this.lamps = new Ch3Lamps(s); this.compass = new Ch3Compass(s); this.pool = new Ch3Pool(s); }
  private get st() { return this.s.state; }
  private get T() { return ch3Tuning(); }

  // ── 布景（game/ch3/decor.ts 的表）；表里没有、又是实心的，画灰盒子，不能看不见 ──
  private props: { o: WObj; sig: string; views: { v: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle; dark: boolean }[] }[] = [];
  private decorOf(o: WObj): Ch3Decor[] | null {
    return ch3Decor(o.def.id, o.def.props, {
      state: o.s.state, hasFlag: (f) => this.st.hasFlag(f),
      lit: this.s.watchers.find((w) => w.o === o)?.lit ?? true,
      rollTaken: this.st.hasFlag('flag_ch3_roll_developed') || this.st.itemCount('item_daniel_last_roll') > 0,
      taken: !!o.s.taken, at: [(o.def.x / TILE) * 64, (o.def.y / TILE) * 64],
    });
  }
  private buildProps(): void {
    this.props.forEach((p) => p.views.forEach((x) => x.v.destroy()));
    this.props = [];
    for (const o of this.s.world?.objects.values() ?? []) {
      if (this.decorOf(o) || (o.def.type === 'prop' && /ch3/.test(o.def.id) && o.def.props.span)) this.props.push({ o, sig: '', views: [] });
    }
  }
  /** 状态变了（门开、灯灭、箱子开）才重建图 */
  private syncProp(p: (typeof this.props)[number]): void {
    const list = this.decorOf(p.o), sig = list?.map((d) => d.key).join() ?? 'box';
    if (sig === p.sig) return;
    p.sig = sig;
    p.views.forEach((x) => x.v.destroy());
    const tex = this.s.textures, add = this.s.add;
    p.views = (list ?? []).filter((d) => tex.exists(d.key)).map((d) => {
      const art = (this.s.registry.get('manifest') as Manifest | null)?.byKey.get(d.key), org = art?.origin ?? [0.5, 1];
      const bg = d.bg ?? art?.bg_px ?? [(p.o.def.x / TILE) * 64, (p.o.def.y / TILE + 0.5) * 64];
      const v = add.image((bg[0] / 64) * TILE, (bg[1] / 64) * TILE, d.key).setOrigin(org[0], org[1]).setScale(texScale(d.key)).setDepth(d.z ?? (d.patch ? 0.8 : ((d.foot ?? bg[1]) / 64) * TILE - px(8)));
      return { v, dark: !!d.dark };
    });
    if (p.views.length || (list && !p.o.def.props.span)) return;
    if (!p.o.def.props.span) return;
    const [x0, y0, x1, y1] = String(p.o.def.props.span).split(',').map(Number);
    const w = (x1 - x0 + 1) * TILE, bottom = (y1 + 1) * TILE, h = (y1 - y0 + 1) * TILE;
    p.views = [{ dark: false, v: add.rectangle(x0 * TILE + w / 2, bottom, w - 2, h - 2, 0x4a5058, 0.85).setOrigin(0.5, 1).setStrokeStyle(1, 0x9aa4ae, 0.9).setDepth(bottom - px(8)) }];
  }

  onMapLoad(): void {
    this.buildProps();
    this.seat = null;
    this.clock = null;
    this.lamps.reset(); this.compass.reset(); this.pool.onMapLoad();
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
    z.pull = practiceSeat(this.T.seat, z.tryNo, z.from, { x: o.def.x, y: o.def.y });
    z.pull.start();
    this.s.hud.subtitle(X.seat_cue, 2.5);
  }
  /** 口令响起到结束：互动键只用来牵手，不触发别的互动 */
  get seatBusy(): boolean { return !!this.seat || this.compass.busy; }
  private near(): boolean {
    const w = this.s.memberById('char_wren'), a = this.s.active;
    return !!w && a !== w && a.layer === w.layer && Math.hypot(a.x - w.x, a.y - w.y) <= this.T.seat.hold_range_tiles * TILE;
  }
  get seatPrompt(): string | null {
    if (this.compass.busy) return this.compass.prompt;
    if (!this.seat || this.seat.waiting) return null;
    return this.near() ? '按住 <b>E</b> 牵住她的手' : '走到雷恩身边';
  }

  /** 每帧（游戏在跑、玩家能操作时） */
  update(dt: number, holding: boolean): void {
    this.lamps.update(dt);
    this.pool.update(dt);
    this.compass.update(dt, holding);
    const c = this.clock;
    if (c) {
      for (const e of c.step(dt)) {
        if (e.kind === 'warn') { this.s.hud.subtitle(dlgText(e.at >= 60 ? 'dlg_ch3_gate_warn_60' : 'dlg_ch3_gate_warn_20'), 4); }
        else { this.s.hud.toast(X.clock_0); this.st.setFlag('flag_ch3_gate_late'); this.s.director.ch3.onClockLate(); }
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
      void z.miss().then(() => { if (this.seat === z) this.nextTry(); });
    }
  }

  render(g: Phaser.GameObjects.Graphics): void {
    for (const p of this.props) {
      // chair_backroom_host 地图初始是 absent（终局的状态），椅子本身从第三章开始就摆着
      const show = this.s.world!.obj(p.o.def.id) === p.o && this.s.world!.flagPresent(p.o); // 导演拿掉的物件（周二的皮卡）图也不画
      if (show) this.syncProp(p);
      for (const x of p.views) x.v.setVisible(show && x.dark === (this.s.viewLayer === 'layer_dark'));
      if (CH3_OWN_ART.includes(p.o.def.id) && (p.views.length || HIDE_GENERIC.includes(p.o.def.type))) p.o.sprite?.setVisible(false);
    }
    // 第二批三张图的灯都画在背景里，通用小灯图不再叠
    if (B2_LIT_MAPS.includes(this.s.world!.id)) for (const o of this.s.world!.objects.values()) if (o.def.type === 'lamp' && o.sprite?.texture.key.startsWith('obj_lamp')) o.sprite.setVisible(false);
    // 西奥在写字板上标出来的巡逻线（对白 dlg_ch3_gate_theo_mark）
    if (this.clock && this.s.viewLayer === 'layer_real') for (const wt of this.s.patrolRoutes()) for (let i = 1; i < wt.length; i++) {
      const a = wt[i - 1], b = wt[i], n = Math.max(1, Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / px(8)));
      g.lineStyle(1, 0xffe9a8, 0.55);
      for (let k = 0; k < n; k++) g.lineBetween(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n, a.x + ((b.x - a.x) * (k + 0.5)) / n, a.y + ((b.y - a.y) * (k + 0.5)) / n);
    }
    this.compass.render(g);
    this.pool.render(g);
    const z = this.seat, w = this.s.memberById('char_wren');
    if (!z || z.waiting || !w || z.pull.phase !== 'pulled') return;
    const y = w.y - px(40);
    g.lineStyle(2, 0xffffff, 0.35).strokeCircle(w.x, y, px(6));
    if (z.pull.progress > 0) g.lineStyle(3, 0xffd84a, 1).beginPath().arc(w.x, y, px(6), -Math.PI / 2, -Math.PI / 2 + z.pull.progress * Math.PI * 2).strokePath();
  }

  // ── 小面板 ──
  private play = (id: string): void => { this.s.startDialogue(id); };
  breath(): Promise<number> { return new Promise((r) => this.s.modals.push(new BreathModal(this.s.modals, this.T.breath, r, this.play))); }
  symbols(): Promise<{ r: 'right' | 'assisted'; first: SymbolCard[] }> { return new Promise((res) => this.s.modals.push(new SymbolPickModal(this.s.modals, (r, first) => res({ r, first }), this.play))); }
  openDarkroom(done: () => void): void { this.s.modals.push(new DarkroomModal(this.s.modals, this.T.darkroom, done, this.play)); }
  openLock(code: string, done: (auto: boolean) => void): void { this.s.modals.push(new LockModal(this.s.modals, code, this.T.lock4, done)); }
}
