# 第二章美术出图清单

> 美术会话产出，2026-12-09（PST）。依据：`docs/story/chapter2.md` §7、§8.3、§11.4，GDD §8、§11 #65–68，`docs/story/characters.md` 雷恩 / 玛琳条目。
> 出图规矩（用户定）：只用全局 `img-gen`（文生图 / 图生图）；英文描述、写具体物件并注明 1984 American small town；不写作品名、不写"像某某"；图里不放可读文字；私有端点和 key 不进仓库。
> **英文描述可直接贴进 `img-gen -p`**，通用前缀 `S` 见 §0。

## 0. 裁决状态

**已裁决（2026-12-09，用户：全部照推荐）**：美术 9 条推荐全部采纳（复用 `spr_*_c`、动作帧独立 spritesheet、追踪叠影 24×36、桥叠影做状态图 768×256、整图背景不做瓦片、做 `sym_*`、不做主街夜景变体、信号灯现实 + 暗面各一套且 flicker 只出暗面、冲突以关卡为准）。尺寸以关卡分支 `claude/level-ch2-9c0b8d` 的 `docs/levels/ch2_levels.md` 为准。信号灯数据状态 `broken → open → spent`：画 broken / flicker / lit 三张，`spent` 复用 broken。

## 0.1 通用约定

- **通用画风前缀 `S`**（所有图都加）：`Detailed 2D pixel art in the same style as the reference images: top-down 3/4 view game art, clean dark outlines, medium-detail lived-in 1984 American small town look, crisp hard pixels, no text, no logos, no UI. Original design.`
- **参考图**：角色 = 对应的 `public/assets/sprites/spr_*_c.png`；背景 = 同类已有 `map_*_real/dark.png`；怪物 = `spr_afterimage_c.png`；特写 = 第一章同类 `cu_*`。
- **暗面**：冷青灰近单色，无暖色，灰藤、灰絮；队员保持原色（见 `art/concepts/style/prompts.md` C2）。
- **格式沿用第一章**：角色 spritesheet 5 列 × 4 行（行 = down/left/right/up，第 0 列站立、1–4 列走路），孩子帧 96×144（display 24×32）、成人帧 96×176（display 24×44）；头像帧 128×128；特写 `cu_` 1536×1024、`cg_` 1536×864、线索卡 / 照片 1024×1024；状态图和背景以 64 px/格（display 16 px/格）。
- **致敬自查（硬性）**：雷恩不得光头、粉裙、流鼻血、念力姿势；"桥"不得有张开的嘴 / 触手 / 单一巨怪的整体轮廓、不得血腥；追踪叠影是人形灰影，不得像任何原著怪物；字母墙不做。

优先级：**P0** = 第二章主线必需、其他图依赖；**P1** = 主线需要，可晚一点；**P2** = 可选 / 氛围。

---

## 1. 角色

> 现状（已核对）：`spr_wren_c`（480×576，5×4，96×144）、`spr_marlene_c`（480×704，5×4，96×176）已有**四向站立 + 走路**，雷恩另有 `_dark`、`_ride`。第二章"可操作"先复用这两张；下面是**新增**动作帧。头像现为新画风 128×128。

### P0

