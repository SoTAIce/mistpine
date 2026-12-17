# 第二章关卡设计（关卡会话）

> 关卡会话产出，2026-12-09（PST）。**只是设计文档和草图**，不含 Tiled 正式地图；等美术瓦片/背景确定后，再按第一章的做法（`src/tools/levels/` 脚本生成）出地图。
> 依据：`docs/GDD.md`（§2、§8、§9–11 #65–68）、`docs/story/chapter2.md`（§2、§3、§7.2、§8.2）、`docs/mechanics/systems.md`、`src/data/maps/ch1/README.md` 及其生成脚本 `src/tools/levels/maps/*.mjs`。
> 机制规则以机制会话的 `docs/mechanics/ch2_mechanics.md`（分支 `claude/mech-ch2-bfe3ab`）为准，已对齐，见 §0.4。
> 数值和位置都是建议值，Tiled 阶段会用 BFS 自检（可达性、站位、巡逻线距离）实测后再调。
> **2026-12-09 同步**：用户裁决"全部照推荐"（本文 §9 的 19 条、机制会话 `ch2_mechanics` §10 的 21 条、美术会话 9 条全部采纳）。本文已按机制文档（`claude/mech-ch2-bfe3ab` 的 `docs/mechanics/ch2_mechanics.md`）对齐 ID 和规则，核对结果见 §0.4；暗房小图转为正式方案；缩微胶片线索统一用机制命名。

## 0. 约定与速览

### 0.1 沿用第一章的约定

- 1 格 = 16 px；坐标 `(x,y)` 是格，左上为 (0,0)；对象 `x,y` 是格中心。距离判定按 `systems.md` §0.1：抓捕 12 px、呼吸 24 px，**避让位置离巡逻线 ≥ 32 px（2 格）**。
- 速度：步行 64、奔跑 104、叠影巡逻 32、追逐 80、剧本追逐 72 px/s。叠影巡逻走 1 格 0.5 s。
- 图层与对象按 `data_schema.md` §10；ID 前缀见 `ch1/README.md` §2（`npc_*`、`door_*`、`gate_*`、`inspect_*`、`pickup_*`、`hide_*`、`lamp_*`、`noise_*`、`afterimage_*`、`trg_*`、`spawn_*`）。
- 调查点分级沿用 `systems.md` §13：**K 关键**（有"!"，可做目标，带 `on_interact` 的必须是 K）、**O 可选**、**G 玩法**（小游戏、拨号、翻页）、**H 隐藏**。表里写 K/O/G/H。
- 新增的 flag/ID 一律用建议名，标 ✎ 的是"关卡建议新增，程序注册"，不改剧情会话的清单（chapter2 §9）。
- 第二章新地图放 `src/data/maps/ch2/`；复用的旧地图在**原目录**（`ch1/`）里加暗面层或新状态，不另存一份（GDD §10、§11 #65）。
- 脚本：Tiled 阶段仍用 `src/tools/levels/` 的脚本生成，新增 `build_ch2.mjs` 和 `maps/ch2_*.mjs`；本阶段不动代码。

### 0.2 地图总表

| 地图 ID | 新/复用 | 尺寸（格） | 层 | 本章用途 | 预计游玩 |
|---|---|---|---|---|---|
| `map_police_station` | **新** | 28×16 | 现实（暗面只留壳，不进） | 第 2 段 A 线；B 线只提到 | 约 2.5 分钟 |
| `map_river_bridge` | **新** | 64×26 | **现实 + 暗面** | 第 5 段全部 | 约 7 分钟 |
| `map_library` | **新** | 20×12 | 现实（暗面只留壳，不进） | 第 6 段 | 约 3 分钟 |
| `map_photo_darkroom` | **新（已裁决，小图）** | 12×8 | 现实 | 第 1 段落脚、第 2 段雷恩休息、第 8 段曝光；见 §4 | 约 3.5 分钟 |
| `map_main_street` | 复用，改 | 64×20 | 现实 + **暗面可走** | 第 2–4 段 | 暗面约 5 分钟 |
| `map_northridge_outskirts` | 复用，加序章状态 | 40×22 | 暗面（序章状态） | 序章 | 约 2.5 分钟 |
| `map_backroom` | 复用，改 | 20×12 | 现实 | 第 1、7 段、尾声 | 约 9 分钟（合计） |
| `map_photo_shop` | 复用，改 | 20×12 | 现实 | 第 3、8 段 | 约 2 分钟（前店） |
| `map_hardware_store` | 复用，小改 | 20×12 | 现实 | 第 3 段 | 约 2 分钟 |
| `map_gray_house` | 复用，加夜间状态 | 40×26 | 现实 | 第 2 段 B 线车库小潜行 | 约 2 分钟 |
| `map_forest_edge` | 复用，小改 | 48×36 | 现实 | 第 9 段 | 约 4 分钟 |
| `map_school` | 本章不用 | — | — | — | — |

**暗面层原则**：新增的室内小图（警局、图书馆、暗房）和第一章的商店一样，**不进入暗面**。暗面层是现实层的克隆，只为满足"每张图两层"的数据约定；美术可以不画它们的暗面背景（见待裁决 #13）。只有 `map_river_bridge` 和 `map_main_street` 有真正的暗面玩法。

### 0.3 一眼看懂本章关卡的"新难度"

| 段 | 新要学的东西 | 关卡手段 |
|---|---|---|
| 序章 | 移动、雷恩的干扰和头痛 | 无叠影，一条直线，一道电子门 |
| 3 | 三人技能合修招牌 | 后巷小死胡同（箱子）→ 五金店取件 → 招牌下点亮，顺序弱约束 |
| 4 | 窥视、玛琳撬棍、推开叠影、暗面电话 | 一条路，一只叠影，一个门框，一块木板；推开教学做完才响电话 |
| 5 | 【不要应答】、躲避、逃跑到出口 | 3 格宽桥面不能擦肩，用龛、天桥躲；信号灯是出口，点亮后 3 s 烧毁（`spent`） |
| 7（B 线） | 现实潜行（简化） | 后屋 5 个躲藏点（容量 5）、4 个搜查点、两名随行按固定时间检查 |

### 0.4 与机制 `ch2_mechanics` 的核对结果（2026-12-09）

| 机制条目 | 核对结果 | 本文改动 |
|---|---|---|
| §3.3 `support_spawn`、§3.1 暗面 4 人/现实 5 人 | 一致。`map_river_bridge` 带 `support_spawn: spawn_river_felix_real` (8,9)，菲利克斯从主街现实层"到"河湾桥现实西岸；第 4 段他留守主街招牌（`force_roster`）。第一章的图没有 `support_spawn`，行为不变 | §2.3 |
| §3.3 第 2 段雷恩 `member.map = map_photo_shop` | **不一致**：雷恩的落脚点现在是 `map_photo_darkroom`（暗房小图已裁决新增） | 机制示例里的地图 ID 应改为 `map_photo_darkroom`（见 §0.5 第 1 条） |
| §4.1 `call_zone`、ID `trg_bridge_gap_view`、`path_bridge_mass_back`、`cp_bridge_gap`、`cp_bridge_chase`、`afterimage_bridge_1/2/3` | 采用机制命名；叫名 32 s（t0+5/14/23/32）；应答只产生 96 px 声波，不触发追逐；第 4 声由脚本转头 | §2.3–2.7 重写（取代本文第一版"应答即追逐"） |
| §4.1 看断口触发区 | 机制没给位置。本文放天桥东端 (22–26,15–16)，不放桥面，让演出和合唱时队伍在巡逻线外 | §2.3 |
| §4.2 暗面来电：`when_flag: flag_ch2_dark_shove_done`、半径 8 格、"12 格内无巡逻线" | 必须**先完成推开教学再响电话**。因此主街暗面的路线恢复成大纲原序：门框 → 窥视 → 撬棍/推开 → 折返北上到电话亭 → 回出口。公园巡逻线离电话亭最近 10 格；铃声 64 px = 4 格，实际不会被听到（"12 格"偏保守，见 §0.5 第 3 条） | §5.1.2、§5.1.3 |
| §4.3 现实潜行：`hide_spot_fenn_cabinet`（容 2）/`_pool`/`_vent`/`_bar`、`npc_dr_fenn`、`npc_fenn_aide_a/b`、`search_node_1..4`、`chair_backroom_seat` | 采用机制 ID。后屋没有吧台，`hide_spot_fenn_bar` 放在纸箱后 (17,10)，ID 沿用，显示名写"纸箱后"。总容量 5 | §5.3 |
| §4.4 底片曝光在 `map_photo_shop` | **不一致**：放大机改在 `map_photo_darkroom`；ID 用 `device_enlarger`；追踪叠影 `peek_ghost_follower` 由程序跟随西奥生成，只要求雷恩在照相馆/暗房两张图内距西奥 ≤ 6 格（暗房 12×8 满足） | §4 |
| §4.5 缩微胶片 | 采用 `MicrofilmModal` 12 帧、目标帧 f04/f09；另加 `inspect_library_calendar`（K） | §3.2 |
| §4.6.1 汽水三层顺序固定 | 采用机制 ID：`door_pry_soda_box`、`device_soda_transformer`、`device_soda_neon`；`item_transformer` A 线由玛琳入队对白给，**不放五金店地图对象**；B 线由琼父亲的对白给 | §5.1.1、§5.5 |
| §4.6.2 `gate_river_signal` 三态、`emp.requires_flag: flag_ch2_bridge_chase` | 一致。`broken → open → spent` | §2.4、§2.8 |
| §4.6.3 铃在"桥栏第一榀桁架" | 按用户要求保留本文坐标：西岸北侧信号杆上的铃 (11,5)，菲利克斯在 (8,9)，5 格内 | §2.4（机制需改一个词） |
| §6.2 B 线车库：`pickup_daniel_badge_garage`、`npc_neighbor_watcher`；主街 `trg_street_sheriff_stop` | 采用机制 ID。取代本文第一版的"轿车里的看守" | §5.1.1、§5.6 |
| §1.4 休息点 `rest_spot_backroom`、`rest_spot_darkroom`（红灯 ×1.5） | 采用 ID；对象类型 `rest_spot` | §4、§5.3 |
| §1.5 汽水：后屋冰柜 + 暗面散落 2 瓶 + 段首保底 | 后屋 `pickup_backroom_soda_cooler`，暗房冰箱，主街暗面 `pickup_main_dark_soda`，桥西岸 `pickup_bridge_soda` | §2.4、§4、§5.1.2、§5.3 |
| §7 脚本头痛基线 | 对地图无影响；第 7 段 B 的雷恩 82、第 8 段的 70 都需要手边有汽水：后屋冷柜、暗房冰箱已覆盖 | — |
| §3.4 对讲机"叫菲利克斯：打 X"需 `radio_ok`、8 格内、石子 | 铃 `radio_ok: true`、`radio_label: "桥头的铃"`；菲利克斯石子由 §5.3 后屋、暗房补给（石子堆 `pebbles_*` 也可放在 `spawn_river_felix_real` 旁） | §2.4 |

### 0.5 同步中发现的小问题（待主会话，不阻塞）

1. 机制 §3.3 的"第 2 段雷恩留在照相馆暗房"示例用了 `map_photo_shop`，应改成 `map_photo_darkroom`。
2. 机制 §4.3 需要 `chair_backroom_seat`（后屋的空椅子）在第 7 段就存在，而大纲尾声是"古斯数了数椅子，又搬来一把"。本文处理：该椅子在第 1 段末由古斯拉出来（`empty`），第 7 段 B 的暗语让雷恩走向它，尾声雷恩才坐上去（`occupied`）；尾声那句"搬来一把"可以改成"把椅子往里推了推"（剧情小改）。
3. 机制 §4.2 说"12 格内没有巡逻线"，本文是 10 格（公园巡逻线）；铃声只有 64 px = 4 格，请机制确认 10 格可以。
4. 机制 §4.6.3 写的是"桥栏第一榀桁架的铃"；本文铃在西岸北侧信号杆（用户指定坐标）。机制/剧情改"桥栏"为"桥头"。

---

---

## 1. `map_police_station`（警局内部）

**尺寸**：28×16。**层**：现实（暗面克隆，不进）。**用途**：第 2 段 A 线（`flag_ch1_trust_adults`）。B 线不进警局，只在主街被警长拦住，见 §5.1。

### 1.1 布局草图（格坐标，`#` 墙，`.` 地，`=` 柜台/办公桌，`s` 柜架，`b` 长凳，`B` 拘留室栏杆，`D` 证物室门）

```
   0123456789012345678901234567
 0 ############################
 1 ##########v#######m#########     v=布告栏(10,1)  m=墙上镇地图(18,1)
 2 #.....#........#.......ssss#
 3 #..c..#........#.....S.....#     c=拘留室(3,3)  S=警长(21,3)
 4 #.....#........#...=K===...#     K=办公桌上的卷宗(20,4)
 5 #.....#....................#     (15,5)=办公室门洞，一直开着
 6 #BB.BB#........#...........#     (3,6)=拘留室门，开着，里面没人
 7 #.............r#..R........#     r=警用无线电(14,7)  R=露丝站位(18,7)
 8 #..............#...........#
 9 #..............#############
10 #.======t......#...........#     t=前台铃(8,10)，柜台 x2–8
11 #..............#.sss..ssss.#
12 #..............e....h.....H#     e=证物室门(15,12)  h=证物标签(20,12)  H=挂钩(26,12)
13 #bbb...........#.sss..ssss.#
14 #............@.#...........#     @=进门出生点(13,14)
15 #############X##############     X=出口(13,15)
```

