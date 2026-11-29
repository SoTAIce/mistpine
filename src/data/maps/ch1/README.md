# 第一章正式关卡地图（关卡会话）

所有地图都由脚本生成，**不要手改 JSON**（会被覆盖）。改布局请改 `src/tools/levels/maps/*.mjs`，然后：

```
node src/tools/levels/build_ch1.mjs            # 生成并自检（可重复运行）
node src/tools/levels/build_ch1.mjs --preview  # 另外打印每张图两层的 ASCII 预览
```

自检内容：每层从入口 BFS 的可达性、所有交互对象是否站得到旁边、出口指向的地图/出生点是否存在、叠影巡逻线按 14×8 碰撞框是否穿墙、巡逻节点是否落在安全区里。失败时退出码 1。

格式：Tiled JSON（orthogonal、CSV、tileset 内嵌，图片路径相对本目录，可以直接用 Tiled 打开查看）。图层和对象严格按 data_schema §10。tileset 名 = manifest key，暗面层由 WorldMap 自动换 `_dark` 图集。

## 1. 地图清单

| 地图 ID | 尺寸（格） | 对应段落（chapter1 / slice_flow） | 暗面层 | 出入口 |
|---|---|---|---|---|
| `map_backroom` 火箭街机厅·后屋 | 20×12 | 第 1 段；第 5 段后半（等冲洗、线索板）；尾声 | 有，但第一章不进入（只出现在尾声照片里） | 后门 (3,11) → 主街 `spawn_from_backroom` |
| `map_main_street` 主街 | 64×20，可骑车 | 第 2 段；第 5 段前半 | 有，不可进入（汽水招牌 `unstable`，只能窥视/拍照） | 街机厅门 → 后屋；照相馆门 → 照相馆；五金店门 → 五金店；西端 → 格雷家（需 `flag_gray_house_unlocked`）；东端 → 学校；东北土路 → 松林边缘（需 `flag_deduced_tower`） |
| `map_photo_shop` 派克照相馆 | 20×12 | 第 2.2 段；第 5.1 段（交胶卷） | 有，不进入 | 前门 → 主街 |
| `map_hardware_store` 赫斯五金店 | 20×12 | 第 2.3 段（可选） | 有，不进入 | 前门 → 主街 |
| `map_gray_house` 格雷家 | 40×26 | 第 3 段 | 有，不进入（卧室墙上有粉笔"水滴"，供 `photo_ezra_room` 冲洗用） | 东端马路 → 主街 |
| `map_school` 雾松镇初中 | 56×40 | 序章（只用暗房）；第 4 段全部 | **有，第 4.3–4.4 段** | 前院西端 → 主街。红光点 `gate_school_darkroom` |
| `map_forest_edge` 松林边缘 | 48×36，可骑车 | 第 6.1 段（现实）、6.2 段（暗面）、6.3 追逐终点 | **有** | 南端土路 → 主街；北端土路 → 北岭外围（现实被铁丝网挡住；暗面需 `flag_reply_key_sent`）。红光点 `gate_forest_cabin` |
| `map_northridge_outskirts` 北岭外围 | 40×22，可骑车 | 第 6.3 段 | **只玩暗面**（现实层按第二章布局摆好，第一章到不了） | 南端土路 → 松林边缘 `spawn_from_outskirts` |

学校暗房、伐木小屋分别是 `map_school`、`map_forest_edge` 里的房间（不单独成图），这样红光点两侧和潜行区在同一张图里。

### 各图要点

