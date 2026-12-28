// 第二章调试跳段（整合验收用）：ch2_init（无存档默认）+ 各段开头需要的 flag / 队伍，传送到段落入口。
// 导演的第二章剧情串联还没做（director 只有第一章），这里只摆好状态，方便实机走图。
import type { GameScene } from '../scenes/GameScene';
import type { LayerId } from '../types/data';
import { saveToState, type SaveData } from '../core/save';
import { ch2FromCh1, ensureClue } from '../game/ch2/init';
import { afterPrologue, PRO_MAP, PRO_SPAWN, prologueState } from '../game/ch2/prologue';
import { DATA } from '../data';
import type { GameState } from '../core/state';
import { A_MONDAY_VAR } from './ch2_director';

const CH2_START_KEY = 'ch2_seg1';
export const CH2_PROLOGUE_KEY = 'ch2_prologue';

interface Ch2Preset {
  label: string;
  map: string;
  spawn: string;
  layer?: LayerId;
  flags: string[];
  roster: string[];
  active?: string;
  strain?: number;
  route?: 'A' | 'B';
  /** 跳段后设为进行中的目标 */
  objectives?: string[];
  /** 留在现实层的人（第 4、5 段菲利克斯留守，ch2_levels §5）：角色 → 出生点（support_spawn = 地图属性） */
  stay?: Record<string, string>;
  after?: (s: GameScene) => void;
  /** 已做完的推论（线索板上显示连好），输入线索一并补进线索栏 */
  deductions?: string[];
}

const TEAM = ['char_theo', 'char_june', 'char_felix', 'char_wren'];
const TEAM5 = [...TEAM, 'char_marlene'];
// 第 2 段走完（周日计划 A、警局、桥的线索）——否则跳到第 3 段会先播第 2 段开场
// 第 1 段走完（暗房、汽水招牌）：第 2 段开场（周日计划）在进主街时播
const SEG2 = ['flag_ch2_start', 'flag_ch2_wren_terms', 'flag_ch2_electroscope_built', 'flag_ch2_chair_placed', 'flag_ch2_darkroom_rest_taught', 'flag_wren_joined'];
const SEG3 = ['flag_ch2_start', 'flag_ch2_wren_terms', 'flag_ch2_electroscope_built', 'flag_ch2_chair_placed', 'flag_ch2_darkroom_rest_taught', 'flag_wren_joined', 'flag_ch2_sunday_a', 'flag_ch2_sheriff_met', 'flag_ch2_bridge_lead', 'flag_ch2_has_badge'];
/**
 * 第 2 段两条线各自走完多出来的东西（R-8）。上面的 SEGn 写的是 A 线（周日计划 A、警长），预设跳 B 线时换成 B 线这一份。
 * A：警局 → 露丝给工作证；B：街口拦截 → 琼和西奥 → 电话亭（变压器、1982 年车祸）→ 格雷家车库拿工作证 → 周一上午。
 */
export const ROUTE_SEG2_DONE: Record<'A' | 'B', { flags: string[]; items: string[]; clues: string[]; vars?: string[] }> = {
  A: { flags: ['flag_ch2_sunday_a', 'flag_ch2_sheriff_met', 'flag_ch2_ruth_enters', 'flag_ch2_ruth_met', 'flag_ch2_has_badge'], items: ['item_daniel_badge'], clues: ['clue_1982_accident'] },
  B: { flags: ['flag_ch2_sunday_b', 'flag_sheriff_check_pass', 'flag_ch2_sheriff_cold', 'flag_ch2_june_theo_talked', 'flag_ch2_dads_called', 'flag_ch2_has_badge'], items: ['item_daniel_badge', 'item_transformer'], clues: ['clue_1982_accident'], vars: ['ch2_b_monday'] },
};
const A_ONLY = ['flag_ch2_sunday_a', 'flag_ch2_sheriff_met', 'flag_ch2_ruth_enters', 'flag_ch2_ruth_met'];