- 西翼 = 前厅（x1–14，y2–14）：拘留室 NW（x1–5，y2–5，栏杆 y6）、前台柜台 x2–8（y10，柜台后是空的办事区）、长凳 x1–3（y13）、出口 (13,15)。
- 东翼上半 = 警长办公室（x16–26，y2–8）：办公桌 x19–23（y4），警长站在桌后 (21,3)，从 (21,5) 对话。
- 东翼下半 = 证物室（x16–26，y10–14）：由 (15,12) 的 `door_police_evidence` 进入，其余墙封死。
- 已用 BFS 核对：出生点到警长站位、卷宗、前台铃、拘留室、无线电、地图、证物室门外全部可达；证物室内部在门开后可达。

### 1.2 出入口与出生点

| ID | 位置 | 说明 |
|---|---|---|
| `exit_police_to_main_street` | (13,15) w1 h1 → `map_main_street` `spawn_from_police` | 唯一出口 |
| `spawn_from_main_street` | (13,14) | 进门；检查点 `cp_police_station` 设在 x9–14,y11–14 |
| `spawn_police_ruth_entry` | (13,14) | 露丝从正门进来的剧本出生点，走到 (18,7) |
| `spawn_police_team_office` | (21,6) | 对话开始时队伍站位（办公桌前），3–4 人排开 |

### 1.3 对象

| ID | 类型 | 级别 | 位置 | 说明 |
|---|---|---|---|---|
| `npc_sheriff_caldwell` | npc | — | (21,3) | 对话 `dlg_ch2_station_sheriff`（暂名，剧情定）。对话里 `give` 线索 `clue_1982_accident`，设 `flag_ch2_sheriff_met`、`flag_ch2_bridge_lead` |
| `npc_ruth_gray` | npc | — | (18,7) | 警长对话进行到一半由剧本走入；把 `item_daniel_badge` 给西奥（对白 `give`） |
| `inspect_police_desk_folder` | inspect | O | (20,4) | 办公桌上的卷宗，对话前是"警长说你们先坐"，对话后变"副本已交给你们"。**线索来自对白，不是它** |
| `door_police_evidence` | door_locked | — | (15,12) | 警长对话"我在这里抓到她"后由剧本打开；`flag_police_evidence_open` ✎ |
| `inspect_police_evidence_hook` | inspect | O | (26,12) | 证物室尽头一只空挂钩，下面地上有一圈水渍（黄雨衣挂过的地方，不写"雨衣"）。特写可选 |
| `inspect_police_evidence_tag` | inspect | H | (20,12) | 证物架上一张标签："相机一台　已发还"。第 1 段相机的出处，给只调查了这里的玩家一个小奖励 |
| `inspect_police_bulletin` | inspect | O | (10,1)，站 (10,2) | 布告栏。新贴了一张以斯拉的寻人启事，边角卷了。文案归剧情 |
| `inspect_police_cell` | inspect | O | (3,3) | 拘留室里一张折得很整齐的毯子和一杯没喝的热可可。**不暗示雷恩被关过**（她是在证物室被放走的） |
| `inspect_police_desk_bell` | inspect | G（play） | (8,10)，站 (9,10) | 前台铃，按一下，办公室里警长喊"我听见了"。纯彩蛋，只响一次/可重复 |
| `inspect_police_radio` | inspect | H | (14,7)，站 (13,7) | 警用无线电，沙沙声里一句"……河湾路……两辆货车……"，补充货车的信息，不给线索 |
| `inspect_police_map` | inspect | O | (18,1)，站 (18,2) | 墙上镇地图，红图钉最多的是河湾路和北岭路 |
| `lamp_police_ceiling_a/b/c` | lamp | — | (6,8)、(10,8)、(21,7) | 日光灯，开着；不用于玩法 |

### 1.4 路线和节奏

1. 进门 → 前厅（空无一人，值班台后没人，这是剧情"她早就知道有人要来"的视觉依据）→ 办公室门洞 (15,5)。**目标箭头**直接指警长。
2. 办公室对话（约 70 s）→ 露丝入场（约 20 s）→ 警长打开证物室门，队伍可选进去看一眼（约 30 s，选项性）→ 回办公室收尾 → 警长"今天谁也不许去河边"。
3. 出门 → 主街。小队要"骗她一次"：关卡上就是**走出去**，没有更多机关。（骗的是警长不阻拦；之后暗面主街的货车封路由 §5.1 负责。）
4. **没有叠影、没有看守、没有 d20、没有战斗**。这是一张纯对话 + 小调查的场景，时长约 2.5 分钟（对话为主）。

---

## 2. `map_river_bridge`（河湾铁路桥，本章最大新地图）

**尺寸**：64×26。**两层**：现实（桥完整，落点和菲利克斯的位置）、暗面（桥断了一截，断口躺着"桥"，是玩法层）。**用途**：第 5 段全部；现实层也是第 5.4 段逃回后的落点。

### 2.1 总体布局（x 向东，y 向南；河南北向，镇在西岸，北岭在东岸）

- 西岸 x0–13（y2–23）：镇这一侧，也是出生点和桥头广场。
- 河 x14–49：现实是水，暗面是一条展开的底片（碰撞相同：不可走）。
- 东岸 x50–63：北岭这一侧。**暗面里到不了**（桥断了）；现实里可以走过去，但没有玩法内容。
- 桥面：y11–13 三格宽，x10–53；上下各有一道护栏/桁架（y10、y14）。
- 暗面断口：x28–33 六格，桥面缺失，"桥"（`monster_bridge_mass`）躺在 x28–33、y9–15 的位置，**整体是碰撞体**。
- 天桥（检修步道）：桥面南侧，x19–26，y15–16，从 (19,14) 的梯口下去。**暗面里挂满晾着的底片**（在 y17 的栏杆外）。
- 桥面北侧护栏上有两个检修龛（x17、x22，y9）：每个能躲 2 人。
- 桥头信号灯 `gate_river_signal` 在 (12,9)，站桥头广场。
- 河湾路从主街来，**从地图北缘 x4–6 进入**（河在镇南，所以从北边进），出生点 (5,2)。

### 2.2 暗面层草图（已用脚本核对可达性与巡逻距离）

```
   0123456789012345678901234567890123456789012345678901234567890123
 0 YYYY...YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY   ← 河湾路从这里进 (4–6,0)
 1 YYYY...YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY
 2 .....S........~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~..............   S=出生点(5,2)
 3 ..............~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~..............
 4 .........b....~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~..............   b=B 线端点(9,4)
 5 ...........T..~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~..............   T=铁路铃 noise_river_rail_bell(11,5)
 6 ..............~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~..............
 7 ..............~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~..............
 8 ...1..........~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~..............   1/2/3=西岸灌木躲藏点
 9 ............G.~~~n~~~~n~~~~~MMMMMM~~~~~~~~~~~~~~~~..............   G=信号灯(12,9)  n=检修龛(17,9)(22,9)  M=桥(断口)
10 ..............###.####.#####MMMMMM############.###..............
11 ..........==================MMMMMM====================..........   桥面 y11–13；断口 x28–33
12 ..........=a==============a=MMMMMM====================..........   a=A 线端点(11,12)(26,12)
13 ..........==================MMMMMM====================..........
14 ..............#####L########MMMMMM################..............   L=梯口(19,14)
15 ..............~~~~~cccccccc~MMMMMM~~~~~~~~~~~~~~~~..............   c=天桥 x19–26,y15–16
16 ......2.......~~~~~cccccccc~~~~~~~~~~~~~~~~~~~~~~~..............
17 ..............~~~~~~F~f~f~~~~~~~~~~~~~~~~~~~~~~~~~..............   F/f=晾挂底片(20,17)(22,17)(24,17)
18 .........b....~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~..............   b=B 线另一端点(9,18)
19 ............3.~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~..............
（y20–23 与 y19 相同；y24–25 是树）
```
注：`#` 是桥的桁架/护栏（碰撞），`=` 是桥面，`.` 是岸，`~` 是不可走的河，`Y` 是树，`E`（东侧护栏缺口，现实 (46,10)）略。**现实层**：桥面 x10–53 全通（无断口、无"桥"），龛和天桥不存在，其余相同。

### 2.3 出入口与出生点

> 地图属性 `support_spawn: spawn_river_felix_real`（机制 `ch2_mechanics` §3.3）：全队从主街暗面进来时，留在主街现实层的菲利克斯**自动出现在本图现实层的这个出生点**，`mode: wait`，对讲机里"菲利克斯：我跟上了。"。

| ID | 位置 | 说明 |
|---|---|---|
| `exit_river_to_main_street` | (4,0) w3 h1 → `map_main_street` `spawn_from_river` | 现实、暗面都有效（保持所在层）；暗面落到主街暗面的门框和出口之间 |
| `spawn_from_main_street` | (5,2) | 暗面进图点；进图检查点 `cp_river_bridge` 设在 x2–8,y2–6 |
| `spawn_river_felix_real` | (8,9) 现实 | **`support_spawn`**：菲利克斯待命位置（现实西岸），离铁路铃 (11,5) 80 px、在 8 格（128 px）对讲机支援范围内 |
| `cp_bridge_gap`（触发区） | x12–13,y2–13（桥头广场 + 桥面西口） | **在进入 `trg_bridge_gap_view` 之前**（机制 §4.1）。从西岸上桥面只能经 (13,11–13) → (14,11–13)，区域盖到 y13，跟着目标箭头走必经它（Q-2，2026-12-17；原 y2–9 会被箭头路线从南边绕过）。区域南端几行在 A 线巡逻线上，读检查点时 `src/game/respawn.ts` 把离巡逻线 < 2 格的队长挪到区域内最远的格（北端 x13,y2）、跟随者收拢到身边——**北侧几行是安全落点，不能裁成只剩桥面** |
| `trg_bridge_gap_view` | x22–26,y15–16（天桥东端） | 看断口的触发区，需 `flag_river_film_seen` 且玩家确认"看断口"；**放在天桥上而不是桥面中线**，是为了让 5 s 演出和合唱期间队伍站在离巡逻线 ≥ 64 px 的位置 |
| `spawn_cp_bridge_chase` | (24,16) | 追逐开始的检查点位置 `cp_bridge_chase`（**事件设置**，追逐期间不换检查点，`systems.md` §4.7） |
| `spawn_bridge_wren_overload` | (24,16) | 雷恩透支蹲下的站位（天桥东端，剧本） |
| `spawn_bridge_mass` | (30,12) | "桥"（`monster_bridge_mass`）的位置，剧本道具 |

### 2.4 暗面对象表

| ID | 类型 | 级别 | 位置 | 说明 |
|---|---|---|---|---|
| `gate_river_signal` | gate | — | (12,9) | **三态 `broken → open → spent`**（机制 §4.6.2，GDD 待办已裁决）。`broken`：初始，现实灯不亮、暗面是不动的暗红雾，不能穿、不算可用红光点；`open`：点亮后，稳定红光，暗面雾变亮成 24 px 安全区，可穿；`spent`：**全队过完红光点 3 s 后烧毁**，灯罩烧黑、雾散，状态机等同 `closed`，不再可用、不再作为窥视起点。点亮条件 `emp.requires_flag: flag_ch2_bridge_chase`；确认对白 `dlg_ch2_wren_consent_signal`；`emp.ignore_lock: true`。两层同一位置 |
| `inspect_river_signal_box` | inspect | O | (13,9) | 信号灯控制箱，暗面里箱门敞着，里面没有线路 |
| `inspect_river_film_main` | inspect | **K** | (20,17)，站 (20,16) | 第 5.1 段晾挂的底片，**翻页**（`action: flip`, pages 4）：七人扛电缆上桥 / 桥身升起 / 他们没再下来 / 丹尼尔回头。`on_interact` 给 `clue_1982_bridge_film`，设 `flag_river_film_seen` ✎ |
| `inspect_river_film_b` | inspect | O | (22,17)，站 (22,16) | 另一串底片：只有灯串和雾 |
| `inspect_river_film_c` | inspect | O | (24,17)，站 (24,16) | 又一串：全是人的脚，朝同一个方向 |
| `inspect_river_pier_marks` | inspect | H（real） | (16,10)，站 (16,11) | **现实层**桥栏上刻着一串缩写，最新的两个是 E.G. 和 M.H.。文案归剧情，建议但不强求 |
| `pickup_bridge_soda` | pickup | O | (2,6) | **暗面散落的汽水**（机制 §1.5："暗面散落 2 瓶"之一，另一瓶在主街暗面）；`item_soda` ×1 |
| `hide_river_bush_w1` | hide_spot | — | (3,8) | 西岸灌木，容 2 人，离 B 线 96 px |
| `hide_river_bush_w2` | hide_spot | — | (6,16) | 容 2 人，离 B 线 48 px |
| `hide_river_bush_w3` | hide_spot | — | (12,19) | 容 2 人，离 B 线 51 px |
| `hide_river_niche_n1` | hide_spot | — | (17,9) | 桥面北侧检修龛，容 2 人；离巡逻线 48 px |
| `hide_river_niche_n2` | hide_spot | — | (22,9) | 同上 |
| `noise_river_rail_bell` | noise_target | — | (11,5) | **`sync: shared`，`radio_ok: true`，`radio_label: "桥头的铃"`**（机制 §3.4 的"叫菲利克斯：打 X"目标）：现实层菲利克斯在 8 格内打它，暗面同位置响 80 px，引开 `afterimage_bridge_2`。**机制文档写的是"桥栏第一榀桁架"，本文按用户要求用这个坐标：铃立在西岸北侧的铁路信号杆上，不在桥栏上**（机制需把"桥栏的铃"改成"桥头的铃"） |
| `env_hanging_film` | 布景 | — | x19–26,y17 | 天桥栏杆外一排晾着的底片，无碰撞 |
| `env_ghost_stream` | 布景（动画，无碰撞、无听觉） | — | 路径 (48,12)→(34,12) | 断口东侧，叠影一只只走向断口、踩着"桥"过去的**远景**，不是威胁 |
| `monster_bridge_mass` | 剧本道具 | — | (30,12) | 躺在断口 x28–33,y9–15，**不可击败、不可推开、没有 AI**，是碰撞体 |
| `call_bridge` | call_zone | — | 区域 x17–27,y9–17，layer dark | 【不要应答】，见 §2.6；`enabled_flag: flag_ch2_bridge_gap_view` |
| `afterimage_bridge_1` | monster | — | 起点 (26,12) | 桥面巡逻，路径 `path_bridge_deck` |
| `afterimage_bridge_2` | monster | — | 起点 (9,18) | 西岸巡逻，路径 `path_bridge_bank` |
| `afterimage_bridge_3` | monster | — | 起点 (27,12)，`requires_flag: flag_ch2_bridge_gap_view` | 看断口 5 s 演出之后从"桥"背上下来，沿 `path_bridge_mass_back` 走（"南岸叠影过断口"的对应物），合唱后三只一起 `SCRIPTED_CHASE`（`call_bridge.on_finish` 里的 `afterimage_bridge_1/2/3`） |

