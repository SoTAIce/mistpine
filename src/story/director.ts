// 第一章剧情导演：按 docs/story/chapter1.md 与 docs/mechanics/slice_flow.md 逐段挂事件。
// 对白文本在剧情会话的 src/data/dialogue/ch1/*.json（ID 与 src/data/placeholder/dialogue_ch1.json 一致，
// 剧情没交付的 ID 自动用占位）。这里负责：什么时候播哪段对白、事件顺序、站位、过场、目标推进、系统联动。
import type { GameScene } from '../scenes/GameScene';
import type { Member } from '../game/member';
import type { GuideTarget } from './ch3_b2';
import type { WObj } from '../game/world';
import type { Watcher } from '../game/watcher';
import type { LayerId } from '../types/data';
import { DATA, isPlaceholderDialogue } from '../data';
import { HALF_TILE, TILE, px } from '../core/units';
import { garageEnlarger, garageTray } from '../game/puzzles';
import { Ch2Director, ch2Active, type Ch2DirectorCtx } from './ch2_director';
import { showEzraFilm } from './ezra_film';
import { Ch3Director, ch3Active } from './ch3_director';
import { CH3_TEXT } from './ch3_text';

const T = (x: number, y: number) => ({ x: x * TILE + HALF_TILE, y: y * TILE + HALF_TILE });
/** 序章暗房唯一的光：水槽上方的红色安全灯 */
const prologueLight = () => ({ ...T(25, 15), r: px(56), red: true });

/** 锁着的出口给的理由 */
const LOCKED_EXIT: Record<string, string> = {
  exit_main_street_to_gray_house: '先弄清以斯拉出了什么事（警长在警局门口）。',
  exit_main_street_to_forest: '还不知道要去哪儿。',
  exit_forest_to_outskirts: '铁丝网过不去。',
};

export class Director {
  /** 正在跑的过场数量 */
  private busy = 0;
  private pending: (() => Promise<void> | void)[] = [];
  private juneNearCd = 0;
  private stunHintShown = false;
  private hideDemo: { phase: 'wait_hide' | 'walk' | 'done'; t: number } | null = null;

  /** 第二章导演（第二章状态下接管地图进入 / 触发区 / 出口 / 互动 / flag） */
  readonly ch2: Ch2Director;
  /** 第三章导演：第二章的 flag 在第三章仍然为真，所以每处都要先问它 */
  readonly ch3: Ch3Director;
  constructor(private s: GameScene) {
    const ctx: Ch2DirectorCtx = { s, once: (k) => this.once(k), cut: (fn) => this.cut(fn), dlg: (...ids) => this.dlg(...ids), later: (fn) => this.pending.push(() => this.cut(fn)) };
    this.ch2 = new Ch2Director(ctx);
    this.ch3 = new Ch3Director(ctx);
  }
  /** 第二章状态（含序章） */
  get inCh2(): boolean { return ch2Active((f) => this.flag(f)); }
  get inCh3(): boolean { return ch3Active((f) => this.flag(f), (v) => this.st.getVar(v)); }

  private get st() { return this.s.state; }
  private flag(f: string): boolean { return this.st.hasFlag(f); }
  private get mapId(): string { return this.s.world?.id ?? ''; }
  get isBusy(): boolean { return this.busy > 0; }
  /** 有排队等着播的过场（它们的 once 标记已经写了，效果还没生效）：这时不能处理触发区 / 存检查点（云端测试 A-6） */
  get hasPending(): boolean { return this.pending.length > 0; }
  /** 每次 reset 加 1：旧过场的 Promise 续上时据此判断已经作废 */
  private epoch = 0;

  /** 一次性事件标记（存进 vars，被抓回滚也保留） */
  private once(key: string): boolean {
    if (this.st.getVar(`ev_${key}`)) return false;
    this.st.setVar(`ev_${key}`, 1);
    return true;
  }
  private seen(key: string): boolean { return !!this.st.getVar(`ev_${key}`); }

  /** 过场：锁操作，跑完解锁；同一时间只跑一个，后来的排队 */
  private cut(fn: () => Promise<void>): void {
    const run = async () => {
      const ep = this.epoch;
      this.busy++; this.s.cutscene++;
      try { await fn(); } catch (e) { console.error('[director] 过场出错', e); }
      finally { if (ep === this.epoch) { this.busy--; this.s.cutscene = Math.max(0, this.s.cutscene - 1); } }
    };
    if (this.busy > 0) this.pending.push(run); else void run();
  }

  /**
   * 播对白：给出同一个剧情节拍的几个候选 ID（剧情文件前后用过两套 ID），
   * 优先播剧情会话真正交付的那个，都没有才用程序占位。条件不满足（require_flags）就试下一个。
   */
  private async dlg(...ids: string[]): Promise<boolean> {
    const order = [...ids.filter((i) => DATA.dialogues[i] && !isPlaceholderDialogue(i)), ...ids.filter((i) => DATA.dialogues[i] && isPlaceholderDialogue(i))];
    const ep = this.epoch;
    for (const id of order) {
      const ok = await this.s.playDialogue(id);
      if (ep !== this.epoch) return new Promise<boolean>(() => {}); // 跳段后旧过场停在这里，不再往下走
      if (ok) return true;
    }
    return false;
  }

  /** 这个 ID 是剧情交付的（不是占位） */
  private real(id: string): boolean { return !!DATA.dialogues[id] && !isPlaceholderDialogue(id); }

  // ═════════════════════════════ 新游戏 / 序章 ═════════════════════════════
  startNewGame(): void {
    const s = this.s;
    this.reset();
    s.resetState();
    s.setRoster(['char_ezra'], 'char_ezra');
    s.todOverride = 'prologue';
    s.loadMap('map_school', 'spawn_prologue', 'layer_real');
    s.extraLights = [prologueLight()];
    this.st.addObjective('obj_prologue');
    s.cameras.main.fadeIn(800);
    this.cut(async () => { await this.dlg('dlg_ch1_prologue_intro'); });
  }

  inPrologue(): boolean { return this.st.d.roster.length === 1 && this.st.d.roster[0] === 'char_ezra'; }

  private prologueInteract(o: WObj): boolean {
    const id = o.def.id;
    if (id === 'inspect_darkroom_enlarger') {
      this.cut(async () => { await this.dlg('dlg_ch1_prologue_enlarger'); this.once('prologue_enlarger'); });
      return true;
    }
    if (id === 'inspect_darkroom_trays') {
      if (!this.seen('prologue_enlarger')) { this.s.say('要先在放大机上把相纸曝光。'); return true; }
      this.cut(async () => { await this.dlg('dlg_ch1_prologue_trays'); this.once('prologue_trays'); await this.redLightFlicker(2.5); });
      return true;
    }
    if (id === 'door_school_darkroom') {
      if (!this.seen('prologue_trays')) { this.s.say('相纸还没洗完。'); return true; }
      this.cut(async () => {
        await this.redLightFlicker(1.2);
        await this.dlg('dlg_ch1_prologue_door');
        this.st.setFlag('flag_prologue_done');
        this.s.hud.whiteout(true);
        await this.s.waitSec(0.9);
        await this.s.titleCard('雾 松 镇\n\n第一章　没有主持人的周六', 3.5);
        this.s.hud.whiteout(false);
        this.startSeg1();
      });
      return true;
    }
    if (id === 'gate_school_darkroom') { this.s.say('水槽上方的红色安全灯。'); return true; }
    return false;
  }

  /** 红灯闪烁（序章） */
  private async redLightFlicker(sec: number): Promise<void> {
    const base = this.s.extraLights;
    const n = Math.round(sec / 0.15);
    for (let i = 0; i < n; i++) { this.s.extraLights = i % 2 ? base : []; await this.s.waitSec(0.15); }
    this.s.extraLights = base;
  }

  // ═════════════════════════════ 第 1 段：后屋 ═════════════════════════════
  startSeg1(): void {
    const s = this.s;
    s.todOverride = null;
    s.extraLights = [];
    s.setRoster(['char_theo', 'char_june', 'char_felix'], 'char_theo');
    for (const id of ['char_june', 'char_felix']) { const m = s.memberById(id); if (m) m.mode = 'wait'; }
    if (this.st.itemCount('item_pebble') === 0) this.st.giveItem('item_pebble', 15);
    if (!this.st.itemCount('item_walkie_talkie')) this.st.giveItem('item_walkie_talkie');
    if (!this.st.itemCount('item_clipboard')) this.st.giveItem('item_clipboard');
    this.st.completeObjective('obj_prologue');
    void s.transitionTo('map_backroom', 'spawn_backroom_start', 'layer_real', 0x000000, 500);
  }

