// 第三章第二批（第 5～7 段）：隧道、档案室、池厅现实层。依据 ch3_mechanics §4、§7、§8、剧情交接"第三章第二批"的挂接表。
// 由 Ch3Director 转发事件；红灯和座位罗盘的规则在 scenes/ch3_lamps.ts、scenes/ch3_compass.ts。
// 和第一批一样：过场"做完没有"看 flag 或过场末尾写的变量；关键 flag / 线索 / 道具由这里补设，缺对白也走得通。
import type { GameScene } from '../scenes/GameScene';
import type { Member } from '../game/member';
import type { WObj } from '../game/world';
import type { LayerId } from '../types/data';
import type { EmpConfig } from '../game/ch2/emp';
import type { Ch3Director } from './ch3_director';
import { POOL_MAP, THEO_DARK_VAR, TUNNEL_MAP, sectionAt } from '../game/ch3/red_lamp';
import { TILE } from '../core/units';
import { DATA } from '../data';
import { runConfront, type ConfrontCard } from '../ui/confront';
import { CH3_TEXT as X, dlgText } from './ch3_text';

export const ARCHIVE_MAP = 'map_station_archive';
export const B2_MAPS = [TUNNEL_MAP, ARCHIVE_MAP, POOL_MAP];
/** 第 5 段以后能走的出口（其余一律是"只能往里走"） */
export const B2_EXITS = ['exit_tunnel_to_archive', 'exit_archive_to_tunnel', 'exit_archive_to_pool', 'exit_pool_to_archive'];
export const TUNNEL_INTRO_VAR = 'ch3_tunnel_intro';
export const TUNNEL_CAUGHT_VAR = 'var_ch3_tunnel_caught';
export const PHONE_TUNED_VAR = 'ch3_phone_tuned';
const ARCHIVE_VAR = 'ch3_archive_in', POOL_VAR = 'ch3_pool_in';
/** 第 6 段第一条推论要的卡：第二章桥上没拿过的人在这里补上 */
export const BRIDGE_FILM = 'clue_1982_bridge_film';

/** 隧道里第一次操作到谁，提醒一句他能做什么 */
export const TUNNEL_HINTS: Record<string, string> = { char_theo: 'tunnel_theo_mark', char_june: 'tunnel_june_hint', char_felix: 'tunnel_felix_barrel', char_marlene: 'tunnel_marlene_bulb', char_wren: 'tunnel_wren_lamp' };
/** 只播一段对白的物件：[对白, 线索?] */
const LOOK: Record<string, string> = {
  inspect_tunnel_pump_room: 'tunnel_pump_room', inspect_tunnel_pipes: 'tunnel_pipes', inspect_tunnel_whiteboard: 'tunnel_whiteboard',
  door_tunnel_boiler_locked: 'door_boiler', door_tunnel_dead_end_locked: 'door_f2', door_tunnel_annex_locked: 'door_annex',
  inspect_archive_trial_record: 'trial_record', inspect_archive_fade_index: 'fade_index', inspect_archive_transfer_forms: 'transfer_forms', inspect_archive_tape_rack: 'tape_rack', door_archive_to_pool: 'archive_door_locked',
  inspect_pool_basin: 'pool_basin', inspect_pool_chairs: 'pool_chairs', inspect_pool_lamp: 'pool_lamp', door_pool_west: 'pool_door_locked',
};
const LOOK_CLUE: Record<string, string> = { inspect_tunnel_whiteboard: 'clue_wed_schedule', inspect_archive_trial_record: 'clue_trial_record_open', inspect_archive_fade_index: 'clue_fade_index', inspect_archive_transfer_forms: 'clue_transfer_forms' };
const FORKS = [
  { trg: 'trg_tunnel_fork_1', n: 1, dlg: 'pa_call_1', radio: 'radio_ch3_wren_fork_1' },
  { trg: 'trg_tunnel_fork_2', n: 2, dlg: 'pa_fork_2', radio: 'radio_ch3_wren_fork_2' },
];
const TALK_AT: Record<string, string> = { char_theo: 'spawn_pool_real_theo', char_june: 'spawn_pool_talk_2', char_felix: 'spawn_pool_talk_3', char_marlene: 'spawn_pool_talk_4', char_wren: 'spawn_pool_talk_5' };
const D = (id: string): string => `dlg_ch3_${id}`;

