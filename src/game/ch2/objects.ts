// 第二章对象规则：requires_flag / skip_if_flag 门控、gate_river_signal 三态、dark_unplayable、shared 噪声（ch2_mechanics §4.6、§9.3）。纯逻辑。

/**
 * 对象是否出现（采纳关卡 #11）：满足 skip_if_flag 就隐藏；requires_flag 不满足也隐藏。
 * 第一章里这几种类型的 requires_flag 有自己的语义（出口锁、拍照点有效性、叠影生成），这里不管它们的 requires_flag。
 */
export const REQUIRES_FLAG_OWN_SEMANTICS = new Set(['exit', 'photo_spot', 'photo_secret', 'monster', 'checkpoint']);

export function objectPresent(type: string, props: Record<string, unknown>, hasFlag: (f: string) => boolean): boolean {
  const skip = props.skip_if_flag;
  if (skip && hasFlag(String(skip))) return false;
  const req = props.requires_flag;
  if (req && !REQUIRES_FLAG_OWN_SEMANTICS.has(type) && !hasFlag(String(req))) return false;
  return true;
}

// ── 红光点 ──
/** 可用（能穿）的红光点状态。spent 等同 closed（§4.6.2）。第三章的红灯叫 on，趟数用完就不能穿 */
export function gateUsable(state: unknown, charges?: unknown): boolean { return state === 'open' || (state === 'on' && (charges === undefined || Number(charges) > 0)); }
/** 能当窥视起点的状态（第一章：只要不是 closed；第二章：spent 也不行） */
export function gatePeekable(state: unknown): boolean { return state !== 'closed' && state !== 'spent' && state !== 'off' && state !== 'dead'; }

/**
 * gate_river_signal 显示图：state == open → lit；暗面且 transition == powering → flicker；
 * 现实在 powering 时显示 lit；其余（broken / spent）→ broken。
 */
export function signalArt(state: string, transition: string | null, dark: boolean): 'broken' | 'flicker' | 'lit' {
  if (state === 'open') return 'lit';
  if (transition === 'powering') return dark ? 'flicker' : 'lit';
  return 'broken';
}

/** 状态机：broken →(点亮) open →(全队过完 3 s) spent。返回新状态或 null（不合法） */
export function signalNext(state: string, ev: 'light' | 'crossed_done'): string | null {
  if (ev === 'light' && state === 'broken') return 'open';
  if (ev === 'crossed_done' && state === 'open') return 'spent';
  return null;
}

/** dark_unplayable 的图：没有红光点、没有叠影、不能进暗面 */
export function darkUnplayable(mapProps: Record<string, unknown>): boolean { return mapProps.dark_unplayable === true || mapProps.dark_unplayable === 'true'; }

/** 现实层命中 shared 噪声对象 → 暗面同位置的声波半径（非 shared 或暗面命中 → 0） */
export function sharedEcho(props: Record<string, unknown>, sync: string, hitLayer: 'layer_real' | 'layer_dark', echo = 80): number {
  if (hitLayer !== 'layer_real') return 0;
  return sync === 'shared' || props.sync === 'shared' ? Number(props.dark_radius ?? echo) : 0;
}

/** 调查文字：第二章（flag_ch2_start）用 text_ch2；汽水招牌修好后（flag_ch2_gate_soda_open）用 text_ch2_fixed（关卡 README §3） */
export function ch2Text(props: Record<string, unknown>, hasFlag: (f: string) => boolean): string | undefined {
  if (hasFlag('flag_ch2_start')) {
    if (props.text_ch2_fixed && hasFlag('flag_ch2_gate_soda_open')) return String(props.text_ch2_fixed);
    if (props.text_ch2) return String(props.text_ch2);
  }
  return props.text ? String(props.text) : undefined;
}

/**
 * 时段：第二章状态下读 time_of_day_ch2；第 4 段（招牌已亮、暗面主街还没走完）读 time_of_day_ch2_seg4；
 * 序章读 time_of_day_prologue。都没写就用 time_of_day。
 */
export function ch2TimeOfDay(mapProps: Record<string, unknown>, hasFlag: (f: string) => boolean): string {
  const base = String(mapProps.time_of_day ?? 'noon');
  if (hasFlag('flag_ch2_prologue_active') && mapProps.time_of_day_prologue) return String(mapProps.time_of_day_prologue);
  // 第三章：主街整队那晚是傍晚；其他时候按地图原来的时段（周二白天）
  if (hasFlag('flag_ch3_start')) return hasFlag('flag_ch3_plan_set') && mapProps.time_of_day_ch3 ? String(mapProps.time_of_day_ch3) : base;
  if (!hasFlag('flag_ch2_start')) return base;
  if (mapProps.time_of_day_ch2_seg4 && hasFlag('flag_ch2_gate_soda_open') && !hasFlag('flag_dark_main_street_done')) return String(mapProps.time_of_day_ch2_seg4);
  return mapProps.time_of_day_ch2 ? String(mapProps.time_of_day_ch2) : base;
}

