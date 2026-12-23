// 第三章第一批纯逻辑（ch3_mechanics §15.3 第 4、5、6、9、20、21、22 项）
import { describe, expect, it } from 'vitest';
import { Watcher, sweepAngle, type WatchTarget } from '../game/watcher';
import type { WObj, WorldMap } from '../game/world';
import { SoftClock } from '../game/ch3/soft_clock';
import { SeatPull, compassSeat, practiceSeat } from '../game/ch3/seat';
import { BreathRun, SymbolPick } from '../game/ch3/prologue';
import { DarkroomRun, Lock4 } from '../game/ch3/darkroom';
import { ch3Tuning } from '../game/ch3/tuning';

const T = ch3Tuning();
const DT = 1 / 60;
const at = (x: number, y: number) => ({ x: x * 16 + 8, y: y * 16 + 8 });
/** 40×22 的空地；solid 里的格子是墙 */
const world = (solid: [number, number][] = []) => {
  const hit = (x: number, y: number) => x < 0 || y < 0 || x >= 40 || y >= 22 || solid.some(([a, b]) => a === x && b === y);
  return {
    w: 40, h: 22, tileSolid: (_l: string, x: number, y: number) => hit(x, y), objectSolidExcept: () => false,
    lineClear: (_l: string, a: { x: number; y: number }, b: { x: number; y: number }) => {
      for (let i = 0; i <= 100; i++) if (hit(Math.floor((a.x + ((b.x - a.x) * i) / 100) / 16), Math.floor((a.y + ((b.y - a.y) * i) / 100) / 16))) return false;
      return true;
    },
  } as unknown as WorldMap;
};
const obj = (type: string, x: number, y: number, props: Record<string, unknown>) => ({ def: { id: 'g', type, ...at(x, y), props }, s: {}, occupants: [] }) as unknown as WObj;
const run = (w: Watcher, wm: WorldMap, sec: number, targets: WatchTarget[] = [], each?: (t: number) => void) => {
  for (let i = 0; i < Math.round(sec * 60); i++) { const r = w.update(DT, wm, targets, () => false); each?.(i * DT); if (r) return i * DT; }
  return null;
};

describe('看守巡逻（§12.1）', () => {
  const guard = () => new Watcher(obj('npc', 30, 16, { watcher: true, patrol: '17,16;30,16', patrol_mode: 'pingpong', patrol_pause_s: '3', speed: '40' }));
  it('按路线走一个来回：13 格 5.2 s + 两头各停 3 s', () => {
    const w = guard(), wm = world();
    let minX = Infinity;
    run(w, wm, 16.6, [], () => { minX = Math.min(minX, w.pos.x); });
    expect(minX).toBeCloseTo(at(17, 16).x, 0);
    expect(Math.abs(w.pos.x - at(30, 16).x)).toBeLessThan(8);
  });
  it('转身出发前 1 秒先转过去', () => {
    const w = guard(), wm = world();
    run(w, wm, 2.5);
    expect(w.pos.x).toBeCloseTo(at(30, 16).x);
    expect(Math.cos(w.dir)).toBeCloseTo(-1);
  });
  it('听见铁桶：过去查看 10 s，再回最近的巡逻点，不是回起点', () => {
    const w = guard(), wm = world();
    run(w, wm, 8); // 往西走了 12.5 格左右
    w.hear(at(16, 8), wm);
    expect(w.mode).toBe('investigate');
    let back: number | null = null;
    run(w, wm, 25, [], (t) => { if (w.mode === 'patrol' && back === null) { back = t; expect(w.pos).toEqual(at(17, 16)); } });
    expect(back).toBeGreaterThan(10);
  });
  it('累计 0.8 s 才算发现；隔着墙看不见', () => {
    const t = { id: 'a', ...at(27, 16) };
    const w = guard(); w.dir = Math.PI;
    const seen = run(w, world(), 6, [t]);
    expect(seen).not.toBeNull();
    expect(seen!).toBeGreaterThanOrEqual(0.78);
    expect(run(guard(), world([[28, 16], [28, 15], [28, 17]]), 2.9, [t])).toBeNull();
  });
  it('没写 patrol 的看守照旧站岗转头（第一、二章不变）', () => {
    const w = new Watcher(obj('npc', 5, 5, { watcher: true, facing_seq: 'down,left' }));
    expect(w.mode).toBe('stand');
    run(w, world(), 20);
    expect(w.pos).toEqual(at(5, 5));
  });
});

