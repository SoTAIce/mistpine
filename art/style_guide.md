# 美术风格指南 ·《雾松镇》

> 美术会话产出。规格以 `docs/GDD.md` 第 8 节为准。所有图都由 `art/scripts/` 里的 Python 脚本生成，可以重复运行，输出完全一样。
> 致敬边界：角色外形全部按 `docs/story/characters.md` 的"像素外形"原创绘制，没有参照原著任何角色的造型、配色或剧照。

## 0. 怎么重新生成

```
python art/scripts/build_all.py
```

需要 Python 3.10+ 和 Pillow。会重写 `public/assets/` 下的全部 PNG 和 `manifest.json`，以及 `art/preview_*.png`。

| 脚本 | 负责 |
|---|---|
| `pixlib.py` | 两套调色板、阴影表、负片映射、描边、拼表、清单条目 |
| `gen_characters.py` | 西奥、琼、菲利克斯、以斯拉、雷恩（含暗面版、以斯拉被困版）；概念图推导；手工帧覆盖 |
| `concept_to_pixel.py` | 概念图 → 24×32 正面站立帧草稿（见 4.2 节，单独运行） |
| `polish_concepts.py` | 草稿 → art/manual 里的启用版（换头、改色、补细节；见 4.2 节） |
| `gen_monster.py` | 叠影 |
| `gen_tiles.py` | 通用瓦片（现实 + 暗面）、暗面专属装饰、雾、灰絮 |
| `gen_icons.py` | 道具图标、法术卡、能力图标 |
| `gen_ui.py` | 对话框、电量条、队员栏、线索板组件、d20、图例页等 |
| `gen_tiles_ch1.py` | 第一章场景瓦片（关卡会话 missing_tiles.md 的缺口，见 7.1 节） |
| `gen_npcs.py` | 第一章 NPC 精灵（24×40，复用主角骨架） |
| `gen_portraits.py` | 对话头像 48×48 |
| `gen_extras.py` | 照片、守卫剪影、取景框、躲藏提示、章节结束画面 |
| `gen_polish.py` | 第一章打磨：地面转角过渡、室内门、躲柜过场、手指发灰特写、标题字（见 7.2 节） |
| `build_all.py` | 调用以上全部，写清单和预览图 |

预览图：`preview_scene_real.png` / `preview_scene_dark.png` 是 320×180 的合成场景（3 倍放大；`_1x` 是原生尺寸），用来检查角色轮廓在实际分辨率下是否清楚。其余 `preview_*.png` 是各类精灵表的总览。

---

## 1. 调色板

### 1.1 现实层（24 色）

80 年代秋天：暖橙、褐、褪色的红、芥末黄，再加一组青灰雾色。

| 名称 | Hex | 用途 |
|---|---|---|
| ink | `#1a1421` | 描边、最深阴影（偏紫的黑，不用纯黑） |
| umber | `#3a2833` | 深发色、屋顶 |
| brown_dk | `#5c3b30` | 深木、深卷发 |
| brown | `#8a5a3b` | 木头、土路、深肤色 |
| tan | `#b8804f` | 浅木、卡其裤、软木板 |
| skin_lt | `#e3b98a` | 浅肤色 |
| cream | `#f3e2c0` | 纸张、外墙 |
| white | `#fffaf0` | 高光（偏暖，不用纯白） |
| maroon | `#6b2730` | 深红 |
| red | `#a83f33` | 褪色红：西奥的帽子、砖、红毛线 |
| orange | `#d9683a` | 落叶、琼的毛衣 |
| amber | `#f2a54a` | 灯光、亮窗 |
| mustard | `#c7a12d` | 芥末黄：名牌、推论卡、d20 |
| yellow | `#ebd373` | 亮黄 |
| pine | `#33402a` | 松树、草地阴影 |
| olive | `#5b6b32` | 草地、帆布包 |
| moss | `#8f9c4c` | 草尖 |
| navy | `#263348` | 夜色 |
| denim | `#44617f` | 牛仔布 |
| sky | `#86aac0` | 西奥的防风夹克、玻璃 |
| slate | `#5f6a73` | 青灰雾的暗部、砖缝 |
| fog | `#a4b0b0` | 雾、人行道 |
| asphalt | `#3f4249` | 柏油路 |
| skin_md | `#c48a64` | 中肤色、浅肤色的阴影 |

### 1.2 暗面层（23 色）

负片：亮暗反转、偏冷，青灰加冷褐。**纯白 `hole` 只给光源白洞和叠影的头部，暗红三色只给红光门**，别的东西都不准用，这样玩家一眼就能认出"光"和"门"。

| 名称 | Hex | 用途 |
|---|---|---|
| void | `#07080c` | 虚空、黑镜子窗户、门洞 |
| deep | `#141821` | 暗面描边 |
| ink | `#222936` | 最深的面 |
| slate_dk | `#323b4a` | |
| slate | `#46505e` | |
| gray_dk | `#5d6873` | |
| gray | `#77828a` | |
| gray_lt | `#929ca2` | |
| pale | `#aeb6b9` | 叠影身体、感光苔根部 |
| ash | `#c9cfcf` | 灰絮、粉笔 |
| ash_lt | `#e1e5e3` | 粉笔亮部、灰絮 |
| hole | `#ffffff` | **专用**：光源白洞、叠影头部 |
| cbrown_dk | `#3a302c` | 冷褐：焦痕 |
| cbrown | `#574a42` | 冷褐：胶片底色 |
| cbrown_lt | `#7a6c60` | |
| sand | `#9c9184` | 冷沙色（草地的负片） |
| teal_dk | `#2d4a52` | 暖色的负片 |
| teal | `#4f7a80` | |
| teal_lt | `#8fb8b8` | |
| blood | `#4a1418` | **专用**：红光门外圈 |
| redmist | `#7a2228` | **专用**：红光门 |
| redmist_lt | `#b0444a` | **专用**：红光门亮部 |
| ghost | `#d8e8ea` | 叠影的重影、对焦描边、烧印发光 |

