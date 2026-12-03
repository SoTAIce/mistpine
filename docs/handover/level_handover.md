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
