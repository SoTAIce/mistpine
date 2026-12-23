# 第三章第二批：对象属性说明（给程序）

2026-12-23（洛杉矶时间）· 关卡会话。地图在 `src/data/maps/ch3/`，源文件 `src/tools/levels/maps/ch3_*.mjs`（每个对象的 `note` 写了站位和用途）。坐标见同目录 `README.md`。

## ⚠ 先看：不接就会卡死或出错

1. **第 4 段结尾要改成进隧道。** 现在 `enterPump()` 会拿走丹尼尔的卡、设 `flag_ch3_key_door_open` + `flag_ch3_gate_entered`，再出批次结束字卡。第二批要改成：播对白后去 `map_station_tunnel` / `spawn_tunnel_a`，**不拿卡、不设这两个 flag**。出外围时的 `onMapLoad` 分支和 `onFlag(PRY_DOOR_FLAG)` 同样要改。软时钟仍在 `flag_ch3_gate_entered` 时停。
2. **钥匙铁门 `door_pump_key`**（`device_type: card_reader`，代码还没有这个类型）：有 `item_daniel_badge_active` → 用掉卡，执行 `on_use`。**没有卡的存档**（莉迪亚已开门）→ 进隧道时直接设 `flag_ch3_key_door_open` 和 `flag_ch3_gate_entered`。
3. **出口不认 `skip_if_flag`**（`GameScene.updateTriggers` 对 `exit` 跳过了 `triggerPresent`）。隧道外门我加了 blocker `col_tunnel_outer_door`，池厅西门有 `col_pool_west_door`，不改代码也走不过去。
4. **第一、二章踩到水泵房门格 (32,5)** 会弹"现在还不能去那里"（新出口 `requires_flag: flag_ch3_pump_door_open`）。建议和检查点一样：`requires_flag` 是 `flag_ch3_*` 且还没 `flag_ch3_start` 时静默。
5. `core/checkpoints.ts` 的 `MAP_CP` 登记：隧道 `cp_tunnel_1`、档案室 `cp_archive`、池厅 `cp_pool_real`。快照要带红灯的 `state` / `charges`。

## 新对象类型 / 属性

| 类型 | 属性 | 行为 |
|---|---|---|
| `gate` + `variant: red_lamp` | `state: off/on/spent`、`charges`、`section: A/B/C`、`must_include`、`emp{class: large, effect: repair_to, to_state: on, channel_s: 2.0, collapse_mode: kneel_after_cross, invalid_bark}` | 机制 §7。代码里红光点可穿状态叫 `open`，这里按机制写的是 `off/on/spent`，要程序对上 |
| `device` `card_reader` | `requires_item`、`on_use` | 隧道钥匙门、档案室门（`item_hess_badge`） |
| `device` `reel_deck` | `requires_flag_use: flag_ch3_archive_tapes_seen` | 琼【调频】放带 |
| `device` `red_phone` | — | 先听过 `clue_nora_tape`；琼调频 + 雷恩小型干扰 +20 |
| `echo_spot` | `requires_tune`、`once` | `echo_archive_line_zero` |
| `seat_fork`（触发区） | `fork_id`、`pull_to`、`call_x/call_y`、`repeat_every_s: 45`、`pa_call_flag`（只有第一个） | 进区域后雷恩从口令点被拉向 `pull_to` 对象，最多 6 格。**期间附近看守要暂停**（P13） |
| `seat_goal` | `goal_kind: waypoint / chair` | 落点。`seat_goal_tunnel_1/2`、`seat_goal_pool` (24,9) |
| `confront_node` | `confront_id: confront_demo`、`auto: false` | 池厅示范对质，对话末尾打开 |
| `camera_point` | — | `cam_pool_real_talk` (24,7)：谈话和对质时钉镜头 |
| `exposure_lamp` | `state: covered`、`radius: 128` | 本批只是摆着 |
| 地图属性 | 隧道 `dark_entry_limit: {char_theo: 1}`；池厅 `dark_forbid: char_theo`；档案室 `dark_unplayable` | 提示文字见剧情交接 |

`soda`：`pickup_tunnel_soda_1～3`。机制 §7.6 的 `ensure_item item_soda ≥ 2` 要程序做。
叠影 `afterimage_tunnel_1/2`（`path_tunnel_d1/d2`）和看守（`patrol`、`patrol_mode`、`patrol_pause_s`、`facing_seq`）沿用现有属性。`facing_seq` 只写了上下左右（代码不认 `up_right`）。

## 脚本要做的摆放

- 红灯换乘：留守者用 `relocate_member` 到 `spawn_tunnel_b_support` (24,7) / `spawn_tunnel_c_support` (16,7)，两处上方都是红灯站位，左右各 2 格有躲藏点。
- 池厅第 7 段：西奥 `spawn_pool_real_theo` (24,10)，琼 / 菲利克斯 / 玛琳 / 雷恩 `spawn_pool_talk_2～5`；投票 `spawn_pool_vote_1～5`；分队后暗面 `spawn_pool_dark_1～4`。
- `flag_ch3_fenn_met` 一设，西门关上（`col_pool_west_door`、`door_pool_west`）。

## 对象 ID → 剧情对白

地图上的调查点和锁门只放了一句占位 `text`，对白按剧情交接的挂接表接：`inspect_tunnel_whiteboard / pipes / pump_room`、`door_tunnel_boiler_locked`（`door_boiler`）、`door_tunnel_dead_end_locked`（`door_f2`）、`door_tunnel_annex_locked`（`door_annex`）、`inspect_archive_*`、`inspect_pool_basin / chairs / lamp`、`door_pool_west`（`pool_door_locked`）。`pool_red_lamp` 没有单独的调查点（挂在 `lamp_red_gate_pool` 的"查看"上）。

## 第三批才放（碰撞已按它们留好）

阀门四个子对象（`valve_echo_point` (18,16)、`valve_hook` (22,14)、`valve_wheel` (20,15)、`valve_motor` (22,18)）、粉笔安全区、池底叠影和路径、其余对质点、胶片带对象、薄膜对象、暗面壁龛躲藏点、检修门出口。
