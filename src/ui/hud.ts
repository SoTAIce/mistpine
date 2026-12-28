// HUD（DOM）：队伍与电量、所在层、目标、交互提示、获得提示、字幕、白屏。
import { h, uiRoot } from './dom';
import type { PortraitLook } from './log_view';

export interface HudMember {
  id: string; name: string; battery: number; active: boolean; mode: string; layer: string; grey: boolean; cooldown: number; extra?: string;
  /** 头像（第 0 帧 data URL）；没有就用色块 */
  portrait?: PortraitLook;
  /** 待命（非跟随、非当前） */
  waiting?: boolean;
  /** 躲藏中 */
  hidden?: boolean;
}

/** 电量低于等于这个值：电量圈变红、闪烁（和展开列表的 low 一致） */
export const BATTERY_LOW = 15;

/** 圆标的角标（纯函数，单测用）：暗面紫点、待命 Z、躲藏、能力冷却秒数、其他 extra（换电池等）用省略号 */
export function chipBadges(m: HudMember): { dark: boolean; wait: boolean; hide: boolean; cd: string; extra: boolean; low: boolean } {
  return {
    dark: m.layer === 'layer_dark', wait: !!m.waiting && !m.active, hide: !!m.hidden,
    cd: m.cooldown > 0 ? String(Math.ceil(m.cooldown)) : '', extra: !!m.extra, low: m.battery <= BATTERY_LOW,
  };
}

/** 电量弧：圆周长按电量比例画（SVG stroke-dasharray） */
export function batteryDash(battery: number, r: number): string {
  const c = 2 * Math.PI * r, f = Math.max(0, Math.min(100, battery)) / 100;
  return `${(c * f).toFixed(2)} ${c.toFixed(2)}`;
}

/** "该谁了"条上的一个头像（第三章阀门） */
export interface ValveHead { id: string; name: string; portrait: PortraitLook; done: boolean; active: boolean; glow: boolean; label: string }
/** "别应声"图标：平时暗、预警时亮、叫名以后的几秒里红，下面一条是剩余时间 */
export interface NoReply { phase: 'quiet' | 'warn' | 'window'; left: number; text: string }
/** 头像小图：第 0 帧当背景，没有图就用色块加名字第一个字 */
export function faceEl(p: PortraitLook | undefined, name: string): HTMLElement {
  const face = h('div', { class: 'face' });
  face.style.backgroundColor = p?.color ?? '#555';
  if (p?.url) {
    face.style.backgroundImage = `url("${p.url}")`;
    face.style.backgroundSize = `${(p.frames ?? 1) * 100}% 100%`;
    face.classList.toggle('smooth', p.smooth !== false);
  } else face.textContent = name.slice(0, 1);
  return face;
}

/** 两块界面叠住没有（留 1 px 余量） */
export function rectsHit(a: { left: number; right: number; top: number; bottom: number }, b: { left: number; right: number; top: number; bottom: number }): boolean {
  return a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
}

export class Hud {
  private party = h('div', { class: 'hud-party' });
  private top = h('div', { class: 'hud-top' });
  /** 右上角目标框（触屏时小地图要排在它下面，A-15） */
  get topEl(): HTMLElement { return this.top; }
  private prompt = h('div', { class: 'hud-prompt hidden' });
  private toasts = h('div', { class: 'hud-toasts' });
  private sub = h('div', { class: 'hud-sub hidden' });
  private gate = h('div', { class: 'hud-gatebar hidden' });
  private flashEl = h('div', { class: 'hud-flash' });
  private cardEl = h('div', { class: 'hud-card hidden' });
  private last = { party: '', top: '', prompt: '' };
  private subTimer = 0;
  readonly el = h('div', {}, this.cardEl, this.flashEl, this.party, this.top, this.gate, this.prompt, this.toasts, this.sub);

  constructor() { uiRoot().append(this.el); }

  /** 按住 Tab / RB / 长按头像时展开成完整列表 */
  private partyExpanded = false;
  setPartyExpanded(on: boolean): void {
    if (on === this.partyExpanded) return;
    this.partyExpanded = on;
    this.last.party = '';
    if (this.lastMs) this.setParty(this.lastMs);
  }
  get partyIsExpanded(): boolean { return this.partyExpanded; }
  private lastMs: HudMember[] | null = null;

