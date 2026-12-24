// 数据文件的类型定义。字段名一律 snake_case，与 docs/mechanics/data_schema.md 一致。

export type LayerId = 'layer_real' | 'layer_dark';
export type StatId = 'stat_nerve' | 'stat_speech' | 'stat_wits' | 'stat_agility';
export type Facing = 'up' | 'down' | 'left' | 'right';

export interface Tuning {
  tile_size: number;
  move: {
    walk: number; run: number; bike_max: number; bike_accel_time: number; bike_decel_time: number;
    push: number; strain_slow: number; follow_catch_up: number; follow_gap: number; follow_teleport_tiles: number;
  };
  party: { max_size: number; switch_cooldown: number; cross_layer_switch_radius_tiles: number };
  gate: {
    radius: number; cross_time: number; follow_radius_tiles: number; noise: number;
    cabin_drain_per_sec: number; cabin_low_warn: number; cabin_flicker_pulse_interval: number;
  };
  peek: { radius_tiles: number; max_duration: number; cooldown: number; overlay_alpha: number; wren_strain_per_sec: number };
  flashlight: {
    normal: { range: number; half_angle_deg: number; drain_per_sec: number; monster_slow: number; moss_time: number };
    focus: {
      range: number; half_angle_deg: number; drain_per_sec: number; stun_time: number; moss_time: number;
      faulty_lamp_time: number; faulty_lamp_flicker: number;
    };
    hold_threshold_ms: number; ambient_radius: number; low_battery: number; low_flicker_interval: number;
    battery_max: number; swap_time: number;
  };
  moss: { open_time: number; regrow_time: number };
  noise: {
    ring_speed: number;
    walk: { radius: number; interval: number }; run: { radius: number; interval: number };
    walk_noisy: number; run_noisy: number; door: number; push: number;
    pebble_target: number; pebble_wall: number; pebble_fire: number; pebble_monster: number;
    tune_scan: number; repair_per_sec: number; radio_in: number; radio_whisper: number; radio_command: number;
    battery_swap: number; hide: number; lure_pulse: number; breath_range: number; emp: number;
    strain_collapse: number; dark_to_real_threshold: number;
  };
  watcher: { fov_deg: number; range_tiles: number; spot_time: number; turn_interval: number; investigate_time: number };
  catch: {
    radius: number; whiteout_time: number; battery_floor: number;
    assist_after: number; assist_speed_mul: number; assist_ring_speed_mul: number;
  };
  scripted_chase: { speed: number; retry_speed: number };
  d20: { bonus_cap: number; roll_anim_time: number; stat_offset: number; dc: Record<string, number> };
  photo: { spot_radius: number; roll_size: number };
  burn: { time: number; decay_per_sec: number };
  radio: Record<string, number>;
  strain: Record<string, number>;
  inventory: Record<string, number>;
}

export interface InputBindings {
  keyboard: Record<string, string[]>;
  gamepad: Record<string, string>;
  /** 同一个手柄键的短按 / 长按两个动作（Q-10）：按钮名 → { tap, hold } */
  gamepad_tap_hold?: Record<string, { tap?: string; hold?: string }>;
  hold_threshold_ms: Record<string, number>;
  stick_deadzone: number;
}

export interface CharacterDef {
  name: string;
  playable: boolean;
  sprite: string;
  portrait: string;
  stats: Record<StatId, number>;
  ability: string | null;
  can_repair: boolean;
  has_flashlight: boolean;
  passives?: string[];
  resources?: string[];
  note?: string;
}

