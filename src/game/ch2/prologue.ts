// 第二章序章《红灯之外》的规则（chapter2.md 序章、ch2_levels §5.2）。纯逻辑，不依赖 Phaser。
import { TILE } from '../../core/units';
import { emptyStateData, type StateData } from '../../core/state';

export const PRO_MAP = 'map_northridge_outskirts';
export const PRO_SPAWN = 'spawn_wren_prologue_start';
export const PRO_ACTIVE = 'flag_ch2_prologue_active';
export const PRO_DONE = 'flag_ch2_prologue_done';
export const PRO_EMP_DONE = 'flag_ch2_prologue_emp_done';
export const PRO_OBJ = 'obj_ch2_prologue';
export const PRO_DOOR = 'door_ecard_prologue';
export const PRO_POOL_TRG = 'trg_outskirts_prologue_pool';
export const PRO_DRAIN_TRG = 'exit_outskirts_prologue_drain';
/** 演过没有：记在变量里，演完才写。演到一半的存档读回来从那一场重演，不会漏 */
export const PRO_VARS = { intro: 'ev_ch2_pro_intro', pool: 'ev_ch2_pro_pool', door: 'ev_ch2_pro_door', opened: 'ev_ch2_pro_opened', drain: 'ev_ch2_pro_drain', through: 'ev_ch2_pro_through' } as const;
export type ProBeat = keyof typeof PRO_VARS;

/** 序章进行中。flag_ch2_start 一有就不算（旧的第二章、第三章存档都有它） */
export function prologueOn(hasFlag: (f: string) => boolean): boolean { return hasFlag(PRO_ACTIVE) && !hasFlag('flag_ch2_start'); }

/**
 * 序章期间存着的"第 1 段开头"：state 是进第 1 段之前那一刻的整份状态，visited 是去过的地图。
 * 序章里全队的背包、线索、flag 都不在场（只有雷恩一个人），结束时原样拿回来，所以和直接从第 1 段开始一致。
 */
export interface PrologueBase { state: StateData; visited: string[] }

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** 序章开始时的状态：什么都没带，只记着序章正在进行和第 1 段的底子 */
export function prologueState(seg1: StateData, visited: string[]): StateData {
  const base = copy(seg1);
  delete base.prologue_base;
  return { ...emptyStateData(), flags: { [PRO_ACTIVE]: true }, roster: ['char_wren'], prologue_base: { state: base, visited: [...visited] } };
}

/** 序章结束：拿回第 1 段的底子，只多两个"序章演过了"的 flag。底子丢了（手改过的存档）返回 null */
export function afterPrologue(cur: StateData): PrologueBase | null {
  const b = cur.prologue_base;
  if (!b?.state) return null;
  const state = copy(b.state);
  state.flags = { ...state.flags, flag_ch2_start: true, [PRO_DONE]: true, [PRO_EMP_DONE]: true };
  delete state.flags[PRO_ACTIVE];
  return { state, visited: [...(b.visited ?? [])] };
}

// ── 走位 ──
const center = (tx: number, ty: number) => ({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });
export const POOL_AT = center(20, 8);
export const DOOR_AT = center(22, 14);
const near = (p: { x: number; y: number }, c: { x: number; y: number }, tiles: number) => Math.hypot(p.x - c.x, p.y - c.y) <= tiles * TILE;
/** 池下这一场不能绕过去：走近池子，或者斜着直奔电子门，都会停步 */
export function poolReached(p: { x: number; y: number }): boolean { return near(p, POOL_AT, 2.6) || near(p, DOOR_AT, 5.2); }
/** 已经走到横墙南边 */
export function throughDoor(p: { x: number; y: number }): boolean { return p.y >= 15 * TILE; }
/** 走近电子门：门在叫她 */
export function doorReached(p: { x: number; y: number }): boolean { return near(p, DOOR_AT, 2.6); }

// ── 红色应急灯 ──
/** 灯的位置（和地图 lamp_prologue_alarm_1…6 一致），按追着她跑的顺序 */
export const ALARM_LAMPS = ([[26, 6], [22, 3], [18, 12], [24, 12], [26, 16], [18, 16]] as const).map(([x, y]) => center(x, y));
/** 每隔几秒亮下一盏 */
export const ALARM_STEP_S = 0.4;
/** 池下那场之前只亮着指路的两盏，慢慢明暗；之后一盏接一盏全亮，一秒闪一下。since = 警报响了几秒（没响 = null）。返回 0..1 的亮度 */
export function alarmLevel(i: number, now: number, since: number | null): number {
  if (since === null) return i < 2 ? 0.75 + 0.25 * Math.sin(now * 2 + i * 1.7) : 0;
  if (since < i * ALARM_STEP_S) return i < 2 ? 0.75 : 0;
  return (now + i * 0.22) % 1 < 0.72 ? 1 : 0.3; // 一秒一下，不要太频闪；亮得比暗久，一屏四盏能同时亮着
}
