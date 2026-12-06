# 宣传视频设计 ·《雾松镇》第一章预告片

> 写于 2026-12-05（洛杉矶时间），宣传会话。
> **用户已确认（2026-12-05）**：主预告 60 秒；结尾可以露出雷恩；出图 M1–M6 情况允许都出；另做一条预告片专用音乐；竖版短片和发布平台按本方案。录制模式（P1）用户同意做，已实现（`src/ui/rec_mode.ts`）。
> 依据：`CLAUDE.md`、`docs/HANDOVER.md` §0、`docs/GDD.md`（§2 致敬边界、§11 决策记录）、`docs/story/chapter1.md`、`docs/story/characters.md`、`src/story/segments.ts`、`src/dev/testkit.ts`。
> 只用 main 上已有的内容。第二批互动（收音机、贴纸机、"小雾团"等，`claude/code-interactions-2`）还没合入，只列为"合入后可加"的备选镜头（§7）。

---

## 1. 定位

| 项 | 内容 |
|---|---|
| 一句话卖点 | **1984 年秋天，一群骑自行车的孩子，一台旧相机，一个只在底片里出现的世界。** |
| 目标观众 | 喜欢 80 年代怀旧、小镇悬疑、手绘风叙事冒险的玩家；B 站、抖音、小红书、itch.io 页面的访客 |
| 情绪曲线 | 温暖怀旧 → 不对劲 → 恐惧 → 悬念。前半段像"秋天的回忆录"，后半段转成冷色、负片、心跳 |
| 卖什么 | ① 画风（柔和秋色的整图背景 vs 底片色调的暗面）；② 小队与友情；③ 拍照 → 冲洗看到"那一边"这个核心机制；④ 能玩的小东西（街机、电话亭、骰子、线索板）；⑤ 潜行与追逐的紧张感 |
| 不剧透 | 以斯拉被困的具体位置、水塔。雷恩只露脸和一句台词，不交代身份 |
| 号召 | "第一章 · 网页免费试玩"，加试玩网址（Cloudflare 部署地址，剪辑时填） |

### 版本与时长

| 版本 | 时长 | 画幅 | 用途 |
|---|---|---|---|
| **A 主预告** | **60 秒** | 16:9，1920×1080，30 fps | B 站、itch.io、游戏首页 |
| **B 竖版短片** | **25 秒** | 9:16，1080×1920，30 fps | 抖音、小红书、视频号；前 2 秒必须有钩子 |
| C 6 秒贴片（可选） | 6 秒 | 16:9 和 9:16 各一版 | 信息流广告、动态封面；直接从 A 剪 |

---

## 2. 致敬边界检查（剪辑和出图都要过）

GDD §2 是硬性规则，预告片特别容易踩的几条：

- **标题字**：不用红色描边发光的衬线大字、不用"两条横线夹标题"的片头构图（那是原著 Logo 样式）。标题卡用我们自己的字形：米白色手写感或打字机感中文字 + 小号英文 `MISTPINE`，放在底片片基的橙棕色上（素材 M1）。
- **音乐**：预告片专用音乐另做（§5.3），**不写上行琶音循环的合成器主旋律**（太容易让人联想到原著主题曲），用低音脉冲 + 长音铺底 + 胶片转动声做骨架。
- **画面**：不出现圣诞灯、字母墙、"颠倒世界 / Upside Down"字样；暗面一律叫"暗面"或"底片那一边"。
- **文案**：不写"致敬某某""如果你喜欢某某"之类，不写原著任何角色名、地名、台词。宣传语用我们自己的意象：底片、显影、灰塔、主持人。
- **出图提示词**：写具体物件，注明 1984 American small town，不写任何作品名、不写"像某某"。
- **雷恩**：露脸时只给黄雨衣、湿头发、手里的相机，不要剃短发、不要流鼻血之类的造型或演出。

---

## 3. A 版主预告（60 秒）分镜表

**节奏总览**（音乐全部用新做的预告片音乐 `mus_trailer`，结构见 §5.3；表里"游戏音轨"指可选的垫底参考）

