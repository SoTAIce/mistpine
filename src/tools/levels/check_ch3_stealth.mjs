// 第三章第 4 段潜行自检（关卡会话）：读已生成的地图 JSON，在"看守按巡逻线走 + 探照灯来回扫 + 躲藏点豁免"的假设下，
// 用 时间×格子 的搜索验证：从出生点到目标格，是否存在"全程不被看见"的路线；最快多久；从任意起始相位出发都行吗。
//   node src/tools/levels/check_ch3_stealth.mjs [mapId=map_northridge_outskirts] [flags=flag_ch3_start] [from=spawn_ch3_east_gate] [to=32,6] [pry=2]
// 规则（机制 ch3_mechanics §12）：看守扇形 60°、射程 5 格、需视线；巡逻速度 40 px/s（2.5 格/s），端点停 patrol_pause_s；
// 站在躲藏点上或紧挨着躲藏点（4 邻）的人不在判定里；探照灯 28°（half_angle 14）、射程 range_tiles、三角波摆动；
// 玩家步行 4 格/s；撬门 pry_s 秒内要求目标格无人看见，且所有看守离目标 > noise_radius（64 px = 4 格）。
// 保守假设：看守在端点停顿时，朝向取"到达方向 ∪ 离开方向"；探照灯 LOS 从 pivot 起忽略它所在的实心区。
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from './validate.mjs';

const [mapId = 'map_northridge_outskirts', flagStr = 'flag_ch3_start', fromId = 'spawn_ch3_east_gate', toStr = '32,6', pryStr = '2'] = process.argv.slice(2);
const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'maps');
const file = ['ch3', 'ch2', 'ch1'].map((d) => join(DATA, d, `${mapId}.json`)).find((f) => { try { readFileSync(f); return true; } catch { return false; } });
const map = JSON.parse(readFileSync(file, 'utf8'));
const m = parse(map);
const flags = new Set(flagStr.split(',').filter(Boolean));
const active = (o) => (!o.requires_flag || flags.has(o.requires_flag)) && !(o.skip_if_flag && flags.has(o.skip_if_flag)) && !(o.hide_if_flag && flags.has(o.hide_if_flag));
const LK = 'real';
const [TX, TY] = toStr.split(',').map(Number);
const PRY = Number(pryStr);

// ── 碰撞 ──
const W = m.w, H = m.h;
const solid = new Uint8Array(W * H);
const colL = m.L[`${LK}_collision`].data;
for (let i = 0; i < W * H; i++) if (colL[i]) solid[i] = 1;
for (const b of m.trig) if (b.type === 'blocker' && active(b) && (!b.layer || b.layer === LK)) for (let y = b.y0; y < b.y0 + b.h; y++) for (let x = b.x0; x < b.x0 + b.w; x++) solid[y * W + x] = 1;
const hides = m.objs.filter((o) => o.type === 'hide_spot' && active(o) && (o.layer ?? 'both') !== 'dark');
const hideCells = new Set(hides.map((o) => o.ty * W + o.tx));
const walkSolid = solid.slice();
for (const o of m.objs) if (active(o) && (o.layer ?? 'both') !== 'dark' && (o.type === 'hide_spot' || o.type === 'noise_target' || o.type === 'npc')) walkSolid[o.ty * W + o.tx] = 1;
// 视线：和游戏的 WorldMap.lineClear 一样，只有墙和标了 blocks_sight 的 blocker / 躲藏点挡
const losSolid = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) if (colL[i]) losSolid[i] = 1;
for (const b of m.trig) if (b.type === 'blocker' && b.blocks_sight === true && active(b) && (!b.layer || b.layer === LK)) for (let y = b.y0; y < b.y0 + b.h; y++) for (let x = b.x0; x < b.x0 + b.w; x++) losSolid[y * W + x] = 1;
for (const o of hides) if (o.blocks_sight === true) losSolid[o.ty * W + o.tx] = 1;
const hidden = (x, y) => hideCells.has(y * W + x) || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => hideCells.has((y + dy) * W + x + dx));

function losClear(ax, ay, bx, by, skipOriginSolid) { // 单位：格（浮点，格中心）
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 4) + 1;
  let leftOrigin = !skipOriginSolid;
  for (let i = 1; i < n; i++) {
    const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n;
    const c = Math.floor(y) * W + Math.floor(x);
    if (!losSolid[c]) { leftOrigin = true; continue; }
    if (!leftOrigin) continue;
    if (Math.floor(x) === Math.floor(bx) && Math.floor(y) === Math.floor(by)) continue;
    return false;
  }
  return true;
}

