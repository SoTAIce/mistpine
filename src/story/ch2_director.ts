// 第二章剧情导演（第一版）：第二章状态下接管 Director 的地图进入 / 触发区 / 出口 / 互动 / flag 事件，
// 第一章的过场一律不再播。挂接表依据剧情 docs/story/ch2_handover.md §5、关卡 README §3 的"按 ID 挂事件的触发区"。
// 对白自己会设的 flag 不在这里重复设；这里只决定"什么时候播哪段"、加目标、少量状态（大团转向、推开教学叠影）。
import type { GameScene } from '../scenes/GameScene';
import type { WObj } from '../game/world';
import type { Watcher } from '../game/watcher';
import { DATA } from '../data';
import { TILE } from '../core/units';
import { lydiaOpening } from '../game/ch2/npc_dialogue';
import { Ch2Prologue } from './ch2_prologue';

export interface Ch2DirectorCtx {
  s: GameScene;
  once(key: string): boolean;
  cut(fn: () => Promise<void>): void;
  dlg(...ids: string[]): Promise<boolean>;
  /** 等当前对白 / 过场结束再跑（flag 常在对白中途被设，不能叠在上面） */
  later(fn: () => Promise<void>): void;
}

export const CHASE_LEAD_TOAST = '玛琳一把拽起雷恩：跑！（跑到桥头的信号灯，交给雷恩点灯）';
/** 追逐开始时雷恩还没透支：最多等这么多帧（director.update 每帧一次）再弹"拽起雷恩" */
export const CHASE_TOAST_WAIT = 90;
/** 第 7 段 B 开场雷恩头痛（机制 §4.3.2、§7；对白 dlg_ch2_fenn_b_intro"指针停在 82"） */
export const FENN_B_STRAIN = 82;
/** 第 6 段图书馆墙上日历给的线索（地图 on_interact 同名，导演拦下互动后补发） */
export const CALENDAR_CLUE = 'clue_halloween_calendar';
/** 用户裁决 2026-12-17 Q-5：第 6 段的推论必做——读完缩微胶片**并且**线索板连出"周三满开"才进第 7 段 */
export const SEG6_DONE_FLAG = 'flag_deduced_wednesday';
/** 第 7 段才出现的费恩和两名随行（地图上一直有，导演在第 7 段之外删掉） */
export const FENN_NPCS = ['npc_dr_fenn', 'npc_fenn_aide_a', 'npc_fenn_aide_b'];
/** Q-8（剧情定稿 ch2_q_rulings_text.md §3.2 / B.2）：check_fenn 掷完后、费恩回话前，出面那个人的应付台词 */
export const FENN_FACE_DIALOGUE: Record<string, string> = {
  char_theo: 'dlg_ch2_fenn_b_face_theo',
  char_june: 'dlg_ch2_fenn_b_face_june',
  char_felix: 'dlg_ch2_fenn_b_face_felix',
  char_wren: 'dlg_ch2_fenn_b_face_wren',
  char_marlene: 'dlg_ch2_fenn_b_face_marlene',
};
/** 出面的人对应的应付台词；变量为空（旧存档）或对白不存在返回 null（跳过台词，费恩播原句） */
export function fennFaceDialogue(face: unknown): string | null {
  const id = typeof face === 'string' ? FENN_FACE_DIALOGUE[face] : undefined;
  return id && DATA.dialogues[id] ? id : null;
}
/** Q-5（剧情定稿 A.3）：两帧胶片读完时琼的引导，按有没有看过挂历二选一 */
export function wednesdayPrompt(calendarSeen: boolean): string {
  return calendarSeen ? 'dlg_ch2_library_wednesday_prompt_cal' : 'dlg_ch2_library_wednesday_prompt';
}
/**
 * Q-13（用户裁决 2026-12-19）：第 6 段（过桥回到现实之后）"周三满开"推论还没连、挂历也还没看时，
 * 线索板的通用提示"📌 线索好像能连起来了"先不弹（目标和琼都在让玩家去看挂历）；看过挂历再弹。
 */
export function clueReadyMuted(flag: (f: string) => boolean): boolean {
  return flag('flag_ch2_bridge_revealed') && !flag(SEG6_DONE_FLAG) && !flag('flag_library_calendar_seen');
}
export function seg6Done(flag: (f: string) => boolean): boolean { return flag('flag_library_microfilm_read') && flag(SEG6_DONE_FLAG); }
/** 第 6 段：线索齐了（读完胶片、看过挂历）还没连推论时提示一次（剧情定稿 ch2_q_rulings_text.md A.2） */
export const DEDUCE_HINT = '东西齐了。打开线索板（C），把红灯泡、周三的试验、别靠近水塔和挂历连起来。';
/** 第 6 段走到图书馆门口、推论还没连：给什么提示（null = 不提示）。只提示，不拦人 */
export function libraryLeaveHint(flag: (f: string) => boolean, hasCalendar: boolean): string | null {
  if (!flag('flag_library_microfilm_read') || flag(SEG6_DONE_FLAG)) return null;
  return hasCalendar ? DEDUCE_HINT : CALENDAR_HINT;
}
export const CALENDAR_HINT = '好像还缺一条：看看墙上的挂历。';
/** 第 4 段暗面主街出口：木板没撬 / 电话没接不让走（P-15）。返回提示文字（剧情定稿 docs/story/ch2_q_rulings_text.md §1），null = 放行 */
export function darkExitBlock(flag: (f: string) => boolean): string | null {
  if (!flag('flag_ch2_dark_boards_pried')) return '木板钉得死死的。这活儿得玛琳的撬棍来。';
  if (!flag('flag_ch2_booth_call')) return '……那部电话还没人接。接了再走。';
  return null;
}
/** 第 5 段追逐：玛琳离信号灯这么近就交回雷恩（雷恩跟在后面一两步） */
export const CHASE_HANDOFF_PX = 3 * TILE;
export const BRIDGE_CHASERS = ['afterimage_bridge_1', 'afterimage_bridge_2', 'afterimage_bridge_3'];
/** 第 5 段终点：交给雷恩点灯时追击叠影被定住的秒数（关卡 ch2_levels §2.7） */
export const SIGNAL_FREEZE_S = 6;

/** 第 5 段 E1（关卡 ch2_levels §2.7）：追逐开始时 1 号叠影的脚本站位；地图没有 mk_chase_e1 时用这个格子兜底 */
export const CHASE_E1_MARK = 'mk_chase_e1';
export const CHASE_E1_TILE = { x: 15, y: 12 };
/** 第 5 段 E2：桥头的铃（坐标点 device_bridge_bell，铃本体是同一格的 noise_river_rail_bell） */
export const BRIDGE_BELL_MARK = 'device_bridge_bell';
export const BRIDGE_BELL_IDS = ['noise_river_rail_bell', 'device_bridge_bell'];
export const BRIDGE_BELL_TILE = { x: 11, y: 5 };
/** E2：2 号叠影被铃声引开的秒数（到铃下站一会儿再接着追） */
export const BELL_LURE_S = 8;
/**
 * E2（关卡 ch2_levels §2.7"2 号在西岸，堵在信号灯前"）：打铃之前 2 号守在灯前这一格；玛琳走进 LAMP_GUARD_WAKE_PX 它才扑上来。
 * 以前追逐一开始 2 号就跟着冲上桥，提示弹出后不到 1 秒打铃才有用，真人来不及（2026-12-22 实测 Q-15）
 */
