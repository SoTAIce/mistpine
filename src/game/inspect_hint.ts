// 调查点分级与互动提示（GDD §11 #64 第 1 条，docs/mechanics/interactions_design.md §2、§5）。纯函数，不依赖 Phaser。
//   K key 关键：有"!"，做完熄灭（是当前目标时仍亮）
//   O optional 可选：无"!"，走近浮淡光点
//   G play 玩法：无"!"，走近浮淡光点，按 E 进小游戏
//   H secret 隐藏：没有任何提示
// 设置"互动提示"三档：引导（默认）/ 全部（所有调查点都画"!"，旧体验）/ 极简（连 K 的"!"和光点都关）

export type Tier = 'key' | 'optional' | 'play' | 'secret';
export type HintMode = 'guide' | 'all' | 'minimal';
export const TIERS: readonly Tier[] = ['key', 'optional', 'play', 'secret'];
export const HINT_MODES: readonly HintMode[] = ['guide', 'all', 'minimal'];
export const HINT_LABEL: Record<HintMode, string> = { guide: '引导', all: '全部', minimal: '极简' };
export const HINT_DESC: Record<HintMode, string> = {
  guide: '关键调查点有"!"（看过就熄灭）；其他可看的东西走近才有淡光点',
  all: '所有调查点都画"!"，调查过就熄灭',
  minimal: '不画"!"也没有光点，只留目标箭头和 E 提示',
};

/** 地图没写 tier 的调查点按 K 处理（保持旧行为；第一章地图的 tier 由 validateData 检查） */
export function tierOf(props: Record<string, unknown>, activeObjectives: readonly string[] = []): Tier {
  // 第二章 tier_if：所列目标（逗号分隔）进行中时按 K（电话亭、缩微胶片阅读器平时是 P 级）
  if (props.tier_if && tierIfIds(props).some((id) => activeObjectives.includes(id))) return 'key';
  const t = props.tier;
  return typeof t === 'string' && (TIERS as readonly string[]).includes(t) ? (t as Tier) : 'key';
}

/** tier_if 列出的目标 ID */
export function tierIfIds(props: Record<string, unknown>): string[] {
  const v = props.tier_if;
  return Array.isArray(v) ? v.map(String) : v ? String(v).split(',').map((s) => s.trim()).filter(Boolean) : [];
}

export interface BangCtx {
  /** 看过（vars.insp_<id> ≥ 1 或 done） */
  done: boolean;
  /** 是当前目标（或目标步骤）的对象 */
  isTarget: boolean;
  /** bang_until 的 flag 已满足（如台球桌在开场对白后降为可选） */
  untilMet: boolean;
  /** bang_when 的目标正在进行（如松林电线只在 P5 目标激活时有"!"）；没写 bang_when 为 true */
  whenActive: boolean;
}

/** 这个调查点现在要不要画"!" */
export function showBang(mode: HintMode, tier: Tier, c: BangCtx): boolean {
  if (mode === 'minimal') return false;
  // "全部"档（有旧存档的玩家默认是它）：所有调查点都画"!"，但调查过就熄灭（当前目标除外）——
  // 以前一直亮着，玩家以为做过的事还要再做（2026-12-10 用户反馈：进学校后又被要求冲洗相纸）
  if (mode === 'all') return c.isTarget || !c.done;
  if (tier !== 'key' || c.untilMet || !c.whenActive) return false;
  return c.isTarget || !c.done;
}

/** 走近时要不要浮光点（O、G；只在"引导"档，"全部"档已有"!"） */
export function showGlow(mode: HintMode, tier: Tier): boolean {
  return mode === 'guide' && (tier === 'optional' || tier === 'play');
}

/** 光点亮度：48 px 外为 0，越近越亮，最高 0.5；1 Hz 轻轻呼吸 */
export const GLOW_RADIUS = 48;
export function glowAlpha(dist: number, t: number): number {
  if (dist >= GLOW_RADIUS) return 0;
  const near = Math.min(1, (GLOW_RADIUS - dist) / 16);
  return 0.5 * near * (0.75 + 0.25 * Math.sin(t * Math.PI * 2));
}

/** 互动键文字 */
export function inspectVerb(tier: Tier): string {
  return tier === 'optional' ? '看看' : tier === 'play' ? '玩一会儿' : tier === 'secret' ? '' : '调查';
}

