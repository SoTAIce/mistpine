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

### 裁决结果（2026-11-29，总控回复）

1. 采纳。GDD #40 已同步成完整台词，提交在 PR #1 的分支上。
2. 同意，等做英文本地化时再统一挪进数据文件，这次不动。
3. 已记下，下次开关卡会话时改备注。

PR #2 等 PR #1 合并后由总控验收。本轮收工。

---

## 2026-12-03 · 本地剧情会话：俏皮台词与提示文案（分支 `claude/story-quips`，基于 7143c75）

### 做了什么
- **`src/story/quips.ts`**：总控草稿过目润色，连错线索 6 → 9 句、发呆插话每人 3–4 句。导出名、格式（"名字：台词"）不变。
- **奥蒂斯四段**（`seg4_school.json` 末尾）：`_taunt_sneak` 首句加一点；`_spotted_2` 补两句（"尤其是那个高个子"／菲利克斯"为什么每次都是我"）；`_spotted_3` 加一句收尾（"再来一次就打电话给你们妈妈"）。ID 不变。
- **新加的俏皮选项**，都挂在已有的闲聊对白上，**不需要新触发点**：
  - 古斯 `dlg_ch1_gus`：菲利克斯赊代币（"等你打破《火箭邮差》的最高分"）。
  - 哈维 `dlg_ch1_pike_idle`：菲利克斯要拍帅照（"相机还从来没学会撒谎……左边好一点"）。
  - 玛琳 `dlg_ch1_marlene_idle`：菲利克斯问收不收童工。
  - 露丝 `dlg_ch1_ruth_idle`：菲利克斯为踩坏花坛道歉（"等他回来，你们四个一起来帮我重新种"）。
- **目标分步**（`objectives.json`，用 #61 的 `steps`）：
  - `obj_find_out`：先指照相馆出口（直到 `flag_has_gray_spot_photos`），再指警长。
  - `obj_visit_gray_house`：露丝 → 卧室书桌 → 露丝修相机。
- `clue_gray_spot_photos` 摘要和详情写明"三块灰斑全在学校暗房附近"（P3 的"第四个"要靠这句）。
- `seg6_outskirts` 的"切回西奥（[1]）"改成 `[Tab]`（数字键触屏没有对应按钮）。

校验 `node docs/story/tools/validate_story.mjs` 0 错误；`npx vitest run` 102 项通过；`npm run build` 通过。没有在浏览器里实际玩到这些台词。

### 交给程序（条件改动，剧情不改代码）
1. **汽水招牌拍照提示**（`director.ts` `trg_main_street_soda_peek`）：现在拿到相机就弹"以斯拉在这儿拍过照。按 Q 举起相机试试"，会剧透 P3。请把条件改成 `flag_knows_soda_spot && !flag_photo_soda_sign`，文字换成：**"就是这儿：以斯拉圈出来的第四块灰斑。按 Q 举起相机。"**（`flag_knows_soda_spot` 由 P3 推论或调频回声设置，还没注册，随 P3 一起加。）窥视提示那条不变。
2. **触屏键名**：`touchKeyText` 的表里没有 `Shift`、`W/A/S/D`。剧情文本里用到了 `[Shift]`（暗面学校跑步教学）和 `[W][A][S][D]`（序章第一句）。建议加 `Shift: '跑'`（或触屏怎么跑就写什么），`[W][A][S][D]` 整体换成 `[摇杆]`。另外请确认对白框里 `speaker: system` 的行也走 `touchKeyText`（目前看只在 HUD 的提示/toast/字幕里替换）。
3. **离开格雷家的清单**（`director.ts` 约第 213 行）：P2 车库暗房做进来以后，`车库冲洗台上的东西` 一项建议改成两项：没拿红玻璃纸时"车库冲洗台上的红玻璃纸"；拿了但没冲出相纸时"车库放大机下那张相纸"。`obj_visit_gray_house` 的 `steps` 届时在"卧室"和"修相机"之间插一步 `until: flag_contact_sheet_developed`，文字"在车库暗房冲出以斯拉留下的相纸"，指向 `inspect_gray_garage_enlarger`。

### P2/P3 文字（机制 §7.4 的 ✎ 条目，剧情定稿；程序实现时直接用）
| 条目 | 定稿 |
|---|---|
| 琼进车库 | "这是以斯拉的小暗房。放大机下面还压着一张没冲的相纸。" |
| 放大机取相纸 / 白灯开着 | "放大机下压着一张曝过光的相纸。" / "白光一照，相纸一下子全黑了。……放大机里还夹着底片，再放一张。" |
| 显影盘：太亮 / 太黑 | "太亮了，什么都显不出来。" / "太黑了，什么都看不见。" |
| 安全灯没包红纸 | "灯泡是白的，开了也是白光。" |
| 包灯 | "剪下一小块包在灯泡上，大半卷还在。" |
| 显影演出 | ① 相纸在红光下慢慢浮出图像：主街，汽水招牌。② 招牌下的人行道上有一块灰斑，被红蜡笔圈了起来。③ 琼："旁边写着字……'第四个'。" |
| `clue_ezra_contact_sheet` | 标题"以斯拉的最后一张"；摘要"汽水招牌下的灰斑，被圈了出来，写着'第四个'。"；详情"以斯拉出门前在家放大的最后一张：主街的汽水招牌。招牌下面的人行道上有一块灰斑，被他用红蜡笔圈了起来，旁边写着'第四个'。" |
| `deduce_fourth_gray_spot` | 标题"汽水招牌下面也有一块灰斑：以斯拉知道那里也有'门'。"；提示 ①"以斯拉为什么要圈出那块灰斑？哈维那卷照片里的灰斑都在哪？" ②"把哈维的灰斑照片和这张相纸连起来。" ③"灰斑照片 + 以斯拉的最后一张。" |
| `radio_ezra_echo_soda` | "……汽水……底下……你拍……拍下来……" |
| 目标 | `obj_garage_darkroom`"冲出以斯拉留下的相纸"；`obj_find_fourth_spot`"以斯拉圈出来的'第四个'在哪？"；`obj_photo_soda`"去汽水招牌下面拍一张" |
| 车库提示链（琼） | ①"相纸怕光。以斯拉在家冲照片的时候，这屋里只会开哪盏灯？" ②"把红玻璃纸包在小安全灯上，再把顶灯关了。" ③"包灯 → 关顶灯 → 开安全灯 → 从放大机取相纸 → 放进显影盘。" |

