// 第三章第三批（第 8、9 段和尾声）：池厅轮换、阀门、点名、撤离、投票、最后一个镜头。依据 ch3_mechanics §1、§3.2 方案 A、§4.4、§5、§9、§10。
// 走到哪一步只看 flag 和变量（game/ch3/pool.ts 的 poolStage / finaleStage），所以刷新、被抓、读旧存档都从同一个入口接上。
import type { GameScene } from '../scenes/GameScene';
import type { Member } from '../game/member';
import type { WObj } from '../game/world';
import type { MapObject } from '../world/tiled';
import type { Pt } from '../world/pathfinding';
import { TILE, px } from '../core/units';
import { DATA } from '../data';
import { ch3Tuning } from '../game/ch3/tuning';
import { POOL_MAP, TUNNEL_MAP } from '../game/ch3/red_lamp';
import { confrontFlags, EZRA_FREED, finaleStage, GATES_DEAD, poolMonsterGone, POOL_STOPPED, poolStage, RollCallRun, VALVE_STEPS, valveLeft, valveReady, type PoolStage, type ValveStep } from '../game/ch3/pool';
import { photoEl, RollCallModal } from '../ui/roll_call';
import { CH3_TEXT as X, dlgText } from './ch3_text';
import type { Ch3Director } from './ch3_director';
import type { GuideTarget } from './ch3_b2';

const OUTSKIRTS = 'map_northridge_outskirts', PORCH = 'map_gray_house', BACKROOM = 'map_backroom', SCHOOL = 'map_school';
const DARK_VAR = 'ch3_pool_dark_in', ROLL_I = 'var_ch3_roll_index', ROLL_N = 'var_ch3_roll_answered', ROLL_BEGUN = 'ch3_roll_begun';
const DARK4 = ['char_wren', 'char_june', 'char_felix', 'char_marlene'];
const RETURN_AT: Record<string, string> = { char_marlene: 'spawn_pool_return', char_june: 'spawn_pool_return_2', char_felix: 'spawn_pool_return_3', char_wren: 'spawn_pool_return_4', char_theo: 'spawn_pool_return_5' };
const HINTS: Record<string, string> = { char_june: 'pool_june_hint', char_felix: 'pool_felix_hint', char_marlene: 'pool_marlene_hint', char_wren: 'pool_wren_hint' };
const CARRY = 'spr_marlene_c_carry', EZRA = 'spr_ezra_c_rescued';
const D = (id: string): string => `dlg_ch3_${id}`;
/** 旁白字幕隔多久一句 */
const WALK_S = 25;

export class Ch3B3 {
  private walkT = 0;
  private waitSaid = false;
  constructor(private d: Ch3Director) {}
  private get s(): GameScene { return this.d.s; }
  private get st() { return this.d.st; }
  private get map(): string | undefined { return this.s.world?.id; }
  private has = (f: string): boolean => this.st.hasFlag(f);
  private v(k: string): number { return Number(this.st.getVar(k) ?? 0); }
  private dlg = (id: string): Promise<boolean> => this.d.dlg(id);
  private sub(id: string, sec = 5): void { const t = dlgText(D(id)); if (t) this.s.hud.subtitle(t, sec); }
  private once(k: string): boolean { return this.d.c.once(`ch3_${k}`); }
  get stage(): PoolStage { return poolStage(this.has, this.v(ROLL_I)); }
  private zone(id: string): MapObject | undefined { return this.s.world?.parsed.triggers.find((t) => t.id === id); }
  private inZone(id: string, m: Member = this.s.active): boolean { const t = this.zone(id); return !!t && m.x >= t.left && m.x < t.left + t.w && m.y >= t.top && m.y < t.top + t.h; }