| 段 | 时间 | 情绪 | 音乐段落 |
|---|---|---|---|
| ① 小镇 | 0:00–0:14 | 温暖、怀旧 | A 段：温暖长音 + 慢脉冲 |
| ② 失踪 | 0:14–0:24 | 不对劲 | B 段：抽掉旋律只剩低音，心跳 |
| ③ 调查 | 0:24–0:38 | 好奇、轻快 | C 段：鼓点进来，卡点蒙太奇 |
| ④ 暗面 | 0:38–0:50 | 恐惧 → 追逐 | D 段：降调 + 加速到追逐脉冲，0:50 一刀切断 |
| ⑤ 悬念 + 标题 | 0:50–1:00 | 静 → 悬念 | 静音 → 三下敲门 → 标题低音一声 |

**字段说明**：「录」= 游戏内录屏（编号见 §6.3）；「图」= 已有特写 / 过场插图（`public/assets/closeups/`）；「新」= 要新做的素材（编号见 §5）。字幕都是中文，白字带细黑边，放画面下三分之一，每条不超过 14 个字。

### ① 小镇（0:00–0:14）

| # | 时间 | 时长 | 画面 | 来源 | 字幕 | 声音 |
|---|---|---|---|---|---|---|
| 1 | 0:00 | 2.5 s | 黑屏，中间一格底片慢慢显影出主街远景（底片 → 正片的颜色翻转） | 新 M2（底片框）+ 录 R1 | — | 放映机转动声淡入；快门"咔嚓"在 2.3 s |
| 2 | 0:02.5 | 2.5 s | 主街现实层，镜头慢慢横移：街机厅招牌、照相馆、五金店、电话亭；秋叶 | 录 R1 | **1984 年秋 · 雾松镇** | A 段进 |
| 3 | 0:05 | 3 s | 西奥骑车穿过主街，琼、菲利克斯跟在后面（人车一体骑车贴图） | 录 R2 | — | 车铃一声 |
| 4 | 0:08 | 3 s | 街机厅后屋：台球桌、《灰塔编年史》战役地图，空着的主持人椅子 | 录 R3，叠化图 `cu_backroom_campaign_map` | **每个周六，我们都在这里跑团。** | — |
| 5 | 0:11 | 3 s | 以斯拉的角色卡缓缓推近 → 切到序章暗房红色安全灯下的以斯拉 | 图 `cu_ezra_character_sheet` → 录 R4 | **直到主持人没有来。** | A 段在最后一拍收住 |

### ② 失踪（0:14–0:24）

| # | 时间 | 时长 | 画面 | 来源 | 字幕 | 声音 |
|---|---|---|---|---|---|---|
| 6 | 0:14 | 2.5 s | 放大机下的相纸 | 图 `cg_prologue_enlarger` | — | 低音长音；水滴声 |
| 7 | 0:16.5 | 3 s | 显影盘里浮出以斯拉的背影，背后一团重影（最后 0.5 s 跳成 `cg_prologue_print_closer`，人影更近） | 图 `cg_prologue_print_figure` → `cg_prologue_print_closer` | — | 心跳一下、跳图时两下 |
| 8 | 0:19.5 | 1 s | 红灯狂闪 → 白光 → 黑 | 录 R4（序章门把手失败那一下） | — | 高频啸叫一闪即断 |
| 9 | 0:20.5 | 3.5 s | 主街公告栏上的寻人启事 | 图 `cu_missing_poster` | **以斯拉·格雷，12 岁，失踪。** | B 段低音继续 |

### ③ 调查蒙太奇（0:24–0:38）

每刀 1.5–3 秒，卡在鼓点上。