/** 跳段的 flag 按路线改：第 2 段走完（有 flag_ch2_bridge_lead）的预设，B 线去掉 A 线专属的、补上 B 线的 */
export function routeFlags(flags: string[], route: 'A' | 'B'): string[] {
  if (!flags.includes('flag_ch2_bridge_lead')) return flags;
  const base = route === 'B' ? flags.filter((f) => !A_ONLY.includes(f)) : flags;
  return [...new Set([...base, ...ROUTE_SEG2_DONE[route].flags])];
}
const SEG4 = [...SEG3, 'flag_marlene_joined', 'flag_soda_box_open', 'flag_soda_transformer_fitted', 'flag_soda_sign_fixed', 'flag_ch2_gate_soda_open'];
const SEG5 = [...SEG4, 'flag_ch2_dark_entered', 'flag_ch2_dark_shove_done', 'flag_ch2_dark_boards_pried', 'flag_ch2_booth_call', 'flag_dark_main_street_done', 'flag_ch2_bridge_lead'];
/**
 * 第 6 段走完（用户裁决 2026-12-17 Q-5）：读完缩微胶片、看过挂历、**线索板连出"周三满开"**才进第 7 段。
 * 第 7 段起的预设都带上这个推论（flag + 线索板上的推论 + 四张输入卡）。
 */
export const SEG6_DEDUCTION = 'deduce_wednesday_full_develop';
const SEG7 = [...SEG5, 'flag_ch2_bridge_revealed', 'flag_river_chorus_done', 'flag_library_microfilm_read', 'flag_library_calendar_seen', 'flag_deduced_wednesday'];

export const CH2_PRESETS: Record<string, Ch2Preset> = {
  ch2_prologue: { label: '序章 红灯之外', map: PRO_MAP, spawn: PRO_SPAWN, layer: 'layer_dark', flags: ['flag_ch2_start'], roster: TEAM },
  ch2_seg1: { label: '第 1 段 后屋', map: 'map_backroom', spawn: 'spawn_backroom_start', flags: ['flag_ch2_start'], roster: TEAM },
  // B 线第 2 段（第一章选了保守秘密）：周日计划 B → 街口拦截 → 电话亭 → 格雷家车库
  ch2_seg2b: { label: '第 2 段 B 主街（街口拦截）', map: 'map_main_street', spawn: 'spawn_from_photo_shop', flags: SEG2, roster: TEAM, route: 'B', objectives: ['obj_ch2_bridge_lead'] },
  ch2_seg3: { label: '第 3 段 主街（修招牌）', map: 'map_main_street', spawn: 'spawn_from_hardware', flags: SEG3, roster: TEAM5, objectives: ['obj_ch2_fix_sign'] },
  ch2_seg4: { label: '第 4 段 主街暗面', map: 'map_main_street', spawn: 'gate_main_street_soda', layer: 'layer_dark', flags: SEG4, roster: TEAM5, strain: 30, objectives: ['obj_ch2_bridge'], stay: { char_felix: 'gate_main_street_soda' } },
  ch2_seg5: { label: '第 5 段 河湾桥（暗面）', map: 'map_river_bridge', spawn: 'spawn_from_main_street', layer: 'layer_dark', flags: SEG5, objectives: ['obj_ch2_bridge'], roster: TEAM5, strain: 40, stay: { char_felix: 'support_spawn' } },
  ch2_seg5_gap: { label: '第 5 段 桥上断口（合唱前）', map: 'map_river_bridge', spawn: 'spawn_cp_bridge_chase', layer: 'layer_dark', flags: [...SEG5, 'flag_ch2_river_arrived', 'flag_river_film_seen', 'flag_ch2_bridge_gap_view'], roster: TEAM5, strain: 40, objectives: ['obj_ch2_bridge'], stay: { char_felix: 'support_spawn' } },
  ch2_seg6: { label: '第 6 段 图书馆', map: 'map_library', spawn: 'spawn_from_main_street', flags: [...SEG5, 'flag_ch2_bridge_revealed', 'flag_river_chorus_done'], roster: TEAM5 },
  ch2_seg7b: {
    label: '第 7 段 B 后屋（费恩搜查）', map: 'map_backroom', spawn: 'spawn_backroom_start', flags: SEG7, deductions: [SEG6_DEDUCTION], roster: TEAM5, route: 'B', strain: 82,
    after: (s) => s.ch2live.startFenn(),
  },
  ch2_seg8: { label: '第 8 段 暗房', map: 'map_photo_darkroom', spawn: 'spawn_from_photo_shop', flags: [...SEG7, 'flag_ch2_fenn_visited', 'flag_check_fenn_pass', 'flag_ch2_darkroom_rest_taught'], deductions: [SEG6_DEDUCTION], roster: TEAM5, strain: 70 },
};

/** 跳段预设：flag 已满足的 ch2_ensure 保底线索补发（预设直接写 flag，没走 setFlag 的补发钩子） */
export function presetEnsureClues(st: GameState): void {
  for (const [cid, en] of Object.entries(DATA.ch2_ensure)) if (en.when && st.hasFlag(en.when)) ensureClue(st, cid);
}

