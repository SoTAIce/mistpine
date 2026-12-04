// D2 电话亭拨号、D8 来电（GDD §11 #64）的纯逻辑。数据 src/data/phone_numbers.json。
export interface PhoneEntry { radio: string; set_flags?: string[]; once?: boolean; egg?: string }
export interface PhoneBook { numbers: Record<string, PhoneEntry>; fallback: string[]; incoming: { requires_flag: string; radio: string } | null }

export function parsePhoneBook(raw: Record<string, unknown>): PhoneBook {
  const numbers: Record<string, PhoneEntry> = {};
  for (const [k, v] of Object.entries(raw)) if (/^\d+$/.test(k) && v && typeof v === 'object') numbers[k] = v as PhoneEntry;
  const fb = Array.isArray(raw._fallback) ? (raw._fallback as string[]) : [];
  const inc = raw._incoming && typeof raw._incoming === 'object' ? (raw._incoming as PhoneBook['incoming']) : null;
  return { numbers, fallback: fb, incoming: inc };
}

/** 号码输够几位就自动拨出：911 三位，其余七位 */
export function dialComplete(digits: string): boolean { return digits === '911' || digits.length >= 7; }
/** 号码显示：555-0142 */
export function fmtNumber(d: string): string { return d.length > 3 && d !== '911' ? `${d.slice(0, 3)}-${d.slice(3)}` : d; }

/**
 * 拨出去接到哪条录音。calls = 这个号码之前打过几次（vars.dial_<号码>）；fbIndex = 未知号码已经轮到第几条。
 * once 的号码第二次起当占线（fallback 里的 busy，没有就第一条）。
 */
export function resolveCall(book: PhoneBook, digits: string, calls: number, fbIndex: number): { radio: string | null; entry: PhoneEntry | null; fallback: boolean } {
  const e = book.numbers[digits];
  if (e && !(e.once && calls >= 1)) return { radio: e.radio, entry: e, fallback: false };
  if (e && e.once) return { radio: book.fallback.find((r) => r.includes('busy')) ?? book.fallback[0] ?? null, entry: null, fallback: false };
  if (!book.fallback.length) return { radio: null, entry: null, fallback: true };
  return { radio: book.fallback[fbIndex % book.fallback.length], entry: null, fallback: true };
}

/** 双音多频（DTMF）：每个键的两个频率 */
export const DTMF: Record<string, [number, number]> = {
  1: [697, 1209], 2: [697, 1336], 3: [697, 1477], 4: [770, 1209], 5: [770, 1336], 6: [770, 1477],
  7: [852, 1209], 8: [852, 1336], 9: [852, 1477], '*': [941, 1209], 0: [941, 1336], '#': [941, 1477],
};
