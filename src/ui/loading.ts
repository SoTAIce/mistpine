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
