// 目标指引核对（关卡会话）：箭头是从角色直线指向目标（或通往目标地图的出口），
// 这里对每个目标的每一步、取一个真实的出发位置，用 BFS 算实际走法，比较"箭头方向"和"实际先往哪走"。
// 夹角大于 90° 的标 ✗（箭头会把人往反方向带），45°–90° 标 △。
//   node src/tools/levels/check_guides.mjs
import { readFileSync } from 'node:fs';

const root = new URL('../../data/', import.meta.url);
const objectives = JSON.parse(readFileSync(new URL('objectives.json', root), 'utf8'));
const maps = {};
const readMap = (id) => { try { return readFileSync(new URL(`maps/ch1/${id}.json`, root), 'utf8'); } catch { return readFileSync(new URL(`maps/ch2/${id}.json`, root), 'utf8'); } };
const load = (id) => (maps[id] ??= parse(JSON.parse(readMap(id))));
/** 当前核对状态的 flag（第二章：blocker / requires_flag / skip_if_flag 参与可达性） */
let FLAGS = new Set();
const present = (o) => (!o.p.requires_flag || FLAGS.has(o.p.requires_flag)) && !(o.p.skip_if_flag && FLAGS.has(o.p.skip_if_flag));

function props(list) { const o = {}; for (const p of list ?? []) o[p.name] = p.value; return o; }
function parse(m) {
  const L = Object.fromEntries(m.layers.map((l) => [l.name, l]));
  const objs = [];
  for (const l of m.layers) for (const o of l.objects ?? []) {
    const p = props(o.properties);
    objs.push({ id: p.id ?? p.cp_id ?? p.spawn_id ?? o.name, type: o.type, layer: p.layer ?? 'both', x: (o.x + (o.width || 0) / 2) / 16, y: (o.y + (o.height || 0) / 2) / 16, w: (o.width || 0) / 16, h: (o.height || 0) / 16, p, group: l.name });
  }
  return { w: m.width, h: m.height, L, objs };
}
const find = (m, id) => m.objs.find((o) => o.id === id && o.group !== 'paths');

function solid(m, lk, x, y) {
  if (x < 0 || y < 0 || x >= m.w || y >= m.h) return true;
  if (m.L[`${lk}_collision`].data[y * m.w + x]) return true;
  if (m.objs.some((o) => o.type === 'blocker' && (o.layer === 'both' || o.layer === lk) && present(o) && x >= o.x - o.w / 2 && x < o.x + o.w / 2 && y >= o.y - o.h / 2 && y < o.y + o.h / 2)) return true;
  return m.objs.some((o) => (o.layer === 'both' || o.layer === lk) && present(o) && Math.floor(o.x) === x && Math.floor(o.y) === y
    && (o.type === 'hide_spot' || o.type === 'noise_target' || (o.type === 'npc' && lk === 'real') || (o.type === 'door_locked' && !o.p.event_open && !o.p.open)));
}

/** BFS 到目标格（目标本身实心时到它旁边任意一格）；返回路径 */
function route(m, lk, from, to) {
  const key = (x, y) => y * m.w + x;
  const goal = (x, y) => (Math.abs(x - to.x) + Math.abs(y - to.y)) <= (solid(m, lk, to.x, to.y) ? 1 : 0);
  const prev = new Map([[key(from.x, from.y), null]]);
  const q = [from];
  let end = null;
  while (q.length) {
    const c = q.shift();
    if (goal(c.x, c.y)) { end = c; break; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { x: c.x + dx, y: c.y + dy };
      if (prev.has(key(n.x, n.y)) || solid(m, lk, n.x, n.y)) continue;
      prev.set(key(n.x, n.y), c); q.push(n);
    }
  }
  if (!end) return null;
  const path = []; for (let c = end; c; c = prev.get(key(c.x, c.y))) path.unshift(c);
  return path;
}

/** 出口：当前地图上通往 targetMap 的出口触发区中心（只看直接相连的） */
function exitToward(mapId, targetMap) {
  const m = load(mapId);
  const e = m.objs.find((o) => o.type === 'exit' && o.p.to_map === targetMap);
  return e ? { x: e.x, y: e.y } : null;
}

