# 第二章对白交付说明（剧情会话，2026-12-09 PST）

分支 `claude/story-ch2-dialogue`（从 `origin/claude/ch2-design` 切出）。依据：`docs/story/chapter2.md`、`docs/mechanics/ch2_mechanics.md`、`docs/levels/ch2_levels.md`。**没有改代码、地图、美术。**

## 1. 交付了什么

| 文件 | 内容 | 数量 |
|---|---|---|
| `src/data/dialogue/ch2/prologue.json` | 序章：雷恩出逃 | 5 段 |
| `seg1_backroom.json` | 第 1 段：入门、说不了、"设备"、约定（选项）、费恩的车、空椅子、暗房、汽水招牌 | 9 段 |
| `seg2_police.json` | 第 2 段：周日计划（A/B）、A 线警局三段、B 线街头拦截（成败两版）、琼与西奥、两个电话、格雷家车库 | 12 段 |
| `seg3_sign.json` | 第 3 段：五金店（`check_marlene`）、哈维的照片、回五金店（成败两版）、修招牌各步、确认对白、点亮 | 11 段 |
| `seg4_dark_street.json` | 第 4 段：暗面主街各教学点、暗面电话 | 7 段 |
| `seg5_bridge.json` | 第 5 段：桥、底片、断口、合唱相关、透支、信号灯确认、揭晓 | 12 段 |
| `seg6_library.json` | 第 6 段：琼的母亲、缩微胶片两帧反应、日历、三条推论 | 7 段 |
| `seg7_fenn.json` | 第 7 段：费恩来访（A、B 两版）、`check_fenn`、名片、西奥的手（含 `flag_theo_guilt_hint` 变体） | 12 段 |
| `seg8_negative.json` | 第 8 段：窥视看见、哈维、修灯座、确认、烧底片、铁盒 | 8 段 |
| `seg9_lydia.json` | 第 9 段：莉迪亚（软、硬两版）、真相、"我回去换他"、激活工作证 | 6 段 |
| `epilogue.json` | 尾声：椅子、角色卡、回声、A/B 结尾 | 5 段 |
| `src/data/clues.json` | +9 条线索（`clue_1982_accident` 用 `variants` 区分 A/B） | 9 |
| `src/data/items.json` | +8 个道具 | 8 |
| `src/data/deductions.json` | +3 条推论（输入集合与机制 §8 的线索 ID 一致） | 3 |
| `src/data/radio.json` | +10 条（4 条合唱叫名字、电话保底、铃的指令与回应等） | 10 |
| `src/data/closeups.json` | +6 张特写文字（图用美术清单里的 ID） | 6 |
| `src/data/barks.json` | +4 条（另 6 条在 `ch2_pending.json`） | 4 |
| `src/data/recap.json` | +`ch2` 条目：10 张幻灯片 + outro（图为美术清单里的 ID，一张用 `null`） | 1 |
| `src/data/microfilm.json` | 新文件：12 帧，f04、f09 是目标帧（机制 §9.3 格式） | 12 帧 |
| `src/data/ch2_inspect_text.json` | 新文件：32 个调查点的文字（含翻页类、角色专属） | 32 |
| `src/data/ch2_ensure.json` | 新文件：`ensure_clue` 保底文字（`clue_red_bulbs`、`clue_lydia_warning`） | 2 |
| `src/data/ch2_pending.json` | 新文件：目标 10 条、自言自语 6 条，等地图和物件到位再并入 | 16 |
| `src/data/flags.json` | +62 个第二章 flag（只增量） | 62 |
| `docs/story/tools/validate_story.mjs` | 校验范围从 `ch1/` 扩到 `ch1/` 和 `ch2/` | — |
| `docs/story/flags_needed.md` | 补第二章 flag 表 | — |

合计：对白 **94 段、约 449 个节点**。

## 2. 校验结果

