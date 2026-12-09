// 开发模式下挂在 window 上的测试工具（只在 npm run dev 时加载）。浏览器面板隐藏时 rAF 会被降频，
// 用 run(ms) 手动推进 game.step 就能确定性地测试。所有操作都通过真实的按键事件完成：
//   await tap('E')、await holdRun(['SHIFT','D'], 500)、await run(1000)
//   await goto(12, 20)          按 BFS 路径逐格按住 WASD 走过去（有碰撞，遇到对白/过场会停下）
//   await advance({ choice: 1 }) 一直按 E 推进对白；遇到选项选第 choice 个；遇到 d20 直接掷
import type Phaser from 'phaser';
import { findPath } from '../world/pathfinding';
import type { GameScene } from '../scenes/GameScene';
import { jumpToSegment } from '../story/segments';
import { HALF_TILE, TILE } from '../core/units';
import { currentTarget, guidePoint } from '../game/guide_runtime';

const KC: Record<string, number> = {
  W: 87, A: 65, S: 83, D: 68, E: 69, F: 70, R: 82, G: 71, B: 66, X: 88, Q: 81, C: 67, I: 73, P: 80, V: 86, L: 76, M: 77, N: 78, CTRL: 17,
  TAB: 9, SHIFT: 16, ESC: 27, Z: 90, K: 75, H: 72, J: 74, DELETE: 46, BACKSPACE: 8, ONE: 49, TWO: 50, THREE: 51, F1: 112, UP: 38, DOWN: 40, LEFT: 37, RIGHT: 39, SPACE: 32,
};