这些文字等程序注册了对应 ID（flag、线索、推论、目标）后，剧情会话再写进 `clues.json` / `deductions.json` / `objectives.json` / `radio.json`。现在先不写，避免引用未注册的 flag。

---

## 2026-12-03 · 本地剧情会话：特写、过场插图、线索配图、彩蛋（分支 `claude/story-closeups`，基于 ce54f07，GDD #59）

### 做了什么
- **`src/data/closeups.json`**：24 个调查点有特写（总控原有的放大机保留）。覆盖暗房（放大机、显影盘、水槽、摔过相机的地砖、警戒线）、暗面教室（粉笔塔、垂下的底片）、后屋（跑团地图、线索板、《火箭邮差》街机）、主街（汽水招牌、警长的文件夹）、照相馆（1950 年大雾、样品墙）、玛琳的名牌、以斯拉卧室（笔记、法术卡、丹尼尔的照片、角色卡）、格雷家（寻人启事、车库暗房、晾衣绳）、北岭警告牌、莉迪亚的门禁卡。全部 `once: true`。几个加了 `requires_flag`，避免打断开场流程：显影盘和水槽要 `flag_prologue_done`，跑团地图要 `flag_backroom_open_done`，线索板要 `flag_clueboard_unlocked`，门禁卡要 `flag_lydia_badge_shown`。
- **序章过场插图**（`prologue.json`）：`cg_prologue_enlarger`（放大机）→ `cg_prologue_print_back`（相纸浮出背影）→ `cg_prologue_print_figure`（背后多了人影）→ 回头时收起 → `cg_prologue_print_closer`（人影贴近）→ "去门口"时收起。中间两张是同一构图的差分。
- **线索配图**：`clues.json` 14 条全部有 `image`，原有的 `photo_*` 保留；`clue_symbol_drop` / `clue_symbol_arrow_down` 用冲洗结果同名的 `photo_dark_ezra_room` / `photo_dark_soda_sign`。`item_gm_notebook` 加 `card_image: card_gm_legend`。
- **弱调查点彩蛋**：16 处调查文字加了一句（纸箱里的最高分榜、门缝里的薯条味、铁丝网上的毛线手套、在松林里挂松树味清新剂的黑色轿车、电话旁没划掉的"学校暗房——问谁？"、三副餐具、看鸣禽图鉴的黑色轿车（暗指雷恩的代号）、玛琳的几何作业、胶带、电话亭里数数的声音、寻狗启事比通缉令多、写着"赫斯"的照片袋（呼应玛琳没取的照片）、"说的就是你，菲利克斯"、科学展火山、"星期一小测"哭脸）。
  - ⚠ 这些文字在**关卡会话的生成脚本** `src/tools/levels/maps/*.mjs` 里，我只改了 `text` 字符串，然后用 `node src/tools/levels/build_ch1.mjs` 重新生成，8 张图自检全部 OK。改之前先确认过重新生成是干净的（diff 为空）。关卡会话以后改这些脚本时，请保留这些文字。
- **出图清单** `docs/story/closeup_art_list.md`：过场插图 4 张、特写 24 张（P0 18 张）、线索卡 15 张（3 张已有旧版），每张都写了尺寸、画面和参考。
- 校验脚本：目标有 `steps` 时，提示条数不少于步数就算合格（关卡会话把几个目标改成了每步一条提示）。

剧情校验 0 错误；`npx vitest run` 106 项通过；`npm run build` 通过。没有在浏览器里实际点开特写。

### 交给美术
按 `docs/story/closeup_art_list.md` 出图，放 `public/assets/closeups/`。建议先出 4 张序章过场插图和 P0 特写。

### 交给程序（可选）
- `photo_*` 线索卡图名和 `public/assets/photos/` 里的旧图同名。线索板应该从哪个目录取图，请程序确认（清单里写了：能复用旧图就先用）。

## 2026-12-17 · 本地剧情会话：第二章 Q 项裁决文字（分支 `claude/story-q-rulings-1217-626f9b`，基于 ae8d181）

- 只写文档，没改代码和数据。定稿在 `docs/story/ch2_q_rulings_text.md`：Q-4 三句提示润色、Q-5 第 6 段目标行 / 步骤 / 三级提示 / 琼的可选引导、Q-8 `check_fenn` 选人菜单标题、五人选项和应付台词。
- 交给程序 / 总控合并时注意：
  1. `playtest_1216.test.ts:35` 断言暗房提示含"等底片烧完"，换新句要同步改断言。
  2. Q-5 目标栏不写"满开"（是推论答案）；四张输入里只有日历可能缺，已给"看挂历"的步骤文字。
  3. `obj_ch2_fenn` 现在读完胶片或连出桥推论就会加出来，改必做后应等 `flag_deduced_wednesday`。
- 文字等用户看。

## 2026-12-19 · 本地剧情会话：Q-14 时间线台词 + 12-18 文字问题 T-2～T-8（分支 `claude/story-t-fixes-1219-29dbff`，基于 b1ef385，未合 main）

范围：只改了 `src/data/dialogue/ch2/` 四个文件和 `src/data/microfilm.json`（胶片文字，属对白文本）。没改 `.ts`。`validate_story` 0 ERROR / 50 WARN；`vitest` 44 个文件 505 项全过（没有测试断言这些文字）。字卡"周一，上午"由程序实现，位置：A 线第 5 段过桥后、第 6 段进图书馆前。

