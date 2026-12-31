# 程序会话 · 第一阶段交接

## 怎么跑
- `npm install` → `npm run dev`（http://localhost:5173，`.claude/launch.json` 名 `mistpine-dev`）
- `npm run build`（tsc + vite），`npm test`（vitest，21 项纯逻辑测试），`npm run maps`（重新生成测试地图）
- 标题 →「新游戏（测试地图）」。F1 或 ` 开调试面板。
- 开发模式下 window 上有测试工具（src/dev/testkit.ts）：`run(ms)` 手动推进 game.step（浏览器面板隐藏时 rAF 降到 1 fps，用它测）、`tap('E')`、`holdRun(['SHIFT','D'],500)`、`S()` = GameScene。

## 结构
- 纯逻辑（可单测，不依赖 Phaser）：src/core/（state/effects、dialogue、d20、save、rng、input）、src/systems/（noise 声波、afterimage 叠影状态机）、src/world/（tiled 解析、A*）
- Phaser 层：src/game/（world 地图与对象状态/安全区/感光苔、member、monster、lighting）、src/scenes/（Boot、Game）
- UI：DOM 覆盖层（src/ui/），随整数倍缩放；对白/检定/菜单/HUD/调试面板
- 数据：src/data/*.json（snake_case），测试地图 src/data/maps/*.json（Tiled JSON 格式，由 src/tools/build_test_maps.mjs 生成）
- 美术：读 public/assets/manifest.json（style_guide §6 格式）。角色/叠影精灵与动画、_dark 变体、地面/墙/地板/感光苔瓦片已经换上美术资源；缺的用代码占位图。

## 与文档不一致 / 文档没说清（待主会话或机制会话裁决）
1. d20 加值上限：systems §5.6 示例（菲利克斯 70%）把属性修正也算进 +5 上限；§5.2 公式和 data_schema §7 伪代码只封顶情境加值。按伪代码实现 → 菲利克斯 +2 修正 +4 加值，75%。
2. `check_<id>_result`：检定 id 本身是 `check_sheriff`，按字面会变成 `check_check_sheriff_result`。实现为 `check_sheriff_result`。
3. 叠影尺寸：data_schema monsters.json 写 16×32，GDD 写约 24×40。用 24×40（美术也是）。
4. 地图位置：data_schema 说正式地图放 public/assets/maps/（那是美术目录）。测试地图放在 src/data/maps/。谁做正式关卡地图、放哪，需要定。
5. 坏灯闪烁"每闪一次一个引诱脉冲"没给频率，用每 1 s 一次。
6. 强制追逐中被聚光僵直：规则是 STUNNED → RETREAT，那追逐就结束了。实现为僵直后恢复强制追逐（4.4 的写法看起来是这个意思）。
7. 被抓回滚：文档列了回滚和保留的项，没提 flag 和目标。实现为 flag、目标保留（视为剧情进度）。
8. 切地图时待命的队员怎么办没写：现在全队一起走，待命变跟随。
9. 当前角色出躲藏点时，自动躲进去的跟随者一起出来（文档没写）。
10. objectives.json 的 `complete_when.any_flags` 是我加的扩展（obj_find_out 要"成功或失败任一"）。
11. 逻辑没有用 60 Hz 固定步长累加器，按帧 dt（上限 50 ms）。

## 第一阶段没做（按任务范围）
拍照/冲洗、烧印、对讲机提示三级与回声点、人类看守、小屋红光门由琼手电供电、雷恩/玛琳能力、手柄、美术的 UI 图（对话框、电量格、图标）还没接，UI 先用 DOM 文字。

## 数据文件说明
src/data 里的 clues/objectives/radio 等是程序占位，剧情/机制会话的正式 JSON 可以直接覆盖（字段同 data_schema）。对白直接用 docs/story/dialogue_sample.json 的拷贝（src/data/dialogue/ch1_sample.json）。启动时 validateData 会校验 flag 注册、道具/线索/节点引用。

## 2026-11-27 · 角色尺寸放大（GDD §8 / §11 #23）后的改动
- 尺寸不再写死：精灵帧尺寸来自 manifest；没有美术时占位图按 GDD 新尺寸画（孩子 24×32，成人 24×40，叠影 32×48），manifest 有同名 key 就按它的 frame_width/height 画。锚点 = 帧底部中央。
- 碰撞框只取脚部：有 manifest `body` 就用它（宽封顶 12 px、高 4–8 px），否则默认 12×6；精灵按 body 到帧底的距离对齐。新增"门框滑动"：撞到门框/墙角时沿垂直方向最多推 6 px，12 px 宽的脚能对准 1 格门。实测房门、学校入口、走廊缺口偏 4–5 px 斜着走都能进，跟随者也能过。
- 相机：跟随偏移改为向上半个身高（对准身体中部，不再对准脚）。
- 手电光锥原点、弹弓出手点改到"手的高度"（脚往上 30% 身高），照射判定和画出来的光锥用同一原点；叠影被照/被石子打中的判定点改到身体中部（45% 身高），标记图标放在头顶。
- 不变：跟随间距 20 px（tuning 数值，24 宽的人会轻微重叠，看着像排队，暂不改）；互动距离仍以脚为准（前方 12 px 处半径 14 px），实测警长/储物柜/开关/红光点/NPC 都能触发；躲藏时精灵隐藏，不需要吸附。
- monsters.json 的 size 改为 32×48。新增 `?noart` URL 参数：跳过美术，只看占位图。

## 关卡地图接入（GDD §11 #27）
- 加载器递归读取 src/data/maps/**/*.json（含 ch1/），地图 ID 取 Tiled 地图属性 `id`，没有就用文件名；ID 重复、外部 tileset（.tsx 未嵌入）会在控制台警告。新增地图要重启/刷新开发服务器后才出现在列表里（Vite 静态打包）。
- 暗面层（dark_*）自动换成同名 tileset 的 `_dark` 图集（美术约定帧号一致），所以关卡地图两层可用同一套 tileset 名（如 tiles_common_ground）。tileset 名要和 manifest 的 key 一致，并且嵌入地图。
- 调试面板传送：地图按目录分组（测试地图 / ch1），落点列出 spawn、gate、hide_spot、npc、exit、checkpoint。

## 第二阶段（第一章完整流程）——结构说明（草稿，测试后补结果）
- 剧情事件：src/story/director.ts（每段的触发、站位、过场、目标推进、系统联动）。对白 ID 契约 = src/data/placeholder/dialogue_ch1.json 里的 ID；剧情会话交付同 ID 时自动覆盖占位。导演对每个节拍同时接受新旧两套 ID（剧情文件中途改过一次命名），优先播剧情交付的那个。
- 段落跳转：src/story/segments.ts，调试面板"第一章段落跳转"（测试地图也移到这里）。标题"新游戏"从序章开始。
- 新系统都在 GameScene：拍照（Q 取景、E 拍，12 张一卷）、冲洗（交给哈维→换场景洗好→照相馆或后屋取）、烧印（背包里切换挡在手电前的法术卡，聚光照烧印点 3 s，移开每秒退 1 s）、回声点（2 格内自动播，琼调频后显示位置）、对讲机提示（轻按 V 三级提示，2/3 级各等 60 s；240 s 没进展自动给；长按 V 静音并排队）、人类看守（src/game/watcher.ts，奥蒂斯；GDD §11 #32 的豁免规则）、小屋红光门电量（var_gate_power，琼的手电，0.4/s，≤20 提醒，0 时自动换背包电池，没电池则闪烁引怪；6.3 追逐时锁定不熄灭）、手柄（标准布局，按 input_bindings.json 的 gamepad 表）。
- 关卡 README §4：触发区按 layer 过滤、叠影 requires_flag、door_locked 交互显示 text（event_open 由导演打开）、新 flag 已注册、检查点 ID 用 slice_flow 的、序章门固定打不开、吊钩/红光点都接受玻璃纸、奥蒂斯视野已实现、package.json 加了 maps:ch1。跨图追逐不做（#29/#36）。
- 场景转场：出入口淡出 300 ms → 换图 → 淡入，并显示地名。
- 占位文本：src/data/placeholder/（clues/objectives/radio/photos/dialogue_ch1），正式文件里没有的 ID 才用。

## 第二阶段测试结果（2026-11-28）
- 每段从开头实测（无敌关）：序章、1、2、3、4（说服路线 + 打铃绕后门路线）、4.3 长走廊（教室穿堂 + 看节奏）、4.4 追逐、5（含漏拍保护、补拍再冲洗）、6.1、6.2（含烧错符号再烧对）、6.3（打闪路灯引怪 → 池下 → 追逐回小屋）、尾声。
- 完整通关一次：标题 → 序章 → 尾声 → "第一章 完" → 回标题。被抓 1 次（6.3 追逐，回 cp_outskirts_escape 后第二次过）。游戏内活动时间 4 分 40 秒（对话时不计，脚本玩家走最短路线）；对白 243 句约 7000 字，按每秒 8 字阅读约 15 分钟。真人首次游玩估计 25–35 分钟。
- 测试方法：生产构建（vite preview，避免热重载）+ ?testkit；src/dev/testkit.ts 的 goto/use/advance 全部通过真实按键事件操作。
- 第二阶段新增的手感规则（请机制会话确认）：聚光吸附（聚光时光束吸到朝向 ±25° 内最近的叠影/烧印点/坏灯；原因是聚光只有 ±12°，键盘朝向 8 方向相隔 45°）。叠影 48 px 高，光锥照到脚/身体/头任一处都算照到。
- 问题（待裁决）：4.4 拐角"必须聚光僵直截击叠影"在现有几何下做不到：截击叠影只有在 ~27 px 内才进入视线，而僵直要连续照 1.0 s、它以 72 px/s 逼近。实际能过的打法是一路跑过拐角（玩家先到拐角，奔跑 104 > 72）。需要关卡（拉开侧室门与拐角距离）或机制（截击叠影起跑延迟/速度）调整其一。
- 新增目标 obj_retake_photos（漏拍时）与 flag_all_photos_developed：在 src/data/placeholder/objectives.json，剧情可在 objectives.json 里给正式文本。

## 第三轮（2026-11-28）
- 进图检查点按 slice_flow §4 的表（src/core/checkpoints.ts，有单测）：后屋 cp_backroom、主街 cp_main_street、格雷家 cp_gray_house、学校 cp_school_yard、松林现实层 cp_forest_road、北岭外围 cp_outskirts_tower；照相馆/五金店、从外围回来的暗面松林不设（沿用上一个）。旧的 cp_school_entrance / cp_forest_edge / cp_photo_shop / cp_hardware_store 不再使用。表外地图（测试地图）仍用 cp_<map>。
- systems §9.3 对讲机指令：轻按 V 时如果有待命/守门队员，弹出菜单「求提示 / 叫 XX：开灯 / 关灯 / 回来」；没有待命者时照旧直接给提示，长按 V 照旧静音。
  - 开灯/关灯：待命者 2 格内（中心距 ≤ 40 px）的 switch（切整条电路）优先，其次没接电路的 lamp；坏灯回"这灯坏了。"，没有回"我这边没有开关。"
  - 回来：不同层置灰；躲着的先出来再跟随。
  - 每条指令在当前角色位置发 64 px 声波（tuning noise.radio_command）；静音时指令全部置灰。
  - 程序加的限制（待剧情/机制确认）：第 6 段红光门挂上后、逃回小屋前，琼不能被叫回来（"琼：我得守着门。"），G 键同样适用——否则琼会跟着进暗面，跟剧情矛盾。
  - 菜单打开时游戏暂停（和背包一样）。

## 第四轮 · P0 收尾通关测试（2026-11-29，云端主会话兼任）

### 测试方法
- `npm run build` → `npx vite preview --port 4173` → 用 Playwright（chromium headless）打开 `http://127.0.0.1:4173/?testkit`。由一个常驻驱动进程把 JS 发进页面执行，所有操作都用 testkit 的 `goto / use / tap / holdRun / advance` 发出真实按键。无敌一直关着（`godMode=false`）。
- 被抓统计：读 `var_catch_count`，另外临时包了一层 `GameScene.caught` 记录被抓的是谁、在哪儿。
- 注意：testkit 的 `goto` 不会自己从躲藏点出来。当前角色躲着时要先按 E 出来，否则 `goto` 会一直卡到超时。第一次通关时这个问题白白耗掉了约 5 分钟游戏时间，所以第一次的计时没有参考价值。

### 结果
| 轮次 | 构建 | 被抓 | 游戏内活动时间（不含对话） | 说明 |
|---|---|---|---|---|
| 第 1 次 | 修复前 | 2 | 15 分 29 秒（其中约 5.5 分钟是测试脚本卡在柜子里） | 两次被抓都发生在 6.3 外围追逐，被抓的都是跟随的菲利克斯 |
| 第 2 次 | 修复后 | **0** | **5 分 54 秒** | 标题 → 序章 → 第 1–6 段 → 尾声 →"第一章 完" |

第 2 次各段结束时的游戏时间（秒）：序章 16 · 第 1 段 21 · 第 2 段 43 · 第 3 段 98 · 4.2 穿越 137 · 4.3 长走廊 167→197 · 第 4 段 210 · 第 5 段 233 · 6.1 255 · 6.2 297 · 6.3 360。脚本走的是最短路线，对话瞬间跳过；真人首次游玩估计仍是 25–35 分钟。

### 重点检查项
- **4.4 拐角（GDD #37）**：拦截叠影从 (54,16) 出发。西奥跑到拐角 (45,15) 时，它在 132 px 外。
  - 聚光解法：朝东按住 F 1.3 s，它被定住（STUNNED），这时距离 33 px，然后步行或奔跑回暗房，被抓 0 次。
  - 冲刺解法：不聚光，一路奔跑，被抓 0 次。
- **新瓦片**：主街、格雷家、暗面学校、松林、外围、后屋都截图检查过。新图集正常显示，控制台没有缺图警告，也没有报错。
- **进图检查点**：逐图实测都和 slice_flow §4 一致（见关卡 README §4 第 6 条）。
- **对讲机指令菜单（systems §9.3）**：
  - 琼守门时，"叫琼：回来"置灰，原因显示"琼：我得守着门……"；"开灯"回答"我这边没有开关"。
  - 菲利克斯待命在放映机灯旁时，关灯 → 灯 `off`，开灯 → 灯 `on`；"回来"后恢复跟随。
  - 长按 V 静音后，菜单还能打开，但三条指令都置灰。
  - G 键会切换上一个切走的队员，或队尾的跟随者。

### 发现并修复的 bug（`src/scenes/GameScene.ts`）
1. **聚光卡住，烧印对白重复触发**：按住 F 烧印，烧完弹出对白，玩家在对白期间松开 F。这时 `justUp` 被弹窗吞掉，`focus` 一直是 true：每 3 s 再烧一次、再播一遍对白，而且按聚光的速度一直耗电。
   - 修复一：`updateFlashlight` 在 F 没按住时兜底清掉 `focus`。
   - 修复二：`updateBurn` 里，已经烧对的、或者烧的就是当前这张卡的，不再触发。
   - 实测：先烧错（塔）、再烧对（钥匙），各出一次对白；之后再按住 F 4 s，不会重复触发。
2. **强制追逐中跟随者被抓（GDD §11 #41）**：叠影处于 `SCRIPTED_CHASE` 时，跳过"跟随"状态队友的抓捕判定。6.3 修复后连续 3 次重放，被抓都是 0 次。
3. **被抓后游戏时间回滚（GDD §11 #42）**：`restoreCheckpoint` 保留当前的 `playTime`，不再跟着快照回滚。

### 还剩的小问题（没有改）
- 穿过红光点时，如果 slice_flow 表里没有对应的检查点，会自动生成 `cp_<gate>_dark/real`（例如 4.4 逃回现实层后是 `cp_gate_school_darkroom_real`）。这个名字不在 slice_flow 表里，功能正常，但和 GDD #35"表是唯一来源"不完全一致。建议机制会话在表里补一行，或程序改成沿用上一个检查点。
- 调试用的段落跳转不会取消上一段的 `time.delayedCall`。在追逐中跳段，旧的 `scriptedChase` 可能在新地图上触发。只影响调试，不影响正常游玩。
- 6.3 打坏路灯时，偶尔只引来一只叠影，或者石子没打中，要再打一次。
- 跳段时，上一段的 toast（如"主街很长：按 B 骑车"）会残留到新场景。只影响调试。

## 跨会话请求

### 音效会话（2026-11-29，分支 `claude/audio-ch1`，详见 `docs/handover/audio_handover.md`）
音效会话在 GameScene 里加了 6 行（import、`audio` 字段、`create()` 里 `new GameAudio(this)`、`radio()` 和 `speakHint()` 各一行 `this.audio?.radio(...)`），其余事件在 `src/audio/game_audio.ts` 里自己轮询。请程序会话方便时：
1. 暂停菜单加"声音"子菜单：总音量、音乐、环境声、音效四个滑块 + 静音，调用 `getEngine().set({...})`（`src/audio`），设置会自动存到 localStorage。现在临时用快捷键 M（静音）和 - / =（总音量）。
2. 音效轮询读了几个 private 字段：GameScene 的 `catching`、`shutterFlash`、`channel`、`hold`、`projectiles`，`ui/modals.ts` 的 `sel`、`items`、`shown`、`full`、`view`、`phase`、`result`、`hk`、`shownChoices`。改名不会报错，只会让对应声音不响。改这些字段时请通知音效会话，或者加公开的只读 getter。
3. `main.ts` 的 Phaser 配置可以加 `audio: { noAudio: true }`（Phaser 自带的声音系统没用到）。

## 试玩反馈第一轮（2026-12-01，分支 `claude/feedback1-map-log-27afc3`，GDD §11 #46–49）

### 改了什么、怎么用
| 功能 | 按键 / 入口 | 代码 |
|---|---|---|
| 对话记录（#47） | **L** 打开/关闭，对话进行中也能开；暂停菜单"对话记录"。↑↓ 滚动，←→ 翻页，滚轮也行 | `src/core/dialogue_log.ts`（纯逻辑）、`src/ui/log_view.ts` |
| 西奥的手绘地图（#46） | **M** 打开/关闭；暂停菜单"地图"。Tab 或 ←→ 在"当前地图"和"小镇总览"之间切换 | `src/ui/sketch_map.ts`、`src/game/guide_runtime.ts` |
| 目标指引箭头（#46） | 自动显示；暂停菜单"目标指引：开/关"（存在 localStorage `mistpine_guide_arrow`） | `GameScene.drawGuideArrow`、`src/world/guide.ts` |
| 静音（#48） | **Ctrl+M**（M 本身是地图）。`- / =` 调总音量不变 | `src/audio/game_audio.ts` 一行 |
| 调试面板（#49） | F1 / ` 只在 `npm run dev` 或网址带 `?debug` 时可用；`?testkit` 的条件没变 | `src/ui/debug.ts` 的 `debugAllowed()` |

- **对话记录**：DialogueModal 新增两个可选钩子 `onLine` / `onChoice`，GameScene 把每句对白（含调查时的单句旁白）、每次选项（所有选项 + 选了哪个，选中的高亮）、对讲机消息 `radio()` 和琼的提示 `speakHint()` 记进 `scene.dlog`。同一句连续出现只记一次。上限 300 条，超出丢最旧的。存档字段 `dialogue_log`（可选，旧存档没有也能读）。**被抓回滚不回滚记录**（记录是"读过什么"，不是剧情进度）。新游戏/跳段清空。头像用美术的 `portrait_*` 第 0 帧（图集 blob 地址加载后失效，所以转成 data URL 缓存），没有头像时用原来的色块。对讲机内容按屏幕上显示的样子记（暗面里的杂音 ▒ 也照记）。
- **目标数据**：`objectives.json` 每个目标加了 `target: { map, object }`（只加字段，没改文本；`placeholder/objectives.json` 同步）。`validateData` 会检查 target 的地图和物件是否存在。几个需要说明的选择：
  - `obj_school_dark` 指黑板（`inspect_school_dark_blackboard`），`obj_decode` 指后屋线索板，`obj_go_northridge` 指松林的禁止入内牌（到松林就算完成），`obj_retake_photos` 指主街汽水招牌的拍照点（两处里选了一处）。剧情会话想换可以直接改 `target`。
- **箭头规则**：取第一个带 target 的进行中目标。目标在本图 → 目标在屏幕内时头顶一个朝下的小箭头，屏幕外时贴屏幕边缘指向它；距离 < 40 px 消失。目标在别的图 → 按出入口连通图（`exit` 触发区的 `to_map`）广度优先找路，指向第一个出口（优先走 `requires_flag` 已满足的出口），距离 < 24 px 消失。过场、举相机、瞄准、转场时不画。会自动避开左上队伍栏和右上目标栏（按 DOM 实际大小算）。
- **手绘地图**：画在 864×420 的 canvas 上。当前地图 = 当前层（现实/暗面）的 collision 图层：墙的轮廓线合并成长线，用两遍带抖动的铅笔线画，实心部分轻轻排线；出口画小箭头 + 去处名字（没去过写"？"）。★ = 目标（目标在别的图时标在通往那里的出口上），● = 玩家。小镇总览以主街为中心，沿出口把各地图摆开（室内小图缩小一半，重叠时沿出口方向外推），只画去过的地图，去过的地图之间画虚线，通往没去过的地方画"？"。暗面里打开时整张图反相、降低对比度、模糊、加颗粒（"底片"）。"去过的地点"存档字段 `visited_maps`（可选），回滚不清。
- **按键数据**：`input_bindings.json` 加了 `map: [M]`、`dialogue_log: [L]`；`docs/mechanics/controls.md` 按键表加了这三行。`InputMap` 按住 Ctrl 时不触发 `map`。testkit 的按键表加了 L、M、CTRL。

### 验证
- `npm run build` 通过，`npm test` 63 项全过（新增 `src/tests/feedback1.test.ts` 13 项：出口寻路含锁门绕路、第一章所有目标 target 有效、总览布局不重叠且方位正确、箭头贴边、对话记录截断/去重/存读档/坏数据、调试开关、轮廓线合并）。
- 内置浏览器（worktree 里开发服务器 5180 端口 + 生产构建 5181 端口）实测：
  - 序章对白中按 L → 记录面板叠在对白上，头像、旁白、说话人正常；关掉后对白继续。
  - 暂停菜单有"对话记录 / 地图 / 目标指引"；"目标指引"开关生效并写入 localStorage。
  - 存档 → 清空 → 读档，记录（对白 + 选项 + 对讲机）原样回来；被抓回滚后记录不丢。
  - M 打开学校地图（现实层），暗面学校里打开是底片效果；主街上切小镇总览，7 张去过的地图位置正确（格雷家在西、学校在东、松林在北）。
  - Ctrl+M 静音/取消静音且不打开地图；单按 M 打开地图且不静音。
  - 主街"今晚去北岭"时箭头贴右边缘指向东北土路；格雷家外箭头在队伍栏旁边，没有被挡住。
  - 生产构建：`?testkit` 下 F1 打不开，`?testkit&debug` 下能打开。
- 没做：完整通关回归（这轮没改玩法逻辑，只加了 UI 和数据字段）。

### 给其他会话
- **音效会话**：`src/audio/game_audio.ts` 的快捷键改成 Ctrl+M（GDD #48），只动了那一行和提示文本。新加的两个面板（`LogModal`、`SketchMapModal`）不是 `ListMenu`，按键音不会响，需要的话音效会话自己加。
- **主会话**：HANDOVER §3 写的"F1 或 ` 打开调试面板"在正式构建里要加 `?debug` 了，方便时更新一下。

## V3 分辨率与整图背景（2026-12-02，分支 `claude/code-v3-background-57c440`，已按主会话通知暂停）

> **状态：暂停（WIP）。** 主会话通知 GDD §11 #55 改了方案：#53 的 V3（480×270、网格 24）作废，游戏逻辑保留 16 单位一格，改为高清画布 + 镜头放大、素材每格 64 像素。下面列出做了什么、新方案下哪些要撤回、哪些能保留。等主会话通知再按 #55 实现。

### 已做的（都在这个分支上，构建和 70 项单测通过）
| 项 | 位置 | 新方案下 |
|---|---|---|
| 单位常量 `TILE=24`、`px()`（旧像素 ×1.5）、`VIEW_W/H=480×270`；代码里写死的 `* 16`、`/ 16`、`+ 8` 换成常量，零散像素字面量包成 `px(n)` | `src/core/units.ts`，GameScene / world / watcher / director / lighting / afterimage / testkit / surfaces / guide | **撤回 ×1.5 和 24**（逻辑回到 16 单位）。但"常量化"本身可以留：把 `TILE` 改回 16、`PX` 改回 1，`px()` 就变成恒等，改动最小 |
| tuning / monsters / abilities 按像素的数值 ×1.5 | `src/data/tuning.json`、`monsters.json`、`abilities.json` | **撤回**（`git checkout main -- src/data/tuning.json src/data/monsters.json src/data/abilities.json`） |
| 加载地图时物件坐标、触发区、路径、`radius` 属性按 `TILE / tilewidth` 换算；`ParsedMap` 新增 `src_tile` | `src/world/tiled.ts` | `TILE=16` 时换算系数自动为 1，可保留（以后地图真改格子尺寸也能用） |
| 音效距离换算：混音表按旧像素，进 `mix.ts` 前除以 `PX` | `src/audio/game_audio.ts` | `PX=1` 时无影响，可保留或撤回 |
| 脚部碰撞盒 `footBox(m, key, scale)`：body 乘以精灵显示倍数，上下限按 `px()` | `src/assets/manifest.ts` | 保留接口；新方案的 scale 是"显示尺寸 / 帧尺寸" |
| DOM UI CSS 数值 ×1.5、字号取整（12/11/9） | `src/ui/style.css` | **撤回或重排**：新方案画布是高清，--z 的含义要重新定 |
| **整图背景**：manifest 有 `bg_<map_id>_real/_dark`（带不带 `map_` 前缀都认）就用整图代替地面/装饰瓦片，切暗面层换图，窥视时另一层背景 30% 叠加；感光苔瓦片仍画在背景上（会变化）；碰撞照旧读 collision 层；尺寸不对时拉伸并警告 | `src/game/world.ts` `buildBackgrounds / setView` | **保留**。新方案下背景按"地图格数 × 16 世界单位"的显示尺寸贴（现在是 setDisplaySize 到 `w*TILE × h*TILE`，TILE 改 16 即可） |
| `?bgtest`：没有背景图时用代码按碰撞层画一张测试背景（渐变 + 网格 + 墙格），核对对齐 | `world.ts makeTestBackground` | 保留（调试用） |
| **_c 精灵**：有 `spr_<角色>_c` 就用（角色、NPC、叠影、物件都走 `pickTex`），暗面变体认 `<key>_dark` 和 `<名>_dark_c`；旧贴图显示倍数由 `texScale()` 决定 | `src/assets/v3.ts`、`member.ts`、`monster.ts`、`world.ts` | **保留**机制；`texScale` 要改成"按显示尺寸缩放"（64 像素/格素材 → 缩到 16 单位/格） |
| **`?oldart`**：强制旧美术（不用背景图和 _c 精灵） | `src/core/units.ts oldArtForced`、`v3.ts` | **保留** |
| testkit 加 `target()`（当前目标的指引点，格坐标） | `src/dev/testkit.ts` | 保留 |
| `.claude/launch.json` 加 `v3-dev`（5182）、`v3-preview`（5181） | | 保留 |
| 单测 `src/tests/v3.test.ts`（坐标换算、radius、物件不出界、贴图倍数、背景 key、?oldart、碰撞框）；`watcher.test.ts` 改用 `TILE` | | 撤回 24 时把期望值改回 16 单位 |

### 验证做到哪里
- 整图背景三条路径都在开发服务器里实测过：`?bgtest` 生成图（碰撞格与背景对齐）、临时放一张真实 PNG + manifest 条目（`bg_map_main_street_real/dark`，1536×480）、切暗面层换背景、`?oldart` 回到瓦片。临时文件已删除，`public/assets/` 没有改动。
- 临时 `spr_theo_c`（36×54，带 body）实测：用了 _c、缩放 1、碰撞框按 body；其余角色是旧精灵 ×1.5。
- 完整通关（生产构建 5181 + `?testkit`，无敌关）做到 **6.2 烧印完成**，被抓 0 次，游戏内时间 474 s。新尺寸下的手感记录：
  - 4.1 弹弓打铃 → 奥蒂斯走过去 → 侧门溜进体育馆，未被发现（第一次因为走过奥蒂斯去铃的路线被发现，换成等他到铃边再走就过了）。
  - 4.3 感光苔：普通光 144 px 照开两道苔；锁柜躲藏教学正常；长走廊用"教室 B 躲藏等它走过"解法通过。
  - 4.4 拐角：截击叠影在约 160 px 外，聚光 1.4 s 定住（定住时 56 px），之后跑回暗房，0 次被抓。
  - 5：冲洗、取照片、两次推论正常。6.1 挂玻璃纸、琼守门正常。6.2 等环线叠影到左下 → 东侧绕到墙下 → 聚光 3.4 s 烧上钥匙。
  - 没做：6.3 外围追逐和尾声。
