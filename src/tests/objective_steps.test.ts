import { describe, expect, it } from 'vitest';
import { activeObjective } from '../game/guide_runtime';

// 目标分步（GDD §11 #61）：分步可以换地图（step.map），文字和箭头跟着第一个没完成的步骤走
describe('objective steps', () => {
  const run = (obj: string, done: string[]) => activeObjective([obj], (k) => done.includes(k));

  it('obj_find_out：照相馆 → 标记文件夹 → 说服警长', () => {
    expect(run('obj_find_out', [])?.target).toEqual({ map: 'map_photo_shop', object: 'npc_harvey_pike' });
    expect(run('obj_find_out', ['flag_has_gray_spot_photos'])?.target).toEqual({ map: 'map_main_street', object: 'obj_sheriff_folder' });
    const last = run('obj_find_out', ['flag_has_gray_spot_photos', 'ev_marked_obj_sheriff_folder']);
    expect(last?.target).toEqual({ map: 'map_main_street', object: 'npc_sheriff_caldwell' });
    expect(last?.text).toContain('说服警长');
  });

  it('obj_develop：先出学校 → 照相馆 → 交胶卷后指向后屋', () => {
    expect(run('obj_develop', [])?.target).toEqual({ map: 'map_school', object: 'door_school_front' });
    expect(run('obj_develop', ['ev_left_school_after_dark'])?.target?.map).toBe('map_photo_shop');
    expect(run('obj_develop', ['ev_left_school_after_dark', 'ev_film_handed'])?.target).toEqual({ map: 'map_backroom', object: 'inspect_backroom_pool_table' });
  });

  it('没写 map 的分步沿用 target.map', () => {
    expect(run('obj_school_dark', ['ev_tut_sound', 'flag_saw_afterimage'])?.target).toEqual({ map: 'map_school', object: 'inspect_school_dark_blackboard' });
  });

  it('有分步的目标，提示条数和步骤数一致（提示按步骤给）', async () => {
    const { DATA } = await import('../data');
    for (const [id, o] of Object.entries(DATA.objectives)) {
      if (!o.steps) continue;
      expect(o.hints?.length, id).toBe(o.steps.length);
    }
  });
});