- `npx vitest run`：**180 个全部通过**。
- `node docs/story/tools/validate_story.mjs`：1 个 ERROR（`dlg_ch2_fenn_b_check` 的 `mark_target: npc_dr_fenn`，地图里还没有这个 NPC，等关卡会话加；机制 §5.2 写的就是它），109 个 WARN（都是"对白还没被程序或地图引用"）。

## 3. 为什么有 `ch2_pending.json`

`core / feedback1 / inspect_tier / objective_steps / puzzles` 这几个测试会校验**所有**目标和自言自语：目标的地图、物件必须存在，指向的调查点必须是 K 级。第二章的地图（`map_library`、`map_photo_darkroom`）和物件（`exit_main_street_to_police`、`door_pry_soda_box` 等）还没做，电话亭也还没有 `tier_if`，所以直接放进 `objectives.json` 会让测试变红。`ch2_pending.json` 里的内容文字都已定稿，关卡和程序合入后并入主文件即可。

## 4. 对白格式说明（给程序）

1. 基本格式照第一章：`version`、`speakers`、`dialogues`、`start`、`nodes`，`next` / `choices` / `check`，`set_flags`、`give`、`cg`、`emotion`。
2. **条件变体用整段对白拆开**：运行器没有"按 flag 选行"，所以同一场戏的不同版本是不同的对白 ID，用整段对白的 `require_flags` 选。director 挑选顺序见 §5。
3. **确认对白**（`dlg_ch2_wren_consent_soda` / `_signal` / `_enlarger`）：说话人写 `"speaker": "asker"`，节点带 `by_speaker`（西奥、琼、菲利克斯、玛琳各一句）和 `warn_line`（`predicted_strain ≥ 100` 时插入的提醒，格式同 `by_speaker`）；选项带 `action`：`cast` / `cancel`。信号灯那段是单选。节点 `text` 是兜底文字。**这是机制 §9.3 的格式**，和第一章的 `check` / `choices` 不冲突，但运行器要认 `by_speaker`、`warn_line`、`action`。
4. **`check`**：`check_marlene`、`check_fenn` 的字段按机制 §5：`bonus_flags`、`bonus_items`（`{线索 ID: 加值}`）、`bonus_vars`（`{变量: {"0": 2, "1": -1, "2": -2, "3+": -3}}`）、`penalties`、`mark_target`。**`speaker_lock` 没用。**
5. **合唱叫名字**：`call_zone` 的 `calls[].name` 对应 `radio_ch2_chorus_theo / june / marlene / wren`（说话人 `radio_chorus`）。**第 4 声的"差点应答"**是 `dlg_ch2_bridge_wren_near_answer`（脚本事件 `evt_wren_near_answer`）。
6. 新说话人（`radio_chorus`、`npc_june_mother`、`voice_theo_father`、`voice_okafor_father`）的头像是 `null`；`asker` 只是占位名，运行时换成最近的队员。雷恩在第二章的显示名是"雷恩"（第一章是"穿黄雨衣的女孩"，不改）。

## 5. 挂接表（谁在什么时候启动）

> `pick` 表示 director 按顺序试，第一个满足 `require_flags` 的播放。