- 因为新方案要撤回 ×1.5，这次通关的数值结论只说明"整体等比放大后手感不变"，对新方案参考意义有限。

### 2026-12-02 恢复后（GDD §11 #55）· 进度：第 1、2 步完成，第 3 步未开始
- 已合并 `main` 和美术试点 `claude/art-pilot-c-dd11a5`（151db9c，带主街背景 4096×1280、孩子 96×144、叠影 128×192、manifest `display` 字段）。
- 已撤回：`units.ts` 里 `TILE = 16`、`VIEW 320×180`（所以 `PX = 1`，`px()` 恒等、地图坐标换算系数为 1）；tuning / monsters / abilities 三个 JSON 和 `style.css` 恢复成 main 的版本；`afterimage.scriptedSpeed` 回到 72。`v3.test.ts` 改为显式传 24 检验换算逻辑。构建通过，70 项单测通过。
### 2026-12-03 GDD #55 第 3 步完成（云端总控会话，分支 `claude/code-v3-background-57c440`）
**状态：已实现并在浏览器里验证，等用户看效果后再合并 main。**

| 项 | 做法 | 位置 |
|---|---|---|
| 高清画布 | 画布内部固定 1920×1080（`CANVAS_W/H`），`pixelArt:false`、`roundPixels:false`；CSS 缩放到窗口里最大的 16:9（`game.scale.setZoom(小数)`）；DOM UI 的 `--z` = 显示宽度 / 320，可以是小数 | `src/main.ts`、`src/ui/style.css`（canvas 不再 `image-rendering: pixelated`） |
| 镜头放大 | `cam.setZoom(ZOOM = 6)`，视野 320×180 世界单位（约 20×11 格）。`startFollow` 的取整关掉（否则相机按世界单位一格 6 像素地跳）；精灵位置用 `snap()` 吸附到画布像素，不再 `Math.round` 到整数世界单位 | `GameScene`、`member.ts`、`monster.ts`、`core/units.ts` |
| 屏幕空间对象 | scrollFactor 0 的对象在镜头放大时也会绕画布中心放大。约定：把它们放在 `(SCREEN_OX, SCREEN_OY)` = (800, 450)，局部坐标 (0,0)–(320,180) 正好铺满画布，1 单位 = 1 世界单位。`gHud`（取景框、守门箭头、目标指引箭头、快门闪光）按这个画，原来的 `this.scale.width/height` 换成 `VIEW_W/VIEW_H` | `GameScene` |
| 光照遮罩 | RenderTexture 改成画布分辨率（1920×1080），缩 1/ZOOM 摆在 SCREEN_O；画光时坐标和半径都乘 ZOOM，光区边缘平滑 | `src/game/lighting.ts` |
| display | manifest 条目的 `display`（单帧世界尺寸）。`BootScene.setupFilters`：有 display 的贴图登记到 `units.registerDisplay` 并设 LINEAR，其余（旧像素美术、占位图）设 NEAREST。`texScale(key)` = `display.w / 帧宽`（96×144 → 24×36 是 0.25，背景 4096×1280 → 1024×320 也是 0.25），没有 display 的是 1 倍 | `core/units.ts`、`assets/manifest.ts`、`scenes/BootScene.ts` |
| 整图背景 | 有 `bg_<map_id>_real/dark` 就显示背景、隐藏瓦片层，层切换换背景；背景一律按"地图格数 × 16"贴（display 与之不符会警告）。其余地图继续用旧瓦片 | `src/game/world.ts` |
| 新旧美术 | 有 `spr_<角色>_c` 用新精灵；没有的角色和 NPC 用旧精灵；`?oldart` 强制全部旧美术 | `assets/v3.ts` 没改 |

### 验证（生产构建 `vite preview` + Playwright chromium + `?testkit`）
- `npx tsc --noEmit`、`npm run build` 通过；`npm test` 75 项全过（新增 5 项：画布和视野比例、屏幕空间偏移公式、texScale 按 display、manifest 解析 display 与脚部盒、snap）。
- 主街第 2 段（1280×720 和 1920×1080 两种窗口，`--z` 分别为 4 和 6）：背景整图显示，HUD 字体随 `--z` 缩放；打开碰撞调试，墙格、触发区、人物脚部盒与背景里的建筑、人行道、马路对齐；新西奥 24×36 与背景比例协调；连续行走时相机和精灵位置逐帧平滑变化。
- 暗面层：强制把三人切到暗面，背景换成暗面版，遮罩和光圈正常；目标指引箭头贴屏幕右边缘，位置正确（说明 gHud 的偏移对）。
- 旧美术：第 4 段学校（无背景图）瓦片最近邻放大、清晰、无缝隙；`?oldart` 下主街回到瓦片 + 旧精灵。
- 控制台没有错误（只有 SwiftShader 的 GPU 提示）。

### 已知问题 / 没做
1. **琼还是旧精灵**：角色数据里是 `spr_june`，美术试点的 manifest 用的是 `spr_joan_c*`，对不上。已通知美术会话在 `claude/art-bg-rollout` 上改成 `spr_june_c*`，合并后才会生效（程序这边不改）。
2. 拍照取景框没有截图确认（testkit 里没有合适的相机入口）；它和守门箭头、目标指引用同一套 gHud 偏移，后两者已验证。
3. 没做完整通关回归，也没测 6.3 和尾声。视野和原来一致（20×11 格），数值没动，所以只抽查了主街和学校。合并前建议用户自己玩一遍。
4. 暗面里的叠影、门、灯等仍是旧美术，要等美术铺开后再换。新旧精灵同屏时风格差异明显（琼最明显）。
5. 学校地图左上角有一块黑色区域，是该地图本身没有瓦片的区域，不是这次改动造成的。
6. 世界里的 `add.text`（烧印符号缺帧时的 fallback）在 6 倍镜头下会偏糊，目前只有美术缺帧时才用到。
7. 没做低配机降分辨率的选项（固定 1920×1080 渲染再缩放）。

### 2026-12-03 程序会话：合并美术铺开分支 + 已知问题补完（分支 `claude/code-v3-background-57c440`）
**已知问题 1、2、6、7 已解决；3 补了抽查。** 构建、`npx tsc --noEmit` 通过，`npm test` 80 项全过（新增 5 项）。

| 项 | 做法 / 结果 |
|---|---|
| 合并 `claude/art-bg-rollout` | 无冲突。琼现在用 `spr_june_c*`（现实和暗面都生效），后屋 `bg_map_backroom_real/dark`（1280×768，display 320×192）正常加载，无警告 |
| 后屋验证 | 生产构建 `vite preview` + Playwright 1920×1080 + `?testkit`，`jump('seg1')`。打开 `S().showCollision`：台球桌、街机、凳子、木箱、四面墙边、后门缺口、右墙门洞都和碰撞格吻合，没有错位。现实 / 暗面切换正常，三人暗面精灵（`_c_dark`）正常，比例一致（24×36） |
| 给美术的清单（已发总控） | ① `lamp_backroom_ceiling` 是旧美术的黄色落地灯方块，立在台球桌上沿，和背景不搭，应改成顶灯光晕；② 管理员 `npc_gus_albright` 还是旧像素人；③ 后门 / 前门（`door_locked`）没有门板叠加精灵；④ 暗面背景很黑，街机和木箱几乎看不见；⑤（关卡）线索板和台球桌的 inspect 点比物体中心偏左约半格 |
| 拍照取景框 | 在主街第 2 段给 `item_dad_camera` 后 `S().toggleCamera()`，截图确认：四角框 + 十字准心居中于瞄准点（角色前方 28 世界单位、手的高度），提示条正常。1920×1080 和 1280×720（`?lowres`）都验证过 |
| 世界文字 | `monster.ts` 的"））））"和 `GameScene` 的烧印符号 fallback 文字，`resolution` 从 4 改成 `ZOOM`（高清 6，低配 4），文字贴图和屏幕像素一一对应 |
| 低配选项 `?lowres` | `core/units.ts`：`canvasSpec(lowres)` 纯函数 + `lowResForced()`；`CANVAS_W/H`、`ZOOM`、`SCREEN_OX/OY` 随档位在启动时算一次。`?lowres` 开启并写入 localStorage（`mistpine_lowres`），`?lowres=0` 关闭并清除，没参数读记忆。低配 = 1280×720，ZOOM = 4，视野仍是 320×180 世界单位。换档要刷新页面。设置菜单里没有开关（游戏里还没有设置界面）。屏幕空间偏移公式和光照遮罩（画布分辨率 RenderTexture 缩 1/ZOOM 摆在 SCREEN_O）两档都通过单测，并在浏览器里看过：低配主街的取景框、暗面光圈、目标箭头位置都对 |
| 单测 | `v3.test.ts` 新增 5 项：两档规格（视野不变、ZOOM 整数）、两档屏幕空间偏移、光照遮罩公式、`?lowres` 网址和记忆、单测环境默认高清档 |
| 回归抽查 | `jump` 到 seg3（格雷家）、seg5（照相馆）、seg6o（北岭外围，暗面）：地图正常加载，旧瓦片 + 新角色精灵，控制台无报错。交互：seg3 `door_gray_front`、`inspect_gray_phone` 能用；seg5 柜台 inspect 弹出对白；seg6o 暗面电池拾取、水塔 inspect 对白正常。seg3 的 `inspect_gray_kitchen_table`、`inspect_gray_flyers`、`inspect_ezra_*` 被 testkit 判"不可达"（房间在门后），**对 main 的构建跑同样脚本结果一致，不是回归**，只是没打开门所以没走进去 |

### 仍然没做
- 没做完整通关回归，也没测 6.3 追逐和尾声。
- seg3 门后房间的交互没测（要先开门，testkit 的 `use` 不会开门）。
- 设置菜单里没有低配开关（游戏里还没有设置界面）；目前只能用网址。
- 旧美术的门、灯、NPC 仍和新背景风格不一致，等美术铺开。
- 低配档没在真正的低配机上测过帧率，只验证了画面和公式。

### 2026-12-03 程序会话：通关回归（高清画布 + 镜头 6 倍 + `?lowres` 之后）
**结论：没有发现回归，`src/` 没有改动，所以没加新单测（80 项仍全过）。** 注意：这次是**分段抽测**，不是从序章连续打到尾声。

**方法**：生产构建 `vite preview` + Playwright chromium + `?testkit`，无敌一直关着。用 `jump` 分段衔接，每段用 testkit 的 `goto / use / advance / tap` 发真实按键；被抓次数读 `var_catch_count`。高清是 1920×1080 窗口，低配是 `?lowres` + 1280×720 窗口。

| 项 | 结果 |
|---|---|
| 6.3 外围追逐（高清） | `jump('seg6o')` → 走进分头触发区 → 切西奥站池下 → 对白 → 两只叠影 `SCRIPTED_CHASE` → 西奥奔跑到出口，进松林暗面 → 对红光门按 E 回现实 → `flag_ch1_escape_done` → 后屋尾声 → `flag_ch1_complete` → 回标题。被抓 0 次 |
| 6.3 外围追逐（`?lowres`） | 同一脚本、1280×720：结果完全一致，被抓 0 次，到"第一章完"并回标题 |
| 6.3 被抓路径 | 追逐开始后多等 1.5 s 才跑，被抓 1 次（叠影已逼近到 50 单位内）；等 0.7 s 就跑则 0 次。这是手感时机问题，不是渲染回归；追逐速度和数值没动 |
| 烧印聚光（6.2） | seg6d 暗面，西奥面对 `burn_tower_wall`，装 `sym_key`，按住 F：1.6 s 时进度环出现在烧印点上方，约 3 s 烧成，`burned = sym_key`，电台对白出现，电量正常下降 |
| 躲藏 | 学校 `hide_school_yard_bush`：E 进入、`hidden=true`、提示"E 出来"；再按 E 出来。队友提示"没地方躲"是原有行为 |
| 看守视野（奥蒂斯） | 视野扇形位置和方向正确（随朝向序列转动）。关掉灰斑照片豁免后站在他前面：他转到朝西约 0.8 s 后触发"回那边去"对白，西奥被送到 `spawn_school_gym_side`。有豁免（相机 + 灰斑照片 + 在 `trg_school_otis_zone` 内）时不会被发现，符合 GDD #32 |
| 对讲机 | 没有待命队员时，轻按 V 直接出提示（电台字幕在屏幕底部，位置正确）；菜单只在有待命者时出现，这次没单独测菜单（上一轮已测） |
| 拍照取景 | 上一节已验证（高清和低配）。照相馆冲洗：`use('npc_harvey_pike')` → 胶卷变 `developing`，物品里的胶卷被取走，正常 |
| 暗面光照 | 6.3、6.2、后屋暗面都看过：光圈、遮罩、光斑边缘、目标箭头位置都对（高清和低配） |
| 过场淡入淡出 | 所有出入口转场（外围 → 松林、门回现实、后屋尾声）都能走完，没有卡黑屏；没有逐帧检查淡入曲线 |
| 存档读档 | 现实层（seg3）暂停菜单"存档到 1"→ 走开并写一个临时变量 → "读取 1"：位置回到存档点，临时变量消失。6.3 暗面里"存档到"是禁用的（`canManualSave`），自动存档照常写入 |
| L 键对话记录 | seg1 有 25 条记录，头像、说话人、斜体系统提示都正常；低配 1280×720 下排版正常。空记录显示"（还没有对话）" |
| M 键地图 | 格雷家手绘地图在高清下显示正常，"你"和目标星标位置正确 |
| 暂停 / 背包 / 线索板 | 面板排版随 `--z` 缩放正常；暂停菜单列表较长，底部是可滚动的（`.menu .list { overflow:auto }`，原设计，不是裁切 bug） |
| 控制台 | 全程无 error / 无 warning（除 SwiftShader 的 GPU stall 提示） |

### 仍然没做（回归）
- 没有从序章连续打到尾声：每段都是 `jump` 衔接，段间的 flag 和物品由预设给出。
- 没测的玩法：4.3 长走廊、4.4 拐角追逐、5 段补拍、6.1 挂玻璃纸、6.2 的叠影环线巡逻、对讲机"叫队员"菜单、手柄、潜行（"慢走"没有独立按键，只有"轻松潜行"选项）。
- 没测用 `?lowres` 的 4.x、5、6.1、6.2（只测了 6.3 追逐、对话记录、拍照取景、暗面光照）。
- 没在真正的低配机上测帧率。
- 旧美术（NPC、门、灯、头像）和新背景 / 新精灵风格不一致，等美术铺开。

### 2026-12-03 程序会话：补测（4.3、4.4、5、6.1、6.2、对讲机菜单）· 高清和 `?lowres` 各一遍
**结论：没有发现 bug，`src/` 没有改动，没加新单测（80 项全过）。** 仍是分段抽测（`jump` / `loadMap` 到段内位置），不是从序章连续打到尾声。
**`claude/level-bg-align` 没合：** 远端（`git ls-remote`）没有这个分支，已告知总控，等关卡会话推送后再合并并重测后屋。

方法同上一节：生产构建 `vite preview` + Playwright + `?testkit`，无敌关着，真实按键。

| 段 | 做法 | 高清 | 低配 |
|---|---|---|---|
| 4.3 感光苔 | `seg4d`，走到苔格（`(16,20..22)` 一列）东侧，面朝西开手电 2.5 s | 苔格 `open` 5.9 s，手电锥方向、范围和苔格对应；红色安全灯光晕、队友光圈、`E 穿过` 提示位置对 | 同样打开，同样位置 |
| 4.3 躲藏 | 长走廊出生点 → `hide_school_locker_1` | 进入柜子 `hidden=true`；走廊叠影照常巡逻（136→299 px），0 次被抓 | （同一逻辑，未重复） |
| 4.4 拐角追逐 | `spawn_school_classroom` → 调查晾挂的底片 → 触发追逐 → 奔跑回暗房红光 → 对 `gate_school_darkroom` 按 E | 到红光、回现实层、`flag_school_dark_done`，被抓 0 次。声波环、字幕"跑！回暗房的红光！"位置对 | 同样 0 次，位置对 |
| 5 冲洗和补拍 | `seg5`：交给哈维 → 换图两次 → 再进照相馆取件 → 后屋 | 胶卷 `developing → ready → none`；两张都洗到则出现 `flag_all_photos_developed`、`obj_decode`；只拍了 1 张则 `obj_retake_photos`（线索板、目标栏正常） | 同样 |
| 6.1 琼守门 + 监听箭头 | `seg6d`：琼在现实层红光门旁变 `guard`，西奥穿门进暗面，叠影在屏幕外 | 灰色箭头贴在屏幕上缘，位置和方向对（叠影在西北）；"红光门（琼的手电）99%"随时间降电 | 箭头位置按比例一致 |
| 6.2 叠影环线巡逻 | 同上，每 1 s 采样叠影位置 | 沿北侧由西向东巡逻（`PATROL`，x 237 → 422），无异常跳变 | 同样 |
| 对讲机菜单 | `seg3`：按 G 让菲利克斯待命 → 轻按 V | 菜单"求提示 / 叫菲利克斯：开灯 / 关灯 / 回来"；选"回来"后他恢复跟随；长按 V 静音，toast"🔇 对讲机静音" | 菜单排版正常 |
| 控制台 | 全程 | 无 error / warning（除 GPU stall） | 同 |

### 仍然没做（回归）
- 没有连续通关，段间的 flag 和物品由预设给。
- 没测：4.3 长走廊"教室 B 躲藏等它走过"的完整解法、4.4 用聚光定住叠影的解法（只测了直接跑）、6.2 叠影环线下沿躲避的走位、手柄、"轻松潜行"选项。
- `?lowres` 没测 4.1、6.1 挂玻璃纸交互本身。
- 没在真低配机上测帧率。

### 2026-12-03 程序会话：合并 `claude/art-bg-rollout`（7 张新背景）+ 8 张地图背景对齐检查
合并无冲突；`tsc`、build 通过，`npm test` 80 项全过。16 张背景（8 图 × 现实 / 暗面）都加载成功，manifest 的 display 尺寸和地图格数 × 16 一致，**控制台没有 display 尺寸警告**。`claude/level-bg-align` 仍不在远端，没合并。

**方法**：生产构建 + Playwright + `?testkit`。对每张图 `loadMap(map, null, layer)`，停掉相机跟随，缩放到整图，叠一层调试图（紫色 = 该层 `tileSolid`，绿点 = 出生点，橙点 = 门，黄点 = 可调查物件，青框 = 出口，蓝点 = 藏身点），1920×1080 截图；偏差处放大到 5 倍再量。偏差的"格"是 16 世界单位。光照遮罩在这个测试里被关掉（否则会在整图缩放里露出一个 320×180 的黑矩形，不是素材问题）。

| 地图 | 对齐 | 偏差 / 画面问题（量到的数） |
|---|---|---|
| `map_backroom` 20×12 | OK（现实 + 暗面） | 台球桌、木箱、街机、凳子、墙边、后门缺口、右墙门洞都对。画面：`lamp_backroom_ceiling` 是旧美术黄色落地灯方块；管理员是旧像素人；两扇门没有门板叠加 |
| `map_main_street` 64×20 | OK | 6 个出口、4 个店门口、路灯杆、长椅、树干、电话亭碰撞都对得上；暗面相同。画面：警长等 NPC 还是旧像素 |
| `map_gray_house` 40×26 | 外形 OK | **房间用途画反**：中间屋（约 x 22–31，y 9–17）画成客厅（沙发、电视），但 `inspect_gray_kitchen_table`（27.5,13.5）在这里，应为**厨房**；右屋（约 x 32–39，y 8–17）画成厨房，但车库物件 `inspect_gray_garage_cellophane`（37.5,10.5）、`pickup_gray_garage_battery`（33.5,10.5）、`inspect_gray_garage_enlarger`（36.5,9.5）在这里，应为**车库**。其余对：卧室家具和床、前门（19.5,17.5）、后门（8.5,13.5）、Ruth 房门（19.5,9.5）、出口。次要：Ruth 房间（约 x 19–25，y 3–9）画成空木地板房；围栏一行画成石板，像地砖，但碰撞挡得对 |
| `map_school` 56×40 | 外形 OK | **体育馆画成教室**：房间约 x 30–45，y 19–28（`door_school_gym_back` 在 30.5,27.5），画了 4×6 排课桌，应为体育馆。外墙、走廊、教室、入口、暗房墙、树篱都对；暗面相同 |
| `map_photo_shop` 20×12 | 基本 OK | 两个柜台、左货架、门、出口对。**右货架碰撞比画面低约 0.6 格**（画面 y 约 5.3–9.4 格，碰撞从 6.0 到 10.0）。画面：老板是旧像素人；旧黄色落地灯方块立在地毯上 |
| `map_hardware_store` 20×12 | OK | 货架、墙、出口对；柜台碰撞上沿比画面低约 0.4 格（台面可站，可接受）。画面：老板是旧像素人；旧灯方块 |
| `map_forest_edge` 48×36 | 大体 OK | ① **现实层碰撞在 (26–28, 13–14) 有一块 3×2 的方块，现实背景该处什么都没画**（旁边是 `npc_lydia_chen` 29.5,14.5）；暗面背景在 x 26–29、y 12–15 画了一座带窗的小岗亭，但暗面碰撞没挡它。要补画 / 补碰撞。② 铁丝网图上约 1.8 格高（含 1 格铁刺），现实碰撞只有第 12 行（x 10–40）一行，网面上沿约 1.5 格可走；暗面第 12 行没有碰撞，但暗面图仍画着铁丝网。小屋、树干、车、土路、两个出口都对 |
| `map_northridge_outskirts` 40×22 | 有偏差 | 见下面 |

**北岭外围偏差（量过，高清 5 倍）**：
- 左上**装卸台**：画面 x 从 2.0 格到 12.25 格，碰撞 x 从 3.0 到 12.0 格 → 画面**往西多 1.0 格、往东多 0.25 格**；画面上沿 1.3 格，碰撞上沿 2.0 格 → 画面**往北多 0.7 格**；画面前立面下沿约 5.5 格，碰撞到 6.0 格 → 碰撞**往南多 0.5 格**。整体是画面比碰撞大一圈并整体偏北约 0.6 格。
- 右上**小楼**（砖墙 + 装卸门）：画面 x 7.5 格宽，碰撞少 0.5 格（右侧 0.5 格砖墙可走）；画面屋顶上沿比碰撞高 0.9 格（顶部一条屋顶可走）；碰撞下沿比画面低 0.25 格。装卸门口 x 对得上。
- 中间 4 个**电塔基座**：碰撞格比塔基偏北约 0.6 格；左列偏东约 0.4 格，右列约 0.2 格。
- 左下 **2×2 井盖**：画面比碰撞往西多 0.5 格。
- **货车**：碰撞只盖下半截（上沿比画面低约 1.1 格，下沿高约 0.6 格）。
- **围栏**：铁丝网行（第 18 行）对得准；闸门（x 25–27，y 19–20）对得准；第 19 行的铁丝网面可走。**暗面第 18–20 行 x 10–30 没有碰撞，暗面图仍画着围栏和闸门**（同松林边缘，要确认设计意图是不是"暗面可穿过围栏"，如果是，图上应画缺口）。

**同屏比例**：新西奥、琼、菲利克斯（24×36）和旧 NPC（哈维、管理员、五金店老板）同屏时，旧 NPC 约 38–39 单位高，比例大致合理，但风格差异很明显，等 NPC 新精灵。旧黄色落地灯方块在后屋、照相馆、五金店的新背景上都很突兀。

**我没做的**：没改任何素材和 `src/data/maps/`（关卡会话负责）；没逐像素量暗面层的家具；暗面和现实层的碰撞在 backroom、main_street、gray_house、photo_shop、hardware_store 里完全一致，school 里只在暗房墙（现实 x 14–19，y 14–18）和几处苔格不同，forest_edge 里差在第 12 行铁丝网和 (26–28, 13–14) 方块，outskirts 里差在第 18–20 行围栏。

### 2026-12-03 程序会话：合并新背景后的 4.4 / 6.1 复测
生产构建（已含 `claude/art-bg-rollout` 全部 7 张新背景）+ Playwright + `?testkit`，高清和 `?lowres` 各一遍，结果都通过，无 error / warning：
- **4.4 拐角追逐**（新学校暗面背景）：教室调查底片 → 追逐 → 奔跑回暗房红光 → 回现实层，`flag_school_dark_done`，被抓 0 次。追逐字幕、声波环位置对。
- **6.1 琼守门 + 监听箭头**（新松林边缘背景）：琼在红光门旁 `guard`，西奥穿门进暗面，监听箭头贴在屏幕上缘，位置和方向对；红光门电量下降；叠影沿北侧由西向东巡逻。
- 低配的屏幕空间位置和高清按比例一致。
- 待命：等美术返工、关卡推送后，由总控叫我复验格雷家、学校、北岭外围、松林边缘、照相馆（含合并 `claude/level-bg-align`）。

### 2026-12-03 程序会话：美术返工后重量（格雷家、学校、北岭外围、松林边缘）
合并 `origin/claude/art-bg-rollout` 到 `bc011e6`（返工格雷家厨房和车库、学校体育馆、北岭外围、暗面去围栏）。`tsc`、build 通过，80 项测试全过，无 display 警告。`claude/level-bg-align` 仍不在远端。方法同上一节。1 格 = 16 世界单位。

| 地图 | 结果 |
|---|---|
| 格雷家 | **厨房 / 车库已改对**：中间屋是厨房（餐桌、灶台、冰箱，桌子调查点 27.5,13.5 压在桌上），右屋是车库（工作台、地毯、电池 33.5,10.5、放大机 36.5,9.5 都在相应位置）。Ruth 房间（x19–25,y3–9）仍是空木地板房，没有家具，但无碰撞，不影响玩。围栏一行仍画成石板（像地砖），碰撞对。暗面同步，对齐 OK |
| 学校 | **体育馆已改对**：画成篮球场（中圈、两端篮球架、折叠看台），位置和碰撞外框一致；暗面同步 |
| 北岭外围（现实） | 画面整体仍比碰撞偏北：**装卸台**上沿比碰撞上沿高 **0.75 格**（美术自称 0.5–1 格，量得 0.75），左缘比碰撞左缘靠西 0.2 格，下沿比碰撞下沿高 0.55 格（碰撞多出一条 0.5 格的南缘）；**小楼**屋顶上沿比碰撞上沿高 **0.8 格**，左右缘对（差 0.1 格），下沿碰撞比画面低约 0.7 格；**电塔基座** 4 个：碰撞比塔基偏南约 0.4 格、偏东 0.1 格，可接受；**井盖**：画面只有 1 排（约 2×1 格），碰撞是 2×2，下面一排碰撞没有画面对应，且碰撞比画面低约 0.5 格；**货车**：碰撞比画面低约 0.5 格，车头 0.8 格没有碰撞（可走进车头）；**围栏**（第 18 行）、闸门（x25–27）对得准，现实**岗亭**（x25–27,y19–20）画在围栏下方，碰撞对 |
| 北岭外围（暗面） | **围栏已去掉**（只剩几根立柱，不挡也不画铁丝网），**岗亭仍画着**（x≈25–28,y≈19–21），但暗面碰撞第 18–20 行 x10–30 全开，**玩家能走进暗面岗亭**（现实里它有碰撞）。装卸台、小楼、电塔、货车暗面同现实 |
| 松林边缘（现实） | 我上次说"现实岗亭没画"**是错的**：岗亭画着，位于 x≈25.75–29.1,y≈12.2–15.6（灰色屋顶 + 三扇窗），我当时被调试叠层盖住看错了，`map_forest_edge_real.png` 这次也没有改动。对齐：碰撞 (26–28,13–14) 只盖到 y=15.0，**下面 0.6 格（窗户部分）可走**；左缘差 0.25 格。现实围栏图上约 1.8 格高，碰撞只有第 12 行，网面上沿约 1.5 格可走（未改） |
| 松林边缘（暗面） | **围栏已去掉**（只剩几根立柱）。**岗亭仍在原位**（x≈25.75–29.1,y≈12.2–15.6，带窗和须根），暗面碰撞里这块**没有任何碰撞**（暗面碰撞比现实少 (26–28,13–14) 和第 12 行），**玩家能走进、穿过暗面岗亭**；NPC 吕蒂亚（29.5,14.5）也不在暗面 |

