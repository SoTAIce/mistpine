import { describe, expect, it } from 'vitest';
import { canSwitchAcross, crossGoers, followsAcrossLayer, followTarget, onExitTile, spreadRank, strandedMembers, type PartyRuleMember } from '../game/party_rules';

const mk = (id: string, layer: PartyRuleMember['layer'], mode: PartyRuleMember['mode'], hidden = false, autoHidden = false): PartyRuleMember => ({ id, layer, mode, hidden, autoHidden });

describe('穿红光点：谁一起过', () => {
  it('当前角色 + 同层所有跟随者（不限距离）；待命、守门、别层的人留下', () => {
    const a = mk('theo', 'layer_dark', 'active');
    const ms = [a, mk('june', 'layer_dark', 'follow'), mk('felix', 'layer_dark', 'wait'), mk('ezra', 'layer_real', 'follow'), mk('wren', 'layer_dark', 'guard')];
    expect(crossGoers(ms, a).map((m) => m.id)).toEqual(['theo', 'june']);
  });
  it('跟随者被自动藏起来的也一起过；自己主动躲着的留下', () => {
    const a = mk('theo', 'layer_dark', 'active');
    const ms = [a, mk('june', 'layer_dark', 'follow', true, true), mk('felix', 'layer_dark', 'follow', true, false)];
    expect(crossGoers(ms, a).map((m) => m.id)).toEqual(['theo', 'june']);
  });
});

describe('跨层切换', () => {
  it('当前角色或目标任一方在可用红光点附近就能切换', () => {
    expect(canSwitchAcross(true, false)).toBe(true);
    expect(canSwitchAcross(false, true)).toBe(true);
    expect(canSwitchAcross(true, true)).toBe(true);
    expect(canSwitchAcross(false, false)).toBe(false);
  });
});

describe('被留在另一层的队员', () => {
  const a = mk('theo', 'layer_real', 'active');
  const ms = [a, mk('june', 'layer_real', 'follow'), mk('felix', 'layer_dark', 'wait', true)];
  it('地图上还有可用红光点：不动，由玩家自己去接或切过去走回来', () => {
    expect(strandedMembers(ms, a, true)).toEqual([]);
  });
  it('没有可用红光点（剧情关灯、红光熄灭）：收回当前角色这一层', () => {
    expect(strandedMembers(ms, a, false).map((m) => m.id)).toEqual(['felix']);
  });
});

describe('跟随者目标点 followTarget（云端测试 B：进图后队友挤成一格）', () => {
  it('轨迹不够长时返回 null（原地站着，不挤到领队脚下）', () => {
    expect(followTarget([{ x: 100, y: 50 }], { x: 100, y: 50 }, 20)).toBeNull();
    expect(followTarget([{ x: 100, y: 50 }, { x: 110, y: 50 }], { x: 110, y: 50 }, 20)).toBeNull();
  });
  it('轨迹够长时沿轨迹往回量', () => {
    const p = followTarget([{ x: 0, y: 0 }, { x: 30, y: 0 }], { x: 40, y: 0 }, 20);
    expect(p).toEqual({ x: 20, y: 0 });
  });
});

describe('进图散开序号 spreadRank', () => {
  it('当前角色是 4 号时，1 号不再和当前角色同取 0', () => {
    const ms = ['theo', 'june', 'felix', 'wren'];
    expect(ms.map((m) => spreadRank(ms, 'wren', m))).toEqual([1, 2, 3, 0]);
    expect(ms.map((m) => spreadRank(ms, 'theo', m))).toEqual([0, 1, 2, 3]);
  });
});

describe('跟随者不跨层瞬移 followsAcrossLayer', () => {
  it('只跟同一层的当前角色', () => {
    expect(followsAcrossLayer('layer_dark', 'layer_real')).toBe(false);
    expect(followsAcrossLayer('layer_real', 'layer_real')).toBe(true);
  });
});

describe('出口格判断 onExitTile（第 8 段雷恩散到暗房出口格上）', () => {
  it('落在出口矩形里为真，其他触发区不算', () => {
    const tr = [{ type: 'exit', left: 96, top: 112, w: 16, h: 16 }, { type: 'trigger', left: 0, top: 0, w: 16, h: 16 }];
    expect(onExitTile(tr, { x: 104, y: 120 })).toBe(true);
    expect(onExitTile(tr, { x: 8, y: 8 })).toBe(false);
    expect(onExitTile(tr, { x: 104, y: 104 })).toBe(false);
  });
});
