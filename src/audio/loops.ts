// 循环声：叠影低鸣、聚光电流、被照射的高频、烧印嗡声、环境声。各自管生命周期，由 GameAudio 每帧更新参数。
import type { AudioEngine, Bus } from './engine';
import { DARK_RATE } from './engine';
import type { Ambience } from './events';

const TC = 0.08; // 参数平滑时间常数（秒）

function lfo(ctx: AudioContext, freq: number, depth: number, target: AudioParam, sink?: AudioScheduledSourceNode[]): OscillatorNode {
  const o = ctx.createOscillator(); o.frequency.value = freq;
  sink?.push(o);
  const g = ctx.createGain(); g.gain.value = depth;
  o.connect(g).connect(target); o.start();
  (o as OscillatorNode & { _depth?: GainNode })._depth = g;
  return o;
}

function noiseSrc(ctx: AudioContext, buf: AudioBuffer): AudioBufferSourceNode {
  const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * 1.5); return s;
}

/** 循环声的公共部分：out（音量）→ pan → 总线 */
abstract class LoopBase {
  protected ctx: AudioContext;
  readonly out: GainNode;
  protected pan: StereoPannerNode;
  protected nodes: AudioScheduledSourceNode[] = [];
  alive = true;
  constructor(protected eng: AudioEngine, bus: Bus, dark: boolean) {
    this.ctx = eng.ctx!;
    this.out = this.ctx.createGain(); this.out.gain.value = 0;
    this.pan = this.ctx.createStereoPanner();
    this.out.connect(this.pan).connect(eng.input(bus, dark)!);
  }
  setGain(g: number, pan = 0, tc = TC): void {
    const t = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(Math.max(0, g), t, tc);
    this.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), t, tc);
  }
  stop(fade = 0.3): void {
    if (!this.alive) return;
    this.alive = false;
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setTargetAtTime(0, t, fade / 3);
    setTimeout(() => { this.nodes.forEach((n) => { try { n.stop(); } catch { /* 已停 */ } }); try { this.pan.disconnect(); } catch { /* */ } }, fade * 1000 + 200);
  }
}

/** 没有 AudioContext（还没有用户手势：只用手柄、或者读档后还没点过屏幕；或者浏览器建不了）时返回 null。
 *  以前直接 new，在每帧的 update 里抛异常，整个游戏循环就停了（云端测试 A-7） */
export function makeHum(eng: AudioEngine): HumLoop | null { return eng.ctx ? new HumLoop(eng) : null; }

/** 叠影低鸣：像底片放映机空转、磁带拉长的低频嗡声 + 拖着走的摩擦声（audio.md §3.1） */
export class HumLoop extends LoopBase {
  private o1: OscillatorNode;
  private o2: OscillatorNode;
  private wob: OscillatorNode;
  private scrapeG: GainNode;
  private scrapeLfo: OscillatorNode;
  private base = 44 + Math.random() * 6;
  constructor(eng: AudioEngine) {
    super(eng, 'sfx', true);
    const ctx = this.ctx;
    this.o1 = ctx.createOscillator(); this.o1.type = 'sawtooth';
    this.o2 = ctx.createOscillator(); this.o2.type = 'sawtooth';
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 240; lp.Q.value = 5;
    const flutter = ctx.createGain(); flutter.gain.value = 0.75; // 放映机抖动（约 12 Hz）
    lfo(ctx, 12 + Math.random() * 2, 0.25, flutter.gain, this.nodes);
    const wobG = ctx.createGain(); wobG.gain.value = 0.8;
    this.wob = lfo(ctx, 0.7, 0.1, wobG.gain, this.nodes); // 起伏（"嗅"）
    lfo(ctx, 0.13, 40, lp.frequency, this.nodes); // 磁带拉长
    this.o1.connect(lp); this.o2.connect(lp);
    lp.connect(flutter).connect(wobG).connect(this.out);
    // 摩擦声
    const n = noiseSrc(ctx, eng.noise);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 1.2;
    this.scrapeG = ctx.createGain(); this.scrapeG.gain.value = 0;
    const amp = ctx.createGain(); amp.gain.value = 0;
    this.scrapeLfo = lfo(ctx, 0.8, 1, amp.gain, this.nodes);
    n.connect(bp).connect(amp).connect(this.scrapeG).connect(this.out);
    this.o1.start(); this.o2.start();
    this.nodes.push(this.o1, this.o2, n);
    this.set(0, 0, 1, 0, 0.1, 1);
  }
  set(gain: number, pan: number, pitch: number, scrape: number, wobble: number, rate: number): void {
    const t = this.ctx.currentTime, f = this.base * pitch * rate * DARK_RATE;
    this.o1.frequency.setTargetAtTime(f, t, 0.15);
    this.o2.frequency.setTargetAtTime(f * 1.012, t, 0.15);
    (this.wob as OscillatorNode & { _depth?: GainNode })._depth?.gain.setTargetAtTime(wobble * 0.8, t, 0.2);
    this.scrapeLfo.frequency.setTargetAtTime(Math.max(0.1, scrape), t, 0.2);
    this.scrapeG.gain.setTargetAtTime(scrape > 0 ? 0.35 : 0, t, 0.15);
    this.setGain(gain * 0.55, pan);
  }
}