const deg = (a) => (a * 180) / Math.PI;
function check(label, mapId, lk, start, obj, step) {
  const o = objectives[obj];
  const st = step == null ? null : o.steps[step];
  const tMap = st?.map ?? o.target.map, tObj = st?.object ?? o.target.object;
  const m = load(mapId);
  let goal;
  if (tMap === mapId) { const t = find(m, tObj); if (!t) return console.log(`✗ ${label}：${tMap} 里没有 ${tObj}`); goal = { x: t.x, y: t.y }; }
  else { goal = exitToward(mapId, tMap) ?? exitToward(mapId, 'map_main_street'); }
  const from = { x: start[0], y: start[1] };
  const g = { x: Math.floor(goal.x), y: Math.floor(goal.y) };
  const path = route(m, lk, from, g);
  if (!path) return console.log(`✗ ${label}：从 (${start}) 走不到 ${tObj}@(${g.x},${g.y})`);
  const k = Math.min(path.length - 1, 4);
  const arrow = Math.atan2(goal.y - (from.y + 0.5), goal.x - (from.x + 0.5));
  const walk = Math.atan2(path[k].y - from.y, path[k].x - from.x);
  let d = Math.abs(deg(arrow - walk)); if (d > 180) d = 360 - d;
  const mark = d > 90 ? '✗' : d > 45 ? '△' : '✓';
  const text = st?.text ?? o.text;
  console.log(`${mark} ${label.padEnd(30)} 「${text}」 → ${tMap === mapId ? tObj : '出口→' + tMap} 路程 ${path.length - 1} 格，箭头与实际走向差 ${d.toFixed(0)}°`);
}

