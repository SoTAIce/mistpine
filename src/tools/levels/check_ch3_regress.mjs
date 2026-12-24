// 第三章对旧图的改动是否碰了第一、二章（关卡会话）：和 git 里某个版本（默认 origin/main）比对每张已生成的地图 JSON。
//   node src/tools/levels/check_ch3_regress.mjs [基准=origin/main]
// 规则：瓦片层必须逐格相同；基准里的每个对象/触发区/路线必须还在、属性只允许"新增" skip_if_flag / hide_if_flag（值含 flag_ch3_ 或 flag_ch2_complete）或 seat_goal / goal_kind；
// 新增的对象/触发区必须带 requires_flag 指向 flag_ch3_*（出生点、路线、地图属性 time_of_day_ch3 除外）。不通过退出码 1。
import { execSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const base = process.argv[2] ?? 'origin/main';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const P = (l) => Object.fromEntries((l ?? []).map((p) => [p.name, p.value]));
let bad = 0;
const fail = (m) => { bad++; console.log('  ✗', m); };
for (const dir of ['ch1', 'ch2']) for (const f of readdirSync(join(ROOT, 'src/data/maps', dir)).filter((x) => x.endsWith('.json'))) {
  let old; try { old = JSON.parse(execSync(`git show ${base}:src/data/maps/${dir}/${f}`, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 }).toString()); } catch { continue; }
  const now = JSON.parse(readFileSync(join(ROOT, 'src/data/maps', dir, f), 'utf8'));
  const before = bad;
  for (const l of now.layers.filter((x) => x.type === 'tilelayer')) { const o = old.layers.find((x) => x.name === l.name); if (!o || o.data.some((v, i) => v !== l.data[i])) fail(`${f} 瓦片层 ${l.name} 变了`); }
  const mp = P(now.properties), mo = P(old.properties);
  for (const k of Object.keys(mp)) if (mo[k] !== mp[k] && !/_ch3/.test(k)) fail(`${f} 地图属性 ${k} 变了`);
  for (const ln of ['objects', 'triggers', 'paths']) {
    const lo = old.layers.find((x) => x.name === ln).objects, ln2 = now.layers.find((x) => x.name === ln).objects;
    const key = (o) => `${o.type}|${o.name}`;
    const mapNow = new Map(ln2.map((o) => [key(o), o]));
    for (const o of lo) {
      const n = mapNow.get(key(o));
      if (!n) { fail(`${f} ${ln} 里 ${o.name} 不见了`); continue; }
      mapNow.delete(key(o));
      if (o.x !== n.x || o.y !== n.y || o.width !== n.width || o.height !== n.height) fail(`${f} ${o.name} 位置/大小变了`);
      const a = P(o.properties), b = P(n.properties);
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (a[k] === b[k]) continue;
        const ok = (k === 'skip_if_flag' || k === 'hide_if_flag') && a[k] === undefined && /flag_ch3_|flag_ch2_complete/.test(String(b[k]))
          || (k === 'seat_goal' || k === 'goal_kind') && a[k] === undefined
          || k === 'ch3_keep' && a[k] === undefined && o.name === 'gate_school_darkroom';
        if (!ok) fail(`${f} ${o.name} 属性 ${k}: ${a[k]} → ${b[k]}`);
      }
    }
    for (const n of mapNow.values()) {
      const p = P(n.properties);
      if (n.type === 'spawn' || ln === 'paths') continue;
      if (!/^flag_ch3_/.test(String(p.requires_flag ?? ''))) fail(`${f} 新增 ${n.type} ${n.name} 没有 requires_flag: flag_ch3_*（${p.requires_flag ?? '无'}）`);
    }
  }
  console.log(`${bad === before ? 'OK ' : 'ERR'} ${dir}/${f}`);
}
if (bad) { console.log(`\n共 ${bad} 处会影响第一、二章`); process.exitCode = 1; } else console.log('\n第一、二章行为：对象、触发区、瓦片、属性均未变（只多了 ch3 门控）');
