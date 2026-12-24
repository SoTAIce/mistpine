# 美术会话 · 交接备忘

产出：`art/style_guide.md`（调色板、规则、清单格式、待改进）、`art/scripts/`（Pillow 生成脚本，`python art/scripts/build_all.py` 一键重建，输出确定）、`public/assets/`（47 项资源 + `manifest.json`）、`art/preview_*.png`。

## 给程序会话
- 按 `public/assets/manifest.json` 加载；格式见 style_guide 第 6 节，含 Phaser 加载示例。格式以后只加条目 / 可选字段。
- 暗面版 = 同 key 加 `_dark`，帧号、帧名、动画名完全一致；瓦片集也一样，Tiled 地图换图集即可切层。
- 动画 key = `<表 key>_<动作>_<方向>`，如 `spr_theo_walk_down`、`spr_afterimage_focus_left`。
- 角色锚点底部中心，碰撞盒建议在 `body` 字段。
- 图标用 `named_frames` 查（短 ID 如 `icon_battery` 也收录为别名）。
- 所有文字由程序字体渲染；图里留了 `text_area`。声波环、双层切换过场、手电光锥由代码画。

## 待主会话裁决
成人 16×32 vs characters.md 的 16×24；叠影按 GDD 做了 24×40；图标 ID 长短两套（详见 style_guide 第 10 节）。

## 还缺
NPC 精灵、各场景专属瓦片 / 道具、照片、对话头像、标题卡正式字形（现为系统黑体占位）。

## 2026-11-27 更新：尺寸放大 + 概念图流程
- 孩子精灵改成 24×32（西奥、琼、菲利克斯、以斯拉、新增雷恩 spr_wren），叠影 32×48，以斯拉被困版 32×40。manifest 结构不变，帧宽高已更新。
- 碰撞盒 body：孩子 x7 y25 w10 h6，叠影 x9 y39 w14 h8（对齐 systems.md §0.1）。
- 侧向行走已重做：近 / 远腿和手臂分色，迈步 / 经过关键姿势，经过帧身体上移 1 像素。
- 概念图：art/concepts/lineup.png 已到，concept_to_pixel.py 转出的草稿在 art/concepts/out/，**未启用**；审核修好后复制到 art/manual/ 才进构建。流程见 style_guide 4.2 节。
- 清单里角色条目新增可选字段 source（rig / concept / manual）。

## 2026-11-27 更新：主角正面换成概念图版本
- lineup.png → concept_to_pixel.py → polish_concepts.py → art/manual/<name>_front.png → build_all.py。五个主角 source = concept。
- 朝下的站立 / 行走 / 跑步 / 潜行 / 互动从概念图正面推导；侧面、背面、特殊动作仍是骨架（按概念图配色）。帧数、帧号、清单结构都没变。
- 对比图：art/preview_concept_compare.png。

## 2026-11-28 更新：第一章美术补齐
- 给关卡会话：missing_tiles.md 的 P0 全部有了，P1 大部分有了。都是新图集（tiles_common_wall、tiles_forest、tiles_school、tiles_noise_floor、tiles_furniture、tiles_fence、tiles_backroom、tiles_main_street、tiles_forest_edge、tiles_northridge），各带 _dark 版，已有图集帧号没动。需求 → key / 帧名的对照表在 art/style_guide.md 7.1 节；帧号查 manifest 的 frame_names。
- 给程序会话：新增 NPC 精灵 spr_ruth / spr_sheriff_caldwell / spr_dr_fenn / spr_lydia_chen / spr_harvey_pike / spr_gus_albright / spr_otis_miller / spr_marlene（24×40，只有现实层）；对话头像 portrait_*（48×48，帧名 = 表情，新目录 public/assets/portraits/）；照片 photo_*（48×36，新目录 public/assets/photos/）；spr_guardian_silhouette；ui_camera_viewfinder / ui_stealth_hide_hint / ui_chapter_end。manifest 结构没变，新条目都追加在末尾。
- 还缺：ui_layer_transition（建议着色器）、地面转角过渡、室内门瓦片、躲柜过场、手指发灰特写。

## 2026-11-29 更新：第一章打磨（云端美术会话，分支 `claude/art-ch1-polish`）

新脚本 `art/scripts/gen_polish.py`，`build_all.py` 已接上。全部新 key 追加在清单末尾，已有条目帧号没动。详细规格（帧名、动画、自动铺规则）在 `art/style_guide.md` 7.2 节；预览 `art/preview_polish.png`、`art/preview_title_card.png`。

| 新 key | 尺寸 | 帧名 |
|---|---|---|
| `tiles_ground_trans` / `_dark` | 16×16 × 72，12 列 | `<高>_<低>_{edge_n/s/w/e, out_nw/ne/sw/se, in_nw/ne/sw/se}`，组合：grass_dirt、grass_sidewalk、grass_asphalt、dirt_sidewalk、dirt_asphalt、sidewalk_asphalt |
| `spr_door_interior` / `_dark` | 16×32 × 8 | `wood_closed/ajar/open/locked`、`school_*` 同；动画 `*_opening`、`*_closing` |
| `spr_locker_hide` / `_dark` | 16×32 × 8 | `closed, ajar, open, open_step, open_in, ajar_in, closed_in, closed_in_eyes`；动画 `enter`、`exit`、`hidden_idle` |
| `fx_closeup_finger_theo` | 128×72 × 4 | `normal, gray_1..3`；动画 `fade`、`recover` |
| `fx_closeup_finger_ezra` | 128×72 × 2（暗面） | `film_0, film_1`；动画 `film` |
| `ui_title_logo` | 138×80 × 2 | `real, dark`；动画 `glitch` |

改图（尺寸、帧号不变）：`ui_title_card` 重画并改用原创标题字，清单条目新增可选字段 `text_area` / `text_color`；`tiles_furniture_dark`、`tiles_school_dark`（柜子、课桌、暗房设备）、`tiles_backroom_dark`（台球桌、街机、箱子）提亮一级，让家具在暗面里从地板上浮出来（style_guide 7.2 节有明度表）。

另外：`gen_ui.py` 不再读 `C:/Windows/Fonts`，云端和本地生成结果一致。注意云端 Pillow 版本和本地不同，重跑 `build_all.py` 会把所有 PNG 重新编码（像素一致），提交前可以只提交像素真正变化的文件。

### 给关卡会话
1. **地面转角**：在 `src/tools/levels/lib.mjs` 的 `SET_KEYS` **末尾**追加 `'tiles_ground_trans'`（放末尾，已有图集的 firstgid 不变）。地面层生成时，对草地 `. , ' ;`、土路 `: d`、人行道 `_ x`、柏油 `= a` 这些字符按 style_guide 7.2 节的规则选帧（Python 参考实现 `art/scripts/gen_polish.py` 的 `pick_trans`，照着翻成 JS 即可）。`c`（curb_top）、`- i`（路面标线）和吵地面字符不参与。一格只能表现一种高材质，同一格挨着两种不同高材质时请隔开一格；一格宽的低材质会退化成单边。
2. **门**不用改地图：门对象格下面的 `doorframe_*` 瓦片保留，门精灵盖在上面。

### 给程序会话
1. **室内门**：`world.ts` 里 `door` / `door_locked` 的贴图从 `obj_door_open/closed` 换成 `spr_door_interior`（暗面层用 `spr_door_interior_dark`）的帧：学校地图（`map_school`）用 `school_*`，其他用 `wood_*`；`door_locked` 未开时用 `*_locked`。精灵 16×32，放在对象坐标（格中心），`setOrigin(0.5, 0.75)`，上半盖住上一格的门框。开关门时可播 `<key>_wood_opening` / `_closing`。
2. **躲柜过场**：躲进 `hide_school_locker_*` 时，在柜子位置（同门：格中心 + origin `[0.5, 0.75]`）放 `spr_locker_hide`（暗面 `_dark`），播 `enter`；播到第 3 帧（`open_step`）时把角色精灵淡出 / 隐藏；结束后循环 `hidden_idle`。出来时播 `exit`，第 4 帧（`open_step`）让角色出现在柜前，播完移除精灵。剪影是通用的，不分角色。其他躲藏点（灌木、课桌）不用这套。
3. **手指特写**：seg4_school `n2` 旁白时在屏幕上方居中显示 `fx_closeup_finger_theo`，播 `fade` → 停约 2 秒 → 播 `recover`；seg6_outskirts 以斯拉那句旁白时显示 `fx_closeup_finger_ezra` 循环 `film`。两张都是 128×72，留在对话框上方。
4. **标题**：`showTitle()` 里的 `<h1>雾 松 镇</h1>` 可以换成 `ui_title_logo` 的 `real` 帧（2 倍整数缩放、`image-rendering: pixelated`），或者整张 `ui_title_card` 做背景，副标题写在它的 `text_area`。序章开头 `titleCard('雾 松 镇…')` 同理。
5. `obj_door_*` 占位图可以留作 `?noart` 的兜底。

### 需要用户在本地出的概念图（可选）
- **标题字**：现在的字形是脚本笔画拼的，能用但偏朴素。想要更有设计感的话，请用 Gemini 出 3 到 4 版"雾松镇"像素标题字概念（提示词里写明：不要衬线、不要红色霓虹、不要模仿任何影视片头字体），放进 `art/concepts/title/`，我再按概念重做 `GLYPHS`。
- 其余这批不需要概念图。

### 还缺
- 一格宽的地面窄条、两种高材质同时相邻的组合瓦片。
- 北岭货车司机剪影（P2）、双层切换过场（建议着色器）。

## 2026-12-03 背景铺开（分支 `claude/art-bg-rollout`）：7 张全部完成

全部 8 张地图的现实层和暗面层都已入库（`public/assets/backgrounds/map_<id>_real|dark.png`，每格 64 px），manifest 条目 `bg_map_<id>_real|dark` 带 `display`（格数×16）、`dark_of`、`note`。琼的精灵 key 已改为 `spr_june_c*`。