### 2.5 叠影巡逻路线

| 路径 | 节点 | 长度/时间 | 说明 |
|---|---|---|---|
| `path_bridge_deck`（`afterimage_bridge_1`） | (11,12) ↔ (26,12) | 15 格，单程 7.5 s，两端各停 2 s，一个来回约 19 s | 走桥面中线 y12。桥面只有 3 格宽，擦肩必进呼吸距离，**只能躲龛、躲天桥、或在岸上等**。离龛 48 px、离天桥 64 px |
| `path_bridge_bank`（`afterimage_bridge_2`） | (9,4) ↔ (9,18) | 14 格，单程 7 s，两端各停 2 s | 西岸南北向，**在桥头广场入口 x9 横穿**，要看时机过；离出生点 72 px、离信号灯 48 px |
| `path_bridge_mass_back`（`afterimage_bridge_3`） | (27,12) ↔ (14,12) | 13 格，单程 6.5 s，两端各停 2 s | 从"桥"背上下来后沿桥面走，和 1 号共线、错相位；看断口时它才出现 |
| `path_bridge_chase_ref` | (24,16) → (19,15) → 梯口 (19,14) → (19,12) → (13,12) → (12,10) | 约 16 格 | 5.4 追逐路线（天桥 → 梯口 → 桥面 → 桥头 → 信号灯） |

- **为什么这样排**：叠影"一只只踩着它的背走过断口，从北岭走向镇上"是剧情，真正走到玩家面前的只有 1、3 号（桥面）和 2 号（岸上）；断口东侧只画远景 `env_ghost_stream`。
- **相位**：玩家从 (5,2) 走到桥头约 3 s；2 号起点放在南端 (9,18)，玩家到 y12 时它大约在 y14–15，需要停一下再过。
- **走过桥面**：进桥面 (13,12) 后 1 号在中线往来。最短躲法：在 1 号刚转身向东时跟在后面 ≥ 3 格，它走到 (17,12) 前钻进龛 n1；等它返回，再走到 n2；再等一轮走到梯口 (19,14) 下天桥。每一步都留出 ≥ 48 px 余量。
- **天桥**：离桥面中线 4 格（64 px），走路 16 px 声波传不到；奔跑 80 px 会传到，所以天桥上也要慢走。

### 2.6 【不要应答】区域与合唱（第 5.2–5.3 段，按机制 §4.1）

- `call_bridge`（`call_zone`）区域 x17–27,y9–17，**暗面层**。别的地图写了不生效（机制校验只允许 `map_river_bridge`）。
- 计时从玩家进入 `trg_bridge_gap_view`（天桥东端）并确认"看断口"开始（t0）；t0–t0+5 是 5 s 演出，`afterimage_bridge_3` 此时从"桥"背上下来。
- 叫名：t0+5 西奥、+14 琼、+23 玛琳、+32"鹪鹩"（脚本事件 `evt_wren_near_answer`，玛琳拽住雷恩，不是玩家选择）。每声窗口 3 s，宽限 1 s。**暗面队伍就是这四个人**（西奥、琼、玛琳、雷恩）。
- **应答的定义**：窗口内按被叫者的"［E］回头"才算；其余 interact 被锁、冒"（别出声）"，**不惩罚**。移动、手电、窥视、能力、汽水都不算应答。
- **应答的后果**：应答者位置 **96 px** 声波（`response_noise`），附近叠影按普通状态机反应，`var_bridge_responses += 1`，设 `flag_ch2_bridge_responded`。**不直接抓人、不回滚，不触发"桥转头"**（只有第 4 声的脚本会转头并进追逐）。*这条取代了本文第一版"应答立即进入追逐"的写法。*
- **关卡对应**：站位在天桥东端 (22–26,15–16)，离桥面巡逻线 ≥ 64 px；应答的 96 px 声波会覆盖桥面中线（4 格 = 64 px），所以**应答会把 1、3 号引到天桥梯口附近**——关卡上这就是"应答的代价"，而且玩家还有 16 格逃路可以跑（路线 `path_bridge_chase_ref`）。
- 合唱期间对讲机锁定（`radio_lock`），雷恩在区域内每秒 +2.5 头痛，段首基线 20，第 4 声前约 85–90，再由脚本推到 100（机制 §7）。
- 检查点：`cp_bridge_gap`（桥头广场，在 gap_view 之前）、`cp_bridge_chase`（追逐开始处）。

### 2.7 5.4 逃生：从天桥到信号灯（按机制 §4.6.3）

| 节点 | 位置 | 机制 |
|---|---|---|
| 起点 | 雷恩在 (24,16) 透支蹲下 4 s，96 px 声波，"桥"转头；所有桥上叠影（`afterimage_bridge_1/2/3`）`SCRIPTED_CHASE`（速度 72）；`force_active: char_marlene`，雷恩变跟随，头痛 70 | 玛琳拽着雷恩跑；`cp_bridge_chase` |
| 路线 | 天桥向西 → 梯口 (19,14) → 桥面 (19,12) → 向西到 (13,12) → (12,10) | 约 16 格，只有一条路（天桥是死胡同）：所有人都要挤过梯口，这是最紧的一处 |
| E1（桥面中段，x14–17） | 1 号被脚本放在 `mk_chase_e1` (15,12) 向东走来，窄桥面过不去 | 玛琳 R 推开（教学提示"R 推开"；叠影僵直 2 s 后继续追）；冷却 20 s 内不会有第二次需要 |
| E2（桥头） | 2 号在西岸，堵在信号灯前 | 对讲机 `叫 菲利克斯：打桥头的铃`（铃是 `noise_river_rail_bell`；程序读坐标用同格的 `device_bridge_bell` (11,5)），暗面同时发 80 px 把 2 号引向 (11,5)；V 菜单在这一段放行 |
| 终点 | `trg_bridge_signal_zone`（x10–14,y8–11） | `force_active: char_wren`，追击叠影被脚本定住 6 s；确认对白（单选"……可以。"）→ 点亮（**建议读条 2 s，被脚本定住的叠影不会打断**）→ 自动穿越 |
| 穿越 | 全队过红光点，现实层桥头，雷恩跪下 4 s | `gate_river_signal` 3 s 后进入 `spent`，设 `flag_ch2_bridge_revealed`、`flag_gate_river_signal_open` |
| 失败 | 被抓回 `cp_bridge_chase` | 第 2 次失败起追逐速度降到 64 |

- **时间余量**：追逐起点（雷恩蹲完）时，3 号在断口 (27,12)，距梯口约 8 格；全队从 (24,16) 到梯口约 8 格。叠影对焦 1 s 后才追，所以队伍大约领先 1 s，**很紧，Tiled 阶段实测后调**（备选：把 3 号起点放到 (30,12) 以外不可行，因为那里是"桥"；可改成叠影起追延迟 1.5 s）。
- **叠影数**：三只加断口东侧远景（不威胁）。

### 2.8 现实层（桥完整）

| ID | 类型 | 级别 | 位置 | 说明 |
|---|---|---|---|---|
| `gate_river_signal` | gate | — | (12,9) | 现实层是红色铁路信号灯：`broken` 灯不亮；`open` 稳定红光；**`spent` 灯罩烧黑、不亮**（本章其后一直如此） |
| `spawn_river_felix_real` | spawn | — | (8,9) | 菲利克斯的 `support_spawn`，见 §2.3 |
| `inspect_river_real_rail_gap` | inspect | O | (46,10)，站 (46,11) | 东侧护栏的缺口，补过的铁丝，地上有旧刹车痕 |
| `inspect_river_real_tracks` | inspect | O | (40,12)，站 (40,11) | 铁轨上一圈白色货车轮印；暗示北岭的人刚过 |
| `inspect_river_real_tunnel` | inspect | O | (58,12) | 东岸隧道口，铁栅栏上挂锁 |
| `inspect_river_pier_marks` | inspect | H | (16,10) | 同 2.4 |

- 现实层没有叠影、没有看守。作用：① 5.4 之后的落点；② 菲利克斯的 `support_spawn` 和打铃位置；③ 玩家想走过去看看时有几个 O 点。
- **货车**：现实层封路的货车在主街西南角（§5.1），不在本图。**货车在 `flag_dark_main_street_done` 后撤走**，不是为了菲利克斯（他走 `support_spawn`），而是为了第 5.4 段之后全队能从现实层走回主街。

### 2.9 路线和节奏（暗面约 7 分钟）

| 时间 | 事件 |
|---|---|
| 0:00–1:00 | 河湾路进图 → 西岸，见到坏掉的信号灯（走进 x8–14,y8–14 触发琼的对讲机一句"那是红光点，灯坏了"，`trg_river_signal_hint`） |
| 1:00–2:30 | 过 2 号 → 桥面 1 号躲龛 → 下天桥 |
| 2:30–3:30 | 天桥上调查底片（K 翻页 4 页，约 60 s） |
| 3:30–4:00 | 走到天桥东端看"桥"（5 s 演出）|
| 4:00–5:10 | 合唱 32 s + 雷恩透支 |
| 5:10–6:30 | 追逐、点亮信号灯、回现实 |
| 6:30–7:00 | 5.5 揭晓对白 |

---

## 3. `map_library`（镇图书馆）

**尺寸**：20×12，一个房间。**层**：现实（暗面克隆，不进）。**用途**：第 6 段。

### 3.1 布局草图（`#` 墙，`s` 书架，`=` 桌，`.` 地）

```
   01234567890123456789
 0 ####################
 1 ####################
 2 #.......ssssss..Kss#     K=缩微胶片阅读器(16,2)  c 胶片柜 x18,y2–4
 3 #.====........M...c#     M=奥卡福太太(14,3)
 4 #.................s#
 5 #..................#
 6 #..ssss..====......#     阅览桌 x9–12,y6–7
 7 #........====......#
 8 #..ssss..........ss#     儿童角低架 x17–18,y8
 9 #...........ks...H.#     k=卡片目录(12,9)  H=儿童角(17,9)
10 #........@.........#     @=进门出生点(9,10)
11 #########X##########     X=出口(9,11)
```

- 北墙一排书架 x8–13（y2）；西侧两排书架 x3–6（y6、y8）；服务台 x2–5（y3，装饰，不挡主线）；东墙阅读器 x16–17（y2）和胶片柜 x18（y2–4）。
- BFS 核对：出生点到管理员、阅读器、胶片柜、卡片目录、儿童角站位全部可达。

### 3.2 对象

