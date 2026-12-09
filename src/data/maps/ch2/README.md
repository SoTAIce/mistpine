# 第二章正式关卡地图（关卡会话 · 制作阶段）

所有地图由脚本生成，**不要手改 JSON**。改布局改 `src/tools/levels/maps/*.mjs`，然后：

```
npm run maps:ch2                 # = node src/tools/levels/build_ch2.mjs，生成 4 张新图 + 重新生成 ch1/ 里 8 张复用图，全部自检
node src/tools/levels/build_ch2.mjs --preview   # 另外打印每张图两层的 ASCII 预览
npm run maps:ch1                 # 仅第一章（build_ch1.mjs，会同时核对第二章新图的出口/出生点）
```

设计依据：`docs/levels/ch2_levels.md`（含坐标、巡逻线、时间轴）。机制依据：`docs/mechanics/ch2_mechanics.md`、`data_schema.md` §15。

## 1. 地图

| 地图 | 目录 | 尺寸 | 层 | 备注 |
|---|---|---|---|---|
| `map_police_station` | ch2/ | 28×16 | 现实（`dark_unplayable`） | 第 2 段 A 线 |
| `map_river_bridge` | ch2/ | 64×26 | 现实 + 暗面 | 第 5 段；`support_spawn: spawn_river_felix_real`；`call_bridge` |
| `map_library` | ch2/ | 20×12 | 现实（`dark_unplayable`） | 第 6 段 |
| `map_photo_darkroom` | ch2/ | 12×8 | 现实（`dark_unplayable`） | 第 1/2/3/8 段 |
| `map_main_street`、`map_northridge_outskirts`、`map_backroom`、`map_photo_shop`、`map_hardware_store`、`map_gray_house`、`map_forest_edge` | **ch1/（原目录）** | 不变 | 不变 | 只增不删：第二章内容全部是新对象/新属性，见 §2 |

三张 `dark_unplayable` 图的数据层保留暗面克隆（每图两层的数据约定），没有红光点、没有叠影。

## 2. 第一章行为不变是怎么保证的

- 复用图里**所有新增对象都带 `requires_flag`（`flag_ch2_*` 或 `flag_ch1_*` 结局 flag）**，或者本身就是出生点；已有对象只加了 `skip_if_flag`（隐藏）和说明性属性，没有删、没有改位置。
- `build_ch2.mjs` / `build_ch1.mjs` 在第一章状态下（flags 为空）重新跑一遍 BFS 自检，通过；`git diff` 里 ch1 各图的"新增/改动"可逐条核对（见提交说明）。
- 少量**瓦片改动**无法用 flag 门控（主街：图书馆立面替掉 4 棵树、河湾路土路与南缘缺口、汽水后巷、暗面层碰撞/感光苔）。第一章里靠 `blocker` 矩形（见 §3）把这些新出来的缝隙封死；**程序没实现 `blocker` 之前，第一章主街会多出两个走得进去的死胡同小口袋（河湾路缺口 (4–5,19)、汽水后巷 (32,2–5)），不影响流程，出口都有 flag 门控**。

## 3. 程序要读的新字段（按 data_schema §15，缺的按此处建议）

