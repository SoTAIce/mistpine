// 第三章第三批（第 8、9 段、尾声）的自检（关卡会话）。先 build_ch3.mjs、build_ch2.mjs，再：
//   node src/tools/levels/check_ch3_b3.mjs
// 查：① 可达性（validate 全部状态） ② 暗面路线最窄 3 格 ③ 出生点 ④ 互动点间隔 ⑤ 离图边
//     ⑥ 安全区：对质点在圈内、第 2 轮对质绕不过、巡逻点不在圈里
//     ⑦ 叠影：四人一队走，1 / 2 / 3 只都要有连续 ≥ 2.5 s 的出发窗口（用游戏自己的寻路，按实际逐帧走法模拟）
//     ⑧ 阀门四步任意顺序、做到一半退回检查点都能继续。任何一项不过退出码 1。
import { readFileSync } from 'node:fs';
import { parse, validateAll } from './validate.mjs';
import { findPath } from '../../world/pathfinding.ts';
import ch3Defs from './maps/ch3_index.mjs';
import outskirts from './maps/northridge_outskirts.mjs';
import grayHouse from './maps/gray_house.mjs';
import backroom from './maps/backroom.mjs';
import school from './maps/school.mjs';

const T = JSON.parse(readFileSync(new URL('../../data/tuning.json', import.meta.url), 'utf8'));
const MON = JSON.parse(readFileSync(new URL('../../data/monsters.json', import.meta.url), 'utf8'));
const DEF = (Array.isArray(MON) ? MON : MON.monsters ?? Object.values(MON)).find((d) => d.id === 'monster_afterimage') ?? MON.monster_afterimage;
const TILE = 16;
let bad = 0;
const fail = (m) => { bad++; console.log('  ✗', m); };
const ok = (m) => console.log('  ✓', m);
const load = (dir, d) => { const raw = JSON.parse(readFileSync(new URL(`../../data/maps/${dir}/${d.id}.json`, import.meta.url), 'utf8')); return { def: d, raw, m: parse(raw) }; };
const maps = {};
for (const d of ch3Defs) maps[d.id] = load('ch3', d);
for (const d of [outskirts, grayHouse, backroom, school]) maps[d.id] = load('ch1', d);

const active = (o, flags) => (!o.requires_flag || flags.has(o.requires_flag)) && !(o.skip_if_flag && flags.has(o.skip_if_flag));
const inLayer = (o, lk) => (o.layer ?? 'both') === 'both' || o.layer === lk;
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** 碰撞格：瓦片 + blocker + 躲藏点 / 噪声物件 */
function solidGrid(m, lk, flags) {
  const s = new Uint8Array(m.w * m.h);
  m.L[`${lk}_collision`].data.forEach((v, i) => { if (v) s[i] = 1; });
  for (const t of m.trig) if (t.type === 'blocker' && inLayer(t, lk) && active(t, flags))
    for (let y = t.y0; y < t.y0 + t.h; y++) for (let x = t.x0; x < t.x0 + t.w; x++) s[y * m.w + x] = 1;
  for (const o of m.objs) if (inLayer(o, lk) && active(o, flags) && (o.type === 'hide_spot' || o.type === 'noise_target')) s[o.ty * m.w + o.tx] = 1;
  return s;
}

const POOL = 'map_tower_pool';
const pm = maps[POOL].m;
const FLAGS8 = new Set(['flag_ch3_start', 'flag_ch3_fenn_met', 'flag_ch3_split', 'flag_ch3_round_1_done', 'flag_ch3_round_1_b', 'flag_ch3_round_1_x', 'flag_ch3_round_2_done', 'flag_ch3_round_2_b', 'flag_ch3_round_2_x']);
const dsolid = solidGrid(pm, 'dark', FLAGS8);

// 安全区（像素）：常亮红灯 + safe_zone（圆：对象层 radius；矩形：触发层）
const circles = [], rects = [];
for (const o of pm.objs) {
  if (o.type === 'gate' && o.id === 'lamp_red_gate_pool') circles.push({ id: o.id, x: o.tx * TILE + 8, y: o.ty * TILE + 8, r: T.gate.radius });
  if (o.type === 'safe_zone') circles.push({ id: o.id, x: o.px, y: o.py, r: Number(o.radius) });
}
for (const t of pm.trig) if (t.type === 'safe_zone') rects.push({ id: t.id, x0: t.x0 * TILE, y0: t.y0 * TILE, x1: (t.x0 + t.w) * TILE, y1: (t.y0 + t.h) * TILE });
const safePx = (x, y) => circles.some((c) => Math.hypot(c.x - x, c.y - y) <= c.r) || rects.some((r) => x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1);
const safeTile = (x, y) => safePx(x * TILE + 8, y * TILE + 8);

