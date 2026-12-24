// 第三章【红灯换乘】的运行时（ch3_mechanics §7）：分队面板、留守的人、趟数、熄灭、兜底。规则在 game/ch3/red_lamp.ts。
import type { GameScene } from './GameScene';
import type { Member } from '../game/member';
import { TILE } from '../core/units';
import type { LayerId } from '../types/data';
import type { WObj } from '../game/world';
import { countIn, onMap } from '../game/ch2/party';
import { ListMenu } from '../ui/modals';
import { chargesOf, darkBlocked, darkRule, defaultLampPicks, frontSection, isRedLamp, LAMP_SPENT_DELAY_S, lampPicks, lampUsable, pickLock, POOL_MAP, rescueLamp, sectionAt, SUPPORT_SPAWN, THEO_DARK_VAR, toggleLampPick, TUNNEL_MAP, type LampState, type PickEnv } from '../game/ch3/red_lamp';
import { CH3_TEXT as X, dlgText } from '../story/ch3_text';

/** 过灯后看守多久不看你：先看清楚站在哪（限时应对至少 2 秒） */
const GRACE_S = 2;
const tx = (m: { x: number }): number => Math.floor(m.x / TILE);

export class Ch3Lamps {
  private spentT = new Map<string, number>();
  private moveT = 0;
  private grace = 0;
  /** 刚跟上来、等玩家走近就归队的人 */
  private rejoin = new Set<string>();
  constructor(private s: GameScene) {}
  private get w() { return this.s.world!; }
  reset(): void { this.spentT.clear(); this.moveT = 0; this.grace = 0; this.rejoin.clear(); }
  get graceOn(): boolean { return this.grace > 0; }
  usable(o: WObj): boolean { return isRedLamp(o.def) && lampUsable(o.s, o.def.props); }

  /** 想过灯：暗面 → 现实全员一起走；现实 → 暗面开分队面板 */
  ask(o: WObj): void {
    const s = this.s, a = s.active, id = this.w.id;
    if (s.crossingNow || !this.usable(o)) return;
    const here = s.members.filter((m) => onMap(m, id) && m.layer === a.layer);
    if (a.layer === 'layer_dark') { s.crossGate(o, true, here); return; }
    const rule = darkRule(this.w.parsed.props), entries = Number(s.state.getVar(THEO_DARK_VAR) ?? 0);
    const blocked = (who: string) => darkBlocked(who, rule, entries);
    if (blocked(a.id)) { s.hud.subtitle(dlgText('dlg_ch3_tunnel_theo_limit'), 4); s.hud.toast(X.lamp_switch); return; }
    const near = here.filter((m) => sectionAt(tx(m)) === sectionAt(tx(a)));
    const must = [String(o.def.props.must_include ?? 'char_wren')];
    if (!must.every((x) => near.some((m) => m.id === x))) { s.hud.toast(X.lamp_need_wren); return; }
    const env: PickEnv = { ids: near.map((m) => m.id), active: a.id, room: s.layerCap.dark - countIn(s.members, 'layer_dark', id), must, blocked };
    this.panel(o, near, env);
  }

  private panel(o: WObj, near: Member[], e: PickEnv): void {
    let picks = defaultLampPicks(e);
    const why = (id: string): string => {
      const k = pickLock(id, picks, e);
      return k === 'blocked' ? dlgText('dlg_ch3_tunnel_theo_limit') : k === 'must' ? X.lamp_must : k === 'theo_active' ? X.lamp_theo_felix : k === 'active' ? '走在最前面的人。' : id === 'char_theo' ? X.lamp_theo_once : '';
    };
    const menu: ListMenu = new ListMenu(this.s.modals, () => [
      ...near.map((m) => ({
        label: `${picks.includes(m.id) ? '☑' : '☐'} ${m.name}`, right: picks.includes(m.id) ? '过灯' : '留下守灯', picked: picks.includes(m.id), disabled: !!pickLock(m.id, picks, e), desc: why(m.id),
        action: () => { picks = toggleLampPick(picks, m.id, e); menu.refresh(); },
      })),
      { label: '▶ 出发', right: `${picks.length}/${e.room}`, desc: X.lamp_go, action: () => { menu.close(); this.s.time.delayedCall(0, () => this.s.crossGate(o, true, near.filter((m) => lampPicks(picks, e).includes(m.id)))); } },
    ], { title: X.lamp_title, cls: 'split', foot: this.s.hud.touchKeys ? X.split_foot_touch : X.split_foot });
    this.s.modals.push(menu);
    menu.sel = near.length; menu.refresh(); // 光标先停在"出发"：默认就是菲利克斯留守
  }

