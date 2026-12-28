// 全局游戏状态（flag、变量、背包、线索、目标、地图解锁、世界对象差量）。纯逻辑，不依赖 Phaser。
import type { ClueDef, Effect, ItemDef, ObjectiveDef } from '../types/data';
import { Emitter } from './emitter';
import { ch2Init, ensureClue, ensureItem } from '../game/ch2/init';
import type { PrologueBase } from '../game/ch2/prologue';

export type StateEvents = {
  flag: { id: string; value: boolean };
  var: { id: string; value: number | string };
  item: { id: string; count: number; delta: number };
  clue: { id: string };
  deduction: { id: string };
  objective: { id: string; status: 'active' | 'done' };
  map_unlocked: { id: string };
  toast: { text: string };
};

export interface StateData {
  flags: Record<string, boolean>;
  vars: Record<string, number | string>;
  inventory: { items: Record<string, number>; equipped_spell_card: string | null };
  clues: string[];
  deductions: string[];
  objectives: { active: string[]; done: string[] };
  unlocked_maps: string[];
  world: Record<string, { objects: Record<string, Record<string, unknown>> }>;
  assist: Record<string, number>;
  /** 胶卷：none → developing（交给哈维）→ ready（下一次换场景）→ collected */
  film: { state: 'none' | 'developing' | 'ready'; exposures: string[]; requested_at_transition: number | null; shots: number };
  /** 每个目标的提示进度（systems §9.2） */
  hints: Record<string, { tier: number; last_at: number; started_at: number }>;
  /** 当前队伍（角色 ID 顺序） */
  roster: string[];
  /** 只在第二章序章期间有：第 1 段开头的整份状态，序章结束时拿回来（game/ch2/prologue.ts） */
  prologue_base?: PrologueBase;
}

export interface StateDefs {
  items: Record<string, ItemDef>;
  clues: Record<string, ClueDef>;
  objectives: Record<string, ObjectiveDef>;
  /** 第二章 ensure_clue 的保底文字（ch2_ensure.json）：补发的线索卡显示这里的 detail */
  ensure?: Record<string, { when?: string; detail: string }>;
}

/** 需要场景配合的 effect 交给宿主（GameScene）处理。 */
export interface EffectHost {
  startDialogue?(id: string): void;
  setObjectState?(map: string | undefined, object: string, state: string): void;
  setPartyMode?(char: string, mode: string): void;
  radio?(id: string): void;
  scriptedChase?(monsters: string[], checkpoint?: string): void;
  checkpointEffect?(id: string): void;
  sayEffect?(text: string, speaker?: string): void;
  // 第二章
  setStrain?(char: string, value: number, mode: 'set' | 'add' | 'at_least' | 'at_most'): void;
  forceActive?(char: string): void;
  forceRoster?(dark: string[] | undefined, stay: string[] | undefined): void;
  relocateMember?(char: string, map: string, spawn?: string): void;
  setMember?(char: string, patch: { switchable?: boolean; map?: string | null; grey_text?: string | null }): void;
  rosterChanged?(): void;
}

export const emptyStateData = (): StateData => ({
  flags: {},
  vars: {},
  inventory: { items: {}, equipped_spell_card: null },
  clues: [],
  deductions: [],
  objectives: { active: [], done: [] },
  unlocked_maps: [],
  world: {},
  assist: {},
  film: { state: 'none', exposures: [], requested_at_transition: null, shots: 0 },
  hints: {},
  roster: ['char_theo', 'char_june', 'char_felix'],
});

export class GameState {
  d: StateData = emptyStateData();
  readonly events = new Emitter<StateEvents>();
  host: EffectHost = {};

  constructor(private defs: StateDefs) {}

  // ── flag / var ──
  hasFlag(id: string): boolean { return !!this.d.flags[id]; }
  hasAll(ids: string[] | undefined): boolean { return !ids || ids.every((f) => this.hasFlag(f)); }
  setFlag(id: string, value = true): void {
    if (!!this.d.flags[id] === value) return;
    if (value) this.d.flags[id] = true;
    else delete this.d.flags[id];
    this.events.emit('flag', { id, value });
    this.checkObjectives();
  }
  getVar(id: string): number | string | undefined { return this.d.vars[id]; }
  setVar(id: string, value: number | string): void {
    this.d.vars[id] = value;
    this.events.emit('var', { id, value });
  }
  incVar(id: string, by = 1): number {
    const v = (Number(this.d.vars[id]) || 0) + by;
    this.setVar(id, v);
    return v;
  }

  // ── 背包（全队共享） ──
  itemCount(id: string): number { return this.d.inventory.items[id] ?? 0; }
  /** 返回实际放进背包的数量（消耗品有上限，满了放不下）。 */
  giveItem(id: string, count = 1): number {
    const def = this.defs.items[id];
    if (!def) { console.warn(`[state] 未知道具 ${id}`); return 0; }
    const cur = this.itemCount(id);
    const max = def.category === 'consumable' ? (def.stack_max ?? 99) : 1;
    const next = Math.min(max, cur + count);
    const added = next - cur;
    if (added <= 0) { this.events.emit('toast', { text: `${def.name}：装不下了` }); return 0; }
    this.d.inventory.items[id] = next;
    if (def.sets_flag) this.setFlag(def.sets_flag);
    this.events.emit('item', { id, count: next, delta: added });
    return added;
  }
  removeItem(id: string, count = 1): boolean {
    const cur = this.itemCount(id);
    if (cur < count) return false;
    if (cur - count <= 0) delete this.d.inventory.items[id];
    else this.d.inventory.items[id] = cur - count;
    this.events.emit('item', { id, count: cur - count, delta: -count });
    return true;
  }

