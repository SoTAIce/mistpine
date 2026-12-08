// 预告片的附加演出：世界里的图形特效（弹弓石子、声波环、标记框 + 巡逻虚线）、标题场景、游戏界面（街机 / 拨号 / 线索板 / d20）的脚本输入。
// 都按帧推进，不读实时时钟。
import Phaser from 'phaser';
import type { GameScene } from '../../scenes/GameScene';
import type { InputMap } from '../../core/input';
import { ArcadeModal } from '../../ui/arcade';
import { DialModal } from '../../ui/dial';
import { DiceModal, DICE_ROLL_S } from '../../ui/dice';
import { ListMenu } from '../../ui/modals';
import { h } from '../../ui/dom';
import { TILE } from '../../core/units';
import titleBgUrl from '../../../art/marketing/trailer_title_bg.png?url';
import titleBgVUrl from '../../../art/marketing/trailer_title_bg_vertical.png?url';
import type { UiGame, UiTitle } from './types';

type Pt = { x: number; y: number };

// ═════════════════════════ 世界里的图形 ═════════════════════════
type Proj = { f0: number; n: number; from: Pt; to: Pt; arc: number };
type Ring = { f0: number; n: number; at: Pt; r: number; lure: boolean };
type Mark = { f0: number; n: number; target: string; path: Pt[] };

export class WorldFx {
  private g: Phaser.GameObjects.Graphics;
  private projs: Proj[] = [];
  private rings: Ring[] = [];
  private marks: Mark[] = [];

  constructor(scene: Phaser.Scene) { this.g = scene.add.graphics().setDepth(20010); }

  reset(): void { this.projs = []; this.rings = []; this.marks = []; this.g.clear(); }
  projectile(f: number, n: number, from: Pt, to: Pt, arc: number): void { this.projs.push({ f0: f, n, from, to, arc }); }
  ring(f: number, n: number, at: Pt, r: number, lure: boolean): void { this.rings.push({ f0: f, n, at, r, lure }); }
  mark(f: number, n: number, target: string, path: Pt[]): void { this.marks = this.marks.filter((m) => m.target !== target); this.marks.push({ f0: f, n, target, path }); }

  /** head：演员头顶位置和脚下位置（标记框用） */
  draw(f: number, head: (id: string) => { top: Pt; foot: Pt } | null): void {
    const g = this.g;
    g.clear();
    const alive = <T extends { f0: number; n: number }>(a: T[]) => a.filter((x) => f - x.f0 <= x.n);
    this.projs = alive(this.projs);
    this.rings = alive(this.rings);
    this.marks = alive(this.marks);
    for (const p of this.projs) {
      const k = Math.min(1, (f - p.f0) / p.n);
      const at = (u: number) => ({ x: p.from.x + (p.to.x - p.from.x) * u, y: p.from.y + (p.to.y - p.from.y) * u - Math.sin(u * Math.PI) * p.arc });
      // 拖尾：往回取几个点，越旧越淡
      for (let i = 5; i >= 1; i--) { const q = at(Math.max(0, k - i * 0.035)); g.fillStyle(0xeeeeee, 0.12 * (6 - i)).fillCircle(q.x, q.y, 1.2); }
      const q = at(k);
      g.fillStyle(0xeeeeee, 1).fillRect(q.x - 1.5, q.y - 1.5, 3, 3);
    }
    for (const r of this.rings) {
      const k = (f - r.f0) / r.n;
      const rad = Math.max(1, r.r * (1 - (1 - k) ** 2));
      g.lineStyle(1, r.lure ? 0xff9a9a : 0xffffff, Math.max(0, 0.9 * (1 - k))).strokeCircle(r.at.x, r.at.y, rad);
    }
    for (const m of this.marks) {
      const hd = head(m.target);
      if (!hd) continue;
      const k = (f - m.f0) / m.n;
      const a = Math.min(1, (f - m.f0) / 6, (1 - k) * 6);
      const x = hd.top.x, y = hd.top.y - 6;
      const s = 3 * (1 + 0.6 * Math.max(0, 1 - (f - m.f0) / 5)); // 出现时从大收小
      g.lineStyle(1, 0xffd84a, a).strokeRect(x - s, y - s, s * 2, s * 2);
      g.fillStyle(0xffd84a, a).fillRect(x - 0.5, y - s - 3, 1, 3);
      // 虚线巡逻路线：按时间一段段画出来
      let prev = hd.foot;
      const shown = Math.min(1, (f - m.f0) / 12) * m.path.length;
      m.path.forEach((n, i) => {
        if (i >= shown) return;
        dashed(g, prev.x, prev.y, n.x, n.y, 0xffd84a, a * 0.85);
        prev = n;
      });
    }
  }
}

