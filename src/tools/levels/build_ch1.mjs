// 第一章正式关卡生成（关卡会话）。可重复运行：
//   node src/tools/levels/build_ch1.mjs            生成 src/data/maps/ch1/*.json 并自检
//   node src/tools/levels/build_ch1.mjs --preview  另外打印每张图两层的 ASCII 预览
// 自检失败（不可达、路线穿墙等）时退出码 1。
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildMap } from './lib.mjs';
import { validate, preview } from './validate.mjs';

import backroom from './maps/backroom.mjs';
import mainStreet from './maps/main_street.mjs';
import photoShop from './maps/photo_shop.mjs';
import hardware from './maps/hardware_store.mjs';
import grayHouse from './maps/gray_house.mjs';
import school from './maps/school.mjs';
import forest from './maps/forest_edge.mjs';
import outskirts from './maps/northridge_outskirts.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'maps', 'ch1');
mkdirSync(OUT, { recursive: true });

const defs = [backroom, mainStreet, photoShop, hardware, grayHouse, school, forest, outskirts];
const ids = new Set(defs.map((d) => d.id));
const built = new Map();
let failed = false;
for (const def of defs) {
  const map = buildMap(def);
  built.set(def.id, { def, map });
  writeFileSync(join(OUT, `${def.id}.json`), JSON.stringify(map));
}

// 跨图检查：出口指向的地图和出生点必须存在
const spawnsOf = (map) => map.layers.find((l) => l.name === 'objects').objects
  .filter((o) => o.type === 'spawn').map((o) => o.properties.find((p) => p.name === 'spawn_id').value);
for (const { def, map } of built.values()) {
  const stats = {};
  const r = validate(map, { ...def.check, stats });
  for (const t of def.triggers.filter((x) => x.type === 'exit')) {
    if (!ids.has(t.to_map)) r.errs.push(`出口 ${t.id} 指向不存在的地图 ${t.to_map}`);
    else if (!spawnsOf(built.get(t.to_map).map).includes(t.to_spawn)) r.errs.push(`出口 ${t.id} 指向 ${t.to_map} 不存在的出生点 ${t.to_spawn}`);
  }
  const ok = r.errs.length === 0;
  failed ||= !ok;
  console.log(`${ok ? 'OK ' : 'ERR'} ${def.id.padEnd(26)} ${def.w}×${def.h}  可达格 现实 ${stats.real ?? '-'} / 暗面 ${stats.dark ?? '-'}`);
  for (const e of r.errs) console.log('    ✗', e);
  for (const w of r.warns) console.log('    ·', w);
  if (process.argv.includes('--preview')) {
    for (const lk of def.check?.played ?? ['real', 'dark']) console.log(`--- ${def.id} [${lk}]\n${preview(map, lk, (lk === 'real' ? def.real : def.dark).rows())}`);
  }
}
// ───── 谜题 P2/P3/P5 自检（puzzles_ch1 §7.1）─────
{
  const objsOf = (map) => new Map(map.layers.find((l) => l.name === 'objects').objects.map((o) => [o.name, o]));
  const pathsOf = (map) => new Map(map.layers.find((l) => l.name === 'paths').objects.map((p) => [p.name, p]));
  const solid = (map, tx, ty) => {
    if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return true;
    return map.layers.find((l) => l.name === 'real_collision').data[ty * map.width + tx] > 0;
  };
  // 和 GameScene.findCandidate 一致：离玩家或玩家朝向前方 12 单位的点 ≤ 14 单位就能交互
  const interactable = (map, o) => {
    const tx0 = Math.floor(o.x / 16), ty0 = Math.floor(o.y / 16);
    for (let ty = ty0 - 2; ty <= ty0 + 2; ty++) for (let tx = tx0 - 2; tx <= tx0 + 2; tx++) {
      if (solid(map, tx, ty)) continue;
      const px = tx * 16 + 8, py = ty * 16 + 8;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const d = Math.min(Math.hypot(o.x - px, o.y - py), Math.hypot(o.x - (px + dx * 12), o.y - (py + dy * 12)));
        if (d <= 14) return `(${tx},${ty})`;
      }
    }
    return null;
  };
  const segDist = (px, py, ax, ay, bx, by) => {
    const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy || 1)));
    return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
  };
  const errs = [];
  const forest = built.get('map_forest_edge').map, gray = built.get('map_gray_house').map;
  const fo = objsOf(forest), go = objsOf(gray);
  // 1. 电闸到琼守门位 ≤ 40 px
  const br = fo.get('switch_forest_cabin_breaker'), guard = fo.get('spawn_forest_june_guard');
  const dg = Math.hypot(br.x - guard.x, br.y - guard.y);
  if (dg > 40) errs.push(`switch_forest_cabin_breaker 到 spawn_forest_june_guard ${dg.toFixed(1)} px > 40`);
  // 2. 探照灯 48 px 圆：包含烧印站位 (33,6)，不碰叠影环线
  const fl = fo.get('lamp_forest_floodlight');
  const r = fl.properties.find((q) => q.name === 'radius').value;
  const stand = { x: 33 * 16 + 8, y: 6 * 16 + 8 };
  if (Math.hypot(fl.x - stand.x, fl.y - stand.y) > r) errs.push('lamp_forest_floodlight 的白洞没罩住烧印站位 (33,6)');
  const loop = pathsOf(forest).get('path_forest_dark_loop');
  const pts = loop.polyline.map((q) => [loop.x + q.x, loop.y + q.y]);
  const closed = loop.properties?.find((q) => q.name === 'loop')?.value !== false;
  let dmin = Infinity;
  for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; dmin = Math.min(dmin, segDist(fl.x, fl.y, ax, ay, bx, by)); }
  if (dmin <= r) errs.push(`lamp_forest_floodlight 的白洞碰到 path_forest_dark_loop（最近 ${dmin.toFixed(0)} px）`);
  // 3. 车库物件和小屋电闸/电线都有能站的格子交互得到
  const need = [[gray, go, ['lamp_gray_safelight', 'inspect_gray_garage_enlarger', 'inspect_gray_garage_tray', 'inspect_gray_garage_cellophane', 'switch_gray_garage']],
    [forest, fo, ['switch_forest_cabin_breaker', 'inspect_forest_floodlight_wire']]];
  const where = [];
  for (const [map, os, list] of need) for (const id of list) {
    const o = os.get(id);
    if (!o) { errs.push(`缺少物件 ${id}`); continue; }
    const at = interactable(map, o);
    if (!at) errs.push(`${id} (${o.x},${o.y}) 没有能站的格子在交互距离内`); else where.push(`${id}←${at}`);
  }
  console.log(`${errs.length ? 'ERR' : 'OK '} 谜题自检 P2/P3/P5        电闸↔守门 ${dg.toFixed(1)} px，白洞↔环线 ${dmin.toFixed(0)} px`);
  if (process.argv.includes('--preview')) console.log('    交互站位：' + where.join('  '));
  for (const e of errs) console.log('    ✗', e);
  failed ||= errs.length > 0;
}
console.log(`\n写入 ${OUT}`);
if (failed) process.exitCode = 1;