// ── 看守 ──
const guards = m.objs.filter((o) => o.type === 'npc' && o.watcher && o.patrol && active(o)).map((o) => {
  const pts = String(o.patrol).split(';').map((s) => s.split(',').map(Number));
  const speed = (Number(o.speed ?? 40)) / 16, pause = Number(o.patrol_pause_s ?? 2), mode = o.patrol_mode ?? 'loop';
  const order = mode === 'pingpong' ? [...pts, ...pts.slice(1, -1).reverse()] : pts;
  const segs = order.map((a, i) => { const b = order[(i + 1) % order.length]; return { a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) }; });
  const cycle = segs.reduce((s, g) => s + g.len / speed + pause, 0);
  return { id: o.id, segs, speed, pause, cycle, fov: Number(o.fov_deg ?? 60), range: 5 };
});
function guardAt(g, t) { // → { x, y, dirs:[弧度...] }（格中心坐标）
  let u = ((t % g.cycle) + g.cycle) % g.cycle;
  for (let i = 0; i < g.segs.length; i++) {
    const s = g.segs[i], prev = g.segs[(i + g.segs.length - 1) % g.segs.length];
    const dur = s.len / g.speed;
    const dOut = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]), dIn = Math.atan2(prev.b[1] - prev.a[1], prev.b[0] - prev.a[0]);
    if (u < g.pause) return { x: s.a[0] + 0.5, y: s.a[1] + 0.5, dirs: [dIn, dOut] };   // 端点停顿：到达方向 ∪ 离开方向
    u -= g.pause;
    if (u < dur) { const f = u / dur; return { x: s.a[0] + 0.5 + (s.b[0] - s.a[0]) * f, y: s.a[1] + 0.5 + (s.b[1] - s.a[1]) * f, dirs: [dOut] }; }
    u -= dur;
  }
  return { x: g.segs[0].a[0] + 0.5, y: g.segs[0].a[1] + 0.5, dirs: [0] };
}
const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// ── 探照灯 ──
const lights = m.objs.filter((o) => o.type === 'searchlight' && active(o)).map((o) => {
  const [px, py] = String(o.pivot).split(',').map(Number); const [a0, a1] = String(o.sweep).split(',').map(Number);
  return { id: o.id, px: px + 0.5, py: py + 0.5, a0, a1, T: Number(o.sweep_period_s ?? 6), range: Number(o.range_tiles ?? 6), half: Number(o.half_angle_deg ?? 14), skip: !!o.los_from_solid_origin };
});
const lightAngle = (l, t) => { const u = (((t % (2 * l.T)) + 2 * l.T) % (2 * l.T)) / l.T; const f = u <= 1 ? u : 2 - u; return l.a0 + (l.a1 - l.a0) * f; };

const DT = 0.25; // 玩家 4 格/s → 每步 1 格
/** t 时刻，站在 (x,y) 的玩家会被谁看见（返回 null 或看守 id） */
function seenBy(x, y, t) {
  if (hidden(x, y)) return null;
  const cx = x + 0.5, cy = y + 0.5;
  for (const g of guards) {
    const p = guardAt(g, t); const d = Math.hypot(cx - p.x, cy - p.y);
    if (d > g.range) continue;
    const ang = Math.atan2(cy - p.y, cx - p.x);
    if (d > 0.7 && !p.dirs.some((a) => angDiff(a, ang) <= (g.fov / 2) * Math.PI / 180)) continue;
    if (losClear(p.x, p.y, cx, cy, false)) return g.id;
  }
  for (const l of lights) {
    const d = Math.hypot(cx - l.px, cy - l.py); if (d > l.range) continue;
    const ang = (Math.atan2(cy - l.py, cx - l.px) * 180) / Math.PI;
    const beam = lightAngle(l, t);
    if (Math.abs(((ang - beam + 540) % 360) - 180) > l.half) continue;
    if (losClear(l.px, l.py, cx, cy, l.skip)) return l.id;
  }
  return null;
}
const guardNear = (x, y, t, r) => guards.some((g) => { const p = guardAt(g, t); return Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) <= r; });

// ── 搜索 ──
const spawn = m.objs.find((o) => o.type === 'spawn' && o.spawn_id === fromId);
if (!spawn) { console.error('没有出生点', fromId); process.exit(2); }
const SX = spawn.tx, SY = spawn.ty;
const noiseR = 64 / 16 + 0.5;
const maxCycle = Math.max(1, ...guards.map((g) => g.cycle), ...lights.map((l) => 2 * l.T));
const HORIZON = Math.round(240 / DT);
const idx = (x, y) => y * W + x;
// 预算每个 (格, 步) 的曝光，按需缓存
const expoCache = new Map();
const exposed = (x, y, k, t0) => { const key = ((k * 977 + idx(x, y)) * 131) + Math.round(t0 * 4); let v = expoCache.get(key); if (v === undefined) { v = seenBy(x, y, t0 + k * DT) !== null; expoCache.set(key, v); } return v; };