### 1.3 现实 → 暗面的映射

- **环境**（瓦片、道具）用手工负片表（`pixlib._ENV`）：深色变灰白，浅色变深，暖色变青，绿色变冷沙褐，蓝色变冷褐。然后加约 7% 的颗粒（随机像素沿亮度序列 ±1 级）。
- **落叶**在暗面里映射成灰絮色（ash / ash_lt），不变青。
- **人**不是底片做的，所以角色暗面版**不反相**：保留明暗，去饱和 70%、偏冷、压暗 8%，再吸附到暗面调色板（`pixlib.char_dark`）。这样在负片背景上，人物依然是"正片"，会显得格格不入，这是有意的。
- 少数瓦片在暗面里单独重画：窗户 → 黑镜子；亮着的窗户 → 白洞；开着的门洞 → 只剩门框的虚空。
- 程序也可以对整层加一个后处理（轻微颗粒抖动、暗角），但**不要再对暗面瓦片做反相**，它们已经是负片了。

---

## 2. 描边、光源、阴影

- **描边**：1 像素，四邻域外描边（不描对角）。现实层用 `ink #1a1421`，暗面层用 `deep #141821`。描边由脚本自动加在色块外侧，所以绘制时主体要在帧内留 1 像素边距。
- **不描边的东西**：细天线、铅笔、闪光、粉笔毛边、特效粒子。这些画在 `post` 图层上。
- **光源**：固定在**左上**。翻转得到的朝右帧会先镜像色块、再上阴影，所以朝右的角色阴影仍然在右下。
- **阴影**：只用一级。色块右边缘和下边缘贴着空白的像素，换成阴影表（`pixlib.SHADE`）里暗一级的颜色。不做抖动，不做渐变。
- **高光**：手工点，每个物体最多 1 到 2 个像素（相机镜头、玻璃反光、琼的眼镜）。
- 瓦片不加外描边，用暗色的缝线和投影分隔。

---

## 3. 尺寸与比例

GDD §11 第 23 条：角色放大一档，瓦片不变。

| 类别 | 帧尺寸 | 实际人形高度（含描边） | 锚点 |
|---|---|---|---|
| 孩子（西奥、琼、雷恩） | 24×32 | 约 29 到 31 | 底部中心 `[0.5, 1.0]`，鞋底在第 30 行，描边在第 31 行 |
| 菲利克斯（比别人高一头） | 24×32 | 约 32（乱发顶到帧边） | 同上 |
| 以斯拉（小个） | 24×32 | 约 27 | 同上 |
| 成人、高中生（NPC） | 24×40 | 约 35 到 39（派克驼背、奥蒂斯矮胖更矮） | 同上，鞋底在第 38 行；碰撞盒 `x7 y33 w10 h6` |
| 对话头像 | 48×48 | 半身像 | 放在对话框左侧 |
| 线索照片 | 48×36 | — | 放进 `ui_clue_photo_frame` 的 `photo_area` |
| 叠影 | 32×48 | 约 46（孩子的 1.5 倍） | 底部中心 |
| 以斯拉被困版 | 32×40 | — | 中心 |
| 瓦片 | 16×16 | | 左上 |
| 道具图标 / 能力图标 | 16×16 | | |
| 队员栏格子 | 20×20 | | |

孩子身体比例（从上到下）：头 10 行 × 10 宽（帽子、乱发、卷发再往上 1 到 2 行），躯干 9 行（菲利克斯 10，以斯拉 8），腿 7 到 9 行，鞋 2 行（鞋面 + 鞋底）。

- 脸：眼睛 1×2，在头部第 6、7 行，两眼间距 4 像素；鼻影 1 像素在右侧；嘴 2 像素。表情靠嘴和眉：西奥皱眉、菲利克斯露齿笑、雷恩瞪眼无表情。
- 手：手臂 1 像素宽，手 1×2 肤色。
- 衣服褶皱：下摆一行暗色、拉链 / 门襟一条竖线、口袋一行暗色。不要更多。
- 标志性道具必须在 1 倍下认得出：西奥的红帽 + 写字板，琼的大圆眼镜 + 长天线，菲利克斯的乱发 + 白 T 恤敞怀，以斯拉的卷发 + 胸前黑相机，雷恩的黄兜帽 + 灰长发。

碰撞盒写在清单的 `body` 字段里，与机制文档 `systems.md` §0.1 一致：孩子脚底 `x7 y25 w10 h6`，叠影 `x9 y39 w14 h8`。

---

## 4. 动画

所有帧率都写在清单里，程序直接用清单的值。