/** route：从标题"选择章节 → 第二章"进来时选的第一章结局（不写 = 预设自己的路线，默认 A） */
export function jumpToCh2(s: GameScene, key: string, route?: 'A' | 'B'): void {
  const p0 = CH2_PRESETS[key];
  if (!p0) return;
  const p = route ? { ...p0, route } : p0;
  s.modals.closeAll();
  s.hud.setVisible(true);
  s.director.reset();
  s.resetState();
  const st = s.state;
  if (p.route === 'B') st.setFlag('flag_ch1_keep_secret');
  st.applyEffect({ type: 'ch2_init', fresh: true });
  const route2: 'A' | 'B' = p.route ?? 'A';
  const flags = routeFlags(p.flags, route2);
  for (const f of flags) if (s.state.d.flags[f] === undefined) st.d.flags[f] = true;
  // 第 2 段走完：工作证（A 警局 / B 车库）、B 线电话给的变压器（招牌还没装上时）、车祸线索
  if (flags !== p.flags) {
    const done = ROUTE_SEG2_DONE[route2];
    for (const it of done.items) if (st.itemCount(it) <= 0 && !(it === 'item_transformer' && flags.includes('flag_soda_transformer_fitted'))) st.giveItem(it);
    for (const c of done.clues) if (!st.d.clues.includes(c)) st.d.clues.push(c);
    for (const v of done.vars ?? []) st.d.vars[v] = 1;
  }
  if (p.flags.includes('flag_marlene_joined')) st.giveItem('item_crowbar_marlene');
  // Q-14：过桥之后的预设（第 6 段起）当作已经播过"周一，上午"字卡
  if (flags.includes('flag_ch2_bridge_revealed')) st.d.vars[A_MONDAY_VAR] = 1;
  // 预设直接写 flag，不经过 setFlag，ch2_ensure.json 的保底补发（如玛琳入队 → 红灯泡）没触发——这里补上。
  // 用户裁决 2026-12-17 Q-5：第 6 段推论必做，第 6 段预设缺红灯泡卡就连不出"周三满开"（实机发现）
  presetEnsureClues(st);
  // Q-5：做过的推论记进线索板，输入卡补齐（第 7 段起的预设）
  for (const id of p.deductions ?? []) {
    for (const c of DATA.deductions[id]?.inputs ?? []) if (DATA.clues[c] && !st.d.clues.includes(c)) st.d.clues.push(c);
    if (!st.d.deductions.includes(id)) st.d.deductions.push(id);
  }
  // 第 1 段（= 第二章开头）不预发汽水：开场对白会给一瓶，预发 3 瓶会弹"汽水：装不下了"
  if (key !== CH2_START_KEY && key !== CH2_PROLOGUE_KEY) st.giveItem('item_soda', 3);
  for (const m of ['map_main_street', 'map_river_bridge', 'map_library', 'map_police_station', 'map_photo_darkroom']) st.unlockMap(m);
  st.d.vars.var_map_transitions = 1;
  if (key === CH2_PROLOGUE_KEY) { startCh2Prologue(s); return; }
  s.setRoster(p.roster, p.active ?? (p.layer === 'layer_dark' ? 'char_wren' : 'char_theo'));
  s.loadMap(p.map, p.spawn, p.layer ?? 'layer_real');
  // 留守现实层的人：放到支援出生点，待命
  for (const [char, sp] of Object.entries(p.stay ?? {})) s.placeMember(char, sp === 'support_spawn' ? String(s.world?.parsed.props.support_spawn ?? '') : sp, 'wait', 'layer_real');
  const w = s.memberById('char_wren');
  if (w && p.strain !== undefined) w.strain = p.strain;
  // 实测 12-18：进图时的检查点在留守的人挪到现实层之前就存了，被抓回滚会把菲利克斯带回暗面、跟着队伍走。
  // 摆好留守的人之后重存一次（只影响跳段预设）
  if (p.stay && s.checkpoint) s.setCheckpoint(s.checkpoint.id);
  for (const o of p.objectives ?? []) st.addObjective(o);
  s.hud.clearTransient(); // ch2_init 发道具的一串"获得…"不留到画面上
  p.after?.(s);
}

/**
 * A-14：第一章通关存档 → 第二章开头（先演序章，再接第 1 段），状态从存档带过来、ch2_init 走非 fresh。
 * 游戏时间、对话记录、去过的地图也接着算。
 */
