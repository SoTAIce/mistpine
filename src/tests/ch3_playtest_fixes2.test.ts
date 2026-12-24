// 第三章第二轮修复（2026-12-24）：集装箱挡视线、瞄准能取消、读档后的看守、超时后的目标、路障失败后莉迪亚的话
import { describe, expect, it, vi } from 'vitest';
import { DATA } from '../data';
import { parseTiledMap } from '../world/tiled';
import { TILE } from '../core/units';
import { GameState } from '../core/state';
import { DialogueRunner } from '../core/dialogue';
import { WorldMap, type WObj } from '../game/world';
import { Watcher } from '../game/watcher';
import { ch3Tuning } from '../game/ch3/tuning';
import { aimPrompt, channelPrompt } from '../ui/hud';
import { CH3_TEXT as X } from '../story/ch3_text';
import dirSrc from '../story/ch3_director.ts?raw';
import gsrc from '../scenes/GameScene.ts?raw';

vi.mock('phaser', () => ({ default: {} })); // world.ts 只在画图时用到，这里只测碰撞和视线

const newState = (...flags: string[]) => { const s = new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives }); flags.forEach((f) => s.setFlag(f)); return s; };
const at = (tx: number, ty: number) => ({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });
/** 不建画面的 WorldMap：只有碰撞、物件和 flag，视线用的是真代码 */
function world(id: string, state: GameState): WorldMap {
  const parsed = parseTiledMap(DATA.maps[id], id), blockers = parsed.triggers.filter((t) => t.type === 'blocker');
  const objects = new Map<string, WObj>(parsed.objects.map((def) => [def.id, { def, s: {}, defaults: {}, flicker: 0, flickerPulse: 0, justLit: false, markedUntil: 0, occupants: [] } as unknown as WObj]));
  return Object.assign(Object.create(WorldMap.prototype), {
    parsed, state, w: parsed.width, h: parsed.height, objects, blockers, moss: [],
    sightTriggers: blockers.filter((t) => t.props.blocks_sight === true), sightObjects: parsed.objects.filter((o) => o.props.blocks_sight === true),
  }) as WorldMap;
}
const GATE = 'map_northridge_outskirts';
const guard = (w: WorldMap, id: string, tx: number, ty: number, dir: number) => { const g = new Watcher(w.obj(id)!); g.pos = at(tx, ty); g.dir = dir; return g; };
const DOWN = Math.PI / 2;