describe('探照灯（§12.2）', () => {
  const roof: [number, number][] = [];
  for (let x = 29; x <= 35; x++) for (let y = 1; y <= 5; y++) roof.push([x, y]);
  const lamp = () => new Watcher(obj('searchlight', 30, 4, { pivot: '30,4', sweep: '30,150', sweep_period_s: '6', range_tiles: '6', half_angle_deg: '14' }));
  it('三角波：0 → 起始角，6 s → 结束角，12 s 回来；角速度 ≤ 25°/s', () => {
    expect(sweepAngle(30, 150, 6, 0)).toBe(30);
    expect(sweepAngle(30, 150, 6, 6)).toBe(150);
    expect(sweepAngle(30, 150, 6, 9)).toBe(90);
    expect(sweepAngle(30, 150, 6, 12)).toBe(30);
    expect(120 / 6).toBeLessThanOrEqual(25);
  });
  it('装在屋顶上也照得到地面，累计 0.8 s 发现', () => {
    const s = run(lamp(), world(roof), 12, [{ id: 'a', ...at(30, 8) }]);
    expect(s).not.toBeNull();
    expect(s!).toBeGreaterThan(2);
  });
  it('射程外（南通道）照不到；干扰关 20 s 后自己亮，电闸永久', () => {
    expect(run(lamp(), world(roof), 13, [{ id: 'a', ...at(30, 15) }])).toBeNull();
    const l = lamp(), wm = world(roof), t = [{ id: 'a', ...at(30, 8) }];
    l.turnOff(20);
    expect(run(l, wm, 19.9, t)).toBeNull();
    expect(l.lit).toBe(false);
    expect(run(l, wm, 13, t)).not.toBeNull();
    const p = lamp(); p.turnOff(Infinity);
    expect(run(p, wm, 60, t)).toBeNull();
  });
});

describe('软时钟（§6）', () => {
  const go = (c: SoftClock, s: number) => { const ev: string[] = []; for (let i = 0; i < Math.round(s * 10); i++) for (const e of c.step(0.1)) ev.push(e.kind === 'warn' ? `warn${e.at}` : 'late'); return ev; };
  it('没开始 / 不调 step（暂停）都不走', () => {
    const c = new SoftClock(T.soft_clock);
    expect(go(c, 10)).toEqual([]);
    expect(c.left).toBe(180);
  });
  it('原地不动 181 s：60、20 各提示一次，超时只触发一次，之后继续显示迟了多少', () => {
    const c = new SoftClock(T.soft_clock); c.start();
    expect(go(c, 181)).toEqual(['warn60', 'warn20', 'late']);
    expect(go(c, 41.5)).toEqual([]);
    expect(c.hud()).toEqual({ text: '🕘 21:10 已超时 +0:42', cls: 'late' });
    expect(c.stop()).toBe(false);
    expect(go(c, 5)).toEqual([]);
  });
  it('80 s 走完算按时；停了以后不再触发', () => {
    const c = new SoftClock(T.soft_clock); c.start();
    go(c, 80);
    expect(c.hud()!.text).toBe('🕘 21:04 / 21:10');
    expect(c.stop()).toBe(true);
    expect(go(c, 200)).toEqual([]);
  });
  it('回滚到快照值；被抓 3 次窗口 +30 s；加时后仍然是 21:10 到点', () => {
    const c = new SoftClock(T.soft_clock); c.start();
    go(c, 100);
    c.rollback(40, 1); expect(c.left).toBeCloseTo(140);
    c.rollback(40, 3); expect(c.left).toBeCloseTo(170);
    c.rollback(200, 3); expect(c.status).toBe('running');
    expect(c.hud()).toEqual({ text: '🕘 21:09 / 21:10', cls: 'amber' });
  });
  it('超时以后回滚到超时前的检查点：又有时间了；B 线路障迟到的回滚后仍是迟到', () => {
    const c = new SoftClock(T.soft_clock); c.start(); go(c, 190);
    c.rollback(60, 1); expect(c.status).toBe('running');
    const b = new SoftClock(T.soft_clock); b.start(true);
    expect(b.hud()!.cls).toBe('late');
    b.rollback(180, 3, true);
    expect(b.status).toBe('late_running');
    expect(b.stop()).toBe(false);
  });
});

