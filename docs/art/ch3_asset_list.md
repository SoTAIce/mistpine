# 第三章美术出图清单

> 美术会话产出，2026-12-23（PST）。依据：`docs/levels/ch3_levels.md`（裁决落地 + §7）、`docs/story/chapter3.md` §7.3、`docs/mechanics/ch3_mechanics.md` §11。
> 出图规矩照 `ch2_asset_list.md`：只用全局 `img-gen`；英文描述、具体物件、1984 American small town；不写作品名；图里没有可读文字；端点和 key 不进仓库。
> 批次：**一** = 序章和第 1～4 段（本轮出图）；**二** = 第 5～7 段；**三** = 第 8、9 段和尾声。二、三批本轮只列清单。
> 优先级：**P0** 主线必需 / 别人依赖；**P1** 主线需要；**P2** 可选。
> key 以 `public/assets/manifest.json` 为准；出图后每条的尺寸、锚点和 `note` 写进 manifest。

## 0. 约定

- 通用画风前缀 `S` 和参考图沿用 `ch2_asset_list.md` §0.1。
- 场景物件：每格 64 px，`display` = 像素 / 4。下表"格"是关卡坐标，"底中"= 图的底边中点对齐该处，"左上"= 图的左上角对齐该处（`origin [0,0]`）。精确锚点以 manifest 的 `anchor` 字段为准。
- 致敬自查：没有水箱、玻璃柱、漂浮的人、蒙眼、藤蔓、黏液、墙上的裂口；万圣夜不画任何变装造型。

## 1. 第一批

**状态（2026-12-23）**：下面 1.1～1.4 的 P0、P1 全部出图入库；1.5 的 P2 没出。总览图 `ch3_b1_overview.png`。位置字段是 manifest 的 `origin` + `bg_px`。

### 1.1 过场和界面

| key | 级 | 尺寸 | 描述（英文） | 用途 |
|---|---|---|---|---|
| `cg_ch3_prologue_membrane` | P0 | 1536×864 | From inside a thin translucent membrane looking out: a boy's hand holding a stick of chalk and eighteen chalk tally marks on the membrane; beyond it a blurred round concrete hall with a ring of small red caged bulbs, a half-ring of empty high-backed chairs, and long film strips hanging to the floor, seven carrying faint negative images of standing figures and an eighth empty. No floating figures, no tank. | 序章 |
| `ui_symbol_card_key` `_lamp` `_hand` `_tower` `_eye` `_bear` | P0 | 128×160 × 6 | Six kraft cardboard cards with one chalk-dark hand-drawn symbol each: a key, a table lamp, an open hand, a stone tower, an eye, a sitting bear. Same style as `cu_ezra_spell_cards`. | 序章符号牌（`SymbolPickModal`） |
| `ui_darkroom_trays` | P1 | 1536×1024 | Three developing trays side by side seen from slightly above under a red safelight, tongs, empty liquid. manifest `trays` = 三个盘子的矩形（显影 / 停显 / 定影） | 第 2.1 段小冲洗 |
| `ui_darkroom_print` | P1 | 768×576 | A black-and-white contact print of seven small portraits of people in white lab coats standing at a bridge railing, smiling at the camera; no text. | 小冲洗里浮出的图像（程序做渐显、泛黄） |
| `ui_lock_toolbox` | P1 | 768×1024 | Front view of a steel toolbox lid with a four-window combination lock and a blank twelve-key pad. manifest `digits`（4）和 `keys`（12，顺序 1 2 3 / 4 5 6 / 7 8 9 / * 0 #） | 第 2.2 段密码锁（`LockModal`） |

**现有 `sym_*` 能不能用**：`tiles_dark_chalk_symbols` 有 key / lamp / hand / tower / eye（16×16 粉笔瓦片），**没有 bear**；`icon_card_*` 是 16×16 物品图标。两者做"点牌"界面都太小，所以另出 6 张牌。薄膜上的 `symbol_slots` 只画正确的 key / hand / lamp，继续用现有瓦片，不需要 bear。

### 1.2 外围东门（第 4 段，现实层叠加，`flag_ch3_start` 期间显示）

背景图不改。