截图（叠碰撞，现实和暗面各一张，1920×1080）在 scratchpad：`/tmp/claude-0/-home-user-mistpine/8ec4946c-0ea8-574d-8d51-10347cbfde82/scratchpad/shots/round2/` 下 `gray_house_{real,dark}_collision.png`、`school_…`、`northridge_outskirts_…`、`forest_edge_…`，另有 `outskirts_dock_zoom.png`、`outskirts_building_zoom.png`、`outskirts_van_zoom.png`（5 倍放大量偏差）和 `forest_booth_{real,dark}_art_only.png`（岗亭素材原图裁切，无叠层）。

### 2026-12-03 程序会话收尾（用量约 66%，停下待命）
- **当前进度**：分支 `claude/code-v3-background-57c440` 已含 `art-bg-rollout`（到 `bc011e6`），高清 / `?lowres`、对齐检查、通关分段回归都已完成并推送；`src/` 自接手后只改了低配和文字 resolution，80 项测试通过。
- **下一步**：① 美术 / 关卡处理对齐清单后（北岭外围碰撞偏移、两处暗面岗亭碰撞、格雷家 Ruth 房间），合并 `claude/level-bg-align`（远端还没有）并重量后屋和这几张图；② 补 ?lowres 下 4.1、6.1 挂玻璃纸交互；③ 合并 main 前让用户亲自玩一遍。

### 2026-12-03 本地总控：按整图背景对位碰撞（替代未推送的 `claude/level-bg-align`）
云端关卡分支 `claude/level-bg-align` 没推上来，核对表也不在仓库里。本次在这个分支上直接对照背景重新量，改了生成脚本 `src/tools/levels/maps/*.mjs`，再重跑 `node src/tools/levels/build_ch1.mjs`。结果：8 张地图自检全部 OK，tsc 通过，80 项测试通过。碰撞按整格计算，偏差不足一格时，按"宁可多挡半格，也不能让人走进画面"取整。

| 地图 | 改动 |
|---|---|
| 后屋 | 前门门板画在 (19,4)：门格 `U` 和 `door_backroom_front` 从 (19,5) 改到 (19,4)。古斯从 (18,4) 挪到 (18,5)，不挪的话会挡住门前唯一一格，自检报不可达。其余物件（线索板、街机、台球桌、纸箱、后门）和画面对得上 |
| 照相馆 | 右侧样品架画在 y≈5.3–9.3：两段 shelf 从 y6/y8 上移到 y5/y7，`inspect_photo_shop_samples` 改到 (18,6) |
| 松林边缘 | 现实层铁丝网画在 y≈10.3–12.9：第 11 行 x10–40 补碰撞。只在现实层，用 `block` 实现，暗面不受影响 |
| 北岭外围 | 装卸台碰撞 y2–5 → y1–5。水泵房 y2–6 → y1–5，门格 `Q` 和 `inspect_outskirts_pump_house` 改到 (32,5)。货车补车头（x34，y13–14）和车顶（y12，x34–37）。暗面由现实层 clone，自动同步 |

**还没处理**（已派本地美术会话，分支 `claude/art-bg-rollout`）：
- 松林边缘、北岭外围暗面的岗亭要删掉。
- 北岭外围暗面画着水塔的四根支腿，但没有碰撞。
- 北岭外围 (11–12,15–16) 的灌木丛没画，那里画成了像井盖的东西。
- 格雷家 Ruth 房间的家具和围栏。

叠图检查的做法（脚本在本地 scratchpad，未入库）：读 `*_collision` 图层，在背景上给每个实心格画红框，再加网格和坐标，按格裁切放大。

## 2026-12-03 本地总控：小地图、触屏、状态图接口

| 功能 | 做法 | 文件 |
|---|---|---|
| 悬浮小地图（GDD #56） | 铅笔风底图按"每张图每层"缓存；以玩家为中心 20×14 格，约 12 帧/秒刷新；目标不在视野里时边框画红箭头；暗面用 CSS 反色。显示条件写在 `GameScene.updateMinimap`（有地图、HUD 可见、没有菜单/过场/切图/相机/瞄准）。N 键和暂停菜单都能开关，设置存 localStorage `mistpine_minimap` | `src/ui/minimap.ts`，`sketch_map.ts` 导出了 `pencil`/`rngOf`/`solidOf` |
| 指引加强 | 屏幕边缘箭头约放大 1.8 倍并呼吸缩放；画面内的头顶标记放大，脚下加一圈扩散光环 | `GameScene.ts` 的指引绘制部分 |
| 触屏（GDD #57） | `TouchControls` 是 DOM 层，只产出动作名和摇杆向量；`InputMap.attachTouch` 每帧调用 `consume()` 合并结果，摇杆推过 0.5 也算方向键，推过 `RUN_AT=0.9` 算跑。`GameScene.updateTouch` 每帧传入情境，决定哪些情境键显示；模式分 play/dialog/menu/aim/hidden。点头像切人、点小地图开地图都转成 `touch.tap(动作)`。`Hud.touchKeys` 打开时，提示里的 `<b>E</b>` 换成 `<b>互动</b>` 等。CSS 里 `body.touch-ui` 让 HUD 让位 | `src/ui/touch.ts`、`core/input.ts`、`ui/hud.ts`、`ui/style.css` 末尾 |
| 物件状态图（GDD #58） | `WorldMap.refreshSprite` 先算出通用贴图名，再用 `OWN_STATE` 映射成状态后缀，查找 `st_<id>_<状态>`，暗面优先查 `_dark`。manifest 条目有 `origin` 时以格子中心为锚点，否则底边中点对齐格子下沿 | `src/game/world.ts` 的 `ownStateTex` |

测试：`src/tests/minimap.test.ts`、`src/tests/touch.test.ts`，全部 86 个通过。

已知限制：
- 触屏只在桌面浏览器用模拟事件测过（`?touch`，844×390），没在真手机上测。
- iPhone Safari 不支持网页全屏。
- 情境键里的"骑车"只按"现实层 + 室外"判断，不检查有没有车。
- 菜单底部的提示文字仍写键盘键名。

### 2026-12-03 云端程序会话：NPC 朝向 / 走路动画、自行车四方向（为美术 `claude/art-state-sprites` 交付做接入）
基于 `c6ffd45`。用现有素材时行为不变。`tsc`、build 通过，`vitest` **96 项**全过（新增 `src/tests/facing.test.ts` 10 项）。

| 项 | 做法 | 位置 |
|---|---|---|
| 纯函数 | `dirToFacing`（角度 → 四方向，45° 归上下）、`facingRow` / `sheetFrame`（行顺序 down/left/right/up，行优先帧号）、`propFacing`（地图属性 facing > facing_seq 第一个 > 朝下）、`npcPose`（有 walk/idle 动画就播，走动没 walk 时退回 idle；没动画但 ≥4 行精灵表取该朝向第 0 帧；单帧图不动）、`bikeFrame`（≥4 帧按朝向取帧；单帧侧面图朝左 flipX） | `src/game/facing.ts` |
| 帧信息 | `sheetInfo(scene, key)`：帧数 = frameTotal − 1，列数 = 源图宽 / 帧 '0' 宽；普通图片 1 帧 1 列 | `src/assets/v3.ts` |
| NPC | `addObject` 里 NPC 改成 `add.sprite`（`WObj.sprite` 类型是 `Image \| Sprite`，加了 `facing`）；新方法 `WorldMap.poseNpc(o, facing, moving)` 只换帧 / 动画、不换贴图 key，所以 `refreshSprite` 的 npc 分支（用 `sp.texture.key`）不受影响。静态 NPC 建出来时按 `propFacing` 摆一次 | `src/game/world.ts` |
| 巡逻 NPC（奥蒂斯） | `Watcher.moving`（沿路径走 = true；到点张望、站岗 = false）；`GameScene.updateWatchers` 设位置后调 `poseNpc(wt.o, dirToFacing(wt.dir), wt.moving)` | `src/game/watcher.ts`、`GameScene.ts` |
| 自行车 | `Member.bikeKey = pickTex('obj_bike')`（有 `obj_bike_c` 用它）；`syncBike` 每帧按骑车人 `facing` 取帧，暗面 `darkTex`（`obj_bike_c_dark`），旧占位图朝左翻转。层级不变（车 depth = y − 0.1，在人后面），锚点底边中点 | `src/game/member.ts` |

**浏览器验证**（生产构建 + Playwright + `?testkit`）：
- `jump('seg4')`，让奥蒂斯听到铃声走过去再回来：现素材单帧，全程保持正面，`facing` 随路径变化，无报错。
- 用临时 canvas 精灵表（5×4，每行染不同色）替换奥蒂斯贴图：无动画时四个朝向分别取帧 0/5/10/15；再注册 `_idle_*` / `_walk_*` 动画：走动播 walk、停下播 idle，四方向都切到了；`refreshSprite` 之后贴图 key 不变。
- 主街按 B 骑车，A/D/W/S：占位图朝左 `flipX=true`，其余 false；车和人同一底边（y 一致），车在人后一层。临时注册 4 帧的 `obj_bike_c`：down/left/right/up 分别取帧 0/1/2/3，不翻转。
- 临时贴图只在测试页面里创建，没进仓库。

**等美术交付后**：合并 `claude/art-state-sprites` 复验（真精灵表的 manifest 动画名要是 `<key>_idle_<dir>` / `<key>_walk_<dir>`；`obj_bike_c` 要写 `display: {w:32,h:24}`）。孩子骑车时仍是站立帧，没有骑车姿势（素材里没有）。

### 2026-12-03 云端程序会话：合并美术 NPC 行走精灵表和自行车 `obj_bike_c`，复验
合并 `origin/claude/art-state-sprites`（到 `5da67bc`），无冲突；`tsc`、build 通过，96 项测试全过。程序只多加了一处：骑车时有 `<key>_ride_<dir>` 动画就播，没有就退回站立帧（`member.ts`，现素材没有，行为不变）。

**复验结果**（生产构建 + Playwright + `?testkit`，截图在 scratchpad `shots/npc/`、`shots/bike/`）：
- **静态 NPC**（古斯 seg1、哈维 seg5、玛琳 五金店、警长 seg2、莉迪亚 seg6、露丝 seg3、奥蒂斯 seg4）：都用上新精灵表，播 `idle_down`（帧 0），显示 24×44，脚底正好在物件格下沿（`sprite.y = def.y + 8`），和孩子（36 高）比例协调。地图里只有奥蒂斯写了 `facing_seq`，其他都默认朝下，符合。
- **奥蒂斯巡逻**：站岗按 down/left/down/right 转身，idle 帧 0/5/10/15；听铃走过去再回来时播 `walk_up/left/right`（帧 6–9、11–14、16–19 在变），到点张望和回岗后播 idle。脚底偏差 ≤ 0.04 单位，不漂移。贴图 key 一直是 `spr_npc_otis_miller_c`，`refreshSprite` 没有打乱。
- **自行车**：现实 `obj_bike_c`、暗面 `obj_bike_c_dark`，down/left/right/up 取帧 0/1/2/3，不翻转，车头方向对；显示 32×24，底边和孩子脚底同一 y，车在人后 0.1 层。自行车是 Image，manifest 里的单帧动画 `obj_bike_c_<dir>` 不会被播，不干扰取帧。

**素材问题（已报总控转美术，程序没改素材）**：
1. **左 / 右行画反或没画成侧面**：奥蒂斯第 1 行（left）画成朝右；其余 7 人的第 2 行（right）大多是朝左前方的 3/4 侧身，不是朝右。结果是奥蒂斯往左走时脸朝右、其他人朝右时像朝左看。对比图 `shots/npc/lr_check.png`（每人两张：左 = 第 1 行，右 = 第 2 行）。
2. **奥蒂斯偏矮**（美术已知，身高约 146 px）：在 24×44 里比其他大人矮一截，和孩子差不多高。
3. **骑车没有骑车姿势**：孩子还是站立帧，车在身后，左右朝向看起来像"推着车站在旁边"，上下朝向车几乎全被身体挡住。需要孩子的 `ride_<dir>` 帧（程序已接好 `<key>_ride_<dir>` 动画名）。
4. 暗面自行车和现实版差别很小（仍偏红），可以再压暗一点，可选。

### 2026-12-03 云端程序会话：HANDOVER 0.9 程序遗留 + 小问题排查
`tsc`、build 通过，**97 项**测试全过（新增 1 项：`main.ts` 只在 `debugAllowed()` 时加载测试工具）。GDD #59（特写、过场插图）按总控更正**暂缓，没做**。黑色轿车等美术补画后再核对。

**改动**
| 项 | 做法 | 位置 |
|---|---|---|
| `?testkit` 只在开发模式或 `?debug` 时加载 | `main.ts` 改用 `debugAllowed()`（和 F1 调试面板同一规则）。正式构建实测：`?testkit` → 不加载，`?debug` → 加载，无参数 → 不加载。测试工具仍是单独的懒加载分包，只是不再执行，**Cloudflare Pages 的构建命令和输出不受影响**。以后的测试脚本网址用 `?debug` | `src/main.ts`、`src/tests/feedback1.test.ts` |
| 跳段 / 新游戏时清掉上一段的定时回调和提示 | `resetState` 里 `time.clearPendingEvents()` + `time.removeAllEvents()`（Phaser 3.90 的 `removeAllEvents` 不含本帧刚排上的事件，所以两个都要调），再 `hud.clearTransient()` 清 toast 和字幕。实测：跳段前排的 0.8 s 回调不再触发、旧 toast / 字幕清空；新段自己的定时回调正常；4.4 追逐起跑后 0.1 s 跳段不再把叠影带进新图；新游戏、6.3 全程到"第一章完"、4.4 低配都回归通过 | `src/scenes/GameScene.ts`、`src/ui/hud.ts` |

**`?lowres` 回归（1280×720，另跑了高清对照，均无报错）**
- 4.1 打铃绕后门：菲利克斯走到体育馆东侧，R 瞄准，准星锁定铃（低配下准星、弹道线、提示条位置对）→ 奥蒂斯去铃边调查 → 西奥从侧门进体育馆 → 走廊 `cp_school_hall`，`flag_entered_school`，被抓 0 次。
- 4.1 说服路线：带相机和灰斑照片和奥蒂斯对话，`flag_otis_let_in`，他让到门边。
- 6.1 挂玻璃纸：西奥用吊钩 → 对白"给我……"被拒；切琼再用 → 红光门 `open`、琼 `guard`、电量 100、检查点 `cp_forest_cabin`；红光光圈、电台字幕、"E 穿过"位置对。

**排查清单（给总控，涉及设计的没改）**
1. **跟随的队友各自显示一辆车**：符合 `docs/mechanics/controls.md` §自行车规则"全队同时骑车（跟随队员也显示骑车精灵）"，不改。
2. **骑车时孩子是站立帧**：程序已接好 `<key>_ride_<dir>`，等美术出骑车帧。
3. **跳段后旧 toast / 旧 delayedCall**：已修（见上）。
4. **挂玻璃纸后背包里仍有 1 张红色玻璃纸**（`makeCabinGate` 没移除物品）。设计文档没写要不要消耗；如果应消耗，在 `makeCabinGate` 里 `removeItem` 一行即可。**待裁决**。
5. 体育馆的铃 `noise_school_gym_bell` 还是灰色占位方块（美术，可选）。

### 2026-12-03 云端程序会话（接手 0.12）：① 合并 `claude/story-closeups`
从 `0e94930` 继续，合并 `origin/claude/story-closeups`（d72b228），无冲突。`tsc`、build 通过，106 项测试全过。
浏览器（生产构建 + `?debug`）抽查：
- 特写文字卡：后屋线索板、街机《火箭邮差》、照相馆橱窗相框都弹出"标题 + 说明"的纸质卡（没图），按 E 关闭后接原来的调查对白。格雷家传单在门后，testkit 走不到，没测。
- 序章 cg：`dlg_ch1_prologue_enlarger` 第 1 句挂 `cg_prologue_enlarger`，`"cg": null` 那句收起；`dlg_ch1_prologue_trays` 依次 `print_back → print_figure → 收起 → print_closer`，对白结束 cg 层移除。L 键回看正常。
- `public/assets/closeups/` 目录还不存在。预览服务器（和 Cloudflare Pages 一样）对缺失文件回退成 index.html，`<img>` 触发 error 后自动隐藏，所以只显示文字卡，控制台没有报错。
- 注意：`drv` 测试网址现在要用 `?debug`（`?testkit` 单独不再加载测试工具）。

### 2026-12-03 云端程序会话：② 暗面留人 bug（用户报告）
**复现**（生产构建 + `?debug`，4.3 暗面学校）：全队在暗面，按 G 让菲利克斯待命，把他留在离红光点十几格的地方；西奥带琼穿回现实后，站在现实红光点旁按 3 切菲利克斯 → "太远了，对讲机里只有杂音"。之后剧情把暗房红光关掉（4.4 逃回后 `gate_school_darkroom` 设为 `closed`）→ 菲利克斯在这张图里永远回不来，只有离开地图时 `loadMap` 才把全队重置到当前层。

**原因**
1. "跟随"状态的人其实不会被留下：`updateFollowers` 发现跟随者和当前角色不在同一层，就直接把他传到当前角色这一层。6 格限制只影响穿越那一刻的画面。
2. 被留下的是**不跟随**的人：G 待命、标记地面下令后到位待命、跨层切换后上一个角色自动变成待命。
3. 跨层切换要求**两人都在同一个红光点 8 格内**（`nearSameGate`），留在远处的人切不过去，只能当前角色自己穿回暗面去接。
4. 如果这时红光点被剧情关掉或灯坏了，就再也穿不过去，人一直卡到离开地图。

**修复**（`src/game/party_rules.ts` 纯函数 + `GameScene`）
- (a) `crossGoers`：穿红光点时，当前角色加上同一层所有"跟随"状态的人一起过，**不再限 6 格**。跟随者被自动藏起来的，也一起出来穿过。"待命""守门"、自己主动躲着的人留下。
- (b) `recallStranded`（每帧检查）：地图上已经没有 `open` 的红光点时，把还在另一层的队员收回当前角色身边，改成跟随，并提示"X 跟上来了。"。离开地图原本就会重置全队的层，没改。
- (c) `canSwitchAcross`：跨层切换时，当前角色**或**目标任一方在某个 `open` 红光点 8 格内即可。原来要求两人都在同一个红光点附近，现在站在红光点旁就能切过去，让被留下的人自己走回来。提示文字改成"离红光点太远了，对讲机里只有杂音"。
- 新增 `leaveHide`：悄悄让一个人离开藏身处（不发声、不连带别人），穿越和收回时用。

**设计规则变更，请机制会话改 `systems.md`**
- §1.1"谁会一起过"：原文"当前角色 + 所有跟随状态、距离 ≤ 6 格的队员"，改为"当前角色 + 同一层所有跟随状态的队员（含跟随时被自动藏起来的）"。`tuning.gate.follow_radius_tiles` 已不再使用。
- §1.3 跨层切换：原文"两人都在同一红光点 8 格内"，改为"当前角色或目标任一方在可用红光点 8 格内"。
- 新增：地图上没有可用红光点时，另一层的队员自动回到当前角色身边。

**验证**：单测 `src/tests/party_rules.test.ts` 5 项，共 111 项通过。浏览器修复后复测：
- A：6 格外的跟随者一起穿回现实。
- B：待命的菲利克斯留在暗面 12 格外（`[14,16]`），西奥在现实红光点旁能切过去；菲利克斯自己走回红光点，带着跟随者穿回现实。
- C：留人后剧情关掉暗房红光，菲利克斯立刻回到西奥身边并改成跟随。
- D：留人后离开学校去主街，全队在现实层，状态是跟随。

已有行为（没改，记下）：切到另一层的人时，原来那一层的跟随者会被直接传到新角色那一层（`updateFollowers` 的跨层传送）。

### 2026-12-03 云端程序会话：③ 谜题 P2 / P3 / P5 逻辑（GDD #60，`puzzles_ch1.md` §7.2）
关卡物件（`claude/level-puzzles`）还没推上来，这一轮**只实现逻辑和数据**；浏览器验证用页面里临时加的物件（按 §7.1 的坐标，不入库）。`tsc`、build 通过，**123 项**测试全过（新增 `src/tests/puzzles.test.ts` 12 项）。

| §7.2 # | 做法 | 位置 |
|---|---|---|
| 1 局部暗房 | 当前角色在带 `dark_room_circuit` 的触发区里、这条电路上没有灯亮着 → 现实层遮罩至少 0.85。`color: red` 的灯光圈加进暗红层 | `GameScene` 光照部分、`puzzles.roomDarkAlpha` |
| 2 灯 `requires_item` / 拉绳 | 只对带 `requires_item` 或 `pull_cord` 的灯显示"拉灯绳"，**其余灯行为不变**（避免把 4.3 放映机灯等变成可开关）。没装道具 → 说 `requires_item_text`；背包里有 → 自动装上，设 `flag_<灯id>_fitted`（安全灯另设 `flag_garage_safelight_wrapped`），**不消耗**。现在没有通用的"对物件使用道具"操作，所以按"有道具就自动装" | `GameScene.interactNow`、`puzzles.lampPull` |
| 2b 红玻璃纸消耗 | P2 不消耗；6.1 `makeCabinGate` 已移除（本地 0.11 做了），没改 | — |
| 3 车库判定 | `director.garageInteract` 按判定表处理：放大机白灯开 → 毁（可无限重来）、关 → 给 `item_exposed_paper`；显影盘白灯开 → 太亮（毁纸）、没红光 → 太黑（纸留着）、只有红光 → 3 句显影演出（画面泛红）→ `flag_contact_sheet_developed` + `clue_ezra_contact_sheet` + 主目标 `obj_find_fourth_spot`。第一次进 `trg_gray_garage`（需 `flag_met_ruth`）：琼的台词 + 附属目标 `obj_garage_darkroom`。**真正离开**格雷家时顶灯关着就恢复成开 | `director.ts`、`puzzles.garageEnlarger/garageTray` |
| 4 拍照点 `highlight_flag` | 高亮看 `highlight_flag`，有效性仍只看 `requires_flag` | `GameScene` 叠加层、`puzzles.photoHighlighted` |
| 5 回声点 `requires_tune` + `set_flags` | 只在被调频标亮（`markedUntil > now`）时触发；触发时设 `set_flags` | `GameScene.updateEchoSpots`、`puzzles.echoArmed` |
| 6 推论与 flag | `deduce_fourth_gray_spot` 走现有推论；`flag_knows_soda_spot` 设上时自动完成 `obj_find_fourth_spot`（complete_when）、加附属目标 `obj_photo_soda`。第 5 段漏拍保护缺汽水招牌那张时也设这个 flag | `director.onFlag`、`photosTalk` |
| 7 附属目标 | `ObjectiveDef.optional`。指路和任务栏主行：主目标优先，附属目标排后（`mainFirst`）；附属目标在任务栏显示为灰色"◇"小字；当前在指路的若是附属目标，主行前加"（可选）"。求提示：主目标提示已给到最后一级、或没有主目标时，才轮到附属目标（`pickHintObjective`） | `guide_runtime.ts`、`hud.ts`、`style.css`、`GameScene.currentHintObjective` |
| 8 开关可坏可修 | `switch` 的 `state: broken` → "修理（按住）"（只有能修的人），修好后 `state: ok`、`on` 按 `repaired_state`（默认关），提示"修好了电闸" | `GameScene` |
| 9 `auto_off_s` | `flipSwitch` 记下 `off_at = playTime + N`（`off_at` 加进存档键）；每帧到期自动关回整条电路，播 `on_auto_off_radio`。计时中再"开灯"重新计满 | `GameScene.flipSwitch/updateAutoOff`、`world.ts SAVED_KEYS` |
| 10 对讲机开灯找到坏开关 | 回答"这灯坏了。"；成功时 `onCommandLight` → 电闸合上时设 `flag_floodlight_used`、播 `radio_june_floodlight_on` | `GameScene.commandLight`、`director.onCommandLight` |
| 11 HUD 倒计时 | 门电量条后面加"💡 探照灯 Ns"，最后 5 s 闪"！" | `GameScene.updateGatePower` |
| 12 白洞 | 现有 `safeZones` 已按 `real_to_dark` 灯算白洞，安全区缓存每帧刷新，实测生效 | — |
| 其他 | 汽水招牌拍照提示改成 `flag_knows_soda_spot` 之后才出现，文字换成剧情定稿；离开格雷家清单拆成"红玻璃纸 / 那张相纸"两项；`obj_visit_gray_house` 在卧室和修相机之间插一步"在车库暗房冲出以斯拉留下的相纸"（+1 条提示）；电闸修好时琼的台词；`makeCabinGate` 时地图里有电闸就加附属目标 `obj_floodlight`，烧对符号后把它收掉 | `director.ts`、`objectives.json` |

**数据**（文字用 `story_handover.md` 定稿；只在各文件末尾追加，没重排格式，免得和剧情分支冲突）：flag 6 个、`clue_ezra_contact_sheet`、`deduce_fourth_gray_spot`、`item_exposed_paper`（图标先借 `icon_item_film_roll`）、目标 `obj_garage_darkroom` / `obj_find_fourth_spot` / `obj_photo_soda` / `obj_floodlight`、对讲机 `radio_ezra_echo_soda` / `radio_june_floodlight_on` / `radio_june_breaker_tripped`。P5 的提示和"灯开了！你们那边亮了吗？"是程序按规格草稿写的，**请剧情过目**。

**临时处理（关卡物件合并后要改）**
- `obj_floodlight` 的 `target` 和第 1 步现在指向 `obj_cabin_hook`（电闸 `switch_forest_cabin_breaker` 还不在地图里，"每个目标的 target 存在"单测会失败）。关卡推上来后改回电闸。
- `obj_find_fourth_spot` 的 `target` 指向后屋线索板（这个目标本身是在线索板上推，按 C 随时能开；单测要求每个目标都有 target）。如果觉得箭头指向后屋会误导，可以给它加 `steps` 或允许没有 target。

**浏览器验证**（生产构建 + `?debug`，物件临时加在页面里）
- **P2**（格雷家，开门后走进车库）：琼的进门台词 + 附属目标灰字；白灯开着调查放大机 → "全黑了……再放一张"；没红纸拉安全灯 → "灯泡是白的"；拿红纸 → 拉安全灯自动包上（红纸还在背包）→ 再拉亮红光；关门口开关 → 车库变暗、红光圈；取相纸 → 显影盘 → 3 句演出、线索、"第四个"目标。离开清单先拦一次，第二次放行时顶灯恢复成开、红纸仍在。
- **P3**：路线 B（主街）没调频直接走过回声点 → 不触发；琼调频后走过 → 回声、`flag_knows_soda_spot`、加 `obj_photo_soda`。路线 A：线索板连"灰斑照片 + 以斯拉的最后一张" → 推论成立、`obj_find_fourth_spot` 自动完成、加 `obj_photo_soda`。
- **P5**（seg6d，红光门已开、琼守门）：西奥调查电闸 → "坏了"（不会修）；切琼按住 E 修好；西奥穿门到墙下 (33,6)，V 菜单里"叫琼：开灯"可用、"叫琼：回来"仍置灰（#40）；灯亮 → (33,6) 是安全区，HUD"💡 探照灯 19s"；站 15 s 没被抓；20 s 跳闸 → 灯灭、播"灯跳了！"、安全区消失。
- 已知：局部暗房遮罩是全屏的（站在车库门口时，旁边厨房也一起变暗），按规格"套 0.85 遮罩"实现。

**还没做**：等关卡 `claude/level-puzzles` 推上来后合并联调（改回 `obj_floodlight` 的 target、用真实物件再跑三个谜题）；美术状态图（安全灯、探照灯杆）。

### 2026-12-03 云端程序会话收尾（账号用量约 91%，停下）
**做到哪**：① 合并 story-closeups、② 暗面留人 bug、③ 谜题 P2/P3/P5 逻辑都已提交推送（最新 `7aa9827`），123 项测试通过。

**没做完 / 下一轮先做**
1. **P5 文字按总控转来的云端剧情草稿替换**（还没改，现在数据里是程序按规格草稿写的）：
   - `radio_june_floodlight_on` → "好，开了。旧闸撑不了多久，二十秒，抓紧。"；`radio_june_breaker_tripped` → "灯跳了！要的话再叫我，我再推一次。"
   - `radio_ezra_echo_soda` 保持 `story_handover.md` 第 100 行版本（"……汽水……底下……你拍……拍下来……"），总控说二选一时用它。
   - `obj_floodlight`：text "修好小屋里的旧电闸"，target `switch_forest_cabin_breaker`，`complete_when flag_breaker_repaired`，三级提示见总控消息（"那根电线通到铁丝网外的探照灯……""修好电闸以后，走到岗亭墙底下……""切到琼，按住 [E] 修电闸 → ……"）。**注意**：这样会去掉现在的 steps 和 `flag_floodlight_used` 完成条件，`director.onCommandLight` 里设 flag 可以保留但不再驱动目标。
   - `seg6_forest.json` 新对白 `dlg_ch1_forest_floodlight_wire`（调查 `inspect_forest_floodlight_wire` 时播）和 `dlg_ch1_breaker_fixed`（修好电闸时播，`set_flags flag_breaker_repaired`）；改了后 `director.onRepaired` 里那句琼的台词换成播这段对白。
   - `symbols.json` 如果还没有 `sym_bear`，按总控消息加。
   - 这些文字来源是云端剧情会话草稿，待剧情过目。
