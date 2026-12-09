// 对白头像查找（对白框、单句旁白、对话记录共用）
import { DATA } from '../data';

/** 头像贴图名：节点写的 → characters.json → 对白文件 speakers；贴图不存在的跳过 */
export function portraitKey(sp: string, nodePortrait: string | null | undefined, exists: (k: string) => boolean): string | null {
  for (const k of [nodePortrait, DATA.characters[sp]?.portrait, DATA.speakers[sp]?.portrait]) if (k && exists(k)) return k;
  return null;
}

/** 新画风头像（每帧 ≥ 96 px，2026-12-05 起 128×128）平滑缩放；旧 48×48 像素头像用最近邻（GDD §11 #55） */
export const portraitSmooth = (frameW: number): boolean => frameW >= 96;