export type GuideTarget = { obj: string; map: string; object: string } | null;
/** 走廊里下一步该去哪：现实层是本段那盏灯（段 C 是读卡门），暗面是还没走过的出口灯 */
export function tunnelNext(layer: LayerId, tx: number, keyOpen: boolean, lamp2: { state?: unknown; charges?: unknown } | undefined): string {
  if (!keyOpen) return 'door_pump_key';
  if (layer === 'layer_dark') return Number(lamp2?.charges ?? 2) >= 2 ? 'lamp_red_gate_2' : 'lamp_red_gate_3';
  return { A: 'lamp_red_gate_1', B: 'lamp_red_gate_2', C: 'door_archive_reader' }[sectionAt(tx)];
}
/** 进图时把第一条推论要的底片线索补上（不弹提示） */
export function ensureBridgeFilm(clues: string[]): void { if (!clues.includes(BRIDGE_FILM)) clues.push(BRIDGE_FILM); }

export class Ch3B2 {
  constructor(private d: Ch3Director) {}
  private get s(): GameScene { return this.d.s; }
  private get st() { return this.d.st; }
  private get map(): string | undefined { return this.s.world?.id; }
  private flag(f: string): boolean { return this.st.hasFlag(f); }
  private v(k: string): number { return Number(this.st.getVar(k) ?? 0); }
  private dlg = (id: string): Promise<boolean> => this.d.dlg(id);
  private sub(id: string, sec = 4): void { const t = dlgText(D(id)); if (t) this.s.hud.subtitle(t, sec); }
  private once(k: string): boolean { return this.d.c.once(`ch3_${k}`); }
  private near(id: string, tiles: number, m: Member = this.s.active): boolean { const o = this.s.world?.obj(id); return !!o && Math.hypot(o.def.x - m.x, o.def.y - m.y) <= tiles * TILE; }

  // ═════════ 进图 ═════════
  /** 水泵房 → 隧道 */
  async toTunnel(): Promise<void> {
    const s = this.s, cam = s.cameras.main;
    if (this.map === TUNNEL_MAP) return; // 撬门和踩出口可能前后脚各触发一次
    cam.fadeOut(400, 0, 0, 0);
    await s.waitSec(0.5);
    s.loadMap(TUNNEL_MAP, 'spawn_tunnel_a', 'layer_real');
    cam.fadeIn(400, 0, 0, 0);
  }
  onMapLoaded(mapId: string): void {
    const s = this.s;
    s.todOverride = 'night';
    ensureBridgeFilm(this.st.d.clues);
    if (mapId === TUNNEL_MAP) {
      this.soda();
      if (this.st.getVar(THEO_DARK_VAR) == null) this.st.setVar(THEO_DARK_VAR, 0); // 快照里得有它，被抓后才回滚得回去
      if (this.st.d.objectives.active.includes('obj_ch3_gate')) this.st.completeObjective('obj_ch3_gate'); // 不然指引会指回外面的泵房
      if (!this.flag('flag_ch3_red_lamp_route_done')) this.st.addObjective('obj_ch3_tunnel');
      if (!this.v(TUNNEL_INTRO_VAR)) {
        s.setStrain('char_wren', 30, 'at_most');
        if (this.flag('flag_ch3_key_door_open')) this.d.enter('tunnel_intro', () => this.tunnelIntro()); // 第一批的结尾存档：门已经开过了
      }
    }
    if (mapId === ARCHIVE_MAP && !this.v(ARCHIVE_VAR)) {
      s.setStrain('char_wren', 40, 'at_most');
      this.d.enter('archive_in', async () => { await this.dlg('archive_enter'); this.sub('archive_cp'); this.st.setVar(ARCHIVE_VAR, 1); s.setCheckpoint('cp_archive'); });
    } else if (mapId === ARCHIVE_MAP) this.archiveProgress();
    if (mapId === POOL_MAP) {
      if (this.flag('flag_ch3_split')) this.d.enter('batch_end', () => this.batchEnd());
      else if (this.flag('flag_ch3_fenn_met')) this.d.enter('pool_talk', () => this.poolTalk());
      else if (!this.v(POOL_VAR)) {
        s.setStrain('char_wren', 30, 'at_most');
        this.d.enter('pool_in', async () => { this.camTo('cam_pool_real_wide', 1600); await this.dlg('pool_arrive'); s.follow(s.active, 0.2); this.sub('pool_cp'); this.st.setVar(POOL_VAR, 1); s.setCheckpoint('cp_pool_real'); });
      }
    }
  }
  private soda(): void { this.st.applyEffect({ type: 'ensure_item', item: 'item_soda', count: 2 }); }
  /** 走进检查点、存快照之前：保底的汽水要进快照 */
  beforeCheckpoint(id: string): void { if (id.startsWith('cp_tunnel_')) this.soda(); }

