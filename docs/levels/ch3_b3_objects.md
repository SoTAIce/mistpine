# 第三章第三批：对象属性说明（给程序）

2026-12-23（洛杉矶时间）· 关卡会话。源文件 `src/tools/levels/maps/`（每个对象的 `note` 写了站位和用途），自检 `node src/tools/levels/check_ch3_b3.mjs`（约 20 s）。剧情 ID 按 `claude/story-ch3-b3-1223-59c8f8` 的挂接表。

## ⚠ 先看：不接就会卡死或出错

1. **从第二批结尾接进第 8 段**：`cp_ch3_batch2_end` 的"到此为止"换掉（`ch3_b2.ts` `onMapLoaded` 里的 `batchEnd()`）。
2. **新增 `flag_ch3_round_1_done`、`flag_ch3_round_2_done`**：`confront_result` 里和 `round_N_first_try / _b / _x` **同一批**设（`flags.json` 登记）。地图的第 2 轮对质点、叠影 `_Na`、检查点都认这两个。不设：第 2 轮面板不弹、没有叠影、面板后不存档。
3. **`safe_zone`（新类型）**：叠影进不来、圈里不判抓。两种写法：对象层圆形（`radius`，像素，`safe_pool_chalk_0/1/2`），触发层矩形（`safe_zone_valve`）。`world.safeZones` 目前只认圆。不做：对质面板一关就可能在圈里被抓，阀门区不安全。
4. **第 1 轮三只叠影在 `flag_ch3_round_2_done` 时撤掉**（回检查点重载也不再生成）。第 2 轮面板弹出时跟随者还拖在东池沿上，正好在 `afterimage_pool_1a` 的路线上。
5. **`flag_ch3_pool_stopped` 一设，全部叠影撤掉**（重载也不生成），`call_zone` 停用。
6. **阀门四步**要能设 `flag_ch3_valve_echo / hook / wheel / motor`，四个齐了设 `flag_ch3_pool_stopped`（`valve_pool` 的 `flags` + `on_done`）。任意顺序，不做前置。
7. **`flag_ch3_ezra_freed` 由程序在休会末尾设**：第 9 段的出口 `exit_pool_to_tunnel`、`cp_ch3_drain`、外围和隧道的过场对象都认它。
8. **`gate_school_darkroom` 带 `ch3_keep: true`**：`flag_ch3_gates_dead` 的全局失效规则要跳过它；`flag_ch3_darkroom_light_on` 时强制按 `open`（章节选择进来的存档可能还是 `broken`）。

## 第 8 段：池厅暗面

| 对象 | 类型 / 属性 | 行为 |
|---|---|---|
| `trg_pool_talk_1` / `_2` | `confront_node`，`confront_id: confront_1 / confront_2`，`auto: true` | 第 1 个在落脚红灯白洞里 (12–13, 21–23)，第 2 个在坡道口圈里 (30–31, 12–14)，绕不过去。8 格内有叠影 `ALERT / CHASE` 时不弹（机制 §3.2） |
| `cp_pool_dark_0 / 1 / 2`、`cp_pool_valve` | `checkpoint` | 0 是落地兜底（第 1 轮之前被抓不回到分队前）。进 `MAP_CP`。回检查点时跟随者要收在**安全区里** |
| `slow_pool_floor` | `slow_zone`（新），`speed_mul: 0.7` | 池底 x16–31, y12–19，队员和叠影都慢。做不做自检都过 |
| `trg_pool_no_reply_zone` | `call_zone`，`radios`（4 条）、`first_at_s 8`、`interval_s 14`、`window_s 4`、`warn_s 3`、`response_strain 20`、`response_chase_s 10`、`exclude: '16,12,25,19'` | `callZoneAllowed` 要加 `map_tower_pool`；`exclude` 是格子矩形（含两端），阀门区里不叫 |
| `trg_pool_valve_area` | `trigger` | 进圈：`ensure_item item_pebble ≥ 3`、`item_soda ≥ 1` |
| `valve_pool` | `device`，`device_type: valve`、`steps: 4`、`flags`、`on_done` | 只显示进度，不能互动（和阀轮同一格） |
| `valve_echo_point` | `tune_spot`（新），`requires_tune: char_june`、`channel_s 2`、`radius_tiles 4`、`on_done` | |
| `valve_hook` | `noise_target`，`once`、`hit_radius_px 14`、`on_hit` | 打中设 flag |
| `valve_wheel` | `door_pry`，`variant: wheel`、`pry_s 2`、`noise_radius 64`、`on_pry` | 站 (20,16) |
| `valve_motor` | `device`，`device_type: pump_motor`、`emp{class: large, effect: power_on, to_state: calm, consent: dlg_ch3_wren_consent_valve, consent_decline: true, ignore_lock: true}`、`on_done` | 站位 ≤ 5 格 |
| `pickup_pebbles_valve` | `pebble_pile` | 现有类型，可反复补 |
| `membrane_pool` | `membrane`，`states: thick,thin,open`，`span`、`symbol_slots` | 停池 → `thin`，休会 → `open` |
| `ribbon_{nora,mark,roy,bella,toby,ada,karl}` | `ribbon`，`ribbon_id`、`npc`、`answer_by`、`states: tied,lifting,released` | 点名时抬起。站在背景里七根铁篦柱上 |
| `trg_pool_roll_call` | `roll_call_node`，`roll_id: roll_pool` | 停池后人就在里面，flag 一设就弹 |
| `spawn_pool_roll_1～4`、`cam_pool_roll` | 出生点 / 镜头 | 雷恩、玛琳、琼、菲利克斯 |
| `hide_pool_{w,e,n,s}_{a,b}` | `hide_spot`，`layer: dark`，各容 2 | 现有类型 |

