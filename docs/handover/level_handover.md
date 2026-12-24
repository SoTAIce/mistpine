# 关卡会话 · 交接

- 产出：`src/data/maps/ch1/` 8 张 Tiled JSON + `README.md`（清单、ID 约定、验证、程序配合、待裁决）+ `missing_tiles.md`。
- 生成：`node src/tools/levels/build_ch1.mjs`（可重复运行，带自检；`--preview` 打 ASCII）。脚本在 `src/tools/levels/`。
- 地图：map_backroom、map_main_street、map_photo_shop、map_hardware_store、map_gray_house、map_school、map_forest_edge、map_northridge_outskirts。
- 程序配合（详见 README §4）：触发区按 `layer` 过滤；叠影 `requires_flag`；`door_locked` 的 `event_open` + 交互文本；注册 flag_gray_house_unlocked / flag_school_chase_started / flag_reply_key_sent；6.3 追逐跨图（在 spawn_forest_chase_a/b 生成追兵）；吊钩候选被红光点抢占。
- 待裁决（README §5）：6.3 追逐约 35 格（slice 写 25）；长走廊不能在走廊内擦肩、要借教室门洞；systems 与 tuning 的抓捕/呼吸距离不一致；奥蒂斯视野会误判走说服路线的玩家；没做街机厅大堂。

## 2026-12-03 · 提示和指引修正（分支 `claude/level-hint-fix`，基于 `claude/code-v3-background-57c440` 7143c75；未合并 main）

总控派的任务：对照新背景核对提示方位，逐个核对 16 个目标的 HUD 文字、箭头和实际走法，箭头指错的用 `steps` 拆分。

**方位核对**
- `obj_school_darkroom` 的"暗房在南走廊"：改成"暗房就在正门正北：进门厅往北，走廊对面拉警戒线的那间"。这个目标是进暗房、停电之后才加的，另外两条提示也按"修灯 → 穿越"重写。
- `obj_school_dark` 的"走廊北边死胡同的柜门"：对的（`noise_school_dark_lockers` 在 (33,3)，长走廊北侧的死胡同，背景里画了柜子）。
- `obj_find_out` 的"警局门口"：对的（警长 (49,6)，警局门 (48,5)，红砖带星星招牌）。提示里补了地标。

**箭头核对**：新增 `node src/tools/levels/check_guides.mjs`，对每个目标的每一步取真实出发点，用 BFS 比较"箭头方向"和"实际先往哪走"（>90° 标 ✗）。修之前有两处 ✗：
1. 4.3 刚进暗面暗房：直线指向西边柜子，暗面暗房西边是空洞走不通，出口在南门。
2. 4.4 之后回到现实暗房：直线指向前院西口，会把人带进南走廊西头（锁着的防火门），实际要走正门出去。
现在全部 ✓，剩下 7 处 △（45°–56°）都在开阔房间里，箭头大方向是对的。

**用 steps 拆分的目标**（有 steps 时提示按步骤一一对应）
| 目标 | 步骤（until → 指向） |
|---|---|
| `obj_find_out` | `flag_has_gray_spot_photos` → 照相馆哈维；`ev_marked_obj_sheriff_folder` → 警长文件夹；`flag_sheriff_check_pass` → 警长 |
| `obj_enter_school` | `flag_otis_let_in` → 奥蒂斯（文字写两条路线）；`flag_entered_school` → 正门 |
| `obj_school_dark` | `ev_tut_sound` → 暗房门；`flag_saw_afterimage` → 西走廊柜子；`ev_clue_clue_symbol_tower` → 黑板；`flag_school_chase_started` → 晾挂底片；`flag_school_dark_done` → 红光点 |
| `obj_develop` | `ev_left_school_after_dark` → 学校正门；`ev_film_handed` → 哈维；`flag_photos_collected` → 后屋 |
| `obj_retake_photos` | `ev_film_handed` → 汽水招牌拍照点；`flag_all_photos_developed` → 后屋 |
| `obj_reply` | `ev_forest_dark_arrival` → 小屋红光门；`flag_reply_key_sent` → 倒下的岗亭墙 |
| `obj_find_ezra` | `ev_felix_lured` → 坏路灯；`flag_found_ezra` → 池子 |

其余目标（序章、后屋、格雷家两个、学校暗房、线索板、去北岭、红光门、逃跑）文字和箭头一致，没拆。`obj_visit_gray_house` 等 P2 车库暗房做完后由剧情会话改。