  setParty(ms: HudMember[]): void {
    this.lastMs = ms;
    const key = JSON.stringify([this.partyExpanded, ms.map((m) => [m.id, Math.ceil(m.battery), m.active, m.mode, m.layer, m.grey, Math.ceil(m.cooldown), m.extra, m.waiting, m.hidden, m.portrait?.url ?? m.portrait?.color])]);
    if (key === this.last.party) return;
    this.last.party = key;
    this.party.innerHTML = '';
    this.party.classList.toggle('chips', !this.partyExpanded);
    if (!this.partyExpanded) { for (const m of ms) this.party.append(this.chip(m)); return; }
    for (const m of ms) {
      const bar = h('div', { class: `bar${m.battery <= 15 ? ' low' : ''}` }, h('i', { style: `width:${Math.max(0, Math.min(100, m.battery))}%` }));
      const tag = [m.mode, m.layer === 'layer_dark' ? '暗面' : '', m.cooldown > 0 ? `能力 ${Math.ceil(m.cooldown)}s` : '', m.extra ?? ''].filter(Boolean).join(' · ');
      this.party.append(h('div', { class: `hud-member${m.active ? ' active' : ''}${m.grey ? ' grey' : ''}` }, h('span', {}, m.name), bar, h('span', { class: 'tag' }, tag)));
    }
  }

  /** 头像圆标：圆形头像 + 外圈电量弧 + 角标；当前角色大一号、高亮框，下面一个小名字 */
  private chip(m: HudMember): HTMLElement {
    const b = chipBadges(m);
    const face = faceEl(m.portrait, m.name.replace(/^\d+\s*/, ''));
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 20 20'); svg.setAttribute('class', 'ring');
    const bg = document.createElementNS(ns, 'circle'), arc = document.createElementNS(ns, 'circle');
    for (const c of [bg, arc]) { c.setAttribute('cx', '10'); c.setAttribute('cy', '10'); c.setAttribute('r', '9'); }
    bg.setAttribute('class', 'ring-bg');
    arc.setAttribute('class', `ring-arc${b.low ? ' low' : ''}`);
    arc.setAttribute('stroke-dasharray', batteryDash(m.battery, 9));
    svg.append(bg, arc);
    const kids: (HTMLElement | SVGElement)[] = [svg, face];
    if (b.dark) kids.push(h('i', { class: 'bd dark', title: '暗面' }));
    if (b.wait) kids.push(h('i', { class: 'bd wait', title: '待命' }, 'Z'));
    if (b.hide) kids.push(h('i', { class: 'bd hide', title: '躲藏' }, '▾'));
    if (b.cd) kids.push(h('i', { class: 'bd cd', title: '能力冷却' }, b.cd));
    else if (b.extra) kids.push(h('i', { class: 'bd extra', title: m.extra ?? '' }, '…'));
    const el = h('div', { class: `hud-chip${m.active ? ' active' : ''}${m.grey ? ' grey' : ''}`, title: m.name }, ...(kids as HTMLElement[]));
    if (m.active) el.append(h('span', { class: 'nm' }, m.name.replace(/^\d+\s*/, '')));
    return el;
  }

  setTop(layerDark: boolean, mapName: string, objective: string, extra: string, side: string[] = [], clock: { text: string; cls: string } | null = null): void {
    const key = `${layerDark}|${mapName}|${objective}|${extra}|${side.join("/")}|${clock?.text}|${clock?.cls}`;
    if (key === this.last.top) return;
    this.last.top = key;
    this.top.innerHTML = '';
    this.top.append(h('span', { class: `layer${layerDark ? ' dark' : ''}` }, `${mapName} · ${layerDark ? '暗面' : '现实'}${extra ? ' · ' + extra : ''}`));
    // 第三章东门的软时钟：单独一行，最后 30 秒琥珀色，超时红色
    if (clock) this.top.append(h('div', { class: `obj extra clock ${clock.cls}` }, clock.text));
    if (objective) this.top.append(h('div', { class: 'obj' }, `◆ ${objective}`));
    // 附属目标（可选谜题）：灰色小字
    for (const t of side) this.top.append(h('div', { class: 'obj side' }, `◇ ${t}`));
  }

  /** 触屏时把提示里的键名换成按钮名（GDD §11 #57） */
  touchKeys = false;
  get partyEl(): HTMLElement { return this.party; }

  /** 线索凑齐时的小标签（GDD #61），点它也能打开线索板 */
  readonly clueBadge = h('div', { class: 'hud-cluebadge hidden' }, '📌 线索能连起来了');
  setClueBadge(on: boolean): void {
    if (!this.clueBadge.isConnected) this.el.append(this.clueBadge);
    const text = this.touchKeys ? '📌 线索能连起来了（点我）' : '📌 线索能连起来了（C）';
    if (this.clueBadge.textContent !== text) this.clueBadge.textContent = text;
    this.clueBadge.classList.toggle('hidden', !on);
  }

