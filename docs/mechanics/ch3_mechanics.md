# 第三章机制规格（ch3_mechanics）

> 机制会话产出，2026-12-23（PST）。依据：`docs/story/chapter3.md`（§1、§3、§7.1、§8、§9，用户已裁决，不重开）、GDD §2、§9–11（#65–71）、`ch2_mechanics.md`、`systems.md`、`controls.md`，以及 2026-12-23 的代码现状（文中写"复用"的都已在 `src/` 里确认存在）。
> 目标：把第三章大纲里的机制需求写成**程序可以直接实现**的规格。数值都是**建议值**，最终进 `src/data/tuning.json`（见 §15.1）。
> **只写文档**：不改代码、数据、地图和 GDD。和大纲冲突、需要别的会话配合的地方收在 §17"发现的矛盾"和 §16"待用户裁决"，需要改 GDD / HANDOVER 的写成"待主会话裁决"。
> 致敬边界：沿用已采纳设定（头痛、雪花、静电竖发、耳鸣；没有流鼻血、没有念力；池子是显影液、窗口是坐进窗口座，不站在池里、不漂浮）；"点名"的声音是原创合成人声，不用原著的任何台词、符号或表现。
> **和关卡会话的分工**：关卡会话在写 `docs/levels/ch3_levels.md`（坐标、地图尺寸、摆放）。本文只定规则、数值、对象类型与属性。**§1 先写完并先推送**，方便它引用；新增 ID 都集中在 §1 和 §14。

**状态**：§1 已完成（首次推送）；其余章节随后补齐。

目录：§1 关卡需要的对象类型和属性 · §2 代码现状 · §3 分层同步 · §4 拖延对质 · §5 点名应答 · §6 软时钟 · §7 红灯换乘 · §8 座位反射 · §9 池厅规则与红光点失效 · §10 第 8 段阀门 · §11 最好有的项目 · §12 现实潜行补丁 · §13 头痛与资源基线 · §14 新增 ID 汇总 · §15 实现清单 · §16 待用户裁决 · §17 发现的矛盾 · §18 验证清单

---

## 1. 关卡需要的对象类型和属性（先给关卡会话）

> 约定：沿用 Tiled 自定义属性（值是字符串，JSON 的值写成字符串，同 ch2 `emp`、`on_interact`）。**数据 ID 用英文 snake_case**。"新"= 代码里目前没有；"扩"= 已有类型加属性；"复用"= 原样使用。坐标、尺寸、摆放全部由关卡定，本文只写规则和**对关卡的数值约束**（§1.3）。

### 1.1 对象类型与属性

