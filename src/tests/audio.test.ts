// 音效系统的纯逻辑：响度分档、距离衰减、材质对照、事件 → 声音映射（audio.md）。
import { describe, expect, it } from 'vitest';
import { attenuation, baseDbForRadius, breathGain, dbToGain, heartbeat, monsterGain, panFor, pickVoicedMonsters, tierForRadius, worldGain, TIERS } from '../audio/mix';
import { buildSurfaceGrid, surfaceForTile, mapFloor, isNoisy } from '../audio/surfaces';
import { ambienceFor, cueForNoise, hideKind, humParams, lowTailFor, monsterCue, musicFor, typeVoicePitch } from '../audio/events';
import { SOUND_BANK } from '../audio/synth';
import { DATA } from '../data';

describe('响度分档（audio.md §2）', () => {
  it('声波半径归档', () => {
    expect(tierForRadius(16).tier).toBe(1);
    expect(tierForRadius(32).tier).toBe(2);
    expect(tierForRadius(48).tier).toBe(3);
    expect(tierForRadius(64).tier).toBe(3);
    expect(tierForRadius(80).tier).toBe(4);
    expect(tierForRadius(96).tier).toBe(4);
  });
  it('档越高越响、可闻距离越远', () => {
    for (let i = 1; i < TIERS.length; i++) {
      expect(TIERS[i].baseDb).toBeGreaterThan(TIERS[i - 1].baseDb);
      expect(TIERS[i].audible).toBeGreaterThan(TIERS[i - 1].audible);
    }
    expect(TIERS.map((t) => t.baseDb)).toEqual([-18, -12, -7, -3]);
    expect(TIERS.map((t) => t.audible)).toEqual([96, 160, 240, 320]);
  });
  it('同一档里半径大的响 2 dB', () => {
    expect(baseDbForRadius(64) - baseDbForRadius(48)).toBeCloseTo(2);
    expect(baseDbForRadius(96) - baseDbForRadius(80)).toBeCloseTo(2);
    expect(baseDbForRadius(64)).toBe(-7);
    // 跨档仍然单调
    expect(baseDbForRadius(48)).toBeGreaterThan(baseDbForRadius(32));
    expect(baseDbForRadius(80)).toBeGreaterThan(baseDbForRadius(64));
  });
  it('tuning 里所有声波半径都能归档', () => {
    const N = DATA.tuning.noise;
    for (const r of [N.walk.radius, N.run.radius, N.walk_noisy, N.run_noisy, N.door, N.hide, N.lure_pulse, N.pebble_target, N.radio_command]) expect(tierForRadius(r)).toBeTruthy();
  });
});

describe('距离衰减与声像（audio.md §1）', () => {
  it('圈内满音量，R_a 外剔除，中间平方曲线', () => {
    expect(attenuation(0, 32, 160)).toBe(1);
    expect(attenuation(32, 32, 160)).toBe(1);
    expect(attenuation(161, 32, 160)).toBe(0);
    expect(attenuation(96, 32, 160)).toBeCloseTo(0.25); // 走到一半：(1 − 0.5)² = 0.25
    expect(attenuation(160, 32, 160)).toBeCloseTo(0);
  });
  it('在声波圈里就是该档满音量', () => {
    expect(worldGain(64, 10)).toBeCloseTo(dbToGain(-7));
    expect(worldGain(16, 0)).toBeCloseTo(dbToGain(-18));
    expect(worldGain(16, 97)).toBe(0);
    expect(worldGain(96, 320)).toBe(0);
    expect(worldGain(96, 319)).toBeGreaterThan(0);
  });
  it('声像只做左右，最大 ±0.7', () => {
    expect(panFor(0)).toBe(0);
    expect(panFor(80)).toBeCloseTo(0.35);
    expect(panFor(1000)).toBeCloseTo(0.7);
    expect(panFor(-1000)).toBeCloseTo(-0.7);
  });
});