| 动作 | 帧数 | 帧率（fps） | 循环 | 说明 |
|---|---|---|---|---|
| `idle_{dir}` | 2 | 2 | 是 | 第 2 帧腰以上下沉 1 像素（呼吸） |
| `walk_{dir}` | 4 | 8 | 是 | 迈步 → 经过（身体抬高 1）→ 对侧迈步 → 经过 |
| `run_{dir}` | 4 | 12 | 是 | 步幅更大，经过帧抬脚 4 像素 |
| `sneak_{dir}` | 4 | 6 | 是 | 蹲伏：上身下沉 4 像素，步幅缩小 |
| `interact_{dir}` | 3 | 8 | 否 | 伸手 → 弯腰 → 收回 |
| 西奥 `mark_down` | 2 | 6 | 否 | 举写字板，铅笔指向前方 |
| 西奥 `photo_down` | 3 | 6 | 否 | 举相机 2 帧 + 闪光 1 帧 |
| 琼 `tune_down` | 3 | 6 | 是 | 对讲机贴耳，天线晃动 |
| 琼 `repair_down` | 3 | 6 | 是 | 蹲下拧螺丝 |
| 菲利克斯 `aim_{dir}` / `shoot_{dir}` | 2 / 1 | 4 / 1 | 否 | 拉弓 → 射出（石子 1 像素） |
| 以斯拉 `chalk_down` | 2 | 3 | 是 | 蹲着画粉笔 |
| 雷恩 `drip_down` | 2 | 2 | 是 | 雨衣下摆滴水（尾声门口） |
| 叠影 `wander_{dir}` | 4 | 5 | 是 | 两个重影依次慢 1 帧、慢 2 帧跟上 |
| 叠影 `chase_{dir}` | 4 | 10 | 是 | 前倾，重影拖得更远 |
| 叠影 `listen_{dir}` | 2 | 2 | 是 | 头部左右各偏 1 像素 |
| 叠影 `focus_{dir}` | 3 | 8 | 否 | **关键提示**：重影从错开 3 像素收拢到 0，最后一帧描边变冷白 |
| 叠影 `recoil_{dir}` | 3 | 8 | 否 | 被照的重影变黑、冷褐，边缘烧卷 |
| 叠影 `stun_{dir}` | 2 | 12 | 是 | 烧焦的轮廓 + 1 像素抖动 |

方向固定写成 `down`、`left`、`right`、`up`。8 方向移动时，斜向用左右动画（机制文档的约定）。

### 4.1 侧向（左 / 右）行走的规则

预览：`art/preview_walk_side.png`（逐帧放大）、`art/preview_walk_side.gif`（循环）。

- 近侧腿、鞋、手臂用正常色，远侧压暗 1 档（`gen_characters.dk`，碰到描边色就停），两腿重叠时也分得清前后。腿和手臂不参与自动阴影，避免近侧腿的阴影边和远侧腿同色。
- 迈步帧：两脚中心相距 8 像素，鞋之间至少空 4 像素；跑步相距 10 像素。
- 经过帧：一条腿撑地，另一条腿抬起 3 像素（跑步 4）并向后折，身体整体上移 1 像素。
- 手臂 2 像素宽，和同侧腿反向摆：近侧腿在前时近侧手在后，远侧手臂同样压暗。
- 和躯干同色的袖子，近侧手臂自动压暗 1 档，否则摆臂看不出来。

---

## 4.2 主角概念图流程（GDD §11 第 24 条）

**当前状态：五个主角的正面已经换成概念图版本**（`art/concepts/lineup.png`，主会话已审核外形）。清单里角色条目的 `source` 是 `concept`。对比图：`art/preview_concept_compare.png`（概念图 | 自动草稿 | 最终正面 | 最终侧面 | 最终背面）。

```
art/concepts/lineup.png
   │  concept_to_pixel.py（全自动）
   ▼
art/concepts/out/<name>_front.png / _colors.json / _compare.png     草稿
   │  polish_concepts.py（脚本化的"手修"：换头、改色、补细节）
   ▼
art/manual/<name>_front.png / _colors.json                         启用
   │  build_all.py
   ▼
public/assets/sprites/spr_<name>.png（+ _dark）
```

重新生成一遍（新的概念图放进来之后也是这三步）：

```
python art/scripts/concept_to_pixel.py
python art/scripts/polish_concepts.py
python art/scripts/build_all.py
```

1. **`concept_to_pixel.py`**（全自动）
   - 抠图：从四条边向内扩散，和边缘背景色接近（`--tol`，默认 40）的连通区域算背景。
   - 合影切人：按列投影找人，自动合并 / 拆分到正好 5 个；人挨在一起也能在最窄处切开。从左到右 = 西奥、琼、菲利克斯、以斯拉、雷恩。
   - 比例改造：Gemini 的图是写实比例（头约 1/6 身高），直接缩小脸会消失。脚本在脖子（身高 10% 到 30% 之间最窄的一行）处切开，头缩到 11 行，身体填满剩下的高度，宽度加粗 1.6 倍。
   - 取色：先缩到 6 倍，在 OKLab 空间吸附到现实层调色板，再按格子取众数；深色占格子 30% 以上时保留深色（眼睛、轮廓线）。
   - 两腿分开：身体下半段里，概念图两腿之间有缝的行，在像素图对应位置挖出至少 1 像素的缝，描边会把它填成深色线。
   - 收尾：剥掉概念图自带的外轮廓线，删孤立像素，加 1 像素描边，脚底对齐第 30 行。
