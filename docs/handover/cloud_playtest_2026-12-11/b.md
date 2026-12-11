# B：第二章逐段走查 + 连续通关（云端程序会话 B，2026-12-11 PST）

分支 `claude/cloud-playtest-b`（基于 `claude/cloud-playtest-2026-12-11` 2f0d81f）。
驱动：Playwright（预装 chromium）连 `npm run dev`，网址 `?debug`；视口以 iPhone 横屏 844×390（hasTouch、isMobile）为主。用 testkit 的 `goto / use / advance` 真按键走路、互动、推对白；跳段用标题"选择章节 → 按段开始"或 `jumpToCh2`。

> 进行中：本文件边测边写。

## Bug

### B1 进图 / 对白后队友全挤到领队脚下，看起来只剩一个人（已修）
- **现象**：第 1 段开场对白结束后，四个人叠在同一格，只看得到雷恩（截图 `shots/b-seg1-followers-stacked.png`）。所有换图、换人之后都会这样，不只第二章。
- **复现**：选择章节 → 第二章 → 按 E 推完开场对白，人不要动。
- **原因**：跟随者的目标点 `trailPoint` 在领队轨迹不够长时返回轨迹起点（= 领队脚下）；进图时散开的站位立刻被拉到领队那一格。
- **修了**：b373e65。轨迹不够长时跟随者原地站着（`followTarget` 返回 null），领队走开后再沿轨迹跟。单测 `party_rules.test.ts`「跟随者目标点 followTarget」。实机：开场对白后四人保持散开，走动后正常跟随。

### B2 第二章第 1 段出不了后屋，第 1 段走不完（P0，已修）
- **现象**：从"第二章"或"第 1 段 后屋"开始，和古斯说完话后走到后门，按不动也走不出去；调查后门显示"插销卡住了"。第二章从头玩会卡死在第一张图。
- **复现**：选择章节 → 第二章 → 推完开场 → 和古斯对话 → 走到左下后门 (3,10) 往下走。
- **原因**：后门 `door_backroom_back` 是 `door_locked`，第一章由第 1 段事件打开、`Director.onMapLoaded` 每次进后屋再设一次 open；第二章由 `Ch2Director` 接管 `onMapLoaded`，没人开门。
- **修了**：d6c5e22。`Ch2Director` 进后屋时把后门设为开。单测 `cloud_playtest_b.test.ts`「第二章进后屋时后门是开的」。

### B3 第 1 段段末没挂：`obj_ch2_wren` 永远完不成，周日计划一出后屋就播（已修）
- **现象**：① 和古斯说完话目标仍是"听雷恩把话说完"，箭头一直指着古斯；② 一出后屋到主街立刻播第 2 段"周日计划"（台词说"雷恩留在哈维先生那边休息"，其实还是周六深夜、雷恩跟在队里）；③ 之后箭头指回后屋古斯，第 1 段目标挂到通关。
- **原因**：设 `flag_wren_joined` 的 `dlg_ch2_wren_soda_sign`（剧情挂接表：到暗房 → 段末）没有任何地方播；周日计划只看 `flag_ch2_wren_terms`。同时没挂的还有 `dlg_ch2_fenn_car`（约定之后白车经过）、`dlg_ch2_wren_lamp_teach`（第一次切到雷恩）。
- **修了**：d6c5e22。暗房 `dlg_ch2_darkroom_arrive` 后接 `dlg_ch2_wren_soda_sign`；周日计划改为要 `flag_wren_joined`；`flag_wren_joined` 后按路线给第 2 段目标；开场四连后接白车；后屋第一次切到雷恩播落地灯教学（`Ch2Director.update`）；`obj_ch2_wren` 分两步（找古斯 → 送雷恩去暗房，箭头经主街、照相馆指到暗房休息点），提示改为两条。单测 `cloud_playtest_b.test.ts`「第 1 段剧情串联」5 条。实机：后屋 → 主街（不再播周日计划）→ 照相馆 → 暗房，播哈维 + 汽水招牌，目标完成；切到雷恩播落地灯教学，按 R 两次干扰吊灯，头痛 +20。

### B4 当前角色不是 1 号时，进图散开站位和 1 号叠在一格（已修）
- **现象**：以雷恩为当前角色进暗房，西奥和雷恩站在同一格。
- **原因**：散开偏移按队伍序号取，当前角色固定站 [0,0]，1 号也取 [0,0]。
- **修了**：4e1a3a0。偏移按跟随顺序取（`spreadRank`）。单测 `party_rules.test.ts`「进图散开序号 spreadRank」。