**为此改的代码（程序会话的文件，改动都很小）**
- `steps` 每一步可以写 `map`（`src/types/data.ts`、`src/game/guide_runtime.ts`、`src/data/index.ts` 的校验）。
- 新变量（都是给 `until` 用的）：`ev_marked_<物件>`（西奥标记带 `mark_bonus` 的物件时，`GameScene`）、`ev_film_handed`（交胶卷时设 1、取照片时清 0，`director.handFilm/collectPhotos`）、`ev_clue_<线索>`（`director.onClue`）、`ev_left_school_after_dark`（新触发区 `trg_school_yard_out`，4.4 之后走出正门或体育馆侧门，`director.onTrigger`）。`segments.ts` 的 seg5 补了这个变量。
- 地图：`map_school` 加触发区 `trg_school_yard_out`（现实，x24–33 y28–29）。格雷家轿车碰撞 x4–8 y21–22 原来只改在 JSON 里，已同步进生成脚本（重新生成不会丢）。
- 测试：`src/tests/objective_steps.test.ts`（分步换地图、提示条数 = 步骤数）。tsc、106 项测试、构建都通过。

**浏览器验证**（`?debug` + testkit 的 jump / target()）：11 个段落开头的 HUD 文字和箭头目标一致；seg4d 依次走出暗房 → 南走廊 → 西走廊 → 长走廊 → 读黑板，文字和箭头逐步切换；4.4 之后在现实暗房、走廊里指向正门，到前院后改指主街出口。

**已知风险**：`ev_felix_lured` 要两只叠影同时在灯下 EDGE_WAIT 才会设。如果玩家只引开一只就走，箭头会一直停在路灯上（目标照样能完成，只是箭头没跟上）。
---

# 谜题 P2 / P3 / P5 的关卡物件（2026-12-03，分支 `claude/level-puzzles`）

依据：`docs/mechanics/puzzles_ch1.md` §7.1、GDD §11 #60。改的是 `src/tools/levels/maps/{gray_house,main_street,forest_edge}.mjs` 和 `build_ch1.mjs`（自检），JSON 由 `npm run maps:ch1` 重新生成。

## 对位方法（整图背景）
背景每格 64 像素 = 世界 16 单位（1 单位 = 4 像素），左上角对齐地图原点。脚本里点对象写 `格×16+8`，可以写小数格。偏差 ≤ 2 单位算对上。
**交互距离**：`GameScene.findCandidate` 是"物件点离玩家，或离玩家朝向前方 12 单位的点 ≤ 14 单位"。所以物件点画在墙上、玩家站不到旁边时，就算 `validate` 说"相邻格可达"也可能按不到；新加的自检按这条真实规则算。
验证：`build_ch1.mjs` 全 OK → `npm test` → `node docs/story/tools/validate_story.mjs` → `npm run build` + `npx vite preview` → `/?debug&testkit`，标题界面 `tap('E')` 几次开局，`jump('seg1')`，再 `S().loadMap(地图, null, 'layer_real')`、`S().showCollision = true` 截图对照背景。

## 新增 / 改动的物件

