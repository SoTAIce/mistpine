# 第三章机制规格（ch3_mechanics）

> 机制会话产出，2026-12-23（PST）。依据：`docs/story/chapter3.md`（§1、§3、§7.1、§8、§9，用户已裁决，不重开）、GDD §2、§9–11（#65–71）、`ch2_mechanics.md`、`systems.md`、`controls.md`，以及 2026-12-23 的代码现状（文中写"复用"的都已在 `src/` 里确认存在）。
> 目标：把第三章大纲里的机制需求写成**程序可以直接实现**的规格。数值都是**建议值**，最终进 `src/data/tuning.json`（见 §15.1）。
> **只写文档**：不改代码、数据、地图和 GDD。和大纲冲突、需要别的会话配合的地方收在 §17"发现的矛盾"和 §16"待用户裁决"，需要改 GDD / HANDOVER 的写成"待主会话裁决"。
> 致敬边界：沿用已采纳设定（头痛、雪花、静电竖发、耳鸣；没有流鼻血、没有念力；池子是显影液、窗口是坐进窗口座，不站在池里、不漂浮）；"点名"的声音是原创合成人声，不用原著的任何台词、符号或表现。
> **和关卡会话的分工**：关卡会话在写 `docs/levels/ch3_levels.md`（坐标、地图尺寸、摆放）。本文只定规则、数值、对象类型与属性。**§1 先写完并先推送**，方便它引用；新增 ID 都集中在 §1 和 §14。

**状态**：全部章节已完成（§1 先行推送过一次，供关卡会话引用）。**§16 的 7 条已全部裁决（2026-12-23，用户：照推荐）**，发现的矛盾见 §17。

> **裁决落地，和正文冲突时以这里为准**：① 分层同步用方案 A（轮换），不做 A+；② 对质只改叠影数量；③ 点名是真选择、选错不罚；④ 停池前误答轻罚；⑤ 东门时钟随检查点回滚；⑥ 工具箱密码 `1020`；⑦ 做小冲洗、密码锁、序章【屏息】+ 符号牌，**灰色液面（`fluid_front`，§1.1 #19、§11.2、§15.2 #19、单测 23、`tuning.fluid`）不做**，第 9 段是过场。
> 池底第 2 段路程按关卡的 8～10 格（§1.3 原写约 30 格），用三个粉笔圈和池底慢速 ×0.7 补停留时间。粉笔圈 `safe_pool_chalk_*` 算白洞；座位反射从前奏到走完，10 格内的看守和叠影暂停（关卡 §9.2 P13、P14）。

目录：§1 关卡需要的对象类型和属性 · §2 代码现状 · §3 分层同步 · §4 拖延对质 · §5 点名应答 · §6 软时钟 · §7 红灯换乘 · §8 座位反射 · §9 池厅规则与红光点失效 · §10 第 8 段阀门 · §11 最好有的项目 · §12 现实潜行补丁 · §13 头痛与资源基线 · §14 新增 ID 汇总 · §15 实现清单 · §16 裁决 · §17 发现的矛盾 · §18 验证清单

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
| 15 | `monster`（叠影，扩属性） | 扩 | 沿用 `requires_flag`；**约定**：`afterimage_pool_1a`、`_1b`、`_1x`（段 1）、`_2a`、`_2b`、`_2x`（段 2）；`_Na` **不带条件**（必有）；`_Nb` 带 `requires_flag: flag_ch3_round_N_b`；`_Nx` 带 `requires_flag: flag_ch3_round_N_x`（只用正向 `requires_flag`，因为 `skip_if_flag` 对叠影不生效，见 §2） | `map_tower_pool` 暗面 | 对质结果怎么影响暗面：见 §4.4 |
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
| 池厅·节点与口令 | `trg_pool_talk_1/2` 放在白洞安全区里；`trg_tunnel_fork_1/2` 的口令触发点周围 6 格内无看守、无叠影巡逻线；`trg_pool_no_reply_zone` 范围内每个位置到最近白洞 / 躲藏点 ≤ 8 格 | 节点弹面板、口令拉人、应答后追逐，都不能发生在危险位置（§3.2、§8.1、§5.2） |
| 红灯·留守 | 每盏红灯的现实层一侧 3 格内有一个空 `hide_spot`；每段现实层为留守者提供一个支援出生点 `spawn_tunnel_b_support`、`spawn_tunnel_c_support`（离灯 ≤ 4 格） | 留守者自动躲藏；`relocate_member` 的落点（§7.3） |
| 第 9 段·液面 | 路线总长 ≈ 90–110 格，沿途没有必须停下的机关；液面速度 36 px/s ≈ 玩家步行的 56%，起点领先 8 格 | 玩家原地不动时 128 px ÷ 36 px/s ≈ 3.6 s 才被碰到；一直在走（64 px/s）时间隔只会越拉越大（§11.2） |

---

## 2. 代码现状：能复用什么，缺什么

> 2026-12-23 在 `claude/mech-ch3-design-1223-f1a106`（基于 main `cc40988`）里逐项确认。下表"现状"列的文件和函数名都真实存在；"缺口"列是本章要新做的。

| 需求 | 现状（可复用） | 缺口 |
|---|---|---|
| 两层同图、每人有自己的层 | `Member.layer`（`game/member.ts`）；`GameScene.members`、`loadMap`；队员各自留在原层，只有当前角色动 | — |
| 另一层继续跑 | `GameScene.updateMonsters`（约 1090 行）每帧无条件更新叠影，**不看当前角色在哪一层**；对话和菜单暂停全局逻辑 | 当前角色在现实层时，叠影的 `player` 输入仍是 `this.active` 的坐标（`AfterimageBrain.update` 的 `inp.player`，`SCRIPTED_CHASE` 和 `RETREAT` 用它）。**本章方案 A 不会让西奥当 `active`**，所以不触发；红灯换乘里现实层的人当 `active` 时只有巡逻，也无影响。仍建议顺手修（S，§15 #14） |
| 抓人判定 | `updateMonsters` 对**所有暗面成员**判抓（`catch_radius` 12 px、不在安全区、不躲藏），不只是当前角色；`caught()` → `restoreCheckpoint` | — |
| 切人 | `switchBlockReason`：对话 / 瞄准 / 骑车 / 被追禁止；跨层要在 `open` 红光点 8 格内（`canSwitchAcross`，`game/party_rules.ts`）；`Member.switchable` + `grey_text`（`game/ch2/party.ts` `switchBlock`）；`Director.switchBlock` | 无"整图放行跨层切换"的开关；方案 A 不需要 |
| 分队 | `planCross`、`defaultPicks`、`togglePick`、`recallList`（`game/ch2/party.ts`）；层上限 `party.layer_cap` 现实 5 / 暗面 4；effect `force_roster`、`force_active`、`relocate_member`（`core/state.ts` 约 216–222 行） | 按地图禁入某人（`dark_forbid`）、限次（`dark_entry_limit`） |
| 红光点 | `gate` 对象 + `game/ch2/objects.ts`（`gatePeekable`、状态转移 `crossed_done → spent`，第 36 行）；`gate_river_signal` 的读条点亮 + 自动穿越 | `charges`（多次穿越）、`variant: red_lamp`、全局失效态 |
| 不要应答 | `game/ch2/call_zone.ts`（`CallZoneRun`、`parseCallZone`）；`Ch2Live.respond()`（`scenes/ch2_live.ts` 约 157 行） | `callZoneAllowed` 只认 `map_river_bridge`；每声叫名的短窗口；"追逐一小段"收尾 |
| 雷恩 | `game/ch2/strain.ts`（`press`、`startCollapse`、`tick`、`abilityBlock`、`CollapseMode` 含 `kneel_after_cross`）、`game/ch2/emp.ts`（`defaultEmp`、`EmpConfig`，含 `channel_s`、`consent`、`ignore_lock`）；`tuning.strain`、`tuning.emp` | — |
| 座位反射 | `Ch2Live.startFenn` / `wrenWalk` / `held`（`ch2_live.ts` 约 214–290 行）：一次性 3 s 走向 `chair_backroom_seat`，菲利克斯**点按** `interact` 握手；`flag_ch2_wren_held_by_<char>` | 本章要**按住**牵手、口令响起时被"拉向"某个目标、两个岔路当罗盘；要抽成通用的 `seat_pull` |
| 现实层看守 | `game/watcher.ts`：视野扇形 60° / 5 格、累计 0.8 s 发现；`hear()` 被噪声引去查看 10 s 再回家；`rebuildWatchers` | **没有巡逻路线**；**没有摆动探照灯**（第一章 P5 的"探照灯"是暗面里一盏灯泡计时：`GameScene` 约 3263 行 `💡 探照灯`，不是光束）。§12 |
| 线索板 | `GameScene.openClueBoard`（约 2701 行，`ListMenu`）、`clueCards()`、`tryDeduce`、`readyDeductions`；`ListMenu` 支持点按 | "出示"模式：选一张卡立刻判定，不连线（§4） |
| 小互动 Modal | `MicrofilmModal`（`ui/microfilm.ts`）、`DialModal`（`ui/dial.ts`：`dialMove`、`dialKey`、`DIAL_KEYS`）、`ListMenu` | 新 Modal：`ConfrontModal`、`RollCallModal`、`BreathModal`（序章）、`DarkroomModal`（小冲洗）、`LockModal`（四位密码，可复用 `DialModal` 的键盘布局） |
| HUD | `hud.setTop(layerDark, mapName, objective, extra, side)`、`setGateBar`、`toast`、`subtitle`、`card` | 软时钟用 `extra` 字段显示，不用新控件（§6） |
| 触屏 | `ui/touch.ts` 的 `TouchControls`：左摇杆 + 大"互动"键 + 能力 / 手电 / 相机 / 窥视 / 等待 / 骑车 / 对讲机 + 菜单；"互动"可长按（`held` 表） | **本章不新增触屏按钮**：所有新操作都落在"互动"键的点按 / 长按和菜单点选上 |
| 叠影出现条件 | `loadMap`（约 459 行）：带 `requires_flag` 的叠影在 flag 满足时生成；flag 刚设时也会生成（约 301 行） | **`skip_if_flag` 对 `monster` 目前不生效**（`world.ts` 的 `objectPresent` 管对象，叠影在 `loadMap` 里只看 `requires_flag`）。所以本文用**只靠 `requires_flag` 的正向写法**（§4.4），不依赖 `skip_if_flag` |
| 检查点 | `core/checkpoints.ts` `MAP_CP`（新图要登记）、`restoreCheckpoint`（电量保底 40、头痛回快照） | 新图 3 张登记进 `MAP_CP`；快照要含红灯的 `state`/`charges`、`var_ch3_*` |
| 剧本 effect | `set_strain`、`ensure_item`、`ensure_clue`、`force_active`、`force_roster`、`relocate_member`、`scripted_chase`（`core/state.ts`、`game/ch2/init.ts`） | `open_confront`、`start_soft_clock`、`seat_call`、`start_roll_call`、`set_gates_dead`（§15） |

---

## 3. 【分层同步】（风险最大的一项）

### 3.1 问题与结论

大纲 §7.1 写的是"一人在现实、四人在暗面**同时**进行，可以在两边切换，需要两边计时器联动（M）"。代码现状（§2）是：**引擎本来就是"一个当前角色 + 其他人原地等着 + 叠影照常跑"**，没有任何"两边各自有进度"的东西。把它做成真并行，要改切人规则、叠影目标、对话与计时的联动，还要保证切走的那一边不会白白被抓，工作量和风险都在 L，而且手机上要在两边来回点头像、还要在谈话上限时，**和"凡是限时应对至少 2 秒、先低风险处教一次"的教训正面冲突**。

**所以本文给三个方案，推荐方案 A（"轮换"）：最省、能玩、不依赖改引擎核心。**

| | 方案 F：真并行（大纲原意） | **方案 A：轮换（推荐）** | 方案 D：降级（串行） |
|---|---|---|---|
| 玩家感受 | 两边同时有事，自己决定看哪边 | 暗面是实时玩法；每到一个节点，对讲机里西奥开口，画面切到对质面板；谈完回到暗面。**两边的内容互相影响**（谈得好，暗面叠影少） | 先把两轮对质一次谈完，再全程暗面 |
| 切走时另一边 | 继续 | **暂停**（对话式暂停，沿用现有"对话暂停全局逻辑"） | 不存在 |
| 怎么切 | 玩家点头像 | **节点自动触发**（暗面队伍走进 `trg_pool_talk_N`，且附近没有叠影在警觉 / 追击） | 不切 |
| 被抓 | 要分别处理两边 | 只会在暗面被抓，回 `cp_pool_dark_N`；**对质结果保留，不重谈** | 同 A |
| 新代码 | 改切人、叠影目标、两边计时、对质限时：L | `ConfrontModal` + `confront_node` + 2 个 effect + 叠影生成 flag：**M** | 同上，少两个节点：**S～M** |
| 风险 | 高：手机上两边切换、限时谈话、切走时队员被抓 | **低**：没有限时，没有并发 | 最低 |
| 丢掉的 | — | "同时进行"变成"交替进行"，靠对讲机旁白和结果联动撑起"同步"的感觉 | "西奥在拖时间"的节奏感，暗面段连成 3.5 分钟 |