### Q-14 / T-1 时间线（原文 → 新文）
| 位置 | 原文 | 新文 |
|---|---|---|
| `microfilm.json` f11（1982 年报纸，旧报上的启事） | 图书馆闭馆通知：周日不开放。 | 图书馆启事：自本月起，周日闭馆；周一至周六，照常开放。（读起来是常规开放时间，不再像在说"今天"；周一上午来也说得通） |
| `dlg_ch2_library_deduce_wednesday` n3（菲利克斯） | ……那是后天。 | ……今天周一。周三，就是后天。（原句从周一看本来就对，是缺字卡才显得错；加"今天周一"把时间钉死，A、B 线都通） |
| `dlg_ch2_library_mother` n6（琼的母亲） | 你们要的，是 1982 年的日报？缩微胶片在…… | 今天学校停课，你们倒是一早就来了。……要的是 1982 年的日报？缩微胶片在……（多一句"停课、一早"，和字卡"周一，上午"互相印证） |
- 母亲 n1"你爸说你昨晚没回家"本来就是周日夜 → 周一上午，不动。第 7 段开头"周一，傍晚。"保持，前后一致。
- B 线检查：第 3～6 段对白里没有"周日"（grep 全 ch2 对白，"周日"只出现在第 2 段及前，"昨晚没回家"在 B 线也成立：B 线周日夜潜行车库）。第 6 段两版都经过上面三处，B 线本来就是周一，没被改坏。

### T-2 `dlg_ch2_theo_fingers`（以及 `_guilt` 同一句）
- 原：菲利克斯没说话，把自己的手，放在西奥的手旁边。
- 新：菲利克斯没再说什么，把自己的手，放在西奥的手旁边。

### T-3 费恩"穿黄雨衣的小姑娘"
- `dlg_ch2_fenn_b_check` 的 `fb_end`、`dlg_ch2_fenn_a_sheriff` n7：原"如果你们见到一位穿黄雨衣的小姑娘" → 新"如果你们**再**见到一位……"（"再"让它在任何一方是否暴露下都不显得没看见）。
- **新增节点 `fb_end_wren`**（只靠数据，不需要程序）：`fb_fail_wren`（雷恩自己出面失败）的 `next` 从 `fb_end` 改到它。新文："这个，请收着。这位小姐大概没见过什么。不过万一哪天……碰巧见到一位穿黄雨衣的小姑娘——她病了。请打这个号码。周三是个重要的日子，请让孩子们早点回家。"（带点讽刺，和前一句"我们没有见过"咬住。set_flags / give 与 `fb_end` 一致。）
- 没做的：`fb_pass` 且 `ch2_fenn_face=char_wren`（雷恩出面但检定通过）仍走普通 `fb_end`（"再见到"）。如要精确，需要程序给 `fb_pass` 加按 `ch2_fenn_face` 分支，量小，我认为不必。

### T-4 交接确认菜单标题问题重复
原因：菜单标题 = `warn_line` + `by_speaker` 主句，而两边都以"……你可以吗？"收尾。改法：**`warn_line` 全部去掉结尾的问句，只留提醒**，问句只出现一次（主句里）。
- seg5 信号灯：西奥"你已经透支过了。"琼"指针……早就过头了。"菲利克斯"我知道你很累。"玛琳"你快站不住了。"（原来各带"……你可以吗？"）
- seg3 汽水招牌：西奥"你的指针快到头了。"（原"……真的可以吗？"）；琼"指针……会过头。"（原"你确定？"）；菲利克斯"它在你手上抖。"（原"……要不要先喝一口？"）；玛琳"指针要爆了。"（原"你确定？"）
- seg8 放大机：西奥"指针在 70 上。再加一下……会过头。"（原带"……可以吗？"）；琼"指针 70。再加 35 就是透支。"（原"……喝一瓶再来？"）；菲利克斯"你头痛着呢。"（原"……要不要先喝一口？"）；玛琳"你站着都晃。"（原"……可以吗？"）
- 拼出的标题例：`玛琳：你快站不住了。　灯。你。……你可以吗？`

### T-7 / P-25 检定面板文字（定稿，**不改代码**，交程序改 `src/core/d20.ts:90` 的 `PENALTY_LABELS`，同步 `playtest_1218.test.ts:116` 断言）
- 原：雷恩头痛 ≥ 80（耳鸣）
- 定稿：**耳鸣压着：雷恩头痛 ≥ 80**（说的是效果在前、条件在后，和面板里其他加值说明的口气一致；"耳鸣压着"四个字玩家一看就懂是减值）。备选：`雷恩耳鸣（头痛 ≥ 80）`。

### 交给总控 / 程序（不在我的目录范围内，没改）
1. **T-5**：`src/data/deductions.json:94` 和 `src/data/objectives.json:500` 写"莉迪亚的警告"，线索卡标题是"别靠近水塔"。建议两处都把"莉迪亚的警告"改成"别靠近水塔"（四张卡名就能一一对上）：`红灯泡 + 周三试验 + 别靠近水塔 + 被圈起来的日子。` / `线索板上连这四张：红灯泡、周三的试验、别靠近水塔、被圈起来的日子。`
2. **T-6**：`src/data/objectives.json:529`"烧掉底片：修好放大机的灯座" → "烧掉底片：让琼修好放大机的灯座（站在放大机前，切到琼）"。"雷恩按 E 没反应"是程序行为，建议雷恩按 E 时弹一句"灯座坏了，得让琼来。"（要程序挂）。
3. **T-8**：触屏上的"（↑↓ 选择，E 掷骰）"和手柄栏"按住 Tab / RB"是 UI 字符串，代码侧改；文字建议：触屏"（点选项，再点掷骰）"，手柄栏"长按 RB 切换角色"。
4. 字卡"周一，上午"出现后，`docs/story/chapter2.md` §2 A 线第 5→6 段的时间已经一致，不需改动。