  private backroomOpening(): void {
    const s = this.s;
    s.placeMember('char_june', 'spawn_backroom_seat_june', 'wait');
    s.placeMember('char_felix', 'spawn_backroom_seat_felix', 'wait');
    this.cut(async () => {
      await s.waitSec(0.4);
      await this.dlg('dlg_ch1_backroom_open');
      this.st.setFlag('flag_backroom_open_done');
      this.st.setFlag('flag_clueboard_unlocked');
      // 线索板教学：强制打开一次（关掉后继续）
      await this.dlg('dlg_ch1_clueboard_tutorial');
      await new Promise<void>((res) => { s.openClueBoard(); const m = s.modals.top; if (m) { const prev = m.onClose; m.onClose = () => { prev?.(); res(); }; } else res(); });
      for (const id of ['char_june', 'char_felix']) { const m = s.memberById(id); if (m) m.mode = 'follow'; }
      this.st.addObjective('obj_leave_backroom');
    });
  }

  // ═════════════════════════════ 地图事件 ═════════════════════════════
  onMapLoaded(mapId: string, isTransition: boolean): void {
    const s = this.s;
    // 读档 / 回滚（不是换图）：时段和额外光源不在存档里，要按进度重建（云端测试 A-2：序章读档后暗房变成白天、红灯没了）
    if (!isTransition) {
      const pro = this.inPrologue() && mapId === 'map_school';
      s.extraLights = pro ? [prologueLight()] : [];
      if (pro) s.todOverride = 'prologue';
    }
    if (this.inCh3) { this.ch3.onMapLoaded(mapId); return; }
    if (this.inCh2) { this.ch2.onMapLoaded(mapId); return; }
    // 冲洗：交胶卷后下一次换场景即洗好
    const film = this.st.d.film;
    if (isTransition && film.state === 'developing' && Number(this.st.getVar('var_map_transitions')) > (film.requested_at_transition ?? 0)) film.state = 'ready';
    if (film.state === 'ready' && (mapId === 'map_photo_shop' || mapId === 'map_backroom')) this.collectPhotos();
    this.syncFilmFlag();

    // 时间段：第 5 段傍晚、第 6 段夜里
    if (!this.inPrologue()) {
      const night = this.flag('flag_deduced_tower');
      s.todOverride = null;
      if (mapId === 'map_main_street') s.todOverride = night ? 'night' : this.flag('flag_school_dark_done') ? 'dusk' : null;
      if (mapId === 'map_backroom' && (night || this.flag('flag_school_dark_done'))) s.todOverride = 'dusk';
      // 停电只在现实层的学校：读档落在暗面时不能套序章时段（穿越过去时 onGateCrossed 设的是 null）
      if (mapId === 'map_school' && this.flag('flag_school_blackout') && !this.flag('flag_school_dark_done') && s.active?.layer !== 'layer_dark') s.todOverride = 'prologue';
    }

    switch (mapId) {
      case 'map_backroom':
        if (this.flag('flag_ch1_escape_done') && !this.flag('flag_ch1_complete')) this.epilogue();
        else if (this.flag('flag_prologue_done') && !this.flag('flag_backroom_open_done')) this.backroomOpening();
        else if (this.flag('flag_photos_collected') && this.once('backroom_photos')) this.cut(() => this.photosTalk());
        if (this.flag('flag_backroom_door_open')) s.world!.setObj('door_backroom_back', { open: true });
        break;
      case 'map_main_street':
        if (this.once('main_street_arrive')) this.cut(async () => {
          const van = s.world!.spawn('spawn_main_street_van');
          if (van) s.addActor('van', 'actor_van', { x: van.x, y: van.y + px(8) });
          await this.dlg('dlg_ch1_main_street_van', 'dlg_ch1_main_street_arrive');
          if (van) { await s.moveActor('van', { x: van.x + px(260), y: van.y + px(8) }, 2.2); s.removeActor('van'); }
          if (this.once('bike_hint')) s.hud.toast('主街很长：按 B 骑车。');
        });
        break;
      case 'map_gray_house':
        this.syncBedroom(); // 旧存档：三样早就拿齐了
        break;
      case 'map_school':
        if (this.flag('flag_otis_let_in')) this.otisStepAside();
        this.schoolDarkroomObjective(); // 旧存档：进了门厅、还没进暗房时没有目标
        // 旧存档：暗面入口的检查点存在"到达对白已标记、目标还没加"的那一帧（A-6）
        if (this.seen('school_dark_arrival') && !this.flag('flag_school_dark_done')) this.st.addObjective('obj_school_dark');
        break;
      case 'map_forest_edge':
        if (this.flag('flag_made_red_gate') && !this.flag('flag_ch1_escape_done')) this.setupCabinGuard();
        if (this.flag('flag_found_ezra') && !this.flag('flag_ch1_escape_done')) {
          // 追逐只在外围（GDD §11 #29）：进入松林后叠影放弃追击；松林自己的叠影先退开
          const mo = s.monsters.find((m) => m.id === 'afterimage_forest');
          if (mo) { const p = T(12, 9); mo.brain.x = p.x; mo.brain.y = p.y; mo.brain.enter('RETREAT'); }
          s.gatePowerLocked = true;
          s.radio('radio_june_scream');
        }
        break;
      case 'map_northridge_outskirts':
        if (!this.flag('flag_found_ezra') && this.real('dlg_ch1_outskirts_arrive') && this.once('outskirts_arrive')) this.cut(async () => { await this.dlg('dlg_ch1_outskirts_arrive'); });
        if (this.flag('flag_found_ezra') && !this.flag('flag_ch1_escape_done')) this.pending.push(() => this.startOutskirtsChase(false));
        break;
    }
  }

  lockedExitText(id: string): string | null { return LOCKED_EXIT[id] ?? (this.inCh3 ? this.ch3.b3.exitText(id) : null); }

  /** 出口：返回 false 表示拦下（剧情需要） */
  beforeExit(id: string): boolean {
    const s = this.s;
    if (this.busy > 0) return false;
    if (this.inCh3) return this.ch3.beforeExit(id);
    if (this.inCh2) return this.ch2.beforeExit(id);
    if (id === 'exit_backroom_to_main_street' && !this.flag('flag_backroom_door_open')) return false;
    if (id === 'exit_gray_house_to_main_street') {
      const miss: string[] = [];
      if (!this.st.itemCount('item_gm_notebook')) miss.push('书桌上的主持人笔记');
      if (!this.st.itemCount('item_spell_cards')) miss.push('抽屉里的法术卡');
      if (!this.st.hasClue('clue_father_badge')) miss.push('墙上那张照片');
      if (!this.st.itemCount('item_red_cellophane')) miss.push('车库冲洗台上的红玻璃纸');
      else if (!this.flag('flag_contact_sheet_developed')) miss.push('车库放大机下那张相纸');
      if (!this.flag('flag_has_camera')) miss.push('露丝说的事');
      else if (!this.flag('flag_photo_ezra_room')) miss.push('在卧室拍张照片');
      if (miss.length && this.once(`gray_leave_remind_${miss.length}`)) {
        s.say(`（西奥看了看清单）还没做完：${miss.join('、')}。……要现在走吗？（再走一次就离开）`, 'char_theo');
        return false;
      }
    }
    // 目标分步：4.4 之后从任何出口离开学校都算"出了学校"（只靠院子触发区会漏：读档在院子里、骑车绕开等）
    if (id.startsWith('exit_school') && this.flag('flag_school_dark_done')) this.st.setVar('ev_left_school_after_dark', 1);
    // 小俏皮（GDD #61）：从学校出来，奥蒂斯在门口损你们两句
    if (id === 'exit_school_to_main_street' && this.flag('flag_school_dark_done') && this.once('otis_taunt')) {
      const t = s.world?.parsed.triggers.find((z) => z.id === id);
      const layer = s.active.layer;
      this.cut(async () => {
        await this.dlg(this.flag('flag_otis_let_in') ? 'dlg_ch1_otis_taunt_let_in' : 'dlg_ch1_otis_taunt_sneak');
        if (t) await s.transitionTo(String(t.props.to_map), String(t.props.to_spawn), layer);
      });
      return false;
    }
    if (id === 'exit_forest_to_outskirts') {
      // 琼留在小屋守门：外围只有西奥和菲利克斯
      s.setRoster(['char_theo', 'char_felix'], s.active.id === 'char_june' ? 'char_theo' : s.active.id);
    }
    if (id === 'exit_outskirts_to_forest') s.setRoster(['char_theo', 'char_felix', 'char_june'], s.active.id);
    // P2：真正离开格雷家时，车库顶灯关着就恢复成开（systems §8.3）
    if (id === 'exit_gray_house_to_main_street') this.restoreGarage();
    return true;
  }