  // ═════════ 第 5 段 隧道 ═════════
  readerOpen(o: WObj): boolean { return this.flag(o.def.id === 'door_pump_key' ? 'flag_ch3_key_door_open' : 'flag_ch3_archive_door_open'); }
  private async keyDoor(): Promise<void> {
    const badge = this.st.itemCount('item_daniel_badge_active') > 0;
    await this.dlg(badge ? 'pump_door_badge' : this.flag('flag_ch3_gate_late') ? 'pump_door_nobadge_late' : 'pump_door_nobadge');
    for (const it of ['item_daniel_badge_active', 'item_daniel_badge']) if (this.st.itemCount(it) > 0) this.st.removeItem(it);
    this.d.set('flag_ch3_key_door_open');
    await this.dlg('gate_entered');
    this.d.set('flag_ch3_gate_entered');
    await this.tunnelIntro();
  }
  private async tunnelIntro(): Promise<void> {
    await this.dlg('tunnel_enter');
    await this.dlg(this.d.route === 'A' ? 'tunnel_radio_a' : 'tunnel_radio_b');
    await this.dlg('tunnel_plates');
    this.sub('tunnel_cp_1');
    this.st.setVar(TUNNEL_INTRO_VAR, 1);
    this.s.setCheckpoint('cp_tunnel_1');
  }
  private async archiveDoor(): Promise<void> {
    if (!(this.st.itemCount('item_hess_badge') > 0 && await this.dlg('archive_door_badge'))) {
      await this.dlg('archive_door_june');
      await this.s.waitSec(3); // 琼蒙读卡器
    }
    this.d.set('flag_ch3_archive_door_open'); this.d.set('flag_ch3_red_lamp_route_done');
    this.d.clue('clue_tunnel_route');
    this.d.objective('obj_ch3_archive');
    await this.s.transitionTo(ARCHIVE_MAP, 'spawn_archive_in', 'layer_real');
  }
  private forkPassed(n: number): boolean {
    const w = this.s.world!;
    if (n === 1) return w.obj('lamp_red_gate_1')?.s.state !== 'off';
    return this.flag('flag_ch3_archive_door_open') || (this.s.active.layer === 'layer_real' && this.s.active.x < 9 * TILE);
  }
  /** 岔口：雷恩和至少一名队友在同一层走进来才响；被抓回来以后接着按 45 秒重复 */
  private forks(): void {
    const s = this.s, w = s.world!, c = s.ch3live.compass, a = s.active;
    for (const f of FORKS) {
      const key = `ch3_fork_${f.n}`, st = this.v(key);
      if (st === 2) continue;
      if (st === 1 && this.forkPassed(f.n) && !c.busy) { this.st.setVar(key, 2); if (c.fork?.id === f.trg) c.fork = null; continue; }
      if (c.fork || a.layer !== 'layer_real') continue;
      const t = w.parsed.triggers.find((z) => z.id === f.trg), wr = s.memberById('char_wren');
      if (!t || !wr || wr.layer !== a.layer || wr.collapse > 0 || !s.members.some((m) => m !== wr && m.layer === wr.layer)) continue;
      if (!(a.x >= t.left && a.x < t.left + t.w && a.y >= t.top && a.y < t.top + t.h)) continue;
      const goal = w.obj(String(t.props.pull_to));
      if (!goal) continue;
      const begin = () => c.startFork({ id: f.trg, goal: { x: goal.def.x, y: goal.def.y }, call: { x: (Number(t.props.call_x) + 0.5) * TILE, y: (Number(t.props.call_y) + 0.5) * TILE }, repeatS: Number(t.props.repeat_every_s ?? 45), radio: f.radio });
      if (st === 1) { begin(); return; }
      this.d.enter(key, async () => {
        await this.dlg(f.dlg);
        if (f.n === 1) { this.d.set('flag_ch3_pa_call_1'); this.d.set('flag_ch3_wren_used_reflex_compass'); }
        this.st.setVar(key, 1);
        begin();
      });
      return;
    }
  }
  private tunnelUpdate(): void {
    const s = this.s, a = s.active;
    if (!this.v(TUNNEL_INTRO_VAR) || s.crossingNow || s.catchingNow) return; // 穿灯过场播完、没被抓住时才说话
    this.forks();
    if (s.cutscene > 0 || s.ch3live.compass.busy) return;
    const say = (k: string, id: string): void => { this.d.enter(k, async () => { await this.dlg(id); this.once(k); }); };
    const fresh = (k: string): boolean => !this.st.getVar(`ev_ch3_${k}`);
    if (a.layer === 'layer_real') {
      if (fresh('lamp_teach') && s.world!.obj('lamp_red_gate_1')?.s.state === 'off' && this.near('lamp_red_gate_1', 3.5)) { say('lamp_teach', 'tunnel_lamp_teach'); return; }
      if (fresh('late_guard') && this.flag('flag_ch3_gate_late') && a.x < 19 * TILE && a.x > 10 * TILE) { say('late_guard', 'tunnel_late_guard'); return; }
      if (fresh('b_guard') && this.d.route === 'B' && a.x < 10 * TILE) { say('b_guard', 'tunnel_b_guard'); return; }
    } else if (fresh('lamp_dark') && s.world!.obj('lamp_red_gate_2')?.s.state === 'off' && this.near('lamp_red_gate_2', 4)) { say('lamp_dark', 'tunnel_lamp_dark'); return; }
    const key = `ch3_tunnel_hint_${a.id}`;
    if (!this.st.getVar(key) && TUNNEL_HINTS[a.id]) { this.st.setVar(key, 1); this.sub(TUNNEL_HINTS[a.id], 5); }
  }
  onGateCrossed(o: WObj, to: LayerId): void {
    if (this.map !== TUNNEL_MAP) return;
    if (to === 'layer_dark') {
      const theo = this.s.memberById('char_theo')?.layer === 'layer_dark';
      const first = !this.st.getVar('ev_ch3_cross_first'), t1 = theo && !this.st.getVar('ev_ch3_theo_dark');
      if (first || t1) this.d.enter('cross_first', async () => { if (first) { await this.dlg('tunnel_cross_first'); this.once('cross_first'); } if (t1) { await this.dlg('tunnel_theo_dark'); this.once('theo_dark'); } });
      return;
    }
    if (o.def.id === 'lamp_red_gate_2') this.d.enter('lamp_two', async () => { if (!this.st.getVar('ev_ch3_lamp_two')) { await this.dlg('tunnel_lamp_two'); this.once('lamp_two'); } this.sub('tunnel_cp_2'); });
    if (o.def.id === 'lamp_red_gate_3') this.sub('tunnel_cp_3');
  }
  onKneel(): void { if (this.map === TUNNEL_MAP && this.once('kneel')) this.sub('tunnel_kneel', 5); }