2. **`polish_concepts.py`**（脚本化的手修，结果进 `art/manual/`）
   - 身体（脖子以下）保留概念图：西奥抱写字板的手臂和挎包、琼的工具包、菲利克斯敞怀的外套和弹弓、以斯拉的红背带相机、雷恩的口袋和白胶鞋都来自这里。
   - 头换成骨架画的正面头：自动草稿在 11 行高的头里五官会糊掉，骨架的头按同一份设定画，红帽、圆眼镜、辫子、乱发、卷发、兜帽和眼睛在 1 倍下都清楚。
   - 按角色改色（`RECOLOR` 表）：自动取色会把卡其裤吸成肤色、把牛仔布吸成青灰。
   - 补细节（`extras`）：琼的长天线、西奥写字板上的白纸。
   - 写 `colors.json`（`COLORS` 表），供侧面骨架上色。
   - 想真的在 Aseprite 里改：直接改 `art/manual/<name>_front.png`，**之后别再运行 polish_concepts.py**（会覆盖），只运行 `build_all.py`。
3. **`build_all.py` 的自动推导**（`gen_characters.py`）
   - `*_down`（站立、行走、跑步、潜行、互动）：从 `art/manual/<name>_front.png` 推导。站立第 2 帧髋部以上下沉 1 像素；行走 / 跑步 = 自动找髋部（从脚往上轮廓一直是两段的最上一行），抬一条腿 = 膝盖以下上移 1 到 2 像素，经过帧髋部以上上移 1 像素；潜行整体下压 2 像素；互动 = 低头弯腰 1 到 2 像素。手臂不动。
   - `*_left/right`：参数化骨架，用 `colors.json` 的发色、肤色、裤子、鞋颜色上色。
   - `*_up`：默认用骨架背面。如果有人画了 `art/manual/<name>_back.png`（24×32 背面站立帧），就改为从它推导，规则同朝下。`gen_characters.front_to_back()` 可以从正面帧生成一张背面草稿（脸换成头发），当作画背面的起点。
   - 特殊动作（标记、拍照、调频、修理、瞄准、画粉笔、滴水）：仍用骨架。
4. **单帧覆盖**：`art/manual/spr_<name>/<帧号>.png`（24×32，帧号见清单动画的 `frames`）替换单帧；`art/manual/spr_<name>.png`（整张表）整张替换。暗面版自动由修好的帧重新映射，不用另画。

清单里每个角色条目的 `source` 字段说明当前用的是 `rig`（骨架）、`concept`（正面来自概念图）还是 `manual`（整张手工表）。

---

## 5. 暗面的视觉处理

1. **负片**：环境亮暗反转（见 1.3），暖色变冷。
2. **偏冷**：全层只有青灰、冷褐两个色相，加上专用的白和暗红。
3. **颗粒**：暗面瓦片烘进了颗粒；雾层多一些灰絮亮点；灰絮粒子 `fx_ash_fluff` 由程序随机撒。
4. **光 = 白洞**：现实里的光源在暗面里是 `tiles_dark_white_hole`（48×48，纯白芯 + 三级透明光晕）。白洞是唯一的纯白。
5. **红光门**：`tiles_dark_red_gate`，暗红雾团，4 帧慢旋。
6. **人物褪色**：暗面版角色是去饱和的正片；以斯拉的暗面版下摆和手是半透明的（alpha 120）。
7. 对话框也换：现实版是旧笔记本纸，暗面版是边缘烧焦的胶片条。

建议程序在切到暗面时，额外加一个很轻的全屏颗粒 / 暗角后处理；双层切换的"红光扩散 → 负片翻转"由着色器完成（GDD 裁决 #22 同类：特效用代码画）。

---

## 6. 资源清单格式（`public/assets/manifest.json`）

程序会话按这个文件加载全部资源。**格式稳定：以后只增加条目或增加可选字段，不改已有字段的含义。** 格式变化时 `format_version` 加 1。

### 6.1 顶层

```json
{
  "format_version": 1,
  "generated_by": "art/scripts/build_all.py",
  "base_path": "assets/",
  "native_resolution": [320, 180],
  "tile_size": 16,
  "assets": [ ... ],
  "named_frames": { ... }
}
```

- `base_path`：所有 `file` 相对于它。Vite 的 `public/` 会原样发布，所以加载地址就是 `assets/<file>`。
- `named_frames`：全局帧名 → `{ "sheet": 表的 key, "frame": 帧号 }`。目前收录道具图标、法术卡、能力图标。机制会话 `data_schema.md` 里用的短 ID（如 `icon_battery`、`icon_camera`）也收录了，带 `alias_of` 字段指向正式 ID。

### 6.2 `assets` 里的每一项

**必有字段**

| 字段 | 类型 | 说明 |
|---|---|---|
| `key` | string | 加载用的 key，snake_case，全局唯一 |
| `type` | `"spritesheet"` 或 `"image"` | |
| `file` | string | 相对 `base_path` 的路径 |
| `layer` | `"real"` / `"dark"` / `"ui"` | 属于哪一层；UI 不分层 |

**`spritesheet` 额外必有**

| 字段 | 说明 |
|---|---|
| `frame_width`, `frame_height` | 帧尺寸（像素） |
| `frame_count` | 总帧数 |
| `columns` | 每行几帧（帧号 = 行 × columns + 列，从 0 开始，无间距无边距） |
| `animations` | 数组，见下；可以为空数组 |

`animations` 的每一项：

```json
{ "key": "spr_theo_walk_down", "name": "walk_down", "frames": [24, 25, 26, 27], "frame_rate": 8, "repeat": -1 }
```

