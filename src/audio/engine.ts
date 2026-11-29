// Web Audio 引擎：AudioContext 管理（第一次按键/点击后解锁）、分轨总线、暗面总线、设置、调试计数。
// 所有声音都在代码里合成（GDD §11 #45），没有外部音频文件。

import { dbToGain } from './mix';

export type Bus = 'music' | 'ambience' | 'sfx' | 'ui' | 'voice';
export const BUSES: readonly Bus[] = ['music', 'ambience', 'sfx', 'ui', 'voice'];

export interface AudioSettings {
  master: number;
  music: number;
  ambience: number;
  sfx: number;
  ui: number;
  voice: number;
  muted: boolean;
}

export const DEFAULT_SETTINGS: AudioSettings = { master: 0.8, music: 0.6, ambience: 0.8, sfx: 1, ui: 0.7, voice: 0.9, muted: false };
const STORE_KEY = 'mistpine_audio_settings';

/** 合成函数拿到的上下文：在 t 时刻往 out 里发声，音高乘 rate */
export interface Voice {
  ctx: AudioContext;
  out: AudioNode;
  t: number;
  rate: number;
  noise: AudioBuffer;
}

export interface PlayOpts {
  bus?: Bus;
  /** 线性增益（已含距离衰减） */
  gain?: number;
  pan?: number;
  /** 是否经过暗面总线（不填 = 跟随当前听者所在层） */
  dark?: boolean;
  /** 额外的音高倍率 */
  rate?: number;
  /** 传给合成函数的参数 */
  arg?: number;
  /** 优先级：tier 1 的小声音在发声数满时直接丢掉 */
  low?: boolean;
}

export type SynthFn = (v: Voice, arg: number) => number; // 返回时长（秒）

export interface LogEntry { t: number; id: string; gain: number; dark: boolean; played: boolean }

/** 暗面整体音高略降（约 −1 个半音，audio.md §5） */
export const DARK_RATE = Math.pow(2, -1 / 12);
const MAX_VOICES = 24;

export class AudioEngine {
  ctx: AudioContext | null = null;
  settings: AudioSettings = { ...DEFAULT_SETTINGS };
  /** 当前听者在暗面（新声音默认走暗面总线） */
  dark = false;
  /** 全局播放速度（被抓时 1.5 s 内降到 0.5×） */
  rate = 1;
  readonly counters: Record<string, number> = {};
  readonly log: LogEntry[] = [];
  private master!: GainNode;
  private masterFilter!: BiquadFilterNode;
  private buses = {} as Record<Bus, GainNode>;
  private darkIn!: GainNode;
  private noiseBuf!: AudioBuffer;
  private bank: Record<string, SynthFn> = {};
  private voices = 0;
  private unlockListeners: (() => void)[] = [];
  private onReady: (() => void)[] = [];

  constructor() {
    this.loadSettings();
  }

  register(bank: Record<string, SynthFn>): void { Object.assign(this.bank, bank); }
  has(id: string): boolean { return id in this.bank; }
  get ready(): boolean { return !!this.ctx && this.ctx.state === 'running'; }
  get noise(): AudioBuffer { return this.noiseBuf; }
  whenReady(fn: () => void): void { if (this.ctx) fn(); else this.onReady.push(fn); }

  /** 挂上"第一次按键/点击后解锁"的监听。浏览器要求用户手势后才能出声。 */
  installUnlock(target: Window = window): void {
    const go = () => this.unlock();
    for (const ev of ['keydown', 'pointerdown', 'touchstart']) {
      target.addEventListener(ev, go, { capture: true });
      this.unlockListeners.push(() => target.removeEventListener(ev, go, { capture: true }));
    }
  }

  unlock(): void {
    if (!this.ctx) this.create();
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
  }

  private create(): void {
    const AC = (globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
      ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { console.warn('[audio] 无法创建 AudioContext', e); return; }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.masterFilter = ctx.createBiquadFilter();
    this.masterFilter.type = 'lowpass';
    this.masterFilter.frequency.value = 20000;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.2;
    this.master.connect(this.masterFilter).connect(comp).connect(ctx.destination);
    for (const b of BUSES) { this.buses[b] = ctx.createGain(); this.buses[b].connect(this.master); }
    // 白噪声缓冲（2 s，所有噪声类声音共用）
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // 暗面总线：低通 2.5 kHz + 约 1.2 s 混响尾音（audio.md §5）
    this.darkIn = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 2500; lp.Q.value = 0.5;
    const dry = ctx.createGain(); dry.gain.value = 0.75;
    const wet = ctx.createGain(); wet.gain.value = 0.55;
    const verb = ctx.createConvolver();
    verb.buffer = this.impulse(1.2, 2.8);
    this.darkIn.connect(lp);
    lp.connect(dry).connect(this.buses.sfx);
    lp.connect(verb).connect(wet).connect(this.buses.sfx);
    this.applySettings();
    this.onReady.splice(0).forEach((f) => f());
  }

  /** 混响冲激响应：衰减的立体声噪声 */
  impulse(sec: number, decay: number): AudioBuffer {
    const ctx = this.ctx!;
    const n = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const ch = b.getChannelData(c);
      for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
    }
    return b;
  }

