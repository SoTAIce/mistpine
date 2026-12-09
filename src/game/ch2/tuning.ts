// 第二章 tuning 段（ch2_mechanics §9.1）与小工具。
import type { Effect } from '../../types/data';

export interface Ch2Tuning {
  emp: { consent_memory_s: number; channel_s_large: number; channel_s_small: number };
  crowbar_extra: { shove_knockback_px: number; shove_noise: number; shove_range_px: number; pry_mark_mul: number };
  call: { intro_s: number; first_call_at: number; interval: number; chorus_end_at: number; wren_event_at: number; response_strain: number; response_focus_s: number };
  booth_dark: { ring_seconds: number; ring_noise: number; ring_interval: number; max_rings: number; trigger_radius_tiles: number };
  fenn_search: { hide_window_s: number; scan_dwell: number; scan_count: number; scan_transit_s: number; codeword_at_s: number; wren_walk_s: number; end_at_s: number; exposed_penalty_cap: number };
  enlarger: { overbright_s: number; dose_needed_s: number };
  microfilm: { frames: number; repeat_step_s: number; idle_hint_s: number };
  shared_noise: { dark_echo: number };
}

/** 地图属性里的 effects：可以是数组，也可以是 JSON 字符串（同 on_interact） */
export function effectsProp(v: unknown): Effect[] | undefined {
  if (!v) return undefined;
  if (Array.isArray(v)) return v as Effect[];
  if (typeof v === 'string') { try { const j = JSON.parse(v); return Array.isArray(j) ? j : undefined; } catch { console.warn('[ch2] effects 不是合法 JSON', v); } }
  return undefined;
}