| 地图 | ID | 类型 | 格坐标（世界单位） | 说明 |
|---|---|---|---|---|
| 格雷家 | `lamp_gray_garage` | lamp | (34,12) → (552,200) | 白顶灯，layer_only，on，r64，`circuit_gray_garage` |
| 格雷家 | `switch_gray_garage` | switch | (32,12) → (520,200) | 门洞右手边，从 (32,11) 交互 |
| 格雷家 | `lamp_gray_safelight` | lamp | **(35,8)** → (568,136) | 红安全灯，off，r40，`color: red`，`requires_item`。**背景里灯画在北墙 (37,7)**，下面是冲洗台，玩家够不着；按机制清单放 (35,8)，从 (35,9) 朝上交互。删掉了旧的 `darkroom_safelight_off` 装饰瓦片 |
| 格雷家 | `inspect_gray_garage_enlarger` | inspect（已有） | (36,9) → **(36,8.5)** = (584,144) | 背景里放大机在冲洗台左上（约 36.4, 8.9 格），y 上移半格；从 (35,9) 朝右交互，不和安全灯抢 |
| 格雷家 | `inspect_gray_garage_tray` | inspect（新） | **(37.25,9.75)** = (604,164) | 背景里青色药盘约在 (37.5, 9.7)；从 (37,11) 朝上交互。x 用 37.25 是为了让 validate 的格坐标仍落在 (37,10) |
| 格雷家 | `inspect_gray_garage_cellophane` | inspect（已有） | (37,10) → **(36,10)** | 给显影盘让位；从 (35,10)/(36,11) 交互 |
| 格雷家 | `trg_gray_garage` | trigger | x32..37 y9..16 | `dark_room_circuit: circuit_gray_garage` |
| 主街 | `photo_spot_soda_sign` | photo_spot（已有） | (27,7) 不变 | 加 `highlight_flag: flag_knows_soda_spot`；背景里是人行道边，对得上 |
| 主街 | `echo_main_street_soda` | echo_spot（新） | (27,8) | 马路上；`requires_tune`、`radio_ezra_echo_soda`、`once`、`set_flags: [flag_knows_soda_spot]` |
| 松林 | `switch_forest_cabin_breaker` | switch（新） | (16,16) | broken → off，`circuit_forest_floodlight`，`auto_off_s: 20`，`on_auto_off_radio: radio_june_breaker_tripped`。到琼守门位 35.8 px |
| 松林 | `lamp_forest_floodlight` | lamp（新） | (33,7) | real_to_dark，off，r48，`unreachable_ok`（铁丝网北侧，现实够不着）。白洞罩住烧印站位 (33,6)，离环线最近 112 px |
| 松林 | `inspect_forest_floodlight_wire` | inspect（新） | **(19,13)**（清单写 17,13） | (17,14) 是工作台，站不到旁边，(17,13) 按不到；挪到 (19,13)，从 (19,14) 朝上交互，不和吊钩 (18,13) 抢 |

## 自检（`build_ch1.mjs` 末尾"谜题自检 P2/P3/P5"）
1. 电闸 ↔ 琼守门位 ≤ 40 px（现在 35.8）。
2. 探照灯 48 px 圆包含 (33,6)，和 `path_forest_dark_loop` 每段的距离 > 48（现在 112）。
3. 车库 5 个物件 + 电闸 + 电线：至少有一个非实心格，按 findCandidate 规则交互得到（`--preview` 会打印站位）。

## 和背景对不上、要美术补的
- **车库安全灯**：背景画在北墙 (37,7)，交互点在 (35,8)。请在 (35,7)–(35,8) 的北墙上重画安全灯，或者把背景里那盏去掉，状态图 `st_lamp_gray_safelight_on/_off` 画在 (35,8)。
- **车库墙与碰撞**：背景里车库北墙下沿在 y=8.0，(34,8)、(35,8) 画的是地板，碰撞把第 8 行整行算墙；冲洗台画在 (36–37, 8–10.3)。格雷家正在返工，等美术定稿再一起对。
- **车库顶灯、开关、松林电闸**：背景里都没画，用对象精灵叠加（顶灯有 `st_lamp_gray_garage_*`，电闸和车库开关目前没有专门的状态图，要美术补）。
- **探照灯杆**：松林背景 (33,5)–(33,7) 是空草地，需要按 GDD #59 (5) 补画灯杆；注意 (33.8–35, 4.6–5.8) 有块石头，(29.5–32.6, 4–8) 有棵松树。
- 顺带记一笔，没改：松林背景里的树和脚本 `pine()` 碰撞位置不全对应（例如背景 (30.5, 7.8) 有树，碰撞的松树在 (37,9)、(39,3)、(11,6)），之后整张图对位时再处理。

## 其他
- 剧情校验报 1 个错误：`echo_main_street_soda` 引用的对讲机 `radio_ezra_echo_soda` 还不存在（剧情会话写文本、数据加进 radio 表后就会消失）。`radio_june_breaker_tripped` 校验器不检查，同样还没有。
- 本分支没有之前 `claude/level-bg-align` 的后屋/照相馆/松林铁丝网对位（总控说那条分支已被重做替代）。
- 2026-12-03 补记：按总控重新派单，本批改到基于 `origin/claude/code-v3-background-57c440` 0e94930 的新分支 `claude/level-puzzles` 上（cherry-pick，旧的 `claude/mech-puzzles` 基线不用了）。HANDOVER 0.11 的三条提示待办（`obj_school_darkroom` 方位、`obj_school_dark` 柜门、`obj_find_out` 警局门口）在上面"提示和指引修正"一节已处理，本批跳过。`check_guides.mjs`：0 个 ✗。

## 松林松树碰撞对齐整图背景（2026-12-03，同分支）