describe('1 集装箱挡住看守的视线', () => {
  const w = world(GATE, newState('flag_ch3_start'));
  it('场地看守在第 10、11 行朝南：看不见 (26,15) 和壁龛 (25,14)', () => {
    for (const gy of [10, 11]) for (const [x, y] of [[26, 15], [25, 14], [24, 14]]) expect(guard(w, 'npc_guard_ch3_field', 26, gy, DOWN).sees(w, at(x, y)), `${gy} → ${x},${y}`).toBe(false);
  });
  it('没有东西挡着就照样看见：同一列、南通道里、西缺口', () => {
    expect(guard(w, 'npc_guard_ch3_field', 26, 5, DOWN).sees(w, at(26, 9))).toBe(true);
    expect(guard(w, 'npc_guard_ch3_lane', 30, 16, Math.PI).sees(w, at(26, 15))).toBe(true);
    expect(guard(w, 'npc_guard_ch3_field', 17, 10, DOWN).sees(w, at(17, 14))).toBe(true);
  });
  it('以前就是隔着看见的：撤掉集装箱（进了泵房）以后同样的站位看得见', () => {
    const open = world(GATE, newState('flag_ch3_start', 'flag_ch3_gate_entered'));
    expect(guard(open, 'npc_guard_ch3_field', 26, 11, DOWN).sees(open, at(26, 15))).toBe(true);
  });
  it('画出来的扇形不越过集装箱，开阔处还是整整 5 格', () => {
    const s = guard(w, 'npc_guard_ch3_field', 26, 10, DOWN).viewShape(w);
    expect(Math.max(...s.map((p) => p.y))).toBeLessThanOrEqual(12 * TILE + 2);
    const o = guard(w, 'npc_guard_ch3_field', 26, 3, DOWN).viewShape(w);
    expect(Math.max(...o.map((p) => p.y))).toBeCloseTo(at(26, 3).y + 5 * TILE, 0);
  });
  it('扇形和真正看得见的地方一致：能站人的点，在扇形里就看得见，在外面就看不见（离边 3 像素内不比）', () => {
    let seen = 0, blind = 0;
    for (const [tx, ty, d] of [[26, 10, DOWN], [26, 6, DOWN], [26, 5, -DOWN], [24, 16, Math.PI], [30, 16, Math.PI], [17, 16, 0]]) {
      const g = guard(w, 'npc_guard_ch3_lane', tx, ty, d), s = g.viewShape(w);
      const edge = (p: { x: number; y: number }) => Math.min(...s.map((a, i) => { const b = s[(i + 1) % s.length], dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0; return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y); }));
      const inside = (p: { x: number; y: number }) => s.reduce((c, a, i) => { const b = s[(i + 1) % s.length]; return (a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x ? !c : c; }, false);
      for (let y = g.pos.y - g.range; y <= g.pos.y + g.range; y += 5) for (let x = g.pos.x - g.range; x <= g.pos.x + g.range; x += 5) {
        const p = { x, y }, cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
        if (w.tileSolid('layer_real', cx, cy) || w.blockerAt('layer_real', cx, cy) || w.sightBlockerAt('layer_real', cx, cy) || edge(p) < 3) continue;
        expect(g.sees(w, p), `看守 ${tx},${ty} 点 ${x},${y}`).toBe(inside(p));
        if (inside(p)) seen++; else blind++;
      }
    }
    expect(seen).toBeGreaterThan(200); expect(blind).toBeGreaterThan(200);
  });
  it('货车厢和箱堆也挡；没标的 blocker 看得穿', () => {
    for (const [x, y] of [[31, 9], [15, 9], [14, 9], [25, 3], [24, 3], [28, 11], [29, 11], [29, 9], [23, 13]]) expect(w.sightBlockerAt('layer_real', x, y), `${x},${y}`).toBe(true);
    expect(w.blockerAt('layer_real', 38, 13)).toBe(true); expect(w.sightBlockerAt('layer_real', 38, 13)).toBe(false);
  });
  it('只有东门和隧道的两扇铁门标了，第一、二章的 blocker 都没标', () => {
    const marked: string[] = [];
    for (const [id, raw] of Object.entries(DATA.maps)) { const m = parseTiledMap(raw, id); for (const o of [...m.triggers, ...m.objects]) if (o.props.blocks_sight !== undefined) { marked.push(o.id); if (id === GATE) expect(o.props.requires_flag, o.id).toBe('flag_ch3_start'); else expect(id).toBe('map_station_tunnel'); } }
    expect(marked.filter((x) => /tunnel/.test(x)).sort()).toEqual(['col_tunnel_archive_door', 'col_tunnel_pump_door']);
    expect(marked.length).toBe(19);
  });
  it('西奥的标记：隔着集装箱标不到，门本身标得到，开了门就看得过去', () => {
    expect(w.lineClear('layer_real', at(26, 15), at(26, 10))).toBe(false);
    expect(w.lineClear('layer_real', at(19, 11), at(20, 6))).toBe(true); // 走出西缺口就标得到场地的铁桶
    const t = world('map_station_tunnel', newState('flag_ch3_start'));
    expect(t.lineClear('layer_real', at(47, 9), at(45, 9))).toBe(true);
    expect(t.lineClear('layer_real', at(47, 9), at(42, 9))).toBe(false);
    const t2 = world('map_station_tunnel', newState('flag_ch3_start', 'flag_ch3_key_door_open'));
    expect(t2.lineClear('layer_real', at(47, 9), at(42, 9))).toBe(true);
  });
});

describe('2 瞄准、读条都能取消', () => {
  it('提示写清怎么放、怎么取消；触屏版没有键盘按键', () => {
    expect(aimPrompt('放出干扰', '换目标', false)).toContain('<b>Esc</b> 取消');
    expect(aimPrompt('放出干扰', null, false)).not.toContain('换目标');
    for (const t of [aimPrompt('放出干扰', '换目标', true), aimPrompt('发射', '移动准星', true), channelPrompt(40, true)]) { expect(t).toContain('<b>取消</b>'); expect(t).not.toMatch(/Esc|R\/E|方向键/); }
  });
  it('暂停键先取消，四种都管；取消时不结算头痛', () => {
    const i = gsrc.indexOf("this.cameraUp || this.aim || this.empAim || this.empChannel)) {"), j = gsrc.indexOf("if (ctl && this.inp.justDown('pause')) { this.openPause()");
    expect(i).toBeGreaterThan(0); expect(j).toBeGreaterThan(i);
    expect(gsrc.slice(i, j)).toMatch(/this\.empAim = null; this\.interruptEmp\('cancel'\);\s*return;/);
    expect(gsrc.slice(i, j)).not.toContain('resolveEmp');
  });
});

