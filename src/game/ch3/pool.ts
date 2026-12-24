// 第三章第 8 段（池厅暗面）规则：对质失误 → 叠影、阀门四步、广播误答、点名计数。纯逻辑（ch3_mechanics §4.4、§5、§9、§10）。
export type Has = (f: string) => boolean;
export const POOL_STOPPED = 'flag_ch3_pool_stopped';
export const EZRA_FREED = 'flag_ch3_ezra_freed';
export const GATES_DEAD = 'flag_ch3_gates_dead';

// ═════════ 对质 → 叠影 ═════════
/** 一轮对质结束要一起设的 flag。`_done` 放最后：它会让这一轮的检查点和叠影生效 */
export function confrontFlags(round: 1 | 2, misses: number): string[] {
  const f = (k: string) => `flag_ch3_round_${round}_${k}`;
  return [...(misses <= 0 ? [f('first_try')] : misses === 1 ? [f('b')] : [f('b'), f('x')]), f('done')];
}
/** 这只叠影现在该不该撤掉：第一轮的在第二轮对质结束时撤，停池以后全撤（读档也不再生成） */
export function poolMonsterGone(id: string, has: Has): boolean {
  if (!id.startsWith('afterimage_pool_')) return false;
  return has(POOL_STOPPED) || (id.startsWith('afterimage_pool_1') && has('flag_ch3_round_2_done'));
}
/** 地图上写的 requires_flag 满足、又没到撤掉的时候 */
export const poolMonsterLive = (o: { id: string; props: Record<string, unknown> }, has: Has): boolean => (!o.props.requires_flag || has(String(o.props.requires_flag))) && !poolMonsterGone(o.id, has);

// ═════════ 阀门 ═════════
export type ValveKey = 'echo' | 'hook' | 'wheel' | 'motor';
export interface ValveStep { key: ValveKey; obj: string; who: string; flag: string; /** 走到多近算"到了"（格） */ near: number }
export const VALVE_STEPS: readonly ValveStep[] = [
  { key: 'echo', obj: 'valve_echo_point', who: 'char_june', flag: 'flag_ch3_valve_echo', near: 1.8 },
  { key: 'hook', obj: 'valve_hook', who: 'char_felix', flag: 'flag_ch3_valve_hook', near: 1.8 },
  { key: 'wheel', obj: 'valve_wheel', who: 'char_marlene', flag: 'flag_ch3_valve_wheel', near: 1.6 },
  { key: 'motor', obj: 'valve_motor', who: 'char_wren', flag: 'flag_ch3_valve_motor', near: 1.8 },
];
export const valveLeft = (has: Has): ValveStep[] => VALVE_STEPS.filter((s) => !has(s.flag));
export const valveMask = (has: Has): number => VALVE_STEPS.reduce((n, s, i) => n + (has(s.flag) ? 1 << i : 0), 0);
/** 四步都做完、还没停池 */
export const valveReady = (has: Has): boolean => !valveLeft(has).length && !has(POOL_STOPPED);
/** 隔多久没进展就点名下一个人：优先当前角色自己那一步，再按列表顺序 */
export function valveHint(has: Has, active: string): ValveStep | null { const l = valveLeft(has); return l.find((s) => s.who === active) ?? l[0] ?? null; }

// ═════════ 停池前的广播 ═════════
export interface PoolCallT { first_at_s: number; interval_s: number; window_s: number; warn_s: number; response_strain: number; response_chase_s: number }
export type PoolCallPhase = 'quiet' | 'warn' | 'window';
/** 循环叫名：每声前有预警，只有叫出来以后的几秒里应声才算数 */
export class PoolCallRun {
  /** 离下一声还有几秒 */
  next: number;
  /** 应答窗口还剩几秒 */
  window = 0;
  calls = 0;
  private inside = false;
  constructor(readonly T: PoolCallT, readonly codes = 4) { this.next = T.first_at_s; }
  get phase(): PoolCallPhase { return this.window > 0 ? 'window' : this.inside && this.next <= this.T.warn_s ? 'warn' : 'quiet'; }
  /** 走出范围（进了粉笔圈）就听不清了；回来以后至少再等一个"第一声" */
  step(dt: number, inZone: boolean): ('warn' | 'call')[] {
    if (!inZone) { if (this.inside) { this.inside = false; this.window = 0; this.next = Math.max(this.next, this.T.first_at_s); } return []; }
    this.inside = true;
    const was = this.phase, out: ('warn' | 'call')[] = [];
    this.window = Math.max(0, this.window - dt);
    this.next -= dt;
    if (this.next <= 0) { this.calls++; this.window = this.T.window_s; this.next += this.T.interval_s; out.push('call'); }
    else if (was !== 'warn' && this.phase === 'warn') out.push('warn');
    return out;
  }
  /** 第几个代号（1 起） */
  get code(): number { return ((Math.max(1, this.calls) - 1) % this.codes) + 1; }
  /** 窗口里的应答算数，一声只算一次 */
  respond(): boolean { if (this.window <= 0) return false; this.window = 0; return true; }
}
/** 触发区里挖掉的格子：'x0,y0,x1,y1' */
export function inExclude(ex: unknown, tx: number, ty: number): boolean {
  const n = String(ex ?? '').split(',').map(Number);
  return n.length === 4 && n.every(Number.isFinite) && tx >= n[0] && ty >= n[1] && tx <= n[2] && ty <= n[3];
}

