// 第二章启动默认值 ch2_init（ch2_mechanics §6.1、§6.4）与保底 effect。幂等，只补缺。
import type { GameState } from '../../core/state';

// 第一章走完必定有的门控 flag 也补上（云端测试 B）：主街去松林边缘的出口要 flag_deduced_tower、去格雷家要 flag_gray_house_unlocked；
// flag_forest_arrived 让第一章的电话亭来电（requires flag_deduced_tower）不在第二章响
export const CH2_DEFAULT_FLAGS = ['flag_ch1_complete', 'flag_has_camera', 'flag_clueboard_unlocked', 'flag_met_wren', 'flag_found_ezra', 'flag_deduced_tower', 'flag_gray_house_unlocked', 'flag_forest_arrived'];
export const CH2_DEFAULT_ITEMS: [string, number][] = [
  ['item_dad_camera', 1], ['item_gm_notebook', 1], ['item_walkie_talkie', 1], ['item_clipboard', 1], ['item_spell_cards', 1],
  ['item_battery', 2], ['item_pebble', 15],
];
export const CH2_DEFAULT_CLUES = ['clue_ezra_warning'];
export const CH2_DEFAULT_MAPS = ['map_main_street', 'map_gray_house', 'map_school', 'map_forest_edge', 'map_backroom', 'map_hardware_store', 'map_photo_shop', 'map_photo_darkroom'];

/** 路线 flag：恰有一个为真。都没有 → A；都有 → 保留 A 清 B。 */
export function normalizeRoute(st: GameState): 'A' | 'B' {
  const a = st.hasFlag('flag_ch1_trust_adults'), b = st.hasFlag('flag_ch1_keep_secret');
  if (!a && !b) { st.setFlag('flag_ch1_trust_adults'); return 'A'; }
  if (a && b) { st.setFlag('flag_ch1_keep_secret', false); return 'A'; }
  return a ? 'A' : 'B';
}

/**
 * ch2_init：fresh = 没有第一章存档（开始菜单"第二章（无存档）"、调试入口）时补齐全部默认；
 * 从第一章存档接着进只做路线归一（第一章玩家的道具和可选线索按存档来）。
 */
export function ch2Init(st: GameState, fresh: boolean, knownItem: (id: string) => boolean = () => true): 'A' | 'B' {
  const route = normalizeRoute(st);
  if (!fresh) return route;
  for (const f of CH2_DEFAULT_FLAGS) if (!st.hasFlag(f)) st.setFlag(f);
  for (const [id, n] of CH2_DEFAULT_ITEMS) if (knownItem(id)) ensureItem(st, id, n);
  for (const c of CH2_DEFAULT_CLUES) st.giveClue(c);
  for (const m of CH2_DEFAULT_MAPS) st.unlockMap(m);
  if (!st.d.roster.includes('char_wren')) st.d.roster = [...st.d.roster, 'char_wren'];
  return route;
}

/**
 * A-14（用户裁决 2026-12-12）：第一章通关存档里点"继续" → 直接进第二章开头。
 * 第一章的 flag / 变量 / 道具 / 线索都带过去（路线、警长检定、莉迪亚工作证……），走 ch2_init 非 fresh 路径只做路线归一；
 * 只补第一章走完必定有的门控 flag、地图和雷恩入队，不发 fresh 的默认道具。
 * 地图物件状态清空（第二章复用的地图按第二章的初始状态摆），第一章没完成的目标清掉。
 */
export function ch2FromCh1(st: GameState): 'A' | 'B' {
  st.d.world = {};
  st.d.objectives = { active: [], done: [...st.d.objectives.done] };
  st.setFlag('flag_ch2_start');
  const route = ch2Init(st, false);
  for (const f of CH2_DEFAULT_FLAGS) if (!st.hasFlag(f)) st.setFlag(f);
  for (const m of CH2_DEFAULT_MAPS) st.unlockMap(m);
  if (!st.d.roster.includes('char_wren')) st.d.roster = [...st.d.roster, 'char_wren'];
  return route;
}

/** 第一章通关、还没进第二章的存档（A-14："继续"要进第二章，不重播尾声） */
export function isCh1FinishedSave(flags: Record<string, unknown> | undefined): boolean {
  const f = flags ?? {};
  return !!f.flag_ch1_complete && !f.flag_ch2_start && !f.flag_ch2_prologue_active && !f.flag_ch2_prologue_done;
}

/** ensure_item：背包里少于 count 才补到 count */
export function ensureItem(st: GameState, id: string, count = 1): number {
  const have = st.itemCount(id);
  return have >= count ? 0 : st.giveItem(id, count - have);
}

/**
 * ensure_clue：没有才补。variant 是一个 flag 名：补的时候设上它，让 clues.json 的 variants 用这条 flag 显示保底文本
 * （例 `flag_ch2_default` → 玛琳补的"周三，一整箱"版本）。已有线索时不设 variant flag。
 */
export function ensureClue(st: GameState, id: string, variant?: string): boolean {
  if (st.hasClue(id)) return false;
  if (variant) st.setFlag(variant);
  // 记下"这是保底补发的"：线索卡改显示 ch2_ensure.json 的文字（主会话裁决）
  st.setVar(`ensured_${id}`, 1);
  st.giveClue(id);
  return true;
}