| # | 类型（`type`） | 新 / 扩 / 复用 | 属性（加粗 = 必填） | 用在哪 | 一句话规则 |
|---|---|---|---|---|---|
| 1 | `gate` + `variant: red_lamp`（**即大纲的 `lamp_red_gate`**，对象 ID 前缀 `lamp_red_gate_`） | 扩 | **`variant: red_lamp`**；**`state: off`**（初始）；**`charges`**（穿越次数，默认 1；中间那盏填 2）；`sync: shared`（两层同一个物件）；`emp`（见下，必填，大型 +35）；`section`（`A`/`B`/`C`，给提示用） | `map_station_tunnel`（3 盏：`lamp_red_gate_1/2/3`）；`map_tower_pool` 现实层边缘 1 盏（`lamp_red_gate_pool`，第 7 段分队用，免干扰，`state: on`、`charges: 1`） | `off` →（雷恩干扰 +35，读条 2 s）→ `on` → 每过一次全队 `charges −1`，到 0 变 `spent`。状态机见 §7 |
| 2 | `npc` + `watcher: true`（现实层人类看守） | 扩 | 已有 `facing_seq`、`fov_deg`；**新增** `patrol`（`"x,y;x,y;…"`，**格坐标**）、`patrol_pause_s`（每个点停多久，默认 2）、`patrol_mode`（`loop` / `pingpong`，默认 `loop`）、`speed`（px/s，默认 40） | `map_northridge_outskirts` 东侧 2 名；`map_station_tunnel` 现实层各段；`requires_flag: flag_ch3_gate_late` 的那 1 名额外看守 | 现在的 `Watcher` 只会站着转头、被声音引去查看再回家；**不会巡逻**，所以要加 `patrol`（§12.1） |
| 3 | `searchlight`（探照灯） | **新** | **`pivot`**（格坐标）；**`sweep`**（`"起始角,结束角"`，度，0=右、90=下）；**`sweep_period_s`**（单程秒数，默认 6）；`range_tiles`（默认 6）；`half_angle_deg`（默认 14）；`switch_id`（指向一个 `switch` 对象，电闸关掉它）；`emp`（小型 +20，`effect: off`，`duration_s: 20`，可选） | `map_northridge_outskirts`（装卸区 1 盏） | 光束来回摆动，扫到当前角色（不在 `hide_spot`、不在遮挡里）累计 `spot_time` 0.8 s = 被发现。规则见 §12.2。第一章 P5 的"探照灯"其实是暗面里一盏灯泡计时，**不是**摆动光束 |
| 4 | `soft_clock`（软时钟，不可见触发器） | **新** | **`clock_id`**；**`window_s`**（现实秒，默认 180）；**`start_when`**（`flag_xxx` 或 `enter`）；`label`（HUD 文字，如"交接窗口 21:00–21:10"）；`warn_at_s`（`"60,20"`）；`on_late`（超时 effect 数组，JSON 字符串）；`stop_flag`（设了它时钟停止并判"按时"） | `map_northridge_outskirts`（`clock_gate`） | 规则见 §6。超时不失败 |
| 5 | `confront_node`（拖延对质触发区） | **新** | **`confront_id`**（引用 `confrontations.json`）；`auto: true`（玩家进区就自动开）；`requires_flag`；`skip_if_flag`；`after`（结束后的 effect 数组） | `map_tower_pool`：`trg_pool_talk_demo`（第 7 段示范，现实层）、`trg_pool_talk_1`、`trg_pool_talk_2`（第 8 段，暗面起点处，`layer: dark`；西奥不在暗面，所以面板由节点远程打开） | 规则见 §4 |
| 6 | `call_zone`（扩：允许 `map_tower_pool`） | 扩 | 沿用 ch2 全部字段；**新增** `calls[].window_s`（每声叫名的"应答窗口"，默认 4）、`on_response` 里可用 `scripted_chase` 的 `duration_s`（追逐时限，默认 10）；**`phase: before_stop`**（只在 `flag_ch3_pool_stopped` 未设时生效） | `map_tower_pool` 暗面段 1 的 `trg_pool_no_reply_zone` | 停池前广播叫**代号**，答了 = 应答错误（§5.2）。`callZoneAllowed` 目前只认 `map_river_bridge`，要放开这一张图 |
| 7 | `seat_fork`（座位反射岔路触发区） | **新** | **`fork_id`**；**`pull_to`**（目标对象 ID：`seat_goal`）；`requires_flag`（如 `flag_ch3_pa_call_1`）；`repeat_every_s`（口令重复间隔，默认 45，最多 3 次）；`wrong_branch_dead_end: true`（错的一边只是死路，没有敌人） | `map_station_tunnel`：`trg_tunnel_fork_1/2` | 规则见 §8.3 |
| 8 | `seat_goal`（"座位"目标点，不可见或一把椅子） | **新**（可以直接用现有 `chair_*` 对象，加属性） | `goal_kind`（`chair` / `waypoint`）；`pull_dir_hint`（`"left"` 等，只给调试） | 第 1 段 `chair_backroom_seat`（ch2 已有，复用）；`map_station_tunnel` 两个岔路的正确方向落点 `seat_goal_tunnel_1/2`；`map_tower_pool` 窗口座 `seat_goal_pool` | 雷恩被口令拉向的点 |
| 9 | `device` + `device_type: valve`（池底阀门，**容器对象**，不可交互，只显示进度） | 新（device 子类型） | `steps`（4）、`flags`（`"flag_ch3_valve_echo,flag_ch3_valve_hook,flag_ch3_valve_wheel,flag_ch3_valve_motor"`）、`on_done`（effect 数组） | `map_tower_pool` 暗面 `valve_pool` | 四步都完成 → `valve_pool_done` → 停池。规则见 §10 |
| 10 | 阀门的四个子对象（见右） | 复用 / 扩 | ① `valve_echo_point`：`type: tune_spot`（**新**，琼 `ability_tune` 读条 2 s 才显示回声，完成设 `flag_ch3_valve_echo`）；② `valve_hook`：`type: noise_target` + `once: true` + `hit_radius_px: 14` + `on_hit`（设 `flag_ch3_valve_hook`，`noise_radius: 48`）；③ `valve_wheel`：`type: door_pry` + `variant: wheel` + `pry_s: 2` + `noise_radius: 64`（撬完设 `flag_ch3_valve_wheel`）；④ `valve_motor`：`type: device` + `device_type: pump_motor` + `emp`（大型，`effect: power_on` → 实为"让池子别抢着转"，`to_state: calm`，`consent: dlg_ch3_wren_consent_valve`，`ignore_lock: true`，设 `flag_ch3_valve_motor`） | 同上 | 顺序不限，每个只能做一次；四个热点互相 ≤ 6 格，外面一圈**粉笔安全区**（见 §1.3） |
| 11 | `roll_call_node`（点名触发区） | **新** | **`roll_id`**（引用 `roll_call.json`）；`requires_flag: flag_ch3_pool_stopped`；`after`（effect 数组） | `map_tower_pool` 暗面池底：`trg_pool_roll_call` | 规则见 §5.3；面板型，不是自由走动 |
| 12 | `ribbon`（"带子"装饰对象，七条） | **新**（装饰） | **`ribbon_id`**（`ribbon_nora` … `ribbon_karl`）；`npc`（对应七人 ID）；`state`: `tied` / `lifting` / `released` | `map_tower_pool` 暗面 | 点名时按序 `tied → lifting → released`。美术 3 态 |
| 13 | `membrane`（薄膜装饰，倒挂池内壁） | **新**（装饰） | `state`: `thick` / `thin` / `open`；`symbol_slots`（3 个格坐标，序章玩家选的符号画在这里） | `map_tower_pool` 暗面（以斯拉所在处） | `thick` 默认，休会时 `thin` → `open` |
| 14 | `exposure_lamp`（白色曝光灯） | **新**（装饰 + 状态） | `state`: `covered` / `armed` / `fired` | `map_tower_pool` 现实层 + 暗面 | 第 8 段 24:00 `fired`，照在空池上，什么都没发生（脚本，不是机制） |
| 15 | `monster`（叠影，扩属性） | 扩 | 沿用 `requires_flag` / `skip_if_flag`；**约定**：`afterimage_pool_1a`、`_1b`、`_1x`（段 1：基础 2 只 + 选错多 1 只）、`_2a`、`_2b`、`_2x`（段 2 同理）；`_1b` / `_2b` 带 `skip_if_flag: flag_ch3_round_1_first_try`（`_2b` 对应 `_2_first_try`）；`_1x` / `_2x` 带 `requires_flag: flag_ch3_round_N_missed` | `map_tower_pool` 暗面 | 对质结果怎么影响暗面：见 §4.4 |
| 16 | `rest` | 复用 | 同 ch2 | `rest_tunnel_1/2`（现实层，红灯附近）；`rest_pool_real`（可选） | 红灯下 ×1.5（`strain.rest_red_light_mul`） |
| 17 | `device` + `device_type: lock4`（工具箱密码锁） | 新（device 子类型，最好有） | **`code: "1020"`**；`clue_ref: clue_hess_ledger`；`on_open`（effect：`give_item item_hess_badge`、`give_item item_crowbar_marlene`、`set_flag flag_ch3_toolbox_open`） | `map_hardware_store`：`inspect_hess_toolbox` | 规则见 §11.3。**密码不是大纲写的"车祸那天"，见 §17-1** |
| 18 | `play:darkroom`（小冲洗，G 级小互动） | 新（最好有） | 对象 `inspect_darkroom_trays`：`present: "play:darkroom"`、`requires_item: item_daniel_last_roll` | `map_photo_darkroom` | 同 `play:microfilm`；规则见 §11.1 |
| 19 | `fluid_front`（灰色液面，第 9 段，最好有） | 新 | **`path`**（`"x,y;x,y;…"` 格坐标，液面前沿沿路径推进）；**`speed_px_s`**（默认 36）；**`start_trigger`**；`lead_tiles`（起点领先玩家几格，默认 8）；`on_touch`（默认 `rewind`：退回 `cp_ch3_drain`，不判被抓） | `map_station_tunnel` → `map_northridge_outskirts` | 规则见 §11.2。可砍成过场 |
| 20 | 旧图的 `gate`（红光点）加 `ch3_keep: true` / `ch3_dead` | 扩（属性） | 学校暗房红灯 `gate_school_darkroom`：`ch3_keep: true`；其余旧图红光点不写，靠全局规则（§9.2）在 `flag_ch3_gates_dead` 设了之后一律失效 | `map_school`、`map_main_street`、`map_forest_edge`、`map_photo_shop` 等已有红光点 | 红光点失效，只留学校暗房一处 |
| 21 | 地图属性 | 新 | `dark_forbid`（`"char_theo"`，逗号分隔）：这些人不能进这张图的暗面；`dark_entry_limit`（JSON `{"char_theo":1}`）：整张图里最多进几次；`dark_forbid_text`（被拦时的一句话，剧情写） | `map_tower_pool`：`dark_forbid: char_theo`；`map_station_tunnel`：`dark_entry_limit: {"char_theo":1}` | 规则见 §9.1 |

