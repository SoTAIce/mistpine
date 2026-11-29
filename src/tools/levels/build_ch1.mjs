// 第一章正式关卡生成（关卡会话）。可重复运行：
//   node src/tools/levels/build_ch1.mjs            生成 src/data/maps/ch1/*.json 并自检
//   node src/tools/levels/build_ch1.mjs --preview  另外打印每张图两层的 ASCII 预览
// 自检失败（不可达、路线穿墙等）时退出码 1。
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildMap, transIssues } from './lib.mjs';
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
  // 地面过渡：一格挨着两种高材质、一格宽的低材质（style_guide 7.2 限制，画面会有硬边）
  for (const lk of ['real', 'dark']) {
    const ti = transIssues(def[lk]);
    for (const [x, y, ms] of ti.mixed) r.warns.push(`[${lk}] 地面过渡 (${x},${y}) 同时挨着 ${ms}，只能画一种`);
    for (const [x, y, f] of ti.narrow) r.warns.push(`[${lk}] 地面过渡 (${x},${y}) 一格宽，退化成 ${f}`);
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
// 坏灯引诱的"盲区"（GDD §11 #44、systems.md §4.5、slice_flow 6.3 附注）：
// 叠影沿巡逻线走（32 px/s，每个节点停 2 s；两点线即往返、两端各停），连续处在灯的引诱范围（noise.lure_pulse = 96 px）外的最长时间。
// 弹弓打闪坏灯 14 s，盲区必须 ≤ 13 s，才保证闪烁期间每只叠影至少听到一次脉冲（脉冲每 1 s 一次）。
const TUNING = JSON.parse(readFileSync(new URL('../../data/tuning.json', import.meta.url), 'utf8'));
const AFTERIMAGE = JSON.parse(readFileSync(new URL('../../data/monsters.json', import.meta.url), 'utf8')).monster_afterimage;
const LURE_R = TUNING.noise.lure_pulse, PATROL_SPEED = AFTERIMAGE.speed.patrol, END_PAUSE = AFTERIMAGE.timers.patrol_node_pause, BLIND_MAX = 13;
const LURE_CHECKS = [{ map: 'map_northridge_outskirts', lamp: 'lamp_outskirts_faulty', paths: ['path_outskirts_dark_a', 'path_outskirts_dark_b'] }];
/**
 * 一圈内连续在范围外的最长时间（秒）。按 AfterimageBrain 的巡逻方式：依次走过各节点（末节点回到首节点），
 * 每个节点停 END_PAUSE。两点线就是往返、两端各停。0.01 s 步长采样，跨圈首尾相接。
 */
function blindTime(pts, lamp) {
  const dt = 0.01, samples = [];
  const at = (x, y) => samples.push(Math.hypot(x - lamp.x, y - lamp.y) > LURE_R);
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    for (let s = 0; s < END_PAUSE; s += dt) at(a.x, a.y);
    const t = Math.hypot(b.x - a.x, b.y - a.y) / PATROL_SPEED;
    for (let s = 0; s < t; s += dt) at(a.x + ((b.x - a.x) * s) / t, a.y + ((b.y - a.y) * s) / t);
  });
  if (samples.every(Boolean)) return Infinity;
  let best = 0, run = 0;
  for (const out of [...samples, ...samples]) { run = out ? run + 1 : 0; best = Math.max(best, run); }
  return best * dt;
}
for (const c of LURE_CHECKS) {
  const map = built.get(c.map).map;
  const L = Object.fromEntries(map.layers.map((l) => [l.name, l]));
  const lamp = L.objects.objects.find((o) => o.name === c.lamp);
  const res = [];
  for (const pid of c.paths) {
    const p = L.paths.objects.find((o) => o.name === pid);
    if (!lamp || !p) { res.push(`✗ 找不到 ${c.lamp} / ${pid}`); failed = true; continue; }
    const t = blindTime(p.polyline.map((q) => ({ x: p.x + q.x, y: p.y + q.y })), lamp);
    const ok = t <= BLIND_MAX;
    failed ||= !ok;
    res.push(`${ok ? '' : '✗ '}${pid} ${t === Infinity ? '永远在范围外' : t.toFixed(1) + ' s'}`);
  }
  console.log(`${res.some((r) => r.startsWith('✗')) ? 'ERR' : 'OK '} 引诱盲区 ${c.lamp}（≤ ${BLIND_MAX} s）：${res.join('，')}`);
}

console.log(`\n写入 ${OUT}`);
if (failed) process.exitCode = 1;