describe('叠影的声音（audio.md §3.1）', () => {
  it('低鸣 32 px 内满音量，按状态决定可闻距离', () => {
    expect(monsterGain('PATROL', 20)).toBe(1);
    expect(monsterGain('PATROL', 170)).toBe(0);
    expect(monsterGain('CHASE', 200)).toBeGreaterThan(0);
    expect(monsterGain('SCRIPTED_CHASE', 300)).toBeGreaterThan(0);
  });
  it('同时最多 2 只发声，取最近的', () => {
    const v = pickVoicedMonsters([{ id: 'a', d: 100, state: 'PATROL' }, { id: 'b', d: 50, state: 'PATROL' }, { id: 'c', d: 20, state: 'PATROL' }, { id: 'd', d: 200, state: 'PATROL' }]);
    expect(v.map((x) => x.id)).toEqual(['c', 'b']);
  });
  it('状态切换音效', () => {
    expect(monsterCue('PATROL', 'ALERT')).toBe('af_alert');
    expect(monsterCue('ALERT', 'STUNNED')).toBe('af_stun');
    expect(monsterCue('STUNNED', 'SCRIPTED_CHASE')).toBe('af_recover');
    expect(monsterCue('CHASE', 'RETREAT')).toBe('af_retreat');
    expect(monsterCue('CHASE', 'SEARCH')).toBe('af_search');
    expect(monsterCue('PATROL', 'PATROL')).toBeNull();
    expect(monsterCue('ALERT', 'CHASE')).toBeNull();
  });
  it('追逐时低鸣升高半个八度；巡逻停下倾听时摩擦声停', () => {
    expect(humParams('CHASE', false).pitch).toBeCloseTo(Math.SQRT2);
    expect(humParams('PATROL', true).scrape).toBe(0);
    expect(humParams('PATROL', false).scrape).toBeGreaterThan(0);
  });
  it('贴近层：64 px 内心跳，越近越快越响；24 px 内呼吸；躲着几乎听不见', () => {
    expect(heartbeat(65)).toBeNull();
    const far = heartbeat(60)!, near = heartbeat(10)!;
    expect(near.interval).toBeLessThan(far.interval);
    expect(near.gain).toBeGreaterThan(far.gain);
    expect(breathGain(25, false)).toBe(0);
    expect(breathGain(20, false)).toBeGreaterThan(0.5);
    expect(breathGain(20, true)).toBeLessThan(0.1);
  });
});

