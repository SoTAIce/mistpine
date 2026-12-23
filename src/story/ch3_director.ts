// 第三章剧情导演（第一批：序章、第 1～4 段）。依据 ch3_mechanics §6、§8.2、§11、§12、§15.2，ch3_levels §4.1～§4.6、§9.2。
// 对白 ID 见 DLG；没有交付的 ID 自动跳过，关键 flag / 线索 / 道具由导演补设，所以缺对白也走得通。
// 过场的"做完没有"一律看 flag 或过场末尾才写的变量：进图自动存档在过场之前，用 once 会读档后不再开始（P-18）。
import type { GameScene } from '../scenes/GameScene';
import type { WObj } from '../game/world';
import type { Watcher } from '../game/watcher';
import { FENN_NPCS, GRAY_NIGHT_DOORS, type Ch2DirectorCtx } from './ch2_director';
import { CLOCK_CAUGHT_VAR, GATE_MAP } from '../scenes/ch3_live';
import { CH3_TEXT as X } from './ch3_text';
import { DATA } from '../data';


export const DLG = {
  prologue_open: 'dlg_ch3_prologue_open', prologue_names: 'dlg_ch3_prologue_names', symbols_right: 'dlg_ch3_prologue_symbols_right', symbols_assisted: 'dlg_ch3_prologue_symbols_assisted', prologue_end: 'dlg_ch3_prologue_end',
  backroom_open: 'dlg_ch3_backroom_open', seat_intro: 'dlg_ch3_seat_intro', seat_miss: 'dlg_ch3_seat_miss', seat_held: 'dlg_ch3_seat_held', backroom_a: 'dlg_ch3_backroom_a', backroom_b: 'dlg_ch3_backroom_b', backroom_plan: 'dlg_ch3_backroom_plan',
  cabinet: 'dlg_ch3_photo_cabinet', darkroom_intro: 'dlg_ch3_darkroom_intro', darkroom_after: 'dlg_ch3_darkroom_after',
  hardware: 'dlg_ch3_hardware_marlene', toolbox: 'dlg_ch3_toolbox_open', desk: 'dlg_ch3_ezra_desk', gloves: 'dlg_ch3_ruth_gloves', plan: 'dlg_ch3_plan_set',
  gus: 'dlg_ch3_dusk_gus', squad: 'dlg_ch3_squad', pickup: 'dlg_ch3_pickup', road_a: 'dlg_ch3_road_a', roadblock: 'dlg_ch3_roadblock_b',
  lydia: 'dlg_ch3_lydia_gate', key_door: 'dlg_ch3_key_door', key_door_nobadge: 'dlg_ch3_key_door_nobadge',
} as const;

export const TEAM5 = ['char_theo', 'char_june', 'char_felix', 'char_wren', 'char_marlene'];
export const TEAM4 = TEAM5.slice(0, 4);
export const PROLOGUE_VAR = 'ch3_prologue';
export const SEG1_DONE_VAR = 'ch3_seg1_done';
export const DUSK_VAR = 'ch3_dusk';
export const SQUAD_VAR = 'ch3_squad_done';
export const TOOLBOX_CODE = '1020';
export const PUMP_EXIT = 'exit_outskirts_pump_to_tunnel';
const TOOLBOX_IDS = ['inspect_hess_toolbox', 'device_hess_toolbox'];
const COUNTER_IDS = ['npc_marlene', 'inspect_hardware_counter', 'inspect_hardware_ledger'];
/** 第 2 段能去的地方：三处调查、后屋（格雷家在主街东端） */
const SEG2_EXITS = ['exit_main_street_to_backroom', 'exit_main_street_to_photo_shop', 'exit_main_street_to_hardware', 'exit_main_street_to_gray_house'];
/** 第二章留在旧图上、第三章不该再出现的对象（关卡 §9.2 P9） */
export const CH2_LEFTOVERS = [...FENN_NPCS, 'hide_spot_fenn_cabinet', 'hide_spot_fenn_pool', 'hide_spot_fenn_vent', 'hide_spot_fenn_bar', 'npc_neighbor_watcher'];

