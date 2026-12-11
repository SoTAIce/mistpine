// 云端全面测试 2026-12-11（会话 A）：第一章走查发现的问题的回归测试
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { GameState } from '../core/state';
import { Director } from '../story/director';
import type { GameScene } from '../scenes/GameScene';

const newState = () => new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });

/** 只够 Director.onMapLoaded 用的假场景 */
function fakeScene(st: GameState, mapId: string) {
  const s = {
    state: st, world: { id: mapId, setObj() {}, obj() { return undefined; }, spawn() { return null; } },
    extraLights: [] as unknown[], todOverride: null as string | null, cutscene: 0, monsters: [], members: [],
    hud: { toast() {} }, clearTransient() {}, radio() {},
  };
  return s;
}

describe('A-2 序章：存档 → 刷新 → 读档，暗房仍然只有红灯', () => {
  it('读档（不是换图）进序章暗房：时段 prologue、一盏红色额外光；读的是后面段落时清掉额外光', () => {
    const st = newState();
    st.d.roster = ['char_ezra'];
    const s = fakeScene(st, 'map_school');
    const d = new Director(s as unknown as GameScene);
    d.onMapLoaded('map_school', false);
    expect(s.todOverride).toBe('prologue');
    expect(s.extraLights).toHaveLength(1);
    expect((s.extraLights[0] as { red?: boolean }).red).toBe(true);

    // 同一个会话里接着读第 2 段的档：序章的红灯不能带到主街
    st.d.roster = ['char_theo', 'char_june', 'char_felix'];
    st.setFlag('flag_prologue_done'); st.setFlag('flag_backroom_open_done');
    st.setVar('ev_main_street_arrive', 1);
    const s2 = Object.assign(s, { world: { ...s.world, id: 'map_main_street' } });
    d.onMapLoaded('map_main_street', false);
    expect(s2.extraLights).toHaveLength(0);
    expect(s2.todOverride).toBe(null);
  });
});
