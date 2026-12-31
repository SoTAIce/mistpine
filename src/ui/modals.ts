// 模态界面：对白、d20 检定、通用列表菜单。打开时暂停游戏逻辑（controls §7）。
import type { InputMap } from '../core/input';
import { pauseOver, type DialogueRunner, type DialogueView } from '../core/dialogue';
import type { CheckPreview, CheckResult } from '../core/d20';
import type { DialogueCheck, DialogueChoice } from '../types/data';
import { h, uiRoot } from './dom';
import { touchKeyText } from './hud';
import { assetUrl, closeupImg, setCg } from './closeup';
import type { PortraitLook } from './log_view';

/** 头像格：有图铺图（第 0 帧），没图才用色块；对白框和对话记录共用 */
export function applyPortrait(el: HTMLElement, look: PortraitLook | null | undefined): void {
  el.style.background = '';
  if (look?.url) {
    el.style.backgroundColor = look.color;
    el.style.backgroundImage = `url("${look.url}")`;
    el.style.backgroundSize = `${(look.frames ?? 1) * 100}% 100%`;
    el.style.backgroundPosition = '0 0';
    el.classList.add('has-img');
    el.classList.toggle('smooth', !!look.smooth);
  } else {
    el.style.backgroundImage = 'none';
    el.style.backgroundColor = look?.color ?? '#555';
    el.classList.remove('has-img', 'smooth');
  }
}

/** 触屏模式下把对白里的键名换成按钮名（GDD #61） */
const keyText = (s: string): string => (document.body.classList.contains('touch-ui') ? touchKeyText(s) : s);

export interface Modal {
  el: HTMLElement;
  update(inp: InputMap, dt: number): void;
  /** 被关闭时 */
  onClose?(): void;
}

export class ModalStack {
  stack: Modal[] = [];
  get top(): Modal | undefined { return this.stack[this.stack.length - 1]; }
  get open(): boolean { return this.stack.length > 0; }
  push(m: Modal): void { this.stack.push(m); uiRoot().append(m.el); }
  close(m: Modal): void {
    const i = this.stack.indexOf(m);
    if (i < 0) return;
    this.stack.splice(i, 1);
    m.el.remove();
    m.onClose?.();
  }
  closeAll(): void { [...this.stack].reverse().forEach((m) => this.close(m)); }
  update(inp: InputMap, dt: number): void { this.top?.update(inp, dt); }
}

// ───────────────────────── 对白 ─────────────────────────
export interface DialogueHooks {
  speakerName(id: string): string;
  /** 头像：有图给 url，没图给色块（对白节点写了 portrait 就优先用它） */
  portrait(id: string, nodePortrait?: string | null): PortraitLook;
  onCheck(check: DialogueCheck, done: (r: 'success' | 'fail' | 'crit') => void): void;
  onEnd(): void;
  /** 对话记录（GDD §11 #47）：显示一句时 / 选定选项时 */
  onLine?(speaker: string, name: string, text: string): void;
  /** 换到哪个节点（过场里的演员跟着换姿势） */
  onNode?(id: string): void;
  onChoice?(options: string[], picked: number): void;
}

export class DialogueModal implements Modal {
  el: HTMLElement;
  private nameEl: HTMLElement;
  private textEl: HTMLElement;
  private portraitEl: HTMLElement;
  private choicesEl: HTMLElement;
  private moreEl: HTMLElement;
  private view: DialogueView;
  private shown = 0;
  private full = '';
  private sel = 0;
  private waitingCheck = false;
  /** pause_before_s：这一句出来之前已经停了几秒；null = 不用停 */
  private pauseT: number | null = null;
  private shownChoices: DialogueChoice[] = [];
  static CPS = 40;

  constructor(private stack: ModalStack, private runner: DialogueRunner, private hooks: DialogueHooks) {
    this.portraitEl = h('div', { class: 'portrait' });
    this.nameEl = h('div', { class: 'name' });
    this.textEl = h('div', { class: 'text' });
    this.choicesEl = h('div', { class: 'choices' });
    this.moreEl = h('div', { class: 'more' }, '▼ E');
    this.el = h('div', { class: 'panel dlg' }, this.portraitEl, h('div', { class: 'body' }, this.nameEl, this.textEl, this.choicesEl), this.moreEl);
    this.view = runner.view();
    this.render();
  }

  /** 被直接关掉（跳段、closeAll）时也收起过场插图 */
  onClose(): void { setCg(null); }