### B5 第 2 段雷恩应留在暗房，却一直跟着队伍（已修）
- **现象**：周日计划台词"雷恩留在哈维先生那边休息。我们去。"之后雷恩仍跟着去警局；第 3 段的 `dlg_ch2_wren_joins_team`（"暗房的门开了。雷恩走出来……我可以一起去吗？"）没有挂。
- **修了**：6ac1c66。周日计划（A/B）之后把雷恩移到暗房待命（跨图成员，队伍栏变灰，切不过去；进暗房能看到她）；第 3 段哈维交出玛琳照片后播 `dlg_ch2_wren_joins_team`，雷恩回到身边跟随。单测「第 2 段雷恩留在暗房，第 3 段拿到照片后入队」。截图 `shots/b-seg2-wren-stays.png`（队伍栏雷恩变灰）。

### B6 第 2 段 A 线警局只有警长一段，之后没有目标；第 3 段没有目标（P0，已修）
- **现象**：① 在警局里箭头指着门口（目标的对象是主街上的警局入口），叫人往外走；② 和警长说完后露丝不进门、没有"周二八点"和出门的对话，也拿不到丹尼尔的工作证；③ 之后目标栏空了，没有人告诉你去五金店找玛琳、修汽水招牌（`obj_ch2_fix_sign` 没有任何地方添加），第二章从这里起没有指引。
- **原因**：`dlg_ch2_station_ruth / _tuesday / _leave` 只有剧情数据，导演没挂；`flag_ch2_ruth_enters` 没人设；修招牌目标没人加，目标的三步也没有玛琳和哈维照片这两环。
- **修了**：261e6ba。A 线警长设 `flag_ch2_sheriff_met` 后设 `flag_ch2_ruth_enters` 并依次播露丝 → 周二 → 出门；`flag_ch2_bridge_lead`（A 警长 / B 爸爸的电话都会设）后加 `obj_ch2_fix_sign`；修招牌目标前加三步：五金店找玛琳（检定过了或没过都算）→ 照相馆找哈维 → 把照片带给玛琳（提示相应加三条）；`obj_ch2_sheriff` 的目标改为警局里的警长。另：第一次碰后巷配电箱 / 变压器 / 灯管先播 `dlg_ch2_sign_survey`，没有变压器碰变压器播 `dlg_ch2_sign_transformer_missing`。单测「第 2 段 A 警局、第 3 段修招牌的串联」3 条。实机：警长 → 露丝 → 周二 → 出门连播，拿到工作证，目标变成"先去五金店请玛琳帮忙"，箭头经主街指向五金店。

### B7 回五金店玛琳播第一章对白，玛琳永远不入队（P0，已修）
- **现象**：拿到哈维给的照片回五金店，和玛琳说话播的是第一章"红灯泡"那段，`dlg_ch2_hardware_return_pass / _fail` 不播，`flag_marlene_joined` 设不上，修招牌卡死（撬棍在玛琳手里）。
- **原因**：第二章 NPC 换对白规则按 `npc_marlene` 写，地图里玛琳的 `npc` 属性是 `char_marlene`，查表用的是 `npc` 属性，查不到就落回地图的第一章对白。
- **修了**：b2e3710。按地图 `npc` 属性和对象 ID 两个都查（`ch2NpcDialogueAny`）。单测「第 3 段：回五金店玛琳的对白」。实机：检定通过 / 没过两次都试了，回店播对应的 return 对白，玛琳入队、拿到撬棍和变压器。

### B8 招牌修好后目标栏空着（已修）
- **现象**：汽水招牌点亮、`dlg_ch2_sign_lit` 播完后没有任何目标和箭头，`obj_ch2_bridge` 要进了暗面主街才加。
- **修了**：4575fc4。`flag_ch2_gate_soda_open` 时加 `obj_ch2_bridge`，并在目标最前面加一步"现实里路被货车堵了，穿过汽水招牌的红光点从暗面走"（新 flag `flag_ch2_dark_entered`，进暗面主街时设，已登记 flags.json）。单测「第 3 → 4 段衔接」，`ch1_progress.test.ts` 桥上分步测试同步更新。

