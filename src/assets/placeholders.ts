// 占位图：全部用代码画色块。美术资源（manifest）里有同名 key 时不生成。
import Phaser from 'phaser';
import { frameIndex, type Manifest } from './manifest';

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: Draw): void {
  if (scene.textures.exists(key)) return;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  draw(g, w, h);
  scene.textures.addCanvas(key, c);
}

const rect = (g: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => {
  g.fillStyle = color; g.fillRect(x, y, w, h);
};

// 瓦片顺序与 src/tools/build_test_maps.mjs 一致：grass, road, floor, wall, tree, glass, moss, water, dirt
const PALETTE_REAL = ['#5b7a3a', '#5a5651', '#8a7458', '#3b3240', '#2f4d2a', '#9fb3b8', '#6a8f4a', '#2d5a7a', '#7a6446'];
const PALETTE_DARK = ['#1d2430', '#22252e', '#262833', '#0b0c12', '#141a22', '#5d6b78', '#3e5a4a', '#0e1a26', '#20232b'];

/** 测试地图瓦片编号 → 美术瓦片表里的帧名（有美术就用美术的帧拼出瓦片条；暗面自动用 _dark 表） */
const ART_TILES: Record<number, [string, string]> = {
  0: ['tiles_common_ground', 'grass_a'],
  1: ['tiles_common_ground', 'asphalt_a'],
  2: ['tiles_common_interior', 'floor_a'],
  3: ['tiles_common_house', 'brick'],
  4: ['tiles_common_ground', 'grass_b'],
  5: ['tiles_common_interior', 'floor_b'],
  8: ['tiles_common_ground', 'dirt_a'],
};

function drawArtFrame(scene: Phaser.Scene, g: CanvasRenderingContext2D, m: Manifest | null, sheet: string, name: string, x: number): boolean {
  const idx = frameIndex(m, sheet, name);
  if (idx === null || !scene.textures.exists(sheet)) return false;
  const fr = scene.textures.get(sheet).get(idx);
  if (!fr) return false;
  g.drawImage(fr.source.image as CanvasImageSource, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, x, 0, 16, 16);
  return true;
}

function tileset(scene: Phaser.Scene, key: string, pal: string[], dark: boolean, m: Manifest | null): void {
  make(scene, key, 16 * 16, 16, (g) => {
    pal.forEach((col, i) => {
      const x = i * 16;
      rect(g, col, x, 0, 16, 16);
      const art = ART_TILES[i];
      const hasArt = art ? drawArtFrame(scene, g, m, dark ? `${art[0]}_dark` : art[0], art[1], x) : false;
      if (i === 6 && dark && drawArtFrame(scene, g, m, 'tiles_dark_photomoss', 'wall_0', x)) return;
      if (hasArt && i !== 4 && i !== 5) return;
      g.fillStyle = dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
      if (i === 0) for (let k = 0; k < 6; k++) g.fillRect(x + ((k * 7) % 14) + 1, (k * 5) % 14 + 1, 1, 2); // 草
      if (i === 1) { g.fillRect(x, 7, 16, 1); }
      if (i === 2) { g.fillRect(x, 15, 16, 1); g.fillRect(x + 15, 0, 1, 16); }
      if (i === 3) { g.fillStyle = dark ? '#1a1b26' : '#574a5c'; g.fillRect(x, 0, 16, 4); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, 8, 16, 1); }
      if (i === 4) { g.fillStyle = dark ? '#0f141b' : '#21381e'; g.beginPath(); g.arc(x + 8, 7, 6, 0, Math.PI * 2); g.fill(); rect(g, '#3a2a1a', x + 7, 12, 2, 4); }
      if (i === 5) { g.fillStyle = '#e8f4ff'; for (let k = 0; k < 5; k++) g.fillRect(x + 2 + k * 3, 3 + ((k * 5) % 10), 2, 1); }
      if (i === 6) { g.fillStyle = dark ? '#6fd3a0' : '#9fe0b0'; for (let k = 0; k < 8; k++) g.fillRect(x + (k * 5) % 15, (k * 7) % 15, 2, 2); }
    });
  });
}

/** GDD §8（§11 #23）的尺寸：孩子 24×32，成人/高中生 24×40，叠影 32×48。manifest 有该 key 时以它的帧尺寸为准。 */
export const SIZE_CHILD = { w: 24, h: 32 };
export const SIZE_ADULT = { w: 24, h: 40 };
export const SIZE_AFTERIMAGE = { w: 32, h: 48 };

