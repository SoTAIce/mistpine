// 数据加载层：所有 JSON 在构建时静态打包。以 "_" 开头的键视为注释，加载时剔除。
import type {
  Abilities, CharacterDef, ClueDef, DeductionDef, DialogueDef, DialogueFile, FlagDef, InputBindings,
  ItemDef, MonsterDef, ObjectiveDef, PhotoDef, RadioDef, SymbolDef, Tuning,
} from '../types/data';
import tuningJson from './tuning.json';
import bindingsJson from './input_bindings.json';
import charactersJson from './characters.json';
import abilitiesJson from './abilities.json';
import itemsJson from './items.json';
import cluesJson from './clues.json';
import deductionsJson from './deductions.json';
import symbolsJson from './symbols.json';
import monstersJson from './monsters.json';
import flagsJson from './flags.json';
import objectivesJson from './objectives.json';
import radioJson from './radio.json';
import photosJson from './photos.json';
import closeupsJson from './closeups.json';
import type { CloseupDef } from '../ui/closeup';
import inspectVariantsJson from './inspect_variants.json';
import npcVariantsJson from './npc_variants.json';
import recapJson from './recap.json';
import barksJson from './barks.json';
import phoneJson from './phone_numbers.json';
import ch2EnsureJson from './ch2_ensure.json';
import ch2InspectTextJson from './ch2_inspect_text.json';
import microfilmJson from './microfilm.json';
import confrontationsJson from './confrontations.json';
import rollCallJson from './roll_call.json';
import { parsePhoneBook } from '../game/phone';
import { TIERS, tierIfIds, type BarkDef } from '../game/inspect_hint';
import type { InspectVariant } from '../story/inspect_variants';
import { variantViolations, type NpcVariantDef } from '../game/npc_variants';
import type { RecapDef } from '../ui/recap';
import { parseTiledMap } from '../world/tiled';

function strip<T>(obj: Record<string, unknown>): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [k, v] of Object.entries(obj)) if (!k.startsWith('_')) out[k] = v as T;
  return out;
}

// 对白：dialogue/**（剧情的 ch1/ 在内）。程序的占位对白在 placeholder/，同 ID 时正式对白优先。
const dialogueModules = import.meta.glob<DialogueFile>('./dialogue/**/*.json', { eager: true, import: 'default' });
const placeholderDialogues = import.meta.glob<DialogueFile>('./placeholder/dialogue_*.json', { eager: true, import: 'default' });
// 占位文本数据（剧情交付前先把流程跑通）：正式文件里没有的 ID 才用占位
const placeholderData = import.meta.glob<Record<string, unknown>>('./placeholder/{clues,objectives,radio,photos}.json', { eager: true, import: 'default' });
const ph = (name: string): Record<string, unknown> => placeholderData[`./placeholder/${name}.json`] ?? {};
/** 正式数据覆盖占位数据（按顶层 ID） */
const withFallback = (real: Record<string, unknown>, name: string): Record<string, unknown> => ({ ...ph(name), ...real });
/** 哪些 ID 现在还在用占位（调试面板/报告用） */
export const PLACEHOLDER_USED: Record<string, string[]> = {};
// 递归：测试地图在 maps/ 根目录，正式关卡在 maps/ch1/ 等子目录（GDD §11 #27）
const mapModules = import.meta.glob<unknown>('./maps/**/*.json', { eager: true, import: 'default' });

