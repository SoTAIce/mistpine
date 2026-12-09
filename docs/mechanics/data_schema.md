# 数据结构（data_schema）

> 机制会话产出，给程序会话直接用。所有文件放在 `src/data/`，JSON，UTF-8。
> ID 一律英文 snake_case，带前缀（见 §0）。游戏内文本是中文；为了以后加英文，**显示文本字段既可以直接写中文字符串，也可以写文本 ID**（`txt_` 开头时由程序去 `strings.zh.json` 查）。
> 对白格式由剧情会话定义（`docs/story/chapter1.md` §6 / `dialogue_sample.json`），本文件不重复，只说明它引用的 ID 如何对上。

## 0. ID 前缀表

| 前缀 | 类型 | 例子 |
|---|---|---|
| `char_` | 可操作角色 / 主要角色 | `char_theo` |
| `npc_` | NPC | `npc_harvey_pike` |
| `item_` | 道具 | `item_battery` |
| `clue_` | 线索 | `clue_symbol_tower` |
| `deduce_` | 推论 | `deduce_ezra_message_1` |
| `photo_` | 拍照点 / 照片 | `photo_ezra_room` |
| `sym_` | 图例符号 | `sym_key` |
| `flag_` | 布尔 flag | `flag_has_camera` |
| `var_` | 数值变量 | `var_catch_count` |
| `check_` | d20 检定 | `check_sheriff` |
| `stat_` | 属性 | `stat_speech` |
| `ability_` | 能力 | `ability_mark` |
| `monster_` | 怪物 | `monster_afterimage` |
| `map_` / `room_` | 地图 / 子房间 | `map_school` |
| `gate_` | 红光点 | `gate_forest_cabin` |
| `cp_` | 检查点 | `cp_school_classroom` |
| `obj_` | 目标 | `obj_decode` |
| `radio_` | 对讲机消息 | `radio_gate_low` |
| `echo_` | 回声点 | `echo_darkroom_theo` |
| `burn_` | 烧印点 | `burn_tower_wall` |
| `dlg_` | 对白 | `dlg_ch1_sheriff_check` |
| `trg_` | 剧情触发区 | `trg_school_otis_zone` |
| `layer_` | 层 | `layer_real` / `layer_dark` |

## 1. 文件清单

| 文件 | 内容 | 谁填内容 |
|---|---|---|
| `tuning.json` | 所有数值常量 | 机制 |
| `input_bindings.json` | 按键（见 controls.md §8） | 机制 |
| `characters.json` | 角色、属性、能力 | 机制（数值）+ 剧情（名字） |
| `abilities.json` | 能力参数 | 机制 |
| `items.json` | 道具 | 机制 + 剧情（名称描述） |
| `clues.json` | 线索卡 | 剧情（文本）+ 机制（类型） |
| `deductions.json` | 推论配方 | 剧情（正确连法）+ 机制（效果） |
| `symbols.json` | 图例符号 | 剧情 |
| `checks.json` | d20 检定（也可内联在对白 `check` 里，见 §6） | 机制 |
| `monsters.json` | 怪物参数 | 机制 |
| `flags.json` | flag / 变量注册表 | 剧情 + 机制 |
| `objectives.json` | 目标与提示 | 机制 + 剧情（文本） |
| `radio.json` | 对讲机消息 | 剧情 |
| `barks.json` | 靠近时的自言自语（§14.2） | 剧情 |
| `phone_numbers.json`、`phone_incoming.json` | 电话亭拨号、来电（§14.3） | 剧情 + 机制 |
| `photos.json` | 拍照点结果 | 剧情 + 机制 |
| `dialogue/*.json` | 对白 | 剧情 |
| `strings.zh.json` | 文本 ID → 中文（可选） | 剧情 |
| 地图 `src/data/maps/ch1/*.json` | Tiled JSON，由 `src/tools/levels/` 脚本生成，对象属性见 §10 | 关卡会话（GDD §11 #27）。程序会话的测试地图留在原处 |

## 2. tuning.json（全部数值）

```json
{
  "tile_size": 16,
  "max_dt_ms": 50,
  "body": {
    "child":      { "sprite": [24, 32], "collision": [12, 6] },
    "adult":      { "sprite": [24, 40], "collision": [12, 6] },
    "afterimage": { "sprite": [32, 48], "collision_max": [12, 8], "light_samples": ["foot", "mid_45", "top"] },
    "_note": "实际碰撞框以美术 manifest 的 body 为准，程序封顶宽 12、高 8；缺省 12×6"
  },
  "move": {
    "walk": 64, "run": 104, "bike_max": 128, "bike_accel_time": 0.4, "bike_decel_time": 0.3,
    "push": 32, "strain_slow": 48, "follow_catch_up": 96,
    "follow_gap": 20, "follow_teleport_tiles": 12
  },
  "party": { "max_size": 3, "switch_cooldown": 1.0, "cross_layer_switch_radius_tiles": 8 },
  // gate.follow_radius_tiles：2026-12-03 废弃，不再使用（穿红光点带上同层所有跟随者，systems §1.1、§1.7）
  "gate": { "radius": 24, "cross_time": 1.5, "follow_radius_tiles": 6, "noise": 32,
            "cabin_drain_per_sec": 0.4, "cabin_low_warn": 20, "cabin_flicker_pulse_interval": 1.5 },
  "peek": { "radius_tiles": 4, "max_duration": 6, "cooldown": 3, "overlay_alpha": 0.3, "wren_strain_per_sec": 6 },
  "flashlight": {
    "normal": { "range": 96, "half_angle_deg": 30, "drain_per_sec": 1, "monster_slow": 0.7, "moss_time": 1.0 },
    "focus":  { "range": 128, "half_angle_deg": 12, "assist_half_angle_deg": 25, "assist_turn_time": 0.1, "drain_per_sec": 5, "stun_time": 1.0, "moss_time": 0.3,
                "faulty_lamp_time": 1.0, "faulty_lamp_flicker": 8, "faulty_lamp_pulse_interval": 1.0 },
    "hold_threshold_ms": 300, "ambient_radius": 24, "low_battery": 15, "low_flicker_interval": 1.5,
    "battery_max": 100, "swap_time": 2.0
  },
  "moss": { "open_time": 8, "regrow_time": 2 },
  "noise": {
    "ring_speed": 64,
    "ring": { "color": "#E6EEF0", "lure_color": "#F0D890", "line_width": 1,
              "alpha_start": 0.9, "alpha_end": 0, "inner_ring_min_radius": 80,
              "inner_ring_lag": 8, "inner_ring_alpha_mul": 0.5, "max_on_screen": 32 },
    "walk": { "radius": 16, "interval": 0.5 }, "run": { "radius": 80, "interval": 0.4 },
    "walk_noisy": 48, "run_noisy": 96, "door": 64, "push": 48,
    "pebble_target": 80, "pebble_wall": 48, "pebble_fire": 16, "pebble_monster": 48,
    "tune_scan": 32, "repair_per_sec": 16, "radio_in": 64, "radio_whisper": 16, "radio_command": 64,
    "battery_swap": 16, "hide": 32, "lure_pulse": 96, "breath_range": 24, "emp": 32,
    "strain_collapse": 96, "dark_to_real_threshold": 80
  },
  "monster_afterimage": "见 monsters.json",
  "watcher": { "fov_deg": 60, "range_tiles": 5, "spot_time": 0.8, "turn_interval": 3, "investigate_time": 10 },
  "catch": { "radius": 12, "whiteout_time": 1.5, "battery_floor": 40,
             "assist_after": 3, "assist_speed_mul": 0.8, "assist_ring_speed_mul": 0.75 },
  "scripted_chase": { "speed": 72, "retry_speed": 64, "after_stun": "continue" },
  "d20": { "bonus_cap": 5, "roll_anim_time": 1.2, "stat_offset": 2,
           "dc": { "easy": 8, "normal": 12, "hard": 15, "extreme": 18 } },
  "photo": { "spot_radius": 32, "roll_size": 12 },
  "burn": { "time": 3.0, "decay_per_sec": 1.0 },
  "radio": { "sec_per_line": 4, "garble_ratio": 0.3, "clear_radius_tiles": 6, "mute_hold_ms": 500,
             "hint_tier2_delay": 60, "hint_tier3_delay": 60, "auto_hint_idle": 240, "auto_hint_wrong_links": 3 },
  "strain": { "max": 100, "mild": 50, "severe": 80, "collapse_time": 4, "collapse_reset_to": 70,
              "ability_lock_after_collapse": 10, "regen_delay": 3, "regen_real": 1.5, "regen_dark": 0.5,
              "rest_rate": 15, "soda_amount": 30 },
  "inventory": { "battery": 4, "pebble": 15, "soda": 3 }
}
```

