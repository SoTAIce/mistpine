// 小俏皮台词（GDD §11 #61）：连错线索、站着发呆时队友插一句。纯调味，不影响流程。

/** 线索板连错时（"这几条好像连不上"）随机一句 */
export const WRONG_LINK_QUIPS: string[] = [
  '菲利克斯：我看它们唯一的共同点是都写在纸上。',
  '琼：逻辑上……不行。重来。',
  '西奥：以斯拉要是在，会笑我们的。',
  '菲利克斯：用红线连起来不代表它们真有关系，伙计。',
  '琼：这条线是你闭着眼睛拉的吗？',
  '菲利克斯：我妈连电视节目单都比这个有逻辑。',
];

/** 站着不动一阵子时，当前不在操作的队友会说的话（按角色 id） */
export const IDLE_QUIPS: Record<string, string[]> = {
  char_theo: [
    '西奥：……我们在等什么？',
    '西奥：要是以斯拉在，他早就有主意了。',
  ],
  char_june: [
    '琼：站着不动也算一种调查方法吗？',
    '琼：我数到十。……九。',
    '琼：你的鞋带开了。骗你的。走吧。',
  ],
  char_felix: [
    '菲利克斯：我们是在发呆，还是在思考？我分不清。',
    '菲利克斯：如果这是电子游戏，现在该有人投币了。',
    '菲利克斯：我饿了。这跟案子无关，我就是说一声。',
  ],
};

/** 连续 IDLE_AFTER 秒不动就说一句；两句之间至少隔 IDLE_GAP 秒 */
export const IDLE_AFTER = 25;
export const IDLE_GAP = 90;

export function pick<T>(arr: T[], rnd = Math.random): T { return arr[Math.floor(rnd() * arr.length) % arr.length]; }