  // ═════════ 进图 ═════════
  /** 返回 true = 这张图现在归第三批管 */
  onMapLoaded(mapId: string): boolean {
    const s = this.s, fin = finaleStage(this.has);
    this.walkT = 0; this.waitSaid = false; s.extraLights = [];
    if (fin) {
      s.todOverride = mapId === BACKROOM ? null : 'night';
      s.setMember('char_theo', { switchable: true, grey_text: null });
      if (fin === 'drain' && mapId === POOL_MAP) { this.carry(true); this.syncObjects(); return true; }
      this.d.enter('finale', () => this.finale());
      return true;
    }
    if (mapId !== POOL_MAP || !this.has('flag_ch3_split')) return false;
    s.todOverride = 'night';
    this.setUpPool();
    this.resumePool();
    return true;
  }
  /** 池厅第 8 段的站位和物件：西奥留在现实层说话，其余四人在暗面 */
  private setUpPool(): void {
    const s = this.s, theo = s.memberById('char_theo');
    if (!this.v(DARK_VAR) || s.active.layer !== 'layer_dark') {
      s.forceActive('char_wren');
      DARK4.forEach((id, i) => { const m = s.memberById(id); if (m?.hidden) s.leaveHide(m); s.placeMember(id, `spawn_pool_dark_${i + 1}`, 'follow', 'layer_dark'); });
      s.regroupAtCheckpoint('cp_pool_dark_in');
    }
    if (theo) { s.placeMember('char_theo', 'spawn_pool_real_theo', 'wait', 'layer_real'); theo.facing = 'up'; theo.moving = false; s.setMember('char_theo', { switchable: false, grey_text: X.theo_busy }); }
    // 过灯把最后一趟用掉了，可是落脚的地方得一直亮着（叠影进不来）
    s.world!.setObj('lamp_red_gate_pool', { state: 'on', charges: 0 }, s.viewLayer);
    this.syncObjects();
  }
  /** 阀门、胶片带的样子跟着 flag 和变量走（被抓回滚的只有地图对象） */
  private syncObjects(): void {
    const s = this.s, w = s.world!, done = this.v(ROLL_I);
    if (this.has(POOL_STOPPED)) w.setObj('lamp_red_gate_pool', { state: 'off', charges: 0 }, s.viewLayer); // 停池以后红灯跟着灭
    if (this.has('flag_ch3_valve_wheel')) w.setObj('valve_wheel', { open: true, state: 'open' }, s.viewLayer);
    if (this.has('flag_ch3_valve_motor')) w.setObj('valve_motor', { state: 'calm', on: false }, s.viewLayer);
    DATA.roll_call.roll_pool.entries.forEach((e, i) => { if (i < done) w.setObj(e.ribbon, { state: 'released' }, s.viewLayer); });
  }
  private resumePool(): void {
    const st = this.stage;
    if (st === 'round_1' && !this.v(DARK_VAR)) this.d.enter('pool_dark', () => this.landing());
    else if (st === 'stop') this.d.enter('pool_stop', () => this.stop());
    else if (['roll', 'adjourn', 'shutter', 'lamp'].includes(st)) this.d.enter('pool_roll', () => this.closing());
  }
  /** 第 7 段分完队，同一个过场接着往下 */
  async fromSplit(): Promise<void> {
    this.s.setCheckpoint('cp_ch3_batch2_end');
    this.setUpPool();
    await this.landing();
  }
  private async landing(): Promise<void> {
    await this.dlg('pool_dark_enter');
    this.st.setVar(DARK_VAR, 1);
    this.d.objective('obj_ch3_pool_stop');
    this.s.setCheckpoint('cp_pool_dark_in');
  }

  // ═════════ 轮换：节点 → 预告 → 对质 → 回暗面 ═════════
  private get hunted(): boolean { return this.s.monsters.some((m) => !m.harmless && ['ALERT', 'CHASE', 'SCRIPTED_CHASE'].includes(m.state)); }
  /** 对质时画面切到现实层的西奥和费恩（cam 钉住镜头），谈完切回暗面那个人 */
  private async cutTo(id: string, cam?: string): Promise<void> {
    const s = this.s, c = s.cameras.main;
    c.fadeOut(250, 0, 0, 0);
    await s.waitSec(0.3);
    s.forceActive(id);
    for (const x of DARK4) { const m = s.memberById(x); if (m && m !== s.active) m.mode = cam ? 'wait' : 'follow'; }
    const theo = s.memberById('char_theo');
    if (theo && theo !== s.active) theo.mode = 'wait';
    if (cam) this.camTo(cam, 0); else s.follow(s.active, 0.2);
    c.fadeIn(250, 0, 0, 0);
    await s.waitSec(0.3);
  }
  private async round(n: 1 | 2): Promise<void> {
    const s = this.s;
    s.ch3live.pool.hideHud();
    s.hud.edgeWhite(true);
    s.radio(`radio_ch3_pool_confront_${n}`, { quiet: true });
    await s.waitSec(1.5);
    s.hud.edgeWhite(false);
    const back = s.active.id;
    await this.cutTo('char_theo', 'cam_pool_real_talk');
    const misses = await this.d.b2.confront(`confront_${n}`);
    if (n === 2) { await this.dlg('fenn_your_hand'); s.setStrain('char_wren', 40, 'at_most'); }
    await this.cutTo(back);
    for (const f of confrontFlags(n, misses)) this.d.set(f);
    s.regroupAtCheckpoint(`cp_pool_dark_${n}`);
    s.setCheckpoint(`cp_pool_dark_${n}`); // 先存再说话：叠影还停在起点，被抓回来也是这个相位
    s.radio(`radio_ch3_pool_after_${misses ? 'miss' : 'clean'}`, { quiet: true });
    s.hud.toast(dlgText(D(`pool_cp_dark_${n}`)));
    this.walkT = 0;
  }
  onFlag(id: string): void {
    if (this.map !== POOL_MAP || !this.has(id)) return;
    if (id === POOL_STOPPED || id === 'flag_ch3_round_2_done') this.s.dropMonsters((m) => poolMonsterGone(m, this.has));
    if (id === POOL_STOPPED) this.syncObjects();
    // 薄膜打开那一刻，人就在架子前面
    if (id === 'flag_ch3_ezra_adjourned') this.showEzra();
    const v = VALVE_STEPS.find((x) => x.flag === id);
    if (v && !this.has(POOL_STOPPED)) this.d.enter(`valve_${v.key}`, () => this.valveDone(v));
  }