export const LAMP_GUARD_TILE = { x: 12, y: 10 };
export const LAMP_GUARD_WAKE_PX = 4 * TILE;
export const E1_HINT = '玛琳：前面那只挡着桥面——冲过去按 R，把它推开！';
export const E2_HINT = '桥头那只还守着灯。按 V 叫菲利克斯：打桥头的铃，把它引开。';
/** E2 提示的一次性标记（director.once 存成 ev_<key>）；Q-1：被抓重来时清掉，重来那趟再提示一次 */
export const E2_HINT_ONCE = 'ch2_chase_e2_hint';
/** R-2：B 线车库拿到工作证后跳到周一上午 */
export const B_MONDAY_CARD = '周一，上午';
export const B_MONDAY_VAR = 'ch2_b_monday';
export const B_MONDAY_SPAWN = 'spawn_from_backroom';
/**
 * Q-14（用户裁决 2026-12-19）：A 线第 5 段过桥回到现实（周日傍晚）→ 第 6 段图书馆（周一上午）的时间过渡。
 * 离开河湾桥时 → 淡出 → 黑屏"周一，上午"→ 直接到图书馆门口（同第 6 段跳段预设的出生点）→ 淡入 → 自动存档。
 */
export const A_MONDAY_CARD = B_MONDAY_CARD;
export const A_MONDAY_VAR = 'ch2_a_monday';
export const A_MONDAY_MAP = 'map_library';
export const A_MONDAY_SPAWN = 'spawn_from_main_street';
export const A_MONDAY_CP = 'cp_ch2_a_monday';
/** A 线、过桥逃出来了、还没跳到周一、胶片也还没读（老存档已经在第 6 段以后的不补播） */
export function aMondayDue(flag: (f: string) => boolean, getVar: (v: string) => unknown): boolean {
  return !flag('flag_ch1_keep_secret') && flag('flag_ch2_bridge_revealed') && !flag('flag_library_microfilm_read') && !getVar(A_MONDAY_VAR);
}
/** 潜入格雷家时不能切到路口等着的队友 */
export const SNEAK_SWITCH_BLOCK = '菲利克斯正一个人潜进去，大家在路口等着，现在叫不过来。';
/** B 线潜入格雷家：琼交给菲利克斯的备用钥匙（剧情对白 dlg_ch2_gray_key_handoff 给；对白不存在 / 没给就由导演直接给 + toast） */
export const GRAY_KEY = 'item_gray_spare_key';
export const GRAY_KEY_TOAST = '琼把一把备用钥匙塞给菲利克斯。';
/** 打完电话后取代 door_gray_front / door_gray_back 的夜间锁门（地图 door_locked + event_open，requires_flag flag_ch2_dads_called） */
export const GRAY_NIGHT_DOORS: Record<string, string> = {
  door_gray_front_night: '菲利克斯用备用钥匙轻轻拧开了前门。',
  door_gray_back_night: '菲利克斯用备用钥匙轻轻拧开了后门。',
};
export const FELIX_SNEAK_SUBTITLE = '菲利克斯：（小声）一起进去那叫游行。我一个人去，你们在路口等我。我不怕，腿怕。';
/** R-10：第 8 段第一次大型干扰没把底片烧完 */
export const ENLARGER_REST_TOAST = '还差一点……先去长椅上歇一会儿再来。';

const tileCenter = (t: { x: number; y: number }) => ({ x: t.x * TILE + TILE / 2, y: t.y * TILE + TILE / 2 });

/** 第二章状态：开始了第二章（含序章） */
export function ch2Active(hasFlag: (f: string) => boolean): boolean {
  return hasFlag('flag_ch2_start') || hasFlag('flag_ch2_prologue_active') || hasFlag('flag_ch2_prologue_done');
}

/** 按顺序挑第一个存在且 require_flags 满足的对白（剧情"pick"） */
export function pickDialogue(ids: string[], ok: (id: string) => boolean): string | null {
  return ids.find((id) => !!DATA.dialogues[id] && ok(id)) ?? null;
}

/** R-6：莉迪亚"激活工作证"那一步播哪段（有证原版；没证无证版，无证版不存在时退回原版） */
export function lydiaBadgeDialogue(hasFlag: (f: string) => boolean, exists: (id: string) => boolean): string | null {
  const want = hasFlag('flag_ch2_has_badge') ? 'dlg_ch2_lydia_badge' : exists('dlg_ch2_lydia_badge_nobadge') ? 'dlg_ch2_lydia_badge_nobadge' : 'dlg_ch2_lydia_badge';
  return exists(want) ? want : null;
}

export class Ch2Director {
  /** 序章：进行中时接管下面所有事件，第 1 段以后的一律不触发 */
  readonly pro: Ch2Prologue;
  constructor(private c: Ch2DirectorCtx) { this.pro = new Ch2Prologue(c); }
  private get s() { return this.c.s; }
  private get st() { return this.c.s.state; }
  private flag(f: string): boolean { return this.st.hasFlag(f); }
  private get route(): 'A' | 'B' { return this.flag('flag_ch1_keep_secret') ? 'B' : 'A'; }
  /** 一串对白依次播（缺的、条件不满足的跳过） */
  private chain(...ids: string[]): Promise<void> {
    return (async () => { for (const id of ids) await this.c.dlg(id); })();
  }
  private play(key: string, ...ids: string[]): void {
    if (this.c.once(key)) this.c.cut(() => this.chain(...ids));
  }
  /** flag 触发的对白：排队到当前对白结束后；已经看过的跳过（对白自己设的 flag 不会让它重播） */
  private playAfter(key: string, ...ids: string[]): void {
    if (!this.c.once(key)) return;
    this.c.later(() => this.chain(...ids.filter((id) => !this.st.getVar(`seen_${id}`))));
  }
  /** 对白存在（"有就播"的可选对白） */
  private real(id: string): boolean { return !!DATA.dialogues[id]; }
  private objective(id: string): void { if (DATA.objectives[id]) this.st.addObjective(id); }