## 3. characters.json

```json
{
  "char_theo": {
    "name": "西奥",
    "playable": true,
    "sprite": "spr_theo",
    "portrait": "portrait_theo",
    "stats": { "stat_nerve": 2, "stat_speech": 3, "stat_wits": 4, "stat_agility": 2 },
    "body": "child",
    "ability": "ability_mark",
    "can_repair": false,
    "has_flashlight": true
  },
  "char_june": {
    "name": "琼", "playable": true, "sprite": "spr_june", "portrait": "portrait_june",
    "body": "child", "stats": { "stat_nerve": 3, "stat_speech": 1, "stat_wits": 5, "stat_agility": 2 },
    "ability": "ability_tune", "can_repair": true, "has_flashlight": true,
    "passives": ["passive_gate_listen"]
  },
  "char_felix": {
    "name": "菲利克斯", "playable": true, "sprite": "spr_felix", "portrait": "portrait_felix",
    "body": "child", "stats": { "stat_nerve": 3, "stat_speech": 4, "stat_wits": 2, "stat_agility": 5 },
    "ability": "ability_slingshot", "can_repair": false, "has_flashlight": true
  },
  "char_ezra": {
    "name": "以斯拉", "playable": true, "sprite": "spr_ezra", "portrait": "portrait_ezra",
    "body": "child", "stats": { "stat_nerve": 2, "stat_speech": 2, "stat_wits": 4, "stat_agility": 2 },
    "ability": null, "can_repair": false, "has_flashlight": false,
    "note": "仅序章：只能移动和交互"
  },
  "char_wren": {
    "name": "雷恩", "playable": false, "sprite": "spr_wren", "portrait": "portrait_wren",
    "body": "child", "stats": { "stat_nerve": 2, "stat_speech": 3, "stat_wits": 4, "stat_agility": 3 },
    "ability": "ability_emp", "can_repair": false, "has_flashlight": true,
    "resources": ["strain"],
    "note": "第二章起可操作"
  }
}
```

**运行时角色状态**（存档里也是这个形状）：

```json
{
  "id": "char_felix",
  "layer": "layer_dark",
  "x": 312, "y": 148,
  "facing": "left",
  "mode": "follow",
  "battery": 63.5,
  "ability_cooldown": 0,
  "strain": 0,
  "hidden": false,
  "hide_spot_id": null
}
```

`mode`：`active` | `follow` | `wait` | `guard`（琼守门时，由程序在满足 §2.3 条件时自动从 `wait` 变成 `guard`）。

## 4. abilities.json

```json
{
  "ability_mark": {
    "type": "aimed", "range": 128, "needs_los": true, "cooldown": 6, "max_active": 2,
    "monster_reveal_time": 20, "device_mark_time": 30, "dc_bonus_for_teammate": 2,
    "repair_time_mul": 0.5, "command_move_speed": 64, "noise": 0
  },
  "ability_tune": {
    "type": "channel", "channel_time": 2, "cooldown": 10, "radius_tiles": 12,
    "reveal_time": 6, "noise_in_dark": 32,
    "repair": { "hold_time": 3, "noise_per_sec_in_dark": 16 }
  },
  "passive_gate_listen": { "gate_radius_tiles": 2, "monster_radius_tiles": 16, "update_interval": 0.5 },
  "ability_slingshot": {
    "type": "aimed", "range": 128, "projectile_speed": 240, "cooldown": 1.0,
    "ammo_item": "item_pebble", "faulty_lamp_flicker": 14
  },
  "ability_emp": {
    "type": "aimed", "range": 80, "needs_los": false, "cooldown": 2,
    "strain_cost": { "small": 20, "large": 35 }, "marked_discount": 10,
    "radio_blast_time": 6, "radio_blast_interval": 1, "radio_blast_noise": 96,
    "walkie_mute_time": 20, "faulty_lamp_flicker": 10
  },
  "ability_crowbar": { "pry_time": 2, "pry_noise": 64, "shove_range_tiles": 1, "shove_stun": 2, "shove_cooldown": 20 }
}
```

## 5. items.json

```json
{
  "item_battery": {
    "name": "电池", "desc": "两节一号电池，用胶带缠在一起。",
    "category": "consumable", "stack_max": 4, "icon": "icon_battery",
    "use": { "type": "swap_battery" }
  },
  "item_pebble": {
    "name": "石子", "desc": "菲利克斯从河边捡的，大小刚好。",
    "category": "consumable", "stack_max": 15, "icon": "icon_pebble", "hidden_in_ui": false
  },
  "item_dad_camera": {
    "name": "丹尼尔的旧相机", "desc": "快门修好了。按 Q 举起相机。",
    "category": "key", "icon": "icon_camera",
    "grants_action": "camera", "sets_flag": "flag_has_camera"
  },
  "item_film_roll": {
    "name": "未冲洗的胶卷", "desc": "交给派克照相馆冲洗。",
    "category": "key", "icon": "icon_film", "runtime": { "exposures": [] }
  },
  "item_gm_notebook": {
    "name": "主持人笔记", "desc": "《灰塔编年史》的图例符号表。",
    "category": "key", "icon": "icon_notebook",
    "clue_card": { "type": "reference", "image": "card_gm_legend" },
    "opens_view": "legend_view"
  },
  "item_spell_cards": {
    "name": "法术卡", "desc": "镂空的模板卡。挡在手电前，聚光时能投出符号。",
    "category": "spell_card", "icon": "icon_spell_cards",
    "sub_cards": ["sym_key", "sym_eye", "sym_tower", "sym_lamp", "sym_hand"]
  },
  "item_red_cellophane": {
    "name": "红色玻璃纸", "desc": "安全灯用的滤片。",
    "category": "key", "icon": "icon_cellophane",
    "use_on": ["obj_cabin_hook"]
  },
  "item_walkie_talkie": { "name": "对讲机", "desc": "琼改装的，天线很长。", "category": "key", "icon": "icon_walkie" },
  "item_clipboard": { "name": "西奥的写字板", "desc": "线索都记在这里。按 C 打开。", "category": "key", "icon": "icon_clipboard" },
  "item_soda": {
    "name": "汽水", "desc": "第二章起：雷恩头痛 −30。", "category": "consumable", "stack_max": 3,
    "use": { "type": "reduce_strain", "amount": 30, "target": "char_wren" }
  }
}
```

