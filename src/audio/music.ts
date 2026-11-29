// 音乐：合成器风格的循环氛围乐，全部原创（GDD §2、audio.md §7 的致敬边界）。
// 刻意避开"琶音分解和弦作固定音型"的写法：现实层是慢速长音铺底 + 稀疏的钟琴旋律，暗面几乎没有旋律，追逐是低音脉冲。
// 序列用前瞻调度（setInterval 100 ms，提前 0.6 s 排音符），层之间 1.5 s 交叉淡化。
import type { AudioEngine } from './engine';
import type { MusicTrack } from './events';

const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

type Note = [beat: number, midi: number, beats: number];
interface Bar { chord: number[]; bass: Note[]; mel: Note[] }

/** 现实层《雾松晨光》：E 小调，66 bpm，8 小节一循环（约 29 s）。和弦与旋律原创。 */
const REAL: { bpm: number; bars: Bar[] } = {
  bpm: 66,
  bars: [
    { chord: [52, 55, 59, 62, 66], bass: [[0, 40, 2.5], [2.5, 47, 1.5]], mel: [[0, 71, 2], [2.5, 74, 1.5]] }, // Em9
    { chord: [52, 55, 59, 62, 66], bass: [[0, 40, 2.5], [2.5, 47, 1.5]], mel: [[1, 76, 2.5]] },
    { chord: [57, 60, 64, 67, 71], bass: [[0, 45, 2.5], [2.5, 52, 1.5]], mel: [[0, 72, 1.5], [2, 71, 1], [3, 69, 1]] }, // Am9
    { chord: [54, 57, 59, 64], bass: [[0, 38, 4]], mel: [[0.5, 74, 3]] }, // D6/9
    { chord: [55, 59, 62, 69], bass: [[0, 35, 2.5], [2.5, 43, 1.5]], mel: [[0, 79, 1.5], [2, 78, 1], [3, 74, 1]] }, // G/B
    { chord: [57, 60, 64, 67], bass: [[0, 45, 4]], mel: [[0, 76, 3]] }, // Am7
    { chord: [59, 64, 66, 71], bass: [[0, 35, 2.5], [2.5, 47, 1.5]], mel: [[1, 71, 1], [2, 76, 1], [3, 75, 1]] }, // Bsus4
    { chord: [59, 63, 66, 69], bass: [[0, 35, 4]], mel: [[0, 71, 4]] }, // B7
  ],
};

/** 追逐：E 弗里吉亚，140 bpm，八分音符低音脉冲，2 小节一循环 */
const CHASE_BPM = 140;
const CHASE_BASS = [
  [40, 40, 52, 40, 40, 41, 40, 52],
  [40, 40, 43, 40, 41, 41, 40, 38],
];

interface TrackState { gain: GainNode; next: number; bar: number; on: boolean; offAt: number }