## 2026-12-23 · 本地剧情会话：第三章大纲（分支 `claude/story-ch3-outline-1222-8ee7c8`，基于 c2e29c9，未合 main）

- 只写文档：新增 `docs/story/chapter3.md`（《第三章：点名》，约 47 分钟，序章 + 9 段 + 尾声，新地图 3 张）。没改代码、数据、地图、GDD。`validate_story` 0 ERROR / 50 WARN。
- 解法：不对抗、不牺牲。七个人是"快门线"，1982 年的试验从没点过结束；小队停显（不定影）、替七人答到，以斯拉以主持人身份宣布休会，快门关上。
- 前两章悬念回收表见 §4；章节新玩法：分层同步 + 拖延对质、点名应答、软时钟、红灯换乘（§1、§7）。
- **待用户裁决 12 条**见 chapter3.md §9；需要主会话在 GDD §11 登记的只有"第三章总体"（若采纳 §9 第 1、2、7 条）。
- **待剧情自己改（用户确认大纲后）**：`world.md`、`characters.md` 补第三章内容；`dlg_ch2_lydia_truth` 的"站在池子里"建议改成"坐进窗口座"（避开原著水箱，见 §10 第 6 条）。
- **以数据为准处**：莉迪亚真相台词（"以前是她，以后是他"）、`clue_lydia_warning`（丹尼尔留下关阀门）、桥栏 M.H. 数据里没有答案，见 §11。
- 第二章序章是否补做：第三章不强依赖，见 §9 第 12 条。

### 2026-12-23 追加 · 第三章大纲按用户裁决修订

- **用户裁决**：12 条全部照推荐（第 12 条 A+C）；加三点修改：①第 8 段减负：对质两轮、暗面两段，"丹尼尔同意过"挪到第 7 段做示范；②暗面不关死：红光点大多失效，留**学校暗房红灯**一处，尾声一个镜头；③`dlg_ch2_lydia_truth` n4 改成"坐进窗口座"（本次唯一的数据改动）。
- **时长**：全章如实改为约 48 分钟（第 8 段 7 分钟，第 7 段 4.5）；序章夜数改为第十九夜（周二凌晨按 6 倍流速只有约 19 夜）。
- **同步更新**：`world.md`（新图、§2.4 观测站内部、§5.5 点名与休会、名词表）、`characters.md`（以斯拉 / 玛琳 / 雷恩的第三章补充、七人名单）。GDD 和 HANDOVER 没动，待主会话登记（第 1、2、7 条）。
- `item_daniel_badge_active` 的发放已核对：`dlg_ch2_lydia_badge` n2 会给，不用补（总控更正）。
- 校验：`validate_story` 0 ERROR；`tsc --noEmit` 通过；`vitest run --exclude ".claude/**"` 523 项通过（用主目录 `node_modules` 的临时目录联接，已移除）。

## 2026-12-23 · 本地剧情会话：第三章第一批对白和登记（分支 `claude/story-ch3-b1-1223-ff212a`，基于 f5c038d，未合 main）

- **提交**：6e54b5b 登记（全章 ID，程序会话可先取）→ be21549 序章和第 1～2 段 → 49fa94d 第 3～4 段。
- **对白**：`src/data/dialogue/ch3/` 8 个文件。
- **校验**：`validate_story` 0 ERROR / 109 WARN（基线 50，多出的 59 个是新对白还没挂接）；`vitest` 526 项通过；`tsc --noEmit` 通过。没有在浏览器里看过。
- 校验器只改了一处：把 `ch3/` 纳入检查。它仍不扫 `maps/ch3/`，地图合并后要补。

### 交给程序：挂接顺序（对白 ID 省略前缀 `dlg_ch3_`）
| 时机 | 对白 |
|---|---|
| 序章 | `prologue_membrane` → `prologue_breath` →（应答时 `prologue_breath_fail`）→ `prologue_breath_pass` → `prologue_symbols` →（选错 `_redo`；自己选对 `_right`；第三次自动 `_assisted`）→ `prologue_end`（设 `flag_ch3_prologue_done`） |
| 第 1 段 | `backroom_open` → `wren_remember_<theo/june/felix/marlene>`（按 `require_flags` 播能播的第一段）→ `seat_start` → 牵手小玩法（没拦住 `seat_retry`，成功或自动成功 `seat_held`，程序设 `flag_ch3_seat_practice_done`）→ `backroom_decide` → `backroom_a` 或 `backroom_b`（加目标 `obj_ch3_prepare`） |
| 暗房 | `pike_cabinet`（给 `item_daniel_last_roll`）→ `darkroom_teach` → 小冲洗（点错 `darkroom_wrong_order`；停显后 `darkroom_after_stop`；定影后 `darkroom_after_fix`）→ `darkroom_result`（给照片道具和两条线索，设 `flag_ch3_roll_developed`）。之后再找哈维：`pike_after` |
| 五金店 | `hardware_marlene`（给 `clue_hess_ledger`）→ 工具箱 `toolbox_locked`（3 次错 `toolbox_hint`，6 次 `toolbox_auto`）→ `toolbox_open`（给 `item_hess_badge`，设 `flag_ch3_marlene_father_known`）。之后：`marlene_after` |
| 格雷家 | 露丝 `gray_ruth_a` / `_b` → 书桌 `ezra_desk`（给线索，设 `flag_ch3_ezra_rule_found`）→ 出门 `gray_gloves`（仅 A） |
| 线索板 | 推论 `deduce_stop_not_fix` 自动播同名对白；**四个 flag 齐了（`deduced_stop`、`roll_developed`、`marlene_father_known`、`ezra_rule_found`）回到后屋时要播 `backroom_plan`**，它设 `flag_ch3_plan_set`、加 `obj_ch3_gate`。不挂这一步，第 2 段目标完不成 |
| 第 3 段 | 黑板 `gus_board` → `theo_stay` → 上车 `pickup`（设 `flag_ch3_departed`）→ `road_a` 或 `road_block_b`（失败节点设 `flag_ch3_roadblock_failed`、`flag_ch3_gate_late`，之后黑屏到东门） |
| 第 4 段 | `lydia_gate`（设 `flag_ch3_gate_open_card`，软时钟开始）；铁门：有 `flag_ch2_has_badge` 播 `pump_door_badge`，否则按时 `pump_door_nobadge`、迟到 `pump_door_nobadge_late`；进门 `gate_entered` |
| 第 4 段提示 | 能力（琼偷听改走对讲机 `radio_ch3_guard_chat`，没有对白）：`gate_felix_bucket`、`gate_marlene_pry`、`gate_wren_light`、`gate_theo_mark`；被发现 `gate_spotted_1/2/3`（按次数）；时钟 `gate_warn_60`、`gate_warn_20`、`gate_late`。B 线绕路时已设 `gate_late`，**不要再播 `gate_late` 对白**（里面有莉迪亚离开，按超时那一刻写的） |

