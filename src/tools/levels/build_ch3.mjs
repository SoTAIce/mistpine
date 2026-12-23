// 第三章新图生成（关卡会话）。可重复运行：
//   node src/tools/levels/build_ch3.mjs            生成 src/data/maps/ch3/*.json 并自检（可达性、出口目标）
//   node src/tools/levels/build_ch3.mjs --preview  另外打印每张图两层的 ASCII 预览
// 旧图的第三章状态仍由 build_ch2.mjs 生成。细化的自检（宽度、站位、红灯换乘、安全窗口）见 check_ch3_b2.mjs。
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildMap } from './lib.mjs';
import { validateAll, preview } from './validate.mjs';
import ch3Defs from './maps/ch3_index.mjs';
import ch2Defs from './maps/ch2_index.mjs';
import { ch1Defs } from './maps/ch1_index.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'maps', 'ch3');
mkdirSync(OUT, { recursive: true });

const built = new Map();
for (const def of ch3Defs) {
  const map = buildMap(def);
  built.set(def.id, { def, map });
  writeFileSync(join(OUT, `${def.id}.json`), JSON.stringify(map));
}
/** 出口目标：新图查新图，旧图查旧图的定义 */
const spawnsOf = (id) => {
  const def = built.get(id)?.def ?? [...ch1Defs, ...ch2Defs].find((d) => d.id === id);
  return def ? def.objects.filter((o) => o.type === 'spawn').map((o) => o.spawn_id) : null;
};
let failed = false;
for (const { def, map } of built.values()) {
  const r = validateAll(map, def.check);
  for (const t of def.triggers.filter((x) => x.type === 'exit')) {
    const spawns = spawnsOf(t.to_map);
    if (!spawns) r.errs.push(`出口 ${t.id} 指向不存在的地图 ${t.to_map}`);
    else if (!spawns.includes(t.to_spawn)) r.errs.push(`出口 ${t.id} 指向 ${t.to_map} 不存在的出生点 ${t.to_spawn}`);
  }
  failed ||= r.errs.length > 0;
  const st = r.stats ?? {};
  console.log(`${r.errs.length ? 'ERR' : 'OK '} ch3 ${def.id.padEnd(22)} ${def.w}×${def.h}  可达格 现实 ${st.real ?? '-'} / 暗面 ${st.dark ?? '-'}`);
  for (const e of r.errs) console.log('    ✗', e);
  for (const w of r.warns) console.log('    ·', w);
  if (process.argv.includes('--preview')) {
    for (const lk of ['real', 'dark']) console.log(`--- ${def.id} [${lk}]\n${preview(map, lk, (lk === 'real' ? def.real : def.dark).rows())}`);
  }
}
console.log(`\n写入 ${OUT}（${built.size} 张新图）`);
if (failed) process.exitCode = 1;
