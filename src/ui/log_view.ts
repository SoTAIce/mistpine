// 对话记录界面（GDD §11 #47）：L 打开/关闭，对话进行中也能开。↑↓ 滚动，PgUp/PgDn 翻页，滚轮也行。
import type { InputMap } from '../core/input';
import type { DialogueLog } from '../core/dialogue_log';
import { h } from './dom';
import type { Modal, ModalStack } from './modals';

export interface PortraitLook { url?: string; frames?: number; color: string }

export class LogModal implements Modal {
  el: HTMLElement;
  private listEl: HTMLElement;

  constructor(private stack: ModalStack, log: DialogueLog, portrait: (speaker: string) => PortraitLook | null) {
    this.listEl = h('div', { class: 'log-list' });
    this.el = h('div', { class: 'panel menu log' }, h('h2', {}, '对话记录'), this.listEl, h('div', { class: 'foot' }, '↑↓ 滚动　←→ 翻页　L / Esc 关闭'));
    if (!log.entries.length) this.listEl.append(h('div', { class: 'log-empty' }, '（还没有对话）'));
    for (const e of log.entries) {
      if (e.kind === 'choice') {
        const box = h('div', { class: 'log-choice' });
        e.options.forEach((o, i) => box.append(h('div', { class: i === e.picked ? 'opt picked' : 'opt' }, (i === e.picked ? '▶ ' : '　') + o)));
        this.listEl.append(box);
        continue;
      }
      const narr = e.speaker === 'narrator' || e.speaker === 'system' || !e.name;
      const row = h('div', { class: `log-row ${e.kind}${narr ? ' narr' : ''}` });
      if (!narr) {
        const pe = h('div', { class: 'log-portrait' });
        const look = portrait(e.speaker);
        if (look?.url) {
          pe.style.backgroundImage = `url("${look.url}")`;
          pe.style.backgroundSize = `${(look.frames ?? 1) * 100}% 100%`;
        } else pe.style.background = look?.color ?? '#555';
        row.append(pe);
      }
      const body = h('div', { class: 'log-body' });
      if (!narr) body.append(h('div', { class: 'log-name' }, (e.kind === 'radio' ? '📻 ' : '') + e.name));
      body.append(h('div', { class: 'log-text' }, e.text));
      row.append(body);
      this.listEl.append(row);
    }
    // 打开时停在最新一条
    requestAnimationFrame(() => { this.listEl.scrollTop = this.listEl.scrollHeight; });
    this.listEl.scrollTop = 1e9;
  }

  private scroll(px: number): void { this.listEl.scrollTop += px; }

  update(inp: InputMap): void {
    const z = this.listEl.clientHeight || 300;
    if (inp.isDown('move_up')) this.scroll(-Math.max(4, z / 40));
    if (inp.isDown('move_down')) this.scroll(Math.max(4, z / 40));
    if (inp.justDown('move_left')) this.scroll(-z * 0.9);
    if (inp.justDown('move_right')) this.scroll(z * 0.9);
    if (inp.justDown('dialogue_log') || inp.justDown('cancel') || inp.justDown('pause')) this.stack.close(this);
  }
}