  // ═════════ 每帧（没有过场、没有弹窗） ═════════
  update(dt: number): void {
    const s = this.s, a = s.active;
    if (this.map !== POOL_MAP || !this.has('flag_ch3_split') || s.cutscene > 0 || s.crossingNow || s.catchingNow) return;
    if (this.has(EZRA_FREED)) { if (a.layer === 'layer_real' && Math.hypot(a.x - 44 * TILE, a.y - 16.5 * TILE) < 6 * TILE && !this.st.getVar('ev_ch3_exit_open')) this.d.enter('exit_open', async () => { await this.dlg('exit_door_open'); this.once('exit_open'); }); return; }
    const st = this.stage;
    if (!this.v(DARK_VAR)) return;
    const n = st === 'round_1' ? 1 : st === 'dark_1' ? 2 : 0;
    if (n && (this.inZone(`trg_pool_talk_${n}`) || this.inZone('trg_pool_valve_area'))) {
      const near = s.monsters.some((m) => !m.harmless && ['ALERT', 'CHASE', 'SCRIPTED_CHASE'].includes(m.state) && Math.hypot(m.x - a.x, m.y - a.y) <= 8 * TILE);
      if (!near) { this.waitSaid = false; this.d.enter(`round_${n}`, () => this.round(n)); return; }
      if (!this.waitSaid) { this.waitSaid = true; s.radio('radio_ch3_pool_wait', { quiet: true }); }
    }
    if (st === 'stop') { this.d.enter('pool_stop', () => this.stop()); return; }
    if (this.has(POOL_STOPPED)) return;
    // 石子打光了：旁边还能捡到，铁钩没打下来之前不会缺；不等字幕说完
    if (s.ch3live.pool.valveOn && !this.has('flag_ch3_valve_hook') && this.st.itemCount('item_pebble') <= 0 && !s.projectiles.length) { this.st.applyEffect({ type: 'ensure_item', item: 'item_pebble', count: ch3Tuning().valve.pebbles }); s.hud.toast(X.valve_pebbles); }
    // 字幕提示：一次只说一句，广播在叫的时候不说
    const quiet = s.ch3live.pool.call?.phase !== 'window' && s.ch3live.pool.call?.phase !== 'warn';
    if (this.inZone('trg_pool_valve_area') && st === 'dark_2' && !this.st.getVar('ev_ch3_valve_enter')) { this.valveArea(); return; }
    if (s.hud.subtitleOn || !quiet) return;
    if (this.hunted) { if (this.once('pool_hide')) this.sub('pool_hide'); return; }
    if (st === 'dark_1' && this.once('pool_noreply')) { s.radio('radio_ch3_pool_june_noreply', { quiet: true }); return; }
    if (this.inZone('trg_pool_valve_area')) { this.valveArea(); return; }
    if (st === 'dark_2' && this.once('pool_ramp_hint')) { this.sub('pool_ramp_hint'); return; }
    if (this.inZone('slow_pool_floor') && this.once('pool_ramp_enter')) { this.sub('pool_ramp_enter'); return; }
    if (st !== 'round_1' && s.world!.isSafe('layer_dark', a.x, a.y) && a.x > 26 * TILE && this.once('pool_chalk')) { this.sub('pool_chalk'); return; }
    const hk = `ch3_pool_hint_${a.id}`;
    if (HINTS[a.id] && !this.st.getVar(hk)) { this.st.setVar(hk, 1); this.sub(HINTS[a.id]); return; }
    this.walkT += dt;
    if (n !== 1 && this.walkT >= WALK_S) {
      this.walkT = 0;
      const r = st === 'dark_2' ? 2 : 1, i = this.v(`ch3_pool_walk_${r}`) % 4;
      this.st.setVar(`ch3_pool_walk_${r}`, i + 1);
      this.sub(`pool_walk_${r}_${i + 1}`);
    }
  }
  onResponded(times: number): void { this.sub(times <= 1 ? 'pool_responded' : 'pool_responded_again', 4); }
  onCheckpointRestored(caught: string | null): void {
    if (!caught || this.map !== POOL_MAP) return;
    this.st.incVar('var_ch3_pool_caught');
    this.sub(`pool_caught_${Math.min(2, this.v('var_ch3_pool_caught'))}`);
  }