### B9 分队面板默认把玛琳留在现实层（已修）
- **现象**：第一次穿汽水红光点，分队面板默认勾西奥、琼、菲利克斯、雷恩，玛琳"留守"；第 4 段撬木板、推开都要玛琳（剧情和关卡写的是菲利克斯留守招牌）。截图 `shots/b-seg4-split-panel-default.png`（修前）。
- **原因**：默认勾选是队伍顺序前 4 个；`force_roster` 效果没有任何对白用。
- **修了**：103253c。招牌修好后到桥上逃脱前，导演设分队默认"菲利克斯留守"（面板底部也显示"菲利克斯留守"），玩家仍可改。单测「第 4、5 段分队默认菲利克斯留守」。

### B10 从汽水红光点进暗面主街，第 4 段开场不播（P0，已修）
- **现象**：正常流程穿过汽水招牌进暗面，没有 `dlg_ch2_dark_enter`，目标也没加（只有调试跳段、读档这种"换图进来"才播）。
- **原因**：开场挂在 `onMapLoaded`，同一张图换层不走它。
- **修了**：efaf0e4。导演 `onGateCrossed` 第二章分支：进暗面主街时播开场、设 flag、加目标。单测「第 4 段开场：穿过汽水红光点」。

### B11 被抓回检查点后，进图对白每次重播（已修）
- **现象**：在暗面主街被公园叠影抓两次，`dlg_ch2_dark_enter`（9 句）每次都重播。
- **原因**：回检查点先按快照载入（快照里没有 `ev_*`"播过"变量）→ 进图时导演以为没播过 → 再播；载入后才把当前变量补回去。第一章也有同样的风险。
- **修了**：51133ad。载入前就把当前 flag 并集、当前变量（`var_gate_power` 仍取快照）放进快照（`checkpointRestoreSnap`）。单测「被抓回检查点不重播进图对白」。

### B12 暗面里换人到现实层的菲利克斯，暗面整队被瞬移回现实层（P0，已修）
- **现象**：第 4 段在暗面按 Tab 轮换，切到留守汽水招牌的菲利克斯那一刻，在暗面跟随西奥的雷恩、玛琳（和西奥本人）都出现在现实层招牌旁边，暗面里只剩琼；再切回去队伍已经散了。
- **原因**：`updateFollowers` 对"跟随"状态但不在当前角色那一层的人直接瞬移到当前角色身边（跨层）。
- **修了**：bcc75df。跟随者只跟同一层的当前角色，另一层的人原地等，当前角色回到那一层后接着跟（`followsAcrossLayer`）。穿红光点本来就由 `crossGate` 显式搬人，不受影响。单测「跟随者不跨层瞬移」。

### B13 第 4 段门框对白没挂（已修）
- **现象**：走到暗面门框 `trg_main_dark_frame` 什么都不发生；关卡只在 note 里写了"播 dlg_ch2_dark_frame（一次）"。
- **修了**：bcc75df。导演 `onTrigger` 加这一条。单测「第 4 段门框对白」。实机：走到门框播"门框。现实里是墙，暗面里是洞。显影不完全。"

### B14 推开教学之后箭头直接指出口，不指电话亭（已修）
- **现象**：推开示范后加了"接暗面电话亭的电话"目标，但它排在 `obj_ch2_bridge` 后面，箭头仍指西南出口；撬木板之前也没有指向木板的一步。
- **修了**：6ea9a89。`obj_ch2_bridge` 补两步：撬木板（玛琳）→ 接电话亭；提示加两条。单测 `ch1_progress.test.ts` 桥上分步。

> 2026-12-11 07:35 PST 左右云端容器重启（5 小时额度重置），浏览器状态丢失；之后第 5–9 段先用"按段开始"逐段走，再从头连续通关一遍（见文末）。

### B15 第 5 段跳段 / 旧存档在桥上，箭头指回主街红光点（已修，B8 引入）
- **现象**：B8 给 `obj_ch2_bridge` 加了"进暗面"一步后，"第 5 段 河湾桥"跳段（预设没有 `flag_ch2_dark_entered`）箭头指回主街汽水红光点。
- **修了**：2f2ad93。第 4 段那三步加 `skip_if: flag_ch2_river_arrived`；第 5 段预设补 flag。单测「第 5 段跳段 / 旧存档：桥上不再指回汽水红光点」。

### B16 第 5 段桥上逃脱后目标栏空着（已修）
- **现象**：信号灯穿越、`dlg_ch2_bridge_escape` 播完，`obj_ch2_bridge` 完成，下一个目标（图书馆缩微胶片）要进了图书馆才加。
- **修了**：f26f7e5。`flag_ch2_bridge_revealed` 时加 `obj_ch2_read_microfilm`。单测「第 5 → 6 段衔接」。

