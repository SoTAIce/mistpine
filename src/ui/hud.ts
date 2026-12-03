// HUD（DOM）：队伍与电量、所在层、目标、交互提示、获得提示、字幕、白屏。
import { h, uiRoot } from './dom';

export interface HudMember { id: string; name: string; battery: number; active: boolean; mode: string; layer: string; grey: boolean; cooldown: number; extra?: string }

export class Hud {
  private party = h('div', { class: 'hud-party' });
  private top = h('div', { class: 'hud-top' });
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

  setParty(ms: HudMember[]): void {
    const key = JSON.stringify(ms.map((m) => [m.id, Math.ceil(m.battery), m.active, m.mode, m.layer, m.grey, Math.ceil(m.cooldown), m.extra]));
    if (key === this.last.party) return;
    this.last.party = key;
    this.party.innerHTML = '';
    for (const m of ms) {
      const bar = h('div', { class: `bar${m.battery <= 15 ? ' low' : ''}` }, h('i', { style: `width:${Math.max(0, Math.min(100, m.battery))}%` }));
      const tag = [m.mode, m.layer === 'layer_dark' ? '暗面' : '', m.cooldown > 0 ? `能力 ${Math.ceil(m.cooldown)}s` : '', m.extra ?? ''].filter(Boolean).join(' · ');
      this.party.append(h('div', { class: `hud-member${m.active ? ' active' : ''}${m.grey ? ' grey' : ''}` }, h('span', {}, m.name), bar, h('span', { class: 'tag' }, tag)));
    }
  }

  setTop(layerDark: boolean, mapName: string, objective: string, extra: string): void {
    const key = `${layerDark}|${mapName}|${objective}|${extra}`;
    if (key === this.last.top) return;
    this.last.top = key;
    this.top.innerHTML = '';
    this.top.append(h('span', { class: `layer${layerDark ? ' dark' : ''}` }, `${mapName} · ${layerDark ? '暗面' : '现实'}${extra ? ' · ' + extra : ''}`));
    if (objective) this.top.append(h('div', { class: 'obj' }, `◆ ${objective}`));
  }

  /** 触屏时把提示里的键名换成按钮名（GDD §11 #57） */
  touchKeys = false;
  get partyEl(): HTMLElement { return this.party; }

  setPrompt(html: string | null): void {
    if (html && this.touchKeys) html = touchPrompt(html);
    if ((html ?? '') === this.last.prompt) return;
    this.last.prompt = html ?? '';
    this.prompt.classList.toggle('hidden', !html);
    this.prompt.innerHTML = html ?? '';
  }

  setGateBar(text: string | null): void {
    this.gate.classList.toggle('hidden', !text);
    if (text) this.gate.textContent = text;
  }

  toast(text: string): void {
    const t = h('div', { class: 'toast' }, text);
    this.toasts.append(t);
    setTimeout(() => t.remove(), 2300);
  }

  /** 清掉还没消失的 toast 和字幕（新游戏 / 跳段时用，免得上一段的提示残留） */
  clearTransient(): void {
    this.toasts.innerHTML = '';
    this.subTimer = 0;
    this.sub.classList.add('hidden');
  }

  film(): void {
    const f = h('div', { class: 'hud-film' }, '🎞 已存档');
    this.el.append(f);
    setTimeout(() => f.remove(), 1300);
  }

  subtitle(text: string, sec = 4): void {
    this.sub.textContent = text;
    this.sub.classList.remove('hidden');
    this.subTimer = sec;
  }

  whiteout(on: boolean): void { this.flashEl.classList.toggle('on', on); }

  /** 全屏字卡（标题卡、章节结束）。text=null 收起 */
  card(text: string | null, color = '#000'): void {
    this.cardEl.classList.toggle('hidden', !text);
    if (text) { this.cardEl.textContent = text; this.cardEl.style.background = color; this.cardEl.style.color = color === '#fff' || color === '#ffffff' ? '#111' : '#f0e8dc'; }
  }

  update(dt: number): void {
    if (this.subTimer > 0) { this.subTimer -= dt; if (this.subTimer <= 0) this.sub.classList.add('hidden'); }
  }

  setVisible(v: boolean): void { this.el.classList.toggle('hidden', !v); }
  get visible(): boolean { return !this.el.classList.contains('hidden'); }
}

/** 键盘提示 → 触屏按钮名 */
export function touchPrompt(html: string): string {
  const map: Record<string, string> = { E: '互动', 'R/E': '确定', Esc: '返回', '方向键': '摇杆' };
  return html.replace(/<b>([^<]+)<\/b>/g, (m, k: string) => (map[k] ? `<b>${map[k]}</b>` : m));
}
