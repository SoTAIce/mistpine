// 队伍栏"头像圆标"方案：角标、电量弧、按住展开的时长
import { describe, expect, it } from 'vitest';
import { BATTERY_LOW, batteryDash, chipBadges, type HudMember } from '../ui/hud';

const m = (o: Partial<HudMember>): HudMember => ({ id: 'char_theo', name: '1 西奥', battery: 80, active: false, mode: '', layer: 'layer_real', grey: false, cooldown: 0, ...o });

describe('队伍圆标', () => {
  it('角标：暗面紫点、待命 Z（当前角色不显示）、躲藏、冷却秒数、其他 extra 用省略号', () => {
    expect(chipBadges(m({ layer: 'layer_dark' })).dark).toBe(true);
    expect(chipBadges(m({ waiting: true })).wait).toBe(true);
    expect(chipBadges(m({ waiting: true, active: true })).wait).toBe(false);
    expect(chipBadges(m({ hidden: true })).hide).toBe(true);
    expect(chipBadges(m({ cooldown: 12.2 })).cd).toBe('13');
    expect(chipBadges(m({ extra: '换电池…' })).extra).toBe(true);
  });
  it('电量 ≤ 15 算低电量（和展开列表 low 一致）', () => {
    expect(BATTERY_LOW).toBe(15);
    expect(chipBadges(m({ battery: 15 })).low).toBe(true);
    expect(chipBadges(m({ battery: 16 })).low).toBe(false);
  });
  it('电量弧：实线长度 = 周长 × 电量比例，越界夹到 0..100', () => {
    const c = 2 * Math.PI * 9;
    expect(batteryDash(50, 9)).toBe(`${(c / 2).toFixed(2)} ${c.toFixed(2)}`);
    expect(batteryDash(150, 9).split(' ')[0]).toBe(c.toFixed(2));
    expect(batteryDash(-5, 9).split(' ')[0]).toBe('0.00');
  });
});