### 3.2 方案 A 的规则

**阵容**
- 第 7 段末分队：`force_roster { dark: [char_june, char_felix, char_wren, char_marlene], stay: [char_theo] }`，通过 `lamp_red_gate_pool`（池厅现实层边缘的红灯，已点亮，`charges: 1`）穿过去。西奥留在现实层 `spawn_pool_real_theo`，**不可走动、不可切换**：`switchable: false`，`grey_text: "西奥在和费恩说话。"`（头像灰）。
- 暗面当前角色 = 穿越时的当前角色，之后玩家可以在四人之间照常 Tab / 点头像切换（暗面内部切换沿用现有规则，没有新限制）。
- 西奥对质时，**费恩站着不动**（NPC 在操作廊上），**不抓西奥、不动手**（大纲：费恩不提高音量、真心相信自己在救人）。所以现实层没有"被抓"这种事。

**节点与流程（状态机 `var_ch3_pool_phase`，存档）**

| 值 | 阶段 | 进入条件 | 做什么 | 离开 |
|---|---|---|---|---|
| 0 | `real_intro` | 进图 | 第 7 段对话（费恩提议） | 对话结束 → 1 |
| 1 | `talk_demo` | `open_confront confront_demo`（对话末尾 effect） | **示范对质**（§4.2），不计时、无后果 | 面板成功 → 2 |
| 2 | `split` | 投票后 | 分队 + 穿越；`cp_pool_real` 在 0 就已设 | 全队到暗面 → 3 |
| 3 | `round_1` | 暗面队伍走进 `trg_pool_talk_1`（落地点旁，在白洞里） | 对讲机"西奥：他开口了，我来拖。" → **第 1 轮对质面板** | 面板结束 → 设 `cp_pool_dark_1` → 4 |
| 4 | `dark_1` | | 暗面段 1：池沿；停池前广播（§5.2） | 走进 `trg_pool_talk_2`（坡道口白洞）→ 5 |
| 5 | `round_2` | | **第 2 轮对质面板** + "你的手"一幕（脚本，不可选） | 结束 → 设 `cp_pool_dark_2` → 6 |
| 6 | `dark_2` | | 下坡道、池底；阀门四步（§10） | 四步齐 → `flag_ch3_pool_stopped` → 7 |
| 7 | `stopped` | | 一切声音停；`call_zone` 停用 | 走进 `trg_pool_roll_call` → 8 |
| 8 | `roll_call` | | 点名面板（§5.3） | 7 个名字答完 → 9 |
| 9 | `adjourn` | | 休会（脚本）；西奥隔着两层答"到"；快门关上；曝光灯照空池 | 演出结束 → 10 |
| 10 | `done` | | 设 `flag_ch3_shutter_closed`、`flag_ch3_ezra_freed`；换场 | |

**节点触发的安全规则（避免"潜行时突然弹面板"）**
1. `trg_pool_talk_1/2` 都放在**白洞安全区里**（关卡约束，§1.3 加一条）。
2. 进入触发区时若 **8 格内有叠影处于 `ALERT` / `CHASE`**，**不弹**，对讲机轻声一句"西奥：……等一下，你们那边在忙。"，等叠影回到 `PATROL` 再弹。
3. 弹出前先 **1.5 s 的预告**：对讲机里西奥的声音渐强 + 屏幕边缘一圈白（沿用 `layer_fx`）；这 1.5 s 不能移动但不是危险时刻（在白洞里）。
4. 面板期间暗面全局暂停，面板结束时玩家落回**原位置、原朝向、原手电状态**；没有时间损失。

**两边"同步"的表现（不新增机制，只是数据）**
- 暗面行进中，对讲机按**暗面行走计时**（`timed_radio`，每 25 s、最多 4 条，**不在叠影警觉 / 追击时播**）放西奥与费恩的对话片段，字幕条显示，不暂停：
  `西奥：……请问，池子关了，小镇会怎样？`／`费恩：……会被浸没。`
  这些是**纯旁白**，玩家不需要回答，也不会因为没看见而错过线索。
- 对质结果实际影响暗面（§4.4），所以玩家能体会到"西奥谈得好，我这边更好走"。

**被抓 / 检查点**
- `cp_pool_dark_1`（对质第 1 轮**之后**）、`cp_pool_dark_2`（第 2 轮之后）。被抓回的是**面板之后**的位置，所以**不会重谈**；对质的 flag 和叠影生成 flag 不回滚（flag 本来就不回滚）。
- 回滚时叠影回到出生点（现有行为）；电量保底 40；雷恩 `strain` 回快照（沿用 ch2 §1.2）。
- 停池之后（阶段 7～9）被抓的可能性为 0：`call_zone` 停用，叠影在停池那一刻**定住并散开**（`harmless` + 渐隐），所以没有检查点要设。

**对讲机提示的用途**（文案由剧情写）
1. 预告：节点前 1.5 s 的"西奥开口了"；
2. 旁白：`timed_radio` 的片段，让玩家知道另一边在发生什么；
3. 琼的一次性教学："用线索板上的卡反驳他。"（示范前）；"广播在叫代号，别答。"（段 1 起点，一次）。

**三种输入**

| | 键盘 | 手柄 | 触屏 |
|---|---|---|---|
| 暗面里的切换 | 现有（Tab / 1–5 / 点头像） | 现有（LB / RB） | 现有（点头像） |
| 触发对质 | 无（自动） | 无 | 无 |
| 对质面板 | ↑↓ 选卡，`E` 选中 → 确认框 `E` / `Esc` | 十字键 / A / B | **点卡 → 点"出示"**，单指，每个按键 ≥ 48 px |

### 3.3 降级方案 D（"串行"）

- 第 7 段末分队后，**先连续打完两轮对质**（面板连着，中间只有费恩的两句话），再让暗面四人从池沿走到池底，**不再切回西奥**。
- 叠影数量由两轮**总失误数** M = m₁ + m₂ 决定：M = 0 → 段 1、段 2 各 1 只（`_1a`、`_2a`）；M = 1～2 → 各 2 只（再设 `flag_ch3_round_N_b`）；M ≥ 3 → 各 3 只（再设 `flag_ch3_round_N_x`）。
- 对讲机里西奥只剩 `timed_radio` 旁白；休会时西奥隔着两层答"到"保留。
- **砍掉后怎么走**：西奥在暗面段全程"在谈话"（旁白），不会有被打断的感觉；段落总时长不变（面板反而更短），不影响后面的任何 flag。
- 切换时机只剩一个（暗面开始前），所以**不再需要** `trg_pool_talk_1/2` 的"叠影警觉不弹"规则。

### 3.4 方案 F（真并行）为什么不推荐

1. 要给 `switchBlockReason` 加"整图放行跨层切换"，同时保证切到西奥时暗面队员不被抓（要么强制进安全区，要么自动躲藏），改动面大；
2. `updateMonsters` 的 `player` 目标要换成"暗面里最近的未躲藏成员"，否则追逐会追现实层的西奥；
3. 对质要限时才有"同时"的压力，而手机单手要在两边来回点头像 + 点出示，一定会撞上"0.3 秒反应"那类返工（ch2 第 5 段）；
4. 测试面倍增：任何一边的任何状态都要和另一边的任何状态组合。

如果用户一定要"能随时切到西奥"，可以在 A 上加一个**可选增强 A+**：暗面当前角色在白洞里、附近无叠影警觉时，V 菜单多一项"叫西奥：补一句"，打开一次**额外的短对质**（只有 1 张该出示的卡、成功给一只叠影的 `retreat`），**不推荐**，见 §16 #1。

---

## 4. 【拖延对质】

### 4.1 界面：复用线索板的 `ListMenu`

- 新 `ConfrontModal`（`ui/confront.ts`），内部用 `ListMenu`，样式沿用 `cls: 'clueboard'`；**不新做列表控件**。
- 布局（上到下）：① 费恩的论点（一至两行，头像 + 文字）；② 西奥的卡片列表（`clueCards()`，**包含推论卡**，不含 `item_` 道具卡）；③ 最后一项固定：**"【再听他说一句】"**（回到论点、无后果，防止玩家以为必须马上选）。
- 选中一张卡 → 弹确认框：**"出示：《卡名》？"** `[出示]` `[换一张]`。两个按钮 ≥ 48 px，单指。键盘 `E` 出示、`Esc` 换一张。
- 卡片 `type` 标签沿用线索板（证词 / 物证 / 推论…）。**不显示内部 ID**（教训：ch2 P-28 检定面板露内部 ID）。
- 面板打开时游戏暂停（和线索板一致）；**没有任何计时**。

### 4.2 数据：`src/data/confrontations.json`（新）

```json
{
  "confront_demo": {
    "mode": "demo",
    "fenn_line": "dlg_ch3_conf_demo_fenn",
    "accept": ["clue_daniel_roll_names", "clue_fade_index"],
    "wrong_generic": "dlg_ch3_conf_demo_wrong",
    "wrong_by_card": {},
    "ok": "dlg_ch3_conf_demo_ok",
    "hint_after_wrong": 2,
    "hint_by": "char_june",
    "counts_misses": false,
    "on_ok": [ { "type": "set_flag", "flag": "flag_ch3_demo_rebuttal_done" } ]
  },
  "confront_1": {
    "mode": "round",
    "fenn_line": "dlg_ch3_conf_1_fenn",
    "accept": ["deduce_stop_not_fix", "clue_stop_not_fix"],
    "wrong_generic": "dlg_ch3_conf_1_wrong",
    "wrong_by_card": { "clue_wed_schedule": "dlg_ch3_conf_1_wrong_schedule" },
    "ok": "dlg_ch3_conf_1_ok",
    "hint_after_wrong": 2,
    "hint_by": "char_june",
    "counts_misses": true,
    "miss_var": "var_ch3_round_1_misses",
    "on_ok": [ { "type": "confront_result", "round": 1 } ]
  },
  "confront_2": {
    "mode": "round",
    "accept": ["deduce_seven_are_shutter_cable", "clue_trial_record_open"],
    "miss_var": "var_ch3_round_2_misses",
    "on_ok": [ { "type": "confront_result", "round": 2 } ]
  }
}
```
（`confront_2` 其余字段同 `confront_1`，对白 ID 换成 `_2_`。）

**判定规则**
1. 出示的卡 ∈ `accept`（任一张）= **成功**；否则 = **失败一次**。
2. `accept` 里有两张是为了不卡关：线索卡和推论卡都能用（大纲第 1 轮 `deduce_stop_not_fix` / `clue_stop_not_fix`，第 2 轮 `deduce_seven_are_shutter_cable` / `clue_trial_record_open`）。
3. 失败：播 `wrong_by_card[卡]`（有特写的错误卡）或 `wrong_generic`；费恩多说一句（对话由剧情写）。**回到列表，西奥再选**，次数不限。
4. **失败 ≥ `hint_after_wrong`（2）次**：`hint_by`（琼）经对讲机轻声提示一句（"西奥，丹尼尔最后写的那张。"），同时**正确的卡在列表里加一圈高亮**（`hint_glow`）。之后再选错也**不再增加失误数**（失误数封顶 2）。
5. 保底：面板打开时若玩家一张 `accept` 的卡都没有（跳过过必做项的存档不会发生，但脏存档可能）→ 自动 `ensure_clue accept[0]` + toast"线索板上多了一张卡"（沿用 `ch2_ensure`）。
6. 示范（`confront_demo`）：不记失误数、不影响后面任何东西，**不计时**，错 2 次后同样提示；成功后设 `flag_ch3_demo_rebuttal_done` 并继续第 7 段对话。

**状态机**：`closed → fenn_speaks（论点）→ choosing →（出示错 → fenn_replies → choosing）* → 出示对 → ok_lines → closed`。`choosing` 里 `misses` 累加到 `miss_cap`（2）；`misses ≥ hint_after_wrong` 进入 `hinted`（高亮 + 琼提示）。存档只存 `var_ch3_round_N_misses` 和 `flag_ch3_round_N_*`；**面板中途读档 = 回到 `fenn_speaks`**（面板不是长流程，不存中间态）。**失败处理 / 检查点**：对质本身不会失败、没有检查点；暗面检查点在面板之后设（§3.2）。

### 4.3 为什么这是"先低风险处教一次"

1. 第 7 段示范：西奥身边有四个队友、没有叠影、没有计时、失败无后果；
2. 第 8 段第 1 轮：面板打开时暗面暂停，且结果只是"叠影多 / 少一只"，玩家有 `hint_glow` 兜底；
3. 第 8 段第 2 轮：同样结构，只是内容换了线索。
**没有任何一步要求玩家在 2 秒内反应。**

### 4.4 选对 / 选错对暗面的具体影响（给数值）

**以对质的"失误数" m（0、1、2，封顶 2）决定下一段暗面叠影的数量。** 全部用**只靠 `requires_flag` 的正向写法**生成（§2 的 `skip_if_flag` 缺口）：