| 字段 / 类型 | 用在 | 约定 |
|---|---|---|
| `requires_flag` / `skip_if_flag` | 任何对象和触发区 | 满足 `requires_flag` 才存在；满足 `skip_if_flag` 就隐藏/跳过（文档里的 `hide_if_flag` 同义，地图里只写 `skip_if_flag`）。两个都写 = 都要满足 |
| `type: blocker`（**放在 `triggers` 层**，矩形） | 货车 `col_main_van_a/b`、路障 `col_main_barrier`、第一章封口 `col_main_river_closed` / `col_main_alley_closed`、序章横墙/铁丝网 `wall_outskirts_prologue_*` / `fence_outskirts_prologue_*` | 对象"存在"（按上面两个 flag 判定）时矩形内每格不可走；`layer` 缺省两层 |
| `type: prop` | `blocker_main_van_a/b`（货车的**视觉**状态物，`span` = 占格 x0,y0,x1,y1）、`monster_bridge_mass`、`chair_backroom_seat` | 纯状态物件，无 AI，不挡路（挡路用同名 `col_*` / 暗面碰撞层）；`states` 是可取的状态名，`state` 是初始值 |
| `type: env`（triggers 层矩形） | `env_hanging_film`、`env_ghost_stream` | 纯布景，无碰撞无听觉 |
| `door_pry` | `door_pry_soda_box`（`variant: bars`）、`door_pry_main_dark_boards`（`variant: board`） | `pry_s`、`noise_radius`、`open`、`on_pry`（effects 数组）；校验时视为可通行（同 `door`） |
| `rest_spot` | `rest_spot_backroom`、`rest_spot_darkroom` | `rate_mul`（暗房 1.5） |
| `call_zone`（triggers 层矩形） | `call_bridge` | `calls`、`window`、`grace`、`response_noise`、`chorus_end_at`、`radio_lock`、`response_strain`、`counts_as_response`、`on_finish`、`on_response`（JSON 字符串），只在 `map_river_bridge` |
| `device` | `device_soda_transformer`（`device_type: transformer`、`repair_requires_item`）、`device_soda_neon`（`neon_sign`）、`device_enlarger`（`enlarger`） | `state`、`emp`（JSON，格式见 ch2_mechanics §9.3） |
| `gate` 三态 | `gate_river_signal`：`state: broken`，`states: broken,open,spent`，`spent_after_s: 3` | `gate_main_street_soda`：`state: unstable`，`open_when_flag: flag_ch2_gate_soda_open` |
| `npc` 看守 | `npc_neighbor_watcher`、`npc_fenn_aide_a/b`：`watcher: true`、`fov_deg: 60`、`facing_seq` | 同第一章奥蒂斯 |
| 路径 | `search_node_1..4`（单点路径 = 搜查点，不是巡逻线）、`path_*_ref_*`（参考路线） | 校验跳过它们 |
| 地图属性 | `dark_unplayable`、`support_spawn`、`time_of_day_ch2` / `time_of_day_ch2_seg4` / `time_of_day_prologue`、`chapter: 2` | `time_of_day_ch2` 仅格雷家（night）、主街（noon，第 4 段 afternoon） |
| `text_ch2` / `text_ch2_fixed` | `inspect_hardware_bulbs`、`inspect_main_street_soda_sign` | 第二章状态下替换 `text`（后者是修好后的变体） |
| `unreachable` 校验 | `monster` 起点不查；`prop` 不查 | — |

另需程序按 ID 挂事件的触发区（地图里没有写 `on_enter`）：`trg_bridge_gap_view`、`trg_river_signal_hint`、`trg_bridge_signal_zone`、`trg_main_dark_peek_teach`、`trg_main_dark_booth`、`trg_street_sheriff_stop`、`trg_hardware_marlene_check`、`trg_forest_lydia_talk`、`trg_outskirts_prologue_pool`、`exit_outskirts_prologue_drain`（序章结束触发，**不是换图**）、`trg_library_deduce`、`trg_photo_darkroom*`。

## 4. 自检做了什么

`validate.mjs` 新增"多状态"：`check.variants` 里每个状态（第一章 / 第二章 / 货车在 / 货车撤走 / 序章状态 / B 线 / 玛琳已入队…）各跑一遍：每层 BFS 可达性、交互物站得到、出口指向的地图和出生点存在、叠影路线按 14×8 碰撞框不穿墙、不在安全区里。`blocker` / `requires_flag` / `skip_if_flag` 按状态参与可达性计算。**没有**接 `check_guides.mjs`（它读 `objectives.json` 的第一章目标，第二章目标尚未注册，等程序注册后再接）。

## 5. 背景与占位

- 美术正式背景到之前**不需要占位图**：`WorldMap` 在找不到 `bg_<map_id>_<real|dark>` 时本来就退回瓦片层渲染；manifest key 候选（`bg_map_police_station_real` 等，`bgKeys()` 三种写法都认）与美术清单 `docs/art/ch2_asset_list.md` 的 `map_*_real/dark` 一致，**背景到了之后只要 manifest 里有这些 key，不用改地图**。
- 4 张新图的背景需求：`map_police_station_real`、`map_library_real`、`map_photo_darkroom_real`、`map_river_bridge_real` + `map_river_bridge_dark`（三张室内图的暗面 = 现实图 + 程序滤镜，不画）。
- 瓦片占位清单（都用现有图集顶替，需要美术补正式瓦片后在脚本里换帧）：