  onMapLoaded(mapId: string): void {
    const s = this.s, dark = s.active.layer === 'layer_dark';
    s.todOverride = null;
    if (this.pro.on) { this.pro.onMapLoaded(mapId); return; }
    // 第 4、5 段分队默认：菲利克斯留守现实层（ch2_levels §5），玛琳进暗面撬木板、推开（以前默认勾前 4 个，玛琳被留下）
    s.forceRoster?.(undefined, this.flag('flag_ch2_gate_soda_open') && !this.flag('flag_ch2_bridge_revealed') ? ['char_felix'] : undefined);
    switch (mapId) {
      case 'map_backroom': {
        // 后门：第一章第 1 段琼拉开插销后一直开着；第二章导演接管后没人再开它，第 1 段出不了后屋（云端测试 B）
        s.world?.setObj('door_backroom_back', { open: true });
        // 费恩和两名随行只在第 7 段出现（地图 requires_flag 只是 flag_ch2_start 占位，关卡 README 注明"实际条件由导演设"）
        const seg7 = seg6Done((f) => this.flag(f)) && !this.flag('flag_ch2_fenn_visited');
        if (!seg7) for (const id of FENN_NPCS) s.world?.removeObject(id);
        if (!seg7) s.watchers = s.watchers.filter((wt) => !wt.o.def.id.startsWith('npc_fenn_aide'));
        // 第 1 段开场（剧情 §5：一场接一场）
        if (!this.flag('flag_ch2_wren_terms')) {
          // 约定之后窗外白车经过（剧情 §5 第 1 段 dlg_ch2_fenn_car，之前没挂）
          this.play('ch2_backroom_open', 'dlg_ch2_backroom_arrival', 'dlg_ch2_wren_cannot_say', 'dlg_ch2_wren_device', 'dlg_ch2_backroom_terms', 'dlg_ch2_fenn_car');
          this.objective('obj_ch2_wren');
        } else if (seg7) {
          this.fennVisit((fn) => this.c.cut(fn));
        } else if (this.flag('flag_ch2_lydia_ally') && !this.flag('flag_ch2_complete')) {
          // 尾声之后：章末回顾（recap.json 的 ch2）→"第二章 完"→ 回标题（同第一章；以前播完尾声就停在后屋）
          if (this.entryOnce('ch2_epilogue')) this.c.cut(async () => {
            await this.chain('dlg_ch2_epilogue_chips', 'dlg_ch2_epilogue_card', 'dlg_ch2_epilogue_radio', 'dlg_ch2_epilogue_a', 'dlg_ch2_epilogue_b');
            await this.chapterEnd();
            this.entryDone('ch2_epilogue');
          });
        }
        break;
      }
      case 'map_photo_darkroom':
        // 第 1 段段末：到暗房 → 雷恩说汽水招牌（设 flag_wren_joined，obj_ch2_wren 完成；之前没挂，第 1 段目标永远完不成）
        if (!this.flag('flag_ch2_darkroom_rest_taught')) this.play('ch2_darkroom_arrive', 'dlg_ch2_darkroom_arrive', 'dlg_ch2_wren_soda_sign');
        else if (!this.flag('flag_wren_joined')) this.play('ch2_soda_sign', 'dlg_ch2_wren_soda_sign');
        else if (this.flag('flag_ch2_fenn_visited') && !this.flag('flag_ch2_follower_seen')) this.objective('obj_ch2_see_follower');
        break;
      case 'map_main_street':
        if (dark) this.darkStreetEnter();
        // 第 2 段开场（周日）要等第 1 段走完（暗房、汽水招牌）；以前一出后屋就播，还说"雷恩留在哈维那边"
        if (!dark && this.flag('flag_wren_joined') && !this.flag('flag_ch2_sunday_a') && !this.flag('flag_ch2_sunday_b')) {
          this.play('ch2_sunday', ...(this.route === 'A' ? ['dlg_ch2_sunday_plan_a'] : ['dlg_ch2_sunday_plan_b']));
          this.objective(this.route === 'A' ? 'obj_ch2_sheriff' : 'obj_ch2_bridge_lead');
        }
        break;
      case 'map_gray_house':
        // 第 2 段 B：夜里露丝上夜班，不在家（对白"对不起，格雷太太"）；第一章的露丝 NPC 不出现
        s.world?.removeObject('npc_ruth_gray');
        if (this.route === 'B' && this.flag('flag_ch2_bridge_lead') && !this.flag('flag_ch2_has_badge')) this.objective('obj_ch2_badge');
        if (this.route === 'B' && this.flag('flag_ch2_dads_called') && !this.flag('flag_ch2_has_badge')) this.felixSneak();
        // R-2 保底：拿到工作证、还没跳到周一（读到了转场前的存档）→ 直接跳
        else if (this.route === 'B' && this.flag('flag_ch2_has_badge') && !this.st.getVar(B_MONDAY_VAR) && this.c.once('ch2_b_monday_resume')) this.c.cut(() => this.mondayMorning());
        break;
      case 'map_river_bridge':
        if (dark) { this.play('ch2_bridge_arrive', 'dlg_ch2_bridge_arrive'); this.objective('obj_ch2_bridge'); }
        break;
      case 'map_library':
        this.objective('obj_ch2_read_microfilm');
        break;
      case 'map_forest_edge':
        if (this.flag('flag_negative_burned') && !this.flag('flag_ch2_lydia_ally')) { this.play('ch2_forest_wait', 'dlg_ch2_forest_wait'); this.objective('obj_ch2_lydia'); }
        break;
    }
    // Q-14 保底：没从桥的出口走（地图快速移动、读了过桥后的老存档）→ 到了别的图就地播一次字卡，不换图
    if (mapId !== 'map_river_bridge' && !dark && aMondayDue((f) => this.flag(f), (v) => this.st.getVar(v))) { this.st.setVar(A_MONDAY_VAR, 1); this.c.cut(() => this.mondayMorning('A', null)); }
  }

  /**
   * 进图就开演、做完会设 flag 的段落（第 7 段费恩来访、尾声）的防重入：只记在内存里，不写进存档。
   * 12-16 实机测试 P-18：以前用 once（存进 vars），进后屋的检查点自动存档在 once 之后写，读这个档 → 段落永远不再开始（第 7 段 B 卡在"回后屋"）
   */
  private entering = new Set<string>();

  /**
   * 第 7 段：A 线警长上门（无潜行）；B 线搜查 + check_fenn。进后屋时开始；
   * 也可能在后屋里连出推论时开始（12-18 实机测试 P-23，见 onFlag SEG6_DONE_FLAG）。
   */
  private fennVisit(run: (fn: () => Promise<void>) => void): void {
    // 第 7 段目标：推论里的 add_objective 之外再保底加一次（没做推论直接回后屋也有）
    this.objective('obj_ch2_fenn');
    if (!this.entryOnce('ch2_fenn')) return;
    const s = this.s;
    run(async () => {
      await this.c.dlg('dlg_ch2_fenn_arrive');
      if (this.route === 'A') { await this.chain('dlg_ch2_fenn_a_sheriff', 'dlg_ch2_fenn_a_codeword_light'); await this.endFenn(); }
      else {
        // 12-16 实机测试 P-20：机制 §4.3.2"本段开场 set_strain 82"、旁白"指针停在 82"——以前只有跳段预设设了，连续玩时雷恩头痛是个位数
        s.setStrain?.('char_wren', FENN_B_STRAIN, 'at_least');
        await this.c.dlg('dlg_ch2_fenn_b_intro'); s.ch2live.startFenn();
      }
      this.entryDone('ch2_fenn');
    });
  }

  /**
   * 12-18 实机测试 P-23：人在后屋里打开线索板连出"周三满开"（回后屋才想起连推论，很常见），
   * 以前进图时已经把费恩和随行删了、来访只在进图时判断——什么都不发生，箭头指着古斯，只能出门再进来。
   * 现在：把费恩三人放回来（看守也重建），等推论对白播完就开始来访。
   */
  private fennVisitInPlace(): void {
    const s = this.s;
    if (s.world?.id !== 'map_backroom' || s.active.layer !== 'layer_real') return;
    if (!seg6Done((f) => this.flag(f)) || this.flag('flag_ch2_fenn_visited')) return;
    for (const id of FENN_NPCS) {
      const def = s.world.parsed.objects.find((o) => o.id === id);
      if (def && !s.world.obj(id)) s.world.addRuntimeObject?.(def, 'layer_real');
    }
    s.rebuildWatchers?.();
    this.fennVisit((fn) => this.c.later(fn));
  }
  private entryOnce(key: string): boolean { if (this.entering.has(key)) return false; this.entering.add(key); return true; }
  private entryDone(key: string): void { this.entering.delete(key); }

