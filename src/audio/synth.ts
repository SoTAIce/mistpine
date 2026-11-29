// 音效合成库：每个函数在 v.t 时刻往 v.out 里发声，返回时长（秒）。全部是参数化合成（类似 sfxr），没有采样。
import type { SynthFn, Voice } from './engine';
import type { Surface } from './surfaces';

const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
const jit = (x: number, k = 0.06): number => x * rnd(1 - k, 1 + k);

/** 振荡器 + 指数衰减包络 */
export function tone(v: Voice, o: { type?: OscillatorType; f: number; f1?: number; at?: number; dur: number; gain: number; attack?: number; dest?: AudioNode; glide?: 'exp' | 'lin' }): void {
  const { ctx } = v;
  const t = v.t + (o.at ?? 0);
  const os = ctx.createOscillator();
  os.type = o.type ?? 'sine';
  os.frequency.setValueAtTime(Math.max(1, o.f * v.rate), t);
  if (o.f1 !== undefined) {
    if (o.glide === 'lin') os.frequency.linearRampToValueAtTime(Math.max(1, o.f1 * v.rate), t + o.dur);
    else os.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1 * v.rate), t + o.dur);
  }
  const g = ctx.createGain();
  const a = o.attack ?? 0.004;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  os.connect(g).connect(o.dest ?? v.out);
  os.start(t);
  os.stop(t + o.dur + 0.05);
}

/** 滤波噪声 + 包络 */
export function hiss(v: Voice, o: { type?: BiquadFilterType; f: number; f1?: number; q?: number; at?: number; dur: number; gain: number; attack?: number; dest?: AudioNode; hold?: number }): void {
  const { ctx } = v;
  const t = v.t + (o.at ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = v.noise;
  src.loop = true;
  src.playbackRate.value = Math.min(4, Math.max(0.25, v.rate));
  const f = ctx.createBiquadFilter();
  f.type = o.type ?? 'bandpass';
  f.frequency.setValueAtTime(o.f * v.rate, t);
  if (o.f1 !== undefined) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1 * v.rate), t + o.dur);
  f.Q.value = o.q ?? 1;
  const g = ctx.createGain();
  const a = o.attack ?? 0.002;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain), t + a);
  if (o.hold) g.gain.setValueAtTime(Math.max(0.0002, o.gain), t + a + o.hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  src.connect(f).connect(g).connect(o.dest ?? v.out);
  src.start(t, Math.random() * 1.5);
  src.stop(t + o.dur + 0.05);
}