- `category`：`key` | `consumable` | `spell_card`。
- 运行时背包：`{ "items": { "item_battery": 2, "item_pebble": 15, "item_dad_camera": 1 }, "equipped_spell_card": "sym_key", "film": { "exposures": ["photo_ezra_room", "photo_none"] } }`。

## 6. 线索、推论、符号、照片

### clues.json

```json
{
  "clue_ezra_missing": {
    "type": "testimony", "title": "以斯拉失踪了",
    "summary": "警察在学校。", "detail": "对讲机串进警用频道：雾松初中，格雷家的孩子失踪了。",
    "image": null
  },
  "clue_darkroom_locked": {
    "type": "evidence", "title": "反锁的暗房",
    "summary": "门从里面反锁，红灯亮了一整夜。",
    "variants": {
      "flag_sheriff_check_pass": { "detail": "……显影盘里泡着一张全黑的相纸。" },
      "flag_sheriff_check_fail": { "detail": "只有一张现场照片：空荡荡的暗房，红灯亮着。" }
    }
  },
  "clue_symbol_tower": { "type": "symbol", "title": "符号：塔", "summary": "暗面教室黑板上的粉笔画。", "symbol": "sym_tower" }
}
```

`variants`：同一张卡按 flag 显示不同详情（chapter1 里检定成败给的是同一个线索 ID）。程序按顺序取第一个满足的 flag。

### deductions.json

```json
{
  "deduce_ezra_message_1": {
    "title": "我在塔下的水里",
    "inputs": ["clue_symbol_tower", "clue_symbol_drop", "clue_symbol_arrow_down", "item_gm_notebook"],
    "effects": [
      { "type": "set_flag", "flag": "flag_deduced_message_1" },
      { "type": "add_objective", "id": "obj_decode" }
    ],
    "hints": ["以斯拉的笔记里有图例。", "把三个符号和主持人笔记连在一起。", "塔 + 水滴 + 向下 + 笔记。"]
  },
  "deduce_northridge_tower": {
    "title": "塔 = 北岭观测站的水塔",
    "inputs": ["deduce_ezra_message_1", "clue_father_badge"],
    "effects": [
      { "type": "set_flag", "flag": "flag_deduced_tower" },
      { "type": "start_dialogue", "id": "dlg_ch1_argument" },
      { "type": "complete_objective", "id": "obj_decode" }
    ]
  },
  "deduce_red_light_gate": {
    "title": "红光下可以过去",
    "optional": true,
    "inputs": ["clue_how_ezra_vanished", "clue_darkroom_locked"],
    "effects": [{ "type": "set_flag", "flag": "flag_deduced_red_gate" }]
  }
}
```

- 匹配规则：`inputs` 作为无序集合与选中卡完全相等 → 成功；选中集合是某个 `inputs` 的真子集且 ≥ 2 → "还差点什么"。
- `inputs` 可以是 `clue_` / `deduce_` / 带 `clue_card` 的 `item_`。
- `effects.type` 全集：`set_flag` `clear_flag` `set_var` `add_objective` `complete_objective` `unlock_map` `unlock_dialogue` `start_dialogue` `give_item` `give_clue` `radio`。对白、推论、触发区共用这套 effect（见 §11）。
- `flag_deduced_tower` 解锁松林边缘：放在争执对白的结束节点 `set_flags` 里，再由 `unlock_map` 生效（剧情决定在哪个节点）。

### symbols.json

```json
{
  "sym_tower": { "name": "塔", "meaning": "目的地、高处", "chalk_sprite": "chalk_tower", "card_sprite": "card_tower" },
  "sym_key": { "name": "钥匙", "meaning": "开门、营救", "chalk_sprite": "chalk_key", "card_sprite": "card_key" }
}
```

### photos.json（拍照点 → 冲洗结果）

```json
{
  "photo_ezra_room": {
    "map": "map_gray_house", "required": true,
    "result": { "give_clue": "clue_symbol_drop", "image": "photo_dark_ezra_room" }
  },
  "photo_soda_sign": {
    "map": "map_main_street", "required": true,
    "result": { "give_clue": "clue_symbol_arrow_down", "image": "photo_dark_soda_sign" }
  },
  "photo_darkroom": {
    "map": "map_school", "required": false,
    "result": { "give_clue": "clue_yellow_figure", "image": "photo_dark_darkroom" }
  },
  "photo_none": { "result": { "give_clue": null, "image": "photo_fog_generic" } }
}
```

冲洗状态机：`none` → 交给哈维 → `developing`（记录 `requested_at` 的地图切换计数）→ 下一次地图/房间切换 → `ready` → 进照相馆或后屋 → `collected`（执行每张照片的 `result`）。

## 7. d20 检定

两种写法都支持：

**(a) 内联在对白节点里（剧情的格式）**，程序做如下扩展字段（都可选，剧情不写就用默认）：

```json
"check": {
  "id": "check_sheriff",
  "stat": "stat_speech",
  "dc": 12,
  "bonus_flags": { "flag_showed_gray_spot_photos": 2 },
  "mark_target": "obj_sheriff_folder",
  "retry": "none",
  "success": "sheriff_pass",
  "fail": "sheriff_fail",
  "crit": null
}
```

- `mark_target`：如果该目标被西奥标记、且出面的不是西奥 → +2。标记加值**只用这一种写法**，对白的 `bonus_flags` 里不再写 `flag_marked_sheriff_folder`（GDD §11 #18）。
- 出面角色由玩家选，**不锁定**（GDD §11 #15）。曾设想的 `speaker_lock` 字段**未使用**，程序不用实现。
- `crit`：天然 20 的节点；`null` 时走 `success`。

**(b) 独立在 `checks.json`**（非对白的检定，比如以后的翻墙），字段相同，外加 `on_success` / `on_fail` 的 effects 数组。

**判定伪代码**：