const dialogues: Record<string, DialogueDef> = {};
const speakers: Record<string, { name: string; portrait: string | null }> = {};
/** 每段对白所在文件自己的 speakers 表（12-16：全局表后装的覆盖先装的，第一章尾声把雷恩叫"穿黄雨衣的女孩"，第二章跟着变了） */
const dialogueSpeakers: Record<string, Record<string, { name: string; portrait: string | null }>> = {};
// 先装占位，再装正式文件（覆盖）；正式文件之间：ch1/ 最后装，优先级最高
const dlgEntries = Object.entries(dialogueModules).sort(([a], [b]) => (a.includes('/ch1/') ? 1 : 0) - (b.includes('/ch1/') ? 1 : 0) || a.localeCompare(b));
const placeholderIds = new Set<string>();
for (const file of Object.values(placeholderDialogues)) {
  Object.assign(speakers, file.speakers ?? {});
  for (const [id, d] of Object.entries(file.dialogues ?? {})) { dialogues[id] = d; placeholderIds.add(id); }
}
for (const [path, file] of dlgEntries) {
  for (const [k, v] of Object.entries(file.speakers ?? {})) speakers[k] = v;
  for (const [id, d] of Object.entries(file.dialogues ?? {})) {
    if (dialogues[id] && !placeholderIds.has(id) && !path.includes('/ch1/')) console.warn(`[data] 对白 ID 重复：${id}（${path}）`);
    placeholderIds.delete(id);
    dialogues[id] = d;
    if (file.speakers) dialogueSpeakers[id] = file.speakers; else delete dialogueSpeakers[id];
  }
}
PLACEHOLDER_USED.dialogues = [...placeholderIds];
/** 这段对白现在用的是程序占位（剧情还没交付这个 ID） */
export const isPlaceholderDialogue = (id: string): boolean => placeholderIds.has(id);

export interface MapEntry { id: string; path: string; folder: string; raw: unknown }

/** 把 glob 结果整理成 地图ID → Tiled JSON。ID 取地图属性 id，没有就用文件名；不是 Tiled 地图的 JSON 跳过。 */
export function collectMaps(modules: Record<string, unknown>): { maps: Record<string, unknown>; entries: MapEntry[]; warnings: string[] } {
  const maps: Record<string, unknown> = {};
  const entries: MapEntry[] = [];
  const warnings: string[] = [];
  for (const [path, json] of Object.entries(modules).sort(([a], [b]) => a.localeCompare(b))) {
    const j = json as { layers?: unknown; properties?: { name: string; value: unknown }[]; tilesets?: { source?: string; name?: string }[] };
    if (!j || !Array.isArray(j.layers)) continue;
    const file = path.split('/').pop()!.replace(/\.json$/, '');
    const id = String(j.properties?.find((p) => p.name === 'id')?.value ?? file);
    const folder = path.replace(/^\.\/maps\/?/, '').split('/').slice(0, -1).join('/');
    if (maps[id]) warnings.push(`地图 ID 重复：${id}（${path}），后者被忽略`);
    else { maps[id] = json; entries.push({ id, path, folder, raw: json }); }
    for (const t of j.tilesets ?? []) {
      if (t.source && !t.name) warnings.push(`地图 ${id} 引用了外部 tileset（${t.source}）：请在 Tiled 里把 tileset 嵌入地图（Embed Tileset）`);
    }
  }
  return { maps, entries, warnings };
}

const mapCollect = collectMaps(mapModules);
const maps = mapCollect.maps;

export const DATA = {
  tuning: tuningJson as unknown as Tuning,
  bindings: bindingsJson as unknown as InputBindings,
  characters: strip<CharacterDef>(charactersJson),
  abilities: abilitiesJson as unknown as Abilities,
  items: strip<ItemDef>(itemsJson),
  clues: strip<ClueDef>(withFallback(cluesJson, 'clues')),
  deductions: strip<DeductionDef>(deductionsJson),
  symbols: strip<SymbolDef>(symbolsJson),
  monsters: strip<MonsterDef>(monstersJson),
  flags: strip<FlagDef>(flagsJson),
  objectives: strip<ObjectiveDef>(withFallback(objectivesJson, 'objectives')),
  radio: strip<RadioDef>(withFallback(radioJson, 'radio')),
  photos: strip<PhotoDef>(withFallback(photosJson, 'photos')),
  /** 特写图（GDD #59），以物件 ID 为键 */
  closeups: strip<CloseupDef>(closeupsJson),
  /** 调查变体（GDD #63），以 inspect 物件 ID 为键 */
  inspect_variants: strip<InspectVariant>(inspectVariantsJson),
  /** NPC 闲聊变体：按当前操作角色换对白，以 NPC 对象 ID / 地图 npc 属性为键（game/npc_variants.ts） */
  npc_variants: strip<NpcVariantDef>(npcVariantsJson as Record<string, unknown>),
  /** 章末回顾（GDD #63），以章节为键（ch1） */
  recap: strip<RecapDef>(recapJson),
  /** 靠近调查点的自言自语（GDD #64），以 inspect ID 为键 */
  barks: strip<BarkDef>(barksJson),
  /** 电话亭号码簿（GDD #64 D2、D8） */
  phone: parsePhoneBook(phoneJson as Record<string, unknown>),
  /** 第二章：ensure_clue 保底文字（剧情 ch2_ensure.json，主会话裁决直接读这个文件） */
  ch2_ensure: strip<{ when?: string; detail: string }>(ch2EnsureJson),
  /** 第二章调查点文字（剧情 ch2_inspect_text.json），以物件 ID 为键 */
  ch2_inspect_text: strip<import('../game/ch2/objects').Ch2InspectText>(ch2InspectTextJson),
  /** 缩微胶片卷（ch2_mechanics §9.3） */
  microfilm: strip<import('../game/ch2/scenes').MicrofilmReel>(microfilmJson),
  /** 第三章拖延对质（ch3_mechanics §4.2），以 confront_id 为键 */
  confrontations: strip<import('../game/ch3/confront').ConfrontDef>(confrontationsJson),
  /** 第三章点名（ch3_mechanics §5.3） */
  roll_call: strip<import('../game/ch3/pool').RollDef>(rollCallJson),
  dialogues,
  speakers,
  dialogue_speakers: dialogueSpeakers,
  maps,
  map_entries: mapCollect.entries,
};