**map_school**（核心潜行段，坐标是格）
- 4.1 两条进法：① 正门 (26,27)，奥蒂斯站在 (26,29) 挡门，对话放行；② 绕南侧土路（y36–37，离奥蒂斯 ≥ 7 格，在视野外）到体育馆侧面 (40,31)，弹弓打铃 `noise_school_gym_bell` (43,28)（距离 4 格），或躲在灌木 `hide_school_yard_bush` (34,30) 等他转头，从侧门 `door_school_gym_back` (30,27) 进体育馆 → 南走廊。侧门在奥蒂斯朝右时的视野边缘（4.5 格、偏 27°），所以不打铃也能靠时机溜进去。
- 4.2 暗房 x20–26 y14–18：水槽 (24–25,14)，红光点 (25,15)，放大机 (21,14)，显影盘 (20–21,18)，可标记地砖 (22,16)，拍照点 (22,13)，回声点 (23,16)。
- 4.3 暗面顺序：暗房 → **a** 南走廊东段（x17–27，无叠影）→ **b** 两道感光苔 x16、x9（中间隔 6 格，中间有电池 (12,20)）→ 西走廊 → **c** 西墙三个相邻储物柜 (4,11–13) → **d** 长走廊 y6–8、x4–39。
- **d 的设计**：走廊 3 格宽，叠影走中线，在走廊里擦肩一定会进 24 px 呼吸范围，所以要用以下任一办法：
  - 路线 1（走廊）：跟在它后面走，在它掉头前钻进教室门洞；中段碎玻璃 x20–22 要慢走（48 px）。
  - 路线 2（教室穿堂，多约 6 格）：门洞 (16,9) → 教室 A → (19,11) → 教室 B → 门洞 (27,9)，绕开碎玻璃。教室 A 里有暗面自有灯（放映机，半径 40）作为安全区。
  - 解法 A：北侧死胡同尽头的柜门 `noise_school_dark_lockers` (33,3)，从走廊 (30–34,6–8) 直线打得到（弹弓射程 128）。叠影被引进死胡同，玩家从走廊过去时离它 ≥ 64 px。
  - 解法 B：坏灯 `lamp_school_dark_hall_faulty` (25,6)。实测：聚光后叠影 ALERT → 走到灯下 EDGE_WAIT，停约 11 s，期间走教室穿堂绕过去。
  - 解法 C：等它到东端停顿后返回时躲进教室 B，等它走过门洞再出来。
  - 巡逻 `path_school_dark_long_hall`：(8,7)↔(37,7)，单程 29 格 ≈ 14.5 s，两端各停 2 s。规律是"一条直线来回"，从储物柜位置能看到整条线。
- 教室 x41–50 y3–12：黑板 (45,2)，晾挂底片 (46,11)。
- 4.4 追逐：底片 → 南门 (45,13) → 竖通道 → 拐角 (45,16)（截击叠影从侧室 (49,16) 出来）→ 横通道 → 暗房东门 (27,16) → 红光点 (25,15)。实测 26 格，步行 6.2 s。

**map_forest_edge**
- 现实：南端进 → 小屋 x15–21 y13–19（东墙门洞正对土路），吊钩 `obj_cabin_hook` (18,13)，红光点 (18,14)，电池、石子堆；莉迪亚在岗亭东侧 (29,14)；铁丝网 y12 过不去。
- 暗面：铁丝网没了。叠影在北边空地绕矩形环线 (12,2)→(26,2)→(26,9)→(12,9)，一圈约 29 s，土路在 y2、y9 两处穿过环线。岗亭倒在东边空地：烧印点 `burn_tower_wall` (33,5)，站 (33,6) 朝北照；环线离墙最近 7 格。从东侧绕过去可以完全避开环线下边。枯枝两片：土路 (22–23,5–6)（x24 留了一条安静的边），去墙的路上 (29–31,8–9)。

**map_northridge_outskirts**
- 两只叠影十字交叉：A (10,9)↔(30,9)，B (20,2)↔(20,16)，交点就是池子正下方 (20,9)。
- 坏路灯 (15,13) 离 A 线最近 64 px、离 B 线最近 80 px，都在 96 px 引诱范围内；灌木躲藏点 (13,15) 离灯 45 px。
- 西奥待命点 (25,19) 在两条线之外；到池下约 14 格，实测 3.5 s。

## 2. 物件 ID 约定（给程序会话挂事件）

