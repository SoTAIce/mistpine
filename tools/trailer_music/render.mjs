// 预告片音乐 mus_trailer 离线渲染脚本（不进游戏构建）。
// 用法：node tools/trailer_music/render.mjs  → 写出 art/marketing/audio/*.wav（48 kHz 立体声 16 bit）
// 做法：和游戏 src/audio/synth.ts 同一思路——全部参数化合成（振荡器 + 滤波噪声 + 包络），没有任何采样。
// 区别：游戏里跑在浏览器 Web Audio 上；这里为了能在命令行重复生成，用 Node 逐样本实现同样的积木（振荡器、RBJ 双二阶滤波、混响）。
// 噪声用固定种子，每次渲染结果逐字节相同。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 48000;
const BPM = 96, BEAT = 60 / BPM, BAR = BEAT * 4; // 0.625 s / 2.5 s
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
    const s = tmp[i] * e;
    mix.dry.L[k] += s * gl; mix.dry.R[k] += s * gr;
    if (send) { mix.wet.L[k] += s * gl * send; mix.wet.R[k] += s * gr * send; }
  }
}

class Mix {
  constructor(sec, seed = 1) { this.sec = sec; this.dry = new Bus(sec); this.wet = new Bus(sec); this.rnd = rngOf(seed); this.gates = []; this.wetCuts = []; }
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

// ───────── 段落（各段以自己的起点为节拍网格原点） ─────────
const CH = [['F3', 'A3', 'C4', 'E4'], ['A3', 'C4', 'E4', 'G4']]; // Fmaj7 ↔ Am7
const CH_BASS = ['F1', 'A1'];

/** A 温暖：投影机 + Fmaj7/Am7 交替长音 + 每拍一下柔和低音脉冲 + 下行旋律 */
function secWarm(m, t0, t1, { melodyAt = [], pulse = true, fast = false } = {}) {
  projector(m, t0, t1 - t0, 0.12);
  const bars = Math.ceil((t1 - t0) / BAR);
  for (let b = 0; b < bars; b++) {
    const s = t0 + b * BAR, d = Math.min(BAR + 0.9, t1 - s + 0.9);
    pad(m, s, d, CH[b % 2], 0.42, fast ? { a: 0.35, r: 0.8 } : {});
    if (pulse) for (let q = 0; q < 4; q++) { const bt = s + q * BEAT; if (bt < t1 - 0.2) bass(m, bt, 0.5, f_(CH_BASS[b % 2]) * (q === 2 ? 1 : 1), q === 0 ? 0.55 : 0.38, { cut: 160, tau: 0.3 }); }
  }
  melodyAt.forEach((t, i) => bell(m, t, MEL[i % 4], 0.16));
}
/** B 不对劲：抽掉和弦，只剩低音长音 + 心跳（两下一组，越来越密） */
function secUnease(m, t0, t1) {
  drone(m, t0, t1 - t0, f_("F1"), 0.28);
  for (let t = t0 + 0.25, k = 0; t < t1 - 0.4; k++) { heart(m, t, 0.16 + 0.2 * ((t - t0) / (t1 - t0))); t += 1.35 - 0.45 * ((t - t0) / (t1 - t0)); }
}
/** C 调查：底鼓四拍 + 反拍闭镲 + 八分音符低音，每个剪辑点一个"咔" */
function secBeat(m, t0, t1, { clicks = [], root = 'F1', hats = true } = {}) {
  const steps = Math.floor((t1 - t0) / BEAT);
  const bseq = [0, 0, 12, 0, 0, 12, 7, 0];
  for (let b = 0; b < steps; b++) {
    const t = t0 + b * BEAT;
    kick(m, t, b % 4 === 0 ? 1.0 : 0.85);
    if (hats) { hat(m, t + BEAT / 2, 0.11); if (b % 2) hat(m, t, 0.07, true); }
    for (let h = 0; h < 2; h++) { const bt = t + h * BEAT / 2; if (bt < t1 - 0.1) bass(m, bt, BEAT / 2 * 0.9, f_(root) * Math.pow(2, bseq[(b * 2 + h) % 8] / 12), 0.62, { cut: (tt) => 180 + 140 * Math.min(1, (tt - t0) / 6), tau: 0.18 }); }
  }
  for (const c of clicks) click(m, c);
  pad(m, t0, t1 - t0 + 0.3, ['F3', 'C4', 'E4'], 0.1, { a: 1.5, r: 0.3, lp: 1200 });
}
/** D 暗面：降半音（F→E）、冷色、环形调制；追逐段提速成十六分音符 */
function secCold(m, t0, tChase, tEnd, root = 'E1') {
  coldPad(m, t0, tEnd - t0, root, 0.5);
  // 胶片转动：慢速细脉冲
  const nz = m.noise();
  for (let t = t0; t < tChase; t += BEAT) { heart(m, t, 0.5); if (t + BEAT / 2 < tChase) voice(m, t + BEAT / 2, 0.03, () => nz(), { g: 0.05, tau: 0.006, filt: [{ type: 'bp', f: 2200, q: 1.5 }] }); }
  // 追逐脉冲
  const st = BEAT / 4, n = Math.floor((tEnd - tChase) / st);
  for (let k = 0; k < n; k++) {
    const t = tChase + k * st, prog = k / n;
    bass(m, t, st * 0.85, f_(root) * (k % 8 === 6 ? Math.pow(2, 3 / 12) : 1) * (k % 16 === 15 ? 2 : 1), 0.38 + 0.14 * prog, { cut: (tt) => 160 + 900 * Math.min(1, (tt - tChase) / (tEnd - tChase)), tau: 0.1 });
    if (k % 4 === 0) kick(m, t, 0.72);
    if (k % 8 === 4) snare(m, t, 0.3);
    if (k % 2 === 1) hat(m, t, 0.07 + 0.05 * prog);
  }
  // 最后一段越来越响的低音
  const sw = Math.min(2.0, tEnd - tChase), s0 = tEnd - sw; let ph = 0;
  voice(m, s0, sw, (t) => { ph += (f_(root) * (1 + 0.5 * t / sw)) / SR; return Math.sin(TAU * ph) + 0.4 * Math.sin(TAU * 3 * ph); }, { g: 0.55, a: sw * 0.95, r: 0.002, send: 0 });
}

// ───────── 60 秒主版 ─────────
function mainTrailer() {
  const m = new Mix(60, 7);
  // A 0–14
  secWarm(m, 0, 14, { melodyAt: [5.6, 8.1, 10.6, 13.1].map((x) => x), pulse: true });
  click(m, 2.3, 0.4); // 快门咔嚓
  // B 14–24
  secUnease(m, 14, 24);
  screech(m, 19.5, 0.3);
  // C 24–38
  secBeat(m, 24, 36, { clicks: [24, 26, 27.5, 29.5, 31.5, 34.5, 36], root: 'F1' });
  sweepUp(m, 36, 2, 0.5);
  // D 38–50
  secCold(m, 38, 45, 50, 'E1');
  // E 50–60：50–52 绝对静音；52–56 极轻的底噪垫着敲门；56 低音重击
  drone(m, 52, 4, f_('E1'), 0.05, { a: 3, r: 0.6 });
  subHit(m, 56);
  [56.9, 57.7, 58.5, 59.3].forEach((t, i) => bell(m, t, MEL[i], 0.1, 3));
  filmFlap(m, 58, 2, 6, 0.1);
  return finish(m, 'mus_trailer_60s.wav', { wetSegments: [[0, 50], [50, 60]], gates: [[50, 52]] });
}

// ───────── 25 秒竖版（同一套积木重新排段，不是硬剪）─────────
function verticalTrailer() {
  const m = new Mix(25, 11);
  // V1 0–2 钩子：心跳
  drone(m, 0, 2.4, f_('F1'), 0.4, { a: 0.3, r: 0.2 });
  heart(m, 0.15, 0.7); heart(m, 1.1, 0.8);
  // V2 2–5 啸叫 → 静
  screech(m, 2.0, 0.3, 0.24);
  // V3 5–9 温暖（起音快）
  secWarm(m, 5, 9, { melodyAt: [5.3, 6.9], pulse: true, fast: true });
  // V4 9–13 快切，每秒一个咔
  secBeat(m, 9, 13, { clicks: [9, 10, 11, 12], root: 'F1' });
  // V5 13–19 暗面 → 追逐，19.0 切断
  secCold(m, 13, 15.5, 19, 'E1');
  // V6 19–22 静（19.0–19.4 绝对静音，之后极轻底噪垫三下敲门）
  drone(m, 19.4, 2.6, f_('E1'), 0.05, { a: 1.5, r: 0.3 });
  // V7 22–25 标题
  subHit(m, 22);
  [22.9].forEach((t) => bell(m, t, 'A4', 0.1, 2));
  filmFlap(m, 23.4, 1.6, 6, 0.1);
  return finish(m, 'mus_trailer_25s_vertical.wav', { wetSegments: [[0, 19], [19, 25]], gates: [[19, 19.4]] });
}

// ───────── 附带音效 ─────────
function sfxStems() {
  const stems = [];
  { const m = new Mix(12, 21); projector(m, 0, 12, 0.5); stems.push(['sfx_projector_loop.wav', m, { wetSegments: [], gates: [] }]); }
  { const m = new Mix(8, 22); for (let i = 0; i < 6; i++) heart(m, 0.3 + i * 1.2, 0.7); stems.push(['sfx_heartbeat.wav', m, { wetSegments: [[0, 8]], gates: [] }]); }
  { const m = new Mix(0.8, 23); screech(m, 0.1, 0.3, 0.5); stems.push(['sfx_screech.wav', m, { wetSegments: [], gates: [] }]); }
  { const m = new Mix(4, 24); filmFlap(m, 0.1, 3.6, 6, 0.6); stems.push(['sfx_film_flap.wav', m, { wetSegments: [[0, 4]], gates: [] }]); }
  { // 雨声 + 开门：雨渐入，门轴吱呀（滑音锯齿）+ 门栓咔，开门瞬间雨声涌进
    const m = new Mix(8, 25);
    rain(m, 0, 8, 0.3);
    const o = osc('saw', (t) => 180 + 140 * Math.sin(Math.min(t, 1.2) * 2.4) + 40 * t);
    voice(m, 1.6, 1.4, (t) => o(t), { g: 0.14, a: 0.1, r: 0.3, send: 0.2, filt: [{ type: 'bp', f: 900, q: 3 }] });
    click(m, 1.5, 0.4);
    rain(m, 3.0, 5, 0.35);
    stems.push(['sfx_rain_door.wav', m, { wetSegments: [[0, 8]], gates: [] }]);
  }
  for (const [name, m, o] of stems) finish(m, name, { ...o, gain: name.includes('heartbeat') ? 1 : 1 });
}

const r1 = mainTrailer(); const r2 = verticalTrailer(); sfxStems();
console.log('done →', OUT, r1, r2);