function dashed(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, col: number, a: number): void {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(d / 4);
  g.lineStyle(1, col, a);
  for (let i = 0; i < n; i += 2) {
    const t0 = i / n, t1 = Math.min(1, (i + 1) / n);
    g.lineBetween(x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0, x0 + (x1 - x0) * t1, y0 + (y1 - y0) * t1);
  }
}
export const tileWorld = (p: [number, number]): Pt => ({ x: p[0] * TILE + TILE / 2, y: p[1] * TILE + TILE / 2 });

// ═════════════════════════ 标题场景 ═════════════════════════
/** 屏幕空间：画在叠加层容器里（容器坐标 = 画布像素），所以负片后处理也作用在标题上 */
export class TitleScene {
  private c: Phaser.GameObjects.Container | null = null;
  private f0 = 0;
  private n = 0;

  constructor(private scene: Phaser.Scene, private parent: Phaser.GameObjects.Container) {}

  /** 片基图按需加载（只有预告片模式会打包它们）；加载完成时 resolve */
  static preload(scene: Phaser.Scene): Promise<void> {
    const want = [['trailer_title_bg', titleBgUrl], ['trailer_title_bg_vertical', titleBgVUrl]].filter(([k]) => !scene.textures.exists(k));
    if (!want.length) return Promise.resolve();
    return new Promise((resolve) => {
      want.forEach(([k, u]) => scene.load.image(k, u));
      scene.load.once(Phaser.Loader.Events.COMPLETE, () => resolve());
      scene.load.start();
    });
  }

  show(ev: UiTitle, f: number, n: number, W: number, H: number): void {
    this.clear();
    const s = this.scene;
    const c = s.add.container(0, 0);
    c.add(s.add.rectangle(0, 0, W, H, 0x000000).setOrigin(0, 0));
    const key = ev.bg === undefined ? (H > W ? 'trailer_title_bg_vertical' : 'trailer_title_bg') : ev.bg ? `trailer_${ev.bg === 'title' ? 'title_bg' : 'title_bg_vertical'}` : null;
    if (key && s.textures.exists(key)) {
      const im = s.add.image(W / 2, H / 2, key);
      const k = Math.max(W / im.width, H / im.height);
      im.setScale(k);
      c.add(im);
      c.add(s.add.rectangle(0, 0, W, H, 0x000000, ev.dim ?? 0.25).setOrigin(0, 0));
    }
    const font = '"Zpix", "Fusion Pixel 12px", "SimSun", "Noto Serif SC", serif';
    const size = ev.size ?? Math.round(Math.min(W, H) * (H > W ? 0.16 : 0.17));
    const cy = H > W ? H * 0.42 : H * 0.46;
    const title = s.add.text(W / 2, cy, ev.text, { fontFamily: font, fontSize: `${size}px`, color: '#f2ead8', align: 'center' }).setOrigin(0.5).setLetterSpacing(size * 0.18).setShadow(0, 0, 'rgba(255,90,60,0.55)', size * 0.18, false, true);
    const fit = (t: Phaser.GameObjects.Text) => { if (t.width > W * 0.9) t.setScale((W * 0.9) / t.width); };
    fit(title);
    c.add(title);
    let y = cy + size * 0.75;
    if (ev.sub) { const t = s.add.text(W / 2, y, ev.sub, { fontFamily: font, fontSize: `${Math.round(size * 0.24)}px`, color: '#d8cfb8', align: 'center' }).setOrigin(0.5, 0).setLetterSpacing(size * 0.05); fit(t); c.add(t); y += size * 0.42; }
    if (ev.small) { const t = s.add.text(W / 2, y, ev.small, { fontFamily: font, fontSize: `${Math.round(Math.max(size * 0.28, Math.min(W, H) * 0.03))}px`, color: '#c8bfa8', align: 'center' }).setOrigin(0.5, 0); fit(t); c.add(t); }
    this.parent.add(c);
    this.c = c; this.f0 = f; this.n = n;
  }

