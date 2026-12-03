import { describe, expect, it } from 'vitest';
import { parseTiledMap } from '../world/tiled';
import { footBox, parseManifest, DEFAULT_FOOT } from '../assets/manifest';
import { PX, bgKeys, isV3Texture, texScale, oldArtForced, registerDisplay, clearDisplays, displaySize, hasDisplay, ZOOM, CANVAS_W, CANVAS_H, VIEW_W, VIEW_H, SCREEN_OX, SCREEN_OY, snap, canvasSpec, lowResForced, LOWRES } from '../core/units';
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

describe('GDD #55 高清画布与 display', () => {
  it('画布 1920×1080，镜头放大 6 倍，视野 320×180 世界单位（约 20×11 格）', () => {
    expect(CANVAS_W / ZOOM).toBe(VIEW_W);
    expect(CANVAS_H / ZOOM).toBe(VIEW_H);
    expect(VIEW_W / 16).toBe(20);
  });
  it('屏幕空间对象的原点偏移：scrollFactor 0 的对象绕画布中心被放大，(SCREEN_OX,SCREEN_OY) 让局部坐标铺满画布', () => {
    // 屏幕位置 = (x - 中心) * ZOOM + 中心；局部 (0,0) 放在 (OX,OY) 应落在屏幕 (0,0)，局部 (VIEW_W,VIEW_H) 落在 (CANVAS_W,CANVAS_H)
    const scr = (x: number, c: number) => (x - c) * ZOOM + c;
    expect(scr(SCREEN_OX, CANVAS_W / 2)).toBeCloseTo(0);
    expect(scr(SCREEN_OY, CANVAS_H / 2)).toBeCloseTo(0);
    expect(scr(SCREEN_OX + VIEW_W, CANVAS_W / 2)).toBeCloseTo(CANVAS_W);
    expect(scr(SCREEN_OY + VIEW_H, CANVAS_H / 2)).toBeCloseTo(CANVAS_H);
  });
  it('texScale 按 manifest display 算：96×144 → 24×36 是 0.25，背景 4096×1280 → 1024×320 是 0.25，旧贴图 1 倍', () => {
    clearDisplays();
    registerDisplay('spr_theo_c', { w: 24, h: 36 }, 96, 144);
    registerDisplay('bg_map_main_street_real', { w: 1024, h: 320 }, 4096, 1280);
    expect(texScale('spr_theo_c')).toBe(0.25);
    expect(texScale('bg_map_main_street_real')).toBe(0.25);
    expect(displaySize('spr_theo_c')).toEqual({ w: 24, h: 36 });
    expect(hasDisplay('spr_theo_c')).toBe(true);
    expect(hasDisplay('spr_theo')).toBe(false);
    expect(texScale('spr_theo')).toBe(PX);
    clearDisplays();
  });
  it('manifest 解析保留 display，脚部碰撞盒按显示倍数换算', () => {
    const m = parseManifest({ assets: [{ key: 'spr_theo_c', file: 'sprites/x.png', type: 'spritesheet', frame_width: 96, frame_height: 144, display: { w: 24, h: 36 }, body: { x: 28, y: 118, w: 40, h: 24 } }] });
    expect(m.byKey.get('spr_theo_c')!.display).toEqual({ w: 24, h: 36 });
    const f = footBox(m, 'spr_theo_c', 0.25);
    expect(f.hw).toBeCloseTo(5);
    expect(f.hh).toBeCloseTo(3);
    expect(f.bottom_gap).toBeCloseTo(0.5);
  });
  it('snap 吸附到画布像素（1/ZOOM 世界单位）', () => {
    expect(snap(10.04)).toBeCloseTo(10 + 0 / ZOOM);
    expect(snap(10.1)).toBeCloseTo(10 + 1 / ZOOM);
    expect(Math.abs(snap(33.333) * ZOOM - Math.round(snap(33.333) * ZOOM))).toBeLessThan(1e-9);
  });
});

describe('低配模式 ?lowres（1280×720，镜头放大 4 倍）', () => {
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
  it('两档规格：视野都是 320×180 世界单位，ZOOM 为整数', () => {
    for (const low of [false, true]) {
      const c = canvasSpec(low);
      expect(c.w / c.zoom).toBe(VIEW_W);
      expect(c.h / c.zoom).toBe(VIEW_H);
      expect(Number.isInteger(c.zoom)).toBe(true);
    }
    expect(canvasSpec(false)).toMatchObject({ w: 1920, h: 1080, zoom: 6, screenOx: 800, screenOy: 450 });
    expect(canvasSpec(true)).toMatchObject({ w: 1280, h: 720, zoom: 4, screenOx: 480, screenOy: 270 });
  });
  it('两档下屏幕空间偏移都让局部 (0,0)–(VIEW_W,VIEW_H) 铺满画布（HUD 取景框、光照遮罩用的公式）', () => {
    for (const low of [false, true]) {
      const c = canvasSpec(low);
      const scr = (x: number, center: number) => (x - center) * c.zoom + center;
      expect(scr(c.screenOx, c.w / 2)).toBeCloseTo(0);
      expect(scr(c.screenOy, c.h / 2)).toBeCloseTo(0);
      expect(scr(c.screenOx + VIEW_W, c.w / 2)).toBeCloseTo(c.w);
      expect(scr(c.screenOy + VIEW_H, c.h / 2)).toBeCloseTo(c.h);
    }
  });
  it('光照遮罩：画布分辨率的 RenderTexture 缩 1/ZOOM 摆在 SCREEN_O，铺满画布；光斑坐标和半径乘 ZOOM', () => {
    for (const low of [false, true]) {
      const c = canvasSpec(low);
      const scr = (x: number, center: number) => (x - center) * c.zoom + center;
      // RT 局部 (0,0)–(w,h) × (1/zoom) 放在 screenO → 屏幕 (0,0)–(w,h)
      expect(scr(c.screenOx + c.w / c.zoom, c.w / 2)).toBeCloseTo(c.w);
      // 世界点 (wx,wy)，镜头左上 (ox,oy)：RT 里画在 ((wx-ox)*zoom)，缩放后回到屏幕同一位置
      const ox = 100, oy = 40, wx = 160, wy = 90;
      expect(scr(c.screenOx + ((wx - ox) * c.zoom) / c.zoom, c.w / 2)).toBeCloseTo((wx - ox) * c.zoom);
      expect(scr(c.screenOy + ((wy - oy) * c.zoom) / c.zoom, c.h / 2)).toBeCloseTo((wy - oy) * c.zoom);
    }
  });
  it('网址和记忆：?lowres 开并记住，?lowres=0 关并清除，没参数时读记忆', () => {
    const st = mem();
    expect(lowResForced('', st)).toBe(false);
    expect(lowResForced('?lowres', st)).toBe(true);
    expect(lowResForced('', st)).toBe(true);
    expect(lowResForced('?testkit', st)).toBe(true);
    expect(lowResForced('?lowres=0', st)).toBe(false);
    expect(lowResForced('', st)).toBe(false);
    expect(lowResForced('?lowres=1', null)).toBe(true);
    expect(lowResForced('', null)).toBe(false);
  });
  it('单测环境默认是高清档（模块常量 ZOOM=6）', () => {
    expect(LOWRES).toBe(false);
    expect(ZOOM).toBe(6);
  });
});
