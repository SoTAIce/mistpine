// NPC 闲聊按当前操作角色换对白（src/game/npc_variants.ts、src/data/npc_variants.json）
import { describe, expect, it } from 'vitest';
import { DATA, validateData } from '../data';
import { DialogueRunner } from '../core/dialogue';
import { GameState } from '../core/state';
import type { DialogueDef } from '../types/data';
import {
  NPC_HOOKED_DIALOGUES, dialogueEffects, pickNpcDialogue, shouldSkipNode, variantFor, variantViolations,
  type NpcPickCtx, type NpcVariantDef,
} from '../game/npc_variants';
import { ch2NpcDialogueAny } from '../game/ch2/npc_dialogue';

const line = (speaker: string, text: string, next: string | null = null) => ({ speaker, text, next });
const DLG: Record<string, DialogueDef> = {
  dlg_main: { start: 'a', nodes: { a: { ...line('npc_x', '主线'), set_flags: ['flag_met_x'] } } },
  dlg_idle: { start: 'a', nodes: { a: line('npc_x', '闲聊') } },
  dlg_var_theo: { start: 'a', nodes: { a: line('char_theo', '西奥版', 'b'), b: line('npc_x', '嗯。') } },
  dlg_var_june: { start: 'a', nodes: { a: line('char_june', '琼版') } },
  dlg_var_locked: { start: 'a', require_flags: ['flag_never'], nodes: { a: line('char_felix', '菲利克斯版') } },
  dlg_hooked: { start: 'a', nodes: { a: line('npc_x', '挂了后续') } },
};
const VARIANTS: Record<string, NpcVariantDef> = {
  npc_x: { by_char: { char_theo: 'dlg_var_theo', char_june: 'dlg_var_june', char_felix: 'dlg_var_locked' } },
};
const ctx = (o: Partial<NpcPickCtx> & { flags?: string[]; seenIds?: string[] } = {}): NpcPickCtx => {
  const flags = new Set(o.flags ?? []);
  const seen = new Set(o.seenIds ?? []);
  return {
    ids: ['npc_x'], rule: null, fallback: 'dlg_idle', char: 'char_theo', variants: VARIANTS,
    hasFlag: (f) => flags.has(f), seen: (d) => seen.has(d),
    canStart: (d) => !!DLG[d] && (DLG[d].require_flags ?? []).every((f) => flags.has(f)),
    dialogue: (d) => DLG[d], hooked: new Set(['dlg_hooked']),
    ...o,
  };
};