| 对质结果 | 失误数 m | 设置的 flag | 下一段叠影（段 1 为 `_1a/_1b/_1x`，段 2 为 `_2a/_2b/_2x`） | 备注 |
|---|---|---|---|---|
| 一次选对 | 0 | `flag_ch3_round_N_first_try` | **1 只**（`_Na`） | 西奥一次说中，费恩的人手被拖在谈话里 |
| 错 1 次后选对 | 1 | `flag_ch3_round_N_b` | **2 只**（`_Na` + `_Nb`） | 基线难度 |
| 错 ≥ 2 次 | 2 | `flag_ch3_round_N_b` + `flag_ch3_round_N_x` | **3 只**（`_Na` + `_Nb` + `_Nx`） | 大纲："选错叠影多一只"；仍可过 |

- `_Nb` 带 `requires_flag: flag_ch3_round_N_b`，`_Nx` 带 `requires_flag: flag_ch3_round_N_x`；`_Na` 不带条件（必有）。flag 在面板结果那一刻设置，**叠影当场生成**（`loadMap` 约 301 行已有"flag 刚设时生成"的路径）。
- **叠影速度不变**。"暗面时间"的表现只做一件事：**数量**。（流速 5 倍的设定落在叙事和对讲机旁白里，不是一个要玩家管的数字。）
- 关卡必须保证 **m = 2 的版本（3 只）也能不被抓地走过去**：段 1、段 2 各有 ≥ 2 个 `hide_spot` / 白洞，3 只巡逻线不会同时堵死同一条路（§1.3）；现有 `assist` 规则（被抓 3 次后叠影速度 ×0.8、声波 ×0.75，`tuning.catch.assist_*`）继续生效，也是兜底。
- 方案 D 的列：两轮总失误 M = m₁ + m₂ → M = 0：段 1、2 各 1 只；M = 1～2：各 2 只；M ≥ 3：各 3 只。（A 的逐段规则更贴大纲，D 只是简化。）

### 4.5 第 2 轮之后的"你的手"一幕（脚本，不是机制）

费恩给西奥个人的一条路（"你的手，我现在就能洗好"）→ 西奥对讲机问"……你们说。" → 暗面队"不。" → 西奥"不用。"。**纯演出**，对讲机三句 + 一句，不需要玩家选。设 `flag_ch3_theo_hand_refused`。

---

## 5. 【点名应答】

### 5.1 停池前后规则相反：玩家怎么分得清

| | **停池前**（`flag_ch3_pool_stopped` 未设） | **停池后** |
|---|---|---|
| 被叫的是 | **代号**（"鹪鹩""候选""窗口"…，文案剧情定）；机器的循环广播 | **本名**（七个人的全名），来自带子里的人声 |
| 玩家该做什么 | **什么都不做**：叫名窗口里不要对话、不要 `E`、不要用对讲机回话 | **答**：在点名面板里选谁替谁答 |
| 答了 / 答错了 | 叠影转头对焦 1 s、最近一只追 ≤ 10 s、雷恩 +20 头痛（若在区内）；不死 | 选错人：带子抖一下，"……不是你。"，重选；**无惩罚** |
| 不答 | 正确 | 面板一直等；不会因为不答而失败 |
| 声音 | 电话音质（`audio`：窄带 + 轻微失真）、红灯闪 | 干净的合成人声、红灯灭、带子发暖白光 |
| HUD 图标 | 右上 **🚫 嘴**（`ui_no_reply_icon`，红）；每声叫名前 3 s 变亮 | 右上 **✋ 手**（`ui_reply_hand_icon`，白）；面板标题"点名" |
| 琼的一句话 | 段 1 起点一次："广播在叫代号，别答。" | 停池后第一声一次："现在……可以答了。" |

**一个保险**：停池那一刻（`valve_pool_done`）有一次**全场静音 + 红灯灭 + 图标由🚫换成✋ + 琼那句话**，且之后的第一个名字永远是"诺拉 → 雷恩"，面板上雷恩头像带高亮（"这一个该她答"）。玩家在停池后的第 1 个名字就学会规则。

### 5.2 停池前：`call_zone`（`trg_pool_no_reply_zone`）

沿用 ch2 `call_zone`（`parseCallZone` / `CallZoneRun`），改动：

| 项目 | 规则 |
|---|---|
| 位置 | `map_tower_pool` 暗面，覆盖段 1 和段 2（到阀门区外沿）；**阀门区的粉笔安全区内不生效**（广播"听不清"），所以修阀门时按 `E`、读条、对白都不算应答 |
| 叫名 | 循环：从 `enter` 起 **8 s** 第一声，之后每 **14 s** 一声，名单循环（4 个代号）。每声有 **4 s 应答窗口**（`calls[].window_s`） |
| 预警 | 每声前 **3 s**：图标变亮 + 广播的"滋——"前奏（`audio`）；第一声前琼耳语一次。**从预警到窗口开始 ≥ 3 s** |
| 算应答 | **窗口内**（不是整个区）：对话、`E`、对讲机回话 / 指令。**不算**：移动 / 奔跑、手电、能力、窥视、喝汽水、拍照 |
| 应答后果 | 叠影对焦 1 s（`call.response_focus_s`）；最近一只 `scripted_chase` ≤ **10 s**（速度取 `scripted_chase.retry_speed` 64），到时回 `PATROL`；雷恩（在区内）头痛 **+20**（`call.pool_response_strain`）；`var_ch3_pool_responses += 1`。**不额外判被抓**，追逐里被追上才走检查点 |
| 不应答 | 无事发生 |
| 停用 | `flag_ch3_pool_stopped` 一设，`CallZoneRun.over = 'finished'`，图标换手 |

**为什么不会让人"手滑"**：窗口只有 4 s，平时在潜行里 `E` 本来就很少按；而且预警 ≥ 3 s；而且后果只是一小段追逐。**验证**：脚本在窗口里按一次 `E`，断言：对焦 + 追逐开始、强度 +20、10 s 后回巡逻（§18）。

### 5.3 停池后：点名面板（`RollCallModal`）

- 数据 `src/data/roll_call.json`（新）。七项固定顺序：

| # | 名字（`npc_*`） | 职务 | 谁答才对（`answer_by`） | 面板上的关联线索（名牌小字） | 答完的带子 |
|---|---|---|---|---|---|
| 1 | 诺拉·温特斯 `npc_nora_winters` | 声学工程师 | **雷恩**（`char_wren`） | `clue_nora_tape` | `ribbon_nora` |
| 2 | 马克·赫斯 `npc_mark_hess` | 电工（外包） | **玛琳**（`char_marlene`） | `clue_hess_ledger` | `ribbon_mark` |
| 3 | 洛伊·塔克 `npc_roy_tucker` | 化学员 | **琼**（`char_june`） | `clue_transfer_forms` | `ribbon_roy` |
| 4 | 贝拉·罗森 `npc_bella_rosen` | 档案员 | **琼** | `clue_transfer_forms` | `ribbon_bella` |
| 5 | 托比·克莱 `npc_toby_clay` | 司机 | **琼** | `clue_transfer_forms` | `ribbon_toby` |
| 6 | 艾达·梅森 `npc_ada_mason` | 护士 | **琼** | `clue_transfer_forms` | `ribbon_ada` |
| 7 | 卡尔·沃什 `npc_karl_walsh` | 保安 | **琼**；答完后接**菲利克斯的笑话**（脚本收尾，他不在选项里） | `clue_daniel_roll_names` | `ribbon_karl` |

- **规则（给玩家的一句话）**："谁手里有这个人的线索，谁替他答。"名牌小字显示关联线索卡名，选项是四张暗面队员头像。
- **流程（每个名字约 12 s，七个约 85 s）**：
  1. 名牌淡入 + 带子微亮 + 人声问一句（`ask` 对白）；
  2. 底部四个头像（雷恩 / 玛琳 / 琼 / 菲利克斯），**点头像 = 作答**，不需要二次确认（选错没有代价）；
  3. 选对 → 作答台词（`answer` 对白）→ 带子 `tied → lifting → released`（2 s 动画）→ 下一个；
  4. 选错 → 带子抖一下，一句"……不是你。"，重选；**失误数记在该名字上**（`roll_miss_<n>`）；
  5. 同一名字**错 2 次**：正确头像加高亮（`hint_glow`），琼耳语一句；之后选对照样放手，但这一项**不计入完成度**。
- **完成度**：`var_ch3_roll_answered` = 失误 ≤ 1 次就答对的名字数（0–7）。7 = `flag_ch3_roll_complete`。**漏的也会松开**（大纲：留一句没答完的话），只是文字差异。面板**不会因没答完而卡住**：七个名字全部过完就结束。
- 第 1 个名字永远是"诺拉 → 雷恩"，且雷恩头像带高亮（教学），所以**第一个答案不用猜**。
- 菲利克斯的笑话在第 7 个名字之后，纯脚本；`flag_ch3_felix_joke` 只用于尾声对白条件，可砍。
- 输入：键盘 ←→ 选头像、`E` 作答；手柄 十字键 / A；触屏**直接点头像**（单指，头像 ≥ 48 px）。**没有限时**。

### 5.4 状态机（点名）

`idle → asking(n) → choosing(n) → answered(n) → lifting(n) → asking(n+1) … → done`；`choosing` 里 `misses(n)` 累加，≥ 2 时 `hint(n)`。存档只存 `var_ch3_roll_answered` 和 `var_ch3_roll_index`（中途读档回到该名字的 `asking`）。

---

## 6. 【软时钟】东门 10 分钟

| 项目 | 规则 |
|---|---|
| 对象 | `soft_clock`（§1.1 #4）：`clock_gate`，`window_s: 180`，`start_when: flag_ch3_gate_open_card`（莉迪亚刷卡之后），`warn_at_s: "60,20"` |
| 现实时长 | **180 s**（游戏内 10 分钟 = 现实 3 分钟，1 游戏分钟 = 18 现实秒）。关卡 par 60–80 s（§1.3），窗口是 par 的 2.2–3 倍 |
| 计时器 | **只在游戏运行时走**：对话、菜单、过场、`ListMenu`、小互动都暂停；`var_ch3_gate_seconds_left`（整数秒）每秒写一次，进存档 |
| HUD | 复用 `hud.setTop(..., extra, ...)` 的 `extra`：顶部一行 `🕘 21:03 / 21:10`（游戏内时间 = 21:00 + 已用 ÷ 18 s）；最后 30 s 变琥珀色；**超时后继续显示 `21:10 已超时 +0:42`（红）**，让玩家知道是"迟了多少"而不是"失败" |
| 提示 | 剩 60 s：对讲机琼"……还剩一分钟。"；剩 20 s：toast"莉迪亚在看表。"；到 0：toast"窗口关了。"。**提示到后果的间隔 ≥ 20 s**，且后果本身不致命 |
| 检查点 | 被看守发现 → 回 `cp_ch3_gate`（或 `cp_ch3_gate_mid`）；**时钟回到检查点快照值**（和电量、头痛一样回滚）。所以反复失败会越来越紧，但**只会变成"迟到"，不会卡关**；被抓 3 次后窗口 +30 s（`soft_clock.assist_after: 3`，沿用 `catch.assist_after` 的思路） |
| 按时 | `flag_ch3_gate_entered` 时剩余 > 0：设 `flag_ch3_gate_on_time` |
| 超时（`on_late`） | 到 0 那一刻（只触发一次）：设 `flag_ch3_gate_late`；莉迪亚被另一名看守叫走（`skip_if_flag` 隐藏 NPC `npc_lydia_gate`，台词级）；**第 5 段多 1 名看守**（`requires_flag: flag_ch3_gate_late`）；**第一次口令广播提前**（`seat_fork` 的 `requires_flag` 改为进段即响，剧情决定是否台词化）。**不失败、不回滚** |
| 之后 | `stop_flag: flag_ch3_gate_entered`：进水泵房铁门那一刻时钟停止并结算，HUD 清掉 |
| 三种输入 | 无输入；纯 HUD。触屏顶部字号 ≥ 14 px（`hud` 现有 `extra` 的字号，程序自检） |

**状态机**：`idle →（`start_when` 满足）running →（`stop_flag` 在 0 前）stopped_on_time` 或 `running →（到 0）late_running（继续显示迟了多少）→（`stop_flag`）stopped_late`。**失败处理**：没有失败态；被看守发现只回检查点，时钟回滚。

**检验**：脚本从 `spawn_ch3_east_gate` 出发，按 par 路线走完，断言 `gate_on_time`；原地不动 181 s，断言 `gate_late` 恰好触发一次、没有结算失败；被抓回 `cp_ch3_gate` 后时钟等于快照值。

---

## 7. 【红灯换乘】`lamp_red_gate`

### 7.1 对象与状态机

对象：`gate` + `variant: red_lamp`（§1.1 #1）。两层同一个物件（`sync: shared`）。