// ── 设置 ──
export const HINT_KEY = 'mistpine_hints';
/** 新玩家（localStorage 里没有任何 mistpine_ 键）默认"引导"；老玩家默认"全部"；第一次决定后写回 */
export function readHintMode(storage: Storage | null = safeStorage()): HintMode {
  if (!storage) return 'guide';
  try {
    const v = storage.getItem(HINT_KEY);
    if (v && (HINT_MODES as readonly string[]).includes(v)) return v as HintMode;
    // 只认存档：加载画面的提示（mistpine_tip_seen）等在 GameScene 之前就会写键，新玩家也会有
    let old = false;
    for (let i = 0; i < storage.length; i++) if (storage.key(i)?.startsWith('mistpine_save_')) { old = true; break; }
    const m: HintMode = old ? 'all' : 'guide';
    storage.setItem(HINT_KEY, m);
    return m;
  } catch { return 'guide'; }
}
export function writeHintMode(m: HintMode, storage: Storage | null = safeStorage()): void {
  try { storage?.setItem(HINT_KEY, m); } catch { /* 无痕模式等 */ }
}
export function nextHintMode(m: HintMode): HintMode { return HINT_MODES[(HINT_MODES.indexOf(m) + 1) % HINT_MODES.length]; }
function safeStorage(): Storage | null { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } }

/**
 * 调查点在地图上画什么：shown = 物件在当前视图里存在且已揭示；stateTex = 有自己的状态图（电话亭 idle / ring_a / ring_b、擦过的黑板…）；
 * bang = 按分级和设置该不该有"!"。有状态图时图一直显示，"!"另画在图上方（D8 来电的电话亭就靠这个），否则物件本身就是"!"。
 */
export function inspectMarks(shown: boolean, stateTex: boolean, bang: boolean): { sprite: boolean; bang: boolean } {
  return { sprite: shown && (stateTex || bang), bang: shown && stateTex && bang };
}

/**
 * 暗面布景：只在现实层的调查点（如主街电话亭）有 _dark 状态图时，暗面视图里也把图画出来，当布景用——
 * 不画"!"、不能互动（背景里已经不画这件东西，全靠状态图）。
 */
export function darkScenery(existsInView: boolean, view: string, hasDarkTex: boolean): boolean {
  return !existsInView && view === 'layer_dark' && hasDarkTex;
}

/** 调查点状态图用哪个状态名：暗面布景一律 idle（不跟着响铃晃）；否则物件当前状态，没有就 idle */
export function inspectStateName(state: unknown, scenery: boolean): string {
  return scenery ? 'idle' : typeof state === 'string' ? state : 'idle';
}

// ── 自言自语（barks.json） ──
export interface BarkDef { text: string; char?: string; /** 隔 follow_delay_ms 毫秒（默认 2000）再冒的第二句 */ follow?: string; follow_delay_ms?: number }
export const BARK_RADIUS = 32;
export const BARK_COOLDOWN = 20;
export const barkVar = (id: string): string => `bark_${id}`;

/** 西奥标记的检定加值（mark_bonus）：标记过（ev_marked_<id>）且还没在检定里用掉（ev_mark_used_<id>）。
 *  以前只放在内存里，读档就没了，而目标分步看的 ev_marked_ 还在：目标说"说服警长"，加值却没了（云端测试 A-8） */
export function markedFromVars(vars: Record<string, unknown>): Set<string> {
  const out = new Set<string>();
  for (const k of Object.keys(vars)) if (k.startsWith('ev_marked_') && vars[k]) { const id = k.slice('ev_marked_'.length); if (!vars[`ev_mark_used_${id}`]) out.add(id); }
  return out;
}

/** 打开过线索板（C 键、暂停菜单、第 1 段强制教学都算） */
export const CLUEBOARD_OPENED = 'ev_clueboard_opened';
/** 不靠按 E 也算"看过"的调查点：后屋线索板（用 C 键开过板就算），它的"!"只在它是当前目标时才亮。
 *  以前从第 1 段一直亮到章末（云端测试 A-10） */
export function seenOtherwise(id: string, getVar: (k: string) => unknown): boolean {
  return id === 'inspect_backroom_clue_board' && !!getVar(CLUEBOARD_OPENED);
}
