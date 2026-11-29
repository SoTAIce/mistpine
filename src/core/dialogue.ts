// 对白运行器：读剧情格式（next / choices / check / set_flags / give / require_flags）。纯逻辑。
import type { DialogueCheck, DialogueChoice, DialogueDef, DialogueNode } from '../types/data';
import type { GameState } from './state';

export type DialogueView =
  | { kind: 'line'; node_id: string; node: DialogueNode }
  | { kind: 'choices'; node_id: string; node: DialogueNode; choices: DialogueChoice[] }
  | { kind: 'check'; node_id: string; node: DialogueNode; check: DialogueCheck }
  | { kind: 'end' };

export class DialogueRunner {
  private nodeId: string | null;
  constructor(readonly id: string, private def: DialogueDef, private state: GameState) {
    this.nodeId = def.start;
    this.enter();
  }

  static canStart(def: DialogueDef, state: GameState): boolean {
    return state.hasAll(def.require_flags);
  }

  view(): DialogueView {
    if (!this.nodeId) return { kind: 'end' };
    const node = this.def.nodes[this.nodeId];
    if (!node) return { kind: 'end' };
    if (node.check) return { kind: 'check', node_id: this.nodeId, node, check: node.check };
    if (node.choices && node.choices.length) {
      return { kind: 'choices', node_id: this.nodeId, node, choices: node.choices.filter((c) => this.state.hasAll(c.require_flags)) };
    }
    return { kind: 'line', node_id: this.nodeId, node };
  }

  /** 推进普通台词。 */
  advance(): DialogueView {
    const v = this.view();
    if (v.kind !== 'line') return v;
    this.goto(v.node.next ?? null);
    return this.view();
  }

  /** 选择可见选项列表中的第 index 项。 */
  choose(index: number): DialogueView {
    const v = this.view();
    if (v.kind !== 'choices') return v;
    return this.chooseChoice(v.choices[index]);
  }

  /** 直接传选项对象（界面上显示的那份列表），避免显示后 flag 变化导致序号错位 */
  chooseChoice(c: DialogueChoice | undefined): DialogueView {
    const v = this.view();
    if (v.kind !== 'choices' || !c || !v.node.choices?.includes(c)) return v;
    c.set_flags?.forEach((f) => this.state.setFlag(f));
    c.give?.forEach((g) => this.state.give(g));
    this.goto(c.next);
    return this.view();
  }

  /** 由 d20 UI 回填检定结果。 */
  resolveCheck(result: 'success' | 'fail' | 'crit'): DialogueView {
    const v = this.view();
    if (v.kind !== 'check') return v;
    const c = v.check;
    const target = result === 'crit' ? (c.crit ?? c.success) : result === 'success' ? c.success : c.fail;
    this.goto(target);
    return this.view();
  }

  private goto(id: string | null): void {
    this.nodeId = id;
    this.enter();
  }

  /** 进入节点时执行 set_flags / give / effects（chapter1 §6："显示这个节点时设置"）。 */
  private enter(): void {
    if (!this.nodeId) return;
    const n = this.def.nodes[this.nodeId];
    if (!n) { console.warn(`[dialogue] ${this.id} 缺少节点 ${this.nodeId}`); this.nodeId = null; return; }
    n.set_flags?.forEach((f) => this.state.setFlag(f));
    n.give?.forEach((g) => this.state.give(g));
    this.state.applyEffects(n.effects);
  }
}
