# 第一章对白交付说明（剧情会话）

## 1. 交付了什么

| 文件 | 内容 |
|---|---|
| `src/data/dialogue/ch1/prologue.json` | 序章：暗房、显影、门（4 段） |
| `src/data/dialogue/ch1/seg1_backroom.json` | 第 1 段：开场、线索板教学、后门插销、古斯（5 段） |
| `src/data/dialogue/ch1/seg2_main_street.json` | 第 2 段：白色货车、警长 d20、哈维、玛琳，以及 NPC 的回访对白（10 段） |
| `src/data/dialogue/ch1/seg3_gray_house.json` | 第 3 段：费恩来访（纯过场）、露丝、相机、卧室（8 段） |
| `src/data/dialogue/ch1/seg4_school.json` | 第 4 段：奥蒂斯、暗房、暗面教学、叠影、底片、追逐、回现实（16 段） |
| `src/data/dialogue/ch1/seg5_develop.json` | 第 5 段：照片、漏拍提醒、争执（3 段） |
| `src/data/dialogue/ch1/seg6_forest.json` | 第 6.1–6.2 段：松林、莉迪亚（对白选项）、小屋红光门、烧印（9 段） |
| `src/data/dialogue/ch1/seg6_outskirts.json` | 第 6.3 段：分头、池下、逃跑（4 段） |
| `src/data/dialogue/ch1/epilogue.json` | 尾声：坦白、最后一张照片、敲门（3 段） |
| `src/data/clues.json` | 全部 14 条线索的标题、摘要、详情（`clue_darkroom_locked` 用 `variants`） |
| `src/data/deductions.json` | 3 条推论的提示文本；`deduce_northridge_tower` 结尾 `start_dialogue dlg_ch1_argument` |
| `src/data/objectives.json` | 15 个目标的文字和三级提示；`complete_when` 与程序占位完全一致 |
| `src/data/radio.json` | 10 条对讲机消息 |
| `src/data/photos.json` | 补上 `photo_darkroom` |
| `docs/story/ch1_hooks.json` | 每段对白由哪个地图物件 / 触发区、在什么时机启动 |
| `docs/story/flags_needed.md` | flag 清单（无新增，全部已注册） |
| `docs/story/tools/validate_story.mjs` | 校验脚本 |

`symbols.json` 原有内容已经完整，没有改动。

**对白 ID 以 `src/story/director.ts` 的首选 ID 为准**（也就是程序占位文件 `src/data/placeholder/dialogue_ch1.json` 里的 ID），占位里的 57 段全部有了正式版本，另外新增 6 段：`dlg_ch1_gray_bedroom`、`dlg_ch1_school_otis_zone`、`dlg_ch1_school_dark_blackboard`、`dlg_ch1_ruth_camera_wait`、`dlg_ch1_cabin_need_red` 已在 director 里接好。`dlg_ch1_sheriff_check` 的节点名保留 `sheriff_001` → `sheriff_002`（检定），因为 `src/tests/core.test.ts` 依赖它。

## 2. 校验结果

```
node docs/story/tools/validate_story.mjs
对白 63 段 / 287 个节点；地图 8 张；flag 45 个（待程序注册 0 个）
校验通过：0 个错误，6 个警告
```

脚本检查：跳转、说话人、表情、可达性、flag 注册与来源、道具 / 线索 / 目标 / 地图 / 对讲机引用、`mark_target`、地图物件上的 `dialogue` / `radio` / `photo_id` / `on_interact`、`ch1_hooks.json` 的挂接点、`src/story/*.ts` 引用的对白是否存在。故意改坏一个文件（错误跳转、未知说话人、未知线索、拼错的 flag）四种错误都能报出来。

`npx vitest run`：22 个测试全部通过。

剩余 6 个警告都不需要剧情处理：
- `src/data/dialogue/ch1_sample.json` 与正式文件 ID 重复（加载器让 ch1/ 优先，不影响运行；建议程序会话删掉旧样例）。
- director 第 197、599 行是"有就播"的旧 ID 可选分支，现在走的是新 ID。
- `obj_dad_camera_broken` 是运行时物件；`flag_camera_needs_repair` 是旧 ID，director 里的兼容分支。

## 3. 需要关卡会话配合

- 不需要额外改动。可选：如果想让调查黑板直接走对白，可给 `inspect_school_dark_blackboard` 加 `dialogue=dlg_ch1_school_dark_blackboard`；director 目前已经代为处理，不加也行。

## 4. 需要程序会话配合

- 删除旧样例 `src/data/dialogue/ch1_sample.json`（或者留着也行，ch1/ 会覆盖）。
- `npx tsc --noEmit` 目前在 `src/story/director.ts` 有 4 个错误（`openClueBoard` 是 private、`Monster.harmless` 不存在），属于程序会话正在写的代码，和剧情数据无关。

## 5. 待主会话裁决

- 无新的结构问题。对白运行器只支持 `require_flags`（没有"未满足"条件），NPC 按进度切换对白已由 director 的 `npcDialogue()` 负责，现有结构够用。