| key | 级 | 位置（格） | 描述 | 说明 |
|---|---|---|---|---|
| `st_gate_ch3_east_open` / `_closed` | P0 | x39,y15–17 | Chain-link sliding gate on a rail in the east tree line, small gatehouse hut, red-and-white barrier arm. | 不透明补丁贴图（边缘羽化），左上锚定 |
| `prop_ch3_container_west` | P0 | x1–14,y12–14 | Shipping containers, rust red / faded blue / grey. | 一张整图，底中 |
| `prop_ch3_container_row_back` | P0 | x20–33,y12 | 同上，一排 | 底边在 y13 线，单独排序（壁龛里的人要画在它前面） |
| `prop_ch3_container_a` `_b` | P0 | x20–22 / x26–28，y13–14 | 同上，3×2 模块 | 底边在 y15 线 |
| `prop_ch3_container_c` | P0 | x32–33,y13–14 | 同上，2×2 模块 | 同上 |
| `prop_ch3_truck_box` | P0 | x30–32,y9–10 | A parked box truck, rear doors open, loading ramp, pallets. | 静态遮挡；左右各宽出碰撞 0.5 格 |
| `prop_ch3_crates_a` | P0 | (14,9)、(24,3)、(29,11) 起各 2×1 | Wooden crate stacks. | 三处共用 |
| `prop_ch3_crates_b` | P1 | (27–28,11) 一带 | 2×2 木箱堆 | 备用 |
| `st_device_pry_pump_house_closed` / `_open` | P0 | (32,5) | Pump-house steel door with a welded latch; forced open with a bent hasp. | 关卡文档里叫 `prop_ch3_pump_door_open`；按物件 id 命名。不透明补丁 |
| `st_searchlight_ch3_yard_on` / `_off` | P0 | pivot (30,4) | A searchlight head on a short roof post. 光束由程序画 | **不复用** `st_lamp_forest_floodlight_*`：那是带草根的松林木杆，叠在屋顶上像插在墙上 |
| `prop_ch3_drain_open` | P0 | (13,18) | A drain grate in the chain-link fence hinged open, dark crawl hole. | 第 9 段用，先出 |
| `st_noise_ch3_bucket_lane_idle` / `_ring`、`st_noise_ch3_bucket_field_idle` / `_ring` | P0 | (35,16)、(20,6) | A dented galvanized steel bucket; ringing with motion arcs. | 关卡有对象、§7 美术清单漏了；两处同图 |

### 1.3 人物

| key | 级 | 规格 | 描述 | 说明 |
|---|---|---|---|---|
| `spr_npc_guard_grey` | P0 | 96×176 × 20（display 24×44） | A broad adult man, short hair, plain grey suit, dark tie, black shoes, holding a flashlight. | 第 4 段看守（第 5 段复用），四向站 / 走 |
| `spr_npc_guard_security` | P0 | 同上 | An adult security guard in a dark blue uniform shirt and trousers, utility belt, flashlight. | 同上 |
| `spr_npc_van_driver` | P1 | 同上 | A cheerful adult delivery driver, canvas cap, tan work jacket. | 第 4 段站着笑的司机（关卡有，§7 漏了） |

复用：莉迪亚 `spr_npc_lydia_chen_c`、费恩 `spr_npc_dr_fenn_c`、哈维、玛琳、古斯、露丝、警长 `spr_sheriff_caldwell_c`。头像复用现有 `portrait_*`。

### 1.4 第 1～3 段的物件

| key | 级 | 位置 | 描述 | 说明 |
|---|---|---|---|---|
| `prop_ch3_pickup` / `prop_ch3_pickup_loaded` | P1 | 主街 (12,13) 底中 | An old 1970s pickup truck, faded green with rust patches; loaded = a driver in the cab and four kids seated in the bed. | 剧情"五人挤在车厢里"，玛琳开车，所以斗里坐四人 |
| `prop_ch3_pumpkin_a` `_b` `_c` + `_on` / `_off` | P1 | 主街人行道 y6 | Three jack-o'-lanterns (smile, triangle eyes, round eyes). | off = 同一张压暗脸部 |
| `st_inspect_ch3_gus_board_idle` | P1 | 主街 (4,8) | A sidewalk chalkboard on an easel with five unreadable chalk lines. | 关卡有对象、§7 漏了 |
| `st_inspect_hess_toolbox_closed` / `_open` | P1 | 五金店 (3,8) | A battered steel toolbox with a combination lock; open: a work badge on a lanyard and a small crowbar. | |
| `st_inspect_hardware_ledger` | P1 | 五金店 (14,3) | A thick green cloth-bound ledger open on the counter, a pencil. | 柜台上叠加 |
| `st_inspect_photo_cabinet_disassembled` | P1 | 暗房 (10,2) | An iron box with its false bottom lifted out and a film canister with a taped label. | |
| `st_chair_backroom_host_empty` | P1 | 后屋 (9,7) | A wooden armchair for the game host, seen from behind (pushed to the south side of the pool table). | 坐人版 `_occupied` 归第三批（尾声，依赖以斯拉获救版） |