2. **合并 `claude/level-puzzles`**（等总控通知）：`obj_floodlight` 的 target 改回电闸；用真实物件把 P2/P3/P5 再跑一遍（关卡坐标：安全灯 (35,8)、顶灯 (34,12)、开关 (32,12)、`trg_gray_garage` x32–37 y9–16、汽水回声 (27,8)、电闸 (16,16)、探照灯 (33,7)、电线 (19,13)）。
3. **合并美术 `claude/art-ride-closeups`**：骑车贴图是**独立条目** `spr_<name>_c_ride` / `spr_<name>_c_dark_ride`（帧 128×176，4 行 × 2 列，display 32×44，origin [0.5,1]，**人车一体**），动画 `spr_<name>_c_ride_<dir>` / `spr_<name>_c_dark_ride_<dir>`。现在 `member.ts` 预留的是在**原精灵表上**找 `<key>_ride_<dir>`，要改成：骑车时把孩子精灵换成 `<base>_ride`（暗面 `<base>_dark_ride`，即 `spr_<name>_c_dark_ride`），按它的 display 缩放、播 `_ride_<dir>`，并**隐藏 `obj_bike_c`**；下车换回原贴图。另有 9 张特写 / 序章插图在 `public/assets/closeups/`，合并后验证显示。
4. 总控还没回复的确认项：拉灯绳只对 `requires_item` / `pull_cord` 的灯开放；`obj_find_fourth_spot` 指向后屋线索板。

### 2026-12-03 本地程序会话（Opus）：P5 文字、骑车和特写的浏览器验证
**环境**：本地在独立 worktree `.claude/worktrees/code-local` 上接手 `claude/code-v3-background-57c440`（主目录在 main，原 `code-v3-background-57c440` worktree 被美术会话检出成 `claude/art-ride-closeups`，没动）。注意：`preview_start` 读的是主目录的 `.claude/launch.json`，跑的是 **main 的代码**；这次是在 worktree 里后台起 `npx vite --port 5183`，再用 `preview_start {url}` 打开。

**1. P5 文字**（来源：云端剧情草稿 / 总控消息，**待剧情过目**）
- `obj_floodlight`：text"修好小屋里的旧电闸"，target `switch_forest_cabin_breaker`，`complete_when flag_breaker_repaired`，去掉 steps；三条提示按 puzzles_ch1 §5 P5 提示链，键名写 `[E]` / `[V]`。条目里加了 `_note`。
- `radio_june_floodlight_on`"好，开了。旧闸撑不了多久，二十秒，抓紧。"；`radio_june_breaker_tripped`"灯跳了！要的话再叫我，我再推一次。"。`radio_ezra_echo_soda` 没改。`sym_bear` 没加（P1 暂缓）。
- `seg6_forest.json` 末尾加 `dlg_ch1_forest_floodlight_wire`（旁白，§7.4 文字）和 `dlg_ch1_breaker_fixed`（琼，`set_flags flag_breaker_repaired`）。
- `director.onRepaired`：电闸修好 → 先设 `flag_breaker_repaired`（对白缺失时目标照样完成）再播 `dlg_ch1_breaker_fixed`。`makeCabinGate` 加 `obj_floodlight` 的条件改为"电闸还没修"。`onCommandLight` 仍设 `flag_floodlight_used` + 播对讲机，但不再驱动目标；烧对符号时仍会收掉 `obj_floodlight`（如果还在）。
- `director.onInteract`：`inspect_forest_floodlight_wire` 没写 `dialogue` 时补上 `dlg_ch1_forest_floodlight_wire`，第一次播对白、之后显示物件的 `text`。
- 电闸物件还不在地图里：`src/data/index.ts` 加 `AWAITING_LEVEL_OBJECTS`（现在只有 `map_forest_edge:switch_forest_cabin_breaker`），数据校验和 `feedback1.test.ts` 的"目标物件存在"检查暂时跳过它。**合并关卡后删掉这一项**。
- 运行时验证（seg6d，直接调 director）：`onRepaired` → 播琼的对白、设 flag、`obj_floodlight` 完成；电线调查拿到对白。

**2. 浏览器验证**（dev + `?debug`）
- 骑车（seg2 主街）：B 上车 → 西奥、琼、菲利克斯都换成 `spr_<name>_c_ride`，display 32×44，`obj_bike_c` 隐藏；四个方向播 `_ride_right/down/left/up`（帧 4/0/2/6），停车时停在第一帧不蹬；跟随队友也骑、也会停；再按 B 下车换回走路贴图。暗面：游戏里暗面不能骑车，直接调 `syncSprite(dark)` 验证换成 `spr_theo_c_dark_ride` + `_dark_ride_<dir>`，5 个孩子的暗面 / 现实骑车贴图和四向动画都在。
- 已知（没改）：顶着墙时 `moving` 仍为真，会原地蹬车；和走路动画顶墙时一样。
- 特写：9 张图（序章 cg 4 张 1536×864、特写 5 张 1536×1024）都能加载；格雷家 `inspect_ezra_desk` 显示"主持人笔记"带图；没图的 `inspect_ezra_drawer` 只显示文字卡。
- 序章 cg：`dlg_ch1_prologue_enlarger` 显示 `cg_prologue_enlarger`；`dlg_ch1_prologue_trays` 依次 print_back → print_figure → 收起 → print_closer → 收起。cg 淡入的一瞬间能看到下面的世界，正常。

**3. 裁决**：拉灯绳只对 `requires_item` / `pull_cord` 的灯（`GameScene` 1045、1142 行）、`obj_find_fourth_spot` 指向后屋线索板，代码里本来就是这样，没改。

**4. 等 `claude/level-puzzles` 推上来后要做**
1. 合并关卡分支，删掉 `AWAITING_LEVEL_OBJECTS` 里的电闸项，跑三项检查。
2. 确认关卡的 `inspect_forest_floodlight_wire` 有没有自带 `dialogue`/`text`（没有 text 时第二次调查什么也不显示，可以补一句）。
3. 用真实物件跑 P2（车库）、P3（汽水回声 / 线索板推论）、P5（电闸修好 → 对白 → 目标完成 → 墙下叫琼开灯 → 20 s 跳闸），坐标见上一节。

### 2026-12-03 本地程序会话第二轮：合并美术状态图、开机加载体积
**合并**：`origin/claude/art-ride-closeups`（146f86b、e2b5640）合进本分支，无冲突。

**OWN_STATE**（`src/game/world.ts`）
- 加 `obj_switch_on/off → on/off`、`obj_noise_target → idle`。`ownStateTex` 先试特殊状态再退回：`switch` 的 `state: broken` 用 `st_<id>_broken`，噪音目标被石子打中后 `WObj.ring = NOISE_RING_S`（1 s）期间用 `st_<id>_ring`，`world.update` 计时到了切回 idle。
- 体育馆铃是壁挂铃，物件格 (43,28) 在墙脚的草地上，图原样贴会浮在草上：噪音目标的状态图改成底边对齐**格子上沿**（往上挪一格，挂在墙上）。命中判定仍按物件格。

**开机加载**：`queueManifest` 跳过 `closeups/` 下的文件（`isDomOnlyAsset`）。特写、cg、线索卡 / 相片配图（`card_*`、`photo_*` 新图都在 `closeups/`）只在 DOM 里用 `<img>` 按需加载，Phaser 从不用这些纹理（查过 `closeupImg` 是唯一入口）。新测试 `src/tests/assets_load.test.ts`。
- manifest 里开机加载的总量：main 81.7 MB → 上一提交 99.8 MB（含 16.3 MB 特写）→ 合并后不跳过会是 117.0 MB（特写 33.4 MB）→ **现在约 83.6 MB**。新状态图 + 门板只多约 0.24 MB（states 0.18 → 0.42 MB）。大头还是背景 75 MB，以后可以考虑按地图分批加载 / 手机版小背景。
- BootScene 显示的"manifest（250/250）"计数仍按全部条目算，没改。

**浏览器验证**（dev + `?debug`）：学校 7 扇门全部换上专属门板（4 扇两层的、火灾门、2 扇暗面单向门），开门后门洞变暗；铃 idle / ring 切换、挂在体育馆墙上；车库（临时物件，按关卡坐标）顶灯 on/off、开关 on/off、安全灯 off → 红色 on 带光晕；电闸 broken → 修好 on；探照灯杆 on。数据里引用的 43 个特写 / 线索卡 / cg 图名都有文件。
- 安全灯 `_on` 在 manifest 写了 origin（以格子中心铺开），`_off` 没写（底边对齐格子下沿），两种状态有半格上下差，不明显，没改。
- 谜题状态图的物件还要等 `claude/level-puzzles` 合进来才在地图里。

### 2026-12-03 云端程序会话：合并 `claude/level-puzzles`，P2 / P3 / P5 用真物件联调
从 `dfa4af5` 接手，合并 `origin/claude/level-puzzles`（2e39075）。冲突只在 `forest_edge.mjs`（铁丝网和黑色轿车两条调查文字：保留本分支的长版本；新增的电闸、探照灯、电线物件用关卡的）和三张生成的地图 JSON；重跑 `node src/tools/levels/build_ch1.mjs`，8 张图和"谜题自检 P2/P3/P5"全部 OK（电闸↔守门 35.8 px，白洞↔环线 112 px）。`AWAITING_LEVEL_OBJECTS` 清空，`obj_floodlight` 的 target 已经是电闸（本地上一轮改的）。`tsc`、build 通过，**124 项**测试全过，`validateData` 0 警告。

**修的 bug**
- **车库开关第一次拉反了**：地图里的开关没写 `on`，运行时当成"关"，第一次拉会把电路设成开，顶灯一直关不掉。改成：地图载入时，开关没写 `on` 就按这条电路上的灯推断默认值（`world.ts` 构造函数）；`GameScene.switchOn` 同样兜底，拉开关、对讲机叫灯、离开格雷家恢复顶灯都用它。开关状态图也随之显示正确。

**浏览器联调**（生产构建 + `?debug`，全部用地图里的真物件）
- **P2**（格雷家，开门后进车库）：琼进门台词 + 附属目标；白灯开着取相纸 → 全黑可重来；没红纸拉安全灯 → 反馈；拿红纸 → 自动包上（不消耗）→ 拉亮红光；关门口开关 → 顶灯灭、车库变暗；取相纸 → 显影盘 → 演出、线索、"第四个"目标；离开清单先拦一次，第二次放行时顶灯恢复、红纸还在。
- **P3**（主街 `echo_main_street_soda`）：没调频走过不触发；琼调频后走过 → 回声、`flag_knows_soda_spot`、`obj_photo_soda`。线索板推论路线同样成立。
- **P5**（seg6d）：西奥修不了电闸；琼按住修好；西奥穿门到墙下 (33,7)，"叫琼：开灯"可用、"回来"置灰；灯亮 → 白洞、HUD"💡 探照灯 19s"；站 15 s 没被抓；20 s 跳闸，播"灯跳了！要的话再叫我，我再推一次。"。注意：`jump('seg6d')` 不经过 `makeCabinGate`，所以附属目标 `obj_floodlight` 不会出现（正常流程会加）。
- **状态图**：车库顶灯（开 / 关）、门口开关、红色安全灯（关 → 红色开带光晕）、电闸（坏 → 修好）、探照灯杆在物件位置上显示正确。暗面里探照灯杆也画出来了（现实物件 `real_to_dark`），和白洞对得上。
- **松林树碰撞**：暗面从红光门 (18,15) 到墙下 (33,6) 26 步可达，东侧 (30,14) → 墙下 11 步；叠影环线 `path_forest_dark_loop` 4 个点、沿线采样 0 个墙格；实际巡逻 30 s 走完整一圈（四个角各停约 2 s），没卡住。

**测试时发现、没改**：在没有任何按键的情况下直接把当前角色改到暗面（只有测试脚本会这样），怪物音效创建时报 `createGain of null`（音频上下文还没被用户手势启动）。正常游戏必须先按键才能进暗面，不会遇到；如果以后要在开场就进暗面，音效引擎要加判空。

## 本地程序会话 · 第一章收尾（2026-12-03 晚，分支 `claude/code-ch1-final`，从 main 978ad44 开）

### 1. 调查变体（GDD #63 第 2 条）
- 数据 `src/data/inspect_variants.json`（现在是程序占位：`inspect_backroom_arcade`、`inspect_backroom_boxes`，剧情会整份替换），类型和选文字规则在 `src/story/inspect_variants.ts`（`pickInspectText`，纯函数有单测）。
- **次数**：每次走到 `interactNow` 的 inspect 分支就把 `vars.insp_<inspect_id>` 加 1。vars 本来就进存档；被抓回滚时 `restoreCheckpoint` 保留当前 vars，所以次数不会倒退。
- **规则**：prev = 这次之前调查过的次数。prev = 0 → 原文；prev ≥ 1 → `by_char[当前角色]` > `repeat[min(prev-1, 末项)]` > 原文。
- **只替换 text**：带 dialogue 的调查点，对白没看过时照样先播对白（不受变体影响），看过之后显示的 text 才走变体。被 `director.onInteract` 截走的调查点（序章、晾挂底片、电闸电线等）不计数也不换文字。
- **和特写 `once` 的先后**：特写在 `interact()` 里先弹，关掉后才进 `interactNow` 计数、选文字。所以 `once` 的特写只在第 1 次弹，配原文；第 2 次起没有特写，直接显示变体。不带 `once` 的特写每次都弹，关掉后显示这次的变体文字。
- **校验**（`validateData`）：ID 必须是某张地图上 type = inspect 的物件；by_char 的角色 ID 必须在 characters.json；repeat 必须是非空字符串数组。

### 2. 第一章结尾回顾（GDD #63 第 3 条）
- 数据 `src/data/recap.json`（占位 3 张），UI `src/ui/recap.ts`（`RecapModal`、纯函数 `recapSteps` 有单测），样式在 `style.css` 末尾。
- 播放位置：`director.epilogue()` 里 `flag_ch1_complete` → 等 1 s → `await s.playRecap('ch1')` → "第一章 完"字卡。
- 播放顺序：title（无图页）→ 按 `requires_flag` 过滤后的 slides → outro（无图页）。过滤后一张 slide 都不剩就整个不播。
- 每张：淡入 0.9 s，停留 max(3.5 s, 1.5 s + 每字 0.12 s) 后自动下一张。E / 点击：还在淡入就直接显示完，否则下一张；Esc（或 P）跳过全部；右上角"跳过"按钮给触屏用。
- 图走 `closeupImg`（`closeupUrl`），加载失败就隐藏，只剩文字。单测会检查 recap.json 引用的图在 `public/assets/closeups/` 里都有文件（剧情版合进来时如果引用了还没画的图，这条会报出来）。
- testkit：`recap()` 直接播（不等它结束）。

### 3. `code-ch1-polish` 的取舍（4 个提交 166e067 / 4d0d2a4 / 00a2029 / e8b94d2）
| 项 | 处理 |
|---|---|
| #43 穿越不生成 `cp_<gate>_<layer>`；4.4 逃回后设 `cp_school_darkroom_back` | **已移植**（`autoCheckpointOnCross` 删除）。实测小屋穿到暗面后检查点是触发区的 `cp_dark_forest_entry` |
| #44 弹弓闪烁 14 s、进入瞄准自动锁定 ±45° 最近目标、石子线段命中 | **已移植**（只改弹弓那一项 `faulty_lamp_flicker`）。实测 6.3 坏路灯能锁定，背对时不锁 |
| 穿越过场"底片曝光"（`layer_fx.ts`、`layer_curve.ts` + 单测） | **已移植**，原样搬过来，Canvas 渲染时仍退回淡入淡出。新画风下截图看过两个方向。颗粒按画布像素（1920 宽）算，比原来细 |
| 跳段清理：`clearTransient` + 导演 `epoch` | main 的 `resetState` 已清定时器和 HUD 提示；**补上**了补间、相机淡入淡出回调、穿越过场、crossing/catching/transitioning、对讲机排队，以及 epoch（旧过场不再往下走、不会错减 busy） |
| 贴北墙时手电遮挡判错（`beamAt` 起点） | **已移植**（16 换成 TILE） |
| 晾挂底片对象精灵（16×32 `tiles_dark_hanging_film` + 遮罩上微光） | **不移植**：旧像素瓦片，叠在新的整图背景上画风不搭；新画风已有特写 `cu_dark_hanging_film` 和线索卡图。要的话应由美术出新画风的状态精灵 |
| 检查点合法 ID 表和表外警告（`CH1_CHECKPOINT_IDS`） | **不移植**：表是 11-29 的，之后检查点有变动，照搬会误报；#43 的核心（不自动生成）已经做了 |
| `flag_faded_<char>` 记在被抓的人身上 | main 已经是 `caughtId`，不用做 |
| `tools/playthrough/`（Playwright 通关脚本） | **不移植**：浏览器内 testkit（`jump/use/advance`）已覆盖，脚本依赖旧流程 |
| package-lock 还原、交接文档 | 不适用 |

### 其他
- 本地 `code-local` 和主检出的 `node_modules` 都被清空过（原因不明），本轮在 `code-local` 里重新 `npm ci`。


### 联调剧情版（合并 `origin/claude/story-ch1-final-0e941e` 7a0538f）
- 两个 json 冲突整份取剧情版。15 条调查变体、回顾 9 张的 inspect ID、角色 ID、flag 全部通过 `validateData`，没有改剧情文字。
- **by_char 的专属台词显示成该角色说的**（对白框带名字和头像）；repeat 和原文仍是旁白。原因：剧情的 by_char 都是第一人称（如琼说"我早说过……"），旁白框显示会分不清是谁。规则在 `inspectVariantSpeaker`。
- 回顾里 `cu_forest_floodlight_wire`、`cu_outskirts_dark_pool` 还没画：单测改成"图要么有文件、要么在 `closeup_art_list.md` 里待画"，缺图时只显示文字（截图确认居中排版正常）。
- 回顾时长（不按键、自动翻页）：flag 全满 11 页约 62 s；三张带 `requires_flag` 的都没触发时 8 页约 44 s。

## 本地程序会话 · 互动第一批（2026-12-04，分支 `claude/code-interactions`，从 main e9a9797 开）

### 第 1 块：特写图加载（GDD #64 第 4 条）
- **格式**：`public/assets/closeups/` 每张 PNG 旁边多一张同名 WebP（质量 82、尺寸不变）。64 张 PNG 共 52.4 MB → WebP 7.3 MB（单张约 70–110 KB）。PNG 留作后备：`.webp` 加载失败自动退回 `.png`，再失败按"图还没画"处理。
- **转换**：`python src/tools/closeups_webp.py`（PIL，只转新的或比 PNG 新的；`--force` 全部重转）。**美术用 `cu.py fit` 出新图后要跑一次**，单测 `closeup_webp.test.ts` 会检查每张 PNG 都有 WebP、manifest 里特写条目都指向 `.webp`（`cu.py` 现在写的是 `.png`，美术改脚本或出图后手动改一下）。
- **预取**：`loadMap` 后 0.8 s，把这张图上所有物件对应的特写图按顺序逐张后台加载（`prefetchCloseups`，`new Image()`，结果缓存）。开机加载量不变（特写仍不进 Phaser 队列）。
- **弹出**：`CloseupModal` 先只显示暗底；图在 300 ms 内到了 → 整张卡（图 + 字）一起淡入；超时 → 先淡入文字卡，图位按比例空着（cu_/cg_ 3:2，card_/photo_ 1:1），图到了原地淡入，卡片不跳；图不存在 → 纯文字卡。

### 第 2 块：调查点分级（GDD #64 第 1 条，方案 §2、§5）
- **数据**：地图 inspect 加 `tier`（key / optional / play / secret），写在 `src/tools/levels/maps/*.mjs`，`npm run maps:ch1` 生成 json（先把 `gray_house.mjs` 餐桌文字同步成 main 上手改过的 json，生成结果只多了 tier 字段）。两个特殊字段：`bang_until`（台球桌：`flag_backroom_open_done` 后"!"熄灭）、`bang_when`（松林电线：只在 `obj_floodlight` 进行时有"!"）。
- **和方案表的出入**：`obj_sheriff_folder`（#26）表里是 O，但 `obj_find_out` 第 2 步指向它（"用西奥标记警长的文件夹"），按规则 1 升为 K。所以实际是 **K17 / O21 / G2 / H2**。"看过"也包括被标记过（`ev_marked_<id>`），标记后"!"熄灭。#14、#24 按表写的 O，等机制核对。
- **规则**（`src/game/inspect_hint.ts`，纯函数有单测）：引导档只有 K 画"!"，看过（`vars.insp_<id>` ≥ 1、`done` 或被标记）熄灭，是当前目标时仍亮；全部档全画；极简档都不画。调查次数现在在导演接管之前就记（序章、晾挂底片这类导演处理的点也算看过）。
- **光点**：引导档的 O、G，48 px 内在物件上方画一个很淡的白点（最高 0.5 透明度，1 Hz 呼吸）；成为互动候选时换成原来的黄箭头。
- **互动键**：键盘提示 K "调查" / O "看看" / G "玩一会儿" / H "查看"。触屏互动键面前有对象时亮起（`.lit`，文字"🔍 互动"），新进入 O/G 光点范围时脉动一次。
- **设置**：暂停菜单"互动提示：引导 / 全部 / 极简"，存 `localStorage` 的 `mistpine_hints`。没有这个键时：有任何 `mistpine_` 键的算老玩家，默认"全部"，否则"引导"；决定后写回。
- **首次提示**：第一次有 K 级"!"出现在画面里时 toast 一次（`vars.tip_bang_seen`）。
- **自言自语**：`src/data/barks.json`（占位 2 条），第一次走到 32 px 内、同一角色 20 s 冷却、`char` 限定角色；头顶气泡 2.8 s，不暂停、不进对话记录，存 `vars.bark_<id>`。
- **校验**：第一章每个 inspect 必须有合法 tier；目标和步骤指向的 inspect 必须是 K；bang_until 的 flag、bang_when 的目标、barks 的 ID / 角色要存在。
- **极简档验证**：没有现成的整章通关脚本（以前的 Playwright 脚本没进 main）。极简档只影响"!"和光点的显示，不影响交互判定；逐段跳到 seg1–seg6o 检查，"!"数为 0，目标箭头都在。

### 第 3 块：D5 长按 / 翻页 / 开合、D6 掷骰、D7 敲暗号（含 E13）
- 纯逻辑在 `src/game/minigames.ts`（有单测），场景接线在 `GameScene`（`updateKnock`、`openDiceMenu` / `rollD20`、`hold.kind = 'inspect'`）。
- **D5**：inspect 加 `action`（地图 .mjs 里写）：`hold` 按住 1 s（复用修理的按住计时和进度环，松手保留进度），按满后物件 `state = 'wiped'`，再走正常调查（特写 / 文字 / 变体）；提示"擦一擦（按住）"。`flip` 每次调查 `state = p1…pN`（`pages`，默认 3），提示"翻翻看"。`open` 开合切换 `open` / `closed`。物件有 `st_<id>_<state>` 图就一直显示这张图（美术出图后自动生效），没有就照旧。现在挂了：现实层黑板、暗房水槽（hold），照相馆样片墙（flip, 3 页）。
- **D6**：台球桌 `dice: 'flag_backroom_open_done'`。开场对白之后调查，台词说完弹"掷一下 d20 / 算了"；d20 滚 0.7 s 停在点数上。单次 20 / 1、连续三次 20 / 1 各播一段对白：`dlg_extra_dice_nat20`、`_nat1`、`_triple20`、`_triple1`。存 `vars.dice_n20` / `dice_n1`（连续计数）、`dice_rolls`、`dice_nat20`。
- **D7**：后屋后门 22 px 内按 E 先记下时刻；0.45 s 内没有第二下就当普通的按（照常开门 / 查看，所以单按有 0.45 s 延迟，只限这扇门）。1.5 s 内三下 → `dlg_extra_knock_early`（`flag_ch1_escape_done` 之后是 `_late`），`vars.egg_knock` 计数。两下、停 0.5–1.4 s、再两下（E13）→ `dlg_extra_knock_22` + 道具 `item_arcade_token`（只给一次，`vars.egg_knock22`；之后再敲 toast"门后没有动静"）。
- **对白占位**在 `src/data/placeholder/dialogue_extras.json`，剧情在 `src/data/dialogue/ch1/seg_extras.json` 写同 ID 就会覆盖。`item_arcade_token` 的描述也是占位，图标暂用胶卷图标。

### 第 4 块：D1 街机《火箭回收》（含 E1–E4、E8）
- 逻辑 `src/game/arcade.ts`（单测：计分、连击、结束条件、榜单、秘籍、纪念章），弹窗 `src/ui/arcade.ts`（72×96 粗像素 canvas 放大显示，文字用 DOM，机箱和屏幕框现在是 CSS 占位）。参数在 `ARC`（暂时写在代码里，需要时挪到 tuning.json）。
- 进入：地图 `game: 'arcade'`。第一次调查先弹原来的特写卡（`once`，当"开机画面"），关掉进游戏；之后直接进游戏。`inspect_variants` 里街机的 repeat / by_char 台词现在不会出现了（G 级直接进小游戏），**要剧情决定改成别处用或删掉**。
- 玩法：三条道，←/→（A/D、手柄方向）换道，触屏点屏幕左半 / 右半；零件 +10 × 连击倍数（每 5 连 +1，最高 ×4），漏接断连击；陨石掉命，3 条命；60 s 或命没了结束，越来越快。**数值没有按"熟练 1500、2400 要高连击"实测调过**，用户试玩后再调。
- 榜单（E2）：第 1 名 `▓▓▓` 2400（以斯拉），2–9 名 `F.R` 2200→800，第 10 名永远 `ZZZ 睡着了`；玩家进前 9 时输入三个字母（默认 AAA，↑↓ 换字母、←→ 换位、E 确定）。存 `vars.arcade_board`（JSON）、`arcade_best`、`arcade_plays`。
- 秘籍（E1）：缩写输入 `EZR` → 之后火箭变成纸飞机（`vars.egg_ezr`），关街机后播 `dlg_extra_arcade_ezr`。没有任何实用效果。
- 榜首彩蛋：一局超过 2400 → 结算写"涂改液底下好像露出了一行字"，关街机后播 `dlg_extra_arcade_top`（`vars.egg_arcade_top`），榜上以斯拉那行加 ✎。G3"第四面墙一句话可关"：现在这句只在这一处，由剧情写在这段对白里；要做开关再说。
- 最快纪录（E4）：通关条件 = 一局接满 20 个零件，记用时；默认"00:41 ─ 匿名"，破纪录且进榜时换成玩家缩写（`arcade_fastest` / `arcade_fastest_name`）。
- 纪念章（E3）：吃灰奖（连续三局零分）、满载奖（接满 20）、空手奖（一个没接），结算页显示，存 `vars.arcade_badge_dust/full/empty`。小章图等美术。
- 音效：借用现有 UI 音（接到 `ui_move`、撞到 `d20_fail`、开始 `ui_confirm`、结束 `ui_cancel`、纪念章 / 彩蛋 `d20_success`）。
- **E8**：菲利克斯当前操作、躲满 20 s → 头顶气泡两句（`barks.json` 的 `egg_hide_felix`，`then` 是 2 s 后的第二句），只一次（`vars.egg_hide_felix`）。E5–E7 是纯台词（变体 / 自言自语 / 对话），等剧情写；E6 是"靠近奥蒂斯巡逻线"的自言自语，现有自言自语只挂调查点，要做的话关卡得在那里放一个 H/O 点。

