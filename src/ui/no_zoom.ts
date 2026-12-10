// 手机浏览器的页面缩放保护（用户反馈：拍照时画面突然放大、歪了，只能退档重载）。
// iOS Safari 从 iOS 10 起忽略 meta viewport 的 user-scalable=no：连点两下空白处（比如举起相机后原来的"相机"键消失、
// 同一位置再点一下）会触发双击放大，放大后又因为 user-scalable=no 缩不回去。这里：
// 1) 拦双击（两次 touchend 间隔短、位置近）、dblclick、iOS 的 gesture* 捏合、两指 touchmove；
// 2) 万一页面已经被放大（visualViewport.scale > 1），重写 meta viewport 让浏览器复位，并重新适配画布；
// 3) 转屏 / visualViewport 变化时重新适配（iOS 转屏后 resize 里的尺寸常常是旧的，过一会儿再算一次）。

/** 两次轻点算"双击"：间隔 < 350 ms 且位置相距 < 40 px */
export function isDoubleTap(prev: { t: number; x: number; y: number } | null, cur: { t: number; x: number; y: number }, maxMs = 350, maxPx = 40): boolean {
  if (!prev) return false;
  return cur.t - prev.t < maxMs && Math.hypot(cur.x - prev.x, cur.y - prev.y) < maxPx;
}

/** 页面被放大了（允许一点浮点误差） */
export function viewportZoomed(scale: number | undefined): boolean { return scale !== undefined && scale > 1.01; }

/** 画布适配到窗口的缩放比（同 main.ts applyZoom：16:9 能放下的最大） */
export function fitScale(iw: number, ih: number, cw: number, ch: number): number { return Math.min(iw / cw, ih / ch); }

const VIEWPORT = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';

/** 让浏览器把页面缩放复位：改一下 meta viewport 再改回来（iOS 上会立即重新应用 initial-scale） */
export function resetPageZoom(doc: Document = document): void {
  const meta = doc.querySelector('meta[name="viewport"]');
  if (!meta) return;
  meta.setAttribute('content', 'width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no');
  setTimeout(() => meta.setAttribute('content', VIEWPORT), 50);
  window.scrollTo(0, 0);
}

let refit: (() => void) | null = null;

/** 退出拍照等时机主动调：页面被放大了就复位，并重新适配画布 */
export function restoreViewport(): void {
  if (typeof window === 'undefined') return;
  if (viewportZoomed(window.visualViewport?.scale)) resetPageZoom();
  if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
  refit?.();
}

/** 启动时装一次。onFit = main.ts 的 applyZoom */
export function installNoZoom(onFit: () => void): void {
  refit = onFit;
  let last: { t: number; x: number; y: number } | null = null;
  document.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0];
    if (!t) return;
    const cur = { t: e.timeStamp, x: t.clientX, y: t.clientY };
    // 输入框要能双击选字；其余双击一律不让浏览器放大（点击事件照常，游戏自己的轻点不受影响）
    const target = e.target as HTMLElement | null;
    if (isDoubleTap(last, cur) && !target?.closest('input, textarea, [contenteditable]')) {
      e.preventDefault();
      // 拦掉默认动作也拦掉了第二下的 click：菜单项这类靠 click 的元素手动补一次
      (target?.closest('.item, button') as HTMLElement | null)?.click(); // 拨号盘、触屏键用 pointerdown，不受影响
    }
    last = cur;
  }, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false } as AddEventListenerOptions);

  const later = () => { onFit(); setTimeout(onFit, 250); setTimeout(onFit, 600); };
  window.addEventListener('orientationchange', later);
  window.visualViewport?.addEventListener('resize', () => {
    if (viewportZoomed(window.visualViewport?.scale)) resetPageZoom();
    later();
  });
}