复用：暗房三个盘子在背景里（`cu_darkroom_trays` 可作对白特写）；座位练习的椅子沿用现有 `st_backroom_empty_chair_a/b`；对讲机沿用 `st_radio_*`；钥匙铁门等泵房内部归第二批隧道背景。

### 1.5 第一批 P2（本轮不出）

`cu_hess_ledger`、`cu_hess_badge`、`cu_ezra_vol2_map`、`cu_ezra_close_rule`、`cu_iron_box_false_bottom`、`prop_ch3_pallets` / 油桶 / 叉车、`fx_ch3_van_headlights`、`prop_ch3_banner`、主街傍晚背景（用程序暖色滤镜）。`npc_ch3_kid_*` 已在第二批补出（`spr_ch3_kid_c` / `kid2_c` / `kid3_c`）。
线索卡（`card_*` / `photo_*`，1024×1024）：剧情会话在 `clues.json` 里定了 `image` 名之后再补。

## 2. 第二批（第 5～7 段）

**状态（2026-12-23）**：下表的小图（红灯、门、铁桶、技术员、6 张特写）已出图入库，另补第一批欠的提桶小孩。5 张背景也已出图，见下表后的“背景”。总览图 `ch3_b2_overview.png`。位置字段同第一批：manifest 的 `origin` + `bg_px`。

实际 key：`st_lamp_red_gate_{1,2,3,pool}_{on,off}`、`st_door_pump_key_{closed,open}`、`st_door_shutter_{s1,s2}_closed`、`st_door_archive_reader_{closed,open}`、`st_door_archive_to_pool_{closed,open}`（和读卡门同图）、`st_noise_tunnel_barrel_{1,2,3}_{idle,ring}`、`spr_npc_technician_{a,b}`、`cu_*` 六张、`spr_ch3_kid_c` / `spr_ch3_kid2_c` / `spr_ch3_kid3_c`。

| key / 文件 | 级 | 尺寸 | 描述 |
|---|---|---|---|
| `bg_map_station_tunnel_real` | P0 | **3584×896（56×14，无排水通道）** | 关卡 §7.1 real 段英文 |
| `bg_map_station_tunnel_dark` | P0 | 同上 | §7.1 dark 段 |
| `bg_map_station_archive_real`（暗面不画） | P0 | 1664×896 | §7.1 档案室段 |
| `bg_map_tower_pool_real` / `_dark` | P0 | 3072×2176 | §7.1 池厅段 |
| `st_lamp_red_gate_1/2/3_on` / `_off`、`st_lamp_red_gate_pool_*` | P0 | 64×192 左右 | A red bulb in a wire cage over a doorway, dead / lit with a red halo |
| `st_door_shutter_s1/s2_closed`、`st_door_pump_key_closed` / `_open`、`st_door_archive_reader_*` | P0 | 按门格 | 钥匙符号铁门、卷帘铁闸、读卡门 |
| `st_noise_tunnel_barrel_1/2/3_idle` / `_ring` | P1 | 64×64 | A dented steel barrel |
| `spr_npc_technician`（两色，静态） | P1 | 96×176 | White coat, clipboard |
| `cu_tunnel_whiteboard`、`cu_trial_record`、`cu_fade_index`、`cu_transfer_forms`、`cu_tape_rack` | P1 | 1536×1024 | 大纲 §7.3 特写，无可读文字 |
| `cu_red_phone` | P2 | 1536×1024 | 通话用；暗面通话插图另议 |

复用：`spr_npc_guard_grey` / `_security`、`spr_afterimage_c`、`spr_npc_dr_fenn_c`、`ui_no_reply_icon`。

**背景（2026-12-23）**：`bg_map_station_tunnel_real` / `_dark`、`bg_map_station_archive_real`、`bg_map_tower_pool_real` / `_dark` 已入库（按 `claude/level-ch3-b2-1223` 90f7e85 的碰撞拼的；之后的 c745609 没改瓦片）。暗面池厅的胶片带、薄膜、阀轮、电机只画了地上的底座，本体有状态变化，走第三批状态图。