/** 线性起落的长噪声（风、转场） */
function swell(v: Voice, o: { type?: BiquadFilterType; f: number; f1: number; q?: number; at?: number; dur: number; gain: number; peakAt: number }): void {
  const { ctx } = v;
  const t = v.t + (o.at ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = v.noise; src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = o.type ?? 'bandpass'; f.Q.value = o.q ?? 0.8;
  f.frequency.setValueAtTime(o.f * v.rate, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1 * v.rate), t + o.dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(o.gain, t + o.dur * o.peakAt);
  g.gain.linearRampToValueAtTime(0.0001, t + o.dur);
  src.connect(f).connect(g).connect(v.out);
  src.start(t); src.stop(t + o.dur + 0.05);
}

/** 一串随机小脉冲（碎玻璃、枯枝、卷片、噼啪） */
function crackle(v: Voice, o: { n: number; span: number; f: [number, number]; gain: number; q?: number; at?: number; len?: number }): void {
  for (let i = 0; i < o.n; i++) hiss(v, { type: 'bandpass', f: rnd(o.f[0], o.f[1]), q: o.q ?? 6, at: (o.at ?? 0) + Math.random() * o.span, dur: o.len ?? 0.015, gain: o.gain * rnd(0.4, 1) });
}

// ───────── 脚步（audio.md §4） ─────────

function step(surface: Surface, run: boolean): SynthFn {
  return (v) => {
    const k = run ? 1.35 : 1;
    switch (surface) {
      case 'wood':
        tone(v, { f: jit(110), f1: 70, dur: 0.09 * k, gain: 0.5 * k });
        hiss(v, { f: jit(900), q: 1.2, dur: 0.05 * k, gain: 0.35 * k });
        if (Math.random() < 0.12) tone(v, { type: 'triangle', f: jit(420), f1: 380, at: 0.03, dur: 0.18, gain: 0.05 }); // 偶尔吱一声
        return 0.2;
      case 'rug':
        tone(v, { f: jit(90), f1: 60, dur: 0.08, gain: 0.35 * k });
        hiss(v, { type: 'lowpass', f: 500, dur: 0.06, gain: 0.25 * k });
        return 0.12;
      case 'tile':
        hiss(v, { type: 'highpass', f: jit(3200), dur: 0.025 * k, gain: 0.35 * k });
        hiss(v, { f: jit(1800), q: 4, dur: 0.04 * k, gain: 0.3 * k });
        tone(v, { f: jit(160), f1: 100, dur: 0.05, gain: 0.25 * k });
        return 0.12;
      case 'asphalt':
        hiss(v, { f: jit(1300), q: 0.9, dur: 0.06 * k, gain: 0.4 * k });
        crackle(v, { n: 3, span: 0.04, f: [2500, 4500], gain: 0.12 * k });
        tone(v, { f: jit(95), f1: 60, dur: 0.07, gain: 0.3 * k });
        return 0.12;
      case 'dirt':
        hiss(v, { type: 'lowpass', f: jit(700), dur: 0.09 * k, gain: 0.45 * k, attack: 0.008 });
        crackle(v, { n: 5, span: 0.07, f: [900, 2200], gain: 0.15 * k, q: 3 });
        return 0.15;
      case 'grass':
        hiss(v, { f: jit(2600), q: 0.7, dur: 0.12 * k, gain: 0.3 * k, attack: 0.02 });
        hiss(v, { type: 'lowpass', f: 400, dur: 0.06, gain: 0.2 * k });
        return 0.16;
      case 'glass':
        for (let i = 0; i < 4; i++) tone(v, { type: 'sine', f: rnd(3200, 6400), at: Math.random() * 0.06, dur: rnd(0.08, 0.2), gain: 0.12 * k });
        hiss(v, { type: 'highpass', f: 2500, dur: 0.08 * k, gain: 0.4 * k });
        crackle(v, { n: 8, span: 0.08, f: [3000, 7000], gain: 0.3 * k });
        return 0.3;
      case 'can':
        for (const f of [430, 690, 1010]) tone(v, { type: 'square', f: jit(f, 0.1), dur: rnd(0.08, 0.16), gain: 0.06 * k });
        crackle(v, { n: 6, span: 0.25, f: [1200, 3000], gain: 0.15 * k, q: 8 }); // 滚动、磕碰
        return 0.35;
      case 'puddle':
        hiss(v, { f: 400, f1: 1600, q: 1.5, dur: 0.12 * k, gain: 0.4 * k });
        tone(v, { f: jit(500), f1: 1100, at: 0.02, dur: 0.06, gain: 0.12 * k });
        tone(v, { f: jit(700), f1: 1400, at: 0.07, dur: 0.05, gain: 0.08 * k });
        return 0.2;
      case 'twigs':
        crackle(v, { n: 10, span: 0.1, f: [1500, 4500], gain: 0.35 * k, len: 0.01 });
        tone(v, { type: 'square', f: jit(180), f1: 90, dur: 0.03, gain: 0.15 * k }); // "咔"一声断开
        hiss(v, { type: 'lowpass', f: 600, dur: 0.08, gain: 0.25 * k });
        return 0.2;
    }
    return 0.1;
  };
}

const SURFACES: Surface[] = ['wood', 'rug', 'tile', 'asphalt', 'dirt', 'grass', 'glass', 'can', 'puddle', 'twigs'];
const steps: Record<string, SynthFn> = {};
for (const s of SURFACES) { steps[`step_${s}`] = step(s, false); steps[`run_${s}`] = step(s, true); }

// ───────── 叠影一次性音效（audio.md §3.1） ─────────

/** ALERT 对焦："倒放的快门声 / 吸气"，长度 = 对焦时间（arg 秒） */
const afAlert: SynthFn = (v, arg) => {
  const d = arg || 1;
  const { ctx } = v;
  // 吸气：噪声从暗到亮、渐强，最后突然切断
  const src = ctx.createBufferSource(); src.buffer = v.noise; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2;
  f.frequency.setValueAtTime(300 * v.rate, v.t); f.frequency.exponentialRampToValueAtTime(2400 * v.rate, v.t + d);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, v.t); g.gain.exponentialRampToValueAtTime(0.7, v.t + d * 0.97); g.gain.linearRampToValueAtTime(0.0001, v.t + d);
  src.connect(f).connect(g).connect(v.out); src.start(v.t); src.stop(v.t + d + 0.05);
  // 倒放的快门：音高往上滑的低音
  tone(v, { type: 'sawtooth', f: 55, f1: 110, dur: d, gain: 0.12, attack: d * 0.9 });
  // 结尾"咔"
  tone(v, { type: 'square', f: 900, f1: 300, at: d - 0.01, dur: 0.04, gain: 0.25 });
  return d + 0.1;
};