| 对白 | 触发 |
|---|---|
| `dlg_ch2_prologue_intro / _door / _headache / _pool / _drain` | 序章：开场 / 走到电子门 / 门禁之后（教学提示）/ 水塔下 / 排水口 |
| `dlg_ch2_backroom_arrival` → `_wren_cannot_say` → `_wren_device` → `_backroom_terms` | 第 1 段：开局，一场接一场 |
| `dlg_ch2_fenn_car` | 第 1 段：约定之后，窗外白车经过（脚本） |
| `dlg_ch2_gus_chair` | 第 1 段：古斯拉椅子，之后去照相馆 |
| `dlg_ch2_wren_lamp_teach` | 第 1 段：第一次切换到雷恩，对后屋落地灯 |
| `dlg_ch2_darkroom_arrive` → `dlg_ch2_wren_soda_sign` | 第 1 段：到照相馆暗房 → 段末 |
| `dlg_ch2_sunday_plan_a / _b` | 第 2 段开场；pick 按 A、B（`require_flags` 已写） |
| `dlg_ch2_station_sheriff` → `_station_ruth`（脚本）→ `_station_tuesday` → `_station_leave` | A 线警局 |
| `dlg_ch2_street_sheriff_pass / _fail` | B 线街口拦截；pick：pass 在前，fail 在后 |
| `dlg_ch2_june_theo_b` → `dlg_ch2_booth_call_dads` | B 线：琼与西奥 → 电话亭（含 `item_transformer`、`clue_1982_accident`、`flag_ch2_bridge_lead`） |
| `dlg_ch2_gray_garage_badge` / `_gray_watcher_caught` | B 线：车库工具箱 / 被看守发现 |
| `dlg_ch2_hardware_marlene` → `dlg_ch2_wren_joins_team` / `dlg_ch2_pike_photo` → `dlg_ch2_hardware_return_pass / _fail` | 第 3 段；回五金店的两版按 `check_marlene` 结果 pick |
| `dlg_ch2_sign_survey` / `_sign_box_pried` / `_sign_transformer_missing / _fixed` / `dlg_ch2_wren_consent_soda` / `_sign_lit` | 第 3 段：修招牌各步 |
| `dlg_ch2_dark_enter / _dark_peek_teach / _dark_frame / _dark_pry_teach / _dark_shove_demo / _booth_call / _dark_exit` | 第 4 段（次序以机制 §4.2、关卡 §5.1 为准：门框 → 窥视 → 撬棍/推开 → 电话 → 出口） |
| `dlg_ch2_bridge_arrive` / `_bridge_film_after` / `_bridge_gap_reveal` / `_bridge_chorus_hint` | 第 5 段 |
| `dlg_ch2_bridge_wren_near_answer` / `_collapse` / `_responded` / `_chase_start` | 合唱第 4 声 / 头痛 100 / 有人应答 / 追逐开始 |
| `dlg_ch2_wren_consent_signal` → `_bridge_escape` → `_bridge_signal_spent` | 信号灯 |
| `dlg_ch2_bridge_real_marks` | 现实层桥栏 `inspect_river_pier_marks` |
| `dlg_ch2_library_mother` / `_microfilm_f04 / _f09`（读帧后）/ `_library_calendar` | 第 6 段 |
| `dlg_ch2_library_deduce_bridge / _wednesday / _warning` | 推论的 `start_dialogue` |
| `dlg_ch2_fenn_arrive` → A：`_fenn_a_sheriff`、`_fenn_a_codeword_light`；B：`_fenn_b_intro`、`_fenn_b_codeword`、`_fenn_b_held / _unheld`、`_fenn_b_check`、`dlg_ch2_sheriff_b_folder` | 第 7 段 |
| `dlg_ch2_fenn_card` / `_theo_fingers`（pick：`_theo_fingers_guilt` 在前）| 第 7 段共同结尾 |
| `dlg_ch2_darkroom_follower` / `_pike_negative` / `_enlarger_loaded / _fixed / _consent_enlarger / _burned` / `_pike_collapse_variant`（`var_ch2_wren_collapses > 0`）/ `_pike_cabinet` | 第 8 段 |
| `dlg_ch2_forest_wait` → `_lydia_soft`（pick 在前）/ `_lydia_hard` → `_lydia_truth` → `_lydia_trade` → `_lydia_badge` | 第 9 段；`_hard` 没有 `require_flags`，作兜底 |
| `dlg_ch2_epilogue_chips` → `_epilogue_card` → `_epilogue_radio` → `_epilogue_a / _b`（pick 按 A、B） | 尾声 |

## 6. 待裁决

