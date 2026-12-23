// 第三章第二批三张新图的自检（关卡会话）。先 build_ch3.mjs，再：
//   node src/tools/levels/check_ch3_b2.mjs
// 查：① 可达性和出口目标（validate） ② 主要路线最窄 3 格 ③ 出生点不重叠、不压 NPC / 实心 / 出口 ④ 互动点间隔 ≥ 2 格
//     ⑤ 关键对象离图边 ≥ 3 格 ⑥ 红灯换乘的全部状态都走得到终点（含最费的走法） ⑦ 看守 / 叠影路线有安全窗口（时间 × 格子搜索）
//     ⑧ 座位反射拉得到、路上不穿墙。任何一项不过退出码 1。
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, validateAll } from './validate.mjs';
import ch3Defs from './maps/ch3_index.mjs';

const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'maps', 'ch3');
const T = JSON.parse(readFileSync(new URL('../../data/tuning.json', import.meta.url), 'utf8'));
let bad = 0;
const fail = (m) => { bad++; console.log('  ✗', m); };
const ok = (m) => console.log('  ✓', m);

const maps = Object.fromEntries(ch3Defs.map((d) => {
  const raw = JSON.parse(readFileSync(join(DATA, `${d.id}.json`), 'utf8'));
  return [d.id, { def: d, raw, m: parse(raw) }];
}));

// 所有门都开、条件看守都在的状态（最挤的状态）
const ALL = ['flag_ch3_start', 'flag_ch3_key_door_open', 'flag_ch3_archive_door_open', 'flag_ch3_archive_done', 'flag_ch3_gate_late', 'flag_ch1_keep_secret'];
const active = (o, flags) => (!o.requires_flag || flags.has(o.requires_flag)) && !(o.skip_if_flag && flags.has(o.skip_if_flag));
const inLayer = (o, lk) => (o.layer ?? 'both') === 'both' || o.layer === lk;

/** 碰撞格：瓦片 + blocker + 躲藏点 / 噪声物件 / 不巡逻的现实层 NPC */
function solidGrid(m, lk, flagList = ALL) {
  const flags = new Set(flagList);
  const s = new Uint8Array(m.w * m.h);
  m.L[`${lk}_collision`].data.forEach((v, i) => { if (v) s[i] = 1; });
  for (const t of m.trig) if (t.type === 'blocker' && inLayer(t, lk) && active(t, flags))
    for (let y = t.y0; y < t.y0 + t.h; y++) for (let x = t.x0; x < t.x0 + t.w; x++) s[y * m.w + x] = 1;
  for (const o of m.objs) {
    if (!inLayer(o, lk) || !active(o, flags)) continue;
    if (o.type === 'hide_spot' || o.type === 'noise_target' || (o.type === 'npc' && lk === 'real' && !o.patrol)) s[o.ty * m.w + o.tx] = 1;
  }
  return s;
}
const freeFn = (m, s) => (x, y) => x >= 0 && y >= 0 && x < m.w && y < m.h && !s[y * m.w + x];
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// ───── ① 可达性 ─────
console.log('① 可达性（validate 的全部状态）');
for (const { def, raw } of Object.values(maps)) {
  const r = validateAll(raw, def.check);
  if (r.errs.length) r.errs.forEach((e) => fail(`${def.id} ${e}`)); else ok(def.id);
}

