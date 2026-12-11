# 会话 A：第一章完整走查 + 专项（2026-12-11 PST）

> 分支 `claude/cloud-playtest-a`（基于 `claude/cloud-playtest-2026-12-11` 2f0d81f）。
> 环境：`npm ci` → `npx vitest run --exclude ".claude/**"`（基线 275 项全过）→ `npm run build` 通过。
> 实机：Playwright Chromium，`npm run dev` + `?debug`（testkit 发真实按键 / 手动推帧）。手机横屏 844×390（iPhone 13 横屏的 UA、`hasTouch`、`isMobile`），桌面 1280×720 为辅。
> 存读档对比：每次读档前后 dump `S().state.d`（flag、变量、背包、线索、推论、目标、胶卷、提示进度、队伍、世界差量）+ 当前图所有物件的运行时状态 + 队员（层、模式、电量、位置）+ 右上角目标文字 + 指引点 + 正在显示的"!"，做逐键 diff。

## bug 清单

### A-1 新玩家的"互动提示"默认成了"全部"，第一次进游戏满屏"!"
- **现象**：全新浏览器（没有任何存档）点"新游戏"，序章暗房里警戒线、水槽、黑板这些 O 级调查点也画"!"；设置里显示"互动提示：全部"。GDD #64 定的是新玩家默认"引导"（只有 K 级画"!"）。
- **复现步骤**：清空 localStorage → 打开页面，等加载画面转几条俏皮话 → 新游戏 → 看暗房的"!"或暂停菜单的"互动提示"。
- **原因**：`readHintMode` 用"有没有任何 `mistpine_` 开头的键"判断老玩家。第二批互动的加载提示（E16）在加载画面就写了 `mistpine_tip_seen`，比 `GameScene` 读提示档位早，于是几乎每个新玩家都被当成老玩家。
- **修了没有**：修了（提交见下方"提交记录"）。只认存档键 `mistpine_save_*`。单测 `inspect_tier.test.ts`「新玩家默认"引导"，有存档（mistpine_save_*）的老玩家默认"全部"，决定后写回」加了 `mistpine_tip_seen` / `mistpine_keybinds` 两种情况。
- **截图**：—

## 通过的检查

## 没测到的

## 提交记录

## 进度（额度停工时记到哪了）