  guideTarget(t: GuideTarget): GuideTarget {
    if (t?.obj === 'obj_ch3_tunnel' && this.map === TUNNEL_MAP) { const a = this.s.active; return { ...t, object: tunnelNext(a.layer, Math.floor(a.x / TILE), this.flag('flag_ch3_key_door_open'), this.s.world?.obj('lamp_red_gate_2')?.s) }; }
    if (t?.obj === 'obj_ch3_archive' && this.map === ARCHIVE_MAP) {
      const c = (x: string) => this.st.hasClue(x);
      const next = !c('clue_trial_record_open') ? 'inspect_archive_trial_record' : !c('clue_fade_index') ? 'inspect_archive_fade_index' : !c('clue_transfer_forms') ? 'inspect_archive_transfer_forms'
        : !this.flag('flag_ch3_archive_tapes_seen') ? 'inspect_archive_tape_rack' : !c('clue_nora_tape') ? 'device_archive_reel_deck' : !this.flag('flag_ch3_ezra_call_done') ? 'device_archive_red_phone' : null;
      return next ? { ...t, object: next } : null; // 剩下的在线索板上做
    }
    return t;
  }

  // ═════════ 看守、切人、窥视 ═════════
  watcherEnabled(): boolean { const L = this.s.ch3live; return this.map === TUNNEL_MAP && this.s.active.layer === 'layer_real' && !L.compass.busy && !L.lamps.graceOn && !this.s.crossingNow; }
  onSpotted(): void {
    const s = this.s;
    this.d.enter('spotted', async () => {
      this.st.incVar(TUNNEL_CAUGHT_VAR);
      this.sub(`tunnel_spotted_${Math.min(3, this.v(TUNNEL_CAUGHT_VAR))}`);
      await s.waitSec(1.5);
      s.cameras.main.fadeOut(200, 0, 0, 0);
      await s.waitSec(0.3);
      s.restoreCheckpoint(null, null);
      s.cameras.main.fadeIn(300, 0, 0, 0);
    });
  }
  onCheckpointRestored(caught: string | null): void {
    if (!caught || this.map !== TUNNEL_MAP) return;
    this.st.incVar('var_ch3_tunnel_dark_caught');
    this.sub(`tunnel_caught_${Math.min(2, this.v('var_ch3_tunnel_dark_caught'))}`);
  }
  switchBlock(target: string): string | null {
    const c = this.s.ch3live.compass;
    return c.busy ? (!c.canSwitch ? X.seat_theo_only : target === 'char_wren' ? X.seat_wren_locked : null) : null;
  }
  peekBlock(m: Member): string | null { return this.map === POOL_MAP && m.id === 'char_theo' ? dlgText(D('pool_theo_no_peek')) : null; }
  /** 池厅的红灯：分队之前只能看 */
  lampLocked(o: WObj): boolean { return o.def.id === 'lamp_red_gate_pool'; }