总控裁决：整图背景是用户认可过的，以背景为准。逐棵量了现实和暗面背景里的树（两层树位一致，暗面是现实的拷贝，共用一套碰撞），按树干那一格放碰撞：

| 区域 | 旧碰撞 | 新碰撞 | 说明 |
|---|---|---|---|
| 北边空地 | (11,6) (37,9) (39,3) | (11,7) (18,8) (30,7) (37,9) (38,4) | (11,6)、(39,3) 背景里有树，只是差一格，挪到树干上；(37,9) 本来就对；**新增** (18,8)、(30,7) 两棵原来没碰撞的树 |
| 小屋南边 | (11,22) (8,25) | (11,22) (8,25) (17,26) | **新增** (17,26) |
| 岗亭南边 | (34,19) (30,22) (36,24) | (34,19) (30,23) (36,25) | 两棵下移一格到树干 |

- 之前报告里说"(37,9)、(39,3)、(11,6) 背景里可能是空地"不对，那三处都有树，当时只截了 x≤36 的范围。这次没有删掉任何一棵树。
- 坑：`pine()` 要放在 `rect(15,8,18,10,';')` 这类铺地面的调用之后，否则 (18,8) 的碰撞会被冲掉。已经挪了位置并加了注释。
- 验证：`build_ch1.mjs` 全 OK（包括叠影环线 14×8 碰撞框不穿墙、所有交互点可达、谜题自检）；`check_guides.mjs` 0 个 ✗；`npm test` 106 通过；构建通过。环线 (12,2)→(26,2)→(26,9)→(12,9)、土路 x22–24、6.2 东侧绕墙路线 (27,16)→(34,12)→(34,7)→(33,6) 都没被挡住。

---

# 第二批互动物件（2026-12-04，分支 `claude/level-interactions-2`）

依据：`interactions_design.md` D3、D4、§4A E14。改的是 `src/tools/levels/maps/*.mjs` 和 `lib.mjs`（`photo_secret` 默认 `real` 层），JSON 由 `node src/tools/levels/build_ch1.mjs` 重新生成。`build_ch1.mjs` 全 OK（含交互点可达自检），`npx vitest run` 180 通过。格坐标 = 地图格 (x,y)，世界单位 ×16。

| 地图 | ID | 类型 | 格 | 交互站位 / 说明 |
|---|---|---|---|---|
| 后屋 | `device_backroom_radio` | device（`device_type: radio`，`state: on`） | (12,2) | D3 收音机，北墙边，从 (12,3) 交互 |
| 照相馆 | `device_photo_shop_radio` | device（radio） | (16,3) | D3 收音机，东侧后墙地面，从 (16,2) 交互 |
| 后屋 | `device_backroom_sticker_machine` | device（`device_type: sticker_machine`） | (17,2) | E14 贴纸机，东北角，从 (17,3) 交互，不在前门到古斯的路上 |
| 后屋 | `photo_secret_backroom_glow` | photo_secret（`photo_id: photo_secret_backroom_glow`） | (1,10) | 西南角荧光涂鸦 |
| 主街 | `photo_secret_main_window` | photo_secret（`photo_secret_window_reflection`） | (46,6) | 橱窗倒影里的人影，人行道 |
| 格雷家 | `photo_secret_gray_stain` | photo_secret（`photo_secret_water_stain`） | (9,16) | 客厅西南墙上的水渍轮廓 |
| 学校 | `photo_secret_school_yard` | photo_secret（`photo_secret_yard_glow`） | (50,29) | 前院东侧荧光涂鸦，远离正门和南侧土路 |
| 松林边缘 | `photo_secret_forest_figure` | photo_secret（`photo_secret_forest_figure`） | (38,22) | 林间树干之间的人影，离土路 x22–24 很远 |
| 五金店 | `photo_secret_hardware_mirror` | photo_secret（`photo_secret_hardware_mirror`） | (18,8) | 圆形防盗镜里的倒影 |

- `photo_secret` 都带 `requires_flag: flag_has_camera`，**没有 `tier`、不画"!"**（O 级），不在任何主线必经格上，也不和现有物件重叠。
- 都放在现实层；暗面不放。
- **待主会话裁决**：① `photo_secret` 不在 `data_schema.md` §10 类型表里，我按设计文档写了（属性 `photo_id`、`requires_flag`），schema 需补一行；② 贴纸机用 `device` + `device_type: sticker_machine`（没用 inspect，免得改 42 个调查点的分级计数测试），`device_type` 取值表（radio/tv/fusebox/keypad）要加；③ E14 的"抽卡赌博联想"G4 仍待用户拍板，物件只是位置，不含随机逻辑。
- 给剧情：4 个 photo_id 对应的说明文字、收音机台词。给美术：收音机/贴纸机物件图（现在用通用 `obj_device`），6 张彩蛋照片和取景框亮边。给程序：`photo_secret` 渲染分支和相册，`RadioModal`。
- 背景整图里这些位置没有专门画；荧光涂鸦、水渍、人影、防盗镜要美术在对应格补画（取景框外应不可见）。