| 状态 | 现实层美术 | 暗面层美术 | 可穿越 | 可窥视起点 |
|---|---|---|---|---|
| `off`（初始） | 暗掉的红灯 | 一团不动的暗红雾 | 否 | 否 |
| `powering`（显示过渡，不是数据状态） | 点亮 | 红雾忽明忽暗（`flicker`，不发引诱脉冲） | — | — |
| `on` | 稳定红光 | 红雾变亮，半径 24 px 安全区 | **是** | 是 |
| `spent`（`charges` 用完 3 s 后） | 复用 `broken` 图 | 复用 `broken` 图 | 否 | 否（`gatePeekable` 已排除 `spent`） |

- 转移：`off` —[雷恩干扰成功]→ `on`；`on` —[全队过完，`charges -= 1`]→ 若 `charges == 0` 则 3 s 后 `spent`，否则保持 `on`。
- `charges`：`lamp_red_gate_1` = 1，`lamp_red_gate_2` = **2**，`lamp_red_gate_3` = 1。**共 4 次穿越（现实→暗面→现实→暗面→现实），但只点亮 3 盏灯**，这就是大纲写的"头痛总预算 +105"（3 × 35）。
- 路线：段 A 现实 → [灯 1] → 暗面（走到灯 2）→ [灯 2] → 段 B 现实 → [灯 2，第二次] → 暗面（走到灯 3）→ [灯 3] → 段 C 现实。

### 7.2 点亮（复用 `emp`）

- `emp.class: large`、`effect: repair_to`、`to_state: on`、`requires_state: off`、**`channel_s: 2.0`**、`consent: null`（不弹"可以吗？"，三盏灯重复三次，会拖节奏；"可以吗？"只留给阀门，§10）、`collapse_mode: kneel_after_cross`、`ignore_lock: false`。
- 头痛 +35，西奥标记在该灯上 −10（标记 30 s 内有效）。预览指针（`hud_electroscope`）照常显示。
- 点亮后**自动穿越**（沿用 `gate_river_signal` 的做法）：全队 `cross_time` 1.5 s 过灯，不判被抓；若此时头痛 ≥ 100，雷恩**过灯后跪下 4 s**（`kneel_after_cross`），之后头痛设 70、`ability_lock` 10 s。**不会在暗面里喊出 96 px 声波**，所以点亮不会引来叠影。

### 7.3 分队与"留 1 人"

- 现实 → 暗面时，沿用 ch2 §3.2 的分队面板；本章在 `lamp_red_gate_1/3`、`lamp_red_gate_2` 的两次入暗面处 `force_roster`：**默认留守菲利克斯**（弹弓适合在现实层引开看守）。
- **西奥入暗面一次**：`map_station_tunnel` 的 `dark_entry_limit: {"char_theo": 1}`。面板里西奥是普通可勾选项；他第一次进暗面后，`var_ch3_theo_dark_entries = 1`，**之后面板里西奥灰掉**（`dark_forbid_text`："他的手已经灰到手腕了。"，台词由剧情写）。西奥进暗面时留守**固定菲利克斯**（面板锁定），不进时玩家可以改选。
- 暗面队伍 ≤ 4：5 人在现实时，必有 1 人留守。留守的人**自动躲进灯旁 3 格内的 `hide_spot`**（沿用跟随者自动躲藏，§1.3 要求关卡每盏灯旁 3 格内有躲藏点），现实层看守看不到躲着的人。
- **留守的人怎么到下一段**：段 A 的留守者在段 B 看不到（中间有铁闸）。规则：暗面队伍从灯 2 出现在段 B 现实层 **3 s 后**，留守者通过 `relocate_member`（同图，`spawn_tunnel_b_support`）出现在段 B 的支援出生点，`mode: wait`，对讲机"X：我跟上了。"（沿用 `support_spawn` 的台词；要确认 `relocate_member` 同图可用，§15 #6）。段 C 同理。
- 灯 2 第二次入暗面：段 B 现实层此时有全部 5 人，玩家用分队面板重新选（默认还是菲利克斯）。

### 7.4 头痛预算（给数值，规划出来的）

起点：进入 `map_station_tunnel` 时 `set_strain at_most 30`（保证起点确定，不受第 4 段雷恩关探照灯的影响，沿用 ch2 §7"脚本头痛基线"）。

| 方案 | 点灯顺序（头痛） | 结果 |
|---|---|---|
| **稳妥** | 灯 1（现实，30→65，西奥标记 55）→ `rest_tunnel_1` 休息到 0 → 暗面走到灯 2 → 灯 2（暗面，0→35）→ 段 B `rest_tunnel_2` → 灯 2 再入暗面 → 灯 3（暗面，0→35） | 全程 ≤ 70，不透支；休息约 2 × 5 s |
| 省时 | 灯 1（30→65）→ 汽水 −30（35）→ 灯 2（70）→ 汽水（40）→ 灯 3（75） | 用 2 瓶汽水，不透支 |
| 贪心 | 不休息不喝水：灯 1（65）→ 灯 2（100，**透支**，过灯后跪 4 s）→ 灯 3（70+35，再透支，跪 4 s） | **能过**：效果先生效、过灯后才跪，代价只是 8 s 和 `var_ch2_wren_collapses += 2` |

- 自然恢复（现实 −1.5 / s、暗面 −0.5 / s，3 s 延迟）和红灯下休息 ×1.5（`strain.rest_red_light_mul`）照常。
- **无法卡死**的三道保险：① 透支不是失败，`kneel_after_cross` 保证效果生效；② 两处休息 + 每段一瓶汽水 + `ensure_item item_soda ≥ 2`（进每段检查点时）；③ `ability_lock` 只有 10 s，且灯旁有白洞安全区，等待是安全的。

### 7.5 暗面叠影和现实看守怎么"互相掩护"

- 现实看守听不到暗面，叠影听不到现实（沿用）。真正的"掩护"是：**留守的菲利克斯在现实层弹弓引开看守**（`item_pebble`，已有射程 8 格、`noise_target` 机制），让暗面队伍出灯时现实层这一侧没人。
- **可选增强 `echo_link`**（最好有，可砍）：暗面里弄响的 `noise_target`（`sync: dark_to_real`）在现实同位置让 `Watcher.hear()` 响应。砍掉后怎么走：看守只被现实层的石子引开，不影响通关。

### 7.6 失败处理与检查点

| 情况 | 回到哪 | 备注 |
|---|---|---|
| 现实层被看守发现 | 最近的 `cp_tunnel_N`（每次换乘成功后设） | 灯的状态在快照里 |
| 暗面被叠影抓 | 本段暗面入口的 `cp_tunnel_N`；电量保底 40；头痛回快照 | |
| 点亮读条被打断（被抓、`cancel`） | 只取消，不加头痛、不进冷却（沿用 ch2 §1.1） | |
| 头痛爆表 | **不失败**：过灯后跪 4 s | §7.2 |
| 进段汽水不够 | `ensure_item item_soda ≥ 2` | 兜底 |

### 7.7 提示（`obj_ch3_tunnel`，3 级，文案由剧情写）

1. "红灯是门。暗掉的灯，要有人把它点亮。" 2. "让雷恩对暗着的红灯按 R（会头痛，注意指针；休息点在……）。" 3. 具体顺序：先在休息点把头痛降下来，再点灯；过灯前用分队面板留一个人守着。灯旁 `bark`：`lamp_red_gate` 在 `off` 且雷恩在 8 格内时触发一次"灯丝是凉的"。

### 7.8 三种输入

| | 键盘 | 手柄 | 触屏 |
|---|---|---|---|
| 点亮 | 雷恩按 `R` 瞄准 → `R` / `E` 确认（读条 2 s） | X → X / A | 能力键 → 点能力键或互动键确认 |
| 穿越 | 灯 1.5 格内 `E` | A | 互动键 |
| 分队面板 | ↑↓ / `E` / `Esc` | 十字键 / A / B | 点头像勾选、点"确定"（单指，≥ 48 px） |
| 休息 | 按住 `E` 0.5 s | 按住 A | 按住互动键 |

---

## 8. 【座位反射】

### 8.1 通用机制：`seat_pull`（抽象 ch2 的一次性握手）

| 项目 | 规则 |
|---|---|
| 触发 | effect `seat_call { target: <seat_goal id>, mode: practice | compass | scripted }`；口令响起前有 **2.0 s 前奏**（广播"滋——" / 费恩吸气 / 菲利克斯放磁带的按键声）+ 雷恩一句"……它在拉我。"（气泡，非必须） |
| 被拉 | 雷恩进入 `pulled`：以 **40 px/s**（`seat.pull_speed`，低于步行 64）朝 `seat_goal` 自己走。队友照常跟随（`follow`）。`pulled` 期间她**不能被玩家操控**（如果她是当前角色，输入被忽略但可以**切走**） |
| 牵手 | 任一队友在她 **2 格**内（`seat.hold_range_tiles`）**按住 `interact`**，累计 **0.8 s**（`seat.hold_s`；练习第一次 1.2 s）→ 她停下。头顶进度圈（沿用撬 / 修理的进度圈）。**松手进度归零** |
| 走到 | 到 `seat_goal`（或 `seat.max_pull_tiles`，罗盘模式 6 格）→ 她停下，`pulled` 结束。**没人牵手也不会失败**（见各模式） |
| 谁能牵 | 任意非雷恩队员。当前角色是雷恩时，先切到别人（切人冷却 1 s） |
| 不可操作期间的危险 | **不存在**：口令只在安全位置响（§8.2～8.4 的每个触发点都在白洞 / 无看守区 / 无叠影处，关卡约束 §1.3） |
| 单手 | 只用"互动"键的**长按**，一个手指 |
| 提示的用途 | 前奏 2 s 的"滋——"和雷恩的"它在拉我"让玩家知道要找人牵手；头顶圈告诉玩家"按住" |

**状态机**：`idle → pre_cue（2 s）→ pulled →（按住 hold_s）held ｜（走到目标 / 走满 max_pull_tiles）arrived → idle`。**失败处理与检查点**：没有失败态；口令只在安全位置响（§1.3），不会被抓；不设新检查点，沿用所在段的 `cp_*`；口令中途读档回到 `pre_cue` 之前（读档点本来就在口令前）。

### 8.2 第 1 段：练习（`mode: practice`）

1. 菲利克斯放磁带，口令响起；雷恩站起来朝空椅子 `chair_backroom_seat`（ch2 已有）走。
2. 玩家控制**西奥或菲利克斯**（谁离得近），**按住互动键牵手**。第一次需要 1.2 s（脚本让她"挣"一下，演出），松手 / 不够长则她继续走。
3. 她走到椅子（约 6 s，`seat.practice_walk_s`）没被拦下 → 坐下，菲利克斯"再来一次"，**最多 3 次**；第 3 次自动成功（辅助）。**不论怎样都设 `flag_ch3_seat_practice_done`**，只改对白（`var_ch3_seat_tries`）。
4. 第二次起需要 0.8 s。成功后雷恩那句"……如果这句话每次都要有人拉我……"。

### 8.3 第 5 段：罗盘（`mode: compass`，`seat_fork`）

| 项目 | 规则 |
|---|---|
| 岔路 | `trg_tunnel_fork_1/2`：玩家带着雷恩走进岔路口触发区（`flag_ch3_pa_call_1` / 后续由本区发出口令）→ 广播口令（前奏 2 s）。**口令只在雷恩和至少一名队友在同一层时响** |
| 被拉的方向 | 雷恩朝 `seat_fork.pull_to`（正确分支的落点 `seat_goal_tunnel_N`）走，最多 **6 格**（`max_pull_tiles`） |
| 玩家的两个选择 | ① **不牵手**：她走完 6 格，玩家**跟着她走**，就知道正确方向；② **牵手**：她停下，口令在 `repeat_every_s`（45 s）后再响一次（最多 3 次）。"请让它拉，但请拉住我的手"——菲利克斯**跟在她身边**（`follow`，2 格内）即可防止她"被拉走太远"：规则上她只会走 6 格 |
| 错误分支 | 死路 ≤ 8 格，没有敌人（§1.3）。走错只浪费几秒，**不失败**，自己退回岔口即可 |
| 兜底 | 若 3 次口令后玩家仍没找到路：雷恩在对讲机里说出方向（`flag_ch3_wren_used_reflex_compass` 照设） |
| 有底板 | `flag_has_daniel_plates`：地图（M 键）上第 1 个岔口的方向已画出，罗盘只做确认 |
| 设置 | 第一次口令 `flag_ch3_pa_call_1`；用了罗盘 `flag_ch3_wren_used_reflex_compass` |

### 8.4 第 6 段、第 7 段、第 8 段

- **第 6 段 第二次口令**（`mode: scripted`）：`flag_ch3_pa_call_2`。她**不被拉**，原地答"……请再说一遍。"，纯脚本，无输入。
- **第 7 段 西奥握手**（`mode: scripted`，**玩家可参与**）：费恩当面说口令，雷恩站起来朝费恩（`seat_goal_pool` 窗口座）走；玩家控制西奥，**按住互动键**牵手 0.8 s（西奥紧挨着她，进度圈）。**成功**：设 `flag_ch3_theo_held_wren`，台词"请放开……我要自己说。"→ 她自己停下说"不可以"。**不牵**：她自己在 4 s（脚本）后停下，台词少一句。**两者殊途同归**，雷恩的"不可以"永远会说，所以不卡关。
- **第 8 段 休会后费恩念口令**：纯脚本，没有人站起来，无输入。