  /** 第 5 段追逐：玛琳领跑、雷恩跟随；玛琳不在同一层（或不在队里）就切雷恩 */
  private chaseLead(announce: boolean): void {
    const s = this.s, m = s.memberById?.('char_marlene'), w = s.memberById?.('char_wren');
    if (m && w && !m.map && !w.map && m.layer === w.layer && !m.hidden) {
      s.forceActive?.('char_marlene');
      w.mode = 'follow';
      w.hidden = false;
      // 12-16 实机测试 P-13：flag 在合唱结束那一刻设，雷恩下一帧才透支，"拽起雷恩"以前比"雷恩抱着头蹲了下去"先弹。
      // 她还没蹲下就先挂着，等她蹲下（或最多 CHASE_TOAST_WAIT 帧）再弹
      if (announce) { if (w.collapse > 0) s.hud?.toast?.(CHASE_LEAD_TOAST); else this.chaseToastWait = CHASE_TOAST_WAIT; }
    } else s.forceActive?.('char_wren');
  }
  private chaseToastWait = 0;
  private flushChaseToast(): void {
    if (this.chaseToastWait <= 0) return;
    const w = this.s.memberById?.('char_wren');
    if (--this.chaseToastWait > 0 && w && w.collapse <= 0) return;
    this.chaseToastWait = 0;
    this.s.hud?.toast?.(CHASE_LEAD_TOAST);
  }

  /** 第 5 段追逐：玛琳跑到信号灯 CHASE_HANDOFF_PX 以内 → 交回雷恩（信号灯只有她能点；追逐中自己换不了人） */
  private chaseHandoff(): void {
    const s = this.s, a = s.active;
    if (!this.flag('flag_ch2_bridge_chase') || this.flag('flag_ch2_bridge_revealed') || a?.id !== 'char_marlene') return;
    const g = s.world?.obj?.('gate_river_signal'), w = s.memberById?.('char_wren');
    if (!g || g.s.state !== 'broken' || !w || w.map || w.layer !== a.layer) return;
    const z = s.world?.parsed?.triggers?.find((t) => t.id === 'trg_bridge_signal_zone');
    const inZone = !!z && a.x >= z.left && a.x < z.left + z.w && a.y >= z.top && a.y < z.top + z.h;
    if (!inZone && Math.hypot(g.def.x - a.x, g.def.y - a.y) > CHASE_HANDOFF_PX) return;
    // 云端测试 2026-12-12 P-5，按关卡 ch2_levels §2.7 终点：
    // ①雷恩站到玛琳的位置（"推到灯前"）——她作为跟随者落在后面约 4 格、头痛 100 走得慢，以前一交接就被身后的叠影抓；
    // ②追击的叠影被脚本定住 SIGNAL_FREEZE_S 秒，确认对白 + 2 s 读条不会被打断。以前没做，成功路线走不通
    s.placeMember?.('char_wren', { x: a.x, y: a.y });
    s.forceActive?.('char_wren');
    for (const mo of s.monsters ?? []) if (BRIDGE_CHASERS.includes(mo.id)) mo.brain.freezeScripted(SIGNAL_FREEZE_S);
    s.hud?.toast?.('玛琳把雷恩推到灯前："点灯！"（对信号灯按 R）');
  }

  /** 被抓回检查点：第 5 段追逐重新开始（玛琳领跑，三只小叠影接着追） */
  onCheckpointRestored(mapId: string): void {
    if (this.pro.on) return;
    if (mapId !== 'map_river_bridge' || !this.flag('flag_ch2_bridge_chase') || this.flag('flag_ch2_bridge_revealed')) return;
    this.chaseLead(false);
    const s = this.s;
    // 追逐的三只叠影回各自的出生点再追（云端测试 2026-12-12 P-4）：检查点 cp_bridge_chase 是追逐开始那一刻存的，
    // 叠影的位置 / 状态也在快照里——叠影 1 恢复在离重生点 2 格的地方、还是 CHASE，约 1.5 秒又抓到人，无限循环
    for (const id of BRIDGE_CHASERS) {
      const mo = s.monsters?.find((m) => m.id === id);
      const o = s.world?.parsed?.objects?.find((x) => x.id === id && x.type === 'monster');
      if (mo && o) mo.brain.restore({ x: o.x, y: o.y, state: 'PATROL', patrolIdx: 0 });
    }
    // R-5：E1 重来时 1 号照样摆回桥面中段；E2 的铃声引开随 restore 清掉，菲利克斯的弹弓冷却也清掉，可以再打一次铃
    this.placeE1();
    this.resetLampGuard();
    // 12-16 实机测试 P-14：玛琳的推开冷却（20 s）也清掉——E1 那只又站回桥面中段，冷却还在就推不开、挤不过去，只能再被抓
    for (const id of ['char_felix', 'char_marlene']) { const m = s.memberById?.(id); if (m) m.ability_cooldown = 0; }
    // 用户裁决 2026-12-17 Q-1：E2"按 V 叫菲利克斯打铃"每趟重来都再提示一次（第一趟常常没看到就被抓了）
    this.st.setVar?.(`ev_${E2_HINT_ONCE}`, 0);
    s.time?.delayedCall?.(1200, () => { if (s.world?.id === 'map_river_bridge' && !this.flag('flag_ch2_bridge_revealed')) s.scriptedChase?.(BRIDGE_CHASERS); });
  }

  /** 每帧（没有对白 / 过场时）：第 1 段第一次切到雷恩 → 落地灯教学（剧情 §5 dlg_ch2_wren_lamp_teach，之前没挂） */
  update(mapId: string | null): void {
    if (this.pro.on) { this.pro.update(mapId); return; }
    if (mapId === 'map_river_bridge') { this.flushChaseToast(); this.chaseHints(); this.chaseHandoff(); }
    if (mapId === 'map_backroom' && this.s.active?.id === 'char_wren' && this.flag('flag_ch2_wren_terms') && !this.flag('flag_wren_joined') && !this.flag('flag_ch2_wren_switched')) this.play('ch2_lamp_teach', 'dlg_ch2_wren_lamp_teach');
  }

  /** 第一趟追逐也从出生点起追（和被抓重来一样，关卡 §2.7"3 号在断口"）。以前停在巡逻到的地方，3 号可能正好堵在梯口 */
  private placeChasers(): void {
    const s = this.s;
    for (const id of BRIDGE_CHASERS) {
      const o = s.world?.parsed?.objects?.find((x) => x.id === id && x.type === 'monster');
      if (o) s.monsters?.find((m) => m.id === id)?.brain.teleport({ x: o.x, y: o.y });
    }
  }

  /** 2 号守灯：none 还没安排 / held 守着 / done 被铃引开或扑上来了 */
  private lampGuard: 'none' | 'held' | 'done' = 'none';
  private resetLampGuard(): void {
    this.lampGuard = 'none';
    // 守灯以后打铃是唯一稳妥的过法：没石子就兜底给一颗，免得检查点里一颗都没有、怎么重来都打不了铃
    if (this.st.itemCount?.('item_pebble') === 0) this.st.giveItem?.('item_pebble');
  }
  private guardLamp(): void {
    const s = this.s, a = s.active, b = s.monsters?.find((m) => m.id === 'afterimage_bridge_2')?.brain;
    if (!b || !a || b.state !== 'SCRIPTED_CHASE' || this.lampGuard === 'done') return;
    if (this.lampGuard === 'none') { if (b.lureScripted(tileCenter(LAMP_GUARD_TILE), Infinity)) this.lampGuard = 'held'; return; }
    if (Math.hypot(b.x - a.x, b.y - a.y) <= LAMP_GUARD_WAKE_PX) { b.endScriptedLure(); this.lampGuard = 'done'; }
  }

  /** 第 5 段 E1：1 号叠影摆到桥面中段（mk_chase_e1，没有就 (15,12)），向东迎着队伍来 */
  private placeE1(): void {
    if (!this.flag('flag_ch2_bridge_chase') || this.flag('flag_ch2_bridge_revealed')) return;
    const s = this.s, mo = s.monsters?.find((m) => m.id === 'afterimage_bridge_1');
    if (!mo) return;
    mo.brain.teleport(s.world?.spawn?.(CHASE_E1_MARK) ?? tileCenter(CHASE_E1_TILE));
  }