function sizeFor(m: Manifest | null, key: string, def: { w: number; h: number }): { w: number; h: number } {
  const e = m?.byKey.get(key);
  return e?.frame_width && e.frame_height ? { w: e.frame_width, h: e.frame_height } : def;
}

/** 人物占位：按帧尺寸比例画，脚在帧底部中央 */
function person(scene: Phaser.Scene, key: string, size: { w: number; h: number }, coat: string, hair: string, skin = '#e0b48c'): void {
  const { w, h } = size;
  make(scene, key, w, h, (g) => {
    const cx = Math.floor(w / 2);
    const head = Math.round(h * 0.28);          // 头高
    const bw = Math.round(w * 0.55);             // 身宽
    const legH = Math.round(h * 0.25);
    const bodyTop = head + 1;
    const bodyH = h - bodyTop - legH;
    rect(g, 'rgba(0,0,0,0.35)', cx - Math.round(w * 0.3), h - 2, Math.round(w * 0.6), 2);
    rect(g, skin, cx - Math.round(bw * 0.4), 2, Math.round(bw * 0.8), head - 1);
    rect(g, hair, cx - Math.round(bw * 0.45), 0, Math.round(bw * 0.9), Math.round(head * 0.4));
    rect(g, '#111', cx - 3, Math.round(head * 0.55), 1, 1); rect(g, '#111', cx + 2, Math.round(head * 0.55), 1, 1);
    rect(g, coat, cx - Math.round(bw / 2), bodyTop, bw, bodyH);
    rect(g, coat, cx - Math.round(bw / 2) - 2, bodyTop + 1, 2, Math.round(bodyH * 0.8)); // 手臂
    rect(g, coat, cx + Math.round(bw / 2), bodyTop + 1, 2, Math.round(bodyH * 0.8));
    rect(g, '#2b2b3a', cx - Math.round(bw * 0.4), h - legH - 1, Math.round(bw * 0.35), legH);
    rect(g, '#2b2b3a', cx + Math.round(bw * 0.05), h - legH - 1, Math.round(bw * 0.35), legH);
  });
}