// ───── ① 可达性 ─────
console.log('① 可达性和出口目标（validate 的全部状态）');
for (const { def, raw } of Object.values(maps)) {
  const r = validateAll(raw, def.check);
  if (r.errs.length) r.errs.forEach((e) => fail(`${def.id} ${e}`)); else ok(def.id);
}

// ───── ② 最窄宽度 ─────
console.log('② 暗面路线宽度 ≥ 3 格');
{
  const free = (x, y) => x >= 0 && y >= 0 && x < pm.w && y < pm.h && !dsolid[y * pm.w + x];
  const block = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!free(x + dx, y + dy)) return false; return true; };
  const comp = new Set(); const q = [[13, 22]];
  if (block(13, 22)) comp.add(22 * pm.w + 13);
  while (q.length) { const [cx, cy] = q.pop(); for (const [dx, dy] of N4) { const nx = cx + dx, ny = cy + dy, k = ny * pm.w + nx; if (!comp.has(k) && block(nx, ny)) { comp.add(k); q.push([nx, ny]); } } }
  const near = ([x, y]) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (comp.has((y + dy) * pm.w + x + dx)) return true; return false; };
  // 阀门区里七根挂胶片带的柱子之间只有 2 格宽：那一块整个是安全区（没有追逐者），按例外算，只查到它边上
  const pts = [[13, 9], [34, 9], [34, 22], [31, 13], [27, 13], [24, 15], [27, 17], [10, 15], [37, 15], [24, 6], [24, 25]];
  const narrow = pts.filter((p) => !near(p));
  narrow.length ? narrow.forEach((p) => fail(`从落脚点到 (${p}) 要经过 < 3 格的窄处`)) : ok(`落脚点到两条池沿 / 坡道 / 阀门区 / 四个壁龛（${pts.length} 个端点）`);
}

// ───── ③ 出生点 ─────
console.log('③ 出生点不重叠、不压 NPC / 实心 / 出口');
for (const [id, { m }] of Object.entries(maps)) {
  const before = bad;
  const mine = (o) => id.startsWith('map_station') || id === POOL || /ch3/.test(o.spawn_id ?? '');
  const spawns = m.objs.filter((o) => o.type === 'spawn');
  spawns.forEach((a, i) => {
    for (const b of spawns.slice(i + 1)) if (a.tx === b.tx && a.ty === b.ty && inLayer(a, b.layer ?? 'both') && /flee|drain_|porch_(theo|june|felix|wren)|pool_roll|pool_return_|school_otis|backroom_gus/.test(`${a.spawn_id} ${b.spawn_id}`)) fail(`${id} 出生点 ${a.spawn_id} 和 ${b.spawn_id} 重叠`);
    if (!mine(a)) return;
    const lk = a.layer === 'dark' ? 'dark' : 'real';
    if (m.L[`${lk}_collision`].data[a.ty * m.w + a.tx]) fail(`${id} 出生点 ${a.spawn_id} 在实心格上`);
  });
  if (bad === before) ok(id);
}

// ───── ④ 互动点间隔 ─────
console.log('④ 互动点间隔 ≥ 2 格（池厅两层）');
{
  const HOT = new Set(['inspect', 'pickup', 'device', 'hide_spot', 'noise_target', 'gate', 'echo_spot', 'door_locked', 'npc', 'tune_spot', 'door_pry', 'pebble_pile', 'membrane']); // 胶片带不在这里：只在点名时由剧本轮流抬起，那时阀门件都做完了
  const before = bad;
  for (const lk of ['real', 'dark']) {
    const hot = pm.objs.filter((o) => HOT.has(o.type) && inLayer(o, lk) && o.id !== 'valve_pool' && !(lk === 'dark' && o.type === 'npc')); // valve_pool 只是进度容器，不能互动
    hot.forEach((a, i) => { for (const b of hot.slice(i + 1)) if (Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty)) < 2) fail(`[${lk}] ${a.id} 和 ${b.id} 挨着`); });
  }
  if (bad === before) ok(POOL);
}

