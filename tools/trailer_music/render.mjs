// 预告片音乐 mus_trailer 离线渲染脚本（不进游戏构建）。
// 用法：node tools/trailer_music/render.mjs  → 写出 art/marketing/audio/*.wav（48 kHz 立体声 16 bit）
// 做法：和游戏 src/audio/synth.ts 同一思路——全部参数化合成（振荡器 + 滤波噪声 + 包络），没有任何采样。
// 区别：游戏里跑在浏览器 Web Audio 上；这里为了能在命令行重复生成，用 Node 逐样本实现同样的积木（振荡器、RBJ 双二阶滤波、混响）。
// 噪声用固定种子，每次渲染结果逐字节相同。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 48000;
const BPM = 110, BEAT = 60 / BPM, BAR = BEAT * 4; // 0.545 s / 2.18 s
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../art/marketing/audio');

// ───────── 基础 ─────────
function rngOf(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (s) => { const m = /^([A-G])([b#]?)(\d)$/.exec(s); return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const f_ = (s) => hz(midi(s));

class Biquad {
  constructor() { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.set('lp', 1000, 0.7); }
  set(type, f, q = 0.7) {
    f = Math.min(Math.max(f, 10), SR * 0.45);
    const w = 2 * Math.PI * f / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q); let b0, b1, b2, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
    if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
    else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
    else { b0 = al; b1 = 0; b2 = -al; } // bp
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
  }
  p(x) { const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
}

class Bus { constructor(sec) { this.n = Math.ceil(sec * SR); this.L = new Float32Array(this.n); this.R = new Float32Array(this.n); } }

/** 渲染一个声部到 dry / wet 总线。gen(t,i)→样本；o: {g 增益, pan -1..1, send 混响量, a 起音, r 释音, tau 指数衰减, filt:[{type,f|fn,q}]} */
function voice(mix, t0, dur, gen, o = {}) {
  const n = Math.ceil(dur * SR), tmp = new Float32Array(n);
  for (let i = 0; i < n; i++) tmp[i] = gen(i / SR, i);
  for (const fd of o.filt ?? []) {
    const bq = new Biquad(); const q = fd.q ?? 0.7;
    if (typeof fd.f === 'number') bq.set(fd.type, fd.f, q);
    for (let i = 0; i < n; i++) { if (typeof fd.f === 'function' && (i & 31) === 0) bq.set(fd.type, fd.f(i / SR), q); tmp[i] = bq.p(tmp[i]); }
  }
  const a = Math.max(o.a ?? 0.003, 1 / SR), r = Math.max(o.r ?? 0.01, 1 / SR), g = o.g ?? 0.3, pan = o.pan ?? 0, send = o.send ?? 0;
  const gl = Math.cos((pan + 1) * Math.PI / 4) * g, gr = Math.sin((pan + 1) * Math.PI / 4) * g;
  const s0 = Math.round(t0 * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR; let e = Math.min(1, t / a) * Math.min(1, (dur - t) / r);
    if (o.tau) e *= Math.exp(-t / o.tau);
    const k = s0 + i; if (k < 0 || k >= mix.dry.n) continue;
    if (t0 + t >= mix.until) break;
    let s = tmp[i] * e; const rem = mix.until - (t0 + t); if (rem < 0.003) s *= rem / 0.003; // 段落硬切：3 ms 淡出
    mix.dry.L[k] += s * gl; mix.dry.R[k] += s * gr;
    if (send) { mix.wet.L[k] += s * gl * send; mix.wet.R[k] += s * gr * send; }
  }
}

class Mix {
  constructor(sec, seed = 1) { this.sec = sec; this.dry = new Bus(sec); this.wet = new Bus(sec); this.rnd = rngOf(seed); this.until = Infinity; }
  noise() { const r = this.rnd; return () => r() * 2 - 1; }
}

// ───────── 音色积木 ─────────
const TAU = Math.PI * 2;
const sine = (f) => (t) => Math.sin(TAU * f * t);
function osc(type, fOrFn) {
  let ph = 0;
  return (t) => {
    const f = typeof fOrFn === 'function' ? fOrFn(t) : fOrFn; ph += f / SR; ph -= Math.floor(ph);
    if (type === 'sine') return Math.sin(TAU * ph);
    if (type === 'tri') return 4 * Math.abs(ph - 0.5) - 1;
    if (type === 'saw') return 2 * ph - 1;
    return ph < 0.5 ? 1 : -1;
  };
}

/** 柔和长音垫：多颗微失谐的三角 + 正弦，慢起音 */
function pad(mix, t0, dur, notes, g, o = {}) {
  for (const [k, nm] of notes.entries()) {
    const f = typeof nm === 'string' ? f_(nm) : nm;
    const dets = [-5, 0, 6];
    const oscs = dets.map((d) => osc('tri', f * Math.pow(2, d / 1200)));
    const sub = osc('sine', f);
    voice(mix, t0, dur, (t) => (oscs[0](t) + oscs[1](t) + oscs[2](t)) / 3 * 0.7 + sub(t) * 0.5,
      { g: g / Math.sqrt(notes.length), a: o.a ?? 1.1, r: o.r ?? 1.3, pan: ((k % 3) - 1) * 0.35, send: o.send ?? 0.5, filt: [{ type: 'lp', f: o.lp ?? 1800, q: 0.6 }] });
  }
}
function bass(mix, t0, dur, f, g, o = {}) {
  const os = osc('saw', f), s2 = osc('sine', f);
  const cut = o.cut ?? 260;
  voice(mix, t0, dur, (t) => os(t) * 0.6 + s2(t) * 0.7, { g, a: 0.004, r: Math.min(0.06, dur * 0.4), tau: o.tau ?? dur * 0.8, send: 0.04, filt: [{ type: 'lp', f: typeof cut === 'function' ? (t) => cut(t + t0) : cut, q: 0.9 }] });
}
function kick(mix, t, g = 0.7, f0 = 120, f1 = 42) {
  let ph = 0;
  voice(mix, t, 0.32, (tt) => { const f = f1 + (f0 - f1) * Math.exp(-tt * 28); ph += f / SR; return Math.sin(TAU * ph); }, { g, a: 0.001, r: 0.05, tau: 0.11, send: 0.05 });
  const nz = mix.noise(); voice(mix, t, 0.02, () => nz(), { g: g * 0.25, tau: 0.004, filt: [{ type: 'bp', f: 2500, q: 0.8 }] });
}
function hat(mix, t, g = 0.12, open = false) {
  const nz = mix.noise(); voice(mix, t, open ? 0.18 : 0.05, () => nz(), { g, a: 0.001, tau: open ? 0.06 : 0.012, pan: 0.3, send: 0.06, filt: [{ type: 'hp', f: 7000, q: 0.7 }] });
}
function snare(mix, t, g = 0.3) {
  const nz = mix.noise(); voice(mix, t, 0.2, () => nz(), { g, a: 0.001, tau: 0.05, send: 0.15, filt: [{ type: 'bp', f: 1900, q: 0.7 }] });
  voice(mix, t, 0.12, sine(190), { g: g * 0.6, a: 0.001, tau: 0.03 });
}
/** 快门咔：高频短噪声 + 一个很小的低频敲击，和游戏里的快门是同一类做法，但音高不同 */
function click(mix, t, g = 0.35) {
  const nz = mix.noise();
  voice(mix, t, 0.04, () => nz(), { g, a: 0.0005, tau: 0.007, filt: [{ type: 'bp', f: 3300, q: 1.4 }] });
  voice(mix, t + 0.045, 0.05, () => nz(), { g: g * 0.55, a: 0.0005, tau: 0.01, filt: [{ type: 'bp', f: 1700, q: 1.6 }] });
  voice(mix, t, 0.06, sine(210), { g: g * 0.35, a: 0.0005, tau: 0.012 });
}
function heart(mix, t, g = 0.55) {
  for (const [dt, k] of [[0, 1], [0.24, 0.72]]) {
    let ph = 0;
    voice(mix, t + dt, 0.22, (tt) => { const f = 36 + 40 * Math.exp(-tt * 30); ph += f / SR; return Math.sin(TAU * ph); }, { g: g * k, a: 0.004, r: 0.06, tau: 0.07, send: 0.1 });
  }
}
function projector(mix, t0, dur, g = 0.16) {
  // 放映机：马达嗡声 + 每秒 4 次的齿孔咔嗒（噪声被 4 Hz 调制）
  const nz = mix.noise();
  voice(mix, t0, dur, (t) => { const m = Math.pow(0.5 + 0.5 * Math.sin(TAU * 4 * t), 3); return nz() * m; }, { g, a: 0.8, r: 0.8, pan: -0.15, filt: [{ type: 'bp', f: 1500, q: 0.9 }] });
  voice(mix, t0, dur, (t) => Math.sin(TAU * 48 * t) * 0.6 + Math.sin(TAU * 96 * t) * 0.3 + Math.sin(TAU * 144 * t) * 0.1, { g: g * 0.5, a: 1.2, r: 1.0, filt: [{ type: 'lp', f: 400 }] });
}
function filmFlap(mix, t0, dur, rate, g, decay = 1) {
  // 空转的片尾：不规则的"嗒嗒"，越来越慢越来越轻
  let t = t0, k = 0; const nz = mix.noise();
  while (t < t0 + dur) {
    const lvl = g * Math.pow(1 - (t - t0) / dur, 1.4 * decay);
    voice(mix, t, 0.05, () => nz(), { g: lvl, a: 0.0005, tau: 0.009, pan: k % 2 ? 0.25 : -0.25, send: 0.2, filt: [{ type: 'bp', f: k % 2 ? 2400 : 1500, q: 1.2 }] });
    k++; t += (1 / rate) * (1 + (t - t0) / dur * 1.3) * (k % 2 ? 0.55 : 1.45);
  }
}
function screech(mix, t, dur, g = 0.22) {
  const o1 = osc('sine', (tt) => 3100 + 1300 * Math.min(1, tt / dur)), o2 = osc('sine', 143);
  voice(mix, t, dur, (tt) => o1(tt) * (0.6 + 0.4 * o2(tt)) + o1(tt) * o2(tt) * 0.3, { g, a: 0.01, r: 0.004, pan: 0.1 });
}
function subHit(mix, t, g = 0.9) {
  let ph = 0;
  voice(mix, t, 4.5, (tt) => { const f = 29 + 24 * Math.exp(-tt * 3.2); ph += f / SR; return Math.sin(TAU * ph) + 0.35 * Math.sin(TAU * 2 * ph); }, { g, a: 0.004, r: 1.5, tau: 1.5, send: 0.25 });
  const nz = mix.noise();
  voice(mix, t, 2.2, () => nz(), { g: g * 0.5, a: 0.002, tau: 0.35, send: 0.5, filt: [{ type: 'lp', f: (tt) => 900 * Math.exp(-tt * 2.2) + 80, q: 0.8 }] });
  pad(mix, t, 5, ['F2', 'C3', 'E3', 'Ab3'], 0.2, { a: 0.02, r: 3, send: 1, lp: 700 });
}
const MEL = ['C5', 'A4', 'G4', 'E4']; // 下行、慢的四个音（和弦 Fmaj7 上方）
function bell(mix, t, nm, g, dur = 3.5) {
  const f = f_(nm), s = osc('sine', f), s2 = osc('sine', f * 2.005), s3 = osc('tri', f * 0.5);
  voice(mix, t, dur, (tt) => s(tt) + 0.25 * s2(tt) * Math.exp(-tt * 3) + 0.3 * s3(tt), { g, a: 0.06, r: 1.0, tau: 1.8, pan: 0.2, send: 0.9 });
}
/** 冷色垫：近似三全音 + 环形调制，慢嗡 */
function coldPad(mix, t0, dur, root, g) {
  const fa = f_(root), fb = fa * Math.pow(2, 6 / 12) * 2;
  const oa = osc('sine', fa * 2), ob = osc('tri', fb), ring = osc('sine', 137.5);
  voice(mix, t0, dur, (t) => (oa(t) * 0.7 + ob(t) * 0.45) * (0.45 + 0.55 * ring(t)), { g, a: 1.2, r: 0.01, send: 0.5, filt: [{ type: 'lp', f: 1300 }] });
}
function drone(mix, t0, dur, f, g, o = {}) {
  const a = osc('sine', f), b = osc('tri', f * 2.003);
  voice(mix, t0, dur, (t) => (a(t) + 0.3 * b(t)) * (1 - 0.15 * Math.sin(TAU * 0.35 * t)), { g, a: o.a ?? 1.5, r: o.r ?? 1.5, send: 0.25, filt: [{ type: 'lp', f: 500 }] });
}
function sweepUp(mix, t0, dur, g) {
  // 低频上扬：低音正弦上滑 + 噪声带通上扬，到 t0+dur 戛然而止
  let ph = 0; const nz = mix.noise();
  voice(mix, t0, dur, (t) => { const k = t / dur, f = 34 * Math.pow(3.6, k * k); ph += f / SR; return Math.sin(TAU * ph) + 0.4 * Math.sin(TAU * 2 * ph); }, { g, a: 0.6, r: 0.004 });
  voice(mix, t0, dur, () => nz(), { g: g * 0.35, a: dur * 0.8, r: 0.004, filt: [{ type: 'bp', f: (t) => 150 * Math.pow(10, t / dur), q: 1.4 }] });
}
function rain(mix, t0, dur, g) {
  const nz = mix.noise();
  voice(mix, t0, dur, () => nz(), { g, a: 0.8, r: 0.8, filt: [{ type: 'hp', f: 900 }, { type: 'lp', f: 7500 }] });
  const nz2 = mix.noise();
  voice(mix, t0, dur, () => nz2(), { g: g * 0.5, a: 1, r: 1, pan: -0.3, filt: [{ type: 'bp', f: 3000, q: 0.5 }] });
}

// ───────── 混响（简化的 Freeverb：8 梳状 + 4 全通，分段运行，段间状态清零，好让 0:50 一刀切断） ─────────
function reverbSegment(src, dst, from, to, fb = 0.9, damp = 0.35) {
  const combsL = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].map((d) => Math.round(d * 1.9));
  const spread = 41;
  for (let ch = 0; ch < 2; ch++) {
    const inp = ch ? src.R : src.L, out = ch ? dst.R : dst.L;
    const combs = combsL.map((d) => ({ buf: new Float32Array(d + (ch ? spread : 0)), i: 0, lp: 0 }));
    const aps = [556, 441, 341, 225].map((d) => ({ buf: new Float32Array(d + (ch ? 23 : 0)), i: 0 }));
    for (let k = from; k < to; k++) {
      const x = inp[k] * 0.02; let acc = 0;
      for (const c of combs) { const y = c.buf[c.i]; c.lp = y * (1 - damp) + c.lp * damp; c.buf[c.i] = x + c.lp * fb; if (++c.i >= c.buf.length) c.i = 0; acc += y; }
      for (const a of aps) { const y = a.buf[a.i]; const z = acc + y * 0.5; a.buf[a.i] = z; acc = y - acc * 0.5; if (++a.i >= a.buf.length) a.i = 0; }
      out[k] += acc;
    }
  }
}

/** 收尾：混响 → 硬切闸门 → 峰值归一 → 16 bit */
function finish(mix, name, { wetSegments, gates, gain = 1 }) {
  const out = new Bus(mix.sec);
  for (let k = 0; k < mix.dry.n; k++) { out.L[k] = mix.dry.L[k]; out.R[k] = mix.dry.R[k]; }
  for (const [a, b] of wetSegments) reverbSegment(mix.wet, out, Math.round(a * SR), Math.min(out.n, Math.round(b * SR)));
  for (const [a, b] of gates) { // 硬静音，两端 3 ms 淡
    const i0 = Math.round(a * SR), i1 = Math.round(b * SR), f = Math.round(0.003 * SR);
    for (let k = Math.max(0, i0 - f); k < Math.min(out.n, i1 + f); k++) {
      let m = 0; if (k < i0) m = 1 - (i0 - k) / f; else if (k >= i1) m = (k - i1) / f; else m = 0;
      out.L[k] *= m; out.R[k] *= m;
    }
  }
  const fi = Math.round(0.02 * SR); // 首尾淡入淡出避免爆音
  let peak = 0;
  for (let k = 0; k < out.n; k++) peak = Math.max(peak, Math.abs(out.L[k]), Math.abs(out.R[k]));
  const norm = (0.89 / peak) * gain;
  for (let k = 0; k < out.n; k++) { const e = Math.min(1, k / fi, (out.n - 1 - k) / fi); out.L[k] *= norm * e; out.R[k] *= norm * e; }
  writeWav(path.join(OUT, name), out);
  return { peakBefore: peak, norm };
}
function writeWav(file, bus) {
  const n = bus.n, buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  const c = (x) => Math.max(-32768, Math.min(32767, Math.round(x * 32767)));
  for (let k = 0; k < n; k++) { buf.writeInt16LE(c(bus.L[k]), 44 + k * 4); buf.writeInt16LE(c(bus.R[k]), 46 + k * 4); }
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, buf);
}

// ───────── 响度（ITU-R BS.1770：K 加权 + 400 ms 块 + 绝对 −70 / 相对 −10 LU 门限） ─────────
function kWeight(x) {
  // 48 kHz 标准系数：高架滤波 + RLB 高通
  const st = [[1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585], [1, -2, 1, -1.99004745483398, 0.99007225036621]];
  let y = x;
  for (const [b0, b1, b2, a1, a2] of st) { const o = new Float32Array(y.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < y.length; i++) { const v = b0 * y[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = y[i]; y2 = y1; y1 = v; o[i] = v; } y = o; }
  return y;
}
/** 区间 [a,b) 秒的积分响度（LUFS）。 */
function lufs(bus, a = 0, b = bus.n / SR) {
  const i0 = Math.round(a * SR), i1 = Math.min(bus.n, Math.round(b * SR));
  const kl = kWeight(bus.L.subarray(i0, i1)), kr = kWeight(bus.R.subarray(i0, i1));
  const blk = Math.round(0.4 * SR), hop = Math.round(0.1 * SR), ms = [];
  for (let s = 0; s + blk <= kl.length; s += hop) { let e = 0; for (let i = s; i < s + blk; i++) e += kl[i] * kl[i] + kr[i] * kr[i]; ms.push(e / blk); }
  const L = (e) => -0.691 + 10 * Math.log10(e + 1e-20);
  const abs = ms.filter((e) => L(e) > -70); if (!abs.length) return -Infinity;
  const rel = L(abs.reduce((p, c) => p + c, 0) / abs.length) - 10;
  const g = abs.filter((e) => L(e) > rel); if (!g.length) return -Infinity;
  return L(g.reduce((p, c) => p + c, 0) / g.length);
}

/** 混响 →（可选）按段响度校准 → 软限幅 → 写 WAV 并返回报告。segs: 目标响度段；cuts: 混响分段点（硬切处断开）；silent: 绝对静音区间 */
function master(mix, name, { cuts = [], dry = false, segs = [], silent = [], log }) {
  const out = new Bus(mix.sec);
  out.L.set(mix.dry.L); out.R.set(mix.dry.R);
  if (!dry) { const edges = [0, ...cuts, mix.sec]; for (let i = 0; i < edges.length - 1; i++) reverbSegment(mix.wet, out, Math.round(edges[i] * SR), Math.min(out.n, Math.round(edges[i + 1] * SR))); }
  for (let pass = 0; pass < 3 && segs.length; pass++) {
    const env = new Float32Array(out.n).fill(1);
    for (const s of segs) { const l = lufs(out, s.a, s.b); const g = Number.isFinite(l) ? Math.pow(10, (s.lufs - l) / 20) : 1; env.fill(g, Math.round(s.a * SR), Math.min(out.n, Math.round(s.b * SR))); }
    let sm = env[0]; for (let k = 0; k < out.n; k++) { sm += (env[k] - sm) * 0.004; out.L[k] *= sm; out.R[k] *= sm; } // 段间 ~5 ms 平滑
    for (let k = 0; k < out.n; k++) { out.L[k] = Math.tanh(out.L[k]); out.R[k] = Math.tanh(out.R[k]); } // 软限幅，下一轮再校回目标
  }
  for (const [a, b] of silent) { const i0 = Math.round(a * SR), i1 = Math.round(b * SR); for (let k = i0; k < i1; k++) { out.L[k] = 0; out.R[k] = 0; } }
  let peak = 0; for (let k = 0; k < out.n; k++) peak = Math.max(peak, Math.abs(out.L[k]), Math.abs(out.R[k]));
  if (!segs.length && peak > 0) { const g = 0.8 / peak; for (let k = 0; k < out.n; k++) { out.L[k] *= g; out.R[k] *= g; } peak = 0.8; } // 音效：峰值归一到 −2 dBFS
  const fi = Math.round(0.005 * SR); for (let k = 0; k < fi; k++) { const f = k / fi; out.L[k] *= f; out.R[k] *= f; out.L[out.n - 1 - k] *= f; out.R[out.n - 1 - k] *= f; }
  writeWav(path.join(OUT, name), out);
  const rep = { file: name, integratedLUFS: +lufs(out).toFixed(1), peakDBFS: +(20 * Math.log10(peak)).toFixed(1), segments: segs.map((s) => ({ from: +s.a.toFixed(2), to: +s.b.toFixed(2), target: s.lufs, lufs: +lufs(out, s.a, s.b).toFixed(1) })) };
  log.push(rep); return rep;
}

// ───────── 新积木（中频能量：失真低音 + 方波主音 + 鼓组） ─────────
const B = (n) => n * BEAT; // 第 n 拍的秒数
const sat = (x, d) => Math.tanh(x * d) / Math.tanh(d);
/** 合成器低音：锯齿 + 方波 + 二次谐波 + 轻失真，主能量在 100–800 Hz */
function sbass(m, t, dur, f, g, o = {}) {
  const a = osc('saw', f), b = osc('sq', f * 1.004), c = osc('sine', f * 2);
  voice(m, t, dur, (tt) => sat(a(tt) * 0.6 + b(tt) * 0.35 + c(tt) * 0.5, 2.2), { g, a: 0.003, r: Math.min(0.05, dur * 0.4), tau: o.tau ?? dur * 1.2, send: 0.03, filt: [{ type: 'lp', f: o.cut ?? 700, q: 1.1 }] });
}
/** 主音：方波 + 失谐锯齿；cut 可为函数（滤波开度随时间） */
function lead(m, t, dur, f, g, o = {}) {
  const a = osc('sq', f), b = osc('saw', f * 1.006), c = osc('saw', f * 0.994), vib = osc('sine', 5.2);
  voice(m, t, dur, (tt) => sat(a(tt) * 0.5 + (b(tt) + c(tt)) * 0.3, 1.6) * (1 + 0.012 * vib(tt)), { g, a: 0.004, r: Math.min(0.08, dur * 0.5), tau: o.tau ?? dur * 1.4, send: o.send ?? 0.22, pan: o.pan ?? 0.12, filt: [{ type: 'lp', f: o.cut ?? 2400, q: 0.9 }, { type: 'hp', f: 180 }] });
}
function tom(m, t, f, g = 0.5) {
  let ph = 0; const nz = m.noise();
  voice(m, t, 0.34, (tt) => { ph += (f * (0.75 + 0.25 * Math.exp(-tt * 20))) / SR; return Math.sin(TAU * ph) + 0.15 * nz(); }, { g, a: 0.001, r: 0.05, tau: 0.1, send: 0.15, pan: f > 150 ? -0.3 : 0.3 });
}
/** "砰"：低音下扫 + 白噪声爆破 + 中频一击（手机能听见），带混响尾 */
function impact(m, t, g = 0.9, tail = 1.6) {
  let ph = 0; const nz = m.noise();
  voice(m, t, tail, (tt) => { ph += (36 + 70 * Math.exp(-tt * 9)) / SR; return sat(Math.sin(TAU * ph) + 0.5 * Math.sin(TAU * 2 * ph), 1.5); }, { g, a: 0.002, r: 0.3, tau: tail * 0.35, send: 0.25 });
  voice(m, t, 0.9, () => nz(), { g: g * 0.7, a: 0.001, tau: 0.16, send: 0.4, filt: [{ type: 'lp', f: (tt) => 6000 * Math.exp(-tt * 4) + 300, q: 0.8 }] });
  voice(m, t, 0.12, sine(180), { g: g * 0.5, a: 0.001, tau: 0.04 });
}
/** 噪声上扬：带通中心上滑 + 渐强，t1 处结束 */
function riser(m, t0, t1, g = 0.3) {
  const nz = m.noise(), d = t1 - t0; let ph = 0;
  voice(m, t0, d, () => nz(), { g, a: d * 0.9, r: 0.01, send: 0.1, filt: [{ type: 'bp', f: (t) => 300 * Math.pow(14, t / d), q: 0.9 }] });
  voice(m, t0, d, (tt) => { ph += (200 * Math.pow(5, tt / d)) / SR; return Math.sin(TAU * ph) * 0.8; }, { g: g * 0.6, a: d * 0.9, r: 0.01 });
}
function crash(m, t, g = 0.2) { const nz = m.noise(); voice(m, t, 1.6, () => nz(), { g, a: 0.002, tau: 0.5, pan: 0.2, send: 0.35, filt: [{ type: 'hp', f: 4500 }] }); }
function knock(m, t, g = 0.9) {
  let ph = 0; const nz = m.noise();
  voice(m, t, 0.35, (tt) => { ph += (70 + 80 * Math.exp(-tt * 40)) / SR; return Math.sin(TAU * ph) + 0.6 * Math.sin(TAU * 2.4 * ph) * Math.exp(-tt * 30); }, { g, a: 0.001, r: 0.05, tau: 0.07, send: 0.25 });
  voice(m, t, 0.06, () => nz(), { g: g * 0.5, a: 0.0005, tau: 0.01, filt: [{ type: 'bp', f: 900, q: 1 }] });
}
function wallClock(m, t0, t1, g = 0.18) { let k = 0; for (let t = t0; t < t1; t += 1, k++) { const nz = m.noise(); voice(m, t, 0.03, () => nz(), { g: g * (k % 2 ? 0.7 : 1), a: 0.0005, tau: 0.006, pan: -0.4, filt: [{ type: 'bp', f: k % 2 ? 1900 : 2500, q: 2 }] }); } }

// 2 小节 riff（A 小调，每小节 16 个十六分音符；没有上行琶音：下行 + 同音反复 + 一个跳进）
const S16 = 0.25 * BEAT;
const RIFF_LEAD = [ // [步, 音, 长度(步)]
  [0, 'E5', 2], [3, 'E5', 2], [6, 'D5', 2], [8, 'C5', 2], [10, 'A4', 2], [12, 'C5', 1], [14, 'A4', 2],
  [16, 'E5', 2], [19, 'E5', 2], [22, 'G5', 2], [24, 'E5', 2], [26, 'D5', 2], [28, 'D5', 1], [30, 'C5', 2],
];
const RIFF_BASS = [ // 第一小节 A，第二小节 F → G
  [0, 'A1', 2], [3, 'A1', 2], [6, 'A1', 1], [8, 'A2', 2], [11, 'A1', 2], [14, 'C2', 2],
  [16, 'F1', 2], [19, 'F1', 2], [22, 'F1', 1], [24, 'G1', 2], [27, 'G1', 2], [30, 'B1', 2],
];
/** 在 [t0,t1) 内循环弹 riff；open 为主音滤波开度（数或 t→数） */
function riff(m, t0, t1, { lead: lg = 0.2, bass: bg = 0.34, open = 2400, octave = false } = {}) {
  const barLen = 32 * S16;
  for (let r = 0; t0 + r * barLen < t1; r++) {
    const base = t0 + r * barLen;
    for (const [s, n, l] of RIFF_LEAD) {
      const t = base + s * S16; if (t >= t1 - 0.02) continue;
      const cut = typeof open === 'function' ? open(t) : open;
      lead(m, t, l * S16 * 0.95, f_(n), lg, { cut }); if (octave) lead(m, t, l * S16 * 0.95, f_(n) / 2, lg * 0.5, { cut, pan: -0.12 });
    }
    for (const [s, n, l] of RIFF_BASS) { const t = base + s * S16; if (t >= t1 - 0.02) continue; sbass(m, t, l * S16 * 0.95, f_(n) * 2, bg, { cut: 900 }); sbass(m, t, l * S16 * 0.95, f_(n), bg * 0.7, { cut: 500 }); }
  }
}
/** 鼓组：lvl 0=底鼓+闭镲；1=+军鼓反拍；2=+16 分镲和切分底鼓 */
function drums(m, t0, t1, lvl, o = {}) {
  const n = Math.floor((t1 - t0) / BEAT + 1e-6), g = o.g ?? 1;
  for (let b = 0; b < n; b++) {
    const t = t0 + b * BEAT;
    kick(m, t, (b % 4 === 0 ? 0.95 : 0.8) * g, 150, 48);
    hat(m, t + BEAT / 2, 0.1 * g);
    if (lvl >= 1 && b % 2 === 1) snare(m, t, 0.34 * g);
    if (lvl >= 1) hat(m, t, 0.06 * g, b % 4 === 3);
    if (lvl >= 2) { hat(m, t + BEAT / 4, 0.05 * g); hat(m, t + BEAT * 0.75, 0.05 * g); if (b % 4 === 3) kick(m, t + BEAT * 0.75, 0.6 * g, 150, 48); }
  }
}
function tomRoll(m, t0, t1, g = 0.5) { const st = BEAT / 4, n = Math.floor((t1 - t0) / st); for (let k = 0; k < n; k++) tom(m, t0 + k * st, [210, 170, 130, 100][Math.floor(k / 4) % 4], g * (0.6 + 0.4 * k / n)); }
function snareRoll(m, t0, t1, g = 0.3) { const st = BEAT / 4, n = Math.floor((t1 - t0) / st); for (let k = 0; k < n; k++) snare(m, t0 + k * st, g * (0.5 + 0.8 * k / n)); }
/** 暗面心跳（另加 1.5 kHz 的"咔"，手机外放听得见） */
function heart2(m, t, g = 0.5) { heart(m, t, g); const nz = m.noise(); for (const d of [0, 0.24]) voice(m, t + d, 0.03, () => nz(), { g: g * 0.35, a: 0.0005, tau: 0.007, filt: [{ type: 'bp', f: 1500, q: 1.5 }] }); }
function wind(m, t0, dur, g) { const nz = m.noise(); voice(m, t0, dur, (t) => nz() * (0.6 + 0.4 * Math.sin(TAU * 0.4 * t)), { g, a: dur * 0.5, r: dur * 0.3, pan: 0.2, send: 0.3, filt: [{ type: 'bp', f: 700, q: 0.6 }] }); }
function shutter(m, t, g = 0.5) { click(m, t, g); const nz = m.noise(); voice(m, t, 0.14, () => nz(), { g: g * 0.35, a: 0.001, tau: 0.04, filt: [{ type: 'hp', f: 3000 }] }); }
function padAm(m, t0, dur, g, o = {}) { pad(m, t0, dur, [['A2', 'E3', 'A3', 'C4'], ['F2', 'C3', 'F3', 'A3']][o.f ? 1 : 0], g, { a: o.a ?? 0.5, r: o.r ?? 1, lp: o.lp ?? 1400, send: 0.5 }); }
function ticks(m, t0, t1, g, step = 0.14) { const nz = m.noise(); for (let t = t0; t < t1; t += step) voice(m, t, 0.03, () => nz(), { g, tau: 0.007, filt: [{ type: 'bp', f: 2200, q: 1.5 }] }); }

// ───────── 60 秒主版 v3：以第一章故事为骨架（BPM 110，拍号从 0 数） ─────────
const T = { stab: B(13), flash: B(15), notCome: B(16), poster: B(23), noGM: B(27), dlg: B(28), bike: B(33), camera: B(39), shutter: B(45), negative: B(46), develop: B(50), enter: B(55), sneak: B(59), chase: B(73), quiet: B(76), burst: B(77), burn: B(84), answer: B(86), dontCome: B(89), logo: B(97), knock1: B(101), knock2: B(102), knock3: B(103), rain: B(103.5), cta: B(105) };
function water(m, t0, dur, g) { const nz = m.noise(); voice(m, t0, dur, (t) => nz() * (0.5 + 0.5 * Math.sin(TAU * 2.3 * t + 1)), { g, a: Math.min(0.5, dur / 3), r: Math.min(0.6, dur / 3), send: 0.4, filt: [{ type: 'bp', f: 1000, q: 0.7 }] }); for (let t = t0 + 0.4, i = 0; t < t0 + dur - 0.2; t += 0.83, i++) voice(m, t, 0.15, sine(900 + 170 * (i % 4)), { g: g * 0.3, a: 0.005, tau: 0.04, send: 0.7 }); }
function bikeBell(m, t, g = 0.14) { for (const d of [0, 0.2]) for (const [f, k] of [[2100, 1], [3300, 0.55]]) voice(m, t + d, 0.9, sine(f), { g: g * k, a: 0.001, tau: 0.25, send: 0.3, pan: 0.25 }); }
/** 暗房：低频长音 + 显影水声 + 越来越近的心跳 */
function darkroom(m, t1, beats) { drone(m, 0, t1, f_('A1'), 0.34, { a: 1.2, r: 0.1 }); drone(m, 0, t1, f_('E3'), 0.06, { a: 3, r: 0.1 }); water(m, 0.2, t1 - 0.2, 0.12); beats.forEach((n, i) => heart2(m, B(n), 0.18 + 0.5 * i / (beats.length - 1))); }
/** "回头"的刺音：啸叫 + 小二度锐音簇 */
function stab(m, t) { screech(m, t, 0.35, 0.2); for (const n of ['E5', 'F5', 'B5']) lead(m, t, 0.5, f_(n), 0.14, { cut: 5000, send: 0.5 }); impact(m, t, 0.35, 0.5); }
function flash(m, t) { const nz = m.noise(); voice(m, t, 0.2, () => nz(), { g: 0.7, a: 0.001, tau: 0.09, filt: [{ type: 'hp', f: 1200 }] }); shutter(m, t, 0.4); }
/** 温暖但空：长音和弦 + 很弱的 riff 主音（只有主音，没有鼓和低音） */
function emptyWarm(m, t0, t1) { for (let t = t0, i = 0; t < t1 - 0.2; t += B(4), i++) padAm(m, t, Math.min(B(4) + 0.6, t1 - t), 0.3, { f: i % 2 === 0, a: 0.5, lp: 1800 }); riff(m, t0, t1, { lead: 0.07, bass: 0.0002, open: 900 }); }
function ctaTail(m, t, long = true) { impact(m, t, 0.6, 2.2); riff(m, t, t + 16 * S16, { lead: 0.22, bass: 0.34, open: 2800, octave: true }); lead(m, t + 16 * S16, long ? 2.2 : 0.5, f_('A4'), 0.18, { cut: 2000, tau: 1.2 }); sbass(m, t + 16 * S16, long ? 2.2 : 0.5, f_('A1') * 2, 0.34, { tau: 1.4 }); filmFlap(m, t + 0.6, long ? 2.1 : 0.8, 6, 0.09); }
const seg = (a, b, lufs) => ({ a: a + 0.05, b: b - 0.05, lufs });

function mainTrailer(log) {
  const m = new Mix(60, 31);
  // 0–16 暗房消失
  m.until = T.flash; darkroom(m, T.flash, [1, 4, 6.5, 8.5, 10, 11.25, 12.25, 14]); stab(m, T.stab); riser(m, B(13.5), T.flash, 0.2);
  m.until = T.flash + 0.2; flash(m, T.flash); // 白光，随后静到第 16 拍
  // 16–27 他没有来：温暖但空；第 23 拍寻人启事转冷
  m.until = T.poster; emptyWarm(m, T.notCome, T.poster);
  m.until = T.noGM; coldPad(m, T.poster, T.noGM - T.poster, 'A1', 0.22); lead(m, T.poster, B(3), f_('E4'), 0.07, { cut: 900 }); click(m, T.poster, 0.14);
  // 27–39 没有主持人了：28–33 对白压低；33 起骑车
  m.until = T.bike; padAm(m, T.noGM, T.bike - T.noGM + 0.5, 0.22, { f: true, a: 0.4, lp: 900 }); wallClock(m, T.dlg, T.bike, 0.08); riser(m, B(31), T.bike, 0.18);
  m.until = T.camera; impact(m, T.bike, 0.6, 1.0); drums(m, T.bike, T.camera, 0, { g: 0.85 }); padAm(m, T.bike, T.camera - T.bike, 0.22); riff(m, T.bike, T.camera, { lead: 0.1, bass: 0.26, open: 1400 }); bikeBell(m, T.bike); bikeBell(m, B(36), 0.1);
  // 39–55 旧相机
  m.until = T.shutter; padAm(m, T.camera, T.shutter - T.camera + 0.3, 0.26, { f: true }); ticks(m, T.camera + 0.5, T.shutter - 0.6, 0.05, BEAT); heart2(m, B(41), 0.25); riser(m, B(42), T.shutter - 0.05, 0.28);
  m.until = T.develop; impact(m, T.shutter, 1.0, 2.4); shutter(m, T.shutter, 0.55); coldPad(m, T.negative, T.develop - T.negative, 'A1', 0.34); ticks(m, T.negative, T.develop, 0.07);
  m.until = T.enter; water(m, T.develop, T.enter - T.develop, 0.13); drums(m, T.develop, T.enter, 0, { g: 0.6 }); riff(m, T.develop, T.enter, { lead: 0.16, bass: 0.26, open: (t) => 500 + 800 * (t - T.develop) / (T.enter - T.develop) }); riser(m, B(53), T.enter, 0.34);
  // 55–77 走进去
  m.until = T.sneak; impact(m, T.enter, 0.9, 2.0); crash(m, T.enter, 0.2); coldPad(m, T.enter, T.sneak - T.enter, 'A1', 0.34); ticks(m, T.enter + 0.3, T.sneak, 0.06);
  m.until = T.chase; impact(m, T.sneak, 0.6, 1.0); drums(m, T.sneak, T.chase, 1, { g: 0.75 }); riff(m, T.sneak, T.chase, { lead: 0.15, bass: 0.32, open: 1600 }); coldPad(m, T.sneak, T.chase - T.sneak, 'A1', 0.12); ticks(m, T.sneak, T.chase, 0.05, 0.2);
  m.until = T.quiet; impact(m, T.chase, 0.6, 0.8); drums(m, T.chase, T.quiet, 2, { g: 1 }); for (let k = 0; k < 12; k++) sbass(m, T.chase + k * S16, S16 * 0.9, f_(k < 8 ? 'A2' : 'C3'), 0.4, { cut: 600 + 90 * k }); snareRoll(m, B(74), T.quiet - 0.01, 0.34); riser(m, T.chase, T.quiet, 0.35);
  // 76–77 一整拍绝对静音
  // 77–89 对上话：爆发、最亮
  m.until = T.answer; impact(m, T.burst, 1.0, 2.4); crash(m, T.burst, 0.34); drums(m, T.burst, T.answer, 2, { g: 1.05 }); riff(m, T.burst, T.answer, { lead: 0.27, bass: 0.38, open: 5200, octave: true }); padAm(m, T.burst, T.answer - T.burst, 0.2, { f: true, lp: 4000, a: 0.1 }); crash(m, B(81), 0.2); riser(m, T.burn, T.answer, 0.42); tomRoll(m, T.burn, T.answer, 0.42);
  m.until = T.dontCome; impact(m, T.answer, 0.8, 2.0); crash(m, T.answer, 0.26); pad(m, T.answer, T.dontCome - T.answer, ['F2', 'C3', 'A3', 'C4', 'E4', 'G4'], 0.8, { a: 0.03, r: 0.4, lp: 4200, send: 0.7 }); ['E5', 'C5', 'A4'].forEach((n, i) => bell(m, T.answer + i * BEAT * 0.75, n, 0.22, 2));
  // 89–97 别过来：转冷，低音越来越响，97 一刀切断
  m.until = T.logo; const d = T.logo - T.dontCome; coldPad(m, T.dontCome, d, 'A1', 0.42); for (let n = 89; n < 97; n += n < 93 ? 2 : 1) heart2(m, B(n), 0.35 + (n - 89) * 0.05); ticks(m, T.dontCome, T.logo, 0.07);
  { let ph = 0; voice(m, T.dontCome, d, (t) => { ph += (55 * (1 + 0.5 * t / d)) / SR; return sat(Math.sin(TAU * ph) + 0.6 * Math.sin(TAU * 3 * ph), 2.4); }, { g: 0.65, a: d * 0.95, r: 0.002 }); } riser(m, B(93), T.logo, 0.3);
  // 97–101 logo；101/102/103 敲门；103.5 雨
  m.until = T.knock1; impact(m, T.logo, 1.0, 2.6); shutter(m, T.logo + 0.05, 0.45); padAm(m, T.logo, T.knock1 - T.logo, 0.28, { a: 0.5, r: 0.5 }); bell(m, T.logo + 0.6, 'A4', 0.14, 1.6); bell(m, T.logo + 1.3, 'E4', 0.12, 1.2);
  m.until = T.cta; knock(m, T.knock1); knock(m, T.knock2); knock(m, T.knock3); rain(m, T.rain, T.cta - T.rain, 0.24);
  // 105–110 CTA
  m.until = Infinity; ctaTail(m, T.cta);
  return master(m, 'mus_trailer_60s.wav', {
    cuts: [T.flash, T.notCome, T.shutter, T.quiet, T.burst, T.logo, T.knock1, T.cta], log,
    segs: [seg(0, T.flash, -21), seg(T.notCome, T.noGM, -21), seg(T.noGM, T.bike, -23), seg(T.bike, T.camera, -18), seg(T.camera, T.shutter, -21), seg(T.shutter, T.develop, -15), seg(T.develop, T.enter, -17), seg(T.enter, T.sneak, -15), seg(T.sneak, T.chase, -13.5), seg(T.chase, T.quiet, -11),
      seg(T.burst, T.answer, -8.5), seg(T.answer, T.dontCome, -10), seg(T.dontCome, T.logo, -12), seg(T.logo, T.knock1, -12), { a: T.cta + 0.05, b: 59.95, lufs: -15 }],
    silent: [[T.flash + 0.2, T.notCome - 0.003], [T.quiet, T.burst - 0.003]],
  });
}

// ───────── 25 秒竖版 v3 ─────────
function verticalTrailer(log) {
  const m = new Mix(25, 41);
  const V = { flash: B(11), notCome: B(12), camera: B(18), shutter: B(21), develop: B(23), alive: B(28), logo: B(36), knock: B(39), cta: B(43) };
  m.until = V.flash; darkroom(m, V.flash, [0.25, 3, 5, 6.5, 8, 10]); stab(m, B(9)); riser(m, B(9.5), V.flash, 0.2);
  m.until = V.flash + 0.2; flash(m, V.flash);
  m.until = V.camera; emptyWarm(m, V.notCome, V.camera);
  m.until = V.shutter; padAm(m, V.camera, V.shutter - V.camera + 0.2, 0.26, { f: true }); riser(m, V.camera, V.shutter - 0.05, 0.28);
  m.until = V.develop; impact(m, V.shutter, 1.0, 1.6); shutter(m, V.shutter, 0.55); coldPad(m, B(22), V.develop - B(22), 'A1', 0.34);
  m.until = V.alive; water(m, V.develop, V.alive - V.develop, 0.12); drums(m, V.develop, V.alive, 1, { g: 0.7 }); riff(m, V.develop, V.alive, { lead: 0.16, bass: 0.3, open: 1000 }); snareRoll(m, B(26), V.alive - 0.01, 0.28); riser(m, B(25), V.alive, 0.34);
  m.until = V.logo; impact(m, V.alive, 1.0, 2.0); crash(m, V.alive, 0.34); drums(m, V.alive, V.logo, 2, { g: 1.05 }); riff(m, V.alive, V.logo, { lead: 0.27, bass: 0.38, open: 5200, octave: true }); padAm(m, V.alive, V.logo - V.alive, 0.2, { f: true, lp: 4000, a: 0.1 }); tomRoll(m, B(34), V.logo, 0.45); riser(m, B(33), V.logo, 0.36);
  m.until = V.knock; impact(m, V.logo, 1.0, 2.0); shutter(m, V.logo + 0.05, 0.45); padAm(m, V.logo, V.knock - V.logo, 0.26, { a: 0.3, r: 0.4 }); bell(m, V.logo + 0.5, 'A4', 0.14, 1.2);
  m.until = V.cta; [B(39), B(40), B(41)].forEach((t) => knock(m, t)); rain(m, B(41.5), V.cta - B(41.5), 0.22);
  m.until = Infinity; ctaTail(m, V.cta, false);
  return master(m, 'mus_trailer_25s_vertical.wav', {
    cuts: [V.flash, V.notCome, V.shutter, V.alive, V.logo, V.knock, V.cta], log,
    segs: [seg(0, V.flash, -20), seg(V.notCome, V.camera, -20), seg(V.camera, V.shutter, -20), seg(V.shutter, V.develop, -15), seg(V.develop, V.alive, -16), seg(V.alive, V.logo, -9.2), seg(V.logo, V.knock, -13.5), { a: V.cta + 0.05, b: 24.95, lufs: -15 }],
    silent: [[V.flash + 0.2, V.notCome - 0.003]],
  });
}

// ───────── 游戏音效（复用 src/audio/synth.ts 的合成配方：同样的振荡器 + 滤波噪声 + 包络参数） ─────────
function sfxStems(log) {
  const defs = [];
  const add = (name, sec, fn, seed, wet = true) => defs.push({ name, sec, fn, seed, wet });
  add('sfx_shutter.wav', 0.8, (m) => { // synth.ts shutter：方波咔 + 高通噪声 + 过片碎响
    click(m, 0.05, 0.5); const nz = m.noise(); voice(m, 0.05, 0.05, () => nz(), { g: 0.4, tau: 0.01, filt: [{ type: 'hp', f: 3000 }] });
    for (let i = 0; i < 8; i++) { const nn = m.noise(); voice(m, 0.2 + i * 0.045, 0.015, () => nn(), { g: 0.12, tau: 0.004, filt: [{ type: 'bp', f: 1500 + 200 * i, q: 8 }] }); } }, 51, false);
  add('sfx_develop_water.wav', 3, (m) => { const nz = m.noise(); voice(m, 0, 3, (t) => nz() * (0.5 + 0.5 * Math.sin(TAU * 3 * t + 1)), { g: 0.3, a: 0.5, r: 0.8, filt: [{ type: 'bp', f: 900, q: 0.7 }] }); for (let i = 0; i < 7; i++) voice(m, 0.4 + i * 0.35, 0.18, sine(900 + 130 * i), { g: 0.06, a: 0.005, tau: 0.05, send: 0.6 }); }, 52);
  add('sfx_portal.wav', 2.2, (m) => { riser(m, 0, 1.6, 0.4); voice(m, 1.6, 0.6, osc('sine', (t) => 400 * Math.pow(0.15, t / 0.6)), { g: 0.45, a: 0.002, tau: 0.25, send: 0.5 }); impact(m, 1.62, 0.5, 0.8); }, 53);
  add('sfx_bike_bell_brake.wav', 2.4, (m) => { for (const [f, g] of [[2100, 0.2], [3300, 0.12], [4600, 0.06]]) { voice(m, 0.1, 1.2, sine(f), { g, a: 0.001, tau: 0.35, send: 0.3 }); voice(m, 0.35, 1.2, sine(f), { g: g * 0.8, a: 0.001, tau: 0.35, send: 0.3 }); } const nz = m.noise(); voice(m, 1.4, 0.7, (t) => nz() * (1 - t / 0.7), { g: 0.2, a: 0.01, r: 0.1, filt: [{ type: 'bp', f: (t) => 3000 * Math.exp(-t * 1.2) + 800, q: 3 }] }); }, 54);
  add('sfx_arcade.wav', 2, (m) => { [880, 660, 990, 770, 1100, 880, 1320].forEach((f, i) => voice(m, i * 0.1, 0.09, osc('sq', f), { g: 0.15, a: 0.002, tau: 0.06, pan: (i % 2) * 0.4 - 0.2 })); voice(m, 0.9, 0.5, osc('sq', (t) => 1500 * Math.pow(0.2, t / 0.5)), { g: 0.2, a: 0.002, tau: 0.2 }); }, 55, false);
  add('sfx_dial.wav', 2.4, (m) => { const nz = m.noise(); [[770, 1336], [770, 1336], [770, 1336], [941, 1336], [697, 1209], [697, 1209], [852, 1477]].forEach(([a, b], i) => { voice(m, 0.1 + i * 0.3, 0.12, (t) => Math.sin(TAU * a * t) + Math.sin(TAU * b * t), { g: 0.12, a: 0.003, r: 0.01 }); voice(m, 0.1 + i * 0.3, 0.02, () => nz(), { g: 0.1, tau: 0.004 }); }); }, 56, false);
  add('sfx_dice.wav', 1.6, (m) => { for (let i = 0; i < 14; i++) { const t = 0.05 + i * 0.07 * (1 + i * 0.05), nz = m.noise(); voice(m, t, 0.04, () => nz(), { g: 0.25 * (1 - i / 16), tau: 0.008, pan: (i % 2) * 0.6 - 0.3, filt: [{ type: 'bp', f: 1200 + 700 * ((i * 7) % 5), q: 3 }] }); } voice(m, 1.2, 0.3, sine(880), { g: 0.15, a: 0.005, tau: 0.12, send: 0.4 }); voice(m, 1.28, 0.3, sine(1320), { g: 0.15, a: 0.005, tau: 0.12, send: 0.4 }); }, 57);
  add('sfx_flashlight.wav', 1.2, (m) => { voice(m, 0.05, 0.02, osc('sq', (t) => 1800 - 45000 * t), { g: 0.3, tau: 0.01 }); voice(m, 0.095, 0.02, osc('sq', (t) => 2600 - 60000 * t), { g: 0.25, tau: 0.01 }); voice(m, 0.8, 0.03, osc('sq', (t) => 1200 - 20000 * t), { g: 0.3, tau: 0.012 }); const nz = m.noise(); voice(m, 0.8, 0.03, () => nz(), { g: 0.2, tau: 0.006, filt: [{ type: 'bp', f: 1500, q: 3 }] }); }, 58, false);
  add('sfx_sonar_ring.wav', 3, (m) => { for (let i = 0; i < 3; i++) voice(m, i * 0.6, 1.8, osc('sine', (tt) => 220 * Math.pow(0.6, tt)), { g: 0.4 / (i + 1), a: 0.003, tau: 0.5, send: 0.6, pan: 0.2 * (i - 1) }); }, 59);
  add('sfx_afterimage_hum.wav', 5, (m) => { coldPad(m, 0, 5, 'E1', 0.4); ticks(m, 0.1, 5, 0.08, 0.125); }, 60);
  add('sfx_walkie_static.wav', 2.5, (m) => { const nz = m.noise(); voice(m, 0, 2.5, (t) => nz() * (0.6 + 0.4 * Math.sin(TAU * 7 * t)), { g: 0.3, a: 0.05, r: 0.3, filt: [{ type: 'bp', f: 1800, q: 1.2 }, { type: 'hp', f: 500 }] }); voice(m, 0.05, 0.08, osc('sq', 1400), { g: 0.12, tau: 0.04 }); voice(m, 2.3, 0.1, osc('sq', 900), { g: 0.12, tau: 0.04 }); for (let i = 0; i < 5; i++) voice(m, 0.4 + i * 0.4, 0.12, sine(1000 + 350 * (i % 3)), { g: 0.05, a: 0.01, tau: 0.05 }); }, 61, false);
  add('sfx_footsteps_sneak.wav', 3, (m) => { for (let i = 0; i < 6; i++) { const nz = m.noise(); voice(m, 0.2 + i * 0.5, 0.12, () => nz(), { g: 0.14, a: 0.003, tau: 0.03, pan: (i % 2) * 0.3 - 0.15, send: 0.15, filt: [{ type: 'lp', f: 900, q: 0.8 }] }); } }, 62);
  add('sfx_knock3.wav', 2.2, (m) => { [0.2, 0.75, 1.3].forEach((t) => knock(m, t)); }, 63);
  add('sfx_projector_loop.wav', 12, (m) => projector(m, 0, 12, 0.5), 64, false);
  add('sfx_heartbeat.wav', 8, (m) => { for (let i = 0; i < 6; i++) heart2(m, 0.3 + i * 1.2, 0.7); }, 65);
  add('sfx_screech.wav', 0.8, (m) => screech(m, 0.1, 0.3, 0.5), 66, false);
  add('sfx_film_flap.wav', 4, (m) => filmFlap(m, 0.1, 3.6, 6, 0.6), 67);
  add('sfx_rain_door.wav', 8, (m) => { rain(m, 0, 8, 0.3); const o = osc('saw', (t) => 180 + 140 * Math.sin(Math.min(t, 1.2) * 2.4) + 40 * t); voice(m, 1.6, 1.4, (t) => o(t), { g: 0.14, a: 0.1, r: 0.3, send: 0.2, filt: [{ type: 'bp', f: 900, q: 3 }] }); click(m, 1.5, 0.4); rain(m, 3.0, 5, 0.35); }, 68);
  for (const d of defs) { const m = new Mix(d.sec, d.seed); d.fn(m); master(m, d.name, { dry: !d.wet, log }); }
  return defs.length;
}

fs.mkdirSync(OUT, { recursive: true });
const log = [];
mainTrailer(log); verticalTrailer(log);
const nsfx = sfxStems(log);
const music = log.filter((x) => x.file.startsWith('mus_'));
fs.writeFileSync(path.join(OUT, 'loudness_report.json'), JSON.stringify({ sfxCount: nsfx, music }, null, 2));
console.log(JSON.stringify(music, null, 1), 'sfx', nsfx);