export function createPlaceholders(scene: Phaser.Scene, m: Manifest | null = null): void {
  tileset(scene, 'tiles_real', PALETTE_REAL, false, m);
  tileset(scene, 'tiles_dark', PALETTE_DARK, true, m);

  const kid = (k: string) => sizeFor(m, k, SIZE_CHILD);
  const adult = (k: string) => sizeFor(m, k, SIZE_ADULT);
  person(scene, 'spr_theo', kid('spr_theo'), '#4f7d3f', '#4a2f1c');
  person(scene, 'spr_june', kid('spr_june'), '#d27a2c', '#1d1410', '#a8754f');
  person(scene, 'spr_felix', kid('spr_felix'), '#3a63b5', '#c9a04a');
  person(scene, 'spr_ezra', kid('spr_ezra'), '#8b4f8f', '#2b1b10');
  person(scene, 'spr_wren', kid('spr_wren'), '#9a9aa8', '#c8b898');
  person(scene, 'spr_marlene', adult('spr_marlene'), '#7a2a3a', '#2a1a10');
  person(scene, 'spr_sheriff_caldwell', adult('spr_sheriff_caldwell'), '#6b5a2a', '#3b2a18');
  person(scene, 'spr_npc_test_guide', adult('spr_npc_test_guide'), '#2e8fbf', '#222');
  person(scene, 'spr_npc_generic', SIZE_ADULT, '#777', '#333');
  // 第一章 NPC 占位（美术出图前）
  person(scene, 'spr_npc_gus_albright', adult('spr_npc_gus_albright'), '#8a5a3a', '#9a9a9a');
  person(scene, 'spr_npc_harvey_pike', adult('spr_npc_harvey_pike'), '#6a6a8a', '#e0e0e0');
  person(scene, 'spr_npc_ruth_gray', adult('spr_npc_ruth_gray'), '#5a7a8a', '#6a4a2a');
  person(scene, 'spr_npc_dr_fenn', adult('spr_npc_dr_fenn'), '#c8c0a8', '#8a8a8a');
  person(scene, 'spr_npc_otis_miller', adult('spr_npc_otis_miller'), '#5a5a3a', '#c0c0c0');
  person(scene, 'spr_npc_lydia_chen', adult('spr_npc_lydia_chen'), '#e8e8f0', '#1a1a1a');
  // 第二章 NPC：world.ts 先按无后缀 key 找贴图，再换成 _c，所以这里也要占位
  person(scene, 'spr_npc_june_mother', adult('spr_npc_june_mother'), '#e0d0b0', '#2a1a10');
  person(scene, 'spr_npc_neighbor_watcher', adult('spr_npc_neighbor_watcher'), '#a05a4a', '#4a2f1c');
  // 过节的小孩：披白床单（美术没出，先用这个）
  make(scene, 'spr_ch3_kid', 24, 32, (g) => { rect(g, 'rgba(0,0,0,0.35)', 5, 30, 14, 2); g.fillStyle = '#d8d4cc'; g.beginPath(); g.arc(12, 13, 7, Math.PI, 0); g.lineTo(20, 28); g.lineTo(16, 26); g.lineTo(12, 29); g.lineTo(8, 26); g.lineTo(4, 28); g.closePath(); g.fill(); rect(g, '#1a1a20', 9, 11, 2, 3); rect(g, '#1a1a20', 14, 11, 2, 3); rect(g, '#2b2b3a', 8, 28, 3, 3); rect(g, '#2b2b3a', 13, 28, 3, 3); });
  make(scene, 'obj_device', 16, 16, (g) => { rect(g, '#222', 3, 6, 10, 7); rect(g, '#555', 6, 8, 4, 4); rect(g, '#888', 7, 9, 2, 2); rect(g, '#a33', 3, 5, 3, 1); });
  make(scene, 'actor_van', 40, 20, (g) => { rect(g, '#e8e8e8', 0, 2, 32, 14); rect(g, '#d0d0d0', 30, 6, 10, 10); rect(g, '#334', 32, 8, 6, 4); rect(g, '#111', 4, 15, 6, 5); rect(g, '#111', 26, 15, 6, 5); });
  make(scene, 'actor_guardian', 96, 140, (g) => { const gr = g.createLinearGradient(0, 0, 0, 140); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.4, 'rgba(10,12,20,0.85)'); gr.addColorStop(1, 'rgba(10,12,20,0.9)'); g.fillStyle = gr; g.beginPath(); g.ellipse(48, 70, 40, 70, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(220,230,255,0.6)'; g.fillRect(36, 40, 4, 4); g.fillRect(56, 40, 4, 4); });
  make(scene, 'actor_ezra_film', 32, 40, (g) => { g.fillStyle = 'rgba(200,210,220,0.35)'; g.fillRect(2, 0, 28, 40); rect(g, '#8b4f8f', 11, 14, 10, 16); rect(g, '#e0b48c', 12, 6, 8, 8); rect(g, '#aaa', 8, 18, 3, 8); rect(g, '#aaa', 21, 18, 3, 8); });

  // 叠影：两层错位的重影，按帧尺寸缩放
  const ai = sizeFor(m, 'spr_afterimage', SIZE_AFTERIMAGE);
  make(scene, 'spr_afterimage', ai.w, ai.h, (g) => {
    const W = ai.w, H = ai.h, bw = Math.round(W * 0.55), hd = Math.round(H * 0.18);
    g.globalAlpha = 0.45; rect(g, '#c8d4e8', 1, hd, bw, H - hd - 1); rect(g, '#c8d4e8', Math.round(bw * 0.25), 0, Math.round(bw * 0.55), hd + 2);
    g.globalAlpha = 0.7; rect(g, '#e9f0ff', W - bw - 1, hd + 2, bw, H - hd - 2); rect(g, '#e9f0ff', W - bw + Math.round(bw * 0.2), 2, Math.round(bw * 0.55), hd + 2);
    g.globalAlpha = 1; rect(g, '#0a0a10', W - bw + Math.round(bw * 0.3), Math.round(hd * 0.6), 2, 2); rect(g, '#0a0a10', W - bw + Math.round(bw * 0.6), Math.round(hd * 0.6), 2, 2);
  });

  // 物件
  make(scene, 'obj_gate', 16, 16, (g) => { rect(g, '#401010', 5, 10, 6, 6); rect(g, '#ff2a2a', 4, 2, 8, 8); rect(g, '#ffb0b0', 6, 4, 3, 3); });
  make(scene, 'obj_gate_dark', 16, 16, (g) => { g.fillStyle = 'rgba(160,20,30,0.7)'; g.beginPath(); g.arc(8, 8, 7, 0, Math.PI * 2); g.fill(); });
  make(scene, 'obj_gate_broken', 16, 16, (g) => { rect(g, '#401010', 5, 10, 6, 6); rect(g, '#5a2a2a', 4, 2, 8, 8); rect(g, '#222', 5, 5, 6, 1); });
  make(scene, 'obj_lamp_on', 16, 16, (g) => { rect(g, '#555', 7, 6, 2, 10); rect(g, '#ffe680', 4, 1, 8, 6); });
  make(scene, 'obj_lamp_off', 16, 16, (g) => { rect(g, '#555', 7, 6, 2, 10); rect(g, '#6b6550', 4, 1, 8, 6); });
  make(scene, 'obj_lamp_broken', 16, 16, (g) => { rect(g, '#555', 7, 6, 2, 10); rect(g, '#3b3528', 4, 1, 8, 6); rect(g, '#111', 5, 3, 6, 1); });
  make(scene, 'obj_switch_on', 16, 16, (g) => { rect(g, '#ccc', 5, 3, 6, 10); rect(g, '#3c3', 7, 4, 2, 4); });
  make(scene, 'obj_switch_off', 16, 16, (g) => { rect(g, '#ccc', 5, 3, 6, 10); rect(g, '#933', 7, 8, 2, 4); });
  make(scene, 'obj_door_closed', 16, 16, (g) => { rect(g, '#6b4423', 1, 0, 14, 16); rect(g, '#d9b04a', 11, 8, 2, 2); });
  make(scene, 'obj_door_open', 16, 16, (g) => { rect(g, '#3d2614', 1, 0, 3, 16); });
  make(scene, 'obj_hide_spot', 16, 16, (g) => { rect(g, '#4a5a6a', 2, 0, 12, 16); rect(g, '#2a3440', 4, 3, 8, 1); rect(g, '#2a3440', 4, 5, 8, 1); rect(g, '#2a3440', 4, 7, 8, 1); });
  make(scene, 'obj_pickup', 16, 16, (g) => { rect(g, '#222', 5, 5, 6, 8); rect(g, '#e0c040', 5, 5, 6, 3); rect(g, '#888', 7, 3, 2, 2); });
  make(scene, 'obj_pebble_pile', 16, 16, (g) => { g.fillStyle = '#9a9488'; [[4, 11], [8, 12], [11, 10], [6, 9], [9, 8]].forEach(([x, y]) => g.fillRect(x, y, 3, 2)); });
  make(scene, 'obj_inspect', 16, 16, (g) => { rect(g, 'rgba(255,255,255,0.15)', 3, 3, 10, 10); rect(g, '#fff', 7, 4, 2, 5); rect(g, '#fff', 7, 10, 2, 2); });
  make(scene, 'obj_noise_target', 16, 16, (g) => { rect(g, '#7a8590', 2, 0, 12, 16); rect(g, '#c0c8d0', 4, 6, 2, 2); rect(g, '#c0c8d0', 10, 6, 2, 2); });
  make(scene, 'obj_npc_marker', 8, 8, (g) => { rect(g, '#ffd84a', 3, 0, 2, 5); rect(g, '#ffd84a', 3, 6, 2, 2); });
  make(scene, 'obj_bike', 26, 12, (g) => { g.strokeStyle = '#ddd'; g.lineWidth = 1; g.beginPath(); g.arc(5, 7, 4.5, 0, Math.PI * 2); g.moveTo(25.5, 7); g.arc(21, 7, 4.5, 0, Math.PI * 2); g.stroke(); rect(g, '#c33', 5, 3, 16, 1); });
  make(scene, 'fx_pebble', 3, 3, (g) => rect(g, '#ddd', 0, 0, 3, 3));
  make(scene, 'fx_reticle', 11, 11, (g) => { rect(g, '#fff', 5, 0, 1, 4); rect(g, '#fff', 5, 7, 1, 4); rect(g, '#fff', 0, 5, 4, 1); rect(g, '#fff', 7, 5, 4, 1); });
  make(scene, 'fx_mark', 9, 9, (g) => { rect(g, '#ffd84a', 4, 0, 1, 9); rect(g, '#ffd84a', 0, 4, 9, 1); rect(g, '#ffd84a', 2, 2, 5, 5); rect(g, '#000', 3, 3, 3, 3); });
}

/** 未知 sprite key 的兜底 */
export function spriteKey(scene: Phaser.Scene, key: string, fallback: string): string {
  return scene.textures.exists(key) ? key : fallback;
}