  // ═════════ 阀门 ═════════
  private valveArea(): void {
    const s = this.s, P = s.ch3live.pool;
    if (!P.valveOn) return;
    if (!this.st.getVar('ev_ch3_valve_enter')) {
      this.d.enter('valve_enter', async () => {
        await this.dlg('valve_enter');
        this.once('valve_enter');
        s.setCheckpoint('cp_pool_valve');
        P.touchValve();
        this.sub('pool_cp_valve', 4);
      });
      return;
    }
    const v = P.stepNear();
    if (v && v.who === s.active.id && this.once(`valve_ready_${v.key}`)) this.sub(`valve_${v.key}_ready`, 5);
  }
  valveIdle(v: ValveStep): void { this.sub(v.who === this.s.active.id ? `valve_${v.key}_ready` : `valve_need_${v.who.slice(5)}`, 5); }
  private async valveDone(v: ValveStep): Promise<void> {
    const s = this.s;
    await this.dlg(`valve_${v.key}_done`);
    s.ch3live.pool.touchValve();
    if (valveReady(this.has)) { await this.d.enterNow('pool_stop', () => this.stop()); return; }
    if (s.active.layer === 'layer_dark' && s.world!.isSafe('layer_dark', s.active.x, s.active.y)) s.setCheckpoint('cp_pool_valve');
    this.sub(`valve_left_${valveLeft(this.has).length}`, 4);
  }
  /** 琼调频完 */
  onTuned(m: Member): boolean {
    const o = this.map === POOL_MAP && m.layer === 'layer_dark' && this.s.ch3live.pool.valveOn ? this.s.world!.obj('valve_echo_point') : undefined;
    if (!o || this.has('flag_ch3_valve_echo') || Math.hypot(o.def.x - m.x, o.def.y - m.y) > Number(o.def.props.radius_tiles ?? 4) * TILE) return false;
    this.d.set('flag_ch3_valve_echo');
    return true;
  }
  onEmp(o: WObj): void { if (o.def.id === 'valve_motor') this.d.set('flag_ch3_valve_motor'); }
  verb(o: WObj): string | null {
    if (this.map !== POOL_MAP || !this.has('flag_ch3_split')) return null;
    if (o.def.type === 'membrane' || o.def.type === 'ribbon') return '查看';
    const v = VALVE_STEPS.find((x) => x.obj === o.def.id);
    return v && !this.has(v.flag) ? '查看' : null;
  }
  onInteract(o: WObj): boolean {
    if (this.map !== POOL_MAP) return false;
    const id = o.def.id, s = this.s;
    if (id === 'door_pool_service') { this.sub('exit_door_locked', 3); return true; }
    if (!this.has('flag_ch3_split')) return false;
    if (id === 'lamp_red_gate_pool') { s.hud.toast(this.has(EZRA_FREED) ? X.gate_dead : X.pool_lamp_on); return true; }
    if (o.def.type === 'membrane') { this.d.c.cut(async () => { await this.dlg('pool_membrane'); }); return true; }
    if (o.def.type === 'ribbon') { this.d.c.cut(async () => { await this.dlg('pool_ribbons'); }); return true; }
    if (id === 'valve_pool') { this.d.c.cut(async () => { await this.dlg('valve_dg'); }); return true; }
    const v = VALVE_STEPS.find((x) => x.obj === id);
    if (!v || this.has(v.flag)) return false;
    if (v.key === 'wheel' && s.active.id === v.who) return false; // 走普通的"按住转"
    s.ch3live.pool.touchValve(v.who);
    this.valveIdle(v);
    return true;
  }