## 3. 第三批（第 8、9 段和尾声）

**状态（2026-12-23）**：P0、P1、P2 全部出图入库，第一批欠的 P2 特写和装饰一并补了。总览图 `ch3_b3_overview.png`。位置字段同前两批：manifest 的 `origin` + `bg_px`。

| key | 级 | 规格 | 说明 |
|---|---|---|---|
| `spr_ezra_c_rescued` / `_dark` | P0 | 96×144 × 20（display 24×36） | 获救版：一缕白发、指尖发白、眯眼；四向站 / 走 |
| `spr_ezra_c_rescued_sit` / `_dark` | P0 | 96×144 × 1 | 坐在地上（朝下） |
| `spr_marlene_c_carry` | P0 | 96×176 × 20（display 24×44） | 玛琳背着以斯拉，四向站 / 走 |
| `st_membrane_pool_thick` / `_thin` / `_open` | P0 | 192×288 | 黄铜晾片架上的半透明胶片；`open` = 胶片卷到顶杠上。`symbol_px` = 三个粉笔符号位置 |
| `st_ribbon_{nora,mark,roy,bella,toby,ada,karl}_{tied,lifting,released}` | P0 | 112×256 × 21 | 七条胶片带 |
| `st_valve_wheel_closed` / `_open` | P0 | 112×160 | 阀轮（带粉笔手印） |
| `st_valve_hook_idle` / `_done` / `_ring` | P0 | — | 铁钩：钩着 / 打掉（`_ring` 同 `_done`） |
| `st_valve_motor_on` / `_off` | P0 | 144×112 | 水泵电机 |
| `st_valve_echo_point_idle` / `_found` | P0 | 96×64 | 阀杆水下回声点（程序画的水纹） |
| `st_exposure_lamp_pool_covered` / `_fired`、同名 `_dark` | P0 | 384×320 / 192×384 | 现实层叠在背景的灯上；暗面是倒挂的灯 |
| `cg_ch3_final_photo` | P0 | 1536×864 | 六人围台球桌的照片（中间带白边，两侧暗底） |
| `fx_school_darkroom_door_red_off` / `_on` | P0 | 96×64 | 暗房门缝红光 |
| `st_door_pool_service_open`（`_closed` 第二批已有） | P1 | 同关门图 | 黑门洞 + 开门图，盖住背景里的关门 |
| `st_chair_backroom_host_occupied` | P1 | 96×112 起 | 以斯拉坐主持人椅（看到椅背和后脑勺） |
| `st_gate_main_street_soda_closed`、`st_gate_forest_cabin_dead` | P1 | 256×192 / 192×192 | 红光点失效 |
| `fx_ch3_gray_liquid` / `_front` | P1 | 256×192 × 2 帧 / 128×192 × 2 帧 | 第 9 段灰色药液（可平铺）和前沿。外围排水口用第一批 `prop_ch3_drain_open` |
| `st_pickup_soda_tunnel` | P1 | 64×64 | 隧道里的汽水瓶 |
| `cu_theo_hand_root` / `_scar` | P2 | 1536×1024 | 西奥的手 |
| `cu_hess_ledger`、`cu_ezra_close_rule` | P2 | 1536×1024 | `clues.json` 已经在引用，之前缺图 |
| `cu_hess_badge`、`cu_ezra_vol2_map`、`cu_iron_box_false_bottom` | P2 | 1536×1024 | 第一批欠的特写 |
| `card_wednesday_window`、`card_daniel_plates`、`card_halloween_calendar`、`cu_dark_phone_receiver` | P1 | 1024×1024 / 1536×1024 | `clues.json` 引用的线索图，之前缺 |
| `prop_ch3_forklift`、`prop_ch3_oil_drums`、`prop_ch3_banner`、`fx_ch3_van_headlights` | P2 | — | 装饰；关卡没给坐标（`prop_ch3_pallets` 第一批已有） |

## 4. 需要别的会话知道的事

- 程序：第一批新增的场景物件大多不是现有 `st_<id>_<state>` 规则能自动挂上的（`prop_*`、左上锚定的补丁），需要像 `src/game/ch2/decor.ts` 那样加一个第三章布景表；锚点在 manifest 的 `anchor` 字段。
- 关卡 / 程序：司机、两个铁桶、古斯黑板是关卡对象表里有、§7 美术清单里漏掉的，这里补上了。