  // ═════════ 第 6 段 档案室 ═════════
  /** 红色电话：琼找到频率以后，雷恩才推得动 */
  empFor(o: WObj): EmpConfig | null {
    if (o.def.id !== 'device_archive_red_phone' || !this.v(PHONE_TUNED_VAR) || this.flag('flag_ch3_ezra_call_done')) return null;
    return { class: 'small', effect: 'mute', consent: null };
  }
  onEmp(o: WObj): void { if (o.def.id === 'device_archive_red_phone' && !this.flag('flag_ch3_ezra_call_done')) this.d.enter('ezra_call', () => this.ezraCall()); }
  /** 琼调频完：开盘机、电话 */
  onTuned(m: Member): boolean {
    if (this.map !== ARCHIVE_MAP) return false;
    if (this.near('device_archive_reel_deck', 3, m) && this.flag('flag_ch3_archive_tapes_seen') && !this.st.hasClue('clue_nora_tape')) {
      this.d.enter('nora', async () => { await this.dlg('nora_tape'); this.d.clue('clue_nora_tape'); this.archiveProgress(); });
      return true;
    }
    if (this.near('device_archive_red_phone', 3, m) && this.st.hasClue('clue_nora_tape') && !this.flag('flag_ch3_ezra_call_done')) {
      this.st.setVar(PHONE_TUNED_VAR, 1);
      this.s.hud.subtitle(X.tune_done, 4);
      return true;
    }
    return false;
  }
  private async ezraCall(): Promise<void> {
    await this.dlg('phone_connect');
    await this.dlg('ezra_call');
    this.d.item('item_ezra_pool_map'); this.d.clue('clue_ezra_pool_map');
    this.d.set('flag_ch3_ezra_call_done');
    this.archiveProgress();
  }
  /** 四张输入卡齐了提醒一次；推论和电话都做完就是第二次口令 */
  archiveProgress(): void {
    if (this.map !== ARCHIVE_MAP || this.flag('flag_ch3_archive_done')) return;
    if (this.flag('flag_ch3_deduced_close')) {
      if (this.flag('flag_ch3_ezra_call_done')) this.d.enter('pa2', () => this.pa2(), (f) => this.d.c.later(f));
      else this.s.hud.toast(X.phone_left);
      return;
    }
    if (!this.flag('flag_ch3_deduced_cable') && DATA.deductions.deduce_seven_are_shutter_cable.inputs.every((c) => this.st.hasClue(c)) && !this.st.getVar('ev_ch3_deduce_prompt'))
      this.d.enter('deduce_prompt', async () => { await this.dlg('archive_deduce_prompt'); this.once('deduce_prompt'); }, (f) => this.d.c.later(f));
  }
  private async pa2(): Promise<void> {
    await this.dlg('pa_call_2');
    this.d.set('flag_ch3_pa_call_2'); this.d.set('flag_ch3_archive_done');
    this.d.objective('obj_ch3_pool_talk');
    this.s.setCheckpoint('cp_archive');
  }
  private deck(): string { return !this.flag('flag_ch3_archive_tapes_seen') ? 'deck_locked' : ''; }

