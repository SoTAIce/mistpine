// 第三章第 8 段池厅暗面的运行时：停池前的广播、池底减速、"该谁了"提示、薄膜上的粉笔符号。规则在 game/ch3/pool.ts，剧情在 story/ch3_b3.ts。
import type Phaser from 'phaser';
import type { GameScene } from './GameScene';
import type { Member } from '../game/member';
import type { Monster } from '../game/monster';
import type { MapObject } from '../world/tiled';
import type { LayerId } from '../types/data';
import { TILE, px } from '../core/units';
import { POOL_MAP } from '../game/ch3/red_lamp';
import { ch3Tuning } from '../game/ch3/tuning';
import { inExclude, PoolCallRun, POOL_STOPPED, VALVE_STEPS, valveHint, valveLeft, type ValveStep } from '../game/ch3/pool';
import { closeupUrl } from '../ui/closeup';
import { CH3_TEXT as X } from '../story/ch3_text';

/** 应声以后，叠影先转头盯你这么久 */
const FOCUS_S = 1;

export class Ch3Pool {
  call: PoolCallRun | null = null;
  /** 应声以后追过来的那只：先对焦，再追，到时间或者人进了安全区就算了 */
  private chase: { mo: Monster; focus: number; t: number } | null = null;
  private slow: MapObject[] = [];
  private idle = 0;
  /** "该谁了"里亮起来的那个人 */
  hint: string | null = null;
  private symbols: Phaser.GameObjects.Image[] = [];
  constructor(private s: GameScene) {}
  private get st() { return this.s.state; }
  private has = (f: string): boolean => this.st.hasFlag(f);
  private get T() { return ch3Tuning().pool_call; }

  onMapLoad(): void {
    this.call = null; this.chase = null; this.idle = 0; this.hint = null;
    this.symbols.forEach((i) => i.destroy()); this.symbols = [];
    this.slow = this.s.world?.parsed.triggers.filter((t) => t.type === 'slow_zone') ?? [];
    this.s.hud.setValveBar(null); this.s.hud.setNoReply(null);
    if (this.s.world?.id === POOL_MAP) this.drawSymbols();
  }

  // ── 池底减速：队员和叠影都慢 ──
  slowMul(layer: LayerId, x: number, y: number): number {
    for (const t of this.slow) if ((t.props.layer === 'dark') === (layer === 'layer_dark') && x >= t.left && y >= t.top && x < t.left + t.w && y < t.top + t.h) return Number(t.props.speed_mul ?? 1);
    return 1;
  }

  // ── 广播 ──
  private zone(): MapObject | undefined { return this.s.world?.id === POOL_MAP ? this.s.world.parsed.triggers.find((t) => t.type === 'call_zone' && this.s.world!.triggerPresent(t)) : undefined; }
  private inCall(m: Member): boolean {
    const z = this.zone();
    return !!z && m.layer === 'layer_dark' && m.x >= z.left && m.y >= z.top && m.x < z.left + z.w && m.y < z.top + z.h && !inExclude(z.props.exclude, Math.floor(m.x / TILE), Math.floor(m.y / TILE));
  }
  /** 这个动作算不算应声（对话 / 互动 / 对讲机）：只在叫名以后的几秒里算 */
  respond(actor: Member = this.s.active): boolean {
    if (!this.call || !this.inCall(actor) || !this.call.respond()) return false;
    const s = this.s, w = s.memberById('char_wren');
    this.st.incVar('var_ch3_pool_responses'); this.st.setFlag('flag_ch3_pool_responded');
    if (w && this.inCall(w)) s.setStrain('char_wren', Math.min(100, w.strain + this.T.response_strain), 'set');
    const mons = s.monsters.filter((m) => !m.harmless), d = (m: Monster) => Math.hypot(m.x - actor.x, m.y - actor.y);
    for (const m of mons) { m.brain.heardAt = { x: actor.x, y: actor.y }; m.brain.heardTimer = 1.2; }
    const mo = mons.sort((a, b) => d(a) - d(b))[0];
    if (mo) { mo.brain.focusOn({ x: actor.x, y: actor.y }, FOCUS_S); this.chase = { mo, focus: FOCUS_S, t: this.T.response_chase_s }; }
    s.director.ch3.b3.onResponded(Number(this.st.getVar('var_ch3_pool_responses')));
    return true;
  }
  private updateChase(dt: number): void {
    const c = this.chase;
    if (!c) return;
    if (!this.s.monsters.includes(c.mo)) { this.chase = null; return; }
    if (c.focus > 0) { c.focus -= dt; if (c.focus <= 0) c.mo.brain.startScriptedChase(this.s.scriptedRetrySpeed); return; }
    c.t -= dt;
    const a = this.s.active;
    if (c.t <= 0 || a.hidden || a.layer !== 'layer_dark' || this.s.world!.isSafe('layer_dark', a.x, a.y)) { c.mo.brain.endScripted(); this.chase = null; }
  }
  private updateCall(dt: number): void {
    const z = this.zone(), s = this.s;
    if (!z || this.has(POOL_STOPPED)) { if (this.call) { this.call = null; s.hud.setNoReply(null); } return; }
    this.call ??= new PoolCallRun(this.T, Number(z.props.codes ?? 4));
    const c = this.call, inside = this.inCall(s.active);
    for (const e of c.step(dt, inside)) {
      if (e === 'warn') { if (!this.st.getVar('ev_ch3_pool_warn')) { this.st.setVar('ev_ch3_pool_warn', 1); s.radio('radio_ch3_pool_june_warn', { quiet: true }); } }
      else s.radio(`radio_ch3_pool_call_${c.code}`, { pa: true });
    }
    s.hud.setNoReply(inside ? { phase: c.phase, left: c.phase === 'window' ? c.window / this.T.window_s : 0, text: c.phase === 'quiet' ? X.call_quiet : c.phase === 'warn' ? X.call_warn : X.call_window } : null);
  }