describe('座位反射（§8.1、§8.2）', () => {
  const goal = at(12, 8);
  const sim = (s: SeatPull, pos: { x: number; y: number }, sec: number, hold: (t: number) => boolean) => { let r: string | null = null; for (let i = 0; i < sec * 60; i++) { const e = s.step(DT, pos, hold(i * DT)); if (e === 'held' || e === 'arrived') r = e; } return r; };
  it('前奏 2 s 里不动；没人牵就走到椅子，不失败', () => {
    const pos = at(8, 8), s = practiceSeat(T.seat, 1, pos, goal); s.start();
    sim(s, pos, 1.9, () => true);
    expect(pos).toEqual(at(8, 8));
    expect(sim(s, pos, 7, () => false)).toBe('arrived');
    expect(pos.x).toBeCloseTo(goal.x, 0);
  });
  it('前奏结束 3 s 后才开始按也牵得住（限时应对 ≥ 2 s）', () => {
    const pos = at(8, 8), s = practiceSeat(T.seat, 1, pos, goal); s.start();
    expect(sim(s, pos, 7, (t) => t >= 5)).toBe('held');
    expect(pos.x).toBeLessThan(goal.x - 8);
  });
  it('松手归零；第一次 1.2 s，之后 0.8 s', () => {
    const pos = at(8, 8), s = practiceSeat(T.seat, 1, pos, goal); s.start();
    expect(sim(s, pos, 7, (t) => t > 2.1 && t < 3.2)).toBeNull();
    expect(s.hold).toBe(0);
    const p2 = at(8, 8), s2 = practiceSeat(T.seat, 2, p2, goal); s2.start();
    expect(sim(s2, p2, 3.1, () => true)).toBe('held');
  });
  it('第 3 次没牵也算成功', () => {
    const pos = at(8, 8), s = practiceSeat(T.seat, 3, pos, goal); s.start();
    expect(sim(s, pos, 9, () => false)).toBe('held');
  });
  it('罗盘模式最多走 6 格', () => {
    const pos = at(2, 2), s = compassSeat(T.seat, at(30, 2), 16); s.start();
    expect(sim(s, pos, 20, () => false)).toBe('arrived');
    expect(pos.x - at(2, 2).x).toBeCloseTo(96, 0);
  });
});