  onTrigger(id: string, _type: string): void {
    const s = this.s;
    if (this.inCh3) { this.ch3.onTrigger(id); return; }
    if (this.inCh2) { this.ch2.onTrigger(id); return; }
    switch (id) {
      case 'trg_gray_garage':
        // P2：第一次进车库（露丝同意孩子们随便看之后）
        if (this.flag('flag_met_ruth') && !this.flag('flag_contact_sheet_developed') && this.once('garage_enter')) this.cut(async () => {
          await s.sayAsync('这是以斯拉的小暗房。放大机下面还压着一张没冲的相纸。', 'char_june');
          this.st.addObjective('obj_garage_darkroom');
        });
        break;
      case 'trg_main_street_soda_peek':
        if (this.once('soda_peek_hint')) s.hud.toast('招牌的红光一闪一闪……站在这儿按住 X，能窥视另一边。');
        // P3：推出"第四个"之后才提示，免得剧透（story_handover 交给程序 #1）
        if (this.flag('flag_knows_soda_spot') && this.flag('flag_has_camera') && !this.flag('flag_photo_soda_sign') && this.once('soda_photo_hint')) s.hud.toast('就是这儿：以斯拉圈出来的第四块灰斑。按 Q 举起相机。');
        break;
      case 'trg_gray_fenn_cutscene':
        if (this.once('fenn_cutscene')) this.cut(async () => {
          const p = s.world!.spawn('spawn_gray_fenn');
          if (p) s.addActor('fenn', 'spr_npc_dr_fenn', { x: p.x, y: p.y + px(8) });
          await this.dlg('dlg_ch1_fenn_overheard', 'dlg_ch1_gray_fenn_cutscene');
          s.world!.setObj('door_gray_front', { open: true }, s.viewLayer);
          if (p) { await s.moveActor('fenn', { x: p.x + 4 * TILE, y: p.y + 6 * TILE }, 1.6); await s.moveActor('fenn', { x: p.x + 20 * TILE, y: p.y + 7 * TILE }, 2.5); s.removeActor('fenn'); }
        });
        break;
      case 'trg_gray_bedroom':
        if (this.once('gray_bedroom')) this.cut(async () => { await this.dlg('dlg_ch1_gray_bedroom'); });
        break;
      case 'trg_school_yard_out':
        // 目标分步用：4.4 之后出了教学楼，箭头才从"正门"改指"回主街"（否则直线指向西边，会把人带进走廊尽头）
        if (this.flag('flag_school_dark_done')) this.st.setVar('ev_left_school_after_dark', 1);
        break;
      case 'trg_school_otis_zone':
        if (!this.flag('flag_otis_let_in') && this.once('otis_zone')) this.cut(async () => { await this.dlg('dlg_ch1_school_otis_zone'); });
        break;
      case 'cp_school_hall':
        this.st.setFlag('flag_entered_school');
        this.schoolDarkroomObjective();
        break;
      case 'trg_school_darkroom_enter':
        if (this.once('darkroom_enter')) this.cut(async () => {
          await this.dlg('dlg_ch1_school_darkroom_enter', 'dlg_ch1_darkroom_enter');
          this.st.setFlag('flag_school_blackout'); // 停电，红色安全灯也灭了
          s.todOverride = 'prologue';
          this.st.addObjective('obj_school_darkroom');
        });
        break;
      case 'trg_school_dark_tut_sound':
        if (this.once('tut_sound')) this.cut(async () => {
          const f = s.memberById('char_felix') ?? s.active;
          s.noise.emit(f.x, f.y, 'layer_dark', DATA.tuning.noise.pebble_target, 'can_kick');
          await s.waitSec(0.8);
          await this.dlg('dlg_ch1_school_can_kick', 'dlg_ch1_dark_tut_sound');
        });
        break;
      case 'trg_school_dark_tut_moss':
        if (this.once('tut_moss')) this.cut(async () => { await this.dlg('dlg_ch1_school_moss', 'dlg_ch1_dark_tut_moss'); });
        break;
      case 'trg_school_dark_tut_hide':
        if (this.once('tut_hide')) this.startHideDemo();
        break;
      case 'trg_forest_arrive':
        if (this.once('forest_arrive')) this.cut(async () => { await this.dlg('dlg_ch1_forest_arrive'); this.st.setFlag('flag_forest_arrived'); });
        break;
      case 'trg_forest_fence':
        if (this.once('forest_fence')) this.cut(async () => { await this.dlg('dlg_ch1_forest_fence'); this.st.addObjective('obj_red_gate'); });
        break;
      case 'trg_forest_dark_clearing':
        if (this.once('dark_clearing')) this.cut(async () => { await this.dlg('dlg_ch1_burn_hint', 'dlg_ch1_dark_forest_clearing'); });
        break;
      case 'trg_outskirts_split':
        if (!this.flag('flag_found_ezra') && this.once('outskirts_split')) this.cut(async () => {
          await this.dlg('dlg_ch1_outskirts_split');
          // 菲利克斯去打灯；西奥在两条巡逻线之外待命
          this.switchTo('char_felix');
          s.placeMember('char_theo', 'spawn_outskirts_theo_wait', 'wait');
          this.st.addObjective('obj_find_ezra');
        });
        break;
      case 'trg_outskirts_under_pool':
        this.tryUnderPool();
        break;
    }
  }

  // ═════════════════════════════ 交互 ═════════════════════════════
  /** NPC 用哪段对白（按进度）；返回候选列表（新 ID 在前、旧 ID 在后） */
  private npcDialogues(id: string): string[] | null {
    const d = this.npcDialogue(id);
    if (!d) return null;
    const old: Record<string, string> = {
      dlg_ch1_sheriff_done: 'dlg_ch1_sheriff_check', dlg_ch1_pike_develop: 'dlg_ch1_pike', dlg_ch1_pike_waiting: 'dlg_ch1_pike', dlg_ch1_pike_idle: 'dlg_ch1_pike',
      dlg_ch1_marlene_idle: 'dlg_ch1_marlene', dlg_ch1_ruth_wait: 'dlg_ch1_ruth', dlg_ch1_ruth_camera: 'dlg_ch1_ruth', dlg_ch1_ruth_idle: 'dlg_ch1_ruth', dlg_ch1_otis_block: 'dlg_ch1_otis',
    };
    return old[d] ? [d, old[d]] : [d];
  }

  private npcDialogue(id: string): string | null {
    const f = (x: string) => this.flag(x);
    const film = this.st.d.film;
    switch (id) {
      case 'npc_sheriff_caldwell': return f('flag_sheriff_check_pass') || f('flag_sheriff_check_fail') ? 'dlg_ch1_sheriff_done' : 'dlg_ch1_sheriff_check';
      case 'npc_harvey_pike':
        if (!f('flag_met_pike')) return 'dlg_ch1_pike';
        if (film.state === 'none' && film.exposures.length) return 'dlg_ch1_pike_develop';
        if (film.state !== 'none') return 'dlg_ch1_pike_waiting';
        return 'dlg_ch1_pike_idle';
      case 'npc_marlene': return f('flag_met_marlene') ? 'dlg_ch1_marlene_idle' : 'dlg_ch1_marlene';
      case 'npc_ruth_gray':
        if (!f('flag_met_ruth')) return 'dlg_ch1_ruth';
        if (f('flag_has_camera')) return 'dlg_ch1_ruth_idle';
        if (f('flag_ruth_camera_offered')) return 'dlg_ch1_ruth_camera_wait';
        if (this.bedroomDone()) return 'dlg_ch1_ruth_camera';
        return 'dlg_ch1_ruth_wait';
      case 'npc_otis_miller': return f('flag_has_camera') ? 'dlg_ch1_otis' : 'dlg_ch1_otis_block';
      default: return null;
    }
  }

  private bedroomDone(): boolean {
    return !!this.st.itemCount('item_gm_notebook') && !!this.st.itemCount('item_spell_cards') && this.st.hasClue('clue_father_badge');
  }

  /** 卧室三样都看过 → ev_gray_bedroom_done（目标分步：箭头从书桌改指露丝，云端测试 A-3） */
  syncBedroom(): void {
    if (!this.inCh2 && this.bedroomDone() && !this.st.getVar('ev_gray_bedroom_done')) this.st.setVar('ev_gray_bedroom_done', 1);
  }

