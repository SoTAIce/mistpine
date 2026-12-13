// NPC 闲聊按当前操作角色换对白（数据 src/data/npc_variants.json）。纯逻辑，方便单测。
// 规则：主线优先。第二章规则表命中正式对白、或默认对白会推进剧情（设 flag / 给物品 / 检定）且没看过时，
// 一律照常播；只有落到"闲聊"时才按操作角色查 by_char。变体对白本身不许改任何状态（见 variantViolations）。
// 原对白是选项菜单时不整段替换：先播变体，播完接着播原菜单（NpcPick.then）。
import type { DialogueDef, DialogueNode } from '../types/data';

/**
 * 代码里挂了后续逻辑、但对白本身不一定改状态的 NPC 对白（导演 afterNpc / onDialogueEnd）。
 * 没看过之前和"会改状态"的对白一样算主线，不被变体替换。
 */
export const NPC_HOOKED_DIALOGUES: ReadonlySet<string> = new Set(['dlg_ch1_sheriff_check', 'dlg_ch1_ruth_camera', 'dlg_ch1_otis', 'dlg_ch1_argument']);

export interface NpcVariantEntry {
  by_char: Record<string, string>;
  /** 全部满足才用这条 */
  when?: string[];
  /** 有任一就跳过这条 */
  unless?: string[];
}
export type NpcVariantDef = NpcVariantEntry | NpcVariantEntry[];

/** 第一条 when/unless 命中的条目为准；该条没有这个角色就返回 null（不往下找） */
export function variantFor(def: NpcVariantDef | undefined, char: string, hasFlag: (f: string) => boolean): string | null {
  if (!def) return null;
  for (const e of Array.isArray(def) ? def : [def]) {
    if (!(e.when ?? []).every(hasFlag) || (e.unless ?? []).some(hasFlag)) continue;
    return e.by_char?.[char] ?? null;
  }
  return null;
}

/** 对白里会改状态的地方（set_flags / give / take / check / effects / 选项的 set_flags、give）；空数组 = 纯台词 */
export function dialogueEffects(def: DialogueDef | undefined): string[] {
  const out: string[] = [];
  if (!def) return out;
  for (const [nid, n] of Object.entries(def.nodes ?? {})) {
    const raw = n as DialogueNode & { take?: unknown[] };
    if (raw.set_flags?.length) out.push(`${nid}.set_flags`);
    if (raw.give?.length) out.push(`${nid}.give`);
    if (raw.take?.length) out.push(`${nid}.take`);
    if (raw.check) out.push(`${nid}.check`);
    if (raw.effects?.length) out.push(`${nid}.effects`);
    (raw.choices ?? []).forEach((c, i) => {
      const rc = c as typeof c & { take?: unknown[] };
      if (rc.set_flags?.length) out.push(`${nid}.choices[${i}].set_flags`);
      if (rc.give?.length) out.push(`${nid}.choices[${i}].give`);
      if (rc.take?.length) out.push(`${nid}.choices[${i}].take`);
    });
  }
  return out;
}

/** 变体对白的违规项（数据校验用）：不能改状态，next 只能指向本对白里的节点（不能跳到别的对白） */
export function variantViolations(def: DialogueDef | undefined): string[] {
  if (!def) return ['对白不存在'];
  const out = dialogueEffects(def).map((e) => `不能改状态：${e}`);
  for (const [nid, n] of Object.entries(def.nodes ?? {})) {
    if (n.next && !def.nodes[n.next]) out.push(`${nid}.next 指向本对白以外：${n.next}`);
    (n.choices ?? []).forEach((c, i) => { if (c.next && !def.nodes[c.next]) out.push(`${nid}.choices[${i}].next 指向本对白以外：${c.next}`); });
  }
  return out;
}