| 地图 | 尺寸 | 做法 | 已知问题 |
|---|---|---|---|
| 后屋 | 1280×768 | 整图 1 次 | 无 |
| 照相馆 | 1280×768 | 整图 1 次 | 无 |
| 五金店 | 1280×768 | 整图 1 次 | 无 |
| 格雷家 | 2560×1664 | 左右两段（0–21、18–39 列）羽化拼接 | **已返工**：中间屋是厨房（台面水槽灶台、餐桌椅），右屋是车库暗房（木箱、工作台放大机和显影盘、卷帘门）。仍有：两段接缝处墙略糊；黑色轿车没画出来；草地上的白色栅栏是方块状 |
| 学校 | 3584×2560 | 2×2 四段拼接 | **已返工**：体育馆是空球场（场地线、两端篮球架、折叠看台），松树改为树冠。接缝处墙略糊 |
| 松林边缘 | 3072×2304 | 整图 1 次后放大 2.1 倍 | 比其他图略软 |
| 北岭外围 | 2560×1408 | 整图 1 次 | 装卸台、围栏相对碰撞层偏约半到一格 |

### 对齐怎么验证
每张都把 Tiled 导出的分区图（红=碰撞、绿=可走、黄=门/出口）半透明叠在背景上看；暗面层用边缘互相关对齐到现实层，再和现实层 50% 混合检查没有重影。后屋、照相馆、五金店、松林边缘墙/门/树基本对格；格雷家、学校墙体对格，家具位置大致对。

### 做法和脚本（`art/bg_rollout/scripts/`）
`layout.py` 导布局色块图 → `gen.py`（密钥读环境变量 `IMG_KEY`，尺寸读 `SIZE`）出图 → `post.py` / `stitch4.py` 裁切拼接 → `align_dark.py` 暗面对齐并提亮（gamma 0.82）→ `install.py` 入库并写 manifest。中间产物在 `art/bg_rollout/work/`。
经验：
- 室内图的布局图要画成接近成品的形状，提示词必须写明"无海报、无文字、无多余家具"。
- 暗面提示词必须强调"至少 N 簇巨大的藤蔓"，并写明画面保持不动；写得太死会只是调色。
- 模型常常忽略提示词里的房间用途，只按布局图的位置和颜色画，所以布局图里不同用途的房间用不同的地面色。
- 分段时每段要尽量包含完整的结构，只有一部分结构时模型会自己补一遍完整场景。

### 状态精灵需求清单（给总控）
1. 门板（开/关两种）：后屋 `door_backroom_front`、`door_backroom_back`；照相馆暗房门；格雷家各门；学校各门（含 `door_school_darkroom`）。
2. 灯：后屋 `lamp_backroom_ceiling`（顶灯+光晕）、照相馆 `lamp_photo_shop`、五金店 `lamp_hardware`、学校 `lamp_school_dark_projector`、`lamp_school_dark_hall_faulty`（会闪）。
3. NPC 新精灵（96×144，display 24×36）：管理员 `npc_gus_albright`，以及其余 NPC 按同样做法重出。
4. 红光点、可拾取物（电池等）、车辆（格雷家黑色轿车）：背景里没有，需要精灵。
5. 暗面背景已整体提亮一点（gamma 0.82），后屋是最早出的，没有提亮，需要的话可以统一再调。

### 还可以改进
- 学校体育馆、格雷家的厨房和车库：换成更接近成品的布局图重出对应段（每次约 1 次出图）。
- 学校、格雷家的接缝可以换在更自然的墙上。

### 返工记录（2026-12-03，总控要求）
1. 格雷家：布局图里把厨房和车库的物件按 Tiled 里的位置画成接近成品的形状（水槽灶台、餐桌椅、卷帘门、工作台），只重出右段（18–39 列），暗面右段同步重画，再和原左段重新拼接。
2. 学校：布局图里体育馆画成木地板球场加场地线、篮球架、折叠看台，松树画成树冠；只重出右下段，暗面右下段同步重画，重新拼接。
3. 北岭外围：布局图里围栏和岗亭按碰撞行画，提示词写明围栏只有一格高、下方草地两格保持空；整图重出，暗面同步。
经验：模型会忽略提示词里的房间用途，只认布局图的形状和颜色，所以要把物件直接画进布局图。

### 2026-12-03 第二批返工（总控转程序会话验证）
- 松林边缘暗面：围栏和闸门已去掉（只剩歪斜的残桩和碎铁丝，围栏带从新生成的无围栏版合成，其余保留原藤蔓版）。**岗亭还在原位**（暗面里仍画在 x26–29,y12–15），没能让模型把它删掉并在 (33,5) 附近画倒塌残骸，试了 2 次都失败；需要换办法（例如先出一张删掉岗亭的现实参考图）。现实层在 (26–29,12–15) 有岗亭（灰顶带三扇窗），已核对成品图。
- 北岭外围暗面：围栏和闸门已去掉（只剩残桩），其余不变；现实层围栏保留。
- 北岭外围现实层、格雷家、学校体育馆已在前一批返工中重画，程序会话请按最新提交重新量。
- 还没做：格雷家 Ruth 房间加卧室家具、格雷家围栏改成真围栏（现在是方块状石板）；这两项都要重出格雷家一段。

### 2026-12-03 停止点（5 小时用量约 66%，按规则在约 70% 前停下）
- 背景 8 张都已入库，返工做到上面的记录为止。
- 没做、交给下一个美术会话：① 松林边缘暗面岗亭：按总控建议，用现实层同位置裁片作参考，提示词只写"森林空地，落叶枯枝，没有任何建筑"，残骸在 (33,5) 附近另段单独生成，最多再试 2 次，不行就记下，由关卡会话补暗面碰撞兜底；② 状态精灵第一批：后屋、照相馆、五金店顶灯/光晕各一个，后屋两扇门开/关门板；③ 格雷家 Ruth 房间家具和围栏（低优先级）；④ 北岭装卸台上沿偏差，等程序量准再说。

### 2026-12-03 第三批返工（本地，img-gen）
做法：从成品图裁一块正方形局部 → img-gen 图生图（提示词只写要删什么、要加什么，其余"保持不动"）→ `art/bg_rollout/scripts/patch_local.py` 估平移、在掩码外环做颜色匹配、羽化贴回。中间产物在 `art/bg_rollout/work/b3/`。
1. **松林边缘暗面**：岗亭（x≈25.75–29.1, y≈12.2–15.6）已删干净，换成和周围一致的空地（暗草、落叶、枯枝）；倒塌岗亭残骸（碎木板 + 两块扭曲铁皮，贴地不挡路）画在 x≈32.8–35.8, y≈5.7–8.2，紧挨 (33,5) 的烧印点。局部 x22–36, y4–18 重绘 1 次成功，平移 0。现实层没动。
2. **北岭外围暗面**：岗亭（x≈25–28, y≈19–21）已删，原位接上草带和地面（局部 x20–34, y8–22 重绘 1 次，平移 0）。现实层岗亭保留。
   - 补：暗面里水塔四根支腿（x18 和 x22、y7–8 和 y10–11）连同投影一起删掉，接上原来的沥青和藤蔓（局部 x14–28, y2–16 重绘 1 次，只贴回支腿那块）；倒挂显影池按精灵处理，背景不画。现实层支腿保留。装卸台、水泵房、货车画面没动。
3. **北岭外围两层灌木丛**：(11–12, 15–16) 原来画的是四个方块（两只箱子 + 两个方形花池），两层都换成一丛 2×2 的圆灌木（现实层：绿/橄榄叶夹橙色落叶；暗面：枯萎带刺的灰青灌木，够孩子躲进去）。各重绘 1 次，灌木本体下移 50 px 对到碰撞格（`scripts/bush_paste.py`），树冠上沿多出约半格，底边和碰撞格平齐。装卸台、小楼没动。
4. **格雷家 Ruth 房间**（x19–25, y3–9）：两层都加了卧室家具，全部靠墙：左上书桌 + 椅子 + 台灯，上墙单人床，右墙高衣柜，中间小圆地毯；左下角门口留空。暗面用暗面局部 + 新现实层局部双参考重绘，家具位置和现实层一致（台灯不亮）。碰撞层里这间房目前全是可走，**家具碰撞需要关卡会话补**：书桌 + 椅子约 x20.1–22.0, y2.6–4.3；床约 x22.2–23.8, y2.6–5.4；衣柜约 x23.9–24.8, y2.6–5.4（格坐标，量自成品图）。
5. **格雷家前院围栏**：两段石板行（x70–1152、x1405–2497 px，y≈19 行）两层都换成白色尖头木栅栏（柱子 + 7 根尖桩一个单元）。img-gen 只重绘了左边一块（1 次），从里面切一个单元平铺，末端补柱子（`scripts/fence_tile.py`）；暗面是同一条栅栏按两层颜色统计换成暗面色调，所以两层完全对齐。暗面里跨过围栏行的藤蔓被栅栏盖住了一段。

本批出图共 8 次（松林 1、北岭岗亭 1、水塔支腿 1、灌木 2、Ruth 房间 2、栅栏 1），全部用分区图叠加和两层 50% 混合检查过。没动 src/、没合并 main。

## 2026-12-03 状态精灵第一批（分支 `claude/art-state-sprites`，基于 87cd0b7）

全部用 img-gen 出图（C 图画风），脚本和中间产物在 `art/state_sprites/`，`scripts/install.py` 把本批条目写进 manifest（重复跑会替换同 key）。素材每格 64 px，`display` = 像素 / 4，底边中点对齐物件格下沿（程序固定 origin 0.5,1）。

| 贴图 | 尺寸（display） | 做法 |
|---|---|---|
| `st_door_backroom_front_open/closed` | 64×64（16×16） | 后屋整图门洞局部图生图（开 / 关各 1 次），裁出门格。注意：背景里黑色门洞画在 (19,5)，门格是 (19,4)，所以门板是从生成图 (19,5) 那格裁出来、贴在 (19,4) 上的；(19,5) 背景里仍是一块黑，**待主会话裁决**是否需要补背景 |
| `st_door_backroom_back_open/closed` | 64×64（16×16） | 同上，门格 (3,11) 正好是背景门洞 |
| `st_lamp_backroom_ceiling_on/off` | 192×192（48×48） | 绿色台球吊灯，替换台球桌上的黄色方块 |
| `st_lamp_photo_shop_on/off` | 192×192（48×48） | 黄铜磨砂玻璃吊灯 |
| `st_lamp_hardware_on/off` | 192×192（48×48） | 镀锌铁皮工业吊灯 |
| `st_lamp_school_dark_projector_on/off` | 160×128（40×32） | 暗面色调，推车上的放映机，开灯时镜头冷白光 |
| `st_lamp_school_dark_hall_faulty_on/off` | 192×128（48×32） | 暗面色调，吊链日光灯，程序在 on/off 间切就是闪 |
| `spr_npc_gus_albright_c` 等 8 个 NPC | 96×144（24×36） | 一张 4×2 正面站姿表切出，统一缩放保留相对身高；单帧 image |

