// D1 后屋街机《火箭回收》（GDD §11 #64）的弹窗：标题 → 一局 → 结算（纪念章、榜首彩蛋）→ 输入缩写 → 榜单。
// 游戏画面是 72×96 的粗像素 canvas（CSS 放大、不平滑），文字用 DOM。美术的机箱 / 精灵表到了再换（arcade_cabinet、arcade_sprites）。
import type { InputMap } from '../core/input';
import type { Modal, ModalStack } from './modals';
import { h } from './dom';
import { assetUrl } from './closeup';

// 美术素材（GDD #64，claude/art-interactions）：机箱 543×1336、屏幕孔洞 screen；精灵表 6 格 64×64（火箭 / 零件 / 陨石 / 爆炸 ×3）；开机 / 结束画面 480×640
const CAB = { w: 543, h: 1336, screen: { x: 135, y: 238, w: 273, h: 403 } };
let imgs: Record<string, HTMLImageElement> | null = null;
function art(): Record<string, HTMLImageElement> {
  if (!imgs) {
    const ld = (f: string) => { const i = new Image(); i.src = assetUrl(f); return i; };
    imgs = { spr: ld('sprites/spr_arcade_rocket.png'), attract: ld('ui/ui_arcade_attract.png'), over: ld('ui/ui_arcade_gameover.png') };
  }
  return imgs;
}
const ok = (i: HTMLImageElement | undefined): i is HTMLImageElement => !!i && i.complete && i.naturalWidth > 0;
import {
  ARC, ARC_H, ARC_W, BADGE_DESC, BADGE_NAME, DEFAULT_FASTEST, EZRA_TOP, badgesFor, boardRows, cleanInitials, fmtTime, isCheat, laneX, makesBoard, newGame, stepGame,
  type ArcState, type Badge, type BoardRow,
} from '../game/arcade';
import { EXTRAS } from '../game/extras2';

/** 存档读写（GameState.vars）和事件回调 */
export interface ArcadeHost {
  get(k: string): number | string | undefined;
  set(k: string, v: number | string): void;
  sfx(id: 'catch' | 'hit' | 'over' | 'start' | 'move' | 'good'): void;
  /** 关掉街机后要播的对白（榜首彩蛋、秘籍、纪念章） */
  after(dialogue: string): void;
  /** "制作者彩蛋"开关：开着时榜首彩蛋播破第四面墙的版本 */
  metaEggs(): boolean;
  /** 第二批：记探索日志（E2 / E4 / E17 / E9） */
  explore?(key: string): void;
  /** E9 调试画面的格子（给一枚代币，只一次） */
  debugCell?(): void;
}

/** E9 调试画面（制作者彩蛋）：秘籍 EZR 用过、或三枚纪念章集齐，开着"制作者彩蛋"，且还没进过 → 下一次按开始进 */
export function debugRoomReady(get: (k: string) => unknown, metaEggs: boolean): boolean {
  if (!metaEggs || get('arcade_debug_seen')) return false;
  return !!get('egg_ezr') || ['dust', 'full', 'empty'].every((b) => get(`arcade_badge_${b}`));
}

/** 榜单每行拆成四列（名次 / 缩写 / 分数 / 留言记号），交给 CSS 网格对齐 */
export function boardCells(rows: { name: string; score: number; who?: string }[], egg: boolean): { rank: string; name: string; score: string; mark: string }[] {
  return rows.map((r, i) => ({ rank: String(i + 1), name: r.name, score: r.who === 'zzz' ? '睡着了' : String(r.score), mark: r.who === 'ezra' && egg ? '✎' : '' }));
}