其他：
- `darkroom_result` 只给照片道具，不扣胶卷罐；`item_daniel_last_roll` 由程序拿掉。
- 小冲洗按裁决要做，所以没写 `dlg_ch3_darkroom_develop`（砍掉时的备用过场）。
- `clue_hess_ledger` 的 `detail` 里有一个换行，线索板是否按两行显示没看过。
- 看守和司机的台词用旁白加“看守：‘…’”，录音和看守频道复用了 `radio_police` 说话人：没有头像的新说话人要加进 `src/tests/portrait.test.ts` 的白名单，以后有白名单位置可以换回独立 ID。

### 交给关卡 / 总控
- **目标占位**：`obj_ch3_gate` 及之后 7 个目标（东门的分步也是）指在 `map_northridge_outskirts/spawn_from_forest`。地图合并后，东门分步改到第三章的出生点 / 泵房门，后面几个改到各自地图的物件（`_note` 已标）。
- **`radio_ch3_guard_chat`**：已加进 `radio.json`（总控确认这个文件的文本归剧情）。说话人 `npc_guard_security`，`channel: normal`、`garble: never`，都是现有取值；原 `dlg_ch3_guard_chat` 已删。
- 线索配图用了 `cu_hess_ledger`、`cu_ezra_close_rule`（关卡文档的命名），过场图 `cg_ch3_prologue_membrane`。
- 第二章的工作证判断用 `flag_ch2_has_badge`（和机制、大纲一致）。

### 登记里和文档不同的地方
- 多登记一个 `flag_ch3_ezra_rule_found`（书桌读过收尾规则），两份设计文档里没有。
- `flag_ch3_prologue_symbols` 是关卡文档的名字，和机制的 `symbols_right/assisted` 重复，登记了，建议程序只用后两个。
- 没登记 `fluid_front` 相关、`var_ch3_wash`、`cp_ch3_drain_mid`。
- 七人进了 `characters.json`（`playable: false`，属性全 0，没有图）。

### 追加：按关卡旧图补的 ID（2026-12-23）
- `characters.json`：`npc_guard_security`、`npc_guard_grey`、`npc_ch3_van_driver`、`npc_ch3_kid`（都不可操作，没有图）。
- `dlg_ch3_harvey_darkroom`：哈维的 NPC 台词，引导冲洗；胶卷冲出来以后程序要让 `dlg_ch3_pike_after` 排在它前面（`pike_after` 有 `require_flags`）。
- `dlg_ch3_gus_street`：古斯的日常搭话，整个第三章都能重复；傍晚黑板那段仍是 `dlg_ch3_gus_board`，建议以 `flag_ch3_plan_set` 为条件排在前面。
- 带上关卡分支（213123b）的地图跑校验：0 错误（108 个警告）。

## 2026-12-23（PST）· 本地剧情会话：第三章第二批对白和数据（分支 `claude/story-ch3-b2-1223-34085f`，基于 a7ecc9a，未合 main）

- **提交**：7d6d97c 第 5 段 → 4ee7086 第 6 段 → 3d75446 第 7 段 → 587a56d 数据。
- **对白**：`dialogue/ch3/seg5_tunnel.json`（48 段）、`seg6_archive.json`（20 段）、`seg7_pool.json`（35 段）。
- **数据**：新文件 `confrontations.json`（只有示范 `confront_demo`）；`deductions.json` 两条推论各加 `start_dialogue`；`clues.json` 5 张卡补 `image`（`cu_tunnel_whiteboard`、`cu_trial_record`、`cu_fade_index`、`cu_transfer_forms`、`cu_tape_rack`）；`radio.json` 加两条。线索、推论、目标、flag、道具的条目第一批已经登记好，文字没改。
- **校验**：`validate_story` 0 错误 205 警告（原 104，多出的 101 个是新对白还没挂接）；`vitest` 576 项通过；`tsc --noEmit` 通过。没有在浏览器里看过。

### 交给程序：挂接顺序（对白 ID 省略前缀 `dlg_ch3_`）

同一时机列了几段时按表里顺序播；带 `require_flags` 的条件不满足就跳过。

**第 5 段 `map_station_tunnel`**