| ID | 尺寸 / 帧数 | 英文描述 | 用途 |
|---|---|---|---|
| `spr_wren_c`（复核） | 已有，96×144 × 20 | 无需出图。需要程序 / 关卡确认：玩家控制时的碰撞盒、雨衣帽沿在暗面是否可读 | 序章、第 1 段起所有雷恩操作 |
| `spr_marlene_c`（复核） | 已有，96×176 × 20 | 同上；撬棍在左右行里朝前，**操作时撬棍方向跟随移动方向**，已满足 | 第 3 段起 |
| `spr_wren_c_headache` | 96×144 × 4 帧一行（循环） | Small girl in an oversized bright yellow raincoat, hood up, long messy light-gray hair, white rubber boots, facing the camera: one hand pressed to the side of her head, eyes squeezed shut, tiny gray static-noise pixel speckles flickering around her head. 4 frames, speckles move between frames, body swaying slightly. No blood. | 头痛 ≥ 60%（雪花状态）；序章教学、第 5 段 |
| `spr_wren_c_overload` | 96×144 × 6 帧（蹲下 3 帧 + 蹲着循环 3 帧） | Same girl crouching low on the floor, hugging her knees, head down, hood slipped back, light-gray hair spilling forward; static speckles and a faint ring of small pixel sparks around her. Frames: standing → hands to head → crouch, then 3 loop frames trembling. | 头痛满 100，透支 4 秒（第 5.3、5.4 段） |
| `spr_wren_c_static_hair` | 96×144 × 4 帧一行（循环） | Same girl with the hood pushed back on her shoulders, long light-gray hair standing up and floating outward from static electricity, tiny blue-white sparks at the hair tips, wide startled eyes, one hand half-raised. 4 frames, hair strands drift and flicker. | 头痛 ≥ 80%（静电竖发）；第 3 段招牌、第 5 段 |
| `spr_marlene_c_pry` | 96×176 × 6 帧，**朝右一行，左行镜像** | Teenage girl, short dark hair with a faded purple streak, black leather jacket over a green hardware-store apron, rolled jeans, black combat boots, red steel crowbar. Side view facing right: both hands on the crowbar jammed into a gap, leaning back with her whole weight, then the crowbar levering open. The WHOLE crowbar, both ends, must stay fully inside the frame (leave a wide margin, never cropped). 6 frames: wind-up, jam, lean, lean harder, pop, recover. | 撬棍开门 / 木板 / 配电箱 |
| `spr_marlene_c_shove` | 96×176 × 4 帧，朝右一行 + 朝下一行 | Same girl, side view facing right: both arms stretched straight forward with open palms, one boot planted behind, pushing hard, crowbar tucked under her arm. 4 frames: brace, push, push-peak, recoil. Plus one front-facing push frame. | 推开叠影（R，冷却 20 s）；第 5.4 段 |
| `portrait_wren` / `portrait_marlene`（复核） | 128×128 × 表情帧 | 已有新画风头像。需新增表情，见下 | 对话 |
| `portrait_wren` 新增表情 | 128×128 | `polite`（过分礼貌的微笑）、`headache`（皱眉闭眼）、`overload`（抱头）、`can_do`（第一次说"可以"，眼神坚定）、`scared`（害怕被送回去）。Close-up bust portrait, same girl: yellow hood, light-gray hair, expression as named. | 全章 |
| `portrait_marlene` 新增表情 | 128×128 | `cold`（默认冷淡）、`annoyed`、`soft`（第 9 段松动）、`determined`（"我来"） | 全章 |

### P1

| ID | 尺寸 | 英文描述 | 用途 |
|---|---|---|---|
| `spr_wren_c_dark` 复核 / `spr_wren_c_*_dark` | 同上各一套 | 暗面版 = 同 key 加 `_dark`（整体 ×0.78 压暗，沿用第一章规则）；4 套新状态帧各出暗面版 | 暗面里的雷恩 |
| `spr_wren_c_rest` | 96×144 × 3 帧 | Same girl sitting on the floor against a wall under a red photographic safelight, knees up, eyes closed, breathing slowly; hood down; static speckles fading out over the 3 frames. | "休息"（按住互动）；暗房休息点 |
| `spr_wren_c_peek` | 96×144 × 4 帧 | Same girl standing still with eyes wide open, looking slightly past the viewer, a faint gray static halo flickering around her head. | 窥视（暗面 / 现实任意位置） |
| `spr_marlene_c_dark` + 新动作 `_dark` | 同上 | 暗面版 | 第 5 段 |
| `portrait_*` 暗面版 | 128×128 | 沿用第一章是否有暗面头像：**无**，不做 | — |

### P2

- 雷恩坐玩家席的姿势（尾声）：`spr_wren_c_seat`，1 帧，96×144。Same girl sitting on a folding chair at a card table, hood down, hands in her lap, small polite smile.
- 玛琳皮卡过场用车：`obj_marlene_pickup`，见 §6。

---

## 2. 怪物

