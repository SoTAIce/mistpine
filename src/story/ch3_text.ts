// 第三章第一批：小互动和提示里的短句。能用剧情对白的地方一律读对白（dlgText），这里只放没有对白 ID 的界面提示。
import { DATA } from '../data';

/** 把一段对白压成一行字幕 / 面板提示（不暂停、不弹对白框）：说话人一样的连着写 */
export function dlgText(id: string): string {
  const d = DATA.dialogues[id];
  if (!d) return '';
  const out: string[] = [];
  let last = '';
  for (let k: string | null | undefined = d.start, n = 0; k && d.nodes[k] && n < 8; k = d.nodes[k].next, n++) {
    const v = d.nodes[k], name = v.speaker === 'narrator' || v.speaker === 'system' ? '' : DATA.characters[v.speaker]?.name ?? DATA.speakers[v.speaker]?.name ?? '';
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
  card_batch_end: '第三章　第一批到此为止\n\n门后是红灯走廊。后面的段落还在制作。',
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
  seat_pull: '她站起来了——走到她身边，按住互动键牵住！',
  hear: '看守：……什么动静？',
  clock_0: '窗口关了。里面会更难走，但还进得去。',
  plan_block: '三个地方还没跑完，先不急着走。',
  link_hint: '东西齐了。打开线索板（C），把哈维说的“停显”和丹尼尔的最后一卷连起来。',
  back_hint: '都问到了。回后屋，和大家把计划定下来。',
  trays_next: '胶卷拿到了。去水槽边的三个盘子那里冲出来。',
  roll_first: '先去柜子那边，看看哈维拆开的铁盒。',
  gate_closed: '东门已经关上了。只能往里走。',
} as const;
export const SYMBOL_NAMES = { key: '钥匙', lamp: '灯', hand: '手', tower: '塔', eye: '眼睛', bear: '熊' } as const;
export const SYMBOL_GLYPH = { key: '🗝', lamp: '💡', hand: '✋', tower: '🗼', eye: '👁', bear: '🐻' } as const;