  onInteract(o: WObj): boolean {
    const s = this.s, id = o.def.id;
    if (this.inCh3) return this.ch3.onInteract(o);
    if (this.inCh2) return this.ch2.onInteract(o);
    if (this.inPrologue()) return this.prologueInteract(o);
    if (id === 'inspect_gray_garage_enlarger' || id === 'inspect_gray_garage_tray') { this.garageInteract(id); return true; }
    // P5 电线：关卡物件没写 dialogue 时补上，第一次播对白，之后按物件 text 显示
    if (id === 'inspect_forest_floodlight_wire' && !o.def.props.dialogue) o.def.props.dialogue = 'dlg_ch1_forest_floodlight_wire';

    if (o.def.type === 'npc') {
      const ds = this.npcDialogues(id);
      if (!ds) return false;
      const d = ds[0];
      if (id === 'npc_sheriff_caldwell' && this.st.hasClue('clue_gray_spot_photos')) this.st.setFlag('flag_showed_gray_spot_photos');
      // NPC 闲聊按操作角色换对白（npc_variants.json）：默认对白是闲聊（不改状态、或已看过）时才换；变体不接 afterNpc
      const base = ds.find((x) => s.canStartDialogue(x)) ?? d;
      const npcIds = [String(o.def.props.npc ?? ''), id];
      const pick = s.pickNpcLine(npcIds, null, base);
      const variant = pick.kind === 'dialogue' && pick.variant ? pick : null;
      // 原对白不是菜单：整段换成变体
      if (variant && !variant.then && s.startDialogue(variant.id, undefined, { variant: npcIds })) return true;
      this.cut(async () => {
        // 原对白是选项菜单：先播变体闲聊，再接原来的菜单
        if (variant?.then) await s.playDialogue(variant.id, { variant: npcIds });
        if (!(await this.dlg(...ds))) await s.sayAsync(String(o.def.props.locked_text ?? '……'));
        this.afterNpc(id, d);
      });
      return true;
    }

    // 第 1 段：后门插销只听琼的
    if (id === 'door_backroom_back' && !o.s.open) {
      if (!this.flag('flag_backroom_open_done')) return false;
      this.cut(async () => {
        if (s.active.id === 'char_june') {
          await this.dlg('dlg_ch1_backroom_door_june');
          s.world!.setObj('door_backroom_back', { open: true }, s.viewLayer);
          this.st.setFlag('flag_backroom_door_open');
          this.st.addObjective('obj_find_out');
        } else await this.dlg('dlg_ch1_backroom_door_not_june');
      });
      return true;
    }

    // 4.3 黑板 / 晾挂底片
    if (id === 'inspect_school_dark_blackboard' && !o.s.done) {
      this.cut(async () => {
        if (!(await this.dlg('dlg_ch1_school_dark_blackboard', 'dlg_ch1_dark_blackboard'))) await s.sayAsync(String(o.def.props.text ?? ''));
        this.st.applyEffects(o.def.props.on_interact as never);
        s.world!.setObj(id, { done: true });
      });
      return true;
    }
    if (id === 'inspect_school_dark_hanging_film' && !o.s.done) {
      this.cut(async () => {
        this.st.applyEffects(o.def.props.on_interact as never);
        s.world!.setObj(id, { done: true });
        await this.dlg('dlg_ch1_school_chase_start', 'dlg_ch1_dark_hanging_film');
        if (this.once('chase_started_by_director')) { this.st.setFlag('flag_school_chase_started'); this.startSchoolChase(true); }
      });
      return true;
    }
    if (id === 'inspect_darkroom_floor_tile') this.st.setFlag('flag_darkroom_tile_found');

    // 4.2 停电之前，安全灯还亮着，不能修
    if (id === 'gate_school_darkroom' && o.s.state === 'broken' && !this.flag('flag_school_blackout')) {
      s.say('水槽上方的红色安全灯亮着。');
      return true;
    }

    // 6.1 小屋：吊钩或红光点（covered）都接受红色玻璃纸（关卡 README §4-8）
    if (id === 'obj_cabin_hook' || (id === 'gate_forest_cabin' && o.s.state === 'covered')) {
      if (this.flag('flag_made_red_gate')) return false;
      this.cut(async () => {
        if (!this.st.itemCount('item_red_cellophane')) { await this.dlg('dlg_ch1_cabin_need_red'); return; }
        if (s.active.id !== 'char_june') { await this.dlg('dlg_ch1_cabin_not_june', 'dlg_ch1_cabin_hook_not_june'); return; }
        await this.dlg('dlg_ch1_cabin_gate', 'dlg_ch1_cabin_gate_open');
        this.makeCabinGate();
      });
      return true;
    }
    return false;
  }

  /** NPC 对白结束后的推进（剧情文件里不写目标推进，由这里补） */
  private afterNpc(id: string, d: string): void {
    const s = this.s;
    if (d === 'dlg_ch1_sheriff_check' && (this.flag('flag_sheriff_check_pass') || this.flag('flag_sheriff_check_fail'))) {
      this.st.setFlag('flag_gray_house_unlocked');
      this.st.unlockMap('map_gray_house');
      this.pending.push(async () => { this.cut(async () => { await this.dlg('dlg_ch1_after_sheriff'); this.st.addObjective('obj_visit_gray_house'); }); });
    }
    if (d === 'dlg_ch1_ruth_camera') {
      // 露丝拿出坏相机：放在她旁边，切到琼去修
      const ruth = s.world?.obj('npc_ruth_gray');
      this.st.setFlag('flag_ruth_camera_offered');
      if (ruth && !s.world!.obj('obj_dad_camera_broken')) {
        const p = s.world!.nearestFree('layer_real', { x: ruth.def.x + TILE, y: ruth.def.y + TILE }, 3);
        s.world!.addRuntimeObject({ id: 'obj_dad_camera_broken', type: 'device', x: p.x, y: p.y, left: p.x - px(8), top: p.y - px(8), w: 0, h: 0, layer: 'real', sync: 'layer_only', props: { state: 'broken', repaired_state: 'on', device_type: 'camera' } }, s.viewLayer);
      }
      this.switchTo('char_june');
    }
    if (d === 'dlg_ch1_otis' && this.flag('flag_otis_let_in')) this.otisStepAside();
  }

  onRepaired(o: WObj): void {
    const s = this.s;
    if (this.inCh3) { this.ch3.b2.onEmp(o); this.ch3.b3.onEmp(o); return; }
    if (this.ch2.pro.on) { this.ch2.pro.onEmp(o); return; }
    if (o.def.id === 'switch_forest_cabin_breaker') {
      // 对白 dlg_ch1_breaker_fixed 也会 set_flags flag_breaker_repaired；这里先设上，对白缺失时目标照样完成
      this.st.setFlag('flag_breaker_repaired');
      this.cut(async () => { await this.dlg('dlg_ch1_breaker_fixed'); });
    }
    if (o.def.id === 'gate_school_darkroom') {
      this.st.setFlag('flag_school_gate_repaired');
      this.cut(async () => {
        await this.dlg('dlg_ch1_school_reflection', 'dlg_ch1_darkroom_sink');
        this.st.setFlag('flag_first_cross');
        await s.forceCross('gate_school_darkroom');
      });
    }
    if (o.def.id === 'obj_dad_camera_broken') {
      s.world!.removeObject(o.def.id);
      this.st.giveItem('item_dad_camera');
      this.st.setFlag('flag_has_camera');
      this.cut(async () => {
        await this.dlg('dlg_ch1_camera_fixed');
        this.st.addObjective('obj_photo_ezra_room');
        this.st.addObjective('obj_enter_school');
      });
    }
  }

