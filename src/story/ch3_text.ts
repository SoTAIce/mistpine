// 第三章第一批：小互动和提示里的短句。能用剧情对白的地方一律读对白（dlgText），这里只放没有对白 ID 的界面提示。
import { DATA } from '../data';
import { speakerLabel } from '../game/speaker_name';

/** 把一段对白压成一行字幕 / 面板提示（不暂停、不弹对白框）：说话人一样的连着写 */
export function dlgText(id: string): string {
  const d = DATA.dialogues[id];
  if (!d) return '';
  const out: string[] = [];
  let last = '';
  for (let k: string | null | undefined = d.start, n = 0; k && d.nodes[k] && n < 8; k = d.nodes[k].next, n++) {
    const v = d.nodes[k], name = speakerLabel(v.speaker, id, true);
    out.push(`${name && v.speaker !== last ? `${name}：` : ''}${v.text}`);
    last = v.speaker;
  }
  return out.join(' ');
}

export const CH3_TEXT = {
  card_title: '雾 松 镇\n\n第三章　点名',
  card_tuesday: '周二，早上六点半',
  card_wednesday: '周三，傍晚',
  card_north: '周三，晚上八点五十',
  card_detour: '车子拐进林子里的土路。\n\n到东门的时候，已经迟了。',
  breath_hold: '按住：屏住呼吸',
  breath_pre: '薄膜起了涟漪……按住，别出声。',
  breath_hush: '……',
  breath_call: '“……以斯拉……以斯拉……”',
  breath_auto: '他撑过去了。',
  symbols_title: '给来的人留三个符号',
  symbols_redo: '不对。他用袖子擦掉，重画。',
  darkroom: ['先放进显影盘，等图像出来。', '图像在慢慢浮出来……', '够清楚了。取出来，浸进停显盘。', '停显……图像不再变了。', '停显之后，放着不管：边缘慢慢泛黄。', '再放进定影盘。', '定影……', '这一张再放多久都不会变了。', '好了。'],
  breath_answered: '他答了一声。薄膜收紧了一圈。再来。',
  darkroom_wrong: ['先放显影盘。', '该停显了。', '该定影了。'],
  darkroom_wait: '再等等，还没出来。',
  darkroom_give: '交给哈维',
  lock_foot: '账本第一页：82.10.20',
  seat_cue: '录音机：滋——“……雷恩。请回到座位。”',
  seat_pull_walk: '她自己走起来了——走到她身边，按住互动键牵住！',
  seat_pull: '她站起来了——走到她身边，按住互动键牵住！',
  seat_cue_pa: '广播：滋——“……雷恩。请回到座位。”',
  seat_wren_locked: '雷恩正被拉着走，得有人牵住她。',
  seat_theo_only: '现在只有西奥够得着她。',
  lamp_title: '过红灯：另一面最多 4 个人，留一个守灯',
  lamp_go: '没勾上的人留在这边，躲好。等你们从下一盏灯出来，他会自己跟上。',
  lamp_must: '灯要她来点，她必须去。',
  lamp_theo_once: '他只能去一次。他去的话，菲利克斯留下守灯。',
  lamp_theo_felix: '他要去的话，得菲利克斯留下守灯。先换个人走前面。',
  lamp_switch: '换个人走在前面，再过灯。',
  lamp_need_wren: '雷恩不在这边。先找到她。',
  lamp_off: '红灯灭着。让雷恩用【干扰】点亮它。',
  lamp_off_wren: '（用【干扰】点亮它。头痛 +35）',
  lamp_spent: '灯丝烧断了，过不去了。',
  key_door_back: '门锁死了，回不去。只能往里走。',
  tune_first: '琼：这部电话没有接线。我先找找频率。',
  tune_done: '琼：听到底噪了。雷恩，轻轻推它一下。',
  phone_emp: '线路里有声音了。让雷恩对着电话用【干扰】。',
  deck_tune: '带子装上了。让琼站在开盘机旁边【调频】。',
  phone_left: '办法有了。桌上那部红色电话还没接通——以斯拉在另一头。',
  confront_show: '出示',
  confront_other: '换一张',
  confront_again: '【再听他说一句】',
  confront_foot: '↑↓ 选择　E 出示　不赶时间，拿错了可以换',
  confront_foot_touch: '点一张卡出示　不赶时间，拿错了可以换',
  split_foot: '↑↓ 选择　E 勾选 / 出发　Esc 先不过去',
  split_foot_touch: '点名字换人　点“出发”过灯　点“返回”先不过去',
  confront_new_card: '线索板上多了一张卡。',
  pool_wait: '先听他把话说完。',
  hear: '看守：……什么动静？',
  clock_0: '窗口关了。里面会更难走，但还进得去。',
  plan_block: '三个地方还没跑完，先不急着走。',
  gate_late: '窗口关了：躲开看守，到水泵房去',
  watch_grace: '先站稳：看守几秒内看不见你。走远了就不算。',
  watch_hold: '看守停在你存档时的地方。你一动，他们就动。',
  save_seen: '看守正看着这边，躲开了再存',
  archive_link: '都查到了：打开线索板，把线连起来',
  link_hint: '东西齐了。打开线索板（C），把哈维说的“停显”和丹尼尔的最后一卷连起来。',
  back_hint: '都问到了。回后屋，和大家把计划定下来。',
  trays_next: '胶卷拿到了。去水槽边的三个盘子那里冲出来。',
  roll_first: '先去柜子那边，看看哈维拆开的铁盒。',
  gate_closed: '东门已经关上了。只能往里走。',
  // ── 第三批 ──
  theo_busy: '西奥在和费恩说话。',
  pool_lamp_on: '红灯还亮着。叠影进不来，可以在这儿歇一下。',
  gate_dead: '红光已经灭了。',
  call_quiet: '广播在叫人，别应声',
  call_warn: '要叫了——先别说话、别碰东西',
  call_window: '它在叫！别应声',
  valve_echo: '按 <b>R</b> 调频，听听阀门在哪',
  valve_hook: '按 <b>R</b> 用弹弓，打下那只铁钩',
  valve_motor: '按 <b>R</b> 干扰，让电机停下来',
  // 触屏：能力键上写的就是这几个字
  valve_echo_touch: '点 <b>调频</b>，听听阀门在哪',
  valve_hook_touch: '点 <b>弹弓</b>，打下那只铁钩',
  valve_motor_touch: '点 <b>干扰</b>，让电机停下来',
  valve_jobs: { echo: '听', hook: '打钩', wheel: '转阀', motor: '停电机' },
  valve_pebbles: '菲利克斯从口袋底摸出几颗石子。',
} as const;
export const SYMBOL_NAMES = { key: '钥匙', lamp: '灯', hand: '手', tower: '塔', eye: '眼睛', bear: '熊' } as const;
export const SYMBOL_GLYPH = { key: '🗝', lamp: '💡', hand: '✋', tower: '🗼', eye: '👁', bear: '🐻' } as const;