1. **第 4 段次序**：`chapter2.md` 里是"入口 → 窥视 → 电话 → 门框 → 撬棍 → 出口"（上一轮按当时的关卡建议改的），而关卡文档 §5.1 和机制 §4.2 已定为"门框 → 窥视 → 撬棍/推开 → 电话 → 出口"（电话要等推开教学做完才响）。对白不依赖次序。**建议以机制和关卡为准，大纲随后由剧情会话改。**
2. **`ensure_clue` 的变体写在哪**：机制 §9.4 的 `{"type": "ensure_clue", "variant": "flag_ch2_default"}` 要求线索卡有同名变体。为了不改第一章已有条目，我把保底文字放进 `ch2_ensure.json`。**建议程序直接读这个文件**；如果要用 `clues.json` 的 `variants`，请程序自己加。
3. **`ch2_pending.json` 的并入时机**：地图和物件到位后由谁并入？**建议关卡会话合入地图时顺手并，或由主会话在集成分支做。**
4. **`item_final_roll` 与 `item_negative_registered`**：我按"同一卷底片的前后两个状态"各写了一条道具。**建议只留 `item_negative_registered`**（机制 §4.4 说以它为准），`item_final_roll` 可删。
5. **flag 注册**：`flags.json` 我追加了 62 个第二章 flag（`owner` 为 `story` 或 `code`）。其中 `flag_soda_transformer_fixed` 和关卡的 `flag_soda_transformer_fitted` 含义重复，**请程序合并成一个**，另一个删。
6. **`mark_target: npc_dr_fenn`**：地图上还没有这个 NPC，校验脚本会报 ERROR。**请关卡在 `map_backroom` 加费恩（或随行站位）。**
7. **新目标 ID**：`obj_ch2_wren`、`obj_ch2_sheriff`、`obj_ch2_bridge_lead`、`obj_ch2_bridge`、`obj_ch2_lydia` 是我为"每段有目标箭头"新增的（机制只列了 5 个）。**不要可以删。**

## 8. 目标补充（2026-12-10，分支 `claude/story-ch2-objectives`）

- `obj_ch2_bridge` 改成 5 步：去桥 → 看晾着的底片 → 走到断口 → 合唱（不要应答）→ 信号灯逃生。`until` 依次是 `flag_ch2_river_arrived`（新，`dlg_ch2_bridge_arrive` 末句设置）、`flag_river_film_seen`、`flag_ch2_bridge_gap_view`、`flag_ch2_bridge_chase`、`flag_ch2_bridge_revealed`；第 1 步指向主街出口，其余在桥图上。合唱那一步没有指向物件。
- 新增 `obj_ch2_fenn`（第 7 段，三步，A、B 用 `skip_if` 分开）：回后屋 → A「别让费恩进后屋」/ B「躲好，留一个人出面」，`complete_when: flag_ch2_fenn_visited`。**添加方式**：只能走数据，所以挂在 `deduce_bridge_is_people` 和 `deduce_wednesday_full_develop` 两条推论的 `add_objective` 上。玩家读完胶片、没做推论就直接回后屋时不会有这个目标；**建议程序在 `ch2_director.ts` 的第 7 段分支里再补一行 `this.objective('obj_ch2_fenn')`**。
- 没有用调试面板截图验证（只跑了数据校验和 273 项测试）。

## 9. 云端测试裁决后的对白修改（2026-12-12，分支 `claude/ch2-rulings-story-32dcdc`）

用户裁决的 L2、L5、B 线时间线、被发现送回位置，只改了对白文字（`seg2_police.json`、`seg8_negative.json`）。

B 线现在的时间顺序：周日早上计划 → 警长拦截 → 电话亭 →（天黑以后）格雷家车库 →（第二天）修招牌。

**待主会话裁决**
1. B 线的第 3–6 段因此挤在周一，和大纲的"周日中午修招牌 … 周一上午缩微胶片"对不上；游戏内文字到第 7 段"周一，傍晚"没有直接矛盾。`chapter2.md` 时间表暂未改。
2. B 线玩家如果绕路、在打电话之前就拿了工作证，电话末尾的"还剩车库里的工作证"和车库末尾的"第二天"会说不通。要堵住需程序让 `pickup_daniel_badge_garage` 在 `flag_ch2_dads_called` 之后才可拿。