  /**
   * 第 5 段追逐中的两句教学，各只提示一次：1 号挡路时"R 推开"（E1）；2 号一开始追就"叫菲利克斯打铃"（E2）。
   * Q-15（用户裁决 2026-12-22）：E2 以前要玛琳跑到 x ≤ 18 才弹，那时 2 号已经追到桥面中段，去铃下的路正好穿过玩家的走廊，照提示做也会被抓。
   * 现在追逐一开始就弹（排在"玛琳拽起雷恩"那句后面）。
   */
  private chaseHints(): void {
    const s = this.s, a = s.active;
    if (!this.flag('flag_ch2_bridge_chase') || this.flag('flag_ch2_bridge_revealed') || a?.id !== 'char_marlene' || a.layer !== 'layer_dark') return;
    this.guardLamp();
    const near = (id: string, r: number) => { const b = s.monsters?.find((m) => m.id === id)?.brain; return !!b && b.state === 'SCRIPTED_CHASE' && Math.hypot(b.x - a.x, b.y - a.y) <= r; };
    if (near('afterimage_bridge_1', 4 * TILE) && this.c.once('ch2_chase_e1_hint')) s.hud?.toast?.(E1_HINT);
    const f = s.memberById?.('char_felix');
    if (this.chaseToastWait <= 0 && this.lampGuard !== 'done' && f && !f.map && f.layer === 'layer_real' && near('afterimage_bridge_2', Infinity) && this.c.once(E2_HINT_ONCE)) s.hud?.toast?.(E2_HINT);
  }

  /** 弹弓 / 对讲机打中了会响的东西：第 5 段 E2，桥头的铃把 2 号叠影引过去（剧本追逐本来不听声音） */
  onNoiseHit(id: string): void {
    if (!BRIDGE_BELL_IDS.includes(id) || !this.flag('flag_ch2_bridge_chase') || this.flag('flag_ch2_bridge_revealed')) return;
    const s = this.s, mo = s.monsters?.find((m) => m.id === 'afterimage_bridge_2');
    const at = s.world?.spawn?.(BRIDGE_BELL_MARK) ?? (() => { const o = s.world?.obj?.(id); return o ? { x: o.def.x, y: o.def.y } : tileCenter(BRIDGE_BELL_TILE); })();
    if (!mo?.brain.lureScripted(at, BELL_LURE_S)) return;
    this.lampGuard = 'done';
    s.hud?.toast?.('铃声在桥头炸开——守着灯的那只转过头去了。');
  }

  /** 切人限制（GameScene.switchBlockReason 调）：B 线菲利克斯一个人潜进格雷家时，不能切到路口等着的人 */
  switchBlock(targetId: string): string | null {
    const s = this.s;
    if (s.world?.id !== 'map_gray_house' || targetId === 'char_felix' || s.active?.id !== 'char_felix') return null;
    return this.sneaking() ? SNEAK_SWITCH_BLOCK : null;
  }
  private sneaking(): boolean { return this.route === 'B' && this.flag('flag_ch2_dads_called') && !this.st.getVar(B_MONDAY_VAR); }

  /** R-10：第 8 段第一次大型干扰过了、底片没烧完（GameScene 放大机过曝结束时调） */
  onEnlargerFizzled(): void {
    if (this.flag('flag_negative_burned') || !this.c.once('ch2_enlarger_need_rest')) return;
    this.c.later(async () => {
      if (this.flag('flag_negative_burned')) return;
      // 剧情新写的对白（有就播）；还没合进来时退回一句 toast，同样记 seen_（目标步骤靠它往下走）
      if (this.real('dlg_ch2_enlarger_need_rest')) { await this.c.dlg('dlg_ch2_enlarger_need_rest'); return; }
      this.s.hud?.toast?.(ENLARGER_REST_TOAST);
      this.st.setVar('seen_dlg_ch2_enlarger_need_rest', 1);
    });
  }

  /**
   * R-2：B 线格雷家车库拿到工作证 → 淡出 → 黑屏"周一，上午"→ 全队到白天主街（雷恩还在暗房的照旧在暗房）→ 淡入 → 自动存档。
   * 第 3 段目标（修招牌）由 flag_ch2_has_badge 加。
   * Q-14：A 线过桥后复用这一套（route 'A'，到图书馆；to 为 null 时就地播字卡，不换图）。
   */
  private async mondayMorning(route: 'A' | 'B' = 'B', to: [string, string] | null = ['map_main_street', B_MONDAY_SPAWN]): Promise<void> {
    const s = this.s;
    this.st.setVar(route === 'A' ? A_MONDAY_VAR : B_MONDAY_VAR, 1);
    const cam = s.cameras?.main;
    cam?.fadeOut(500, 0, 0, 0);
    await s.waitSec?.(0.6);
    s.hud?.card?.(B_MONDAY_CARD, '#000');
    await s.waitSec?.(2.2);
    // 备用钥匙用完了，菲利克斯还给琼（之后不会再用到；背包里不留）
    const keys = this.st.itemCount(GRAY_KEY);
    if (keys > 0) this.st.removeItem(GRAY_KEY, keys);
    // 当前角色换回西奥（潜入时是菲利克斯）；路口等着的人跟上
    if (s.memberById?.('char_theo') && !s.memberById('char_theo')!.map) s.forceActive?.('char_theo');
    for (const m of s.members ?? []) if (!m.map && m !== s.active) { m.mode = 'follow'; m.hidden = false; }
    if (to) s.loadMap?.(to[0], to[1], 'layer_real');
    s.setCheckpoint?.(route === 'A' ? A_MONDAY_CP : 'cp_ch2_b_monday');
    s.hud?.card?.(null);
    cam?.fadeIn(500, 0, 0, 0);
    await s.waitSec?.(0.5);
  }

  /** 第 4 段开场：进暗面主街（换图进来，或者——正常流程——穿过汽水红光点） */
  private darkStreetEnter(): void {
    if (this.flag('flag_ch2_gate_soda_open') && !this.flag('flag_dark_main_street_done')) { this.st.setFlag('flag_ch2_dark_entered'); this.play('ch2_dark_enter', 'dlg_ch2_dark_enter'); this.objective('obj_ch2_bridge'); }
  }

  /** 穿过红光点（同一张图换层，不走 onMapLoaded）：以前从汽水招牌进暗面不播第 4 段开场 */
  onGateCrossed(mapId: string, to: string): void {
    if (mapId === 'map_main_street' && to === 'layer_dark') this.darkStreetEnter();
  }