describe('3 读档和回检查点以后的看守', () => {
  const w = world(GATE, newState('flag_ch3_start'));
  it('存下来再摆回去，接着走的每一步都一样', () => {
    for (const id of ['npc_guard_ch3_lane', 'npc_guard_ch3_field', 'searchlight_ch3_yard']) {
      const a = new Watcher(w.obj(id)!); for (let i = 0; i < 700; i++) a.update(1 / 60, w, [], () => true);
      if (a.light) a.turnOff(20);
      const b = new Watcher(w.obj(id)!); b.restore(JSON.parse(JSON.stringify(a.toSave())));
      for (let i = 0; i < 1500; i++) { a.update(1 / 60, w, [], () => true); b.update(1 / 60, w, [], () => true); }
      expect([b.pos.x, b.pos.y, b.dir, b.offT]).toEqual([a.pos.x, a.pos.y, a.dir, a.offT]);
    }
  });
  it('被盯了多久也存：反复读档不会清零', () => {
    const a = guard(w, 'npc_guard_ch3_lane', 30, 16, Math.PI); a.spot = 0.6;
    const b = new Watcher(a.o); b.restore(a.toSave()); expect(b.spot).toBe(0.6);
  });
  it('电闸拉掉的灯（永久）存成 JSON 也还是永久', () => {
    const a = new Watcher(w.obj('searchlight_ch3_yard')!); a.turnOff(Infinity);
    const b = new Watcher(a.o); b.restore(JSON.parse(JSON.stringify(a.toSave()))); expect(b.offT).toBe(Infinity); expect(b.lit).toBe(false);
  });
  it('安全时间只够站稳：3 秒、4 格，比看守的视野（5 格）短', () => {
    const T = ch3Tuning().watcher_extra;
    expect(T.return_grace_s).toBe(3); expect(T.return_grace_tiles).toBeLessThan(DATA.tuning.watcher.range_tiles); expect(T.load_hold_s).toBeGreaterThan(0);
  });
  it('只有手动存档记看守，只管第三章；被盯着时不能存', () => {
    expect(gsrc.match(/this\.buildSave\([^)]*, true\)/g)!.length).toBe(1);
    expect(gsrc).toContain('...(manual && this.director.inCh3');
    expect(gsrc).toMatch(/settleWatchers\([^{]*\{\s*this\.watchGrace = this\.watchHold = null;\s*if \(!this\.director\.inCh3/);
    expect(gsrc).toContain('if (this.beingWatched) return CH3_TEXT.save_seen;');
  });
});

describe('4 5 超时以后的文字', () => {
  it('时钟超时就换目标那句话，见莉迪亚之前不换', () => {
    expect(X.gate_late).toContain('窗口关了'); expect(X.gate_late).not.toContain('趁');
    const f = dirSrc.slice(dirSrc.indexOf('  guideText('), dirSrc.indexOf('  onClockLate('));
    expect(f).toContain("!this.flag('flag_ch3_gate_open_card')"); expect(f).toContain("status === 'late_running' ? X.gate_late : text");
  });
  const lines = (...flags: string[]) => {
    const st = newState(...flags), r = new DialogueRunner('dlg_ch3_lydia_gate', DATA.dialogues.dlg_ch3_lydia_gate, st), out: string[] = [];
    for (let v = r.view(); v.kind === 'line'; v = r.advance()) out.push(v.node.text);
    return { out, st };
  };
  it('莉迪亚：平时一句，路障失败另一句，其他句子和标记都一样', () => {
    const a = lines(), b = lines('flag_ch3_roadblock_failed');
    expect(a.out[5]).toBe('二十一点到二十一点十分。我只能放一次。');
    expect(b.out[5]).toBe('二十一点十分已经过了。我只能放这一次。');
    expect(a.out.length).toBe(7); expect(b.out.filter((_, i) => i !== 5)).toEqual(a.out.filter((_, i) => i !== 5));
    for (const x of [a, b]) expect(x.st.hasFlag('flag_ch3_gate_open_card')).toBe(true);
  });
  it('节点条件只有这两句在用，别的对白不受影响', () => {
    const used: string[] = [];
    for (const [id, d] of Object.entries(DATA.dialogues)) for (const [n, x] of Object.entries(d.nodes)) if (x.require_flags || x.skip_if_flag) used.push(`${id}.${n}`);
    expect(used).toEqual(['dlg_ch3_lydia_gate.n6', 'dlg_ch3_lydia_gate.n6_late']);
  });
});