| ID | 类型 | 级别 | 位置 | 说明 |
|---|---|---|---|---|
| `spawn_from_main_street` | spawn | — | (9,10) | 进门；检查点 `cp_library` 覆盖整个房间 |
| `exit_library_to_main_street` | exit | — | (9,11) w1 | → 主街 `spawn_from_library`（图书馆在主街东北 x60–63，见 §5.1） |
| `npc_june_mother` | npc | — | (14,3) | 奥卡福太太。对话 `dlg_ch2_library_mother`（暂名）：帮他们调出 1982 年缩微胶片；"你爸说你昨晚没回家"。机制 `ensure_clue`：读缩微胶片时补 `clue_lydia_warning`（跳过第一章可选内容的玩家） |
| `inspect_library_microfilm` | inspect | **G（play）；`tier_if` 在 `obj_ch2_read_microfilm` 激活时为 K，两条线索都拿到后降为 play** | (16,2)，站 (16,3) | 缩微胶片阅读器，`MicrofilmModal`（机制 §4.5）：一卷 `reel_1982`，**12 帧**，`←/→` 转格，interact 阅读。目标帧 `f04`（十月"设备事故、七名职员调往外州、摄影师车祸身亡"）→ `clue_microfilm_seven_staff`；`f09`（"周三例行试验"通告）→ `clue_microfilm_wednesday_tests`；其余 10 帧填充。第一次进入先弹特写 |
| `inspect_library_calendar` | inspect | **K** | (6,1)，站 (6,2) | 北墙上的挂历，10 月 31 日被人用红笔圈过。`on_interact` 给 `clue_halloween_calendar`（`deduce_wednesday_full_develop` 的输入之一，机制 §8）。`flag_library_calendar_seen` ✎ |
| `inspect_library_film_cabinet` | inspect | O | (18,3)，站 (17,3) | 胶片柜。抽屉按年份贴标签，1982 那一格是空的，管理员已经拿出来了 |
| `inspect_library_catalog` | inspect | O | (12,9)，站 (12,10) | 卡片目录，翻页 3 张；某张卡的"借阅人"栏被划成了一道线 |
| `inspect_library_kids_corner` | inspect | H | (17,9)，站 (16,9) | 儿童角地毯上一张小朋友的铅笔画：一排小人（`sym_people` 的雏形），落款是去年。**只是氛围，不给线索** |
| `trg_library_deduce` | trigger | — | x1–18,y2–10 | 三条线索（`clue_microfilm_seven_staff`、`clue_microfilm_wednesday_tests`、`clue_halloween_calendar`）都拿到后提示"可以用 C 整理线索板了"。不强制回后屋 |

> 目标指引：`obj_ch2_read_microfilm` 的对象是阅读器（必须 K，机制 §4.5）；日历是第二个 K，不进目标，只用"!"。两个 K 都在东/北墙，进门就看得见。


### 3.3 路线和节奏（约 3 分钟）

进门 → 对话（20 s）→ 阅读器 4 页（60 s）→ 管理员亲情两句（20 s）→ 线索板推理（60 s）→ 出门。**没有任何危险**；唯一的可选分支是卡片目录、儿童角。

---

## 4. 照相馆暗房：`map_photo_darkroom`（第 4 张新图，已裁决）

> 2026-12-09 用户裁决新增（原待裁决 #1，"全部照推荐"）。原因：大纲要求"雷恩落脚照相馆暗房（红色安全灯）"和第 8 段放大机谜题，而 `map_photo_shop` 现有的暗房只是北墙上一扇锁着的门（`door_photo_shop_darkroom`，(12,1)），前店 20×12 已被柜台和展架占满，向北加房间会让第一章坐标和背景错位。所以用一张 12×8 的小图承接，工作量 S。前店"窗帘角"备选方案**已删除**。

**尺寸**：12×8，**层**：现实（暗面克隆，不进）。

```
   012345678901
 0 ############
 1 ############
 2 #.sts...Esb#     s=工作台/柜 t=显影盘(3,2) E=放大机(8,2) b=铁盒柜(10,2)
 3 #..........#
 4 #..........#
 5 #ssz......f#     z=休息点(3,5) f=冰箱(10,5)
 6 #ss...@....#     @=进门(6,6)
 7 ######X#####     X=出口(6,7)
```

| ID | 类型 | 级别 | 位置 | 说明 |
|---|---|---|---|---|
| `spawn_from_photo_shop` | spawn | — | (6,6) | 从前店北墙门 (12,1) 进来；进图检查点 `cp_photo_darkroom` |
| `exit_photo_darkroom_to_shop` | exit | — | (6,7) w1 → `map_photo_shop` `spawn_from_photo_darkroom` (12,3) | |
| `lamp_photo_safe_red` | lamp | — | (6,2) | 红色安全灯，半径 40，`color: red`，**常亮** |
| `rest_spot_darkroom` | rest_spot | — | (3,5)，站 (3,4) | 机制 §1.4 的雷恩休息点：行军床 + 毯子，红灯下 ×1.5（22.5/s），`anim_wren_rest_red` 可选 |
| `pickup_photo_soda_fridge` | pickup | K（第 1 段给雷恩汽水） | (10,5)，站 (9,5) | 小冰箱，每次进图补满到 3 瓶 `item_soda`（机制 §1.5） |
| `device_enlarger` | device | **K**（第 8 段） | (8,2)，站 (8,3) | 机制 §4.4：状态机 `lamp_broken → lamp_weak`，`loaded`（装底片）、`dose`；琼修 3 s，雷恩大型干扰烧到最亮 `overbright` 6 s，曝光 ≥ 4 s 完成。装的是 `item_negative_registered`；错序不惩罚，目标不画圈，气泡提示 |
| `inspect_photo_trays` | inspect | O | (3,2)，站 (3,3) | 显影盘 |
| `inspect_photo_print_line` | inspect | O | (5,2)，站 (5,3) | 晾着的相纸：全是雾，只有最左边一张有人形 |
| `inspect_photo_cabinet` | inspect | **K**（第 8 段，曝光成功后） | (10,2)，站 (10,3) | 哈维"我没打开过"的旧铁盒；开后给 `item_daniel_plates`、设 `flag_has_daniel_plates` |
| `trg_photo_darkroom` | trigger | — | x1–10,y2–6 | `dark_room_circuit: circuit_photo_dark`（`systems.md` §3.5 局部暗房遮罩）；电路关着时只有红灯圈 |
| `trg_photo_darkroom_ghost` | trigger | — | x1–10,y2–6 | `peek_ghost_follower`（程序按 `follow: char_theo` 生成，只在雷恩窥视时画出）的可见范围；雷恩距西奥 ≤ 6 格（本图最远 ≈ 9 格，所以西奥要走进来；实测调） |

- **第 8 段曝光谜题的关卡含义**：只有一个房间，所有东西在 8 格内，玩家不用跑图；难度在机制（琼修灯座 3 s → 放底片 → 雷恩 `consent` → 喝汽水压头痛，机制 §7 段首头痛 70）。
- 第 1 段：队员送雷恩到这里，红灯下一瓶汽水；第 2 段她留在这里（**不可切换**，头像灰"雷恩在暗房休息"，机制 §3.3、§10 #6）。
- 路线：前店 → 北墙门 (12,1) → 暗房。约 3.5 分钟。

---


## 5. 复用地图的改动清单

> 下面所有改动都是**在原目录 `src/data/maps/ch1/` 里改原图**，用新增的对象、状态和（如需）暗面碰撞。第一章存档/流程不受影响：新对象都带 `requires_flag`/`hide_if_flag`（需要程序支持，见 §8）。

### 5.1 `map_main_street`（M：现实加状态，暗面加玩法）

**现状核对**：暗面层是现实的完整克隆（`dark = real.clone()`），所以**已经有可走版本**，不需要重做，只需在上面加改动。

#### 5.1.1 现实层（所有状态）

| 改动 | 位置 | 说明 |
|---|---|---|
| **警局入口**：新增出口触发区 `exit_main_street_to_police` | (48,5) w1 → `map_police_station` `spawn_from_main_street` | `requires_flag: flag_ch1_trust_adults`（A 线）。B 线门锁住，门上文本"警长说周一之前不知道你们在哪"。`spawn_from_police` (48,7) |
| **警长 NPC 状态** | `npc_sheriff_caldwell` 原位 (49,6)、`obj_sheriff_folder` (50,6) | 第二章：A 线不在街上（在警局里）；**B 线触发区 `trg_street_sheriff_stop`**（机制 §6.2，`requires_flag: flag_ch1_keep_secret`，x5–8,y6–7，队伍从后屋出来就触发）：警长从 `spawn_main_street_sheriff_b` (12,7) 走到 (9,7) 拦人。第一章的文件夹 `obj_sheriff_folder` 第二章 `hide_if_flag: flag_ch1_complete` |
| **图书馆入口** | 北侧 x60–63 把树改成立面：`shop(60,63,'S',62)`，门格 (62,4)(62,5)，招牌 `sign_library` | 出口触发区 `exit_main_street_to_library` (62,5) → `map_library`；`spawn_from_library` (62,7)。**原来这四格是树，不影响东北土路 x58–59 和东端学校出口 x63,y8–11** |
| **货车封路（河湾路在西南角）** | 现实层碰撞：x2–7,y17–18 封死 | 两辆白色货车占 (2–3,16–18)、(6–7,16–18)，中间 (4–5,17–18) 是路障栏。**在 `flag_dark_main_street_done` 之前封死**，之后撤走（货车换成空地）。把原 (3,16) 的松树挪走（原本 `real.pine(3,16)`） |
| **河湾路土路** | x4–5,y14–19，南缘 (4–5,19) 开口 | 原来是公园草地；把一段 2 格宽的土路铺到南缘树墙开口。出口触发区 `exit_main_street_to_river` (4,19) w2 → `map_river_bridge` `spawn_from_main_street`。`spawn_from_river` (4,18)。第一章里这条土路不存在，需要新瓦片 `dirt_path` |
| **汽水后巷** | x32,y2–5 | 药店 (24–31) 和五金店 (33–41) 之间原来是一棵树 (x32)，改成 1 格宽的死胡同后巷，4 格深，北端 (32,2) 是配电箱 `device_soda_breaker` |
| **汽水招牌状态** | `gate_main_street_soda` (27,6) | `unstable → open`，由 `flag_ch2_gate_soda_open` 驱动；`inspect_main_street_soda_sign` (28,5) 文本加变体"现在亮得很稳"；`photo_spot_soda_sign`、`echo_main_street_soda` 第二章不再出现（`hide_if_flag: flag_ch1_complete`） |
| 时间段 | `props.time_of_day` | 第 2–3 段 `noon`，第 4 段 `afternoon`（暗面不分），建议加一张傍晚版背景（可选，大纲 §8.3） |

**汽水招牌修复（第 3.2 段）的关卡布置**（机制 §4.6.1：**三步顺序固定**，后一层 `requires_flag` 前一层；ID 用机制命名）：

| 步骤 | 对象 | 位置 | 级别 | 能力 |
|---|---|---|---|---|
| 1 | `door_pry_soda_box` 配电箱，焊了铁条（`variant: bars`） | (32,2)，站 (32,3) | K（目标 `obj_ch2_fix_sign`） | 玛琳 `door_pry` 2 s，64 px 声波；撬开设 `flag_soda_box_open` |
| 2 | `device_soda_transformer`（`burnt`，`requires_flag: flag_soda_box_open`） | (32,2)（箱子里，箱开后才显示），站 (32,3) | K | 琼修理 3 s（标记 1.5 s），**消耗 1 个 `item_transformer`**；道具由对白给（A 线玛琳入队时、B 线琼父亲那段），保底 `ensure_item`。**五金店地图不放变压器对象** |
| 3 | `device_soda_neon`（氖管，`half_dead`，`requires_flag: flag_soda_transformer_fitted`，`mark_bonus: true`）；成功后把 `gate_main_street_soda` (27,6) 设为 `open` | (28,5)（取代原 `inspect_main_street_soda_sign` 的位置，该点变成 device），雷恩站 (27,8)（离 gate 32 px，在 80 px 射程内） | K | 雷恩大型干扰 +35，西奥标记氖管 −10；`consent: dlg_ch2_wren_consent_soda`（带"等一下"） |

站位注意：配电箱在后巷尽头，距 gate 5 格，雷恩不用进巷子。后巷是死胡同，**没有叠影**（这是现实层）。

```
   x:  24 25 26 27 28 29 30 31 32 33 34
 y2    药  药  药  药  药  药  药  药  [箱] 五  五         [箱]=door_pry_soda_box + device_soda_transformer (32,2)
 y3    店  店  店  招  店  店  店  店   ·  金  金
 y4    店  店  店  牌  店  店  店  店   ·  店  店         后巷 x32，y3–5
 y5    店  店  店  ·  ·  店  店  店   ·  店  店
 y6    人  人  人 [红光] 人 人  人  人   人  人  人         [红光]=gate_main_street_soda (27,6)
 y7    路  路  路  脚印 路  路  路  路  路  路  路
```
（上图只示意位置关系，实际格数按地图为准。）

#### 5.1.2 暗面层（第 4 段）

暗面层现状与现实层同碰撞，所以地面一切可走。第二章需要的改动：

1. **进暗面**：从汽水招牌 `gate_main_street_soda` (27,6) 进入，暗面同位置有红雾。`cp_main_street_dark` ✎ 设在 x24–30,y6–7（暗面检查点）。
2. **河湾路**：暗面里西南角 (4–5,14–19)：
   - **门框 `door_frame_dark`**：(4,17)、(4,18) 两格竖排，现实里这两格是路障栏（实心），暗面里是一道"显影不完全"的门框，**只留这一格宽**；(5,17)(5,18) 在暗面里仍是实心（所以队伍单列通过）。
   - **木板 `door_pry_main_dark_boards`**：(4,19)，只在暗面，堵住出口缝隙，需要玛琳撬开（2 s，64 px 声波）。木板在暗面里存在，现实里不存在（现实里是货车 + 栏杆封路，二选一不叠加）。撬开后才能走出口触发区 (4–5,19)。`door_pry` 本身没有碰撞，挡路靠 blocker `col_main_dark_boards`（暗面 x4–5,y19 两格，`skip_if_flag: flag_ch2_dark_boards_pried`，Q-7），撬开后两格一起放行；程序门控 P-15 保留兜底。
   - 保持"单格走廊"是有意的：4 人单列穿过，撬板时队伍挤在门框里，**1 只叠影靠近时没地方躲，只能推开**——这是玛琳 R 的教学位。
