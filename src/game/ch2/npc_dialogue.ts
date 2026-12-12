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
  /** 没有对白可播时的旁白（返回 `say:<文字>`，场景直接冒一句） */
  say?: string;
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
    // 拿到哈维的照片才回店（pass / fail 由对白的 require_flags 选）。
    // B 线（flag_ch1_keep_secret）琼的父亲已给过变压器：_b 版不提、也不给变压器，排在 A 版前面
    { when: ['flag_ch2_start', 'flag_has_marlene_photo'], unless: ['flag_marlene_joined'], pick: ['dlg_ch2_hardware_return_pass', 'dlg_ch2_hardware_return_fail_b', 'dlg_ch2_hardware_return_fail'] },
    { when: ['flag_ch2_start'], unless: ['flag_marlene_joined', 'flag_check_marlene_pass', 'flag_check_marlene_fail'], pick: ['dlg_ch2_hardware_marlene_b', 'dlg_ch2_hardware_marlene'] },
    // 检定过了、照片还没拿：不再播第一章对白（占位旁白，剧情可换成正式对白）
    { when: ['flag_ch2_start'], unless: ['flag_marlene_joined'], pick: [], say: '玛琳在柜台后面理货，没抬头。' },
  ],
  // 古斯（后屋）：约定之后拉椅子（剧情 §5 第 1 段）
  npc_gus_albright: [
    { when: ['flag_ch2_wren_terms'], unless: ['flag_ch2_chair_placed'], pick: ['dlg_ch2_gus_chair'] },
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
    if (r.say) return `say:${r.say}`;
  }
  return null;
}

/** 依次按几个 ID 查规则（地图 npc 属性、对象 ID），第一个命中的为准 */
export function ch2NpcDialogueAny(ids: string[], c: NpcCtx): string | null {
  for (const id of ids) { if (!id) continue; const r = ch2NpcDialogue(id, c); if (r) return r; }
  return null;
}
