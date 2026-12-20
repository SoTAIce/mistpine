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
 * 进图加载幕（背景按地图加载）：黑底盖住整个页面（在弹窗、HUD 之上），加载超过约半秒才显示进度条（CSS 延时），
 * 很快就好的时候看起来就是一次黑场转场。show 可以重复调用，hide 淡出后移除。
 */
let mapLoaderTimer = 0;
export function showMapLoading(): void {
  clearTimeout(mapLoaderTimer);
  let el = q<HTMLElement>('#map-loader');
  if (!el) {
    el = document.createElement('div');
    el.id = 'map-loader';
    el.innerHTML = '<div class="bl-tape"><div class="bl-bar"></div></div><div class="bl-pct">录像带倒带中……</div>';
    document.body.append(el);
  }
  el.classList.remove('done', 'slow');
  const e2 = el;
  requestAnimationFrame(() => requestAnimationFrame(() => e2.classList.add('slow')));
  const bar = el.querySelector<HTMLElement>('.bl-bar');
  if (bar) bar.style.width = '0%';
}
export function setMapLoadProgress(p: number): void {
  const bar = q<HTMLElement>('#map-loader .bl-bar');
  if (bar) bar.style.width = `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`;
}
export function hideMapLoading(): void {
  const el = q<HTMLElement>('#map-loader');
  if (!el) return;
  el.classList.add('done');
  clearTimeout(mapLoaderTimer);
  mapLoaderTimer = window.setTimeout(() => el.remove(), 400);
}
export function mapLoadingShown(): boolean { const el = q<HTMLElement>('#map-loader'); return !!el && !el.classList.contains('done'); }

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
