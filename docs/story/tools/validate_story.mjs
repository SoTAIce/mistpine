#!/usr/bin/env node
// 剧情数据校验（剧情会话维护）。
// 用法：node docs/story/tools/validate_story.mjs [--list-flags]
// 检查：src/data/dialogue/ch1、ch2、ch3 下的 json 的跳转、说话人、表情、flag、道具/线索 ID、effect 引用、mark_target；
//       clues / deductions / objectives / radio / photos / symbols 的交叉引用；
//       地图物件上的 dialogue / radio / photo_id / on_interact 引用；
//       docs/story/ch1_hooks.json 的挂接点是否存在于地图；
//       NPC 闲聊变体 src/data/npc_variants.json：引用的对白要存在、不能改状态（set_flags / give / take / check / effects），next 不出本对白；
//       flag 是否在 flags.json 注册，或者列在 docs/story/flags_needed.md 里待程序会话注册。
// 退出码：有 ERROR 时为 1，只有 WARN 时为 0。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DATA = path.join(ROOT, 'src/data');
const rel = (p) => path.relative(ROOT, p).replace(/\\/g, '/');
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const strip = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('_')));

const errors = [];
const warns = [];
const err = (m) => errors.push(m);
const warn = (m) => warns.push(m);

// ── 载入数据 ──
const load = (name) => strip(readJson(path.join(DATA, `${name}.json`)));
const flags = load('flags');
const items = load('items');
const clues = load('clues');
const deductions = load('deductions');
const objectives = load('objectives');
const radio = load('radio');
const photos = load('photos');
// 隐藏拍摄点（photo_secret_*）的 photo_id 由 src/game/extras2.ts 的映射表接到 photo_secrets.json，不在 photos.json 里
const secretPhotoIds = new Set();
try {
  const src = fs.readFileSync(path.join(ROOT, 'src/game/extras2.ts'), 'utf8');
  for (const m of src.matchAll(/^\s*(photo_secret_[a-z0-9_]+)\s*:/gm)) secretPhotoIds.add(m[1]);
} catch { /* 没有该文件就当没有隐藏拍摄点 */ }
const symbols = load('symbols');
const characters = load('characters');

// flags_needed.md：表格行 | `flag_x` | 说明 | 谁来设 |
const neededPath = path.join(ROOT, 'docs/story/flags_needed.md');
const needed = {};
if (fs.existsSync(neededPath)) {
  for (const line of fs.readFileSync(neededPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\|\s*`(flag_[a-z0-9_]+)`\s*\|([^|]*)\|([^|]*)\|/);
    if (m) needed[m[1]] = { desc: m[2].trim(), setter: m[3].trim() };
  }
}
const itemFlags = new Set(Object.values(items).map((i) => i.sets_flag).filter(Boolean));
const setByCode = (f) => (needed[f]?.setter ?? '').includes('程序') || (flags[f] && flags[f].owner !== 'story') || itemFlags.has(f);

// ── 地图 ──
const maps = {};
const mapDir = path.join(DATA, 'maps/ch1');
for (const f of fs.readdirSync(mapDir).filter((f) => f.endsWith('.json'))) {
  const m = readJson(path.join(mapDir, f));
  if (!Array.isArray(m.layers)) continue;
  const id = (m.properties ?? []).find((p) => p.name === 'id')?.value ?? f.replace(/\.json$/, '');
  const objs = {};
  for (const L of m.layers) {
    for (const o of L.objects ?? []) {
      const props = Object.fromEntries((o.properties ?? []).map((p) => [p.name, p.value]));
      const oid = props.id ?? o.name;
      if (oid) objs[oid] = { ...props, _layer: L.name, _type: props.type ?? o.type };
    }
  }
  maps[id] = objs;
}
const allObjIds = new Set(Object.values(maps).flatMap((o) => Object.keys(o)));