  onGateCrossed(o: WObj, to: LayerId): void {
    const s = this.s;
    if (this.inCh3) { this.ch3.b2.onGateCrossed(o, to); return; }
    if (this.inCh2) { this.ch2.onGateCrossed(this.mapId, to); return; }
    if (o.def.id === 'gate_school_darkroom') {
      if (to === 'layer_dark') {
        s.todOverride = null;
        if (this.once('school_dark_arrival')) { this.st.addObjective('obj_school_dark'); this.cut(async () => { await this.dlg('dlg_ch1_school_dark_arrive', 'dlg_ch1_dark_arrival'); }); }
      } else if (this.flag('flag_school_chase_started') && !this.flag('flag_school_dark_done')) {
        s.monsters.forEach((m) => m.brain.enter('PATROL'));
        s.world!.setObj('gate_school_darkroom', { state: 'closed' }, s.viewLayer); // 红灯熄灭
        s.todOverride = null;
        this.st.setFlag('flag_saw_afterimage');
        this.cut(async () => {
          await this.dlg('dlg_ch1_school_back', 'dlg_ch1_school_return');
          this.st.setFlag('flag_school_dark_done');
          this.st.addObjective('obj_develop');
          // 4.4 逃回现实层：返回对白结束、叠影已回到巡逻之后再存（slice_flow §4.1、GDD §11 #43）
          s.setCheckpoint('cp_school_darkroom_back');
        });
      }
    }
    if (o.def.id === 'gate_forest_cabin') {
      if (to === 'layer_dark' && this.once('forest_dark_arrival')) this.cut(async () => { await this.dlg('dlg_ch1_dark_forest_arrive'); s.radio('radio_forest_direction'); });
      if (to === 'layer_real' && this.flag('flag_found_ezra') && !this.flag('flag_ch1_escape_done')) {
        s.gatePowerLocked = false;
        this.cut(async () => {
          s.monsters.forEach((m) => m.brain.enter('PATROL'));
          await this.dlg('dlg_ch1_escape_back', 'dlg_ch1_escape_done');
          this.st.setFlag('flag_ch1_escape_done');
          s.gatePower = null;
          const june = s.memberById('char_june');
          if (june) { june.flashlightLent = false; june.battery = Math.max(june.battery, 5); }
          s.setRoster(['char_theo', 'char_june', 'char_felix'], 'char_theo');
          await s.transitionTo('map_backroom', 'spawn_backroom_epilogue', 'layer_real', 0x000000, 800);
        });
      }
    }
  }

  onDialogueEnd(id: string): void {
    if (id === 'dlg_ch1_argument') {
      this.st.unlockMap('map_forest_edge');
      this.st.addObjective('obj_go_northridge');
      this.s.hud.toast('松林边缘已解锁：从主街东北的土路出发。');
    }
  }

  onItem(_id: string): void { this.syncBedroom(); }

  onClue(id: string): void {
    this.st.setVar(`ev_clue_${id}`, 1); // 目标分步用（steps.until）
    this.syncBedroom();
    if (id === 'clue_father_badge') this.st.setFlag('flag_has_father_badge');
    if (id === 'clue_gray_spot_photos') this.st.setFlag('flag_has_gray_spot_photos');
  }

  /**
   * 正在剧情强制追逐（第一章 4.4 / 6.3、第二章第 5 段桥头）：这期间不换检查点。
   * 第二章：合唱后到点灯穿越前（关卡 Q-2 发现：交给雷恩点灯时三只叠影定身、不在 SCRIPTED_CHASE，
   * 这几秒走进南延后的 cp_bridge_gap 会把 cp_bridge_chase 换掉，被抓就回到断口）
   */
  inForcedChase(): boolean {
    return (this.flag('flag_school_chase_started') && !this.flag('flag_school_dark_done'))
      || (this.flag('flag_outskirts_chase_started') && !this.flag('flag_ch1_escape_done'))
      || (this.flag('flag_ch2_bridge_chase') && !this.flag('flag_ch2_bridge_revealed'));
  }

  /** 待命队员能不能叫回来跟随（对讲机"回来"和 G 键共用）；返回不能的原因 */
  recallBlock(id: string): string | null {
    if (id === 'char_june' && this.flag('flag_made_red_gate') && !this.flag('flag_ch1_escape_done')) return '琼：我得守着门。你们去，我在这儿听着。';
    return null;
  }

  /** 切人的剧情限制：返回不能切的原因 */
  switchBlock(target: string): string | null { return this.inCh2 && !this.inCh3 ? this.ch2.switchBlock(target) : null; }
  /** 第三章：雷恩正被口令拉着走时，不能换成她；池厅握手只能是西奥 */
  seatSwitchBlock(target: string): string | null { return this.inCh3 ? this.ch3.b2.switchBlock(target) : null; }
  /** 琼调频完（第三章：开盘机、红色电话）；返回 true = 已经处理，不再报"只有杂音" */
  onTuned(m: Member): boolean { return this.inCh3 && this.busy === 0 && (this.ch3.b2.onTuned(m) || this.ch3.b3.onTuned(m)); }
  /** 右上角目标那句话：第三章按进度改写 */
  guideText(obj: string, text: string): string { return this.inCh3 ? this.ch3.guideText(obj, text) : this.ch2.pro.on ? this.ch2.pro.guideText(obj, text, this.s.hud.touchKeys) : text; }
  guideTarget(t: GuideTarget): GuideTarget { return this.inCh3 ? this.ch3.b3.guideTarget(this.ch3.b2.guideTarget(t)) : t; }
  /** 走进检查点、存快照之前 */
  beforeCheckpoint(id: string): void { if (this.inCh3) this.ch3.b2.beforeCheckpoint(id); }
  /** 剧情没让过的红灯：只能看 */
  lampLocked(o: WObj): boolean { return this.ch3.b2.lampLocked(o); }
  /** 不让窥视的原因（西奥在池厅） */
  peekBlock(m: Member): string | null { return this.inCh3 ? this.ch3.b2.peekBlock(m) : null; }
  /** 弹弓 / 对讲机打中会响的东西（第二章第 5 段桥头的铃） */
  onNoiseHit(id: string): void { if (this.inCh2 && !this.inCh3) this.ch2.onNoiseHit(id); }
  /** 放大机过曝结束、底片没烧完（第二章第 8 段） */
  onEnlargerFizzled(): void { if (this.inCh2 && !this.inCh3) this.ch2.onEnlargerFizzled(); }

  /** 对讲机指令让待命队员开关了灯（systems §9.3）。P5：琼守门时叫她合上探照灯电闸 */
  onCommandLight(_who: string, obj: string, on: boolean): void {
    if (obj === 'switch_forest_cabin_breaker' && on) {
      this.st.setFlag('flag_floodlight_used');
      this.s.radio('radio_june_floodlight_on');
    }
  }

  /** 带 requires_item 的灯装上了道具（P2：安全灯包上红玻璃纸，不消耗） */
  onLampFitted(o: WObj): void {
    if (o.def.id === 'lamp_gray_safelight') {
      this.st.setFlag('flag_garage_safelight_wrapped');
      this.s.say('剪下一小块包在灯泡上，大半卷还在。', 'char_june');
    }
  }

  onLampPulled(_o: WObj): void { /* 预留 */ }

  /** P2 车库：放大机 / 显影盘（systems §8.3 的判定表，见 game/puzzles.ts） */
  private garageInteract(id: string): void {
    const s = this.s, w = s.world!;
    const white = [...w.objects.values()].some((o) => o.def.type === 'lamp' && o.def.props.circuit === 'circuit_gray_garage' && o.s.state === 'on');
    const red = w.obj('lamp_gray_safelight')?.s.state === 'on' && this.flag('flag_garage_safelight_wrapped');
    const st = { whiteOn: white, redOn: !!red, hasPaper: this.st.itemCount('item_exposed_paper') > 0, developed: this.flag('flag_contact_sheet_developed') };
    const say = (t: string, who = 'narrator') => s.say(t, who);
    if (id === 'inspect_gray_garage_enlarger') {
      switch (garageEnlarger(st)) {
        case 'done': say('放大机里还夹着以斯拉的底片。'); break;
        case 'have_paper': say('相纸已经在手里了。放进显影盘吧。'); break;
        case 'ruined': say('白光一照，相纸一下子全黑了。……放大机里还夹着底片，再放一张。'); break;
        case 'take': this.st.giveItem('item_exposed_paper', 1); say('放大机下压着一张曝过光的相纸。'); break;
        default: break;
      }
      return;
    }
    switch (garageTray(st)) {
      case 'done': say('显影盘里的药水还在。相纸已经冲好了。'); break;
      case 'no_paper': say('三只显影盘，药水还没倒掉。'); break;
      case 'too_bright': this.st.removeItem('item_exposed_paper'); say('太亮了，什么都显不出来。……白光一照，相纸一下子全黑了。'); break;
      case 'too_dark': say('太黑了，什么都看不见。'); break;
      case 'develop':
        this.st.removeItem('item_exposed_paper');
        this.cut(async () => {
          s.extraLights.push({ x: w.obj('inspect_gray_garage_tray')!.def.x, y: w.obj('inspect_gray_garage_tray')!.def.y, r: px(20), red: true });
          await s.sayAsync('相纸在红光下慢慢浮出图像：主街，汽水招牌。');
          await s.sayAsync('招牌下的人行道上有一块灰斑，被红蜡笔圈了起来。');
          await s.sayAsync('旁边写着字……"第四个"。', 'char_june');
          s.extraLights.pop();
          this.st.setFlag('flag_contact_sheet_developed');
          this.st.giveClue('clue_ezra_contact_sheet');
          if (!this.flag('flag_knows_soda_spot')) this.st.addObjective('obj_find_fourth_spot');
        });
        break;
      default: break;
    }
  }