### 8.5 三种输入

| | 键盘 | 手柄 | 触屏 |
|---|---|---|---|
| 牵手（按住） | 按住 `E` | 按住 A | **按住互动键**（单指） |
| 切到能牵手的人 | 数字键 / Tab | LB / RB | 点头像 |
| 提示图标 | 头顶"按住 E 牵手"（触屏显示"按住"手势图标，`touchPrompt` 已有按键→文字转换） | 同 | 同 |

---

## 9. 池厅规则与红光点失效

### 9.1 西奥暗面禁入（`dark_forbid`）、限次（`dark_entry_limit`）

| 项目 | 规则 |
|---|---|
| 属性 | 地图属性 `dark_forbid: "char_theo"`（`map_tower_pool`）；`dark_entry_limit: {"char_theo": 1}`（`map_station_tunnel`）；`dark_forbid_text`（被拦时那一句，剧情写） |
| 分队面板（`planCross`） | 被禁的人在面板里**灰掉**，右侧一行小字 = `dark_forbid_text`；不能勾选；`force_roster` 与之冲突时**禁入优先**（校验：数据里不允许 `force_roster.dark` 含被禁者） |
| 红光点穿越 | `crossGoers` 跳过被禁者（他留在现实层）；被禁者自己站在红光点上按互动：toast 一句 `dark_forbid_text`，不穿 |
| 自动收回 | `recallList` 不把被禁者收进暗面（现有逻辑只往"当前角色所在层"收；当前角色在暗面时必须排除他） |
| 窥视 | 被禁者在该图**不能开始窥视**（"池子认识他"：他看一眼就会被点名），按键给一条气泡"不要看。" |
| 限次（隧道） | 西奥第一次从现实层进入暗面：`var_ch3_theo_dark_entries += 1`；到上限后面板里他灰掉（文案同上）。**一次 = 一次"现实→暗面"的穿越**，他随队回现实不算新的一次；暗面里的红灯 2 再入暗面时他已用完 |
| 表现 | 西奥进暗面后手灰到手腕（美术"西奥的手"阶段变体，`var_ch3_theo_fade_steps = 2`）；纯视觉和台词条件，无数值惩罚 |
| 不卡关 | 路线不依赖西奥进暗面（§7.4）；他的标记 −10 只是省头痛，不是必需 |

### 9.2 红光点失效（`flag_ch3_gates_dead`）

- **规则**：`flag_ch3_gates_dead` 设了之后（尾声开场，effect `set_gates_dead`），**所有**带 `type: gate` 的对象，**除了** `ch3_keep: true` 的，在任何地图上都按状态 `dead` 处理。不新增物件，是**状态覆盖**（`world.ts` 读 gate 状态时加一道判断）。
- `dead` 的表现：两层都用 `obj_gate_broken`（现有贴图）；不可穿越（互动给 toast"红光已经灭了。"）；`gatePeekable(dead) = false`；`nearOpenGate` 不计。
- 影响到的红光点（已核对 `src/data/maps/**`）：`gate_main_street_soda`、`gate_forest_cabin`、`gate_river_signal`（本来已 `spent`）、第三章新增 `lamp_red_gate_*`（已 `spent`）。**保留**：`gate_school_darkroom`（加 `ch3_keep: true`），恒 `open`。
- 尾声若有队员还在暗面：`strandedMembers`（`party_rules.ts`）会在"地图上没有可用红光点"时把他们收回当前角色这一层，不需要新代码。
- **章节选择回放**：`chapter_select.ts` 载入预设会重置 flag（`GameScene` 约 338、388 行的状态清空），所以回放第一、二章不受影响；**但要单测确认**：设了 `flag_ch3_gates_dead` 的存档，用章节选择跳第一章，红光点仍可用（§15 单测）。
- 学校暗房红灯的尾声镜头：`flag_ch3_darkroom_light_on` 只是装饰层条件（`game/ch2/decor.ts` 同款：门缝一线红光贴图 `st_school_darkroom_light_line`），不是机制。

---

## 10. 第 8 段修阀门：四人各出手一次

### 10.1 对象与四步

阀门区 = 池底一圈**粉笔安全区**（`safe_zone`，半径 ≥ 5 格，丹尼尔 1982 年画的手印圈）：叠影进不来，不判被抓，`call_zone` 在圈内**听不清**（§5.2）。圈里 4 个热点（§1.1 #10）：

| 步 | 谁 | 对象 | 怎么做 | 数值 | 完成后 |
|---|---|---|---|---|---|
| ① 回声 | 琼 | `valve_echo_point`（`tune_spot`） | 在 4 格内按 `R`（`ability_tune` 读条 2 s，`noise_in_dark` 32，圈内无害） | 读条 2 s | 设 `flag_ch3_valve_echo`；点亮，对讲机"琼：在这儿。" |
| ② 铁钩 | 菲利克斯 | `valve_hook`（`noise_target`，`once`） | `R` 瞄准弹弓，命中判定半径 **14 px**（比普通 7 px 大一倍），瞄准有自动吸附 | 不限次数 | 设 `flag_ch3_valve_hook`；铁钩掉落（声音 48 px，圈内无害） |
| ③ 阀轮 | 玛琳 | `valve_wheel`（`door_pry`，`variant: wheel`） | 按住 `interact` 2 s（进度圈） | 2 s；西奥不在，无标记 | 设 `flag_ch3_valve_wheel`；阀轮松动 |
| ④ 电机 | 雷恩 | `valve_motor`（`device`，`emp`） | `R` 瞄准 → **"可以吗？"确认（单选带"等一下"）→ 读条 2 s** | 大型 +35 | 设 `flag_ch3_valve_motor`；电机转速降下来 |

- **顺序不限**，每步只能做一次（做过的热点灰掉，打勾）。
- 做错人：靠近热点时气泡"这个要 <名字> 来。"，并在底部"该谁了"条上高亮该角色头像（可点头像直接切人，**不新增按键**）。
- **"该谁了"条**（`valve_progress`，复用 `hud.setTop` 的 `side` 区）：四个头像，做完的打勾；当前角色还没做的那一步，自己头像上有小箭头。
- 四步齐 → effect `valve_pool_done`：`flag_ch3_pool_stopped`；全场静音；叠影原地定住并渐隐（`harmless`）；`call_zone` 结束；HUD 图标 🚫 → ✋；红灯灭；`membrane` `thick → thin`；对讲机琼"……现在可以答了。"。

### 10.2 雷恩干扰 +35 时不能卡死（兜底，逐条）

1. **起点头痛确定**：`cp_pool_dark_2`（对质第 2 轮之后）设 `set_strain at_most 40`（沿用 ch2 §7 的"脚本头痛基线"），所以进圈时她 ≤ 40，+35 最多到 75，**不会透支**。
2. **万一透支**：`collapse_mode: quiet`（不发 96 px 声波），圈内是安全区，蹲下 4 s 之后继续；`ability_lock` 10 s 不影响这一步：`valve_motor.emp.ignore_lock: true`。
3. **能降头痛**：圈内是暗面安全区，雷恩可以原地休息（15 / s）；`ensure_item item_soda ≥ 1`（进圈时）。
4. **"等一下"不收费**：选"等一下"不耗头痛、不进冷却（ch2 §1.7）。
5. **弹弓**：`ensure_item item_pebble ≥ 3`（进圈时），圈里再放一堆 `pickup_pebbles_valve`（关卡），打空了能补；铁钩判定半径 14 px + 吸附。
6. **撬**：玛琳松手进度清零（沿用），但**不会被打断**（圈内无叠影、无声音后果）。
7. **琼的读条被打断**：只取消，重来。
8. **谁死了谁没来**：四人都在花名册；任何一人被抓 → 回 `cp_pool_valve`（进圈时设）/`cp_pool_dark_2`；已完成的步骤的 flag 不回滚（进圈后四步各自一次，不会重复）。
9. **提示**（`obj_ch3_pool_stop`，3 级，文案由剧情写）：1 "阀门有四道关节：回声、铁钩、阀轮、电机。" 2 "琼找回声、菲利克斯打铁钩、玛琳撬阀轮、雷恩管电机。" 3 当前缺的那一步的热点加亮圈。**进圈后 20 s 没有进展**自动给下一级。

### 10.3 三种输入

四步都只用已有操作：能力键 / 瞄准 / 长按互动 / 点头像切人。**不新增按键，不要求同时按两个键**。触屏上"该谁了"条的头像就是切人按钮（≥ 48 px）。

---

## 11. 最好有的项目（每个都写"砍掉后怎么走"）

### 11.1 小冲洗（`play:darkroom`，第 2.1 段）

| 项目 | 规则 |
|---|---|
| 对象 | `inspect_darkroom_trays`（`present: "play:darkroom"`，需要 `item_daniel_last_roll`）；打开 `DarkroomModal`（暂停，关闭回原位，同 `MicrofilmModal` 的约定）；三个盘子：① 显影 ② 停显 ③ 定影，按顺序亮起 |
| 步骤 | ① 点盘子 1：底片放入，**6 s** 进度条，图像逐渐浮出；进度 ≥ **60%** 时"取出"可点，**不设上限、不会过曝**（超过 100% 就停在 100%）；② 点盘子 2：浸入，**1.5 s**，图像不再变化；③ 点盘子 3：**3 s**，完成 |
| 教学点 | ② 完成后画面**快进 2 s**（旁白"停显之后，放着不管"）：图像边缘慢慢泛黄；③ 之后快进同样 2 s：图像不变。哈维那句："停和定，不是一回事。"（不用玩家作答） |
| 错序 | 点错盘子：哈维一句"先显影。"，无惩罚 |
| 卡住 | 3 次错序后出现"交给哈维"按钮，一键完成 |
| 结果 | `item_daniel_last_roll → item_daniel_last_prints`；`give_clue clue_daniel_roll_names`、`clue_stop_not_fix`；设 `flag_ch3_roll_developed` |
| 时长 | 约 30–40 s |
| 输入 | 键盘 ←→ / `E`；手柄 十字键 / A；触屏**直接点盘子**（≥ 64 px），单指 |
| **砍掉后** | 改成哈维的一段过场（30 s，`dlg_ch3_darkroom_develop`）+ 一张特写（`cu_darkroom_trays`），道具与线索照给，所有 flag 照设。后面没有任何依赖 |

### 11.2 第 9 段灰色液面（`fluid_front`）——**不做**（用户 2026-12-23，改成过场，见"砍掉后"一行）

| 项目 | 规则 |
|---|---|
| 形态 | 一条沿路径（`path`）推进的"前沿"，身后是灰色液面（半透明色块 + 前沿一条亮线；不伤人，纯视觉 + 回退） |
| 速度 | **36 px/s**（`fluid.speed`，约步行的 56%）。起点领先玩家 **8 格**（128 px） |
| 追不上 | 玩家一直走（64 px/s）：间隔只会拉大。**玩家原地不动**：128 ÷ 36 ≈ **3.6 s** 才碰到；从 `start_trigger` 到液面追上有 ≥ 3 s 的提示窗口（对讲机琼"水在涨，快走！"+ 低频隆隆声渐强） |
| 碰到 | `on_touch: rewind`：全队退回最近的 `cp_ch3_drain`（起点；可选中点 `cp_ch3_drain_mid`），toast"灰色的水把你们冲回了拐角。"。**不判被抓，不加头痛，不扣电量** |
| 路径约束 | 路线 ≈ 90–110 格，沿途**没有必须停下的机关**（没有门要撬、没有对话要等）；脚本对话会暂停全局，液面也一起暂停（`ListMenu` / 对话暂停全局逻辑已覆盖） |
| 谁带队 | 西奥（`force_active: char_theo`），其他人跟随；玛琳"背着以斯拉"、雷恩"透支"都只是台词和表现，**不改移速**（`set_strain at_least 60` 仅让雷恩指针显示偏高，不到 80，不降速） |
| 输入 | 只有移动。触屏摇杆；没有新按键 |
| **验证** | 脚本沿路径以 64 px/s 走完，断言从未碰到；在起点站 3.5 s 再走，断言不碰到；站 5 s，断言回退 |
| **砍掉后** | 第 9 段改成纯过场（大纲 §7.5 已列）；`flag_ch3_drain_exit` 照设，把液面的特效留给过场画面 |

### 11.3 工具箱密码锁（`lock4`，第 2.2 段）