// ── 对白 ──
const dlgDirs = ['ch1', 'ch2', 'ch3', 'npc_var'].map((d) => path.join(DATA, 'dialogue', d)).filter((d) => fs.existsSync(d));
const dialogues = {};
const speakersAll = {};
const EMOTIONS = new Set(['neutral', 'happy', 'worried', 'scared', 'angry']);
for (const p of dlgDirs.flatMap((dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => path.join(dir, f)))) {
  const f = path.basename(p);
  let file;
  try { file = readJson(p); } catch (e) { err(`${rel(p)}：JSON 解析失败：${e.message}`); continue; }
  if (file.version !== 1) err(`${f}：version 应为 1`);
  Object.assign(speakersAll, file.speakers ?? {});
  for (const [id, d] of Object.entries(file.dialogues ?? {})) {
    if (!id.startsWith('dlg_')) err(`${f}：对白 ID 不以 dlg_ 开头：${id}`);
    if (dialogues[id]) err(`对白 ID 重复：${id}（${dialogues[id].file} 和 ${f}）`);
    dialogues[id] = { ...d, file: f, speakers: file.speakers ?? {} };
  }
}
// 其他目录里同名对白（例如程序的 ch1_sample.json）
for (const f of fs.readdirSync(path.join(DATA, 'dialogue')).filter((f) => f.endsWith('.json'))) {
  const file = readJson(path.join(DATA, 'dialogue', f));
  for (const id of Object.keys(file.dialogues ?? {})) {
    if (dialogues[id]) warn(`src/data/dialogue/${f} 里也有对白 ${id}，加载时会和 ch1/${dialogues[id].file} 重复（建议程序会话删除旧样例）`);
  }
}

// ── flag 收集 ──
const flagRefs = new Map(); // flag -> Set(where)
const flagSetters = new Map();
const ref = (f, where) => { if (!flagRefs.has(f)) flagRefs.set(f, new Set()); flagRefs.get(f).add(where); };
const sets = (f, where) => { ref(f, where); if (!flagSetters.has(f)) flagSetters.set(f, new Set()); flagSetters.get(f).add(where); };
const reads = new Map();
const read = (f, where) => { ref(f, where); if (!reads.has(f)) reads.set(f, new Set()); reads.get(f).add(where); };

function checkGive(id, where) {
  if (id.startsWith('item_')) { if (!items[id]) err(`${where}：未知道具 ${id}`); }
  else if (id.startsWith('clue_')) { if (!clues[id]) err(`${where}：未知线索 ${id}`); }
  else err(`${where}：give 只能是 item_ / clue_：${id}`);
}
function checkEffects(effects, where) {
  for (const e of effects ?? []) {
    switch (e.type) {
      case 'set_flag': sets(e.flag, where); break;
      case 'clear_flag': ref(e.flag, where); break;
      case 'give_item': checkGive(e.item, where); break;
      case 'give_clue': checkGive(e.clue, where); break;
      case 'add_objective': case 'complete_objective': if (!objectives[e.id]) err(`${where}：未知目标 ${e.id}`); break;
      case 'unlock_map': if (!maps[e.map]) err(`${where}：未知地图 ${e.map}`); break;
      case 'start_dialogue': case 'unlock_dialogue': if (!dialogues[e.id]) err(`${where}：未知对白 ${e.id}`); break;
      case 'radio': if (!radio[e.id]) err(`${where}：未知对讲机消息 ${e.id}`); break;
      case 'set_object_state': if (!allObjIds.has(e.object)) err(`${where}：地图里没有物件 ${e.object}`); break;
      case 'set_party_mode': if (!characters[e.char]) err(`${where}：未知角色 ${e.char}`); break;
      case 'set_var': case 'scripted_chase': case 'checkpoint': case 'say': break;
      default: err(`${where}：未知 effect 类型 ${e.type}`);
    }
  }
}