- 吊灯：三盏吊灯一张表（开 / 关两排）出图，光晕是切图后叠的一圈柔和径向渐变。因为图的底边对齐灯格下沿，光晕只能画在灯格上方、在画布内淡出，照不到灯下面的台球桌 / 地面；想要往下照，建议程序给 st_ 贴图支持 manifest 的 `origin` 字段（**待主会话裁决**）。
- NPC 贴图名按 `world.ts` 的取图规则：`spr_npc_gus_albright_c`、`spr_npc_harvey_pike_c`、`spr_npc_lydia_chen_c`、`spr_npc_otis_miller_c`、`spr_npc_ruth_gray_c`、`spr_npc_dr_fenn_c`，警长和玛琳走去前缀那条：`spr_sheriff_caldwell_c`、`spr_marlene_c`。body 同孩子（x28 y118 w40 h24）。
- **待主会话裁决**：NPC 按规格用 96×144 帧，最高的大人（警长）和孩子一样高（孩子目标高 138，大人最高 140）。想让大人比孩子高一截，建议成人帧改 96×176、display 24×44（程序按 display 和底边对齐，不用改代码）。
- 后屋暗面只在尾声照片里出现，后屋门和灯没做 `_dark`；学校两盏灯本身只在暗面层，也不需要 `_dark`。

验证（`?testkit`，本地 dev）：`jump('seg1')` 后屋两扇门开 / 关、顶灯开 / 关都显示正确，位置正好在门格、灯格；`jump('seg5')` 照相馆灯开 / 关、五金店灯开 / 关正确；古斯在后屋显示为新精灵 24×36。学校两盏灯在 `jump('seg4d')` 里贴图名、显隐、闪烁切换和格子对齐都核对过，但截图时浏览器面板被隐藏、画面不刷新，没拿到画面截图。

没做：学校各门（door_school_front / gym_back / gym_hall / real_fire / darkroom / dark_classroom_south / dark_darkroom_east，开 / 关，跨两层的还要 `_dark`）——按后屋门的做法每扇门开关各 1 次局部图生图即可；其余 NPC 的侧面 / 走路帧（现在只有朝下站立单帧，程序也只用单帧）。

### 2026-12-03 状态精灵返工（三个裁决按建议处理，基于 5a79820）
1. **后屋前门背景**：现实层和暗面层 (19,5) 的黑色旧门洞都补成墙（直接用同一面墙下方 y8 那段的像素覆盖 x1208–1280, y324–404，和原墙完全一致，没有新出图）。门板仍在 (19,4)，叠图和游戏截图里上下衔接自然。
2. **吊灯光晕往下照**：后屋、照相馆、五金店三盏吊灯和学校走廊日光灯改成 256×256（display 64×64），灯泡 / 灯管在画布中心，manifest 加 `origin: [0.5, 0.5]`，光晕向四周铺开，能照到台球桌、地毯和地面；off 图同尺寸。放映机是立在地上的，保持底边对齐（不写 origin）。灯体是原来那张 img-gen 表，只重新排版、重叠光晕，没有新出图。
3. **大人 NPC 加高**：8 个 NPC 都算大人（玛琳 17 岁，characters.md 按成人处理），帧改 96×176、display 24×44，最高 172 px，脚底在 (48,174)；body 下移到 `{x28, y150, w40, h24}`，脚下位置不变。拿拖把的校工太宽，单独略缩到 94 px 宽。从原 lineup 重新切，没有新出图。

验证：`jump('seg1')` 截图——(19,5) 是墙、前门门板衔接自然、吊灯光晕铺到台球桌、古斯 24×44 比西奥高一截；`jump('seg5')` 截图——照相馆吊灯光晕铺到地毯，哈维是新精灵。
没做：学校 7 扇门（额度接近 70%，按规则停下）。做法同后屋门：每扇门开 / 关各 1 次局部图生图，裁门格；跨两层的门暗面再各 1 次。

## 2026-12-03 NPC 四向走路帧 + 自行车（云端，分支 `claude/art-state-sprites`）
出图用用户私有画图接口（密钥只放环境变量 `IMG_KEY`，不进仓库）。脚本：`art/npc_walk/scripts/npc.py`（ref / gen / slice / manifest），`art/bike/scripts/gen_bike.sh` + `slice_bike.py`；中间产物在各自 `work/`（`*_sheet.png` 原图、`*_check.png` 四向对比图、`*_front_orig.png` 旧单帧备份）。

**NPC**：8 个都从单帧 image 改成 spritesheet：帧 96×176，5 列 × 4 行 = 20 帧，行 down/left/right/up，第 0 列站立、1–4 列走路；display 24×44、body {x28,y150,w40,h24}、origin [0.5,1]，脚底在帧内 y=174。动画 `<key>_idle_<dir>`（1 帧）和 `<key>_walk_<dir>`（4 帧，frame_rate 8）。每人一次图生图（参考 = 旧正面帧放大到品红底 + C1），四个方向都由模型各自画（道具不对称：奥蒂斯拖把、古斯抹布、芬恩文件夹、玛琳撬棍、露丝传单，都没做镜像），身高统一到旧正面帧的身高。奥蒂斯背面站立帧拖把画在另一侧，镜像了这一帧（`FLIP`）。
key：`spr_npc_otis_miller_c`、`spr_sheriff_caldwell_c`、`spr_npc_gus_albright_c`、`spr_npc_harvey_pike_c`、`spr_npc_lydia_chen_c`、`spr_npc_ruth_gray_c`、`spr_npc_dr_fenn_c`、`spr_marlene_c`。出图 8 次，全部一次通过。
已知：正面帧也换成了新生成的（和旧单帧是同一个人，但细节略有不同）；奥蒂斯因为拖把宽，身高 146 px，比其他大人矮一些（沿用旧帧的缩放）。

**自行车**：`obj_bike_c` / `obj_bike_c_dark`，spritesheet 4 帧一行，帧 128×96（display 32×24），顺序 down（车头朝镜头）/ left / right（侧面）/ up（车尾朝镜头），origin [0.5,1]，车轮触地在帧底；`frame_names` 和单帧动画 `obj_bike_c_<dir>`。红色车架 20 寸 BMX，只有车。一次出图，侧面车宽 122 px。暗面 = 整体 ×0.78（同孩子 _dark）。辐条间是透明的。

### 2026-12-03 补黑色轿车（GDD §11 #59 前置，用户试玩反馈）
- 格雷家：两层都在门口路边补了 80 年代黑色四门轿车（贴膜车窗，车头朝右）。局部 x2–10, y17–25 图生图（现实 1 次、暗面 1 次，暗面以新现实局部为参考：几乎全黑、灰藤缠住引擎盖和车轮），`patch_local.py` 贴回。车身画面约 x4.5–8.4, y20.9–22.7，覆盖碰撞 (5–7,21) 和调查点 (6,21)；两层 50% 混合检查无重影。中间产物 `art/bg_rollout/work/b4/`。
- 松林边缘 (38,28)：现实背景原本就画了黑色轿车（约 x37.4–41.3, y27.5–29.3，覆盖碰撞 38–40,28），没改。车里人影没画（俯视看不到车内），需要的话可用精灵叠加。

### 2026-12-03 程序复验后的修正（云端）
1. **NPC 左右行**：8 人的 right 行全部改由 left 行水平翻转（left 行都是朝左的正侧面；原 right 行有几人是 3/4 侧身）。对比图 `art/npc_walk/work/lr_check.png`（每人 左/正/右，最右是西奥作比例）。注：我核对时奥蒂斯原 left 行是朝左的，程序看到"朝右"可能是别的原因，请程序复验新版。
2. **奥蒂斯身高**：重出一张拖把贴身的表（`*_sheetv2.png`），正面和左行用新表，背面用旧表（新表背面有双拖把杂讯），身高 146→164 px，和其他大人一致。
3. **暗面自行车**：`obj_bike_c_dark` 改为去饱和 75%、偏青灰、亮度 ×0.55，不再偏红。
4. **没做（用量约 70% 停下）**：5 个孩子的骑车帧（`<key>_ride_<dir>`）——建议做法：每个孩子 1 次图生图（参考 = 孩子精灵表 + obj_bike_c 四向），出一张 4 格"坐在车座上、手扶车把、脚踩踏板"的骑姿表（只画人、不画车，或画车后抠掉车），按 obj_bike_c 的锚点（底边中点）和侧面车宽 122 px 对齐，单独一张 `<key>_ride.png`（4 帧一行，帧 128×144），manifest 加 ride 动画；暗面 ×0.78。之后是学校 7 扇门板和素材自查。

## 2026-12-03 骑车动作 + 特写图（云端，分支 `claude/art-ride-closeups`，基于 code-v3 0e94930 并合并 story-closeups d72b228）
**1. 5 个孩子的骑车动作（完成）**：`spr_<name>_c_ride.png` / `spr_<name>_c_dark_ride.png`（name = theo/june/felix/ezra/wren）。spritesheet 帧 **128×176**（不是 128×144：费利克斯、以斯拉连人带车高到 168，144 放不下），4 行 × 2 列：行 = down/left/right/up，列 = 蹬车两帧；display 32×44（和孩子同为 1/4 缩放）；origin [0.5,1]，侧面整车宽 122 px、车轮触地在帧底，和 obj_bike_c 底边中点对齐后正好盖住它（所以骑车时**不用再画 obj_bike_c**，人车一体；若程序仍叠 obj_bike_c 也不会错位）。动画 `spr_<name>_c_ride_<dir>` 和 `spr_<name>_c_dark_ride_<dir>`（2 帧，frame_rate 6），manifest 里是两个独立 spritesheet 条目，暗面版 ×0.78 压暗、带 dark_of。⚠ 程序现在按 `${key}_ride_${facing}` 找动画，key 是 `spr_theo_c`，所以对得上；但这是**独立的 texture**，程序需要在播 ride 动画时用动画自己的贴图（`sprite.play(anim)` 会自动换贴图和帧，应该没问题），display 要换成 32×44——**待程序核对**。费利克斯朝左一列模型画成了朝右，用朝右一列翻转。每人一次出图（共 5 次）。脚本 `art/ride/scripts/`（gen_ride.py / slice_ride.py / manifest_ride.py），自查图 `art/ride/work/*_ride_check.png`。
**2. 特写 / 过场插图（做了 9 张，用量到 91% 停下）**：放 `public/assets/closeups/`，manifest 是 image 类型无 display（`layer: ui`）。已完成：`cg_prologue_enlarger`、`cg_prologue_print_back`、`cg_prologue_print_figure`、`cg_prologue_print_closer`（序章 4 张齐，后两张以 print_back 为底图生图，构图一致）、`cu_backroom_clue_board`、`cu_daniel_badge_photo`、`cu_ezra_desk_notebook`（8 个符号图例，第二次才画对）、`cu_missing_poster`、`cu_dark_blackboard_tower`。尺寸 cg 1536×864、cu 1536×1024（出图 1536×1024 后居中裁切）。脚本 `art/closeups/scripts/cu.py`（gen / fit / crop），中间产物 `art/closeups/work/`。图里无可读文字。
**下一步（按清单 `docs/story/closeup_art_list.md`）**：其余 P0 特写——`cu_darkroom_enlarger/_trays/_sink/_floor_tile`、`cu_school_police_tape`、`cu_dark_hanging_film`、`cu_backroom_campaign_map`、`cu_backroom_arcade`、`cu_soda_sign_neon`、`cu_sheriff_folder`、`cu_ezra_spell_cards`、`cu_gray_garage_darkroom`、`cu_northridge_sign`；线索卡 `card_*`/`photo_*`（1024×1024）；P1 特写；然后谜题状态图（车库安全灯、松林探照灯杆）、学校 7 扇门板、体育馆铃、素材自查。用法：写 `work/<name>.txt` 提示词（画面描述，通用画风前缀在 cu.py），`IMG_KEY=… python3 art/closeups/scripts/cu.py gen <name> work/<name>.txt <参考图…>`，看图，`cu.py fit <name>` 入库。