```ts
const mod = stats[speaker][stat] - tuning.d20.stat_offset;           // 1..5 → -1..+3
let bonus = sumBonusFlags(check.bonus_flags) + sumBonusItems(check.bonus_items)
          + markBonus(check, speaker) + situational(speaker);   // 全部"情境加值"
bonus = Math.min(bonus, tuning.d20.bonus_cap);                   // 上限只管加值总和，属性修正 mod 不受限（GDD §11 #34a）
const roll = rngD20();                                               // 1..20
const total = roll + mod + bonus;
const result = roll === 20 ? 'crit' : roll === 1 ? 'fail' : (total >= check.dc ? 'success' : 'fail');
set_var(`${check.id}_result`, result);   // 例：check_sheriff_result，不重复 check_ 前缀（#34b）
```

## 8. 存档（`localStorage["mistpine_save_<slot>"]`）

```json
{
  "save_version": 1,
  "saved_at": "2026-11-27T10:00:00Z",
  "play_time_sec": 812,
  "chapter": 1,
  "checkpoint": "cp_school_classroom",
  "map": "map_school",
  "room": null,
  "active_char": "char_theo",
  "party": [
    { "id": "char_theo", "layer": "layer_dark", "x": 312, "y": 148, "facing": "up", "mode": "active", "battery": 41, "ability_cooldown": 0, "strain": 0, "hidden": false },
    { "id": "char_june", "layer": "layer_dark", "x": 296, "y": 148, "facing": "up", "mode": "follow", "battery": 100, "ability_cooldown": 0, "strain": 0, "hidden": false },
    { "id": "char_felix", "layer": "layer_dark", "x": 280, "y": 148, "facing": "up", "mode": "follow", "battery": 88, "ability_cooldown": 0, "strain": 0, "hidden": false }
  ],
  "inventory": { "items": { "item_battery": 2, "item_pebble": 12, "item_dad_camera": 1, "item_gm_notebook": 1, "item_spell_cards": 1, "item_red_cellophane": 1 }, "equipped_spell_card": null },
  "film": { "state": "none", "exposures": [], "requested_at_transition": null },
  "flags": { "flag_prologue_done": true, "flag_has_camera": true, "flag_first_cross": true },
  "vars": { "var_map_transitions": 14 },
  "clues": ["clue_ezra_missing", "clue_darkroom_locked", "clue_gray_spot_photos", "clue_symbol_tower"],
  "deductions": [],
  "objectives": { "active": ["obj_school_dark"], "done": ["obj_find_out", "obj_visit_gray_house", "obj_enter_school"] },
  "hints": { "obj_school_dark": { "tier": 1, "last_at": 790 } },
  "unlocked_maps": ["map_main_street", "map_gray_house", "map_school"],
  "world": {
    "map_school": {
      "objects": {
        "gate_school_darkroom": { "state": "open" },
        "door_hall_03": { "open": true },
        "lamp_hall_faulty": { "state": "faulty" },
        "pickup_battery_dark_hall": { "taken": true }
      }
    }
  },
  "assist": { "cp_school_long_hall": 1 },
  "settings": { "auto_assist": true, "easy_stealth": false, "rumble": true }
}
```

- **world 只存与 Tiled 默认值不同的对象状态**（差量），读档时先加载地图默认，再套差量。
- 检查点快照 = 同一结构存在内存（`snapshot`），被抓时回滚；回滚时 `flags`、`vars`、`objectives`、`clues`、`deductions`、`inventory.items` 中的 `key` 类道具**都不回滚**（systems.md §4.7，GDD §11 #34f）。回滚的只有世界物件状态、怪物、队伍位置、电量、弹药等消耗品。
- 版本迁移：`save_version` 低于当前 → 依次执行 `migrations[n]`；失败 → 提示"存档版本不兼容"，允许新游戏。

## 9. monsters.json

```json
{
  "monster_afterimage": {
    "name": "叠影",
    "sprite": "spr_afterimage",
    "size": { "w": 32, "h": 48 },
    "layer": "layer_dark",
    "senses": { "vision": false, "hearing": true, "breath_range": 24 },
    "speed": { "patrol": 32, "alert": 40, "chase": 80, "edge_wait": 24, "search": 32, "retreat": 64 },
    "timers": {
      "patrol_node_pause": 2,
      "alert_focus": 1.0,
      "alert_focus_after_retreat": 2.0,
      "alert_focus_after_retreat_window": 5,
      "alert_linger": 4,
      "chase_arrive_wait": 1,
      "edge_wait": 6,
      "search": 5,
      "search_points": 3,
      "search_radius_tiles": 3,
      "stun": 3,
      "retreat": 6
    },
    "light": {
      "avoid_safe_zones": true,
      "normal_beam_speed_mul": 0.7,
      "focus_stun_time": 1.0,
      "lamp_on_feet_retreat": true,
      "attracted_by_flicker": true,
      "flicker_linger": 6
    },
    "catch_radius": 12,
    "can_cross_gates": false,
    "states": ["PATROL", "ALERT", "CHASE", "EDGE_WAIT", "SEARCH", "STUNNED", "RETREAT", "SCRIPTED_CHASE"]
  }
}
```

**怪物实例**（Tiled 对象，见 §10）只写差异：`{ "type": "monster", "monster": "monster_afterimage", "patrol_path": "path_school_hall", "start_state": "PATROL" }`。

**状态机伪代码**：

```ts
onNoiseHeard(pos):                     // 声波圆环扩张到怪物位置时
  switch (state) {
    case PATROL:    enter(ALERT, { target: pos }); break;
    case ALERT:     enter(CHASE, { target: pos }); break;   // 对焦中也算
    case CHASE:     target = pos; break;
    case SEARCH:    enter(CHASE, { target: pos }); break;
    case EDGE_WAIT: if (!inSafeZone(pos)) enter(CHASE, { target: pos }); break;
    case STUNNED: case RETREAT: case SCRIPTED_CHASE: break;   // 忽略
  }
update(dt):
  if (focusBeamOnMe >= 1.0) enter(STUNNED);
  if (lampTurnedOnUnderMe) enter(RETREAT);
  if (distToAnyPartyMember <= tuning.noise.breath_range) emitBreathNoiseEvery(1.0);   // 24 px，碰撞框中心距离
  if (distToAnyPartyMember(notHidden, notInSafeZone) <= tuning.catch.radius) triggerCatch();   // 12 px
```

## 10. Tiled 约定

**图层命名**：

| 图层 | 类型 | 说明 |
|---|---|---|
| `real_ground` / `real_deco` / `real_collision` | 瓦片 | 现实层 |
| `dark_ground` / `dark_deco` / `dark_collision` | 瓦片 | 暗面层 |
| `dark_moss` | 瓦片 | 感光苔（可通行性运行时改变） |
| `noisy` | 瓦片 | 吵地面（任意非空瓦片即生效，两层共用或用 `noisy_real` / `noisy_dark` 区分） |
| `objects` | 对象 | 所有交互对象 |
| `paths` | 对象（折线） | 巡逻路线，名字即 ID |
| `triggers` | 对象（矩形） | 检查点、剧情触发（`trg_*`）、地图出口。**每个触发区带 `layer`：`real` / `dark` / `both`（缺省 `both`）**，只有当前操控角色所在层与之相符时才生效。两层同位置的触发区（如现实暗房和暗面暗房、小屋 `cp_forest_cabin` 和 `cp_dark_forest_entry`）靠它区分 |