- `key` = 表 key + `_` + `name`，可以直接作为 Phaser 动画 key（全局唯一）。
- `repeat`：`-1` 无限循环，`0` 播一次，`1` 播两次（Phaser 的含义）。

**`image` 额外必有**：`width`、`height`。

**可选字段**（有就用，没有就忽略）

| 字段 | 说明 |
|---|---|
| `frame_names` | 帧名 → 帧号。瓦片集、图标表、UI 状态都有 |
| `origin` | 建议锚点 `[x, y]`（0 到 1） |
| `body` | 建议碰撞盒 `{x, y, w, h}`，相对帧左上角 |
| `dark_of` | 这是哪个 key 的暗面版。暗面版和原版**帧号、帧名、动画名完全一致**，只是 key 多了 `_dark` |
| `tileset` | `{tile_width, tile_height, margin, spacing, columns}`，给 Tiled 和 Phaser tilemap 用 |
| `text_area` | 可写字区域 `{x, y, w, h}`；`text_color` 建议字色；`line_height` 建议行高 |
| `photo_area` | 照片边框里放照片的窗口 |
| `symbol_slots` | 图例页上 8 个符号和标签的位置 |
| `scroll` | `true` 表示可无缝平铺滚动（雾） |
| `note` | 给程序的中文说明 |
| `display` | `{w, h}`：在世界里显示的宽高（世界单位，16 = 一格）。有这个字段时，帧宽高 / 图片宽高是素材实际像素，程序按 `display` 平滑缩放贴进世界（GDD §11 #55；孩子 24×36，叠影 32×48，背景 = 格数 × 16）。没有这个字段的旧素材按原尺寸、最近邻放大 |

### 6.3 加载示例（Phaser 3）

```ts
const m = await (await fetch('assets/manifest.json')).json();
for (const a of m.assets) {
  if (a.type === 'image') this.load.image(a.key, m.base_path + a.file);
  else this.load.spritesheet(a.key, m.base_path + a.file,
         { frameWidth: a.frame_width, frameHeight: a.frame_height });
}
// create() 里：
for (const a of m.assets) for (const an of a.animations ?? [])
  this.anims.create({ key: an.key, frameRate: an.frame_rate, repeat: an.repeat,
    frames: an.frames.map((f: number) => ({ key: a.key, frame: f })) });
```

切到暗面：同一个对象换成 `key + '_dark'`，动画名换成 `<key>_dark_<name>`；瓦片层换成 `_dark` 图集（帧号一样，Tiled 地图不用改）。

---

## 7. 资源对照表（asset_list 建议 ID → 最终 key）

| asset_list ID | 最终 key | 文件 |
|---|---|---|
| `spr_theo` / `spr_june` / `spr_felix` / `spr_ezra` / `spr_wren` | 同名，暗面版加 `_dark`（24×32） | `sprites/` |
| 以斯拉被困版 | `spr_ezra_trapped`（32×40） | `sprites/` |
| `spr_afterimage` | `spr_afterimage`（32×48，只有暗面） | `sprites/` |
| `tiles_common_ground/house/interior` | 同名 + `_dark` | `tiles/` |
| `tiles_common_fog` | `tiles_common_fog`、`tiles_common_fog_dark`（image，64×64 无缝） | `tiles/` |
| `tiles_dark_photomoss` | 同名，帧名 `ground_0..5`、`wall_0..5`；动画 `ground_retract` / `ground_regrow` 等 | `tiles/` |
| `tiles_dark_hanging_film` | 同名，16×32，`sway` / `sway_highlight` | `tiles/` |
| `tiles_dark_white_hole` | 同名，48×48，`pulse` | `tiles/` |
| `tiles_dark_red_gate` | 同名，32×32，`swirl` | `tiles/` |
| `tiles_dark_chalk_symbols` | 同名，帧名 `sym_tower`、`sym_drop`、`sym_arrow_down`、`sym_key`、`sym_eye`、`sym_broken_bridge`、`sym_lamp`、`sym_hand` | `tiles/` |
| `tiles_dark_burn_mark` | 同名，8 个符号都做了，每个有 `sym_x` 和 `sym_x_glow` 两帧 | `tiles/` |
| `fx_ash_fluff` | 同名，8×8，3 种大小各 2 帧 | `fx/` |
| `icon_item_*`、`icon_card_*` | 都在 `icons_items` 一张表里，用 `named_frames` 查帧号；多了 `icon_item_pebble` | `icons/` |
| `ui_ability_icons` | 帧名 `ability_mark/tune/slingshot/photo/burn` | `ui/` |
| `ui_dialogue_box` | `ui_dialogue_box`、`ui_dialogue_box_dark`（312×56） | `ui/` |
| `ui_name_plate` | `ui_name_plate`、`ui_name_plate_dark`（64×13） | `ui/` |
| `ui_choice_cursor` | 8×8 小骰子，`bob` | `ui/` |
| `ui_flashlight_battery` | 40×12，帧 `cells_0..5`、`cells_1_alert`、`cells_0_alert`，`low_blink` | `ui/` |
| `ui_party_portraits` | 20×20，`slot`、`slot_active`、`head_theo/june/felix/ezra/wren` | `ui/` |
| `ui_mark_indicator` | 16×16，`wobble` | `ui/` |
| `ui_interact_prompt` | 16×16，`key_e`、`pad_a` | `ui/` |
| `ui_clueboard_bg` / `ui_clue_card` / `ui_clue_photo_frame` / `ui_deduction_card` | 同名 | `ui/` |
| `ui_clue_string` | 8×3 可平铺毛线段：`loose`、`solid`、`flash` | `ui/` |
| `ui_d20_roll` | 32×32，`roll`（8 帧）+ `rest`；数字用 `ui_digits`（7×9，0-9 和 + -） | `ui/` |
| `ui_legend_page` | 160×120 | `ui/` |
| `ui_walkie_talkie_overlay` | 312×56 × 3 帧，`static` | `ui/` |
| `ui_caught_whiteout` | 320×180 × 3 帧，`flicker` | `ui/` |
| `ui_title_card` | 320×180（占位，见待改进） | `ui/` |

