# 剧情会话交接笔记

产出全部在 D:\tries\strange_things\docs\story\：world.md、characters.md、chapter1.md、asset_list.md、dialogue_sample.json。

## 给机制会话的关键设定（会影响系统设计）
- 核心意象是"底片"：暗面 = 小镇的底片，光 = 曝光（暗面怕光），**红光 = 安全灯 = 双层切换点**。
- 叠影（monster_afterimage）：看不见，靠感知暗面里**可见、慢速扩散的声波**；稳定光让它后退，手电直射约 1 秒让它僵直；**会被快没电时闪烁的光吸引**；被抓不死，白屏后回检查点。
- 沟通谜题：拍照（item_dad_camera）→ 照相馆冲洗 → 照片显出暗面墙上的粉笔符号 → 用主持人笔记的图例在线索板上解读；回话用"法术卡挡在手电前烧印"，耗电。
- 第一章可操作：西奥（标记，被标记目标让队友 d20 +2）、琼（调频 / 修理）、菲利克斯（弹弓）。雷恩只在结尾登场。
- d20 正式示范只有 1 次：说服警长，剧情暂用属性名 stat_speech、DC 12，属性体系请机制会话定，剧情照改。

## 待主会话裁决（12 条，完整列表在 chapter1.md 第 5 节）
重点是：固定红光点还是随时切换、声波可见、低电量吸引怪物、拍照冲洗机制、暗面里分头行动、序章是否操作以斯拉、角色尺寸。

---

## 2026-11-29 · 云端剧情会话：第一章占位文本清点（分支 `claude/story-ch1-polish`）

### 清点结果

逐个 ID 对照 `src/data/placeholder/` 和正式文件（顶层 ID 一致，正式文件优先）：

| 类别 | 占位条目 | 正式文件缺的 | 说明 |
|---|---|---|---|
| 对白 `dialogue_ch1.json` | 57 | 0 | 运行时 `PLACEHOLDER_USED.dialogues` 为空 |
| 线索 `clues.json` | 6 | 0 | 正式版比占位多 `detail` 和 `image` 字段 |
| 目标 `objectives.json` | 16 | 0 | `obj_prologue` 的正式文本原来和占位一字不差，这次重写了 |
| 对讲机 `radio.json` | 4 | 0 | |
| 照片 `photos.json` | 1 | 0 | `photo_darkroom` 没有文本字段，只有数据，和占位相同属正常 |

`director.ts` 里 `dlg('A', 'B')` 这种写法是"先找 A，没有再找 B"。第二个 ID（例如 `dlg_ch1_dark_arrival`）是程序早期起的名字，正式文件里一律用的是第一个 ID，所以不缺。

### 本轮改动（只改了文本）

- `obj_prologue`：标题改成"冲洗最后一张照片"，贴合以斯拉的视角；提示按地图实际位置重写（放大机在北、显影盘在南、门在南边）。
- `obj_retake_photos`（GDD #39）：第 1 条提示改成"缺哪张补哪张"（原来写的是两张都要拍，但漏拍时可能只缺一张）；第 3 条写明去派克照相馆找哈维、换场景后回后屋拿照片，和 `obj_develop` 的说法一致。

### 校验

- `validate_story.mjs`：0 个错误，3 个警告。3 个警告都不用处理：
  - `dlg_ch1_outskirts_arrive`、`dlg_ch1_dark_after_hide` / `dlg_ch1_dark_long_hall`：程序用 `real()` 判断，对白不存在就走另一条分支（分别是不播放，和播放 `dlg_ch1_school_hall_plan`）。剧情方案就是不写这几段。
  - `obj_dad_camera_broken`：运行时才生成的物件。
- `npm run build` 通过；`npm test` 26 个测试全部通过。

### 待主会话裁决

1. **GDD #40 的台词和代码不一致**。GDD 写的是"琼：我得守着门。"，`director.ts` 的 `recallBlock` 写的是"琼：我得守着门。你们去，我在这儿听着。"。剧情认可代码里的完整版：后半句交代了她会一直开着对讲机，符合琼稳重的性格，代码**不用改**。建议把 GDD #40 的引文改成完整版。
2. **代码里写死的角色台词**（程序负责，剧情不改）：`director.ts:560` 奥蒂斯"嗯？……谁在那边？"、`GameScene.ts:1928` 对讲机"📻 琼：……现在没什么要说的。"，还有几条 `toast` / `say` 提示（`director.ts:88、93、180、491`）。文本本身没问题，但以后做英文本地化时，建议程序把它们挪进数据文件（对白或 `ui_text`），不急。
3. **给关卡会话**：`map_main_street` 的 `trg_main_street_soda_peek` 备注写的是"提示可以窥视（V）"，但 `input_bindings.json` 里窥视是 X 键，V 是对讲机。这只是备注，不影响游戏，下次重生成地图时顺手改掉就行。

### 还剩什么

- 第一章剧情文本没有还在用占位的了。
- 等用户试玩（HANDOVER P0 第 4 项）后，根据反馈调整对白节奏。