**地图属性**：`id`、`outdoor`（bool，能否骑车）、`time_of_day`、`music_real`、`music_dark`。

**对象通用属性**：

| 属性 | 类型 | 说明 |
|---|---|---|
| `id` | string | 唯一 ID |
| `type` | string | 见下表 |
| `layer` | `real` / `dark` / `both` | 存在于哪一层 |
| `sync` | `shared` / `real_to_dark` / `dark_to_real` / `layer_only` | §1.2 |
| `requires_flag` | string | 满足才出现/可交互（叠影实例也支持：flag 满足才生成，如 `afterimage_school_intercept`） |
| `mark_bonus` | bool | 可被西奥标记给 d20 加值 |
| `hidden` | bool | 只有被标记后才显形 |
| `on_interact` | string(JSON) | effects 数组 |

**对象 `type`**：

| type | 额外属性 |
|---|---|
| `gate` | `state`（open/broken/unstable/covered/closed）、`repaired_state`、`powered_by`（如 `char_june_flashlight`） |
| `door` / `door_locked` / `door_frame_dark` | `open`、`key_item` |
| `lamp` / `lamp_faulty` | `state`（on/off/broken/faulty）、`radius`、`circuit` |
| `switch` / `switch_target` | `circuit`、`on` |
| `device` | `device_type`（radio/tv/fusebox/keypad/sticker_machine；radio、sticker_machine 见 §14.9）、`state`、`circuit` |
| `pushable` | — |
| `noise_target` | `radius`（默认 80） |
| `hide_spot` | `capacity`（默认 1） |
| `pebble_pile` | — |
| `pickup` | `item`、`count` |
| `inspect` | `dialogue` 或 `on_interact`；`tier`、`tier_if`、`action`、`pages`、`present`（§14.1） |
| `photo_spot` | `photo_id` |
| `photo_secret` | `photo_id`、`requires_flag`（`flag_has_camera`）；见 §14.8 |
| `burn_spot` | `correct_symbol`、`on_correct`（effects）、`on_wrong`（effects） |
| `echo_spot` | `radio`（消息 ID）、`once`（bool） |
| `npc` | `npc`、`dialogue`、`body`（默认 `adult`）、`watcher`（bool，第一章只有奥蒂斯为 true）、`fov_deg`、`facing_seq`（如 `"down,left,down,right"`） |
| `monster` | `monster`、`patrol_path`、`start_state` |
| `checkpoint` | `cp_id`（取值见 slice_flow.md §4，GDD §11 #35）、`layer` |
| `exit` | `to_map`、`to_spawn`、`requires_flag` |
| `spawn` | `spawn_id` |

## 11. flags.json、objectives.json、radio.json

### flags.json（注册表：防拼错，调试面板用）

```json
{
  "flag_prologue_done": { "desc": "序章完成", "owner": "story" },
  "flag_has_camera": { "desc": "获得相机", "owner": "story" },
  "flag_faded_char_theo": { "desc": "西奥刚被叠影抓过（读到后清除）", "owner": "mechanics", "transient": true },
  "flag_burn_tower_wall_sym_key": { "desc": "在岗亭墙上烧了钥匙", "owner": "mechanics" },
  "var_map_transitions": { "desc": "地图/房间切换计数（冲洗用）", "owner": "mechanics", "type": "int" }
}
```

程序启动时校验：对白、推论、地图里引用的所有 `flag_` 都必须在注册表里，否则控制台警告。

### objectives.json

```json
{
  "obj_school_dark": {
    "text": "找到以斯拉留下的痕迹",
    "complete_when": { "flag": "flag_school_dark_done" },
    "hints": [
      "暗面的学校……教室在长走廊另一头。",
      "那只东西只听声音。用弹弓在远处弄出点动静？",
      "菲利克斯打死胡同尽头的柜门，或者跟在它后面、在它掉头前钻进教室门洞。"
    ]
  },
  "obj_find_out": {
    "text": "弄清以斯拉出了什么事",
    "complete_when": { "any_flags": ["flag_sheriff_check_pass", "flag_sheriff_check_fail"] },
    "hints": ["警长就在主街。", "先准备再去问：照片、西奥的标记都能帮忙。", "让口才好的菲利克斯出面。"]
  }
}
```

`complete_when` 支持两种写法（GDD §11 #34i）：
- `{ "flag": "flag_x" }`：这个 flag 为真即完成；
- `{ "any_flags": ["flag_a", "flag_b"] }`：任意一个为真即完成（检定成败两条路都算完成时用）。

### radio.json

```json
{
  "radio_gate_low": {
    "speaker": "char_june",
    "lines": ["手电快没电了，你们抓紧！"],
    "channel": "whisper",
    "garble": "auto"
  },
  "echo_darkroom_theo": {
    "speaker": "char_ezra",
    "lines": ["……西奥……你说过……会来的……"],
    "channel": "echo",
    "garble": "always",
    "give": []
  }
}
```

- `channel`：`normal`（64 px）/ `whisper`（16 px）/ `echo`（以斯拉回声，暗面里 64 px）。
- `garble`：`auto`（按 §9.1 规则）/ `always` / `never`。

## 12. 通用 effect 格式（对白 `set_flags`/`give` 之外的统一动作）

```json
[
  { "type": "set_flag", "flag": "flag_made_red_gate" },
  { "type": "set_var", "var": "var_x", "value": 1 },
  { "type": "give_item", "item": "item_battery", "count": 1 },
  { "type": "give_clue", "clue": "clue_ezra_warning" },
  { "type": "set_object_state", "map": "map_forest_edge", "object": "gate_forest_cabin", "state": "open" },
  { "type": "set_party_mode", "char": "char_june", "mode": "guard" },
  { "type": "unlock_map", "map": "map_forest_edge" },
  { "type": "add_objective", "id": "obj_reply" },
  { "type": "complete_objective", "id": "obj_decode" },
  { "type": "start_dialogue", "id": "dlg_ch1_argument" },
  { "type": "radio", "id": "radio_gate_low" },
  { "type": "scripted_chase", "monsters": ["afterimage_school_01"], "checkpoint": "cp_school_classroom" },
  { "type": "checkpoint", "id": "cp_dark_forest_wall" }
]
```

对白文件里剧情用的 `set_flags` 和 `give` 由程序翻译成 `set_flag` / `give_item` / `give_clue`（按 ID 前缀判断）。

## 13. 裁决记录（已裁决，见 GDD §11）