  /** 每帧：片门微抖、最后 1 秒微推；超时收起 */
  update(f: number, W: number, H: number): void {
    const c = this.c;
    if (!c) return;
    const k = f - this.f0;
    if (k >= this.n) { this.clear(); return; }
    const jitter = Math.sin(k * 2.7) * 0.6 + Math.sin(k * 0.9) * 0.4;
    const push = 1 + 0.03 * Math.max(0, (k - (this.n - 30)) / 30);
    c.setScale(push).setPosition((W / 2) * (1 - push), (H / 2) * (1 - push) + jitter);
  }

  clear(): void { this.c?.destroy(); this.c = null; }
}

// ═════════════════════════ 游戏界面 ═════════════════════════
/** 假的输入：每帧把脚本里这一帧的动作当成"刚按下" */
class ScriptInput {
  pressed = new Set<string>();
  ax = { x: 0, y: 0 };
  menuOpen = true;
  justDown(a: string): boolean { return this.pressed.has(a); }
  isDown(a: string): boolean { return this.pressed.has(a); }
  axis(): { x: number; y: number } { return this.ax; }
  update(): void {}
}

type Step = { frame: number; act: (inp: ScriptInput) => void };

export class GameUi {
  private steps: Step[] = [];
  private end = -1;
  private inp = new ScriptInput();
  private extra: HTMLElement | null = null;
  private dice: { f0: number; label?: string; num: number; roll: number } | null = null;

  constructor(private s: GameScene, private fps: number) {}

  get running(): boolean { return this.end >= 0; }

  stop(): void {
    if (this.end < 0) return;
    this.end = -1; this.steps = []; this.dice = null;
    this.extra?.remove(); this.extra = null;
    this.s.modals.closeAll();
  }