/** 简单的音调 + 噪声循环（聚光电流、被照射的"滋——"、烧印嗡声、骑车链条） */
export class ToneLoop extends LoopBase {
  private o: OscillatorNode;
  private nf: BiquadFilterNode;
  private ng: GainNode;
  constructor(eng: AudioEngine, o: { type: OscillatorType; f: number; noiseF?: number; noiseGain?: number; bus?: Bus; dark?: boolean; trem?: number }) {
    super(eng, o.bus ?? 'sfx', o.dark ?? false);
    const ctx = this.ctx;
    this.o = ctx.createOscillator(); this.o.type = o.type; this.o.frequency.value = o.f;
    const og = ctx.createGain(); og.gain.value = 0.25;
    this.o.connect(og).connect(this.out);
    const n = noiseSrc(ctx, eng.noise);
    this.nf = ctx.createBiquadFilter(); this.nf.type = 'highpass'; this.nf.frequency.value = o.noiseF ?? 5000;
    this.ng = ctx.createGain(); this.ng.gain.value = o.noiseGain ?? 0;
    n.connect(this.nf).connect(this.ng).connect(this.out);
    if (o.trem) { const tg = ctx.createGain(); tg.gain.value = 0.7; this.out.disconnect(); this.out.connect(tg).connect(this.pan); lfo(ctx, o.trem, 0.3, tg.gain, this.nodes); }
    this.o.start();
    this.nodes.push(this.o, n);
  }
  freq(f: number): void { this.o.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.05); }
}

// ───────── 环境声（audio.md §7 的 amb_real_<map>、amb_dark） ─────────

interface Bed { gain: GainNode; stop: () => void; tick: (dt: number) => void }

export class AmbiencePlayer {
  kind: Ambience = 'none';
  private bed: Bed | null = null;
  constructor(private eng: AudioEngine) {}

  set(kind: Ambience, fade = 1.5): void {
    if (kind === this.kind || !this.eng.ctx) return;
    this.kind = kind;
    const old = this.bed;
    if (old) { const t = this.eng.ctx.currentTime; old.gain.gain.cancelScheduledValues(t); old.gain.gain.setTargetAtTime(0, t, fade / 3); setTimeout(() => old.stop(), fade * 1000 + 300); }
    this.bed = kind === 'none' ? null : this.build(kind);
    if (this.bed) { this.bed.gain.gain.setTargetAtTime(1, this.eng.ctx.currentTime, fade / 3); this.eng.mark(`amb_${kind}`); }
  }

  tick(dt: number): void { this.bed?.tick(dt); }

  private build(kind: Ambience): Bed {
    const eng = this.eng, ctx = eng.ctx!;
    const gain = ctx.createGain(); gain.gain.value = 0;
    gain.connect(eng.input('ambience')!);
    const nodes: AudioScheduledSourceNode[] = [];
    const timers: { t: number; every: [number, number]; fn: () => void }[] = [];
    const every = (a: number, b: number, fn: () => void) => timers.push({ t: a + Math.random() * (b - a), every: [a, b], fn });
    const wind = (f: number, q: number, g: number, lfoF: number) => {
      const n = noiseSrc(ctx, eng.noise); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
      const wg = ctx.createGain(); wg.gain.value = g; lfo(ctx, lfoF, g * 0.6, wg.gain, nodes); lfo(ctx, lfoF * 0.7, f * 0.3, bp.frequency, nodes);
      n.connect(bp).connect(wg).connect(gain); nodes.push(n);
    };
    const hum = (f: number, g: number) => { const o = ctx.createOscillator(); o.frequency.value = f; const og = ctx.createGain(); og.gain.value = g; o.connect(og).connect(gain); o.start(); nodes.push(o); };
    const once = (id: string, g: number, pan = (Math.random() * 2 - 1) * 0.6, dark = false) => eng.play(id, { bus: dark ? 'sfx' : 'ambience', gain: g, pan, dark, low: true });
    switch (kind) {
      case 'street':
        wind(500, 0.5, 0.25, 0.08);
        every(9, 20, () => once('amb_car', 0.5));
        every(14, 30, () => once('amb_bird', 0.25));
        break;
      case 'school':
        hum(120, 0.05); hum(240, 0.025); // 日光灯嗡声
        wind(5200, 2, 0.015, 0.3);
        wind(300, 0.6, 0.06, 0.05); // 空走廊
        every(12, 25, () => once('amb_creak', 0.15));
        break;
      case 'forest':
        wind(1100, 0.4, 0.35, 0.06); // 风过松林
        every(3, 9, () => once('amb_bird', 0.35));
        break;
      case 'forest_night':
        wind(900, 0.4, 0.3, 0.05);
        every(0.6, 1.6, () => once('amb_cricket', 0.12));
        every(15, 30, () => once('amb_owl', 0.2));
        break;
      case 'room':
        wind(220, 0.7, 0.08, 0.04);
        hum(60, 0.015);
        every(18, 35, () => once('amb_creak', 0.12));
        break;
      case 'dark':
        wind(140, 0.8, 0.4, 0.03); // 低频长风
        every(7, 16, () => once('amb_rev_wind', 0.45));
        every(10, 22, () => once('amb_creak', 0.35, undefined, true));
        break;
      default: break;
    }
    return {
      gain,
      stop: () => { nodes.forEach((n) => { try { n.stop(); } catch { /* */ } }); try { gain.disconnect(); } catch { /* */ } },
      tick: (dt) => { for (const tm of timers) { tm.t -= dt; if (tm.t <= 0) { tm.fn(); tm.t = tm.every[0] + Math.random() * (tm.every[1] - tm.every[0]); } } },
    };
  }
}