| 占位 | 代替什么 | 用在哪 |
|---|---|---|
| `tiles_furniture` `chair` ×N | 长凳（警局前厅）、儿童角 | `ch2_police_station`、`ch2_library` |
| `tiles_furniture` `crate` | 前台铃、阅读器、卡片目录、冰箱、柜子 | 警局、图书馆、暗房 |
| `tiles_furniture` `shelf_*` | 档案柜、书架、证物架、书柜 | 同上 |
| `tiles_fence` `chain_fence` | 拘留室栏杆 | 警局 |
| `tiles_furniture` `bed_1_0` | 拘留室行军床、暗房行军床 | 警局、暗房 |
| `tiles_school` `darkroom_enlarger` | 放大机 | 暗房 |
| 地面 `F`（foundation 占位实心） | 桥桁架/护栏、"桥"（断口）、隧道栅栏 | `ch2_river_bridge` |
| 地面 `~`（asphalt_b） | 河 / 暗面的"底片河" | 河湾桥 |
| 地面 `_` | 暗面天桥（检修步道） | 河湾桥暗面 |
| 地面 `:`（dirt_a） | 河湾路土路（`dirt_path`）、汽水后巷 | 主街 |
| `shop(60,63,'S',62)` 奶油色外墙 | 图书馆立面（红砖、拱门、书形招牌 `sign_library`） | 主街北侧 |
| 暗面 `y`（灌木） | 门框走廊两侧实心 | 主街暗面 (3|5,17–18) |
| 暗面 `M`（感光苔） | `moss_main_dark_a` | 主街暗面 x19–21,y6–7 |
| 无任何瓦片（只有对象/碰撞） | 货车、路障、红色应急灯、信号灯三态、铁路铃、门框、木板、配电箱/氖管、挂历、放大机三态、长椅、工具柜、通风口、冷柜、`chair_backroom_seat`、电子门 | 全部：状态图由美术按对象 ID 的 `st_<id>_<state>` 约定出 |

## 6. 待主会话裁决

1. **【不要应答】叫名时间**：`ch2_levels.md` §2.6 写 t0+5/14/23/32 s，机制 `ch2_mechanics` §4.1 / §9.3 写 5/11/17/23、合唱结束 30 s。**`call_bridge` 先按机制写的**（5/11/17/23，`chorus_end_at: 30`）。
2. **叠影 ID**：机制 §9.3 示例里 `on_finish` 写的是 `afterimage_river_a/c`，关卡/用户任务给的是 `afterimage_bridge_1/2/3`。地图按后者，`call_bridge.on_finish/on_response` 里的 `monsters` 也是后者。
3. **木板 `door_pry_main_dark_boards` 的 `sync`**：关卡设计说木板只在暗面（`layer: dark`、`layer_only`），机制测试 #27 说"撬开后两层同步"。按前者；若要两层同步需要现实层也有木板，和"现实里是货车二选一"冲突。
4. **货车等的状态物件**：碰撞用 `blocker` 矩形、视觉用 `prop`，两个对象分开（ID 前者 `col_*`，后者 `blocker_main_van_*`）。若程序更想要"一个对象带 span 碰撞"，改 `col_*` 为 `prop` 的 `solid: true` 即可，地图脚本里只是几行。
5. **`device_enlarger` 的 `requires_flag: flag_ch2_follower_seen`**：设计文档没规定出现时机，我按"看到追踪叠影后才可用"设了门控；不想要就删这一个属性。
6. **`src/tests/inspect_tier.test.ts` 第 62 行**：第一章分级数据测试按"ch1 目录下所有 inspect"数 42 个，第二章在复用图里新增了 2 个调查点（`inspect_main_street_dark_booth`、`inspect_forest_ch2_ashtray`）。我把测试过滤成"不含 `requires_flag: flag_ch2_*` 的 inspect"（一行改动，程序目录，请确认）。
7. **新 flag（关卡建议，需程序注册）**：`flag_ch2_start`（第二章开始；复用图所有新对象的总门控）、`flag_ch2_prologue_active`、`flag_ch2_prologue_done`、`flag_police_evidence_open`、`flag_river_film_seen`、`flag_library_calendar_seen`、`flag_ch2_ruth_enters`（警局露丝入场前不存在）、`flag_ch2_dark_boards_pried`、`flag_ch2_dark_pushdemo`（导演生成推开教学叠影用）、`flag_ch2_backroom_chair_wren`；`flag_ch1_complete`、`flag_ch1_trust_adults`、`flag_ch1_keep_secret` 用第一章结局已有的名字（机制 §6.2）。
8. **对话 ID 暂名**：`dlg_ch2_sheriff_station`、`dlg_ch2_ruth_station`、`dlg_ch2_library_mother`、`dlg_ch2_fenn_backroom`、`dlg_ch2_wren_consent_signal/_soda/_enlarger`，剧情定名后改脚本里一个字符串。
9. **NPC 对白按 flag 切换**：`npc_harvey_pike`（第 3、8 段）、`npc_marlene` 第二章对话没有写进地图（`dialogue` 仍是第一章 ID）；需要程序有"按 flag 选对白"的机制（`ch2_levels.md` §8），或剧情给 `dialogue_ch2`。
10. **验证未做**：没有在浏览器里实际进游戏走一遍（只做了脚本自检 + vitest + tsc + build）。程序接上 `requires_flag` / `blocker` 之后需要逐图走一遍。