**叠影节拍**：每只缩在原处很久，再走一趟；三只周期一样，flag 一起设就同步生成，回检查点一起归零。第 1 段一圈 35 s，第 2 段 27.3 s。所以第 2 条"同一批设 flag"很重要；万一错开，自检里也还有 ≥ 4 s 的窗口。

**现实层**：`exposure_lamp_pool` 加了 `states: covered,armed,fired`（美术只出了 covered / fired）；休会后站位 `spawn_pool_return`、`_2～_5`（琼、菲利克斯、雷恩、西奥）。

## 第 9 段（过场）

玩家只走池厅到检修门。`door_pool_service` / `col_pool_service_door` 仍是 `flag_ch3_pool_stopped` 开；出口 `exit_pool_to_tunnel` (44,15–17) 要 `flag_ch3_ezra_freed`，所以没休会走不出去。

| 图 | 对象 | 说明 |
|---|---|---|
| 隧道 | `spawn_ch3_flee{1,2,3}_{theo,june,felix,wren,marlene}`、`cam_ch3_flee1～3` | 三个静止镜头（西 → 东）。`lamp_tunnel_ambient_1～6` 按脚本一盏盏灭；药液用美术的 `fx_ch3_gray_liquid` |
| 隧道 | 看守、两个 `seat_fork`、`cp_tunnel_1～3` | 加了 `skip_if_flag: flag_ch3_ezra_freed`。确认看守这类 `npc` 真的按它隐藏 |
| 外围 | `spawn_drain_exit`（雷恩）、`spawn_ch3_drain_{theo,june,marlene,felix}`、`cam_ch3_drain_out / wire` | 到这里设 `flag_ch3_drain_exit` |
| 外围 | `npc_lydia_chen_wire` (28,19) | 点头、走进黑暗（移走由脚本做） |
| 外围 | `marker_ch3_sheriff_light` (23,21) | 只有 A 线。只是位置记号（`camera_point`，不画图）：巡逻灯没有现成素材，灯光由程序做 |

## 尾声

| 图 | 对象 |
|---|---|
| 格雷家 | `spawn_ch3_porch_{theo,june,felix,wren}`，玛琳背以斯拉用 `spawn_ch3_porch_team` (19,18)，露丝 `spawn_ch3_porch_ruth`；`cam_ch3_porch` |
| 后屋 | 六人站位 `spawn_ch3_backroom_epilogue_1～6`（第一批）、`spawn_ch3_backroom_gus`、`cam_ch3_backroom_epilogue`；椅子 `chair_backroom_host`、`chair_backroom_seat` 改 `state` |
| 学校 | `spawn_ch3_school_otis_start` (30,21) → `..._stop` (23,20)、`cam_ch3_school_end`、`fx_school_darkroom_door_red` (23,19)。奥蒂斯用现有的 `npc_otis_miller`，脚本挪过去；过场里关掉它的 `watcher` |

时间：门廊、后屋、学校镜头都是夜里 / 凌晨，三张图的 `time_of_day` 是白天，要脚本覆盖。
红光点失效：除 `ch3_keep` 外全靠机制 §9.2 的全局规则，地图没有逐个写。

## 剧情挂接里指向地图的目标

`obj_ch3_pool_stop` → `valve_pool`，`obj_ch3_roll_call` → `trg_pool_roll_call`。