  onFlag(id: string, value: boolean): void {
    if (!value) return;
    if (this.inCh3) { this.ch3.onFlag(id); return; }
    if (this.inCh2) { this.ch2.onFlag(id); return; }
    const s = this.s;
    switch (id) {
      case 'flag_otis_let_in': this.otisStepAside(); break;
      case 'flag_school_chase_started':
        if (!this.seen('chase_started_by_director')) this.pending.push(() => { this.once('chase_started_by_director'); this.startSchoolChase(true); });
        break;
      case 'flag_school_blackout': this.s.todOverride = 'prologue'; break;
      case 'flag_film_handed': this.handFilm(); break;
      case 'flag_knows_soda_spot':
        // P3：两条路线（推论 / 调频回声）都走这里；拍照点从此高亮
        if (!this.flag('flag_photo_soda_sign')) this.st.addObjective('obj_photo_soda');
        break;
      case 'flag_breaker_repaired': break;
      case 'flag_met_wren': {
        const p = s.world?.spawn('spawn_from_main_street');
        if (p && this.mapId === 'map_backroom') s.addActor('wren', 'spr_wren', { x: p.x, y: p.y + px(6) });
        break;
      }
    }
  }

  // ═════════════════════════════ 4.1 奥蒂斯（人类看守） ═════════════════════════════
  watcherEnabled(_id: string): boolean {
    // 第二章：只有 B 线格雷家的邻居看守用视野（费恩随行只做扫视，ch2_mechanics §4.3.1）
    if (this.inCh3) return this.busy === 0 && this.ch3.watcherEnabled();
    if (this.inCh2) return _id === 'npc_neighbor_watcher' && this.s.active.layer === 'layer_real' && this.busy === 0;
    return this.mapId === 'map_school' && !this.inPrologue() && !this.flag('flag_otis_let_in') && !this.flag('flag_entered_school') && this.s.active.layer === 'layer_real' && this.busy === 0;
  }

  /** GDD §11 #32：满足说服条件（有相机、有灰斑照片）且在 trg_school_otis_zone 里时，不算被发现 */
  watcherExempt(_id: string, t: { id?: string; x: number; y: number }): boolean {
    if (this.inCh3) return this.ch3.watcherExempt(t.id ?? '');
    const canPersuade = this.flag('flag_has_camera') && this.flag('flag_has_gray_spot_photos');
    const zone = this.s.world?.parsed.triggers.find((z) => z.id === 'trg_school_otis_zone');
    const inZone = !!zone && t.x >= zone.left && t.x < zone.left + zone.w && t.y >= zone.top && t.y < zone.top + zone.h;
    return canPersuade && inZone;
  }

  onSpotted(w: Watcher, _who: string): void {
    const s = this.s;
    if (this.inCh3) { this.ch3.onSpotted(); return; }
    if (this.inCh2) { this.ch2.onSpotted(w); return; } // 第二章 B 线格雷家巡夜邻居（以前播的是第一章奥蒂斯的对白）
    this.cut(async () => {
      // 被抓次数越多，奥蒂斯越不耐烦（GDD #61）
      this.st.incVar('var_otis_caught');
      const n = Number(this.st.getVar('var_otis_caught'));
      await this.dlg(...(n >= 3 ? ['dlg_ch1_otis_spotted_3'] : n === 2 ? ['dlg_ch1_otis_spotted_2'] : []), 'dlg_ch1_otis_spotted', 'dlg_ch1_otis_caught');
      const west = s.active.x < w.home.x - px(48);
      const spawn = west ? 'spawn_from_main_street' : 'spawn_school_gym_side';
      s.cameras.main.fadeOut(200);
      await s.waitSec(0.3);
      s.members.forEach((m, i) => { if (m.hidden) return; m.layer = 'layer_real'; s.placeMember(m.id, spawn); m.x -= i * 6; });
      w.reset();
      s.cameras.main.fadeIn(300);
    });
  }

  onWatcherHear(_w: Watcher): void { if (this.inCh3) { this.s.hud.subtitle(CH3_TEXT.hear, 3); return; } this.s.hud.subtitle(this.inCh2 ? '巡夜的邻居：嗯？……谁在那边？' : '奥蒂斯：嗯？……谁在那边？', 3); }

  private otisStepAside(): void {
    const s = this.s, w = s.world;
    if (!w || this.mapId !== 'map_school') return;
    w.setObj('door_school_front', { open: true }, s.viewLayer);
    const o = w.obj('npc_otis_miller');
    if (o) { o.pos = { x: o.def.x - px(32), y: o.def.y }; o.sprite?.setPosition(o.pos.x, o.pos.y + px(8)).setDepth(o.pos.y); }
    for (const wt of s.watchers) { wt.pos = { x: wt.home.x - px(32), y: wt.home.y }; wt.enabled = false; }
  }

  // ═════════════════════════════ 4.2–4.4 学校暗房 / 暗面 ═════════════════════════════
  /** 进了门厅就给"查看暗房"（第一步指警戒线那扇门）；以前要推开暗房门才有，门厅到暗房之间没有目标（云端测试 A-5） */
  private schoolDarkroomObjective(): void {
    if (this.flag('flag_entered_school') && !this.flag('flag_first_cross')) this.st.addObjective('obj_school_darkroom');
  }

  allowEcho(o: WObj): boolean {
    if (o.def.id === 'echo_school_darkroom') return this.flag('flag_school_blackout') && this.busy === 0;
    return this.busy === 0;
  }

  onEcho(o: WObj): void {
    if (this.inCh3) { this.ch3.onEcho(o); return; }
    if (o.def.id === 'echo_school_darkroom') this.cut(async () => {
      await this.s.waitSec(3.5);
      await this.dlg(this.flag('flag_theo_guilt_hint') ? 'dlg_ch1_school_echo_glance' : 'dlg_ch1_school_echo_plain', 'dlg_ch1_darkroom_echo_reaction');
    });
  }

  /** 4.3c：叠影第一次出现，躲进储物柜。脚本保证它不会抓人（slice_flow 4.3 前三节没有失败可能） */
  private startHideDemo(): void {
    const s = this.s;
    this.cut(async () => {
      await this.dlg('dlg_ch1_school_hide_now', 'dlg_ch1_dark_tut_hide');
      const mo = s.monsters.find((m) => m.id === 'afterimage_school_hall');
      if (mo) {
        mo.harmless = true;
        const demo = s.world!.parsed.paths.path_school_dark_demo?.pts;
        if (demo) { mo.brain.patrol = demo; mo.brain.x = demo[0].x; mo.brain.y = demo[0].y; mo.brain.patrolIdx = 1; mo.brain.enter('PATROL'); }
        mo.revealUntil = s.now + 3;
      }
      this.hideDemo = { phase: 'wait_hide', t: 0 };
    });
  }

  private async finishHideDemo(): Promise<void> {
    const s = this.s;
    const mo = s.monsters.find((m) => m.id === 'afterimage_school_hall');
    if (mo) { mo.brain.enter('ALERT'); mo.brain.focus = 1.2; mo.brain.target = null; } // 在柜门外"对焦"
    await s.waitSec(1.6);
    if (mo) {
      const hall = s.world!.parsed.paths.path_school_dark_long_hall?.pts;
      if (hall) { mo.brain.patrol = hall; mo.brain.patrolIdx = 0; mo.brain.x = hall[0].x; mo.brain.y = hall[0].y; }
      mo.brain.enter('PATROL');
      mo.harmless = false;
    }
    if (this.real('dlg_ch1_school_hall_plan') || !this.real('dlg_ch1_dark_after_hide')) await this.dlg('dlg_ch1_school_hall_plan');
    else { await this.dlg('dlg_ch1_dark_after_hide'); await this.dlg('dlg_ch1_dark_long_hall'); }
    this.st.setFlag('flag_saw_afterimage');
    s.setCheckpoint('cp_school_long_hall');
  }

  private startSchoolChase(first: boolean): void {
    const s = this.s;
    if (this.mapId !== 'map_school' || s.active.layer !== 'layer_dark') return;
    const w = s.world!;
    w.setObj('door_school_dark_classroom_south', { open: true }, s.viewLayer);
    w.setObj('door_school_dark_darkroom_east', { open: true }, s.viewLayer);
    s.spawnMapMonster('afterimage_school_intercept');
    const hall = s.monsters.find((m) => m.id === 'afterimage_school_hall');
    if (hall) hall.harmless = false;
    if (first) {
      // 追逐从教室后面开始；检查点就设在这一刻（失败重来时双方位置和第一次一样）
      if (hall) { const p = T(47, 4); hall.brain.x = p.x; hall.brain.y = p.y; hall.brain.enter('PATROL'); }
      s.setCheckpoint('cp_school_classroom');
    }
    this.stunHintShown = false;
    // 给玩家一点起跑时间
    s.hud.subtitle(first ? '跑！回暗房的红光！' : '跑回暗房的红光！', 2);
    s.time.delayedCall(first ? 600 : 1200, () => s.scriptedChase(['afterimage_school_hall', 'afterimage_school_intercept']));
  }