| # | 时间 | 时长 | 画面 | 来源 | 字幕 | 声音 |
|---|---|---|---|---|---|---|
| 10 | 0:24 | 2 s | 后屋线索板，红线把卡片连起来 | 录 R5 | **没有主持人，就自己掷骰。** | C 段鼓点进；图钉"嗒" |
| 11 | 0:26 | 1.5 s | d20 检定：骰子滚动 → 停在数字上（警长对话） | 录 R6 | — | 骰子声 |
| 12 | 0:27.5 | 2 s | 街机《火箭回收》，三道躲避收集 | 录 R7 | — | 街机 8 位音效 |
| 13 | 0:29.5 | 2 s | 电话亭拨号盘，拨 555-01xx | 录 R8 | — | 转盘拨号声 |
| 14 | 0:31.5 | 3 s | 格雷家：举起以斯拉父亲的旧相机（取景框界面），按快门 | 录 R11 | **这台相机，拍得到"那一边"。** | 快门落在字幕出现那一拍 |
| 15 | 0:34.5 | 1.5 s | 冲洗出的照片：汽水招牌下的暗面版本 | 录 R12 | — | 显影液水声 |
| 16 | 0:36 | 2 s | 水槽水面倒映出另一间暗房；西奥伸手 → 画面翻成负片 | 录 R13（4.2 第一次切换演出） | — | 低频"嗡"上扬，切换瞬间断掉 |

### ④ 暗面（0:38–0:50）

| # | 时间 | 时长 | 画面 | 来源 | 字幕 | 声音 |
|---|---|---|---|---|---|---|
| 17 | 0:38 | 2.5 s | 暗面学校长走廊：储物柜全开，灰絮漂浮，只有一束手电光 | 录 R14 | **底片的另一面** | D 段进，胶片转动声 |
| 18 | 0:40.5 | 2 s | 菲利克斯踢到罐子，声波环慢慢荡开；远处叠影转头 | 录 R15 | — | 罐子声 + 声波低音 |
| 19 | 0:42.5 | 2.5 s | 三人躲进储物柜，叠影从柜门前经过，重影一层层"对焦" | 录 R16 | **它看不见你。它听得见。** | 呼吸声，音乐抽空 |
| 20 | 0:45 | 3 s | 强制追逐：西奥往红色雾气里狂奔，叠影追在后面 | 录 R18（4.4 追逐） | — | 追逐脉冲 |
| 21 | 0:48 | 2 s | 雾里一个比叠影大得多的轮廓慢慢转过来（只给剪影） | 新 M4（备用：录 R20 压暗） | — | 0:50 所有声音一刀切断 |

### ⑤ 悬念 + 标题（0:50–1:00）

| # | 时间 | 时长 | 画面 | 来源 | 字幕 | 声音 |
|---|---|---|---|---|---|---|
| 22 | 0:50 | 2 s | 黑屏半秒 → 后屋，三人坐在台球桌边一言不发，主持人椅子空着 | 录 R21（尾声开头） | — | 全静，只有挂钟声 |
| 23 | 0:52 | 1.5 s | 三下敲门，每下一刀：门把手 → 三人回头 → 门把手 | 新 M5 + 录 R21 | — | 敲门 ×3，间隔 0.5 s |
| 24 | 0:53.5 | 2.5 s | 门开：浑身湿透、穿过大黄色雨衣的女孩站在门外，手里拿着一台相机 | 新 M6（插图）或录 R21 的雷恩出场 + 对白框 | **"你们是在找以斯拉·格雷吗？"** | 雨声随开门涌进来 |
| 25 | 0:56 | 2 s | **标题卡**：底片片基底色，中间显影出《雾松镇》，下面小字"第一章：没有主持人的周六" | 新 M1 | — | 一声低音 + 快门 |
| 26 | 0:58 | 2 s | 结尾卡：**第一章 · 网页免费试玩**，网址，"键盘 / 手柄 / 手机触屏" | 新 M1 变体 | — | 胶片转完的"嗒嗒"空转声 |

雷恩的台词取自 `src/data/dialogue/ch1/epilogue.json`（原句"晚上好。打扰了，非常抱歉。请问，你们是在找以斯拉·格雷吗？"），字幕只留后半句。

---

## 4. B 版竖版短片（25 秒）

竖版画面：游戏画面放中间（16:9 区域占屏幕中部约 1/3），上方大字字幕，下方放标题；或者对单个镜头做 9:16 裁切（角色和光源在画面中央的镜头适合，比如 #17、#19、#20）。