**`emp`（本章新对象通用写法）**：同 ch2 `emp` 属性，字段不变；`gate`/`red_lamp` 的写法：

```json
{ "class": "large", "effect": "repair_to", "to_state": "on", "requires_state": "off",
  "channel_s": 2.0, "consent": null, "ignore_lock": false, "invalid_bark": "灯丝是凉的，点不亮" }
```

### 1.2 地图 ID、出生点、检查点（沿用大纲 §7.2、§8.5，新增的在这里）

| 类别 | ID |
|---|---|
| 新地图 | `map_station_tunnel`（现实 + 暗面）、`map_station_archive`（**仅现实**，`dark_unplayable: true`）、`map_tower_pool`（现实 + 暗面，`dark_forbid: char_theo`） |
| 旧图补充 | `map_northridge_outskirts`（东侧，`spawn_ch3_east_gate` 已有）、`map_school`（只在尾声最后一个镜头用，`gate_school_darkroom` 保持 `open`）、`map_photo_darkroom`（小冲洗）、`map_hardware_store`（工具箱）、`map_gray_house`、`map_backroom`、`map_main_street`（傍晚）、`map_forest_edge`（B 线路障失败，可砍） |
| 出生点（新） | `spawn_ch3_gate_in`（东门进图，复用已有 `spawn_ch3_east_gate`）、`spawn_tunnel_a`、`spawn_archive_in`、`spawn_pool_real_theo`（西奥站位）、`spawn_pool_real_party`（五人入场）、`spawn_pool_dark_1..4`（暗面四人落点，都在 `lamp_red_gate_pool` 红光下）、`spawn_drain_exit` |
| 检查点（新，沿用 §8.5 的名字并补全） | `cp_ch3_gate`（东门，进图时）、`cp_ch3_gate_mid`（卡车装卸区过半，可选）、`cp_tunnel_1/2/3`（每次换乘成功后）、`cp_archive`、`cp_pool_real`（第 7 段开场）、`cp_pool_dark_1`（暗面段 1 起点，对质第 1 轮**之后**设）、`cp_pool_dark_2`（段 2 起点，对质第 2 轮之后设）、`cp_pool_valve`（进入阀门安全区时设，可选）、`cp_ch3_drain`（第 9 段起点） |
| 触发区（新） | `trg_gate_clock`、`trg_tunnel_fork_1/2`、`trg_pool_talk_demo/1/2`、`trg_pool_no_reply_zone`、`trg_pool_valve_area`、`trg_pool_roll_call` |