// ───── ② 最窄宽度：能放下 3×3 的格子连成片，路线端点都挨着同一片 ─────
console.log('② 主要路线宽度 ≥ 3 格');
function wide(mapId, lk, name, points) {
  const { m } = maps[mapId];
  const free = freeFn(m, solidGrid(m, lk));
  const block = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!free(x + dx, y + dy)) return false; return true; };
  const comp = new Map();
  let n = 0;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    if (comp.has(y * m.w + x) || !block(x, y)) continue;
    n++; const q = [[x, y]]; comp.set(y * m.w + x, n);
    while (q.length) { const [cx, cy] = q.pop(); for (const [dx, dy] of N4) { const nx = cx + dx, ny = cy + dy; if (!comp.has(ny * m.w + nx) && block(nx, ny)) { comp.set(ny * m.w + nx, n); q.push([nx, ny]); } } }
  }
  const compsAt = ([x, y]) => { const set = new Set(); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const c = comp.get((y + dy) * m.w + x + dx); if (c) set.add(c); } return set; };
  let common = null; const narrow = [];
  for (const p of points) { const c = compsAt(p); if (!c.size) narrow.push(`(${p}) 不在任何 3×3 通道里`); common = common ? new Set([...common].filter((v) => c.has(v))) : c; }
  if (narrow.length) narrow.forEach((s) => fail(`${mapId} [${lk}] ${name}：${s}`));
  else if (!common.size) fail(`${mapId} [${lk}] ${name}：端点之间要经过 < 3 格的窄处`);
  else ok(`${mapId} [${lk}] ${name}（${points.length} 个端点）`);
}
wide('map_station_tunnel', 'real', '段 A 泵房 → 灯 1 / 岔口 1', [[50, 3], [50, 6], [45, 9], [43, 9], [38, 6]]);
wide('map_station_tunnel', 'real', '段 B 灯 2 → 白板 / 走廊两端', [[24, 6], [24, 7], [28, 8], [20, 9], [32, 9]]);
wide('map_station_tunnel', 'real', '段 C 灯 3 → 岔口 2 → 档案室门', [[16, 6], [16, 7], [12, 9], [8, 8], [3, 8]]);
wide('map_station_tunnel', 'dark', '暗面全程（灯 1 → 灯 2 → 灯 3）', [[38, 6], [33, 9], [24, 6], [19, 9], [16, 6]]);
wide('map_station_archive', 'real', '档案室全部互动点', [[3, 7], [5, 7], [6, 4], [11, 4], [8, 7], [5, 9], [11, 9], [15, 7], [18, 4], [20, 9], [22, 7]]);
wide('map_tower_pool', 'real', '西门 → 北池沿 → 红灯', [[3, 16], [7, 16], [24, 6], [24, 10], [24, 9], [20, 10], [28, 10], [13, 22], [43, 16]]);
wide('map_tower_pool', 'dark', '红灯 → 两条池沿 → 坡道 → 阀门区边缘 / 四个壁龛', [[13, 22], [13, 9], [34, 9], [34, 22], [31, 13], [25, 14], [10, 15], [37, 15], [24, 6], [24, 25]]);

// ───── ③ 出生点 ─────
console.log('③ 出生点不重叠、不压 NPC / 实心 / 出口');
for (const [id, { m }] of Object.entries(maps)) {
  const before = bad;
  const spawns = m.objs.filter((o) => o.type === 'spawn');
  const npcs = m.objs.filter((o) => o.type === 'npc');
  spawns.forEach((a, i) => {
    for (const b of spawns.slice(i + 1)) if (a.tx === b.tx && a.ty === b.ty && inLayer(a, b.layer ?? 'both')) fail(`${id} 出生点 ${a.spawn_id} 和 ${b.spawn_id} 重叠`);
    for (const n of npcs) if (a.tx === n.tx && a.ty === n.ty && inLayer(a, 'real')) fail(`${id} 出生点 ${a.spawn_id} 压在 NPC ${n.id} 上`);
    for (const lk of ['real', 'dark']) if (a.layer === lk && solidGrid(m, lk)[a.ty * m.w + a.tx]) fail(`${id} 出生点 ${a.spawn_id} 在实心格上`);
    for (const t of m.trig) if (t.type === 'exit' && a.tx >= t.x0 && a.tx < t.x0 + t.w && a.ty >= t.y0 && a.ty < t.y0 + t.h) fail(`${id} 出生点 ${a.spawn_id} 压在出口 ${t.id} 上`);
  });
  if (bad === before) ok(`${id}（${spawns.length} 个）`);
}