  // ═════════════════════════════ 第 3 段 / 第 5 段：照片 ═════════════════════════════
  onPhoto(_id: string): void { this.syncFilmFlag(); }

  /** 旧版哈维对白的"交出胶卷"选项需要 flag_film_has_exposures */
  private syncFilmFlag(): void {
    const f = this.st.d.film;
    const has = f.state === 'none' && f.exposures.length > 0;
    if (has !== this.flag('flag_film_has_exposures')) this.st.setFlag('flag_film_has_exposures', has);
  }

  private handFilm(): void {
    const f = this.st.d.film as GameScene['state']['d']['film'] & { developing?: string[] };
    if (!f.exposures.length) return;
    f.developing = [...f.exposures];
    f.exposures = []; f.shots = 0;
    f.state = 'developing';
    f.requested_at_transition = Number(this.st.getVar('var_map_transitions') ?? 0);
    this.st.removeItem('item_film_roll');
    this.st.setFlag('flag_film_handed', false);
    this.st.setVar('ev_film_handed', 1); // 目标分步用：交了胶卷、还没取照片
    this.syncFilmFlag();
    this.s.hud.toast('胶卷交给了哈维（换个地方，照片就洗好了）');
  }

  private collectPhotos(): void {
    const f = this.st.d.film as GameScene['state']['d']['film'] & { developing?: string[] };
    const list = f.developing ?? [];
    for (const pid of list) {
      const def = DATA.photos[pid];
      if (def?.result.give_clue) this.st.giveClue(def.result.give_clue);
      if (pid !== 'photo_none') this.st.setFlag(`flag_developed_${pid}`);
    }
    f.developing = [];
    f.state = 'none';
    f.requested_at_transition = null;
    this.s.hud.toast(`照片洗好了（${list.length} 张）`);
    this.st.setFlag('flag_photos_collected');
    this.st.setFlag('flag_film_collected');
    this.st.setVar('ev_backroom_photos', 0);
    this.st.setVar('ev_film_handed', 0);
    if (this.mapId === 'map_backroom' && this.once('backroom_photos')) this.cut(() => this.photosTalk());
  }

  private async photosTalk(): Promise<void> {
    const missing = !this.flag('flag_developed_photo_ezra_room') || !this.flag('flag_developed_photo_soda_sign');
    if (missing) {
      // 漏拍保护（slice_flow 第 5 段）：提醒缺哪张；哈维可以再冲（无限胶卷）
      // P3 第三层保底：缺汽水招牌那张时，等于告诉玩家位置
      if (!this.flag('flag_developed_photo_soda_sign')) this.st.setFlag('flag_knows_soda_spot');
      await this.dlg('dlg_ch1_photos_missing', 'dlg_ch1_backroom_missing_photos');
      this.st.addObjective('obj_retake_photos');
      return;
    }
    this.st.setFlag('flag_all_photos_developed');
    await this.dlg('dlg_ch1_photos_ready', 'dlg_ch1_backroom_photos');
    this.st.addObjective('obj_decode');
  }

  // ═════════════════════════════ 第 6 段：小屋红光门 / 烧印 / 外围 ═════════════════════════════
  private restoreGarage(): void {
    const w = this.s.world;
    const sw = w?.obj('switch_gray_garage');
    if (sw && !this.s.switchOn(sw) && sw.def.props.circuit) this.s.flipSwitch(sw, true, this.s.viewLayer);
  }

  private makeCabinGate(): void {
    const s = this.s, w = s.world!;
    w.setObj('gate_forest_cabin', { state: 'open' }, s.viewLayer);
    const june = s.memberById('char_june');
    s.gatePower = june ? Math.max(june.battery, 1) : 100;
    this.st.setFlag('flag_made_red_gate');
    // 机制裁决（mech-puzzles 52480cc）：6.1 挂到门上时消耗红色玻璃纸
    this.st.removeItem('item_red_cellophane');
    this.st.addObjective('obj_reply');
    if (w.obj('switch_forest_cabin_breaker') && !this.flag('flag_breaker_repaired')) this.st.addObjective('obj_floodlight');
    this.switchTo('char_theo');
    this.setupCabinGuard();
    s.setCheckpoint('cp_forest_cabin');
    s.radio('radio_june_gate_ok');
  }

  /** 琼守门：没有手电，待命在小屋红光门旁（2 格内 → 守门监听） */
  private setupCabinGuard(): void {
    const s = this.s;
    if (!s.memberById('char_june')) s.setRoster([...this.st.d.roster, 'char_june'], s.active.id);
    const june = s.memberById('char_june');
    if (!june) return;
    june.flashlightLent = true;
    june.flashlightOn = false;
    if (s.active === june) this.switchTo('char_theo');
    s.placeMember('char_june', 'spawn_forest_june_guard', 'wait', 'layer_real');
  }

  onBurn(_o: WObj, _sym: string, correct: boolean): boolean {
    const s = this.s;
    this.cut(async () => {
      if (correct) {
        await this.dlg('dlg_ch1_burn_right', 'dlg_ch1_burn_correct');
        this.st.setFlag('flag_reply_key_sent');
        if (this.st.d.objectives.active.includes('obj_floodlight')) this.st.completeObjective('obj_floodlight');
        this.st.addObjective('obj_find_ezra');
        // 先标记回声再存检查点：反过来的话读这个档会再播一遍以斯拉的回声（云端测试 A-12）
        const echo = this.once('echo_forest');
        s.setCheckpoint('cp_dark_forest_wall');
        if (echo) s.radio('radio_ezra_echo_forest');
      } else await this.dlg('dlg_ch1_burn_wrong');
    });
    return true; // 剧情对白接管，不再执行地图里的 on_wrong 'say'
  }

  private tryUnderPool(): void {
    const s = this.s;
    if (this.flag('flag_found_ezra') || this.busy > 0) return;
    if (s.active.id !== 'char_theo') { if (this.once('pool_need_theo')) s.hud.toast('这得西奥自己去。'); return; }
    if (!this.once('under_pool')) return;
    this.cut(async () => {
      showEzraFilm(s);
      const gp = s.world!.spawn('spawn_guardian_silhouette');
      const g = gp ? s.addActor('guardian', 'actor_guardian', { x: gp.x, y: gp.y + px(70) }, { alpha: 0, depth: 20002 }) : null;
      if (g) void s.animate(6, (p) => g.setAlpha(0.85 * p));
      // 镜头抬高一点：池子里的人不被屏幕顶上的计时条压住；演完回到西奥身上
      const cam = s.cameras.main;
      cam.stopFollow();
      cam.pan(cam.midPoint.x, cam.midPoint.y - px(18), 500, 'Sine.easeInOut');
      await this.dlg('dlg_ch1_under_pool', 'dlg_ch1_outskirts_under_pool');
      s.follow(s.active, 0.2);
      this.st.setFlag('flag_found_ezra');
      this.st.setFlag('flag_saw_guardian');
      s.monsters.forEach((m) => { m.brain.enter('ALERT'); m.brain.focus = 1.0; });
      s.radio('radio_june_scream');
      await s.waitSec(1.0);
      if (this.real('dlg_ch1_escape_go') || !this.real('dlg_ch1_outskirts_under_pool')) await this.dlg('dlg_ch1_escape_go');
      this.st.addObjective('obj_escape');
      this.startOutskirtsChase(true);
    });
  }

  /** 6.3 强制追逐（只在外围，GDD §11 #29）：两只叠影追西奥；菲利克斯从灌木出来跟上 */
  private startOutskirtsChase(first: boolean): void {
    const s = this.s;
    if (this.mapId !== 'map_northridge_outskirts') return;
    const felix = s.memberById('char_felix');
    if (s.active.id !== 'char_theo') this.switchTo('char_theo');
    if (felix) {
      if (felix.hidden) { const o = s.world!.obj(felix.hide_spot_id ?? ''); if (o) o.occupants = o.occupants.filter((x) => x !== felix.id); felix.hidden = false; felix.hide_spot_id = null; }
      felix.autoHidden = false;
      s.placeMember('char_felix', { x: s.active.x + px(12), y: s.active.y + px(8) }, 'follow');
      felix.mode = 'follow';
    }
    if (first) { s.monsters.forEach((m) => m.brain.enter('PATROL')); s.setCheckpoint('cp_outskirts_escape'); }
    s.gatePowerLocked = true;
    s.time.delayedCall(first ? 600 : 1200, () => { if (this.mapId === 'map_northridge_outskirts') s.scriptedChase(['afterimage_outskirts_a', 'afterimage_outskirts_b']); });
  }