| 时机 | 对白 | 设置 / 给予 | 接什么 |
|---|---|---|---|
| 进图 | `tunnel_enter` → `tunnel_radio_a`（A）或 `tunnel_radio_b`（B）→ `tunnel_plates`（有底板） | — | `set_strain at_most 30`、`cp_tunnel_1`、`tunnel_cp_1` |
| `trg_tunnel_fork_1`（泵房铁门外，灯 1 之前） | `pa_call_1`（菲利克斯拉住她、雷恩提出“请让它拉”） | `flag_ch3_pa_call_1`、`flag_ch3_wren_used_reflex_compass` | 开始被拉。玩家按住牵手：`compass_hold_<theo/june/felix/marlene>`（按按键的人）+ `pa_hold`；45 秒后再响 `pa_repeat`；走到点 `pa_arrived`；叫满 3 次发 `radio_ch3_wren_fork_1` |
| 雷恩第一次走近灯 1（点亮之前） | `tunnel_lamp_teach` | — | 之后开分队面板；选定留守者播 `tunnel_keeper_<theo/june/felix/marlene>`（默认菲利克斯） |
| 第一次进暗面 | `tunnel_cross_first`；西奥也进了再播 `tunnel_theo_dark` | — | 面板里西奥灰掉的那一行用 `tunnel_theo_limit` 的文字 |
| 暗面点灯 2（第一次） | `tunnel_lamp_dark` → 出灯后 `tunnel_lamp_two` | — | `cp_tunnel_2`、`tunnel_cp_2` |
| 段 B 白板 `inspect_tunnel_whiteboard` | `tunnel_whiteboard` | 给 `clue_wed_schedule`（可选） | — |
| `trg_tunnel_fork_2` | `pa_fork_2` | — | 牵手、重复同上；叫满发 `radio_ch3_wren_fork_2` |
| 灯 3 出灯后 | `tunnel_cp_3` | — | `cp_tunnel_3` |
| 进段 C | `tunnel_late_guard`（迟到） | — | — |
| 进大厅 | `tunnel_b_guard`（B） | — | — |
| 读卡门 `door_archive_reader` | `archive_door_badge`（要 `flag_ch3_toolbox_open`），否则 `archive_door_june` | `flag_ch3_archive_door_open`、`flag_ch3_red_lamp_route_done`、`clue_tunnel_route`、加 `obj_ch3_archive` | → `map_station_archive` |

- 死路和可看的东西：F1 尽头 `door_boiler`、F2 尽头 `door_f2`、大厅假门 `door_annex`、`tunnel_pump_room`、`tunnel_pipes`。
- 能力提示（第一次操作到谁播一次，做法同 `GATE_HINTS`）：`tunnel_theo_mark`、`tunnel_june_hint`、`tunnel_felix_barrel`、`tunnel_marlene_bulb`、`tunnel_wren_lamp`；第一次休息 `tunnel_rest`。
- 失败：被看守发现 `tunnel_spotted_1/2/3`（按次数）；被叠影抓 `tunnel_caught_1/2`；过灯后跪下 `tunnel_kneel`。

**第 6 段 `map_station_archive`**

| 时机 | 对白 | 设置 / 给予 | 接什么 |
|---|---|---|---|
| 进图 | `archive_enter` → `archive_cp` | — | `set_strain at_most 40`、`cp_archive` |
| 试验记录 | `trial_record` | `clue_trial_record_open` | — |
| 褪色指数表 | `fade_index` → `fade_theo_known`（要 `flag_theo_shows_fingers`），否则 `fade_theo_hidden`，两段只播一段 | `clue_fade_index` | — |
| 调动单 | `transfer_forms` | `clue_transfer_forms` | — |
| 磁带架 | `tape_rack` | `flag_ch3_archive_tapes_seen` | 解锁开盘机；没看过就点开盘机：`deck_locked` |
| 开盘机（琼调频） | `nora_tape` | `clue_nora_tape` | 解锁电话；没听过就点电话：`phone_locked` |
| 调频点 `echo_archive_line_zero` | `line_zero` | — | — |
| 电话（琼调频 + 雷恩干扰 +20） | `phone_connect` → `ezra_call`（画面切暗面插图） | `flag_ch3_ezra_call_done`、`item_ezra_pool_map`、`clue_ezra_pool_map` | 之后再点电话：`phone_after` |
| 四张输入卡齐了 | `archive_deduce_prompt`（播一次） | — | 线索板 |
| 两条推论 | `deduce_seven_are_shutter_cable`、`deduce_close_the_shutter` 由推论自动播 | `flag_ch3_deduced_cable` / `_close` | 第二条播完接 `pa_call_2` |
| 第二次口令（不被拉，无输入） | `pa_call_2` | `flag_ch3_pa_call_2`、`flag_ch3_archive_done`、加 `obj_ch3_pool_talk` | 开 `door_archive_to_pool`。门没开时点它：`archive_door_locked` |

**第 7 段 `map_tower_pool`（现实层）**

| 时机 | 对白 | 设置 | 接什么 |
|---|---|---|---|
| 进图 | `pool_arrive` → `pool_cp` | — | `set_strain at_most 30`、`cp_pool_real` |
| `trg_pool_fenn_talk` | `fenn_talk` → `fenn_offer` → `fenn_hand_again`（要 `flag_fenn_saw_fingers`），否则 `fenn_hand_first` → `fenn_daniel` | `flag_ch3_fenn_met` | 开示范对质 |
| 示范对质 | `conf_demo_intro` → 面板（`confrontations.json` 的 `confront_demo`） | 成功设 `flag_ch3_demo_rebuttal_done` | 面板关掉接 `fenn_codeword` |
| 费恩念口令 | `fenn_codeword` → 玩家控西奥按住牵手（雷恩走向 `seat_goal_pool`） | — | 牵住 `seat_theo_held`（程序设 `flag_ch3_theo_held_wren`）→ `seat_theo_felix` / `seat_theo_again`（按第二章谁握过，可能都不播）；约 4 秒没牵住 `seat_theo_unheld` |
| 两条路汇合 | `seat_no` → `seat_no_card` → `seat_no_trade` | — | `fenn_minute` |
| 一分钟 | `pool_vote` → `pool_move` → `pool_refuse` | `flag_ch3_theo_vote_called`、`flag_ch3_fenn_offer_refused` | 队伍站到 `spawn_pool_vote_1..5` |
| 分队 | `pool_split` | `flag_ch3_split`、加 `obj_ch3_pool_stop` | 四人过 `lamp_red_gate_pool`。第二批到这里为止 |

- 可看的东西：`pool_basin`、`pool_chairs`、`pool_lamp`、`pool_red_lamp`、入口门 `pool_door_locked`。
- 西奥禁入的提示文字：`pool_theo_forbid`；他试图窥视：`pool_theo_no_peek`。

### 程序要注意

