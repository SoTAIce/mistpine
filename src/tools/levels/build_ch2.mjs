// 第二章关卡生成（关卡会话）。可重复运行：
//   node src/tools/levels/build_ch2.mjs            生成 src/data/maps/ch2/*.json（4 张新图），并重新生成 ch1/ 里被第二章改过的 8 张复用图，全部自检
//   node src/tools/levels/build_ch2.mjs --preview  另外打印每张图两层的 ASCII 预览
// 复用图的第二章内容（暗面层、状态对象）写在 maps/*.mjs 里，输出仍在 ch1/ 目录（GDD §10）：新增内容一律带 requires_flag / skip_if_flag，第一章行为不变。
// 自检失败（不可达、路线穿墙、出口指向不存在等）时退出码 1。
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildMap } from './lib.mjs';
import { validateAll, preview } from './validate.mjs';
import ch2Defs from './maps/ch2_index.mjs';
import { ch1Defs } from './maps/ch1_index.mjs';
import ch3Defs from './maps/ch3_index.mjs';

const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'maps');
const OUT = { ch1: join(DATA, 'ch1'), ch2: join(DATA, 'ch2') };
for (const d of Object.values(OUT)) mkdirSync(d, { recursive: true });

const all = [...ch1Defs.map((d) => ({ def: d, dir: 'ch1' })), ...ch2Defs.map((d) => ({ def: d, dir: 'ch2' }))];
const built = new Map();
for (const { def, dir } of all) {
  const map = buildMap(def);
  built.set(def.id, { def, map, dir });
  writeFileSync(join(OUT[dir], `${def.id}.json`), JSON.stringify(map));
}
const spawnsOf = (map) => map.layers.find((l) => l.name === 'objects').objects.filter((o) => o.type === 'spawn').map((o) => o.properties.find((p) => p.name === 'spawn_id').value);
// 第三章的新图由 build_ch3.mjs 写，这里只拿来核对出口目标
const external = new Map(ch3Defs.map((d) => [d.id, { map: buildMap(d) }]));
let failed = false;
for (const { def, map, dir } of built.values()) {
  const r = validateAll(map, def.check);
  for (const t of def.triggers.filter((x) => x.type === 'exit')) {
    const target = built.get(t.to_map) ?? external.get(t.to_map);
    if (!target) r.errs.push(`出口 ${t.id} 指向不存在的地图 ${t.to_map}`);
    else if (!spawnsOf(target.map).includes(t.to_spawn)) r.errs.push(`出口 ${t.id} 指向 ${t.to_map} 不存在的出生点 ${t.to_spawn}`);
  }
  const ok = r.errs.length === 0;
  failed ||= !ok;
  const st = r.stats ?? {};
  console.log(`${ok ? 'OK ' : 'ERR'} ${dir} ${def.id.padEnd(26)} ${def.w}×${def.h}  可达格 现实 ${st.real ?? '-'} / 暗面 ${st.dark ?? '-'}`);
  for (const e of r.errs) console.log('    ✗', e);
  for (const w of r.warns) console.log('    ·', w);
  if (process.argv.includes('--preview')) {
    for (const lk of ['real', 'dark']) console.log(`--- ${def.id} [${lk}]\n${preview(map, lk, (lk === 'real' ? def.real : def.dark).rows())}`);
  }
}
console.log(`\n写入 ${OUT.ch1}（8 张复用图）、${OUT.ch2}（4 张新图）`);
if (failed) process.exitCode = 1;