  onTrigger(id: string): void {
    if (this.pro.on) { this.pro.onTrigger(id); return; }
    switch (id) {
      // 第 2 段 B：街口被警长拦下（关卡 trg_street_sheriff_stop；周日计划 B 之后才响应，第 1 段从后屋出来路过这里不算）
      case 'trg_street_sheriff_stop':
        if (this.route === 'B' && this.flag('flag_ch2_sunday_b') && !this.flag('flag_ch2_sheriff_cold') && this.c.once('ch2_street_stop')) this.c.cut(() => this.streetStop());
        break;
      case 'trg_main_dark_peek_teach': this.play('ch2_peek_teach', 'dlg_ch2_dark_peek_teach'); break;
      // 第 4 段：门框（关卡只在 note 里写了"播 dlg_ch2_dark_frame（一次）"，之前没挂）
      case 'trg_main_dark_frame': if (this.flag('flag_ch2_gate_soda_open')) this.play('ch2_dark_frame', 'dlg_ch2_dark_frame'); break;
      case 'trg_bridge_gap_view':
        this.st.setFlag('flag_ch2_bridge_gap_view');
        this.play('ch2_gap_reveal', 'dlg_ch2_bridge_gap_reveal');
        break;
      // 图书馆推论提示（关卡触发区，之前没挂）：读完胶片、还没推出"桥是人"时提示一次
      case 'trg_library_deduce':
        this.deduceHint();
        break;
      case 'trg_river_signal_hint':
        if (this.c.once('ch2_signal_hint')) this.s.hud.toast('桥头有一盏信号灯。坏的……但灯罩是红的。');
        break;
      case 'trg_hardware_marlene_check':
        // B 线琼的父亲已给过变压器，播不提变压器的 _b 版
        if (!this.flag('flag_check_marlene_pass') && !this.flag('flag_check_marlene_fail')) this.play('ch2_marlene_check', this.route === 'B' ? 'dlg_ch2_hardware_marlene_b' : 'dlg_ch2_hardware_marlene');
        break;
      case 'trg_forest_lydia_talk':
        if (this.c.once('ch2_lydia')) this.c.cut(async () => {
          // 软版 / 硬版按 lydiaOpening（第一章出示过 或 第二章有工作证 → 软版）；缺了就用另一版兜底
          const want = lydiaOpening((f) => this.flag(f));
          const first = pickDialogue(want === 'dlg_ch2_lydia_soft' ? ['dlg_ch2_lydia_soft', 'dlg_ch2_lydia_hard'] : ['dlg_ch2_lydia_hard'], (d) => this.s.canStartDialogue(d));
          if (first) await this.c.dlg(first);
          await this.chain('dlg_ch2_lydia_truth', 'dlg_ch2_lydia_trade');
          // R-6：有工作证激活它；没有（调试状态）播无证版，同样设 flag_ch2_lydia_ally。无证版不存在时照旧播原版
          const badge = lydiaBadgeDialogue((f) => this.flag(f), (d) => !!DATA.dialogues[d]);
          if (badge) await this.c.dlg(badge);
        });
        break;
    }
  }

  /** 出口：暗面主街走出口时先播"出口"对白（设 flag_dark_main_street_done，货车撤走） */
  beforeExit(id: string): boolean {
    if (this.pro.on) return false;
    const s = this.s;
    // Q-14：A 线过桥逃出来后离开河湾桥 → "周一，上午"字卡 → 图书馆
    if (id === 'exit_river_to_main_street' && s.active.layer === 'layer_real' && aMondayDue((f) => this.flag(f), (v) => this.st.getVar(v))) {
      this.st.setVar(A_MONDAY_VAR, 1); // 先占住：过场排队期间再踩出口不重复
      this.c.cut(() => this.mondayMorning('A', [A_MONDAY_MAP, A_MONDAY_SPAWN]));
      return false;
    }
    // 第 6 段：胶片读完、推论还没连就要走 → 走到门口提示一次（不拦人，线索板在哪都能连）
    if (id === 'exit_library_to_main_street') {
      const hint = libraryLeaveHint((f) => this.flag(f), this.st.hasClue(CALENDAR_CLUE));
      if (hint && this.c.once('ch2_deduce_leave_hint')) s.hud?.toast?.(hint);
    }
    // 12-16 实机测试 P-15：出口 x4–5 两格宽，木板只钉在 x4，从 x5 能直接走出去，跳过撬木板、推开教学和以斯拉的电话
    if (id === 'exit_main_street_to_river' && s.active.layer === 'layer_dark' && !this.flag('flag_dark_main_street_done')) {
      const why = darkExitBlock((f) => this.flag(f));
      if (why) { s.hud?.toast?.(why); return false; }
    }
    if (id === 'exit_main_street_to_river' && s.active.layer === 'layer_dark' && !this.flag('flag_dark_main_street_done') && this.c.once('ch2_dark_exit')) {
      const t = s.world?.parsed.triggers.find((z) => z.id === id), layer = s.active.layer;
      this.c.cut(async () => { await this.c.dlg('dlg_ch2_dark_exit'); if (t) await s.transitionTo(String(t.props.to_map), String(t.props.to_spawn), layer); });
      return false;
    }
    return true;
  }

  onInteract(o: WObj): boolean {
    if (this.pro.on) return false;
    const id = o.def.id;
    // 第 4 段：第一次碰木板先播撬棍教学，再按一次才撬
    if (id === 'door_pry_main_dark_boards' && this.c.once('ch2_pry_teach')) { this.c.cut(() => this.chain('dlg_ch2_dark_pry_teach')); return true; }
    // 第 3 段：第一次碰后巷三件套先播勘察（剧情 §5 dlg_ch2_sign_survey，之前没挂）；没变压器时琼说缺变压器
    if ((id === 'door_pry_soda_box' || id === 'device_soda_transformer' || id === 'device_soda_neon') && !this.flag('flag_soda_box_open') && this.c.once('ch2_sign_survey')) { this.c.cut(() => this.chain('dlg_ch2_sign_survey')); return true; }
    if (id === 'device_soda_transformer' && !this.flag('flag_soda_transformer_fitted') && this.st.itemCount('item_transformer') <= 0 && this.c.once('ch2_transformer_missing')) { this.c.cut(() => this.chain('dlg_ch2_sign_transformer_missing')); return true; }
    // 第 2 段 B：电话亭两通电话（拦截、琼和西奥吵完之后；之前拨号盘照常）——唯一设 flag_ch2_bridge_lead、给变压器的地方
    if (id === 'inspect_main_street_phone_booth' && this.route === 'B' && this.flag('flag_ch2_june_theo_talked') && !this.flag('flag_ch2_dads_called')) { this.c.cut(() => this.chain('dlg_ch2_booth_call_dads')); return true; }
    // 第 2 段 B：格雷家车库工具箱（地图 pickup 只给道具；这里播对白，对白给工作证、设 flag_ch2_has_badge）
    // 打电话（天黑以后那句旁白）之前不给工作证，否则时间旁白说不通
    // 第 2 段 B 夜里：格雷家前门 / 后门锁着，拿着琼给的备用钥匙才开（没钥匙交回 GameScene，说地图上的 text）
    if (GRAY_NIGHT_DOORS[id] && !o.s.open) {
      if (this.st.itemCount(GRAY_KEY) <= 0) return false;
      this.s.world?.setObj(id, { open: true }, this.s.viewLayer);
      this.s.hud?.toast?.(GRAY_NIGHT_DOORS[id]);
      return true;
    }
    if (id === 'pickup_daniel_badge_garage' && this.route === 'B' && !o.s.taken && !this.flag('flag_ch2_dads_called')) {
      this.s.hud.toast('工具箱上挂着锁。白天在这儿翻东西太显眼了。');
      return true;
    }
    if (id === 'pickup_daniel_badge_garage' && this.route === 'B' && !o.s.taken) {
      this.c.cut(async () => {
        await this.c.dlg('dlg_ch2_gray_garage_badge');
        this.s.world?.setObj(id, { taken: true });
        // R-2（用户裁决 2026-12-14）：旁白"只能等到明天"之后直接跳到周一上午的主街，不用自己摸黑走回去
        if (this.flag('flag_ch2_has_badge')) await this.mondayMorning();
      });
      return true;
    }
    if (id === 'inspect_river_pier_marks' && this.c.once('ch2_pier_marks')) { this.c.cut(() => this.chain('dlg_ch2_bridge_real_marks')); return true; }
    if (id === 'inspect_library_calendar' && this.c.once('ch2_calendar')) {
      this.st.setFlag('flag_library_calendar_seen');
      // 12-16 实机测试 P-17：这里拦下了互动，地图 on_interact 的 give_clue 没执行，"周三满开"推论缺一张卡。对白后补发
      this.c.cut(async () => { await this.chain('dlg_ch2_library_calendar'); this.st.giveClue(CALENDAR_CLUE); });
      return true;
    }
    return false;
  }

