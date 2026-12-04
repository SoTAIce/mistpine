// D1 后屋街机《火箭回收》（GDD §11 #64，interactions_design D1、E1–E4）的纯逻辑：一局的推进、榜单、纪念章。不依赖 DOM / Phaser。
// 屏幕是 ARC_W × ARC_H 的粗像素画面（CSS 放大），三条道，火箭在最下面左右换道；上面落零件（接到加分、连击加倍）和陨石（撞到掉命）。

export const ARC_W = 72;
export const ARC_H = 96;
export const ARC = {
  lanes: 3,
  duration: 60,
  lives: 3,
  rocketY: 84,
  /** 下落速度（屏幕像素 / 秒）：开局 → 每秒加速 */
  fall0: 34, fallPerSec: 0.9,
  /** 生成间隔（秒）：开局 → 最短 */
  spawn0: 0.95, spawnMin: 0.38, spawnPerSec: 0.011,
  /** 生成的是陨石的概率 */
  meteorP: 0.38,
  part: 10,
  /** 连击每 5 个倍数 +1，最高 ×4 */
  comboStep: 5, comboMax: 4,
  /** "满载"= 一局接满这么多零件（E3 满载奖、E4 最快纪录的通关条件） */
  fullLoad: 20,
  hitR: 6,
};
export const laneX = (lane: number): number => Math.round((ARC_W / ARC.lanes) * (lane + 0.5));

export interface ArcObj { lane: number; y: number; kind: 'part' | 'meteor' }
export interface ArcState {
  t: number; lane: number; score: number; combo: number; caught: number; lives: number;
  objs: ArcObj[]; spawnT: number; over: boolean;
  /** 接满 fullLoad 个零件时的用时（秒），没接满为 null */
  clearT: number | null;
  /** 本帧事件（给音效 / 闪屏） */
  ev: ('catch' | 'hit' | 'over' | 'full')[];
}

export function newGame(): ArcState {
  return { t: 0, lane: 1, score: 0, combo: 0, caught: 0, lives: ARC.lives, objs: [], spawnT: 0.6, over: false, clearT: null, ev: [] };
}
export const multiplier = (combo: number): number => Math.min(ARC.comboMax, 1 + Math.floor(combo / ARC.comboStep));
export const fallSpeed = (t: number): number => ARC.fall0 + ARC.fallPerSec * t;
export const spawnGap = (t: number): number => Math.max(ARC.spawnMin, ARC.spawn0 - ARC.spawnPerSec * t);

/** 推进一帧。move = -1 / 0 / +1（这一帧按了左 / 右换道） */
export function stepGame(s: ArcState, dt: number, move: number, rnd = Math.random): ArcState {
  s.ev = [];
  if (s.over) return s;
  s.lane = Math.max(0, Math.min(ARC.lanes - 1, s.lane + move));
  s.t += dt;
  const v = fallSpeed(s.t);
  for (const o of s.objs) o.y += v * dt;
  // 碰撞：落到火箭那一行、同一条道
  for (const o of [...s.objs]) {
    if (o.lane === s.lane && Math.abs(o.y - ARC.rocketY) <= ARC.hitR) {
      s.objs.splice(s.objs.indexOf(o), 1);
      if (o.kind === 'part') {
        s.score += ARC.part * multiplier(s.combo);
        s.combo++; s.caught++;
        s.ev.push('catch');
        if (s.caught === ARC.fullLoad) { s.clearT = s.t; s.ev.push('full'); }
      } else {
        s.lives--; s.combo = 0; s.ev.push('hit');
      }
    } else if (o.y > ARC_H + 8) {
      s.objs.splice(s.objs.indexOf(o), 1);
      if (o.kind === 'part') s.combo = 0; // 漏接断连击
    }
  }
  s.spawnT -= dt;
  if (s.spawnT <= 0) {
    s.spawnT = spawnGap(s.t);
    s.objs.push({ lane: Math.floor(rnd() * ARC.lanes) % ARC.lanes, y: -6, kind: rnd() < ARC.meteorP ? 'meteor' : 'part' });
  }
  if (s.lives <= 0 || s.t >= ARC.duration) { s.over = true; s.ev.push('over'); }
  return s;
}

// ── 榜单（E2） ──
export interface BoardRow { name: string; score: number; who?: 'ezra' | 'felix' | 'player' | 'zzz' }
/** 第 1 名：以斯拉（缩写被涂改液涂了三层）；第 2–9 名全是 F.R.；第 10 名永远是 ZZZ（"睡着了"） */
export const EZRA_TOP = 2400;
export const BASE_BOARD: BoardRow[] = [
  { name: '▓▓▓', score: EZRA_TOP, who: 'ezra' },
  ...[2200, 2000, 1800, 1600, 1400, 1200, 1000, 800].map((score) => ({ name: 'F.R', score, who: 'felix' as const })),
];
export const ZZZ_ROW: BoardRow = { name: 'ZZZ', score: 0, who: 'zzz' };

/** 当前榜单：基础 9 行 + 玩家入榜的记录，按分数排序取前 9，再接上 ZZZ */
export function boardRows(player: BoardRow[]): BoardRow[] {
  const rows = [...BASE_BOARD, ...player.map((p) => ({ ...p, who: 'player' as const }))]
    .sort((a, b) => b.score - a.score || (a.who === 'player' ? 1 : -1)); // 同分时老记录在前
  return [...rows.slice(0, 9), ZZZ_ROW];
}
/** 这个分数能不能进榜（进前 9） */
export function makesBoard(player: BoardRow[], score: number): boolean {
  if (score <= 0) return false;
  const rows = boardRows(player).slice(0, 9);
  return score > rows[rows.length - 1].score;
}
/** 入榜名字：三个字母，只留 A–Z 0–9，不足补 A */
export function cleanInitials(s: string): string {
  return (s.toUpperCase().replace(/[^A-Z0-9]/g, '') + 'AAA').slice(0, 3);
}
/** E1 秘籍：榜单输入 E Z R */
export const isCheat = (name: string): boolean => cleanInitials(name) === 'EZR';

// ── 最快纪录（E4） ──
export const DEFAULT_FASTEST = { sec: 41, name: '匿名' };
export const fmtTime = (sec: number): string => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

// ── 纪念章（E3） ──
export type Badge = 'dust' | 'full' | 'empty';
export const BADGE_NAME: Record<Badge, string> = { dust: '吃灰奖', full: '满载奖', empty: '空手奖' };
export const BADGE_DESC: Record<Badge, string> = { dust: '连续三局零分', full: '一局接满 20 个零件', empty: '一局一个零件也没接' };
/** 一局结束后新拿到的纪念章。zeroStreak = 算上这局的连续零分局数 */
export function badgesFor(s: Pick<ArcState, 'score' | 'caught'>, zeroStreak: number, have: Set<Badge>): Badge[] {
  const out: Badge[] = [];
  if (zeroStreak >= 3) out.push('dust');
  if (s.caught >= ARC.fullLoad) out.push('full');
  if (s.caught === 0) out.push('empty');
  return out.filter((b) => !have.has(b));
}