- 对象 ID 前缀：`npc_*`、`door_*`、`gate_*`、`inspect_*`、`pickup_*`、`hide_*`、`lamp_*`、`noise_*`、`pebbles_*`、`photo_spot_*`、`echo_*`、`burn_*`、`afterimage_*`（叠影）。沿用剧情/机制文档里已有的 ID：`obj_sheriff_folder`、`obj_cabin_hook`、`gate_*`、`burn_tower_wall`、`npc_*`。
- 出生点：`spawn_from_<来源地图短名>`；剧情站位点也用 spawn（如 `spawn_gray_fenn`、`spawn_ezra_trapped`）。
- 检查点：slice_flow §4 的 ID 全部放了，能用触发区的放了触发区；"由事件触发"的两个（`cp_dark_forest_wall`、`cp_outskirts_escape`）放了位置点 `spawn_cp_*`。
- 剧情触发区：`trg_*`，带 `note` 说明用途，**没有写 `on_enter`**，由程序会话按 ID 挂事件。
- 所有对象/路线/触发区都有 `note` 属性（中文说明），程序可忽略。
- 用到的对白 ID（需要剧情/程序会话提供，不存在时 NPC 会显示 `locked_text`/"……"）：`dlg_ch1_otis`、`dlg_ch1_gus`、`dlg_ch1_pike`、`dlg_ch1_marlene`、`dlg_ch1_ruth`、`dlg_ch1_lydia`（已有：`dlg_ch1_backroom_open`、`dlg_ch1_sheriff_check`）。对讲机：`radio_ezra_echo_darkroom`。

## 3. 验证方式

1. `build_ch1.mjs` 自检：8 张图全部通过。
2. 在内置浏览器里实际进游戏（程序会话已把 `src/data/index.ts` 改成递归读取 `maps/**`，调试面板里 ch1 是单独一组），用 F1 传送 + 控制台里的寻路走位脚本（按 BFS 路径逐格发 WASD）逐图走了一遍：
   - 所有出口都能走过去并换图，回程出生点不卡墙；后屋/照相馆/五金店/格雷家前后门正常。
   - NPC（哈维、玛琳隔着柜台缺口）、警长和文件夹、汽水招牌、格雷家全部调查点、学校暗房全部调查点、黑板、底片、莉迪亚、牌子、小屋电池：站到旁边都出现交互提示。
   - 学校：暗房红光点修好后穿越成功；手电照开两道苔；**关掉无敌**走教室穿堂过长走廊，0 次被抓；坏灯引诱：叠影 ALERT → CHASE → 灯下 EDGE_WAIT 约 11 s；追逐路线 26 格。
   - 松林：现实层铁丝网挡住北边；暗面**关掉无敌**从东侧绕到烧印墙、再出北缘，0 次被抓。
   - 外围：**关掉无敌**，打闪路灯后两只叠影先后被吸到灯下，西奥 3.5 s 走到池下，0 次被抓。
3. 截图检查：后屋、格雷家、暗面长走廊、暗面松林（见第 5 节画面问题）。

## 4. 需要程序会话配合的事