  /** 第 6 段：进图书馆时胶片读完、挂历看过、推论还没连 → 提示一次去线索板（比如读档回来） */
  private deduceHint(): void {
    if (this.s.world?.id !== 'map_library' || !this.flag('flag_library_microfilm_read') || !this.st.hasClue(CALENDAR_CLUE) || this.flag(SEG6_DONE_FLAG)) return;
    if (this.c.once('ch2_deduce_hint')) this.s.hud?.toast?.(DEDUCE_HINT);
  }

  onFlag(id: string): void {
    switch (id) {
      // 第 1 段走完：给第 2 段的目标（周日计划在下次进主街时播），不然段末没有目标、箭头
      case 'flag_wren_joined': if (!this.flag('flag_ch2_sunday_a') && !this.flag('flag_ch2_sunday_b')) this.objective(this.route === 'A' ? 'obj_ch2_sheriff' : 'obj_ch2_bridge_lead'); break;
      // 第 2 段 A：警长坦白后露丝进门 → 周二八点 → 出门（剧情挂接表"脚本"，之前只挂了警长）
      case 'flag_ch2_sheriff_met':
        if (this.route === 'A') { this.st.setFlag('flag_ch2_ruth_enters'); this.playAfter('ch2_station_rest', 'dlg_ch2_station_ruth', 'dlg_ch2_station_tuesday', 'dlg_ch2_station_leave'); }
        break;
      // 第 2 段走完（A 警长、B 爸爸的电话都会给"桥"的线索）→ 第 3 段修招牌（之前没人加这个目标）
      // B 线：电话之后还要去格雷家车库拿工作证（ch2_levels §5.6），拿到再修招牌；先拿到工作证的直接修招牌
      case 'flag_ch2_bridge_lead': this.objective(this.route === 'B' && !this.flag('flag_ch2_has_badge') ? 'obj_ch2_badge' : 'obj_ch2_fix_sign'); break;
      case 'flag_ch2_has_badge': if (this.route === 'B' && this.flag('flag_ch2_bridge_lead')) this.objective('obj_ch2_fix_sign'); break;
      // B 线变压器来自琼父亲的电话；五金店玛琳的对白（检定通过 / 回店没过）还会再给一个，背包里只留一个
      case 'flag_check_marlene_pass': case 'flag_marlene_joined':
        if (this.route === 'B' && this.flag('flag_ch2_dads_called')) this.c.later(async () => { const n = this.st.itemCount('item_transformer'); if (n > 1) this.st.removeItem('item_transformer', n - 1); });
        break;
      // 第 2 段：雷恩留在暗房休息（周日计划台词"雷恩留在哈维先生那边休息"），第 3 段在照相馆拿到玛琳照片后出来入队
      case 'flag_ch2_sunday_a': case 'flag_ch2_sunday_b': this.wrenStays(); break;
      case 'flag_has_marlene_photo': this.playAfter('ch2_wren_joins', 'dlg_ch2_wren_joins_team'); break;
      case 'flag_wren_in_party': this.wrenRejoins(); break;
      // 修招牌各步（剧情 §5 第 3 段）
      case 'flag_soda_box_open': this.playAfter('ch2_box_pried', 'dlg_ch2_sign_box_pried'); break;
      case 'flag_soda_transformer_fitted': this.playAfter('ch2_transformer_fixed', 'dlg_ch2_sign_transformer_fixed'); break;
      // 招牌修好 → 第 4 段目标（以前要进了暗面才加，修好后目标栏空着、没有箭头）
      case 'flag_ch2_gate_soda_open': this.playAfter('ch2_sign_lit', 'dlg_ch2_sign_lit'); this.objective('obj_ch2_bridge'); this.s.forceRoster?.(undefined, ['char_felix']); break;
      // 第 4 段：撬开木板 → 推开教学（导演生成教学叠影）
      case 'flag_ch2_dark_boards_pried':
        this.st.setFlag('flag_ch2_dark_pushdemo');
        this.playAfter('ch2_shove_demo', 'dlg_ch2_dark_shove_demo');
        break;
      case 'flag_ch2_dark_shove_done': this.objective('obj_ch2_answer_booth'); break;
      // 第 5 段 L3（用户裁决 2026-12-12）：合唱后雷恩透支跪下 → 切到玛琳、雷恩跟随（"玛琳拽着雷恩跑"）；
      // 玛琳跑到信号灯前再交回雷恩点灯（chaseHandoff）。玛琳不在暗面就照旧直接切雷恩（以前合唱时当前角色不是雷恩会卡死，B25）
      case 'flag_ch2_bridge_chase': this.chaseLead(true); this.placeChasers(); this.placeE1(); this.resetLampGuard(); break;
      // 第 5 段：信号灯穿越后
      // 桥上逃出来 → 第 6 段目标（以前要进了图书馆才加，桥头之后目标栏空着）
      case 'flag_ch2_bridge_revealed': this.playAfter('ch2_bridge_escape', 'dlg_ch2_bridge_escape', 'dlg_ch2_bridge_signal_spent'); this.objective('obj_ch2_read_microfilm'); break;
      // 第 6 段读完缩微胶片 → 第 7 段目标（以前只靠线索板推论加，没人提示推论，目标栏空着）
      // Q-5（用户裁决 2026-12-17）：读完胶片不再直接给第 7 段目标；要等线索板连出"周三满开"（推论自己也 add_objective）
      case 'flag_library_microfilm_read':
        // 剧情定稿 A.3：读完两帧（帧对白之后）琼提一句"每周三……"，按有没有看过挂历二选一；推论已经连过就不播
        if (!this.flag(SEG6_DONE_FLAG)) this.playAfter('ch2_wednesday_prompt', wednesdayPrompt(this.flag('flag_library_calendar_seen')));
        if (seg6Done((f) => this.flag(f))) this.objective('obj_ch2_fenn');
        break;
      case SEG6_DONE_FLAG:
        // 推论提示：拿到新卡时线索板自己会弹"📌 线索好像能连起来了"，这里不重复；进图书馆时（trg_library_deduce）才补一句
        if (seg6Done((f) => this.flag(f))) this.objective('obj_ch2_fenn');
        this.fennVisitInPlace();
        break;
      case 'flag_river_film_seen': this.playAfter('ch2_film_after', 'dlg_ch2_bridge_film_after'); break;
      // 第 8 段
      case 'flag_ch2_follower_seen': this.playAfter('ch2_follower', 'dlg_ch2_darkroom_follower'); this.objective('obj_ch2_burn_negative'); break;
      case 'flag_ch2_enlarger_fixed': this.playAfter('ch2_enlarger_fixed', 'dlg_ch2_enlarger_fixed'); break;
      // 第 9 段走完 → 回后屋看尾声（以前莉迪亚之后没有目标）
      case 'flag_ch2_lydia_ally': this.objective('obj_ch2_return'); break;
      // 第 8 段走完 → 第 9 段目标（以前要进了松林边缘才加）
      case 'flag_negative_burned': this.playAfter('ch2_burned', 'dlg_ch2_enlarger_burned'); this.objective('obj_ch2_lydia'); break;
      // 第 7 段 B：check_fenn 结束
      case 'flag_check_fenn_pass': case 'flag_check_fenn_fail': void this.endFenn(); break;
    }
  }