  bus(b: Bus): GainNode { return this.buses[b]; }

  // ───────── 设置 ─────────
  loadSettings(): void {
    try {
      const raw = globalThis.localStorage?.getItem(STORE_KEY);
      if (raw) this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch { /* 隐私模式等：用默认 */ }
  }

  saveSettings(): void {
    try { globalThis.localStorage?.setItem(STORE_KEY, JSON.stringify(this.settings)); } catch { /* 忽略 */ }
  }

  set(patch: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...patch };
    for (const k of ['master', ...BUSES] as const) this.settings[k] = Math.max(0, Math.min(1, Number(this.settings[k]) || 0));
    this.saveSettings();
    this.applySettings();
  }

  private applySettings(): void {
    if (!this.ctx) return;
    const s = this.settings, t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.muted ? 0 : s.master, t, 0.03);
    for (const b of BUSES) this.buses[b].gain.setTargetAtTime(s[b], t, 0.03);
  }

  // ───────── 播放 ─────────
  private record(id: string, gain: number, dark: boolean, played: boolean): void {
    this.counters[id] = (this.counters[id] ?? 0) + 1;
    this.log.push({ t: Math.round(performance.now()), id, gain: Math.round(gain * 1000) / 1000, dark, played });
    if (this.log.length > 400) this.log.splice(0, this.log.length - 400);
  }

  /** 播一个一次性音效。没有解锁时只记账、不出声。 */
  play(id: string, o: PlayOpts = {}): boolean {
    const fn = this.bank[id];
    const gain = o.gain ?? 1;
    const bus = o.bus ?? 'sfx';
    const dark = bus === 'sfx' ? o.dark ?? this.dark : false;
    if (!fn) { console.warn(`[audio] 没有音效 ${id}`); return false; }
    if (gain <= 0.0005) return false;
    const ok = !!this.ctx && !(o.low && this.voices >= MAX_VOICES);
    this.record(id, gain, dark, ok);
    if (!ok || !this.ctx) return false;
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = gain;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, o.pan ?? 0));
    g.connect(p).connect(dark ? this.darkIn : this.buses[bus]);
    const rate = (o.rate ?? 1) * this.rate * (dark ? DARK_RATE : 1);
    let dur = 1;
    try { dur = fn({ ctx, out: g, t: ctx.currentTime + 0.005, rate, noise: this.noiseBuf }, o.arg ?? 0); } catch (e) { console.warn(`[audio] ${id} 合成失败`, e); }
    this.voices++;
    setTimeout(() => { this.voices--; try { p.disconnect(); g.disconnect(); } catch { /* 已断开 */ } }, (dur + 0.3) * 1000);
    return true;
  }

  /** 输出节点：循环声（低鸣、聚光、环境声）自己管生命周期，这里只给一个接到总线上的入口 */
  input(bus: Bus, dark = false): AudioNode | null {
    if (!this.ctx) return null;
    return bus === 'sfx' && dark ? this.darkIn : this.buses[bus];
  }

  /** 记一次循环声的开始（调试计数用） */
  mark(id: string, gain = 1): void { this.record(id, gain, this.dark, !!this.ctx); }

  /** 被抓（audio.md §5）：1.5 s 过曝，白噪声涨满，所有声音降到 0.5× 速度，然后淡回 */
  caughtFx(sec: number): void {
    this.play('caught', { bus: 'sfx', dark: false, arg: sec });
    const start = performance.now();
    const tick = () => {
      const k = Math.min(1, (performance.now() - start) / (sec * 1000));
      this.rate = 1 - 0.5 * k;
      if (k < 1) requestAnimationFrame(tick);
    };
    tick();
    if (this.ctx) {
      const t = this.ctx.currentTime, f = this.masterFilter.frequency;
      f.cancelScheduledValues(t);
      f.setValueAtTime(20000, t);
      f.exponentialRampToValueAtTime(900, t + sec);
      f.setValueAtTime(900, t + sec + 0.05);
      f.exponentialRampToValueAtTime(20000, t + sec + 1.2);
      for (const b of ['music', 'ambience'] as const) {
        const gn = this.buses[b].gain, v = this.settings[b];
        gn.cancelScheduledValues(t);
        gn.setValueAtTime(v, t);
        gn.linearRampToValueAtTime(v * 0.3, t + sec);
        gn.linearRampToValueAtTime(v, t + sec + 1.2);
      }
    }
    setTimeout(() => { this.rate = 1; }, sec * 1000 + 50);
  }

  /** 统一的增益工具 */
  db(db: number): number { return dbToGain(db); }

  destroy(): void {
    this.unlockListeners.splice(0).forEach((f) => f());
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }
}

let shared: AudioEngine | null = null;
/** 全局唯一的引擎（场景重建时复用同一个 AudioContext） */
export function getEngine(): AudioEngine {
  if (!shared) shared = new AudioEngine();
  return shared;
}