### B17 第 6 段读完缩微胶片后目标栏空着，没人提示推论（已修）
- **现象**：读完两帧后没有目标；`obj_ch2_fenn` 只由线索板推论（`deduce_bridge_is_people`）或回后屋时加，但没有任何提示要推论；关卡的 `trg_library_deduce` 没挂。
- **修了**：ca3e7f8。`flag_library_microfilm_read` 时加 `obj_ch2_fenn`；`trg_library_deduce` 读完胶片且没推出时 toast 一次"按 C 打开线索板……"。单测「第 6 → 7 段衔接」。

### B18 第 7 段费恩搜查中切到雷恩弹"落地灯教学"（已修，B3 引入）
- **现象**：搜查倒计时中换成雷恩去躲，弹出第 1 段的落地灯教学对白（跳段时没有 `flag_ch2_wren_switched`）。
- **修了**：3da1e08。教学只在第 1 段（`flag_wren_joined` 之前）。单测「落地灯教学只在第 1 段」。

### B19 第 7 段结束后目标栏空着；B 线警长文件夹没挂（已修）
- **现象**：名片、西奥的手播完后没有目标（`obj_ch2_see_follower` 要进暗房才加）；B 线 `dlg_ch2_sheriff_b_folder`（警长从后门塞文件夹、`flag_ch2_cover_30`、车祸线索）没有任何地方播。
- **修了**：c690b65。第 7 段共同结尾在西奥的手之后，B 线播警长文件夹，然后加 `obj_ch2_see_follower`。单测「第 7 → 8 段衔接」。实机（B 线）：搜查 → 暗语 → 握手 → check_fenn → 名片 → 西奥的手 → 文件夹，目标指向暗房。

### B20 第 8 段换成雷恩立刻被送回照相馆（P0，已修）
- **现象**："第 8 段 暗房"进图后切到雷恩，马上换图到照相馆，窥视没法做。
- **原因**：进图散开时雷恩被放在出生点下方一格，正好是暗房出口 `exit_photo_darkroom_to_shop`(6,7)；换人后触发区"是否刚走进去"只记着上一个角色，新角色站在出口里就被当成刚走进出口。
- **修了**：8b81353。换人时重算新角色已经在里面的触发区；进图散开避开出口格。单测 `party_rules.test.ts`「出口格判断 onExitTile」。

### B21 第 8 段：底片从哪来没有指引，装底片对白没挂（已修）
- **现象**：烧底片目标第一步直接是"修好放大机的灯座"，但放大机要先装 `item_negative_registered`，这卷底片只有回前面店里和哈维说话（`dlg_ch2_pike_negative`）才给，目标和箭头都不提；装底片只有一句 toast，`dlg_ch2_enlarger_loaded` 没挂。
- **修了**：94d0b1f。目标前加两步：找哈维（`seen_dlg_ch2_pike_negative`，箭头指照相馆）→ 装进放大机（`seen_dlg_ch2_enlarger_loaded`）；装底片时播 `dlg_ch2_enlarger_loaded`；提示加两条。单测「第 8 段烧底片目标」。

### B22 修好灯座后调查放大机还说"灯座裂了"（已修）
- **原因**：地图 `text` 优先于按状态的文字。
- **修了**：9210d68。按状态说（`enlargerLookText`）。单测「修好灯座后调查放大机」。

### B23 没有第一章存档进第二章：去不了松林边缘（P0，已修）
- **现象**：从"选择章节 → 第二章"开始，第 9 段要去松林边缘找莉迪亚，主街的松林出口要 `flag_deduced_tower`（第一章 flag），`ch2_init` 没补，走过去只提示"现在还不能去那里"。格雷家出口（B 线车库）同理要 `flag_gray_house_unlocked`。
- **修了**：b08fa60。`ch2_init` 默认 flag 补 `flag_deduced_tower`、`flag_gray_house_unlocked`，再补 `flag_forest_arrived`（不然第一章的电话亭来电会在第二章响）。同时：烧完底片加 `obj_ch2_lydia`；第二章开头不再预发 3 瓶汽水（开场对白给一瓶时弹"汽水：装不下了"）。单测「第 8 → 9 段」。

