// 生成后自检：可达性（BFS）、对象是否落在能交互的位置、巡逻路线是否穿墙/进安全区、出口是否可达。
// 不依赖 Phaser，直接读生成的 Tiled JSON。规则数值取 src/data/tuning.json、systems.md §0.1。
import { readFileSync } from 'node:fs';

const T = JSON.parse(readFileSync(new URL('../../data/tuning.json', import.meta.url), 'utf8'));
const GATE_R = T.gate.radius; // 24
const MON_HW = 7, MON_HH = 4; // 叠影碰撞框 14×8（systems §0.1）

function props(list) { const o = {}; for (const p of list ?? []) { let v = p.value; if (typeof v === 'string' && /^\s*[[{]/.test(v)) { try { v = JSON.parse(v); } catch { /* */ } } o[p.name] = v; } return o; }

export function parse(map) {
  const L = Object.fromEntries(map.layers.map((l) => [l.name, l]));
  const objs = L.objects.objects.map((o) => ({ ...props(o.properties), type: o.type, px: o.x, py: o.y, tx: Math.floor(o.x / 16), ty: Math.floor(o.y / 16) }));
  const trig = L.triggers.objects.map((o) => ({ ...props(o.properties), type: o.type, x0: o.x / 16, y0: o.y / 16, w: o.width / 16, h: o.height / 16 }));
  const paths = L.paths.objects.map((o) => ({ id: o.name, pts: o.polyline.map((q) => ({ x: o.x + q.x, y: o.y + q.y })), loop: props(o.properties).loop !== false, routed: !!props(o.properties).routed }));
  return { w: map.width, h: map.height, L, objs, trig, paths, mp: props(map.properties) };
}

const exists = (o, lk) => (o.layer ?? 'both') === 'both' || o.layer === lk;

export function validate(map, opts = {}) {
  const m = parse(map);
  const errs = [], warns = [];
  const id = m.mp.id;
  const played = opts.played ?? ['real', 'dark'];
  // 状态旗：requires_flag 不在 flags 里 / skip_if_flag(hide_if_flag) 在 flags 里的对象视为"这个状态下不存在"
  const flags = new Set(opts.flags ?? []);
  const active = (o) => (!o.requires_flag || flags.has(o.requires_flag)) && !(o.skip_if_flag && flags.has(o.skip_if_flag)) && !(o.hide_if_flag && flags.has(o.hide_if_flag));
  const blockerAt = (lk, x, y) => m.trig.some((t) => t.type === 'blocker' && active(t) && (!t.layer || t.layer === lk) && x >= t.x0 && x < t.x0 + t.w && y >= t.y0 && y < t.y0 + t.h);
  const solidTile = (lk, x, y) => x < 0 || y < 0 || x >= m.w || y >= m.h || m.L[`${lk}_collision`].data[y * m.w + x] !== 0;
  const objBlocks = (lk, x, y, forReach) => m.objs.some((o) => {
    if (!exists(o, lk) || o.tx !== x || o.ty !== y || !active(o)) return false;
    if (o.type === 'door' || o.type === 'door_pry') return !forReach && !o.open;
    if (o.type === 'door_locked') return !(forReach && o.event_open) && !o.open;
    return o.type === 'hide_spot' || o.type === 'noise_target' || (o.type === 'npc' && lk === 'real');
  });
  const pass = (lk, x, y, forReach = true) => !solidTile(lk, x, y) && !blockerAt(lk, x, y) && !objBlocks(lk, x, y, forReach);

  for (const lk of played) {
    // BFS 起点：本层可用的出生点 / 红光点
    const starts = m.objs.filter((o) => (o.type === 'spawn' && (opts.starts?.[lk] ?? []).includes(o.spawn_id)) || (o.type === 'gate' && lk === 'dark' && (opts.gateStarts ?? true)));
    const seen = new Uint8Array(m.w * m.h);
    const q = [];
    for (const s of starts) { if (pass(lk, s.tx, s.ty)) { seen[s.ty * m.w + s.tx] = 1; q.push([s.tx, s.ty]); } else errs.push(`[${lk}] 起点 ${s.spawn_id ?? s.id} 在实心格上`); }
    while (q.length) {
      const [x, y] = q.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h || seen[ny * m.w + nx] || !pass(lk, nx, ny)) continue;
        seen[ny * m.w + nx] = 1; q.push([nx, ny]);
      }
    }
    const reach = (x, y) => x >= 0 && y >= 0 && x < m.w && y < m.h && seen[y * m.w + x] === 1;
    const near = (x, y) => reach(x, y) || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => reach(x + dx, y + dy));
    for (const o of m.objs) {
      if (!exists(o, lk) || !active(o) || ['monster', 'spawn', 'prop'].includes(o.type) || o.unreachable_ok) continue;
      if (opts.skip?.[lk]?.includes(o.id)) continue;
      if (!near(o.tx, o.ty)) (o.optional_reach ? warns : errs).push(`[${lk}] ${o.type} ${o.id} 不可达 (${o.tx},${o.ty})`);
    }
    for (const s of m.objs.filter((o) => o.type === 'spawn' && (o.layer === undefined || exists(o, lk)) && (opts.spawnCheck?.[lk] ?? []).includes(o.spawn_id))) {
      if (!reach(s.tx, s.ty)) errs.push(`[${lk}] 出生点 ${s.spawn_id} 不可达`);
    }
    for (const t of m.trig) {
      if (t.layer && t.layer !== lk) continue;
      if (t.type === 'blocker' || t.type === 'env' || (t.type !== 'exit' && !active(t)) || (!active(t) && /flag_ch2/.test((t.requires_flag ?? '') + (t.skip_if_flag ?? '')))) continue;
      let any = false;
      for (let y = t.y0; y < t.y0 + t.h; y++) for (let x = t.x0; x < t.x0 + t.w; x++) if (reach(x, y)) any = true;
      if (!any && !(t.layer === undefined && played.length > 1 && t.only_one_layer)) {
        const msg = `[${lk}] 触发区 ${t.id ?? t.cp_id} (${t.type}) 本层不可达`;
        if (t.type === 'exit' && !(opts.exitLayers?.[t.id] ?? played).includes(lk)) continue;
        if (t.type !== 'exit' && t.layer === undefined) { warns.push(msg); continue; }
        errs.push(msg);
      }
    }
    if (opts.stats) opts.stats[lk] = seen.reduce((a, b) => a + b, 0);
  }

  // 巡逻路线：节点可通行、线段不穿墙（按叠影碰撞框）、节点不在安全区内
  const safe = m.objs.filter((o) =>
    ((o.type === 'lamp' || o.type === 'lamp_faulty') && o.state === 'on' && (o.layer === 'dark' || o.layer === 'both' || o.sync === 'real_to_dark'))
    || (o.type === 'gate' && (o.state === 'open' || o.state === 'unstable'))).map((o) => ({ x: o.px, y: o.py, r: o.type === 'gate' ? GATE_R : Number(o.radius ?? 48), id: o.id }));
  const boxSolid = (x, y) => {
    for (const [ox, oy] of [[-MON_HW, -MON_HH], [MON_HW - 0.01, -MON_HH], [-MON_HW, MON_HH - 0.01], [MON_HW - 0.01, MON_HH - 0.01]]) {
      const tx = Math.floor((x + ox) / 16), ty = Math.floor((y + oy) / 16);
      if (solidTile('dark', tx, ty) || objBlocks('dark', tx, ty, false)) return true;
    }
    return false;
  };
  for (const p of m.paths) {
    if (p.id.includes('_ref_') || p.id.startsWith('search_node_')) continue; // 参考路线 / 搜查点，不是巡逻路线 // 参考路线（给程序脚本看的），不是巡逻路线
    const segs = p.pts.map((a, i) => [a, p.pts[(i + 1) % p.pts.length]]).slice(0, p.loop ? p.pts.length : p.pts.length - 1);
    for (const [a, b] of segs) {
      // routed：两点之间会拐弯，按寻路走（游戏里本来就这样），这里只查两头站不站得住；走不走得到由 check_ch3_b2 查
      if (p.routed) { for (const q of [a, b]) if (boxSolid(q.x, q.y)) errs.push(`路线 ${p.id} 的点在墙里 @(${(q.x / 16).toFixed(1)},${(q.y / 16).toFixed(1)})`); continue; }
      const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / 4));
      for (let i = 0; i <= n; i++) {
        const x = a.x + ((b.x - a.x) * i) / n, y = a.y + ((b.y - a.y) * i) / n;
        if (boxSolid(x, y)) { errs.push(`路线 ${p.id} 穿墙 @(${(x / 16).toFixed(1)},${(y / 16).toFixed(1)})`); break; }
      }
    }
    for (const a of p.pts) for (const z of safe) if (Math.hypot(a.x - z.x, a.y - z.y) < z.r + MON_HW) errs.push(`路线 ${p.id} 节点 (${a.x / 16 - 0.5},${a.y / 16 - 0.5}) 在安全区 ${z.id} 内`);
  }
  for (const o of m.objs.filter((x) => x.type === 'monster')) {
    if (!m.paths.find((p) => p.id === o.patrol_path)) errs.push(`叠影 ${o.id} 的路线 ${o.patrol_path} 不存在`);
  }
  // 出口目标
  for (const t of m.trig.filter((x) => x.type === 'exit')) if (!t.to_map || !t.to_spawn) errs.push(`出口 ${t.id} 缺 to_map/to_spawn`);
  return { id, errs, warns };
}