/** 剧情 ch2_inspect_text.json 的一条（剧情 ch2_handover §1） */
export interface Ch2InspectText { text?: string; text_after?: string; pages?: string[]; char_lines?: Record<string, string>; text_occupied?: string }

/**
 * 第二章调查文字：第一次看且有本角色专属句 → char_lines；翻页类 → 第 prev 页；看过之后有 text_after → text_after；否则 text。
 * occupied：物件处于"被占用"状态（椅子上坐着人）时用 text_occupied。
 */
export function ch2InspectText(e: Ch2InspectText, prev: number, charId: string, occupied = false): string | undefined {
  if (occupied && e.text_occupied) return e.text_occupied;
  if (prev === 0 && e.char_lines?.[charId]) return e.char_lines[charId];
  if (e.pages?.length) return e.pages[prev % e.pages.length];
  if (prev > 0 && e.text_after) return e.text_after;
  return e.text;
}

/**
 * 机制文档写死、地图里没写的属性，按对象 ID 补默认（地图写了就以地图为准）：
 * gate_river_signal 点亮后自动穿越、kneel_after_cross、穿越时设 flag_ch2_bridge_revealed / flag_gate_river_signal_open（ch2_mechanics §4.6.2）。
 */
export function ch2PropDefaults(id: string, props: Record<string, unknown>): void {
  if (id === 'device_soda_transformer') {
    props.repaired_state ??= 'fitted';
    props.fitted_flag ??= 'flag_soda_transformer_fitted';
  }
  if (id === 'gate_river_signal') {
    props.auto_cross ??= true;
    props.on_cross ??= [{ type: 'set_flag', flag: 'flag_ch2_bridge_revealed' }, { type: 'set_flag', flag: 'flag_gate_river_signal_open' }];
    if (props.emp && typeof props.emp === 'object') (props.emp as Record<string, unknown>).collapse_mode ??= 'kneel_after_cross';
  }
}

/** 暗面遮罩浓度：地图属性 dark_alpha 优先；露天的河湾桥暗面默认 0.8（没有灯，0.93 时只剩手电圈，看不出桥和大团） */
export const DARK_ALPHA_DEFAULT: Record<string, number> = { map_river_bridge: 0.8 };
export function darkAlpha(mapId: string, mapProps: Record<string, unknown>): number {
  const v = Number(mapProps.dark_alpha);
  return Number.isFinite(v) && v > 0 ? v : DARK_ALPHA_DEFAULT[mapId] ?? 0.93;
}

/** 进图时队员相对出生点的站位（格）：第 0 个是当前角色以外的第一个 */
export const SPAWN_SPREAD: [number, number][] = [[0, 0], [-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1]];

/** 叠影精灵：地图属性 sprite 优先；河湾桥的三只"过桥小叠影"默认用美术的 spr_afterimage_small（art_handover 第二章正式出图） */
export function monsterSprite(id: string, props: Record<string, unknown>): string | null {
  if (props.sprite) return String(props.sprite);
  return id.startsWith('afterimage_bridge_') ? 'spr_afterimage_small' : null;
}

/** 地图 npc 属性和美术贴图名不一致的 NPC */
const NPC_TEX_ALIAS: Record<string, string> = { npc_neighbor: 'spr_npc_neighbor_watcher', npc_ch3_van_driver: 'spr_npc_van_driver' };
/** 同一个 npc 属性的几个人要用不同配色：按对象 ID 指定（第三章的孩子和技术员） */
export const NPC_OBJ_TEX: Record<string, string> = { npc_ch3_kid_b: 'spr_ch3_kid2_c', npc_ch3_kid_c: 'spr_ch3_kid3_c', npc_fenn_tech_b: 'spr_npc_technician_b' };

/** NPC 贴图候选（按顺序取第一个存在的）：别名、spr_<npc>、characters.json 的 sprite、去掉 npc_/char_ 前缀的 spr_<名>。npc_fenn_aide → spr_fenn_aide */
export function npcTexCandidates(npcId: string, charSprite?: string): string[] {
  return [NPC_TEX_ALIAS[npcId], `spr_${npcId}`, charSprite, `spr_${npcId.replace(/^(npc|char)_/, '')}`].filter(Boolean) as string[];
}