  open(ev: UiGame, f: number): void {
    this.stop();
    const s = this.s, n = Math.max(1, Math.round(ev.dur * this.fps)), dt = 1 / this.fps;
    this.end = f + n;
    const at = (sec: number) => f + Math.round(sec * this.fps);
    switch (ev.op) {
      case 'arcade': {
        const host = { get: () => undefined, set: () => {}, sfx: () => {}, after: () => {}, metaEggs: () => false };
        const m = new ArcadeModal(s.modals, host, Math.random);
        s.modals.push(m);
        // 先在后台开局并玩一会儿，画面里才有陨石和齿轮
        const warm = ev.warm ?? 2.5;
        // 标题画面要过 0.25 秒才认 E：先空跑 10 帧，再按一下 E 开局
        for (let i = 0; i < 10; i++) m.update(this.inp as unknown as InputMap, dt);
        this.inp.pressed = new Set(['interact']);
        m.update(this.inp as unknown as InputMap, dt);
        this.inp.pressed.clear();
        for (let i = 0; i < Math.round(warm * this.fps); i++) m.update(this.inp as unknown as InputMap, dt);
        // 街机屏幕放大到接近满屏（scale 可在时间轴里用 zoom 改）
        const wrap = m.el.querySelector('.arc-wrap') as HTMLElement | null;
        if (wrap) Object.assign(wrap.style, { transform: `scale(${ev.zoom ?? 1.5})`, transformOrigin: '50% 38%' });
        const keys = ev.input ?? [];
        keys.forEach((k, i) => {
          const t = ((i + 0.5) / keys.length) * ev.dur * 0.9;
          const dx = k === 'A' || k === 'LEFT' ? -1 : 1;
          this.steps.push({ frame: at(t), act: (p) => { p.ax = { x: dx, y: 0 }; } });
          this.steps.push({ frame: at(t) + 1, act: (p) => { p.ax = { x: 0, y: 0 }; } });
        });
        return;
      }
      case 'dial': {
        const m = new DialModal(s.modals, () => {});
        s.modals.push(m);
        const d = ev.digits ?? '';
        [...d].forEach((ch, i) => this.steps.push({ frame: at(0.05 + (i / Math.max(1, d.length)) * ev.dur * 0.7), act: () => m.press(ch) }));
        return;
      }
      case 'clueboard': {
        s.state.setFlag('flag_clueboard_unlocked');
        const ids = ev.input ?? [];
        ids.forEach((id) => { if (!s.state.d.clues.includes(id)) s.state.giveClue(id); });
        s.openClueBoard();
        const menu = s.modals.top as ListMenu;
        // 每张卡：往下移到它那一行再按 E；行号按菜单项数据算（第 0 行是【连线】）
        const items = (menu as unknown as { items: { label: string }[] }).items;
        let cur = 0, t = 0.12;
        const gap = (ev.dur * 0.6) / Math.max(1, ids.length * 3);
        ids.forEach((id) => {
          const title = s.state.clueDetail(id).title;
          const row = items.findIndex((it) => it.label.includes(title));
          if (row < 0) return;
          for (; cur < row; cur++) { this.steps.push({ frame: at(t), act: (p) => p.pressed.add('move_down') }); t += gap / 2; }
          this.steps.push({ frame: at(t), act: (p) => p.pressed.add('interact') }); t += gap;
        });
        // 回到【连线】那一行，盖章（不真的调推论，免得触发剧情）
        this.steps.push({ frame: at(Math.max(t, ev.dur * 0.62)), act: () => { menu.sel = 0; (menu as unknown as { renderSel(): void }).renderSel?.(); this.stamp(ev.stamp ?? '推论成立'); } });
        return;
      }
      case 'd20': {
        const v = ev.value ?? 17;
        const m = new DiceModal(s.modals, v, undefined, Math.random);
        s.modals.push(m);
        const num = m.el.querySelector('.dice-num') as HTMLElement | null;
        m.el.querySelectorAll('.cu-foot').forEach((e) => e.remove()); // 预告片里不要"E 关闭"
        // 游戏里骰子滚 0.7 秒；蒙太奇一刀只有 1 秒，先在后台滚掉一截，roll 秒后停在点数上（默认 0.35）
        const roll = Math.min(DICE_ROLL_S, ev.roll ?? 0.35);
        for (let i = 0; i < Math.round((DICE_ROLL_S - roll) * this.fps); i++) m.update(this.inp as unknown as InputMap, dt);
        this.dice = { f0: f, label: ev.label ?? (v >= 10 ? '成功' : undefined), num: v, roll };
        this.steps.push({ frame: f + Math.round((roll + 0.08) * this.fps), act: () => {
          if (num && this.dice?.label) { this.extra = h('div', { class: 'trailer-d20-label' }, this.dice.label); Object.assign(this.extra.style, { color: '#2f8a3a', fontSize: 'calc(var(--z) * 12px)', marginTop: '0.1em', letterSpacing: '0.3em', fontWeight: 'bold' }); num.after(this.extra); }
        } });
        return;
      }
    }
  }

  private stamp(text: string): void {
    const top = this.s.modals.top?.el;
    if (!top) return;
    const st = h('div', { class: 'trailer-stamp' }, text);
    Object.assign(st.style, { position: 'absolute', left: '50%', top: '42%', transform: 'translate(-50%, -50%) rotate(-12deg)', border: '0.12em solid #d23a2a', color: '#d23a2a',
      padding: '0.1em 0.5em', fontSize: 'calc(var(--z) * 22px)', letterSpacing: '0.2em', background: 'rgba(255,240,220,0.08)', pointerEvents: 'none', zIndex: '9' });
    top.append(st);
    this.extra?.remove();
    this.extra = st;
  }

