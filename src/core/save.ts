// 存档（systems §10，data_schema §8）。localStorage 键名 mistpine_save_<slot>。
import type { Facing, LayerId, PartyMode } from '../types/data';
import type { StateData } from './state';
import type { WatcherSave } from '../game/watcher';
import type { PrologueBase } from '../game/ch2/prologue';

export const SAVE_VERSION = 1;
export type SaveSlot = 'auto' | '1' | '2' | '3';
export const SAVE_SLOTS: SaveSlot[] = ['auto', '1', '2', '3'];

export interface MemberSave {
  id: string;
  layer: LayerId;
  x: number;
  y: number;
  facing: Facing;
  mode: PartyMode;
  battery: number;
  ability_cooldown: number;
  strain: number;
  hidden: boolean;
  hide_spot_id: string | null;
  /** 第二章（ch2 §1.2、§3.3）：全部可选，旧存档缺省 0 / null / true */
  ability_lock?: number;
  map?: string | null;
  switchable?: boolean;
  grey_text?: string | null;
}

export interface SaveData {
  save_version: number;
  saved_at: string;
  play_time_sec: number;
  chapter: number;
  checkpoint: string | null;
  map: string;
  room: string | null;
  active_char: string;
  party: MemberSave[];
  inventory: StateData['inventory'];
  film: StateData['film'];
  flags: StateData['flags'];
  vars: StateData['vars'];
  clues: string[];
  deductions: string[];
  objectives: StateData['objectives'];
  hints: StateData['hints'];
  unlocked_maps: string[];
  world: StateData['world'];
  assist: Record<string, number>;
  settings: { auto_assist: boolean; easy_stealth: boolean; rumble: boolean };
  /** 程序扩展：怪物位置/状态（检查点快照用，读档时可选） */
  monsters?: Record<string, Record<string, unknown>>;
  /** 程序扩展：第三章看守的位置和朝向。只有手动存档带；检查点、自动存档和旧存档没有，读回来看守从起点走、给几秒安全时间 */
  watchers?: Record<string, WatcherSave>;
  /** 程序扩展：第二章序章进行中才有，存着第 1 段开头的状态 */
  prologue_base?: PrologueBase;
  /** 程序扩展：对话记录（GDD §11 #47，最近 300 条；旧存档没有） */
  dialogue_log?: unknown[];
  /** 程序扩展：去过的地图（手绘地图只显示这些，GDD §11 #46） */
  visited_maps?: string[];
}

const key = (slot: SaveSlot) => `mistpine_save_${slot}`;

/** 版本迁移表：migrations[n] 把 n 版升到 n+1 版 */
const migrations: Record<number, (s: Record<string, unknown>) => Record<string, unknown>> = {};

export function migrate(raw: Record<string, unknown>): SaveData {
  let v = Number(raw.save_version ?? 0);
  let s = raw;
  while (v < SAVE_VERSION) {
    const m = migrations[v];
    if (!m) throw new Error(`存档版本不兼容（v${v}）`);
    s = m(s);
    v++;
  }
  return s as unknown as SaveData;
}

export function writeSave(slot: SaveSlot, data: SaveData, storage: Storage = localStorage): void {
  storage.setItem(key(slot), JSON.stringify(data));
}

export function readSave(slot: SaveSlot, storage: Storage = localStorage): SaveData | null {
  const s = storage.getItem(key(slot));
  if (!s) return null;
  return migrate(JSON.parse(s));
}

export function deleteSave(slot: SaveSlot, storage: Storage = localStorage): void {
  storage.removeItem(key(slot));
}

export function stateToSave(state: StateData): Pick<SaveData, 'inventory' | 'flags' | 'vars' | 'clues' | 'deductions' | 'objectives' | 'unlocked_maps' | 'world' | 'assist' | 'film' | 'hints' | 'prologue_base'> {
  const s = JSON.parse(JSON.stringify(state)) as StateData;
  return {
    inventory: s.inventory, flags: s.flags, vars: s.vars, clues: s.clues, deductions: s.deductions,
    objectives: s.objectives, unlocked_maps: s.unlocked_maps, world: s.world, assist: s.assist, film: s.film, hints: s.hints,
    ...(s.prologue_base ? { prologue_base: s.prologue_base } : {}),
  };
}

/**
 * 读档时谁是当前角色（云端测试 2026-12-12 P-3）：存档队伍里 mode 为 active 的人，其次 active_char，都不在队伍里才用 fallback。
 * 以前在"读档前的队伍"里找 active_char：从标题读档时队伍里还没有玛琳 / 雷恩，就落到 0 号西奥，
 * 而存档里玛琳的 mode: active 照样恢复——她既不是当前角色、也不跟随，一直站在原地。
 */
export function savedActive(party: Pick<MemberSave, 'id' | 'mode'>[], activeChar: string | undefined, fallback?: string): string | undefined {
  const byMode = party.find((m) => (m.mode as string) === 'active')?.id;
  if (byMode) return byMode;
  if (activeChar && party.some((m) => m.id === activeChar)) return activeChar;
  return fallback;
}

export function saveToState(save: SaveData): StateData {
  return JSON.parse(JSON.stringify({
    flags: save.flags, vars: save.vars, inventory: save.inventory, clues: save.clues, deductions: save.deductions,
    objectives: save.objectives, unlocked_maps: save.unlocked_maps, world: save.world, assist: save.assist ?? {},
    film: save.film && 'shots' in save.film ? save.film : { state: 'none', exposures: [], requested_at_transition: null, shots: 0 },
    hints: save.hints ?? {},
    roster: save.party.map((m) => m.id),
    prologue_base: save.prologue_base,
  }));
}

/** 随检查点回滚的变量（其余变量被抓后保留）：红光门电量、第三章东门软时钟已用的秒数、西奥进过几次暗面 */
export const ROLLBACK_VARS = ['var_gate_power', 'var_ch3_gate_used', 'var_ch3_gate_seconds_left', 'var_ch3_theo_dark_entries'] as const;
export function rollbackVars(vars: SaveData['vars']): SaveData['vars'] {
  return Object.fromEntries(ROLLBACK_VARS.filter((k) => vars[k] !== undefined).map((k) => [k, vars[k]]));
}

/**
 * 被抓回检查点用的快照：flag 并集、变量取当前（var_gate_power 取快照）——和 restoreCheckpoint 载入后补回的一致，
 * 只是提前放进快照，让进图时导演判断"播过没有"（ev_* 变量）读到的是当前值。
 * 以前快照里没有 ev_*，进图对白（第二章暗面主街开场等）每被抓一次重播一遍。
 */
export function checkpointRestoreSnap(snap: SaveData, curFlags: SaveData['flags'], curVars: SaveData['vars']): SaveData {
  const vars = { ...curVars };
  for (const k of ROLLBACK_VARS) if (snap.vars[k] !== undefined) vars[k] = snap.vars[k]; else delete vars[k];
  return { ...snap, flags: { ...snap.flags, ...curFlags }, vars };
}