// [说明, 所在地图, 层, 出发格, 目标, 第几步]
const cases = [
  ['序章①', 'map_school', 'real', [23, 17], 'obj_prologue', 0],
  ['序章②', 'map_school', 'real', [21, 15], 'obj_prologue', 1],
  ['序章③', 'map_school', 'real', [21, 17], 'obj_prologue', 2],
  ['1 后屋', 'map_backroom', 'real', [6, 3], 'obj_leave_backroom', null],
  ['2 主街→照相馆', 'map_main_street', 'real', [6, 7], 'obj_find_out', 0],
  ['2 照相馆里', 'map_photo_shop', 'real', [9, 9], 'obj_find_out', 0],
  ['2 出照相馆→文件夹', 'map_photo_shop', 'real', [9, 5], 'obj_find_out', 1],
  ['2 主街→文件夹', 'map_main_street', 'real', [18, 7], 'obj_find_out', 1],
  ['2 说服警长', 'map_main_street', 'real', [51, 7], 'obj_find_out', 2],
  ['3 主街→格雷家', 'map_main_street', 'real', [49, 7], 'obj_visit_gray_house', null],
  ['3 进格雷家', 'map_gray_house', 'real', [37, 21], 'obj_visit_gray_house', null],
  ['3 拍卧室', 'map_gray_house', 'real', [17, 12], 'obj_photo_ezra_room', null],
  ['4.1 主街→学校', 'map_main_street', 'real', [6, 7], 'obj_enter_school', 0],
  ['4.1 前院→奥蒂斯', 'map_school', 'real', [2, 32], 'obj_enter_school', 0],
  ['4.1 侧门溜进(体育馆侧面)', 'map_school', 'real', [40, 31], 'obj_enter_school', 0],
  ['4.1 放行后→正门', 'map_school', 'real', [25, 29], 'obj_enter_school', 1],
  ['4.2 暗房', 'map_school', 'real', [23, 17], 'obj_school_darkroom', null],
  ['4.3① 暗面暗房', 'map_school', 'dark', [24, 16], 'obj_school_dark', 0],
  ['4.3② 南走廊', 'map_school', 'dark', [23, 21], 'obj_school_dark', 1],
  ['4.3③ 长走廊起点', 'map_school', 'dark', [5, 9], 'obj_school_dark', 2],
  ['4.3④ 读完黑板', 'map_school', 'dark', [45, 3], 'obj_school_dark', 3],
  ['4.4 追逐', 'map_school', 'dark', [46, 12], 'obj_school_dark', 4],
  ['5① 出暗房(现实)', 'map_school', 'real', [24, 16], 'obj_develop', 0],
  ['5① 走廊上', 'map_school', 'real', [23, 20], 'obj_develop', 0],
  ['5② 出了教学楼', 'map_school', 'real', [27, 29], 'obj_develop', 1],
  ['5② 主街→照相馆', 'map_main_street', 'real', [61, 10], 'obj_develop', 1],
  ['5③ 交完胶卷→后屋', 'map_photo_shop', 'real', [9, 5], 'obj_develop', 2],
  ['5③ 主街→后屋', 'map_main_street', 'real', [18, 7], 'obj_develop', 2],
  ['5 补拍(主街)', 'map_main_street', 'real', [6, 7], 'obj_retake_photos', 0],
  ['5 补拍完→后屋', 'map_photo_shop', 'real', [9, 5], 'obj_retake_photos', 1],
  ['5 线索板', 'map_backroom', 'real', [3, 9], 'obj_decode', null],
  ['6 主街→松林', 'map_main_street', 'real', [6, 7], 'obj_go_northridge', null],
  ['6.1 松林南口', 'map_forest_edge', 'real', [23, 33], 'obj_go_northridge', null],
  ['6.1 去小屋', 'map_forest_edge', 'real', [23, 15], 'obj_red_gate', null],
  ['6.2① 穿红光门', 'map_forest_edge', 'real', [19, 16], 'obj_reply', 0],
  ['6.2② 烧印墙', 'map_forest_edge', 'dark', [18, 15], 'obj_reply', 1],
  ['6.3① 外围入口→路灯', 'map_northridge_outskirts', 'dark', [23, 20], 'obj_find_ezra', 0],
  ['6.3② 西奥→池下', 'map_northridge_outskirts', 'dark', [28, 17], 'obj_find_ezra', 1],
  ['6.3 追逐→出口', 'map_northridge_outskirts', 'dark', [20, 10], 'obj_escape', null],
  ['6.3 松林北口→小屋', 'map_forest_edge', 'dark', [23, 1], 'obj_escape', null],
];
// 第二章（flag_ch2_start 起；[说明, 地图, 层, 出发格, 目标, 第几步, 额外 flag]）
const CH2 = ['flag_ch2_start', 'flag_ch1_complete'];
const ch2cases = [
  ['ch2-1 后屋→古斯', 'map_backroom', 'real', [6, 3], 'obj_ch2_wren', null],
  ['ch2-2A 后屋→警局', 'map_main_street', 'real', [6, 7], 'obj_ch2_sheriff', null],
  ['ch2-2B 主街→电话亭(桥)', 'map_main_street', 'real', [18, 7], 'obj_ch2_bridge_lead', null],
  ['ch2-2B 主街→电话亭(爸爸)', 'map_main_street', 'real', [37, 7], 'obj_ch2_call_dad', null],
  ['ch2-3① 五金店出来→配电箱', 'map_main_street', 'real', [37, 7], 'obj_ch2_fix_sign', 0],
  ['ch2-3② 变压器', 'map_main_street', 'real', [30, 7], 'obj_ch2_fix_sign', 1, ['flag_soda_box_open']],
  ['ch2-3③ 氖管', 'map_main_street', 'real', [32, 6], 'obj_ch2_fix_sign', 2, ['flag_soda_box_open', 'flag_soda_transformer_fitted']],
  ['ch2-4 暗面主街→电话亭', 'map_main_street', 'dark', [4, 16], 'obj_ch2_answer_booth', null, ['flag_ch2_dark_shove_done', 'flag_ch2_dark_boards_pried']],
  ['ch2-5 主街→河湾路', 'map_main_street', 'real', [6, 7], 'obj_ch2_bridge', null, ['flag_dark_main_street_done']],
  ['ch2-6 图书馆门口→阅读器', 'map_library', 'real', [9, 10], 'obj_ch2_read_microfilm', null],
  ['ch2-8 暗房→叠影', 'map_photo_darkroom', 'real', [6, 6], 'obj_ch2_see_follower', null],
  ['ch2-8① 暗房→放大机', 'map_photo_darkroom', 'real', [6, 6], 'obj_ch2_burn_negative', 0, ['flag_ch2_follower_seen']],
  ['ch2-9 松林南口→莉迪亚', 'map_forest_edge', 'real', [23, 33], 'obj_ch2_lydia', null],
];
for (const [label, map, lk, start, obj, step, extra] of [...cases, ...ch2cases.map((c) => [...c.slice(0, 6), [...CH2, ...(c[6] ?? [])]])]) {
  FLAGS = new Set(extra ?? []);
  if (!objectives[obj]) { console.log(`✗ ${label}：没有目标 ${obj}`); continue; }
  if (step != null && !objectives[obj].steps?.[step]) { console.log(`· ${label}：${obj} 没有第 ${step + 1} 步，跳过`); continue; }
  check(label, map, lk, start, obj, step);
}