| 项目 | 规则 |
|---|---|
| 对象 | `inspect_hess_toolbox`（`device_type: lock4`，`code: "1020"`，`clue_ref: clue_hess_ledger`）；打开 `LockModal`：四位数字，沿用 `DialModal` 的键盘布局和 `dialMove` / `dialKey` 纯函数，不拨号、不响铃 |
| 密码来源 | **`1020`（10 月 20 日）**：`clue_hess_ledger`（赫斯账本）第一行写"82.10.20　红灯泡 ×1 箱　M. Hess 签收"（文字由剧情写）。这一天也是试验记录的开始日（第 6 段），所以玩家后来会再看到它。**大纲写"1982 年车祸那天的日期，`clue_1982_accident` 里有"，核对数据后发现 `clue_1982_accident` 里没有具体日期**，见 §17-1 |
| 错误 | 输错：蜂鸣 + 清空；**3 次**后玛琳说"……是账本第一页那天。"并高亮账本卡；**6 次**后工具箱自己"咔"一声弹开（玛琳"……算了，撬"），不卡关 |
| 提示 | 面板底部一行小字显示账本卡的摘要（"账本第一页：82.10.20…"），不用关掉面板去翻线索板 |
| 输入 | 键盘数字键 / ←→↑↓ + `E`；手柄 十字键 + A；触屏**点键盘**（键 ≥ 48 px） |
| **砍掉后** | 直接打开：玛琳一撬撬开，对白里点到账本日期；给同样的 `item_hess_badge`、`item_crowbar_marlene` |

### 11.4 序章：【屏息】与符号牌

**【屏息】（`BreathModal`，约 40 s）**

| 项目 | 规则 |
|---|---|
| 操作 | **按住**一个键 = 屏住呼吸；松开 = 应答。**单键长按**：键盘 `E` / 空格，手柄 A，触屏**互动键**（单指） |
| 流程 | 共 **3 轮**"以斯拉"：每轮先 **2.0 s 前奏**（薄膜起涟漪 + 低音渐强，提示"现在开始按住"），然后 **3.0 s** 点名声（`……以斯拉……`）。要求在点名声的 3 s 里一直按住（前奏里先按也行） |
| 应答 | 点名声里松开 → 薄膜收紧一圈（演出）、以斯拉一句"……！"，该轮 1.5 s 后重来。**累计应答 3 次后自动通过剩余各轮**（"他撑过去了"），不会卡关 |
| 肺活量条 | 纯装饰：按住时从 100% 缓降到 40%，**不会因为条空了而失败**；前奏和点名之间有 1 s 静默，可以松开换气 |
| 之后 | 第 4 轮起声音转去叫别的名字（七个，一个都听不全），是**脚本过场**，不要求操作。整段的结论用对白点一下："答了就被抓住了。" |
| 提示图标 | 前奏期间显示 🚫 嘴（沿用 `ui_no_reply_icon`），点名声期间保持 |
| 设置 | `settings.breath_mode: hold`（默认）/ `toggle`（点一下 = 屏息、再点一下 = 松开），给不方便长按的玩家（S，可选） |

**符号牌（`SymbolPickModal`，约 30 s）**
- 6 张牌（钥匙、灯、手、塔、眼睛、熊），玩家依次点 3 张（点已选的 = 取消）；"画下去"确认。
- 选对（钥匙 + 手 + 灯，**顺序不限**）：设 `flag_ch3_symbols_right`，以斯拉那句台词完整。
- 选错：以斯拉"擦掉重画"，最多重来 2 次；**第 3 次不论怎么选都画出正确的三张**（演出），设 `flag_ch3_symbols_assisted`。最终画在 `membrane.symbol_slots`（§1.1 #13）的永远是对的组合；`var_ch3_symbols` 存实际选择（只影响对白）。
- 输入：触屏**点牌**（≥ 64 px）；键盘 ←→ + `E`；手柄十字键 + A。

**砍掉后怎么走**：序章压成 1 分钟过场（大纲 §7.5 已列）；`flag_ch3_prologue_done` 照设，`flag_ch3_symbols_right` 默认设上，池厅薄膜画正确的符号。

---

## 12. 第 4 段现实潜行（大纲写"复用第一章 P5 规则"，其实要补两处）

### 12.1 看守巡逻（`Watcher` 加 `patrol`）

- 现在的 `Watcher`（`game/watcher.ts`）有三个模式 `stand` / `investigate` / `return`，**没有巡逻**。新增 `patrol` 模式：`props.patrol`（格坐标序列）按 `loop` / `pingpong` 走，每点停 `patrol_pause_s`，速度 `speed`（默认 **40 px/s**，低于玩家步行 64，玩家能躲、能绕）。
- `hear()`（弹弓打响的 `noise_target`）：中断巡逻去查看 10 s（`watcher.investigate_time`），然后**回到最近的巡逻点**继续；不是回 `home`。
- 视野沿用 `tuning.watcher`（60°、5 格、0.8 s 累计）；躲在 `hide_spot` 的人不在判定里（`exempt`）。
- 看守被发现 = 沿用 ch2 `onSpotted` 的处理（回检查点，不是 game over）。
- **提示到行动 ≥ 2 s 的保证**：视野扇形用半透明扇区画出来（`watcher` 的现有画法，`GameScene` 约 2984 行），玩家始终看得到；`range` 5 格，看守速度 40 px/s，玩家在视野外看到扇形转向到接触视野的间隔 ≥ 2 s（关卡约束：看守转角处前后各留 ≥ 3 格遮挡）。

### 12.2 探照灯（`searchlight`）

- **直接做成一种特殊的 `Watcher`**：位置固定 `pivot`，`dir` 在 `sweep` 两个角度之间做**三角波摆动**（`sweep_period_s` = 单程秒数，默认 6），`range` 6 格，`half_angle` 14°（比看守窄、比看守远），其余判定（累计 0.8 s、`hide_spot` 豁免、`lineClear`）全部沿用。这样不新写光束系统，**S**。
- 关闭：`switch_id`（电闸，`switch` 对象，一次性）或雷恩小型干扰（+20，`emp.effect: off`，`duration_s: 20`，到时自己亮回来）。**两条都不是必须**（§1.3 要求有不用它们的路线）。
- 画法：用半透明三角形（Phaser `Graphics`）画光束，不需要新美术。光束角速度 ≤ 25°/s，扫过后 ≥ 4 s 才扫回来（§1.3）。

### 12.3 第 6 段通话的"等待"

- 对话节点新增可选字段 `pause_before_s`（0–4）：说完这句后画面停在电话 + 底噪 `pause_before_s` 秒，再出以斯拉的回话。前 **1 s 不可跳过**，之后按任意确认键可以跳过。
- 通话总长约 1.5 分钟；**所有等待都可以跳**，所以不会"等不起"；暗面声音慢的设定靠这个体现。
- 接通通话需要：琼【调频】+ 雷恩【干扰】（`strain_override: 20`）。头痛基线见 §13。**不是限时**。

### 12.4 线索板推论（第 2 段、第 6 段）

沿用 Q-5 的做法（必做，连出才进下一段）：`deduce_stop_not_fix`、`deduce_seven_are_shutter_cable`、`deduce_close_the_shutter`（`deductions.json` 新条目，输入集合要和线索 ID 完全一致，剧情定文案）。程序侧在 `ch3_director.ts` 里照 `ch2_director.ts` 的 `seg6Done` / `darkExitBlock` 写**门控**：没连出推论，出口给一句提示（"线索好像还没连起来。"）。

---

## 13. 头痛与资源基线（脚本设置，不做离屏恢复）

沿用 ch2 §7：自然恢复只在雷恩在队且游戏运行时计算，所以每段起点用 `set_strain` 定。

| 位置 | `set_strain` | 保底资源（`ensure_item`） | 目的 |
|---|---|---|---|
| 序章 | — | — | 无雷恩 |
| 第 1 段 | `set 70`（段首，只为让琼的验电器那一句成立；`regen` 继续走） | — | 对话用，之后很快回落 |
| 第 2 段 | `at_most 20` | — | 无雷恩能力需求 |
| 第 4 段 | `at_most 20` | `item_soda ≥ 1`、`item_pebble ≥ 3`、`item_battery ≥ 2` | 关探照灯 +20 能做；不透支 |
| 第 5 段（进隧道） | `at_most 30` | `item_soda ≥ 2`（每个 `cp_tunnel_N` 再检一次） | 预算 §7.4 |
| 第 6 段 | `at_most 40` | — | 接通电话 +20 |
| 第 7 段 | `at_most 30` | — | 无干扰需求 |
| 第 8 段 `cp_pool_dark_2` | `at_most 40` | `item_soda ≥ 1`、`item_pebble ≥ 3` | 阀门 +35 不透支（§10.2） |
| 第 9 段 | `at_least 60` | — | 只是表现（"刚透支过"），不降速 |
| 尾声 | `set 0` | — | |

**西奥的手**：`var_ch3_theo_fade_steps`：0 = 指尖（序章前）、1 = 指根（`flag_ch3_theo_fade_root`，第 1 段起）、2 = 手腕（第 5 段进暗面之后）、留疤版（尾声）。纯美术 / 台词条件。

**对象 ↔ 提示（目标 `objectives.json`，各 3 级）**：`obj_ch3_prepare`、`obj_ch3_gate`（东门十分钟）、`obj_ch3_tunnel`、`obj_ch3_archive`、`obj_ch3_pool_talk`、`obj_ch3_pool_stop`、`obj_ch3_roll_call`、`obj_ch3_exit`（大纲 §8.4）。目标对象必须是 `key`（`systems §13.1`）；文案剧情写。

### 13.1 新操作在三种输入上的汇总（硬约束：触屏单手能按到、不要求同按两个键）

| 新操作 | 键盘 | 手柄 | 触屏（横屏单手） |
|---|---|---|---|
| 【座位反射】牵手 | 按住 `E` | 按住 A | 按住互动键 |
| 【拖延对质】出示 | ↑↓ + `E`，确认框 `E` / `Esc` | 十字键 + A / B | 点卡 → 点"出示" |
| 【点名应答】 | ←→ + `E` | 十字键 + A | 点头像 |
| 【红灯换乘】点亮 / 穿越 / 休息 | `R` / `E` / 按住 `E` | X / A / 按住 A | 能力键 / 互动键 / 按住互动键 |
| 【软时钟】 | 只看 | 只看 | 只看 |
| 修阀门四步 | 现有能力键、长按互动、点头像切人 | 同 | 同 |
| 小冲洗 | ←→ + `E` | 十字键 + A | 点盘子 |
| 密码锁 | 数字键 / 方向键 + `E` | 十字键 + A | 点键盘 |
| 屏息（序章） | 按住 `E` | 按住 A | 按住互动键 |
| 符号牌 | ←→ + `E` | 十字键 + A | 点牌 |

**所有新点选目标 ≥ 48 px（面板按钮 ≥ 64 px），没有任何一个要求同时按两个键或双指。** 触屏上"出示 / 作答 / 点盘子 / 点牌"都是**点按**；"牵手 / 屏息 / 撬阀轮 / 休息"都是**长按互动键**。

---

## 14. 新增 ID 汇总（给程序注册 `flags.json` / `items.json` / `objectives.json` 等）

> 大纲 §8 已有的 ID 不重复。**这里只列大纲之外新增的**。命名同样是英文 snake_case，说明文字由剧情会话补进注册表。

**flag**
`flag_ch3_gate_open_card`（莉迪亚刷卡，软时钟开始）· `flag_ch3_demo_rebuttal_done` · `flag_ch3_round_1_first_try` · `flag_ch3_round_2_first_try` · `flag_ch3_round_1_b` · `flag_ch3_round_1_x` · `flag_ch3_round_2_b` · `flag_ch3_round_2_x` · `flag_ch3_theo_hand_refused` · `flag_ch3_theo_held_wren` · `flag_ch3_roll_developed` · `flag_ch3_toolbox_open` · `flag_ch3_valve_echo` · `flag_ch3_valve_hook` · `flag_ch3_valve_wheel` · `flag_ch3_valve_motor` · `flag_ch3_symbols_right` · `flag_ch3_symbols_assisted` · `flag_ch3_felix_joke`（可选）· `flag_ch3_deduced_stop`、`flag_ch3_deduced_cable`、`flag_ch3_deduced_close`（三条必做推论各一个，供门控）

**变量**
`var_ch3_pool_phase`（0–10，§3.2）· `var_ch3_round_1_misses`、`var_ch3_round_2_misses`（0–2）· `var_ch3_pool_responses` · `var_ch3_valve_mask`（0–15）· `var_ch3_roll_index`（0–7）· `var_ch3_theo_dark_entries`（0–1）· `var_ch3_theo_fade_steps`（0–3）· `var_ch3_seat_tries` · `var_ch3_symbols`（字符串）；大纲已有：`var_ch3_rebuttals`（= 两轮中成功的轮数 0–2）、`var_ch3_roll_answered`、`var_ch3_gate_seconds_left`

**线索 / 推论**：全部沿用大纲 §8.2。**要求** `clue_hess_ledger` 的正文第一行出现日期"1982.10.20"（工具箱密码 `1020`，§11.3、§17-1）。

**道具**：无新增。已有 `item_pebble`、`item_soda`、`item_battery` 用 `ensure_item` 保底；对象 `pickup_pebbles_valve`、`pickup_soda_tunnel_a/b/c`（关卡）。