// ───── ⑤ 离图边 ─────
console.log('⑤ 关键对象离图边 ≥ 3 格');
{
  const before = bad;
  const near = (x, y) => x < 3 || y < 3 || x > pm.w - 4 || y > pm.h - 4;
  for (const o of pm.objs) if (['gate', 'device', 'tune_spot', 'door_pry', 'membrane', 'ribbon', 'hide_spot', 'noise_target', 'safe_zone'].includes(o.type) && near(o.tx, o.ty)) fail(`${o.id} (${o.tx},${o.ty}) 离图边 < 3`);
  for (const t of pm.trig) if (['confront_node', 'checkpoint', 'roll_call_node', 'safe_zone'].includes(t.type) && (near(t.x0, t.y0) || near(t.x0 + t.w - 1, t.y0 + t.h - 1))) fail(`${t.id} 离图边 < 3`);
  if (bad === before) ok(POOL);
}

// ───── ⑥ 安全区 ─────
console.log('⑥ 安全区：对质点和点名在圈里、第 2 轮对质绕不过、巡逻点在圈外');
{
  const before = bad;
  const tiles = (t) => { const out = []; for (let y = t.y0; y < t.y0 + t.h; y++) for (let x = t.x0; x < t.x0 + t.w; x++) out.push([x, y]); return out; };
  for (const t of pm.trig.filter((t) => (t.type === 'confront_node' || t.type === 'roll_call_node') && t.layer === 'dark')) for (const [x, y] of tiles(t)) if (!safeTile(x, y)) fail(`${t.id} 的格 (${x},${y}) 不在安全区里`);
  for (const s of pm.objs.filter((o) => o.type === 'spawn' && /pool_dark|pool_roll/.test(o.spawn_id))) if (!safeTile(s.tx, s.ty)) fail(`${s.spawn_id} 不在安全区里`);
  const reach = (from, blocked) => { const seen = new Set([from[1] * pm.w + from[0]]); const q = [from]; while (q.length) { const [cx, cy] = q.pop(); for (const [dx, dy] of N4) { const nx = cx + dx, ny = cy + dy, k = ny * pm.w + nx; if (!seen.has(k) && !dsolid[k] && !blocked.has(k)) { seen.add(k); q.push([nx, ny]); } } } return seen; };
  const talk2 = pm.trig.find((t) => t.id === 'trg_pool_talk_2');
  if (reach([13, 22], new Set(tiles(talk2).map(([x, y]) => y * pm.w + x))).has(13 * pm.w + 21)) fail('不经过第 2 轮对质也能走到阀门区');
  for (const p of pm.paths) for (const q of p.pts) if (safePx(q.x, q.y)) fail(`${p.id} 的节点 (${Math.floor(q.x / TILE)},${Math.floor(q.y / TILE)}) 在安全区里`);
  if (bad === before) ok(`${circles.length} 个圆形 + ${rects.length} 个矩形`);
}