describe('NPC 变体：挑选', () => {
  it('主线优先：规则表命中正式对白，不看角色', () => {
    expect(pickNpcDialogue(ctx({ rule: 'dlg_main' }))).toEqual({ kind: 'dialogue', id: 'dlg_main', variant: false });
    expect(pickNpcDialogue(ctx({ rule: 'dlg_idle' }))).toEqual({ kind: 'dialogue', id: 'dlg_idle', variant: false });
  });
  it('主线优先：默认对白会改状态、没看过时不替换；看过之后换成变体', () => {
    expect(pickNpcDialogue(ctx({ fallback: 'dlg_main' }))).toEqual({ kind: 'dialogue', id: 'dlg_main', variant: false });
    expect(pickNpcDialogue(ctx({ fallback: 'dlg_main', seenIds: ['dlg_main'] }))).toEqual({ kind: 'dialogue', id: 'dlg_var_theo', variant: true });
  });
  it('被代码挂了后续的默认对白（hooked）没看过时同样不替换', () => {
    expect(pickNpcDialogue(ctx({ fallback: 'dlg_hooked' }))).toMatchObject({ id: 'dlg_hooked', variant: false });
    expect(pickNpcDialogue(ctx({ fallback: 'dlg_hooked', seenIds: ['dlg_hooked'] }))).toMatchObject({ id: 'dlg_var_theo', variant: true });
    for (const id of NPC_HOOKED_DIALOGUES) expect(DATA.dialogues[id], id).toBeTruthy();
  });
  it('闲聊时按当前角色挑', () => {
    expect(pickNpcDialogue(ctx({ char: 'char_theo' }))).toMatchObject({ id: 'dlg_var_theo', variant: true });
    expect(pickNpcDialogue(ctx({ char: 'char_june' }))).toMatchObject({ id: 'dlg_var_june', variant: true });
  });
  it('规则表给 say 旁白、默认对白不能开始时也算闲聊', () => {
    expect(pickNpcDialogue(ctx({ rule: 'say:理货', char: 'char_june' }))).toMatchObject({ id: 'dlg_var_june', variant: true });
    expect(pickNpcDialogue(ctx({ rule: 'say:理货', char: 'char_ezra' }))).toEqual({ kind: 'say', text: '理货' });
    expect(pickNpcDialogue(ctx({ fallback: 'dlg_nothing' }))).toMatchObject({ id: 'dlg_var_theo', variant: true });
  });
  it('角色没有变体、或变体不能开始：回落原对白', () => {
    expect(pickNpcDialogue(ctx({ char: 'char_ezra' }))).toEqual({ kind: 'dialogue', id: 'dlg_idle', variant: false });
    expect(pickNpcDialogue(ctx({ char: 'char_felix' }))).toEqual({ kind: 'dialogue', id: 'dlg_idle', variant: false });
    expect(pickNpcDialogue(ctx({ ids: ['npc_other'] }))).toEqual({ kind: 'dialogue', id: 'dlg_idle', variant: false });
  });
  it('键可以是对象 ID 或地图 npc 属性：第一个有条目的为准', () => {
    expect(pickNpcDialogue(ctx({ ids: ['char_marlene', 'npc_x'] }))).toMatchObject({ id: 'dlg_var_theo' });
    expect(pickNpcDialogue(ctx({ ids: ['', 'npc_x'] }))).toMatchObject({ id: 'dlg_var_theo' });
  });
  it('数组按 when / unless 分章节：第一条命中的为准，那条没有该角色就回落', () => {
    const v: NpcVariantDef = [
      { when: ['flag_ch2_start'], by_char: { char_june: 'dlg_ch2_june' } },
      { by_char: { char_june: 'dlg_ch1_june', char_theo: 'dlg_ch1_theo' } },
    ];
    const has = (fs: string[]) => (f: string) => fs.includes(f);
    expect(variantFor(v, 'char_june', has([]))).toBe('dlg_ch1_june');
    expect(variantFor(v, 'char_june', has(['flag_ch2_start']))).toBe('dlg_ch2_june');
    expect(variantFor(v, 'char_theo', has(['flag_ch2_start']))).toBeNull();
    expect(variantFor({ unless: ['flag_x'], by_char: { char_theo: 'a' } }, 'char_theo', has(['flag_x']))).toBeNull();
  });
  it('真实规则表：第二章玛琳理货旁白落到闲聊，正式对白照常', () => {
    const flags = new Set(['flag_ch2_start', 'flag_check_marlene_pass']);
    const c = { hasFlag: (f: string) => flags.has(f), getVar: () => 0, seen: () => false, canStart: (d: string) => !!DATA.dialogues[d] && DialogueRunner.canStart(DATA.dialogues[d], { hasAll: (fs?: string[]) => (fs ?? []).every((f) => flags.has(f)) } as unknown as GameState) };
    const rule = ch2NpcDialogueAny(['char_marlene', 'npc_marlene'], c);
    expect(rule?.startsWith('say:')).toBe(true);
    const pick = pickNpcDialogue(ctx({ ids: ['char_marlene', 'npc_marlene'], rule, variants: { npc_marlene: { by_char: { char_theo: 'dlg_var_theo' } } } }));
    expect(pick).toMatchObject({ id: 'dlg_var_theo', variant: true });
  });
});