// ═════════ 点名 ═════════
export interface RollEntry { npc: string; job: string; answer_by: string; clue: string; ribbon: string; ask: string; answer: string; hint: string; unfinished: string }
export interface RollDef { title: string; rule: string; intro: string; options: string[]; wrong: string; hint_after_wrong: number; count_if_misses_le: number; entries: RollEntry[]; after_last: string; full: string; partial: string }
export class RollCallRun {
  misses = 0;
  constructor(readonly def: RollDef, public index = 0, public answered = 0) { this.index = Math.max(0, Math.min(def.entries.length, index)); }
  get entry(): RollEntry | null { return this.def.entries[this.index] ?? null; }
  get done(): boolean { return this.index >= this.def.entries.length; }
  get full(): boolean { return this.done && this.answered >= this.def.entries.length; }
  /** 要亮起来的头像：第一个名字一直亮着（教学），其余错够次数才亮 */
  get glow(): string | null { return this.entry && (this.index === 0 || this.misses >= this.def.hint_after_wrong) ? this.entry.answer_by : null; }
  pick(id: string): 'right' | 'wrong' | 'hint' {
    if (id === this.entry?.answer_by) return 'right';
    this.misses++;
    return this.misses === this.def.hint_after_wrong ? 'hint' : 'wrong';
  }
  /** 答对以后收尾；counted = 这个名字算进完成度 */
  finish(): { counted: boolean; entry: RollEntry } {
    const entry = this.entry!, counted = this.misses <= this.def.count_if_misses_le;
    if (counted) this.answered++;
    this.index++; this.misses = 0;
    return { counted, entry };
  }
}

// ═════════ 池厅走到哪一步（只看存档里的东西，读档从这里接） ═════════
export type PoolStage = 'before' | 'round_1' | 'dark_1' | 'dark_2' | 'stop' | 'roll' | 'adjourn' | 'shutter' | 'lamp' | 'freed';
export function poolStage(has: Has, rollIndex: number, names = 7): PoolStage {
  if (has(EZRA_FREED)) return 'freed';
  if (!has('flag_ch3_split')) return 'before';
  if (has('flag_ch3_shutter_closed')) return 'lamp';
  if (has('flag_ch3_ezra_adjourned')) return 'shutter';
  if (has(POOL_STOPPED)) return rollIndex >= names ? 'adjourn' : 'roll';
  if (valveReady(has)) return 'stop';
  if (has('flag_ch3_round_2_done')) return 'dark_2';
  return has('flag_ch3_round_1_done') ? 'dark_1' : 'round_1';
}
export const POOL_PHASE: Record<PoolStage, number> = { before: 0, round_1: 3, dark_1: 4, dark_2: 6, stop: 7, roll: 8, adjourn: 9, shutter: 9, lamp: 9, freed: 10 };

// ═════════ 第 9 段、尾声走到哪一步 ═════════
export type FinaleStage = 'drain' | 'porch' | 'backroom' | 'end';
export function finaleStage(has: Has): FinaleStage | null {
  if (has('flag_ch3_complete')) return 'end';
  if (has(GATES_DEAD)) return 'backroom';
  if (has('flag_ch3_drain_exit')) return 'porch';
  return has(EZRA_FREED) ? 'drain' : null;
}

/** 红光点失效：通关后所有 gate 都不能用了，只有地图上写了 ch3_keep 的留着（学校暗房） */
export const gateDead = (type: string, props: Record<string, unknown>, has: Has): boolean => type === 'gate' && !props.ch3_keep && has(GATES_DEAD);
/** 留下的那一处：最后一个镜头里灯自己亮了，就一直开着 */
export const gateKept = (type: string, props: Record<string, unknown>, has: Has): boolean => type === 'gate' && !!props.ch3_keep && has('flag_ch3_darkroom_light_on');
