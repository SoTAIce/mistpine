# 特写图、过场插图、线索卡：出图清单（GDD §11 #59）

> 剧情会话写，美术会话照此出图。数据已经接好：`src/data/closeups.json`（特写）、`src/data/dialogue/ch1/prologue.json` 里的 `cg`（过场插图）、`src/data/clues.json` 的 `image` 和 `items.json` 的 `card_image`（线索卡）。图还没画时游戏里只显示文字卡，出一张接一张即可。

> **出图规矩（用户定，2026-12-03）**：清单里每张图都要附一段**英文描述**，物件写具体（比如"晚餐盘 + 刀叉"，不写"碗筷"这类容易被画成别的文化的词），并注明是 **1984 年美国小镇**。出图直接用这段英文，美术不再从中文自行翻译。游戏内文字照旧用中文。已有的表格里还没有英文列的图，出图时由美术先按 `art/closeups/scripts/specs.py` 里的英文提示词为准；新增条目请剧情会话直接写英文描述。例：`cu_gray_kitchen_table` 的英文见 specs.py。

## 0. 通用要求

- **放哪里**：`public/assets/closeups/<文件名>.png`。
- **尺寸**：特写 `cu_*` 1536×1024；过场插图 `cg_*` 1536×864；线索卡 `card_*` / `photo_*` 1024×1024。
- **画风**：风格 C（整图背景那套画风，GDD §11 #53、#54）。参考 `art/concepts/style/prompts.md` 和对应地图的整图背景。特写不是像素小图，是同一画风的近景插画。
- **层**：除非标了"暗面"，都是**现实层**：1984 年秋，暖橙、褐、褪色的红和芥末黄，傍晚带一层青灰的雾。暗面的几张用负片色：亮处发黑，暗处发灰白，偏冷的青灰和褐色。
- **不要出现能读的文字**：牌子、名牌、笔记、照片上的字都画成看不清的笔画或色块。游戏里的标题和说明由程序叠加。
- **致敬边界**（GDD §2）：不画原著的人物、场景、Logo 和字体；不用彩灯配字母；怪物"叠影"只画成糊掉的多层重影，没有脸。
- **人物**：长相、服装以角色精灵 `public/assets/sprites/spr_<角色>_c.png`（孩子）、`spr_npc_<角色>_c.png`（大人）和概念图 `art/concepts/out/<角色>_front.png` 为准。特写里人物尽量只出现手、背影或局部。
- **优先级**：P0 = 主线必经、最影响观感；P1 = 可选调查点。建议先出过场插图和 P0。

## 1. 过场插图（序章显影，`prologue.json`）

一共 4 张，其中 2 和 3 是同一构图的差分（3 = 2 加上人影），4 是 3 的差分（人影更近）。

| 文件名 | 尺寸 | 用在 | 画面 | 参考 |
|---|---|---|---|---|
| `cg_prologue_enlarger` | 1536×864 | 放大机第一句起，到"去显影盘"收起 | 学校暗房，只有一盏红色安全灯。12 岁的以斯拉（深棕卷发、灰色毛线开衫、脖子上挂黑色单反、红色相机带）侧身站在放大机前，手按着计时开关。放大机的光柱照在白色相纸上，四周全是红黑色的阴影。晾相纸的绳子从画面上方穿过。 | `map_school_real.png` 暗房区域（约 x20–26, y14–18）；`spr_ezra_c.png`；`art/concepts/out/ezra_front.png` |
| `cg_prologue_print_back` | 1536×864 | 显影盘第一句 | 俯视显影盘：相纸泡在药水里，图像刚浮出一半。照片内容是"这间暗房 + 以斯拉的背影"（照片里的照片，红光下偏褐）。药水表面有细小的反光。画面边缘能看到以斯拉的手指捏着夹子。 | 同上；`public/assets/photos/photo_prologue_print.png` 的构图 |
| `cg_prologue_print_figure` | 1536×864 | 第二句（人影出现）到以斯拉回头前 | **和上一张同一构图**，只是相纸上以斯拉背后多了一个很高的人影：拍糊了，三四层半透明重影叠在一起，没有脸。 | 同上；叠影外形见 `spr_afterimage_c.png`（只取"多层重影"的感觉，不要清楚的轮廓） |
| `cg_prologue_print_closer` | 1536×864 | "红灯开始闪"到"去门口"前 | 同一构图，相纸上的人影已经贴到以斯拉身后，一只很长的手搭在他肩上。安全灯的红光比前两张更暗、更闪烁（可以加一点横向的闪烁条纹）。 | 同上 |