文字一律由程序用字体渲染（对话、名牌、动词提示、成功 / 失败、加值标签、图例含义），图里只留好位置（`text_area`）。

---

### 7.1 第一章新增资源（2026-11-28）

**瓦片**：全部是新图集，已有图集（`tiles_common_ground/house/interior` 等）的帧号一个都没动。每个都有 `_dark` 版，帧号和帧名一致。多格物件的帧名是 `<物件>_<行>_<列>`（从左上 0_0 开始），1 格的就是物件名。透明底的物件放在地面层上面的一层。

| missing_tiles.md 里的需求 | key | 帧名 |
|---|---|---|
| 墙顶 / 墙面 / 转角（P0） | `tiles_common_wall` | `wall_top`，`wall_top_{n,s,w,e,nw,ne,sw,se,ns,we}`（字母 = 朝地板的那几条边），`wall_face`、`wall_face_base`（带踢脚线）、`wall_face_school`（绿瓷砖墙裙） |
| 树（P0） | `tiles_forest` | `pine_top` + `pine_trunk`（上下拼 16×32；暗面版是倒长的松树，树根朝天），`bush`，`stump`，`forest_fill`（地图边界整格密林） |
| 储物柜（P0） | `tiles_school` | `locker_top/bottom`、`locker_open_top/bottom` |
| 碎玻璃 / 枯枝（P0） | `tiles_noise_floor` | `floor_glass`（木地板底）、`floor_glass_tile`（瓷砖底）、`ground_twigs`（草地底）、`ground_twigs_dirt`（土路底） |
| 家具（P0） | `tiles_furniture` | `table`（2×1）、`counter`（3×1）、`shelf`（1×2）、`bed`（1×2）、`sofa`（2×1）、`school_desk`、`chair`、`crate` |
| 铁丝网 + 禁止入内牌（P0） | `tiles_fence` | `chain_fence`（横向可平铺）、`chain_fence_post`、`chain_fence_sign`；暗面版只剩淡淡残影 |
| 暗房设备、黑板（P1） | `tiles_school` | `darkroom_sink/enlarger/tray_dev/tray_stop/tray_fix/safelight/safelight_off`，`blackboard_left/mid/right`（暗面中间格有粉笔塔），`caution_tape`（P2） |
| 台球桌、街机、线索板（P1） | `tiles_backroom` | `pool_table`（4×2）、`arcade_rocket`、`arcade_mole`（1×2）、`clue_board_wall`（2×1）、`crate`、`hanging_lamp`；街机屏幕动画 `fx_arcade_screens` |
| 店面、街道道具（P1） | `tiles_main_street` | 店招 `sign_rocket`、`sign_rocket_off`、`sign_photo`、`sign_hardware`（3×1）、`sign_police`、`sign_soda` / `sign_soda_flicker`（坏一半闪烁，两帧交替；动画 `sign_soda_0_0_flicker` 等；暗面是暗红雾）、`window_photo`、`window_shop`、`phone_booth`（1×2）、`bench`（2×1）、`mailbox`、`street_lamp`（1×2，暗面是白洞）、`police_steps`、`flagpole`（1×2） |
| 格雷家院子（P1） | `tiles_fence` | `picket_fence`、`clothesline_post/shirt/sheet`、`garage_door_top/bottom` |
| 岗亭、伐木小屋、黑色轿车（P1） | `tiles_forest_edge` | `guard_booth`（3×2；暗面是倒下的墙，烧印点）、`cabin_wall`、`cabin_window_broken`、`cabin_hook`、`black_sedan`（3×1） |
| 水塔、显影池、坏路灯、装卸区等（P1） | `tiles_northridge` | `water_tower_leg`（1×2）、`inverted_pool`（7×5，只有暗面有图）、`broken_lamp` / `broken_lamp_off`（1×2，动画 `broken_lamp_0_0_flicker`）、`dock_edge`、`dock_door`、`pump_house`（2×2）、`white_van`（3×2） |

店招一律用图形（火箭、相机、锤子扳手、星徽、汽水杯），不写字，免得和中文界面冲突。动画瓦片的动画写在清单里（Phaser 自己播），Tiled 里只摆第一帧。

**NPC 精灵**（24×40，只有现实层）：`spr_ruth`、`spr_sheriff_caldwell`、`spr_dr_fenn`、`spr_lydia_chen`、`spr_harvey_pike`、`spr_gus_albright`、`spr_otis_miller`、`spr_marlene`。动画：`idle_{4 方向}`（对话转向）、`walk_{4 方向}`、`interact_down`；另有警长 `folder_drop_down`、古斯 `wipe_down`、莉迪亚 `smoke_down`。和主角同一个骨架（`gen_npcs.py` 只是把帧高换成 40、躯干加长），描边、脸、侧面行走规则都一致。