  // ═════════ 停池 → 点名 → 休会 → 快门 → 曝光灯 ═════════
  private async stop(): Promise<void> {
    const s = this.s;
    s.ch3live.pool.hideHud();
    this.d.set(POOL_STOPPED);
    await this.dlg('pool_stopped');
    this.d.objective('obj_ch3_roll_call');
    s.setCheckpoint('cp_pool_valve');
    await this.d.enterNow('pool_roll', () => this.closing());
  }
  private async closing(): Promise<void> {
    const s = this.s;
    s.ch3live.pool.hideHud();
    if (!this.has(EZRA_FREED) && !this.has('flag_ch3_shutter_closed')) { this.standRoll(); await this.roll(); await this.adjourn(); }
    await this.lamp();
  }
  private standRoll(): void {
    const s = this.s;
    DARK4.forEach((id, i) => { const m = s.memberById(id); if (!m) return; if (m.hidden) s.leaveHide(m); s.placeMember(id, `spawn_pool_roll_${i + 1}`, 'wait', 'layer_dark'); m.facing = 'up'; m.moving = false; });
    this.camTo('cam_pool_roll', 700);
    // 红灯灭了以后，薄膜和七条带子自己透出一点亮
    s.extraLights = [{ x: 20.5 * TILE, y: 13 * TILE, r: px(44) }, ...DATA.roll_call.roll_pool.entries.flatMap((e) => { const o = s.world!.obj(e.ribbon); return o ? [{ x: o.def.x, y: o.def.y, r: px(18) }] : []; })];
  }
  private async roll(): Promise<void> {
    const s = this.s, def = DATA.roll_call.roll_pool, c = this.d.c;
    const run = new RollCallRun(def, this.v(ROLL_I), this.v(ROLL_N));
    if (!this.v(ROLL_BEGUN)) { await c.dlg(def.intro); this.st.setVar(ROLL_BEGUN, 1); }
    while (run.entry) {
      const e = run.entry;
      await c.dlg(e.ask);
      for (let shake = false; ;) {
        const id = await new Promise<string>((done) => s.modals.push(new RollCallModal(s.modals, {
          title: def.title, name: DATA.characters[e.npc]?.name ?? DATA.speakers[e.npc]?.name ?? '', job: e.job, clue: DATA.clues[e.clue]?.title ?? '', rule: def.rule, shake,
          heads: def.options.map((o) => ({ id: o, name: DATA.characters[o]?.name ?? '', portrait: s.portraitLook(o) })), glow: run.glow, count: `${run.index + 1} / ${def.entries.length}`,
        }, done)));
        const r = run.pick(id);
        if (r === 'right') break;
        shake = true;
        await c.dlg(r === 'hint' ? e.hint : def.wrong);
      }
      await c.dlg(e.answer);
      const last = run.index === def.entries.length - 1, { counted } = run.finish();
      if (!counted) await c.dlg(e.unfinished);
      if (last) await c.dlg(def.after_last);
      s.world!.setObj(e.ribbon, { state: 'lifting' }, s.viewLayer);
      await s.waitSec(2);
      s.world!.setObj(e.ribbon, { state: 'released' }, s.viewLayer);
      this.st.setVar(ROLL_I, run.index); this.st.setVar(ROLL_N, run.answered);
      s.setCheckpoint('cp_pool_valve'); // 一个名字存一次：中途刷新从下一个名字接
    }
    if (run.full) this.d.set('flag_ch3_roll_complete');
    await c.dlg(run.full ? def.full : def.partial);
  }
  private showEzra(): void { this.actor('ezra', EZRA + '_dark', { x: 20.5 * TILE, y: 14.4 * TILE }, 'down'); }
  private async adjourn(): Promise<void> {
    const s = this.s;
    if (!this.has('flag_ch3_ezra_adjourned')) { await this.dlg('adjourn'); this.d.set('flag_ch3_ezra_adjourned'); s.setCheckpoint('cp_pool_valve'); }
    this.showEzra();
    await s.waitSec(1);
    s.cameras.main.flash(500, 255, 255, 255);
    await this.dlg('shutter');
    this.d.set('flag_ch3_shutter_closed');
  }
  /** 镜头回现实：白灯打空，念口令没人应，把以斯拉背走 */
  private async lamp(): Promise<void> {
    const s = this.s, cam = s.cameras.main;
    cam.fadeOut(400, 0, 0, 0);
    await s.waitSec(0.5);
    s.removeActor('ezra');
    s.setMember('char_theo', { switchable: true, grey_text: null });
    s.forceActive('char_theo');
    const theo = s.memberById('char_theo');
    if (theo) { s.placeMember('char_theo', 'spawn_pool_real_theo', undefined, 'layer_real'); theo.facing = 'down'; }
    cam.fadeIn(400, 0, 0, 0);
    this.camTo('exposure_lamp_pool', 500);
    await s.waitSec(0.8);
    s.extraLights = [{ x: 24.5 * TILE, y: 16.5 * TILE, r: px(150) }];
    cam.flash(900, 255, 255, 255);
    await this.dlg('lamp_fired');
    s.extraLights = [];
    await this.dlg('fenn_codeword_empty');
    cam.fadeOut(300, 0, 0, 0);
    await s.waitSec(0.4);
    for (const [id, sp] of Object.entries(RETURN_AT)) { const m = s.memberById(id); if (!m) continue; if (m.hidden) s.leaveHide(m); s.placeMember(id, sp, 'wait', 'layer_real'); m.facing = 'down'; m.moving = false; }
    this.actor('ezra', EZRA, this.at('char_marlene', 14, 4), 'down');
    s.follow(s.active, 1);
    cam.fadeIn(300, 0, 0, 0);
    await this.dlg('ezra_carry');
    s.removeActor('ezra');
    this.carry(true);
    await this.dlg('fenn_last');
    this.d.set(EZRA_FREED);
    this.d.objective('obj_ch3_exit');
    for (const id of DARK4) { const m = s.memberById(id); if (m) m.mode = 'follow'; }
    s.follow(s.active, 0.2);
    s.setCheckpoint('cp_ch3_drain');
    this.sub('drain_cp', 4);
  }
  private carry(on: boolean): void { const m = this.s.memberById('char_marlene'); if (m) m.skin = on ? CARRY : null; }