- **`clue_1982_bridge_film` 要保底**：第二章桥上调查才给，第 6 段第一条推论要它。进第三章或进档案室时 `ensure_clue`，章节选择的预设也要带上。
- `flag_ch3_archive_done` 登记的归属是 code，这里由 `pa_call_2` 设（门在第二次广播之后开）；导演不要在推论那一刻提前设。
- `confrontations.json` 比机制 §4.2 多两个字段：`intro`（开面板前的讲解）、`hint`（错两次后琼那句）。
- 广播用说话人 `radio_police`（本文件里叫“广播里的费恩”），录音带用 `phone_voice`（叫“录音带”）：两个都没有头像，已在头像白名单里，所以没有新建说话人。
- 短句（能力、检查点、失败）每段一到两个节点，可以用 `dlgText` 压成字幕。

### 交给关卡 / 总控

- 目标 `obj_ch3_tunnel`、`obj_ch3_archive`、`obj_ch3_pool_talk` 的 `target` 仍是占位（本分支上没有新地图）。地图合并后建议改到：`lamp_red_gate_1` → `inspect_archive_trial_record` → `npc_dr_fenn_pool`。
- **待主会话裁决**：`explore_log.json` 这一批没加条目。每个 key 都要有代码触发点（`interactions2.test.ts` 会查），两份设计文档也没要求。想加的话，候选是锅炉房门后的说话声、“资料附楼”假门，需要程序一起挂。

## 2026-12-23（PST）· 本地剧情会话：第三章第三批对白和数据（分支 `claude/story-ch3-b3-1223-59c8f8`，基于 56e99e5，未合 main）

- **对白**：`dialogue/ch3/` 新增 `seg8_talk.json`、`seg8_dark.json`、`seg8_roll.json`、`seg9_drain.json`、`epilogue.json`。
- **数据**：`confrontations.json` 加 `confront_1`、`confront_2`；新文件 `roll_call.json`（`roll_pool`）；`radio.json` 加 11 条 `radio_ch3_pool_*`；`recap.json` 加 `ch3`；`objectives.json` 改了 `obj_ch3_pool_stop` / `roll_call` / `exit` 的 target 和 `pool_stop` 第 1 级提示。flag、道具、线索、角色没有新增。
- **校验**：`validate_story` 0 错误 341 警告（多出来的是新对白还没挂接）；`vitest` 598 项通过。没有在浏览器里看过。

### 交给程序：挂接顺序（对白 ID 省略前缀 `dlg_ch3_`；`radio:` 开头的是对讲机条目，省略前缀 `radio_ch3_pool_`）

从 `cp_ch3_batch2_end` 接：第二批的“到此为止”字卡换成接第 8 段。带 `require_flags` 的条件不满足就跳过。

**第 8 段（`var_ch3_pool_phase` 3～10）**

| 时机 | 对白 / 对讲机 | 设置 | 接什么 |
|---|---|---|---|
| 四人落地 | `pool_dark_enter` | — | 走进 `trg_pool_talk_1` |
| `trg_pool_talk_1` / `_2`，8 格内有叠影警觉 | `radio:wait`（只提示，不弹面板） | — | 叠影回巡逻再弹 |
| `trg_pool_talk_1` | `radio:confront_1`（1.5 s 预告）→ 面板 `confront_1`（`conf_1_intro` → `conf_1_fenn` → 选错 `conf_1_wrong*`、错 2 次 `conf_1_hint` → `conf_1_ok`） | `confront_result` 按失误数设 `round_1_first_try` / `_b` / `_x` | 失误 0 播 `radio:after_clean`，否则 `radio:after_miss` → `cp_pool_dark_1` + `pool_cp_dark_1` |
| 段 1 起点（一次） | `radio:june_noreply` | — | 广播开始 |
| 第一声广播前 | `radio:june_warn` | — | — |
| `trg_pool_no_reply_zone` 每声 | `radio:call_1`～`call_4` 循环 | — | 应答：第一次 `pool_responded`，以后 `pool_responded_again`；设 `flag_ch3_pool_responded` |
| 段 1 行走，每 25 s | `pool_walk_1_1`～`1_4`，用 `dlgText` 压字幕，不暂停；叠影警觉 / 追击时不播 | — | 播完 4 条就停 |
| 能力第一次用上 | `pool_june_hint` / `felix_hint` / `marlene_hint` / `wren_hint` | — | 各一次 |
| 调查点（关卡想放就放） | `pool_membrane`、`pool_ribbons`、`pool_chalk`、`pool_hide`；找坡道 `pool_ramp_hint` | — | — |
| 被叠影抓 | `pool_caught_1` / `_2`（按次数） | — | 回检查点 |
| `trg_pool_talk_2` | `radio:confront_2` → 面板 `confront_2`（同上，`_2_`） | `round_2_*` | `radio:after_*` → `fenn_your_hand`（设 `flag_ch3_theo_hand_refused`）→ `set_strain at_most 40`、`cp_pool_dark_2` + `pool_cp_dark_2` |
| 下到池底 | `pool_ramp_enter` | — | — |
| 段 2 行走 | `pool_walk_2_1`～`2_4`，同段 1 | — | — |
| 进阀门区 | `valve_enter` → `cp_pool_valve` + `pool_cp_valve`；阀轮 `valve_dg` | — | — |
| 对的人第一次走近热点 | `valve_echo_ready` / `hook_ready` / `wheel_ready` / `motor_ready` | — | — |
| 别人走近热点 | `valve_need_june` / `felix` / `marlene` / `wren` | — | “该谁了”条高亮 |
| 雷恩干扰电机 | `wren_consent_valve`（`asker` 格式，同第二章；`valve_motor` 要 `consent_decline: true`） | — | 读条 |
| 每步完成 | `valve_echo_done` / `hook_done` / `wheel_done` / `motor_done`，然后按**完成个数** 1 / 2 / 3 播 `valve_left_3` / `_2` / `_1`（第 4 个不播） | 四个 `flag_ch3_valve_*` | — |
| 停池 | `pool_stopped` | `flag_ch3_pool_stopped`、加 `obj_ch3_roll_call` | 点名 |
| 点名 `roll_pool` | `roll_begin` → 每个名字 `ask` → 选错 `roll_wrong`、错 2 次 `hint` → 选对 `ok` →（这个名字错过 ≥2 次）`unfinished` → 带子升起 | `var_ch3_roll_index` / `_answered` | 第 7 个之后接 `roll_felix_joke`（设 `flag_ch3_felix_joke`），卡尔的带子在笑话末尾升起 |
| 七个过完 | 7/7：`roll_full`；否则 `roll_partial` | 7/7 设 `flag_ch3_roll_complete` | 休会 |
| 休会 | `adjourn` → `shutter` →（镜头切现实）`lamp_fired` → `fenn_codeword_empty` →（切回）`ezra_carry` →（全员到 `spawn_pool_return`）`fenn_last` | `ezra_adjourned`、`shutter_closed`（对白里设），`ezra_freed`（程序设）、加 `obj_ch3_exit` | 第 9 段 |
| 点操作廊上的费恩 | `fenn_pool`（第二批地图已经引用，之前漏写） | — | — |