// ───── ④ 互动点间隔 ─────
console.log('④ 互动点间隔 ≥ 2 格');
const HOT = new Set(['inspect', 'pickup', 'device', 'hide_spot', 'noise_target', 'rest_spot', 'gate', 'echo_spot', 'door_locked', 'npc']);
for (const [id, { m }] of Object.entries(maps)) {
  const before = bad;
  for (const lk of ['real', 'dark']) {
    const hot = m.objs.filter((o) => HOT.has(o.type) && inLayer(o, lk) && !o.patrol && !(lk === 'dark' && o.type === 'npc'));
    hot.forEach((a, i) => { for (const b of hot.slice(i + 1)) if (Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty)) < 2) fail(`${id} [${lk}] ${a.id} 和 ${b.id} 挨着`); });
  }
  if (bad === before) ok(id);
}

// ───── ⑤ 离图边 ─────
console.log('⑤ 关键对象离图边 ≥ 3 格');
for (const [id, { m }] of Object.entries(maps)) {
  const before = bad;
  const near = (x, y) => x < 3 || y < 3 || x > m.w - 4 || y > m.h - 4;
  for (const o of m.objs) if ((o.type === 'gate' || o.type === 'device' || (o.type === 'inspect' && o.tier === 'key') || o.type === 'seat_goal') && near(o.tx, o.ty)) fail(`${id} ${o.id} (${o.tx},${o.ty}) 离图边 < 3`);
  for (const t of m.trig) if (t.type === 'exit' && (near(t.x0, t.y0) || near(t.x0 + t.w - 1, t.y0 + t.h - 1))) fail(`${id} 出口 ${t.id} 离图边 < 3`);
  if (bad === before) ok(id);
}

// ───── ⑥ 红灯换乘 ─────
console.log('⑥ 红灯换乘：任何走法都到得了段 C 现实层（雷恩总在过灯的队伍里）');
{
  const { m } = maps.map_station_tunnel;
  const lamps = m.objs.filter((o) => o.variant === 'red_lamp').sort((a, b) => b.tx - a.tx);  // 东 → 西：灯 1、2、3
  const sec = ['A', 'B', 'C'];
  lamps.forEach((l, i) => { if (l.section !== sec[i]) fail(`${l.id} section 应为 ${sec[i]}`); if (l.must_include !== 'char_wren') fail(`${l.id} 缺 must_include: char_wren`); });
  // 现实层三段互不连通、暗面连通
  const flood = (lk, [x, y]) => { const free = freeFn(m, solidGrid(m, lk)); const seen = new Set([y * m.w + x]); const q = [[x, y]]; while (q.length) { const [cx, cy] = q.pop(); for (const [dx, dy] of N4) { const nx = cx + dx, ny = cy + dy, k = ny * m.w + nx; if (!seen.has(k) && free(nx, ny)) { seen.add(k); q.push([nx, ny]); } } } return seen; };
  const stand = lamps.map((l) => [l.tx, l.ty + 1]);
  const key = ([x, y]) => y * m.w + x;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    if (i !== j && flood('real', stand[i]).has(key(stand[j]))) fail(`现实层段 ${sec[i]} 能直接走到段 ${sec[j]}`);
    if (!flood('dark', stand[i]).has(key(stand[j]))) fail(`暗面灯 ${i + 1} 走不到灯 ${j + 1}`);
  }
  const door = m.objs.find((o) => o.id === 'door_archive_reader');
  if (!flood('real', stand[2]).has(key([door.tx + 1, door.ty]))) fail('段 C 走不到档案室门');
  // 状态搜索：位置 = 现实段 0..2 或暗面(-1)；灯 = 剩余次数
  const start = { at: 0, ch: lamps.map((l) => Number(l.charges)), lit: [0, 0, 0] };
  const enc = (s) => `${s.at}|${s.ch}|${s.lit}`;
  const next = (s, wrenStays = false) => {
    const out = [];
    for (let i = 0; i < 3; i++) {
      if (s.at >= 0 && s.at !== i) continue;              // 现实层只能用本段的灯；暗面连通
      if (s.ch[i] <= 0) continue;
      const light = s.lit[i] ? 0 : 1;
      const ch = s.ch.slice(); ch[i]--;
      const lit = s.lit.slice(); lit[i] = 1;
      out.push({ at: s.at >= 0 ? -1 : i, ch, lit, cost: light * (T.emp?.large ?? 35), lamp: i + 1 });
    }
    return out;
  };
  const all = new Map([[enc(start), start]]);
  for (const s of all.values()) for (const n of next(s)) if (!all.has(enc(n))) all.set(enc(n), n);
  const canWin = (s, seen = new Set()) => s.at === 2 || next(s).some((n) => !seen.has(enc(n)) && (seen.add(enc(n)), canWin(n, seen)));
  const dead = [...all.values()].filter((s) => !canWin(s));
  if (dead.length) dead.forEach((s) => fail(`死局：${enc(s)}`)); else ok(`${all.size} 个状态全部能走到终点`);
  // 最费的走法：不休息、不喝汽水、西奥不标记，三盏灯全点（设计起点 ≤ 30）
  let strain = 30, over = 0;
  for (let i = 0; i < 3; i++) { strain += 35; if (strain >= 100) { over++; strain = 70; } }
  ok(`最费走法 30→三次 +35：透支 ${over} 次（过灯后跪 4 s，不失败）`);
}

