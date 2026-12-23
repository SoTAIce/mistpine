// GDD #64：调查点分级与互动提示
import { describe, expect, it } from 'vitest';
import { DATA, validateData } from '../data';
import { parseTiledMap } from '../world/tiled';
import { glowAlpha, nextHintMode, readHintMode, showBang, showGlow, tierOf, inspectVerb, HINT_KEY } from '../game/inspect_hint';

const ctx = (o: Partial<{ done: boolean; isTarget: boolean; untilMet: boolean; whenActive: boolean }> = {}) => ({ done: false, isTarget: false, untilMet: false, whenActive: true, ...o });
const memStorage = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear() } as Storage;
};

describe('"!"显示规则', () => {
  it('引导：只有 K 有"!"，看过熄灭，是当前目标时仍亮', () => {
    expect(showBang('guide', 'key', ctx())).toBe(true);
    expect(showBang('guide', 'key', ctx({ done: true }))).toBe(false);
    expect(showBang('guide', 'key', ctx({ done: true, isTarget: true }))).toBe(true);
    for (const t of ['optional', 'play', 'secret'] as const) expect(showBang('guide', t, ctx())).toBe(false);
  });
  it('引导：bang_until 满足后熄灭；bang_when 的目标不在进行时不亮', () => {
    expect(showBang('guide', 'key', ctx({ untilMet: true }))).toBe(false);
    expect(showBang('guide', 'key', ctx({ whenActive: false }))).toBe(false);
  });
  it('全部：没调查过的都画、调查过就熄灭（当前目标除外）；极简：都不画', () => {
    for (const t of ['key', 'optional', 'play', 'secret'] as const) {
      expect(showBang('all', t, ctx({ done: false }))).toBe(true);
      expect(showBang('all', t, ctx({ done: true }))).toBe(false);
      expect(showBang('all', t, ctx({ done: true, isTarget: true }))).toBe(true);
      expect(showBang('minimal', t, ctx({ isTarget: true }))).toBe(false);
    }
  });
  it('光点只给引导档的 O、G；48 px 外为 0，最高 0.5', () => {
    expect(showGlow('guide', 'optional')).toBe(true);
    expect(showGlow('guide', 'play')).toBe(true);
    expect(showGlow('guide', 'key')).toBe(false);
    expect(showGlow('guide', 'secret')).toBe(false);
    expect(showGlow('all', 'optional')).toBe(false);
    expect(showGlow('minimal', 'optional')).toBe(false);
    expect(glowAlpha(48, 0)).toBe(0);
    for (let t = 0; t < 1; t += 0.1) expect(glowAlpha(0, t)).toBeLessThanOrEqual(0.5);
  });
  it('互动键文字按级别', () => {
    expect(inspectVerb('key')).toBe('调查');
    expect(inspectVerb('optional')).toBe('看看');
    expect(inspectVerb('play')).toBe('玩一会儿');
    expect(tierOf({})).toBe('key');
    expect(tierOf({ tier: 'bogus' })).toBe('key');
  });
});

describe('互动提示设置', () => {
  it('新玩家默认"引导"，有存档（mistpine_save_*）的老玩家默认"全部"，决定后写回', () => {
    const fresh = memStorage();
    expect(readHintMode(fresh)).toBe('guide');
    expect(fresh.getItem(HINT_KEY)).toBe('guide');
    const old = memStorage({ mistpine_save_auto: '{}' });
    expect(readHintMode(old)).toBe('all');
    expect(readHintMode(memStorage({ [HINT_KEY]: 'minimal', mistpine_save_1: 'x' }))).toBe('minimal');
    // 云端测试 A-1：加载画面先写了 mistpine_tip_seen，新玩家不能因此被当成老玩家
    expect(readHintMode(memStorage({ mistpine_tip_seen: '1' }))).toBe('guide');
    expect(readHintMode(memStorage({ mistpine_tip_seen: '1', mistpine_keybinds: '{}' }))).toBe('guide');
    expect(nextHintMode('guide')).toBe('all');
    expect(nextHintMode('minimal')).toBe('guide');
  });
});

describe('第一章分级数据', () => {
  const inspects = DATA.map_entries.filter((e) => e.folder.startsWith('ch1')).flatMap((e) => parseTiledMap(e.raw, e.id).objects.filter((o) => o.type === 'inspect' && !/^flag_ch[23]/.test(String(o.props.requires_flag ?? ''))));
  // 第二、三章在复用图里新增的调查点都带 requires_flag: flag_ch2_* / flag_ch3_*，不算第一章的 42 个
  it('42 个调查点都有 tier，数量和方案 §2.4 一致（K16 / O22 / G2 / H2；#26 警长文件夹是目标步骤对象，升为 K → K17 / O21）', () => {
    const n: Record<string, number> = {};
    for (const o of inspects) n[String(o.props.tier)] = (n[String(o.props.tier)] ?? 0) + 1;
    expect(inspects.length).toBe(42);
    expect(n).toEqual({ key: 17, optional: 21, play: 2, secret: 2 });
  });
  it('目标（含步骤）指向的调查点都是 K；分级、自言自语数据通过校验', () => {
    const tier = new Map(inspects.map((o) => [o.id, o.props.tier]));
    for (const [id, o] of Object.entries(DATA.objectives)) for (const ob of [o.target?.object, ...(o.steps ?? []).map((s) => s.object)]) {
      // 第二章 tier_if：该目标进行中时这个调查点按 K（电话亭平时是 P）
      if (ob && tier.has(ob)) expect(tierOf(inspects.find((x) => x.id === ob)!.props, [id]), `${id} → ${ob}`).toBe('key');
    }
    expect(validateData().filter((w) => /tier|关键级|自言自语|bang_/.test(w))).toEqual([]);
  });
});