### 第 5 块：D2 电话亭拨号、D8 来电（含 E11）、特写文字层 `overlay`
- 逻辑 `src/game/phone.ts`（单测：自动拨出、once、未知号码轮换），拨号盘 `src/ui/dial.ts`（4×3 键 ≥ 48 px、退格、挂断；键盘数字键由弹窗自己监听 keydown，不改全局键位；按键 DTMF 双音、拨完回铃音，用自己的 AudioContext 合成）。
- 进入：地图 `game: 'phone'`。第一次先弹原来的特写卡，之后直接拨号盘。7 位或 911 输完自动拨出，响 1.6 s 后关掉拨号盘，用对讲机字幕条播录音（说话人 `speaker_phone` ="（电话里）"，名字在占位对白文件的 speakers 里，剧情可以在 seg_extras.json 改）。
- **`src/data/phone_numbers.json` 格式**（占位，剧情整份替换）：键是号码（只写数字），值 `{ radio, set_flags?, once?, egg? }`；`_fallback`：未登记号码轮流用的几条 radio；`_incoming`：D8 来电 `{ requires_flag, radio }`。once 的号码第二次起当占线（fallback 里带 busy 的那条）。存 `vars.dial_<号码>`（次数）、`dial_fb`（轮到第几条）、`egg_<egg>`。录音占位在 `src/data/placeholder/radio.json` 的 `radio_phone_*`，剧情写进 `radio.json` 同 ID 即覆盖。
- **D8**：`_incoming.requires_flag` 满足（占位用 `flag_has_camera`，剧情定）且还没接过 → 主街电话亭 `state = 'ringing'`：引导 / 全部档都画"!"（极简不画），每 2.5 s 响一次铃（200 px 内），物件左右抖。接起来播 `_incoming.radio`，记 `vars.phone_incoming_done`，不可重播，之后恢复拨号盘。有 `st_inspect_main_street_phone_booth_ringing` 图就显示它。
- **特写文字层 `overlay`**（给剧情和美术）：`closeups.json` 的条目可加
  `"overlay": { "box": [左, 上, 宽], "lines": ["…", "…"], "strike": [0, 2], "font": "hand" | "print", "size": 5, "rotate": -2, "color": "#1d2a6a" }`
  坐标是相对图片的比例（0–1），图怎么缩放字都贴在原处；`strike` 是被划掉的行号（从 0 数）；`size` 单位同 UI 字号（× --z），默认 5；字跟图一起淡入。现在 `inspect_gray_phone` 放了一份占位（box 对在图里那张黄便签上）。**美术**：这张便签要重画成空白（现在图里画了看不清的假数字，和叠字打架）；以后凡是要读的号码 / 字都留空白，由 overlay 叠。**剧情**：清单内容和哪行划掉要定。注意 `closeups.json` 的文字说"划掉的有警局、医院、学校、电视台，最后一行没划"，而方案 D2 说 555-0188 是"被划掉的号码"，两边要统一（占位按特写文字：前四行划掉，555-0188 没划）。

### 联调：剧情文字（d0fdc3e）+ 美术素材（29d8c96）
- 冲突按剧情版数据 / 美术版素材解决；格雷家清单的 overlay 改成剧情给的五行（全划掉，最后一行 555-0188），位置对美术新图的空白便签 `text_area`。合并后跑了 WebP 转换，manifest 特写路径改回 `.webp`。
- 对白挂接：`dlg_extra_arcade_boot`（街机第一次开机，在特写之后、进游戏之前）、`_arcade_top` / `_arcade_top_alt`（暂停菜单新开关"制作者彩蛋"，存 `localStorage` 的 `mistpine_meta_eggs`，默认开）、`_arcade_badge_dust/full/empty`、`_arcade_cheat_ezr`（街机关掉后依次播）、`_dice_three20` / `_three1`、`_knock_secret`（代币由对白节点 give，程序不再另给）、`_knock_early` / `_late`（按 `flag_ch1_complete` 分）、`_booth_call`。我的占位对白文件已删。
- D8 来电改成剧情的条件（代码常量 `BOOTH_CALL`）：`flag_deduced_tower` 且没有 `flag_forest_arrived` 且没接过（`flag_booth_call_done`，已注册），在主街时响；两帧图 ring_a / ring_b 交替，平时用 idle 图。`flag_called_crossed_out` 也已注册。报时 0100 的 radio 是数组，按拨打次数轮播。
- 自言自语：支持 `follow` / `follow_delay_ms`、`event_` 前缀（校验放行）；`event_hide_20s`（E8）、`event_save_chips`（E7：第 4 段以后回后屋存档时，琼是当前角色才说）、`event_arcade_gus`（开街机时 35% 概率，气泡在古斯头上）。
- 补的号码 overlay（剧情 §3.3 的 1–4 条）：取件单 0142、街机特写 0117、警局告示板 0133、电话亭特写"报时 0100 + 划掉的 …0188"。这几张图上没有留白，用 `paper: true`（字下垫一张小纸条）贴在角落，**位置没逐张对过图，美术 / 总控看一眼**。第 5 条（照相馆相框特写文字加 0100）和第 6 条（哈维对白加 0142）是剧情文件，没动。
- 美术接入：街机机箱按 `screen` 孔洞放 canvas，精灵表画火箭 / 零件 / 陨石 / 爆炸三帧，开机 / 结束画面当屏幕底图，纪念章图标显示在结算页；拨号面板按 `keys` 放 12 个键；触屏互动键亮起时显示放大镜（调查点）或手形图标。这些界面图都加进 `isDomOnlyAsset`，不进开机加载；电话亭三张状态图（约 70 KB）会随开机加载。
- 浏览器只截了街机机箱和拨号盘两张（额度接近 70%，按规矩停手）；没在浏览器里重跑来电、对白挂接、overlay 位置。单测覆盖了对白 ID 存在、来电条件、报时轮播。

## 云端程序会话 · 浏览器实测第一批互动（2026-12-03 23:20 PST，分支 `claude/code-interactions`）
从 b7cb553 接手（HANDOVER 0.17 云端剩余任务第 1 项）。`npm ci`、`npx vitest run`（165 → **173** 项）、`tsc`、`npm run build` 都通过。实测用生产构建 `npx vite preview` + Playwright + `?debug&testkit`，截图只存会话 scratchpad，不入库。

### 修的问题（提交 5f815b3、bdf4f36）
| 问题 | 修法 | 单测 |
|---|---|---|
| **D8 响铃时电话亭没有"!"**：有状态图的调查点（电话亭 idle / ring_a / ring_b）只画图，不画"!" | 另画一个"!"，贴在状态图第一行不透明像素上方（图上方的透明空白不算）；极简档、接完后熄灭 | `inspectMarks` |
| 拨号盘号码显示横压在投币口上 | 对准面板右上角显示窗（像素 437,98,230,110 → `DIAL_DISPLAY`） | 位置在面板内、按键上方、不压投币口 |
| 拨号盘有号码时 Esc 不挂断（全局 cancel 只在空号码时关） | Esc 随时挂断（含回铃中） | `dialKey` |
| 对讲机静音（Ctrl+M）时拨号：录音被排队，提示"对讲机有新消息" | 电话录音不受静音影响，字幕前缀 ☎（对讲机仍是 📻） | `radioDeferred` |
| 特写叠字继承卡片居中，短行（"555-0188"、"…0188"）缩到中间 | `.cu-overlay` 左对齐 | CSS，靠截图核对 |
| 街机结算、榜单文字出屏（`white-space: pre`）、榜单第 1 行压住"最高分榜" | 文字层从标题行下开始、可折行，榜单字号 2.8，纪念章图 12 | 截图核对（桌面、iPhone 13 横屏） |

### 实测结果（都通过）
- **D8 来电**：没 `flag_deduced_tower` 不响；有了就响（ring_a/ring_b 交替、"!"）；走开、切人、存读档后仍在响；接听 8 句对白完整，之后 idle、`flag_booth_call_done`、再按是拨号盘；读接听前的存档会重新响；`flag_forest_arrived` 后停。
- **对白挂接**：脚本核对 `seg_extras.json` 15 段全部有代码引用、说话人都有定义；`phone_numbers.json` 引用的 19 条 `radio_phone_*` 都在 `radio.json`、没有多余；`barks.json` 10 个调查点 ID 都在地图上。游戏里逐条触发：13 个号码 + 4 条未知号码轮换 + 0188 第二次占线 + 报时三条轮播；10 条调查点自言自语（`char` 限定的换别人走近不说；铁丝网那条会被 `forest_fence` 过场挡住，过场结束后照常冒出）；`event_save_chips`、`event_hide_20s`；街机 boot、满载奖、榜首、EZR、空手奖、吃灰奖；掷骰 nat20 / nat1 / 三连 20 / 三连 1；敲门三下、两下两下（代币只给一次，再敲没有对白）。`event_arcade_gus` 是 35% 概率，没专门抽到，代码路径同 showBark。
- **号码叠字**：5 张（格雷家清单、街机、电话亭、警局告示板、照相馆取件单）在桌面、iPhone 13 横屏 / 竖屏下比例一致、都在图内，格雷家清单五行都在便签纸面上。
- **分级**：主街引导档只有 K 画"!"（全部档全画、极简一个不画），O 走近进光点范围；照相馆样片墙 p1→p2→p3→p1；黑板按住 → `wiped` → 文字；D1 街机全流程（含 ↑ 输入 E Z R、榜单、最快纪录换名）。

### 遗留 / 给别的会话
- **美术**：主街背景图里电话亭右后方画了一个半透明的第二个电话亭（背景本身，状态图盖不住，响铃左右晃时更明显）；电话亭是英式红色电话亭，80 年代美国小镇一般是金属壁挂 / 玻璃亭，请美术看一眼。
- 号码叠字在手机横屏上字很小（格雷家清单约 6 px 一行），能看出划线但读不清数字，特写正文已写明内容，是否要点击放大由总控定。
- 拨号盘不支持手柄拨号（键盘、触屏可以）。
- 后门已经打开时敲门暗号照样触发（门后有人回敲），要不要限定"门关着才能敲"由剧情定。
- 街机榜单各行居中，数字列没有严格对齐（等宽字体但行宽不同），不影响阅读。
- 测试脚本注意：`loadMap` 的层要写 `'layer_real'`，写 `'real'` 物件全部不存在。

## 云端程序会话 · 遗留裁决两项（2026-12-03 23:50 PST）
总控转达用户裁决。总控让新开 `claude/code-polish-1`，但本会话只获准推送 `claude/code-interactions`，所以先把它快进到 main（bce8d7e），在这条分支上接着做、推送；要换分支名由总控处理。测试 177 项、tsc、build 通过。

### 1. 特写点击放大（`src/ui/closeup.ts`）
- 特写卡里**点图**或按 **Z**（键盘上没有占用）放大；放大后 **点任意处 / Z / Esc / E** 收回，收回后还停在特写卡上，再按 E / Esc 才关卡、接调查文字，原来的关闭和接对白流程不变。图还没加载到时不放大。点图以外的地方仍是关卡。
- 放大层复制图和叠字，铺满特写区域（不透明底，底部提示"Z / Esc / 点一下 收回"）。
  - **没有叠字**：整张图按比例铺满（`zoomSize`），桌面约 974×649。
  - **有叠字**（5 张号码特写）：对准叠字块放大，叠字块约占可视区 60%，最多 4 倍，图大于可视区时夹住不露边（`zoomFocus`）。叠字字号乘 `--cu-k`（放大倍数）跟着放大。
- 实测（生产构建 + Playwright）：格雷家号码清单放大后，iPhone 13 横屏字号 7.7 px → **28 px**，五行号码和划线都读得清；桌面 60 px。手柄暂不支持放大。
- 单测：`zoomSize`、`zoomFocus`（手机横屏放大 > 2.5 倍、叠字块在可视区内、图不露边；叠字已够大时不缩小）。

### 2. 敲暗号只在门关着时（`canKnock`，`src/game/minigames.ts`）
- 后门开着时，按互动就是普通的门，不再记敲门时刻、不触发敲门 / 回敲；门关着时照旧（三下 → 咳嗽对白；单按 0.45 s 后照常查看）。现在只有后屋后门是 D7 敲门点，以后加别的门同样走 `canKnock`。
- 实测：门开着连按三下没有对白、`egg_knock` 不变；关上后三下触发对白；单按播"插销纹丝不动"。单测覆盖开着 / 骑车 / 太远。

## 云端程序会话 · 合并美式电话亭美术并复验（2026-12-04 00:30 PST）
合并 `origin/claude/art-phone-booth`（ccb9cd5，只有素材、manifest、美术交接），无冲突。测试 178 项、tsc、build 通过；生产构建 + Playwright 复验：
- **现实层**：idle 电话亭位置和背景衔接正常，背景里原来的电话亭和半透明第二个亭都没了；设 `flag_deduced_tower` 后 ring_a / ring_b 交替，"!"贴在亭顶上方。
- **暗面层（修了一处）**：电话亭物件只属于现实层，暗面视图原来不画它；美术把暗面背景里的电话亭也清掉了，结果暗面主街那里什么都没有，`_dark` 三张图也用不上。改为：只属于现实层、但有 `_dark` 状态图的调查点，在暗面视图里当布景画出来（不画"!"、不能互动），规则 `darkScenery`（单测）。实测暗面显示 `_dark` 图，手电照到会亮。注意：来电响铃期间进暗面，暗面的亭子也会跟着换 ring 帧、铃声照样响（200 px 内），要不要在暗面静音由总控 / 剧情定。
- **特写**：新图 `cu_main_street_phone_booth` 正常；叠字纸条（报时 0100 / …0188）仍落在退币口盒子正面，位置合适；点图 / Z 放大后桌面 72 px、iPhone 13 横屏 34 px，清楚。

## 云端程序会话 · 暗面电话亭静音不晃（2026-12-04 01:10 PST，用户裁决）
- 来电响铃期间进暗面：暗面电话亭（布景）一律显示静止的 `_dark` idle 图（`inspectStateName`），铃声只在现实层、200 px 内响（`boothRingAudible`）。现实层照旧 ring_a / ring_b 交替 + 铃声 + "!"。物件状态本身仍是 ring，回到现实层继续响，接听规则不变。
- 实测（生产构建 + Playwright，按 1000 Hz 铃声振荡器计数）：现实层有铃声、两帧交替；暗面 6 s 内铃声 0 次、贴图始终 `st_inspect_main_street_phone_booth_idle_dark`。测试 180 项、tsc、build 通过。

## 程序会话 · 小遗留三项 + 按键换绑（2026-12-04 PST，分支 `claude/code-polish-2`）
基于 main 76211c2。测试 180 → **189** 项、tsc、`npm run build` 通过；生产构建 `vite preview` + `?debug&testkit` 实测（手柄用 `inp.pollGamepad` 注入动作模拟，按键映射本身是数据驱动、没改）。