**第 9 段（过场，没有追逐）**

| 时机 | 对白 | 设置 | 接什么 |
|---|---|---|---|
| 检修门打开 | `exit_door_open`；没开时点它 `exit_door_locked` | `cp_ch3_drain` + `drain_cp` | 玩家走到门口 |
| 进门，黑屏过场 | `drain_lamps` → `drain_fluid` | — | 到排水口 |
| `spawn_drain_exit` | `drain_out` → `drain_road_a`（A）或 `drain_road_b`（B） | `flag_ch3_drain_exit` | 尾声 |

**尾声**

| 时机 | 对白 | 设置 | 接什么 |
|---|---|---|---|
| 格雷家门廊 | `porch_a` 或 `porch_b` → `porch_ruth` → `porch_ezra` → `ep_why` → `ep_why_guilt`（要 `flag_theo_guilt_hint`）→ `ep_why_answer` | 之后 `set_gates_dead` | 黑屏到后屋 |
| 后屋 | `ep_chairs` → `ep_wren_sit_theo/june/felix/marlene`（播能播的第一段，可能没有）→ `ep_map` → `ep_hand` → `ep_window_a` 或 `_b` → `ep_fenn` → `ep_gates` → 有 `flag_ch3_roll_complete` 播 `ep_roll_full`，**否则**播 `ep_roll_partial` | — | 投票 |
| 投票 | `ep_vote`（玩家二选一） | `flag_ch3_final_photo`；选“定下来”设 `flag_ch3_photo_fixed` | 暗房 |
| 照片 | 有 `photo_fixed` 播 `ep_photo_fixed`，**否则**播 `ep_photo_loose`（它没有 `require_flags`，程序二选一） | `flag_ch3_complete`（程序设） | 章末回顾 `recap.ch3` → 最后镜头 |
| 最后镜头之后 | 黑屏 `ep_end`（“第三章　完”） | — | 回标题 |

**最后一个镜头（演出说明，没有对白、没有字幕）**
- `map_school`，夜里，现实层。镜头固定在暗房门口的走廊，不跟人，不显示 HUD、目标箭头和手电。
- 奥蒂斯（`npc_otis_miller`）拖着拖把从走廊一头慢慢走进画面，停在暗房门口。
- 他停下以后设 `flag_ch3_darkroom_light_on`，门缝下透出一线红光（`fx_school_darkroom_door_red`）。他低头看着，不动。约 3 秒。
- 声音只有拖把蹭地，停下后全静。不加音乐、不推镜头、不开门。然后黑屏。

### 程序要注意
- `confront_result` 这个 effect 还没实现：`ui/confront.ts` 现在把 `on_ok` 直接交给 `applyEffects`，要在这里拦下来，按失误数设 flag，`var_ch3_rebuttals` +1（机制 §4.4）。
- `roll_call.json` 要在 `src/data/index.ts` 里接进 `DATA`。字段：`intro`、`wrong`、`options`、`hint_after_wrong`、`count_if_misses_le`、`entries[].{npc, answer_by, clue, ribbon, ask, answer, hint, unfinished}`、`after_last`、`full`、`partial`。
- `call_zone` 现在按角色名拼 `radio_ch2_chorus_*`，第三章要改成读 `radio_ch3_pool_call_1`～`4`。
- `consentAsker` 要有 `flag_ch2_wren_terms` 才弹“可以吗”；没有这个 flag 的存档会直接读条。
- 带子里的声音用说话人 `phone_voice`（本章叫“带子里的声音”）：七个人没有头像图，用 `npc_nora_winters` 等当说话人会让 `portrait.test.ts` 失败。名字由点名面板的名牌显示。

### 交给关卡 / 总控
- 目标 target 暂指 `map_tower_pool` 已有物件（`lamp_red_gate_pool`、`seat_goal_pool`、`door_pool_service`）。第三批地图合并后，`obj_ch3_pool_stop` 应改到 `valve_pool`，`obj_ch3_roll_call` 改到 `trg_pool_roll_call`。
- 地图属性：`confront_id` = `confront_1` / `confront_2`，`roll_id` = `roll_pool`。
- **待主会话裁决**：关卡 §3.4 写检修门 `door_pool_service` 在 `flag_ch3_pool_stopped` 后开，这样停池后可以不点名就走到门口。建议改成 `flag_ch3_shutter_closed`。
- 后续可做：`validate_story.mjs` 只扫 `maps/ch1`，不扫第二、三章地图引用的对白（`dlg_ch3_fenn_pool` 就是这么漏的）。
- 没做：手机上一屏的实际排版没在浏览器里看过（新台词每句都不超过 34 字）；`cg_ch3_final_photo` 还没画，回顾里按无图处理。