export function installTestkit(game: Phaser.Game): void {
  let t = performance.now();
  const held = new Set<string>();
  const mk = (type: string, k: string) => {
    const e = new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true });
    Object.defineProperty(e, 'keyCode', { get: () => KC[k] });
    Object.defineProperty(e, 'which', { get: () => KC[k] });
    return e;
  };
  const down = (k: string) => { if (!held.has(k)) { held.add(k); window.dispatchEvent(mk('keydown', k)); } };
  const up = (k: string) => { if (held.has(k)) { held.delete(k); window.dispatchEvent(mk('keyup', k)); } };
  const releaseAll = () => [...held].forEach(up);
  const S = () => game.scene.getScene('game') as GameScene;
  // 每一帧之后让出微任务，这样剧情脚本（async/await）能在帧之间推进
  const frame = async () => { t = Math.max(t + 16.667, performance.now()); game.step(t, 16.667); for (let i = 0; i < 4; i++) await Promise.resolve(); };
  const run = async (ms: number) => { const n = Math.round(ms / 16.667); for (let i = 0; i < n; i++) await frame(); };
  const holdRun = async (keys: string[], ms: number) => { keys.forEach(down); await run(ms); keys.forEach(up); await run(50); };
  const tap = async (k: string) => { window.dispatchEvent(mk('keydown', k)); await run(34); window.dispatchEvent(mk('keyup', k)); await run(34); };

  const busy = () => { const s = S(); return s.modals.open || s.cutscene > 0 || s.transitioning || s.crossingNow; };

  /** 推进对白 / d20 / 过场，直到能操作为止 */
  const advance = async (opts: { choice?: number | number[]; maxMs?: number; log?: string[] } = {}) => {
    const s = S();
    const choices = Array.isArray(opts.choice) ? [...opts.choice] : opts.choice !== undefined ? [opts.choice] : [];
    const until = performance.now() + (opts.maxMs ?? 60000);
    let frames = 0;
    while (busy() && frames < 20000) {
      frames++;
      const top = s.modals.top?.el;
      if (top) {
        const txt = top.querySelector('.text')?.textContent;
        if (opts.log && txt && opts.log[opts.log.length - 1] !== txt) opts.log.push(txt);
        const ch = top.querySelectorAll('.choice');
        if (ch.length) {
          await run(400); // 等打字完
          const want = Math.min(choices.length ? choices.shift()! : 0, ch.length - 1);
          const cur = [...top.querySelectorAll('.choice')].findIndex((c) => c.classList.contains('sel'));
          for (let i = 0; i < (want - Math.max(0, cur) + ch.length) % ch.length; i++) await tap('DOWN');
          await tap('E');
          continue;
        }
        if (top.classList.contains('title')) break;
        if (top.classList.contains('menu')) { await tap('ESC'); continue; } // 线索板教学等菜单：关掉
        await tap('E');
        await run(60);
      } else await run(100);
      if (performance.now() > until) break;
    }
    await run(50);
  };

  /** 走到格子 (tx,ty)：BFS 路径，逐格按住方向键；中途出现对白/过场就停下返回 false */
  const goto = async (tx: number, ty: number, opts: { run?: boolean; tol?: number; maxMs?: number } = {}) => {
    const s = S();
    const w = s.world!;
    const a = s.active;
    const pass = (x: number, y: number) => !w.solid(a.layer, x, y);
    const path = findPath(w.w, w.h, pass, { x: Math.floor(a.x / TILE), y: Math.floor(a.y / TILE) }, { x: tx, y: ty });
    if (!path) { releaseAll(); return 'no_path'; }
    const tol = opts.tol ?? 3;
    let frames = 0;
    const maxFrames = (opts.maxMs ?? 60000) / 16.667;
    for (const n of path) {
      const gx = n.x * TILE + HALF_TILE, gy = n.y * TILE + HALF_TILE;
      while (frames++ < maxFrames) {
        if (busy()) { releaseAll(); return 'interrupted'; }
        const b = S().active;
        const dx = gx - b.x, dy = gy - b.y;
        if (Math.abs(dx) <= tol && Math.abs(dy) <= tol) break;
        (dx > tol ? down : up)('D'); (dx < -tol ? down : up)('A');
        (dy > tol ? down : up)('S'); (dy < -tol ? down : up)('W');
        (opts.run ? down : up)('SHIFT');
        await frame();
      }
    }
    releaseAll();
    await frame();
    return 'ok';
  };

  /** 面向某方向（轻点方向键） */
  const face = async (dir: 'W' | 'A' | 'S' | 'D') => { await holdRun([dir], 30); };

  /** 走到对象旁边并交互（不处理对白，调用方自己 advance） */
  const use = async (objId: string, opts: { hold?: number } = {}) => {
    const s = S();
    const o = s.world!.obj(objId);
    if (!o) return 'no_obj';
    const ox = o.pos?.x ?? o.def.x, oy = o.pos?.y ?? o.def.y;
    const tx = Math.floor(ox / TILE), ty = Math.floor(oy / TILE);
    const w = s.world!, L = s.active.layer;
    // 选一个相邻可站的格（优先下方）
    const cands = [[0, 1], [0, -1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, 2], [0, -2], [-2, 0], [2, 0]].map(([dx, dy]) => ({ x: tx + dx, y: ty + dy })).filter((c) => !w.solid(L, c.x, c.y));
    let best = null as null | { x: number; y: number };
    for (const c of cands) { if (findPath(w.w, w.h, (x, y) => !w.solid(L, x, y), { x: Math.floor(s.active.x / TILE), y: Math.floor(s.active.y / TILE) }, c)) { best = c; break; } }
    if (!best) return 'unreachable';
    const r = await goto(best.x, best.y);
    if (r !== 'ok') return r;
    const b = S().active;
    const dx = ox - b.x, dy = oy - b.y;
    await face(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'D' : 'A') : (dy > 0 ? 'S' : 'W'));
    if (opts.hold) await holdRun(['E'], opts.hold);
    else await tap('E');
    return S().candidate ? 'ok' : 'used';
  };

  /** 跳到第一章某段开头并推进开场对白 */
  const jump = async (key: string) => { jumpToSegment(S(), key); await run(500); await advance(); };
  const caught = () => Number(S().state.d.vars.var_catch_count ?? 0);
  /** 当前目标的指引点（目标物件或通往它的出口），格坐标 */
  const target = () => {
    const s = S(); const t = currentTarget(s.state.d.objectives.active, s.objDone);
    const gp = s.world ? guidePoint(s.world.id, t, (f) => s.state.hasFlag(f)) : null;
    return { obj: t?.obj ?? null, map: t?.map ?? null, object: t?.object ?? null, kind: gp?.kind ?? null, tx: gp ? Math.floor(gp.x / TILE) : null, ty: gp ? Math.floor(gp.y / TILE) : null };
  };
  /** 直接播第一章结尾回顾（GDD #63），不等它播完 */
  const recap = (ch = 'ch1') => { void S().playRecap(ch); };
  Object.assign(window, { run, holdRun, tap, goto, use, face, advance, busy, releaseAll, S, jump, caught, target, recap });
}