/** 僵直：胶片烧焦的噼啪声，3 s */
const afStun: SynthFn = (v, arg) => {
  const d = arg || 3;
  hiss(v, { type: 'highpass', f: 1500, dur: 0.25, gain: 0.5 }); // 被定住的一下
  tone(v, { type: 'sawtooth', f: 220, f1: 40, dur: 0.6, gain: 0.2 });
  crackle(v, { n: Math.round(d * 28), span: d, f: [1500, 6000], gain: 0.35, len: 0.008 });
  hiss(v, { type: 'lowpass', f: 800, f1: 300, dur: d, gain: 0.15, attack: 0.1, hold: d * 0.6 });
  return d + 0.1;
};

/** 剧本追逐中僵直结束："回神"，提示它要继续追 */
const afRecover: SynthFn = (v) => {
  tone(v, { type: 'sawtooth', f: 60, f1: 180, dur: 0.5, gain: 0.3, attack: 0.3 });
  hiss(v, { f: 400, f1: 3000, q: 3, dur: 0.45, gain: 0.5, attack: 0.35 });
  tone(v, { type: 'square', f: 1200, f1: 400, at: 0.45, dur: 0.06, gain: 0.25 });
  return 0.6;
};

/** 退避：倒放的呼啸，渐弱 */
const afRetreat: SynthFn = (v) => {
  swell(v, { f: 2500, f1: 300, q: 2, dur: 1.6, gain: 0.5, peakAt: 0.15 });
  tone(v, { type: 'sawtooth', f: 140, f1: 45, dur: 1.6, gain: 0.12, attack: 0.1 });
  return 1.7;
};

/** 搜索：零碎的"咔、咔"，像卷片 */
const afSearch: SynthFn = (v) => {
  for (let i = 0; i < 5; i++) {
    const at = i * rnd(0.25, 0.45);
    tone(v, { type: 'square', f: jit(700, 0.2), f1: 300, at, dur: 0.03, gain: 0.25 });
    hiss(v, { f: 2500, q: 5, at, dur: 0.02, gain: 0.3 });
  }
  return 2.2;
};

// ───────── 环境里的一次性音效 ─────────

