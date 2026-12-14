# 两张 NPC 行走图（2026-12-13 本地出图）

分支 `claude/art-npc-watcher-mother-9169e0`（从 main `0a8a18a` 开），**没合 main**。

## 做了什么
- `public/assets/sprites/spr_npc_june_mother_c.png`：琼的母亲（图书馆第 6 段）。
- `public/assets/sprites/spr_npc_neighbor_watcher_c.png`：B 线格雷家巡夜邻居。
- 规格和 `spr_npc_ruth_gray_c` 一致：96×176 帧，5 列 × 4 行（下 / 左 / 右 / 上；第 0 列站立，1–4 列行走），透明背景。`manifest.json` 加两条。
- `src/assets/placeholders.ts` 加两个无后缀占位：`world.ts` 先按 `spr_<名>` 找贴图，找到了才换成 `_c`，缺占位时仍然显示灰块。
- `src/game/ch2/objects.ts` 加别名 `npc_neighbor` → `spr_npc_neighbor_watcher`。地图和生成脚本没改。
- 没动对白、剧情、R-1～R-10。
- 出图：`img-gen` 图生图，参考图是露丝的行走表和 `art/concepts/style/style_c1_blend_real.png`，英文描述照 `cloud_playtest_2026-12-11/b.md`。切帧沿用 `art/npc_walk` 的做法，中间产物没提交。

## 检查结果
- 每张 20 帧脚底都在同一行（y=173）；同一朝向内身高差不超过 2 px。
- `vitest` 393 项、`tsc --noEmit`、`npm run build` 通过。
- 实机 `mistpine-dev`，视口 1280×720：
  - 第二章第 6 段图书馆（选择章节按段开始）：`library_june_mother.jpg`。
  - 四个朝向的行走动画：`walk_frames_demo.jpg`。图里多出来的人物是调试时临时放进场景的精灵，游戏里没有。各朝向 4 帧都在循环。
  - B 线：从"第 2 段 B 主街"预设开始，过警长拦截、打完两通电话，走进格雷家。看守朝左站立 `gray_house_watcher_stand_left.jpg`，走回原位时朝右 `gray_house_watcher_walk_right.jpg`。夜景本身很暗。

## 要知道的
- 看守平时只原地按 西→南→东→南 转头，只有弹弓打响东西才会走动。走动画面是用调试调用 `Watcher.hear()` 触发的；拍走回来那张时临时关了他的视线判定。
- `b.md` 写看守拿水管和咖啡杯，地图备注写"手里一支手电"。这次按 `b.md` 出。
- 小瑕疵：看守正面两侧都能看到水管圈；侧面的八字胡看着像山羊胡。游戏内缩小后不明显。
- 没测：手机 / 触屏、用弹弓在正常流程里引他走动、朝上行走的实机场景（他的转头序列里没有朝上）。