/** ASCII 预览：地形 + 对象首字母（调试用） */
export function preview(map, lk, gridRows) {
  const m = parse(map);
  const rows = gridRows.map((r) => [...r]);
  const ch = { spawn: '@', door: '+', door_locked: 'X', door_frame_dark: '/', hide_spot: 'H', gate: 'G', lamp: '*', lamp_faulty: '!', switch: 's', noise_target: 'N', pickup: '$', inspect: '?', photo_spot: 'C', burn_spot: 'K', echo_spot: 'e', npc: '&', monster: 'Z', pebble_pile: 'p', checkpoint: 'k', exit: '>' };
  for (const o of m.objs) if (exists(o, lk) && rows[o.ty]) rows[o.ty][o.tx] = ch[o.type] ?? 'o';
  for (const p of m.paths) for (const a of p.pts) { const x = Math.floor(a.x / 16), y = Math.floor(a.y / 16); if (lk === 'dark' && rows[y][x] !== 'Z') rows[y][x] = 'z'; }
  return rows.map((r, i) => `${String(i).padStart(2)} ${r.join('')}`).join('\n');
}

/**
 * 多状态自检：def.check.variants = [{ name, flags, ...覆盖项 }]，每个状态各跑一遍 validate（比如第一章状态 / 第二章状态 / 货车撤走后）。
 * 没有 variants 时等同 validate。
 */
export function validateAll(map, check = {}) {
  const { variants, ...base } = check;
  if (!variants?.length) { const stats = {}; const r = validate(map, { ...base, stats }); r.stats = stats; return r; }
  const out = { id: undefined, errs: [], warns: [] };
  for (const v of variants) {
    const { name, ...ov } = v;
    const stats = {};
    const r = validate(map, { ...base, ...ov, stats });
    out.id = r.id;
    for (const e of r.errs) out.errs.push(`〈${name}〉${e}`);
    for (const w of r.warns) out.warns.push(`〈${name}〉${w}`);
    out.stats ??= {}; Object.assign(out.stats, Object.fromEntries(Object.entries(stats).map(([k, n]) => [k, Math.max(n, out.stats[k] ?? 0)])));
  }
  return out;
}