  private render(): void {
    const v = this.view;
    if (v.kind === 'end') { setCg(null); this.stack.close(this); this.hooks.onEnd(); return; }
    if ('cg' in v.node) setCg(v.node.cg ?? null);
    const sp = v.node.speaker;
    const name = this.hooks.speakerName(sp);
    this.nameEl.textContent = name;
    this.portraitEl.classList.toggle('hidden', sp === 'narrator' || sp === 'system');
    const look = this.hooks.portrait(sp, (v.node as { portrait?: string | null }).portrait);
    applyPortrait(this.portraitEl, look);
    this.textEl.style.color = sp === 'system' ? '#9fd0ff' : sp === 'narrator' ? '#c8c2b4' : '';
    this.full = keyText(v.node.text);
    this.hooks.onLine?.(sp, name, v.node.text);
    this.hooks.onNode?.(v.node_id);
    this.shown = 0;
    this.sel = 0;
    this.choicesEl.innerHTML = '';
    this.pauseT = v.node.pause_before_s ? 0 : null;
    this.renderText();
  }

  private renderText(): void {
    this.textEl.textContent = this.full.slice(0, Math.floor(this.shown));
    const typing = this.shown < this.full.length;
    const v = this.view;
    this.moreEl.classList.toggle('hidden', typing || v.kind !== 'line');
    if (!typing && v.kind === 'choices' && !this.choicesEl.childElementCount) {
      this.shownChoices = v.choices;
      v.choices.forEach((c, i) => {
        const el = h('div', { class: 'choice' }, keyText(c.text));
        el.addEventListener('click', () => { this.sel = i; this.pick(); });
        el.addEventListener('mouseenter', () => { this.sel = i; this.renderSel(); });
        this.choicesEl.append(el);
      });
      this.renderSel();
    }
    if (!typing && v.kind === 'check' && !this.waitingCheck) {
      this.waitingCheck = true;
      this.hooks.onCheck(v.check, (r) => { this.waitingCheck = false; this.view = this.runner.resolveCheck(r); this.render(); });
    }
  }

  private renderSel(): void {
    [...this.choicesEl.children].forEach((c, i) => c.classList.toggle('sel', i === this.sel));
  }

  private pick(): void {
    if (this.view.kind !== 'choices') return;
    this.hooks.onChoice?.(this.shownChoices.map((c) => c.text), this.sel);
    this.view = this.runner.chooseChoice(this.shownChoices[this.sel]);
    this.render();
  }

  update(inp: InputMap, dt: number): void {
    if (this.waitingCheck) return;
    if (this.pauseT !== null) {
      this.pauseT += dt;
      if (!pauseOver(this.view.kind === 'end' ? 0 : this.view.node.pause_before_s, this.pauseT, inp.justDown('interact') || inp.justDown('cancel'))) return;
      this.pauseT = null;
      return;
    }
    if (this.shown < this.full.length) {
      this.shown = Math.min(this.full.length, this.shown + DialogueModal.CPS * dt);
      this.renderText();
      if (inp.justDown('interact') || inp.justDown('cancel')) { this.shown = this.full.length; this.renderText(); }
      return;
    }
    const v = this.view;
    if (v.kind === 'line' && inp.justDown('interact')) { this.view = this.runner.advance(); this.render(); }
    else if (v.kind === 'choices') {
      const n = this.shownChoices.length;
      if (inp.justDown('move_down')) { this.sel = (this.sel + 1) % n; this.renderSel(); }
      if (inp.justDown('move_up')) { this.sel = (this.sel + n - 1) % n; this.renderSel(); }
      if (inp.justDown('interact')) this.pick();
    }
  }
}

// ───────────────────────── d20 检定 ─────────────────────────
export interface CheckHooks {
  title: string;
  candidates: { id: string; name: string; preview: CheckPreview }[];
  defaultIndex: number;
  roll(speaker: string): CheckResult;
  /** 列表上方的说明（默认"选谁出面？"）；check_fenn 写明选中的人会走出躲藏点 */
  prompt?: string;
  /** 菜单底部的小字（没有就不占地方） */
  foot?: string;
  animTime: number;
  labelOf(bonusLabel: string): string;
  onDone(r: CheckResult): void;
}

/** 面板底边离画面底边至少留 4 个世界像素（画面高 180） */
export function checkFits(bottom: number, stageBottom: number, stageHeight: number): boolean { return bottom <= stageBottom - (stageHeight * 4) / 180; }