---

# Q-2、Q-7（2026-12-17 PST，分支 `claude/level-q-rulings-1217-e23e7d`，基于 main ae8d181）

依据：用户 2026-12-17 裁决实机测试 12-16 的 Q-2、Q-7。只改了两张地图的源（`src/tools/levels/maps/`）、重新生成的 JSON 和文档，没改逻辑代码。

## 改动
- **Q-2** `map_river_bridge` `cp_bridge_gap`：暗面 x12–13，y2–9 → **y2–13**。西岸上桥面只能经 (13,11–13)，所以箭头路线一定经过它。南端几行在 1 号巡逻线上，安全靠 `respawn.ts` 把队长挪到区域内最远的格，**北侧几行不能删**。
- **Q-7** `map_main_street`：加 blocker `col_main_dark_boards`，暗面 x4–5,y19 两格，`requires_flag: flag_ch2_start`、`skip_if_flag: flag_ch2_dark_boards_pried`。注意 `door_pry` 在运行时**没有碰撞**（`world.objectSolidExcept` 不含它），改之前两格都能走，所以光加宽对象没用；木板对象和贴图不动（贴图本来就画两格）。自检变体“第二章·货车在”加了 `flag_ch2_dark_boards_pried`（没撬时暗面出口不可达是预期的）。
- 两格被挡死后，没撬时走不到出口触发区，P-15 的“出口缝隙被钉死的木板堵着”提示平时不再弹（玩家对木板按 E 仍有调查文字 / 教学对白）；撬了没接电话的提示照常。P-15 代码没删。

## 验证
- `npx vitest run --exclude ".claude/**"` 465 项、`tsc`、`npm run build`、剧情校验 0 ERROR / 50 WARN。
- `mistpine-dev` `?debug&testkit`，跳段预设推帧实测（走路时开 godMode，被抓和站立时关）：
  - “第 5 段 河湾桥”从入口走向桥面：走到 (12,10) 设上 `cp_bridge_gap`；继续走到 (20,16) 被抓 → 回 `cp_bridge_gap` (12,10)，站 90 秒没再被抓。
  - 分别贴 y11 / y12 / y13 走进区域后被抓：都回 `cp_bridge_gap`，队长在 (13,2)、队友在旁边，各站 45 秒没被抓。
  - “第 4 段 主街暗面”：没撬时 (4,19)(5,19) 都是实心，向南、向东南各推 2.5 秒过不去；玛琳按住 E 撬开后两格都能走进出口（电话没接 → 两格都弹“先去接”）；接过电话 → 正常切到 `map_river_bridge` 暗面。

## 待总控裁决（要改代码）
- **追逐中可能被 `cp_bridge_gap` 抢走检查点**。`GameScene.updateTriggers` 里“追逐中不换检查点”的判断是 `director.inForcedChase() || 有叠影处于 SCRIPTED_CHASE`，而 `inForcedChase()` 只写了第一章两段追逐。第 5 段交接点灯时三只叠影会被定身（P-16），这几秒里当前角色从区域外走进 `cp_bridge_gap`，`cp_bridge_chase` 会被换掉，之后被抓回桥头而不是追逐起点。实测：`flag_ch2_bridge_chase` 已设、无 `SCRIPTED_CHASE` 时走进区域，检查点确实变成 `cp_bridge_gap`。旧区域（y2–9，和信号灯区重叠）就有这个口子，南延后区域更大。
- 建议：`inForcedChase()` 加上 `(flag_ch2_bridge_chase && !flag_ch2_bridge_revealed)`。地图侧挡不住：checkpoint 类型的 `skip_if_flag` 在 `updateTriggers` 里不生效。

---

# 第三章关卡设计（2026-12-23 PST，分支 `claude/level-ch3-design-1223-256615`，基于 main cc40988）

