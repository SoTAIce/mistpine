# 第一章地图缺的瓦片（交给美术会话）

关卡地图现在只用 manifest 里已有的 5 个图集（`tiles_common_ground/house/interior`、`tiles_dark_photomoss`、`tiles_dark_chalk_symbols`）。下面这些地方用了最接近的已有瓦片代替。美术出图后，只要**新增图集**，并在 `src/tools/levels/lib.mjs` 的 `TILESETS` / `LEGEND` 里加字符映射，重新跑 `node src/tools/levels/build_ch1.mjs`，地图就会换上新瓦片。已有图集的帧号请不要改。

尺寸都是 16×16，除非另有说明。都需要现实版和 `_dark` 版（帧号一致），除非写了"只暗面"。

## P0：影响能不能看懂关卡

| 名字（建议 key / 帧名） | 尺寸 | 用途 | 现在用什么代替 | 用在哪 |
|---|---|---|---|---|
| `tiles_common_wall` 墙顶 / 墙面（`wall_top`、`wall_face`、转角） | 16×16，一套约 8 帧 | 室内墙。现在用墙纸瓦片铺满整块墙体，看不出哪里是墙、哪里是地。**暗面里墙和地板几乎同色，长走廊的边界看不清** | `wallpaper_stripe` / `wallpaper_floral` | 所有室内图，最急的是 `map_school` 暗面 |
| `tiles_forest` 树（`pine_top`、`pine_trunk`）+ 暗面"倒长的松树"（树根朝天） | 16×32 或 2 格拼 | 松林、地图边界。现在的落叶堆看起来像灌木，暗面里几乎看不见 | `leaf_pile`（实心） | `map_forest_edge`、`map_northridge_outskirts`、主街/学校/格雷家的边界树 |
| `tiles_school` 储物柜（关 / 开着门） | 16×16 或 16×32 | 学校走廊的躲藏点和噪声目标。现在躲藏点用代码画的占位图 | 程序占位 `obj_hide_spot` / `obj_noise_target` | `map_school` (4,11–13)、(33,3) 等 |
| 碎玻璃地面（`floor_glass`） | 16×16，只暗面也可以 | 吵地面要一眼看出来。现在是人行道裂缝 | `sidewalk_crack` | `map_school` 长走廊 x20–22 |
| 枯枝地面（`ground_twigs`） | 16×16 | 吵地面 | `grass_leaves_b` | `map_forest_edge` 暗面两片 |
| 家具 / 柜台通用件：桌子、柜台、货架、床、沙发、课桌 | 16×16 若干 | 现在全部是"地基"一种瓦片，分不清是什么 | `foundation` | 所有室内图 |
| 铁丝网 + "禁止入内"牌 | 16×16（横向可平铺） | 松林边缘的边界，要看得出"过不去" | `foundation` | `map_forest_edge` y12、`map_northridge_outskirts` y18 |

## P1：场景辨识度

| 名字 | 尺寸 | 用途 | 现在用什么代替 | 用在哪 |
|---|---|---|---|---|
| 暗房设备：水槽、放大机、显影盘、红色安全灯 | 16×16 各 1–2 帧 | 序章和第 4.2 段的交互物 | `foundation` | `map_school` x20–26 y14–18 |
| 黑板（含粉笔槽） | 16×16 ×3 横拼 | 教室北墙，暗面叠粉笔"塔" | 墙纸 | `map_school` (44–46,2) |
| 台球桌（4×2 格）、旧街机、线索板（墙面） | 64×32 / 16×32 / 32×16 | 后屋据点 | `foundation` / 墙纸 | `map_backroom` |
| 店面立面：火箭霓虹、照相馆橱窗、五金店招牌、警局台阶旗杆、"汽水"红霓虹（坏一半闪烁 2 帧） | 按店宽 | 主街认路 | 外墙 + 窗 | `map_main_street` |
| 电话亭、长椅、邮筒、路灯 | 16×32 / 16×16 | 主街道具 | `foundation` / 无 | `map_main_street` |
| 岗亭（现实）/ 倒下的岗亭墙（暗面） | 48×32 | 莉迪亚的位置；烧印点 | `brick` / `foundation` | `map_forest_edge` |
| 伐木小屋外墙、破窗、吊钩 | 16×16 | 小屋红光门 | `siding_red`、`window` | `map_forest_edge` x15–21 |
| 水塔支腿（现实）、倒挂显影池（暗面，大型背景） | 支腿 16×32；池子约 112×80 | 终局地标 | `foundation` / 深色柏油 | `map_northridge_outskirts` x17–23 y7–11 |
| 坏路灯（接触不良） | 16×32 | 外围引诱点 | 程序占位灯 | `map_northridge_outskirts` (15,13) |
| 装卸区、水泵房、白色厢式货车 | 若干 | 外围场景 | `foundation` / `brick` | `map_northridge_outskirts` |
| 车库卷帘门、晾衣绳、尖桩栅栏 | 16×16 | 格雷家 | `foundation` | `map_gray_house` |
| 黑色轿车 | 48×16 | 格雷家门口、松林远处 | `foundation` | `map_gray_house`、`map_forest_edge` |

## P2：润色

| 名字 | 尺寸 | 用途 | 备注 |
|---|---|---|---|
| 草地 / 土路 / 柏油的转角过渡 | 16×16 | 现在只有直边 | style_guide §8 第 7 条已记 |
| 警戒线（暗房门口） | 16×16 | 4.2 氛围 | 现在是调查点 |
| 室内门（开 / 关）作为瓦片 | 16×32 | 现在门由程序占位图画 | 门洞用 `doorframe_*` |
| 晾挂底片作为对象精灵 | 16×32 | `tiles_dark_hanging_film` 是 16×32，不能放进 16×16 瓦片层；建议程序把它当对象精灵画在 `inspect_school_dark_hanging_film` 位置 | 已有资源，不用新画 |
