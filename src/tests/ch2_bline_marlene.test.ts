// 第二章 B 线五金店玛琳：琼的父亲已给过变压器，玛琳的 _b 版对白不提、不给变压器（HANDOVER 0.25 待剧情第 1 条）
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { ch2NpcDialogue } from '../game/ch2/npc_dialogue';

type Node = { text?: string; give?: string[]; by_speaker?: Record<string, string> };
const dlg = (id: string) => DATA.dialogues[id] as unknown as { require_flags?: string[]; nodes: Record<string, Node> };
const nodes = (id: string) => Object.values(dlg(id).nodes);
const gives = (id: string) => nodes(id).flatMap((n) => n.give ?? []);
const texts = (id: string) => nodes(id).map((n) => n.text ?? '').join('\n');

const has = (...fs: string[]) => (f: string) => fs.includes(f);
const ctx = (flags: string[]) => ({
  hasFlag: has(...flags),
  getVar: () => 0,
  seen: () => false,
  canStart: (d: string) => !!DATA.dialogues[d] && (dlg(d).require_flags ?? []).every((f) => flags.includes(f)),
});

describe('B 线玛琳不再提、不再给变压器', () => {
  for (const id of ['dlg_ch2_hardware_marlene_b', 'dlg_ch2_hardware_return_fail_b']) {
    it(`${id}：存在、只在 B 线能播、不给也不提变压器`, () => {
      expect(DATA.dialogues[id]).toBeTruthy();
      expect(dlg(id).require_flags).toContain('flag_ch1_keep_secret');
      expect(gives(id)).not.toContain('item_transformer');
      expect(texts(id)).not.toMatch(/变压器/);
    });
  }

  it('B 线第一次见面挑 _b 版；A 线仍是原版（A 线只有玛琳给变压器）', () => {
    expect(ch2NpcDialogue('npc_marlene', ctx(['flag_ch2_start', 'flag_ch1_keep_secret']))).toBe('dlg_ch2_hardware_marlene_b');
    expect(ch2NpcDialogue('npc_marlene', ctx(['flag_ch2_start', 'flag_ch1_trust_adults']))).toBe('dlg_ch2_hardware_marlene');
    expect(gives('dlg_ch2_hardware_marlene')).toContain('item_transformer');
  });

  it('检定没过、拿着照片回店：B 线挑 return_fail_b，A 线仍是 return_fail', () => {
    const back = ['flag_ch2_start', 'flag_has_marlene_photo', 'flag_check_marlene_fail'];
    expect(ch2NpcDialogue('npc_marlene', ctx([...back, 'flag_ch1_keep_secret']))).toBe('dlg_ch2_hardware_return_fail_b');
    expect(ch2NpcDialogue('npc_marlene', ctx([...back, 'flag_ch1_trust_adults']))).toBe('dlg_ch2_hardware_return_fail');
    expect(gives('dlg_ch2_hardware_return_fail')).toContain('item_transformer');
  });

  it('检定通过、拿着照片回店：两条线都是 return_pass（本来就不给变压器）', () => {
    const back = ['flag_ch2_start', 'flag_has_marlene_photo', 'flag_check_marlene_pass'];
    expect(ch2NpcDialogue('npc_marlene', ctx([...back, 'flag_ch1_keep_secret']))).toBe('dlg_ch2_hardware_return_pass');
    expect(gives('dlg_ch2_hardware_return_pass')).not.toContain('item_transformer');
  });

  it('_b 版和原版设同样的 flag（入队、检定结果），后续流程不分叉', () => {
    const flags = (id: string) => nodes(id).flatMap((n) => (n as { set_flags?: string[] }).set_flags ?? []).sort();
    expect(flags('dlg_ch2_hardware_marlene_b')).toEqual(flags('dlg_ch2_hardware_marlene'));
    expect(flags('dlg_ch2_hardware_return_fail_b')).toEqual(flags('dlg_ch2_hardware_return_fail'));
  });
});