**对象类型 / 属性**（详见 §1.1）：`gate`+`variant: red_lamp`+`charges`；`searchlight`；`soft_clock`；`confront_node`；`seat_fork`；`seat_goal`；`tune_spot`；`device_type: valve / pump_motor / lock4`；`door_pry`+`variant: wheel`；`roll_call_node`；`ribbon`；`membrane`；`exposure_lamp`；`fluid_front`；`npc`+`patrol`；`call_zone`+`window_s`；地图属性 `dark_forbid`、`dark_entry_limit`、`dark_forbid_text`；对象属性 `ch3_keep`

**检查点**：`cp_ch3_gate`、`cp_ch3_gate_mid`、`cp_tunnel_1/2/3`、`cp_archive`、`cp_pool_real`、`cp_pool_dark_1/2`、`cp_pool_valve`、`cp_ch3_drain`、`cp_ch3_drain_mid`

**触发区**：`trg_gate_clock`、`trg_tunnel_fork_1/2`、`trg_pool_talk_demo/1/2`、`trg_pool_no_reply_zone`、`trg_pool_valve_area`、`trg_pool_roll_call`

**数据文件（新）**：`src/data/confrontations.json`、`src/data/roll_call.json`；**对白 ID 前缀**：`dlg_ch3_conf_*`、`dlg_ch3_roll_*`、`dlg_ch3_wren_consent_valve`、`dlg_ch3_darkroom_develop`（砍小冲洗时用）、`dlg_ch3_seat_*`

**目标（`objectives.json`）**：大纲 §8.4 的 8 个；本文不新增。

**UI / 图标**：`ui_reply_hand_icon`（✋，点名阶段）；`ui_no_reply_icon`（🚫，已有）；`hint_glow`（高亮圈，通用）；`valve_progress`（"该谁了"条）。

**输入**：**无新增动作 ID，无新增触屏按钮**（§13.1）。只有可选设置 `settings.breath_mode`。

**音效钩子**（给音效会话；沿用 Web Audio 合成，不用原著配乐）：电话音质广播（窄带 + 失真）、广播前奏"滋——"、池子停转后的"静"（一次性把环境音全部拿掉）、点名合成人声、带子升起、**快门关上的一声**、白色曝光灯充能"嗡"、红灯点亮"咔哒"、座位口令的前奏。

---

## 15. 实现清单（给程序）

### 15.1 `tuning.json` 新增（建议值）

```json
"soft_clock": { "gate_window_s": 180, "seconds_per_game_minute": 18, "warn_at_s": [60, 20], "assist_after": 3, "assist_bonus_s": 30 },
"seat": { "pre_cue_s": 2.0, "pull_speed": 40, "hold_s": 0.8, "hold_s_first": 1.2, "hold_range_tiles": 2,
          "max_pull_tiles": 6, "practice_walk_s": 6, "practice_max_tries": 3, "compass_repeat_s": 45, "compass_max_repeats": 3 },
"confront": { "hint_after_wrong": 2, "miss_cap": 2 },
"pool_call": { "first_at_s": 8, "interval_s": 14, "window_s": 4, "warn_s": 3, "response_strain": 20, "response_chase_s": 10 },
"red_lamp": { "default_charges": 1, "spent_delay_s": 3, "channel_s": 2.0 },
"roll_call": { "hint_after_wrong": 2, "count_if_misses_le": 1 },
"valve": { "hook_hit_radius_px": 14, "pry_s": 2, "hint_idle_s": 20 },
"breath": { "rounds": 3, "pre_cue_s": 2.0, "call_s": 3.0, "auto_pass_after": 3, "gauge_floor": 0.4 },
"darkroom": { "develop_s": 6, "develop_min": 0.6, "stop_s": 1.5, "fix_s": 3, "assist_after": 3 },
"lock4": { "hint_after": 3, "auto_open_after": 6 },
"watcher_extra": { "patrol_speed": 40, "searchlight_range_tiles": 6, "searchlight_half_angle_deg": 14, "searchlight_sweep_s": 6 }
```

### 15.2 工作量表

> S = 半天以内；M = 1～2 天；L = 3 天以上。依赖写的是"先做哪个"。单测对应 §15.3 编号。

| # | 项目 | 改 / 新增的文件 | 量 | 依赖 | 建议单测 |
|---|---|---|---|---|---|
| 1 | **第三章导演** `Ch3Director`：段落门控、`var_ch3_pool_phase` 状态机、`onTrigger`/`onFlag`/`onMapLoaded`、进段头痛基线与保底、第 2 / 6 段推论门控 | 新 `src/story/ch3_director.ts`、`ch3_segments.ts`；`GameScene` 注册；`chapter_select.ts` 加第三章预设（跳段预设要自带 flag、道具、头痛基线） | **L** | 其余所有项 | 1、2、24 |
| 2 | 三张新图登记检查点和出生点 | `core/checkpoints.ts` `MAP_CP`；`world/tiled.ts` 读新属性（`dark_forbid`、`dark_entry_limit`、`patrol`、`sweep`…） | S | 关卡数据 | 3 |
| 3 | 暗面禁入 / 限次 | `game/ch2/party.ts`（`planCross`、`recallList`）、`game/party_rules.ts`（`crossGoers`）、`GameScene`（穿越、窥视开始） | S～M | 2 | 3 |
| 4 | 现实层看守巡逻 + 探照灯（特殊 `Watcher`） | `game/watcher.ts`（`patrol` 模式、`sweep`）、`GameScene.rebuildWatchers` / 画扇形 | M | 2 | 4、5 |
| 5 | 软时钟 | 新 `game/ch3/soft_clock.ts`（纯逻辑）；`hud.setTop` 的 `extra`；检查点快照含剩余秒数；`ch3_director` 里结算 | S | 1 | 6 |
| 6 | **红灯换乘**：`gate` `variant: red_lamp`、`charges`、`powering` 过渡、`kneel_after_cross`、同图 `relocate_member`、分队默认留守 | `game/ch2/objects.ts`（状态转移）、`world.ts`（贴图选择）、`game/ch2/emp.ts`、`GameScene`（穿越后 `charges`）、`core/state.ts`（effect） | **M** | 2、3 | 7、8 |
| 7 | **座位反射** `seat_pull`：练习 / 罗盘 / 脚本三模式、按住牵手、前奏 2 s | 新 `game/ch3/seat.ts`（纯状态机）；`scenes/ch2_live.ts` 的 `wrenWalk` 抽成通用；`seat_fork` / `seat_goal` 触发 | **M** | 1 | 9、10 |
| 8 | **拖延对质**：`ConfrontModal`（复用 `ListMenu`）、`confrontations.json`、`open_confront` / `confront_result` effect、叠影按 flag 生成 | 新 `ui/confront.ts`、`game/ch3/confront.ts`（纯逻辑：判定 / 失误数 / 提示 / 保底）；`core/state.ts` effect；`data/index.ts` 注册 | **M** | 1 | 11、12 |
| 9 | **分层同步（方案 A）**：`confront_node` 触发（含"叠影警觉不弹"和 1.5 s 预告）、`timed_radio` 旁白、面板暂停全局 | `GameScene`（触发区类型）、`ch3_director.ts` | M | 8 | 13 |
| 10 | 池厅 `call_zone`（窗口版）：`callZoneAllowed` 放开、`calls[].window_s`、`scripted_chase` 的 `duration_s`、阀门区内静默 | `game/ch2/call_zone.ts`、`scenes/ch2_live.ts`（`respond`）、`GameScene` | S～M | 2 | 14 |
| 11 | **点名应答**：`RollCallModal`、`roll_call.json`、完成度、带子 `tied → lifting → released` | 新 `ui/roll_call.ts`、`game/ch3/roll_call.ts`（纯逻辑） | **M** | 1 | 15 |
| 12 | **阀门四步**：`tune_spot`、`valve`、`door_pry` `variant: wheel`、`valve_progress` 条、`valve_pool_done` effect、安全区内 `call_zone` 静默 | `GameScene`、`game/ch2/objects.ts`、`core/state.ts` | **M** | 10 | 16 |
| 13 | 红光点失效 | `world.ts` 读 gate 状态时覆盖；`core/state.ts` effect `set_gates_dead`；`gate_school_darkroom` 加 `ch3_keep` | S | 无 | 17 |
| 14 | 叠影 `player` 目标改为"暗面里最近的未躲藏成员"（顺手修） | `GameScene.updateMonsters` | S | 无 | 18 |
| 15 | 对话节点 `pause_before_s`；`timed_radio` | `core/dialogue.ts`；`GameScene` | S | 无 | 19 |
| 16 | 小冲洗（最好有） | 新 `ui/darkroom.ts`；`GameScene` `play:darkroom` | S～M | 无 | 20 |
| 17 | 工具箱密码锁（最好有） | 新 `ui/lock.ts`（复用 `DialModal` 的键盘纯函数） | S | 无 | 21 |
| 18 | 序章【屏息】+ 符号牌（最好有） | 新 `ui/breath.ts`、`ui/symbols.ts`；`ch3_director` | M | 无 | 22 |
| 19 | ~~第 9 段灰色液面~~（**不做**，用户 2026-12-23；改成过场） | 新 `game/ch3/fluid.ts`、`GameScene` 画液面 | M | 2 | 23 |
| 20 | 数据注册（flag / 线索 / 推论 / 目标 / 对白 ID）+ 校验器补规则 | `flags.json`、`clues.json`、`deductions.json`、`objectives.json`；`docs/story/tools/validate_story.mjs`（`confront` / `roll_call` 引用的对白、线索存在） | S | 剧情 | 25 |

**建议顺序**（先做风险大、别人依赖的）：2 → 14 → 13 → 3 → 6（红灯，第 5 段）→ 4 + 5（东门）→ 7 → 8 + 9 → 10 → 12 → 11 → 1（贯通）→ 15 → 16～19（最好有）→ 20（贯穿）。

### 15.3 单元测试（必须有）

1. **阶段状态机**：`var_ch3_pool_phase` 0→10 按序；读档在 3～9 任一阶段回到该阶段的入口；错序 flag 不推进。
2. **段落门控**：第 2 段三处没做完 / 推论没连出，出口不放行；第 6 段 `deduce_close_the_shutter` 才进第 7 段。
3. **暗面禁入 / 限次**：`dark_forbid` 的人在面板灰掉、红光点不带他、`recallList` 不收他、窥视拒绝；`dark_entry_limit` 西奥第 1 次入暗面成功、第 2 次拒绝；`force_roster` 含被禁者时校验报错。
4. **看守巡逻**：按 `patrol` 走完一圈；`hear` 后查看 10 s 再回最近巡逻点；躲藏者不被发现；0.8 s 累计发现。
5. **探照灯**：`sweep` 三角波；扫到当前角色累计 0.8 s 判发现；`hide_spot` 豁免；电闸 / 干扰关闭后 20 s 恢复（干扰）/ 永久（电闸）。
6. **软时钟**：暂停时不走；检查点回滚到快照值；到 0 只触发一次 `on_late`；`stop_flag` 后不再触发；被抓 3 次 +30 s；存档往返。
7. **红灯状态机**：`off → on → spent`；`charges: 2` 允许两次穿越再 `spent`；`off` 时不可穿越 / 窥视；`kneel_after_cross`（过灯后跪、头痛设 70、`ability_lock` 10 s）；读条被打断只取消。
8. **红灯预算**：三种方案（稳妥 / 省时 / 贪心）都能走完，贪心方案无死锁；`ensure_item item_soda ≥ 2`。
9. **座位反射**：`pre_cue` 2 s 后才开始被拉；按住 `hold_s` 停下，松手进度归零；练习第 3 次自动成功；罗盘模式最多走 `max_pull_tiles`；没人牵也不失败。
10. **西奥握手**：成功 / 不牵两条路都到"不可以"；`flag_ch3_theo_held_wren` 只在牵住时设。
11. **对质判定**：`accept` 任一张即成功；错 ≥ 2 次出现 `hint_glow` + 琼提示；失误数封顶 2；示范不记失误；缺 `accept` 时 `ensure_clue`。
12. **对质结果**：m = 0 / 1 / 2 对应设置的 flag 与生成的叠影（1 / 2 / 3 只）；flag 刚设时叠影当场生成；读档后叠影数量不变。
13. **节点触发**：8 格内有叠影 `ALERT` / `CHASE` 时 `confront_node` 不弹，回 `PATROL` 后才弹；弹出后暗面暂停，结束回到原位置；被抓回 `cp_pool_dark_N` 不重弹。
14. **池厅 `call_zone`**：窗口外 `E` 不算；窗口内对话 / `E` / 对讲机算；应答后对焦 + 追逐 ≤ 10 s 回巡逻、雷恩 +20；阀门区内不生效；`flag_ch3_pool_stopped` 后停用。
15. **点名**：七项顺序固定；第 1 项雷恩高亮；选错无惩罚；同一项错 2 次高亮；`var_ch3_roll_answered` 只计失误 ≤ 1 的项；全部过完必结束；中途读档回该项。
16. **阀门**：四步顺序任意；每步只能一次；做错人给提示；四步齐才设 `flag_ch3_pool_stopped`；雷恩 `strain` 在 `cp_pool_dark_2` ≤ 40，+35 不透支；`ignore_lock` 生效；圈内不判被抓。
17. **红光点失效**：`flag_ch3_gates_dead` 后除 `ch3_keep` 外都不可穿越 / 窥视；`strandedMembers` 收回暗面队员；章节选择回放第一章红光点仍可用。
18. **叠影目标**：当前角色在现实层、暗面有队员时，`SCRIPTED_CHASE` 追暗面成员而不是现实层坐标。
19. **对话等待**：`pause_before_s` 前 1 s 不可跳，之后可跳；`timed_radio` 不在叠影 `ALERT` / `CHASE` 时播。
20. **小冲洗**：错序无惩罚；3 次后"交给哈维"；`item_daniel_last_roll → prints`、给两条线索。
21. **密码锁**：`1020` 开；3 次错误高亮账本；6 次自动弹开。
22. **屏息**：前奏 2 s 内松开不算应答；点名声内松开 = 应答；累计 3 次自动通过；`breath_mode: toggle`。
23. ~~**灰色液面**~~（不做）：沿路径 64 px/s 走完从未碰到；站 3.5 s 不碰；站 5 s 回退；回退不加头痛、不扣电量。
24. **导演集成**：跳段预设（章节选择进第 4～9 段）自带必要 flag / 道具 / 头痛基线，能走通。
25. **数据校验**：`confrontations.json` / `roll_call.json` 引用的对白、线索、对象存在；`call_zone` 允许的地图包含 `map_tower_pool`；`dark_forbid` 的 ID 是花名册角色；新 flag 都已注册。