### 待办补充（总控转关卡会话核对，排在骑车帧和特写图之后）：谜题状态图
1. 格雷家车库安全灯 `lamp_gray_safelight`：交互点 (35,8)，但背景里安全灯画在北墙 (37,7)——从背景两层去掉 (37,7) 的灯，改做 `st_lamp_gray_safelight_on/off`（红色安全灯挂北墙）放在 (35,8)。
2. 车库北墙：背景墙下沿在 y8.0，(34–35,8) 画成了地板，但碰撞第 8 行是墙——补画成墙面。
3. 背景没画、要做状态图：车库顶灯 `lamp_gray_garage`(34,12) on/off、车库开关 `switch_gray_garage`(32,12) on/off、松林电闸 `switch_forest_cabin_breaker`(16,16) on/off（可加 broken 未修好），规格照 GDD #58。
4. 松林探照灯杆 `lamp_forest_floodlight`(33,7)：背景 (33,5–7) 是空草地，做 `st_lamp_forest_floodlight_on/off`（灯杆 + 灯头，开灯时朝北照向墙 (33,5)）；注意 (34,5) 有石头、(30.5,4–8) 有松树，别压住；暗面是否需要 _dark 版看规格（探照灯现实开、暗面出白洞）。

## 2026-12-03 本地美术会话：特写 / 线索卡补齐、谜题状态图、学校门板、体育馆铃（分支 `claude/art-ride-closeups`）
出图改用本机 `img-gen`（脚本 `art/closeups/scripts/cu2.py` + `specs.py`：每张的提示词和参考图都在 specs.py 里，`python cu2.py batch [name]` 并行出，`cu.py fit <name>` 裁 + 量化入库）。

**1. 特写 / 线索卡（清单全部做完）**：`public/assets/closeups/` 现在有序章 cg 4 张 + 特写 24 张（P0 18 + P1 6）+ 线索卡 16 张（`card_*`、`photo_*`；3 张旧版 photo 用旧图做参考重出成 1024 高清；`card_sym_tower` 是从黑板特写裁的方图；另补了 `photos.json` 引用但清单没列的 `photo_fog_generic`（失败的相片：一片雾）和 `photo_dark_darkroom`（= `photo_darkroom` 的拷贝，冲洗结果用名））。图里没有可读文字。
- **体积**：出完统一做 256 色 + 抖动量化（`cu.py quant`），单张约 0.7–1.3 MB（原来 1.5–2.3 MB），已有的 9 张也一起压了；整个 closeups 目录约 31 MB，是按需加载的（弹特写时才取）。
- 自查：manifest 248 条无重复、文件都在、尺寸一致；`clues.json / items.json / photos.json / closeups.json / prologue.json` 里引用的图全部存在。
- 重出过的：`photo_dark_soda_sign`（第一版没有负片色、还画了人）、`card_ezra_warning`（第一次被拒，换了措辞）。

**2. 谜题状态图**（`art/puzzle_states/`：`gen.py` 出表、`slice.py` 抠品红切图并写 manifest；原图在 `work/*_sheet.png`）：
| 贴图 | 规格 | 说明 |
|---|---|---|
| `st_lamp_gray_safelight_on/off` | 192×192，origin [0.5,0.5] | 车库墙上的红色安全灯；on = 红灯罩 + 红光晕（程序叠的径向光），off = 灰白灯罩 |
| `st_lamp_gray_garage_on/off` | 256×256，origin [0.5,0.5] | 车库顶灯，规格同其他吊灯；on 用 off 灯体 + 灯泡处暖光（出图的 on 版带粉色实心光晕，抠不干净） |
| `st_switch_gray_garage_on/off` | 64×64（display 16×16） | 墙壁开关面板，扳手向上 / 向下 |
| `st_switch_forest_cabin_breaker_on/off/broken` | 64×64 | 木板上的旧电闸箱：on = 拉杆上 + 绿灯，off = 拉杆下，broken = 锈死 + 电线脱落 |
| `st_lamp_forest_floodlight_on/off` | 64×192（display 16×48） | 灯杆，底边中点对齐 (33,7) 格下沿；on 的光是我叠的白色光晕（不画射向画外的光束，因为图只有 1 格宽）。没做 _dark（白洞由程序画） |
- **背景补画**（`gray_house` 两层）：去掉 (37,7) 旧安全灯（用旁边的墙覆盖），(34–35,8) 补成墙面。接缝在 64 px 缩放下有轻微色差，肉眼不明显。松林背景没改（灯杆是状态图盖在空草地上）。
- ⚠ **待程序**：`world.ts` 的 `OWN_STATE` 只映射了门 / 灯（`obj_door_*`、`obj_lamp_*`），**开关**（`obj_switch_on/off`，电闸 broken 状态也是）和**噪音目标**（`obj_noise_target`）没映射，所以开关和铃的专属图现在不会显示。建议加：`obj_switch_on: 'on'`、`obj_switch_off: 'off'`（broken 的开关要用 `broken`），`obj_noise_target: 'idle'`（响铃那一刻切 `ring` 约 1 s）。

**3. 学校 7 扇门**（`art/doors/`，`doors.py gen / slice`）：做法同后屋门，从整图背景裁 5×5 格（门格居中）局部图生图，再裁出门格；64×64、display 16×16。跨两层的（front / gym_back / gym_hall / darkroom）有现实版和 `_dark` 版，共 4 套；`door_school_real_fire` 只有现实；`door_school_dark_classroom_south`、`door_school_dark_darkroom_east` 只有暗面（layer: dark，没有 `_dark` 后缀）。贴图名 `st_<门id>_<open|closed>[_dark]`，共 22 张。第一次现实版暗房门偏青色，加了"暖棕木 + 橙红漆"后重出。
- 关着的门图是重新画的门板（不是直接裁背景）；背景里门洞那格是纯黑，开门状态盖住它。（暗面单向门 `classroom_south`、`darkroom_east` 在背景里本来是墙，门板按墙里嵌门画。）

**4. 体育馆铃**：`st_noise_school_gym_bell_idle` / `_ring`，64×64，黄铜壁挂铃 + 拉绳；ring 带摇晃和声波弧线。背景在 (43,28) 没画铃，所以铃只靠状态图显示（程序映射见上）。

没做：特写图的游戏内实机验证（仅 `npm run build` 通过；特写 DOM 弹窗按 `public/assets/closeups/<名字>.png` 取图）。

## 2026-12-03 第二批特写（清单 §5，12 张，分支 `claude/art-closeups-2`，基于 main 6655315）
`cu_backroom_highscores`、`cu_forest_glove`、`cu_forest_sedan_freshener`、`cu_gray_phone_numbers`、`cu_gray_kitchen_table`、`cu_gray_sedan_birdbook`、`cu_hardware_counter_note`、`cu_hardware_tape`、`cu_main_street_phone_booth`、`cu_main_street_police_board`、`cu_photo_shop_pickup`、`cu_school_blackboard_real`，全部 1536×1024，一次出图通过，放 `public/assets/closeups/`，manifest 已加（image / layer ui）。做法同第一批：`img-gen` + 风格 C 参考图，`art/closeups/scripts/cu2.py batch` 出、`cu.py fit` 裁到尺寸并量化成 256 色（每张约 0.8–1.3 MB）；提示词在 `specs.py`，原图在 `art/closeups/work/*_raw.png`。图里没有可读文字（手写笔画 / 色块）。
验证：12 张在 dev server 里全部能加载（naturalWidth 1536×1024）；`npm run build` 和 vitest（124 项）通过。没有逐条触发游戏内弹窗。
注意：本分支基于 main，没有第一批（`claude/art-ride-closeups`）的 handover 内容；两条分支合并时 `art/closeups/scripts/specs.py` 会冲突，保留两边的条目即可。

## 2026-12-03 出图规矩（用户定）
出图清单（`docs/story/closeup_art_list.md` 等）里每张图都附一段英文描述，物件写具体并注明 1984 年美国小镇；**出图直接用清单里的英文，不再从中文自行翻译**（餐桌那张被译成中式碗筷就是教训）。清单没有英文的旧条目，以 `art/closeups/scripts/specs.py` 里的英文提示词为准；新条目让剧情会话直接写英文。游戏内文字照旧中文。`cu_gray_kitchen_table` 已按此重画（提交 8255250）。