  // ═════════ 互动 ═════════
  onInteract(o: WObj): boolean {
    const id = o.def.id, s = this.s;
    if (!B2_MAPS.includes(this.map ?? '')) return false;
    const play = (d: string): true => { this.d.c.cut(async () => { await this.dlg(d); }); return true; };
    if (id === 'door_pump_key') { this.d.enter('key_door', () => this.keyDoor()); return true; }
    if (id === 'door_archive_reader') { this.d.enter('archive_door', () => this.archiveDoor()); return true; }
    if (o.def.type === 'rest_spot' && this.once('rest')) return play('tunnel_rest');
    if (id === 'device_archive_reel_deck') {
      const k = this.deck();
      if (k) return play(k);
      s.say(this.st.hasClue('clue_nora_tape') ? '第三盘带子还装在上面。' : X.deck_tune);
      return true;
    }
    if (id === 'device_archive_red_phone') {
      if (this.flag('flag_ch3_ezra_call_done')) return play('phone_after');
      if (!this.st.hasClue('clue_nora_tape')) return play('phone_locked');
      s.say(this.v(PHONE_TUNED_VAR) ? X.phone_emp : X.tune_first);
      return true;
    }
    if (id === 'lamp_red_gate_pool') { if (s.active.id === 'char_theo') { this.sub('pool_theo_forbid'); return true; } return play('pool_red_lamp'); }
    if (LOOK[id]) {
      this.d.c.cut(async () => {
        await this.dlg(LOOK[id]);
        if (id === 'inspect_archive_fade_index') await this.dlg(this.flag('flag_theo_shows_fingers') ? 'fade_theo_known' : 'fade_theo_hidden');
        if (id === 'inspect_archive_tape_rack') this.d.set('flag_ch3_archive_tapes_seen');
        if (LOOK_CLUE[id]) this.d.clue(LOOK_CLUE[id]);
        this.archiveProgress();
      });
      return true;
    }
    return false;
  }
  onEcho(o: WObj): void { if (o.def.id === 'echo_archive_line_zero') this.d.c.cut(async () => { await this.dlg('line_zero'); }); }
  onFlag(id: string): void { if (id === 'flag_ch3_deduced_close') this.archiveProgress(); }