  // ═════════ 出口、指引 ═════════
  beforeExit(id: string): boolean | null {
    if (id !== 'exit_pool_to_tunnel') return null;
    if (this.has(EZRA_FREED)) this.d.enter('finale', () => this.finale());
    return false;
  }
  exitText(id: string): string | null { return id === 'exit_pool_to_tunnel' ? dlgText(D('exit_door_locked')) : null; }
  /** 第一轮、第二轮对质之前先指到下一个听得见的地方，再指阀门 */
  guideTarget(t: GuideTarget): GuideTarget {
    if (t?.obj !== 'obj_ch3_pool_stop' || this.map !== POOL_MAP) return t;
    const st = this.stage;
    return st === 'round_1' ? { ...t, object: 'trg_pool_talk_1' } : st === 'dark_1' ? { ...t, object: 'trg_pool_talk_2' } : t;
  }

  // ═════════ 第 9 段、尾声 ═════════
  private async finale(): Promise<void> {
    for (;;) {
      const st = finaleStage(this.has);
      this.s.hud.setVisible(true);
      if (st === 'drain') await this.drain();
      else if (st === 'porch') await this.porch();
      else if (st === 'backroom') await this.backroom();
      else { await this.end(); return; }
    }
  }
  /** 换到下一张图（画面黑着换）：地图上原来的人一律清掉，免得和过场里的人重影 */
  private async go(map: string, at: Record<string, string>, cam: string, keep: string[] = []): Promise<void> {
    const s = this.s, c = s.cameras.main;
    c.fadeOut(400, 0, 0, 0);
    await s.waitSec(0.5);
    s.setBike(false);
    s.loadMap(map, Object.values(at)[0], 'layer_real');
    for (const o of [...s.world!.objects.values()]) if (o.def.type === 'npc' && !keep.includes(o.def.id)) s.world!.removeObject(o.def.id);
    for (const id of ['prop_tunnel_shutter_s1', 'prop_tunnel_shutter_s2', 'gate_school_darkroom']) if (s.world!.obj(id)) s.world!.removeObject(id); // 断电以后闸门升着；最后一个镜头只看门缝
    s.rebuildWatchers();
    this.place(at);
    this.camTo(cam, 0);
    await s.waitSec(0.2);
    c.fadeIn(500, 0, 0, 0);
    await s.waitSec(0.4);
  }
  private place(at: Record<string, string>): void {
    for (const [id, sp] of Object.entries(at)) { const m = this.s.memberById(id); if (!m) continue; m.map = null; m.hidden = false; m.hide_spot_id = null; this.s.placeMember(id, sp, 'wait', 'layer_real'); m.moving = false; m.orderPath = []; m.flashlightOn = false; }
  }
  private async drain(): Promise<void> {
    const s = this.s;
    s.setStrain('char_wren', 60, 'at_least');
    const lampX = [9, 13, 21, 27, 34, 41].map((x) => ({ x: (x + 0.5) * TILE, y: 7.5 * TILE, r: px(34), red: true }));
    const off = async (n: number): Promise<void> => { for (let i = 0; i < n; i++) { await s.waitSec(0.7); s.extraLights = s.extraLights.filter((l) => l !== lampX[0]); lampX.shift(); } };
    const names = ['theo', 'june', 'felix', 'wren', 'marlene'];
    for (const n of [1, 2, 3]) {
      const at = Object.fromEntries(names.map((x) => [`char_${x}`, `spawn_ch3_flee${n}_${x}`]));
      if (n === 1) await this.go(TUNNEL_MAP, at, 'cam_ch3_flee1');
      else { this.place(at); this.camTo(`cam_ch3_flee${n}`, 0); }
      this.carry(true);
      s.extraLights = [...lampX];
      const run = names.map((x) => { const m = s.memberById(`char_${x}`)!; return s.march(m.id, { x: m.x + 6 * TILE, y: m.y }, px(70)); });
      const flow = n > 1 ? this.liquid(n === 2 ? 17 : 31, n === 2 ? 21 : 36, 2.4) : Promise.resolve();
      await Promise.all([...run, flow, off(2)]);
      if (n < 3) await this.dlg(n === 1 ? 'drain_lamps' : 'drain_fluid');
    }
    s.extraLights = [];
    const lydia = 'npc_lydia_chen_wire';
    await this.go(OUTSKIRTS, { char_wren: 'spawn_drain_exit', char_theo: 'spawn_ch3_drain_theo', char_june: 'spawn_ch3_drain_june', char_marlene: 'spawn_ch3_drain_marlene', char_felix: 'spawn_ch3_drain_felix' }, 'cam_ch3_drain_out', [lydia]);
    this.carry(true);
    const ly = s.world!.obj(lydia)?.def;
    if (ly) s.extraLights = [{ x: ly.x, y: ly.y - px(8), r: px(26) }];
    const cop = this.d.route === 'A' ? this.policeLight() : null;
    await this.dlg('drain_out');
    this.camTo('cam_ch3_drain_wire', 1200);
    await s.waitSec(1.3);
    await this.dlg(`drain_road_${this.d.route.toLowerCase()}`);
    const o = s.world!.obj(lydia);
    if (o) {
      const p = { x: o.def.x, y: o.def.y };
      s.world!.removeObject(lydia);
      s.extraLights = [];
      this.actor('lydia', 'spr_npc_lydia_chen_c', p, cop ? 'left' : 'right', true);
      await s.moveActor('lydia', { x: p.x + (cop ? -4 : 6) * TILE, y: p.y }, 2.5);
    }
    this.d.set('flag_ch3_drain_exit');
    s.cameras.main.fadeOut(500, 0, 0, 0);
    await s.waitSec(0.6);
    cop?.();
  }
  /** 灰色药液从池厅那头（西边）漫过来：前沿朝东，图要左右翻 */
  private async liquid(x0: number, x1: number, sec: number): Promise<void> {
    const s = this.s, y = 11 * TILE, front = this.actor('liq_0', 'fx_ch3_gray_liquid_front', { x: x0 * TILE, y }, null);
    front.setFlipX(true).setOrigin(1, 1).setDepth(0.7).play('fx_ch3_gray_liquid_front_flow');
    const body = [1, 2, 3, 4].map((i) => this.actor(`liq_${i}`, 'fx_ch3_gray_liquid', { x: x0 * TILE, y }, null).setOrigin(1, 1).setDepth(0.7).play('fx_ch3_gray_liquid_flow'));
    const put = (x: number): void => { front.setX(x); body.forEach((b, i) => b.setX(x - 2 * TILE - i * 4 * TILE)); };
    put(x0 * TILE);
    await s.animate(sec, (p) => put((x0 + (x1 - x0) * p) * TILE));
  }
  /** A 线：南路上警长的巡逻灯，红蓝交替，代码画 */
  private policeLight(): () => void {
    const s = this.s, m = s.world!.parsed.objects.find((o) => o.id === 'marker_ch3_sheriff_light');
    const x = m?.x ?? 23.5 * TILE, y = m?.y ?? 21.5 * TILE;
    const mk = (dx: number, c: number) => [px(46), px(16), px(3)].map((r, i) => s.add.circle(x + dx, y, r, c, [0.16, 0.35, 1][i]).setBlendMode('ADD').setDepth(9999));
    const red = mk(-px(5), 0xff3020), blue = mk(px(5), 0x3060ff);
    let t = 0;
    const show = (): void => { t++; red.forEach((r) => r.setVisible(t % 2 === 0)); blue.forEach((r) => r.setVisible(t % 2 === 1)); };
    show();
    const ev = s.time.addEvent({ delay: 380, loop: true, callback: show });
    return () => { ev.remove(); [...red, ...blue].forEach((r) => r.destroy()); };
  }
  private async porch(): Promise<void> {
    const s = this.s;
    s.setStrain('char_wren', 0, 'set');
    await this.go(PORCH, { char_theo: 'spawn_ch3_porch_theo', char_marlene: 'spawn_ch3_porch_team', char_june: 'spawn_ch3_porch_june', char_felix: 'spawn_ch3_porch_felix', char_wren: 'spawn_ch3_porch_wren' }, 'cam_ch3_porch');
    this.carry(true);
    this.look('up');
    const door = s.world!.spawn('spawn_ch3_porch_ruth') ?? { x: 19.5 * TILE, y: 17.5 * TILE };
    s.extraLights = [{ x: door.x, y: door.y - px(12), r: px(52) }];
    if (this.d.route === 'A') this.actor('ruth', 'spr_npc_ruth_gray_c', door, 'down');
    await this.dlg(`porch_${this.d.route.toLowerCase()}`);
    if (this.d.route === 'B') this.actor('ruth', 'spr_npc_ruth_gray_c', door, 'down');
    this.carry(false);
    this.actor('ezra', EZRA, { x: door.x + px(17), y: door.y + px(6) }, 'left');
    await s.march('char_marlene', { x: door.x + px(38), y: door.y + px(16) }); // 让开，露丝和以斯拉看得见
    this.look('up');
    await this.dlg('porch_ruth');
    s.extraLights = [{ x: door.x, y: door.y, r: px(38) }];
    await this.dlg('porch_ezra');
    await this.dlg('ep_why');
    if (this.has('flag_theo_guilt_hint')) await this.dlg('ep_why_guilt');
    await this.dlg('ep_why_answer');
    s.extraLights = [];
    this.d.set(GATES_DEAD);
  }
  private async backroom(): Promise<void> {
    const s = this.s, seat = (n: number) => `spawn_ch3_backroom_epilogue_${n}`;
    s.setStrain('char_wren', 0, 'set');
    await this.go(BACKROOM, { char_theo: seat(1), char_june: seat(2), char_felix: seat(3), char_marlene: seat(4), char_wren: seat(6) }, 'cam_ch3_backroom_epilogue', ['npc_gus_albright']);
    const w = s.world!, host = w.spawn(seat(5)) ?? { x: 9.5 * TILE, y: 7.5 * TILE };
    const wren = s.memberById('char_wren'), sit = wren ? { x: wren.x, y: wren.y } : null;
    if (wren && sit) { wren.y = sit.y + px(20); wren.facing = 'up'; }
    w.setObj('chair_backroom_seat', { state: 'empty' }, s.viewLayer);
    this.actor('ezra', EZRA, { x: host.x - px(20), y: host.y + px(10) }, 'right');
    await s.waitSec(0.5);
    await this.dlg('ep_chairs');
    s.removeActor('ezra');
    w.setObj('chair_backroom_host', { state: 'occupied' }, s.viewLayer);
    w.setObj('chair_backroom_seat', { state: 'occupied' }, s.viewLayer);
    if (wren && sit) { await s.march('char_wren', sit); wren.facing = 'up'; }
    for (const who of ['theo', 'june', 'felix', 'marlene']) if (await this.dlg(`ep_wren_sit_${who}`)) break;
    const r = this.d.route.toLowerCase();
    for (const id of ['ep_map', 'ep_hand', `ep_window_${r}`, 'ep_fenn', 'ep_gates', this.has('flag_ch3_roll_complete') ? 'ep_roll_full' : 'ep_roll_partial', 'ep_vote']) await this.dlg(id);
    this.d.set('flag_ch3_final_photo');
    const fixed = this.has('flag_ch3_photo_fixed');
    s.hud.picture(photoEl(!fixed));
    s.cameras.main.flash(300, 255, 255, 255);
    await s.waitSec(2);
    await this.dlg(fixed ? 'ep_photo_fixed' : 'ep_photo_loose');
    await s.waitSec(2);
    s.cameras.main.fadeOut(300, 0, 0, 0);
    await s.waitSec(0.4);
    s.hud.picture(null);
    this.st.completeObjective('obj_ch3_exit');
    this.d.set('flag_ch3_complete');
    s.writeAutoSave();
    await s.playRecap('ch3');
  }
  /** 最后一个镜头：夜里的学校走廊，门缝里透出红光。没有对白、字幕、提示条，约 3 秒，然后黑屏回标题 */
  private async end(): Promise<void> {
    const s = this.s, cam = s.cameras.main;
    s.hud.setVisible(false);
    await this.go(SCHOOL, { char_theo: 'spawn_ch3_school_otis_start' }, 'cam_ch3_school_end');
    s.hud.setVisible(false);
    s.members.forEach((m) => { m.hidden = true; });
    const w = s.world!, from = w.spawn('spawn_ch3_school_otis_start') ?? { x: 30.5 * TILE, y: 21.5 * TILE }, to = { ...(w.spawn('spawn_ch3_school_otis_stop') ?? { x: 23.5 * TILE, y: 20.5 * TILE }) };
    to.x += px(20); // 停在门边上，别把门缝里的光挡住
    const otis = this.actor('otis', 'spr_npc_otis_miller_c', from, 'left', true);
    await s.moveActor('otis', to, 4);
    otis.play('spr_npc_otis_miller_c_idle_left');
    await s.waitSec(0.8);
    this.d.set('flag_ch3_darkroom_light_on');
    const door = w.obj('fx_school_darkroom_door_red')?.def ?? { x: 23.5 * TILE, y: 19.5 * TILE };
    s.extraLights = [{ x: door.x, y: door.y + px(6), r: px(26), red: true }];
    await s.waitSec(3);
    cam.fadeOut(200, 0, 0, 0);
    await s.waitSec(0.3);
    s.extraLights = [];
    s.writeAutoSave();
    s.hud.setVisible(true);
    s.ch3live.pool.hideHud();
    await s.titleCard(dlgText(D('ep_end')) || '第三章　完', 4);
    s.modals.closeAll();
    s.showTitle();
    cam.resetFX();
  }