  onCheckpointRestored(caught: string | null = null): void {
    if (this.inCh3) { this.ch3.onCheckpointRestored(caught); return; }
    if (this.inCh2) this.ch2.onCheckpointRestored(this.mapId);
    if (this.mapId === 'map_school' && this.flag('flag_school_chase_started') && !this.flag('flag_school_dark_done')) this.pending.push(() => this.startSchoolChase(false));
    if (this.mapId === 'map_northridge_outskirts' && this.flag('flag_found_ezra') && !this.flag('flag_ch1_escape_done')) this.pending.push(() => this.startOutskirtsChase(false));
    if (this.mapId === 'map_forest_edge' && this.flag('flag_made_red_gate') && !this.flag('flag_ch1_escape_done')) this.setupCabinGuard();
    if (this.hideDemo && this.hideDemo.phase !== 'done') {
      this.hideDemo = null;
      const mo = this.s.monsters.find((m) => m.id === 'afterimage_school_hall');
      if (mo) mo.harmless = false;
    }
  }

  // ═════════════════════════════ 尾声 ═════════════════════════════
  private epilogue(): void {
    const s = this.s;
    s.todOverride = 'dusk';
    s.placeMember('char_june', 'spawn_backroom_seat_june', 'wait');
    s.placeMember('char_felix', 'spawn_backroom_seat_felix', 'wait');
    this.cut(async () => {
      await s.waitSec(0.8);
      await this.dlg('dlg_ch1_epilogue');
      const split = this.real('dlg_ch1_epilogue_knock') || !this.real('dlg_ch1_epilogue');
      if (split) await this.dlg('dlg_ch1_epilogue_photo');
      const p = s.world!.spawn('spawn_from_main_street');
      if (p) s.addActor('wren', 'spr_wren', { x: p.x, y: p.y + px(6) });
      s.world!.setObj('door_backroom_back', { open: true }, s.viewLayer);
      if (split) await this.dlg('dlg_ch1_epilogue_knock');
      this.st.setFlag('flag_met_wren');
      this.st.setFlag('flag_ch1_complete');
      // A-14：尾声结束写一次自动存档（有 flag_ch1_complete）——标题"继续"据此直接进第二章，不再从尾声开头重播
      s.writeAutoSave();
      await s.waitSec(1.0);
      await s.playRecap('ch1'); // 章末回顾（GDD #63）
      const mins = Math.floor(s.playTime / 60), secs = Math.floor(s.playTime % 60);
      const caught = Number(this.st.getVar('var_catch_count') ?? 0);
      s.lastRun = { sec: s.playTime, caught };
      await s.titleCard(`第一章　完\n\n游戏时间 ${mins} 分 ${secs} 秒　·　被抓 ${caught} 次\n\n感谢游玩`, 6);
      await s.endTeaser(); // E15 片尾预告（制作者彩蛋）
      s.modals.closeAll();
      s.showTitle();
    });
  }

  // ═════════════════════════════ 每帧 ═════════════════════════════
  update(dt: number): void {
    const s = this.s;
    if (this.busy === 0 && this.pending.length && !s.modals.open && !s.transitioning && !s.crossingNow) {
      const fn = this.pending.shift()!;
      void fn();
    }
    if (this.inCh3) { if (this.busy === 0 && !s.modals.open && !s.transitioning) this.ch3.update(dt); return; }
    if (this.inCh2) { if (this.busy === 0 && !s.modals.open && !s.transitioning) this.ch2.update(this.mapId); return; } // 以下全是第一章的逐帧事件
    // 4.3c 躲柜子示范
    if (this.hideDemo && this.busy === 0) {
      const h = this.hideDemo;
      h.t += dt;
      if (h.phase === 'wait_hide' && (s.active.hidden || h.t > 25)) { h.phase = 'walk'; h.t = 0; }
      else if (h.phase === 'walk') {
        const mo = s.monsters.find((m) => m.id === 'afterimage_school_hall');
        const near = mo && Math.hypot(mo.x - T(6, 12).x, mo.y - T(6, 12).y) < px(24);
        if (near || h.t > 14) { h.phase = 'done'; this.cut(() => this.finishHideDemo()); }
      }
    }
    // 4.4 追逐：截击的叠影靠近时提示聚光
    if (this.mapId === 'map_school' && this.flag('flag_school_chase_started') && !this.flag('flag_school_dark_done') && !this.stunHintShown) {
      const ic = s.monsters.find((m) => m.id === 'afterimage_school_intercept');
      if (ic && Math.hypot(ic.x - s.active.x, ic.y - s.active.y) < px(72)) { this.stunHintShown = true; s.hud.subtitle('按住 F！用聚光照它！', 3); }
    }
    // 6.2 走近倒下的岗亭墙时提示烧印（不管有没有经过空地触发区）
    if (this.mapId === 'map_forest_edge' && s.active.layer === 'layer_dark' && !this.flag('flag_reply_key_sent') && this.busy === 0 && !this.seen('dark_clearing')) {
      const wall = s.world!.obj('burn_tower_wall');
      if (wall && Math.hypot(wall.def.x - s.active.x, wall.def.y - s.active.y) < px(80) && this.once('dark_clearing')) this.cut(async () => { await this.dlg('dlg_ch1_burn_hint', 'dlg_ch1_dark_forest_clearing'); });
    }
    // 6.2 琼守门：叠影靠近时对讲机提醒
    this.juneNearCd = Math.max(0, this.juneNearCd - dt);
    if (this.mapId === 'map_forest_edge' && s.active.layer === 'layer_dark' && this.juneNearCd <= 0 && this.flag('flag_made_red_gate') && !this.flag('flag_found_ezra')) {
      if (s.monsters.some((m) => Math.hypot(m.x - s.active.x, m.y - s.active.y) < px(72))) { this.juneNearCd = 20; s.radio('radio_june_scream'); }
    }
    // 6.3 菲利克斯把两只叠影都引到灯下
    if (this.mapId === 'map_northridge_outskirts' && !this.flag('flag_found_ezra') && s.monsters.length >= 2) {
      const lamp = s.world!.obj('lamp_outskirts_faulty');
      if (lamp && s.monsters.every((m) => m.state === 'EDGE_WAIT' && Math.hypot(m.x - lamp.def.x, m.y - lamp.def.y) < px(64)) && this.once('felix_lured')) s.radio('radio_felix_lamp_lured');
    }
    // 外围：菲利克斯先进了触发区，再换成西奥站在池下
    if (this.mapId === 'map_northridge_outskirts' && !this.flag('flag_found_ezra') && s.active.id === 'char_theo' && this.busy === 0) {
      const z = s.world!.parsed.triggers.find((t) => t.id === 'trg_outskirts_under_pool');
      if (z && s.active.x >= z.left && s.active.x < z.left + z.w && s.active.y >= z.top && s.active.y < z.top + z.h) this.tryUnderPool();
    }
  }

  // ═════════════════════════════ 工具 ═════════════════════════════
  switchTo(id: string): void {
    const i = this.s.members.findIndex((m) => m.id === id);
    if (i >= 0 && i !== this.s.activeIdx) this.s.trySwitch(i, true);
  }

  /** 给调试面板：当前段落 */
  segmentLabel(): string {
    const f = (x: string) => this.flag(x);
    if (this.inPrologue()) return '序章';
    if (f('flag_ch1_complete')) return '第一章完';
    if (f('flag_ch1_escape_done')) return '尾声';
    if (f('flag_deduced_tower')) return '第 6 段';
    if (f('flag_school_dark_done')) return '第 5 段';
    if (f('flag_has_camera')) return '第 4 段';
    if (f('flag_sheriff_check_pass') || f('flag_sheriff_check_fail')) return '第 3 段';
    if (f('flag_backroom_door_open')) return '第 2 段';
    return '第 1 段';
  }

  /** 调试/段落跳转后：重置导演的运行时状态 */
  /** 跳段/新游戏：作废旧过场（epoch），清空过场队列，并清掉上一段的补间、相机效果、穿越过场（GameScene.clearTransient） */
  reset(): void {
    this.epoch++;
    this.ch2.pro.reset();
    this.ch3.reset();
    this.pending = []; this.busy = 0; this.s.cutscene = 0; this.hideDemo = null; this.stunHintShown = false;
    this.s.clearTransient();
  }
}