| ID | 优先级 | 尺寸 / 帧数 | 英文描述 | 用途 |
|---|---|---|---|---|
| `monster_bridge_mass` | **P0** | 状态图 768×256（display 192×64），3 帧：`idle`（起伏）、`idle2`、`turn`（整体转向 / 对焦）。**横躺，断口宽度待关卡确认**（建议 12 格 × 4 格） | A single enormous heap lying flat across the gap of a broken railway bridge like a living bridge deck: dozens of overlapping translucent pale human silhouettes stacked on top of one another, double-exposure smeared outlines, soft blurred faceless faces (smooth blurred oval faces, eyes only as soft smudged pale-gray shadows with NO dark eye sockets, nothing skull-like, no open mouths, no teeth), arms and backs layered like film frames, cold blue-gray tones, slight vertical film-grain smear. Small figures walk over its back: they are short, blurred, faceless gray silhouettes (smooth featureless oval heads, no glowing heads, no anatomical detail), clearly smaller and softer than the heap's bodies. Calm and eerie, not gory, no tentacles, no single giant monster shape. | 第 5 段，只做剧本，不可战斗；暗面层 |
| `monster_bridge_mass_faces` | P1 | 特写 1536×864，`cg_` | Close view of the back of the same stacked heap: many overlapping pale human silhouettes with blurred faceless oval faces and softly smudged eyes (no dark eye sockets, nothing skull-like), a few turned toward the viewer, double-exposure ghosting, cold blue-gray, ash drifting. No open mouths, no blood. | 第 5.2 段"看清了"的过场（合唱时慢推） |
| `spr_afterimage_follower` | **P0** | 96×144 × 20（5×4），display 24×36（比孩子略矮）；仅暗面 / 窥视，**不出 `_dark`** | Short thin gray human-shaped silhouette, smaller than a kid, translucent film-negative look, no facial features at all (smooth featureless oval head), arms hanging, slightly stooped, faint double-exposure ghost offset to one side. Same body style as the reference afterimage but simplified: shorter, softer outline, less anatomical detail. Four directions, walk cycle. | 第 1、7、8 段，只有雷恩窥视时看见 |
| `spr_afterimage_follower_stand` | P1 | 96×144 × 4 帧（原地抖动） | Same short gray silhouette standing at a window, head tilted, slight jitter between frames. | 第 1 段窗外、第 7 段暗房外 |

> 致敬检查：叠影本来就是原创设定（已采纳）；"桥"由人叠成，无面口、无触手；追踪叠影是矮灰影，不是头顶开花 / 长腿 / 巨型那类造型。

---

## 3. 状态图（门、灯、招牌、断口）

| ID | 优先级 | 尺寸 / 帧数 | 英文描述 | 用途 |
|---|---|---|---|---|
| `st_gate_main_street_soda_open` | **P0** | 现实：沿用招牌原位尺寸（待程序给出）；先按 256×192 估 | 1984 diner roof sign shaped like a soda bottle, red neon tubes all lit and steady, warm red glow spilling on the sidewalk, no flicker streaks, fully repaired. | 第 3 段修好后，稳定亮起（现实） |
| `st_gate_main_street_soda_open_dark` | **P0** | 同上 | Same sign in the cold dark parallel world: tubes glowing a steady deep red, the only warm color in the scene, gray vines on the pole, red light falling on dark wet asphalt. | 暗面层，作为可穿越红光点 |
| `st_gate_river_signal_broken` | **P0**（也用于 `spent`） | 64×192（display 16×48），现实 + 暗面各 1 | Old railway signal post at a bridge head, steel mast with two round lamp housings, glass cracked and dark, wires hanging loose, rust; no light. Dark-world version: housing coated in gray ash, a dim dull red haze inside the lens. | 初始 `broken` |
| `st_gate_river_signal_lit` | **P0** | 同上，现实 + 暗面 | Same signal post repaired: the red lamp glowing bright steady red, a halo of red light on the rails and ties; dark-world version: the red light cuts a clear warm circle through gray fog. | `flag_gate_river_signal_open` 点亮后（可穿越） |
| `st_gate_river_signal_flicker` | P1，**只出暗面版** | 2 帧 | Same signal post, red lamp flickering between dim and bright, small blue-white sparks at the wires. | 雷恩干扰进行中 |
| `st_bridge_gap` | **P0** | 现实：768×256（display 192×64）；暗面：同尺寸 | Real-world: a steel railway truss bridge with a missing section — rails ending in mid-air, bent ties and twisted girders, dark river water far below, safety tape and a rusted warning sign with no text. Dark-world: the same gap where the bridge deck tears like pulled photographic film, frame edges fraying. | 桥断口；暗面被"桥"叠影躺着填上 |
| `st_env_hanging_film` | P0 | 64×128 × 3 款 | Strips of developed film negatives hanging from a clothesline clipped with wooden pegs, tiny frames showing figures in white coats, no readable text, gently swaying; cold gray-blue in the dark world. | 桥墩晾挂底片点（`clue_1982_bridge_film`） |
| `st_darkroom_rest_point` | P1 | 64×64 | Photo shop darkroom corner: a folded cot with a gray army blanket under a red safelight bulb, a pair of white rubber boots at its foot. | 雷恩休息点（照相馆暗房）；第一章已有暗房，需关卡核对 |
| `st_backroom_empty_chair` | P1 | 64×64 × 2 | A wooden folding chair at a billiard-room card table with a character sheet and a d20 in front of it; frame 2: the same chair pulled back, sheet blank. | 尾声空椅子；后屋 |
| `st_main_street_soda_dusk/night` | P2 | 背景变体（可选，见 §8.3） | 傍晚 / 夜景的主街背景。**待主会话裁决** | 周日到周一时间 |
| `st_police_door_evidence` | P1 | 64×64 × open/closed | Heavy gray steel door with a small barred window, big deadbolt, a hand-written tag with no readable text. | 证物室门（A 线） |