  /** 第 2 段 B：警长从东边走过来拦人 → 失望 / 冷淡（按第一章警长检定）→ 走开 → 琼和西奥 */
  private async streetStop(): Promise<void> {
    const s = this.s, p = s.world?.spawn?.('spawn_main_street_sheriff_b');
    if (p && s.addActor) {
      s.addActor('sheriff_b', 'spr_sheriff_caldwell_c', { x: p.x, y: p.y + 8 }, { frame: 5, anim: 'spr_sheriff_caldwell_c_walk_left' });
      // 停在队伍最东边那个人再往东一格多（以前固定走到 (11,7)，跟在西奥身后的队友站在那里，警长叠在琼身上）
      const east = Math.max(p.x - 8 * TILE, ...(s.members ?? []).filter((m) => !m.map && m.layer === 'layer_real').map((m) => m.x + 1.5 * TILE));
      const stopX = Math.min(p.x, east);
      await s.moveActor('sheriff_b', { x: stopX, y: p.y + 8 }, Math.max(0.4, ((p.x - stopX) / (8 * TILE)) * 1.6));
      s.actors?.get('sheriff_b')?.stop().setFrame(5);
    }
    // 没有第一章存档（选择章节直接进第二章 B 线）时两个检定 flag 都没有：按"通过"（失望版）播（用户裁决 2026-12-12，原来是冷淡版）
    if (!this.flag('flag_sheriff_check_pass') && !this.flag('flag_sheriff_check_fail')) this.st.setFlag('flag_sheriff_check_pass');
    const d = pickDialogue(['dlg_ch2_street_sheriff_pass', 'dlg_ch2_street_sheriff_fail'], (id) => this.s.canStartDialogue(id));
    if (d) await this.c.dlg(d);
    if (p && s.actors?.has('sheriff_b')) {
      s.actors.get('sheriff_b')!.play('spr_sheriff_caldwell_c_walk_right', true);
      await s.moveActor('sheriff_b', { x: p.x + 2 * TILE, y: p.y + 8 }, 2);
      s.removeActor('sheriff_b');
    }
    await this.c.dlg('dlg_ch2_june_theo_b');
  }

  /**
   * 第 2 段 B 夜里进格雷家：菲利克斯一个人潜进车库，其他人在路口（入口）等（大纲 §3 第 2 段第 5 条）。
   * 云端测试 2026-12-12 P-1：以前全队跟着进，西奥被看见时旁白却说"停在菲利克斯的脸上"、送回的也是菲利克斯；
   * 车库对白也是菲利克斯在说话。离开格雷家时等着的人照常跟上（loadMap 把 wait 恢复成 follow）。
   */
  private felixSneak(): void {
    const s = this.s, f = s.memberById?.('char_felix');
    if (!f || f.map) return;
    s.forceActive?.('char_felix');
    for (const m of s.members ?? []) if (m !== f && !m.map && !m.hidden) s.placeMember?.(m.id, 'spawn_from_main_street', 'wait');
    // 切人那一刻：先琼交钥匙（对白），再弹菲利克斯的字幕。
    // 已经看过字幕、手里却没钥匙（钥匙门控之前的存档）也补给钥匙，不然进不了门
    const first = this.c.once('ch2_felix_sneak');
    const needKey = this.st.itemCount(GRAY_KEY) <= 0;
    if (!first && !needKey) return;
    this.c.cut(async () => {
      if (needKey) await this.keyHandoff();
      if (first) s.hud?.subtitle?.(FELIX_SNEAK_SUBTITLE, 5);
    });
  }

  /** 琼把露丝家的备用钥匙交给菲利克斯：剧情对白有就播（对白里 give）；没播成 / 没给 → 直接给 + toast */
  private async keyHandoff(): Promise<void> {
    const id = 'dlg_ch2_gray_key_handoff'; if (this.real(id) && !this.st.getVar(`seen_${id}`)) await this.c.dlg(id);
    if (this.st.itemCount(GRAY_KEY) > 0) return;
    this.st.giveItem(GRAY_KEY, 1);
    this.s.hud?.toast?.(GRAY_KEY_TOAST);
  }

  /** 第 2 段 B：格雷家巡夜邻居发现了人 → 送回街口（不失败，可无限重试；ch2_levels §5.6） */
  onSpotted(w: Watcher): void {
    const s = this.s;
    this.c.cut(async () => {
      this.st.incVar?.('var_ch2_watcher_caught');
      await this.c.dlg('dlg_ch2_gray_watcher_caught');
      s.cameras?.main.fadeOut(200);
      await s.waitSec?.(0.3);
      s.members.filter((m) => !m.map).forEach((m, i) => { if (m.hidden) return; m.layer = 'layer_real'; s.placeMember(m.id, 'spawn_from_main_street'); m.x -= i * 6; });
      w.reset();
      s.cameras?.main.fadeIn(300);
    });
  }

  /** 第二章结束：回顾 → 完 → 标题 */
  private async chapterEnd(): Promise<void> {
    const s = this.s;
    await s.playRecap?.('ch2');
    const mins = Math.floor(s.playTime / 60), secs = Math.floor(s.playTime % 60);
    const caught = Number(this.st.getVar('var_catch_count') ?? 0);
    await s.titleCard?.(`第二章　完\n\n游戏时间 ${mins} 分 ${secs} 秒　·　被抓 ${caught} 次`, 5);
    s.modals?.closeAll();
    // 接第三章（等这段过场收尾后再换图，免得两段过场叠在一起）
    s.time?.delayedCall(0, () => s.startCh3());
  }

  /** 第 2 段：雷恩留在暗房（跨图成员，进暗房时站在那里待命；不能切换到她） */
  private wrenStays(): void {
    const s = this.s, w = s.memberById?.('char_wren');
    if (!w || this.flag('flag_wren_in_party')) return;
    if (s.active === w) s.forceActive('char_theo');
    s.relocateMember('char_wren', 'map_photo_darkroom', 'spawn_from_photo_shop');
  }

  /** 第 3 段：雷恩从暗房出来，站到当前角色身边跟上 */
  private wrenRejoins(): void {
    const s = this.s, w = s.memberById?.('char_wren');
    if (!w || !w.map || !s.world) return;
    s.setMember('char_wren', { map: null });
    const q = s.world.nearestFree(s.active.layer, { x: s.active.x, y: s.active.y + 8 }, 3);
    w.layer = s.active.layer; w.x = q.x; w.y = q.y; w.mode = 'follow';
  }

  /** 第 7 段共同结尾：名片 → 西奥的手（guilt 版在前） */
  private async endFenn(): Promise<void> {
    if (!this.c.once('ch2_fenn_end')) return;
    this.c.later(async () => {
      await this.c.dlg('dlg_ch2_fenn_card');
      const f = pickDialogue(['dlg_ch2_theo_fingers_guilt', 'dlg_ch2_theo_fingers'], (d) => this.s.canStartDialogue(d));
      if (f) await this.c.dlg(f);
      // B 线：警长从后门塞进文件夹（剧情 seg7 dlg_ch2_sheriff_b_folder，之前没挂）
      if (this.route === 'B') await this.c.dlg('dlg_ch2_sheriff_b_folder');
      // 第 8 段目标（以前要进暗房才加，第 7 段结束后目标栏空着）
      this.objective('obj_ch2_see_follower');
    });
  }
}