// ───── ⑦ 看守 / 叠影安全窗口 ─────
console.log('⑦ 看守 / 叠影路线有安全窗口（每个起始相位都要有路线）');
const DT = 0.25;                                      // 步行 4 格/s → 一步一格
const DIR = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** 往返 / 环形路线：t 秒时的位置和朝向（端点停顿时取到达 ∪ 离开方向） */
function route(pts, speed, pause, pingpong) {
  const order = pingpong ? [...pts, ...pts.slice(1, -1).reverse()] : pts;
  const segs = order.map((a, i) => { const b = order[(i + 1) % order.length]; return { a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) }; });
  const cycle = segs.reduce((s, g) => s + g.len / speed + pause, 0);
  return { cycle, at(t) {
    let u = t % cycle;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i], p = segs[(i + segs.length - 1) % segs.length];
      const out = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]), inn = Math.atan2(p.b[1] - p.a[1], p.b[0] - p.a[0]);
      if (u < pause) return { x: s.a[0] + 0.5, y: s.a[1] + 0.5, dirs: [inn, out] };
      u -= pause;
      const dur = s.len / speed;
      if (u < dur) { const f = u / dur; return { x: s.a[0] + 0.5 + (s.b[0] - s.a[0]) * f, y: s.a[1] + 0.5 + (s.b[1] - s.a[1]) * f, dirs: [out] }; }
      u -= dur;
    }
    return { x: segs[0].a[0] + 0.5, y: segs[0].a[1] + 0.5, dirs: [0] };
  } };
}
/** 叠影：按点循环（不是往返），两点之间走寻路；同一点连写几次 = 多停几回 */
function monsterRoute(m, pts, speed, pause) {
  const solid = solidGrid(m, 'dark'), legs = [];
  const bfs = (a, b) => {
    const from = new Map([[a.join(), null]]), q = [a];
    while (q.length) {
      const c = q.shift();
      if (c.join() === b.join()) { const out = []; for (let k = c; k; k = from.get(k.join())) out.unshift(k); return out; }
      for (const [dx, dy] of N4) { const n = [c[0] + dx, c[1] + dy]; if (!from.has(n.join()) && !solid[n[1] * m.w + n[0]]) { from.set(n.join(), c); q.push(n); } }
    }
    throw new Error(`叠影走不到 (${b})`);
  };
  pts.forEach((a, i) => legs.push(bfs(a, pts[(i + 1) % pts.length])));
  const cycle = legs.reduce((s, l) => s + pause + (l.length - 1) / speed, 0);
  return { cycle, at(t) {
    let u = t % cycle;
    for (const l of legs) {
      const dur = pause + (l.length - 1) / speed;
      if (u < dur) {
        const f = Math.max(0, u - pause) * speed, i = Math.min(Math.floor(f), l.length - 1), j = Math.min(i + 1, l.length - 1), k = f - i;
        return { x: l[i][0] + 0.5 + (l[j][0] - l[i][0]) * k, y: l[i][1] + 0.5 + (l[j][1] - l[i][1]) * k, dirs: [0] };
      }
      u -= dur;
    }
    return { x: pts[0][0] + 0.5, y: pts[0][1] + 0.5, dirs: [0] };
  } };
}
function threats(m, lk, ids, monsterPause) {
  return ids.map((id) => {
    const o = m.objs.find((x) => x.id === id);
    if (!o) throw new Error(`没有对象 ${id}`);
    if (lk === 'dark') {
      const p = m.paths.find((q) => q.id === o.patrol_path);
      const pts = p.pts.map((q) => [Math.floor(q.x / 16), Math.floor(q.y / 16)]);
      return { id, kind: 'monster', ...monsterRoute(m, pts, 32 / 16, monsterPause) };
    }
    if (o.patrol) {
      const pts = String(o.patrol).split(';').map((s) => s.split(',').map(Number));
      return { id, kind: 'guard', ...route(pts, Number(o.speed ?? 40) / 16, Number(o.patrol_pause_s ?? 2), o.patrol_mode === 'pingpong') };
    }
    const seq = String(o.facing_seq).split(',');
    return { id, kind: 'guard', cycle: seq.length * 3, at: (t) => ({ x: o.tx + 0.5, y: o.ty + 0.5, dirs: [DIR[seq[Math.floor(t / 3) % seq.length]]] }) };
  });
}
// pts = [起点, 途经点…, 终点]；每个途经点和终点都要安全地停满 stay 秒
function window_(mapId, lk, name, ids, pts, { stay = 0, monsterPause = 2, safe = [] } = {}) {
  const { m } = maps[mapId];
  const solid = solidGrid(m, lk);
  const free = freeFn(m, solid);
  const hides = m.objs.filter((o) => o.type === 'hide_spot' && inLayer(o, lk)).map((o) => [o.tx, o.ty]);
  const hidden = (x, y) => hides.some(([hx, hy]) => Math.abs(hx - x) + Math.abs(hy - y) <= 1);
  const wall = m.L[`${lk}_collision`].data;
  const los = (ax, ay, bx, by) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 4) + 1; for (let i = 1; i < n; i++) { const x = Math.floor(ax + ((bx - ax) * i) / n), y = Math.floor(ay + ((by - ay) * i) / n); if (wall[y * m.w + x]) return false; } return true; };
  const th = threats(m, lk, ids, monsterPause);
  const seenAt = (x, y, t) => {
    if (hidden(x, y)) return false;
    const cx = x + 0.5, cy = y + 0.5;
    if (safe.some(([sx, sy]) => Math.hypot(cx - sx - 0.5, cy - sy - 0.5) <= 1.5)) return false;
    return th.some((g) => {
      const p = g.at(t), d = Math.hypot(cx - p.x, cy - p.y);
      if (g.kind === 'monster') return d < 28 / 16;                  // 呼吸 24 px + 余量
      if (d > T.watcher.range_tiles) return false;
      const a = Math.atan2(cy - p.y, cx - p.x);
      if (d > 0.7 && !p.dirs.some((v) => angDiff(v, a) <= (T.watcher.fov_deg / 2) * Math.PI / 180)) return false;
      return los(p.x, p.y, cx, cy);
    });
  };
  const period = Math.min(120, Math.ceil(Math.max(...th.map((g) => g.cycle)) * 3));
  const times = []; const stuck = [];
  const [from, ...goals] = pts.map(([x, y]) => y * m.w + x);
  const need = Math.round(stay / DT) + 1;          // 在途经点连续没被看见的步数
  const SPAN = goals.length * 64;
  for (let t0 = 0; t0 < period; t0++) {
    let cur = new Set(seenAt(from % m.w, Math.floor(from / m.w), t0) ? [] : [from * SPAN]);   // 状态 = 格子 × (第几个目标, 已停步数)
    let done = null;
    for (let k = 1; k <= 480 && cur.size && done === null; k++) {
      const nxt = new Set(); const seen = new Map();
      for (const st of cur) {
        const c = Math.floor(st / SPAN), stage = Math.floor((st % SPAN) / 64), held = st % 64;
        const x = c % m.w, y = Math.floor(c / m.w);
        for (const [dx, dy] of [[0, 0], ...N4]) {
          const nx = x + dx, ny = y + dy, nc = ny * m.w + nx;
          if (!free(nx, ny)) continue;
          if (!seen.has(nc)) seen.set(nc, seenAt(nx, ny, t0 + k * DT));
          if (seen.get(nc)) continue;
          let sg = stage, h = nc === goals[stage] ? held + 1 : 0;
          if (h >= need) { sg++; h = 0; if (sg === goals.length) done = k * DT; }
          if (sg < goals.length) nxt.add(nc * SPAN + sg * 64 + h);
        }
      }
      cur = nxt;
    }
    if (done === null) stuck.push(t0); else times.push(done);
  }
  const label = `${mapId.replace('map_station_', '')} [${lk}] ${name}`;
  if (stuck.length) fail(`${label}：${stuck.length}/${period} 个起始相位没有安全路线（t0=${stuck.slice(0, 8)}…）`);
  else ok(`${label}：${period} 个相位全部可行，${Math.min(...times)}～${Math.max(...times)} s`);
}
/**
 * 四人一队（跟随间距 20 px = 1.25 格）沿固定路线走，任何人进叠影 28 px 就算惊动。
 * 每 0.5 s 一个出发时机。naive = 出灯就走，不看它；要求连续能走的窗口 ≥ minWin 秒（看见它进壁龛再走，来得及）。
 */