### B24 莉迪亚之后没有目标；第二章播完尾声停在后屋（已修）
- **现象**：莉迪亚入伙后目标栏空着（尾声要回后屋才播）；尾声播完没有章末回顾（`recap.json` 里有写好的 ch2）、没有"第二章 完"，人停在后屋。
- **修了**：f0cab72、33f6409。新目标 `obj_ch2_return`（回后屋，`flag_ch2_complete` 完成）；尾声后播 `playRecap('ch2')` → "第二章 完 · 游戏时间 · 被抓次数" → 回标题。单测「第 9 段 → 尾声」「第二章结束」。实机：尾声 → 回顾 → 完 → 标题。

## 通过的检查
- `npx vitest run --exclude ".claude/**"`、`npx tsc --noEmit`、`npm run build` 起始状态全过（275 项）。
- 剧情校验 `node docs/story/tools/validate_story.mjs`：**0 个 ERROR**、65 个 WARN（0.22 记的 24 个 ERROR 已不在）。
- 标题 → 选择章节 → 按段开始列表（手机横屏触屏点选、列表可滚动）能进第二章各段。
- 雷恩干扰：后屋吊灯 R 瞄准 → R 释放，灯开关切换，头痛 +20 并慢慢回落。
- 存档读档 1（第 2 段开头，主街）：暂停菜单"存档到 1" → 真刷新页面 → 标题"读档 1"：flags、vars、背包、目标、队伍、地图、全部物件状态逐项对比完全一致；雷恩仍在暗房（跨图成员）。
- 存档读档 2（第 4 段，暗面主街检查点自动存档）：真刷新页面（换了新构建）→ 标题"继续（自动存档）"：除新构建修复本身带来的差异（`flag_ch2_dark_entered`、开场对白、目标）外完全一致。暗面里暂停菜单"存档到 N"是灰的（按设计只能自动存档）。
- 第 3 段：玛琳 d20（口才 13）通过、没过两种都走过；玛琳撬配电箱（按住 E）、琼按住换变压器（用掉道具）、雷恩对灯管 R 瞄准 → 西奥问"可以吗？" → 读条 → 招牌亮、头痛 +35、汽水红光点 open、`dlg_ch2_sign_lit`。
- 分队面板：暗面最多 4 人，当前角色固定，勾满 4 人后不能再勾。
- 玛琳的撬棍（木板，按住 E，撬开换图）、推开教学（叠影生成、僵直）、暗面电话亭来电（响铃 toast、接听特写、对白、线索）。
- 第 5 段：晾挂底片特写 → `dlg_ch2_bridge_film_after`；断口触发 → 合唱开始（对讲机字幕叫名字）；**不要应答**：全程不按 E、不说话，30 s 唱完，第 4 声叫"鹪鹩"时玛琳捂嘴对白，雷恩头痛到 100 跪下，`flag_river_chorus_done` + 追逐开始（三只小叠影 SCRIPTED_CHASE）；雷恩对信号灯 R → "你已经透支过了……可以吗？"（warn_line）→ 读条 → 全队穿到现实层 → 3 s 后信号灯 spent，逃脱、信号烧掉两段对白。
- 第 6 段：琼的妈妈对白；缩微胶片窗口触屏 ◀▶ 转帧、点画面阅读，04、09 两帧"……就是这一帧"，右上角"返回"关窗后播两帧反应；读帧时没有 toast 压在窗口上（0.22 已知问题已修，确认）。
- 第 7 段 B：18 s 躲藏、四个扫视位依次查看（toast"随行在查看……"）、暴露计数；暗语后雷恩走向椅子，菲利克斯 3 s 内走到身边按 E = 握住（`flag_ch2_wren_held_by_char_felix`），没握住 = 拉到座位（两种都走过）；结束对白 → check_fenn（机灵 14，暴露 2 人 −2、头痛 ≥80 −2）。
- 第 8 段：雷恩按住 X 窥视西奥 → 看见追踪叠影；琼按住修灯座；装底片；雷恩 R（目标列表里先是红色安全灯，按方向键换到放大机）→ warn_line 确认 → 过曝 → 整卷烧白、叠影散了、透支一次（`var_ch2_wren_collapses` = 1）。
- 第 9 段 + 尾声：松林边缘等待对白 → 莉迪亚 → `flag_ch2_lydia_ally` → 回后屋尾声五段 → `flag_ch2_complete`。
- `npc_fenn_aide` 已有 `spr_fenn_aide`（0.22 已知问题已解决）；调试强制显形叠影的黄线、跳段后右上角不刷新、toast 盖缩微胶片、暗面主街 toast 过多、过桥小叠影旧图：0.22 之后的 polish 已修，这次走查没再见到。