## 2026-12-03 最后 7 张特写（清单 §6 补充批次二，分支 `claude/art-closeups-3`，基于 main）
`cu_gray_garage_cellophane`、`cu_gray_garage_tray`、`cu_hardware_bulbs`、`cu_forest_floodlight_wire`（现实）；`cu_forest_dark_booth_wall`、`cu_outskirts_dark_pool`、`cu_outskirts_pump_house`（暗面）。1536×1024，量化压缩，manifest 已加，原图 `art/closeups/work/*_raw.png`。提示词**原样取自剧情分支清单 §6 的英文描述**（存成 `art/closeups/scripts/specs3.json`，specs.py 读入），没改写。
- 暗面三张第一次出的偏灰褐、不像第一批的青灰：`cu2.py` 对暗面提示词在前面加了一句"色调和暗面参考图一致：冷青灰近单色、没有暖色"，并把 `cu_dark_blackboard_tower` 加成色调参考，重出 1 次（旧版在 `work/v1/`）。之后三张和黑板塔同一色调。
- 结尾回顾会用的两张：`cu_forest_floodlight_wire`（小屋木梁上的旧电线、缠着新旧黑胶布，通向锈蚀保险盒，窗外是黄昏松林和雾）；`cu_outskirts_dark_pool`（仰视，倒挂在空中的铆接水塔水箱，边缘挂着不落的水珠，底下是半透明薄膜），构图单主体居中，可以当整屏插图。
- 本分支没改 `closeups.json` 和 `closeup_art_list.md`（文字在剧情分支，合并时汇总）。

## 2026-12-04 互动素材第一批（GDD #64，分支 `claude/art-interactions`，基于 main e9a9797）
出图 `art/interactions/scripts/gen.py`（img-gen，提示词英文、1984 年美国小镇、不写作品名、无可读字），后处理 `process.py`（抠品红、切片、像素化、写 manifest）；原图 `art/interactions/work/*_raw.png`（`v1/` 是屏幕偏横的旧机箱）。
| 文件 | 说明 |
|---|---|
| `ui/ui_arcade_cabinet.png`（543×1336） | D1 街机机箱 + CRT 屏幕框，透明 PNG；**屏幕是透明孔洞**，manifest `screen` = {x135, y238, w273, h403}（竖屏，约 2:3，比 3:4 略窄，游戏 canvas 按孔洞缩放 / 居中即可）。机箱上有磨损星星贴纸、摇杆、两个按钮、投币口、空白灯箱，没有字 |
| `sprites/spr_arcade_rocket.png`（384×64，spritesheet，6 格 64×64） | **第 1 条精灵表做成了**：粗像素 8-bit（故意和主画风不同）。帧 0 火箭 / 1 零件（黄齿轮 + 螺栓）/ 2 陨石 / 3–5 爆炸三帧（亮黄小爆 → 橙红大爆 → 灰粉烟团）。透明底。个别边缘有少量品红杂点（1–2 px），像素风下不明显 |
| `ui/ui_arcade_attract.png`、`ui_arcade_gameover.png`（480×640） | 开机 / 结束画面：先出 3:4 图，再缩成 120×160 像素格、20 色、不抖动、放大 4 倍，粗像素。开机：星空里火箭带着信封、齿轮和陨石，上方一个空横幅、底部空条；结束：火箭炸开、碎片和齿轮，下方一块空分数框。都没有字，标题 / 分数程序叠 |
| `icons/icon_arcade_medal_dust/full/empty.png`（160×160） | 吃灰奖（灰暗、蛛网、睡着的火箭）、满载奖（金色、火箭背满零件）、空手奖（铜色、一只空手掌） |
| `ui/ui_payphone_dialpad.png`（767×1190） | D2 1984 年公用电话金属拨号面板，透明底，12 个键面空白。manifest `keys` = 12 个按键的像素矩形（顺序 1 2 3 / 4 5 6 / 7 8 9 / * 0 #，约 143×137，间距 190 左右），数字由程序叠 |
| `states/st_inspect_main_street_phone_booth_idle / ring_a / ring_b.png`（128×192） | D8 电话亭状态图。物件 id `inspect_main_street_phone_booth`（格 (13,5)，类型 inspect）。ring_a 左倾 + 窗亮 + 抖动线，ring_b 右倾，程序交替播 = 抖动。manifest 写了 `origin [0.617, 0.75]`：背景里电话亭底边比 (13,5) 格下沿低约 16 px（背景像素）、中心偏左约 15 px，这个 origin 让图盖住背景里的电话亭。⚠ **待程序**：`OWN_STATE` 里 `obj_inspect` 没有映射，响铃时要程序按状态直接换这几张贴图 |
| `icons/icon_touch_interact_hand.png`、`_lens.png`（128×128） | 触屏互动键亮态图标：手形（可互动 / 对话）、放大镜（可调查）；深褐描边 #34302c + 奶白填色 + 琥珀高光，配现有 `.tc-btn` 奶白圆键。现有触屏键是纯 CSS 文字键，要用这两张得程序加 `<img>` |
| `closeups/cu_gray_phone_numbers.png` | **重画**：旧图纸条上是数字状乱码会和叠加的字打架，新图便签纸完全空白，manifest `text_area` = {x1005, y245, w233, h294}（1536×1024 图里），程序往里叠号码。构图和旧图相近（米色壁挂转盘电话、衣架、窗外黄昏） |
- ⚠ **合并后需转 WebP**：`cu_gray_phone_numbers` 是特写类，我按旧方式出了 PNG；合并时由程序跑 `python src/tools/closeups_webp.py` 并把 manifest 路径改 .webp。其余（街机、拨号盘、图标、电话亭）不是特写，不受影响。
- 没做：照相馆取件单、街机机箱背面贴纸的特写补号码（设计文档 D2 美术项，本批任务里没列）。

## 2026-12-04 PST 主街电话亭改美式（用户裁决，分支 `claude/art-phone-booth`，基于 main bce8d7e）
**选型**：铝框玻璃折叠门亭（正面视角，顶上一条无字白色灯带，亭内壁挂投币电话）。壁挂式在 64 px/格 的正面街景里太小，不选。第一版出的是斜等距角度，和正面取景的背景不搭，改成"正面立面图、只略带俯视"重出。
**做了什么**
1. **背景**：`map_main_street_real.png` 里原来画着英式红亭 + 右后方半透明的第二个亭子，`map_main_street_dark.png` 里画着一个暗色亭（暗面没有鬼影）。**两层都用局部图生图把亭子整个去掉**，补回壁龛里的松树、灰石柱、人行道（裁 512×512，只把亭子周围 (104,120)-(222,318) 区域羽化贴回，其他像素不动）。**以后电话亭只由状态图负责画**（idle 平时也盖在背景上）。
2. **状态图**（128×192，origin/display/位置不变，manifest 的 note 已更新）：`st_inspect_main_street_phone_booth_idle / _ring_a / _ring_b`（现实）。ring_a = 话筒左摆 + 灯带亮 + 暖光晕；ring_b = 话筒右摆 + 灯带暗。新增暗面 `_idle_dark / _ring_a_dark / _ring_b_dark`（冷青灰，带枯藤；manifest 加了 3 条 layer dark）。六帧用同一个裁切框，帧间位置一致。ring_a 光晕边缘的品红杂边在后处理里清掉了。
3. **特写** `cu_main_street_phone_booth`（PNG 256 色 + WebP，1536×1024）：用旧图做参考重画，保留话筒、退币口里的硬币、街灯，红漆框换成拉丝铝框 + 金属板。
4. **`card_lydia_booth` 没动**：它画的是林地边缘的岗亭（`closeup_art_list.md`：岗亭后面一只拿烟的手），不是电话亭。`cu_forest_dark_booth_wall` 也是岗亭墙，没动。
**出图次数**：状态图 idle 2（斜角版弃用）、ring 各 1、暗面 4（d_a 第一次丢了品红底，重出 1）、背景 2（现实 / 暗面各 1）、特写 1，共 13 次。原图和中间图在会话临时目录，没入库。
**验证**：`npm test` 173 项、`npm run build` 通过；生产构建 + Playwright + `?debug&testkit`：`jump('seg2')` 进主街，现实面只剩一个美式亭、位置对准壁龛；设 `flag_deduced_tower` 后 ring_a / ring_b 交替、头顶"!"正常。暗面：实机里暗面几乎全黑且走位没跑通，**没有实机截到暗面电话亭**，只做了按引擎锚点公式（格中心、origin 0.617/0.75）的静态合成，对位和色调正常。
**还剩**：暗面实机目视（带手电走到 (13,7)）；`_dark` 状态图是否也要在暗面响铃时用（现在 `inspectStateTex` 会自动取 `_dark`，应当行）；特写弹窗没逐条触发。

## 2026-12-04 PST 互动素材第二批 + 两张遗留特写（GDD #64，分支 `claude/art-interactions-2`，基于 main 76211c2）
出图 `art/interactions2/scripts/gen2.py`（img-gen，提示词英文、1984 美国小镇、无作品名、无可读字；吉祥物写"原创，不参考任何已有吉祥物"），后处理 `process2.py`（抠品红 / 切片 / 统一缩放 / 写 manifest；特写 4:3 原图居中裁成 3:2，不拉伸）。原图 `art/interactions2/work/*_raw.png`（`v1/` 是弃用的第一版小雾团表）。特写已跑 `closeups_webp.py`，manifest 的 file 指向 `.webp`（PNG 留作后备）。
**出图次数共 13**：取件单 1、机箱背面 1、小雾团表情表 2（第一版头顶卷太像软冰淇淋，以贴纸图为参考重出）、贴纸 1、贴纸机 1、收音机 1、隐藏照片 6，全部一次通过（除表情表）。
| 素材 | 说明 |
|---|---|
| `cu_photo_shop_pickup_slip`（1536×1024，webp） | 照相馆取件单（奶黄三联单、柜台、黄铜灯）。右下空白框 `text_area` = {x850,y648,w474,h119}，程序叠 **555-0142**。 |
| `cu_backroom_arcade_back`（同上） | 街机机箱背面（胶合板、通风格栅、电源线、蛛网），中间白色维修贴纸（条码条 + 空白框）。`text_area` = {x672,y504,w296,h114}，程序叠 **555-0117**。 |
| `spr_mascot_mist`（768×128，6 格 128×128 spritesheet） | 小雾团（E17）：圆圆一团蓝灰雾、两颗黑豆眼、没有嘴 / 手脚、顶上一缕卷须。`frame_names` = neutral / happy / sleepy / surprised / sad / wink，统一缩放，透明底。 |
| `ui_arcade_mascot_badge`（96×96） | 街机开机画面角标：平静表情缩成 32 格、12 色、放大 3 倍，粗像素。 |
| `icon_sticker_smile / sleep / rocket / camera / flashlight / gold`（128×128） | 贴纸 6 张（**数量没等到剧情会话定，按 6 张**）：开心、睡帽、骑火箭、拿相机、拿手电、稀有金箔星形（gold）。白边不干胶质感，和机器顺序 1→6 对应；要多于 6 张再补。 |
| `st_sticker_machine_idle / _dispense`（128×168，display 32×42，origin [0.5,0.92]） | 街机厅贴纸机（E14，固定顺序）：红色铁皮机身 + 玻璃罩里满是彩色贴纸页 + 投币旋钮 + 出口。dispense = 罩子亮黄、出口吐出一张贴纸、旋钮有动线。⚠ 贴图名里的 id 是我拟的 `sticker_machine`，**关卡定了物件 id 后程序 / 关卡改名即可**。 |
| `st_radio_off / _on`（128×112，display 32×28） | 台式 AM/FM 收音机（D3）：米色塑料 + 木纹侧板 + 伸缩天线。on = 刻度窗琥珀色亮 + 红指针 + 喇叭声波弧。同上，id 待关卡定。 |
| `closeups/photo_secret_*.webp`（1024×1024，6 张） | D4 隐藏拍摄点照片（取自设计文档候选，剧情 / 关卡没给新的）：`glow_scrawl` 后巷砖墙荧光符号、`stain_figure` 走廊墙上人形水渍、`window_reflection` 橱窗倒影里街心的人影（真实街上没人）、`puddle_sky` 水洼倒影里不存在的水塔和天空、`fog_handprint` 车后窗雾上的手印和一只眼、`empty_swing` 空操场自己晃的秋千。⚠ glow_scrawl 的荧光符号里有一两个笔画像字母（M / Z），是抽象符号，不是可读文字；如要彻底避免可重出。 |
没做：相册 / 探索日志 UI 框——现有 `ui_clue_photo_frame` 可复用，程序没提需求就没画；取景框"亮边"提示、旋钮面板（D3 设计文档提过）也没画，要的话各 1 次出图。
验证：只做了图片检查（text_area 叠框目视对准、透明底抠图目视），没进游戏；没有跑 `npm test`。
- **补图（用户批准，剧情 8 张贴纸对齐）**：`icon_sticker_yawn`（第 2 张打哈欠）、`icon_sticker_redlight`（第 6 张红灯，暗房红安全灯下通体泛红），128×128，风格尺寸同原 6 张。出图 1 次（两张同一张表，`gen2.py mascot_stickers2` + `process2b.py`）。程序 `STICKER_ART` 里 2、6 改用这两个 icon 即可，不再用 sleepy / wink 帧。