for (const name of ['clues', 'objectives', 'radio', 'photos'] as const) {
  const real = { clues: cluesJson, objectives: objectivesJson, radio: radioJson, photos: photosJson }[name] as Record<string, unknown>;
  PLACEHOLDER_USED[name] = Object.keys(ph(name)).filter((k) => !k.startsWith('_') && !(k in real));
}

export type GameData = typeof DATA;

/** 启动时校验：引用的 flag 必须在注册表里，引用的道具/线索必须存在（data_schema §11）。 */
/**
 * 关卡分支（claude/level-puzzles）还没合进来时，目标暂时指向的物件。
 * 合并关卡后删掉这几项，让"目标物件存在"的检查照常生效。
 */
export const AWAITING_LEVEL_OBJECTS = new Set<string>(); // 2026-12-03 关卡 P2/P3/P5 物件已合并，清空

export function validateData(data: GameData = DATA): string[] {
  const warnings: string[] = [...mapCollect.warnings];
  const flagOk = (f: string, where: string) => {
    if (!data.flags[f]) warnings.push(`未注册的 flag：${f}（${where}）`);
  };
  const giveOk = (id: string, where: string) => {
    if (id.startsWith('item_') && !data.items[id]) warnings.push(`未知道具：${id}（${where}）`);
    else if (id.startsWith('clue_') && !data.clues[id]) warnings.push(`未知线索：${id}（${where}）`);
  };
  for (const [did, d] of Object.entries(data.dialogues)) {
    d.require_flags?.forEach((f) => flagOk(f, did));
    if (!d.nodes[d.start]) warnings.push(`对白 ${did} 的 start 节点不存在：${d.start}`);
    for (const [nid, n] of Object.entries(d.nodes)) {
      const where = `${did}.${nid}`;
      n.set_flags?.forEach((f) => flagOk(f, where));
      n.give?.forEach((g) => giveOk(g, where));
      if (n.next && !d.nodes[n.next]) warnings.push(`节点 ${where} 的 next 不存在：${n.next}`);
      for (const c of n.choices ?? []) {
        c.set_flags?.forEach((f) => flagOk(f, where));
        c.require_flags?.forEach((f) => flagOk(f, where));
        c.give?.forEach((g) => giveOk(g, where));
        if (c.next && !d.nodes[c.next]) warnings.push(`节点 ${where} 的选项 next 不存在：${c.next}`);
      }
      if (n.check) {
        Object.keys(n.check.bonus_flags ?? {}).forEach((f) => flagOk(f, where));
        for (const k of ['success', 'fail', 'crit'] as const) {
          const t = n.check[k];
          if (t && !d.nodes[t]) warnings.push(`节点 ${where} 的 check.${k} 不存在：${t}`);
        }
      }
    }
  }
  for (const [id, d] of Object.entries(data.deductions)) {
    for (const e of d.effects) if (e.type === 'set_flag') flagOk(e.flag, id);
  }
  for (const [id, c] of Object.entries(data.clues)) {
    Object.keys(c.variants ?? {}).forEach((f) => flagOk(f, id));
  }
  // 目标指引（GDD §11 #46）：target 和各分步（steps）的地图、物件要存在
  type RawMap = { layers?: { objects?: { name?: string; properties?: { name: string; value: unknown }[] }[]; layers?: unknown[] }[] };
  const namesCache = new Map<string, Set<string>>();
  const namesOf = (mapId: string): Set<string> | null => {
    const raw = data.maps[mapId] as RawMap | undefined;
    if (!raw) return null;
    let names = namesCache.get(mapId);
    if (names) return names;
    names = new Set<string>();
    const set = names;
    const walk = (ls: unknown[] | undefined) => (ls as { objects?: { name?: string; properties?: { name: string; value: unknown }[] }[]; layers?: unknown[] }[] | undefined)?.forEach((l) => {
      walk(l.layers);
      l.objects?.forEach((ob) => { if (ob.name) set.add(ob.name); const pid = ob.properties?.find((p) => p.name === 'id'); if (pid) set.add(String(pid.value)); });
    });
    walk(raw.layers);
    namesCache.set(mapId, names);
    return names;
  };
  for (const [id, o] of Object.entries(data.objectives)) {
    if (!o.target) continue;
    if (AWAITING_LEVEL_OBJECTS.has(`${o.target.map}:${o.target.object}`)) continue;
    const names = namesOf(o.target.map);
    if (!names) { warnings.push(`目标 ${id} 的 target 地图不存在：${o.target.map}`); continue; }
    if (!names.has(o.target.object)) warnings.push(`目标 ${id} 的 target 物件不在 ${o.target.map} 里：${o.target.object}`);
    for (const st of o.steps ?? []) {
      const m = st.map ?? o.target.map;
      const sn = namesOf(m);
      if (!sn) warnings.push(`目标 ${id} 的分步地图不存在：${m}`);
      else if (st.object && !sn.has(st.object)) warnings.push(`目标 ${id} 的分步物件不在 ${m} 里：${st.object}`);
    }
  }
  // 调查变体（GDD #63）：ID 必须是地图上存在的 inspect，角色 ID 必须存在，repeat 是字符串数组
  const inspectIds = new Set<string>();
  for (const [mid, raw] of Object.entries(data.maps)) {
    try { for (const o of parseTiledMap(raw, mid).objects) if (o.type === 'inspect') inspectIds.add(o.id); } catch { /* 坏地图另有报错 */ }
  }
  for (const [id, v] of Object.entries(data.inspect_variants)) {
    if (!inspectIds.has(id)) warnings.push(`调查变体 ${id}：地图上没有这个 inspect 物件`);
    for (const c of Object.keys(v.by_char ?? {})) if (!data.characters[c]) warnings.push(`调查变体 ${id}：未知角色 ${c}`);
    if (v.repeat !== undefined && (!Array.isArray(v.repeat) || v.repeat.some((t) => typeof t !== 'string' || !t))) warnings.push(`调查变体 ${id}：repeat 必须是非空字符串数组`);
  }
  // NPC 闲聊变体：键是地图上的 NPC（对象 ID 或 npc 属性），角色要存在，被引用的对白不能改状态（ERROR）
  const npcKeys = new Set<string>();
  for (const [mid, raw] of Object.entries(data.maps)) {
    try { for (const o of parseTiledMap(raw, mid).objects) if (o.type === 'npc') { npcKeys.add(o.id); if (o.props.npc) npcKeys.add(String(o.props.npc)); } } catch { /* 坏地图另有报错 */ }
  }
  for (const [key, v] of Object.entries(data.npc_variants)) {
    if (!npcKeys.has(key)) warnings.push(`NPC 变体 ${key}：地图上没有这个 NPC`);
    (Array.isArray(v) ? v : [v]).forEach((e, i) => {
      const where = Array.isArray(v) ? `${key}[${i}]` : key;
      if (!e || typeof e.by_char !== 'object') { warnings.push(`NPC 变体 ${where}：缺 by_char`); return; }
      e.when?.forEach((f) => flagOk(f, `NPC 变体 ${where}.when`));
      e.unless?.forEach((f) => flagOk(f, `NPC 变体 ${where}.unless`));
      for (const [c, dlg] of Object.entries(e.by_char)) {
        if (!data.characters[c]) warnings.push(`NPC 变体 ${where}：未知角色 ${c}`);
        for (const bad of variantViolations(data.dialogues[dlg])) warnings.push(`ERROR NPC 变体 ${where}.${c} → ${dlg}：${bad}`);
      }
    });
  }
  // 调查点分级（GDD #64）：第一章地图里每个 inspect 都要写 tier；bang_until 的 flag、bang_when 的目标要存在
  const inspectTier = new Map<string, string>();
  const tierIf = new Set<string>();
  for (const e of data.map_entries) {
    if (!e.folder.startsWith('ch1')) continue;
    try {
      for (const o of parseTiledMap(e.raw, e.id).objects) {
        if (o.type !== 'inspect') continue;
        const t = o.props.tier;
        inspectTier.set(o.id, String(t));
        // tier_if：所列目标进行中时按 K，这些目标指向它不算违规
        for (const ob of tierIfIds(o.props)) { if (!data.objectives[ob]) warnings.push(`调查点 ${o.id} 的 tier_if 目标不存在：${ob}`); tierIf.add(`${ob}|${o.id}`); }
        if (typeof t !== 'string' || !(TIERS as readonly string[]).includes(t)) warnings.push(`调查点 ${o.id}（${e.id}）的 tier 缺失或不合法：${String(t)}`);
        if (o.props.bang_until) flagOk(String(o.props.bang_until), `${o.id}.bang_until`);
        if (o.props.bang_when && !data.objectives[String(o.props.bang_when)]) warnings.push(`调查点 ${o.id} 的 bang_when 目标不存在：${String(o.props.bang_when)}`);
      }
    } catch { /* 坏地图另有报错 */ }
  }
  // 目标指向的调查点必须是 K（interactions_design §2.4 校验规则 1）
  for (const [id, o] of Object.entries(data.objectives)) {
    for (const ob of [o.target?.object, ...(o.steps ?? []).map((st) => st.object)]) {
      if (ob && inspectTier.has(ob) && inspectTier.get(ob) !== 'key' && !tierIf.has(`${id}|${ob}`)) warnings.push(`目标 ${id} 指向的调查点 ${ob} 不是关键级（tier = ${inspectTier.get(ob)}）`);
    }
  }
  // 电话（GDD #64）：录音 ID 要在 radio 里，flag 要注册
  for (const [num, e] of Object.entries(data.phone.numbers)) {
    for (const r of Array.isArray(e.radio) ? e.radio : [e.radio]) if (!data.radio[r]) warnings.push(`电话 ${num}：radio 不存在 ${r}`);
    e.set_flags?.forEach((f) => flagOk(f, `电话 ${num}`));
  }
  for (const r of data.phone.fallback) if (!data.radio[r]) warnings.push(`电话 _fallback：radio 不存在 ${r}`);
  if (data.phone.incoming) {
    if (!data.radio[data.phone.incoming.radio]) warnings.push(`电话 _incoming：radio 不存在 ${data.phone.incoming.radio}`);
    flagOk(data.phone.incoming.requires_flag, '电话 _incoming');
  }
  // 自言自语（GDD #64）
  for (const [id, b] of Object.entries(data.barks)) {
    if (!id.startsWith('event_') && !inspectIds.has(id)) warnings.push(`自言自语 ${id}：地图上没有这个 inspect 物件`);
    if (b.char && !data.characters[b.char] && !data.speakers[b.char] && !b.char.startsWith('npc_')) warnings.push(`自言自语 ${id}：未知角色 ${b.char}`);
    if (typeof b.text !== 'string' || !b.text) warnings.push(`自言自语 ${id}：缺 text`);
  }
  // 章末回顾（GDD #63）
  for (const [ch, r] of Object.entries(data.recap)) {
    if (!Array.isArray(r.slides) || !r.slides.length) { warnings.push(`回顾 ${ch}：slides 为空`); continue; }
    r.slides.forEach((sl, i) => {
      if (sl.requires_flag) flagOk(sl.requires_flag, `回顾 ${ch}.slides[${i}]`);
      if (sl.image !== undefined && sl.image !== null && (typeof sl.image !== 'string' || !sl.image)) warnings.push(`回顾 ${ch}.slides[${i}]：image 要么是图名，要么是 null`);
      if (typeof sl.text !== 'string') warnings.push(`回顾 ${ch}.slides[${i}]：缺 text`);
    });
  }
  return warnings;
}