3. **暗面电话亭**：`inspect_main_street_phone_booth` 的暗面一侧，位置 (13,5)，站 (13,6)。**机制 §4.2**：`phone_incoming` 条目 `incoming_dark_booth`，`layer: dark`，**`when_flag: flag_ch2_dark_shove_done`（推开教学完成后）**，当前角色在暗面且距电话亭 ≤ 8 格时响铃（20 s，最多 3 次），铃声每 2 s 一圈 64 px；接听后 `dlg_ch2_booth_call`、`clue_dark_booth_call`、`flag_ch2_booth_call`，之后暗面电话亭恢复 idle 布景；现实层电话亭一直是 G 级拨号，不受影响。触发区 `trg_main_dark_booth` x10–16,y5–8。电话亭本身在公园巡逻线以北 10 格（路线 y15，电话亭 y5），铃声 64 px = 4 格，不会引到叠影。（第一章 `10b6c6e` 的"暗面布景一律 idle"是默认，这里是受控例外。）
4. **感光苔**（手电教学，第 4 段的【手电】）：`moss_main_dark_a` 一小段，x19–21,y6–7，堵住人行道上的路；绕路走马路 (y8–11) 也行，所以不是必经（可选，手电照一下是最近路线）。
5. **暗面叠影 `afterimage_main_dark_park`**：1 只，路线 `path_main_dark_park`：(9,15) ↔ (21,15)，单程 12 格 6 s，两端各停 2 s。
   - 离门框 (4,17)：(9,15) 是 5.4 格 = 87 px，**巡逻线不进玩家的路线**。
   - 玩家撬木板的 64 px 声波中心 (4,19) 到端点 (9,15) 约 102 px，**默认不会被听到**；教学靠剧本：撬棍撬开后导演生成 `afterimage_main_dark_pushdemo`（剧本叠影，从 (10,18) 以 CHASE 走来），**强制让玛琳教学推开**（推开后设 `flag_ch2_dark_shove_done`，之后才允许电话响）。
   - 离门框 (4,17)：(9,15) 是 5.4 格 = 87 px，**巡逻线不进玩家的路线**。
   - 玩家撬木板的 64 px 声波中心 (4,19) 到端点 (9,15) 约 102 px，**默认不会被听到**；教学靠剧本：撬棍撬开后导演生成 `afterimage_main_dark_pushdemo`（剧本叠影，从 (10,18) 以 CHASE 走来），**强制让玛琳教学推开**（待裁决 #7）。
6. **窥视教学**（雷恩）：站点 `trg_main_dark_peek_teach` ✎ x26–28,y10–12（马路上，路口）；从这里窥视（X 键，无需红光点）能看到公园方向 (9–21,15) 的叠影巡逻线，头痛 +6/s。看到之后教学结束，琼验电器指针上升。
7. **暗面散落的汽水 `pickup_main_dark_soda`**（机制 §1.5 "暗面散落 2 瓶"之一）：(16,6)，人行道上，电话亭东 3 格；`item_soda` ×1。另一瓶在河湾桥西岸 (2,6)。

#### 5.1.3 暗面路线与节奏（约 5 分钟）

```
 入口 (27,6) ─→ 路口窥视教学 (27,11) ─→ 沿人行道/马路西行 ─→ (5–9,13) ─→ 公园西南 (4,14–16) ─→
 门框 (4,17–18) ─→ 撬木板 (4,19) + 推开教学 ─→ 折返北上 ─→ 暗面电话亭 (13,5) 来电 ─→ 回南 ─→ 出口 → 河湾桥 (5,2)
```

- 路线约 35 格，加折返到电话亭约 30 格（往返）：纯步行共约 16 s，其余是演出和教学；总 5 分钟符合大纲。
- **次序**：**恢复大纲原序**（门框 → 窥视 → 撬棍/推开 → 电话 → 出口）。本文第一版曾按地理改成"电话亭在门框之前"，但机制 §4.2 规定电话必须在推开教学完成之后才响，所以大纲原序成立，代价是折返约 30 格（约 8 s），由目标箭头（`obj_ch2_answer_booth` ✎，指向 (13,5)）引导。原待裁决 #5 作废。


#### 5.1.4 小结：主街需要的新对象

| ID | 层 | 位置 | 类型 |
|---|---|---|---|
| `exit_main_street_to_police` | 两层 | (48,5) | exit，A 线 |
| `exit_main_street_to_library` | 现实 | (62,5) | exit |
| `exit_main_street_to_river` | 两层 | (4,19) w2 | exit，现实在货车撤走后通 |
| `spawn_from_police` | 两层 | (48,7) | spawn |
| `spawn_from_library` | 两层 | (62,7) | spawn |
| `spawn_from_river` | 两层 | (4,18) | spawn |
| `spawn_main_street_sheriff_b` | 现实 | (12,7) | spawn（B 线警长出场） |
| `trg_street_sheriff_stop` | 现实 | x5–8,y6–7 | trigger，`requires_flag: flag_ch1_keep_secret` |
| `pickup_main_dark_soda` | 暗面 | (16,6) | pickup |
| `door_pry_soda_box` | 现实 | (32,2) | door_pry（`variant: bars`） |
| `device_soda_transformer`、`device_soda_neon` | 现实 | (32,2)、(28,5) | device |
| `door_frame_dark` ×2 | 暗面 | (4,17)(4,18) | door_frame_dark |
| `door_pry_main_dark_boards` | 暗面 | (4,19) | door_pry |
| `inspect_main_street_dark_booth` | 暗面 | (13,5) | inspect/来电 |
| `afterimage_main_dark_park` | 暗面 | 起点 (9,15) | monster |
| `afterimage_main_dark_pushdemo` | 暗面 | (10,18)，导演生成 | monster（剧本） |
| `moss_main_dark_a` | 暗面 | x19–21,y6–7 | photomoss |
| `blocker_main_van_a/b` | 现实 | (2–3,16–18)、(6–7,16–18) | 状态物件（`hide_if_flag: flag_dark_main_street_done`） |
| `cp_main_street_dark` | 暗面 | x24–30,y6–7 | checkpoint |
| 触发区 `trg_main_dark_peek_teach`、`trg_main_dark_booth` | 暗面 | 见上 | trigger |

**西南角示意（现实 / 暗面）**

```
 现实（货车在，封死）        暗面（货车不存在）
   x:0123456789ABC           x:0123456789ABC
 y14 ...........b b         y14 ...........b b
 y15 ....dd.......          y15 ....dd.......
 y16 ..VV dd VV...          y16 ....dd.......        d=土路 x4–5
 y17 ..VVRRVV...            y17 ....Fs.......        F=door_frame_dark(4,17)  s=实心(5,17)
 y18 ..VVRRVV...            y18 ....Fs.......
 y19 YYYYddYYYY             y19 YYYYBdYYYY           B=木板(4,19)
 V=货车  R=路障栏
```

### 5.2 `map_northridge_outskirts`（S：序章状态）

序章是回忆，**用暗面层**。第一章的暗面外围里有两只叠影和一个坏路灯；序章要的是：一条直线、红色应急灯、一道电子门禁、排水口。用 `flag_ch2_prologue_active` ✎ 切换序章状态，**不另存地图**。

| 改动 | 位置 | 说明 |
|---|---|---|
| 序章状态下关掉两只叠影 | `afterimage_outskirts_a/b` | 加 `skip_if_flag: flag_ch2_prologue_active`（需程序支持，与 `requires_flag` 对称） |
| 序章出生点 `spawn_wren_prologue_start` | (32,6)，水泵房门前 | 雷恩从水泵房（`inspect_outskirts_pump_house` (32,5)）门里走出来 |
| 序章横墙 `wall_outskirts_prologue` | y14，x1–38（碰撞，序章状态） | 一道混凝土挡墙横穿外围，只有一个出口：电子门禁 |
| 电子门禁 `door_ecard_prologue` | (22,14) | `locked` 电子门，雷恩第一次干扰（+35，教学头痛），**永久解锁**。位置在池子正南 5 格 |
| 序章铁丝网 `fence_outskirts_prologue` | y18，x10–30（序章状态下实心） | 暗面里铁丝网原来只是残影（碰撞无）；序章里让它实心 |
| 排水口 `exit_outskirts_prologue_drain` | (13,18) | 铁丝网下唯一的缺口，爬出去 → 标题卡 → 序章结束 |
| 红色应急灯 `lamp_prologue_alarm_*` ×6 | (22,3)(26,6)(18,12)(22,12)(18,16)(26,16) | 红色闪烁，纯氛围，不是安全区也不是引诱源（序章没有叠影） |
| 池下触发区 `trg_outskirts_prologue_pool` | x19–21,y8–10 | 复用第一章 `trg_outskirts_under_pool` 的位置，演出"以斯拉在薄膜里说口型"，演出时雷恩停步 |

**路线（约 30 格，8 s 步行 + 演出 2 分钟）**：水泵房 (32,6) → 西行到池下 (21,9)（约 12 格）→ 南行到门禁 (22,13)（4 格）→ 解锁 → 穿过 (22,14) 到 y15–17 走廊 → 西行到排水口 (13,17)（约 9 格）→ 爬出。**没有任何危险**，叠影不会出现；这一段是教学：移动、干扰、头痛显示。

### 5.3 `map_backroom`（S：空椅子、休息点、搜查躲藏点）

| 改动 | 位置 | 说明 |
|---|---|---|
| **雷恩的椅子** `chair_backroom_seat`（机制 §4.3 名字） | (12,8) | 状态 `absent → empty → occupied`：第 1 段末古斯拉出来一把（`empty`，第 7 段 B 线暗语让雷恩走向它），尾声雷恩坐上（`occupied`）。**不和 (9,6) 的主持人空位冲突**，那把仍空。见 §0.5 第 2 条 |
| 雷恩入座点 `spawn_backroom_seat_wren` | (12,8) | 与 `spawn_backroom_seat_june` (13,6)、`spawn_backroom_seat_felix` (7,6) 并列；尾声西奥 `spawn_backroom_epilogue` (10,8) 不变 |
| 雷恩第 1 段到访点 `spawn_backroom_wren_arrive` | (3,10) | 后门进来，湿透；古斯站 (18,5) |
| **休息点** `rest_spot_backroom` | (15,7)，站 (15,8) | 机制 §1.4：台球桌东侧一条长椅，15/s。需要一张长椅（美术） |
| 汽水冷柜 `pickup_backroom_soda_cooler` | (16,2)，站 (16,3) | 补满到 3 瓶（机制 §1.5）；**第 1 段菲利克斯递汽水的来源**，也是第 7 段 B 雷恩头痛 82 时的补给 |
| 门 `door_backroom_front` | (19,4) | 第 7 段 A、B 线由剧本打开，费恩、随行从这里进，古斯挡在后屋门口 (18,5) |
| 第 1 段"白车从窗外开过" | — | 后屋没有窗，演出用**光扫过墙面**的过场效果，不加地图对象 |

**第 7 段 B 线躲藏点与搜查点（机制 §4.3 的 ID）**

| ID | 位置 | 容量 | 备注 |
|---|---|---|---|
| `hide_spot_fenn_cabinet` | (5,2) | **2** | 北墙边新增的工具柜（美术）；aide_a 第一个检查 |
| `hide_spot_fenn_pool` | (10,7) | 1 | 台球桌下；aide_b 第一个检查。**第 1 段雷恩躲台球桌下也用它** |
| `hide_spot_fenn_vent` | (14,2) | 1 | 通风口栅格，旧椅子 (15,2) 旁；aide_a 第二个检查 |
| `hide_spot_fenn_bar` | (17,10) | 1 | **后屋没有吧台**，ID 沿用机制，放在纸箱后面（显示名"纸箱后"）；aide_b 第二个检查 |

- 总容量 5（花名册 5 人：雷恩、西奥、琼、菲利克斯、玛琳）。
- NPC：`npc_dr_fenn` (17,5)（和古斯 (18,5) 在前门口说话，不动）；`npc_fenn_aide_a` 起点 (18,3)、`npc_fenn_aide_b` 起点 (18,7)，`watcher: true`，视野沿用 `systems.md` §4.8（60°、5 格、累计 0.8 s）。
- 搜查点（路径对象）：`search_node_1` (6,3)（查柜子，aide_a）、`search_node_2` (10,8)（查台球桌下，aide_b）、`search_node_3` (14,3)（查通风口，aide_a）、`search_node_4` (16,10)（查纸箱后，aide_b）；每点停 4 s。时间轴见机制 §4.3.2（0–18 s 玩家选位、18–36 s 检查、34 s 暗语、44 s `check_fenn`）。
- 雷恩被叫"回到座位"：从她当前的躲藏点走向 `chair_backroom_seat` (12,8)，4 s 内到达；最远躲藏点 (5,2) 到椅子约 11 格，步行 64 px/s 约 2.8 s，够。2 格内按住 interact 2.0 s "握住手"拦下。
- **A 线**：不用躲，不做潜行，只有对白和 `evt_fenn_codeword_light`（脚本演出，菲利克斯握手）。躲藏点保留在地图里。


### 5.4 `map_photo_shop`（S：前店小改，暗房见 §4）