| # | 时间 | 画面 | 字幕（上方大字） | 声音 |
|---|---|---|---|---|
| V1 | 0:00–0:02 | **钩子**：显影盘里的相纸浮出背后的人影（`cg_prologue_print_figure` 推近，裁 9:16） | **照片里，他身后多了一个人。** | 心跳 |
| V2 | 0:02–0:05 | 红灯闪 → 白光 → 寻人启事 | **第二天，他失踪了。** | 啸叫 → 静 |
| V3 | 0:05–0:09 | 骑车穿过主街（裁中间）→ 后屋三人 | **1984 年，三个孩子决定自己找。** | `mus_trailer` A 段 |
| V4 | 0:09–0:13 | 快切：相机取景框、d20、街机、拨号盘（每刀 1 秒） | **拍照、掷骰、解谜** | C 段卡点 |
| V5 | 0:13–0:19 | 水面翻负片 → 暗面走廊 → 储物柜躲藏 → 追逐 | **相机拍得到"那一边"。** | D 段 |
| V6 | 0:19–0:22 | 黑屏，三下敲门 → 门开，黄雨衣女孩（M6 竖版裁切） | **"你们是在找以斯拉吗？"** | 敲门 ×3，雨声 |
| V7 | 0:22–0:25 | 标题卡（竖版 M1-V） | **《雾松镇》第一章 · 网页免费玩** | 低音 + 快门 |

---

## 5. 需要新做的素材

现有可直接用的：`public/assets/closeups/` 里的特写和过场插图（序章 4 张 cg、`cu_*` 约 40 张、线索卡 `card_*`），10 张地图的现实和暗面整图背景，角色精灵（含骑车、雷恩），游戏内音效。

### 5.1 出图（本机 `img-gen`，美术会话执行，全部要出）

画风沿用 C 图（`art/concepts/style/style_c1_blend_real.png` / `style_c2_blend_dark.png`），图生图时用它们做风格参考。**图里不放可读文字**，标题字在剪辑软件里加。优先级：M1 > M6 > M4 > M5 > M2 > M3（M3 不进视频，只做封面）。

| 编号 | 文件名 | 尺寸 | 用途 | 英文描述 |
|---|---|---|---|---|
| M1 | `trailer_title_bg.png` | 1920×1080 | 标题卡、结尾卡底图（#25 #26） | `Close-up of a strip of developed 35mm color negative film lying on a darkroom light table, warm orange-brown film base, sprocket holes along the top and bottom edges, the center frame left blank and softly glowing, faint dust and fine scratches, soft red safelight glow at the edges, 1984 American small town photo lab, hand-painted soft autumn palette, no text, no logos` |
| M1-V | `trailer_title_bg_vertical.png` | 1080×1920 | 竖版标题卡（V7） | 同 M1，加 `vertical composition, the film strip runs from top to bottom` |
| M2 | `trailer_film_frame.png` | 1920×1080 | 片头底片框（#1），中间抠绿后放游戏画面 | `A single 35mm film frame border seen on a light table, black frame edges with sprocket holes, the inner picture area filled with pure flat green for keying, slight warm orange light leak at one corner, 1984 photo darkroom, no text, no numbers` |
| M3 | `trailer_key_art.png` | 1920×1080 | 视频封面、itch.io 横幅、海报 | `Three 12-year-old kids on BMX bicycles stopped on a foggy road at dusk in a 1984 American small town, a skinny boy in a faded red baseball cap and light blue windbreaker holding a clipboard, a girl with big round glasses, two thick braids and an orange turtleneck with a long antenna walkie-talkie on her belt, a boy with a slingshot in his back pocket; the boy in the cap holds up an old 35mm film camera; pine trees in thick fog behind them, the far half of the scene shown as a cold grey photographic negative with pale grey vines, warm autumn colors in the foreground, soft hand-painted look, no text` |
| M4 | `trailer_guardian_silhouette.png` | 1920×1080 | #21 雾里的巨大轮廓（只给剪影） | `Inside a cold grey photographic-negative world at night, dense pale fog over an empty forest clearing, upside-down pine trees hanging from the sky, a towering silhouette many times taller than a person barely visible in the fog, made of several overlapping blurred afterimage layers like a double-exposed photograph, no face, no limbs in detail, two small kids with one flashlight beam in the foreground seen from behind, 1984 American small town outskirts, no text` |
| M5 | `trailer_back_door_knob.png` | 1920×1080 | #23 敲门时的门把手特写 | `Close-up of the inside of an old wooden back door of a 1984 American arcade back room at night, brass round doorknob, peeling green paint, a strip of cold blue light under the door, rain streaks on a small dusty window beside it, warm lamp light from the left, no text` |
| M6 | `trailer_wren_doorway.png` | 1920×1080（构图留中间竖条，好裁 9:16） | #24、V6 门开后的女孩 | `View from inside a warm lamp-lit back room of a 1984 American small town arcade at night, the back door just opened, a small 12-year-old girl standing in the doorway in heavy rain, wearing an oversized bright yellow raincoat with the hood up, long messy pale grey hair falling out from under the hood, soaking wet, white rubber boots too big for her, holding an old black 35mm school camera against her chest with both hands, polite calm expression, cold blue night and rain behind her, warm light falling on her face, figure centered in the frame, soft hand-painted autumn palette, no text` |

