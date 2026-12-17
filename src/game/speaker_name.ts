// 对白框里的说话人名字（12-16 实机测试 P-12）。
// 以前只查全局 speakers 表：各对白文件的 speakers 后装的覆盖先装的，第一章尾声（ch1/ 最后装）把 char_wren 写成"穿黄雨衣的女孩"，
// 第二章所有对白里雷恩都显示成"穿黄雨衣的女孩"。现在先查这段对白所在文件自己的表；没有文件的单句（调查、确认回答、NPC 闲聊）
// 在第二章里可操作角色用角色表的名字。
import { DATA } from '../data';

export function speakerLabel(sp: string, dlgId?: string | null, inCh2 = false): string {
  if (sp === 'narrator' || sp === 'system') return '';
  const own = dlgId ? DATA.dialogue_speakers[dlgId]?.[sp]?.name : undefined;
  if (own) return own;
  if (inCh2 && DATA.characters[sp]?.name) return DATA.characters[sp].name;
  return DATA.speakers[sp]?.name ?? DATA.characters[sp]?.name ?? sp;
}
