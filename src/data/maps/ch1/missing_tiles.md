# 第一章地图缺的瓦片（交给美术会话）

> 状态更新于 2026-11-29。美术在 11-28 补齐了 P0 全部和 P1 全部，新图集都带 `_dark` 版，已有图集的帧号没动。关卡脚本已经接上新图集，并重新生成了 8 张地图。截图检查显示正常，控制台没有缺图警告。
>
> 需求和 key / 帧名的对照表见 `art/style_guide.md` 7.1 节，帧号查 `public/assets/manifest.json` 的 `frame_names`。

以后接新瓦片的方法不变：美术**新增图集**（不要改已有图集的帧号）→ 在 `src/tools/levels/lib.mjs` 的 `SET_KEYS` / `LEGEND` 里加映射，或在 `maps/*.mjs` 里用 `Grid.put` / `Grid.piece` 放进 deco 层 → 运行 `npm run maps:ch1`。

## 已替换

| 原需求 | 现在用的图集 / 帧 | 用在哪 |
|---|---|---|
| P0 室内墙顶、墙面 | `tiles_common_wall`（`wall_top_*`、`wall_face`、`wall_face_school` 等，按邻格自动选） | 所有室内图 |
| P0 树、暗面倒长的松树 | `tiles_forest`（`pine_top`、`pine_trunk`、`forest_fill`、`bush`），暗面用 `_dark` 版 | 松林、外围、各图边界 |
| P0 学校储物柜（关 / 开） | `tiles_school` `locker_*` | `map_school` 西墙储物柜、北侧死胡同柜门 |
| P0 碎玻璃地面 | `tiles_noise_floor` `floor_glass` / `floor_glass_tile` | `map_school` 长走廊 x20–22 |
| P0 枯枝地面 | `tiles_noise_floor` `ground_twigs` / `ground_twigs_dirt` | `map_forest_edge` 暗面两片 |
| P0 家具：桌子、柜台、货架、床、沙发、课桌 | `tiles_furniture` | 所有室内图 |
| P0 铁丝网 +"禁止入内"牌 | `tiles_fence` `chain_fence*` | 松林 y12、外围 y18 |
| P1 暗房设备：水槽、放大机、显影盘、安全灯 | `tiles_school` `darkroom_*` | `map_school` 暗房 |
| P1 黑板 | `tiles_school` `blackboard_*` | `map_school` 教室北墙 |
| P1 台球桌、旧街机、线索板、吊灯 | `tiles_backroom` | `map_backroom` |
| P1 店面招牌：火箭、照相馆、五金店、警局、汽水招牌（含闪烁帧）、橱窗 | `tiles_main_street` `sign_*`、`window_*` | `map_main_street` |
| P1 电话亭、长椅、邮筒、路灯、警局台阶、旗杆 | `tiles_main_street` | `map_main_street` |
| P1 岗亭 | `tiles_forest_edge` `guard_booth_*` | `map_forest_edge` |
| P1 伐木小屋外墙、破窗、吊钩 | `tiles_forest_edge` `cabin_*` | `map_forest_edge` x15–21 |
| P1 水塔支腿、倒挂显影池 | `tiles_northridge` `water_tower_leg_*`、`inverted_pool_*`（7×5 拼） | `map_northridge_outskirts` |
| P1 坏路灯 | `tiles_northridge` `broken_lamp_*` | 外围 (15,13) |
| P1 装卸区、水泵房、白色厢式货车 | `tiles_northridge` `dock_*`、`pump_house_*`、`white_van_*` | 外围 |
| P1 车库卷帘门、晾衣绳、尖桩栅栏 | `tiles_fence` | `map_gray_house` |
| P1 黑色轿车 | `tiles_forest_edge` `black_sedan_*` | 格雷家门口、松林 |
| P2 警戒线 | `tiles_school` `caution_tape` | 暗房门口 |

## 还缺

| 名字 | 尺寸 | 用途 | 现状 | 谁来做 |
|---|---|---|---|---|
| 草地 / 土路 / 柏油的转角过渡 | 16×16 | 现在只有直边 | style_guide §8 第 7 条已记 | 美术 |
| 室内门（开 / 关）瓦片 | 16×32 | 门对象现在用程序占位图画；门洞用 `doorframe_*` | art_handover 末尾"还缺"已列 | 美术 |
| 晾挂底片作为对象精灵 | 16×32 | 资源 `tiles_dark_hanging_film` 已经有了，但它是 16×32，不能放进瓦片层；需要程序把它当对象精灵画在 `inspect_school_dark_hanging_film` 的位置 | 程序还没接 | 程序 |

## 备注

- `tiles_common_house` 的 `foundation`（地基）仍然作为通用实心底，用在家具、招牌等 deco 层下面，以及没有专门瓦片的建筑主体。上面盖着 deco，基本看不到。只有在某处明显"看不出是什么"时，才需要再补专门的瓦片。
- 夜晚和暗面的整体亮度偏暗（截图里松林现实层夜晚、暗面学校、外围都很暗）。这是光照设计，不是缺图。真人试玩时请留意可读性。