export function continueCh2FromSave(s: GameScene, save: SaveData): void {
  s.modals.closeAll();
  s.hud.setVisible(true);
  s.director.reset();
  s.resetState();
  s.state.load(saveToState(save));
  s.playTime = save.play_time_sec ?? 0;
  s.dlog.load(save.dialogue_log ?? []);
  s.visitedMaps = new Set(save.visited_maps ?? []);
  ch2FromCh1(s.state);
  s.state.d.vars.var_map_transitions = Math.max(1, Number(s.state.d.vars.var_map_transitions ?? 0));
  startCh2Prologue(s);
}

/** 从"第 1 段开头、还没进图"的状态进序章：整份状态先收起来，只剩雷恩一个人 */
function startCh2Prologue(s: GameScene): void {
  const p = CH2_PRESETS[CH2_PROLOGUE_KEY];
  s.state.load(prologueState(s.state.d, [...s.visitedMaps]));
  s.setRoster(['char_wren'], 'char_wren');
  s.loadMap(p.map, p.spawn, 'layer_dark');
  s.hud.clearTransient();
  s.updateHud(); // 一进图就是对白，HUD 不会自己刷新，队伍头像先换好
  s.cameras.main.fadeIn(800, 0, 0, 0);
}

/** 序章演完 → 第 1 段开头：拿回收起来的状态，其余全部清零（头痛、手电、朝向……），和直接从第 1 段开始一样 */
export function endCh2Prologue(s: GameScene): void {
  const p = CH2_PRESETS[CH2_START_KEY], base = afterPrologue(s.state.d);
  if (!base) { console.warn('[ch2] 序章没有第 1 段的底子，按无存档的第 1 段开始'); jumpToCh2(s, CH2_START_KEY); return; }
  const playTime = s.playTime, log = s.dlog.toSave(), wren = s.memberById('char_wren');
  s.modals.closeAll();
  s.director.reset();
  s.resetState();
  s.state.load(base.state);
  s.playTime = playTime;
  s.dlog.load(log);
  s.visitedMaps = new Set(base.visited);
  if (wren) { wren.flashlightOn = false; wren.focus = false; }
  s.setRoster(p.roster, 'char_theo');
  s.loadMap(p.map, p.spawn, 'layer_real');
  s.hud.clearTransient();
  s.hud.cardOnly(false);
  s.updateHud();
  s.cameras.main.fadeIn(600, 0, 0, 0);
}

/**
 * 实机走查工具（只在 ?testkit 时由控制台手动 import 使用）：预览面板在后台时 rAF 几乎不跑，
 * 所以手动推帧；无用户手势时音频没有 AudioContext，关掉 GameAudio 的逐帧回调。
 */
export function installPlaytestKit(s: GameScene): Record<string, unknown> {
  const g = s.game;
  let t = performance.now();
  const STEP = async (n: number) => { for (let i = 0; i < n; i++) { t += 16.7; g.step(t, 16.7); if (i % 60 === 59) await new Promise((r) => setTimeout(r, 0)); } };
  const ev = s.sys.events as unknown as { eventNames(): string[]; _events: Record<string, unknown>; off(n: string, fn: unknown, ctx: unknown): void };
  for (const name of ev.eventNames()) {
    const ls = ev._events[name];
    for (const l of (Array.isArray(ls) ? ls : [ls]) as { fn: unknown; context?: { constructor?: { name?: string } } }[]) if (l?.context?.constructor?.name === 'GameAudio') ev.off(name, l.fn, l.context);
  }
  s.audio = null;
  const PRESS = async (code: string, keyCode: number) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: code, code, keyCode, bubbles: true } as KeyboardEventInit));
    await STEP(3);
    window.dispatchEvent(new KeyboardEvent('keyup', { key: code, code, keyCode, bubbles: true } as KeyboardEventInit));
    await STEP(3);
  };
  /** 按 E 推进对白直到没有对白、导演空闲；返回出现过的对白 ID */
  const PLAY = async (max = 200) => {
    const seen: string[] = [];
    for (let i = 0; i < max; i++) {
      await STEP(10);
      if (!s.modals.open) { if (!s.director.isBusy) { await STEP(30); if (!s.modals.open && !s.director.isBusy) break; } continue; }
      const top = s.modals.top as unknown as { runner?: { id: string }; constructor: { name: string } };
      const id = top?.runner?.id ?? top?.constructor.name;
      if (seen[seen.length - 1] !== id) seen.push(id);
      await PRESS('KeyE', 69);
    }
    return seen;
  };
  const errs: string[] = [];
  window.addEventListener('error', (e) => errs.push(String(e.message)));
  const kit = { s, STEP, PRESS, PLAY, errs, J: async (k: string) => { jumpToCh2(s, k); return PLAY(); } };
  (window as unknown as { K: unknown }).K = kit;
  return kit;
}