export class CheckModal implements Modal {
  el: HTMLElement;
  private rows: HTMLElement[] = [];
  private detail: HTMLElement;
  private die: HTMLElement;
  private res: HTMLElement;
  private sel: number;
  private phase: 'pick' | 'roll' | 'result' = 'pick';
  private t = 0;
  private result: CheckResult | null = null;

  constructor(private stack: ModalStack, private hk: CheckHooks) {
    this.sel = hk.defaultIndex;
    this.detail = h('div', { class: 'detail' });
    this.die = h('div', { class: 'die hidden' }, '20');
    this.res = h('div', { class: 'res hidden' });
    const list = h('div', {});
    hk.candidates.forEach((c, i) => {
      const r = h('div', { class: 'row' }, h('span', {}, c.name), h('span', {}, `${Math.round(c.preview.chance * 100)}%`));
      r.addEventListener('click', () => { this.sel = i; this.renderSel(); if (this.phase === 'pick') this.startRoll(); });
      r.addEventListener('mouseenter', () => { if (this.phase === 'pick') { this.sel = i; this.renderSel(); } });
      this.rows.push(r);
      list.append(r);
    });
    this.el = h('div', { class: 'panel chk' }, h('h3', {}, hk.title), h('div', { class: 'px' }, `${hk.prompt ?? '选谁出面？'}（↑↓ 选择，E 掷骰）`), list, this.detail, this.die, this.res, ...(hk.foot ? [h('div', { class: 'foot' }, hk.foot)] : []));
    this.renderSel();
  }

  private renderSel(): void {
    this.rows.forEach((r, i) => r.classList.toggle('sel', i === this.sel));
    const p = this.hk.candidates[this.sel].preview;
    const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
    const parts = [`d20 ${sign(p.mod)}（属性 ${p.stat_value}）`, ...p.bonuses.map((b) => `${sign(b.value)} ${this.hk.labelOf(b.label)}`)];
    const capped = p.bonuses.reduce((s, b) => s + b.value, 0) > p.bonus_total ? `（加值封顶 ${sign(p.bonus_total)}）` : '';
    this.detail.textContent = `${parts.join('  ')}${capped}\nDC ${p.dc}，需要掷出 ${p.need} 以上，成功率 ${Math.round(p.chance * 100)}%`;
    this.detail.style.whiteSpace = 'pre-wrap';
  }

  private startRoll(): void {
    this.el.querySelector('.foot')?.remove(); // 掷骰和结果要用这块地方
    this.phase = 'roll';
    this.t = 0;
    this.result = this.hk.roll(this.hk.candidates[this.sel].id);
    this.die.classList.remove('hidden');
    this.fit();
  }

  /** 骰子和结果两行都出来以后放不下（候选多、说明长）：骰子收小。掷骰一开始就定好，中途不再变 */
  private fit(): void {
    const box = this.el.parentElement?.getBoundingClientRect();
    if (!box) return;
    this.res.textContent = '　';
    this.res.classList.remove('hidden');
    this.el.classList.toggle('tight', !checkFits(this.el.getBoundingClientRect().bottom, box.bottom, box.height));
    this.res.classList.add('hidden');
  }

  private showResult(): void {
    const r = this.result!;
    this.phase = 'result';
    this.die.textContent = String(r.roll);
    const txt = r.result === 'crit' ? '天然 20！大成功' : r.result === 'success' ? '成功' : r.roll === 1 ? '天然 1……失败' : '失败';
    this.res.textContent = `${r.roll} ${r.mod + r.bonus_total >= 0 ? '+' : ''}${r.mod + r.bonus_total} = ${r.total}（DC ${r.dc}）  ${txt}　[E] 继续`;
    this.res.className = `res ${r.result === 'crit' ? 'crit' : r.result === 'success' ? 'ok' : 'bad'}`;
  }

  update(inp: InputMap, dt: number): void {
    if (this.phase === 'pick') {
      const n = this.rows.length;
      if (inp.justDown('move_down')) { this.sel = (this.sel + 1) % n; this.renderSel(); }
      if (inp.justDown('move_up')) { this.sel = (this.sel + n - 1) % n; this.renderSel(); }
      if (inp.justDown('interact')) this.startRoll();
    } else if (this.phase === 'roll') {
      this.t += dt;
      this.die.textContent = String(1 + Math.floor(Math.random() * 20));
      if (this.t >= this.hk.animTime || inp.justDown('interact')) this.showResult();
    } else if (inp.justDown('interact')) {
      this.stack.close(this);
      this.hk.onDone(this.result!);
    }
  }
}