  setPrompt(html: string | null): void {
    if (html && this.touchKeys) html = touchPrompt(html);
    if ((html ?? '') === this.last.prompt) return;
    this.last.prompt = html ?? '';
    this.prompt.classList.toggle('hidden', !html);
    this.prompt.innerHTML = html ?? '';
  }

  // ── 第三章池厅 ──
  private valve = h('div', { class: 'hud-valve hidden' });
  private valveKey = '';
  private valveTap: (id: string) => void = () => {};
  /** "该谁了"条：四个头像，做完打勾，点头像切人；null = 收起 */
  setValveBar(heads: ValveHead[] | null, tap: (id: string) => void = () => {}): void {
    this.valveTap = tap;
    const key = heads ? JSON.stringify(heads.map((x) => [x.id, x.done, x.active, x.glow, !!x.portrait.url])) : '';
    if (key === this.valveKey) return;
    this.valveKey = key;
    if (!this.valve.isConnected) this.el.append(this.valve);
    this.valve.classList.toggle('hidden', !heads);
    this.valve.replaceChildren(...(heads ?? []).map((x) => {
      const b = h('div', { class: `vh${x.done ? ' done' : ''}${x.active ? ' active' : ''}${x.glow ? ' glow' : ''}`, title: x.name }, faceEl(x.portrait, x.name), h('span', { class: 'job' }, x.done ? '✓' : x.label));
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.valveTap(x.id); });
      return b;
    }));
  }
  private noReplyBar = h('i');
  private noReplyText = h('span');
  private noReply = h('div', { class: 'hud-noreply hidden' }, h('span', { class: 'ic' }, '🤐'), this.noReplyText, h('div', { class: 'bar' }, this.noReplyBar));
  setNoReply(v: NoReply | null): void {
    if (!v) { this.noReply.classList.add('hidden'); return; }
    if (!this.noReply.isConnected) this.el.append(this.noReply);
    this.noReply.className = `hud-noreply p-${v.phase}`;
    if (this.noReplyText.textContent !== v.text) this.noReplyText.textContent = v.text;
    this.noReplyBar.style.width = `${Math.round(v.left * 100)}%`;
  }
  /** 屏幕边缘泛白（对质开始前的预告） */
  private edge = h('div', { class: 'hud-edge' });
  edgeWhite(on: boolean): void { if (!this.edge.isConnected) this.el.prepend(this.edge); this.edge.classList.toggle('on', on); }
  /** 整屏插图（尾声的照片），对白框叠在上面；null = 收起 */
  private pic: HTMLElement | null = null;
  picture(el: HTMLElement | null): void { this.pic?.remove(); this.pic = el; if (el) this.el.append(el); }

  setGateBar(text: string | null): void {
    this.gate.classList.toggle('hidden', !text);
    if (text) this.gate.textContent = text;
  }

  /** 同时最多显示几条 toast；多的排队 */
  static readonly TOAST_MAX = 3;
  private toastQueue: string[] = [];
  /** 返回 true 时 toast 先排队不显示（弹窗打开时，GameScene 设） */
  holdToasts: () => boolean = () => false;

  toast(text: string): void {
    if (this.touchKeys) text = touchKeyText(text);
    // 合并重复：屏幕上或队列里已经有同一句就不再加
    if (this.toastQueue.includes(text) || [...this.toasts.children].some((c) => c.textContent === text)) return;
    this.toastQueue.push(text);
    this.pumpToasts();
  }

  private pumpToasts(): void {
    while (this.toastQueue.length && !this.holdToasts() && this.toasts.children.length < Hud.TOAST_MAX) {
      const t = h('div', { class: 'toast' }, this.toastQueue.shift()!);
      this.toasts.append(t);
      setTimeout(() => { t.remove(); this.pumpToasts(); }, 2300);
    }
  }

  /** 排队中的 toast 数（单测用） */
  get toastPending(): number { return this.toastQueue.length; }

  /** 清掉还没消失的 toast 和字幕（新游戏 / 跳段时用，免得上一段的提示残留） */
  clearTransient(): void {
    this.toasts.innerHTML = '';
    this.toastQueue = [];
    this.subTimer = 0;
    this.sub.classList.add('hidden');
  }

  film(): void {
    const f = h('div', { class: 'hud-film' }, '🎞 已存档');
    this.el.append(f);
    setTimeout(() => f.remove(), 1300);
  }

  subtitle(text: string, sec = 4): void {
    if (this.touchKeys) text = touchKeyText(text);
    this.sub.textContent = text;
    this.sub.classList.remove('hidden');
    this.subTimer = sec;
  }

  get subtitleOn(): boolean { return this.subTimer > 0; }
  whiteout(on: boolean): void { this.flashEl.classList.toggle('on', on); }

  /** 全屏字卡（标题卡、章节结束）。text=null 收起 */
  card(text: string | null, color = '#000'): void {
    this.cardEl.classList.toggle('hidden', !text);
    if (text) { this.cardEl.textContent = text; this.cardEl.style.background = color; this.cardEl.style.color = color === '#fff' || color === '#ffffff' ? '#111' : '#f0e8dc'; }
  }

  /** 左下角的按键说明（KeyGuide 自己管显示，这里只用来让位） */
  private avoid: HTMLElement | null = null;
  avoidEl(el: HTMLElement): void { this.avoid = el; }
  private bottomKey = '';
  /** 底部三样东西（按键说明、互动提示/进度、字幕）叠住时，后面的往上让；没叠住就留在原位 */
  private layoutBottom(): void {
    const shown = (e: HTMLElement | null): e is HTMLElement => !!e && !e.classList.contains('hidden');
    const key = [shown(this.avoid), shown(this.prompt) ? this.prompt.textContent : '', shown(this.sub) ? this.sub.textContent : '', innerWidth, innerHeight, this.touchKeys].join('|');
    if (key === this.bottomKey) return;
    this.bottomKey = key;
    const floor = this.el.offsetParent?.getBoundingClientRect().bottom ?? innerHeight;
    const below: DOMRect[] = shown(this.avoid) ? [this.avoid.getBoundingClientRect()] : [];
    for (const e of [this.prompt, this.sub]) {
      if (!shown(e)) continue;
      e.style.bottom = '';
      for (const b of below) if (rectsHit(e.getBoundingClientRect(), b)) e.style.bottom = `${Math.ceil(floor - b.top + 3)}px`;
      below.push(e.getBoundingClientRect());
    }
  }

  update(dt: number): void {
    this.pumpToasts();
    if (this.subTimer > 0) { this.subTimer -= dt; if (this.subTimer <= 0) this.sub.classList.add('hidden'); }
    this.layoutBottom();
  }

  /** 标题卡上什么都不留：只显示字卡，其余 HUD 先藏起来 */
  cardOnly(v: boolean): void { this.el.classList.toggle('card-only', v); }
  setVisible(v: boolean): void { this.el.classList.toggle('hidden', !v); }
  get visible(): boolean { return !this.el.classList.contains('hidden'); }
}