## 2. 特写图（`closeups.json`）

| 文件名 | 尺寸 | 物件 ID | 优先级 | 画面 | 参考 |
|---|---|---|---|---|---|
| `cu_darkroom_enlarger` | 1536×1024 | `inspect_darkroom_enlarger` | P0 | 老式放大机的近景：片夹里夹着一条底片，下方白色相纸在红光里发亮。 | `map_school_real.png` 暗房 |
| `cu_darkroom_trays` | 1536×1024 | `inspect_darkroom_trays` | P0 | 三只并排的显影盘，最右那只盘底沉着一张全黑的相纸。白天，红灯熄着，冷白的走廊光从门口斜照进来。 | 同上 |
| `cu_darkroom_sink` | 1536×1024 | `inspect_darkroom_sink` | P0 | 水槽近景，半槽静水像一块黑玻璃。水面倒映的天花板略高、略歪（很细微的不对劲）。 | 同上 |
| `cu_darkroom_floor_tile` | 1536×1024 | `inspect_darkroom_floor_tile` | P0 | 一块颜色稍浅的地砖，裂了一道细缝，缝里卡着一小片黑色塑料（镜头盖的边）。旁边有粉笔圈过的痕迹（警察画的）。 | 同上 |
| `cu_school_police_tape` | 1536×1024 | `inspect_school_police_tape` | P0 | 暗房门口，黄色警戒胶带斜拉过门框；门锁位置是一个被撬开的窟窿，木头茬翻起来。胶带上的字画成不可读的黑色笔画。 | `map_school_real.png` 暗房门口 |
| `cu_dark_blackboard_tower` | 1536×1024 | `inspect_school_dark_blackboard` | P0 | **暗面**。教室黑板（负片色：黑板发灰白、粉笔线发黑），上面画着一座塔，塔顶一面小旗，线条有点抖。黑板槽里一截粉笔头。灰絮飘在空中。 | `map_school_dark.png` 教室（约 x41–50, y3–12）；符号样式见 `docs/story/chapter1.md` §4.3 |
| `cu_dark_hanging_film` | 1536×1024 | `inspect_school_dark_hanging_film` | P0 | **暗面**。从天花板垂下一长条底片，每一格都是同一间暗房，越往下格子里的人影越近。底片边缘卷曲、半透明。 | `map_school_dark.png` 教室 |
| `cu_backroom_campaign_map` | 1536×1024 | `inspect_backroom_pool_table` | P0 | 台球桌绿呢上摊着一张手绘的奇幻地图（塔、森林、河流的图形，没有文字），几颗多面骰子，铅笔，三张摊开的角色卡。桌边一把空椅子。 | `map_backroom_real.png` 台球桌 |
| `cu_backroom_clue_board` | 1536×1024 | `inspect_backroom_clue_board` | P0 | 软木线索板，钉满图钉和便签卡，几条红毛线连着照片和卡片（卡片上的字画成笔画）。毛线的颜色和质感像从毛衣上拆下来的。 | `map_backroom_real.png` 线索板 |
| `cu_backroom_arcade` | 1536×1024 | `inspect_backroom_arcade` | P0 | 旧街机屏幕近景：原创游戏《火箭邮差》，一枚小火箭在星星之间送信封，像素风格的游戏画面。机柜侧面有贴纸磨损的痕迹。不要画成任何真实存在的街机。 | `map_backroom_real.png` 街机 |
| `cu_soda_sign_neon` | 1536×1024 | `inspect_main_street_soda_sign` | P0 | 主街的红色霓虹汽水招牌（字形画成不可读的霓虹弯管），一半灯管亮、一半熄灭。底下的人行道被映成暗红色。**不要**在画面里暗示灰斑（P3 要靠推理找到）。 | `map_main_street_real.png` 汽水招牌（约 (27,7)） |
| `cu_sheriff_folder` | 1536×1024 | `obj_sheriff_folder` | P0 | 警长攥着牛皮纸文件夹的手（深棕制服袖口），指节发白，文件夹边上露出半张照片的白边。 | `spr_sheriff_caldwell_c.png` |
| `cu_pike_window_fog` | 1536×1024 | `inspect_photo_shop_frames` | P1 | 照相馆橱窗里一排旧相框，最大的一张是 1950 年大雾中的主街黑白照片：街景和现在几乎一样，雾里有一个说不清的高瘦影子。 | `map_photo_shop_real.png` 橱窗；主街构图参考 `map_main_street_real.png` |
| `cu_pike_sample_wall` | 1536×1024 | `inspect_photo_shop_samples` | P1 | 照相馆样品墙：婚礼照、毕业照、全家福。右下角一张全家福里，一块灰斑正好盖在一个人的位置上。 | `map_photo_shop_real.png` |
| `cu_marlene_name_tag` | 1536×1024 | `npc_marlene` | P1 | 玛琳绿色五金店围裙胸前的一块名牌（字不可读），边角被抠得翘起；旁边是黑色皮夹克的领子和一缕褪色的紫发。 | `spr_marlene_c.png` |
| `cu_ezra_desk_notebook` | 1536×1024 | `inspect_ezra_desk` | P0 | 以斯拉书桌上摊开的主持人笔记：封面画着一座灰色的塔，内页是手绘图例符号（塔、水滴、箭头、钥匙、眼睛、断桥、灯、手）和小记号，没有可读文字。旁边有铅笔、骰子、台灯。 | `map_gray_house_real.png` 以斯拉卧室；符号见 `chapter1.md` §4.3 |
| `cu_ezra_spell_cards` | 1536×1024 | `inspect_ezra_drawer` | P0 | 拉开的抽屉里，一叠硬纸板卡片，中间镂空成符号（钥匙、眼睛、塔、灯、手）。一张卡被台灯照着，墙上投出钥匙形状的影子。 | 同上 |
| `cu_daniel_badge_photo` | 1536×1024 | `inspect_ezra_wall_photo` | P0 | 墙上镶框的照片：丹尼尔·格雷（30 多岁，笑起来和以斯拉很像，深棕卷发）胸前别着工作证（字不可读），身后是一座高高的水塔。照片有点褪色。 | `map_gray_house_real.png`；以斯拉的长相参考 `ezra_front.png` |
| `cu_ezra_character_sheet` | 1536×1024 | `inspect_ezra_bed` | P1 | 枕头底下露出一张手写的跑团角色卡，画着一个小小的持灯人物肖像，各栏都是不可读的手写笔画。 | `map_gray_house_real.png` 以斯拉卧室 |
| `cu_missing_poster` | 1536×1024 | `inspect_gray_flyers` | P0 | 茶几上一沓复印的寻人启事，复印得有点歪，黑白照片上是挂着相机、眯着眼的以斯拉，标题和文字画成不可读的粗笔画。 | `map_gray_house_real.png` 客厅；`ezra_front.png` |
| `cu_gray_garage_darkroom` | 1536×1024 | `inspect_gray_garage_enlarger` | P0 | 车库改的小暗房：罩着防尘布的家用放大机、三只显影盘、墙上一盏小安全灯（灯泡是白的）、冲洗台上一卷红色玻璃纸。日光从车库门缝漏进来。 | `map_gray_house_real.png` 车库（x32–37, y9–16） |
| `cu_gray_clothesline_fog` | 1536×1024 | `inspect_gray_clothesline` | P1 | 后院晾衣绳上夹着几张晾干的相纸，每张拍的都是雾；其中一张雾里隐约有水塔的轮廓。 | `map_gray_house_real.png` 后院 |
| `cu_northridge_sign` | 1536×1024 | `inspect_forest_no_entry_sign` | P0 | 铁丝网上挂的白底红字警告牌（字不可读），螺丝锈黑；牌子背面一角能看到用小刀刻的一排计数划痕。傍晚松林、浓雾。 | `map_forest_edge_real.png` 铁丝网（y12） |
| `cu_lydia_keycard` | 1536×1024 | `npc_lydia_chen` | P1 | 莉迪亚挂在胸前的门禁卡（照片里的她更年轻，字不可读），白色实验服领口、褐色药渍，指间夹着一支烟，烟灰快掉了。 | `spr_npc_lydia_chen_c.png` |