| 改动 | 位置 | 说明 |
|---|---|---|
| `door_photo_shop_darkroom` | (12,1) | 第 1 段起变成可进入的门 → `map_photo_darkroom`；第 3、8 段保持开 |
| `spawn_from_photo_darkroom` | (12,3) | 从暗房出来站在门前 |
| 哈维 `npc_harvey_pike` | (9,4) | 第 3 段递照片（`dlg_ch2_pike_photo` 暂名），第 8 段给 `item_negative_registered` 并递铁盒 |
| 雷恩 | — | 第 1 段到暗房；**第 2 段留在暗房，不可切换**；第 3 段从暗房走出来入队，不是前店固定 NPC |

> 前店"窗帘角"备选方案**已删除**（暗房小图已裁决新增）。


### 5.5 `map_hardware_store`（S）

| 改动 | 位置 | 说明 |
|---|---|---|
| ~~`pickup_hardware_transformer`~~ **已删除** | — | 机制 §4.6.1：`item_transformer` 来源 A 线是玛琳入队时的对白 `give_item`（说服成败都给），**不放地图对象** |
| `trg_hardware_marlene_check` | x13–16,y4–5 | 玛琳柜台前对话触发区（`check_marlene`；A 线 `flag_ch2_sheriff_met` +1） |
| `npc_marlene` | (15,3) | 第 3 段 `flag_marlene_joined` 之后从店里消失（`hide_if_flag`），柜台牌子换成"午饭，马上回来"（装饰） |
| `inspect_hardware_bulbs` | (9,5) | 第二章变体：架子上多了一张"周三取货单"，复述 `clue_red_bulbs`，不新增线索 |


### 5.6 `map_gray_house`（S：B 线夜间小潜行）

第 2 段 B 线：夜里去车库取 `item_daniel_badge`（A 线是露丝在警局当面交；A 线这张图本章不进）。机制 §6.2：复用 `systems.md` §4.8 的人类看守，加一名 `npc_neighbor_watcher`，被发现只是放回街口，可无限重试；拾取的人建议菲利克斯，不强制。

| 改动 | 位置 | 说明 |
|---|---|---|
| 夜间状态 | `props.time_of_day: night` | 露丝夜班不在家，屋里没人，客厅暗 |
| `npc_neighbor_watcher`（`watcher: true`） | (24,20) 人行道，朝向序列 西 → 南 → 东 → 南，每 3 s 转头 | 巡夜的邻居，手里一支手电。扇形 60°、5 格；朝西时覆盖院门 (18–21,19)，朝东/南时覆盖不到。**被发现 = 放回 `spawn_from_main_street`（主街入口），不失败** |
| 小潜行路线 | 主街入口 (37,21) → 人行道西行 → **院门 (19,19) 在他朝东/南时通过** → 前院 y18 西行（距离他 ≥ 5 格后不在视野）→ 后院灌木 `hide_gray_backyard_bush` (2,15) → 后门 `door_gray_back_night` (8,13)（锁，琼给的备用钥匙开，`event_open`）→ 厨房 → 车库 | 也可从前门 `door_gray_front_night` 进（同一把钥匙），所以后院不是唯一路径 |
| `pickup_daniel_badge_garage` | (33,14)，站 (33,13) | 机制 §6.2 ID，`requires_flag: flag_ch1_keep_secret`；杂物箱旁的铁皮工具箱，给 `item_daniel_badge`。`requires_char`（可选）菲利克斯 |
| 夜间锁门（2026-12-15 落地） | 前门 (19,17)、后门 (8,13) | B 线打完电话（`flag_ch2_dads_called`，只在 B 线设）以后，普通门 `door_gray_front` / `door_gray_back`（`skip_if_flag`）换成同格的 `door_gray_front_night` / `door_gray_back_night`（`door_locked` + `event_open`，`requires_flag: flag_ch2_dads_called`）。没钥匙按 E：前门"前门锁着。正门对着街，开锁太显眼。"、后门"后门锁着。"。拿着 `item_gray_spare_key` 时导演开门（开了不再关）。第一章、A 线、B 线打电话前都是原来的普通门 |
| 备用钥匙 `item_gray_spare_key` | — | 切到菲利克斯独自潜入那一刻：琼交钥匙对白 `dlg_ch2_gray_key_handoff`（剧情写，对白里 give）→ 菲利克斯字幕。对白不存在 / 没给时导演直接给 + toast"琼把一把备用钥匙塞给菲利克斯。"。R-2 转到周一上午时收回（不留背包）。前门、后门都能开，后院那条更隐蔽 |
| 车库灯 | `lamp_gray_garage` (34,12) | 第一章的开关；夜里开灯更清楚（不开也能拿） |
| 时长 | | 约 2 分钟（含对话） |

（第一版里"黑色轿车里的看守"已取消，改用机制的巡夜邻居；轿车保持第一章状态。）


### 5.7 `map_forest_edge`（S）

| 改动 | 位置 | 说明 |
|---|---|---|
| 第 9 段站位 | `spawn_forest_ch2_arrive` | 沿用 `spawn_from_main_street` (23,33)，骑车/步行到小屋前 |
| 莉迪亚移动 `spawn_forest_lydia_smoke` ✎ | (28,16) | 莉迪亚从 (29,14) 走到岗亭南侧抽烟；队伍站 `spawn_forest_ch2_team` ✎ (24,18) 附近等她 |
| 对话触发区 `trg_forest_lydia_talk` ✎ | x26–30,y16–18 | 进入后对话；`flag_lydia_badge_shown` 决定她是软还是硬 |
| 工作证 | — | `item_daniel_badge` 在对话中激活，**不放地图对象** |
| `inspect_forest_ch2_ashtray` ✎ | (28,17) | O/H：岗亭旁的铁罐烟灰缸，烟蒂不是莉迪亚的牌子。文案归剧情；不给线索 |
| 东门 | 第三章 | 周三 21:00 的货车交接窗口在**北岭外围东侧**，本章不画；地图上只在 `map_northridge_outskirts` 现实层 (38,13) 附近留一个 `spawn_ch3_east_gate`（占位，第三章用） |

---

## 6. 关卡流程表（段落 → 地图 → 进出点 → 关键对象 → 触发 flag）

> flag 列是剧情清单里的 flag（chapter2 §9.1）+ 标 ✎ 的关卡建议新增。"层"：R 现实、D 暗面。时间：关卡部分的预计游玩，不含对白。

| 段 | 地图（层） | 进出点 | 关键对象 | 触发/设置 flag | 预计 |
|---|---|---|---|---|---|
| 序章 | `map_northridge_outskirts`（D，序章状态） | 起点 `spawn_wren_prologue_start` (32,6) → 排水口 `exit_outskirts_prologue_drain` (13,18) | `door_ecard_prologue`、池下触发 `trg_outskirts_prologue_pool`、红色应急灯 | 设 `flag_ch2_prologue_active`✎；完成设 `flag_ch2_prologue_done` | 2.5 min |
| 1 | `map_backroom`（R）→ `map_photo_darkroom`（R） | 后门 `spawn_backroom_wren_arrive` (3,10)；出门 → 主街 → 照相馆 → 暗房 | `hide_spot_fenn_pool`（雷恩躲台球桌下）、`lamp_backroom_ceiling`（雷恩干扰）、`pickup_backroom_soda_cooler`、`rest_spot_backroom`；暗房 `rest_spot_darkroom`、`pickup_photo_soda_fridge`；末尾古斯拉出 `chair_backroom_seat`（`empty`） | `flag_ch2_start`、`flag_wren_joined`、`flag_ch2_wren_terms`、`flag_ch2_electroscope_built` | 4 min |
| 2 A | `map_main_street`（R）→ `map_police_station`（R） | 主街 (48,5) → 警局 (13,15)（雷恩留在暗房，**不可切换**） | `npc_sheriff_caldwell`、`door_police_evidence`、`npc_ruth_gray` | `flag_ch2_sheriff_met`、`flag_ch2_tuesday_clock`、`flag_ch2_bridge_lead`、`flag_police_evidence_open`✎ | 警局 2.5 min（含主街约 5 min） |
| 2 B | `map_main_street`（R）→ 电话亭 → `map_gray_house`（R，夜） | 后屋 → 主街 (6,7) 被拦 → 电话亭 (13,5) → 格雷家 | `trg_street_sheriff_stop`、`inspect_main_street_phone_booth`（`obj_ch2_call_dad` 激活时升 K）、`npc_neighbor_watcher`、`pickup_daniel_badge_garage` | `flag_ch2_sheriff_cold`、`flag_ch2_bridge_lead`；得 `item_daniel_badge` | 约 6 min |
| 3 | `map_hardware_store`（R）→ `map_photo_shop`/`map_photo_darkroom`（R）→ 回五金店 → 主街后巷、招牌（R） | 主街 (37,5) → (18,5) → (37,5) → 后巷 (32,2) → 招牌 (27,6) | `trg_hardware_marlene_check`（`check_marlene`）、`npc_harvey_pike`（照片）、`door_pry_soda_box`、`device_soda_transformer`、`device_soda_neon`、`gate_main_street_soda` | `flag_marlene_joined`、`flag_soda_box_open`、`flag_soda_transformer_fitted`、`flag_soda_sign_fixed`、`flag_ch2_gate_soda_open`；`item_transformer` 由对白给 | 5 min |
| 4 | `map_main_street`（D） | 入口 (27,6) → 西南 (4,17) 门框 → 撬木板 + 推开 → 折返北上到电话亭 (13,5) → 回出口 (4,19) | 窥视教学 `trg_main_dark_peek_teach`、`door_frame_dark`、`door_pry_main_dark_boards`、`afterimage_main_dark_park`、`afterimage_main_dark_pushdemo`、暗面电话亭、`pickup_main_dark_soda`；分队面板：菲利克斯 `force_roster` 留守 | `flag_ch2_dark_shove_done`、`flag_ch2_booth_call`、`flag_dark_main_street_done`；`clue_dark_booth_call`；货车撤走 | 5 min |
| 5 | `map_river_bridge`（D → R） | 主街 (4,19) → 河湾桥 (5,2) → 信号灯 (12,9) → 现实同位置；菲利克斯 `support_spawn` (8,9) | `gate_river_signal`（`broken → open → spent`）、`inspect_river_film_main`、龛 n1/n2、天桥、`trg_bridge_gap_view`、`call_bridge`、`monster_bridge_mass`、`afterimage_bridge_1/2/3`、`noise_river_rail_bell`、`pickup_bridge_soda` | `flag_river_film_seen`✎、`flag_ch2_bridge_gap_view`、`flag_ch2_bridge_chase`、`flag_ch2_bridge_responded`（可选）、`flag_ch2_wren_overload`、`flag_gate_river_signal_open`、`flag_ch2_bridge_revealed`；`clue_1982_bridge_film` | 7 min |
| 6 | `map_library`（R） | 主街 (62,5) → 图书馆 (9,11) | `npc_june_mother`、`inspect_library_microfilm`（12 帧 Modal）、`inspect_library_calendar`（K） | `flag_deduced_bridge_people`、`flag_deduced_wednesday`；`clue_microfilm_seven_staff`、`clue_microfilm_wednesday_tests`、`clue_halloween_calendar` | 3 min |
| 7 A | `map_backroom`（R） | 前门 (19,4) 开 | 警长、费恩（从前门入）、古斯 (18,5) | `flag_ch2_fenn_visited`、`flag_theo_shows_fingers`；`clue_fenn_card` | 3 min |
| 7 B | `map_backroom`（R，现实潜行） | 同上 | `hide_spot_fenn_cabinet/pool/vent/bar`（容量 5）、`search_node_1..4`、`npc_dr_fenn`、`npc_fenn_aide_a/b`、`check_fenn`、`chair_backroom_seat`（暗语 → 握手） | `flag_ch2_fenn_visited`、`flag_fenn_saw_fingers`（失败时）、`flag_ch2_fenn_search_done`、`flag_theo_shows_fingers`、`flag_ch2_wren_held_by_<char_id>`；`var_ch2_fenn_exposed` | 3 min |
| 8 | `map_photo_darkroom`（R） | 前店 (12,1) → 暗房 (6,7) | `device_enlarger`、`lamp_photo_safe_red`、`inspect_photo_cabinet`、`pickup_photo_soda_fridge`、`peek_ghost_follower`（程序生成） | `flag_ch2_follower_seen`、`flag_negative_burned`、`flag_afterimage_follower_gone`、`flag_has_daniel_plates` | 3 min |
| 9 | `map_forest_edge`（R） | 主街东北土路 (58,0) → 松林南端 (23,33) → 岗亭南 (28,16) | 莉迪亚站位、`trg_forest_lydia_talk` | `flag_ch2_lydia_ally`、`flag_wren_refused_trade`；`clue_wednesday_window` | 4 min |
| 尾声 | `map_backroom`（R） | 后门 | `chair_backroom_seat`（`empty → occupied`） | `flag_ch2_complete`、`flag_wren_character_card`、`flag_ch2_backroom_chair_wren`✎ | 2 min |

**路线总览**（地图连通，没有新的难绕路）：后屋 ↔ 主街 ↔（警局 / 图书馆 / 照相馆 ↔ 暗房 / 五金店 / 格雷家 / 学校 / 松林 ↔ 外围 / 河湾桥）。

**主街的新出口会不会让指引箭头出问题**：`check_guides.mjs` 用地图出入口连通关系找路，新增的 6 个出口都进了邻接表，Tiled 阶段要跑一遍确认箭头方向。

---