注意事项：
- M3、M6 里的孩子外形照 `docs/story/characters.md` 的像素外形要点写；**画出来不能和原著主角团的服装、站位构图重合**（美术自查）。
- M4 的轮廓要抽象、重影，不要画成有花瓣状头部或任何原著怪物的特征。
- M6 的女孩不要剃短发、不要穿病号服、不要流鼻血。
- 出完图放 `art/marketing/`（源图）和 `docs/marketing/assets/`（剪辑用导出），不进 `public/assets/`，不进游戏构建。

### 5.2 录制模式（程序小改）

**P1 已做（2026-12-05）**：`src/ui/rec_mode.ts`。网址加 `?rec` 打开，F9 在隐藏 / 显示之间切（不带 `?rec` 时 F9 没反应）。隐藏的界面层列在 `REC_HIDDEN`；画布上的"!"、O/G 光点、互动小三角、目标指引箭头和脚下光环在录制模式下不画。没做：电量条单独开关（电量在队伍栏里，一起藏了）、P2 镜头平移。测试 `src/tests/rec_mode.test.ts`。


| 编号 | 内容 | 必要性 |
|---|---|---|
| P1 | **录制模式 `?rec`**：网址加 `?rec` 时，只隐藏界面层，游戏照常玩。隐藏：右下小地图和"🗺 小地图"按钮、左下按键提示条、右上目标文字和目标箭头、头顶"!"和光点、屏幕上的操作提示气泡（"按 E 调查"之类）、队伍头像栏、鼠标指针、触屏按钮。保留：对白框、特写卡、线索板、街机、拨号盘这些"画面本身就是内容"的界面，手电电量条可开关。另加一个键（比如 F9）随时切换显示 / 隐藏，方便同一段既录干净版又录带界面版 | 建议做，一次小程序会话（约 1 小时）。不做也能录：小地图按 N 关、按键提示在暂停菜单关、互动提示设成"极简"；但目标文字、操作提示气泡、头像栏关不掉，镜头 #2 #3 #17 #20 画面会比较挤 |
| P2 | testkit 加 `cam(x, y, ms)`：让镜头从当前位置平移到指定格 | 可选，和 P1 一起做。镜头 #2 的横移、#17 的走廊推进会更稳；不做就靠角色走路带镜头 |

### 5.3 预告片专用音乐 `mus_trailer`（另做）

- **做法**：沿用游戏的做法，用 Web Audio 在代码里合成（和 `src/audio/` 同一套音色），没有版权问题。写成一个独立的离线渲染脚本（OfflineAudioContext → 导出 WAV，48 kHz），放 `tools/trailer_music/`，**不进游戏构建**。由程序会话（Opus）或新开的音效会话做。
- **长度**：60 秒主版 + 25 秒竖版剪辑版（同一套素材重新排段，不是硬剪）。
- **结构**（和 §3 的时间对齐，BPM 选 96，一小节 2.5 秒，方便卡点）：