文档：`docs/levels/ch3_levels.md`（只写文档，没改地图、代码、数据、GDD、HANDOVER）。依据大纲 `docs/story/chapter3.md` 和机制 `docs/mechanics/ch3_mechanics.md`（e773241，写到一半时推送，已按它对过表，§9.1）。

## 做了什么
- **三张新图**（草图可达性和最窄宽度用脚本核对过）：`map_station_tunnel` 56×22（现实 + 暗面，一条 3 格宽的红灯走廊，3 盏灯各在 3 格宽壁龛里，下半部是第 9 段的 94 格 U 形排水通道）；`map_station_archive` 26×14（仅现实，档案大厅 + 总控电话间）；`map_tower_pool` 48×34（现实 + 暗面，切角矩形的圆厅，窗口座在池盆北弧，操作廊在座椅背后；暗面是环形池沿 + 4 个壁龛 + 池底粉笔圈链 + 阀门区）。
- **旧图改动**：外围现实层最多（东门、集装箱墙把外围分成"南通道 + 北场地"、静态货车厢、探照灯、箱堆、排水口出口，只用叠加精灵 + `blocker`，不改背景图）；后屋、暗房（小冲洗）、五金店（工具箱）、格雷家（书桌变体、门廊）、主街（傍晚、南瓦灯、黑板、皮卡）、学校（尾声门缝红光）、松林（B 线绕路，可砍）。全部带 `flag_ch3_start` 门控，不影响第一、二章。
- 全章关卡流程表、第 8 段两边对应（按机制方案 A「轮换」）、给美术的英文清单、时长核对（约 47.6～48.9 分钟，对大纲 48）、给机制/程序的清单、5 条待用户裁决、16 条与大纲/旧文档的矛盾。

## 核对旧地图时发现的（以文件为准）
1. **`spawn_ch3_east_gate` 在任何地图文件里都不存在**（只有文档提到；(38,13) 是货车东侧 1 格缝）。大纲、`ch2_levels.md`、机制 §1.2 都说"已有"。本文新增在 (37,16)，东门放东墙南端 x39,y15–17。
2. 装卸区水泥板在外围**西北**，东墙没有门；现有背景不动，东门/货车厢/集装箱用叠加精灵 + blocker。
3. `map_forest_edge` 现实层铁丝网带实心，B 线路障失败的"林间绕路"到不了东门，只能黑屏切场（可砍）。
4. 后屋、主街的第二章遗留对象（`npc_dr_fenn`、`hide_spot_fenn_*`、`trg_street_sheriff_stop` 等）在第三章不应再触发，程序需核对。

## 下一步（用户裁决 §10 的 5 条之后）
1. 按裁决出 `src/tools/levels/maps/ch3_*.mjs` + `build_ch3.mjs`，三张新图 + 旧图第三章状态；BFS 自检（可达性、最窄、站位、巡逻线距离、座位反射 6 格内看守）。
2. 美术：§7 清单（必须项：三张图背景共 5 张、外围叠加精灵、看守精灵、以斯拉获救版、两张过场插图）。
3. 程序：§9.2 的 P1～P15（重点 P13 座位反射期间看守暂停、P14 粉笔圈白洞）。

## 没做 / 没验证
- 所有数值（看守周期、窗口、叠影线、白洞圈）是建议值，Tiled 阶段按 BFS 实测调。
- 池厅暗面段 2 的路程只有 8～10 格（机制写约 30 格），见 `ch3_levels.md` §11 第 14 条。
- 没有真人测过任何手感；没跑地图构建（本次不出 Tiled 图）。

---

# 第三章第一批地图（2026-12-23 PST，分支 `claude/level-ch3-b1-1223`，基于 main f5c038d）

范围：第 1～4 段用到的旧图的第三章状态（外围、后屋、暗房、五金店、格雷家、主街）。三张新图（隧道、档案室、池厅）留第二、三批。设计依据 `docs/levels/ch3_levels.md` §4.1～§4.6（和正文不同处在文件开头"第一批地图已落地"）。

