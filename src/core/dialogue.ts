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
  private skips?: number;
  /** skipNode：返回 true 的普通台词节点直接跳到 next（不执行它的 set_flags / give / effects）。NPC 闲聊变体用：说话的队友不在队伍里就跳过 */
  constructor(readonly id: string, private def: DialogueDef, private state: GameState, private skipNode?: (n: DialogueNode) => boolean) {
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
    const byVar = c.fail_by_var ? c.fail_by_var.cases[String(this.state.getVar(c.fail_by_var.var) ?? '')] : undefined;
    const target = result === 'crit' ? (c.crit ?? c.success) : result === 'success' ? c.success : (byVar ?? c.fail);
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
    if (!n.check && !n.choices?.length && (!this.state.hasAll(n.require_flags) || (!!n.skip_if_flag && this.state.hasFlag(n.skip_if_flag)) || this.skipNode?.(n))) {
      // 防环：跳过链最多走节点数那么多步
      if ((this.skips = (this.skips ?? 0) + 1) > Object.keys(this.def.nodes).length) { this.nodeId = null; return; }
      this.goto(n.next ?? null);
      return;
    }
    this.skips = 0;
    n.set_flags?.forEach((f) => this.state.setFlag(f));
    n.give?.forEach((g) => this.state.give(g));
    this.state.applyEffects(n.effects);
  }
}

export const PAUSE_NO_SKIP_S = 1;
/** pause_before_s 等完了没有：t = 已等秒数；前 1 s 按确认无效，之后按了就过；最多 4 s */
export function pauseOver(pause: number | undefined, t: number, pressed: boolean): boolean {
  const p = Math.min(4, Math.max(0, pause ?? 0));
  return t >= p || (pressed && t >= PAUSE_NO_SKIP_S);
}