1. **触发区按层过滤**：触发区带了 `layer: real/dark`（data_schema 没写，是我加的）。现在 `updateTriggers` 不看层：学校暗房的 `cp_school_dark_entry`（暗面）和现实暗房同一位置，松林小屋 `cp_forest_cabin` / `cp_dark_forest_entry` 也重叠。请在 `updateTriggers` 里跳过 `layer` 和当前角色所在层不符的触发区。
2. **叠影的 `requires_flag`**：`afterimage_school_intercept` 带 `requires_flag: flag_school_chase_started`，希望 flag 满足才生成。即使不支持也不会出问题：它关在两扇锁着的门后面的侧室里，玩家到不了。
3. **`door_locked` 的 `event_open`**：`door_school_dark_classroom_south`、`door_school_dark_darkroom_east` 在 4.4 追逐开始时由脚本 `setObj(id,{open:true})`；`door_backroom_back` 在第 1 段由琼打开后保持打开。`door_locked` 目前没有交互提示（`verbFor` 不处理），被锁的门交互时请显示它的 `text`。
4. **新 flag 要注册**：`flag_gray_house_unlocked`（警长检定成功/失败两种结果都要设，解锁主街西口）、`flag_school_chase_started`（4.4 开始）、`flag_reply_key_sent`（chapter1 已有，flags.json 还没有）。
5. **追逐跨图**：6.3 的强制追逐从外围池下跑到松林小屋，要换一次地图。叠影不会跟着换图，请在进入 `map_forest_edge` 时（`flag_found_ezra` 已设、`flag_ch1_escape_done` 未设）在 `spawn_forest_chase_a/b` 生成两只追逐叠影，并让 `afterimage_forest` 退避（不然它会在环线上挡路）。
6. **自动检查点 ID**：`loadMap` 自动设 `cp_<mapId>`（如 `cp_map_school`），和 slice_flow 的 `cp_main_street` 等不一致。地图里两种都能用，建议统一成 slice_flow 的 ID。
7. 序章：`spawn_prologue` 在暗房里；暗房门交互固定返回"门打不开"（脚本）。
8. 小屋吊钩：站在 (18,15) 朝北时，交互候选是红光点 `gate_forest_cabin`（更近），不是 `obj_cabin_hook`。用玻璃纸时请让 `gate_forest_cabin`（`covered`）也接受 `item_red_cellophane`，或者把 `use_on` 改成门。
9. 现实层里的奥蒂斯视野（`watcher`、`fov_deg`、`facing_seq`）属性已经写好，第一阶段还没实现。
10. 建议 `package.json` 加一条 `"maps:ch1": "node src/tools/levels/build_ch1.mjs"`（文件归程序会话，我没改）。

## 5. 待主会话裁决

1. **6.3 追逐长度**：slice_flow 说回小屋约 25 格，实际是外围 13 格 + 松林 22 格 ≈ 35 格（步行 8.6 s，奔跑约 5.5 s）。原因：6.2 要求小屋和外围之间有一段能放环线叠影和烧印墙的暗面松林，所以小屋不能紧贴北缘。叠影追逐速度 72 < 奔跑 104，能跑掉，但比设计长。可选：(a) 接受；(b) 追逐只在外围段进行，进入松林后不再追（第 4 条程序配合也就不需要了）；(c) 把烧印墙移到外围南部，松林只留一小段。
2. **长走廊"慢慢走过去"（解法 C）**：slice 写"等它到远端停顿时步行穿过"。走廊 3 格宽，叠影走中线，玩家在走廊里任何位置离它都 ≤ 16 px（超过呼吸 24 px 的判定），所以单靠走廊不能擦肩而过，必须借教室门洞避让。我认为这样更符合"看规律 + 找掩护"，但和 slice 的字面描述不同。如果要求能在走廊里擦肩，走廊需要 4 格宽，叠影巡逻线贴一侧。
3. **数值不一致**：systems.md §0.1 写抓捕 14 px、呼吸 32 px，`tuning.json` / `monsters.json` 是抓捕 12、呼吸 24。地图按更严格的 systems 数值留了余量（避让位置离巡逻线 ≥ 32 px），两种都能用，但请统一。
4. **4.1 奥蒂斯**：正门对话路线本身就要走进他的视野。被看见是"放回体育馆侧面"，那么想走说服路线的玩家可能被误判。建议只在没满足说服条件（没有 `clue_gray_spot_photos`）或玩家在 `trg_school_otis_zone` 之外时才判定被发现。
5. **街机厅大堂**：主街街机厅正门直接进后屋，后屋后门出来也回到主街正门前。没做街机厅大堂这个场景（chapter1 里古斯说前门有客人，没要求能进）。

## 6. 文件

- `*.json`：8 张地图（生成物）
- `missing_tiles.md`：需要美术补的瓦片
- 生成脚本：`src/tools/levels/`（`lib.mjs` 图例和 Tiled 输出，`validate.mjs` 自检，`maps/*.mjs` 每张图一个文件，`build_ch1.mjs` 入口）