---

## 16. 裁决清单（7 条）——**全部已裁决**（2026-12-23，用户）**：都选 A**

> 每条给 2～3 个选项和推荐。其余细节机制会话已按推荐写进正文，不需要用户逐条看。

**1. 【分层同步】要做到什么程度？**（风险最大的一项，§3）
- **A（推荐）**：轮换。暗面是实时玩法；每到节点，对讲机里西奥开口，画面切到对质面板，暗面暂停；谈完回去。西奥不可走动、不可切换。工作量 M，风险低。
- A+：在 A 上加"V 菜单 → 叫西奥：补一句"，让玩家主动切回去多谈一次。多 S～M，价值小。
- D（降级）：两轮对质一次谈完再进暗面，之后不切回。工作量 S～M。
- （F 真并行：L 且和"限时应对 ≥ 2 s"教训冲突，不列为选项。）

**2. 对质"选对 / 选错"怎么影响暗面？**（§4.4）
- **A（推荐）**：只改**叠影数量**：一次选对 1 只，错 1 次 2 只，错 ≥ 2 次 3 只；叠影速度不变。
- B：数量 + 速度（选对叠影慢 20%）。多一个数值要调，手感难预测。
- C：不做数值，只有台词差异。最省，但"拖延"没有可感知的回报，和大纲不符。

**3. 点名的"选谁替谁答"做成真选择，还是自动播放？**（§5.3）
- **A（推荐）**：真选择，**选错无惩罚**，完成度只看"错 ≤ 1 次就答对"的名字数；面板不限时，不会卡。
- B：自动播放，只留一个"继续"键。省 S，但玩家什么都没做，"替他们答"的主题就只剩台词。

**4. 停池前答了广播的惩罚多重？**（§5.2）
- **A（推荐）**：轻——叠影对焦 1 s、最近一只追 ≤ 10 s、雷恩 +20 头痛；不加别的。
- B：同第二章桥的惩罚（+40 头痛 + 整段追逐）。更紧张，但第 8 段本来就是全章最密的一段。
- C：不惩罚，只有一句旁白。等于没有"别答"这条规则。

**5. 东门软时钟：被发现重来时，时钟回滚吗？**（§6）
- **A（推荐）**：回滚到检查点快照值（和电量、头痛一样），被抓 3 次后窗口 +30 s。
- B：时钟不回滚（一直走）。更像"真的在赶时间"，但反复失败会一路迟到，`flag_ch3_gate_late` 几乎必设。

**6. 工具箱密码用什么日期？**（§11.3、§17-1）
- **A（推荐）**：`1020`（10 月 20 日）。账本 `clue_hess_ledger` 第一行写"82.10.20"，同日是试验开始日。需要剧情在账本正文里写进这个日期。
- B：在 `clue_1982_accident` 里补一个"车祸"的具体日期，密码用它。要改第一、二章已有的线索文案。
- C：砍掉密码锁，工具箱直接打开（省 S）。

**7. 最好有的四项做哪几个？**（§11）
- **A（推荐）**：做**小冲洗**（S～M，是全章解法的教学）、**工具箱密码锁**（S）、**序章【屏息】+ 符号牌**（M，序章的招牌）；**灰色液面砍成过场**（M，省工作量，第 9 段只有 2.5 分钟）。
- B：四项全做。
- C：四项全砍（大纲 §7.5 的 42 分钟压缩方案）。

---

## 17. 发现的矛盾 / 待主会话裁决

> 凡是和大纲、数据对不上的，都在这里。每一条都已在正文里按"推荐"处理，不阻塞设计。

1. **工具箱密码的日期**：大纲 §3 2.2 写"密码是 1982 年'车祸'那天的日期（`clue_1982_accident` 里有）"。**核对 `src/data/clues.json` 后，`clue_1982_accident`（含两个 A/B 变体）只写了"1982 年 10 月"，没有具体日期**。正文按 §16 #6 推荐，改用账本第一行的 `1020`，需要剧情会话在 `clue_hess_ledger` 正文里写出"82.10.20"。（顺带核对：1984-10-31 是周三，1982-10-20 也是周三，和"每周三一箱灯泡"的说法吻合。）
2. **大纲 §7.1 "分层同步"写"两边同时进行、可以在两边切换"**：正文方案 A 是"轮换 + 旁白"，用户已选方案 A（§16 #1）。
3. **大纲 §3 第 4 段"复用第一章 P5 探照灯的规则"**：第一章 P5 的"探照灯"是暗面里一盏灯泡的计时（`GameScene` 约 3263 行 `💡 探照灯`），**不是摆动的光束**；现有 `Watcher` 也**不会巡逻**（只有站着转头 + 被声音引去查看再回家）。所以东门要新增"看守巡逻"和"摆动探照灯"（§12，各 S～M），而不是纯复用。
4. **大纲 §3 第 5 段"换乘三次，头痛 +105"**：路线"现实 → 暗面 → 现实 → 暗面 → 现实"实际是 4 次穿越。正文用 3 盏灯、灯 2 `charges: 2` 解决，头痛仍是 3 × 35 = 105（§7.1）。
5. **留守者到不了下一段**：大纲写"每次换乘现实层留 1 人守红灯"，但段 A 和段 B 之间有铁闸，留守者走不过去。正文用同图 `relocate_member`（3 s 后"我跟上了"）解决，要程序确认同图可用（§15 #6）。
6. **`skip_if_flag` 对叠影不生效**（`loadMap` 只看 `requires_flag`）：大纲 §7.1 没提。正文改用只靠 `requires_flag` 的正向写法（§4.4），不要求程序改它。
7. **大纲 §3 第 8.4 "漏的仍会松开"**：面板里玩家不可能"不答"，所以把"漏"定义成"错 ≥ 2 次才答对"（§5.3）。`var_ch3_roll_answered` 仍是 0～7。
8. **大纲 §3 第 8.1 "选对则暗面时间增加（约 5 倍）"**：落地为叠影数量（§4.4）；5 倍流速只在叙事和旁白里出现，不是玩家要管的数字。
9. **`call_zone` 目前只允许 `map_river_bridge`**（`callZoneAllowed`）：本章在 `map_tower_pool` 要放开，且"每声叫名有 4 s 窗口"和第二章"整段 25 s 都算"不同（§5.2）。
10. **GDD 待主会话登记**（本文不改 GDD）：
    - 第 69 条补一句："第 8 段西奥在现实层只通过对质面板参与，池厅期间头像灰掉，不可切换。"（方案 A；若用户选 D 则不需要）
    - 新增数据文件 `confrontations.json`、`roll_call.json` 的归属：建议同第一、二章（对白在 `src/data/dialogue/ch3/`，新地图 `src/data/maps/ch3/`，数据文件归剧情会话写文案、程序会话写 schema）。
    - 交接文档 `docs/HANDOVER.md` 由主会话在用户裁决后登记；本会话的交接写在 `docs/handover/mechanics_handover.md`。
11. **雷恩"刚透支"的第 9 段**：大纲写她"已经透支"，若按真透支会设 `ability_lock`、进入重度（≥ 80 移速 48 px/s）。正文只设头痛 ≥ 60（指针偏高、不降速），避免撞上液面（§11.2）。

---

## 18. 验证清单（限时应对"从提示到行动至少 2 秒"，以及怎么验证）

> 第二章第 5 段桥上追逐返工两次，教训是**玩家要在 0.3 秒内反应才过得去**。本章每一个有时间压力的地方都列在这里，写清**提示出现的时刻、必须行动的时刻、间隔**，以及验证方法。**验证方法同 HANDOVER 0.34：在生产构建里用脚本实跑**（`vite build` 后跑，不是开发服务器），**提示弹出 ≥ 2 s 后才开始动作也必须能过**；若只有 0.3 s 内行动才过得去，视为不合格。

| 项目 | 提示 | 必须行动 | 间隔 | 验证 |
|---|---|---|---|---|
| 东门·看守视野 | 视野扇形始终可见 | 进入扇形累计 0.8 s 才算发现 | 玩家看到扇形转向 → 接触视野 ≥ 2 s（转角前后 ≥ 3 格遮挡，§1.3） | 脚本：看见扇形转向后等 2 s 再走，仍能绕过 |
| 东门·探照灯 | 光束可见，角速度 ≤ 25°/s | 光束扫到才累计 0.8 s | 光束进入玩家所在位置前 ≥ 2 s 可见；扫过后 ≥ 4 s 才回 | 脚本：等光束过去 2 s 再进，能过 |
| 软时钟 | 剩 60 s、20 s 提示 | 无必须行动 | 超时只设 flag，不失败 | 脚本：不动 181 s，无失败 |
| 红灯·点亮 | 无时间压力 | 读条 2 s（被打断只取消） | — | 脚本：读条中被抓，头痛不变 |
| 红灯·叠影 | 白洞安全区 3 格内；叠影 ≤ 2 只 | 无反应时限 | 每盏灯旁有白洞 | 脚本：到灯旁，等 10 s，不被抓 |
| 座位反射 | 口令前奏 2.0 s + 雷恩"它在拉我" | 按住 0.8 s 牵手（练习首次 1.2 s） | 前奏 2 s + 走完 6 格（≥ 9 s，40 px/s）；不牵也不失败 | 脚本：前奏结束后 3 s 再开始按，能牵住（她还没走到） |
| 池厅·`call_zone` | 窗口前 3 s 图标变亮 + 前奏 | 窗口内**不**按 `E` | 提示 → 窗口 ≥ 3 s；"不行动"不需要反应 | 脚本：窗口里按 `E`，断言只是对焦 + 追逐 ≤ 10 s |
| 池厅·应答后追逐 | 对焦 1 s 的图标 + 叠影转头 | 跑进最近白洞 | 白洞 ≤ 8 格；追逐速度 64（= 重来速度），追逐 ≤ 10 s | 脚本：应答后 2 s 才开始跑，仍到白洞 |
| 节点弹出对质 | 1.5 s 预告（声音渐强 + 屏边白） | 无（面板暂停全局） | 在白洞里弹，叠影警觉不弹 | 脚本：叠影警觉时进区，断言不弹 |
| 阀门四步 | 无时间压力（圈内无叠影） | 读条 2 s / 长按 2 s | — | 脚本：每步之间等 60 s，不被抓 |
| 点名 / 对质 / 小冲洗 / 符号牌 / 密码锁 | 无计时 | — | — | 脚本：每个面板空等 120 s，无状态变化 |
| 屏息（序章） | 2.0 s 前奏 + 薄膜涟漪 | 点名声 3 s 内一直按住 | 前奏 2 s 内按下即可；应答 3 次自动通过 | 脚本：前奏开始后 1.9 s 按下，能过 |
| 灰色液面 | 对讲机"水在涨" + 低频隆隆声 | 一直走 | 起点领先 8 格；原地 3.6 s 才碰到；回退不惩罚 | 脚本：站 3.5 s 再走，不碰；站 5 s 回退 |

**消耗品兜底汇总**（"必经步骤不能因为用光而走不下去"）：汽水（`ensure_item item_soda ≥ 1 / 2`，每段起点和每个 `cp_tunnel_N`）、石子（`ensure_item item_pebble ≥ 3`，东门和阀门区）、电池（`ensure_item item_battery ≥ 2`）、红灯（`charges` 够三段，`spent` 后不需要回头）、阀门雷恩 +35（起点 ≤ 40、`ignore_lock`、`quiet`）、对质卡（`ensure_clue`）、密码锁（6 次自动开）、小冲洗（3 次"交给哈维"）、屏息 / 符号牌（自动通过）。