  /** 留下的人自动躲进 3 格内的躲藏点 */
  stay(o: WObj, stayers: Member[]): void {
    if (!stayers.length) return;
    for (const m of stayers) {
      m.mode = 'wait';
      if (m.hidden) continue;
      const spot = [...this.w.objects.values()].filter((h) => h.def.type === 'hide_spot' && this.w.existsIn(h, 'layer_real') && h.occupants.length < Number(h.def.props.capacity ?? 1) && Math.hypot(h.def.x - o.def.x, h.def.y - o.def.y) <= 3.2 * TILE)
        .sort((p, q) => Math.hypot(p.def.x - m.x, p.def.y - m.y) - Math.hypot(q.def.x - m.x, q.def.y - m.y))[0];
      if (spot) this.s.hideMember(m, spot);
    }
    const line = dlgText(`dlg_ch3_tunnel_keeper_${stayers[0].id.slice(5)}`);
    if (line) this.s.hud.subtitle(line, 4);
  }

  /** 过完灯（检查点之前调用，趟数要进快照） */
  crossed(o: WObj, to: LayerId, goers: Member[]): void {
    this.w.setObj(o.def.id, { charges: Math.max(0, chargesOf(o.s, o.def.props) - 1) }, this.s.viewLayer);
    if (to === 'layer_dark' && goers.some((m) => m.id === 'char_theo')) this.s.state.incVar(THEO_DARK_VAR);
    if (to === 'layer_real') this.grace = GRACE_S;
  }

  /** 每帧（能操作时） */
  update(dt: number): void {
    const s = this.s, w = s.world;
    if (!w || s.crossingNow) return;
    this.grace = Math.max(0, this.grace - dt);
    for (const o of w.objects.values()) {
      if (!isRedLamp(o.def) || w.id === POOL_MAP) continue; // 池厅这盏一直亮着：落脚的地方得是安全的
      if (o.s.state !== 'on' || chargesOf(o.s, o.def.props) > 0) { this.spentT.delete(o.def.id); continue; }
      const t = (this.spentT.get(o.def.id) ?? 0) + dt;
      this.spentT.set(o.def.id, t);
      if (t >= LAMP_SPENT_DELAY_S) { w.setObj(o.def.id, { state: 'spent' }, s.viewLayer); this.spentT.delete(o.def.id); }
    }
    if (w.id !== TUNNEL_MAP) return;
    this.keepersFollow(dt);
    const L = (n: number): LampState => { const o = w.obj(`lamp_red_gate_${n}`); return { state: String(o?.s.state ?? 'off'), charges: o ? chargesOf(o.s, o.def.props) : 1 }; };
    const n = rescueLamp(s.active.layer === 'layer_dark' ? 'dark' : sectionAt(tx(s.active)), { 1: L(1), 2: L(2), 3: L(3) });
    // 留守的人暂时站在后面那一段不算（几秒后就会跟上来）
    if (n && !s.members.some((m) => m.layer !== s.active.layer) && !this.moveT) w.setObj(`lamp_red_gate_${n}`, { state: 'off', charges: 1 }, s.viewLayer);
  }

  /** 队伍从下一盏灯出来 3 s 后，落在后面那一段的人从支援点跟上来（铁闸隔着，走不过来） */
  private keepersFollow(dt: number): void {
    const s = this.s, w = this.w, real = s.members.filter((m) => onMap(m, w.id) && m.layer === 'layer_real');
    const front = frontSection(real.map(tx)), behind = front ? real.filter((m) => sectionAt(tx(m)) !== front) : [];
    this.moveT = behind.length ? this.moveT + dt : 0;
    if (behind.length && this.moveT >= LAMP_SPENT_DELAY_S) {
      this.moveT = 0;
      for (const m of behind) {
        if (m.hidden) s.leaveHide(m);
        s.placeMember(m.id, SUPPORT_SPAWN[front!]!, 'wait', 'layer_real');
        m.orderPath = []; m.stuckTimer = 0;
        this.rejoin.add(m.id);
      }
      s.hud.subtitle(`📻 ${behind.map((m) => m.name).join('、')}：我跟上了。`, 3);
    }
    for (const id of [...this.rejoin]) {
      const m = s.memberById(id);
      if (!m || m === s.active || m.mode !== 'wait' || m.hidden) { this.rejoin.delete(id); continue; }
      if (s.active.layer === m.layer && Math.hypot(s.active.x - m.x, s.active.y - m.y) <= 4 * TILE) { m.mode = 'follow'; this.rejoin.delete(id); }
    }
  }
}