1. 已裁决（#16）：所有 JSON 字段名统一 snake_case。本文件已全部改完；effect 的 `type` 值也一并用 snake_case（`set_flag`、`give_item`……）。
2. 已裁决（#17）：检定成败给不同内容时，用同一个线索 ID 加 `variants`（§6）。剧情会话按此格式提供两版文本。
3. 已裁决（#18）：标记加值统一用 `mark_target`（§7），`flag_marked_sheriff_folder` 已从 flag 注册表删除。
4. 已裁决（#15）：不锁定出面角色，`speaker_lock` 未使用。
5. 尺寸按 GDD §8：`tuning.body` 给出孩子、成人、叠影的精灵尺寸和碰撞框；角色用 `body` 字段引用。
6. 已裁决（#27）：正式地图放在 `src/data/maps/ch1/`，由关卡会话用脚本生成（§1）。
7. 已裁决（#23、#34c）：精灵尺寸孩子 24×32、成人 24×40、叠影 32×48（§2 `body`、§9）。
8. 已裁决（#31）：抓捕 12 px、呼吸 24 px（§2、§9）。
9. 已裁决（#34a、#34b、#34d、#34e、#34f、#34i、#34j）：加值上限只管加值总和；结果变量 `check_sheriff_result`；坏灯引诱每 1 s；剧本追逐僵直后继续追；被抓不回滚 flag 和目标；`complete_when.any_flags`；单帧 `dt` 上限 50 ms。
10. 已裁决（#35）：检查点 ID 以 slice_flow.md §4 为准。
11. 关卡会话新增的触发区 `layer` 属性已写入 §10。
12. 已裁决（#38）：聚光辅助瞄准参数 `flashlight.focus.assist_half_angle_deg` = 25、`assist_turn_time` = 0.1（§2），规则见 systems.md §3.1。

---

## 14. 调查点分级、自言自语、拨号与小游戏（GDD §11 #64）

> 规则见 `systems.md` §13、§14。本节只写数据格式。**本节是建议格式，程序按它写；字段有改动由机制会话同步。**

### 14.1 `inspect` 物件新增属性（Tiled 自定义属性，见 §10）

| 属性 | 类型 | 取值 / 说明 |
|---|---|---|
| `tier` | string | `key` / `optional` / `play` / `secret`。缺省 `optional` |
| `tier_if` | string（JSON 数组） | 条件分级，按顺序第一条命中的生效；元素：`{ "flag": "flag_x", "tier": "optional" }` 或 `{ "objective_active": "obj_x", "tier": "key" }`。Tiled 自定义属性不支持数组，所以存 JSON 字符串，加载时解析（和 `on_interact` 的做法一样） |
| `action` | string | 微互动：`hold` / `flip` / `open`（systems §14.4）。缺省无（走普通调查） |
| `pages` | int | `action: flip` 的页数 |
| `present` | string | `card`（缺省，先弹特写卡）/ `bubble`（只一句气泡，不弹卡）/ `play:<玩法 ID>`（`arcade` / `dial`，直接进玩法 modal） |

第一章 42 个点的 `tier` 取值，用 `interactions_design.md` §2.4 和 `systems.md` §13.8 的最终表。示例：

```json
{ "id": "inspect_backroom_pool_table", "tier": "key",
  "tier_if": "[{\"flag\":\"flag_backroom_open_done\",\"tier\":\"optional\"}]" }
{ "id": "inspect_forest_floodlight_wire", "tier": "optional",
  "tier_if": "[{\"objective_active\":\"obj_floodlight\",\"tier\":\"key\"}]" }
{ "id": "inspect_backroom_arcade", "tier": "play", "present": "play:arcade" }
{ "id": "inspect_main_street_phone_booth", "tier": "play", "present": "play:dial" }
```

### 14.2 `src/data/barks.json`（靠近时的自言自语）

```json
{
  "_note": "走近 optional / play 点 2 格内第一次触发，每个点一次，全局冷却 20 s（systems §13.3）",
  "inspect_forest_fence":      { "text": "这儿过不去。像有一堵看不见的墙。", "char": "char_felix" },
  "inspect_school_police_tape": { "text": "……还是别越过去。" }
}
```

- 键是物件 ID（任何 `inspect`，也可以是 `npc`）。
- `text`：一句话，≤ 24 字。
- `char`（可选）：只有这个角色是当前操作角色时才说；同一个点可以写多个条目，用数组：`[{ "text": "…", "char": "char_theo" }, { "text": "…" }]`，按顺序取第一条匹配的（有 `char` 的优先）。
- 没条目的点不说话（光点和互动键亮态照常）。
- 说话人是当前角色，用的是气泡，不进对话记录。

### 14.3 `src/data/phone_numbers.json` 与 `phone_incoming.json`

```json
{
  "_note": "7 位数字做键，全部 555-0100 到 555-0199（北美虚构号段，GDD #64）。回应文本在 radio.json",
  "5550142": { "id": "photo_shop", "radio": "radio_phone_photo_shop", "once": false },
  "5550117": { "id": "arcade_hall", "radio": "radio_phone_arcade_hall", "once": false },
  "5550133": { "id": "police", "radio": "radio_phone_police", "once": false },
  "5550188": { "id": "crossed_out", "radio": "radio_phone_crossed_out", "once": true, "set_flags": ["flag_called_crossed_out"] },
  "5550100": { "id": "time_weather", "radio": ["radio_phone_time_1", "radio_phone_time_2", "radio_phone_time_3"], "once": false },
  "5550101": { "id": "answering_machine", "radio": "radio_phone_answering", "once": false },
  "5550123": { "id": "request_line", "radio": "radio_phone_request", "once": false },
  "5550199": { "id": "video_rental", "radio": "radio_phone_video", "once": false },
  "5550404": { "id": "line_not_here", "radio": "radio_phone_line_not_here", "once": false },
  "_fallback": ["tone_unassigned", "tone_busy", "tone_fax", "line_wrong_number"]
}
```

- `radio`：`radio.json` 的消息 ID，或数组（每次按顺序轮流，存 `vars.dial_<id>_i`）。
- `once`：`true` 时播完后再拨回"……（已经没有声音了）"。
- `set_flags`（可选）：播完设的 flag。
- `requires_flag`（可选）：没这个 flag 时当未知号码处理。
- `_fallback`：4 个内置回应 ID（`tone_*` 是纯音效，`line_wrong_number` 是 `radio.json` 里一句"打错了"）。
- 号码线索的位置（哪个特写里要画出号码）：见设计文档 D2 的表。**数据加载时校验**：每个号码是 7 位数字、在 `5550100`–`5550199` 内、`radio` 引用的消息存在。

`src/data/phone_incoming.json`（来电，D8）：

```json
{
  "incoming_booth_1": {
    "object": "inspect_main_street_phone_booth",
    "when_flag": "flag_xxx",
    "dialogue": "dlg_ch1_phone_incoming_1",
    "max_rings": 3,
    "set_flags": ["flag_took_incoming_1"]
  }
}
```

触发 flag 由剧情会话定；接起的对白放 `dialogue/ch1/seg_extras.json`。

### 14.4 新增 `vars` 键（存档的 `vars`，不需要迁移）