function party_(name, id, way, minWin) {
  const { m } = maps[TUN], solid = solidGrid(m, 'dark'), [g] = threats(m, 'dark', [id], 2);
  const pts = []; // 路线按 0.25 格取样
  way.slice(1).forEach((b, i) => { const a = way[i], n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) * 4; for (let k = 0; k < n; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); });
  pts.push(way.at(-1));
  for (const [x, y] of pts) if (solid[Math.round(y) * m.w + Math.round(x)]) return fail(`${name}：路线穿墙 (${x},${y})`);
  const STEP = 1 / 16, ok_ = []; // 4 格/s → 每 1/16 s 走 0.25 格
  for (let t0 = 0; t0 < g.cycle; t0 += 0.5) {
    let good = true;
    for (let i = 0; i < pts.length + 15 && good; i++) {
      const p = g.at(t0 + i * STEP);
      for (let q = 0; q < 4 && good; q++) {
        const k = i - q * 5; // 1.25 格 = 5 个取样
        if (k < 0 || k >= pts.length) continue; // 还在灯下白洞里 / 已经到灯下
        if (Math.hypot(pts[k][0] + 0.5 - p.x, pts[k][1] + 0.5 - p.y) < 28 / 16) good = false;
      }
    }
    ok_.push(good);
  }
  let best = 0, run = 0; // 首尾相接的最长窗口
  for (const v of [...ok_, ...ok_]) { run = v ? run + 1 : 0; best = Math.max(best, Math.min(run, ok_.length)); }
  const rate = ok_.filter(Boolean).length, msg = `${name}：四人一队，出灯就走 ${rate}/${ok_.length} 个时机能过，连续窗口 ${best / 2} s（一圈 ${g.cycle} s）`;
  if (best / 2 < minWin) fail(`${msg}，要 ≥ ${minWin} s`); else ok(msg);
}
const TUN = 'map_station_tunnel';
window_(TUN, 'real', '泵房门 → 灯 1（G1）', ['npc_guard_tunnel_g1'], [[46, 9], [38, 6]], { stay: 2 });
window_(TUN, 'real', '灯 1 → 长椅 → 灯 1（G1）', ['npc_guard_tunnel_g1'], [[38, 6], [40, 11], [38, 6]], { stay: 1 });
window_(TUN, 'dark', '灯 1 → 灯 2（叠影 1）', ['afterimage_tunnel_1'], [[38, 6], [24, 6]], { stay: 2, safe: [[38, 5]] });
window_(TUN, 'dark', '灯 1 → 灯 2（叠影端点不停）', ['afterimage_tunnel_1'], [[38, 6], [24, 6]], { stay: 2, safe: [[38, 5]], monsterPause: 0 });
window_(TUN, 'real', '灯 2 → 白板 → 灯 2（G2）', ['npc_guard_tunnel_g2'], [[24, 6], [28, 8], [24, 6]], { stay: 1.5 });
window_(TUN, 'real', '灯 2 → 长椅 → 灯 2（G2）', ['npc_guard_tunnel_g2'], [[24, 6], [22, 11], [24, 6]], { stay: 1 });
window_(TUN, 'real', '灯 2 → 汽水 2 → 灯 2（G2）', ['npc_guard_tunnel_g2'], [[24, 6], [31, 12], [24, 6]], { stay: 1 });
window_(TUN, 'dark', '灯 2 → 灯 3（叠影 2）', ['afterimage_tunnel_2'], [[24, 6], [16, 6]], { stay: 2, safe: [[24, 5]] });
window_(TUN, 'dark', '灯 2 → 灯 3（叠影端点不停）', ['afterimage_tunnel_2'], [[24, 6], [16, 6]], { stay: 2, safe: [[24, 5]], monsterPause: 0 });
for (const y of [8, 9, 10]) party_(`灯 1 → 灯 2，走第 ${y} 行`, 'afterimage_tunnel_1', [[38, 6], [38, y], [24, y], [24, 6]], 2.5);
for (const y of [8, 9, 10]) party_(`灯 2 → 灯 3，走第 ${y} 行`, 'afterimage_tunnel_2', [[24, 6], [24, y], [16, y], [16, 6]], 2.5);
const G = ['npc_guard_tunnel_g3', 'npc_guard_tunnel_late', 'npc_guard_tunnel_b'];
window_(TUN, 'real', '灯 3 → 档案室门（只有门卫）', [G[0]], [[16, 6], [4, 8]], { stay: 1 });
window_(TUN, 'real', '灯 3 → 档案室门（+ B 线看守）', [G[0], G[2]], [[16, 6], [4, 8]], { stay: 1 });
window_(TUN, 'real', '灯 3 → 档案室门（+ 超时看守，不引开）', [G[0], G[1]], [[16, 6], [4, 8]], { stay: 1 });
window_(TUN, 'real', '灯 3 → 档案室门（三人都在，不引开）', G, [[16, 6], [4, 8]], { stay: 1 });

