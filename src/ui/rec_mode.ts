// 录制模式（宣传视频用，docs/marketing/trailer_design.md §5.2）：网址带 ?rec 时隐藏界面层，游戏照常玩。
// 隐藏：小地图、按键提示条、目标栏、队伍栏、操作提示、toast、线索提示标签、触屏按钮、鼠标；
// 画布上的"!"、O/G 光点、互动三角、目标指引箭头由 GameScene 读 recMode.on 自己不画。
// 保留：对白框、特写卡、线索板、街机、拨号盘等弹窗（它们本身就是要拍的内容）。
// F9 随时切换显示 / 隐藏（只在 ?rec 时生效，普通玩家按 F9 没反应）。

export const recMode = { available: false, on: false };

/** 录制模式下藏起来的界面层（弹窗类不在这里：对白框、特写卡、线索板、街机、拨号盘照常显示） */
export const REC_HIDDEN = ['.hud-party', '.hud-top', '.hud-prompt', '.hud-toasts', '.hud-cluebadge', '.hud-minimap', '.mm-chip', '.hud-keyguide', '.touch-root'];

export function recCss(): string {
  return `${REC_HIDDEN.map((s) => `body.rec ${s}`).join(', ')} { display: none !important; }
body.rec, body.rec * { cursor: none !important; }`;
}

/** 网址里有没有 ?rec（单独抽出来方便测试） */
export function recRequested(search: string): boolean {
  const q = new URLSearchParams(search);
  return q.has('rec') || q.has('trailer'); // 预告片模式自动带录制模式
}

export function setRecMode(on: boolean): void {
  recMode.on = recMode.available && on;
  document.body.classList.toggle('rec', recMode.on);
}

export function initRecMode(search: string = location.search): void {
  recMode.available = recRequested(search);
  if (!recMode.available) return;
  const style = document.createElement('style');
  style.textContent = recCss();
  document.head.append(style);
  setRecMode(true);
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'F9' || e.repeat) return;
    e.preventDefault();
    setRecMode(!recMode.on);
  });
}