| 键 | 值 | 说明 |
|---|---|---|
| `seen_<inspect_id>` | 1 | 调查过，用于"!"熄灭（systems §13.2）。旧存档从 `ev_cu_<id>` / `insp_<id>` 补 |
| `bark_<id>` | 1 | 这个点已说过自言自语 |
| `tip_bang_seen` | 1 | 已弹过"带感叹号的是……"提示 |
| `arcade_best` / `arcade_plays` / `arcade_zero_streak` | 数字 | 街机统计 |
| `arcade_board` | 数组 | 玩家上榜成绩 `[{ "initials": "AAA", "score": 1234 }, …]`，最多 10 条 |
| `arcade_speedrun` | 对象 | 最快满载 `{ "initials": "AAA", "sec": 39 }` |
| `arcade_badge_dust` / `arcade_badge_full` / `arcade_badge_empty` | 1 | 机台纪念章 |
| `egg_arcade_top` / `egg_arcade_cheat` | 1 | 榜首彩蛋、`E Z R` 彩蛋 |
| `dial_<号码或 id>` | 次数 | 拨过几次 |
| `dial_fallback_i` | 数字 | 未知号码回应的轮转位置 |
| `dice_nat20` / `dice_nat1` / `dice_streak` | 数字 | 掷骰统计 |
| `egg_knock_1` / `egg_knock_2` | 1 | 敲暗号两级 |

新增道具 `item_arcade_token`（`items.json`，`type: key`，名称"街机代币"，不占背包上限，只用来"证明发现了"），格式按 §5。

localStorage（不进存档）：`mistpine_hints`（`guided` / `all` / `minimal`）、`mistpine_meta_eggs`（`on` / `off`，制作者彩蛋；以代码为准，早先写的 `mistpine_creator_eggs` 作废）。

### 14.5 `tuning.json` 新增段（建议值）

加在 §2 的 JSON 里：

```json
"inspect_hint": {
  "glint_radius": 48,
  "glint_facing_half_deg": 100,
  "glint_offset_y": -14,
  "glint_alpha": 0.5,
  "glint_pulse_hz": 1.0,
  "glint_fade_in": 0.4,
  "glint_fade_out": 0.3,
  "bark_radius": 32,
  "bark_duration": 2.5,
  "bark_cooldown": 20,
  "button_pulse": 0.6
},
"micro": { "hold_time": 1.0, "hold_decay": 0.5 },
"knock": { "window": 1.5, "single_delay": 0.4, "two_gap_max": 0.4, "pause_min": 0.5, "pause_max": 1.0 },
"arcade": {
  "round_time": 60,
  "lives": 3,
  "lanes": 3,
  "speed_start": 70,
  "speed_end": 190,
  "spawn_interval_start": 0.9,
  "spawn_interval_end": 0.4,
  "part_score": 10,
  "combo_steps": [[5, 2], [10, 3], [15, 4]],
  "full_load_count": 20,
  "board_top": 2400,
  "board_fixed": [2200, 2000, 1800, 1600, 1400, 1200, 1000, 800],
  "speedrun_sec": 41,
  "initials_blocklist": []
}
```

- 单位：距离 px，时间 s，速度 px/s（街机内部坐标 160×200，不是世界坐标）。
- 街机数值是**初值**，手感靠试玩调；2400 要求高连击，熟练玩家能到 1500 左右。
- 数值只在 `tuning.json` 里改，代码不写死。

### 14.6 §1 文件清单、§10 对象属性的对应改动

- §1 文件清单增加：`barks.json`（剧情）、`phone_numbers.json`（剧情 + 机制）、`phone_incoming.json`（剧情 + 机制）。
- §10 的 `inspect` 行：`dialogue` 或 `on_interact`，加 `tier`、`tier_if`、`action`、`pages`、`present`（见 §14.1）。

---

## 15. 第二章起新增（2026-12-09，详见 `ch2_mechanics.md`）

> 全部是**建议格式**；程序按它写，字段有改动由机制会话同步。

### 15.1 `tuning.json`（加到 §2 的 JSON 里）

见 `ch2_mechanics.md` §9.1：`party.max_size` 改 5、`party.roster_max`、`party.layer_cap`；`strain.chorus_per_sec` 等；`emp`、`crowbar_extra`、`call`、`booth_dark`、`fenn_search`、`enlarger`、`microfilm`。

### 15.2 角色、能力、道具

- `char_wren`：`playable_from`、`switchable`、`map`（运行时）。`char_marlene` 是**新条目**（`characters.json` 目前没有）：见 ch2 §9.2。
- `ability_emp` 加 `aim_cycle`、`consent_memory_s`；`ability_crowbar` 加 `shove_knockback_px`、`shove_noise`、`shove_range_px`、`pry_mark_mul`。
- `items.json` 新增：`item_transformer`、`item_crowbar_marlene`、`item_negative_registered`、`item_daniel_plates`、`item_daniel_badge`、`item_daniel_badge_active`、`item_wren_camera_roll`；`item_soda` 加 `quick_key`、`needs_layer_match`。

### 15.3 地图对象与属性（§10 的补充）

| 类型 / 属性 | 说明 |
|---|---|
| `emp`（任何对象的属性，JSON 字符串） | `class`、`effect`、`to_state`、`requires_flag`、`requires_state`、`consent`、`consent_decline`、`ignore_lock`、`strain_override`、`collapse_mode`、`invalid_bark` |
| `door_pry` | `variant`：`door` / `board` / `bars`；`on_pry`（effects）；`sync: shared` |
| `rest_spot` | `rate_mul`（默认 1.0；红灯 1.5） |
| `call_zone` | 只允许 `map_river_bridge`；`calls`、`window`、`grace`、`response_noise`、`radio_lock`、`on_finish` |
| `peek_ghost` | `follow`（跟随的角色 ID）、`visible_to: "wren_peek"` |
| `device` | 新 `device_type`：`neon_sign`、`enlarger`；新属性 `repair_requires_item`、`loaded`、`dose` |
| `noise_target` / `lamp_faulty` / `switch_target` | `radio_ok`、`radio_label`（对讲机指令的目标列表） |
| 地图属性 | `support_spawn`（现实层出生点 ID） |
| 触发区属性 | `peek_blocked`（bool，可选） |
| `inspect` | `present: "play:microfilm"` |
| `gate` | `state` 新值 `spent`（等同 `closed`，不算可用红光点） |

### 15.4 `checks.json` 新字段（§7 的补充）

`bonus_vars`（变量值 → 加值，**计入 +5 上限**）、`penalties`（条件 → 固定减值，**不占上限**）。新增检定 `check_marlene`、`check_fenn`，完整条目见 ch2 §5。

### 15.5 `phone_incoming.json` 新字段（§14.3 的补充）

`layer`（`real` 缺省 / `dark`）、`ring_seconds`（real 90 / dark 20）、`ring_noise`（px，real 0 / dark 64）、`ring_interval`、`trigger_radius_tiles`、`once`、`give`（线索数组）。