---

## 4. 特写和插图（图里不放可读文字，手写用笔画 / 色块代替）

> 沿用第一章：`cu_` 特写 1536×1024，`cg_` 插图 1536×864，线索卡 / 照片 1024×1024；出完 256 色量化。

### P0

| ID | 尺寸 | 英文描述 | 用途 |
|---|---|---|---|
| `cu_ezra_photo_marlene` | 1536×1024 | Close-up of an instant-print photograph on a hardware-store counter: a teenage girl with short dark hair and a faded purple streak, black leather jacket, leaning on a stack of paint cans in a green apron, half-smiling by accident, caught candidly; the photo has a white border, slightly curled corners, a small fingerprint smudge. Warm tungsten light, 1984 American hardware store. No text. | 第 3 段，哈维把照片交给玛琳 |
| `cu_library_microfilm` | 1536×1024 | A 1980s public-library microfilm reader glowing with a gray-green screen showing a blurry 1982 newspaper page — columns, a grainy photo of a railway bridge and a group of people in white coats, headlines as meaningless gray bars only. Beige plastic casing, knobs, a take-up reel, a rolled film box. No readable text. | 第 6 段，缩微胶片 |
| `cu_hanging_negatives_bridge` | 1536×1024 | Dark-world close-up: a clothesline of developed negative strips hanging in cold gray air; the inverted frames show seven figures in white coats carrying heavy cable up a bridge, and in the last frame a man with a camera on his back stepping off the far end and glancing back over his shoulder. Cold blue-gray, ash particles. No text. | 第 5.1 段，`clue_1982_bridge_film` |
| `cu_wren_character_card` | 1536×1024 | A hand-drawn tabletop role-playing character sheet on notebook paper on a pool-table felt, in a kid's pencil: a small drawing of a girl in a yellow raincoat, boxes and bars drawn but all filled with scribbles instead of words, a d20 and a red pencil beside it, a soda bottle. No readable text. | 尾声，小队给雷恩做角色卡 |
| `cg_prologue_wren_ezra_film` | 1536×864 | Memory illustration inside a thin translucent film membrane: a boy with a camera strap and glasses pressed against the membrane, his mouth forming silent words, his hand flat on it; on the near side a small girl in a yellow raincoat paused mid-run, looking back. Cold blue-gray with a single warm red emergency light. | 序章，以斯拉的口型 |

### P1

| ID | 尺寸 | 英文描述 | 用途 |
|---|---|---|---|
| `cu_fenn_business_card` | 1536×1024 | A white business card on a worn oak counter beside an ashtray and a car key: cream stock with a small embossed circle, blurred meaningless lines in place of text, one corner bent, a coffee ring. 1984 American office feel. No readable text. | 第 7 段，费恩的名片 |
| `cu_darkroom_hanging_negatives` | 1536×1024 | A photo shop darkroom under a red safelight: strips of negatives hanging on a wire with clips, developer trays, an enlarger; one strip is almost blank white. No readable text. | 第 8 段，底片曝光的前置 |
| `cu_police_evidence_door` | 1536×1024 | Police station evidence room: steel door with a small wire-glass window, rows of cardboard boxes on metal shelves behind it, a tag with scribbles instead of words. | A 线 |
| `photo_marlene_ezra` | 1024×1024 | 同 `cu_ezra_photo_marlene` 的方图，作线索卡 | 线索板 |
| `photo_bridge_1982_seven` | 1024×1024 | A gelatin print photograph of seven people in white lab coats carrying cable onto a railway bridge at dusk, grainy black and white, no readable text. | 线索 `clue_1982_bridge_film` |
| `photo_bridge_1982_daniel` | 1024×1024 | The last frame: a man with a camera on his back walking off the far end of the bridge, glancing back. | 同上 |
| `card_clue_*` | 1024×1024 | 线索卡，剧情会话给 ID 后再补 | 线索板 |

### P2

