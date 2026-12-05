// 对白头像查找（对白框、单句旁白、对话记录共用）
import { DATA } from '../data';

/** 头像贴图名：节点写的 → characters.json → 对白文件 speakers；贴图不存在的跳过 */
export function portraitKey(sp: string, nodePortrait: string | null | undefined, exists: (k: string) => boolean): string | null {
  for (const k of [nodePortrait, DATA.characters[sp]?.portrait, DATA.speakers[sp]?.portrait]) if (k && exists(k)) return k;
  return null;
}