  // ── 线索 ──
  hasClue(id: string): boolean { return this.d.clues.includes(id); }
  giveClue(id: string): void {
    if (this.hasClue(id)) return;
    if (!this.defs.clues[id]) console.warn(`[state] 未知线索 ${id}`);
    this.d.clues.push(id);
    this.events.emit('clue', { id });
  }
  /** 按 variants 取详情：按顺序第一个满足的 flag（data_schema §6）。 */
  clueDetail(id: string): { title: string; summary: string; detail: string } {
    const c = this.defs.clues[id];
    if (!c) return { title: id, summary: '', detail: '' };
    let detail = c.detail ?? '';
    let summary = c.summary;
    if (this.getVar(`ensured_${id}`) && this.defs.ensure?.[id]) return { title: c.title, summary, detail: this.defs.ensure[id].detail };
    for (const [flag, v] of Object.entries(c.variants ?? {})) {
      if (this.hasFlag(flag)) { detail = v.detail ?? detail; summary = v.summary ?? summary; break; }
    }
    return { title: c.title, summary, detail };
  }

  /** 剧情对白的 give 字段：按 ID 前缀分派（data_schema §12）。 */
  give(id: string): void {
    if (id.startsWith('clue_')) this.giveClue(id);
    else if (id.startsWith('item_')) this.giveItem(id, 1);
    else console.warn(`[state] give 不认识的 ID：${id}`);
  }

  // ── 目标 ──
  addObjective(id: string): void {
    if (this.d.objectives.active.includes(id) || this.d.objectives.done.includes(id)) return;
    this.d.objectives.active.push(id);
    this.events.emit('objective', { id, status: 'active' });
    this.checkObjectives();
  }
  completeObjective(id: string): void {
    this.d.objectives.active = this.d.objectives.active.filter((o) => o !== id);
    if (!this.d.objectives.done.includes(id)) this.d.objectives.done.push(id);
    this.events.emit('objective', { id, status: 'done' });
  }
  private checkObjectives(): void {
    for (const id of [...this.d.objectives.active]) {
      const cw = this.defs.objectives[id]?.complete_when;
      if (!cw) continue;
      const ok = (cw.flag && this.hasFlag(cw.flag)) || (cw.any_flags && cw.any_flags.some((f) => this.hasFlag(f)));
      if (ok) this.completeObjective(id);
    }
  }

  unlockMap(id: string): void {
    if (this.d.unlocked_maps.includes(id)) return;
    this.d.unlocked_maps.push(id);
    this.events.emit('map_unlocked', { id });
  }

  // ── 世界对象差量 ──
  objectDiff(map: string, obj: string): Record<string, unknown> | undefined {
    return this.d.world[map]?.objects[obj];
  }
  setObjectDiff(map: string, obj: string, diff: Record<string, unknown> | null): void {
    const m = (this.d.world[map] ??= { objects: {} });
    if (diff === null || Object.keys(diff).length === 0) delete m.objects[obj];
    else m.objects[obj] = diff;
  }

  // ── 通用 effect ──
  applyEffects(effects: Effect[] | undefined): void {
    for (const e of effects ?? []) this.applyEffect(e);
  }
  applyEffect(e: Effect): void {
    switch (e.type) {
      case 'set_flag': this.setFlag(e.flag); break;
      case 'clear_flag': this.setFlag(e.flag, false); break;
      case 'set_var': this.setVar(e.var, e.value); break;
      case 'give_item': this.giveItem(e.item, e.count ?? 1); break;
      case 'give_clue': this.giveClue(e.clue); break;
      case 'unlock_map': this.unlockMap(e.map); break;
      case 'add_objective': this.addObjective(e.id); break;
      case 'complete_objective': this.completeObjective(e.id); break;
      case 'unlock_dialogue': this.setFlag(`flag_dialogue_unlocked_${e.id}`); break;
      case 'start_dialogue': this.host.startDialogue?.(e.id); break;
      case 'set_object_state': this.host.setObjectState?.(e.map, e.object, e.state); break;
      case 'set_party_mode': this.host.setPartyMode?.(e.char, e.mode); break;
      case 'radio': this.host.radio?.(e.id); break;
      case 'scripted_chase': this.host.scriptedChase?.(e.monsters, e.checkpoint); break;
      case 'checkpoint': this.host.checkpointEffect?.(e.id); break;
      case 'say': this.host.sayEffect?.(e.text, e.speaker); break;
      case 'set_strain': this.host.setStrain?.(e.char ?? 'char_wren', e.value, e.mode ?? 'set'); break;
      case 'ensure_item': ensureItem(this, e.item, e.count ?? 1); break;
      case 'ensure_clue': ensureClue(this, e.clue, e.variant); break;
      case 'force_active': this.host.forceActive?.(e.char); break;
      case 'force_roster': this.host.forceRoster?.(e.dark, e.stay); break;
      case 'ch2_init': ch2Init(this, e.fresh ?? false, (id) => !!this.defs.items[id]); this.host.rosterChanged?.(); break;
      case 'relocate_member': this.host.relocateMember?.(e.char, e.map, e.spawn); break;
      case 'set_member': this.host.setMember?.(e.char, { switchable: e.switchable, map: e.map, grey_text: e.grey_text }); break;
      case 'join_roster': if (!this.d.roster.includes(e.char)) { this.d.roster = [...this.d.roster, e.char]; this.host.rosterChanged?.(); } break;
      default: console.warn('[state] 未知 effect', e);
    }
  }

  serialize(): StateData { return JSON.parse(JSON.stringify(this.d)); }
  load(d: StateData): void { this.d = { ...emptyStateData(), ...JSON.parse(JSON.stringify(d)) }; }
}