type Phase = 'title' | 'play' | 'result' | 'entry' | 'board' | 'debug';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export class ArcadeModal implements Modal {
  el: HTMLElement;
  private cv: HTMLCanvasElement;
  private cx: CanvasRenderingContext2D | null;
  private top: HTMLElement;
  private bottom: HTMLElement;
  private phase: Phase = 'title';
  private g: ArcState = newGame();
  private t = 0;
  private moveQ = 0;
  private prevAxis = { x: 0, y: 0 };
  private entry = { s: ['A', 'A', 'A'], i: 0 };
  private resultLines: string[] = [];
  private pending: string[] = [];
  private flash = 0;
  private boom: { lane: number; t: number } | null = null;
  private medals: Badge[] = [];

  constructor(private stack: ModalStack, private host: ArcadeHost, private rnd = Math.random) {
    this.cv = h('canvas', { class: 'arc-cv', width: String(ARC_W), height: String(ARC_H) }) as HTMLCanvasElement;
    this.cx = this.cv.getContext('2d');
    this.top = h('div', { class: 'arc-top' });
    this.bottom = h('div', { class: 'arc-bottom' });
    const sc = CAB.screen, pct = (a: number, b: number) => `${(a / b) * 100}%`;
    const screen = h('div', { class: 'arc-screen' }, this.cv, this.top);
    Object.assign(screen.style, { left: pct(sc.x, CAB.w), top: pct(sc.y, CAB.h), width: pct(sc.w, CAB.w), height: pct(sc.h, CAB.h) });
    const cab = h('div', { class: 'arc-cab' }, h('div', { class: 'arc-marquee' }, '火箭回收'), screen);
    cab.style.backgroundImage = `url(${assetUrl('ui/ui_arcade_cabinet.png')})`;
    this.el = h('div', { class: 'closeup arcade' }, h('div', { class: 'arc-wrap' }, cab, this.bottom));
    art();
    // 触屏：点屏幕左半 / 右半换道；其他阶段点一下 = E
    this.cv.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (this.phase === 'play') { const r = this.cv.getBoundingClientRect(); this.moveQ = e.clientX < r.left + r.width / 2 ? -1 : 1; }
      else this.confirm();
    });
    this.el.addEventListener('pointerdown', (e) => { if (e.target === this.el) { e.stopPropagation(); this.exit(); } });
    this.render();
  }

  private get playerRows(): BoardRow[] {
    try { const v = this.host.get('arcade_board'); return typeof v === 'string' ? JSON.parse(v) : []; } catch { return []; }
  }
  private num(k: string): number { return Number(this.host.get(k) ?? 0); }
  private get plane(): boolean { return !!this.host.get('egg_ezr'); }

  /** E9：方向键选中右下角的小格子 */
  private debugSel = false;
  private enterDebug(): void {
    this.host.set('arcade_debug_seen', 1);
    this.host.explore?.('arcade_debug_room');
    this.phase = 'debug'; this.debugSel = false; this.render();
  }
  private debugCellHit(): void {
    const d = EXTRAS.e9_debug_room.hidden_cell;
    const first = !this.host.get('arcade_debug_cell');
    this.host.set('arcade_debug_cell', 1);
    if (first) this.host.debugCell?.();
    this.host.explore?.('arcade_debug_inner');
    this.host.sfx('good');
    this.screenText.querySelector('.arc-debug-msg')?.replaceChildren(d.text, h('br'), d.after);
  }
  private start(): void { this.g = newGame(); this.phase = 'play'; this.t = 0; this.host.sfx('start'); this.render(); }
  private exit(): void { this.stack.close(this); }
  onClose(): void { for (const d of this.pending) this.host.after(d); }

  /** 一局结束：记分、纪念章、最快纪录、榜首彩蛋 */
  private finish(): void {
    const g = this.g, H = this.host;
    H.set('arcade_plays', this.num('arcade_plays') + 1);
    if (g.score > this.num('arcade_best')) H.set('arcade_best', g.score);
    const zero = g.score === 0 ? this.num('arcade_zero') + 1 : 0;
    H.set('arcade_zero', zero);
    const have = new Set<Badge>((['dust', 'full', 'empty'] as Badge[]).filter((b) => H.get(`arcade_badge_${b}`)));
    const lines = [`得分 ${g.score}　接到零件 ${g.caught}`];
    this.medals = [];
    for (const b of badgesFor(g, zero, have)) { H.set(`arcade_badge_${b}`, 1); lines.push(`纪念章：${BADGE_NAME[b]}`); this.medals.push(b); this.pending.push(`dlg_extra_arcade_badge_${b}`); H.sfx('good'); }
    if (g.clearT !== null && g.clearT < Number(H.get('arcade_fastest') ?? DEFAULT_FASTEST.sec)) { H.set('arcade_fastest', Math.round(g.clearT * 10) / 10); lines.push(`⏱ 最快满载 ${fmtTime(g.clearT)}！`); }
    if (g.score > EZRA_TOP && !H.get('egg_arcade_top')) { H.set('egg_arcade_top', 1); lines.push('涂改液底下，好像露出了一行字……'); this.pending.push(H.metaEggs() ? 'dlg_extra_arcade_top' : 'dlg_extra_arcade_top_alt'); }
    this.resultLines = lines;
    this.phase = 'result';
    this.render();
  }

  private confirm(): void {
    switch (this.phase) {
      case 'title': if (debugRoomReady((k) => this.host.get(k), this.host.metaEggs())) this.enterDebug(); else this.start(); break;
      case 'debug': if (this.debugSel) this.debugCellHit(); else { this.phase = 'title'; this.render(); } break;
      case 'result':
        if (makesBoard(this.playerRows, this.g.score)) { this.phase = 'entry'; this.entry = { s: ['A', 'A', 'A'], i: 0 }; }
        else this.phase = 'board';
        this.render(); break;
      case 'entry': {
        if (this.entry.i < 2) { this.entry.i++; this.render(); break; }
        const name = cleanInitials(this.entry.s.join(''));
        const rows = [...this.playerRows, { name, score: this.g.score }];
        this.host.set('arcade_board', JSON.stringify(rows.sort((a, b) => b.score - a.score).slice(0, 9)));
        if (this.g.clearT !== null && Number(this.host.get('arcade_fastest') ?? 999) === Math.round(this.g.clearT * 10) / 10) this.host.set('arcade_fastest_name', name);
        // E1 秘籍：输入 E Z R → 之后的火箭换成纸飞机（没有任何实用效果）
        if (isCheat(name) && !this.host.get('egg_ezr')) { this.host.set('egg_ezr', 1); this.host.sfx('good'); this.pending.push('dlg_extra_arcade_cheat_ezr'); }
        this.phase = 'board'; this.render(); break;
      }
      case 'board': if (debugRoomReady((k) => this.host.get(k), this.host.metaEggs())) this.enterDebug(); else this.start(); break;
      default: break;
    }
  }

  update(inp: InputMap, dt: number): void {
    this.t += dt;
    const ax = inp.axis();
    const edgeX = ax.x !== 0 && Math.sign(ax.x) !== Math.sign(this.prevAxis.x) ? Math.sign(ax.x) : 0;
    const edgeY = ax.y !== 0 && Math.sign(ax.y) !== Math.sign(this.prevAxis.y) ? Math.sign(ax.y) : 0;
    this.prevAxis = { x: ax.x, y: ax.y };
    if (inp.justDown('cancel') || inp.justDown('pause')) {
      if (this.phase === 'play') { this.g.over = true; this.finish(); } else this.exit();
      return;
    }
    if (this.phase === 'play') {
      const move = this.moveQ || edgeX;
      this.moveQ = 0;
      if (move) this.host.sfx('move');
      stepGame(this.g, dt, move, this.rnd);
      for (const e of this.g.ev) { if (e === 'catch' || e === 'hit') this.host.sfx(e); if (e === 'hit') { this.flash = 0.25; this.boom = { lane: this.g.lane, t: 0 }; } }
      if (this.boom) { this.boom.t += dt; if (this.boom.t > 0.36) this.boom = null; }
      this.flash = Math.max(0, this.flash - dt);
      if (this.g.over) { this.host.sfx('over'); this.finish(); return; }
      this.draw();
      this.top.textContent = `分数 ${this.g.score}　${'♥'.repeat(Math.max(0, this.g.lives))}　×${Math.min(ARC.comboMax, 1 + Math.floor(this.g.combo / ARC.comboStep))}　${Math.max(0, Math.ceil(ARC.duration - this.g.t))}s`;
      return;
    }
    if (this.phase === 'entry' && (edgeX || edgeY)) {
      if (edgeX) this.entry.i = Math.max(0, Math.min(2, this.entry.i + edgeX));
      if (edgeY) { const c = LETTERS.indexOf(this.entry.s[this.entry.i]); this.entry.s[this.entry.i] = LETTERS[(c - edgeY + LETTERS.length) % LETTERS.length]; }
      this.render();
    }
    if (this.phase === 'debug' && (edgeX || edgeY)) { this.debugSel = edgeX > 0 || edgeY > 0; this.screenText.querySelector('.arc-debug-cell')?.classList.toggle('sel', this.debugSel); }
    if (this.t > 0.25 && inp.justDown('interact')) this.confirm();
  }

  // ── 画面 ──
  private draw(): void {
    const c = this.cx;
    if (!c) return;
    c.fillStyle = this.flash > 0 ? '#3a0d12' : '#05060f';
    c.fillRect(0, 0, ARC_W, ARC_H);
    // 星星（随时间往下流）
    c.fillStyle = '#6a6f9a';
    for (let i = 0; i < 14; i++) { const y = (i * 37 + this.g.t * 18 * (1 + (i % 3))) % ARC_H; c.fillRect((i * 29) % ARC_W, Math.floor(y), 1, 1); }
    // 道的分隔
    c.fillStyle = '#141833';
    for (let l = 1; l < ARC.lanes; l++) c.fillRect(Math.round((ARC_W / ARC.lanes) * l), 0, 1, ARC_H);
    const A = art(), spr = ok(A.spr) ? A.spr : null;
    c.imageSmoothingEnabled = false;
    const blit = (f: number, x: number, y: number, size: number) => { if (spr) c.drawImage(spr, f * 64, 0, 64, 64, Math.round(x - size / 2), Math.round(y - size / 2), size, size); };
    for (const o of this.g.objs) {
      const x = laneX(o.lane), y = Math.round(o.y);
      if (spr) blit(o.kind === 'part' ? 1 : 2, x, y, o.kind === 'part' ? 9 : 11);
      else if (o.kind === 'part') { c.fillStyle = '#f2c94c'; c.fillRect(x - 3, y - 3, 6, 6); }
      else { c.fillStyle = '#7a6e66'; c.fillRect(x - 4, y - 3, 8, 6); c.fillRect(x - 3, y - 4, 6, 8); }
    }
    const rx = laneX(this.g.lane), ry = ARC.rocketY;
    if (this.plane) { c.fillStyle = '#f4f1e8'; c.beginPath(); c.moveTo(rx, ry - 6); c.lineTo(rx + 5, ry + 4); c.lineTo(rx, ry + 1); c.lineTo(rx - 5, ry + 4); c.closePath(); c.fill(); }
    else if (spr) blit(0, rx, ry, 14);
    else { c.fillStyle = '#e8e8f0'; c.fillRect(rx - 2, ry - 5, 4, 9); c.fillStyle = '#d0453a'; c.fillRect(rx - 1, ry - 7, 2, 2); }
    if (this.boom && spr) blit(3 + Math.min(2, Math.floor(this.boom.t / 0.12)), laneX(this.boom.lane), ry - 2, 16);
  }

  private drawText(lines: string[], bg: 'attract' | 'over' | null = null, dim = 0.55, board = false): void {
    const c = this.cx;
    if (!c) return;
    c.fillStyle = '#05060f'; c.fillRect(0, 0, ARC_W, ARC_H);
    const im = bg ? art()[bg] : null;
    const paint = () => { if (im && ok(im)) { c.imageSmoothingEnabled = false; c.drawImage(im, 0, 0, ARC_W, ARC_H); c.fillStyle = `rgba(5,6,15,${dim})`; c.fillRect(0, 0, ARC_W, ARC_H); } };
    paint();
    if (im && !im.complete) im.addEventListener('load', paint, { once: true });
    this.screenText.textContent = '';
    this.screenText.classList.toggle('board', board);
    this.screenText.append(...lines.map((l) => h('div', {}, l)));
    if (this.phase === 'result' && this.medals.length) this.screenText.append(h('div', { class: 'arc-medals' }, ...this.medals.map((b) => h('img', { src: assetUrl(`icons/icon_arcade_medal_${b}.png`), alt: BADGE_NAME[b], title: BADGE_DESC[b] }))));
  }
  private screenTextEl: HTMLElement | null = null;
  private get screenText(): HTMLElement {
    if (!this.screenTextEl) { this.screenTextEl = h('div', { class: 'arc-text' }); this.cv.parentElement?.append(this.screenTextEl); }
    return this.screenTextEl;
  }

  private render(): void {
    const best = this.num('arcade_best');
    const fastest = Number(this.host.get('arcade_fastest') ?? DEFAULT_FASTEST.sec);
    const fastName = String(this.host.get('arcade_fastest_name') ?? DEFAULT_FASTEST.name);
    if (this.phase === 'play') { if (this.screenTextEl) this.screenTextEl.textContent = ''; this.bottom.textContent = '← → 换道（触屏点左右半屏）　Esc 结束'; return; }
    if (this.phase === 'title') {
      this.top.textContent = `最高分 ${best}`;
      this.drawText(['', '', '', '', '接住零件　躲开陨石', '', '按 E 开始'], 'attract', 0.15);
      // E17 小雾团：开机画面右下角的角标 + 一句
      const m = EXTRAS.e17_mascot;
      this.screenText.append(h('div', { class: 'arc-mascot' }, h('img', { src: assetUrl('ui/ui_arcade_mascot_badge.png'), alt: m.name }), h('span', {}, m.arcade_corner_caption)));
      this.host.explore?.('mascot_seen');
      this.bottom.textContent = 'E 开始　Esc 离开';
    } else if (this.phase === 'debug') {
      const d = EXTRAS.e9_debug_room;
      this.top.textContent = d.title;
      this.drawText([], null, 0.55);
      const cell = h('div', { class: 'arc-debug-cell' }, d.hidden_cell.label);
      cell.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.debugSel = true; this.debugCellHit(); });
      this.screenText.append(h('div', { class: 'arc-debug' }, h('div', { class: 'arc-debug-title' }, d.title), ...d.body.split('\n').map((l) => h('div', {}, l)), h('div', { class: 'arc-debug-msg' }), cell));
      this.bottom.textContent = d.exit_hint;
    } else if (this.phase === 'result') {
      this.top.textContent = 'GAME OVER';
      this.drawText(this.resultLines, 'over', 0.5);
      this.bottom.textContent = 'E 继续';
    } else if (this.phase === 'entry') {
      this.top.textContent = '进榜了！输入缩写';
      this.drawText([this.entry.s.map((ch, i) => (i === this.entry.i ? `[${ch}]` : ` ${ch} `)).join(''), '', '↑↓ 换字母', '←→ 换位置', 'E 确定']);
      this.bottom.textContent = `得分 ${this.g.score}`;
    } else {
      const rows = boardRows(this.playerRows);
      this.top.textContent = '最高分榜';
      this.drawText([], null, 0.55, true);
      this.host.explore?.('arcade_ranking_zzz'); this.host.explore?.('arcade_fastest');
      const cells = boardCells(rows, !!this.host.get('egg_arcade_top'));
      this.screenText.append(
        h('div', { class: 'arc-board' }, ...cells.flatMap((c) => [h('span', { class: 'r' }, c.rank), h('span', { class: 'n' }, c.name), h('span', { class: 's' }, c.score), h('span', { class: 'm' }, c.mark)])),
        h('div', { class: 'arc-board-foot' }, `最快满载 ${fmtTime(fastest)} ─ ${fastName}`),
      );
      this.bottom.textContent = 'E 再来一局　Esc 离开';
    }
  }
}
