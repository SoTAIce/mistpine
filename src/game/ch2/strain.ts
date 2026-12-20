// 雷恩头痛（strain）：增减、阈值、透支、ability_lock、自然恢复、休息、汽水（ch2_mechanics §1.2–§1.5）。纯逻辑，不依赖 Phaser。
import type { LayerId } from '../../types/data';

export interface StrainTuning {
  max: number; mild: number; severe: number;
  collapse_time: number; collapse_reset_to: number; ability_lock_after_collapse: number;
  regen_delay: number; regen_real: number; regen_dark: number;
  rest_rate: number; soda_amount: number;
  rest_red_light_mul?: number; chorus_per_sec?: number; quick_drink_time?: number; rest_start_hold?: number; hud_show_threshold_when_follow?: number;
}

export type StrainLevel = 'normal' | 'mild' | 'severe';
export type CollapseMode = 'loud' | 'quiet' | 'kneel_after_cross';

/** 一个角色（雷恩）的头痛状态。字段进存档的是 strain、ability_lock。 */
export interface StrainState {
  strain: number;
  /** 距离上次加压的秒数（≥ regen_delay 才开始自然恢复） */
  since_press: number;
  /** 透支蹲下剩余秒数（>0 时不能操作） */
  collapse: number;
  /** 透支后能力锁剩余秒数 */
  ability_lock: number;
  /** 推迟的透支（kneel_after_cross：过完红光点后再跪） */
  pending_collapse: boolean;
}

export const newStrain = (strain = 0): StrainState => ({ strain, since_press: 999, collapse: 0, ability_lock: 0, pending_collapse: false });

export function strainLevel(s: number, T: Pick<StrainTuning, 'mild' | 'severe'>): StrainLevel {
  return s >= T.severe ? 'severe' : s >= T.mild ? 'mild' : 'normal';
}

/** 干扰头痛消耗：strain_override 优先；否则 small 20 / large 35，标记 −10（下限 0）。 */
export function empCost(cls: 'small' | 'large', marked: boolean, cost: { small: number; large: number }, discount: number, override?: number | null): number {
  if (override != null && Number.isFinite(override)) return Math.max(0, override);
  return Math.max(0, cost[cls] - (marked ? discount : 0));
}

export interface PressResult { collapsed: boolean }

/**
 * 加压（干扰、窥视、合唱、应答）。超过上限时先封顶，再透支（效果由调用方在调用前先结算，§1.2 透支 1）。
 * mode：'kneel_after_cross' 只记 pending，等 releasePendingCollapse()。
 */
export function press(st: StrainState, amount: number, T: StrainTuning, mode: CollapseMode = 'loud'): PressResult {
  if (amount <= 0) return { collapsed: false };
  st.strain = Math.min(T.max, st.strain + amount);
  st.since_press = 0;
  if (st.strain >= T.max && st.collapse <= 0) {
    if (mode === 'kneel_after_cross') { st.pending_collapse = true; return { collapsed: false }; }
    startCollapse(st, T);
    return { collapsed: true };
  }
  return { collapsed: false };
}

export function startCollapse(st: StrainState, T: StrainTuning): void {
  st.strain = T.max;
  st.collapse = T.collapse_time;
  st.pending_collapse = false;
}

/** 剧本 set_strain（§7、§9.4）。到 100 时不自动透支，透支由调用方决定（call_zone 结束时会显式透支）。 */
export function setStrain(st: StrainState, value: number, mode: 'set' | 'add' | 'at_least' | 'at_most', T: Pick<StrainTuning, 'max'>): void {
  const clamp = (v: number) => Math.max(0, Math.min(T.max, v));
  if (mode === 'set') st.strain = clamp(value);
  else if (mode === 'add') st.strain = clamp(st.strain + value);
  else if (mode === 'at_least') st.strain = clamp(Math.max(st.strain, value));
  else st.strain = clamp(Math.min(st.strain, value));
}

export interface TickEnv {
  layer: LayerId;
  /** 雷恩在花名册内、游戏在运行（过场 / 暂停时不调用或传 false） */
  running: boolean;
  /** 本帧休息速率倍数（0 = 没在休息） */
  rest_mul: number;
  /** Q-12（用户裁决 2026-12-19）：第 7 段 B 费恩搜查期间不回落（自然恢复和休息都停；汽水、加压照常） */
  hold?: boolean;
}