describe('NPC 变体：说话人不在队伍里就跳过', () => {
  const playable = (id: string) => !!DATA.characters[id];
  const def: DialogueDef = {
    start: 'a',
    nodes: {
      a: line('char_theo', '我先说', 'b'),
      b: line('char_june', '琼插一句', 'c'),
      c: line('npc_x', 'NPC 回答', 'd'),
      d: line('char_june', '琼收尾'),
    },
  };
  it('shouldSkipNode：队友不在队伍才跳；NPC、旁白、在队的人不跳', () => {
    expect(shouldSkipNode(def.nodes.b, ['char_theo'], playable)).toBe(true);
    expect(shouldSkipNode(def.nodes.b, ['char_theo', 'char_june'], playable)).toBe(false);
    expect(shouldSkipNode(def.nodes.c, ['char_theo'], playable)).toBe(false);
    expect(shouldSkipNode(line('narrator', '……'), ['char_theo'], playable)).toBe(false);
    // 正在对话的 NPC 自己（玛琳入队前说话人是 char_marlene）不跳
    expect(shouldSkipNode(line('char_marlene', '嗯。'), ['char_theo'], playable)).toBe(true);
    expect(shouldSkipNode(line('char_marlene', '嗯。'), ['char_theo'], playable, ['char_marlene', 'npc_marlene'])).toBe(false);
  });
  it('DialogueRunner 带 skipNode：跳过的句子不显示，末尾也能跳完', () => {
    const st = new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });
    const r = new DialogueRunner('t', def, st, (n) => shouldSkipNode(n, ['char_theo'], playable));
    const seq: string[] = [];
    for (let v = r.view(); v.kind === 'line'; v = r.advance()) seq.push(v.node.text);
    expect(seq).toEqual(['我先说', 'NPC 回答']);
  });
  it('开头就被跳过也行；全部跳过时一开始就是 end', () => {
    const st = new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });
    const r = new DialogueRunner('t', { start: 'b', nodes: def.nodes }, st, (n) => shouldSkipNode(n, ['char_theo'], playable));
    expect(r.view()).toMatchObject({ kind: 'line', node_id: 'c' });
    const all = new DialogueRunner('t', { start: 'd', nodes: def.nodes }, st, (n) => shouldSkipNode(n, ['char_theo'], playable));
    expect(all.view().kind).toBe('end');
  });
  it('没传 skipNode 时行为不变', () => {
    const st = new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });
    expect(new DialogueRunner('t', def, st).advance()).toMatchObject({ kind: 'line', node_id: 'b' });
  });
});

describe('NPC 变体：不影响主线的约束', () => {
  it('dialogueEffects 认出 set_flags / give / take / check / effects / 选项', () => {
    expect(dialogueEffects(DLG.dlg_idle)).toEqual([]);
    expect(dialogueEffects(DLG.dlg_main)).toEqual(['a.set_flags']);
    const bad = {
      start: 'a', nodes: {
        a: { ...line('npc_x', 'x', 'b'), give: ['item_x'], take: ['item_y'], effects: [{ type: 'set_flag', flag: 'flag_x' }] },
        b: { ...line('npc_x', 'x'), check: { stat: 'stat_wits', dc: 10, success: 'a', fail: 'a' }, choices: [{ text: 'c', next: null, set_flags: ['flag_y'], give: ['clue_z'] }] },
      },
    } as unknown as DialogueDef;
    expect(dialogueEffects(bad)).toEqual(['a.give', 'a.take', 'a.effects', 'b.check', 'b.choices[0].set_flags', 'b.choices[0].give']);
  });
  it('variantViolations：next 不能跳出本对白', () => {
    expect(variantViolations(DLG.dlg_var_theo)).toEqual([]);
    expect(variantViolations({ start: 'a', nodes: { a: line('char_theo', 'x', 'dlg_main') } })[0]).toContain('本对白以外');
    expect(variantViolations(undefined)).toEqual(['对白不存在']);
  });
  it('validateData 抓违规：引用会改状态的对白、未知角色、地图上没有的 NPC、未注册 flag', () => {
    const mainId = Object.entries(DATA.dialogues).find(([, d]) => dialogueEffects(d).length)![0];
    const bad = {
      ...DATA,
      npc_variants: {
        npc_gus_albright: { by_char: { char_theo: mainId, char_nobody: mainId } },
        npc_nowhere: [{ when: ['flag_not_registered_x'], by_char: { char_june: 'dlg_not_exist' } }],
      },
    };
    const w = validateData(bad as unknown as typeof DATA).filter((x) => x.includes('NPC 变体'));
    expect(w.some((x) => x.startsWith('ERROR') && x.includes(mainId) && x.includes('不能改状态'))).toBe(true);
    expect(w.some((x) => x.includes('未知角色 char_nobody'))).toBe(true);
    expect(w.some((x) => x.includes('npc_nowhere') && x.includes('地图上没有'))).toBe(true);
    expect(w.some((x) => x.includes('dlg_not_exist') && x.includes('对白不存在'))).toBe(true);
    expect(validateData(bad as unknown as typeof DATA).some((x) => x.includes('flag_not_registered_x'))).toBe(true);
  });
  it('当前数据里的 npc_variants 没有违规', () => {
    expect(validateData().filter((w) => w.includes('NPC 变体'))).toEqual([]);
  });
});
