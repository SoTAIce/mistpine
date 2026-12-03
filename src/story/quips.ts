// 小俏皮台词（GDD §11 #61）：连错线索、站着发呆时队友插一句。纯调味，不影响流程。
// 台词由剧情会话定稿。格式"名字：台词"，字幕直接显示。注意致敬边界（GDD §2），别写原著的人名、地名、台词。

/** 线索板连错时（"这几条好像连不上"）随机一句 */
export const WRONG_LINK_QUIPS: string[] = [
  '菲利克斯：我看它们唯一的共同点是都写在纸上。',
  '琼：逻辑上……不行。重来。',
  '西奥：以斯拉要是在，会说：“主持人裁定，这一步无效。”',
  '菲利克斯：用红线连起来，不代表它们真有关系，老兄。',
  '琼：这条线是你闭着眼睛拉的吗？',
  '菲利克斯：我妈的电视节目单都比这个有逻辑。',
  '琼：图钉都替你尴尬。',
  '西奥：……我把这条从清单上划掉。',
  '菲利克斯：大胆的推理。错的，但是很大胆。',
];

/** 站着不动一阵子时，当前不在操作的队友会说的话（按角色 id）。只在现实层、附近没有叠影时出现 */
export const IDLE_QUIPS: Record<string, string[]> = {
  char_theo: [
    '西奥：……我们在等什么？',
    '西奥：要是以斯拉在，他早就有主意了。',
    '西奥：清单上下一项是……别站着。',
  ],
  char_june: [
    '琼：站着不动也算一种调查方法吗？',
    '琼：我倒数十秒。到零你还不动，我就自己走了。',
    '琼：你的鞋带开了。骗你的。走吧。',
    '琼：我的对讲机电池都比你有干劲。',
  ],
  char_felix: [
    '菲利克斯：我们是在发呆，还是在思考？我分不清。',
    '菲利克斯：如果这是街机，屏幕上现在该闪“投币继续”了。',
    '菲利克斯：我饿了。这跟案子无关，我就是说一声。',
    '菲利克斯：再站下去，蜘蛛要在你肩膀上结网了。',
  ],
};

/** 连续 IDLE_AFTER 秒不动就说一句；两句之间至少隔 IDLE_GAP 秒 */
export const IDLE_AFTER = 25;
export const IDLE_GAP = 90;

export function pick<T>(arr: T[], rnd = Math.random): T { return arr[Math.floor(rnd() * arr.length) % arr.length]; }

/** 台词开头"名字："里的名字 */
export function quipSpeaker(line: string): string { return line.split('：')[0]; }

/**
 * 连错线索时挑一句：不让当前操作的角色吐槽自己。
 * 优先挑在场队友（others，显示名）的台词；没有就挑"不是 active 说的"；还不剩就退回全部台词。
 */
export function wrongLinkQuip(active: string, others: string[], rnd = Math.random, lines = WRONG_LINK_QUIPS): string {
  const present = lines.filter((l) => others.includes(quipSpeaker(l)) && quipSpeaker(l) !== active);
  const notSelf = lines.filter((l) => quipSpeaker(l) !== active);
  return pick(present.length ? present : notSelf.length ? notSelf : lines, rnd);
}
