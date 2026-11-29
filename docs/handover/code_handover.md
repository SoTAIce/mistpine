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

## 第五轮（暂停）· 第一章打磨（2026-11-29，云端程序会话，分支 `claude/code-ch1-polish`）

> 总控通知用量接近上限，按要求暂停。已合并 `origin/claude/p0-ch1-wrapup`（GDD #43、#44）。还没开 PR。

### 已完成（`npm run build`、`npm test` 30 项都通过，生产构建 + `?testkit` 实测过）
1. **晾挂底片对象精灵**（`src/game/world.ts` 的 `OBJECT_SPRITES`）：`tiles_dark_hanging_film` 当对象精灵画在 `inspect_school_dark_hanging_film` 处，底边对齐所在格底边、按底边排深度，只在暗面层显示，代替通用"调查"标记。未调查：播 `_sway_highlight`，另有一层 ADD 混合、28% 透明的副本画在黑暗遮罩上面，暗处也隐约看得见。调查后：换 `_sway`、透明度 0.85，微光去掉（`setObj` 不带 view 时也会刷新）。实测提示"E 调查"、对白、追逐都正常。
2. **跳段残留**：`Director.reset()` 现在调用 `GameScene.clearTransient()`：`time.removeAllEvents()`、`tweens.killAll()`、相机 `resetFX` 并移除 FADE 回调、取消穿越过场、清 `crossing/catching/transitioning`、清对讲机排队、`hud.clearTransient()`（toast、字幕、字卡、白屏）。导演加了 `epoch`：旧过场的 Promise 被续上时不再往下执行，也不会错减 busy。实测：4.4 调查底片后 600 ms 内跳到 6.3，旧的 scriptedChase 没触发；toast 和字幕跳段后清空。
3. **#43 检查点**：`crossGate` 不再生成 `cp_<gate>_<layer>`，只 `updateTriggers()`；删了 `director.autoCheckpointOnCross`；4.4 逃回、返回对白结束后设 `cp_school_darkroom_back`。`src/core/checkpoints.ts` 导出 `CH1_CHECKPOINT_IDS`（15 个）和 `checkpointWarning`，第一章地图里设表外 ID 时（开发模式或 `?testkit`）控制台警告；单测核对进图表、地图触发区、director 里写死的 ID。实测 4.2→4.4 逃回依次是 school_yard → school_dark_entry → school_classroom → school_darkroom_back；小屋往返是 dark_forest_entry → forest_cabin。
4. **#44**：`abilities.json` 弹弓 `faulty_lamp_flicker` 14；`useAbility` 进入弹弓瞄准时自动锁定朝向 ±45°、射程内最近的灯/坏灯/开关/noise_target（`slingshotAutoLock`）；`updateProjectiles` 改成按本帧线段检测命中。验收：6.3 分头后等 0/5/10/15 s 再打灯，四次都是第一发命中、两只都到灯下、`radio_felix_lamp_lured` 都播了。
5. **穿越过场"底片曝光"**（`src/game/layer_fx.ts`，曲线在 `src/systems/layer_curve.ts`，有单测）：WebGL PostFX 只在穿越期间挂在主相机上。前半程画面反相成带橙色片基的底片、起颗粒和划痕、片门跳一下；中点整屏"曝光"（进暗面暗红、回现实偏白），此刻换层；后半程新的一层从曝光色里显影出来。总时长仍是 `gate.cross_time`（1.5 s），回调时机（中点换层、结束时 updateTriggers/onGateCrossed）不变。Canvas 渲染时退回原来的淡入淡出。截图检查过两个方向。
6. **顺手修的 bug**：`beamAt` 的遮挡起点是手的高度，贴着北墙站时手落在墙格里，整条光线被判成被挡（4.3 苔藓走廊上沿照不开苔藓）。现在手所在格是墙时改从脚下算遮挡。

### 进行到一半：最终完整通关
- 修复后从标题重跑，关无敌，**跑到第 4 段结束（4.4 逃回现实暗房）被抓 0 次，游戏时间 202 s**，第 5、6 段和尾声还没跑。
- 修复前的第一次完整通关（只有 1、2、4 项改动，#43/#44 之前）：通关到"第一章 完"，**被抓 1 次，游戏时间 8 分 25 秒**（脚本中途有等待和调试，计时偏长）。被抓发生在 6.3：我在两只叠影到灯下后又多等了 10 s 才派西奥去池下，叠影已回到 SEARCH 在池子附近。当时没装抓捕记录，不知道被抓的是谁；之后用同样的时机重放 5 次都没复现。#44 之后窗口变长，可以在下一轮完整通关时重点看。
- **继续的方法**：`tools/playthrough/`（不参与构建）。`npm run build` → `npx vite preview --port 4173 --host 127.0.0.1` → `NODE_PATH=$(npm root -g) node tools/playthrough/driver.cjs &`（Playwright，开 HTTP 9555）→ `./e.sh "$(cat helpers.js) $(cat full.js) return 1"` → 依次 `./e.sh 'return await full.title()'`、`prologue`、`seg1` … `seg6`。`catchLog` 记录每次被抓的人、位置和叠影状态。`seg63.js`、`lure.js` 是 6.3 的单独测试。跑之前先 `localStorage.clear()` 再 reload。

### 没验证过
- 过场在真机 GPU 上的观感和性能（只在 headless SwiftShader 截图看过）；Canvas 退回分支没实际跑。
- 修复后的第 5、6 段和尾声的完整通关；6.3 修复后的被抓情况。
- 4.4 聚光解法在这一轮没重测（这一轮的冲刺解法 0 次被抓）。

### 待主会话裁决
- 晾挂底片的"遮罩上微光"是我加的提示（暗面的规则是只有光区、红光点、声波、叠影头部始终可见）。如果觉得破坏规则，把 `world.ts` 里 `decoGlow` 去掉即可。
- **还没做**：总控转达的第 4 项"`caught()` 里的 `flag_faded_<char>` 记在被抓的人（`m.id`）身上，现在记在当前角色身上"。消息在暂停通知之后才读到，按暂停要求没有动手。改动在 `GameScene.caught` / `restoreCheckpoint` 附近，很小。