// ───── ⑦ 叠影和四人队 ─────
console.log('⑦ 四人一队（间距 1.25 格）走固定路线，任何人进叠影 28 px 就算惊动');
const SLOW = pm.trig.find((t) => t.type === 'slow_zone');
const slowAt = (x, y, on) => (on && x >= SLOW.x0 * TILE && x < (SLOW.x0 + SLOW.w) * TILE && y >= SLOW.y0 * TILE && y < (SLOW.y0 + SLOW.h) * TILE ? Number(SLOW.speed_mul) : 1);
const passable = (x, y) => x >= 0 && y >= 0 && x < pm.w && y < pm.h && !dsolid[y * pm.w + x] && !safeTile(x, y);
const STEP = 1 / 16;
/** 照 afterimage.ts 的 PATROL 逐帧走一圈：到点停 patrol_node_pause，再寻路去下一点 */
function lap(id, slow) {
  const o = pm.objs.find((x) => x.id === id);
  const path = pm.paths.find((p) => p.id === o.patrol_path);
  const nodes = path.pts.map((q) => ({ x: Math.floor(q.x / TILE), y: Math.floor(q.y / TILE) }));
  if (nodes[0].x !== o.tx || nodes[0].y !== o.ty) throw new Error(`${id} 的出生位置要等于路线第一点`);
  const out = []; const dt = STEP / 4;
  let x = o.tx * TILE + 8, y = o.ty * TILE + 8, idx = 1, pause = DEF.timers.patrol_node_pause, way = null, k = 0;
  for (; k < 4 * 16 * 200; k++) {
    if (k % 4 === 0) out.push([x, y]);
    if (pause > 0) { pause -= dt; continue; }
    const n = nodes[idx % nodes.length];
    if (!way) {
      const from = { x: Math.floor(x / TILE), y: Math.floor(y / TILE) };
      way = from.x === n.x && from.y === n.y ? [] : findPath(pm.w, pm.h, passable, from, n);
      if (!way) throw new Error(`${id} 走不到 (${n.x},${n.y})`);
      way = way.map((q) => [q.x * TILE + 8, q.y * TILE + 8]);
    }
    let move = DEF.speed.patrol * slowAt(x, y, slow) * dt;
    while (move > 0 && way.length) {
      const [nx, ny] = way[0], d = Math.hypot(nx - x, ny - y);
      if (d <= move) { x = nx; y = ny; move -= d; way.shift(); } else { x += ((nx - x) / d) * move; y += ((ny - y) / d) * move; move = 0; }
    }
    if (!way.length) {
      way = null; pause = DEF.timers.patrol_node_pause; idx++;
      if (idx % nodes.length === 1) break; // 回到第一点
    }
  }
  return out;
}
/** 队伍：领队沿 way（格）走，跟随者落后 1.25 格。lead0 = 出发时领队已经走过的格数 */
function track(way, lead0, slow) {
  const len = [0];
  for (let i = 1; i < way.length; i++) len.push(len[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]));
  const at = (s) => { let i = 1; while (i < way.length - 1 && len[i] < s) i++; const f = (s - len[i - 1]) / (len[i] - len[i - 1]); return [(way[i - 1][0] + (way[i][0] - way[i - 1][0]) * f) * TILE + 8, (way[i - 1][1] + (way[i][1] - way[i - 1][1]) * f) * TILE + 8]; };
  const total = len.at(-1);
  for (let s = 0; s <= total; s += 0.25) { const [x, y] = at(s); if (dsolid[Math.floor(y / TILE) * pm.w + Math.floor(x / TILE)]) throw new Error(`队伍路线穿墙 (${x / TILE},${y / TILE})`); }
  const frames = [];
  let s = lead0;
  for (;;) {
    const members = [];
    for (let q = 0; q < 4; q++) { const sq = Math.min(s - q * (T.move.follow_gap / TILE), total); if (sq >= 0) { const p = at(sq); if (!safePx(p[0], p[1])) members.push(p); } }
    frames.push(members);
    if (s >= total) break;
    const [x, y] = at(s);
    s = Math.min(total, s + (T.move.walk / TILE) * slowAt(x, y, slow) * STEP);
  }
  return frames;
}
/** 每 0.25 s 一个出发时机；返回最长连续可走窗口（秒，首尾相接） */
function windowOf(frames, laps, offsets) {
  const n = laps[0].length, good = [];
  for (let t0 = 0; t0 < n; t0 += 4) {
    let g = true;
    for (let i = 0; i < frames.length && g; i++) for (const [x, y] of frames[i]) {
      for (let j = 0; j < laps.length; j++) { const L = laps[j], [mx, my] = L[(t0 + i + (offsets?.[j] ?? 0)) % L.length]; if (Math.hypot(x - mx, y - my) < 28) { g = false; break; } }
      if (!g) break;
    }
    good.push(g);
  }
  let best = 0, run = 0;
  for (const v of [...good, ...good]) { run = v ? run + 1 : 0; best = Math.max(best, Math.min(run, good.length)); }
  return { win: best * 4 * STEP, total: good.filter(Boolean).length * 4 * STEP, now: good[0] };
}
const R1 = ['afterimage_pool_1a', 'afterimage_pool_1b', 'afterimage_pool_1x'];
const R2 = ['afterimage_pool_2a', 'afterimage_pool_2b', 'afterimage_pool_2x'];
const SEG = [
  { name: '第 1 段', ids: R1, routes: {
    '南池沿': { way: [[13, 22], [34, 22], [34, 13], [31, 13]], lead0: 0 },
    '北池沿': { way: [[13, 22], [13, 9], [34, 9], [34, 13], [31, 13]], lead0: 0 },
  } },
  // 第 2 段从 CH0 出发：对质面板弹出时领队刚进圈，三个跟随者还拖在坡道东边
  { name: '第 2 段', ids: R2, routes: { '坡道 → 阀门区': { way: [[34.75, 13], [31, 13], [24, 13], [22, 15], [19, 16]], lead0: 3.75 } } },
];
for (const slow of [true, false]) {
  console.log(`  —— 池底减速 ${slow ? '生效（×0.7，设计值）' : '没做'} ——`);
  for (const seg of SEG) {
    const all = seg.ids.map((id) => lap(id, slow));
    const cyc = all.map((l) => l.length * STEP);
    if (Math.max(...cyc) - Math.min(...cyc) > 0.3) fail(`${seg.name} 三只周期不一样：${cyc.map((c) => c.toFixed(1)).join(' / ')} s（节拍会错开）`);
    for (let n = 1; n <= 3; n++) {
      const laps = all.slice(0, n);
      const res = Object.entries(seg.routes).map(([name, r]) => ({ name, ...windowOf(track(r.way, r.lead0, slow), laps) }));
      const best = res.reduce((a, b) => (b.win > a.win ? b : a));
      // 节拍被打乱（被石子引过一次）时的情况：第 2、3 只错开任意相位，取最好路线里最差的一种
      let worst = Infinity;
      const offs = [];
      for (let a = 0; a < (n > 1 ? all[1].length : 1); a += 16) for (let b = 0; b < (n > 2 ? all[2].length : 1); b += 16) offs.push([0, a, b]);
      const tracks = Object.values(seg.routes).map((r) => track(r.way, r.lead0, slow));
      for (const o of offs) worst = Math.min(worst, Math.max(...tracks.map((f) => windowOf(f, laps, o).win)));
      const msg = `${seg.name} ${n} 只（一圈 ${cyc[0].toFixed(1)} s）：${res.map((r) => `${r.name} 窗口 ${r.win} s${r.now ? '、落地就能走' : ''}`).join('；')}；节拍打乱时最差 ${worst} s`;
      if (best.win < 2.5) fail(`${msg}，要 ≥ 2.5 s`);
      else if (!res.every((r) => r.win >= 2.5)) fail(`${msg}，每条路线都要 ≥ 2.5 s`);
      else ok(msg);
    }
  }
}