## 做了什么
- `src/tools/levels/maps/` 里 6 张旧图加第三章状态，全部新对象 `requires_flag: flag_ch3_start`（外围另加 `skip_if_flag: flag_ch3_gate_entered`，进泵房后撤掉）；JSON 由 `node src/tools/levels/build_ch2.mjs` 生成（全 12 张图自检 OK，包含新加的第三章 variants）。
- **外围**：`spawn_ch3_east_gate` (37,16)、`spawn_ch3_pump_door`、`spawn_drain_exit` (13,19)、`spawn_ch3_lydia_wire`；东门 prop、莉迪亚/司机；集装箱墙 + 东缝 + 货车厢 + 箱堆的 `col_ch3_*` blocker；南通道看守 `npc_guard_ch3_lane`、北场地看守 `npc_guard_ch3_field`（`patrol`/`patrol_mode`/`patrol_pause_s`/`speed`）；`searchlight_ch3_yard`；`trg_gate_clock`（`soft_clock`）；两个铁桶、偷听点、11 个躲藏点；`device_pry_pump_house`；三个检查点。
- **后屋**：5 人站位 + 练习点、A 线警长/露丝点、尾声主持人座 `chair_backroom_host` (9,7) 和 6 人站位；`chair_backroom_seat` 加 `seat_goal`。**暗房**：`inspect_darkroom_trays`（`play:darkroom`）、`inspect_photo_cabinet_ch3`、哈维。**五金店**：`inspect_hess_ledger`、`inspect_hess_toolbox`（`lock4`，1020）。**格雷家**：`inspect_ezra_desk_ch3`、门廊点。**主街**：整队 5 点、古斯和黑板、皮卡、12 盏南瓜灯、4 个小孩、`time_of_day_ch3`。
- **第二章遗留屏蔽**（地图里能做的都做了）：后屋费恩来访 7 个对象、暗房窥视幽灵和触发区、五金店 `trg_hardware_marlene_check` 加 `skip_if_flag: flag_ch2_complete`；格雷家 B 线邻居和夜间锁门加 `skip_if_flag: flag_ch3_start`；第二章原有的同格对象（盘子、相纸、铁盒、柜台、书桌）在第三章 `skip_if_flag`/`hide_if_flag: flag_ch3_start` 退场，换同格新对象。
- 新增工具：`check_ch3_stealth.mjs`（外围：全部 33 个起始相位都有"全程不被看见"的路线，最快 10.75 s、最慢 20.75 s，最短路 41 格）、`check_ch3_regress.mjs`（旧对象/瓦片/属性对 main 零差异）。

## 要程序 / 别的会话接的
1. **`src/tests/inspect_tier.test.ts` 第 70 行**：过滤 `flag_ch2` 的地方也要过滤 `flag_ch3`（现在 46 ≠ 42，我加了 4 个第三章调查点；不是地图错）。
2. 主街 `trg_street_sheriff_stop`：只能挂一个 `skip_if_flag`，已经被 `flag_ch2_sheriff_cold` 占了，没法再加 `flag_ch2_complete`——第三章 B 线要靠程序判断（或把它改成多旗）。
3. `searchlight` 的 `los_from_solid_origin`；`soft_clock` 当 triggers 层对象；`time_of_day_ch3`；`device_enlarger`（暗房）在第三章仍然存在，没屏蔽。
4. 剧情：`clue_hess_ledger` 要写出 10 月 20 日；`dlg_ch3_lydia_gate`、`dlg_ch3_gus_street`、`dlg_ch3_harvey_darkroom`、`dlg_ch3_hardware_marlene`；`npc_guard_security`、`npc_guard_grey`、`npc_ch3_van_driver`、`npc_ch3_kid` 要进 `characters.json`（现在没有，是灰块）。

## 没做 / 没验证
- 没进游戏走过（程序的第三章对象类型还没合 main，没法在真实场景里跑）；`vite build`、`tsc` 通过，vitest 526 项里 1 项失败（上面第 1 条）。
- `prop` 的 `art_key` 是占位名，等美术清单（`docs/art/ch3_asset_list.md`）对。

---

# 第三章第二批地图（2026-12-23 PST，分支 `claude/level-ch3-b2-1223`，基于 main a7ecc9a）

## 做了什么
- 三张新图：`map_station_tunnel`（56×14，现实 + 暗面）、`map_station_archive`（26×14）、`map_tower_pool`（48×34）。脚本 `maps/ch3_*.mjs` + `build_ch3.mjs`。
- 外围加 `exit_outskirts_pump_to_tunnel` (32,5)。`build_ch2.mjs` 只改了一处：核对出口目标时认第三章的图。
- 布局色块图 `layout_ch3.py` → `docs/levels/ch3_b2_layout/`（坐标、和设计草图不同处、宽度例外都在 README.md；给程序的说明在 objects.md）。
- `check_ch3_b2.mjs`：可达、3 格宽、出生点、互动间隔、离图边、红灯换乘全部状态、看守和叠影在每个起始相位的安全路线、座位反射直线。全部通过。
- 同时通过：`check_ch3_regress`、`check_ch3_stealth`、`tsc --noEmit`、vitest 576 项。