for (const [did, d] of Object.entries(dialogues)) {
  const W = `${d.file} ${did}`;
  d.require_flags?.forEach((f) => read(f, W));
  if (!d.nodes?.[d.start]) err(`${W}：start 节点不存在：${d.start}`);
  const reachable = new Set();
  const stack = [d.start];
  while (stack.length) {
    const id = stack.pop();
    if (!id || reachable.has(id) || !d.nodes[id]) continue;
    reachable.add(id);
    const n = d.nodes[id];
    stack.push(n.next, ...(n.choices ?? []).map((c) => c.next), n.check?.success, n.check?.fail, n.check?.crit, ...Object.values(n.check?.fail_by_var?.cases ?? {}));
  }
  for (const [nid, n] of Object.entries(d.nodes ?? {})) {
    const w = `${W}.${nid}`;
    if (!reachable.has(nid)) warn(`${w}：节点不可达`);
    if (!n.speaker) err(`${w}：缺 speaker`);
    else if (!d.speakers[n.speaker] && !characters[n.speaker]) err(`${w}：说话人 ${n.speaker} 不在本文件 speakers 表里`);
    if (typeof n.text !== 'string' || !n.text.trim()) err(`${w}：text 为空`);
    if (n.emotion && !EMOTIONS.has(n.emotion)) err(`${w}：未知表情 ${n.emotion}`);
    const kinds = [n.check ? 1 : 0, n.choices?.length ? 1 : 0, 'next' in n ? 1 : 0].reduce((a, b) => a + b, 0);
    if (kinds === 0) err(`${w}：没有 next / choices / check（对白会卡住；结束请写 "next": null）`);
    if (kinds > 1) warn(`${w}：同时有 next / choices / check，只有一种会生效`);
    if (n.next && !d.nodes[n.next]) err(`${w}：next 不存在：${n.next}`);
    n.set_flags?.forEach((f) => sets(f, w));
    n.give?.forEach((g) => checkGive(g, w));
    checkEffects(n.effects, w);
    if (n.choices) {
      if (n.choices.every((c) => c.require_flags?.length)) warn(`${w}：所有选项都带条件，条件都不满足时会出现空选项`);
      for (const c of n.choices) {
        if (c.next && !d.nodes[c.next]) err(`${w}：选项 next 不存在：${c.next}`);
        c.set_flags?.forEach((f) => sets(f, `${w}[选项]`));
        c.require_flags?.forEach((f) => read(f, `${w}[选项]`));
        c.give?.forEach((g) => checkGive(g, `${w}[选项]`));
      }
    }
    if (n.check) {
      const c = n.check;
      if (!['stat_nerve', 'stat_speech', 'stat_wits', 'stat_agility'].includes(c.stat)) err(`${w}：未知属性 ${c.stat}`);
      for (const k of ['success', 'fail', 'crit']) if (c[k] && !d.nodes[c[k]]) err(`${w}：check.${k} 不存在：${c[k]}`);
      for (const [v, t] of Object.entries(c.fail_by_var?.cases ?? {})) if (!d.nodes[t]) err(`${w}：check.fail_by_var ${v} → 节点不存在：${t}`);
      Object.keys(c.bonus_flags ?? {}).forEach((f) => read(f, `${w}[检定加值]`));
      if (c.mark_target && !allObjIds.has(c.mark_target)) err(`${w}：mark_target ${c.mark_target} 不在任何地图里`);
      for (const k of Object.keys(c)) if (/[A-Z]/.test(k)) err(`${w}：check 字段名不是 snake_case：${k}`);
    }
  }
}

// ── 其他文本数据 ──
for (const [id, c] of Object.entries(clues)) {
  if (!c.title || !c.summary) err(`clues.json ${id}：缺 title / summary`);
  if (c.symbol && !symbols[c.symbol]) err(`clues.json ${id}：未知符号 ${c.symbol}`);
  Object.keys(c.variants ?? {}).forEach((f) => read(f, `clues.json ${id}.variants`));
}
for (const [id, d] of Object.entries(deductions)) {
  for (const i of d.inputs) {
    if (!(clues[i] || deductions[i] || (items[i] && items[i].clue_card))) err(`deductions.json ${id}：输入 ${i} 不是线索 / 推论 / 带 clue_card 的道具`);
  }
  checkEffects(d.effects, `deductions.json ${id}`);
}
for (const [id, o] of Object.entries(objectives)) {
  if (id.startsWith('obj_test_')) continue;
  const cw = o.complete_when ?? {};
  if (cw.flag) read(cw.flag, `objectives.json ${id}`);
  cw.any_flags?.forEach((f) => read(f, `objectives.json ${id}`));
  // 有分步（steps）时每步一条提示即可；没有分步时至少 3 级
  const need = o.steps?.length ? o.steps.length : 3;
  if (!o.hints || o.hints.length < need) warn(`objectives.json ${id}：提示 ${o.hints?.length ?? 0} 条，少于 ${need}`);
}
for (const [id, r] of Object.entries(radio)) {
  if (!speakersAll[r.speaker] && !characters[r.speaker]) err(`radio.json ${id}：未知说话人 ${r.speaker}`);
  r.give?.forEach((g) => checkGive(g, `radio.json ${id}`));
}
for (const [id, p] of Object.entries(photos)) {
  if (p.map && !maps[p.map]) err(`photos.json ${id}：未知地图 ${p.map}`);
  const g = p.result?.give_clue;
  if (g && !clues[g]) err(`photos.json ${id}：未知线索 ${g}`);
}
for (const [id, it] of Object.entries(items)) for (const s of it.sub_cards ?? []) if (!symbols[s]) err(`items.json ${id}：未知符号 ${s}`);