**对话头像**（48×48，帧名 = 表情）：`portrait_theo`（neutral / worried / scared / happy）、`portrait_june`（neutral / angry / scared / happy）、`portrait_felix`（neutral / happy / worried / scared）、`portrait_ezra`（neutral / scared）、`portrait_wren`、`portrait_ruth`、`portrait_sheriff_caldwell`、`portrait_dr_fenn`、`portrait_harvey_pike`、`portrait_gus`、`portrait_otis`、`portrait_lydia`、`portrait_marlene`（都只有 neutral）。

**照片**（`photos/`，48×36）：`photo_gray_spot`、`photo_ezra_room`、`photo_soda_sign`、`photo_darkroom`、`photo_father_badge`、`photo_crime_scene`、`photo_final_backroom`，以及 `photo_prologue_print`（3 帧 `closer_0..2`，重影越来越近）。

**其他**：`spr_guardian_silhouette`（64×96，4 帧转身，半透明）、`ui_camera_viewfinder`（全屏，`frame` + `flash`）、`ui_stealth_hide_hint`、`ui_chapter_end`。

预览：`art/preview_tiles_ch1.png`、`preview_npcs.png`（左边放西奥对比身高）、`preview_portraits.png`（右边是放进对话框的样子）、`preview_extras.png`。

---

### 7.2 第一章打磨（2026-11-29，云端美术会话）

全部是新增条目，追加在清单末尾，已有条目的帧号、帧名一个都没动。预览：`art/preview_polish.png`、`art/preview_title_card.png`。

| key | 类型 / 尺寸 | 帧名 / 动画 | 说明 |
|---|---|---|---|
| `tiles_ground_trans` / `_dark` | 瓦片 16×16，72 帧，12 列 | `<高>_<低>_<形状>`，见下 | 地面转角过渡 |
| `spr_door_interior` / `_dark` | 精灵 16×32，8 帧 | `wood_closed/ajar/open/locked`、`school_closed/ajar/open/locked`；动画 `wood_opening`、`wood_closing`、`school_opening`、`school_closing`（3 帧 12fps，播一次） | 室内门，origin `[0.5, 0.75]` |
| `spr_locker_hide` / `_dark` | 精灵 16×32，8 帧 | `closed, ajar, open, open_step, open_in, ajar_in, closed_in, closed_in_eyes`；动画 `enter`、`exit`（7 帧 10fps，播一次）、`hidden_idle`（循环） | 躲进储物柜过场 |
| `fx_closeup_finger_theo` | 精灵 128×72，4 帧，现实层 | `normal, gray_1, gray_2, gray_3`；动画 `fade`（3fps）、`recover`（2fps） | 西奥指尖发灰（seg4_school n2） |
| `fx_closeup_finger_ezra` | 精灵 128×72，2 帧，暗面 | `film_0, film_1`；动画 `film`（循环） | 以斯拉手指褪色，裹在胶片薄膜里（seg6_outskirts） |
| `ui_title_logo` | 精灵 138×80，2 帧，UI | `real, dark`；动画 `glitch`（偶尔闪一下底片版） | 标题字"雾松镇" + 底片倒影 |
| `ui_title_card`（改图，尺寸不变） | 320×180 | — | 重画：夜空、北岭观测站剪影、雾带、松林，用新标题字；新增可选字段 `text_area`（副标题由程序渲染） |

#### 地面过渡的命名和自动铺规则

- 材质优先级：`grass` > `dirt` > `sidewalk` > `asphalt`。过渡瓦片画在**低**材质的格子里，高材质从邻格伸进来 5 像素。6 种组合：`grass_dirt`、`grass_sidewalk`、`grass_asphalt`、`dirt_sidewalk`、`dirt_asphalt`、`sidewalk_asphalt`（人行道压柏油 = 带路缘石立面）。
- 每种组合 12 帧：
  - `edge_n/s/w/e`：这条边的邻格是高材质。
  - `out_nw/ne/sw/se`：两条相邻边（如北、西）的邻格都是高材质，即低材质的**外角**。
  - `in_nw/ne/sw/se`：上下左右都是低材质，只有这个斜角是高材质，即低材质的**内角**。
- 判断顺序（参考实现 `gen_polish.pick_trans`，`preview_polish.png` 的示例图就是用它铺的）：
  1. 先看上下左右四个邻格，取其中优先级最高、且高于本格的材质 A；只有一条边是 A → `edge_*`；两条相邻边是 A → `out_*`；对边或三边 → 退化成第一条边的 `edge_*`（一格宽的低材质会不好看，关卡尽量避免）。
  2. 上下左右都没有更高材质时，看四个斜角，取最高的那种 → `in_*`。
  3. 都没有 → 普通瓦片。
- 限制：一格只能表现**一种**高材质。同一格同时挨着两种不同的高材质时（比如柏油格北边是人行道、南边是土），只会画优先级高的那一种，关卡里请让不同材质之间隔一格。
- 暗面版是同一套负片映射，帧号、帧名一致。

#### 暗面可读性微调（GDD #26 范围内）

暗面里家具和可交互物的木色、地板的木色负片后落在同一组灰上，柜台和地板平均明度都是 0.53，只靠描边区分。下面这些瓦片的**暗面版**整体沿暗面调色板提亮一级（`gen_tiles_ch1.LIFT_DARK`：gray → gray_lt → pale → ash……，专用色 hole / 暗红 / ghost 不动），帧尺寸、帧号、帧名、现实版都没变：