## 遗留（没修，需要设计 / 剧情 / 美术定）
- **L1 第 2 段 B 线（`flag_ch1_keep_secret`）基本没挂**：`trg_street_sheriff_stop`（街口拦截）、`dlg_ch2_street_sheriff_pass / _fail`、`dlg_ch2_june_theo_b`、`dlg_ch2_booth_call_dads`（唯一设 `flag_ch2_bridge_lead` + 给 `item_transformer` 的地方）、`dlg_ch2_gray_garage_badge / _gray_watcher_caught` 都没有导演挂接。B 线目标 `obj_ch2_bridge_lead` 完不成，**B 线从第 2 段起走不下去**。工作量是一整段（街口检定、电话亭两通电话、格雷家车库潜行），这次只测了 7B（跳段），没有补。建议下一轮程序按剧情挂接表补齐。
- **L2 周日计划的叙述在主街播**：`dlg_ch2_sunday_plan_a/b` 开头是"西奥把一张清单拍在台球桌上"（后屋），现在是第 1 段走完后下次进主街时播；第 1 段 → 第 2 段也没有"第二天早上"的过渡（时间从周六深夜直接到周日上午，主街第二章固定中午光照，第 1 段深夜也是中午）。要不要改成回后屋播 / 加转场，待剧情定。
- **L3 追逐中雷恩是当前角色、跪着**：合唱唱完雷恩透支跪下 3.8 s，当前角色仍是雷恩；台词"玛琳拽着雷恩跑"没有对应的机制（没有拖拽、没有自动切到玛琳）。三只小叠影 SCRIPTED_CHASE 贴到雷恩身上也不抓（被抓 0 次），追逐没有压力。待机制定。
- **L4 握手 QTE 提示太晚**：暗语之后才 toast"菲利克斯：握住她的手！（走到雷恩身边按 E）"，3 s 内从别处走过去基本来不及（实测从门口走过去没握住；提前把菲利克斯放在椅子旁才握住）。建议躲藏开始时就提示"让菲利克斯待在雷恩附近"。
- **L5 剧情文字出戏**：`dlg_ch2_darkroom_follower` 雷恩说"它是被**第一章**最后一格照片'登记'的"——角色台词里出现章节名。待剧情改。
- **L6 小问题**：交给玛琳后 `item_marlene_photo` 仍留在背包；第二章标题画面副标题仍是"第一章：没有主持人的周六"；存档时间用浏览器语言显示（英文系统里是 "12/11/2026, 8:49:04 AM"）；章节选择里第一章写"第 1 段 · 后屋"、第二章写"第 1 段 后屋"（少了"·"）；雷恩归队 / 换人散开偶尔和别人站同一格（`nearestFree` 不看队友）；教学文字写的是键盘键（"按 R""按住 X"），手机上是按钮。
- **L7 暗面里的 `ReadPixels` 卡顿**：云端软件渲染下暗面主街走动时控制台反复出现 "GPU stall due to ReadPixels"，帧很慢（自动化走一段要几十秒）；真机 GPU 上可能不明显，建议程序查一下是谁在每帧读像素。

## 没测到的

## 需要出图
| key / 路径 | 尺寸 | 英文描述 |
|---|---|---|
| `spr_npc_june_mother_c` → `public/assets/sprites/spr_npc_june_mother_c.png` | 96×176 每帧，5 列 × 4 行（下 / 左 / 右 / 上；第 0 列站立，1–4 列行走），与 `spr_npc_ruth_gray_c` 同规格 | June Okafor's mother, a Black American librarian in her early 40s in a 1980s small-town US library: short natural hair, reading glasses on a beaded chain, cream cardigan over a mustard blouse, brown A-line skirt, flat loafers, holding a small stack of index cards; same painted pixel style and lighting as the other Mistpine NPC sprite sheets, transparent background. 现在显示为灰色占位 `spr_npc_generic`（图书馆第 6 段，截图 `shots/b-seg6-after-close.png`）。 |
| `spr_npc_neighbor_watcher_c` → `public/assets/sprites/spr_npc_neighbor_watcher_c.png` | 同上 | Nosy middle-aged white American neighbor in 1980s suburbia, standing on a porch watching the street: balding, thick mustache, short-sleeve plaid shirt tucked into high-waisted slacks, holding a garden hose and a coffee mug; same style, transparent background. 用在 B 线格雷家看守（B 线目前走不到，见 L1）。 |