export class MusicPlayer {
  current: MusicTrack = 'none';
  private tracks = new Map<MusicTrack, TrackState>();
  private duckG: GainNode | null = null;
  private echoIn: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private eng: AudioEngine) {}

  private init(): boolean {
    const ctx = this.eng.ctx;
    if (!ctx) return false;
    if (this.duckG) return true;
    this.duckG = ctx.createGain();
    this.duckG.connect(this.eng.input('music')!);
    // 钟琴用的回声（0.41 s，反馈 0.35）
    this.echoIn = ctx.createGain();
    const dl = ctx.createDelay(1); dl.delayTime.value = 0.41;
    const fb = ctx.createGain(); fb.gain.value = 0.35;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2500;
    this.echoIn.connect(dl).connect(lp).connect(fb).connect(dl);
    lp.connect(this.duckG);
    this.timer = setInterval(() => this.schedule(), 100);
    return true;
  }

  /** 切换曲目。chase 开始时有一声强音，结束时干脆切断（audio.md §7） */
  set(track: MusicTrack, fade = 1.5): void {
    if (track === this.current || !this.init()) return;
    const ctx = this.eng.ctx!, t = ctx.currentTime;
    const prev = this.current;
    this.current = track;
    for (const [name, st] of this.tracks) {
      if (name === track || !st.on) continue;
      st.on = false;
      st.gain.gain.cancelScheduledValues(t);
      const cut = name === 'chase' ? 0.06 : fade;
      st.gain.gain.setValueAtTime(st.gain.gain.value, t);
      st.gain.gain.linearRampToValueAtTime(0, t + cut);
      st.offAt = t + cut + 4;
    }
    if (track === 'none') return;
    let st = this.tracks.get(track);
    if (!st) { const g = ctx.createGain(); g.gain.value = 0; g.connect(this.duckG!); st = { gain: g, next: t + 0.1, bar: 0, on: true, offAt: Infinity }; this.tracks.set(track, st); }
    if (st.next < t + 0.05) { st.next = t + 0.1; st.bar = 0; }
    st.on = true; st.offAt = Infinity;
    const level = track === 'dark' ? 0.32 : track === 'chase' ? 0.8 : track === 'title' ? 0.7 : 0.55;
    st.gain.gain.cancelScheduledValues(t);
    st.gain.gain.setValueAtTime(st.gain.gain.value, t);
    st.gain.gain.linearRampToValueAtTime(level, t + (track === 'chase' ? 0.05 : fade));
    if (track === 'chase') { this.stinger(t + 0.02, st.gain); st.next = t + 0.6; st.bar = 0; }
    this.eng.mark(`mus_${track}`);
    void prev;
  }

  /** 对白、对讲机字幕出现时压低 6 dB */
  duck(on: boolean): void {
    if (!this.duckG || !this.eng.ctx) return;
    this.duckG.gain.setTargetAtTime(on ? 0.5 : 1, this.eng.ctx.currentTime, 0.15);
  }

  private schedule(): void {
    const ctx = this.eng.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const horizon = ctx.currentTime + 0.6;
    for (const [name, st] of this.tracks) {
      if (!st.on && ctx.currentTime > st.offAt) continue;
      if (!st.on) continue;
      while (st.next < horizon) {
        const dur = this.bar(name, st.bar, st.next, st.gain);
        st.next += dur;
        st.bar++;
      }
    }
  }

  /** 排一个小节，返回小节时长（秒） */
  private bar(name: MusicTrack, i: number, t: number, out: GainNode): number {
    const r = this.eng.rate;
    if (name === 'real' || name === 'title' || name === 'real_night') {
      const beat = 60 / REAL.bpm / r;
      const b = REAL.bars[i % REAL.bars.length];
      const night = name === 'real_night';
      this.pad(out, t, b.chord, beat * 4, night ? 650 : 1100, night ? 0.05 : 0.065);
      if (name !== 'title') for (const [bt, m, len] of night ? b.bass.slice(0, 1) : b.bass) this.bass(out, t + bt * beat, m, len * beat, 0.22);
      const melOn = night ? i % 8 === 0 || i % 8 === 4 : true;
      if (melOn) for (const [bt, m, len] of night ? b.mel.slice(0, 1) : b.mel) this.bell(t + bt * beat, m, len * beat, night ? 0.06 : 0.09);
      return beat * 4;
    }
    if (name === 'dark') {
      const len = 12 / r;
      this.drone(out, t, 28, len + 4, 0.22); // E1
      if (i % 2 === 0) this.drone(out, t + 1, 35, len, 0.07); // B1
      if (i % 3 === 1) this.drone(out, t + 4, 46, 7, 0.05, 'triangle'); // 三全音 Bb2 的长音
      if (i % 4 === 3) { this.glass(out, t + 2, 88, 6); this.glass(out, t + 2.5, 89, 6); } // 很远的玻璃声
      return len;
    }
    if (name === 'chase') {
      const e = 60 / CHASE_BPM / 2 / r;
      const pat = CHASE_BASS[i % 2];
      pat.forEach((m, k) => this.pulse(out, t + k * e, m, e * 0.9));
      for (let k = 0; k < 8; k++) {
        if (k % 4 === 0) this.kick(out, t + k * e);
        if (k % 4 === 2) this.snare(out, t + k * e);
        this.hat(out, t + k * e + e / 2);
      }
      if (i % 4 === 3) this.stab(out, t + e * 6, [64, 65, 71]);
      return e * 8;
    }
    return 4;
  }

  // ───────── 乐器 ─────────
  private env(g: GainNode, t: number, a: number, peak: number, d: number, rel: number): void {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + Math.max(a, d - rel));
    g.gain.linearRampToValueAtTime(0.0001, t + d);
  }

  private osc(type: OscillatorType, f: number, t: number, d: number, dest: AudioNode, detune = 0): OscillatorNode {
    const o = this.eng.ctx!.createOscillator();
    o.type = type; o.frequency.value = f * this.eng.rate; o.detune.value = detune;
    o.connect(dest); o.start(t); o.stop(t + d + 0.05);
    return o;
  }

  /** 慢起慢落的锯齿铺底，过低通 */
  private pad(out: AudioNode, t: number, notes: number[], d: number, cutoff: number, gain: number): void {
    const ctx = this.eng.ctx!;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7;
    lp.frequency.setValueAtTime(cutoff * 0.6, t); lp.frequency.linearRampToValueAtTime(cutoff, t + d * 0.5); lp.frequency.linearRampToValueAtTime(cutoff * 0.7, t + d + 1);
    const g = ctx.createGain(); this.env(g, t, 1.2, gain, d + 1.2, 1.4);
    lp.connect(g).connect(out);
    for (const m of notes) { this.osc('sawtooth', mtof(m), t, d + 1.2, lp, -7); this.osc('sawtooth', mtof(m), t, d + 1.2, lp, 7); }
  }

  private bass(out: AudioNode, t: number, m: number, d: number, gain: number): void {
    const ctx = this.eng.ctx!;
    const g = ctx.createGain(); this.env(g, t, 0.03, gain, d, Math.min(0.4, d * 0.4));
    g.connect(out);
    this.osc('sine', mtof(m), t, d, g);
    const g2 = ctx.createGain(); g2.gain.value = 0.25; g2.connect(g);
    this.osc('triangle', mtof(m + 12), t, d, g2);
  }

  /** 钟琴：正弦基音 + 非整数倍泛音，快衰减，带回声 */
  private bell(t: number, m: number, d: number, gain: number): void {
    const ctx = this.eng.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(1.2, d));
    g.connect(this.duckG!); g.connect(this.echoIn!);
    this.osc('sine', mtof(m), t, Math.max(1.2, d), g);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.3, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.4); g2.connect(g);
    this.osc('sine', mtof(m) * 2.76, t, 0.5, g2);
  }

  private drone(out: AudioNode, t: number, m: number, d: number, gain: number, type: OscillatorType = 'sawtooth'): void {
    const ctx = this.eng.ctx!;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180; lp.Q.value = 3;
    const g = ctx.createGain(); this.env(g, t, d * 0.3, gain, d, d * 0.35);
    lp.connect(g).connect(out);
    this.osc(type, mtof(m), t, d, lp, -4);
    this.osc(type, mtof(m), t, d, lp, 5);
    this.osc('sine', mtof(m), t, d, g);
  }

  private glass(out: AudioNode, t: number, m: number, d: number): void {
    const ctx = this.eng.ctx!;
    const g = ctx.createGain(); this.env(g, t, d * 0.5, 0.012, d, d * 0.45);
    g.connect(out);
    this.osc('sine', mtof(m), t, d, g);
  }

  private pulse(out: AudioNode, t: number, m: number, d: number): void {
    const ctx = this.eng.ctx!;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 6;
    lp.frequency.setValueAtTime(1400, t); lp.frequency.exponentialRampToValueAtTime(180, t + d);
    const g = ctx.createGain(); this.env(g, t, 0.005, 0.28, d, d * 0.3);
    lp.connect(g).connect(out);
    this.osc('sawtooth', mtof(m), t, d, lp);
    this.osc('square', mtof(m - 12), t, d, lp);
  }

  private kick(out: AudioNode, t: number): void {
    const ctx = this.eng.ctx!;
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.15);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.3);
  }

  private noiseHit(out: AudioNode, t: number, type: BiquadFilterType, f: number, d: number, gain: number): void {
    const ctx = this.eng.ctx!;
    const s = ctx.createBufferSource(); s.buffer = this.eng.noise;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    s.connect(fl).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + d + 0.02);
  }
  private snare(out: AudioNode, t: number): void { this.noiseHit(out, t, 'bandpass', 1800, 0.18, 0.35); }
  private hat(out: AudioNode, t: number): void { this.noiseHit(out, t, 'highpass', 7000, 0.04, 0.12); }

  private stab(out: AudioNode, t: number, notes: number[]): void {
    const ctx = this.eng.ctx!;
    const g = ctx.createGain(); this.env(g, t, 0.01, 0.06, 0.35, 0.25);
    g.connect(out);
    for (const m of notes) this.osc('sawtooth', mtof(m), t, 0.35, g, 6);
  }

  /** 追逐开始的强音：低频轰 + 不协和的音簇 */
  private stinger(t: number, out: AudioNode): void {
    const ctx = this.eng.ctx!;
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(30, t + 1.4);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.8, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    o.connect(g).connect(out); o.start(t); o.stop(t + 1.6);
    const cg = ctx.createGain(); this.env(cg, t, 0.02, 0.09, 1.3, 0.9); cg.connect(out);
    for (const m of [52, 53, 58, 59]) this.osc('sawtooth', mtof(m), t, 1.3, cg, 8);
    this.noiseHit(out, t, 'lowpass', 1200, 0.6, 0.4);
  }

  destroy(): void { if (this.timer) clearInterval(this.timer); this.timer = null; }
}
