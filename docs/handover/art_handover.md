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
