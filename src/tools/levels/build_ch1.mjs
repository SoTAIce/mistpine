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
console.log(`\n写入 ${OUT}`);
if (failed) process.exitCode = 1;