## 要程序接的
见 `docs/levels/ch3_b2_layout/objects.md` 开头 5 条（第 4 段结尾改进隧道、钥匙门无卡情况、出口不认 `skip_if_flag`、第一二章的泵房门提示、检查点登记）。

## 待主会话裁决
1. 剧情交接提到 `objectives.json` 里 `obj_ch3_tunnel / archive / pool_talk` 的目标还是占位：建议改到 `lamp_red_gate_1` / `inspect_archive_trial_record` / `npc_dr_fenn_pool`（不在关卡目录，我没改）。`check_guides.mjs` 目前只读 ch1、ch2 的图。
2. 池厅加了设计草图里没有的几个小物件（剧情写了对白）：`inspect_pool_basin / chairs / lamp`、`door_pool_west`。不挡路，不要就删。

## 没做 / 没验证
- 没进游戏走过（红灯、读卡门、座位岔口这些类型代码还没有）。看守窗口只用脚本算过，没有真人手感。
- 第 8 段的阀门、叠影、对质点、胶片带、躲藏点，第 9 段的检修门出口：第三批。
- `prop` 的 `art_key` 是占位名。

## 2026-12-23（PST）· 本地关卡会话：第三章第三批地图（分支 `claude/level-ch3-b3-1223-c9c02b`，基于 56e99e5，未合 main）

**做了**：池厅暗面第 8 段全部对象；第 9 段过场站位（隧道三个镜头、外围排水口）；尾声站位和镜头（格雷家、后屋、学校）；`gate_school_darkroom` 加 `ch3_keep`。池厅的碰撞和背景一格没改。给程序的说明：`docs/levels/ch3_b3_objects.md`（开头是不接就卡死的几条）。

**自检**：`check_ch3_b3.mjs`（新，约 20 s）、`check_ch3_b2`、`check_ch3_regress`、`check_ch3_stealth`、`check_guides`、两个 build 的 validate、vitest 598 项、`tsc` 全过。**没有在浏览器里走过**（程序还没接这些对象）。

**四人一队的安全出发窗口**（游戏自己的寻路逐帧模拟，池底减速生效；首尾相接的最长连续秒数）

| | 1 只 | 2 只 | 3 只 |
|---|---|---|---|
| 第 1 段 南池沿（一圈 35 s） | 19.25 | 19.25 | 15 |
| 第 1 段 北池沿 | 27.5 | 16.5 | 16.5 |
| 第 2 段 坡道 → 阀门区（一圈 27.3 s） | 21.5 | 18.25 | 15 |
| 节拍被打乱时最差（第 1 段 / 第 2 段） | 27.5 / 21.5 | 19.25 / 9 | 5.5 / 4 |

减速没做的话第 2 段是 20 / 16.5 / 13。窗口偏宽是有意的（第二批按一个人算过难返工过）；嫌松就减壁龛里停的次数（`lurk` 的 n）。

**和设计不同**
1. 叠影路线改成"缩在壁龛里、同步出来走一趟"（设计 1a 是东池沿来回走到底，四人一队错不开）。第 2 段三只都走到两个粉笔圈之间那一列（全程唯一没圈护着的地方），先后错开。
2. `_1a / _2a` 不是无条件生成，改认 `flag_ch3_round_N_done`（这个 flag 要程序加），好让三只同时生成。
3. 第 1 轮对质区收成 x12–13（x14 在红灯圈外）；加了落地检查点 `cp_pool_dark_0`。
4. 警长巡逻灯是位置记号，不是 `prop`（没有图，单测要求第三章 prop 都有图）。
5. 胶片带不算进"互动点间隔"：`ribbon_ada` 和电机斜挨着，但只在点名时用。
6. 阀门区的柱子之间只有 2 格宽（第二批定的碰撞），整块是安全区，按例外算。

**没做**：剧情列的几个可选调查点（薄膜远看、带子、粉笔圈、壁龛、找坡道提示）没单独放，可以挂在现有对象上或用触发区。

**待主会话裁决**
1. 剧情建议检修门改到 `flag_ch3_shutter_closed` 后开。我没改：出口已经要 `flag_ch3_ezra_freed`，停池后跳不过点名。
2. 美术清单没有 A 线警长巡逻灯的图；要图的话补一张，否则程序画灯光。