type Has = (f: string) => boolean;
/** 第三章状态：第二章的 flag 还在，所以必须先于 ch2Active 判断 */
export function ch3Active(flag: Has, getVar: (v: string) => unknown): boolean { return flag('flag_ch3_start') || flag('flag_ch3_prologue_done') || !!getVar(PROLOGUE_VAR); }
/** 第二章通关、还没进第三章的存档：标题"继续"直接进第三章 */
export function isCh2FinishedSave(flags: Record<string, unknown> | undefined, vars: Record<string, unknown> | undefined): boolean {
  const f = flags ?? {};
  return !!f.flag_ch2_complete && !ch3Active((x) => !!f[x], (v) => (vars ?? {})[v]);
}
/** 第 2 段三处都做完（顺序不限） */
export function seg2Sites(flag: Has): boolean { return flag('flag_ch3_roll_developed') && flag('flag_ch3_toolbox_open') && flag('flag_ch3_ezra_rule_found'); }
/** 第 2 段门控：三处 + 推论 */
export function seg2Done(flag: Has): boolean { return seg2Sites(flag) && flag('flag_ch3_deduced_stop'); }
/** 出口拦不拦：返回提示；null = 放行 */
export function ch3ExitBlock(id: string, flag: Has): string | null {
  if (flag('flag_ch3_departed')) return id === PUMP_EXIT ? null : X.gate_closed;
  if (flag('flag_ch3_plan_set')) return '大家都在等着上车。';
  if (id === 'exit_backroom_to_main_street') return seg2Sites(flag) && !flag('flag_ch3_deduced_stop') ? X.link_hint : null;
  if (id.startsWith('exit_main_street_') && !SEG2_EXITS.includes(id)) return X.plan_block;
  return null;
}

export class Ch3Director {
  constructor(private c: Ch2DirectorCtx) {}
  private get s(): GameScene { return this.c.s; }
  private get st() { return this.c.s.state; }
  private flag = (f: string): boolean => this.st.hasFlag(f);
  private get route(): 'A' | 'B' { return this.flag('flag_ch1_keep_secret') ? 'B' : 'A'; }
  private set(f: string): void { if (!this.flag(f)) this.st.setFlag(f); }
  private clue(id: string): void { if (!this.st.hasClue(id)) this.st.giveClue(id); }
  private item(id: string): void { if (this.st.itemCount(id) <= 0) this.st.giveItem(id); }
  private objective(id: string): void { if (DATA.objectives[id]) this.st.addObjective(id); }
  /** 正在跑的入场过场（只在内存里，读档后能重新开始） */
  private entering = new Set<string>();
  reset(): void { this.entering.clear(); }
  private enter(key: string, fn: () => Promise<void>, run: (fn: () => Promise<void>) => void = (f) => this.c.cut(f)): void {
    if (this.entering.has(key)) return;
    this.entering.add(key);
    run(async () => { try { await fn(); } finally { this.entering.delete(key); } });
  }
  /** 过场中间的一段可操作（练习牵手）：放开操作，导演仍算忙，出口不放行 */
  private async handOver<T>(fn: () => Promise<T>): Promise<T> {
    this.s.cutscene = Math.max(0, this.s.cutscene - 1);
    const r = await fn();
    this.s.cutscene++;
    return r;
  }

  onMapLoaded(mapId: string): void {
    const s = this.s;
    s.todOverride = null;
    s.forceRoster(undefined, undefined);
    for (const id of CH2_LEFTOVERS) if (s.world?.obj(id)) s.world.removeObject(id);
    s.rebuildWatchers();
    // 上车以前停在别的图、或者读了定计划那一刻的档：接着去傍晚
    if (this.flag('flag_ch3_plan_set') && !this.flag('flag_ch3_departed') && !(mapId === 'map_main_street' && this.st.getVar(DUSK_VAR))) { this.enter('dusk', () => this.dusk()); return; }
    if (this.flag('flag_ch3_departed') && mapId !== GATE_MAP) { this.enter('north', () => this.toGate()); return; }
    switch (mapId) {
      case 'map_backroom':
        s.world?.setObj('door_backroom_back', { open: true });
        if (!this.st.getVar(SEG1_DONE_VAR)) this.enter('seg1', () => this.opening());
        else this.maybePlan((f) => this.c.cut(f));
        break;
      case 'map_gray_house':
        // B 线夜里锁的门在第三章白天是开着的
        for (const id of Object.keys(GRAY_NIGHT_DOORS)) if (s.world?.obj(id)) s.world.setObj(id, { open: true });
        break;
      case 'map_main_street':
        if (this.flag('flag_ch3_plan_set')) { s.todOverride = 'dusk'; this.objective('obj_ch3_gate'); if (!this.st.getVar(SQUAD_VAR)) this.enter('squad', () => this.squad()); }
        break;
      case GATE_MAP:
        if (this.flag('flag_ch3_gate_entered')) this.enter('batch_end', () => this.batchEnd());
        else if (!this.flag('flag_ch3_gate_open_card')) this.enter('lydia', () => this.lydia());
        break;
    }
  }