describe('屏息和符号牌（§11.4）', () => {
  const sim = (b: BreathRun, sec: number, held: (t: number) => boolean) => { const ev: string[] = []; for (let i = 0; i < sec * 60 && b.phase !== 'done'; i++) ev.push(...b.step(DT, held(i * DT))); return ev; };
  it('前奏里松着不算应答，前奏开始后 1.9 s 才按下也能过', () => {
    const b = new BreathRun(T.breath);
    const ev = sim(b, 60, (t) => t % 6 >= 1.9);
    expect(b.phase).toBe('done');
    expect(b.answers).toBe(0);
    expect(ev.filter((e) => e === 'round_ok')).toHaveLength(3);
  });
  it('点名声里松开 = 应答，这一轮重来；累计 3 次自动通过', () => {
    const b = new BreathRun(T.breath);
    const ev = sim(b, 60, () => false);
    expect(ev.filter((e) => e === 'answered')).toHaveLength(3);
    expect(ev.slice(-2)).toEqual(['auto_pass', 'done']);
  });
  it('一直按着：肺活量条降到底也不失败', () => {
    const b = new BreathRun(T.breath);
    sim(b, 60, () => true);
    expect(b.phase).toBe('done'); expect(b.answers).toBe(0); expect(b.gauge).toBeCloseTo(T.breath.gauge_floor);
  });
  it('符号牌：顺序不限；再点一下取消；错两次重来，第三次一定画对', () => {
    const p = new SymbolPick();
    p.toggle('lamp'); p.toggle('bear'); p.toggle('bear'); p.toggle('key');
    expect(p.confirm()).toBe('need_more');
    p.toggle('hand'); expect(p.confirm()).toBe('right');
    const q = new SymbolPick(), bad = () => { q.toggle('bear'); q.toggle('eye'); q.toggle('tower'); return q.confirm(); };
    expect([bad(), bad(), bad()]).toEqual(['redo', 'redo', 'assisted']);
    expect([...q.picked].sort()).toEqual(['hand', 'key', 'lamp']);
    expect(q.first).toEqual(['bear', 'eye', 'tower']);
  });
});

describe('小冲洗（§11.1）', () => {
  const adv = (d: DarkroomRun, s: number) => { for (let i = 0; i < s * 60; i++) d.step(DT); };
  it('显影 60% 前取不出；放着不管停在 100%；停显后泛黄；定影后完成', () => {
    const d = new DarkroomRun(T.darkroom);
    expect(d.tray(0)).toBe('ok');
    adv(d, 3); expect(d.canTake).toBe(false); expect(d.take()).toBe(false);
    adv(d, 60); expect(d.image).toBe(1);
    expect(d.take()).toBe(true);
    expect(d.tray(1)).toBe('ok');
    adv(d, 4); expect(d.phase).toBe('want_fix'); expect(d.yellow).toBe(1);
    expect(d.tray(2)).toBe('ok');
    adv(d, 5.2); expect(d.phase).toBe('done'); expect(d.wrong).toBe(0);
  });
  it('错序没有惩罚；3 次后可以交给哈维；空等 120 s 不变', () => {
    const d = new DarkroomRun(T.darkroom);
    adv(d, 120); expect(d.phase).toBe('want_develop');
    expect([d.tray(2), d.tray(1)]).toEqual(['wrong', 'wrong']);
    expect(d.assist).toBe(false);
    d.tray(2); expect(d.assist).toBe(true); expect(d.phase).toBe('want_develop');
    d.giveUp(); expect(d.phase).toBe('done');
  });
  it('显影够了直接点停显盘子也行', () => {
    const d = new DarkroomRun(T.darkroom); d.tray(0); adv(d, 4);
    expect(d.tray(1)).toBe('ok'); expect(d.phase).toBe('stopping');
  });
});

describe('密码锁（§11.3）', () => {
  const type = (l: Lock4, s: string) => [...s].map((c) => l.press(c)).pop();
  it('1020 开', () => { const l = new Lock4('1020', T.lock4); expect(type(l, '1020')).toBe('open'); });
  it('错 3 次给提示，错 6 次自己弹开；退格能改', () => {
    const l = new Lock4('1020', T.lock4);
    type(l, '1111'); type(l, '1111'); expect(l.hint).toBe(false);
    type(l, '1111'); expect(l.hint).toBe(true);
    type(l, '102'); l.press('9'); type(l, '0000');
    expect(type(l, '0000')).toBe('auto_open');
    const m = new Lock4('1020', T.lock4); type(m, '103'); m.back(); expect(type(m, '20')).toBe('open');
  });
});
