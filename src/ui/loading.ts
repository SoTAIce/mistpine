// 首屏加载画面（index.html 里的 #boot-loader）：显示素材加载进度，进游戏后淡出。

function q<T extends Element>(sel: string): T | null { return document.querySelector<T>(sel); }

/** p = 0..1；label 是下面那行小字 */
export function setLoadProgress(p: number, label?: string): void {
  const tape = q<HTMLElement>('#boot-loader .bl-tape');
  const bar = q<HTMLElement>('#boot-loader .bl-bar');
  const pct = q<HTMLElement>('#boot-loader .bl-pct');
  if (!tape || !bar || !pct) return;
  tape.classList.remove('wait');
  bar.style.width = `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`;
  pct.textContent = label ?? `录像带加载中 ${Math.round(p * 100)}%`;
}

export function setLoadLabel(label: string): void {
  const pct = q<HTMLElement>('#boot-loader .bl-pct');
  if (pct) pct.textContent = label;
}

export function hideLoading(): void {
  const el = q<HTMLElement>('#boot-loader');
  if (!el || el.classList.contains('done')) return;
  el.classList.add('done');
  const w = window as unknown as { __bootTips?: number };
  setTimeout(() => { clearInterval(w.__bootTips); el.remove(); }, 700);
}

/**
 * E16（制作者彩蛋，C 层）：JS 包到了以后，把制作者口吻的提示混进 index.html 的俏皮话轮播（隔一条插一条）。
 * "制作者彩蛋"关着（localStorage mistpine_meta_eggs = 0）时不加。看到过一条就记 mistpine_tip_seen，进游戏后记进探索日志。
 */
export const TIP_SEEN_KEY = 'mistpine_tip_seen';
export function mixTips(base: string[], creator: string[]): string[] {
  const out: string[] = [];
  const n = Math.max(base.length, creator.length);
  for (let i = 0; i < n; i++) { if (base[i]) out.push(base[i]); if (creator[i]) out.push(creator[i]); }
  return out;
}
export function addCreatorTips(tips: string[]): void {
  let on = true;
  try { on = localStorage.getItem('mistpine_meta_eggs') !== '0'; } catch { /* */ }
  const el = q<HTMLElement>('#boot-loader .bl-tip');
  const w = window as unknown as { __bootTips?: number; __bootTipList?: string[] };
  if (!on || !el || !tips.length) return;
  const list = mixTips(w.__bootTipList ?? [], tips);
  clearInterval(w.__bootTips);
  let i = Math.floor(Math.random() * list.length);
  const show = () => {
    el.textContent = list[i];
    if (tips.includes(list[i])) { try { localStorage.setItem(TIP_SEEN_KEY, '1'); } catch { /* */ } }
    i = (i + 1) % list.length;
  };
  show();
  w.__bootTips = window.setInterval(show, 2200);
}