  // ── 阀门 ──
  /** 在粉笔圈里、第二轮对质过了、还没停池 */
  get valveOn(): boolean {
    const w = this.s.world, a = this.s.active;
    if (w?.id !== POOL_MAP || a.layer !== 'layer_dark' || !this.has('flag_ch3_round_2_done') || this.has(POOL_STOPPED)) return false;
    const z = w.parsed.triggers.find((t) => t.id === 'trg_pool_valve_area');
    return !!z && a.x >= z.left && a.y >= z.top && a.x < z.left + z.w && a.y < z.top + z.h;
  }
  /** 当前角色站在哪一步旁边 */
  stepNear(m: Member = this.s.active): ValveStep | null {
    const w = this.s.world!;
    let best: ValveStep | null = null, bd = Infinity;
    for (const v of valveLeft(this.has)) {
      const o = w.obj(v.obj);
      if (!o) continue;
      const d = Math.hypot(o.def.x - m.x, o.def.y - m.y);
      if (d <= v.near * TILE && d < bd) { bd = d; best = v; }
    }
    return best;
  }
  /** 有进展、换了人：重新计时 */
  touchValve(hint: string | null = null): void { this.idle = 0; this.hint = hint; }
  /** 底部提示：站对了人、站对了地方，告诉玩家按什么 */
  get prompt(): string | null {
    if (!this.valveOn) return null;
    const v = this.stepNear();
    if (!v || v.who !== this.s.active.id) return null;
    return (this.s.hud.touchKeys ? { echo: X.valve_echo_touch, hook: X.valve_hook_touch, wheel: null, motor: X.valve_motor_touch } : { echo: X.valve_echo, hook: X.valve_hook, wheel: null, motor: X.valve_motor })[v.key];
  }
  private updateValve(dt: number): void {
    const s = this.s, on = this.valveOn;
    if (!on) { s.hud.setValveBar(null); return; }
    this.idle += dt;
    if (this.idle >= ch3Tuning().valve.hint_idle_s) { const h = valveHint(this.has, s.active.id); this.idle = 0; if (h) { this.hint = h.who; s.director.ch3.b3.valveIdle(h); } }
    s.hud.setValveBar(VALVE_STEPS.map((v) => {
      const m = s.memberById(v.who);
      return { id: v.who, name: m?.name ?? '', portrait: s.portraitLook(v.who), done: this.has(v.flag), active: s.active.id === v.who, glow: this.hint === v.who && !this.has(v.flag), label: X.valve_jobs[v.key] };
    }), (id) => this.tapHead(id));
  }
  private tapHead(id: string): void {
    const s = this.s, i = s.members.findIndex((m) => m.id === id);
    if (i < 0 || s.modals.open || s.cutscene > 0 || s.active.id === id) return;
    if (s.trySwitch(i)) this.touchValve();
  }

  update(dt: number): void {
    if (this.s.world?.id !== POOL_MAP) return;
    this.updateCall(dt);
    this.updateChase(dt);
    this.updateValve(dt);
  }
  /** 过场里提示条收起来 */
  hideHud(): void { this.s.hud.setValveBar(null); this.s.hud.setNoReply(null); }

  // ── 薄膜上的三个粉笔符号（序章以斯拉画的） ──
  private drawSymbols(): void {
    const s = this.s, w = s.world!, o = w.obj('membrane_pool'), art = s.manifestEntry('st_membrane_pool_thick');
    const picks = String(this.st.getVar('var_ch3_symbols') ?? '').split(',').filter(Boolean).slice(0, 3);
    if (!o || !art?.symbol_px || !art.bg_px || !art.width || !art.height || !picks.length) return;
    const x0 = art.bg_px[0] - art.width * (art.origin?.[0] ?? 0.5), y0 = art.bg_px[1] - art.height * (art.origin?.[1] ?? 1);
    const put = (): void => picks.forEach((p, i) => {
      const k = `sym_card_${p}`, at = art.symbol_px![i];
      if (!at || !s.textures.exists(k) || s.world !== w) return;
      this.symbols.push(s.add.image(((x0 + at[0]) / 64) * TILE, ((y0 + at[1]) / 64) * TILE, k).setDisplaySize(px(7), px(8.75)).setAlpha(0.75).setDepth(((art.bg_px![1]) / 64) * TILE - px(7.9)).setVisible(false));
    });
    const need = picks.filter((p) => !s.textures.exists(`sym_card_${p}`));
    if (!need.length) { put(); return; }
    for (const p of need) s.load.image(`sym_card_${p}`, closeupUrl(`ui_symbol_card_${p}`));
    s.load.once('complete', put);
    s.load.start();
  }
  render(_g: Phaser.GameObjects.Graphics): void {
    const show = this.s.viewLayer === 'layer_dark' && !this.has('flag_ch3_ezra_adjourned');
    for (const i of this.symbols) i.setVisible(show);
  }
}