| 项 | 做法 | 单测 / 实测 |
|---|---|---|
| 拨号盘手柄 | 方向键（含左摇杆、WASD）在 4×3 键盘上移光标（`dialMove`，回绕，第一下落在 5，选中键黄框），A（互动）按、**X（能力）退格**、B 挂断（手柄时有号码也挂断；键盘 Backspace 规则不变）。底部提示加手柄说明 | `dialMove`；实测 5→6→9 拨出"569"，X 退成"56"，B 关 |
| 特写放大手柄 | 新动作 `zoom`：键盘 Z（可换绑）、手柄 **X**（`input_bindings.json` 加 `"zoom"`），放大层 B / A / X 收回。原来 closeup 自己监听 Z 的 keydown 删掉，统一走动作 | 实测键盘 Z、手柄 X 都能开 / 收 |
| 街机榜单对齐 | 榜单改 CSS 网格四列（名次右对齐 / 缩写左对齐 / 分数右对齐 / 留言记号），"睡着了"也落在分数列 | `boardCells`；实测分数列右边缘同一 x |
| 按键换绑 | 暂停菜单"按键"页（`src/ui/keybind_menu.ts`，逻辑在 `src/core/keybinds.ts`）：25 个动作、每个两个键槽；↑↓ 选动作、←→ 选槽、E 改键（再按一个键，Esc 取消）、Delete 清掉（至少留一个键）、最后一行"恢复默认"。**冲突 = 对调**：新键原来属于别的动作，就把本槽原来的键给它，提示"K 原来是「互动」的键，已和它对调"；本槽原来是空的则对方少一个键，没键的动作标红"（没有键）"。保留键 Esc / Ctrl / F1 / ` 不能用；取消的 Esc 槽固定。存 `localStorage` 的 `mistpine_keybinds`（只存和默认不同的动作；读回时丢掉未知动作 / 键名 / 保留键）。改完立刻生效（`InputMap.rebind`），左下按键提示条和"操作说明"跟着当前绑定显示 | 9 项单测；实测改键、冲突对调提示、立刻生效（K 开手电、F 互动）、刷新后保留、恢复默认清掉存档 |

### 遗留 / 注意
- 换绑只改了按键提示条、操作说明、特写底部提示的键名；**其他界面里写死的键名**（对白里的"按 E"、街机"E 开始"、拨号盘"Esc 挂断"、各菜单底部"↑↓ 选择 E 确定"等）仍显示默认键。要全改得把这些文字改成 `k1(action, 默认)`，量不小，等总控定。
- 手柄不能换绑（按任务）。手柄 X 同时是"能力"和"放大"，世界里只有能力生效、特写里只有放大生效，没有冲突。
- 换绑页叠在暂停菜单上，背后半透明能看到暂停菜单的字（和"操作说明"页一样，原有样式）。
- 测试脚本：`testkit` 的 `tap` 把事件发在 `window` 上，Phaser 的监听先于界面的捕获监听执行；测换绑等键要用 `document.body.dispatchEvent`（真实按键也是发给 body）。另外改了互动键后 `advance()` 仍按 E，会死循环，测完要清 `mistpine_keybinds`。

## 程序会话 · 第二批互动挂接（2026-12-04 PST，分支 `claude/code-interactions-2`）
从 main 76211c2 开分支，合入 `claude/code-polish-2`（60c0aa7）、`origin/claude/story-interactions-2`（e285466）、`origin/claude/art-interactions-2`（ed96668）、`origin/claude/level-interactions-2`（39d6875），都没有冲突。测试 189 → **202** 项、tsc、`npm run build` 通过；生产构建 + `?debug&testkit` 实测（见下表）。新逻辑在 `src/game/extras2.ts`（纯函数）、`src/ui/radio_modal.ts`，场景挂接在 GameScene「第二批互动」一节。

| 项 | 做法 | 实测 |
|---|---|---|
| D3 收音机 | 后屋 / 照相馆两台 `device`（`device_type: radio`），按 E「调台」→ `RadioModal`：←→ 转（按住加速）、点 / 拖刻度条；±0.3 MHz 内显示台名和信号条，停 0.6 s 播这个台（文字出在面板里、进对话记录），数组按次数轮流（`vars.dial_<收音机>_<频率>_i`），暗面用 `dark` 变体，没有变体的台叠一句 `dark_overlay`；其他频率显示静电提示；白噪音音量随信号变小；关掉时记住频率 | 91.7 播雾松调频新闻、记探索日志；按住 → 快转到 102.4 显示静电；频率保存 |
| D4 隐藏拍摄点 | `photo_secret` 物件：举相机时取景框里有一圈很淡的亮边（没拍过的才有），对准按 E 拍它（主线拍照点优先）。**不占胶卷**，记 `vars.ps_shot_<photo_id>`，换一次地图后「冲洗好」（`ps_dev_<id>`）、提示、记探索日志；6 张齐了记「拼起来」并给 2 枚代币 | 格雷家水渍点：亮边可见、拍到 shoot_text、胶卷数不变、到主街提示冲好、相册显示标题 / 说明 / 照片 |
| 收集册 | 暂停菜单新项「收集册」→ 探索日志（49 条，没发现的显示 ？？？，制作者彩蛋关掉时不列 C 层 5 条）/ 相册 / 贴纸（图标或小雾团表情帧） | 三页都打开过 |
| 探索日志触发 | 按内容 ID 记（`CONTENT_EXPLORE`：对白开始、电话录音、自言自语），加上街机榜单（E2/E4）、开机画面（E17）、调试画面（E9）、收音机台、拍摄点、贴纸、片尾预告、加载提示；只记第一次，存 `vars.explore_<key>` | 单测：除电视 4 条外每个 key 都有触发点，内容 ID 都存在 |
| E9 调试画面 | 秘籍 EZR 用过或三枚纪念章齐、制作者彩蛋开着、没进过 → 开机画面 / 榜单上按 E 进出戏方框；方向键选右下角「？」格子，E 显示格中文字（给 1 枚代币）；不选格子按 E 回开机画面 | 进入、选格子、文字、代币 +1 |
| E10 | 第一批已有，没动 | — |
| E14 贴纸机 | `device_type: sticker_machine`，「投币」：先用古斯的代币道具（E13），再用代币存量 `vars.token_bank`；固定顺序吐 8 张（`vars.sticker_n`），机器换 dispense 图 1.2 s；没代币 / 吐完有对应文字 | 无币提示、道具币和存量币各吐一张、dispense 图 |
| E15 片尾预告 | 「第一章 完」之后保持黑屏，10 秒或按任意键 / 点一下后出一行字 3.5 秒（制作者彩蛋关掉时跳过） | 直接调用 `endTeaser`：按键提前出字、记日志 |
| E16 加载提示 | JS 包到了以后把 11 条制作者提示和 index.html 原来的 11 条隔条混排（`addCreatorTips`）；开关读 `mistpine_meta_eggs`；看到过记 `localStorage mistpine_tip_seen`，进图后补进探索日志 | 刷新后记上了 |
| E17 小雾团 | 街机开机画面右下角角标 `ui_arcade_mascot_badge` + 一句；第一次看过后关街机，古斯在后屋说 `gus_remark`（气泡在古斯头上） | 截图看过角标；古斯气泡出现 |
| 遗留特写叠字 | `inspect_photo_shop_counter` 改用 `cu_photo_shop_pickup_slip`，叠字落在 text_area（「派克照相馆 / 电话 555-0142」，不再垫纸条）；`inspect_backroom_arcade` 正面去掉纸条，关掉后接着弹第二张 `cu_backroom_arcade_back`（特写新字段 `then`），维修贴纸上叠「故障请拨 / 555-0117」 | 两张都截图核对，字在空白框里 |
| 设置 | 「制作者彩蛋」开关沿用第一批的 `mistpine_meta_eggs`（剧情文档写的 `mistpine_creator_eggs` 没用，以代码为准） | — |

### 待主会话裁决（新格式、ID 对不上、数量）
1. **三方 ID 对照表在程序里**（`src/game/extras2.ts`），以后谁改 ID 都要同步：
   - 收音机：关卡 `device_backroom_radio` / `device_photo_shop_radio` ↔ 剧情 `radio_backroom` / `radio_photo_shop`（`RADIO_DEVICE_LINK`）。
   - 拍摄点：关卡 photo_id、剧情 `ps_*`、美术照片是三套，按地图 / 题材配（`PHOTO_SECRET_LINK`）：后屋荧光 → 箭头 + glow_scrawl；主街橱窗 → 倒影 + window_reflection；格雷家水渍 → 指印 + fog_handprint；学校前院 → 水渍 + stain_figure；**松林人影 → 划痕 + puddle_sky、五金店防盗镜 → 纸飞机 + empty_swing，这两组图文对不上**，要剧情改文字或美术重画，或关卡挪位置。剧情写的地图（主街后巷纸飞机、学校走廊水渍、格雷家二楼窗、照相馆通风口）和关卡放的位置也不完全一致。
   - 贴纸：剧情 8 张、美术 6 张图；2「打哈欠」、6「红灯」暂用小雾团 sleepy / wink 表情帧（`STICKER_ART`），等美术补两张。
2. **代币来源**（剧情建议，机制没定）：E13 道具 1 + 三枚纪念章各 1 + 榜首 E10 1 + 拍摄点集齐 2 + E9 格子 1 = 8，正好吐完 8 张（`TOKEN_SOURCES`）。剧情原建议是 7 枚 + 「第 8 枚来自 E9」，我把榜首加了 1 枚凑齐。冲突文字：E9 格子说"它不给你任何东西"，但这里给了代币；古斯代币道具说明"街机厅里没有哪台机器收它"，现在贴纸机收。请剧情改字或总控改来源。
3. **数据格式**：`photo_secret` 物件类型（属性 `photo_id`、`requires_flag`）、`device_type: radio | sticker_machine`、特写 `then` 字段、`vars` 新键（`explore_*`、`ps_shot_*`、`ps_dev_*`、`dial_<收音机>_<频率>_i`、`radio_freq_*`、`sticker_n`、`token_bank`、`token_from_*`、`arcade_debug_seen` / `_cell`、`gus_mascot_remark`）都没写进 `data_schema.md`（不是我负责的目录）。
4. **C 层数量**：E9、E10、E15、E16 共 4 处，超过 systems §14.7 的每章 3 处；现在 4 处都受「制作者彩蛋」开关控制，删哪处由总控定（剧情建议 E9 降为 A 层）。
5. **D9 老电视没做**：关卡没放电视物件、美术没画静帧，`radio_stations.json` 的 `tv` 和探索日志 `tv_*` 4 条暂时触发不到（日志里显示 ？？？）。
6. 收音机 100.3 的 `cue`（合成器曲子）现在只播一声界面音，没接 `src/audio` 的曲子；暗面"大动静"没区分，暗面里一律算有杂音。
7. 机箱背面那张特写的标题、正文（「机箱背面」「转到背面，胶合板上贴着一张维修贴纸。」）是程序占位，请剧情替换。

### 测试脚本注意
- 收音机 / 街机 / 贴纸机可以直接 `S().openRadio(S().world.obj('device_backroom_radio'))`、`S().useStickerMachine(...)`、`S().openArcade()`；`goto` 在格雷家从门口找不到路时直接设 `S().active.x / y`。
- 从街机特写走 `interact` 时，关掉特写会接着开街机，`advance()` 会按 E 开一局并一直循环，测完要 `closeAll()`。

## 程序会话 · 第二批收尾（2026-12-04 PST，分支 `claude/code-interactions-2`）
用户批准上一节的待裁决项。合入 `origin/claude/story-interactions-2` b1f60f1（拍摄点文字按 `PHOTO_SECRET_LINK` 和关卡位置重写、代币定 8 枚、矛盾文字改好、E9 改 A 层、机箱背面特写文字、`data_schema.md` 补齐）和 `origin/claude/art-interactions-2` 70c8db1（贴纸图标 `icon_sticker_yawn`、`icon_sticker_redlight`），没有冲突。202 项测试、`npm run build` 通过。

- `STICKER_ART`：2 号 → `icon_sticker_yawn`，6 号 → `icon_sticker_redlight`，8 张都用图标（单测改成"每张都有图标"）。
- **E9 改 A 层**：`debugRoomReady` 去掉制作者彩蛋开关参数；探索日志的 `creator_keys` 由剧情改成 E10 / E15 / E16 三条，E9 两条开关关掉也列出（单测）。C 层现为 E10、E15、E16。
- **ID 核对**：剧情没改 `ps_*`、收音机、贴纸、E9 / E14–E17 的键名，代码引用全对得上（单测"每个条目都有触发点""内容 ID 都存在"仍通过）。代币 8 枚和 `TOKEN_SOURCES` 一致；只有 E13 由对白 `give` 道具，其余 7 枚由程序发，不会重复。
- 实测（生产构建 + testkit）：贴纸机连吐 6 张，贴纸页 2 号「打哈欠」、6 号「红灯」显示新图标；相册里松林那张显示「水洼」+ 新说明 + `puddle_sky` 照片，图文一致。
- 裁决记录：D9 老电视不做；收音机 100.3 曲子先不接；"界面里写死的键名跟着换绑变"进待办。
- 小遗留（剧情记的）：`fog_handprint` 画的是车后窗，文字按格雷家客厅墙上水汽写，美术有空可重画。

## 程序会话 · 对白框补头像（2026-12-05 PST，分支 `claude/code-interactions-2`，用户试玩反馈）
- **原因**：对白框（`DialogueModal`）一直只画色块，从没用过头像图（对话记录 L 里才有图），所以所有对白都"只有色块"，不止以斯拉那句（那句在序章 `dlg_ch1_prologue_enlarger`）。
- **改法**：头像查找统一成 `portraitKey`（`src/ui/portrait.ts`）：对白节点写的 `portrait`（贴图存在才用）→ `characters.json` → 对白文件 `speakers`；都没有才是色块。对白框、单句 `say`（调查变体 by_char、贴纸机等）、对话记录共用 `applyPortrait`，取第 0 帧。顺手修了 `say` 的名字只查 `characters`、NPC 说话时名字为空的问题。
- **其他路径**：自言自语是头顶气泡、电话录音和收音机是字幕条 / 面板，本来就不显示头像；它们进对话记录时按说话人查头像（电话里的哈维、古斯有图，`phone_voice`、`radio_host` 等没有图，用色块）。
- 测试 206 项（新增 `portrait.test.ts`：以斯拉、古斯 / 露丝 / 莉迪亚、节点优先、所有对白和调查变体里的说话人除了本来没图的都有头像）、构建通过；生产构建截图核对以斯拉那句有头像，古斯单句、对话记录里也有。

## 程序会话 · 合入新画风头像（2026-12-05 PST，分支 `claude/code-interactions-2`）
- 合入 `origin/claude/art-interactions-2` 2075160：13 张头像改成每帧 128×128（manifest 帧宽高已改），无冲突。
- **没有写死 48 的地方**：头像按 manifest 的 `frame_width` 加载成 spritesheet，对话记录 / 对白框转 data URL 用的是贴图第 0 帧的实际裁切尺寸；队伍栏 `ui_party_portraits` 是另一张 20×20 的图，和对话头像无关，没受影响。
- **缩放**：新头像是平滑绘画风（不是硬像素），按 GDD §11 #55「新素材平滑缩放、旧素材最近邻」处理：帧宽 ≥ 96 的头像加 `smooth` 类（`image-rendering: auto`），旧的小像素头像仍是最近邻（`portraitSmooth`）。方图铺满方格（对白框 32、记录 16 逻辑像素），不裁头。如果美术 / 总控希望硬像素观感，把 `portraitSmooth` 改成恒 false 即可。
- 测试 207 项（单测：13 张头像都是 128×128、平滑规则）、构建通过；生产构建截图核对以斯拉序章那句、露丝单句、对话记录两行，头像清楚完整。

## 程序会话 · 第二章机制第一轮（2026-12-09 PST，分支 `claude/code-ch2-95e429`）
先合入 `origin/claude/code-interactions-2`（**冲突其实有两处**：`docs/handover/art_handover.md` 和 `docs/mechanics/data_schema.md`，都是两边各自追加，按时间顺序保留两边：12-04/§14.x 在前、12-09/§15 在后）。合完 207 项、构建通过。

### 做了什么（按 ch2_mechanics §9）
- **纯逻辑层** `src/game/ch2/`（不依赖 Phaser，单测全覆盖）：`strain.ts`（头痛增减、阈值、透支、能力锁、自然恢复、休息、汽水、验电器角度）、`emp.ts`（`emp` 属性解析与默认表、目标判定、"对讲机"伪目标、读条、"可以吗？"问话人与 60 s 记忆）、`marlene.ts`（撬、推开）、`party.ts`（层上限、分队面板勾选、force_roster、受上限约束的自动收回、support_spawn、跨图成员）、`objects.ts`（`requires_flag`/`skip_if_flag` 门控、信号灯三态与图、`dark_unplayable`、shared 噪声）、`call_zone.ts`、`scenes.ts`（暗面来电、费恩搜查、放大机、缩微胶片）、`init.ts`（`ch2_init`、`ensure_item`、`ensure_clue`）、`tuning.ts`。
- **接进 GameScene（实机验证过）**：
  - 雷恩 R：瞄准（方向键轮换目标，对讲机伪目标永远在最后）→ 确认对白 → 读条（大型 2 s，取消 / 被抓 / 透支只取消）→ 效果先生效再结算头痛与冷却 → 可能透支（暗面 96 px、蹲 4 s 可切走、设 70、能力锁 10 s）。效果：灯开关、坏灯闪、收音机大声、对讲机静音 20 s、电子门解锁、`power_on`（含 `circuit`、`opens_gate`）、`repair_to`（红光点）、`overbright`（放大机）。
  - 头痛：自然恢复（3 s 延迟，现实 1.5 / 暗面 0.5，过场不恢复）、重度移速 48 不能跑、轻度起暗面 8 格内收音机每 3 s 尖叫 64 px；检查点回滚随存档还原 `strain`、`ability_lock`。
  - 雷恩窥视任意位置（+6/s、6 s / 3 s、到 100 立即透支、`peek_blocked` 触发区）；其他角色仍需 4 格内红光点，`spent` 不算起点。
  - 休息：`rest` / `rest_spot` 物件按住 E（`rate_mul`，红灯写 1.5）；暗面安全区里没有可交互对象时按住 E 0.5 s。方向键 / Esc / 头痛归零结束。
  - 汽水：Z（和"特写放大"同键，见待裁决 3）或背包"使用"；1 s、−30、不同层 / 头痛 0 / 透支中拒绝。
  - 验电器 HUD：`flag_ch2_electroscope_built` 后，左上队伍栏下方；雷恩当前角色全尺寸，否则 ≥ 30 显示小版；50/80 刻度、抖动、瞄准时预览指针（≥ 100 变红 + 小闪电）、锁定变灰 + 倒计时环。
  - 玛琳：`door_pry` 按住 E（`pry_s`、标记倍率、完成瞬间 `noise_radius`、`on_pry`）；R 推开（20 px、CHASE / SCRIPTED_CHASE、`shovable: false` 无效、击退 24 px + 僵直 2 s、普通追逐转 RETREAT、剧本追逐继续追、32 px、冷却 20 s、没目标不进冷却）；暗面第一次推开设 `flag_ch2_dark_shove_done`。`shoveMonster(id, true)` 给脚本推开用（不吃冷却）。
  - 队伍：花名册最多 5、键 1–5、固定顺序；去暗面超员弹分队面板（当前角色固定，没勾的人"留守"）、暗面满 4 人拒绝；`force_roster` 锁面板；自动收回不超暗面上限；换图 `support_spawn`；`member.map` / `switchable: false` 头像灰 + `grey_text`。`flag_marlene_joined` → 自动入队并给 `item_crowbar_marlene`（`hidden_in_ui`，背包不显示）。
  - 对讲机技能指令：留守 / 待命且在现实层的菲利克斯"打 <radio_label>"（8 格内 `radio_ok` 的目标、必中、耗 1 颗石子）；琼"调频"（通用接口）。
  - shared 噪声：现实层石子 / 指令命中 `sync: shared` 的 `noise_target`，暗面同位置 80 px。
  - `gate_river_signal`：`emp` 带 `repair_to` 的红光点被点亮 → 自动穿越（不弹分队面板）→ 过完后释放推迟的透支（`kneel_after_cross`）→ 3 s 后 `spent`；`spent` 等同 closed。
  - d20：`bonus_vars`（计上限）、`penalties`（不计上限）；雷恩 ≥ 80 在场的场景惩罚和她自己出面的 −2 合并成一次。
  - 新 effect：`set_strain`、`ensure_item`、`ensure_clue`、`force_active`、`force_roster`、`ch2_init`、`relocate_member`，另加程序用的 `set_member`、`join_roster`。
  - 物件 `requires_flag` / `skip_if_flag`：对所有物件生效（`exit`、`photo_spot`、`photo_secret`、`monster`、`trigger` 保留第一章原语义）。
- **数据注册**：`tuning.json`（party 5 / layer_cap、strain 补充、emp、crowbar_extra、call、booth_dark、fenn_search、enlarger、microfilm、shared_noise）、`abilities.json`、`characters.json`（`char_wren.playable_from`、新 `char_marlene`）、`items.json`（7 个新道具）、`flags.json`（§8 全部 flag / 变量）。
- **单测**：`src/tests/ch2_logic.test.ts` 33 项（§9.7 的 1–3、5–12、13、14–21、23–26 的逻辑部分）。共 240 项、构建通过。实机（`?debug&testkit` + 测试小镇）验证过：干扰灯、对讲机伪目标、透支→70→锁、窥视、汽水、分队面板、推开、验电器显示，无控制台错误。

### 没做完（下一轮）
1. **`call_zone` 运行时**：状态机和单测有了（`CallZoneRun`），还没在 GameScene 里挂"进区开始、应答判定（E / 对话 / 对讲机）、+2.5/s、结束 / 应答 effect"。要等河湾桥地图。
2. **暗面电话亭来电运行时**：`DarkBoothCall` 有了，没接 `phone_incoming` 数据和电话亭交互。
3. **现实潜行（费恩）运行时**：`FennSearch` 有了，没接随行 NPC 走位、头顶"！"、握手 QTE 的按键、`check_fenn` 触发。
4. **缩微胶片 `MicrofilmModal` 界面**：`MicrofilmReader` 有了，弹窗 UI 和 `microfilm.json` 没做。
5. **头痛的画面表现**：边缘雪花、画面抖动、耳鸣、手柄震动、静电竖发覆盖层都没做（只有验电器和透支时的镜头抖一下）。
6. 信号灯 `broken / flicker / lit` 的状态图选择（`signalArt` 已写，没接到精灵；等美术出图）；`peek_ghost` 现在用灰色椭圆占位。
7. `consent_warn` 只取对白的 `warn_line`，没有时用占位句；确认对白用的是选项菜单（`ListMenu`），不是对白框。
8. 汽水 / 休息 / 撬 / 推的动作帧没接（等美术）；玛琳 `body: adult` 的碰撞用 manifest 的 body。
9. 第 4 段"撬开第一块木板后强制教学"的导演脚本、5.4 追逐脚本、各段头痛基线的调用点——都由数据里的 effect 驱动，导演里还没写对应段落。
10. §9.7 第 22 条（存档往返）只靠 `MemberSave` 可选字段保证，没单独写往返单测；第 29 条数据校验（`call_zone` 只能在河湾桥等）函数有了，没接进 `validateData`。

### 给关卡 / 剧情的接口说明
**物件属性**（Tiled 自定义属性；JSON 写成字符串，同 `on_interact`）
| 属性 | 用在 | 例子 / 说明 |
|---|---|---|
| `emp` | 任何对象 | `{"class":"large","effect":"power_on","to_state":"lit","requires_flags_all":["flag_soda_box_open","flag_soda_transformer_fitted"],"consent":"dlg_ch2_wren_consent_soda","consent_decline":true,"invalid_bark":"没有电，点不亮"}`。没写 `emp` 时按 ch2 §1.1 默认表（`lamp`、`lamp_faulty`、`door_electronic`、`device` 的 radio / tv / fusebox / generator / neon_sign / enlarger）；`gate` 必须写 `emp` 才能被干扰。其他字段：`requires_flag`、`requires_state`、`ignore_lock`、`strain_override`、`collapse_mode`（`quiet` / `kneel_after_cross`）、`channel_s` |
| `on_emp` | 被干扰的对象 | 生效后执行的 effects，如 `[{"type":"set_object_state","object":"gate_main_street_soda","state":"open"},{"type":"set_flag","flag":"flag_soda_sign_fixed"}]` |
| `opens_gate` | `power_on` 的设备 | 点亮时顺带把这个红光点设为 open（汽水招牌可以用它代替 `on_emp`） |
| `auto_cross` | `gate` | 被干扰点亮后自动穿越。带 `emp.collapse_mode: kneel_after_cross` 的也会自动穿越 |
| `on_cross` | `gate_river_signal` | 自动穿越结束后执行的 effects（如 `flag_ch2_bridge_revealed`、`flag_gate_river_signal_open`） |
| `door_pry` 的 `variant`、`pry_s`、`noise_radius`、`sync`、`on_pry`、`text` | `door_pry` | `text` 是非玛琳调查时的文字，缺省"撬不开。也许玛琳有办法。" |
| `rate_mul` | `rest` / `rest_spot` | 暗房行军床写 1.5 |
| `device_type: enlarger` + `state: lamp_dead` | 放大机 | 状态 `lamp_dead → lamp_weak → lamp_burnt`，`loaded` 进存档；装底片 = 带 `item_negative_registered` 按 E |
| `peek_ghost`：`follow`、`seen_flag`（缺省 `flag_ch2_follower_seen`）、`on_seen` | 追踪叠影 | |
| `radio_ok`、`radio_label`、`on_hit` | `noise_target` / `lamp_faulty` / `switch` | 对讲机"叫菲利克斯：打 <radio_label>" |
| `shovable: false` | `monster` | 不能被推开（桥叠影） |
| `requires_flag` / `skip_if_flag` | 任何对象 | 见上 |
| 地图属性 `support_spawn`、`dark_unplayable` | 地图 | |
| 触发区 `peek_blocked` | 触发区 | |

**effect 补充**：`{"type":"set_member","char":"char_wren","switchable":false,"grey_text":"雷恩在暗房休息"}`（第 2 段）；`{"type":"join_roster","char":"char_wren"}`（第 1 段末入队）；`{"type":"set_member","char":"char_wren","switchable":true}` 恢复。

**确认对白**（剧情，`src/data/dialogue/ch2/`）：程序读 `dialogues[consent]` 的第一个节点：`by_speaker`（每个问话人一句）、`warn_line`（同结构，预计 ≥ 100 时放在问话前）、`choices[].text` 与 `action: "cast" | "cancel"`。没有数据时用占位句。

**剧情需要登记的线索**：`clue_microfilm_seven_staff`、`clue_microfilm_wednesday_tests`、`clue_halloween_calendar`、`clue_dark_booth_call`、`clue_fenn_card`、`clue_1982_accident`（`clues.json` 文本归剧情，程序没加占位条目）。`ensure_clue` 的 `variant` 是一个 flag 名，补线索时设上它，`clues.json` 的 `variants` 用这个 flag 写保底文本（如 `flag_ch2_default`）。

### 待主会话裁决（都已按推荐先实现）
1. **范围内没有电器时按 R**：文档 §1.1 一处写"不进入瞄准"，一处写"对讲机伪目标在没有别的目标时是默认项"。现在：进入瞄准、只有对讲机一项，同时头顶气泡"附近没有电器"（或最近的 `invalid_bark`）。取消不耗头痛、不进冷却。推荐保持。
2. **能力锁期间**：`ignore_lock: true` 的目标仍可瞄准，其余目标和对讲机都不列；窥视仍被锁。
3. **汽水快捷键 Z**：默认键不允许重复（已有单测），Z 已是"特写放大"（只在特写弹窗里用），所以汽水直接读同一个按键动作，不另设 `quick_item` 绑定；换绑"特写放大"会一起改。手柄 LB 长按没做（LB 是换上一个人）。推荐：手柄另定键位。
4. **确认对白用选项菜单**（标题是问话、选项"……可以。/ 等一下。"），不走对白框；对白记录里记一行。要做成完整对白框需要剧情给的格式落进 DialogueRunner。
5. **推开教学的 flag**：任何时候在暗面第一次推开都设 `flag_ch2_dark_shove_done`（不要求在教学段）。
6. **跟随者被分队面板留下**时设为"待命"，可用对讲机"回来"/技能指令。

---

## 2026-12-09 PST 第二章整合（分支 `claude/ch2-integrate`，从 `claude/ch2-build` 9f60a6d 切出）

主会话已裁决：我的 6 条全按推荐；关卡 #27 木板只在暗面、叠影 ID `afterimage_bridge_1/2/3`、`inspect_tier.test.ts` 那一行保留；剧情保底读 `ch2_ensure.json`、`ch2_pending.json` 本次并入、只留 `item_negative_registered`、`flag_soda_transformer_fixed` 并入 `_fitted`、`obj_ch2_*` 保留。

### 做了什么
- **清理**：删 `art/ch2/work/*.png` 中间大图（94 张，约 150 MB，只留提示词和脚本）；头像覆盖测试把第二章非角色说话人（`radio_chorus`、两位父亲的电话声、琼的母亲）和确认对白占位 `asker` 明确列为无头像。
- **字段对齐**（`world.ts`、`ch2/decor.ts`、`ch2/objects.ts`、`ch2/npc_dialogue.ts`）：
  - `blocker` 矩形（triggers 层）存在时矩形内不可走；普通触发区的 `requires_flag` / `skip_if_flag` 改为存在门控（不满足静默跳过，不再弹"现在还不能去那里"；出口、检查点保留第一章语义）；`blocker` / `env` / `call_zone` 不当进入触发。
  - 状态图按对象 ID 映射（`ch2Decor`）：信号灯 broken/flicker/lit（spent 复用 broken）、汽水招牌 open、路障 present/gone（左上角锚 (1.5,16)）、椅子、暗房休息点、桥上大团（暗面，中心 (31.6,12.5)，idle/turn 动画）；`env_hanging_film` 三张晾挂底片。
  - `text_ch2` / `text_ch2_fixed`、`time_of_day_ch2` / `_seg4` / `_prologue`、`open_when_flag`（汽水招牌）、`tier_if`（目标进行中按 K：电话亭、阅读器；运行时 + 校验 + 测试）。
  - NPC 按 flag 换第二章对白：哈维（照片 → 底片 → 透支变体一次 → 柜子）、玛琳（入队前：回店两版 → 初见）、莉迪亚（软 → 硬）。表在 `ch2/npc_dialogue.ts`。
  - 剧情 `ch2_inspect_text.json`（专属句 / 翻页 / 看过之后 / 占用）、`microfilm.json`、`ch2_ensure.json` 进 `DATA`；`ensure_clue` 补发的卡显示保底文字，`when` flag 设上时自动补发。
  - 确认对白读 `start` 节点，选完播雷恩的回答（选项 `next`）。
  - 地图里的对白暂名改正式 ID（`dlg_ch2_fenn_arrive`、`dlg_ch2_station_sheriff`、`dlg_ch2_station_ruth`，改在 `src/tools/levels/maps/*.mjs` 后重新生成）；注册 7 个关卡 flag + `flag_river_chorus_done`。
  - 信号灯按机制 §4.6.2 补默认（地图没写）：`auto_cross`、`emp.collapse_mode: kneel_after_cross`、`on_cross` 设 `flag_ch2_bridge_revealed` / `flag_gate_river_signal_open`（`ch2PropDefaults`，地图写了以地图为准）。
- **并入 `ch2_pending.json`**：10 个目标进 `objectives.json`、6 条自言自语进 `barks.json`（按文本追加，原格式不动），删除该文件。顺带：暗房地图脚本加 `peek_ghost_follower`（目标 `obj_ch2_see_follower` 的落点），`obj_ch2_burn_negative` 指向 `device_enlarger`（原写 `inspect_photo_enlarger`，地图里没有），电话亭加 `tier_if: obj_ch2_bridge_lead,obj_ch2_call_dad`。
- **`check_guides.mjs` 接第二章**：13 例，可达性按状态算 `blocker` / `requires_flag` / `skip_if_flag`；结果无 ✗，△ 两例（暗面主街→电话亭 51°、图书馆门口→阅读器 49°）。
- **场景运行时 `src/scenes/ch2_live.ts`**（GameScene 通过 `Ch2Host` 接入）：
  - `call_zone` 合唱：暗面进区且 `enabled_flag` 满足即开始；叫名 5/11/17/23 s（对讲机 `radio_ch2_chorus_*`），23 s 播 `dlg_ch2_bridge_wren_near_answer`，30 s 结束 → `on_finish`（头痛 100）+ 显式透支 + `dlg_ch2_bridge_collapse` → `_chase_start`；期间雷恩头痛 +2.5/s、对讲机菜单锁定；区内对话 / 互动 / 对讲机指令 = 应答 → 96 px 声波 + `on_response` + `dlg_ch2_bridge_responded`。
  - 暗面电话亭来电：`flag_ch2_dark_shove_done` 后暗面 8 格内响，每 2 s 一圈 64 px，20 s 超时、3 次后算没接（仍设 flag、给线索，记 `ch2_booth_missed`）；接听播 `dlg_ch2_booth_call`。
  - 费恩搜查（B 线）：`startFenn()` 起算；18 s 后随行依次到 `search_node_1..4` 查对应躲藏点，扫完判暴露（`var_ch2_fenn_exposed`）；30 s 暗语（字幕，不弹对白框，以免暂停 QTE），雷恩 3 s 走向椅子，菲利克斯在她身边按 E = 握住；40 s 结束 → `_held` / `_unheld` → `dlg_ch2_fenn_b_check`。
  - 缩微胶片 `MicrofilmModal`（`src/ui/microfilm.ts`）：←/→ 转格（按住连转）、E 阅读、目标帧亮点、20 s 空转琼耳语；两帧读完设 `flag_library_microfilm_read`，关闭后播 `dlg_ch2_microfilm_f04/f09`。
  - 追踪叠影改用 `spr_afterimage_follower`（idle/walk 按西奥朝向），没有图时才画旧的灰椭圆。
  - 头痛表现：边缘雪花 10% / 25%、透支闪满、重度镜头 1 px / 8 Hz 抖动、升级时一声耳鸣（轻度低频、重度高频）。
- **调试面板"第二章"**：`ch2_init` + 各段 flag / 队伍 / 头痛，跳到 1、3、4、5、5（断口）、6、7B（自动开始费恩搜查）、8 段；另有"开始费恩搜查"按钮。

### 实机走图（`?debug`，第二章跳段）
- **河湾桥暗面**：合唱 5/11/17/23 准时，30 s 结束 → 头痛 100、三只叠影剧本追逐；应答路线 7 s 时互动 → 应答成立、头痛 +40、追逐；信号灯：读条期间暗面 flicker 图 → open（lit）→ 自动穿越到现实层 → 跪 4 s → 头痛 70 → 3 s 后 spent（broken 图）。雪花和抖动可见。
- **主街暗面**：暗面电话亭响铃、K 级"!"、接听给线索；现实层路障图 + 碰撞正确（暗面不挡）；第一章状态下河湾路口和汽水后巷被 blocker 封住；汽水招牌 open 图（暗面版）；时段第 4 段为 afternoon。
- **后屋**：费恩搜查全流程（扫 4 点、2 人暴露、暗语、没人握住 → 雷恩坐下、椅子 occupied、后续对白）。
- **暗房 / 图书馆**：追踪叠影 sprite、休息点图；阅读器 K 级、两条线索、读帧反应对白。
- 控制台无报错。

### 实机发现的问题（没修，列给主会话）
1. **导演不认识第二章**：进主街会播第一章的 `dlg_ch1_main_street_van` 等过场；第二章各段的剧情串联（开场、段落推进、哪里调 `startFenn`、序章）还没有，现在只能靠调试跳段。这是下一块大活。
2. **跳段直接进暗面时 5 人都在暗面**（调试跳段绕过了分队面板）；`support_spawn`（菲利克斯留在现实桥头）只在穿红光点时生效。正式流程从主街暗面走出口过来时要再确认。
3. **河湾桥入口出生点 (5,2) 在地图左上角**，队伍列表 HUD 正好盖住角色。建议关卡把 `spawn_from_main_street` 往下 / 往右挪，或 HUD 在角色被盖住时自动变淡。
4. 后台标签页（预览面板隐藏）时 `requestAnimationFrame` 几乎不跑，资源加载卡在 90%；不影响玩家，只影响自动化测试。另外无用户手势时 `GameAudio` 的 `HumLoop` 会因 AudioContext 为 null 报错（第一章就有，测试时绕过了）。
5. 合唱的 `window` / `grace`（叫名后几秒内才算应答）没用：现在合唱期间区内任何算数的动作都算应答，和机制"整个合唱期间都不能应答"一致；如果要只在叫名窗口内算，需要机制确认。
6. 读完两帧后连续关对白时，第二段反应对白（f09）可能被一起关掉（测试里用 `closeAll` 关的，正常按键应该没问题，待复验）。

### 没做
- ~~第二章导演串联（见上 1）~~、~~雷恩 / 玛琳动作帧~~：第二轮已做第一版，见下。
- 暗面电话亭没有专属响铃图（美术说可复用现实亭的 `_ring_*_dark`，但那是现实对象的暗面布景；现在暗面亭只靠"!"和铃声）。
- 音效会话的 `ui_microfilm_step/read`、合唱声音：现在只有对讲机字幕和合成音。

## 程序会话 · 用户裁决 12-17：Q-1 / Q-3 / Q-5 / Q-8 / Q-10（2026-12-17 PST，分支 `claude/code-q-rulings-1217-d8ce6c`，基于 main ae8d181）

**没合 main**，等总控和剧情、关卡分支一起合并测试。测试 465 → **486 项**全过（新文件 `src/tests/q_rulings_1217.test.ts` 21 项，改了 3 个旧测试），`tsc`、`npm run build` 通过，剧情校验 0 ERROR / 50 WARN。没动地图文件；也没动 `ENLARGER_WAIT_TOAST` 和 `darkExitBlock` 的两句提示。

### 改了什么
- **Q-1 重来时再提示打铃**：`Ch2Director.onCheckpointRestored`（第 5 段追逐被抓回）把 E2 提示的一次性标记 `ev_ch2_chase_e2_hint`（常量 `E2_HINT_ONCE`）清零，重来那一趟会再提示“按 V 叫菲利克斯……”。E1“R 推开”还是只提示一次（没要求改）。
- **Q-3 合唱后必倒**：`ch2_live.ts` 新增 `chorusFinishCollapse()`。合唱一结束，不管进桥时头痛多少，都把雷恩的头痛拉到上限、剧本透支，倒地对白 `dlg_ch2_bridge_collapse` 一定播。已经蹲着的不再蹲一次，对白照播；雷恩不在暗面就不处理。
- **Q-5 第 6 段推论必做**：
  - `obj_ch2_read_microfilm` 改成三步：读胶片 → 看北墙挂历（`flag_library_calendar_seen`，箭头指 `inspect_library_calendar`）→ 线索板连出 `deduce_wednesday_full_develop`（`flag_deduced_wednesday`，这一步没有箭头）。完成条件改成 `flag_deduced_wednesday`。挂历这一步是我加的：推论要用挂历卡，不指路玩家会卡住。
  - 进第 7 段的条件改成 `seg6Done()`（胶片读完**并且**推论连出）：费恩来访、随行出现、`obj_ch2_fenn` 都按它判断。只读完胶片回后屋，什么都不会发生，目标还停在“连推论”那一步。
  - 推论提示：拿到新卡时线索板原本就会弹“📌 线索好像能连起来了”。`trg_library_deduce`（进图书馆）在胶片读完、有挂历卡、推论还没连时补一句 `DEDUCE_HINT`（只弹一次）。原来那句提示的是“桥 = 七个人”（`deduce_bridge_is_people`，可选推论），已经换掉。
  - 跳段预设：`ch2_seg7b`、`ch2_seg8` 用新的 `SEG7`（带上 `flag_deduced_wednesday`、挂历、合唱完成），并通过 `deductions` 把推论和它的四张输入卡放进线索板。
  - **实机发现并修了**：跳段预设是直接写 flag 的，`ch2_ensure.json` 的保底补发不会触发，第 6 段预设缺“红灯泡”卡，推论连不出来。新增 `presetEnsureClues()`，跳段时按已满足的 `when` 补发（只影响跳段，正常流程本来就会补）。
- **Q-8 `check_fenn` 选谁出面**（机制 §5.2、§4.3.2）：
  - 检定面板本来就能选掷骰的人，现在把“出面”和选人绑在一起：选中谁，谁就从躲藏点走出来（`leaveHide`），掷骰也用他的数值。
  - 躲藏窗口（18 s）结束时只记下谁还站在外面（`FennSearch.noteStanding`），等选人时再结算：站着没躲的人里，除了出面的那个都算暴露（`exposeStanding(face)`）。以前是程序按当前角色指定出面的人，而且雷恩会被自动换掉；现在玩家选，雷恩也能选。
  - 面板上每个候选的成功率按“他出面时的暴露数”算（`FennSearch.exposedIf`）。选中的人记在存档变量 `ch2_fenn_face` 里，剧情以后可以按它分支。
  - 面板说明用 `CheckModal` 新加的可选 `prompt` 字段。键盘 ↑↓ + E、手柄摇杆 + A、触屏点名字都能选（三种都实测过）。
- **Q-10 手柄补键**：
  - `input_bindings.json`：`quick_item: L3`（雷恩喝汽水）；新增 `gamepad_tap_hold`：BACK 短按 = 线索板、长按 = 地图，十字键上 短按 = 骑车、长按 = 对话记录。长按阈值 `hold_threshold_ms.pad_tap_hold = 500`。
  - 纯逻辑在 `src/core/pad_hold.ts`：按住满 500 ms 发一次长按动作，之后松开也不再发短按；不到 500 ms 松开，在松开那一帧发短按。两者互不误触。代价是短按在松开时才生效，不是按下时。
  - 普通绑定里去掉了 BACK、十字键上（有测试保证同一个键不会同时出现在两张表里）。“直接切到 1–5 号”没补。
  - 操作说明加了手柄一栏：最后一次输入是手柄时显示“操作说明（手柄）”。
  - 总控 12-17 确认用这套键位（任务原文写的“BACK = 地图”漏看了 BACK 已经是线索板）。

### 怎么测
- 单测：`npx vitest run src/tests/q_rulings_1217.test.ts`。
- 预览实测（`mistpine-dev`，`?debug&testkit`，用 `ch2_segments.jumpToCh2` 跳段，`navigator.getGamepads` 模拟手柄），都通过，控制台没有报错：
  - Q-5：第 6 段 B → 读胶片后目标变成“看挂历”、箭头指 (6,1) → 走过去按 E → 目标变成“连线索板”，只弹一条提示 → 键盘在线索板上选红灯泡、周三试验、莉迪亚的警告、挂历四张卡连线 → 推论对白 → `obj_ch2_read_microfilm` 完成，目标变成“回后屋”。
  - Q-8：第 7 段 B 全员不躲 → 弹提示“……都还站在外面” → 面板出现说明和每人的成功率。键盘选琼：暴露 4、琼走出来、检定过；手柄选菲利克斯、点击选雷恩，都对。
  - Q-3：第 5 段（断口）预设，把头痛设成 0 再进合唱 → 唱完头痛 100、蹲下、倒地对白、玛琳拽起雷恩。
  - Q-1：追逐中出现 E2 提示 → 被抓回 → 再来一趟又出现（第 2 次）。（为了触发提示，把玛琳直接挪到了桥头附近，不是一路跑过去的。）
  - Q-10：BACK 短按 → 线索板；长按 → 地图（松开后没有再开线索板）；十字键上 长按 → 对话记录，短按 → 骑车（图书馆里提示“这里不能骑车”）；雷恩按 L3 → 汽水 3 → 2、头痛下降；手柄版操作说明正常。

### 需要剧情补 / 定稿的文字（都是程序占位）
1. `obj_ch2_read_microfilm` 后两步：“看看北墙那本被红笔圈过的挂历”“打开线索板，连出北岭哪天要满开池子”。三条提示也重写成按步骤给（原来第一条“琼的妈妈在图书馆。”去掉了，后两条合并成一条）：
   “阅读器在东墙。旋钮往右转，慢一点——十月，找有内容的那两帧。”／“北墙的挂历，有一天被人用红笔圈了起来。”／“红灯泡 + 周三的试验 + 莉迪亚的警告 + 被圈起来的日子。”
2. `ch2_director.ts` `DEDUCE_HINT`：“线索够了：打开线索板（C），把红灯泡、周三的试验、莉迪亚的警告和挂历连起来。”
3. `ch2_live.ts` `fennStandingToast`：“{名字们}都还站在外面——搜完只能留一个人出面，其他站着的会被看见。”
4. `ch2_live.ts` `fennFaceToast`：“{名字}走出来，迎上了费恩。”（建议剧情按人写成一句短台词，比如每个角色迎上去时说的话，可以放进 `dlg_ch2_fenn_b_check`，按 `ch2_fenn_face` 分支。）
5. `ch2_live.ts` `FENN_FACE_PROMPT`：“选谁出面？选中的人会从躲藏的地方走出来，其他站着没躲的会被看见”
6. `dlg_ch2_fenn_b_check` 没过时那句“……西奥。你的手。冷吗？”不管谁出面都是这一句。出面的不是西奥时可能要换个说法（剧情判断）。

### 待同步（不是我负责的目录，没改）
- `docs/mechanics/controls.md` §2 手柄表还写着 `bike` = 十字键上、`clue_board` = BACK；要补上短按 / 长按、L3 = 汽水、BACK 长按 = 地图、十字键上长按 = 对话记录。
- `docs/mechanics/ch2_mechanics.md` §4.3.2：站着没躲的人等选完出面的人才结算暴露（以前是躲藏窗口结束时就算）。
- Q-11 没改：提示里还写着键盘键名（“按 V”“对信号灯按 R”“线索板（C）”）。

### 合并收尾（2026-12-17 PST，同一分支）
合入剧情 `origin/claude/story-q-rulings-1217-626f9b`（39fb842）、关卡 `origin/claude/level-q-rulings-1217-e23e7d`（e7faead），两次合并都没有冲突。测试 **492 项**全过，`tsc`、构建通过，剧情校验 0 ERROR / 50 WARN。**没合 main。**

- **文字接线**（`docs/story/ch2_q_rulings_text.md`，冲突处以第二批为准）：
  - Q-4：`ENLARGER_WAIT_TOAST`、`darkExitBlock` 的两句换成定稿。
  - Q-5：目标三步、三条提示、`DEDUCE_HINT` 换成定稿。琼的引导新增两段对白 `dlg_ch2_library_wednesday_prompt`（没看过挂历）和 `_cal`（看过挂历），放在 `seg6_library.json`；读完两帧胶片时由导演排队播一次，排在帧对白之后，推论已经连过就不播。
  - Q-8：`FENN_FACE_PROMPT`、`fennStandingToast`、`fennFaceToast`（掷骰时弹）、`n3` 标题换成定稿。五人应付台词是 `dlg_ch2_fenn_b_face_{theo,june,felix,wren,marlene}`，在检定面板关掉之后、费恩回话之前播（`GameScene.openCheck` → `fennFaceDialogue(ch2_fenn_face)`）；变量为空（旧存档）时跳过。`fb_fail` 按出面的人分五版 `fb_fail_*`，原句保留当默认。
- **和剧情文件不完全一致的地方**：
  1. 对白格式不支持“按变量分支”，所以 `check` 新增一个字段 `fail_by_var: { var, cases }`：没过时按变量换节点，没对上就用 `fail`。改了 `src/core/dialogue.ts`、`src/types/data.ts`，还有剧情的校验脚本 `docs/story/tools/validate_story.mjs`（只改两处：把 `fail_by_var` 的目标算进可达，并检查节点存在）。**这是剧情目录里的文件，请剧情会话知悉。**
  2. 应付台词没有写成 `dlg_ch2_fenn_b_check` 里的节点，而是五段独立对白，由程序在检定后插播。效果和 B.2 的流程图一样，只是不用把十句在“过 / 没过”两支里各复制一遍。
  3. `seg7_fenn.json` 的 speakers 表补了 `char_marlene`（玛琳，`portrait_marlene`）。五段应付台词带 `require_flags: [flag_ch1_keep_secret]`，和检定对白一致。
  4. 没做：可选的“雷恩的耳鸣还没停……”底部小字（剧情说放不下可以不做）、“没连推论不让走”的拦截提示（没做拦截）。
- **关卡发现的漏洞**：`Director.inForcedChase()` 加上 `flag_ch2_bridge_chase && !flag_ch2_bridge_revealed`。合唱后到点灯穿越前这段时间都算强制追逐，点灯时叠影定身那几秒走进 `cp_bridge_gap` 也不会再把检查点换掉。已加单测。
- **同步**：`playtest_1216.test.ts` 的暗房提示断言改成含“还没烧完”。
- **机制文档由程序会话代改**：`docs/mechanics/controls.md`（§2 手柄表加了短按 / 长按、L3；§8 的 JSON 示例；§9 `quick_item` 的手柄键从“长按 LB”改成 L3）；`docs/mechanics/ch2_mechanics.md` §4.3.2 加一条：站着没躲的人等选完出面的人才结算暴露。
- **预览走查**（`?debug&testkit`），控制台没有报错：
  - 第 6 段 B：转旋钮真读两帧 → 两段帧对白之后播琼的引导（没看挂历版）→ 目标“好像还缺一条：看看墙上的挂历”→ 看挂历 → “线索板：周三会出什么事？”→ 进图书馆触发区时弹 `DEDUCE_HINT`。
  - 第 7 段 B：面板说明、站着的人那句提示都对。选玛琳、强制没过：“玛琳朝费恩走了过去。”→ 玛琳两句 → 费恩“……保险丝。我记下了……”→ 名片、后续剧情正常。选雷恩、强制通过：雷恩台词 → 费恩“是我多虑了”。
  - 暗面出口：撬过木板、没接电话 → “……那部电话还没人接。接了再走。”。木板没撬那句是直接调用出口判定看到的：两格碰撞挡着，人走不到出口格。暗房过曝中走到出口 → “底片还没烧完呢。再等几秒。”

## 程序会话 · 加载提速：背景 WebP + 按地图加载、特写 PNG 不进部署包（2026-12-19 PST，分支 `claude/code-load-speed-1219-3f26a8`，基于 main 56b5a22）
用户 12-19 批准三项：背景转 WebP（分辨率不变）、背景按地图加载、特写转 WebP；不做分辨率减半。**没合 main。**

**结果**
| | 之前 | 之后 |
|---|---|---|
| 开机下载（Phaser 队列 + JS） | 约 115 MB（素材 112.3 MB，其中背景 PNG 98.9 MB；JS 2.4 MB） | 约 16 MB（素材 13.4 MB + JS 2.4 MB） |
| 标题画面后台预取 | 无 | 约 2 MB（自动存档那张图 + 学校 + 后屋，只下载不解码） |
| 21 张背景 | PNG 98.9 MB | WebP 9.0 MB |
| `dist` | 196 MB | 37 MB |
| 背景显存 | 开机全部解码，约 750 MB | 最多两张图的 real + dark（当前图 + 刚离开的图） |

**改了什么**
- `src/tools/backgrounds_webp.py`（新）：`public/assets/backgrounds/*.png` → 同名 `.webp`（q85，暗面图 q90，method 6，sharp_yuv），并把 manifest 里背景条目改成 `.webp`。暗面图暗部用 gamma 0.4 提亮对比过，看不出色带；PSNR 都在 41 dB 以上。
- **PNG 原图没删，留在 `public/assets/backgrounds/`、`closeups/`**：美术脚本直接在 PNG 上改（`art/bg_rollout/scripts/install.py`、`art/doors/scripts/doors.py`、`art/ch2/scripts/patch_door.py`、`cu.py fit`），删了以后就只能在有损的 WebP 上反复改。现在改成 `vite.config.ts` 的 `dropReplacedPng`：build 结束后删掉 `dist/assets/{backgrounds,closeups}` 里有同名 `.webp` 的 PNG（这次删了 105 张）。部署包里没有这些 PNG。**美术改了背景 PNG 以后要跑一次 `python src/tools/backgrounds_webp.py`**（单测会查每张 PNG 都有 WebP、manifest 指向 `.webp`）。
- 特写：84 张原本就都有 WebP，manifest 也已经指向 `.webp`，只是 74 MB 的 PNG 一起进了部署包；现在不进了。`closeup.ts` 里 WebP 失败退回 PNG 的逻辑留着，线上只会多一次 404。
- `src/assets/bg_stream.ts`（新）`BgStreamer`：`ensure(mapId)` 用 `<img>` + `decode()` 下载解码，建贴图后调 `setupTextureFilter`（从 BootScene 拆出来的单张版）；`prefetch` 用 `fetch` 把文件拉进 HTTP 缓存，一个接一个，有进图加载时让路；`release(keep)` 删掉其余地图的背景贴图。
- `manifest.ts`：`bootQueued()` = 不是 DOM 专用、也不是 `backgrounds/`；开机队列只排这些。
- `GameScene.loadMap` 最后调 `streamBackgrounds`。本图背景已经是贴图就直接过；没有就盖上加载幕（`#map-loader`，黑底，录像带进度条约 0.4 秒后才淡入，快的时候看起来就是一次黑场），`time.paused = true`，`update()` 直接返回，加载完调 `world.buildBackgrounds()` 补背景（改成可重复调用，只补没建的层），再揭开。加载途中又换图时用 token 丢掉旧的那次。所有进图路径（出入口、读档 / 继续、跳段、章节选择、回检查点）都走 `loadMap`，所以只接了这一处。
- 显存：留当前图和上一张图（来回走不用重新解码），其余释放；同一张图里切暗面不用重新加载（两层一起加载）。
- `public/_headers`（新）：`/build/*`（Vite 打包的 JS，文件名带哈希；`assetsDir` 从 `assets` 改成 `build`，和不带哈希的素材分开）一年 + immutable；`/assets/*` 一天 + `stale-while-revalidate` 一周；`manifest.json`、`/`、`index.html` 用 no-cache。
- 像素美术（sprites / tiles / portraits / ui）没动。

**验证**：`npx vitest run --exclude ".claude/**"` 505 项全过（新增 `bg_stream.test.ts` 6 项），`tsc`、`npm run build` 通过，剧情校验 0 ERROR / 50 WARN。在 `mistpine-preview`（构建产物）里实测，控制台没有报错：
- 开机到标题，网络里没有任何背景请求；到标题后只预取 6 个文件。
- 用 `loadMap` 连续进 14 次，12 张有背景的图都走到，real / dark 交替：每次两层背景都在（只有 real 的图书馆、警局、暗房显示 `R-`），贴图始终只留两张图。
- 章节选择：第一章开头、第一章 11 个分段、第二章开头（A 线）、第二章 9 个分段，都进了正确的地图和层，背景都在，加载幕都已揭开。
- 冷启动点“继续”：手机尺寸 844×390，自动存档在松林边缘，点了以后先黑场，然后背景出现；接着后台预取主街、北岭外围。
- 预览窗格隐藏时 rAF 被节流，摄像机淡入淡出走不完，所以批量测试用的是 `loadMap` 而不是 `transitionTo`；淡入淡出本身没改。

**后续可做（没做）**
- sprites 有 11 MB，是开机下载的大头，可以试无损 WebP。
- JS 2.4 MB 是一个包，可以拆分。
- `/assets/*` 不带哈希，美术覆盖同名文件以后，回访玩家最多一天内看到旧图（`stale-while-revalidate` 会在后台更新）。要做到马上更新，可以由 build 给 manifest 里的文件加 `?v=内容哈希`。
- 给美术会话：`cu.py fit` 写出的 manifest 条目还是 `closeups/<名字>.png`，要跑 `closeups_webp.py` 再手改成 `.webp`（单测会拦）。背景同理，跑 `backgrounds_webp.py` 会自动改 manifest。

## 程序会话 · 用户裁决 12-19：Q-12 / Q-13 / Q-14（2026-12-19 PST，分支 `claude/code-q12-14-1219-afd5c1`，基于 main b1ef385）
12-18 连续走查（`docs/handover/playtest_2026-12-18/README.md` 第五节）留下的三条，用户 12-19 全部按推荐裁决。**没合 main。** 没碰 `src/data/dialogue/`（剧情会话同时在改对白，包括菲利克斯“那是后天”）。

**改了什么**
- **Q-12 第 7 段 B 搜查期间头痛不回落**：`strain.ts` 的 `TickEnv` 加 `hold`，为真时自然回落和休息都不降（汽水 −30、加压照常）。`Ch2Live.strainHold` = 搜查中（`fenn`）或搜查完等选人掷骰（`fennPick`）；`fennFace`（掷骰那一下）清掉 `fennPick` 后恢复回落。`GameScene.ch2Step` 把它传进 `S.tick`。休息也停：段内唯一能降的是汽水，和机制文档“唯一的资源决策”一致。
  - **代改机制文档** `docs/mechanics/ch2_mechanics.md` §4.3.2 头痛那条下面加了一条“搜查期间头痛不回落”（注明 Q-12、程序会话代改）。
- **Q-13 第 6 段看挂历之前不弹“线索好像能连起来了”**：`ch2_director.ts` 新增 `clueReadyMuted(flag)` = 过桥逃出来了（`flag_ch2_bridge_revealed`）且“周三满开”推论没连、`flag_library_calendar_seen` 没设。`GameScene.checkClueReady` 静音时不弹、也不记进 `announcedReady`，看过挂历后下一秒照常弹（那时能连的推论一起算）。红点角标照旧。过桥之前、连完推论之后都不受影响。
- **Q-14 A 线过桥后“周一，上午”**：复用 B 线 R-2 的 `mondayMorning`（加了 `route`、`to` 参数）。
  - 触发：A 线、`flag_ch2_bridge_revealed`、胶片还没读、`ch2_a_monday` 没设时，在现实层走 `exit_river_to_main_street` → 拦下出口 → 淡出 → 黑屏“周一，上午”→ 西奥当前、全员跟随 → `map_library` / `spawn_from_main_street`（和第 6 段跳段预设同一个出生点）→ 检查点 `cp_ch2_a_monday`（写自动存档）→ 淡入。选在**离开桥图时**而不是逃出对白一结束：桥上现实层还有可选的桥墩刻字（`inspect_river_pier_marks`），一出桥就跳会错过。
  - 保底：没走桥的出口就进了别的图（地图快速移动、过桥后到读胶片之间的老存档），进图时就地播一次字卡、不换图。胶片读过的老存档不补播。
  - 不重复：变量 `ch2_a_monday` 进存档，过场排队时就先写上；`jumpToCh2` 对带 `flag_ch2_bridge_revealed` 的预设（第 6 段起）直接写这个变量。B 线不受影响（B 线周一字卡在第 2 段车库）。
  - 字卡文字和 B 线共用常量（`A_MONDAY_CARD = B_MONDAY_CARD`）。

**测试**：新增 `src/tests/q_rulings_1219.test.ts` 12 项；`cloud_playtest_b.test.ts` 的假 state 补了 `setVar`（导演进图时会写 `ch2_a_monday`）。`npx vitest run --exclude ".claude/**"` **517 项**全过，`tsc`、`npm run build` 通过，`validate_story.mjs` 0 ERROR / 50 WARN。

**预览实测**（`mistpine-dev`，`?debug&testkit`，用 `installPlaytestKit` 推帧，控制台没有报错）：
- Q-12：第 7 段 B 预设，推掉开场对白后搜查走了 12 秒，雷恩头痛一直 82（以前约 5 秒掉到 80 以下）；喝汽水 82 → 52，之后保持 52；搜查结束 → 两段对白 → 检定面板期间仍 52；掷完（西奥出面）后每秒 −1.5。
- Q-13：第 6 段预设（A），模拟读完胶片拿到四张卡（“桥 = 七个人”已能连）：只弹了“已钉到线索板”，没有“线索好像能连起来了”；设挂历 flag、给挂历卡后下一秒弹“📌 线索好像能连起来了——按 C 打开线索板”。
- Q-14：第 5 段预设 → 桥上现实层 → 设逃出 flag，播了逃出、信号灯两段对白 → 走进桥西出口：黑屏“周一，上午”（截图看过）→ 图书馆 (152,168)，西奥当前、其余四人跟随，检查点和自动存档都是 `cp_ch2_a_monday`。读这份自动存档回图书馆不再播；再回桥上走出口正常到主街、不播。第 6 段跳段预设也不播。

**没做 / 没测**
- 没从第 5 段合唱、追逐、点灯一路真玩到出口（逃出 flag 是直接设的，后面的对白和走出口是真的）；没在触屏 / 手柄上看字卡。
- 第 7 段对白开头的“周一，傍晚”、胶片“周日不开放”、菲利克斯“那是后天”归剧情会话。

## 程序会话 · 第三章第一批：序章、第 1～4 段（2026-12-23 PST，分支 `claude/code-ch3-b1-1223-1b4848`，基于 main f5c038d，已合剧情 aa18b51、关卡 213123b、美术 5e5659b，未合 main）

**状态**：代码和美术第一批都接完，A、B 线用脚本按真实按键在浏览器里走过，可以给用户试玩。真人手感还没试过。截图在 `docs/handover/ch3_b1/`（01～03 电脑，04～08 手机横屏 844×390）。

**做了**
- 导演 `src/story/ch3_director.ts`，跳段和续档 `ch3_segments.ts`，场景运行时 `src/scenes/ch3_live.ts`（软时钟、牵手练习、布景占位、面板入口）。第二章 flag 在第三章仍为真，`director.ts` 里每处都先判 `inCh3`。
- 第二章尾声后直接进第三章序章（`GameScene.startCh3`）；第二章通关的旧存档点“继续”也进第三章。旧图物件重置，捡过的不再出现。
- 章节选择加第三章（先选 A / B 线）和 6 个跳段预设。
- 看守巡逻、探照灯（雷恩干扰关 20 s）、软时钟（随检查点回滚，`ROLLBACK_VARS`）、牵手练习、屏息、符号牌、小冲洗、密码锁 1020、`pause_before_s`。
- 撬开水泵房的门 → 铁门对白 → 存档 → “第一批到此为止”字卡 → 标题；再读这个档还是这张字卡。

**和设计不同、要知道的**
- 看守只判当前操作角色，跟随的队友不判（躲藏点只容 1～2 人；同 GDD #41）。
- 铁桶只引来路线最近的那一个巡逻看守，不限距离；地图写的 `noise_radius: 80` 没用（按它的话看守走远了就没反应）。撬门声惊动 64 px 内的看守。
- 叠影目标（#14）只在当前角色处于现实层时改追暗面里最近的队员；当前角色在暗面时不变，免得动到第一、二章的追逐。
- 第 2 段玛琳不在队里，在五金店柜台（照对白）；关卡备忘写的是她已入队。定计划时归队。
- 地图没有泵房出口，撬门设的 `flag_ch3_pump_door_open` 直接触发进门；第二批有隧道图后改走 `exit_outskirts_pump_to_tunnel`（导演已认这个 ID）。
- 主街的皮卡、古斯、孩子按 `flag_ch3_start` 出现，导演在周二把它们收起来。

**接美术时加的**
- 布景表 `src/game/ch3/decor.ts`（物件 → 图、背景像素位置、是否贴地补丁），`ch3_live.ts` 按表画，状态变了才换图；表里没有的实心布景仍画灰盒子。
- 暗房和密码锁面板用美术底图，按钮按 manifest 的 `trays` / `digits` / `keys` 矩形摆（`ch3_modals.ts place()`）。密码锁图上下各裁一条，按键才够大。
- 小地图盖住当前角色时自动变淡（所有章节都生效，主要是手机横屏贴右墙时）。
- 第三章出发后不能骑车（坐皮卡来的），触屏的“骑车”键也收起。

**走查修掉的问题**：周二主街提前出现皮卡；白天南瓜灯亮着；密码锁提示没有底、看不清；被发现时抖镜头会露出没压暗的边；“先不洗”只有 48 px、“改成点一下”只有 12 px 字；手机上小地图盖住东门起点的人。

**在浏览器里走过的**（脚本发真实按键走路、互动，不是人手玩）
- A 线：第二章尾声对白 → 字卡 → 序章 → 第 1 段一次连着走；第 2～4 段从第 2 段预设起连着走：暗房、五金店、格雷家、线索板连线、周三傍晚、上车、潜行、关探照灯、撬门、收尾、再读档。
- B 线：序章 → 第 1 段 → 格雷家；再从第 3 段下半预设起走路障成功和失败，失败那次以迟到状态走到收尾。B 线的暗房、五金店、线索板没重走（和 A 同一套代码）。
- 做错的情况：屏息应答一次；符号牌错两次；暗房放错盘、中途退出、停在显影不动；密码错三次；牵手错过一次。都能接着做完。
- 东门：走路被看守抓到，时钟 53.5 s 回到 28.5 s；连抓三次后剩余时间 +30 s；站着耗到超时，只设 `flag_ch3_gate_late`，莉迪亚离开、门关、还能走；超时后被抓回到超时前，迟到会撤掉。铁桶只引来近的看守；琼调频后能听到换岗消息。
- “继续”：第三章自动存档、第二章中途存档、第二章通关存档（在当前版本的存档上改 flag 做出来的，不是真的旧版本文件）。
- 第一、二章状态下打开 6 张旧图，没有第三章物件、布景、看守、时钟。

**只用脚本造条件的**：第二章尾声的前置 flag 是直接设的（没有从第二章头玩过来）；d20 点数是固定的；手机横屏的面板有三个是直接打开看的，只真点过一次显影盘；时钟琥珀色靠走满时间看到。

**检查（最后一版代码）**：`vitest` 574 项、`tsc`、`build` 通过；`validate_story` 0 错误 104 警告；`check_ch3_stealth` 33 个起始时刻都有路线，最慢 20.75 s；`check_ch3_regress` 通过。

**没测**：真人手感和难度；真手机、真触屏单手操作；手柄；声音；完整的旧版本存档文件；密码错 6 次自动弹开、暗房“交给哈维”、屏息三次自动过（只有单测）。

**下次先做**：等用户试玩反馈 → 第二批（隧道、池厅）。

**总控复核时改的（2026-12-23，浏览器里看过）**
- **披床单的小孩去掉了**（违反致敬边界 chapter3.md §10 第 8 条）：占位图改成普通外套的孩子，`dlg_ch3` 皮卡那段的"床单 / 扮成 / 当自己"三句一起改；加了单测拦这些词。
- 东门 8 个躲藏点原来画着蓝色柜子占位图：通道和货车旁改成木箱 `prop_ch3_crate_tall`（从 `prop_ch3_crates_b` 裁的），场地三处用原有箱堆。
- 第三章现实潜行里，没位置躲的队友出来后自动跟上（`Member.autoWait`），也不再弹"没地方躲"；以前要手动按"等待/跟上"。第一、二章不变。

**要别的会话改**
- 美术：街上的孩子 `npc_ch3_kid` 还没有图，现在是程序画的普通小人，比别的角色粗糙。按关卡 §7.3 画普通孩子，不画变装。
- 现在没有要剧情、关卡改的。`obj_ch3_gate` 的三个目标和 `flag_ch3_pump_door_open` 已按总控授权直接改好。

## 程序会话 · 第三章第二批：第 5～7 段（2026-12-23 PST，分支 `claude/code-ch3-b2-1223-92e4b9`，已合剧情 95bdd4c、关卡 c745609、美术 3733e24，未合 main）

**状态**：从东门撬门起能连着玩到池厅分队，出“第二批到此为止”字卡回标题。脚本发真实按键走过，没有真人试过。截图在 `docs/handover/ch3_b2/`（a1～a9 电脑 A 线，b1～b5 手机横屏 844×390）。

**做了**
- 导演 `src/story/ch3_b2.ts`（第 5～7 段），由 `ch3_director.ts` 转发。撬开泵房门 → 隧道；第一批的结尾存档（`flag_ch3_gate_entered` 已设）读进来也接着进隧道。
- 红灯：规则 `src/game/ch3/red_lamp.ts`（纯函数），运行时 `src/scenes/ch3_lamps.ts`。`off → on → spent`、`charges` 进存档和检查点；点亮后弹分队面板；过灯后才跪；每个 `cp_tunnel_*` 存档前保底 2 瓶汽水。
- 座位罗盘 `src/scenes/ch3_compass.ts`：两个岔口和池厅握手共用。
- 出示面板：规则 `src/game/ch3/confront.ts`，界面 `src/ui/confront.ts`，入口 `Ch3B2.confront(id)`。第三批两轮正式对质在 `confrontations.json` 加条目，换 ID 调同一个入口；失误计数和按失误给的效果已留好（`mode: 'round'`、`counts_misses`）。
- 档案室、红色电话、两条推论、第二次口令；`flag_ch3_archive_done` 只在 `pa_call_2` 之后设。进第三章和进这三张图时补 `clue_1982_bridge_film`。
- 池厅：谈话 → 示范出示 → 握手两种结果 → “不可以” → 投票 → 分队。
- 章节选择加第 5～7 段，A / B 各一条（B 线预设带“迟到”，多一名看守）。三个目标已改指；指引箭头再按进度换（下一盏灯、档案室下一件东西），不会指回走过的灯。
- 特写 6 张接进 `closeups.json`；街上孩子三个配色、技术员两色；隧道三扇锁着的门和灯具不叠通用图。
- 小镇总览和第一章寻路不算第三章的图。

**第三批的接口**：分队后的存档是 `cp_ch3_batch2_end`，`flag_ch3_split` 已设，四人在暗面 `spawn_pool_dark_1～4`，西奥在现实层主座前。第 8 段把 `ch3_b2.ts` 里 `onMapLoaded` 的 `batchEnd()` 换成开场即可。

**和设计、任务单不同的**
- 丹尼尔的卡在隧道里的钥匙门用（地图把门放在那里），不在撬开泵房门时用；`flag_ch3_gate_entered` 也在那时才设。
- 留守的人不用手动叫：前面的人过了灯，3 秒后他到支援点，走近就自动跟上。从暗面出来总是全员一起。
- 牵手时按住不放，牵的人会自动跟着雷恩走（手机单手够用）；正操作雷恩时响口令，会自动换到队友。
- 从暗面出来后看守有 2 秒不看，免得一出灯就被抓。
- 任务单说合并后 `feedback1.test.ts` 会失败两项，我这里合完是全过的（关卡加了 `exit_pool_to_archive`）。隔离还是在代码里做了，测试没改松。

**走查修掉的**：西奥“只能进一次暗面”被抓后没回滚；穿灯过场没完就弹对白；被叠影抓住的同时开对白会锁死操作；手机上分队面板的“出发”要滚动才看得到；出示面板把费恩叫成“穿开衫的男人”；箭头指回泵房。

**在浏览器里走过的**
- A 线：第 4 段东门预设 → 撬门 → 钥匙门 → 两个岔口（一次牵住，一次没牵）→ 三盏灯 → 档案室全部内容（含连两条推论）→ 池厅 → 出示错两次出提示再选对 → 牵住 → 投票 → 分队 → 字卡 → 标题；再点“继续”，还是字卡。撬门是把人直接放到门前做的，东门潜行这次没重走。
- B 线：第 5 段预设，手机横屏，走到第三盏灯（琼留守、第二趟换人、雷恩头痛满后过灯再跪）；第 7 段预设，点选出示、没牵手，到分队。
- 被看守抓、被叠影抓：都回到检查点，灯和趟数还原。
- 存档：第一批结尾存档（在当前版本上改 flag 做的）接着进隧道；隧道中途刷新网页再读，灯、趟数、留守的人都在。
- 没有赫斯的工作证：琼开档案室的门。

**走查时挪开过看守和叠影**：上面 A、B 线过走廊时，为了专看换乘，看守和叠影是去掉的。另外单独带着叠影测了灯 1 → 灯 2：四人连着走、不躲不用能力，11 个出发时机里过了 2 个（辅助减速当时可能已经开着）。能过，但偏难，跟在后面的人容易被抓。关卡脚本的“全部时机可行”是按一个人、会躲柜子算的。

**检查（最后一版代码）**：`vitest` 596 项、`tsc`、`build` 通过；`validate_story` 0 错误 205 警告；`check_ch3_regress`、`check_ch3_stealth`、`check_ch3_b2` 通过。红灯单测把留谁、谁打头、先点哪盏的所有组合都枚举了，每个状态都能走到最后一段。

**没测**：真人手感；真手机、手柄、声音；带着看守走完整条隧道；灯 2 → 灯 3 带叠影；第 6 段 B 预设（和 A 同一套代码）；第 5 段三人以上同时在另一侧时的手动叫人；池厅谈话中途读档（代码按已完成的部分接着播，没实走）；第一、二章只跑了单测和关卡回归脚本，没有在浏览器里重走。

**要别人改 / 定**
- 用户试玩时重点看暗面走廊难不难。嫌难的话，请关卡把 `path_tunnel_d1/d2` 缩短或在端点多停一会儿。
- 剧情：`validate_story` 有一批“没有被引用”的警告，是因为它不扫 `ch3_b2.ts` 里拼出来的对白 ID，不是漏接。
- 美术：隧道里的汽水还是通用小方块图。

### 第三章第二批：总控复核时改的（2026-12-23 PST）

- **暗面走廊变好过**：两只叠影的巡逻改成“在南边壁龛里停久一点，再出来走一趟”（`path_tunnel_d1/d2`，路径加 `routed: true`，表示中间靠寻路走，校验只查端点）。上文“11 个时机过 2 个”已过时。浏览器实测，四人连着走、不看叠影就出发：灯 1 → 2 是 16 个时机过 11 个，灯 2 → 3 是 15 个过 11 个（每秒一个时机）。等叠影回壁龛刚停下就走，实测都能过。
- `check_ch3_b2.mjs` 加了“四人排成一队”的检查：每段至少要有连续 2.5 秒的安全出发时间。
- 隧道的躲藏点不再叠通用蓝柜子，直接用背景里画好的木箱和铁柜。
- 应急灯从红光改成白光，免得和红灯门混淆。
- 档案室和池厅的环境光调亮一档（`time_of_day` 从 `night` 改 `evening`）。
- 池厅谈话镜头上移一格，费恩的头不再被画面顶边切掉；进厅旁白时镜头先扫到池子（新增 `cam_pool_real_wide`）。
- 列表的白色系统滚动条改成暗色细条（改完没有单独截图看）。
- 单测加 2 项（躲藏点贴图、壁龛停留）。

**补测过的**：池厅谈话中途存档 → 刷新 → 继续，从出示面板接上；牵住和没牵住两种结果；出示错一次再选对；第 6 段 B 预设开场和四件可查的东西（录音和电话没在 B 线重走）；灯 2 → 灯 3 带叠影。
**测法说明**：叠影测试是用脚本把四个人摆到灯下、把叠影放回起点再计时，不是真人操作；中途读档的存档也是脚本在出示面板打开时写的。

---

## 第三章第三批：第 8、9 段和尾声（2026-12-23 PST，分支 `claude/code-ch3-b3-1223-1a5c5c`）

从第 7 段末分队起，能连续玩到“第三章 完”、章末回顾、学校走廊的最后一个镜头，然后回标题。A、B 线都走到了结尾。没有合 main。

**做了什么**
- **主流程** `src/story/ch3_b3.ts`（`Ch3B3`）。走到哪一步只看 flag 和变量（规则在 `src/game/ch3/pool.ts`：`poolStage` / `finaleStage`），所以被抓、刷新、读旧存档走的是同一条接续路。
- **池厅运行时** `src/scenes/ch3_pool.ts`：广播叫名、误答引来最近的叠影、池底减速、阀门条和“该谁了”。
- **点名** `src/ui/roll_call.ts` 读 `roll_call.json`；胶片带、薄膜、曝光灯在 `src/game/ch3/decor.ts` 里画。
- **阀门**：四步任意顺序，做完一步存一次。铁钩没打下来之前石子用完马上补到 3 颗；停电机不耗手电的电。
- **第 9 段、尾声**：隧道 → 外围 → 门廊 → 后屋 → 照片 → 回顾 → 最后镜头，都是过场。旧图由脚本改成夜里。通关后 `flag_ch3_gates_dead`，红光点失效，学校暗房那盏除外。
- **章节选择**加了第 8 段、第 9 段、尾声（各 A / B）。第三章的名字从开发用的叫法改成“第三章：点名”。
- **关卡授权改的一处**：`door_pool_service` / `col_pool_service_door` 改成 `flag_ch3_ezra_freed` 后才开，已用 `build_ch3.mjs` 重建。
- 单测 `src/tests/ch3_b3.test.ts`：对质失误 → flag → 叠影数、阀门 24 种顺序、点名计数、旧存档接续、广播误答。

**和设计、任务单不同的**
- 停池后点名自动开始，不用再走到 `trg_pool_roll_call`；目标仍指向它。
- “别应声”的小标用文字加表情符号，没有对应的美术图。
- 可选调查点只挂在薄膜和胶片带上；薄膜、带子以外的没做。
- 点名时给薄膜和七条带子各补了一圈微光，不补就太暗。
- 外围排水口在地图最下边，对白框会盖住人，那一段镜头往下多看 5 格（框后面是黑的）。
- 最后一个镜头里，奥提斯停在门边 20 px 处，免得挡住门缝的光；走廊里的“!”和暗房红光点的图标收掉。

**在浏览器里走过的**（桌面；推帧，不是真实时间）
- A 线：第 8 段 A 预设 → 回标题，叠影没有挪开。第一轮答错两次（3 只）、第二轮全对（1 只），点名答错两次，照片选“不定”。
- B 线，手机横屏 844×390 到休会、之后桌面：两轮都答错两次（各 3 只叠影），能过；误答广播被追到、被抓、回检查点；雷恩头痛满后还能停电机；停完电机后被抓，那一步留着；阀门中途和点名第 4 个时各刷新一次再读档，都接得上；照片选“定”。
- **旧存档**：把 main 上第二批的版本（56e99e5）单独构建出来，在里面跑到结尾字卡，用它写的存档在新版点“继续”，直接接第 8 段。
- 新版从第 7 段投票连着进第 8 段；阀门换顺序（转阀 → 听 → 停电机 → 打钩）、全员手电没电、石子为 0。
- 第一章开头、第二章第 3 段、“尾声 A”预设能打开。通关档再读一次，会重放最后镜头再回标题。

**检查**：`vitest` 616 项、`tsc`、`build` 通过；`validate_story` 0 错误（341 警告，多数是它不扫程序里拼的对白 ID）；`check_ch3_regress` / `stealth` / `b2` / `b3` 通过。

**没测**
- 真人手感、真手机、手柄、声音。走位是脚本寻路，不代表玩家第一次就能过；“两轮都答错”那条路只各走通一次。
- 分队之前的部分没有从序章连着走；上面的 A 线是从第 8 段预设开始的，“投票 → 第 8 段”另外单独接过，投票由脚本触发。
- 在第 9 段过场中途刷新；24 种阀门顺序在游戏里只走了两种，其余靠单测；“第 9 段 B”“尾声 B”预设没有单独点开（B 线结尾是连着走到的）。
- 手机上的第 9 段、照片和回顾没有截图看。

**要别人改 / 定**
- 用户：试玩时重点看两轮都答错时难不难，以及外围那段下方留黑能不能接受。
- 美术（可选）：“别应声”小标的图。
- 剧情（可选）：`validate_story` 可以加扫 `ch3_b2.ts`、`ch3_b3.ts`，去掉那批误报。

截图在 `docs/handover/ch3_b3/`：01 池沿、02 阀门区、03 点名、04 休会（手机）、05 灰色药液、06 门廊、07 后屋、08 照片（不定）、09 最后镜头，`m1`～`m3` 是手机横屏的对质、阀门、点名。其中 02、03、05、07、08 是调灯光之前截的。

### 第三章第三批：总控复核时改的（2026-12-23 PST）

- **修了一处锁死**：队友被抓的同一刻，如果正好有过场对白在播（例如刚做完一步阀门），回滚会把对白关掉，过场永远等不到它播完，整个游戏动不了。现在 `GameScene.caught` 先作废那段过场再回滚，做完的步骤留着。这是通用代码，前两章同样受益。
- **两轮对质都切镜**：设计要求对质时看得到西奥和费恩，原来画面停在暗面四人身上。现在淡出 → 现实层池厅（`cam_pool_real_talk`）→ 谈完淡回暗面（`Ch3B3.cutTo`）。
- 屏幕白边只留在预告的 1.5 秒里，切镜前收掉。
- 第 9 段三个隧道镜头往东挪 2 格，领头的西奥不再被右边切掉。
- 过场里不再弹“雷恩可以喝汽水”；第 9 段和尾声的地图上不画“!”。
- 单测加 2 项，共 618 项；`tsc`、构建、剧情校验（0 错误）、四个关卡自检重跑都通过。

**补测过的**（手机横屏 844×390，脚本推帧）：A 线第 8 段从头走到标题，第一轮错两次、三只叠影都在，四人队伍一次走到坡道（阀门四步是直接设标记完成的）；第 9 段过场中途刷新能接上；“第 9 段 B”“尾声 B”入口走到标题；照片（定影）、回顾、最后一镜；通关档点“继续”重放最后一镜再回标题。

**截图**：删掉调灯光前拍的 02、03、05、07；`m1`～`m7` 是复核时重拍的手机横屏图。上文“没测”里关于第 9 段刷新、B 线预设、手机上的第 9 段和照片，以这里为准。

## 第三章实机测试修复（2026-12-24 PST，分支 `claude/ch3-playtest-fixes-1224`，基于 main 9dc762a，已合 `claude/playtest-ch3-1223`，未合 main）

编号是 `docs/handover/playtest_2026-12-23/README.md` 里的编号。截图在 `docs/handover/ch3_playtest_fixes/`，文件名开头就是编号。

**A 找不到路**
- #1 池厅：`trg_pool_fenn_talk` 往北扩到 y5（现在 x19–29、y5–11）。从北边走到费恩正下方就开始谈话，站位和镜头和原来一样。
- #2 后屋：第三章里有线索能连时，对墙上的线索板按 E 直接打开；没有就还是原来的闲话。判断只写在第三章的 `Ch3Director`，第一、二章不走这里。
- #3 暗房、#4 五金店：`obj_ch3_prepare` 多了两步（拿到胶卷 → 三只盘子；听完账本 → 工具箱）。步骤的 `until` 现在可以写 `item_`、`clue_`，直接从存档现有的东西算（`guide_runtime.stepKeyDone`），不加新标记，所以走到一半的旧存档读进来也对。

**B 东门探照灯**
- `emp` 配置多一个可选字段 `range_tiles`，只有 `searchlight_ch3_yard` 写了 8；其他电器还是 5 格。看守路线、光束、倒计时没动。
- 站在光照外的 (32,11) 能选中灯；读条 1 秒，关 20 秒后自己亮。
- 重测（脚本，出发时机随机错开 0～60 秒，都用上了关灯）：

| 走法 | 成功 | 说明 |
|---|---|---|
| 看准时机：前面两格有人看着就先等 | 14 / 14 | 停下关灯的位置在 5 个点里随机，走到过离灯 8 格外的就再走近一格 |
| 粗心：只看看守朝向，不管前面有没有视线 | 11 / 13 | 2 次都在南边巷道 (25,15) 被场地看守看见 |

- 报告里是 5/10。两边脚本的走法不一样（报告是站在 (33,9) 等灯转开，这次是在 (24,8) 一带关灯再过），所以提高的部分不全是射程的功劳。“看准时机”的脚本读得到看守的准确视线，真人会低一些。
- 高于 8/10，没有动别的数值。

**C 小毛病**
- #5 先播对白再给照片，已经有就不给：只提示一次“获得”，数量是 1，不再弹“装不下了”。
- #6 打完电话后目标变成“都查到了：打开线索板，把线连起来”。
- #7 连完后线索板标题马上变回“线索板”。
- #8 当前角色是最左边那个时，表盘往下让到名字下面。
- #9、#14 `Hud.layoutBottom`：按键说明、互动提示/进度、字幕叠住时，后面的往上让；没叠住就不动。第一、二章共 6 段加东门，用长字幕和长提示查过，都不重叠。
- #10 确认框加了底色和边框。
- #11 触屏对质、分队面板的说明文字往右让开方向键。
- #12 触屏文字：对质、分队、阀门三种面板，加上征求同意的菜单，只改第三章。
- #13 转阀门时写“转阀门中”，别的长按不变。

**检查**：`vitest` 634 项（新增 `src/tests/ch3_playtest_fixes.test.ts`）、`tsc`、`build` 通过；`validate_story` 0 错误（341 警告）；`check_ch3_stealth` / `b2` / `b3` 通过。`check_ch3_regress` 默认和 origin/main 比，会报 `searchlight_ch3_yard` 的 `emp` 和 `note` 两处而退出 1，就是上面 B 的改动；和第三章地图之前的提交 f5c038d 比是通过的。合进 main 后默认比较也会通过。检查脚本没改。

**怎么测的**：浏览器 844×390，脚本按键、推帧。A 类从“第 2 段 三处调查”“第 7 段 A 池厅”预设开始，照游戏里的箭头目标走。#3、#4 在走到一半时存档再读，目标都对。#8 的头痛值、#11 的分队面板位置、#13 的阀门进度是直接设好状态截的图。测完浏览器存档已还原。

**没测**
- 真人、真手机、手柄、声音。
- 用修复前的版本写的存档没有实际读过；#3、#4 不依赖新标记，单测和本版中途存读都对。
- 触屏下征求同意菜单的那行字没有截图。
- B 线没有重走。

**新发现，只记不改**
- 场地看守能隔着集装箱看见南边巷道的人：东门的集装箱是 `blocker`，只挡走路，`WorldMap.lineClear` 只看瓦片碰撞。粗心走法的两次被抓都是这个原因。建议让视线也算上 `blocker`，改之前要确认别的地图没有靠它“看穿”的地方。`check_ch3_stealth` 把集装箱当成挡视线，和游戏不一致。
- 雷恩瞄准时按 Esc 会直接弹出暂停菜单，关掉菜单后还在瞄准，人走不动。第二章用的是同一段代码。

## 第三章第二轮修复（2026-12-24 PST，分支 `claude/ch3-playtest-fixes2-1224`）

依据是 [playtest_2026-12-24](playtest_2026-12-24/README.md) 的第 8、9 条和新问题 A、B、D。截图在 `docs/handover/ch3_playtest_fixes2/`。

**1 看守隔着集装箱看见人**
- 地图数据里标了 `blocks_sight: true` 的 `blocker` 或物件才挡视线（`WorldMap.sightBlockerAt`，`lineClear` 会查）。缺省不挡，第一、二章没有任何对象标它。
- 东门标了 17 个：集装箱 5 段、货车厢、三处箱堆的右半（以上是 `blocker`），以及箱堆左半、货车厢后面、壁龛里的 8 个躲藏点。以前货车厢和箱堆在游戏里也都不挡视线，只有自检脚本以为它们挡。
- `col_ch3_east_seal` 不标：那一格画面上没有东西，看守和灯也照不到。铁丝网是瓦片层的实心格，本来就挡，这次没动。
- 隧道：钥匙铁门、档案室门标了，都是整扇铁门。泵房外门不标，门后面没有地方。档案室、池厅的门不标，那两张图没有看守。
- `check_ch3_stealth` 改成读同一个标记，不再自己假设；结果和以前一样，33 个起始时刻都走得通。
- 看守视野的扇形逐条射线画，碰到墙或挡视线的东西就停（`Watcher.viewShape`）。只在第三章这样画，第一、二章照旧画整个扇形。
- 西奥的【标记】也用 `lineClear`：现在隔着集装箱标不到，会提示“看不到那里”；门本身标得到，走出西缺口就能标场地的铁桶。

**2 瞄准时按暂停**
- 雷恩瞄准、读条时，Esc / P / 手柄 START / 触屏右上角都先取消，不弹菜单，不涨头痛。弹弓和标记本来就能取消，相机不变；调频读条时按暂停会正常弹菜单，关掉后接着走完，不算同类问题，没改。
- 触屏：雷恩瞄准和读条时，右上角的 ☰ 变成醒目的“取消”；弹弓、标记的“返回”也改写成“取消”。
- 底部提示分键盘和触屏两套（`aimPrompt`、`channelPrompt`），第一、二章的弹弓和标记也用它。

**3 读档后的看守**（只管第三章的现实层看守）
- **手动存档**：没有用“3 秒看不见”，改成存下看守和探照灯的状态（`SaveData.watchers`，可选字段）。原因是看守每次读档都回起点、再加 3 秒安全，反复读档就能一段一段走过去。现在读回来和存的那一刻一样，被盯了多久也照旧。为了让人看清楚，看守先停住，玩家一动就继续，最多停 3 秒。
- **回检查点、自动存档、旧存档**（没有看守数据）：看守从起点走，给 3 秒安全时间，离开 4 格就提前结束。跑步 3 秒能跑近 20 格，不限距离就能从看守眼前冲到下一个检查点。
- 画面：安全时间里当前角色一明一暗；两种情况下视野都画成灰蓝色，并提示一句。
- 看守正看着当前角色时，手动存档变灰：“看守正看着这边，躲开了再存”。不然会存出一读就被抓的档。
- 数值在 `tuning.json` 的 `watcher_extra`：`return_grace_s`、`return_grace_tiles`、`load_hold_s`。

**4 超时后的目标**：时钟超时后写“窗口关了：躲开看守，到水泵房去”（`Ch3Director.guideText`）。存读以后还在；一来就迟到的那种也一样。被抓后时钟退回超时之前，文字也跟着退回。

**5 莉迪亚的台词**：路障失败时说“二十一点十分已经过了。我只能放这一次。”。做法是给普通台词节点加了 `require_flags` / `skip_if_flag`（条件写法和选项、地图对象一致），不满足就跳到 `next`。现在只有这两句在用。`validate_story` 还不会检查节点上的这两个字段里的 flag 拼写。

**东门重测**（脚本，出发时机随机错开）

| 走法 | 改之前 | 这次 |
|---|---|---|
| 看准时机（关灯） | 14 / 14（上一轮） | 11 / 11 |
| 粗心（关灯，不看前面有没有视线） | 11 / 13（上一轮） | 11 / 11 |
| 不躲不等、不关灯，走路直走 | 3 / 16 | 13 / 22 |
| 不躲不等、不关灯，跑步直走 | 3 / 12 | 4 / 16 |

- **直走变容易了，请总控定**：以前直走多半是在南边巷道被场地看守隔着集装箱抓住的，现在这种抓法没了，剩下的靠运气躲过巷道看守和探照灯。没有动别的数值。
- “改之前”的直走是在新版里关掉集装箱遮挡跑的，不是旧构建。脚本走的是最短路，第一次来的真人不会这么走。
- 粗心走法另有 3 次没算进表里：脚本关灯后等过场时机等了 30 秒没等到，自己放弃的，没有被抓。

**实测**（浏览器 844×390，脚本按键、推帧）
- 第 1 条：站在 (26,15)、(25,14)，场地看守从 (26,3) 走到第 11 行再折回，一直没被看见。站在 (26,8) 没有遮挡，照样被抓。把标记撤掉再站 (26,15)，看守到第 10 行就看见并抓住，说明确实是标记起的作用。
- 第 2 条：东门键盘（Esc、P、Backspace、读条中 Esc）和触屏都测了；第二章主街键盘 Esc 和触屏都测了。每次取消后都能走、头痛没涨。
- 第 3 条：巡逻看守在第 18 列时，人在 (28,16) 存了再读，看守、灯的位置和存的时候一样。站着不动 3 次，都是看守停 3 秒后按原路线走回来，约 6.7 秒后被抓；马上走进壁龛 3 次、往东退 2 次，都没被抓。在看守正前方一小步一存一读，试了两种步长，都被抓，过不去。探照灯灭着时存读，剩余秒数一样。
- 第 4、5 条：东门超时、存读；路障掷出 3 失败，一路走到莉迪亚说完。

**检查**：`vitest` 652 项（新增 `src/tests/ch3_playtest_fixes2.test.ts` 18 项）、`tsc`、`build`、`validate_story`（0 错误、341 警告）、`check_ch3_stealth` / `b2` / `b3` 通过。`check_ch3_regress` 默认和 origin/main 比会退出 1，17 处全是东门第三章对象新加的 `blocks_sight`；和第三章地图之前的 f5c038d 比是通过的。检查脚本没改。

**没测**
- 真人、真手机、手柄（START 和 Esc 走同一个动作，只看了代码）、声音。
- 旧版本写的存档没有实际读过，是把新存档里的看守数据删掉来代替的。
- 隧道里读档、回检查点没有单独走，只看了视野画得对。
- 时钟是直接拨到快结束的，没有等满 180 秒。

**新发现，只记不改**
- 弹弓的石子能飞过集装箱：石子只看瓦片碰撞（`updateProjectiles`），不看 `blocker`。只看了代码，没有在游戏里试。

---

## 第二章序章《红灯之外》+ 小修（2026-12-27，分支 `claude/ch2-prologue-1227`，没有合 main）

**序章怎么串的**
- 规则 `src/game/ch2/prologue.ts`，剧情 `src/story/ch2_prologue.ts`，画面 `src/scenes/ch2_prologue_live.ts`。`Ch2Director` 在 `flag_ch2_prologue_active` 且没有 `flag_ch2_start` 时，把所有事件交给序章，第 1 段的事件不会提前触发。
- 入口：第一章通关存档点“继续”、章节选择第二章、跳段列表第一项“序章 红灯之外”。`ch2_seg1` 还能直接进。已有 `flag_ch2_start` 的存档不补播。
- **状态交接**：进序章前，先把“第 1 段开头”的整份状态存进 `StateData.prologue_base`（存档也带着它），序章用一份空状态跑。序章结束时清掉一切，拿回这份状态，只多两个 flag：`flag_ch2_prologue_done`、`flag_ch2_prologue_emp_done`。游戏时间和对话记录接着算。
- 每一场演完才写 `ev_ch2_pro_*`，再存检查点；演到一半退出会从那一场重演。序章里可以手动存档。
- 门禁头痛 35 → 55（`strain_override` 原样加，不打折）。只有 `map_northridge_outskirts.json` 变了，所以 `check_ch3_regress` 会报这扇门的 2 处差异（数值和备注），是预期的。
- 对白：door 拆成 `dlg_ch2_prologue_door` 和 `dlg_ch2_prologue_door_open`，标题拆成 `dlg_ch2_prologue_title`，文字没动。头痛那句按总控给的改。池下插图原来写的键 `cg_ch2_prologue_pool` 在素材表里没有，改成 `cg_prologue_wren_ezra_film`。

**顺手处理的（不做就玩不通）**
- 横墙、电子门、铁丝网、排水口、应急灯在暗面背景里都没画，玩家会撞上看不见的墙。现在借用外围两张背景和第三章的排水口图，应急灯用代码画。
- 触屏摇杆推得稍微斜一点就对不准一格宽的门。`tryMove` 改成操作的角色偏斜约 20 度以内也自动对准，**所有地图都生效**；键盘不受影响。

**小修（各自一个提交）**
1. 石子飞过集装箱：复现了，已修。只挡标了 `blocks_sight` 的，按脚下到目标的直线算。
2. 选人菜单小字：雷恩头痛 ≥ 80 才出现，844×390 放得下；开始掷骰就收起。
3. 第 6 段：本来就不拦人，推论在哪都能连，不影响主线。走到图书馆门口提示一次；还没看挂历时改提挂历。
4. 暗房放大机：**没复现，没有改**。雷恩按 E 会说“一台放大机，灯座裂了”，目标栏写着“让琼修好放大机的灯座”。放大机要等雷恩看见西奥身后的东西以后才出现，在那之前按 E 确实什么都没有。
5. 琼和雷恩重叠：复现了（图书馆和暗房都有），已修。

**测试**
- vitest 673 条通过，tsc、build 通过，validate_story 0 错误，check_ch3_stealth / b2 / b3 通过。
- 浏览器（1280×720，真实按键）：第一章 B 线通关存档 → 序章 → 第 1 段；章节选择进序章；池下之后刷新再继续；开门后手动存档、刷新、读档；第二章第 3 段和第三章东门的存档不补播。844×390 只用摇杆和按钮走完序章。截图在 `ch2_prologue/`。

**没测**
- 真手机。触屏是在电脑浏览器里模拟的。
- 声音没听（哨音只确认了头痛值到 55）。
- 浏览器里没有从 A 线存档进序章，A 线只有单测。
- 演到对白中间时刷新，没有在浏览器里试。
- 触屏对准门口的改动，只在序章里试过。

**待主会话裁决**
- 序章要不要专门的美术：暗面横墙、电子门、应急灯。以斯拉在池子里的图是第一章的低清图，和现在的画风差得明显。
- 第 1 段落地灯那句【干扰】教学和序章重复，要不要删或改短。
- 选谁出面的菜单，掷骰出结果后在 844×390 上高出屏幕 6 像素。

### 序章收尾（2026-12-29，分支 `claude/ch2-prologue-polish-1229`，没有合 main）

- 第 1 段落地灯的【干扰】教学只改了文字，去掉和序章重复的按键说明；节点和 flag 没动。
- 从章节选择直接跳“第 1 段 后屋”（没玩过序章）时，仍看得出怎么用：触屏按钮写着“干扰”；键盘左下角写着“R 能力”（不是“干扰”两个字），按下去以后提示栏有“方向键 换目标　R/E 放出干扰　Esc 取消”。
- 检定面板：触屏下把骰子收小（`style.css` 的 `body.touch-ui .chk .die`），电脑没有改。844×390 掷骰出结果后离屏幕底：费恩（五人、两行说明、带头痛小字）原来超出 6 像素，现在留 25；玛琳加值全满 25；第三章路障 43；第一章警长 90。

**待主会话裁决**
- 1280×720 上，费恩这一种情况掷骰后也超出屏幕底 12 像素：文字都在，底边框被裁。任务要求电脑的样子不变，所以没动。要修的话，把上面那条规则的 `body.touch-ui` 去掉就行，代价是电脑上所有检定的骰子都变小。

### 序章接新图 + 检定两处老问题（2026-12-30，同一分支，没有合 main）

**新图**（画法在 `src/scenes/ch2_prologue_live.ts`，借背景拼砖墙和门的代码已删；铁丝网、排水口没动）
- 以斯拉：两场共用 `src/story/ezra_film.ts`。比站位点高 22 个世界像素，不压住西奥的头，也不伸进对白框。平时第 0 帧；`EZRA_SPEAK` 里写的几句换第 1 帧，过了就换回。不循环，不浮动。
- 哪几句抬手：序章是说口型的 n4；第一章没有说口型的句子，用在他抬手画符号的 pool_005。**序章 n4 时整屏插图还在，玩家看不到这个姿势。**
- 第一章池下：对白期间镜头往上移 18 个世界像素，免得他的头被顶上的“红光门”计时条压住；演完回到西奥身上。
- 电子门读卡器的红灯用图里画的，代码只加一圈一明一暗的光。
- 应急灯改成一秒闪一下（原来 1.6 下），亮的时间比暗的长，一屏四盏会有同时亮的时候。
- 门前的灯从 (22,12) 挪到 (24,12)。`check_ch3_regress` 只报这一处。

**检定**
- `bonus_items` 里 `clue_` 开头的查线索，面板显示线索标题。全项目只有玛琳的检定（A、B 线各一份）写了线索。+5 封顶不变。
- 面板在掷骰开始时量一次高度，离画面底不到 4 个世界像素才把骰子收小。触屏一直用小骰子。1280×720 离底：费恩 44，玛琳五人加值全满 44（都收小）；第三章路障 21、第一章警长 107（和以前一样）。844×390：费恩、玛琳全满都是 25。

**没测**：真手机；声音；B 线玛琳检定没在浏览器里走（只有单测）；玛琳“加值全满”是直接打开对白测的，正常流程里走的是四人、没有标记。
