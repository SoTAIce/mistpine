import { describe, expect, it } from 'vitest';
import { parseTiledMap } from '../world/tiled';
import { footBox, parseManifest, DEFAULT_FOOT } from '../assets/manifest';
import { PX, bgKeys, isV3Texture, texScale, oldArtForced } from '../core/units';
import { DATA } from '../data';

// GDD §11 #53 #54：480×270、网格 24。旧地图（16 像素格）加载时物件坐标 ×1.5。
const legacy = {
  width: 4, height: 3, tilewidth: 16, tileheight: 16,
  properties: [{ name: 'id', value: 'map_t' }],
  tilesets: [{ firstgid: 1, name: 'ts' }],
  layers: [
    { name: 'real_collision', type: 'tilelayer', data: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1] },
    { name: 'objects', type: 'objectgroup', objects: [
      { id: 1, type: 'lamp', x: 32, y: 16, properties: [{ name: 'id', value: 'lamp_a' }, { name: 'radius', value: 48 }] },
      { id: 2, type: 'door', x: 16, y: 16, width: 16, height: 16, properties: [{ name: 'id', value: 'door_a' }] },
    ] },
    { name: 'triggers', type: 'objectgroup', objects: [{ id: 3, type: 'exit', x: 0, y: 32, width: 64, height: 16, properties: [{ name: 'id', value: 'exit_s' }] }] },
    { name: 'paths', type: 'objectgroup', objects: [{ id: 4, name: 'p', x: 8, y: 8, polyline: [{ x: 0, y: 0 }, { x: 32, y: 0 }] }] },
  ],
};

describe('V3 网格换算', () => {
  it('旧地图：物件、触发区、路径、radius 按 24/16 换算，格子数据不变', () => {
    const m = parseTiledMap(legacy, 'x', 24); // 显式要求 24 格，检验换算逻辑（运行时 TILE = 16，GDD #55）
    expect(m.tile).toBe(24);
    expect(m.src_tile).toBe(16);
    expect(m.width).toBe(4);
    expect(m.tiles.real_collision[0]).toBe(0);
    const lamp = m.objects.find((o) => o.id === 'lamp_a')!;
    expect([lamp.x, lamp.y, lamp.props.radius]).toEqual([48, 24, 72]);
    const door = m.objects.find((o) => o.id === 'door_a')!;
    // 门占第 (1,1) 格：中心应在新网格的格中心
    expect([door.left, door.top, door.w, door.h, door.x, door.y]).toEqual([24, 24, 24, 24, 36, 36]);
    const exit = m.triggers[0];
    expect([exit.left, exit.top, exit.w, exit.h]).toEqual([0, 48, 96, 24]);
    expect(m.paths.p.pts).toEqual([{ x: 12, y: 12 }, { x: 60, y: 12 }]);
  });
  it('已经是 24 格的地图不再换算', () => {
    const v3 = { ...legacy, tilewidth: 24, tileheight: 24 };
    const m = parseTiledMap(v3, 'x', 24);
    expect(m.objects.find((o) => o.id === 'lamp_a')!.x).toBe(32);
    expect(m.src_tile).toBe(24);
  });
  it('第一章每张地图的物件都落在地图范围内', () => {
    for (const e of DATA.map_entries) {
      const m = parseTiledMap(e.raw, e.id);
      const W = m.width * m.tile, H = m.height * m.tile;
      for (const o of [...m.objects, ...m.triggers]) {
        expect(o.left >= -0.01 && o.top >= -0.01 && o.left + o.w <= W + 0.01 && o.top + o.h <= H + 0.01, `${m.id} ${o.id}`).toBe(true);
      }
    }
  });
});

describe('V3 美术选择', () => {
  it('_c 精灵和背景是原生尺寸，其余旧贴图放大 1.5 倍', () => {
    expect(isV3Texture('spr_theo_c')).toBe(true);
    expect(isV3Texture('spr_theo_c_dark')).toBe(true);
    expect(isV3Texture('spr_theo_dark_c')).toBe(true);
    expect(isV3Texture('bg_map_main_street_real')).toBe(true);
    expect(texScale('spr_theo')).toBe(PX); // GDD #55：逻辑 16 单位，PX = 1
    expect(texScale('obj_door_closed')).toBe(PX);
  });
  it('背景 key 带不带 map_ 前缀都认', () => {
    expect(bgKeys('map_main_street', 'dark')).toEqual(['bg_map_main_street_dark', 'bg_main_street_dark']);
  });
  it('?oldart', () => {
    expect(oldArtForced('?oldart')).toBe(true);
    expect(oldArtForced('?testkit')).toBe(false);
  });
  it('碰撞框：manifest body 按显示倍数放大；没有 body 用 12×6', () => {
    const m = parseManifest({ assets: [
      { key: 'spr_old', file: 'a.png', frame_width: 24, frame_height: 32, body: { x: 7, y: 25, w: 10, h: 6 } },
      { key: 'spr_new_c', file: 'b.png', frame_width: 36, frame_height: 54, body: { x: 10, y: 47, w: 16, h: 7 } },
    ] });
    expect(footBox(m, 'spr_old', 1)).toEqual({ hw: 5, hh: 3, bottom_gap: 1 });
    expect(footBox(m, 'spr_new_c', 1)).toEqual({ hw: 6, hh: 3.5, bottom_gap: 0 });
    expect(footBox(m, 'spr_missing')).toEqual(DEFAULT_FOOT);
    expect(DEFAULT_FOOT.hw * 2).toBe(12);
  });
});