  // ═════════ 序章 + 第 1 段 ═════════
  private async opening(): Promise<void> {
    const s = this.s, cam = s.cameras.main;
    if (!this.flag('flag_ch3_prologue_done')) {
      cam.fadeOut(0, 0, 0, 0);
      s.hud.setVisible(false);
      await this.c.dlg(DLG.prologue_open);
      await s.ch3live.breath();
      await this.c.dlg(DLG.prologue_names);
      const { r, first } = await s.ch3live.symbols();
      this.st.setVar('var_ch3_symbols', first.join(','));
      this.set(r === 'right' ? 'flag_ch3_symbols_right' : 'flag_ch3_symbols_assisted');
      this.set('flag_ch3_prologue_symbols');
      await this.c.dlg(r === 'right' ? DLG.symbols_right : DLG.symbols_assisted);
      await this.c.dlg(DLG.prologue_end);
      this.set('flag_ch3_prologue_done');
      s.hud.setVisible(true);
      await s.titleCard(X.card_title, 3.5);
      await s.titleCard(X.card_tuesday, 2);
      cam.fadeIn(600, 0, 0, 0);
    }
    this.set('flag_ch3_start');
    for (const id of TEAM5) s.placeMember(id, `spawn_ch3_backroom_${id.slice(5)}`, 'wait');
    s.forceActive('char_theo');
    s.setStrain('char_wren', 70, 'set');
    await this.c.dlg(DLG.backroom_open);
    this.set('flag_ch3_theo_fade_root');
    if (!this.flag('flag_ch3_seat_practice_done')) {
      await this.c.dlg(DLG.seat_intro);
      s.forceActive('char_theo');
      const r = await this.handOver(() => s.ch3live.practice(() => this.c.dlg(DLG.seat_miss).then(() => {})));
      this.st.setVar('var_ch3_seat_tries', r.tries);
      await this.c.dlg(DLG.seat_held);
      this.set('flag_ch3_seat_practice_done');
    }
    await this.c.dlg(this.route === 'A' ? DLG.backroom_a : DLG.backroom_b);
    this.set(this.route === 'A' ? 'flag_ch3_guardian_signed' : 'flag_ch3_no_guardian');
    await this.c.dlg(DLG.backroom_plan);
    // 第 2 段：玛琳先回五金店，工具箱打开后再入队
    s.setRoster(TEAM4, 'char_theo');
    for (const m of s.members) if (m !== s.active) m.mode = 'follow';
    s.setStrain('char_wren', 20, 'at_most');
    this.objective('obj_ch3_prepare');
    this.st.setVar(SEG1_DONE_VAR, 1);
    s.setCheckpoint('cp_backroom');
  }

  // ═════════ 第 2 段 ═════════
  private maybePlan(run: (fn: () => Promise<void>) => void): void {
    if (this.s.world?.id !== 'map_backroom' || !seg2Done(this.flag) || this.flag('flag_ch3_plan_set')) return;
    this.enter('plan', async () => { await this.c.dlg(DLG.plan); this.set('flag_ch3_plan_set'); await this.dusk(); }, run);
  }
  /** 一处做完：三处都齐了就提示下一步 */
  private siteDone(): void {
    if (seg2Sites(this.flag)) this.s.hud.toast(this.flag('flag_ch3_deduced_stop') ? X.back_hint : X.link_hint);
  }
  private marleneBack(): void {
    const s = this.s;
    if (s.memberById('char_marlene')) return;
    s.setRoster(TEAM5, s.active.id);
    const m = s.memberById('char_marlene')!, q = s.world!.nearestFree(s.active.layer, { x: s.active.x, y: s.active.y + 8 }, 3);
    m.map = null; m.hidden = false; m.hide_spot_id = null; m.layer = s.active.layer; m.x = q.x; m.y = q.y; m.mode = 'follow';
    if (s.world!.obj('npc_marlene')) s.world!.removeObject('npc_marlene');
  }
  private async ledger(): Promise<void> {
    if (this.st.hasClue('clue_hess_ledger')) return;
    await this.c.dlg(DLG.hardware);
    this.clue('clue_hess_ledger');
  }
  private develop(): void {
    this.s.ch3live.openDarkroom(() => this.c.later(async () => {
      if (this.st.itemCount('item_daniel_last_roll') > 0) this.st.removeItem('item_daniel_last_roll');
      this.item('item_daniel_last_prints');
      await this.c.dlg(DLG.darkroom_after);
      this.clue('clue_stop_not_fix'); this.clue('clue_daniel_roll_names');
      this.set('flag_ch3_roll_developed');
      this.siteDone();
    }));
  }