/** 每帧推进：透支计时 → 锁计时 → 休息 → 自然恢复。返回 true 表示本帧透支刚结束。 */
export function tick(st: StrainState, dt: number, env: TickEnv, T: StrainTuning): boolean {
  if (!env.running) return false;
  let ended = false;
  if (st.collapse > 0) {
    st.collapse = Math.max(0, st.collapse - dt);
    if (st.collapse === 0) { st.strain = T.collapse_reset_to; st.ability_lock = T.ability_lock_after_collapse; st.since_press = 0; ended = true; }
    return ended;
  }
  st.ability_lock = Math.max(0, st.ability_lock - dt);
  st.since_press += dt;
  if (env.hold) return ended;
  if (env.rest_mul > 0) st.strain = Math.max(0, st.strain - T.rest_rate * env.rest_mul * dt);
  else if (st.since_press >= T.regen_delay) st.strain = Math.max(0, st.strain - (env.layer === 'layer_real' ? T.regen_real : T.regen_dark) * dt);
  return ended;
}

/** 喝汽水：−30 下限 0；不重置恢复延迟。返回拒绝原因或 null。 */
export function sodaBlock(st: StrainState, sameLayer: boolean, have: number): string | null {
  if (have <= 0) return '没有汽水了';
  if (!sameLayer) return '雷恩不在这一层';
  if (st.collapse > 0) return 'collapse';
  if (st.strain <= 0) return '不渴';
  return null;
}
export function drinkSoda(st: StrainState, T: Pick<StrainTuning, 'soda_amount'>): void {
  st.strain = Math.max(0, st.strain - T.soda_amount);
}

/** 干扰 / 窥视能不能用（ability_lock、透支）。ignoreLock：目标 emp.ignore_lock（5.4 信号灯）。 */
export function abilityBlock(st: StrainState, ignoreLock = false): string | null {
  if (st.collapse > 0) return '头疼得站不起来';
  if (st.ability_lock > 0 && !ignoreLock) return `头太疼了，还用不了（${Math.ceil(st.ability_lock)}s）`;
  return null;
}

/** 移速：重度 48、不能跑（systems §2.4） */
export function strainSpeed(st: StrainState, T: StrainTuning, walk: number, slow: number): { speed: number; canRun: boolean } {
  return strainLevel(st.strain, T) === 'severe' ? { speed: slow, canRun: false } : { speed: walk, canRun: true };
}

/** 验电器指针角度（度）：-70 + 140 × strain / 100 */
export function needleDeg(strain: number, max = 100): number {
  return -70 + 140 * Math.max(0, Math.min(max, strain)) / max;
}

/** 验电器要不要画：电表做出来之后；雷恩是当前角色时总画，否则 ≥ 30 才画（缩小版） */
export function electroscopeMode(built: boolean, inRoster: boolean, isActive: boolean, strain: number, threshold = 30): 'none' | 'full' | 'mini' {
  if (!built || !inRoster) return 'none';
  if (isActive) return 'full';
  return strain >= threshold ? 'mini' : 'none';
}

/** 第二章动作帧（美术 art_handover 2026-12-09）：雷恩 overload / headache / static_hair / peek / rest，玛琳 pry / shove */
export type Ch2Pose = 'overload' | 'headache' | 'static_hair' | 'peek' | 'rest' | 'pry' | 'shove';

/** 动作 → 动画名后缀（贴图 <base>_<pose>，动画 <贴图>_<后缀>）；只有朝右一列的用 flipX 朝左 */
export function poseAnim(pose: Ch2Pose, facing: 'up' | 'down' | 'left' | 'right'): { suffix: string; flip: boolean } {
  switch (pose) {
    case 'overload': return { suffix: 'overload_loop', flip: false };
    case 'pry': return { suffix: 'pry_right', flip: facing === 'left' };
    case 'shove': return facing === 'left' || facing === 'right' ? { suffix: 'shove_right', flip: facing === 'left' } : { suffix: 'shove_down', flip: false };
    default: return { suffix: pose, flip: false };
  }
}

/** 雷恩当前该用哪个动作帧（没有返回 null，用普通站走帧） */
export function wrenPose(w: { strain: number; collapse: number; moving: boolean }, T: StrainTuning, o: { peeking: boolean; resting: boolean }): Ch2Pose | null {
  if (w.collapse > 0) return 'overload';
  if (o.resting) return 'rest';
  if (o.peeking) return 'peek';
  if (w.moving) return null;
  const lvl = strainLevel(w.strain, T);
  return lvl === 'severe' ? 'headache' : lvl === 'mild' ? 'static_hair' : null;
}