export interface MarkAbility {
  type: 'aimed'; range: number; needs_los: boolean; cooldown: number; max_active: number;
  monster_reveal_time: number; device_mark_time: number; dc_bonus_for_teammate: number;
  repair_time_mul: number; command_move_speed: number; noise: number;
}
export interface TuneAbility {
  type: 'channel'; channel_time: number; cooldown: number; radius_tiles: number; reveal_time: number; noise_in_dark: number;
  repair: { hold_time: number; noise_per_sec_in_dark: number };
}
export interface SlingshotAbility {
  type: 'aimed'; range: number; projectile_speed: number; cooldown: number; ammo_item: string; faulty_lamp_flicker: number;
}
export interface EmpAbility {
  type: 'aimed'; range: number; needs_los: boolean; cooldown: number;
  strain_cost: { small: number; large: number }; marked_discount: number;
  radio_blast_time: number; radio_blast_interval: number; radio_blast_noise: number;
  walkie_mute_time: number; faulty_lamp_flicker: number;
  aim_cycle?: boolean; consent_memory_s?: number; ignore_lock?: boolean;
}
export interface CrowbarAbility {
  pry_time: number; pry_noise: number; shove_range_tiles: number; shove_stun: number; shove_cooldown: number;
  shove_knockback_px?: number; shove_noise?: number; shove_range_px?: number; pry_mark_mul?: number;
}
export interface Abilities {
  ability_emp: EmpAbility;
  ability_crowbar: CrowbarAbility;
  ability_mark: MarkAbility;
  ability_tune: TuneAbility;
  ability_slingshot: SlingshotAbility;
  passive_gate_listen: { gate_radius_tiles: number; monster_radius_tiles: number; update_interval: number };
  [k: string]: unknown;
}

export type ItemCategory = 'key' | 'consumable' | 'spell_card';
export interface ItemDef {
  name: string;
  desc: string;
  category: ItemCategory;
  stack_max?: number;
  icon?: string;
  use?: { type: string; [k: string]: unknown };
  grants_action?: string;
  sets_flag?: string;
  clue_card?: { type: string; image?: string };
  sub_cards?: string[];
  use_on?: string[];
}

export type ClueType = 'testimony' | 'evidence' | 'photo' | 'symbol' | 'reference' | 'deduction';
export interface ClueDef {
  type: ClueType;
  title: string;
  summary: string;
  detail?: string;
  image?: string | null;
  symbol?: string;
  variants?: Record<string, { detail?: string; summary?: string }>;
}

/** 通用 effect（data_schema §12） */
export type Effect =
  | { type: 'set_flag'; flag: string }
  | { type: 'clear_flag'; flag: string }
  | { type: 'set_var'; var: string; value: number | string }
  | { type: 'give_item'; item: string; count?: number }
  | { type: 'give_clue'; clue: string }
  | { type: 'set_object_state'; map?: string; object: string; state: string }
  | { type: 'set_party_mode'; char: string; mode: PartyMode }
  | { type: 'unlock_map'; map: string }
  | { type: 'add_objective'; id: string }
  | { type: 'complete_objective'; id: string }
  | { type: 'unlock_dialogue'; id: string }
  | { type: 'start_dialogue'; id: string }
  | { type: 'radio'; id: string }
  | { type: 'scripted_chase'; monsters: string[]; checkpoint?: string }
  | { type: 'checkpoint'; id: string }
  | { type: 'say'; text: string; speaker?: string }
  // ── 第二章（ch2_mechanics §9.4） ──
  | { type: 'set_strain'; char?: string; value: number; mode?: 'set' | 'add' | 'at_least' | 'at_most' }
  | { type: 'ensure_item'; item: string; count?: number }
  | { type: 'ensure_clue'; clue: string; variant?: string }
  | { type: 'force_active'; char: string }
  | { type: 'force_roster'; dark?: string[]; stay?: string[] }
  | { type: 'ch2_init'; fresh?: boolean }
  | { type: 'relocate_member'; char: string; map: string; spawn?: string }
  | { type: 'set_member'; char: string; switchable?: boolean; map?: string | null; grey_text?: string | null }
  | { type: 'join_roster'; char: string };

export interface DeductionDef {
  title: string;
  inputs: string[];
  effects: Effect[];
  hints?: string[];
  optional?: boolean;
}

export interface SymbolDef { name: string; meaning: string; chalk_sprite: string; card_sprite: string }

export interface ObjectiveDef {
  text: string;
  complete_when?: { flag?: string; any_flags?: string[] };
  hints?: string[];
  /** 目标指引与手绘地图标记（GDD §11 #46）：地图 ID + 物件 ID */
  target?: { map: string; object: string };
  /**
   * 分步指引（GDD §11 #61）：按顺序取第一个 until 还没满足的步骤，用它的 text / object 代替上面的。
   * until 是 flag 名或变量名（变量非 0 即满足）；object 在 map 上（不写 map 就是 target.map）。
   * 有 steps 时 hints 按步骤一一对应（第 i 步给第 i 条），不再按时间升级。
   */
  /** skip_if：满足（flag 或 ev_ 变量）时这一步算跳过，给"只是指路"的步用 */
  steps?: { until: string; skip_if?: string; text?: string; object?: string; map?: string }[];
  /** 附属目标（GDD #60 可选谜题）：任务栏灰色小字；指路和求提示都排在主目标之后 */
  optional?: boolean;
}