  // ═════════ 第 7 段 池厅 ═════════
  onTrigger(id: string): void { if (id === 'trg_pool_fenn_talk' && this.v(POOL_VAR) && !this.flag('flag_ch3_split')) this.d.enter('pool_talk', () => this.poolTalk()); }
  private camTo(id: string, ms = 700): void {
    const p = this.s.world?.obj(id)?.def ?? this.s.world?.parsed.objects.find((o) => o.id === id), cam = this.s.cameras.main;
    if (!p) return;
    cam.stopFollow();
    cam.pan(p.x, p.y, ms, 'Sine.easeInOut');
  }
  private stand(at: Record<string, string>): void {
    for (const [id, sp] of Object.entries(at)) { const m = this.s.memberById(id); if (!m) continue; if (m.hidden) this.s.leaveHide(m); this.s.placeMember(id, sp, 'wait', 'layer_real'); m.facing = 'up'; m.moving = false; }
  }
  /** 读档停在谈话中间时：费恩谈过了就从对质接，对质过了就从口令接 */
  private async poolTalk(): Promise<void> {
    const s = this.s;
    s.forceActive('char_theo');
    this.stand(TALK_AT);
    this.camTo('cam_pool_real_talk');
    if (!this.flag('flag_ch3_fenn_met')) {
      for (const d of ['fenn_talk', 'fenn_offer']) await this.dlg(d);
      await this.dlg(this.flag('flag_fenn_saw_fingers') ? 'fenn_hand_again' : 'fenn_hand_first');
      await this.dlg('fenn_daniel');
      this.d.set('flag_ch3_fenn_met');
    }
    if (!this.flag('flag_ch3_demo_rebuttal_done')) await this.confront('confront_demo');
    await this.dlg('fenn_codeword');
    const seat = s.world?.obj('seat_goal_pool')?.def;
    const held = seat ? await this.d.handOver(() => s.ch3live.compass.poolHold(seat)) : false;
    this.stand({ char_theo: 'spawn_pool_real_theo' });
    if (held) {
      this.d.set('flag_ch3_theo_held_wren');
      await this.dlg('seat_theo_held');
      await this.dlg('seat_theo_felix'); await this.dlg('seat_theo_again');
    } else await this.dlg('seat_theo_unheld');
    for (const d of ['seat_no', 'seat_no_card', 'seat_no_trade', 'fenn_minute']) await this.dlg(d);
    await this.vote();
  }
  /** 对质面板：第三批两轮正式对质用同一个入口，换 ID 就行 */
  async confront(id: string): Promise<number> {
    const def = DATA.confrontations[id], s = this.s;
    if (!def) return 0;
    const cards = (): ConfrontCard[] => [
      ...this.st.d.clues.map((c) => { const t = this.st.clueDetail(c); return { id: c, title: t.title, type: '线索', summary: t.summary, detail: t.detail, image: DATA.clues[c]?.image }; }),
      ...this.st.d.deductions.filter((x) => DATA.deductions[x]).map((x) => ({ id: x, title: DATA.deductions[x].title, type: '推论', summary: '你们自己连出来的。', detail: '' })),
    ].reverse(); // 新拿到的排前面：第三章的卡不用翻过前两章的
    return runConfront({
      modals: s.modals, cards, play: (d) => this.d.c.dlg(d), line: dlgText, ensureClue: (c) => this.d.clue(c), toast: (t) => s.hud.toast(t), setVar: (k, n) => this.st.setVar(k, n),
      effects: (list, _misses) => this.st.applyEffects(list as never),
    }, def);
  }
  private async vote(): Promise<void> {
    const s = this.s, cam = s.cameras.main;
    cam.fadeOut(300, 0, 0, 0);
    await s.waitSec(0.4);
    this.stand(Object.fromEntries(s.members.map((m, i) => [m.id, `spawn_pool_vote_${i + 1}`])));
    s.follow(s.active, 0.2);
    cam.fadeIn(300, 0, 0, 0);
    for (const d of ['pool_vote', 'pool_move', 'pool_refuse']) await this.dlg(d);
    this.d.set('flag_ch3_theo_vote_called'); this.d.set('flag_ch3_fenn_offer_refused');
    await this.dlg('pool_split');
    this.d.objective('obj_ch3_pool_stop');
    await this.splitCross();
    this.d.set('flag_ch3_split');
    await this.batchEnd();
  }
  /** 四个人过红灯，西奥留在主座前 */
  private async splitCross(): Promise<void> {
    const s = this.s, lamp = s.world?.obj('lamp_red_gate_pool');
    this.stand({ char_theo: 'spawn_pool_vote_1' });
    s.forceActive('char_wren');
    const four = s.members.filter((m) => m.id !== 'char_theo');
    if (lamp && s.ch3live.lamps.usable(lamp)) {
      s.crossGate(lamp, true, four);
      for (let i = 0; i < 60 && s.crossingNow; i++) await s.waitSec(0.1);
    }
    this.stand({ char_theo: 'spawn_pool_real_theo' });
    four.forEach((m, i) => s.placeMember(m.id, `spawn_pool_dark_${i + 1}`, m === s.active ? undefined : 'wait', 'layer_dark'));
    await s.waitSec(1.2);
  }
  /** 第二批的结尾：存档 → 字卡 → 标题。第 8 段从这个存档接：四人在暗面、西奥在主座前、flag_ch3_split 已设 */
  private async batchEnd(): Promise<void> {
    const s = this.s;
    s.cameras.main.fadeOut(500, 0, 0, 0);
    await s.waitSec(0.6);
    s.setCheckpoint('cp_ch3_batch2_end');
    await s.titleCard(X.card_batch_end, 6);
    s.modals.closeAll();
    s.showTitle();
    s.cameras.main.resetFX();
  }

  update(): void { if (this.map === TUNNEL_MAP) this.tunnelUpdate(); }
}
