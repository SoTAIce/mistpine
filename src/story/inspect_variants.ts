// 调查变体（GDD §11 #63 第 2 条）：同一个调查点按"第几次调查"换文字、按"当前操作角色"给专属吐槽。
// 数据在 src/data/inspect_variants.json，内容归剧情，选文字的规则归程序。

export interface InspectVariant {
  /** 角色 ID → 文字。只在第 1 次调查之后生效 */
  by_char?: Record<string, string>;
  /** [第 2 次的文字, 第 3 次的文字, ……]；最后一条用于之后的每一次 */
  repeat?: string[];
}

/** 调查次数存在存档的 vars 里（随存档保存） */
export const inspectCountVar = (id: string): string => `insp_${id}`;

/**
 * 选这次调查显示的文字。prev = 这次之前已经调查过几次（第 1 次调查时为 0）。
 * 优先级：by_char（prev ≥ 1）> repeat（prev ≥ 1）> 原文。
 */
export function pickInspectText(base: string | undefined, v: InspectVariant | undefined, prev: number, char: string): string | undefined {
  if (!v || prev < 1) return base;
  const own = v.by_char?.[char];
  if (own) return own;
  const r = v.repeat;
  if (r?.length) return r[Math.min(prev - 1, r.length - 1)];
  return base;
}

/** 这次显示的是不是 by_char 的专属台词（是的话对白框用该角色当说话人，显示名字和头像） */
export function inspectVariantSpeaker(v: InspectVariant | undefined, prev: number, char: string): string | null {
  return v && prev >= 1 && v.by_char?.[char] ? char : null;
}