function runFrom(t0) {
  let cur = new Set([idx(SX, SY)]);
  if (exposed(SX, SY, 0, t0)) return { ok: false, why: '出生点就被看见' };
  for (let k = 1; k <= HORIZON; k++) {
    const next = new Set();
    for (const c of cur) {
      const x = c % W, y = Math.floor(c / W);
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        if ((dx || dy) && walkSolid[idx(nx, ny)]) continue;
        if (!(dx || dy) && walkSolid[idx(nx, ny)]) continue;
        if (exposed(nx, ny, k, t0)) continue;
        next.add(idx(nx, ny));
      }
    }
    cur = next;
    if (!cur.size) return { ok: false, why: `第 ${k * DT}s 全部被看见` };
    if (cur.has(idx(TX, TY))) {
      // 撬门窗口：站住 PRY 秒，无人看见，所有看守离目标 > 噪声半径
      let ok = true;
      for (let j = 0; j <= Math.round(PRY / DT) && ok; j++) if (exposed(TX, TY, k + j, t0) || guardNear(TX, TY, t0 + (k + j) * DT, noiseR)) ok = false;
      if (ok) return { ok: true, t: k * DT };
    }
  }
  return { ok: false, why: '时限内到不了' };
}

console.log(`${mapId} flags=[${[...flags]}] 起点 ${fromId} (${SX},${SY}) → 目标 (${TX},${TY})，撬门 ${PRY}s；看守 ${guards.map((g) => `${g.id} 周期 ${g.cycle.toFixed(1)}s`).join('，') || '无'}；探照灯 ${lights.map((l) => l.id).join(',') || '无'}`);
// 无障碍最短路
{
  const dist = new Int32Array(W * H).fill(-1); dist[idx(SX, SY)] = 0; const q = [idx(SX, SY)];
  for (let i = 0; i < q.length; i++) { const c = q[i]; const x = c % W, y = Math.floor(c / W); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || walkSolid[idx(nx, ny)] || dist[idx(nx, ny)] >= 0) continue; dist[idx(nx, ny)] = dist[c] + 1; q.push(idx(nx, ny)); } }
  const d = dist[idx(TX, TY)];
  console.log(`最短路（忽略看守）：${d} 格 = ${(d / 4).toFixed(1)} s 纯走（机制 §1.3 要求 ≤ 35 s）${d < 0 ? ' ✗ 到不了' : ''}`);
}
if (process.env.PROBE !== undefined) { // PROBE=<秒> 打印该时刻的曝光图（# 墙，. 安全，X 被看见，H 躲藏豁免，G 看守）
  for (const t of String(process.env.PROBE).split(',').map(Number)) {
    console.log(`--- t=${t}s ` + guards.map((g) => { const p = guardAt(g, t); return `${g.id}@(${p.x.toFixed(1)},${p.y.toFixed(1)}) 朝 ${p.dirs.map((a) => Math.round((a * 180) / Math.PI)).join('/')}°`; }).join(' ') + lights.map((l) => ` ${l.id} 角 ${lightAngle(l, t).toFixed(0)}°`).join(''));
    for (let y = 0; y < H; y++) { let r = ''; for (let x = 0; x < W; x++) { const g = guards.some((q) => { const p = guardAt(q, t); return Math.floor(p.x) === x && Math.floor(p.y) === y; }); r += g ? 'G' : walkSolid[idx(x, y)] ? (hideCells.has(idx(x, y)) ? 'h' : '#') : hidden(x, y) ? 'H' : seenBy(x, y, t) ? 'X' : '.'; } console.log(String(y).padStart(2) + ' ' + r); }
  }
}
const res = [];
for (let t0 = 0; t0 < maxCycle * 2; t0 += 1) res.push({ t0, ...runFrom(t0) });
const bad = res.filter((r) => !r.ok);
const good = res.filter((r) => r.ok).map((r) => r.t);
console.log(`起始相位 ${res.length} 个（每 1 s 一个）：全程不被看见可行 ${good.length} 个；最快 ${Math.min(...good)} s，最慢 ${Math.max(...good)} s，平均 ${(good.reduce((a, b) => a + b, 0) / good.length).toFixed(1)} s`);
if (bad.length) { console.log('不可行的起始相位：', bad.map((b) => `${b.t0}s(${b.why})`).join('；')); process.exitCode = 1; }