/** 键盘提示 → 触屏按钮名 */
/** 提示/字幕里的 [键] 和"按 X"换成触屏上的按钮名（GDD §11 #57、#61） */
const TOUCH_KEY: Record<string, string> = {
  E: '互动', R: '能力键', Q: '相机', F: '手电', C: '☰ → 线索板', I: '☰ → 背包', B: '骑车',
  Tab: '点头像切人', Shift: '摇杆推到底', '1': '点头像', '2': '点头像', '3': '点头像', X: '窥视', G: '等待/跟上', V: '对讲机', M: '小地图', Esc: '返回',
};
export function touchKeyText(s: string): string {
  return s
    .replace(/(\[[WASD]\]){2,4}/g, '[摇杆]')
    .replace(/\[([A-Za-z0-9]+)\]/g, (m, k: string) => (TOUCH_KEY[k] ? `[${TOUCH_KEY[k]}]` : m))
    .replace(/(按住?|长按)\s?([A-Z]|Tab|Esc)(?![A-Za-z])\s?/g, (m, v: string, k: string) => (TOUCH_KEY[k] ? `${v}「${TOUCH_KEY[k]}」` : m));
}

/** 瞄准时的底部提示：怎么放、怎么取消。键盘和触屏各说各的（触屏的"取消"就是右上角那个键） */
export function aimPrompt(verb: string, move: string | null, touch: boolean, tail = ''): string {
  const parts = touch
    ? [move && `<b>摇杆</b> ${move}`, `点 <b>确定</b> ${verb}`, '点右上角 <b>取消</b>']
    : [move && `<b>方向键</b> ${move}`, `<b>R/E</b> ${verb}`, '<b>Esc</b> 取消'];
  return parts.filter(Boolean).join('　') + tail;
}
/** 雷恩读条时的底部提示 */
export function channelPrompt(pct: number, touch: boolean): string { return `干扰中…… ${pct}%　${touch ? '点右上角 <b>取消</b> 停下' : '<b>Esc</b> 停下'}`; }

export function touchPrompt(html: string): string {
  const map: Record<string, string> = { E: '互动', 'R/E': '确定', Esc: '返回', '方向键': '摇杆' };
  return html.replace(/<b>([^<]+)<\/b>/g, (m, k: string) => (map[k] ? `<b>${map[k]}</b>` : m));
}