export interface RadioDef {
  speaker: string;
  lines: string[];
  channel: 'normal' | 'whisper' | 'echo';
  garble: 'auto' | 'always' | 'never';
  give?: string[];
}

export interface FlagDef { desc: string; owner: string; transient?: boolean; type?: 'int' | 'bool' }

export interface MonsterDef {
  name: string;
  sprite: string;
  size: { w: number; h: number };
  layer: LayerId;
  senses: { vision: boolean; hearing: boolean; breath_range: number };
  speed: { patrol: number; alert: number; chase: number; edge_wait: number; search: number; retreat: number };
  timers: {
    patrol_node_pause: number; alert_focus: number; alert_focus_after_retreat: number;
    alert_focus_after_retreat_window: number; alert_linger: number; chase_arrive_wait: number;
    edge_wait: number; search: number; search_points: number; search_radius_tiles: number; stun: number; retreat: number;
  };
  light: {
    avoid_safe_zones: boolean; normal_beam_speed_mul: number; focus_stun_time: number;
    lamp_on_feet_retreat: boolean; attracted_by_flicker: boolean; flicker_linger: number;
  };
  catch_radius: number;
  can_cross_gates: boolean;
  states: string[];
}

// ─── 对白（剧情会话格式，docs/story/chapter1.md §6，外加 data_schema §7 的 check 扩展） ───
export interface DialogueCheck {
  id?: string;
  stat: StatId;
  dc: number;
  bonus_flags?: Record<string, number>;
  bonus_items?: Record<string, number>;
  mark_target?: string | null;
  /** ch2：变量值 → 加值（计入 +5 上限），键可写 "3+" */
  bonus_vars?: Record<string, Record<string, number>>;
  /** ch2：条件 → 固定减值（不占上限），如 { when: 'strain_wren_ge', value: 80, delta: -2, scope: 'scene' } */
  penalties?: { when: string; value?: number; delta: number; scope?: 'scene' | 'speaker' }[];
  speaker_lock?: string | null;
  retry?: 'none' | 'new_bonus' | 'free';
  success: string;
  fail: string;
  /** 没过时按存档变量换节点（值 → 节点 ID，没对上就用 fail）。check_fenn 按出面的人（ch2_fenn_face）分费恩的回话，Q-8 */
  fail_by_var?: { var: string; cases: Record<string, string> };
  crit?: string | null;
}
export interface DialogueChoice {
  text: string;
  next: string | null;
  set_flags?: string[];
  give?: string[];
  require_flags?: string[];
}
export interface DialogueNode {
  speaker: string;
  text: string;
  emotion?: string;
  /** 只在这些 flag 都有时说 / 有这个 flag 时不说；不满足就跳到 next（不执行这句的 set_flags 等）。只用于普通台词 */
  require_flags?: string[];
  skip_if_flag?: string;
  set_flags?: string[];
  give?: string[];
  next?: string | null;
  choices?: DialogueChoice[];
  check?: DialogueCheck;
  effects?: Effect[];
  /** 过场插图（GDD #59）：从这一句起显示，写 null 收起；对白结束自动收起 */
  cg?: string | null;
  /** 这一句出来之前先停几秒（0–4，电话那头的沉默）：前 1 s 不能跳，之后按确认跳过（ch3_mechanics §12） */
  pause_before_s?: number;
}
export interface DialogueDef {
  start: string;
  require_flags?: string[];
  nodes: Record<string, DialogueNode>;
}
export interface DialogueFile {
  version: number;
  speakers: Record<string, { name: string; portrait: string | null }>;
  dialogues: Record<string, DialogueDef>;
}

export type PartyMode = 'active' | 'follow' | 'wait' | 'guard';

export interface PhotoDef {
  map?: string;
  required?: boolean;
  result: { give_clue: string | null; image?: string };
}