describe('地面材质对照表', () => {
  it('瓦片集 + 帧号 → 材质', () => {
    expect(surfaceForTile('tiles_common_ground', 0, 'map_main_street', true)).toBe('grass');
    expect(surfaceForTile('tiles_common_ground', 6, 'map_forest_edge', true)).toBe('dirt');
    expect(surfaceForTile('tiles_common_ground', 14, 'map_main_street', true)).toBe('asphalt');
    expect(surfaceForTile('tiles_common_ground', 12, 'map_school', false)).toBe('asphalt'); // 人行道
    expect(surfaceForTile('tiles_noise_floor', 0, 'map_school', false)).toBe('glass');
    expect(surfaceForTile('tiles_noise_floor', 3, 'map_forest_edge', true)).toBe('twigs');
    expect(surfaceForTile('tiles_noise_floor_dark', 1, 'map_school', false)).toBe('glass'); // _dark 图集同帧号
  });
  it('室内地板按地图：后屋、格雷家是木地板，学校、照相馆、五金店是瓷砖', () => {
    expect(surfaceForTile('tiles_common_interior', 0, 'map_backroom', false)).toBe('wood');
    expect(surfaceForTile('tiles_common_interior', 0, 'map_gray_house', false)).toBe('wood');
    expect(surfaceForTile('tiles_common_interior', 1, 'map_school', false)).toBe('tile');
    expect(surfaceForTile('tiles_common_interior', 0, 'map_photo_shop', false)).toBe('tile');
    expect(surfaceForTile('tiles_common_interior', 2, 'map_backroom', false)).toBe('rug');
    expect(mapFloor('map_unknown', true)).toBe('asphalt');
    expect(mapFloor('map_unknown', false)).toBe('wood');
  });
  it('从 Tiled JSON 建网格；noisy 图层只对暗面生效', () => {
    const raw = {
      width: 2, height: 1,
      tilesets: [{ firstgid: 1, name: 'tiles_common_ground' }, { firstgid: 20, name: 'tiles_noise_floor' }],
      layers: [
        { name: 'real_ground', type: 'tilelayer', data: [1, 15] },
        { name: 'dark_ground', type: 'tilelayer', data: [7, 15] },
        { name: 'noisy', type: 'tilelayer', data: [0, 22] },
      ],
    };
    const g = buildSurfaceGrid(raw, 'map_x', true);
    expect(g.at(8, 8, 'layer_real')).toBe('grass');
    expect(g.at(8, 8, 'layer_dark')).toBe('dirt');
    expect(g.at(24, 8, 'layer_real')).toBe('asphalt');
    expect(g.at(24, 8, 'layer_dark')).toBe('twigs');
    expect(g.at(-5, 8, 'layer_real')).toBe('asphalt'); // 地图外：默认
    expect(isNoisy('twigs')).toBe(true);
    expect(isNoisy('wood')).toBe(false);
  });
  it('第一章 8 张地图都能建网格，暗面学校长走廊是碎玻璃、暗面松林有枯枝', async () => {
    const maps = import.meta.glob('../data/maps/ch1/*.json', { eager: true }) as Record<string, { default: unknown }>;
    const counts: Record<string, Record<string, number>> = {};
    for (const [path, mod] of Object.entries(maps)) {
      const raw = (mod as { default?: unknown }).default ?? mod;
      const id = path.match(/(map_\w+)\.json/)![1];
      const outdoor = !!(raw as { properties?: { name: string; value: unknown }[] }).properties?.find((p) => p.name === 'outdoor')?.value;
      const g = buildSurfaceGrid(raw, id, outdoor);
      const c: Record<string, number> = {};
      for (let ty = 0; ty < g.h; ty++) for (let tx = 0; tx < g.w; tx++) { const s = g.at(tx * 16 + 8, ty * 16 + 8, 'layer_dark'); c[s] = (c[s] ?? 0) + 1; }
      counts[id] = c;
    }
    expect(Object.keys(counts).length).toBe(8);
    expect(counts.map_school.glass).toBeGreaterThan(0);
    expect(counts.map_forest_edge.twigs).toBeGreaterThan(0);
    expect(counts.map_backroom.wood).toBeGreaterThan(0);
    expect(counts.map_main_street.asphalt).toBeGreaterThan(0);
  });
});