export interface NpcPickCtx {
  /** 查变体用的键：地图 npc 属性、对象 ID（第一个有条目的为准） */
  ids: string[];
  /** 第二章规则表的结果（ch2NpcDialogueAny）；null = 没命中 */
  rule: string | null;
  /** 地图 / 导演给的默认对白 */
  fallback: string;
  /** 当前操作角色 */
  char: string;
  variants: Record<string, NpcVariantDef>;
  hasFlag: (f: string) => boolean;
  seen: (dlg: string) => boolean;
  /** 对白存在且 require_flags 满足 */
  canStart: (dlg: string) => boolean;
  dialogue: (dlg: string) => DialogueDef | undefined;
  /** 代码里挂了后续逻辑的对白（导演 afterNpc / onDialogueEnd）：没看过时同样算主线 */
  hooked?: ReadonlySet<string>;
}

/** then：变体播完接着播的原对白（原对白是选项菜单时，菜单里有伏笔和往事，不整段替换） */
export type NpcPick = { kind: 'dialogue'; id: string; variant: boolean; then?: string } | { kind: 'say'; text: string };

/** 默认对白算"主线"：会改状态或被代码挂了后续，并且还没看过、能开始 */
export function isMainlineDefault(c: Pick<NpcPickCtx, 'seen' | 'canStart' | 'dialogue' | 'hooked'>, dlg: string): boolean {
  if (!dlg || !c.canStart(dlg) || c.seen(dlg)) return false;
  return !!c.hooked?.has(dlg) || dialogueEffects(c.dialogue(dlg)).length > 0;
}

/** 选项菜单式对白：有任一节点带 choices（古斯、哈维等"问问题"的默认对白） */
export function isMenuDialogue(def: DialogueDef | undefined): boolean {
  return !!def && Object.values(def.nodes ?? {}).some((n) => !!n.choices?.length);
}

export function pickNpcDialogue(c: NpcPickCtx): NpcPick {
  const say = c.rule?.startsWith('say:') ? c.rule.slice(4) : null;
  // 主线：规则表命中正式对白、且还没看过，照常播，不看角色。看过的和看过的默认对白一样算闲聊；
  // 带检定的看过也照播（检定没过可能要重试）
  const ruleDef = c.rule && say === null ? c.dialogue(c.rule) : undefined;
  const ruleCheck = !!ruleDef && Object.values(ruleDef.nodes ?? {}).some((n) => !!n.check);
  if (c.rule && say === null && (!c.seen(c.rule) || ruleCheck)) return { kind: 'dialogue', id: c.rule, variant: false };
  // 没有变体时原本要播的对白
  const base = say !== null ? null : (c.rule ?? c.fallback);
  const chatter = say !== null || c.rule !== null || !isMainlineDefault(c, c.fallback);
  if (chatter) {
    for (const k of c.ids) {
      if (!k || !c.variants[k]) continue;
      const v = variantFor(c.variants[k], c.char, c.hasFlag);
      if (v && c.canStart(v)) {
        const then = base && c.canStart(base) && isMenuDialogue(c.dialogue(base)) ? base : undefined;
        return then ? { kind: 'dialogue', id: v, variant: true, then } : { kind: 'dialogue', id: v, variant: true };
      }
      break; // 第一个有条目的键为准
    }
  }
  if (say !== null) return { kind: 'say', text: say };
  return { kind: 'dialogue', id: base!, variant: false };
}

/**
 * 变体对白里写了队友当说话人、但队友不在队伍里：跳过这一句（只跳普通台词，选项 / 检定节点不跳）。
 * npc：正在对话的 NPC 自己的 ID（地图 npc 属性、对象 ID）。玛琳入队前是 NPC、说话人却是 char_marlene，她的句子不跳。
 */
export function shouldSkipNode(n: DialogueNode, party: readonly string[], playable: (id: string) => boolean, npc: readonly string[] = []): boolean {
  return playable(n.speaker) && !party.includes(n.speaker) && !npc.includes(n.speaker) && !n.check && !(n.choices?.length);
}