## 2026-12-05 对白头像按新画风重画（13 个，分支 `claude/art-interactions-2`）
`public/assets/portraits/portrait_*.png` 全部重画，key 和 manifest `frame_names` 不变（程序取第 0 帧）。**帧数照旧补齐**：西奥 4（neutral / worried / scared / happy）、琼 4（neutral / angry / scared / happy）、菲利克斯 4（neutral / happy / worried / scared）、以斯拉 2（neutral / scared），其余 9 人各 1 帧 neutral（wren、ruth、sheriff_caldwell、dr_fenn、harvey_pike、gus、otis、lydia、marlene）。
- **尺寸**：每帧 **128×128**（原 48×48），横向 spritesheet（4 帧 = 512×128），透明底，半身像（头顶到胸口），底边对齐、人物居中，同一角色各帧统一缩放。manifest 的 `frame_width/height`、`width/height` 已改。对白框头像格是 32 逻辑像素（`.dlg .portrait`，`background-size: frames*100% 100%`），所以 128 px 是 4 倍余量；`image-rendering: pixelated` 下缩小用最近邻，4× 缩小（z=1 时）会有点粗，z≥2 以上正常。对话记录里的 16 px 小头像已按最近邻缩到 64 px 检查，轮廓和发型 / 帽子 / 眼镜仍能分辨。
- **做法**：`art/portraits/scripts/gen_p.py`（img-gen，参考图 = 新精灵正面帧 + 风格 C1，提示词英文写具体长相 / 衣服，多表情同一张图出 2×2 / 1×2 排版）、`process_p.py`（严格品红距离抠图 → 连通域切帧 → 统一缩放 → 拼表 → 改 manifest）。原图 `art/portraits/work/*_raw.png`，参考帧 `work/ref/`。
- **出图次数 13**（每人 1 次，全部一次通过；孩子的多表情在同一张图里）。长相 / 发型 / 衣服与精灵一致：西奥红帽浅蓝夹克、琼双辫圆眼镜橙毛衣背带裤带对讲机、菲利克斯黑色乱发牛仔夹克、以斯拉卷发灰开衫红相机带、雨衣女孩灰发黄雨衣帽、等等。
- ⚠ **没做**：用程序分支生产构建在对白框里截图核对（本分支没有程序分支的代码，只用 `.dlg .portrait` 的 CSS 规则在静态合成图里核对了 128 px 和 64 px 的显示效果 `art/portraits/work/check.png`）。**请程序分支合并后在对白框里目视一遍**，尤其头像框 `background-size: cover` 与 `frames*100% 100%` 对 128 方帧的显示。

## 2026-12-09 PST 第二章美术需求整理 + P0 概念图（分支 `claude/art-ch2-985c06`）
**做了什么**
1. 出图清单：`docs/art/ch2_asset_list.md`，按 P0/P1/P2，每条含 ID、尺寸帧数、英文出图描述、用途段落。覆盖：雷恩 / 玛琳新动作与表情、桥叠影和追踪叠影、汽水招牌 / `gate_river_signal` / 断口 / 晾挂底片等状态图、特写与插图（无可读文字）、警局 / 河湾桥（现实 + 暗面）/ 图书馆背景、可选符号。
2. 概念图 5 张，`art/ch2/concepts/`（用 `img-gen` 图生图，参考第一章已有素材；仅供确认画风，没入 `public/assets`、没改 manifest）：
   - `c2_wren_states_concept.png`：雷恩 站立 / 头痛雪花 / 透支蹲下 / 静电竖发；
   - `c2_marlene_actions_concept.png`：玛琳 站立 / 撬棍 / 撬棍收尾 / 推开；
   - `c2_river_bridge_dark_concept.png`：暗面河湾桥（河 = 流动的底片，桥墩挂底片，信号灯暗红）+ "桥"叠影躺在断口上；
   - `c2_bridge_mass_detail_concept.png`：断口"桥"叠影的特写版，几十个半透明叠体、面目模糊、无张嘴；
   - `c2_police_station_concept.png`：警局内部（柜台、调度台、证物室铁门）。
3. 生成命令 `art/ch2/work/gen_p0.sh`，不含任何端点和 key。

**核对到的现状（对清单有影响）**
- `spr_wren_c`（96×144）和 `spr_marlene_c`（96×176）已有四向站立 + 走路，"可操作四向"不用重画，第二章只新增动作帧和表情；头像也已是新画风。
- 雷恩 `_ride` 已有；暗面版沿用 ×0.78 规则。

**概念图要点 / 自查**
- 风格和第一章一致（3/4 俯视、深色描边、中等细节）。雷恩没有光头 / 粉裙 / 流鼻血，静电是头发 + 蓝白火花；桥叠影没有张嘴、触手、血腥；追踪叠影按"矮的、无脸灰影"写进了清单，尚未出图。
- 已知问题：① 桥叠影特写里有几张脸眼窝偏黑，略像骷髅，正式出图时提示词加 "soft smudged eyes, no dark sockets"；② 暗面桥图里过桥的小人是参考叠影的"发光头"造型，应换成更矮更糊的无脸灰影；③ 玛琳撬棍动作图撬棍末端有裁切；④ 警局图是整图概念，不是瓦片，尺寸要等关卡定。
- 桥叠影特写的提示词：`... enormous heap lying across the broken gap ... dozens of overlapping translucent pale human bodies ... smooth blurred oval face with faint dark smudges for eyes and no mouth ... No gore, no open mouths, no tentacles, no text.`（完整句见本次命令历史，以清单 §2 `monster_bridge_mass` 英文描述为准）。

**待主会话裁决**（每条附推荐）
1. **雷恩 / 玛琳"可操作四向"是否直接复用 `spr_*_c`？** 推荐：复用，只补动作帧（省约 40 张帧图）。
2. **新动作帧格式**：推荐每个动作一张独立 spritesheet（`spr_wren_c_headache` 等，同第一章骑车帧做法），程序在对应状态 `play` 即可，不改主表。
3. **追踪叠影尺寸**：推荐 24×36（比孩子略矮，和 32×48 的巡逻叠影明显区分）；不出暗面版（只在窥视里出现）。
4. **"桥"叠影做成地图状态图还是背景一部分？** 推荐状态图（768×256，3 帧）盖在断口上，因为它要转头 / 对焦；背景里断口留空。断口宽度待关卡会话。
5. **河湾桥 / 警局 / 图书馆是整图背景还是瓦片？** 推荐沿用第一章做法：整图背景（64 px/格）+ 状态图，不另做瓦片图集，除非关卡会话明确要瓦片（届时在《关卡 → 美术》需求里列，冲突以关卡为准）。
6. **新符号 `sym_people` / `sym_bridge_whole`** 要不要做？推荐：做，P2，成本极低，且能给线索板加分。
7. **主街傍晚 / 夜景背景变体**（大纲 §8.3 可选）：推荐不做，用程序给背景加色调滤镜表示时间。
8. **信号灯三状态（`broken / flicker / lit`）是否在暗面也要？** 推荐：现实、暗面各一套，`flicker` 只出暗面（只在暗面里点亮过程中出现）。
9. 关卡会话如果提出具体瓦片需求，与本清单 §5 冲突时以谁为准——推荐以关卡为准，美术按需求出，清单随之更新。

## 2026-12-09 PST 第二章清单按裁决更新（只改文档，没出正式图）
**已裁决（2026-12-09，用户：全部照推荐）**：上一节美术 9 条待裁决全部采纳；机制、关卡的待裁决同样照推荐。清单 `docs/art/ch2_asset_list.md` 已据此更新：
- 尺寸改按关卡分支 `claude/level-ch2-9c0b8d` 的 `docs/levels/ch2_levels.md`：警局 28×16、河湾桥 64×26、图书馆 20×12、暗房 12×8（冲突时听关卡）。
- **新增**：`map_photo_darkroom_real`（红安全灯、放大机）、`st_phone_booth_dark_ringing`（1–2 帧；第一章已有 `_ring_a_dark/_ring_b_dark`，先核对能否复用）、`st_main_street_roadblock_present/_gone`（货车在场 / 离开）、`st_sign_library`、`st_noise_river_rail_bell_idle/_ring`（现实暗面共用，各一套 `_dark`）。
- **不画**警局、图书馆、暗房的暗面背景，标 `dark_unplayable`，程序加滤镜。
- **信号灯**：数据 `broken → open → spent`；画 broken / flicker（只暗面）/ lit，`spent` 复用 broken。
- **正式出图三处修正已写进英文描述**：桥叠影眼睛柔和抹开、无黑眼窝；过桥小人换成更矮更糊的无脸灰影；玛琳撬棍整根留在画内、不裁切。
下一步：用户确认后按 P0 顺序出正式图（桥叠影、雷恩 / 玛琳新动作帧、追踪叠影、信号灯和断口状态图、三张新地图背景）。