### 1.3 对关卡的数值约束（本文定规则，关卡定摆放时要满足）

| 项目 | 约束 | 为什么 |
|---|---|---|
| 东门·无失误路线 | 从 `spawn_ch3_east_gate` 到水泵房铁门，**不被发现、不等待的纯走路时间 ≤ 35 s**；加上必要的躲和等，par（熟练玩家）60–80 s | 软时钟窗口 180 s = par 的 2.2–3 倍，新手不会踩线（§6） |
| 东门·看守 | 2 名巡逻看守，路线周期 ≤ 40 s；两人视野不同时覆盖同一条走廊；每条必经走廊有 **≥ 4 s** 的无人窗口 | 玩家看得出规律，不靠反应 |
| 东门·探照灯 | 光束角速度 ≤ 25°/s（`sweep_period_s` ≥ 6 对应 150° 扫幅）；扫过任一格后 ≥ 4 s 才扫回来；沿线至少 3 个 `hide_spot`（木箱） | 光束提前 ≥ 2 s 进入玩家视野；被发现判定仍是 0.8 s 累计 |
| 东门·掩护 | 琼【调频】偷听点、菲利克斯【弹弓】铁桶、玛琳【撬棍】水泵房外门、雷恩【干扰】探照灯各一处，**都不是必须**（每个能力至少有一条不用它的路线）；雷恩关灯是小型 +20 | 大纲 §3 第 4 段：能力是省事，不是门槛 |
| 红灯走廊·段长 | 每段（A/B/C）暗面里的路程 ≤ 30 格；每盏红灯 3 格内有白洞安全区；每段暗面 ≤ 2 只叠影 | 头痛预算 105 + 透支允许，所以暗面路程不能长 |
| 红灯走廊·休息 | `rest_tunnel_1` 在段 A 现实层（红灯 ≤ 8 格）、`rest_tunnel_2` 在段 B 现实层（`lamp_red_gate_2` ≤ 8 格）；两处都**不需要先点亮灯**就能走到 | 兜底：任何时候都能把头痛降下来 |
| 红灯走廊·汽水 | 每段现实层放 1 瓶 `item_soda`（`pickup`，一次性），另有 `ensure_item item_soda ≥ 2`（§7.6） | 兜底 |
| 红灯走廊·岔路 | 两个岔路各有一条**错路**，长度 ≤ 8 格的死路，没有看守、没有叠影；岔路口走到 `seat_goal` 的第一步方向必须能从地图上一眼区分（只是不告诉你哪边对） | 选错不惩罚，只浪费几秒 |
| 池厅·西奥站位 | `spawn_pool_real_theo` 距费恩所在操作廊 ≥ 6 格、≤ 10 格；距窗口座 ≤ 6 格 | 对话距离，西奥不走动 |
| 池厅·暗面段 1 | 池沿到坡道 ≈ 40 格；基础 2 只叠影（`_1a`、`_1b`）巡逻，每条巡逻线之间有 ≥ 3 格的绕行宽度；至少 2 个 `hide_spot` / 白洞 | 约 1.5 分钟 |
| 池厅·暗面段 2 | 坡道到池底 ≈ 30 格；基础 2 只叠影；**阀门区**（四个子对象）整体落在一圈**粉笔安全区**（半径 ≥ 5 格，`safe_zone`）里，叠影进不来、不判被抓 | 四人各出手一次时不会被打断；兜底（§10.4） |
| 池厅·点名区 | 池底中央一圈 ≥ 4 格半径的空地，七条 `ribbon` 围成一圈；点名是面板，不要求走动 | |
| 第 9 段·液面 | 路线总长 ≈ 90–110 格，沿途没有必须停下的机关；液面速度 36 px/s ≈ 玩家步行的 56%，起点领先 8 格 | 玩家原地不动时 128 px ÷ 36 px/s ≈ 3.6 s 才被碰到；一直在走（64 px/s）时间隔只会越拉越大（§11.2） |

---

（以下章节随后补齐。）