const bank: Record<string, SynthFn> = {
  ...steps,

  /** 跑步时的喘气 */
  breath_run: (v) => { swell(v, { f: 900, f1: 1300, q: 1.2, dur: 0.45, gain: 0.25, peakAt: 0.3 }); swell(v, { f: 1100, f1: 700, q: 1.2, at: 0.5, dur: 0.5, gain: 0.3, peakAt: 0.2 }); return 1.1; },
  /** 贴近叠影时自己的呼吸（一吸一呼） */
  breath: (v) => { swell(v, { f: 700, f1: 1500, q: 1.5, dur: 0.9, gain: 0.35, peakAt: 0.6 }); swell(v, { f: 1200, f1: 500, q: 1.5, at: 1.0, dur: 1.1, gain: 0.3, peakAt: 0.25 }); return 2.2; },
  /** 心跳（咚-咚） */
  heartbeat: (v) => { tone(v, { f: 62, f1: 40, dur: 0.16, gain: 0.9, attack: 0.008 }); tone(v, { f: 55, f1: 38, at: 0.22, dur: 0.14, gain: 0.6, attack: 0.008 }); return 0.45; },

  // 手电（audio.md §8）：开和关要听得出区别——开是"咔-哒"上行，关是单下"咔"下行
  flashlight_on: (v) => { tone(v, { type: 'square', f: 1800, f1: 900, dur: 0.02, gain: 0.3 }); tone(v, { type: 'square', f: 2600, f1: 1400, at: 0.045, dur: 0.02, gain: 0.25 }); hiss(v, { type: 'highpass', f: 4000, at: 0.05, dur: 0.12, gain: 0.05 }); return 0.2; },
  flashlight_off: (v) => { tone(v, { type: 'square', f: 1200, f1: 500, dur: 0.03, gain: 0.3 }); hiss(v, { f: 1500, q: 3, dur: 0.03, gain: 0.2 }); return 0.1; },
  flashlight_flicker: (v) => { // 接触不良的"滋滋"
    for (let i = 0; i < 4; i++) { hiss(v, { type: 'highpass', f: 3000, at: i * 0.07 + rnd(0, 0.03), dur: 0.04, gain: 0.4 }); tone(v, { type: 'square', f: 120, at: i * 0.07, dur: 0.04, gain: 0.08 }); }
    return 0.4;
  },
  battery_swap: (v) => { // 拧开、滑出、塞进、拧紧，2 s
    crackle(v, { n: 6, span: 0.3, f: [2000, 4000], gain: 0.25, q: 8 });
    hiss(v, { f: 1200, f1: 600, at: 0.5, dur: 0.2, gain: 0.25 });
    tone(v, { type: 'triangle', f: 900, at: 0.75, dur: 0.05, gain: 0.15 });
    hiss(v, { f: 700, f1: 1300, at: 1.1, dur: 0.18, gain: 0.25 });
    tone(v, { type: 'square', f: 1500, f1: 800, at: 1.35, dur: 0.02, gain: 0.2 });
    crackle(v, { n: 6, span: 0.3, at: 1.5, f: [2000, 4000], gain: 0.25, q: 8 });
    tone(v, { type: 'square', f: 2000, f1: 1000, at: 1.9, dur: 0.02, gain: 0.3 });
    return 2.1;
  },

  // 门、开关、躲藏（audio.md §3）
  door_wood: (v) => {
    const { ctx } = v; // 吱呀：锯齿波经共振滤波，音高抖动
    const os = ctx.createOscillator(); os.type = 'sawtooth';
    const base = rnd(180, 260) * v.rate;
    os.frequency.setValueAtTime(base, v.t);
    for (let i = 1; i <= 8; i++) os.frequency.linearRampToValueAtTime(base * rnd(0.85, 1.35), v.t + i * 0.07);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400 * v.rate; f.Q.value = 6;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, v.t); g.gain.linearRampToValueAtTime(0.35, v.t + 0.1); g.gain.linearRampToValueAtTime(0.0001, v.t + 0.6);
    os.connect(f).connect(g).connect(v.out); os.start(v.t); os.stop(v.t + 0.65);
    tone(v, { f: 85, f1: 55, at: 0.6, dur: 0.15, gain: 0.5 }); // 碰上
    hiss(v, { type: 'lowpass', f: 900, at: 0.6, dur: 0.08, gain: 0.3 });
    return 0.9;
  },
  door_metal: (v) => { for (const f of [310, 520, 870, 1240]) tone(v, { type: 'triangle', f: jit(f), dur: rnd(0.3, 0.6), gain: 0.12 }); hiss(v, { f: 1500, q: 2, dur: 0.06, gain: 0.4 }); tone(v, { f: 90, f1: 60, dur: 0.12, gain: 0.4 }); return 0.7; },
  switch_click: (v) => { tone(v, { type: 'square', f: 2400, f1: 1200, dur: 0.015, gain: 0.35 }); hiss(v, { f: 3000, q: 4, dur: 0.02, gain: 0.3 }); tone(v, { type: 'sine', f: 120, at: 0.03, dur: 0.25, gain: 0.05, attack: 0.05 }); hiss(v, { type: 'highpass', f: 6000, at: 0.03, dur: 0.15, gain: 0.03 }); return 0.35; },
  hide_locker: (v) => { tone(v, { type: 'square', f: 1600, f1: 900, dur: 0.02, gain: 0.25 }); for (const f of [380, 610, 1020]) tone(v, { type: 'triangle', f: jit(f), at: 0.08, dur: 0.25, gain: 0.1 }); tone(v, { f: 100, f1: 60, at: 0.08, dur: 0.1, gain: 0.35 }); return 0.4; },
  hide_wardrobe: (v) => { hiss(v, { f: 700, q: 2, dur: 0.15, gain: 0.25, attack: 0.03 }); tone(v, { f: 95, f1: 60, at: 0.15, dur: 0.12, gain: 0.4 }); hiss(v, { type: 'lowpass', f: 1200, at: 0.15, dur: 0.06, gain: 0.25 }); return 0.35; },
  hide_bush: (v) => { hiss(v, { f: 3000, q: 0.6, dur: 0.4, gain: 0.35, attack: 0.05 }); crackle(v, { n: 8, span: 0.35, f: [1500, 4000], gain: 0.15, q: 3 }); return 0.45; },

  // 红光点（audio.md §5）
  gate_land: (v) => { tone(v, { f: 90, f1: 50, dur: 0.18, gain: 0.6 }); hiss(v, { type: 'lowpass', f: 1500, f1: 400, dur: 0.12, gain: 0.4 }); return 0.25; },
  /** 现实 → 暗面：显影液晃动 + 磁带减速，1.5 s */
  gate_to_dark: (v, arg) => {
    const d = arg || 1.5;
    for (let i = 0; i < 3; i++) swell(v, { type: 'lowpass', f: 900, f1: 300, q: 4, at: i * 0.3, dur: 0.6, gain: 0.25, peakAt: 0.5 }); // 液体晃
    tone(v, { type: 'sawtooth', f: 330, f1: 55, dur: d, gain: 0.14, attack: 0.05 }); // 磁带减速
    tone(v, { type: 'sine', f: 660, f1: 110, dur: d, gain: 0.08, attack: 0.05 });
    tone(v, { f: 55, f1: 41, at: d * 0.8, dur: 1.2, gain: 0.4, attack: 0.2 }); // 落在暗面
    return d + 1.3;
  },
  /** 暗面 → 现实：磁带加速 + "浮出水面"的吸气 */
  gate_to_real: (v, arg) => {
    const d = arg || 1.5;
    tone(v, { type: 'sawtooth', f: 55, f1: 330, dur: d, gain: 0.12, attack: 0.3 });
    tone(v, { type: 'sine', f: 110, f1: 660, dur: d, gain: 0.07, attack: 0.3 });
    swell(v, { f: 500, f1: 2500, q: 1.2, at: d * 0.55, dur: 0.7, gain: 0.45, peakAt: 0.85 }); // 吸气
    return d + 0.3;
  },
  checkpoint: (v) => { tone(v, { type: 'square', f: 1400, f1: 700, dur: 0.015, gain: 0.12 }); hiss(v, { f: 2500, q: 4, at: 0.05, dur: 0.12, gain: 0.08, attack: 0.03 }); tone(v, { type: 'square', f: 1100, f1: 600, at: 0.18, dur: 0.015, gain: 0.1 }); return 0.3; },
  /** 被抓：1.5 s 过曝，白噪声迅速涨满（不是"死亡"音效） */
  caught: (v, arg) => {
    const d = arg || 1.5;
    swell(v, { type: 'highpass', f: 200, f1: 1200, q: 0.3, dur: d + 0.4, gain: 0.8, peakAt: 0.85 });
    tone(v, { type: 'sine', f: 3000, f1: 1500, dur: d, gain: 0.05, attack: d * 0.7 });
    return d + 0.5;
  },
  /** 大声波的低频尾音："这一下传得很远"，长度 = 圆环扩散时长（arg 秒） */
  low_tail: (v, arg) => { const d = arg || 1.25; tone(v, { f: 48, f1: 40, dur: d, gain: 0.5, attack: d * 0.2 }); tone(v, { f: 72, f1: 60, dur: d * 0.8, gain: 0.2, attack: d * 0.2 }); return d + 0.1; },

  // 弹弓
  sling_fire: (v) => { tone(v, { type: 'triangle', f: 120, f1: 260, dur: 0.15, gain: 0.15, attack: 0.12 }); hiss(v, { f: 1800, f1: 600, q: 2, at: 0.14, dur: 0.12, gain: 0.35 }); tone(v, { type: 'square', f: 300, f1: 90, at: 0.14, dur: 0.05, gain: 0.15 }); return 0.3; },
  pebble_ground: (v) => { tone(v, { f: jit(240), f1: 120, dur: 0.05, gain: 0.35 }); crackle(v, { n: 5, span: 0.15, f: [1500, 3500], gain: 0.3, q: 5 }); return 0.25; },
  pebble_monster: (v) => { hiss(v, { type: 'lowpass', f: 600, f1: 150, dur: 0.25, gain: 0.5, attack: 0.01 }); tone(v, { type: 'sawtooth', f: 160, f1: 70, dur: 0.3, gain: 0.12 }); hiss(v, { type: 'highpass', f: 3000, dur: 0.15, gain: 0.08 }); return 0.4; },
  pebble_bell: (v) => { for (const [f, g] of [[620, 0.3], [1488, 0.15], [2015, 0.1], [3100, 0.05]] as const) tone(v, { type: 'sine', f, dur: f < 1000 ? 3 : 1.6, gain: g, attack: 0.002 }); tone(v, { type: 'square', f: 2500, f1: 1000, dur: 0.01, gain: 0.2 }); return 3.1; },
  pebble_can: (v) => { for (const f of [480, 760, 1130, 1600]) tone(v, { type: 'square', f: jit(f, 0.08), dur: rnd(0.15, 0.3), gain: 0.07 }); hiss(v, { f: 2000, q: 2, dur: 0.05, gain: 0.4 }); crackle(v, { n: 10, span: 1.0, at: 0.15, f: [1200, 2800], gain: 0.15, q: 10 }); return 1.2; },
  pebble_locker: (v) => { for (const f of [210, 345, 590, 940]) tone(v, { type: 'triangle', f: jit(f), dur: rnd(0.5, 0.9), gain: 0.14 }); tone(v, { f: 70, f1: 45, dur: 0.2, gain: 0.6 }); hiss(v, { f: 1200, q: 1.5, dur: 0.08, gain: 0.5 }); return 1; },
  can_kick: (v) => { tone(v, { f: 110, f1: 60, dur: 0.08, gain: 0.4 }); for (const f of [480, 760, 1130]) tone(v, { type: 'square', f: jit(f), dur: 0.25, gain: 0.08 }); crackle(v, { n: 14, span: 1.0, at: 0.1, f: [1000, 2600], gain: 0.18, q: 10 }); return 1.2; },

  // 琼
  tune_sweep: (v) => {
    const { ctx } = v; // 短波收音机拧旋钮：扫频 + 噪声，结束"嘀"
    const os = ctx.createOscillator(); os.type = 'sine';
    os.frequency.setValueAtTime(400 * v.rate, v.t);
    for (let i = 1; i <= 10; i++) os.frequency.linearRampToValueAtTime(rnd(300, 2400) * v.rate, v.t + i * 0.19);
    const g = ctx.createGain(); g.gain.value = 0.08;
    os.connect(g).connect(v.out); os.start(v.t); os.stop(v.t + 1.95);
    hiss(v, { f: 1800, q: 0.7, dur: 1.9, gain: 0.12, attack: 0.1, hold: 1.5 });
    tone(v, { type: 'sine', f: 1760, at: 1.95, dur: 0.15, gain: 0.25 });
    return 2.15;
  },
  repair_tick: (v) => { for (let i = 0; i < 3; i++) { tone(v, { type: 'square', f: jit(1800, 0.15), f1: 900, at: i * 0.12, dur: 0.015, gain: 0.2 }); hiss(v, { f: 3500, q: 5, at: i * 0.12, dur: 0.02, gain: 0.2 }); } return 0.45; },
  repair_done: (v) => { tone(v, { type: 'square', f: 1200, f1: 600, dur: 0.03, gain: 0.3 }); tone(v, { type: 'sine', f: 880, at: 0.05, dur: 0.2, gain: 0.15 }); return 0.3; },

  // 灯
  lamp_buzz: (v) => { // 暖色调：低一点的嗡 + "滋——啪"
    tone(v, { type: 'sawtooth', f: 100, dur: 0.5, gain: 0.12, attack: 0.05 });
    hiss(v, { f: 2200, q: 1.5, dur: 0.45, gain: 0.25, attack: 0.05, hold: 0.25 });
    tone(v, { type: 'square', f: 1500, f1: 400, at: 0.48, dur: 0.03, gain: 0.3 });
    return 0.6;
  },
  gate_flicker: (v) => { tone(v, { type: 'sawtooth', f: 60, dur: 0.5, gain: 0.18, attack: 0.04 }); hiss(v, { f: 1200, q: 2, dur: 0.4, gain: 0.25, attack: 0.04 }); crackle(v, { n: 5, span: 0.4, f: [800, 2000], gain: 0.2 }); return 0.6; },
  thud: (v) => { tone(v, { f: 90, f1: 55, dur: 0.12, gain: 0.4 }); hiss(v, { type: 'lowpass', f: 900, dur: 0.06, gain: 0.25 }); return 0.2; },

  // 对讲机（audio.md §6）
  radio_open: (v) => { tone(v, { type: 'square', f: 1100, f1: 700, dur: 0.02, gain: 0.25 }); hiss(v, { type: 'bandpass', f: 2200, q: 0.8, at: 0.02, dur: 0.18, gain: 0.45 }); return 0.25; },
  radio_close: (v) => { hiss(v, { f: 2500, q: 0.8, dur: 0.12, gain: 0.4 }); tone(v, { type: 'square', f: 900, f1: 500, at: 0.1, dur: 0.02, gain: 0.2 }); return 0.2; },
  radio_crackle: (v) => { crackle(v, { n: 6, span: 0.12, f: [1500, 4500], gain: 0.4, len: 0.012 }); return 0.18; },
  radio_cmd: (v) => { tone(v, { type: 'square', f: 1500, f1: 800, dur: 0.015, gain: 0.3 }); tone(v, { type: 'square', f: 1000, f1: 600, at: 0.04, dur: 0.015, gain: 0.25 }); hiss(v, { f: 2400, q: 0.8, at: 0.06, dur: 0.25, gain: 0.35 }); return 0.35; },
  radio_mute: (v) => { tone(v, { type: 'square', f: 1200, f1: 600, dur: 0.02, gain: 0.25 }); tone(v, { type: 'sine', f: 660, f1: 330, at: 0.04, dur: 0.18, gain: 0.2 }); return 0.25; }, // 下行
  radio_unmute: (v) => { tone(v, { type: 'square', f: 1200, f1: 600, dur: 0.02, gain: 0.25 }); tone(v, { type: 'sine', f: 330, f1: 660, at: 0.04, dur: 0.18, gain: 0.2 }); return 0.25; }, // 上行
  /** 回声点：倒放、断续的"人声质感"（不是可以听懂的语音），arg = 秒 */
  radio_echo: (v, arg) => {
    const d = arg || 2;
    for (let t = 0; t < d; t += rnd(0.15, 0.35)) {
      const f = rnd(180, 320);
      tone(v, { type: 'sawtooth', f, f1: f * rnd(0.8, 1.2), at: t, dur: rnd(0.1, 0.25), gain: 0.05, attack: 0.09, glide: 'lin' }); // 起音慢 = 像倒放
      if (Math.random() < 0.3) crackle(v, { n: 3, span: 0.05, at: t, f: [2000, 4000], gain: 0.2 });
    }
    return d + 0.3;
  },
  radio_beep: (v) => { tone(v, { type: 'sine', f: 1320, dur: 0.08, gain: 0.12 }); return 0.1; },

  // 叠影
  af_alert: afAlert,
  af_stun: afStun,
  af_recover: afRecover,
  af_retreat: afRetreat,
  af_search: afSearch,

  // 拍照、烧印、检定（audio.md §8）
  camera_raise: (v) => { tone(v, { type: 'square', f: 900, f1: 500, dur: 0.02, gain: 0.2 }); hiss(v, { f: 1800, q: 3, at: 0.03, dur: 0.05, gain: 0.15 }); return 0.1; },
  shutter: (v) => { tone(v, { type: 'square', f: 2200, f1: 800, dur: 0.012, gain: 0.35 }); hiss(v, { type: 'highpass', f: 3000, dur: 0.04, gain: 0.35 }); tone(v, { type: 'square', f: 1600, f1: 700, at: 0.06, dur: 0.012, gain: 0.3 }); crackle(v, { n: 8, span: 0.35, at: 0.12, f: [1500, 3000], gain: 0.15, q: 8 }); return 0.5; }, // 咔嚓 + 过片
  burn_good: (v) => { for (const [m, at] of [[57, 0], [64, 0.06], [69, 0.12], [73, 0.18]] as const) tone(v, { type: 'triangle', f: 440 * Math.pow(2, (m - 69) / 12), at, dur: 1.6, gain: 0.12, attack: 0.03 }); return 1.9; }, // 温暖的大和弦（A 大三，加九度上方）
  burn_bad: (v) => { tone(v, { f: 70, f1: 45, dur: 0.4, gain: 0.6 }); hiss(v, { type: 'lowpass', f: 500, dur: 0.25, gain: 0.3 }); tone(v, { type: 'sawtooth', f: 110, f1: 104, dur: 0.6, gain: 0.08 }); return 0.7; },
  d20_roll: (v, arg) => { const d = arg || 1.2; for (let t = 0, i = 0; t < d; i++, t += 0.05 + i * 0.012) { tone(v, { f: jit(260, 0.3), f1: 150, at: t, dur: 0.04, gain: 0.25 * (1 - t / d) + 0.05 }); hiss(v, { f: 1500, q: 3, at: t, dur: 0.02, gain: 0.15 }); } return d + 0.1; }, // 骰子在木桌上滚
  d20_success: (v) => { for (const [m, at] of [[72, 0], [76, 0.09], [79, 0.18], [84, 0.27]] as const) tone(v, { type: 'square', f: 440 * Math.pow(2, (m - 69) / 12), at, dur: 0.25, gain: 0.07 }); return 0.6; },
  d20_fail: (v) => { for (const [m, at] of [[67, 0], [63, 0.14], [58, 0.28]] as const) tone(v, { type: 'square', f: 440 * Math.pow(2, (m - 69) / 12), at, dur: 0.3, gain: 0.07 }); return 0.7; },

  // 环境声里的零碎事件
  amb_car: (v) => { const { ctx } = v; const src = ctx.createBufferSource(); src.buffer = v.noise; src.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(300, v.t); f.frequency.linearRampToValueAtTime(700, v.t + 2.5); f.frequency.linearRampToValueAtTime(250, v.t + 5); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, v.t); g.gain.linearRampToValueAtTime(0.35, v.t + 2.5); g.gain.linearRampToValueAtTime(0.0001, v.t + 5); src.connect(f).connect(g).connect(v.out); src.start(v.t); src.stop(v.t + 5.1); tone(v, { type: 'sawtooth', f: 70, f1: 60, dur: 5, gain: 0.03, attack: 2.4, glide: 'lin' }); return 5.2; },
  amb_bird: (v) => { const n = 2 + Math.floor(Math.random() * 3); const f0 = rnd(2600, 4200); for (let i = 0; i < n; i++) tone(v, { f: f0 * rnd(0.9, 1.1), f1: f0 * rnd(1.15, 1.4), at: i * rnd(0.09, 0.14), dur: 0.07, gain: 0.12 }); return 0.7; },
  amb_cricket: (v) => { const f = rnd(4300, 4800); for (let i = 0; i < 3; i++) tone(v, { f, at: i * 0.045, dur: 0.03, gain: 0.08 }); return 0.2; },
  amb_owl: (v) => { tone(v, { f: 420, f1: 380, dur: 0.35, gain: 0.15, attack: 0.08 }); tone(v, { f: 400, f1: 340, at: 0.5, dur: 0.6, gain: 0.12, attack: 0.1 }); return 1.2; },
  amb_creak: (v) => { const { ctx } = v; const os = ctx.createOscillator(); os.type = 'sawtooth'; const b = rnd(90, 160) * v.rate; os.frequency.setValueAtTime(b, v.t); for (let i = 1; i <= 10; i++) os.frequency.linearRampToValueAtTime(b * rnd(0.8, 1.3), v.t + i * 0.12); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 8; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, v.t); g.gain.linearRampToValueAtTime(0.3, v.t + 0.4); g.gain.linearRampToValueAtTime(0.0001, v.t + 1.2); os.connect(f).connect(g).connect(v.out); os.start(v.t); os.stop(v.t + 1.25); return 1.3; },
  /** 倒放的风：渐强后突然切断 */
  amb_rev_wind: (v) => { const { ctx } = v; const d = rnd(2.5, 4); const src = ctx.createBufferSource(); src.buffer = v.noise; src.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.5; f.frequency.setValueAtTime(250, v.t); f.frequency.exponentialRampToValueAtTime(1400, v.t + d); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, v.t); g.gain.exponentialRampToValueAtTime(0.4, v.t + d); g.gain.linearRampToValueAtTime(0.0001, v.t + d + 0.06); src.connect(f).connect(g).connect(v.out); src.start(v.t); src.stop(v.t + d + 0.1); return d + 0.2; },

  // UI（audio.md §8）
  ui_move: (v) => { tone(v, { type: 'square', f: 880, dur: 0.03, gain: 0.12 }); return 0.05; },
  ui_confirm: (v) => { tone(v, { type: 'square', f: 988, dur: 0.05, gain: 0.12 }); tone(v, { type: 'square', f: 1319, at: 0.05, dur: 0.07, gain: 0.12 }); return 0.14; },
  ui_cancel: (v) => { tone(v, { type: 'square', f: 880, dur: 0.05, gain: 0.1 }); tone(v, { type: 'square', f: 587, at: 0.05, dur: 0.07, gain: 0.1 }); return 0.14; },
  ui_disabled: (v) => { tone(v, { type: 'triangle', f: 140, f1: 110, dur: 0.12, gain: 0.35 }); return 0.14; }, // 闷响
  ui_toast: (v) => { tone(v, { type: 'sine', f: 1568, dur: 0.25, gain: 0.08 }); return 0.3; },
  /** 对白打字音：arg = 音高（Hz） */
  ui_type: (v, arg) => { tone(v, { type: 'square', f: jit(arg || 600, 0.03), dur: 0.025, gain: 0.05 }); return 0.04; },
};

export const SOUND_BANK = bank;
export const SOUND_IDS = Object.keys(bank);