  // ═════════ 小工具 ═════════
  private camTo(id: string, ms: number): void {
    const p = this.s.world?.obj(id)?.def ?? this.s.world?.parsed.objects.find((o) => o.id === id), cam = this.s.cameras.main;
    if (!p) return;
    cam.stopFollow();
    // 排水口在地图最下面，对白框会盖住人：镜头往下多看几格（框后面是黑的）
    const y = this.map === OUTSKIRTS ? p.y + 4.5 * TILE : p.y;
    if (this.map === OUTSKIRTS) cam.setBounds(0, 0, this.s.world!.w * TILE, (this.s.world!.h + 5) * TILE);
    if (ms <= 0) cam.centerOn(p.x, y); else cam.pan(p.x, y, ms, 'Sine.easeInOut');
  }
  private look(f: Member['facing']): void { for (const m of this.s.members) { m.facing = f; m.moving = false; } }
  private at(id: string, dx: number, dy: number): Pt { const m = this.s.memberById(id); return { x: (m?.x ?? 0) + px(dx), y: (m?.y ?? 0) + px(dy) }; }
  private actor(key: string, tex: string, at: Pt, dir: string | null, walk = false) { return this.s.addActor(key, tex, at, dir ? { anim: `${tex}_${walk ? 'walk' : 'idle'}_${dir}` } : {}); }
}
