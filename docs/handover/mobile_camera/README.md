# 手机拍照时画面突然放大（2026-12-10 PST，分支 `claude/fix-mobile-camera-zoom`，基于 main a2eeadc）

## 排查
用手机视口（横屏 812×375、竖屏 375×812，触屏模式）走：举相机（触屏"相机"键）→ 连拍 4 张（"确定"）→ 放下（"返回"），每一步量：
`innerWidth/Height`、`visualViewport.scale`、页面滚动宽度和偏移、`#stage` 尺寸、Phaser `scale.zoom`、镜头 `cameras.main.zoom`。

| 时机 | 页面缩放 | Phaser zoom | 镜头 zoom | 舞台宽 |
|---|---|---|---|---|
| 举起前 | 1.00 | 0.3472 | 6 | 666.667 |
| 取景中连拍 | 1.00 | 0.3472 | 6 | 666.667 |
| 放下后 | 1.00 | 0.3472 | 6 | 666.667 |

- 游戏自己**没有**改镜头缩放；拍照只是 toast + 快门白闪，不开特写（特写的点击 / Z 放大不会被拍照触发）。
- 取景时触屏布局切成"确定 / 返回"两个键，**原来的"相机"键消失**。用户在同一位置再点一下（想放下或连拍）就落在页面空白处——iOS Safari 从 iOS 10 起忽略 `user-scalable=no`，**连点两下空白处会触发浏览器双击放大**，放大后又因为禁止缩放捏不回来，只能重载。这和"画面突然放大、歪了、退档重载才好"完全吻合。
- Chrome 的手机模拟不会做 iOS 的双击放大，所以修复前的"放大"画面在这个环境里**截不到**；下面的截图是修复后同一流程（举起 / 转屏 / 放下）缩放一致的证据。

## 修复（`src/ui/no_zoom.ts`、`main.ts`、`style.css`、`GameScene.putCameraDown`）
1. CSS：`html, body { touch-action: manipulation }`，舞台 / 画布 `touch-action: none` + 禁选字、禁长按菜单 → 浏览器不再把双击当放大。
2. JS：拦两次间隔 < 350 ms、相距 < 40 px 的 touchend（输入框除外；菜单项被拦掉的第二下 click 手动补发），拦 `dblclick`、iOS `gesturestart/change/end`、两指 `touchmove`。
3. 兜底：页面万一已被放大（`visualViewport.scale > 1.01`），改写一次 meta viewport 让浏览器复位并重新适配画布；**放下相机时一定执行一次**（同时把镜头 zoom 拉回 `ZOOM`）。
4. 转屏：`orientationchange` 和 `visualViewport` 尺寸变化都重新适配，并在 250 / 600 ms 后再算两次（iOS 转屏时第一时间拿到的尺寸常是旧的）；`applyZoom` 后调 `scale.refresh()`。

## 实机（手机视口）
- 横屏：举起 → 连拍 4 张 → 放下，三步数值全一样（上表）；模拟空白处双击：第二下 `defaultPrevented = true`。
- 取景中转成竖屏：画布按竖屏重新适配（Phaser zoom 0.1953 = 375/1920），显示"请把手机横过来"；转回横屏 → 拍一张 → 放下：回到 0.3472、镜头 6、页面缩放 1。
- 截图：`1_landscape_camera_up.jpg`（取景中）、`2_rotate_portrait_while_camera_up.jpg`（取景中转竖屏）、`3_landscape_after_put_down.jpg`（转回横屏、拍完放下）。

## 需要用户在真机上确认
这个问题只在真手机浏览器（大概率 iOS Safari）上出现，请在手机上：举相机后在原"相机"键位置快速连点几下、连拍、取景时转屏，确认画面不再放大。如果还会放大，告诉我手机型号和浏览器，我再查。