  tick(f: number): void {
    if (this.end < 0) return;
    if (f >= this.end) { this.stop(); return; }
    this.inp.pressed.clear();
    for (const st of this.steps) if (st.frame === f) st.act(this.inp);
    this.s.modals.update(this.inp as unknown as InputMap, 1 / this.fps);
    if (this.dice && this.extra && this.extra.classList.contains('trailer-stamp') === false) {
      const k = Math.min(1, (f - this.dice.f0 - (this.dice.roll + 0.08) * this.fps) / 6);
      this.extra.style.opacity = String(Math.max(0, k));
    }
    if (this.extra?.classList.contains('trailer-stamp')) {
      const k = Math.min(1, ((Number(this.extra.dataset.k ?? 0)) + 1) / 5);
      this.extra.dataset.k = String(Number(this.extra.dataset.k ?? 0) + 1);
      this.extra.style.opacity = String(k);
      this.extra.style.transform = `translate(-50%, -50%) rotate(-12deg) scale(${(1.6 - 0.6 * k).toFixed(3)})`;
    }
  }
}

// ═════════════════════════ 烧印 / 粉笔符号 ═════════════════════════
const SYM_ID: Record<string, string> = { key: 'sym_key', eye: 'sym_eye', bridge: 'sym_broken_bridge', broken_bridge: 'sym_broken_bridge', tower: 'sym_tower', drop: 'sym_drop', arrow_down: 'sym_arrow_down', lamp: 'sym_lamp', hand: 'sym_hand' };
type SymMark = { obj: Phaser.GameObjects.Image | Phaser.GameObjects.Text; halo: Phaser.GameObjects.Image | null; f0: number; n: number; style: 'burn' | 'chalk'; hold: boolean; fh: number; sc: number; seed: number };

/** fx burn：符号从无到有烧出来（白热 → 橙色光晕 → 留下发光的烙印），或像粉笔一笔笔画出来（style chalk） */
export class SymbolMarks {
  private marks: SymMark[] = [];
  constructor(private s: Phaser.Scene) {}

  reset(): void { this.marks.forEach((m) => { m.obj.destroy(); m.halo?.destroy(); }); this.marks = []; }

  add(f: number, n: number, at: Pt, symbol: string, style: 'burn' | 'chalk', hold: boolean, sizeTiles: number, depth: number | undefined): void {
    const s = this.s;
    const sym = SYM_ID[symbol] ?? (symbol.startsWith('sym_') ? symbol : `sym_${symbol}`);
    const man = s.registry.get('manifest') as { byKey: Map<string, { frame_names?: Record<string, number> }> } | null;
    const sheet = style === 'burn' ? 'tiles_dark_burn_mark' : 'tiles_dark_chalk_symbols';
    const fi = man?.byKey.get(sheet)?.frame_names?.[style === 'burn' ? `${sym}_glow` : sym];
    const size = sizeTiles * TILE;
    const d = depth ?? (style === 'burn' ? 10550 : 10540); // 默认在黑暗遮罩上面，暗处也看得见
    let obj: Phaser.GameObjects.Image | Phaser.GameObjects.Text;
    let fh = 0;
    if (fi !== undefined && s.textures.exists(sheet)) {
      const im = s.add.image(at.x, at.y, sheet, fi);
      fh = im.height;
      obj = im.setScale(size / im.width);
    } else {
      // 没有帧就画字（同游戏里烧印点的退路）
      obj = s.add.text(at.x, at.y, symbolName(sym), { fontFamily: 'monospace', fontSize: '12px', color: style === 'burn' ? '#fff3c0' : '#e8e8e0', resolution: 8 }).setOrigin(0.5);
      obj.setScale(size / Math.max(obj.width, obj.height));
    }
    obj.setDepth(d).setAlpha(0);
    let halo: Phaser.GameObjects.Image | null = null;
    if (style === 'burn') {
      makeHaloTexture(s);
      halo = s.add.image(at.x, at.y, 'trailer_halo').setDisplaySize(size * 3, size * 3).setBlendMode(Phaser.BlendModes.ADD).setTint(0xff7a30).setDepth(d - 1).setAlpha(0);
    }
    this.marks.push({ obj, halo, f0: f, n, style, hold, fh, sc: obj.scaleX, seed: this.marks.length * 7.3 + at.x * 0.13 });
  }