### 15.6 新 `microfilm.json`、`effect`、存档

- `microfilm.json`：见 ch2 §9.3。
- 新 effect：`set_strain`、`ensure_item`、`ensure_clue`、`force_active`、`force_roster`、`ch2_init`、`relocate_member`（ch2 §9.4）；`effects.type` 全集同步增加。
- 存档：`party[]` 加 `ability_lock`（剩余秒，缺省 0）、`map`（缺省 = 当前图）、`switchable`（缺省 true）；`vars` 加 `var_ch2_*`、`var_bridge_responses`。**全部有默认值，不需要 bump `save_version`**。
- `flags.json` 要登记的新 flag / 变量 / 目标：见 ch2 §8。

### 15.7 2026-12-09 同步补充（关卡 / 美术裁决合并）

- `door_pry` 属性 `pry_s`（缺省 2）、`noise_radius`（缺省 64）、`sync`、`open`、`variant`、`on_pry`。
- 地图属性 **`dark_unplayable: true`**（`map_police_station`、`map_library`、`map_photo_darkroom`）：数据层保留暗面克隆，无红光点、无叠影、不可进入暗面；暗面背景 = 现实图 + 程序滤镜；雷恩窥视显示滤镜后的现实图。
- 任何对象支持 `requires_flag`（满足才出现）和 `skip_if_flag`（满足就隐藏 / 跳过）；`emp.requires_flags_all`（数组）。
- `emp.channel_s`（large 缺省 2.0 / small 0）；`call_zone` 字段改为 `chorus_end_at`、`counts_as_response`、`response_strain`、`on_finish`、`on_response`（见 ch2 §9.3）。
- `gate` 状态 `spent`；信号灯状态与美术图的对应见 ch2 §4.6.2（`broken` / `flicker` / `lit`）。
- `tuning.call`：`intro_s`、`first_call_at`、`interval`（6）、`chorus_end_at`（30）、`wren_event_at`（23）、`response_strain`（40）；`tuning.fenn_search`：`scan_dwell`、`scan_count`、`scan_transit_s`、`codeword_at_s`、`wren_walk_s`、`end_at_s`。
- 新 effect `set_strain` 的 `mode` 取 `set | add | at_least | at_most`。

### 14.7 第二批互动的数据文件（GDD §11 #64，2026-12-04，剧情 + 程序）

| 文件 | 内容 | 归属 |
|---|---|---|
| `radio_stations.json` | `devices.<radio_backroom / radio_photo_shop>.stations[]`（`freq`、`name`、`radio`（ID 或数组轮播）、`dark`、`cue`、`explore`）、`static_hints`、`dark_overlay`、`tv`（D9，暂未启用） | 剧情 |
| `radio.json` 里的 `radio_dial_*` | 各台内容，speaker 为自由字符串 `radio_host`，`garble` 多为 `never`（文字里已手写杂音） | 剧情 |
| `photo_secrets.json` | `photo_secrets.<剧情 id>`（`map`、`anchor`、`title`、`caption`、`shoot_text`、`explore`）+ `set_bonus` | 剧情 |
| `explore_log.json` | `entries.<key>`（`group`、`title`、`text`、`source`）、`creator_keys`（制作者彩蛋，关掉时不记不列） | 剧情 |
| `extras_text.json` | E9 调试画面、E14 贴纸机、E15 片尾预告、E16 加载提示、E17 小雾团 | 剧情 |

剧情 id ↔ 关卡物件 ↔ 美术图的对照表在代码里（`src/game/extras2.ts`：`RADIO_DEVICE_LINK`、`PHOTO_SECRET_LINK`、`STICKER_ART`），三方改 id 要同步。

### 14.8 `photo_secret` 物件（D4）

| 属性 | 类型 | 说明 |
|---|---|---|
| `photo_id` | string | 美术 / 程序用的照片 id，格式 `photo_secret_<名字>`，在 `PHOTO_SECRET_LINK` 里对应剧情 id（文字）和照片贴图（`closeups/photo_secret_*`） |
| `requires_flag` | string | 通常 `flag_has_camera`：没相机时物件不生效 |
| `layer` | string | 只放现实层；没有 `tier`、不画"!"（O 级，靠取景框里的淡亮边发现） |

行为：举相机时，没拍过的点在取景框里有一圈很淡的亮边；对准按 E 拍。**不占胶卷**；主线拍照点优先；换一次地图后算"冲洗好"，出提示、记探索日志；6 张都洗好后给"拼起来"整套彩蛋和 2 枚代币。

### 14.9 `device` 的新类型（D3、E14）

- `device_type: radio`：`state: on`。按 E 开 `RadioModal`。物件 id 与 `radio_stations.json` 的设备键用 `RADIO_DEVICE_LINK` 对应（`device_backroom_radio → radio_backroom`、`device_photo_shop_radio → radio_photo_shop`）。
- `device_type: sticker_machine`：按 E「投币」。先用道具 `item_arcade_token`（E13），再用存量 `vars.token_bank`；固定顺序吐 8 张（`vars.sticker_n`），吐完给"done"文字。代币共 8 枚：E13 道具 1、三枚纪念章各 1、榜首 E10 1、拍摄点集齐 2、E9 格子 1。

### 14.10 特写的 `then` 字段

`closeups.json` 的条目可带 `then`：一个完整的特写条目（`image`、`title`、`text`、可选 `overlay`），关掉当前特写后接着弹，再关才接调查文字 / 玩法。例：街机正面特写 → `then` 机箱背面。`then` 里不再嵌套 `then`。

### 14.11 第二批新增 `vars` 键

| 键 | 值 | 说明 |
|---|---|---|
| `explore_<key>` | 1 | 探索日志条目已发现（key 见 `explore_log.json`），只记第一次 |
| `ps_shot_<photo_id>` | 数字 | 拍到了隐藏拍摄点；值 = 拍时的 `var_map_transitions` + 1 |
| `ps_dev_<photo_id>` | 1 | 这张已"冲洗好"（换过一次地图后） |
| `dial_<收音机>_<频率>_i` | 数字 | 该台轮播内容的位置，频率的小数点写成下划线，如 `dial_radio_backroom_91_7_i` |
| `radio_freq_<收音机>` | 数字 | 上次停的频率（默认 96.0） |
| `sticker_n` | 数字 | 贴纸机已吐几张 |
| `token_bank` | 数字 | 代币存量（除 E13 道具外的 7 枚） |
| `token_from_<来源>` | 1 | 该来源的代币已发过（`arcade_badge_dust/full/empty`、`arcade_top_beaten`、`photo_set`、`arcade_debug_inner`），防重复给 |
| `arcade_debug_seen` / `arcade_debug_cell` | 1 | E9 调试画面进过 / 格子点过 |
| `gus_mascot_remark` | 1 | 古斯已说过小雾团那句 |

注：`dial_<号码>` 与 `dial_fb`（§14.4、拨号用）和收音机的 `dial_<收音机>_…_i` 前缀相近但不冲突，收音机的键一定含设备名。