## 7. 给美术的瓦片和物件需求清单（英文，具体物件）

> 命名建议沿用现有 manifest 的 `tiles_<set>` / `st_<object_id>_<state>` 约定（GDD §11 #58）。**图里不放可读文字**。整图背景尺寸 = 地图格数 × 64 px（GDD §11 #55）。所有"暗面版"可复用现实图 + 程序滤镜，除非特别说明。

### 7.0 本轮必补项（2026-12-09 用户裁决后，美术请优先确认）

| # | 项目 | 要求 |
|---|---|---|
| 1 | **暗房小图 `map_photo_darkroom`**（12×8） | 见 §7.4。背景现实层 12×8 格（每格 64 px → 768×512）；暗面用现实图 + 滤镜。另需放大机三态、红灯、休息点、冰箱、铁盒柜状态图 |
| 2 | **货车的"在场"和"离开"两个状态** | 主街西南角 (2–7,16–18)：`blocker_main_van_a/b` 两辆白色货车 + 木马栏路障 + 两个锥桶 = "在场"；同一位置空砂石地 + 轮胎印 = "离开"；暗面里不画货车，只画门框 `door_frame_dark` 和木板 |
| 3 | **图书馆招牌与立面** | 主街北侧 x60–63（4 格宽）：红砖立面、拱形双开门、圆窗、一块吊着的"翻开的书"图形招牌（无字）、绿色遮阳篷；门开/关两帧；`sign_library` |
| 4 | **铁路铃 `noise_river_rail_bell`** | 河湾桥西岸北侧信号杆 (11,5)：一只锈蚀的铸铁铃挂在细铁杆顶端，下面一根拉绳；现实层和暗面层各一张；状态 `idle` 和 `ring`（摆动 2–3 帧，暗面里伴一圈声波由程序画） |
| 5 | 机制/关卡新增的小物件 | 后屋：`rest_spot_backroom`（长椅）、`hide_spot_fenn_cabinet`（工具柜，开/关）、通风口栅格、`pickup_backroom_soda_cooler`；图书馆：北墙挂历（10 月 31 日用红笔圈过，图里不放可读文字，只画红圈）、阅读器两态；河湾桥：信号灯三态（`broken`、`open`、`spent`）两层各一套；主街：木板两态、`device_soda_neon` 状态图；格雷家：夜间版与铁皮工具箱；缩微胶片 12 帧特写 `cu_mf_f01…f12`（图里无字，文字由程序叠上） |


### 7.1 `map_police_station` (28×16, real only; dark = same image, program-tinted)

- Floor: scuffed linoleum, light grey-green; wall: cream painted plaster with a darker wainscot band; ceiling fluorescent tube lamps.
- Front desk: a long wooden counter 7 tiles wide with a service bell on the right end; wire in-tray and a rotary desk phone behind it.
- Waiting area: three-seat wooden bench, a wall corkboard with overlapping notices (dog-lost flyers, a new curling missing-person flyer), a coat rack.
- Holding cell in the NW corner: steel bar front with an open door, a cot with a folded grey blanket, a thermos and a paper cup on the floor.
- Radio shelf: a bulky police scanner with a coiled cord, a ceramic mug beside it.
- Sheriff's office: a heavy wooden desk with a green-shaded banker lamp, a swivel chair (empty state and occupied state), two visitor chairs, a filing cabinet row, a wall map of a small town with red pins, framed county map, a coat on a hook.
- Evidence room: steel shelving rows with cardboard boxes and tagged paper bags, a locker cage, an empty coat hook on the far wall with a damp ring on the floor below it; door in two states (`closed` locked, `open`).
- Door to street (double glass, "open" and "closed" frames), welcome mat.

### 7.2 `map_river_bridge` (64×26, real + dark both needed)

**Real layer**
- A long steel truss railway bridge over a wide muddy river at dusk, deck 3 tiles wide with two rails and wooden sleepers, steel girders along both sides; west bank: gravel bridgehead plaza, a railway signal gantry with a single lamp, a small signal control box, overgrown weeds; east bank: a railway tunnel mouth with a padlocked iron gate, a broken guardrail on the east end of the bridge with skid marks and patched wire.
- River water, bank grass, tall dry reeds, bushes (3 bush variants for the west bank), scattered railway ballast.
- Carved initials on a bridge rail (decor, 2 initial pairs at tiny size).

**Dark layer**
- The same bridge but **broken in the middle**: a 6-tile gap in the deck, the torn deck edges look like a ripped strip of film; the river is a slowly unrolling strip of film with sprocket holes, dark and glossy; girders have a faint negative-colour look.
- Maintenance catwalk under the deck (8 tiles long, 2 wide) with a ladder opening, hanging strands of developed film (three clusters, one with readable frames at close-up, no text), pegs and clips holding them, drip stains.
- Two inspection niches on the north rail (1-tile alcoves with a rusty ladder rung and cobwebs).
- Signal gantry: a red lamp that is a dim dead red fog; signal state images `st_gate_river_signal_broken` / `_open` (+ `_unstable` optional) in both real and dark versions: broken = grey cracked lens, open = steady red glow with a 24 px-radius halo.
- West bank dark: bushes that look like frosted wire, moss patches (photo-sensitive moss), a rusted bell on a post (the `noise_river_rail_bell` object, with a swing animation).
- **Bridge mass** (monster_bridge_mass): a huge body lying across the gap as if it were the missing deck, made of dozens of overlapping transparent human figures, each with a blurred face; it spans 6 tiles wide × 5 tiles tall; show 3 states: `rest`, `turning` (heads rotate, all figures sharpen), `rest_dim`. No gore, no open-mouth faces.
- **Ghost stream** (env_ghost_stream): small looping animation of 8–10 translucent afterimage figures walking in a line toward the gap and stepping onto the mass's back; low contrast, east side of the gap.

### 7.3 `map_library` (20×12, real only)

- Warm wooden floor, green-painted plaster wall, high windows with venetian blinds, a hanging pendant lamp.
- Circulation desk with a date-stamp, an ink pad and a wooden card tray; a "returns" cart.
- Tall bookshelves in dark oak (north wall row + two freestanding rows), a reading table with four chairs, a green-glass reading lamp.
- Microfilm reader: a boxy grey-beige machine with a hood, a glowing screen, a film reel on the side, a rotary knob; two states: off, on with a blurred newspaper page.
- A wooden film-box cabinet with 20+ small labelled drawers (one drawer open and empty).
- Card catalogue cabinet: 24 small drawers with brass handle plates.
- Children's corner: a low shelf with colourful spines, a round rug, a tiny chair, a child's pencil drawing of a row of small figures pinned on a board.

### 7.4 `map_photo_darkroom` (12×8, real only)

- Small windowless room with black-painted walls, a rubber floor mat, a red safe lamp on the ceiling casting red light (state images `lamp_photo_safe_red_on/off`).
- Workbench with three chemical trays (developer, stop, fixer), tongs, a film-developing tank, a timer clock.
- **Photographic enlarger** on a bench: a column with a lamp housing; states: `lamp_dead` (cracked bulb), `lamp_fixed` (bulb in place), `exposed` (blinding white glare).  Object ID `device_enlarger`; the enlarger states are `lamp_broken`, `lamp_weak` (dim bulb), `overbright` (blinding glare for 6 s) and the loaded-film overlay (a negative strip held in the carrier).
- Rope line with clothes pegs holding wet prints (mostly foggy, one with a faint human shape).
- A camp cot with a wool blanket and a folded yellow rain jacket on a hook next to it (do not write "Wren's"; just an object), a thermos and a soda bottle.
- A small refrigerator with a pull-handle, a cabinet with an old iron box inside (box closed/open states).
- Door to the front shop, with a "light on" sign (graphic only, no text).

### 7.5 Reused maps — new / changed items

**`map_main_street`**
- **Two white work vans** parked nose to tail at the SW (2×3 tiles each, one facing north, one south), a wooden sawhorse barrier with a striped board and two traffic cones between them; `blocker_main_van_a/b`; "vans gone" variant of the same spot (empty gravel, tyre tracks).
- **Dirt road** (2 tiles wide) through the park at x4–5, with wheel ruts, leading to a south gap in the tree line.
- **Dark door frame**: a standalone black-mirror door frame standing in the barrier line, partly translucent ("not fully developed"); 1 tile wide, 2 tiles tall, two states: `closed` (dim), `lit` (faint rim glow when the party is near).
- **Wooden boards**: a stack of nailed planks across the dirt road in the dark layer, `door_pry_main_dark_boards`, states `nailed` and `pried` (planks fallen aside).
- **Soda alley**: a 1-tile-wide gap between two shop facades, 4 tiles deep, brick walls, a rusty fire-escape ladder, a trash can, and at the far end a **grey electrical breaker cabinet** with welded iron strips (`welded`, `pried_open` with strips snapped, `open` with panel hanging and burnt transformer visible; `fixed` with a new transformer and a green status light).
- **Soda sign neon**: new states for `sign_soda` and `gate_main_street_soda`: `unstable` (flickering, half tubes dead), `open` (all tubes steady red with a halo); both real and dark versions (dark: reverse-colour glow); also a "tubes marked" overlay (a small paper tag stuck on the tube).
- **Library facade** (x60–63, 4 tiles wide): red brick, arched double door, a small round window, hanging sign graphic (a stylised open book, no text), green awning. Replace the four trees there.
- **Police door** open/closed states (the facade already exists).
- **Dark phone booth**: the existing dark booth decor plus a ring animation (receiver lifting and a faint ripple), `inspect_main_street_dark_booth`.
- Optional evening backdrop and a dusk colour grade for segments 4–6.

**`map_northridge_outskirts` (prologue state)**
- A low concrete security wall across the compound (38 tiles) with a single **electronic gate door** (grey steel, card reader with a red light; states `locked`, `open`); red emergency strobe lamps (6, on/off), a rusty drain grate in the fence line (`exit_outskirts_prologue_drain`, states `closed`, `open`) with a dark crawl opening; the fence solid-in-prologue version.

**`map_backroom`**
- **Wooden chair** matching the existing set, in three states: `absent` (no chair), `carried_in` (a chair being carried, optional animation), `occupied` (a small wet-haired girl sitting, can be a separate sprite).
- **Soda cooler**: a squat red chest cooler with a sliding lid and bottle caps on top; `lamp_backroom_ceiling` flicker state (already exists).
- **Wooden tool cabinet** on the north wall (closed/open), a **wall vent grille** (open/closed), the pool table underside with a tablecloth fringe, crates seen from behind.

**`map_photo_shop`**
- Change the north door to a light-trap door with a black curtain flap (two states: closed, open), a "darkroom in use" sign graphic (no text).

**`map_hardware_store`**
- (The transformer is **no longer a shelf prop** — `item_transformer` is given by dialogue — so only an inventory icon is needed.) A delivery slip clipped to the bulb shelf, a "back soon" sign on the counter.

**`map_gray_house`**
- Night variants of living room, kitchen, garage (darker, lamp-lit spots), a small **tin tool box** on the garage floor next to the crates (`pickup_daniel_badge_garage`), a neighbour standing on the pavement holding a torch (`npc_neighbor_watcher`, adult sprite, 4 facing directions at least W/S/E, a visible 60° torch cone drawn by the program), night street lamp pool.

**`map_forest_edge`**
- Rusty tin ashtray beside the guard booth (`inspect_forest_ch2_ashtray`), a folding chair by the booth, a guard booth smoke wisp (optional).

### 7.6 Close-ups (for the existing close-up system, no readable text)

Already in the story outline §8.3 and the art session's list; level-side additions: the river catwalk film strand close-up (4 frames: seven figures with cables, the bridge deck rising, an empty bridge, a man with a camera looking back); microfilm page 1–4 close-ups; the kid's pencil drawing of a row of small figures; the police evidence-room empty coat hook; the card-catalogue drawer with one card struck through.

### 7.7 Tile needs (if tile pipeline is used for Tiled maps instead of whole backgrounds)

| Tileset | Needed tiles |
|---|---|
| `tiles_police` | linoleum floor, plaster wall + wainscot, counter piece, bench, filing cabinet, shelf rack, bars, cell cot, desk, chair |
| `tiles_river` | water, film-water (dark), bank grass/gravel, truss girder, deck plank, rail pair, catwalk grating, ladder, signal gantry, signal box, torn-deck edge (dark), niche |
| `tiles_library` | wood floor, bookshelf (3 variants), reading table, chair, catalogue drawer block, microfilm reader, film cabinet, kid rug |
| `tiles_darkroom` | black wall, rubber floor, workbench, trays, enlarger, cot, fridge, cabinet |
| `tiles_main_street` (add) | dirt path, alley gap with ladder, breaker box states, van pair, sawhorse, library facade |
| `tiles_northridge` (add) | concrete wall segment, e-gate door, drain grate, red lamp |

---

## 8. 需要程序/机制配合的事（关卡侧列清单，不改代码）