// ── 地图物件引用 ──
for (const [mid, objs] of Object.entries(maps)) {
  for (const [oid, o] of Object.entries(objs)) {
    const w = `${mid}/${oid}`;
    if (o.dialogue && !dialogues[o.dialogue]) err(`${w}：地图引用的对白不存在：${o.dialogue}`);
    if (o.radio && !radio[o.radio]) err(`${w}：地图引用的对讲机消息不存在：${o.radio}`);
    if (o.photo_id && !photos[o.photo_id] && !secretPhotoIds.has(o.photo_id)) err(`${w}：地图引用的照片不存在：${o.photo_id}`);
    if (o.requires_flag) read(o.requires_flag, w);
    for (const k of ['on_interact', 'on_enter', 'on_correct', 'on_wrong']) {
      if (!o[k]) continue;
      let eff = o[k];
      if (typeof eff === 'string') { try { eff = JSON.parse(eff); } catch { err(`${w}.${k}：不是合法 JSON`); continue; } }
      checkEffects(eff, `${w}.${k}`);
    }
    if (o.item) checkGive(o.item, w);
  }
}

// ── 挂接表 ──
const hooksPath = path.join(ROOT, 'docs/story/ch1_hooks.json');
const hooked = new Set();
for (const h of readJson(hooksPath).hooks) {
  const w = `ch1_hooks ${h.dialogue ?? h.radio} @ ${h.map}/${h.anchor}`;
  if (h.dialogue) { hooked.add(h.dialogue); if (!dialogues[h.dialogue]) err(`${w}：对白不存在`); }
  if (h.radio && !radio[h.radio]) err(`${w}：对讲机消息不存在`);
  if (!maps[h.map]) err(`${w}：地图不存在`);
  else if (h.anchor && !maps[h.map][h.anchor]) err(`${w}：地图 ${h.map} 里没有 ${h.anchor}`);
  if (!['level', 'program', 'done'].includes(h.who)) err(`${w}：who 必须是 level / program / done`);
  if (h.who === 'done' && h.dialogue && h.anchor && maps[h.map]?.[h.anchor]?.dialogue !== h.dialogue) {
    err(`${w}：标成 done，但地图物件上的 dialogue 不是 ${h.dialogue}`);
  }
}

// ── flag 注册与来源 ──
const unregistered = [];
for (const [f, where] of flagRefs) {
  if (!/^flag_[a-z0-9_]+$/.test(f)) err(`flag 命名不合规：${f}`);
  if (!flags[f]) {
    if (needed[f]) unregistered.push(f);
    else err(`flag 既没注册也没列进 flags_needed.md：${f}（${[...where][0]}）`);
  }
}

for (const [f, where] of reads) {
  if (!flagSetters.has(f) && !setByCode(f)) err(`flag ${f} 被读取（${[...where][0]}），但剧情数据里没人设置它，flags_needed.md 也没写由程序设置`);
}

// ── NPC 闲聊变体（src/data/npc_variants.json，程序 src/game/npc_variants.ts）──
// 变体对白只能是纯台词：不能 set_flags / give / take / check / effects，选项也不能 set_flags / give / take，next 不能跳出本对白
const variantRefs = new Set();
const npcVarPath = path.join(DATA, 'npc_variants.json');
if (fs.existsSync(npcVarPath)) {
  for (const [key, v] of Object.entries(strip(readJson(npcVarPath)))) {
    (Array.isArray(v) ? v : [v]).forEach((e, i) => {
      const where = `npc_variants.json ${Array.isArray(v) ? `${key}[${i}]` : key}`;
      if (!e || typeof e.by_char !== 'object') { err(`${where}：缺 by_char`); return; }
      for (const f of [...(e.when ?? []), ...(e.unless ?? [])]) if (!flags[f] && !needed[f]) err(`${where}：flag ${f} 没注册`);
      for (const [c, id] of Object.entries(e.by_char)) {
        if (!characters[c]) err(`${where}：未知角色 ${c}`);
        variantRefs.add(id);
        const d = dialogues[id];
        if (!d) { err(`${where}.${c}：对白不存在：${id}`); continue; }
        for (const [nid, n] of Object.entries(d.nodes ?? {})) {
          for (const k of ['set_flags', 'give', 'take', 'effects']) if (n[k]?.length) err(`${where}.${c} → ${id}.${nid}：变体对白不能有 ${k}`);
          if (n.check) err(`${where}.${c} → ${id}.${nid}：变体对白不能有 check`);
          if (n.next && !d.nodes[n.next]) err(`${where}.${c} → ${id}.${nid}：next 跳出了本对白：${n.next}`);
          (n.choices ?? []).forEach((ch, j) => {
            for (const k of ['set_flags', 'give', 'take']) if (ch[k]?.length) err(`${where}.${c} → ${id}.${nid}.choices[${j}]：变体对白不能有 ${k}`);
            if (ch.next && !d.nodes[ch.next]) err(`${where}.${c} → ${id}.${nid}.choices[${j}]：next 跳出了本对白：${ch.next}`);
          });
        }
      }
    });
  }
}

