// 第三章数值（docs/mechanics/ch3_mechanics.md §15.1，数据在 tuning.json）。只列第一批用到的。
import { DATA } from '../../data';
import type { PoolCallT } from './pool';

export interface SoftClockT { gate_window_s: number; seconds_per_game_minute: number; warn_at_s: number[]; amber_at_s: number; assist_after: number; assist_bonus_s: number }
export interface SeatT { pre_cue_s: number; pull_speed: number; hold_s: number; hold_s_first: number; hold_range_tiles: number; max_pull_tiles: number; practice_walk_s: number; practice_max_tries: number }
export interface BreathT { rounds: number; pre_cue_s: number; hush_s: number; call_s: number; grace_s: number; retry_s: number; auto_pass_after: number; gauge_floor: number }
export interface DarkroomT { develop_s: number; develop_min: number; stop_s: number; fix_s: number; demo_s: number; assist_after: number }
export interface Lock4T { hint_after: number; auto_open_after: number }
export interface WatcherExtraT { patrol_speed: number; patrol_pause_s: number; turn_ahead_s: number; searchlight_range_tiles: number; searchlight_half_angle_deg: number; searchlight_sweep_s: number; searchlight_off_s: number; return_grace_s: number; return_grace_tiles: number; load_hold_s: number }
export interface ValveT { pebbles: number; hint_idle_s: number }
export interface Ch3Tuning { soft_clock: SoftClockT; seat: SeatT; breath: BreathT; darkroom: DarkroomT; lock4: Lock4T; watcher_extra: WatcherExtraT; pool_call: PoolCallT; valve: ValveT }

export const ch3Tuning = (): Ch3Tuning => DATA.tuning as unknown as Ch3Tuning;