  onInteract(o: WObj): boolean {
    const id = o.def.id, map = this.s.world?.id;
    if (map === 'map_photo_darkroom') {
      if (id === 'inspect_photo_cabinet' && !this.flag('flag_ch3_roll_developed') && this.st.itemCount('item_daniel_last_roll') <= 0) {
        this.c.cut(async () => { await this.c.dlg(DLG.cabinet); this.item('item_daniel_last_roll'); });
        return true;
      }
      if ((id === 'inspect_darkroom_trays' || id === 'inspect_photo_trays') && !this.flag('flag_ch3_roll_developed')) {
        if (this.st.itemCount('item_daniel_last_roll') <= 0) { this.s.say(X.roll_first); return true; }
        const seen = !!this.st.getVar(`seen_${DLG.darkroom_intro}`);
        this.c.cut(async () => { if (!seen) await this.c.dlg(DLG.darkroom_intro); this.develop(); });
        return true;
      }
    }
    if (map === 'map_hardware_store') {
      if (COUNTER_IDS.includes(id) && !this.st.hasClue('clue_hess_ledger')) { this.c.cut(() => this.ledger()); return true; }
      if (TOOLBOX_IDS.includes(id) && !this.flag('flag_ch3_toolbox_open')) {
        this.c.cut(async () => {
          await this.ledger();
          this.s.ch3live.openLock(String(o.def.props.code ?? TOOLBOX_CODE), (auto) => this.c.later(async () => {
            if (auto) this.s.hud.toast(X.lock_auto);
            this.s.world?.setObj(id, { state: 'open' }, this.s.viewLayer);
            await this.c.dlg(DLG.toolbox);
            this.item('item_hess_badge'); this.item('item_crowbar_marlene');
            this.set('flag_ch3_marlene_father_known');
            this.set('flag_ch3_toolbox_open');
            this.marleneBack();
            this.siteDone();
          }));
        });
        return true;
      }
    }
    if (map === 'map_gray_house' && id === 'inspect_ezra_desk' && !this.flag('flag_ch3_ezra_rule_found')) {
      this.c.cut(async () => {
        await this.c.dlg(DLG.desk);
        this.clue('clue_session_close_rule');
        if (this.route === 'A') await this.c.dlg(DLG.gloves);
        this.set('flag_ch3_ezra_rule_found');
        this.siteDone();
      });
      return true;
    }
    if (id === 'inspect_ch3_pickup' && this.flag('flag_ch3_plan_set') && !this.flag('flag_ch3_departed')) { this.enter('depart', () => this.depart()); return true; }
    return false;
  }

  // ═════════ 第 3 段 ═════════
  private async cardTo(card: string, map: string, spawns: string[]): Promise<void> {
    const s = this.s, cam = s.cameras.main;
    cam.fadeOut(500, 0, 0, 0);
    await s.waitSec(0.6);
    await s.titleCard(card, 2.2);
    s.setBikeOff();
    const raw = JSON.stringify(DATA.maps[map] ?? '');
    s.loadMap(map, spawns.find((x) => raw.includes(`"${x}"`)) ?? null, 'layer_real');
    cam.fadeIn(500, 0, 0, 0);
    await s.waitSec(0.5);
  }
  private async dusk(): Promise<void> {
    this.st.setVar(DUSK_VAR, 1);
    this.marleneBack();
    await this.cardTo(X.card_wednesday, 'map_main_street', ['spawn_ch3_street_squad_1', 'spawn_from_backroom']);
  }
  private async squad(): Promise<void> {
    const s = this.s;
    [s.active, ...s.members.filter((m) => m !== s.active)].forEach((m, i) => s.placeMember(m.id, `spawn_ch3_street_squad_${i + 1}`));
    await this.c.dlg(DLG.gus);
    await this.c.dlg(DLG.squad);
    this.st.setVar(SQUAD_VAR, 1);
    s.setCheckpoint('cp_main_street');
    if (!s.world?.obj('inspect_ch3_pickup')) await this.depart(); // 地图还没有皮卡时直接出发，不卡住
  }
  private async depart(): Promise<void> {
    await this.c.dlg(DLG.pickup);
    if (this.route === 'A') await this.c.dlg(DLG.road_a);
    else if (!this.flag('flag_ch3_roadblock_passed') && !this.flag('flag_ch3_roadblock_failed')) {
      await this.c.dlg(DLG.roadblock);
      if (this.st.getVar('check_roadblock_result') === 'fail') this.set('flag_ch3_roadblock_failed');
      if (!this.flag('flag_ch3_roadblock_failed')) this.set('flag_ch3_roadblock_passed');
    }
    if (this.flag('flag_ch3_roadblock_failed')) this.set('flag_ch3_gate_late');
    this.set('flag_ch3_departed');
    await this.toGate();
  }
  private async toGate(): Promise<void> {
    this.marleneBack();
    await this.cardTo(this.flag('flag_ch3_roadblock_failed') ? X.card_detour : X.card_north, GATE_MAP, ['spawn_ch3_east_gate', 'spawn_from_forest']);
  }