| 段 | 时间 | 内容 |
|---|---|---|
| A | 0:00–0:14 | 放映机转动声（噪声 + 4 Hz 调制）起；温暖的长音和弦（Fmaj7 → Am7 交替）、慢的低音脉冲（每拍一下，柔和） |
| B | 0:14–0:24 | 抽掉和弦，只剩一个低音长音 + 心跳（两下一组）；0:19.5 一声高频啸叫 0.3 秒后断 |
| C | 0:24–0:38 | 鼓点进来（合成底鼓 + 闭镲），低音改八分音符；每刀落点一个短促的"咔"（快门音色）；0:36 低频上扬到断 |
| D | 0:38–0:50 | 降半音、音色变冷（加环形调制），0:45 起提速成追逐脉冲（低音十六分音符 + 军鼓），0:48 一个越来越响的低音，**0:50 一刀切断** |
| E | 0:50–1:00 | 2 秒全静（剪辑里放挂钟声）；三下敲门由剪辑放；0:56 一声低音重击 + 长混响尾巴；0:58 胶片空转"嗒嗒"淡出 |

- **约束**：不写上行琶音循环的主旋律；不用原著配乐的任何动机；不写接近任何影视主题曲的旋律。主旋律如果要有，用下行、慢的三到四个音，放在 A 段和 E 段尾巴上。
- **附带音效**（同一个脚本里一起导出成单独的 WAV）：放映机转动声、心跳、高频啸叫、胶片空转、雨声 + 开门。游戏里已有的快门、骰子、拨号、敲门、声波直接从录屏里取。

### 5.4 剪辑

- 剪辑软件：剪映专业版或 DaVinci Resolve（免费）都可以。
- 字体用可商用的中文字体（思源宋体 / 思源黑体、霞鹜文楷），不用仿原著 Logo 的字体。

---

## 6. 录制方法

### 6.1 环境

1. 在本机工作区 `npm ci` → `npm run dev`，打开 `http://localhost:5173/?debug&notouch`（`?debug` 会自动挂上 testkit 和 F1 调试面板；`?notouch` 强制关掉触屏按钮）。做了 P1 就再加 `&rec`。
2. 浏览器内容区固定成 1920×1080（DevTools 设备模拟或调窗口），游戏画布铺满。
3. 录屏：OBS Studio（免费），"窗口采集"或"浏览器源"，1920×1080、30 fps（追逐段可录 60 fps 备用），码率 ≥ 20 Mbps，**音频单独一轨**（剪辑时游戏音乐要关掉，只留音效：暂停菜单把音乐音量调到 0、音效保留）。
4. 没做 P1 时，录之前：按 N 收起小地图；暂停菜单把"按键提示"关掉；设置里"互动提示"选**极简**；F1 调试面板关掉。
5. 竖版：照常录 16:9，剪辑时裁切。V1、V6、V7 用插图。

### 6.2 跳段与操作

在浏览器控制台里用 testkit（`src/dev/testkit.ts`）：`jump('段名')` 跳到段落开头并推进完开场对白；`goto(x, y)` 按真实按键走到某格；`use('物件id')` 走过去并互动；`advance()` 推进对白。段名来自 `src/story/segments.ts`：

`prologue` 序章 · `seg1` 后屋 · `seg2` 主街 · `seg3` 格雷家 · `seg4` 学校 4.1 · `seg4d` 暗面学校 4.3 · `seg5` 照相馆 · `seg6` 松林边缘 · `seg6d` 小屋红光门已开 6.2 · `seg6o` 北岭外围 6.3 · `epilogue` 尾声（F1 面板的段落下拉框里也能选）。

> 注意：testkit 的 `run(ms)` 会手动推进游戏帧（为测试设计），**录屏时不要用 `run`**，让游戏按真实时间跑。`jump`、`goto`、`use` 内部也会调 `run`，所以用它们把角色摆到位后再开始录，录的时候用键盘或手柄自己操作。

### 6.3 录制清单

