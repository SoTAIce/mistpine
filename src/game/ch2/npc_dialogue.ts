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

/** 第二章没有合适对白时的占位旁白（程序先写，剧情以后可换成正式对白；落到这里也会走 NPC 闲聊变体） */
export const CH2_IDLE_SAY: Record<string, string> = {
  npc_harvey_pike: '哈维用绒布慢慢擦着放大镜片，像没听见你们进来。',
  npc_gus_albright: '古斯推过来一碟薯条，什么也没问。',
  npc_lydia_chen: '莉迪亚把没点的烟在指间转来转去，没看你们。',
  npc_sheriff_caldwell: '警长的笔在文件上顿了一下，没抬头，只抬手示意别吵。',
  npc_ruth_gray: '露丝盯着墙上的寻人启事，纸杯里的咖啡早凉了。',
  npc_june_mother: '琼的妈妈把书按编号摆回书车，抬手朝你们比了个“嘘”。',
  npc_dr_fenn: '费恩博士把文件夹抱在胸前，轻声说了句“抱歉”。',
  npc_otis_miller: '奥蒂斯攥着口袋里的硬币，嘴里念念叨叨，不知在对谁说话。',
};

/** 莉迪亚播软版的条件（任一）：第一章出示过工作证照片 / 第二章拿到了工作证 */
export const LYDIA_SOFT_FLAGS = ['flag_lydia_badge_shown', 'flag_ch2_has_badge'];
export function lydiaOpening(hasFlag: (f: string) => boolean): 'dlg_ch2_lydia_soft' | 'dlg_ch2_lydia_hard' {
  return LYDIA_SOFT_FLAGS.some(hasFlag) ? 'dlg_ch2_lydia_soft' : 'dlg_ch2_lydia_hard';
}

export const CH2_NPC_DIALOGUE: Record<string, NpcRule[]> = {
  // 哈维·派克：第 3 段（照片）→ 第 8 段（底片、灯座、烧完后的柜子）
  npc_harvey_pike: [
    { when: ['flag_negative_burned'], var_pos: 'var_ch2_wren_collapses', once: true, pick: ['dlg_ch2_pike_collapse_variant'] },
    // 每段第一次照常播（会给道具），看过后给本段的占位旁白，不再回落到更早的段；新的一段解锁时先播新段
    { when: ['flag_negative_burned'], once: true, pick: ['dlg_ch2_pike_cabinet'] },
    { when: ['flag_negative_burned'], pick: [], say: CH2_IDLE_SAY.npc_harvey_pike },
    { when: ['flag_ch2_follower_seen'], once: true, pick: ['dlg_ch2_pike_negative'] },
    { when: ['flag_ch2_follower_seen'], pick: [], say: CH2_IDLE_SAY.npc_harvey_pike },
    { when: ['flag_ch2_start'], once: true, pick: ['dlg_ch2_pike_photo'] },
    { when: ['flag_ch2_start'], pick: [], say: CH2_IDLE_SAY.npc_harvey_pike },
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
  // 其余时候以前落回第一章的 dlg_ch1_gus（"镇上的人都在打听格雷家的孩子"），改成占位旁白
  npc_gus_albright: [
    { when: ['flag_ch2_wren_terms'], unless: ['flag_ch2_chair_placed'], pick: ['dlg_ch2_gus_chair'] },
    { when: ['flag_ch2_start'], pick: [], say: CH2_IDLE_SAY.npc_gus_albright },
  ],
  // 莉迪亚（松林边缘）：软版在前，硬版兜底；结盟后以前落回第一章 dlg_ch1_lydia（"回家去"，还会再给线索）
  npc_lydia_chen: [
    // 软版：第一章给她看过工作证照片，或第二章拿到了工作证（两处给 item_daniel_badge 的对白都同时设 flag_ch2_has_badge），任一即可（用户裁决 2026-12-12）
    ...LYDIA_SOFT_FLAGS.map((f) => ({ when: ['flag_ch2_start', f], unless: ['flag_ch2_lydia_ally'], pick: ['dlg_ch2_lydia_soft'] })),
    { when: ['flag_ch2_start'], unless: ['flag_ch2_lydia_ally'], pick: ['dlg_ch2_lydia_hard'] },
    { when: ['flag_ch2_start'], pick: [], say: CH2_IDLE_SAY.npc_lydia_chen },
  ],
  // 下面几位以前没有规则：第二章对白看过之后会整段重播（再给一次线索 / 道具、再设一次 flag）。
  // 第一次照常播地图上的对白（once），看过之后给占位旁白
  // 警长（警局，A 线）
  npc_sheriff_caldwell: [
    { when: ['flag_ch2_start'], once: true, pick: ['dlg_ch2_station_sheriff'] },
    { when: ['flag_ch2_start'], pick: [], say: CH2_IDLE_SAY.npc_sheriff_caldwell },
  ],
  // 露丝（警局，A 线；第二章格雷家里她不在）
  npc_ruth_gray: [
    { when: ['flag_ch2_start'], once: true, pick: ['dlg_ch2_station_ruth'] },
    { when: ['flag_ch2_start'], pick: [], say: CH2_IDLE_SAY.npc_ruth_gray },
  ],
  // 琼的妈妈（图书馆）
  npc_june_mother: [
    { when: ['flag_ch2_start'], once: true, pick: ['dlg_ch2_library_mother'] },
    { when: ['flag_ch2_start'], pick: [], say: CH2_IDLE_SAY.npc_june_mother },
  ],
  // 费恩（后屋，第 7 段；到场对白由导演播，之后再搭话不重播）
  npc_dr_fenn: [
    { when: ['flag_ch2_start'], once: true, pick: ['dlg_ch2_fenn_arrive'] },
    { when: ['flag_ch2_start'], pick: [], say: CH2_IDLE_SAY.npc_dr_fenn },
  ],
  // 奥蒂斯（学校）：第二章目前不去学校，保险起见也不落回第一章 dlg_ch1_otis
  npc_otis_miller: [
    { when: ['flag_ch2_start'], pick: [], say: CH2_IDLE_SAY.npc_otis_miller },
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