- `tiles_furniture_dark` 全部；
- `tiles_school_dark` 的储物柜 4 帧、`school_desk`、暗房水槽 / 放大机 / 三个显影盘；
- `tiles_backroom_dark` 的台球桌、街机、`crate`。
- 新的 `spr_door_interior_dark`、`spr_locker_hide_dark` 也一样提亮（躲柜过场的首帧和 `tiles_school_dark` 的柜子逐像素一致）。

结果（暗面平均明度，地板 0.53）：桌子 0.61 → 0.69，柜台 0.53 → 0.62，货架 0.64 → 0.75，箱子 0.59 → 0.67，课桌 0.67 → 0.74，储物柜 0.57 → 0.67，水槽 0.58 → 0.65。墙顶 0.80、墙面 0.24 和地板本来就拉得开，没动。

#### 标题字的致敬边界检查

字形全部在 `gen_polish.GLYPHS` 里手工定义（笔画坐标，`雾` 是手画 36×36 点阵），不读任何字体文件。刻意避开原著片头的要素：没有衬线、没有红色霓虹描边和外发光、没有贯穿首尾的横条、没有放大的首尾字。我们自己的识别点是"路灯照下来的奶油 → 琥珀色" + "下半截被雾漫过" + "底片倒影"。

---

## 8. 待改进

这些是脚本生成做不到满意的地方，适合以后用 Aseprite 手工重画。重画时保持帧尺寸、帧顺序和调色板不变，清单就不用改。

1. **正面和侧 / 背面画风不完全一致**：正面身体来自概念图（衣服更有细节、轮廓更不规则），侧面和背面来自骨架（更规整）。转身时能看出差别。最好在 Aseprite 里照着正面补画 `art/manual/<name>_back.png`，侧面也逐帧修。
2. **正面行走和互动是推导出来的**：只有抬腿和身体起伏，手臂不摆；互动只是弯腰，没有伸手。特殊动作（标记、拍照等）还是骨架画的，和概念图正面会有跳变。
3. **侧面**：头发、帽檐、辫子是几个色块拼的；雷恩侧面雨衣盖住腿，走路只看得到靴子在动。
4. **西奥持手电**：asset_list 要求的"手电朝前"叠加层没做，现在手电光由程序画光锥。
5. **特殊动作**只做了朝下（标记、拍照、调频、修理、画粉笔）；菲利克斯的瞄准做了 4 方向，朝上那版比较勉强。
6. **叠影**：轮廓像人体模型，不够诡异。重影是整体平移，"每个重影慢半拍"只靠用前几帧的姿势近似。受光烧卷是随机像素，没有真正的"卷边"形状。
7. **瓦片**：只有通用件，屋顶和砖墙太像。转角过渡已补（7.2 节），但一格只能表现一种高材质，也没有"一格宽"的窄条瓦片。
8. **红光门、白洞**：程序化圆形，缺少手绘的雾感。
9. **标题卡**：已换成原创像素字形（7.2 节），不再依赖系统字体。只有"雾松镇"三个字；副标题、章节卡的文字仍由程序字体渲染。如果以后想要更有设计感的版本，可以请用户用 Gemini 出几版标题字概念图，再按 7.2 节的笔画方式重做。
10. **d20**：棱面线条是 Pillow 画的多边形，翻滚时不像真实的二十面体。
11. 图标里的红色玻璃纸看起来像一块橙色饼干。
12. **NPC 和头像全部是骨架画的**，没有概念图。最需要概念图的是派克（驼背、胡子、毡帽、放大镜片挤在一个小头上）、考德威尔警长（宽檐帽 + 制服容易显得普通）、古斯（大胡子遮住了大半张脸）。
13. **玛琳的紫色挑染**：现实层调色板没有紫色，用了最接近的 maroon（暗红）。如果要真正的褪紫，需要给调色板加一色（主会话裁决）。
14. **守卫剪影**是程序生成的抖动半透明块，形状偏几何；建议手绘。
15. **照片**是 48×36 的小场景，放大 3 倍后细节偏少；关键的 `photo_final_backroom`（尾声）和 `photo_prologue_print` 值得手绘一版更大的。

## 9. 还没做的（按 asset_list 的优先级）

- **P0 还缺**：`ui_layer_transition`（双层切换过场，建议程序用着色器做红光扩散 → 负片翻转，美术不出图）。
- **P1 / P2 还缺**：北岭货车司机剪影（P2）。（躲柜过场、手指发灰特写、地面转角过渡、室内门已在 2026-11-29 补上，见 7.2 节。）
- **NPC 缺的动作**：露丝"带孩子们进卧室"用 `walk_*` 即可；费恩"车里的剪影"、警长"转身"（用 `idle_*` 依次切换）没有单独做。NPC 没有暗面版（剧本里他们不进暗面）。
- **头像**：NPC 只有 neutral 一种表情；以斯拉只有 neutral / scared。

## 10. 待主会话裁决

已由 GDD §11 第 23 条解决：成人 24×40、叠影 32×48（之前的两条尺寸问题撤销）。

1. **图标 ID**：`data_schema.md` 用短 ID（`icon_battery`、`icon_camera`……），asset_list 用长 ID（`icon_item_battery`……）。清单里两种都能查到（短 ID 是别名），建议以后统一成长 ID。