## 2026-12-09 PST 第二章正式出图（分支 `claude/art-ch2-prod-89552c`，基于 `claude/ch2-design` 559d2eb）
出图只用全局 `img-gen`（图生图），脚本在 `art/ch2/scripts/`（`ig.sh` 包装 img-gen；`stitch_bridge.py` / `patch_seam.py` 拼桥图；`export_chars.py` / `export_ch2b.py` 抠品红、切帧、导出、写 manifest；`mf.py` 是 manifest 追加工具）。中间图在 `art/ch2/work/`（png 已 gitignore；提示词 txt 入库）。manifest 新增 56 条，`assets_load` 测试通过。
> ⚠ 提交 `b5cee5c` 误把 `art/ch2/work/*.png` 中间图提交了（约 100 MB），下一提交已移除并加忽略；历史里还在。合并前建议 squash 或重写该分支历史（我没有 force-push 权限）。

**P0 已完成**
| 项 | 文件 / key | 说明 |
|---|---|---|
| 河湾桥背景两层 | `bg_map_river_bridge_real/dark`，4096×1664 | 左右两半图生图拼接 + 接缝统一图生图。**背景里没有信号灯和铁路铃**（状态图负责）。暗面断口实际在 x≈28.8–34.4（关卡 28–33，偏东约 0.8 格），断口留空给 mass 盖。东岸 / 隧道口在现实层有画 |
| `monster_bridge_mass` | 3 帧 448×384，display 112×96，origin 中心 | 0/1 起伏（`idle`），2 转向（`turn`）。**尺寸偏离清单**：清单 768×256（12×4），关卡文档碰撞 x28–33,y9–15（6×7）→ 按关卡做成 ≈7×6。中心放格 (31.6,12.5)。眼睛是柔和浅灰斑，第 3 帧个别脸偏深，无骷髅/张嘴/触手 |
| 雷恩动作帧 | `spr_wren_c_headache`(4) / `_overload`(6：`overload_in` 0–2 + `overload_loop` 3–5) / `_static_hair`(4) | 96×144，display 24×36，底边对齐；另出 `_dark` 版（×0.78，带 `dark_of`） |
| 玛琳动作帧 | `spr_marlene_c_pry`(6，朝右，左行 flipX) / `_shove`(5：0–3 朝右 + 4 朝下) | 96×176，display 24×44；整根撬棍在帧内；同样有 `_dark` |
| 追踪叠影 | `spr_afterimage_follower`，96×144×20（5×4），display 24×36 | 无脸矮灰影，动画 idle/walk + 与 `spr_afterimage_c` 同名的 wander/chase/listen；不出 `_dark` |
| 过桥小叠影 | `spr_afterimage_small`，同格式 | 更矮、模糊、无脸，半透明，仅暗面 |
| 信号灯 | `st_gate_river_signal_broken/_lit`（现实）、`_broken_dark/_lit_dark`、`_flicker_dark`（2 帧） | 64×192，display 16×48，origin 底边中点放在格 (12,9) 下沿。`spent` 复用 broken。红光晕只在帧内，更大的光由程序叠 |
| 警局 / 图书馆 / 暗房 | `bg_map_police_station_real`(1792×1024) / `bg_map_library_real`(1280×768) / `bg_map_photo_darkroom_real`(768×512) | 只画现实层（`dark_unplayable`，没有 `_dark`）。以关卡 ASCII 布局色块图图生图，裁掉外圈后缩放；物件位置大致对应，出口门在底边中央被裁掉一部分（出口触发区不受影响） |
| 主街西南角 | `bg_map_main_street_real/dark` 局部改动 + `st_main_street_roadblock_present/_gone` | x4–5,y14–19 加土路并在南缘树墙开口，(3,16) 松树移除（两层）。状态图 480×192（比关卡 384×192 宽，因为两辆车实际占 x1.9–8.7 格），左上角锚点 (1.5,16)，origin [0,0] |
| 汽水招牌 | `st_gate_main_street_soda_open` / `_open_dark` | 256×192 不透明方块，左上角锚点 = 世界像素 (1664,40)，盖住背景原招牌；暗面是画面唯一暖色 |
| 铁路铃 | `st_noise_river_rail_bell_idle/_ring` + 各 `_dark` | 64×64，格 (11,5) |
| 图书馆招牌 | `st_sign_library` | 192×64，无字 |
| 晾挂底片 | `st_env_hanging_film_a/b/c`（暗面） | 64×128，对应 (20,17)(22,17)(24,17) |
| 特写 | `cu_ezra_photo_marlene` `cu_library_microfilm` `cu_hanging_negatives_bridge` `cu_wren_character_card` `cg_prologue_wren_ezra_film` | 1536×1024 / 1536×864，256 色，PNG + WebP，manifest 指向 .webp。无可读文字。序章那张第一次把雷恩画成棕色短发，已用 `spr_wren_c` 做参考重出 |

**P1 已完成**：`cg_monster_bridge_mass_faces`、`cu_fenn_business_card`、`cu_darkroom_hanging_negatives`、`cu_police_evidence_door`、`photo_marlene_ezra`、`photo_bridge_1982_seven`、`photo_bridge_1982_daniel`；`spr_wren_c_rest`(3) / `_peek`(4)；`st_darkroom_rest_point`、`st_backroom_empty_chair_a/_b`、`st_police_door_evidence_closed/_open`。

**核对 / 没做**
- 第一章已有 `st_inspect_main_street_phone_booth_ring_a_dark/_ring_b_dark`（128×192，同锚点 origin [0.617,0.75]），**可直接复用**，不补 `st_phone_booth_dark_ringing`。
- `st_bridge_gap`（断口状态图）**不单独出**：关卡写明现实层桥完整，暗面断口已画进 `bg_map_river_bridge_dark`，再出一张等于重复背景。
- P1 没做：`spr_afterimage_follower_stand`、`card_clue_*`（等剧情给 ID）、`tiles_*`、`fx_river_film_flow`、暗面 `rest`/`peek` 版（雷恩 `_dark` 的 rest/peek 没出）；`st_main_street_soda_dusk/night` 按裁决不做。
- P2 列表（不做）：`spr_wren_c_seat`、`obj_marlene_pickup`、`obj_fenn_white_sedan`、`sym_people`、`sym_bridge_whole`、`cu_fenn_white_sedan_window`、`cu_dark_phone_receiver`。
- **头像表情**（`portrait_wren/marlene` 新增表情）没做：本分支头像仍是 48×48 的旧版，清单说的 128×128 新画风在别的分支，且任务范围没列头像。
- 暗面主街的**门框 `door_frame_dark`、木板 `door_pry_main_dark_boards`** 没出状态图（关卡里是对象，清单没列）；暗面土路已画进背景。

**待主会话裁决**
1. 暗面断口比关卡偏东约 0.8 格（背景已拼好）：接受，还是把整个暗面桥图左移 ~50 px？
2. `monster_bridge_mass` 按关卡碰撞（≈7×6 格）而非清单 768×256 出图，程序放置中心 (31.6,12.5)，是否认可？
3. 室内三图出口门被裁掉一半：要不要补画门洞（局部图生图）？
4. 图书馆 / 警局内部是否需要真正的瓦片版（`tiles_*`）？目前只有整图背景。
5. 分支历史里有 ~100 MB 误提交的中间图，要不要 squash 后重推？
6. 头像表情（128×128 新画风）要不要另开一轮，基于哪个分支？

## 2026-12-09 PST 第二章修补（分支 claude/art-ch2-fix）

- 警局 / 图书馆 / 暗房出口门：用 img-gen 图生图重画整扇门（`art/ch2/scripts/patch_door.py` 出图，`paste_door.py` 抠出新门贴到出口格底边，旧缺口用左邻墙面镜像补平；原图备份在 `art/ch2/work/orig_*.png`，被 gitignore）。三张背景尺寸不变。暗房出口格按关卡 (6,7) 放，原来的门缺口偏左约 1 格，已盖掉。
- 新增暗面主街状态图（`art/ch2/scripts/export_msd.py`）：`st_door_frame_dark`（64×128，左上锚点世界像素 (256,1088)）、`st_door_pry_main_dark_boards_nailed` / `_pried`（96×64，中心 (288,1248)）。
- 待定：`st_door_frame_dark` 目前是干净的冷色门框，没做"显影不完全"的渐隐（渐隐会被抠图吃掉）；若要加，可在程序里用 alpha 渐变。

## 2026-12-23 PST 第三章出图清单 + 第一批出图（分支 `claude/art-ch3-b1-1223-6cac33`）

清单：`docs/art/ch3_asset_list.md`（三批、优先级、复用、第二三批只列不出）。总览图：`docs/art/ch3_b1_overview.png`。manifest 新增 45 条，全部追加在末尾。`npm run build`、`tsc`、vitest 526 项通过。**没进游戏实机验证**（第三章地图和程序还没有）。

**做法 / 脚本**（`art/ch3/scripts/`）：`refs.py` 裁参考图 → `gen.py <name>`（全局 img-gen，提示词英文）→ `process.py [cg ui props street patch chars]`（抠品红、缩到游戏尺寸、局部补丁对齐、写 manifest）→ `python src/tools/closeups_webp.py` → `compose.py` / `overview.py` 贴背景自查。原图在 `art/ch3/work/`（不入库）。

**经验**：`img-gen -s 1536x1024` 实际出的是 1448×1086（4:3）。整屏图要按宽缩放再裁，不能直接 resize；局部改图时模型会在下方多画一截，`process.py align()` 连纵向高度一起搜。