describe('事件 → 声音（audio.md §3 的 source 列）', () => {
  it('按 source 标签查表', () => {
    expect(cueForNoise('step_char_theo', 16, false)).toBe('step');
    expect(cueForNoise('gate', 32, false)).toBe('gate_land');
    expect(cueForNoise('sling', 16, false)).toBe('sling_fire');
    expect(cueForNoise('pebble', 48, false)).toBe('pebble_ground');
    expect(cueForNoise('pebble', 48, false, { monsterHit: true })).toBe('pebble_monster');
    expect(cueForNoise('pebble', 80, false, { objId: 'noise_school_gym_bell', objType: 'noise_target' })).toBe('pebble_bell');
    expect(cueForNoise('pebble', 80, false, { objId: 'noise_school_dark_lockers', objType: 'noise_target' })).toBe('pebble_locker');
    expect(cueForNoise('can_kick', 80, false)).toBe('can_kick');
    expect(cueForNoise('radio_cmd', 64, false)).toBe('radio_cmd');
    expect(cueForNoise('flicker_char_theo', 96, true)).toBe('flashlight_flicker');
    expect(cueForNoise('gate_flicker', 96, true)).toBe('gate_flicker');
    expect(cueForNoise('lamp_school_dark_hall_faulty', 96, true, { objType: 'lamp_faulty' })).toBe('lamp_buzz');
  });
  it('由轮询负责的事件不在 emit 里重复播放', () => {
    for (const src of ['battery_swap', 'radio', 'hide', 'tune', 'repair']) expect(cueForNoise(src, 16, false)).toBeNull();
    expect(cueForNoise('door_school_front', 64, false, { objType: 'door' })).toBeNull();
    expect(cueForNoise('sw_hall', 64, false, { objType: 'switch' })).toBeNull();
  });
  it('躲藏点种类', () => {
    expect(hideKind('hide_school_locker_1')).toBe('locker');
    expect(hideKind('hide_gray_backyard_bush')).toBe('bush');
    expect(hideKind('hide_school_class_a')).toBe('wardrobe');
  });
  it('大声波才有低频尾音，长度 = 扩散时长', () => {
    expect(lowTailFor(64)).toBeNull();
    expect(lowTailFor(80)).toBeCloseTo(1.25);
    expect(lowTailFor(96)).toBeCloseTo(1.5);
  });
  it('映射到的音效都存在于合成库', () => {
    const ids = ['gate_land', 'sling_fire', 'pebble_ground', 'pebble_monster', 'pebble_bell', 'pebble_locker', 'pebble_can', 'can_kick', 'radio_cmd',
      'flashlight_flicker', 'gate_flicker', 'lamp_buzz', 'thud', 'low_tail', 'af_alert', 'af_stun', 'af_recover', 'af_retreat', 'af_search',
      'hide_locker', 'hide_bush', 'hide_wardrobe', 'door_wood', 'door_metal', 'switch_click', 'gate_to_dark', 'gate_to_real', 'caught', 'heartbeat', 'breath',
      'flashlight_on', 'flashlight_off', 'battery_swap', 'radio_open', 'radio_close', 'radio_crackle', 'radio_echo', 'radio_mute', 'radio_unmute',
      'ui_move', 'ui_confirm', 'ui_cancel', 'ui_disabled', 'ui_type', 'd20_roll', 'd20_success', 'd20_fail', 'shutter', 'camera_raise', 'burn_good', 'burn_bad', 'tune_sweep', 'repair_tick', 'checkpoint'];
    for (const id of ids) expect(SOUND_BANK[id], id).toBeTypeOf('function');
    for (const s of ['wood', 'tile', 'asphalt', 'dirt', 'grass', 'rug', 'glass', 'can', 'puddle', 'twigs']) { expect(SOUND_BANK[`step_${s}`]).toBeTypeOf('function'); expect(SOUND_BANK[`run_${s}`]).toBeTypeOf('function'); }
  });
});

describe('音乐与环境声选择', () => {
  it('层、夜晚、追逐、标题', () => {
    expect(musicFor({ hasWorld: false, title: true, layer: 'layer_real', night: false, chase: false })).toBe('title');
    expect(musicFor({ hasWorld: true, title: false, layer: 'layer_real', night: false, chase: false })).toBe('real');
    expect(musicFor({ hasWorld: true, title: false, layer: 'layer_real', night: true, chase: false })).toBe('real_night');
    expect(musicFor({ hasWorld: true, title: false, layer: 'layer_dark', night: false, chase: false })).toBe('dark');
    expect(musicFor({ hasWorld: true, title: false, layer: 'layer_dark', night: false, chase: true })).toBe('chase');
    expect(musicFor({ hasWorld: true, title: false, layer: 'layer_real', night: false, chase: true })).toBe('real'); // 追逐只在暗面
  });
  it('环境声按地图', () => {
    expect(ambienceFor('map_school', 'layer_real', false, false)).toBe('school');
    expect(ambienceFor('map_main_street', 'layer_real', true, false)).toBe('street');
    expect(ambienceFor('map_forest_edge', 'layer_real', true, true)).toBe('forest_night');
    expect(ambienceFor('map_backroom', 'layer_real', false, false)).toBe('room');
    expect(ambienceFor('map_school', 'layer_dark', false, false)).toBe('dark');
    expect(ambienceFor(null, 'layer_real', false, false)).toBe('none');
  });
  it('打字音：每个说话人固定音高', () => {
    expect(typeVoicePitch('char_theo')).toBe(typeVoicePitch('char_theo'));
    expect(typeVoicePitch('narrator')).toBe(520);
  });
});