// ───── ⑧ 座位反射 ─────
console.log('⑧ 座位反射：≤ 6 格、直线不穿墙');
for (const [id, { m }] of Object.entries(maps)) {
  for (const f of m.trig.filter((t) => t.type === 'seat_fork')) {
    const goal = m.objs.find((o) => o.id === f.pull_to);
    const d = Math.hypot(goal.tx - Number(f.call_x), goal.ty - Number(f.call_y));
    const solid = solidGrid(m, 'real');
    let hit = null;
    for (let i = 0; i <= 64; i++) {
      const x = Number(f.call_x) + 0.5 + ((goal.tx - Number(f.call_x)) * i) / 64, y = Number(f.call_y) + 0.5 + ((goal.ty - Number(f.call_y)) * i) / 64;
      for (const [ox, oy] of [[-0.31, -0.18], [0.31, -0.18], [-0.31, 0.18], [0.31, 0.18]]) if (solid[Math.floor(y + oy) * m.w + Math.floor(x + ox)]) hit ??= [Math.floor(x + ox), Math.floor(y + oy)];
    }
    if (d > 6) fail(`${id} ${f.id} 要拉 ${d.toFixed(1)} 格`); else if (hit) fail(`${id} ${f.id} 直线拉过去会穿墙 (${hit})`); else ok(`${id} ${f.id} → ${goal.id}：${d.toFixed(1)} 格`);
  }
}

console.log(bad ? `\n${bad} 处不过` : '\n全部通过');
if (bad) process.exitCode = 1;