// ───── ⑧ 阀门 ─────
console.log('⑧ 阀门四步任意顺序');
{
  const before = bad;
  const obj = (id) => pm.objs.find((o) => o.id === id);
  const valve = pm.objs.find((o) => o.id === 'valve_pool');
  const zone = [];
  for (let y = 0; y < pm.h; y++) for (let x = 0; x < pm.w; x++) if (!dsolid[y * pm.w + x] && rects.some((r) => x * TILE >= r.x0 && x * TILE < r.x1 && y * TILE >= r.y0 && y * TILE < r.y1)) zone.push([x, y]);
  const dist = ([x, y], o) => Math.hypot(x - o.tx, y - o.ty);
  // 每一步：阀门区里要有能做这一步的站位
  const stands = {
    flag_ch3_valve_echo: zone.filter((p) => dist(p, obj('valve_echo_point')) <= Number(obj('valve_echo_point').radius_tiles)),
    flag_ch3_valve_hook: zone.filter((p) => dist(p, obj('valve_hook')) >= 2 && dist(p, obj('valve_hook')) <= 6),
    flag_ch3_valve_wheel: zone.filter((p) => p[0] === obj('valve_wheel').tx && p[1] === obj('valve_wheel').ty + 1),
    flag_ch3_valve_motor: zone.filter((p) => dist(p, obj('valve_motor')) <= 5),
  };
  const steps = String(valve.flags).split(',');
  if (steps.length !== 4 || steps.some((s) => !stands[s])) fail(`valve_pool.flags 要是四步：${steps}`);
  for (const [f, s] of Object.entries(stands)) if (!s.length) fail(`${f} 在阀门区里没有站位`);
  for (const id of ['valve_echo_point', 'valve_hook', 'valve_wheel', 'valve_motor']) {
    const o = obj(id);
    for (const k of ['requires_flag', 'skip_if_flag']) if (String(o[k] ?? '').startsWith('flag_ch3_valve')) fail(`${id} 依赖另一步：${o[k]}`);
  }
  if (!obj('pickup_pebbles_valve') || !safeTile(obj('pickup_pebbles_valve').tx, obj('pickup_pebbles_valve').ty)) fail('阀门区里要有可反复拿的石子堆');
  // 检查点：阀门区和坡道口（退回去）都能走到每个站位
  const reach = (from) => { const seen = new Set([from[1] * pm.w + from[0]]); const q = [from]; while (q.length) { const [cx, cy] = q.pop(); for (const [dx, dy] of N4) { const nx = cx + dx, ny = cy + dy, k = ny * pm.w + nx; if (!seen.has(k) && !dsolid[k]) { seen.add(k); q.push([nx, ny]); } } } return seen; };
  for (const from of [[21, 13], [31, 13]]) { const r = reach(from); for (const [f, s] of Object.entries(stands)) if (!s.some(([x, y]) => r.has(y * pm.w + x))) fail(`从 (${from}) 走不到 ${f} 的站位`); }
  if (bad === before) ok('四个站位都在粉笔圈里、互不依赖；任意顺序、任意时刻退回 cp_pool_valve / cp_pool_dark_2 都能接着做');
}

console.log(bad ? `\n${bad} 处不过` : '\n全部通过');
if (bad) process.exitCode = 1;