| 录 | 镜头 | 跳段 | 怎么录 |
|---|---|---|---|
| R1 | #1 #2 | `seg2` | 站在主街西端，向东慢走（不跑），镜头带过街机厅、照相馆、五金店、电话亭；现实层白天 |
| R2 | #3 V3 | `seg2` 或 `seg3` 出门后 | 上车，三人跟随，横穿主街；多录几遍取最顺的 |
| R3 | #4 | `seg1` | 后屋全景，角色站在画面边缘不动 5 秒；再调查战役地图，拿到特写卡 |
| R4 | #5 #8 | `prologue` | 序章暗房红灯；走到门口按互动，录到红灯闪、白光、黑屏 |
| R5 | #10 | `seg5`（冲洗后回后屋） | 打开线索板，选卡连红线，录到推论成立的提示 |
| R6 | #11 | `seg2` | 和警长对话到 d20 检定，录骰子滚动和结果 |
| R7 | #12 | `seg1` / `seg2` | 后屋街机《火箭回收》，玩 20 秒，挑最热闹的一段 |
| R8 | #13 | `seg2` | 主街电话亭拨号盘，拨 `src/data/phone_numbers.json` 里有录音的号码 |
| R11 | #14 | `seg3` | 格雷家拿相机后举相机（取景框界面），对准以斯拉卧室，按快门 |
| R12 | #15 | `seg5` | 照相馆冲洗后看照片 |
| R13 | #16 | `seg4` 走到 4.2 暗房 | 琼修好安全灯 → 水面倒影 → 第一次切换，整段录下 |
| R14 | #17 | `seg4d` | 开手电，沿长走廊慢走，镜头前方留空 |
| R15 | #18 | `seg4d` | 踢罐子教学处，录声波环 |
| R16 | #19 | `seg4d` | 躲进储物柜等叠影经过；多录几次，挑叠影离镜头最近的 |
| R18 | #20 | `seg4d` 走到 4.4 | 强制追逐段录 30 秒，挑叠影离得最近又没被抓的一段 |
| R20 | #21 备用 | `seg6o` | 结尾巨大轮廓那一下（游戏里有演出就录；剪辑时压暗只露剪影） |
| R21 | #22 #23 #24 | `epilogue` | 三人沉默 → 敲门 → 回头 → 开门、雷恩出场和她的第一句对白（M6 出图不理想时用这段） |
| 备 | — | — | 机动镜头，没在主预告里但值得录：R9 长按擦拭（D5）、R10 敲暗号开门（D7）、R17 手电照退感光苔、R19 琼挂红光门 / 暗面松林。可用于 6 秒贴片或以后的短视频 |

### 6.4 后期处理

- 游戏画面只做平滑放大，不加锐化；暗面镜头可略提亮暗部（只在剪辑里，不改游戏）。
- 转场只用三种：硬切、负片翻转（反相 + 色相旋转 4 帧）、底片显影（从反相渐变到正常，0.5–1 秒）。不用模板转场。
- 字幕安全区：16:9 留四周 5%；竖版上下各留 12%（避开平台界面）。
- 导出：H.264，A 版 1920×1080 30 fps 约 16 Mbps；B 版 1080×1920 30 fps；音频 AAC 320 kbps，响度约 −14 LUFS。

---

## 7. 合入第二批互动后可加的镜头（备选）

`claude/code-interactions-2` 合入 main 后，可以替换 ③ 里的一两刀：

- 收音机调台（指针扫过频段，杂音里冒出一句人声）——可替换 #13；
- 隐藏拍摄点 / 收集册翻页——可替换 #15；
- 吉祥物"小雾团"、贴纸机——更适合竖版或单独的轻松向短视频，不放进主预告（会冲淡后半段的恐怖感）；
- 新画风对话头像——对白框镜头（#22、#24）会更好看，录制时优先用合入后的版本。

---

## 8. 执行顺序（用户确认后）

1. **出图**（美术会话，Sonnet，本机 `img-gen`）：M1–M6，按 §5.1 的优先级。
2. **音乐**（程序或音效会话）：`mus_trailer` 60 秒版 + 25 秒版 + 附带音效，§5.3。
3. ~~录制模式~~：已做（`?rec` + F9）。P2 镜头平移暂不做。
4. **录制**：按 §6.3。浏览器录屏需要用户在本机操作 OBS，或由会话用浏览器面板截图核对画面后，用户来录。
5. **剪辑**：A 版 → B 版 → C 版贴片。

1、2、3 互不依赖，可以同时开。