| # | 事项 | 说明 |
|---|---|---|
| 1 | `hide_if_flag` / `skip_if_flag` | 对象（NPC、障碍、叠影、门）按 flag 隐藏，与第一章 `requires_flag` 对称：货车 `blocker_main_van_*`、哈维/玛琳站位、序章状态下叠影、`obj_sheriff_folder` |
| 2 | 地图状态变体 | 序章状态：`flag_ch2_prologue_active` 下同一地图叠加横墙、实心铁丝网、电子门、关掉叠影（§5.2）。建议做成"state 覆盖层"而不是另一张图 |
| 3 | `door_pry` 对象类型 | `data_schema` §10 没有。建议：`type: door_pry`，属性 `pry_s: 2`、`noise_radius: 64`、`sync`、`open`；按住 interact 2 s |
| 4 | `door_frame_dark` | 已有类型；本章用 2 格竖排单列，需要暗面碰撞开、现实碰撞合 |
| 5 | 脚本叠影生成 | `afterimage_main_dark_pushdemo` 由导演生成（`afterimage_bridge_3` 由 `requires_flag` 生成）（`spawnMapMonster`），`scripted_chase` |
| 6 | `shared` 噪声对象 | 现实层弹弓击中 → 暗面同位置响（`noise_river_rail_bell`）；与 `systems.md` §4.1 "现实声音不传到暗面，除非是 shared 对象本身的动作"一致 |
| 7 | 暗面队伍上限 4 | 进红光点时选 4 人（第 4、5 段）；超员的留在现实层（跟随改待命） |
| 8 | 新出口与 `check_guides.mjs` | 主街新增 3 个出口、`map_river_bridge`、`map_police_station`、`map_library`、`map_photo_darkroom` 都要进邻接表 |
| 9 | 序章横墙/铁丝网/应急灯 | 若不做状态覆盖层，备选：序章单独一张 `map_northridge_outskirts_prologue` |
| 10 | 对象字段 `layer: dark` + `sync: layer_only` | 本章大量暗面独有对象（龛、天桥、木板、门框）沿用第一章的写法 |
| 11 | 【不要应答】 | 区域触发 `trg_river_no_reply_zone`：区域内合唱期间，interact/对讲机/对话 → 触发"应答"事件；对讲机、对话暂停都不在区域内弹窗，需要程序在这些入口加判断 |
| 12 | 现实潜行（B 线第 7 段） | 4 个扫视位、`check_fenn`、一次性 QTE（握手）；只用于一个场景 |
| 13 | `support_spawn` 地图属性 | `map_river_bridge` 带 `support_spawn: spawn_river_felix_real`，机制 §3.3 |
| 14 | 新对象类型 | `rest_spot`、`call_zone`（只允许 `map_river_bridge`）、`peek_ghost`（程序生成，不放地图）；`door_pry` 补 `variant`（`bars`） |
| 15 | `device` 状态机 | `device_enlarger`（`lamp_broken → lamp_weak`、`loaded`、`dose`）、`device_soda_transformer`（`repair_requires_item`）、`device_soda_neon` |
| 16 | `gate` 第三态 `spent` | `gate_river_signal`：全队过红光点 3 s 后进入，等同 `closed` |

---

## 9. 待主会话裁决

> 每条附推荐。"待裁决"全部是**关卡会话想做但需要别的会话/主会话确认**的事，或**大纲/机制没写清楚**的地方；不改剧情和机制文档。

| # | 问题 | 推荐 | 影响 |
|---|---|---|---|
| 1 | **要不要新增第 4 张小图 `map_photo_darkroom`（12×8）**。大纲 §7.2 说 3 张新图；但大纲又要求"雷恩落脚照相馆暗房、红色安全灯"和第 8 段放大机谜题，而现有 `map_photo_shop` 的暗房只是北墙上的一扇锁着的门，前店没有位置，向北扩会让第一章坐标全部错位 | **加**。12×8，S 工作量，不动第一章；备选：前店 SW 角窗帘围成"临时暗室"（§5.4），最省工但不合常理 | 美术多一张小图；若不加，§4 作废，改 §5.4 备选 |
| 2 | **菲利克斯 5.4 的"对岸"弹弓**。大纲写"从对岸引开另一只"，但本章他在现实层待命，暗面里到不了对岸，而且主街货车撤走后才能到河湾桥现实层 | 改成"**西岸北侧**用 `shared` 铁路铃引开 B"（§2.7）。他在现实西岸 (8,9)，铃在 (11,5)，80 px 内 | 大纲文字小改（剧情） |
| 3 | **现实层货车何时撤走**。大纲 §3 第 4 段只说"被货车封了"，没写什么时候撤 | `flag_dark_main_street_done` 后撤走（"傍晚换班"），这样第 5 段菲利克斯能到现实西岸，第 5.4 之后全队能走回主街 | 美术做货车 + "货车离开"两个状态 |
| 4 | **河湾路在主街的位置**。大纲只说"主街的延伸" | 放在**主街西南角**（x4–5，y14–19，南缘出口），而不是东端：东端已有学校出口，北端是店面；西南角地理上靠近格雷家，也不影响现有出口 | 主街公园要改一小块，原 (3,16) 松树移走 |
| 5 | **第 4 段小节顺序** | 按地理排序：入口 → 窥视教学 → 暗面电话 → 门框 → 撬棍 → 出口（大纲是 门框 → 窥视 → 撬棍 → 电话）。内容不变，只调顺序 | 剧情小改（小节编号） |
| 6 | **`door_pry` 对象类型** | 机制定义：2 s 按住、64 px 声波、可 `shared`（暗面撬开现实也开）；放进 `data_schema` §10 | 机制/程序 |
| 7 | **玛琳"推开叠影"的教学** | 撬开木板后导演生成一只剧本叠影（CHASE）冲向队伍，**强制**玛琳教学；机制确认 R 推开在 `SCRIPTED_CHASE` 下也有效，且 4 人单列走廊里有足够距离 | 机制 |
| 8 | **大型干扰要不要有 2 s 读条**（点亮信号灯） | 要。现有规则干扰是瞬发，但第 5.4 段需要"追兵逼近时她在读条、玛琳推开"的紧张感；读条期间她不能动，被打断不会头痛（只取消） | 机制 `ability_emp` 加字段 `channel_s` |
| 9 | **现实层待命者能否通过 `shared` 噪声对象影响暗面**（弹弓打铃） | 能。对象 `sync: shared`，现实命中 → 暗面同位置 80 px 声波；这是 `systems.md` §4.1 已有的"shared 对象本身的动作" | 机制确认 |
| 10 | **【不要应答】的精确规则** | §2.6：区域 x17–27,y9–17；算应答 = 对话/interact/对讲机/下指令；移动、拍照不算；应答后果 = 立刻转头进入追逐，头痛 +40；不应答 = 多约 20 s 躲避时间，结束时头痛 100 透支，同样进追逐。**两条路都进追逐**，奖励是时间和较低头痛 | 机制（规则）、关卡 |
| 11 | **序章的状态覆盖**：用同一张图的"序章状态"（关闭叠影、加横墙、实心铁丝网、电子门） | 采纳，不另存地图（GDD §10：旧图在原目录加状态）。程序要支持对象 `skip_if_flag` / `requires_flag` 两个方向 | 程序 |
| 12 | **缺的线索/道具 ID**：缩微胶片（已统一为 `clue_microfilm_seven_staff`、`clue_microfilm_wednesday_tests`、`clue_halloween_calendar`）、第 8 段"那卷底片"（暂名 `item_final_roll`，应该是第一章尾声冲洗的那一卷）、丹尼尔底板（`item_daniel_plates`）、B 线车库工作证的位置 | 剧情登记（大纲 §9 清单里没有这些）；关卡先用暂名 | 剧情 |
| 13 | **新增室内图（警局、图书馆、暗房）的暗面背景** | 不画。数据层保持克隆，标 `dark_unplayable: true`，暗面背景用现实图 + 程序滤镜，防止没进过的图占美术工作量 | 美术省 3–4 张背景 |
| 14 | **图书馆在主街的位置**：大纲没给 | 北侧 x60–63（原来是四棵树），不占现有出口；招牌需要新图 | 美术 |
| 15 | **B 线现实潜行的规则**：`systems.md` §4.8 只定义一个站着转头的看守 | 用"4 个扫视位 + 5 个躲藏点 + `check_fenn`"的简化版（§5.3）；雷恩被叫回座位是一次性 QTE（菲利克斯 3 s 内按 E 握手） | 机制确认；只在这一个场景用，不泛化 |
| 16 | **格雷家夜间小潜行的看守**：大纲没写有人守 | 黑色轿车里一名人类看守，只覆盖前院西角；也允许从前门（需钥匙对白）进入，小潜行不是唯一路径，**失败只放回院门** | 剧情确认轿车里有人（第一章有黑色轿车） |
| 17 | **汽水招牌三步顺序** | 弱约束：箱 → 变压器 → 干扰；前两步顺序不限，最后一步必须在前两步之后。保底：任何一步卡住，琼的提示按目标 3 级走 | 机制（提示） |
| 18 | **警局门在 B 线锁死到何时** | B 线整章锁；A 线 seg 2 后保持开着（无内容） | 关卡 |
| 19 | **可砍的内容** | 总时长压力大时，先砍：图书馆 K 点的翻页 4 页压到 2 页、河湾桥天桥上两个 O 底片、B 线格雷家小潜行（改成对白给工作证）。**不要砍**：龛、桥面 A 线、合唱、信号灯 | 时长 |

---

### 9.1 裁决记录

**已裁决（2026-12-09，用户：全部照推荐）**：上表 19 条全部采纳，机制会话 `ch2_mechanics` §10 的 21 条和美术会话 9 条也全部采纳。随之的改动：

| 原条目 | 落地 |
|---|---|
| #1 暗房小图 | `map_photo_darkroom` 确定新增，§4 转为正式方案，§5.4 备选已删 |
| #2 菲利克斯的"对岸" | 改为现实西岸打铃（`noise_river_rail_bell` (11,5)，菲利克斯 (8,9)） |
| #3 货车撤走时间 | `flag_dark_main_street_done` 之后撤；理由改为"第 5.4 段后全队能走回主街"（菲利克斯走 `support_spawn`） |
| #5 第 4 段小节顺序 | **作废**：机制 §4.2 要求推开教学之后才响电话，所以恢复大纲原序（§5.1.3） |
| #8 读条 | 保留建议 2 s 读条；机制 §4.6.3 的追击叠影被脚本定住 6 s，所以读条不会被打断 |
| #10 【不要应答】 | 按机制 §4.1：应答只产生 96 px 声波、不直接追逐；第 4 声脚本转头 |
| #12 缺的 ID | 缩微胶片 `clue_microfilm_seven_staff`、`clue_microfilm_wednesday_tests`、`clue_halloween_calendar`（`inspect_library_calendar`，K）；底片 `item_negative_registered`；底板 `item_daniel_plates`；B 线工作证 `pickup_daniel_badge_garage` |
| #15 B 线现实潜行、#16 车库潜行 | 用机制 ID（`hide_spot_fenn_*`、`npc_neighbor_watcher`），取代本文第一版的"轿车里的看守" |
| #17 汽水三步 | 顺序固定（机制 §4.6.1），取代"弱约束" |

其余条目（#4、#6、#7、#9、#11、#13、#14、#18、#19）按原推荐执行。同步过程中新发现的 4 个小问题见 §0.5。

---


## 10. 时长核对（关卡部分）

| 段 | 大纲 | 本文关卡预计 | 说明 |
|---|---|---|---|
| 序章 | 2.5 | 2.5 | 8 s 步行 + 演出 |
| 1 | 4 | 4（含暗房落脚 1 min） | |
| 2 A | 5 | 5（警局 2.5 + 主街 2.5） | |
| 2 B | 5 | 6 | 比 A 长约 1 分钟（格雷家小潜行 + 电话），可砍小潜行（#19） |
| 3 | 5 | 5 | 五金 → 照相馆 → 五金 → 后巷 → 招牌，4 次跑图，约 3 s/次骑车 |
| 4 | 5 | 5 | 路线 35 格 + 教学 |
| 5 | 7 | 7 | 见 §2.9 |
| 6 | 3 | 3 | |
| 7 | 3 | 3（B 线略长） | |
| 8 | 3 | 3 | |
| 9 | 4 | 4 | |
| 尾声 | 2 | 2 | |
| **合计** | **43** | **约 43–44** | B 线多 1 分钟，其余吻合 |

---

## 附录：本文使用的 ID 速查

- 新地图：`map_police_station`、`map_river_bridge`、`map_library`、`map_photo_darkroom`
- 红光点：`gate_main_street_soda`（`unstable → open`）、`gate_river_signal`（`broken → open → spent`）
- 新叠影：`afterimage_main_dark_park`、`afterimage_main_dark_pushdemo`、`afterimage_bridge_1/2/3`；剧本道具 `monster_bridge_mass`
- 关键门/机关：`door_frame_dark`、`door_pry_main_dark_boards`、`door_pry_soda_box`、`door_police_evidence`、`door_ecard_prologue`、`call_bridge`
- 躲藏点：`hide_river_bush_w1/w2/w3`、`hide_river_niche_n1/n2`、`hide_spot_fenn_cabinet/pool/vent/bar`
- 休息点：`rest_spot_backroom`、`rest_spot_darkroom`
- 椅子：`chair_backroom_seat`
- 线索/道具：`clue_microfilm_seven_staff`、`clue_microfilm_wednesday_tests`、`clue_halloween_calendar`、`item_negative_registered`、`item_daniel_plates`
- 关卡新增 flag（✎）：`flag_ch2_prologue_active`、`flag_police_evidence_open`、`flag_river_film_seen`、`flag_library_calendar_seen`、`flag_ch2_backroom_chair_wren`（其余 flag 用机制 §8 的命名）