## 3. 线索卡（`clues.json` 的 `image`、`items.json` 的 `card_image`）

> `photo_*` 名字是照片类线索，`public/assets/photos/` 里已经有旧版（像素小图）。如果线索板要高清版，按 1024×1024 重出到 `public/assets/closeups/`；能直接复用就不用重画，由美术和程序决定。

| 文件名 | 尺寸 | 线索 | 画面 | 参考 |
|---|---|---|---|---|
| `card_ezra_missing` | 1024×1024 | `clue_ezra_missing` | 台球桌上，琼拆开的改装对讲机（长天线），扬声器网罩旁画几道表示杂音的波纹；背景是空着的主持人椅子。 | `map_backroom_real.png`；`spr_june_c.png`（对讲机） |
| `card_darkroom_locked` | 1024×1024 | `clue_darkroom_locked` | 从暗房里面看门：门闩从里面插着，红色安全灯亮着，水槽边地上一块相机形状的空印子。 | `map_school_real.png` 暗房 |
| `photo_gray_spot` | 1024×1024 | `clue_gray_spot_photos` | **已有旧版**。三张学校走廊的黑白照片叠在一起，每张都有一块灰斑，位置一张比一张靠近暗房门。 | `public/assets/photos/photo_gray_spot.png` |
| `card_red_bulbs` | 1024×1024 | `clue_red_bulbs` | 五金店货架上一排空了的红灯泡格子，只剩价签（数字画成笔画），最后一格里还躺着一只红灯泡。 | `map_hardware_store_real.png` |
| `card_fenn_visit` | 1024×1024 | `clue_fenn_visit` | 从窗缝往里看：客厅里穿灰色开衫、银框眼镜的老人背对窗户，手里拿着牛皮纸文件夹；门口停着一辆黑色轿车的车尾。 | `map_gray_house_real.png`；`spr_npc_dr_fenn_c.png` |
| `photo_father_badge` | 1024×1024 | `clue_father_badge` | **已有旧版**。丹尼尔戴工作证的照片，背景水塔（可以和 `cu_daniel_badge_photo` 同构图裁成方形）。 | `public/assets/photos/photo_father_badge.png` |
| `card_sym_tower` | 1024×1024 | `clue_symbol_tower` | **暗面**。黑板局部：粉笔画的塔和小旗，负片色。可以从 `cu_dark_blackboard_tower` 裁。 | 同 `cu_dark_blackboard_tower` |
| `card_hanging_film` | 1024×1024 | `clue_how_ezra_vanished` | **暗面**。底片的一格放大：暗房里，重影的长手把以斯拉按向显影盘的水面，水面没有水花。画面克制，不要血腥。 | `cu_dark_hanging_film`；`spr_ezra_c.png` |
| `photo_dark_ezra_room` | 1024×1024 | `clue_symbol_drop` | 冲洗出来的照片：负片色的以斯拉卧室，墙上一个粉笔画的水滴。照片白边。（`photos.json` 冲洗结果也用这个名字） | `map_gray_house_dark.png` 卧室 |
| `photo_dark_soda_sign` | 1024×1024 | `clue_symbol_arrow_down` | 冲洗出来的照片：负片色的主街汽水招牌下，人行道上一个粉笔画的向下箭头，红霓虹的位置是一团暗红的雾。（`photos.json` 冲洗结果也用这个名字） | `map_main_street_dark.png` 汽水招牌 |
| `photo_darkroom` | 1024×1024 | `clue_yellow_figure` | **已有旧版**。负片色的暗房照片，水槽边一个穿黄雨衣的矮小人影，看不清脸。 | `public/assets/photos/photo_darkroom.png`；雷恩外形 `wren_front.png`（只要剪影和黄雨衣） |
| `card_lydia_booth` | 1024×1024 | `clue_lydia_warning` | 岗亭后面，一只拿着烟的手在发抖，烟灰落在白色实验服上；远处雾里隐约一座水塔。 | `map_forest_edge_real.png` 岗亭；`spr_npc_lydia_chen_c.png` |
| `card_lydia_keycard` | 1024×1024 | `clue_keycard_exists` | 门禁卡正被塞进实验服领口，只露出一角和挂绳。 | 同上 |
| `card_ezra_warning` | 1024×1024 | `clue_ezra_warning` | **暗面**。半透明的胶片薄膜内侧，用粉笔画的两个符号：一只眼睛、一座断掉的桥。薄膜后面隐约是一只发灰的手。 | `spr_ezra_trapped.png`；符号见 `chapter1.md` §4.3 |
| `card_gm_legend` | 1024×1024 | 道具 `item_gm_notebook` | 主持人笔记的图例页：8 个手绘符号（塔、水滴、向下箭头、钥匙、眼睛、断桥、灯、手）排成两列，旁边的说明画成不可读的手写笔画。 | `chapter1.md` §4.3；可和 `cu_ezra_desk_notebook` 同一本笔记 |