// ───────────────────────── 通用列表菜单 ─────────────────────────
export interface MenuItem {
  label: string;
  right?: string;
  desc?: string;
  disabled?: boolean;
  picked?: boolean;
  /** 提示高亮（对质错两次后，正确的卡） */
  glow?: boolean;
  /** 说明栏里配的图（线索卡配图，GDD #59） */
  image?: string | null;
  /** 说明栏里配的界面图地址（贴纸图标这类不在 closeups/ 下的图） */
  imageUrl?: string;
  /** 小雾团表情帧（spr_mascot_mist 的第几格） */
  mascotFrame?: number;
  action?: () => void;
}

export interface MenuOpts {
  title: string;
  foot?: string;
  cls?: string;
  /** 返回 true 表示按键已处理 */
  onKey?(inp: InputMap, sel: number): boolean;
  cancelable?: boolean;
  onCancel?(): void;
}

export class ListMenu implements Modal {
  el: HTMLElement;
  private listEl: HTMLElement;
  private descEl: HTMLElement;
  private footEl: HTMLElement;
  sel = 0;
  private items: MenuItem[] = [];

  constructor(private stack: ModalStack, private getItems: () => MenuItem[], private opts: MenuOpts) {
    this.listEl = h('div', { class: 'list' });
    this.descEl = h('div', { class: 'desc' });
    this.footEl = h('div', { class: 'foot' }, opts.foot ?? '↑↓ 选择　E 确定　Esc 关闭');
    this.el = h('div', { class: `panel menu ${opts.cls ?? ''}` }, h('h2', {}, opts.title), this.listEl, this.descEl, this.footEl);
    this.refresh();
  }

  setTitle(s: string): void { this.el.querySelector('h2')!.textContent = s; }
  setFoot(s: string): void { this.footEl.textContent = s; }

  refresh(): void {
    this.items = this.getItems();
    this.sel = Math.min(this.sel, Math.max(0, this.items.length - 1));
    this.listEl.innerHTML = '';
    this.items.forEach((it, i) => {
      const cls = ['item', i === this.sel ? 'sel' : '', it.disabled ? 'disabled' : '', it.picked ? 'picked' : '', it.glow ? 'glow' : ''].join(' ');
      const el = h('div', { class: cls }, h('span', {}, it.label), it.right ? h('span', {}, it.right) : null);
      el.addEventListener('click', () => { this.sel = i; this.activate(); });
      el.addEventListener('mouseenter', () => { this.sel = i; this.renderSel(); });
      this.listEl.append(el);
    });
    this.renderSel();
  }

  private renderSel(): void {
    [...this.listEl.children].forEach((c, i) => c.classList.toggle('sel', i === this.sel));
    const it = this.items[this.sel];
    this.descEl.textContent = it?.desc ?? '';
    let img = closeupImg(it?.image, 'desc-img');
    if (!img && it?.imageUrl) img = h('img', { class: 'desc-img icon', src: it.imageUrl, alt: '' });
    if (!img && it?.mascotFrame !== undefined) { img = h('div', { class: 'desc-img mascot' }); img.style.backgroundImage = `url(${assetUrl('sprites/spr_mascot_mist.png')})`; img.style.backgroundPosition = `${(it.mascotFrame / 5) * 100}% 0`; }
    if (img) this.descEl.prepend(img);
    this.descEl.classList.toggle('with-img', !!img);
    this.descEl.classList.toggle('hidden', !this.items.some((i) => i.desc));
    (this.listEl.children[this.sel] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' });
  }

  private activate(): void {
    const it = this.items[this.sel];
    if (it && !it.disabled && it.action) { it.action(); if (this.stack.stack.includes(this)) this.refresh(); }
  }

  close(): void { this.stack.close(this); }

  update(inp: InputMap): void {
    if (this.opts.onKey?.(inp, this.sel)) return;
    const n = this.items.length;
    if (n && inp.justDown('move_down')) { this.sel = (this.sel + 1) % n; this.renderSel(); }
    if (n && inp.justDown('move_up')) { this.sel = (this.sel + n - 1) % n; this.renderSel(); }
    if (inp.justDown('interact')) this.activate();
    if (this.opts.cancelable !== false && (inp.justDown('cancel') || inp.justDown('pause'))) { this.close(); this.opts.onCancel?.(); }
  }
}