// ── 程序剧情导演（src/story/*.ts）引用的 ID 必须都存在 ──
const storyDir = path.join(ROOT, 'src/story');
const codeRefs = new Map();
if (fs.existsSync(storyDir)) {
  for (const f of fs.readdirSync(storyDir).filter((f) => f.endsWith('.ts'))) {
    const src = fs.readFileSync(path.join(storyDir, f), 'utf8');
    // 同一行（同一次 dlg(...) 调用或同一张回退表条目）里给了几个候选 ID 时，有一个存在就算接上了
    src.split('\n').forEach((line, i) => {
      const ids = [...line.matchAll(/'((?:dlg|radio|obj|flag)_[a-z0-9_]+)'/g)].map((m) => m[1]);
      for (const id of ids) if (!codeRefs.has(id)) codeRefs.set(id, `${f}:${i + 1}`);
      const dl = ids.filter((x) => x.startsWith('dlg_'));
      // this.real(...) 守卫的行、以及它的 else 分支，是"有就播"的可选对白
      const optional = /this\.real\(/.test(line) || /^\s*else\b/.test(line);
      if (dl.length && !dl.some((x) => dialogues[x])) (optional ? warn : err)(`src/story/${f}:${i + 1} 引用的对白都不存在：${dl.join(' / ')}`);
    });
  }
  for (const [id, at] of codeRefs) {
    const w = `src/story/${at} 引用`;
    if (id.startsWith('radio_') && !radio[id]) err(`${w}的对讲机消息 ${id} 不存在`);
    else if (id.startsWith('obj_') && !objectives[id] && !allObjIds.has(id)) warn(`${w}的 ${id} 既不是目标也不是地图物件（可能是运行时物件）`);
    else if (id.startsWith('flag_') && !flags[id] && !needed[id] && !flagRefs.has(id)) warn(`${w}的 flag ${id} 剧情数据里没有，也没注册`);
  }
  for (const id of Object.keys(dialogues)) {
    const onMap = Object.values(maps).some((objs) => Object.values(objs).some((o) => o.dialogue === id));
    const viaEffect = Object.values(deductions).some((d) => d.effects.some((e) => e.type === 'start_dialogue' && e.id === id));
    if (!codeRefs.has(id) && !onMap && !viaEffect && !variantRefs.has(id)) warn(`对白 ${id} 没有被 director、地图或推论引用（需要程序挂接，见 ch1_hooks.json）`);
  }
}

// ── 输出 ──
if (process.argv.includes('--list-flags')) {
  console.log('引用到的 flag：');
  for (const f of [...flagRefs.keys()].sort()) console.log(`  ${flags[f] ? '已注册' : needed[f] ? '待注册' : '缺失  '}  ${f}`);
}
const nDlg = Object.keys(dialogues).length;
const nNodes = Object.values(dialogues).reduce((a, d) => a + Object.keys(d.nodes).length, 0);
console.log(`对白 ${nDlg} 段 / ${nNodes} 个节点；地图 ${Object.keys(maps).length} 张；flag ${flagRefs.size} 个（待程序注册 ${unregistered.length} 个）`);
for (const w of warns) console.log(`WARN  ${w}`);
for (const e of errors) console.log(`ERROR ${e}`);
console.log(errors.length ? `\n校验失败：${errors.length} 个错误，${warns.length} 个警告` : `\n校验通过：0 个错误，${warns.length} 个警告`);
process.exit(errors.length ? 1 : 0);