## 4. 数量

- 过场插图 4 张（2 张是差分）。
- 特写 24 张（P0 18 张，P1 6 张）。
- 线索卡 15 张，其中 3 张已有旧版可以先用。

## 5. 补充批次：12 个"!"点（2026-12-03，剧情会话，全部 P1）

`closeups.json` 已写好文字，图还没画时只显示文字卡。尺寸都是 1536×1024，现实层，**图里不放可读文字**。

| 文件名 | 物件 | 画面 |
|---|---|---|
| `cu_backroom_highscores` | `inspect_backroom_boxes` | 纸箱里堆着断了杆的摇杆，最底下一张手写的分数榜，第一行被涂了三层白色修正液，底下隐约透出深色笔迹（字画成笔画）。 |
| `cu_forest_glove` | `inspect_forest_fence` | 铁丝网顶端的刺上挂着一只褪成灰色的小孩毛线手套，拇指处有一块颜色不同的补针；浓雾，水珠挂在线头上。 |
| `cu_forest_sedan_freshener` | `inspect_forest_black_sedan` | 黑色轿车的后视镜上挂着一片崭新的松树形空气清新剂，背景是真的松林和雾，车里只能看到一个模糊的人影轮廓。 |
| `cu_gray_phone_numbers` | `inspect_gray_phone` | 墙上的米色电话旁，便签纸上一排号码被横线划掉，最后一行没划，笔迹比别的更新更黑（字画成笔画）。 |
| `cu_gray_kitchen_table` | `inspect_gray_kitchen_table` | 餐桌一角三套盘子和刀叉，两套有使用痕迹，一套干干净净，盘沿有一圈未干的水痕。窗外是秋天的下午光。 |
| `cu_gray_sedan_birdbook` | `inspect_gray_black_sedan` | 黑色轿车仪表盘上摊开的鸟类图鉴，书页间夹满彩色书签，其中一页折了角，页上是一只小小的褐色鸟（只画鸟，不要字）。 |
| `cu_hardware_counter_note` | `inspect_hardware_counter` | 五金店柜台：收银机上贴着黄色便签，一旁摊着写了一半的几何作业，几何图形可见，满桌橡皮屑，一块绿色围裙搭在椅背上。 |
| `cu_hardware_tape` | `inspect_hardware_shelf` | 货架上一格乱糟糟的胶带，价签被反复涂改；最底下单独压着一卷，贴着一张小纸条（字画成笔画）。 |
| `cu_main_street_phone_booth` | `inspect_main_street_phone_booth` | 老式公用电话亭的特写：听筒悬着，退币口里一枚两毛五硬币，微微反光；玻璃上有一点雾气。 |
| `cu_main_street_police_board` | `inspect_main_street_police` | 警局门口的软木告示板，十几张寻狗启事（都是同一条毛茸茸的大狗），只有一张发黄的通缉令，被挤在角落。 |
| `cu_photo_shop_pickup` | `inspect_photo_shop_counter` | 柜台上一沓牛皮纸照片袋，最上面一袋没封口，露出一角：一个穿黑皮夹克的短发女孩在五金店门口，侧脸，不看镜头。 |
| `cu_school_blackboard_real` | `inspect_school_blackboard_real` | 擦得很干净的黑板一角，粉笔画着一个小哭脸，旁边又被人补了一个更大的哭脸（画成线条，不要字）。 |