  // ═════════ 第 4 段 ═════════
  private async lydia(): Promise<void> {
    const s = this.s;
    s.setStrain('char_wren', 20, 'at_most');
    for (const [item, count] of [['item_soda', 1], ['item_pebble', 3], ['item_battery', 2]] as const) this.st.applyEffect({ type: 'ensure_item', item, count });
    this.objective('obj_ch3_gate');
    await this.c.dlg(DLG.lydia);
    this.set('flag_ch3_gate_open_card');
    s.ch3live.startClock();
    s.setCheckpoint('cp_ch3_gate');
  }
  watcherEnabled(): boolean { return this.s.world?.id === GATE_MAP && this.flag('flag_ch3_gate_open_card') && !this.flag('flag_ch3_gate_entered') && this.s.active.layer === 'layer_real'; }
  /** 跟随的队友位置由 AI 决定、玩家管不了，只判当前角色（机制 §12.2，同 GDD §11 #41） */
  watcherExempt(id: string): boolean { return id !== this.s.active.id; }
  onSpotted(_w: Watcher): void {
    const s = this.s;
    this.enter('spotted', async () => {
      s.hud.subtitle(X.spotted, 3);
      s.cameras.main.shake(200, 0.003);
      await s.waitSec(1.5);
      s.cameras.main.fadeOut(200, 0, 0, 0);
      await s.waitSec(0.3);
      this.st.incVar(CLOCK_CAUGHT_VAR);
      s.restoreCheckpoint(null, null);
      s.cameras.main.fadeIn(300, 0, 0, 0);
    });
  }
  private async enterPump(): Promise<void> {
    this.s.ch3live.stopClock();
    await this.c.dlg(this.flag('flag_ch2_has_badge') ? DLG.key_door : DLG.key_door_nobadge);
    for (const it of ['item_daniel_badge_active', 'item_daniel_badge']) if (this.st.itemCount(it) > 0) this.st.removeItem(it);
    this.set('flag_ch3_key_door_open');
    this.set('flag_ch3_gate_entered');
    await this.batchEnd();
  }
  /** 第一批的结尾：存档 → 字卡 → 标题。读这个档会再看到这张字卡，不会停在没有出路的地方 */
  private async batchEnd(): Promise<void> {
    const s = this.s;
    s.cameras.main.fadeOut(500, 0, 0, 0);
    await s.waitSec(0.6);
    s.setCheckpoint('cp_ch3_batch1_end');
    await s.titleCard(X.card_batch_end, 6);
    s.modals.closeAll();
    s.showTitle();
  }

  // ═════════ 其余挂接 ═════════
  onTrigger(_id: string): void { /* 第二章的触发区（街口拦截、回后屋）在这里全部落空 */ }
  beforeExit(id: string): boolean {
    const why = ch3ExitBlock(id, this.flag);
    if (why) { this.s.hud.toast(why); return false; }
    if (id === PUMP_EXIT) { this.enter('pump', () => this.enterPump()); return false; }
    return true;
  }
  onFlag(id: string): void {
    if (id !== 'flag_ch3_deduced_stop') return;
    if (this.s.world?.id === 'map_backroom') this.maybePlan((f) => this.c.later(f));
    else this.siteDone();
  }
  switchBlock(target: string): string | null { return this.s.ch3live.seatBusy && target === 'char_wren' ? '她现在听不见你。去牵她的手。' : null; }
  onCheckpointRestored(): void { this.s.ch3live.onCheckpointRestored(); }
  onGateCrossed(): void { /* 本批不进暗面 */ }
  onNoiseHit(_id: string): void { /* 铁桶只引看守，在 GameScene.alertWatchers */ }
  update(): void { /* 本批没有逐帧剧情 */ }


}