- 费恩车窗外开过的特写（第 1 段）：`cu_fenn_white_sedan_window`，窗帘缝里一辆缓慢开过的白色轿车。
- 以斯拉暗面电话听筒特写：`cu_dark_phone_receiver`。

---

## 5. 新地图瓦片和背景

> 地图尺寸、碰撞和物件位置**归关卡会话**（`src/data/maps/ch2/`）。下面给出背景整图的出图方案；关卡另提瓦片需求时见《待主会话裁决》。
> 做法按第一章：局部图生图 / 整图图生图 + 状态图盖叠，背景 64 px/格。

### 5.1 警局内部（`map_police_station`，仅现实层，P0）

| ID | 尺寸 | 英文描述 |
|---|---|---|
| `map_police_station_real` | 28×16 格 = 1792×1024（关卡 `docs/levels/ch2_levels.md`）；**暗面不画，`dark_unplayable`**，程序加滤镜 | Interior of a small-town American sheriff's police station in autumn 1984, top-down 3/4 cutaway, warm tungsten and fluorescent light: front lobby with a wooden counter and brass call bell, dispatcher desk with a rotary phone and CB radio, corkboard with blank pinned papers, wanted-poster board, beige filing cabinets, coat rack with a tan sheriff's jacket, wall bench, coffee maker and paper cups, closed door with frosted glass to the sheriff's office, heavy steel evidence-room door at the back, linoleum floor, American flag in the corner, moss-green walls. |
| `tiles_police_station`（可选，若关卡走瓦片） | 16×16 × ~48 | 地板（米色 / 绿色油毡）、墙裙、柜台、办公桌、文件柜、长椅、旗杆、牢房栏杆，同色调 |

### 5.2 河湾铁路桥（`map_river_bridge`，现实 + 暗面，P0，**本章最大**）

| ID | 尺寸 | 英文描述 |
|---|---|---|
| `map_river_bridge_real` | 64×26 格 = 4096×1664（关卡定稿；断口 x28–33 六格，桥面 y11–13；信号灯、铁路铃位置见关卡） | Rusty steel railway truss bridge over a slow brown river near a small American Midwest town at dusk, autumn leaves on both banks, gravel rail bed, tracks and wooden ties, a signal post at the near bridge head, a section of the bridge deck missing in the middle with bent rails ending in mid-air, yellow tape, pine trees and fog at the edges, a dirt path coming down from the road. |
| `map_river_bridge_dark` | 同上 | Same bridge in the cold dark parallel world: the river is a flowing strip of photographic film negative with sprocket holes along both edges, frame boxes sliding slowly in blue-gray teal; the bridge deck broken at the gap, torn like pulled film; strips of developed film hanging on lines from the piers; gray vines on the banks; dim red haze at the signal post. |
| `tiles_river_bridge`（可选） | 16×16 × ~40 | 枕木 / 铁轨 / 桥面 / 桥栏 / 河岸 / 水（现实）；暗面：胶片河水（2 帧动画）、片孔、灰藤 |
| `fx_river_film_flow` | 128×128 × 6 帧循环 | 暗面河水动画：片孔 + 画格缓慢滑动，可平铺 |

### 5.3 镇图书馆（`map_library`，仅现实层，P1）

| ID | 尺寸 | 英文描述 |
|---|---|---|
| `map_library_real` | 20×12 格 = 1280×768；**暗面不画，`dark_unplayable`**，程序加滤镜 | Interior of a small-town American public library in 1984, top-down 3/4 cutaway, one room: wooden bookshelves, a card-catalog cabinet, a circulation desk with a rubber stamp and date-due slips, oak reading tables with green-shaded lamps, a microfilm reader on a metal cart near the back, a rolling ladder, a coat rack, a potted fern, beige carpet, warm late-morning light through tall windows, a children's corner with a small rug. No readable text. |

### 5.4 复用地图的补充（P1）
- 主街暗面层：确认有可走路线，借 `door_frame_dark` 绕封路货车（关卡已核）；货车如需画在暗面背景里，由关卡提需求。
- 照相馆暗房休息点、后屋空椅子、躲藏点：状态图，见 §3。

---

### 5.5 裁决后新增（2026-12-09，关卡会话要求）