本批没做的 7 个点已在第 6 节补上。

## 6. 补充批次二：最后 7 个"!"点（2026-12-03，剧情会话）

`closeups.json` 已写好文字，图没画时只显示文字卡。尺寸都是 1536×1024，**图里不放可读文字**。**英文描述直接拿去出图**（1984 年美国小镇）。`cu_forest_floodlight_wire`、`cu_outskirts_dark_pool` 同时用在第一章结尾回顾（`src/data/recap.json`）。

| 文件名 | 物件 | 层 | 英文描述 |
|---|---|---|---|
| `cu_gray_garage_cellophane` | `inspect_gray_garage_cellophane` | 现实 | A roll of red cellophane (safelight filter film) lying on a wooden developing bench in a cluttered 1984 American suburban garage darkroom; its curled edge is held up toward a small high window, and through the translucent red sheet the garage turns the color of a sunset. Nearby: a plastic photo tray, wooden tongs, a coiled extension cord. Dusty afternoon light through a garage door gap. Warm brown, orange and faded red palette, no readable text. |
| `cu_gray_garage_tray` | `inspect_gray_garage_tray` | 现实 | Three shallow white plastic photo developing trays lined up on a garage workbench in a 1984 American home, each holding a little still chemical liquid; on the rim of each tray there are small pencil dots (one dot, two dots, three dots) marking which is which. A pair of bamboo-tipped print tongs rests across one tray, a kitchen timer beside them. Dim warm garage light, a bare white bulb overhead turned off. No readable text. |
| `cu_hardware_bulbs` | `inspect_hardware_bulbs` | 现实 | A metal shelf in a 1984 American small-town hardware store: a row of empty cardboard bulb sockets with clean circular rings in the dust where red light bulbs used to sit, small hand-written price tags (numbers drawn as illegible strokes) clipped to the shelf edge, and in the very last compartment one single red incandescent bulb still lying, its filament intact. Warm shop lamp light, dust motes. No readable text. |
| `cu_forest_floodlight_wire` | `inspect_forest_floodlight_wire` | 现实 | Inside an abandoned logging cabin in the pine forest, an old rubber-coated electrical wire hangs from a wooden roof beam; at several places the cracked insulation is wrapped in layers of black electrical tape, some old and gray-white and brittle, some fresh and glossy. The wire runs down the wall toward a rusty gray metal fuse box. Dusk blue-grey light through the cabin wall gaps, fog outside. No readable text. |
| `cu_forest_dark_booth_wall` | `inspect_forest_dark_booth_wall` | **暗面** | **Dark-side negative-color image.** A flat wall panel fallen face-up on gray ashen ground in a pine forest at night, its surface perfectly smooth and matte like a freshly wiped blackboard, with a faint cold sheen like glass left on a windowsill overnight; no scratches, no writing. Pale gray floating dust, upside-down pine roots dimly visible in the fog behind. Light only at the edges; negative-film palette (bright areas black, dark areas pale gray), cold blue-gray and brown. No readable text. |
| `cu_outskirts_dark_pool` | `inspect_outskirts_dark_pool` | **暗面** | **Dark-side negative-color image.** Looking straight up at an enormous inverted water tank hanging in the sky above a gray industrial yard, its rim lined with fat water droplets that hang motionless and never fall; the underside is a thin translucent film-like membrane, gently rippling as if breathing. Gray ash dust drifts in the air; the tank is an old riveted steel water tower reversed, with its legs pointing upward. Negative-film palette (bright areas black, dark areas pale gray), cold blue-gray and brown, no faces, no figures. No readable text. |
| `cu_outskirts_pump_house` | `inspect_outskirts_pump_house` | 暗面 | **Dark-side negative-color image.** A small concrete pump-house door at the foot of a water tower complex: the padlock is brand new and shiny, the metal door and frame are old with peeling paint; under the door a small patch of wet soft mud spreads out, as if water is slowly flowing inside. Pale gray weeds, a thin mist, one dim light source only. Negative-film palette (bright areas black, dark areas pale gray), cold blue-gray and brown. No readable text. |