  update(f: number, fps: number): void {
    for (const m of this.marks) {
      const k = (f - m.f0) / m.n; // 0..1 是"烧 / 画"的过程，>1 是之后
      if (k < 0) continue;
      const after = Math.max(0, f - m.f0 - m.n) / fps;
      const fadeOut = m.hold ? 1 : Math.max(0, 1 - after / 0.4);
      if (m.style === 'burn') {
        const flick = 0.85 + 0.15 * Math.sin((f + m.seed) * 1.7) * Math.sin((f + m.seed) * 0.63);
        const p = Math.min(1, k);
        // 先白热（tint 发白）再降到正常颜色
        const heat = Math.max(0, 1 - Math.abs(p - 0.55) / 0.45);
        m.obj.setAlpha(Math.min(1, p * 1.6) * fadeOut);
        if (m.obj instanceof Phaser.GameObjects.Image) m.obj.setTint(Phaser.Display.Color.GetColor(255, Math.round(255 - 40 * (1 - heat)), Math.round(255 - 120 * (1 - heat) - 60 * heat)));
        m.obj.setScale(m.sc * (0.82 + 0.18 * (1 - (1 - p) ** 3)));
        const glow = k <= 1 ? (0.25 + 0.75 * heat) * flick : 0.35 * flick; // 烧完后留一点余光
        m.halo?.setAlpha(glow * fadeOut);
      } else {
        // 粉笔：从上往下一笔一笔显出来（裁切高度按步进增长），带一点抖
        const steps = 6, p = Math.min(1, k);
        const shown = Math.min(1, Math.floor(p * steps + 0.999) / steps);
        if (m.obj instanceof Phaser.GameObjects.Image && m.fh) m.obj.setCrop(0, 0, m.obj.width, m.fh * shown);
        m.obj.setAlpha(Math.min(0.92, 0.35 + p) * fadeOut);
      }
    }
  }
}

function symbolName(sym: string): string {
  return ({ sym_key: '钥匙', sym_eye: '眼睛', sym_broken_bridge: '断桥', sym_tower: '塔', sym_drop: '水滴', sym_arrow_down: '向下', sym_lamp: '灯', sym_hand: '手' } as Record<string, string>)[sym] ?? sym;
}

function makeHaloTexture(s: Phaser.Scene): void {
  if (s.textures.exists('trailer_halo')) return;
  const N = 128, cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const ctx = cv.getContext('2d')!;
  const g = ctx.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, N, N);
  s.textures.addCanvas('trailer_halo', cv);
}

/** 时间轴里用到的特写大图（tex 以 cu_ / cg_ / card_ / photo_ 开头、又不是已加载的贴图）：开场前按需加载成贴图 */
export async function preloadCloseupTextures(s: Phaser.Scene, keys: string[]): Promise<void> {
  const { loadCloseup } = await import('../../ui/closeup');
  const want = [...new Set(keys)].filter((k) => /^(cu|cg|card|photo)_/.test(k) && !s.textures.exists(k));
  const urls = await Promise.all(want.map(async (k) => [k, await loadCloseup(k)] as const));
  const ok = urls.filter(([, u]) => !!u);
  urls.filter(([, u]) => !u).forEach(([k]) => console.warn('[trailer] 找不到特写图', k));
  if (!ok.length) return;
  await new Promise<void>((resolve) => {
    ok.forEach(([k, u]) => s.load.image(k, u!));
    s.load.once(Phaser.Loader.Events.COMPLETE, () => resolve());
    s.load.start();
  });
}
