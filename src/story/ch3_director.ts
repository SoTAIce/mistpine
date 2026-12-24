// 第三章剧情导演（序章、第 1～4 段；第 5～7 段在 ch3_b2.ts，由这里转发）。依据 ch3_mechanics §6、§8.2、§11、§12、§15.2，ch3_levels §4.1～§4.6、§9.2。
// 对白 ID 见 DLG；没有交付的 ID 自动跳过，关键 flag / 线索 / 道具由导演补设，所以缺对白也走得通。
// 过场的"做完没有"一律看 flag 或过场末尾才写的变量：进图自动存档在过场之前，用 once 会读档后不再开始（P-18）。
import type { GameScene } from '../scenes/GameScene';
import type { WObj } from '../game/world';
import { FENN_NPCS, type Ch2DirectorCtx } from './ch2_director';
import { CLOCK_CAUGHT_VAR, GATE_MAP } from '../scenes/ch3_live';
import { CH3_TEXT as X, dlgText } from './ch3_text';
import { DATA } from '../data';
import { px } from '../core/units';
import { B2_EXITS, B2_MAPS, Ch3B2 } from './ch3_b2';
import { Ch3B3 } from './ch3_b3';


/** 对白 ID（剧情交接备忘"第三章第一批"的挂接表） */
export const DLG = {
  prologue: ['prologue_membrane', 'prologue_breath'], breath_pass: 'prologue_breath_pass', symbols: 'prologue_symbols', symbols_right: 'prologue_symbols_right', symbols_assisted: 'prologue_symbols_assisted', prologue_end: 'prologue_end',
  backroom_open: 'backroom_open', remember: ['wren_remember_theo', 'wren_remember_june', 'wren_remember_felix', 'wren_remember_marlene'], seat_start: 'seat_start', seat_retry: 'seat_retry', seat_held: 'seat_held', decide: 'backroom_decide', backroom_a: 'backroom_a', backroom_b: 'backroom_b',
  cabinet: 'pike_cabinet', darkroom_teach: 'darkroom_teach', darkroom_result: 'darkroom_result', pike_after: 'pike_after', pike_wait: 'harvey_darkroom',
  hardware: 'hardware_marlene', toolbox_locked: 'toolbox_locked', toolbox_auto: 'toolbox_auto', toolbox_open: 'toolbox_open', marlene_after: 'marlene_after',
  ruth_a: 'gray_ruth_a', ruth_b: 'gray_ruth_b', desk: 'ezra_desk', gloves: 'gray_gloves', plan: 'backroom_plan',
  gus: 'gus_board', gus_talk: 'gus_street', theo_stay: 'theo_stay', pickup: 'pickup', road_a: 'road_a', road_b: 'road_block_b',
  lydia: 'lydia_gate', late: 'gate_late',
} as const;
const D3 = (id: string): string => `dlg_ch3_${id}`;
/** 东门：第一次操作到谁，就提醒一句他能做什么 */
export const GATE_HINTS: Record<string, string> = { char_theo: 'dlg_ch3_gate_theo_mark', char_june: '', char_felix: 'dlg_ch3_gate_felix_bucket', char_wren: 'dlg_ch3_gate_wren_light', char_marlene: 'dlg_ch3_gate_marlene_pry' };

export const TEAM5 = ['char_theo', 'char_june', 'char_felix', 'char_wren', 'char_marlene'];
export const TEAM4 = TEAM5.slice(0, 4);
export const PROLOGUE_VAR = 'ch3_prologue';
export const SEG1_DONE_VAR = 'ch3_seg1_done';
export const DUSK_VAR = 'ch3_dusk';
export const SQUAD_VAR = 'ch3_squad_done';
export const TOOLBOX_CODE = '1020';
export const PUMP_EXIT = 'exit_outskirts_pump_to_tunnel';
const COUNTER_IDS = ['npc_marlene', 'inspect_hess_ledger'];
/** 周三晚上才该出现在主街上的东西（地图只按 flag_ch3_start 门控，周二先收起来） */
export const HALLOWEEN_IDS = ['npc_gus_albright', 'inspect_ch3_gus_board', 'prop_ch3_pickup', 'inspect_ch3_pickup', 'npc_ch3_kid_a', 'npc_ch3_kid_b', 'npc_ch3_kid_c', 'npc_ch3_kid_d'];
export const PRY_DOOR_FLAG = 'flag_ch3_pump_door_open';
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
  if (flag('flag_ch3_departed')) return id === PUMP_EXIT || B2_EXITS.includes(id) ? null : id === 'exit_tunnel_to_outskirts_pump' ? X.key_door_back : X.gate_closed;
  if (flag('flag_ch3_plan_set')) return '大家都在等着上车。';
  if (id === 'exit_backroom_to_main_street') return seg2Sites(flag) && !flag('flag_ch3_deduced_stop') ? X.link_hint : null;
  if (id.startsWith('exit_main_street_') && !SEG2_EXITS.includes(id)) return X.plan_block;
  return null;
}

