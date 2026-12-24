// 雷恩干扰（R）：目标判定、默认表、伪目标"对讲机"、读条、"可以吗？"确认（ch2_mechanics §1.1、§1.7、§9.3）。纯逻辑。
import type { CollapseMode } from './strain';
import { TILE } from '../../core/units';

export type EmpClass = 'small' | 'large';
export type EmpEffect = 'toggle' | 'flicker' | 'blast' | 'mute' | 'unlock' | 'power_on' | 'repair_to' | 'overbright' | 'off';

export interface EmpConfig {
  class: EmpClass;
  effect: EmpEffect;
  to_state?: string | null;
  requires_flag?: string | null;
  requires_flags_all?: string[] | null;
  requires_state?: string | string[] | null;
  consent?: string | null;
  consent_decline?: boolean;
  ignore_lock?: boolean;
  strain_override?: number | null;
  collapse_mode?: CollapseMode | null;
  invalid_bark?: string | null;
  channel_s?: number | null;
  /** 单独的射程（格）；不写就用能力本身的射程 */
  range_tiles?: number | null;
  /** effect: off（探照灯）灭多久 */
  duration_s?: number | null;
}

/** 表 §1.1 默认值：type / device_type → class + effect */
export function defaultEmp(type: string, deviceType?: string): EmpConfig | null {
  switch (type) {
    case 'lamp': return { class: 'small', effect: 'toggle' };
    case 'lamp_faulty': return { class: 'small', effect: 'flicker' };
    case 'door_electronic': return { class: 'large', effect: 'unlock' };
    case 'device':
      if (deviceType === 'radio' || deviceType === 'tv') return { class: 'small', effect: 'blast' };
      if (deviceType === 'fusebox' || deviceType === 'generator' || deviceType === 'neon_sign') return { class: 'large', effect: 'power_on' };
      if (deviceType === 'enlarger') return { class: 'large', effect: 'overbright' };
      return null;
    default: return null;
  }
}

function parseJsonish(v: unknown): Record<string, unknown> | null {
  if (v == null || v === '') return null;
  if (typeof v === 'object') return v as Record<string, unknown>;
  if (typeof v === 'string') { try { return JSON.parse(v) as Record<string, unknown>; } catch { console.warn('[emp] emp 属性不是合法 JSON', v); return null; } }
  return null;
}

/** 物件的 emp 配置：写了 `emp` 以物件为准（缺的字段用默认表补），没写按 type 默认；gate 只有写了 emp 才算 */
export function empConfigOf(type: string, props: Record<string, unknown>): EmpConfig | null {
  const own = parseJsonish(props.emp);
  const def = defaultEmp(type, props.device_type ? String(props.device_type) : undefined);
  if (!own) return def;
  const cls = (own.class as EmpClass) ?? def?.class ?? 'small';
  const effect = (own.effect as EmpEffect) ?? def?.effect ?? (type === 'gate' ? 'repair_to' : 'toggle');
  return { ...(def ?? {}), ...own, class: cls, effect } as EmpConfig;
}

/** 读条时长：emp.channel_s，缺省 large 2.0 / small 0 */
export function channelTime(c: EmpConfig, T: { channel_s_large: number; channel_s_small: number }): number {
  if (c.channel_s != null) return Math.max(0, Number(c.channel_s));
  return c.class === 'large' ? T.channel_s_large : T.channel_s_small;
}

/** 目标当前是否有效（requires_flag / requires_flags_all / requires_state） */
export function empValid(c: EmpConfig, state: string | undefined, hasFlag: (f: string) => boolean): boolean {
  if (c.requires_flag && !hasFlag(c.requires_flag)) return false;
  if (c.requires_flags_all && !c.requires_flags_all.every(hasFlag)) return false;
  if (c.requires_state != null) {
    const ok = Array.isArray(c.requires_state) ? c.requires_state : [c.requires_state];
    if (!ok.includes(String(state))) return false;
  }
  return true;
}

export interface EmpCandidate { id: string; x: number; y: number; cfg: EmpConfig; valid: boolean }
export const WALKIE_TARGET = '__walkie__';

/** 这件东西够得着的距离（像素） */
export function empRange(c: EmpConfig, range: number): number { return c.range_tiles != null ? Number(c.range_tiles) * TILE : range; }

/**
 * 瞄准列表：射程内（只当前层，调用方已过滤层）有效目标按距离排序，最后一项永远是"对讲机"伪目标。
 * 返回 null 表示范围内没有有效的真实目标 → 默认项是对讲机（列表只剩它）。
 */
export function empTargets(from: { x: number; y: number }, cands: EmpCandidate[], range: number): { id: string; x: number; y: number; cfg: EmpConfig }[] {
  const inRange = cands
    .filter((c) => c.valid && Math.hypot(c.x - from.x, c.y - from.y) <= empRange(c.cfg, range))
    .sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))
    .map(({ id, x, y, cfg }) => ({ id, x, y, cfg }));
  inRange.push({ id: WALKIE_TARGET, x: from.x, y: from.y, cfg: { class: 'small', effect: 'mute' } });
  return inRange;
}

/** 走近时给的"无效"气泡：范围内最近一个不满足条件的物件 */
export function invalidBark(from: { x: number; y: number }, cands: EmpCandidate[], range: number): string | null {
  const bad = cands.filter((c) => !c.valid && c.cfg.invalid_bark && Math.hypot(c.x - from.x, c.y - from.y) <= empRange(c.cfg, range))
    .sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
  return bad[0]?.cfg.invalid_bark ?? null;
}

// ── "可以吗？"确认（§1.7） ──
export const ASKER_ORDER = ['char_theo', 'char_june', 'char_felix', 'char_marlene'];

export interface ConsentEnv {
  termsSet: boolean; // flag_ch2_wren_terms
  /** 同层其他队员（不含雷恩）及距离 */
  others: { id: string; dist: number }[];
  /** 该目标上次同意的时间（秒，游戏时间），没有就 null */
  lastConsentAt: number | null;
  now: number;
  memory_s: number;
}

/** 要不要先问；要问就返回问话人 ID */
export function consentAsker(c: EmpConfig, env: ConsentEnv): string | null {
  if (!c.consent || !env.termsSet) return null;
  if (env.lastConsentAt != null && env.now - env.lastConsentAt < env.memory_s) return null;
  const cand = env.others.filter((o) => o.id !== 'char_wren');
  if (!cand.length) return null;
  const rank = (id: string) => { const i = ASKER_ORDER.indexOf(id); return i < 0 ? 99 : i; };
  cand.sort((a, b) => (Math.abs(a.dist - b.dist) < 0.5 ? rank(a.id) - rank(b.id) : a.dist - b.dist));
  return cand[0].id;
}

/** 确认对白的选项：单选版只有"……可以。" */
export function consentChoices(c: EmpConfig): ('cast' | 'cancel')[] {
  return c.consent_decline ? ['cast', 'cancel'] : ['cast'];
}

// ── 读条（§1.1）：打断只取消，不结算 ──
export interface EmpChannel { target: string; t: number; total: number; scriptedShove?: boolean }
export type ChannelInterrupt = 'caught' | 'collapse' | 'cancel' | 'script';

export function channelStep(ch: EmpChannel, dt: number): 'running' | 'done' {
  ch.t += dt;
  return ch.t >= ch.total ? 'done' : 'running';
}
