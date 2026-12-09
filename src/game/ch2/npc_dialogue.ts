// 第二章 NPC 按 flag 切换对白（关卡 README §6-9、ch2_levels §8；剧情 ch2_handover §5 挂接表）。纯逻辑。
// 地图里 NPC 的 dialogue 仍是第一章 ID；第二章状态下按下表从上往下找第一条 when 全部满足的规则，
// 规则里的候选对白按顺序挑第一个能开始的（对白自己的 require_flags 由运行器判定，"pick"）。

export interface NpcRule {
  /** 全部满足才用这条 */
  when: string[];
  /** 有任一 flag 就跳过这条 */
  unless?: string[];
  /** 变量 > 0 才用（var_ch2_wren_collapses 等） */
  var_pos?: string;
  /** 看过（seen_<dlg>）就跳过这条，下一次落到后面的规则 */
  once?: boolean;
  pick: string[];
}

export const CH2_NPC_DIALOGUE: Record<string, NpcRule[]> = {
  // 哈维·派克：第 3 段（照片）→ 第 8 段（底片、灯座、烧完后的柜子）
  npc_harvey_pike: [
    { when: ['flag_negative_burned'], var_pos: 'var_ch2_wren_collapses', once: true, pick: ['dlg_ch2_pike_collapse_variant'] },
    { when: ['flag_negative_burned'], pick: ['dlg_ch2_pike_cabinet'] },
    { when: ['flag_ch2_follower_seen'], pick: ['dlg_ch2_pike_negative'] },
    { when: ['flag_ch2_start'], pick: ['dlg_ch2_pike_photo'] },
  ],
  // 玛琳（五金店，入队前）：check_marlene 之后回店的两版，之前是第一次见面
  npc_marlene: [
    { when: ['flag_ch2_start'], unless: ['flag_marlene_joined'], pick: ['dlg_ch2_hardware_return_pass', 'dlg_ch2_hardware_return_fail'] },
    { when: ['flag_ch2_start'], unless: ['flag_marlene_joined'], pick: ['dlg_ch2_hardware_marlene'] },
  ],
  // 莉迪亚（松林边缘）：软版在前，硬版兜底
  npc_lydia_chen: [
    { when: ['flag_ch2_start'], unless: ['flag_ch2_lydia_ally'], pick: ['dlg_ch2_lydia_soft', 'dlg_ch2_lydia_hard'] },
  ],
};

export interface NpcCtx {
  hasFlag: (f: string) => boolean;
  getVar: (v: string) => number;
  seen: (dlg: string) => boolean;
  /** 对白存在且 require_flags 满足 */
  canStart: (dlg: string) => boolean;
}

/** 第二章该播的对白 ID；没有规则命中返回 null（用地图上的 dialogue） */
export function ch2NpcDialogue(npc: string, c: NpcCtx): string | null {
  for (const r of CH2_NPC_DIALOGUE[npc] ?? []) {
    if (!r.when.every(c.hasFlag) || (r.unless ?? []).some(c.hasFlag)) continue;
    if (r.var_pos && !(c.getVar(r.var_pos) > 0)) continue;
    const id = r.pick.find((d) => c.canStart(d) && !(r.once && c.seen(d)));
    if (id) return id;
  }
  return null;
}
