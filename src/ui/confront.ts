// 【出示】面板（ch3_mechanics §4.1）：上面是费恩的论点，中间是线索卡列表，最后一项"再听他说一句"。
// 列表就是线索板的 ListMenu；选中一张先问"出示：《卡名》？"。没有计时，打开时游戏暂停。
import type { InputMap } from '../core/input';
import { h } from './dom';
import { ListMenu, type MenuItem, type Modal, type ModalStack } from './modals';
import { ConfrontRun, missingAccept, type ConfrontDef } from '../game/ch3/confront';
import { CH3_TEXT as X } from '../story/ch3_text';

export interface ConfrontCard { id: string; title: string; type: string; summary: string; detail: string; image?: string | null }
export interface ConfrontHost {
  modals: ModalStack;
  /** 触屏：说明文字不写键盘按键 */
  touch?: boolean;
  /** 播一段对白，播完再往下（面板留在下面） */
  play(id: string): Promise<unknown>;
  /** 现有的线索卡和推论卡（不含道具） */
  cards(): ConfrontCard[];
  /** 论点压成一行字，放在面板标题 */
  line(id: string): string;
  ensureClue(id: string): void;
  toast(text: string): void;
  setVar(id: string, v: number): void;
  /** on_ok 里的效果；第三批的 confront_result 也从这里出去（带失误数） */
  effects(list: { type: string; [k: string]: unknown }[], misses: number): void;
}

/** 出示前的确认：两个大按钮，单指可点 */
class ShowConfirm implements Modal {
  el: HTMLElement;
  private sel = 0;
  private btns: HTMLElement[];
  constructor(private stack: ModalStack, title: string, private done: (yes: boolean) => void) {
    this.btns = [X.confront_show, X.confront_other].map((t, i) => {
      const b = h('div', { class: 'c3-btn c3-ok' }, t);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.pick(i === 0); });
      return b;
    });
    this.el = h('div', { class: 'closeup c3 c3-confirm' }, h('div', { class: 'c3-col' }, h('div', { class: 'c3-line' }, `出示：《${title}》？`), h('div', { class: 'c3-row' }, ...this.btns)));
    this.render();
  }
  private pick(yes: boolean): void { this.stack.close(this); this.done(yes); }
  private render(): void { this.btns.forEach((b, i) => b.classList.toggle('sel', i === this.sel)); }
  update(inp: InputMap): void {
    if (inp.justDown('move_left') || inp.justDown('move_right') || inp.justDown('move_up') || inp.justDown('move_down')) { this.sel = 1 - this.sel; this.render(); }
    if (inp.justDown('interact')) this.pick(this.sel === 0);
    else if (inp.justDown('cancel') || inp.justDown('pause')) this.pick(false);
  }
}

/** 开一场对质，直到出示对了为止。返回失误数（示范恒为 0） */
export async function runConfront(host: ConfrontHost, def: ConfrontDef): Promise<number> {
  const run = new ConfrontRun(def);
  const need = missingAccept(def, host.cards().map((c) => c.id));
  if (need) { host.ensureClue(need); host.toast(X.confront_new_card); }
  if (def.intro) await host.play(def.intro);
  await host.play(def.fenn_line);
  const line = host.line(def.fenn_line);
  await new Promise<void>((resolve) => {
    let busy = false;
    const show = async (c: ConfrontCard) => {
      busy = true;
      const r = run.show(c.id);
      if (r.ok) { menu.close(); resolve(); return; }
      if (def.counts_misses && def.miss_var) host.setVar(def.miss_var, run.misses);
      await host.play(r.dialogue);
      if (r.hint) await host.play(r.hint);
      if (run.hinted) { const i = host.cards().findIndex((k) => run.glow(k.id)); if (i >= 0) menu.sel = i; }
      busy = false;
      menu.refresh();
    };
    const menu: ListMenu = new ListMenu(host.modals, () => [
      ...host.cards().map((c): MenuItem => ({
        label: c.title, right: c.type, image: c.image, glow: run.glow(c.id), desc: [c.summary, c.detail].filter(Boolean).join('\n'),
        action: () => { if (!busy) host.modals.push(new ShowConfirm(host.modals, c.title, (yes) => { if (yes) void show(c); })); },
      })),
      { label: X.confront_again, desc: '回到他刚才那句话，不算出示。', action: () => { if (busy) return; busy = true; void host.play(def.fenn_line).then(() => { busy = false; }); } },
    ], { title: line, cls: 'clueboard confront', foot: host.touch ? X.confront_foot_touch : X.confront_foot, cancelable: false });
    host.modals.push(menu);
  });
  await host.play(def.ok);
  host.effects(def.on_ok ?? [], run.misses);
  return run.misses;
}