const s0 = (s: GameScene, text: string, who?: string): void => s.say(text, who);

export class Ch3Director {
  readonly b2: Ch3B2;
  /** 第三批：第 8、9 段和尾声 */
  readonly b3: Ch3B3;
  constructor(readonly c: Ch2DirectorCtx) { this.b2 = new Ch3B2(this); this.b3 = new Ch3B3(this); }
  get s(): GameScene { return this.c.s; }
  get st() { return this.c.s.state; }
  private flag = (f: string): boolean => this.st.hasFlag(f);
  get route(): 'A' | 'B' { return this.flag('flag_ch1_keep_secret') ? 'B' : 'A'; }
  dlg = (id: string): Promise<boolean> => this.c.dlg(D3(id));
  set(f: string): void { if (!this.flag(f)) this.st.setFlag(f); }
  clue(id: string): void { if (!this.st.hasClue(id)) this.st.giveClue(id); }
  item(id: string): void { if (this.st.itemCount(id) <= 0) this.st.giveItem(id); }
  objective(id: string): void { if (DATA.objectives[id]) this.st.addObjective(id); }
  /** 正在跑的入场过场（只在内存里，读档后能重新开始） */
  private entering = new Set<string>();
  reset(): void { this.entering.clear(); }
  enter(key: string, fn: () => Promise<void>, run: (fn: () => Promise<void>) => void = (f) => this.c.cut(f)): void {
    if (this.entering.has(key)) return;
    this.entering.add(key);
    run(async () => { try { await fn(); } finally { this.entering.delete(key); } });
  }
  /** 已经在过场里：接着跑下一段，不重复进 */
  async enterNow(key: string, fn: () => Promise<void>): Promise<void> {
    if (this.entering.has(key)) return;
    this.entering.add(key);
    try { await fn(); } finally { this.entering.delete(key); }
  }
  /** 过场中间的一段可操作（练习牵手）：放开操作，导演仍算忙，出口不放行 */
  async handOver<T>(fn: () => Promise<T>): Promise<T> {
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
    if (this.b3.onMapLoaded(mapId)) return;
    if (mapId === 'map_main_street' && !this.flag('flag_ch3_plan_set')) for (const id of HALLOWEEN_IDS) if (s.world?.obj(id)) s.world.removeObject(id);
    // 上车以前停在别的图、或者读了定计划那一刻的档：接着去傍晚
    if (this.flag('flag_ch3_plan_set') && !this.flag('flag_ch3_departed') && !(mapId === 'map_main_street' && this.st.getVar(DUSK_VAR))) { this.enter('dusk', () => this.dusk()); return; }
    if (B2_MAPS.includes(mapId)) { this.b2.onMapLoaded(mapId); return; }
    if (this.flag('flag_ch3_departed') && mapId !== GATE_MAP) { this.enter('north', () => this.toGate()); return; }
    switch (mapId) {
      case 'map_backroom':
        s.world?.setObj('door_backroom_back', { open: true });
        if (!this.st.getVar(SEG1_DONE_VAR)) this.enter('seg1', () => this.opening());
        else this.maybePlan((f) => this.c.cut(f));
        break;
      case 'map_hardware_store': {
        // 玛琳这天自己待在店里（对白"坐在柜台后面"）：第二章入队后收起来的那个 NPC 放回来
        const m = s.world?.obj('npc_marlene');
        if (m) { delete m.def.props.skip_if_flag; s.world!.refreshSprite(m, s.viewLayer); }
        break;
      }
      case 'map_gray_house':
        if (!this.st.getVar('ch3_gray_ruth')) this.enter('ruth', async () => { await this.dlg(this.route === 'A' ? DLG.ruth_a : DLG.ruth_b); this.st.setVar('ch3_gray_ruth', 1); });
        break;
      case 'map_main_street':
        if (this.flag('flag_ch3_plan_set')) { s.todOverride = 'dusk'; this.objective('obj_ch3_gate'); if (!this.st.getVar(SQUAD_VAR)) this.enter('squad', () => this.squad()); }
        break;
      case GATE_MAP:
        s.todOverride = 'night';
        this.lydiaLeaves();
        // 第一批的结尾存档停在这里（钥匙门已经开过）：接着进隧道
        if (this.flag('flag_ch3_gate_entered')) this.enter('pump', () => this.b2.toTunnel());
        else if (this.flag(PRY_DOOR_FLAG)) this.enter('pump', () => this.enterPump());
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
      for (const d of DLG.prologue) await this.dlg(d);
      await s.ch3live.breath();
      await this.dlg(DLG.breath_pass);
      await this.dlg(DLG.symbols);
      const { r, first } = await s.ch3live.symbols();
      this.st.setVar('var_ch3_symbols', first.join(','));
      this.set(r === 'right' ? 'flag_ch3_symbols_right' : 'flag_ch3_symbols_assisted');
      await this.dlg(r === 'right' ? DLG.symbols_right : DLG.symbols_assisted);
      await this.dlg(DLG.prologue_end);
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
    await this.dlg(DLG.backroom_open);
    await this.c.dlg(...DLG.remember.map(D3));
    this.set('flag_ch3_theo_fade_root');
    if (!this.flag('flag_ch3_seat_practice_done')) {
      await this.dlg(DLG.seat_start);
      s.forceActive('char_theo');
      const r = await this.handOver(() => s.ch3live.practice(() => this.dlg(DLG.seat_retry).then(() => {})));
      this.st.setVar('var_ch3_seat_tries', r.tries);
      await this.dlg(DLG.seat_held);
      this.set('flag_ch3_seat_practice_done');
    }
    await this.dlg(DLG.decide);
    const A = this.route === 'A';
    if (A) for (const [k, tex, at] of [['ch3_sheriff', 'spr_npc_sheriff_caldwell', 'spawn_ch3_sheriff'], ['ch3_ruth', 'spr_npc_ruth_gray', 'spawn_ch3_ruth']] as const) { const p = s.world?.spawn(at); if (p) s.addActor(k, tex, { x: p.x, y: p.y + px(8) }); }
    await this.dlg(A ? DLG.backroom_a : DLG.backroom_b);
    s.removeActor('ch3_sheriff'); s.removeActor('ch3_ruth');
    this.set(A ? 'flag_ch3_guardian_signed' : 'flag_ch3_no_guardian');
    // 第 2 段：玛琳先回五金店（对白里她一个人在店里翻旧账），定计划时再入队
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
    this.enter('plan', async () => { this.marleneBack(); await this.dlg(DLG.plan); this.set('flag_ch3_plan_set'); await this.dusk(); }, run);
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
  }
  private async ledger(): Promise<void> {
    if (this.st.hasClue('clue_hess_ledger')) return;
    await this.dlg(DLG.hardware);
    this.clue('clue_hess_ledger');
  }
  private develop(): void {
    this.s.ch3live.openDarkroom(() => this.c.later(async () => {
      if (this.st.itemCount('item_daniel_last_roll') > 0) this.st.removeItem('item_daniel_last_roll');
      await this.dlg(DLG.darkroom_result); // 照片在这段对白里给；没给到才补，免得弹"装不下了"
      if (this.st.itemCount('item_daniel_last_prints') <= 0) this.item('item_daniel_last_prints');
      this.clue('clue_stop_not_fix'); this.clue('clue_daniel_roll_names');
      this.set('flag_ch3_roll_developed');
      this.siteDone();
    }));
  }

  onInteract(o: WObj): boolean {
    const id = o.def.id, map = this.s.world?.id;
    if (this.b3.onInteract(o) || this.b2.onInteract(o)) return true;
    // 有线索能连的时候，墙上的板子直接打开（和 C 键一样）；没有就照旧说句闲话
    if (id === 'inspect_backroom_clue_board' && this.st.hasFlag('flag_clueboard_unlocked') && this.s.readyDeductions().length) { this.s.openClueBoard(); return true; }
    if (map === 'map_photo_darkroom') {
      const roll = this.st.itemCount('item_daniel_last_roll') > 0, done = this.flag('flag_ch3_roll_developed');
      if (id === 'npc_harvey_pike' || id === 'inspect_photo_cabinet_ch3') {
        if (!roll && !done) this.c.cut(async () => { await this.dlg(DLG.cabinet); this.item('item_daniel_last_roll'); });
        else if (id === 'npc_harvey_pike' && done) this.c.cut(async () => { await this.dlg(DLG.pike_after); });
        else if (id === 'npc_harvey_pike') this.c.cut(async () => { await this.dlg(DLG.pike_wait); });
        else s0(this.s, done ? '铁盒空了。底板还翘着。' : X.trays_next);
        return true;
      }
      if (id === 'inspect_darkroom_trays') {
        if (done) { s0(this.s, '三只盘子都倒空了。'); return true; }
        if (!roll) { s0(this.s, X.roll_first); return true; }
        const seen = !!this.st.getVar(`seen_${D3(DLG.darkroom_teach)}`);
        this.c.cut(async () => { if (!seen) await this.dlg(DLG.darkroom_teach); this.develop(); });
        return true;
      }
    }
    if (map === 'map_hardware_store') {
      if (COUNTER_IDS.includes(id)) {
        const open = this.flag('flag_ch3_toolbox_open');
        this.c.cut(async () => { if (!this.st.hasClue('clue_hess_ledger')) await this.ledger(); else await this.dlg(open ? DLG.marlene_after : DLG.toolbox_locked); });
        return true;
      }
      if (id === 'inspect_hess_toolbox' && !this.flag('flag_ch3_toolbox_open')) {
        this.c.cut(async () => {
          await this.ledger();
          if (this.c.once('ch3_toolbox_locked')) await this.dlg(DLG.toolbox_locked);
          this.s.ch3live.openLock(String(o.def.props.code ?? TOOLBOX_CODE), (auto) => this.c.later(async () => {
            if (auto) await this.dlg(DLG.toolbox_auto);
            this.s.world?.setObj(id, { state: 'open' }, this.s.viewLayer);
            await this.dlg(DLG.toolbox_open);
            this.item('item_hess_badge'); this.item('item_crowbar_marlene');
            this.set('flag_ch3_marlene_father_known');
            this.set('flag_ch3_toolbox_open');
            this.siteDone();
          }));
        });
        return true;
      }
    }
    if (map === 'map_gray_house' && id === 'inspect_ezra_desk_ch3' && !this.flag('flag_ch3_ezra_rule_found')) {
      this.c.cut(async () => {
        await this.dlg(DLG.desk);
        this.clue('clue_session_close_rule');
        this.set('flag_ch3_ezra_rule_found');
        this.siteDone();
      });
      return true;
    }
    if (map === 'map_main_street' && this.flag('flag_ch3_plan_set') && (id === 'npc_gus_albright' || id === 'inspect_ch3_gus_board')) {
      if (id === 'npc_gus_albright') this.c.cut(async () => { await this.dlg(DLG.gus_talk); });
      else s0(this.s, '今晚没人落单。');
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
    s.setBike(false);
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
    await this.dlg(DLG.gus);
    await this.dlg(DLG.theo_stay);
    this.st.setVar(SQUAD_VAR, 1);
    s.setCheckpoint('cp_main_street');
    if (!s.world?.obj('inspect_ch3_pickup')) await this.depart(); // 地图还没有皮卡时直接出发，不卡住
  }
  private async depart(): Promise<void> {
    await this.dlg(DLG.pickup);
    if (this.route === 'A') await this.dlg(DLG.road_a);
    else if (!this.flag('flag_ch3_roadblock_passed') && !this.flag('flag_ch3_roadblock_failed')) {
      await this.dlg(DLG.road_b); // check_roadblock 和两个 flag 在对白节点里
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
    await this.dlg(DLG.lydia);
    this.set('flag_ch3_gate_open_card');
    s.ch3live.startClock();
    s.setCheckpoint('cp_ch3_gate');
  }
  /** 窗口关上以后莉迪亚被叫走，东门关了（B 线绕路迟到的不算：那时她还在等） */
  private lydiaLeaves(): void {
    const w = this.s.world;
    if (this.flag('flag_ch3_roadblock_failed') || this.s.ch3live.clock?.status !== 'late_running') return;
    if (w?.obj('npc_lydia_chen')) w.removeObject('npc_lydia_chen');
    if (w?.obj('gate_ch3_east')) w.setObj('gate_ch3_east', { state: 'closed' }, this.s.viewLayer);
  }
  /** 窗口关了（倒计时走完，或路障没过、一来就迟到）以后，目标不再说"趁窗口开着" */
  guideText(obj: string, text: string): string {
    if (obj !== 'obj_ch3_gate' || this.s.world?.id !== GATE_MAP || !this.flag('flag_ch3_gate_open_card')) return this.b2.guideText(obj, text);
    return this.s.ch3live.clock?.status === 'late_running' ? X.gate_late : text;
  }
  onClockLate(): void { this.c.cut(async () => { await this.dlg(DLG.late); this.lydiaLeaves(); }); }
  watcherEnabled(): boolean { return this.b2.watcherEnabled() || (this.s.world?.id === GATE_MAP && this.flag('flag_ch3_gate_open_card') && !this.flag('flag_ch3_gate_entered') && this.s.active.layer === 'layer_real'); }
  /** 跟随的队友位置由 AI 决定、玩家管不了，只判当前角色（机制 §12.2，同 GDD §11 #41） */
  watcherExempt(id: string): boolean { return id !== this.s.active.id; }
  onSpotted(): void {
    const s = this.s;
    if (B2_MAPS.includes(s.world?.id ?? '')) { this.b2.onSpotted(); return; }
    this.enter('spotted', async () => {
      s.hud.subtitle(dlgText(`dlg_ch3_gate_spotted_${Math.min(3, Number(this.st.getVar(CLOCK_CAUGHT_VAR) ?? 0) + 1)}`), 4);
      await s.waitSec(1.5);
      s.cameras.main.fadeOut(200, 0, 0, 0);
      await s.waitSec(0.3);
      this.st.incVar(CLOCK_CAUGHT_VAR);
      s.restoreCheckpoint(null, null);
      s.cameras.main.fadeIn(300, 0, 0, 0);
    });
  }
  /** 泵房门开了：结算软时钟，进隧道。丹尼尔的卡留到里面的钥匙门再用 */
  private async enterPump(): Promise<void> {
    this.s.ch3live.stopClock();
    await this.b2.toTunnel();
  }

  // ═════════ 其余挂接 ═════════
  /** 第二章的触发区（街口拦截、回后屋）在这里全部落空 */
  onTrigger(id: string): void { this.b2.onTrigger(id); }
  beforeExit(id: string): boolean {
    const b3 = this.b3.beforeExit(id);
    if (b3 !== null) return b3;
    const why = ch3ExitBlock(id, this.flag);
    if (why) { this.s.hud.toast(why); return false; }
    if (id === PUMP_EXIT) { this.enter('pump', () => this.enterPump()); return false; }
    // A 线：读过书桌之后出门，露丝递手套
    if (id === 'exit_gray_house_to_main_street' && this.route === 'A' && this.flag('flag_ch3_ezra_rule_found') && this.c.once('ch3_gloves')) {
      const t = this.s.world?.parsed.triggers.find((z) => z.id === id);
      this.c.cut(async () => { await this.dlg(DLG.gloves); if (t) await this.s.transitionTo(String(t.props.to_map), String(t.props.to_spawn), this.s.active.layer); });
      return false;
    }
    return true;
  }
  onFlag(id: string): void {
    this.b2.onFlag(id);
    this.b3.onFlag(id);
    // 水泵房的门撬开了：直接进去
    if (id === PRY_DOOR_FLAG && this.flag(id) && !this.flag('flag_ch3_gate_entered')) { this.enter('pump', () => this.enterPump()); return; }
    if (id !== 'flag_ch3_deduced_stop') return;
    if (this.s.world?.id === 'map_backroom') this.maybePlan((f) => this.c.later(f));
    else this.siteDone();
  }
  /** 东门偷听点自己带对讲机消息（radio_ch3_guard_chat），导演不用再接 */
  onEcho(o: WObj): void { this.b2.onEcho(o); }
  onCheckpointRestored(caught: string | null = null): void { this.s.ch3live.onCheckpointRestored(); this.b2.onCheckpointRestored(caught); this.b3.onCheckpointRestored(caught); }
  /** 每帧（没有过场、没有弹窗时） */
  update(dt = 0): void {
    this.b2.update();
    this.b3.update(dt);
    if (!this.s.ch3live.clock) return;
    const id = this.s.active.id, key = `ch3_gate_hint_${id}`;
    if (this.st.getVar(key)) return;
    this.st.setVar(key, 1);
    if (GATE_HINTS[id]) this.s.hud.subtitle(dlgText(GATE_HINTS[id]), 5);
  }
}