**给程序会话**
- 场景叠加图的位置在 manifest 的 `origin` + `bg_px`（origin 点在背景图里的像素，每格 64；世界像素 = bg_px / 4）。
- 现有 `st_<id>_<state>` 规则能自动挂上的：`st_noise_ch3_bucket_{lane,field}_{idle,ring}`、`st_inspect_ch3_gus_board_idle`、`st_inspect_photo_cabinet_disassembled`（state = disassembled）、`st_inspect_hess_toolbox_{closed,open}`（物件是 inspect 类型时；做成 device 要另挂）。
- 其余（`prop_ch3_*`、`st_gate_ch3_east_*`、`st_device_pry_pump_house_*`、`st_searchlight_ch3_yard_*`、`st_inspect_hardware_ledger`、`st_chair_backroom_host_empty`）需要类似 `ch2/decor.ts` 的布景表。
- 遮挡排序：`prop_ch3_container_row_back` 底边在 y13 线，`container_a/b/c/west` 在 y15 线；壁龛里的角色要画在 row_back 前面。
- 补丁图（东门、泵房门、排水口）是不透明贴图，应画在角色下面（紧贴背景之上），不要按底边参与人物排序。
- 弹窗图在 `closeups/`（DOM 按需加载）：`ui_darkroom_trays`（`trays`）、`ui_darkroom_print`、`ui_lock_toolbox`（`digits` 4、`keys` 12）、`ui_symbol_card_*`、`cg_ch3_prologue_membrane`。

**和清单 / 关卡不一样的地方**
- 探照灯没复用 `st_lamp_forest_floodlight_*`（松林木杆带草根，叠在房子上像插在墙上），新画 `st_searchlight_ch3_yard_*`。灯头落在 (30,4) 格中心，视觉上挂在房顶南缘 / 墙面上。
- 货车厢左右各宽出碰撞 0.5 格（按 3 格做会比背景里的白色面包车小很多）。
- 皮卡：玛琳开车 + 斗里四人（剧情写"五人挤在车厢里"）。
- 补了关卡有对象但 §7 没列的：司机 `spr_npc_van_driver`、两个铁桶、古斯黑板。
- 现有 `sym_*`（16×16 粉笔瓦片）没有熊、做点牌界面太小，另出 6 张牌；薄膜符号继续用现有瓦片。

**没做**：第一批 P2（账本 / 第二卷 / 工具箱等特写、孩子 NPC、横幅、车灯）、线索卡配图（等剧情定 `image` 名）、第二、三批全部。

## 2026-12-23 PST 第三章第二批出图（分支 `claude/art-ch3-b2-1223-5d5992`）

清单状态：`docs/art/ch3_asset_list.md` §2。脚本 `art/ch3/scripts/`：`gen2.py <name>`（全局 img-gen）→ `fix_forms.py`（调动单补到 7 张）→ `process2.py [lamps barrels doors tech kid cu]` → `python src/tools/closeups_webp.py`。原图在 `art/ch3/work/`（不入库）。

背景：`gen_bg.py`（材质表和物件表）→ `backgrounds2.py [tunnel archive pool]`（按关卡碰撞逐格拼；先把 `src/data/maps/ch3/<地图>.json` 从关卡分支取到 `art/ch3/work/layout/`）→ `python src/tools/backgrounds_webp.py --only <名>` → `overlay2.py <地图> <real|dark> [--blocks]` 自查 → `overview_b2.py`（总览图 `docs/art/ch3_b2_overview.png`）。`backgrounds2.py` 会读 `public/assets/states/` 里的读卡门图，要先跑过 `process2.py doors`。

**给程序会话（锚点）**
- 场景图位置同第一批：manifest 的 `origin` + `bg_px`（origin 点在背景里的像素，每格 64；世界像素 = bg_px / 4）。
- 走 `OWN_STATE` 的物件（`world.ts` 用物件坐标 + origin 摆图）：这批的 origin 都按物件坐标设好了。
- **自动能挂**：`st_noise_tunnel_barrel_{1,2,3}_{idle,ring}`（物件 id `noise_tunnel_barrel_N`，origin [0.5,0.5] = 格中心）。
- **提桶小孩**：`spr_ch3_kid_c` 不改代码就替换占位（`pickTex` 会优先取 `_c`），帧 96×128、display 24×32、底边中点锚点，有 `idle_/walk_<dir>`。另两色 `spr_ch3_kid2_c`、`kid3_c` 要按对象分配（比如 `npc_ch3_kid_b` / `_c` 换贴图），`src/` 我没改。
- **要加代码才显示**：
  - 红灯 `st_lamp_red_gate_{1,2,3,pool}_{on,off}`：名字对得上物件 id，但 `gate` 类型的通用贴图 `obj_gate*` 不在 `OWN_STATE` 里。壁灯 192×192、origin [0.5,0.5]（灯泡在物件格中心）；池厅立灯 192×192、origin [0.5,0.6667]（柱脚在格下沿）。光晕画在图里。现实 / 暗面共用。
  - 门 `st_door_pump_key_*`（物件 `door_pump_key`）、`st_door_archive_reader_*`（`door_archive_reader`）是 `device`，`st_door_shutter_s{1,2}_closed`（物件叫 `prop_tunnel_shutter_s1/s2`，`prop` 类型）：不走 `OWN_STATE`，要进第三章布景表或加规则。竖向门占 1×3 格，origin 是中间一格的中心。关门图按正常排序；**开门图画在角色下面**（两根立柱中间是走人的地方）。铁闸暗面不画。
  - 自动能挂的门（`door_locked`）：`st_door_archive_to_pool_closed`、`st_door_pool_west_closed`、`st_door_pool_service_closed`。
  - 技术员 `spr_npc_technician_{a,b}`：单帧 96×176（24×44）。关卡的 NPC 属性是 `npc_fenn_tech`，已加键 `spr_npc_fenn_tech`（= a 色）能自动匹配；要让第二个人用 b 色，在 `NPC_TEX_ALIAS` 或按对象 id 分配。
- 隧道现实层背景里沿走廊的小红灯泡是**灭的装饰**（不是红灯门，不用交互）；泵房和大厅是暗淡的白色应急灯。
- 背景：5 张 `bg_map_*`，不改代码就能用。没画进去的：红灯、泵房门、铁闸、读卡门、档案室两扇门、铁桶、人物。隧道三扇 `door_locked`（锅炉房、死胡同、附属门）背景里已画门，程序的通用关门贴图会叠在上面，嫌难看就给这三个不画贴图。
- 池厅：现实层背景画了曝光灯 (24,16) 和敞开的西门框；第三批的 `st_exposure_lamp_pool_*` 要盖在灯上。暗面背景里胶片带 ×7、薄膜架、阀轮、电机只有地上的底座，本体等第三批状态图（在那之前这些格子看着是空地上挡路）。粉笔手印圈和三个小圈 (30–31,12–14 等) 已画在暗面背景里。
- 特写：`cu_tunnel_whiteboard`、`cu_trial_record`、`cu_fade_index`、`cu_transfer_forms`、`cu_tape_rack`、`cu_red_phone`（`closeups/*.webp`）。

## 2026-12-23 PST 第三章第三批出图（分支 `claude/art-ch3-b3-1223-5e54db`）

清单和全部 key：`docs/art/ch3_asset_list.md` §3。总览图 `docs/art/ch3_b3_overview.png`。**没进游戏实机验证**（第三批地图和程序还没接）；只做了按 manifest 锚点贴背景的合成自查。

**脚本**（`art/ch3/scripts/`）：`refs3.py`（从已入库精灵拼参考图）→ `gen3.py <name>`（全局 img-gen）→ `process3_img.py [组]`（出图的部分）和 `process3.py [组]`（曝光灯、门缝红光、回声点、检修门、失效红光点、药液，程序直接画，不用出图）→ `python src/tools/closeups_webp.py` → `overlay3.py` 自查 → `overview_b3.py`。

### 给程序会话（锚点）

位置同前两批：manifest 的 `origin` + `bg_px`（origin 点在背景里的像素，每格 64；世界像素 = bg_px / 4）。池厅物件的坐标按 `ch3_levels.md` §3.4。

**名字对得上物件 id、状态名需要程序认一下**
- `membrane_pool`：`st_membrane_pool_{thick,thin,open}`。膜片里已经画了以斯拉的淡影，**不要再叠 `spr_ezra_trapped`**；序章选的三个粉笔符号画在 `symbol_px`（图内像素，缩到 32×32）。`open` 时以斯拉（`spr_ezra_c_rescued_dark`）放在 (20,13) 架子里。
- `ribbon_*`：`st_ribbon_<名>_{tied,lifting,released}`。**固定画在角色下面**，按 y 排序会把点名站位的人（y17）盖住。
- `valve_wheel`：`_closed` / `_open`。`valve_motor`：`_on` / `_off`。`valve_hook`：`_idle` / `_done`（打掉以后一直用 `_done`），**画在阀轮上面**。`valve_echo_point`：`_idle` / `_found`，画在角色下面。
- `exposure_lamp_pool`：现实层 `st_exposure_lamp_pool_{covered,fired}`（叠在背景画好的灯上，origin = 镜片中心）；暗面 `..._dark`（origin = 链脚，格 (24,15)，画在角色和胶片带下面，不挡路）。

**要换贴图 / 加布景表才显示**
- 以斯拉：休会后用 `spr_ezra_c_rescued(_dark)`；坐着 `spr_ezra_c_rescued_sit(_dark)`。
- 玛琳背人：把她的贴图换成 `spr_marlene_c_carry`（帧表和 `spr_marlene_c` 一样），以斯拉不单独画。这张没有暗面版（背人只发生在现实层）。`ch3_levels.md` §6 / §7.4 写的"被背沿用 `spr_ezra_c_ride`"不对，那张是骑车。
- `st_door_pool_service_open`：origin 和关门图同约定（中间一格中心），画在角色下面。
- `fx_school_darkroom_door_red_{off,on}`：`map_school` (23,19)。
- `st_chair_backroom_host_occupied`：和 `_empty` 同锚点（`ch3/decor.ts` 的 `chair_backroom_host`）。
- 红光点失效：`st_gate_main_street_soda_closed`（左上锚定，和 `_open` 同位置；现在 `ch2/decor.ts` 只在 open 时画）、`st_gate_forest_cabin_dead`（`gate_forest_cabin` 现在是占位方块）。
- `st_pickup_soda_tunnel`：三个 `pickup_soda_tunnel_*` 共用，替换通用小方块。
- 第 9 段：`fx_ch3_gray_liquid`（横向 tileSprite）+ `fx_ch3_gray_liquid_front`（朝西推进），高 192 = 3 格走廊。
- `cg_ch3_final_photo`：manifest 的 `photo` = 照片本体在图里的矩形；「不定影」只让这块慢慢变淡。