| ID | 优先级 | 尺寸 / 帧数 | 英文描述 | 用途 |
|---|---|---|---|---|
| `map_photo_darkroom_real` | **P0** | 12×8 格 = 768×512，仅现实，**暗面 `dark_unplayable`** | Tiny photo-shop darkroom in 1984, top-down 3/4 cutaway, lit only by a red photographic safelight: one photographic enlarger on a workbench, three developer trays, a sink, negatives hanging on a wire with clips, a folded army cot with a gray blanket in the corner, a small door to the shop, black walls and linoleum floor, deep red-and-black palette with a warm glow circle under the lamp. No readable text. | 第 1 段雷恩落脚、第 8 段曝光；休息点 (3,5) |
| `st_phone_booth_dark_ringing` | P0 | 128×192 × 2 帧（ring_a / ring_b，同现有 `_ring_*_dark` 的锚点和 origin） | Cold dark-world version of an aluminum-frame glass phone booth with a roof light strip: handset swinging, a faint pale-blue glow in the glass, small shake lines, gray vines on the frame; the booth shown as a ghost-like backdrop. | 第 4 段暗面电话亭响铃（一次性来电）。第一章已有 `_ring_a_dark/_ring_b_dark`，**先核对能否复用**，不够再补；见下方待核对 |
| `st_main_street_roadblock_present` / `_gone` | P0 | 384×192 × 2 状态（覆盖 (2–7,16–18)） | present: two white 1980s panel vans parked nose-to-tail across a dirt road at the corner of a small town park, with a striped wooden road-barrier between them, rear doors closed, no lettering. gone: the same spot as bare dirt road, tire tracks, a few fallen leaves. | 主街西南角封路；`flag_dark_main_street_done` 前后 |
| `st_sign_library` | P1 | 192×64 | Wooden hanging sign over a small-town public library door, a carved open-book symbol and blank board where text would be, brass bracket, 1980s brick facade, autumn leaves on the step. No text. | 主街北侧图书馆入口 (62,4)(62,5) |
| `st_noise_river_rail_bell_idle` / `_ring` | P1 | 64×64 × 2，现实 / 暗面共用对象，`sync: shared`，各出一套 `_dark` | Old iron railway bell on a short post at a bridge head, rusted bracket, rope, pull-chain; ring: bell tilted with arc lines. Dark-world version: gray ash on the bell, cold blue-gray. | 第 5 段，菲利克斯弹弓引开叠影 (11,5) |

> 暗面背景统一规则：`map_police_station`、`map_library`、`map_photo_darkroom` 标 `dark_unplayable`，**不画暗面背景**，程序加滤镜（关卡：暗面只留壳）。manifest 里这三张不出 `_dark`。

## 6. 过场用物件（P2）

| ID | 尺寸 | 英文描述 | 用途 |
|---|---|---|---|
| `obj_marlene_pickup` | 192×128 × 4 向 | Old faded-green 1970s American pickup truck with a dented tailgate, a hardware-store logo stripe with no text, a ladder rack. | 玛琳皮卡过场 |
| `obj_fenn_white_sedan` | 192×128 × 4 向 | 1980s white four-door American sedan, tinted windows, antenna, clean bumper. | 第 1 段窗外开过（第一章若已有，复用） |

---

## 7. 新符号（可选，P2）

加在以斯拉的图例里，图是手绘笔画：

| ID | 尺寸 | 英文描述 |
|---|---|---|
| `sym_people` | 128×128 | A row of five small stick-figure people drawn in pencil on notebook paper, kid's handwriting, simple strokes. |
| `sym_bridge_whole` | 128×128 | A complete railway bridge drawn in pencil as a simple arch over two wavy lines of water, kid's handwriting. |

---

## 8. 本次已出的概念图（`art/ch2/concepts/`，仅供确认画风，不入库）
| 文件 | 对应清单条目 | 参考图 |
|---|---|---|
| `c2_wren_states_concept.png` | §1 雷恩 headache / overload / static_hair | `spr_wren_c.png` |
| `c2_marlene_actions_concept.png` | §1 玛琳 pry / shove | `spr_marlene_c_sheet.png`（art/npc_walk/work） |
| `c2_river_bridge_dark_concept.png` | §5.2 暗面河湾桥、§2 桥叠影、§3 断口 / 信号灯 / 晾挂底片 | `map_northridge_outskirts_dark.png`、`spr_afterimage_c.png` |
| `c2_bridge_mass_detail_concept.png` | §2 `monster_bridge_mass`（断口特写版） | 上一张 |
| `c2_police_station_concept.png` | §5.1 警局内部 | `map_photo_shop_real.png` |
生成命令存档：`art/ch2/work/gen_p0.sh`（桥叠影特写那张是单独一条命令，提示词见交接文档）。进度和待裁决见 `docs/handover/art_handover.md` 末尾。
