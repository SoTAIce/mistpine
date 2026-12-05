// D3 收音机调频（GDD #64 第二批，interactions_design §3 D3）：←→ 转旋钮（按住加速，触屏拖刻度条），
// 频率 88.0–108.0，信号条；停在台上 0.6 s 开始播这个台的内容（文字一行行出在面板里，进对话记录），其余频率只有静电。
// 静电声用 WebAudio 白噪音，越靠近台越小。
import type { InputMap } from '../core/input';
import type { Modal, ModalStack } from './modals';
import { h } from './dom';
import { FREQ_MAX, FREQ_MIN, FREQ_STEP, TUNE_SETTLE_S, clampFreq, tune, type RadioDevice, type Station } from '../game/extras2';

export interface RadioHost {
  device: RadioDevice;
  /** 起始频率（上次停的位置） */
  freq: number;
  /** 命中一个台：返回要显示的行（场景负责轮换、暗面、探索日志、对话记录） */
  onStation(s: Station): { lines: string[]; overlay?: string } | null;
  staticHint(i: number): string;
  /** 关掉时记住频率 */
  onClose(freq: number): void;
}

let actx: AudioContext | null = null;
function noiseNode(): { gain: GainNode; stop: () => void } | null {
  try {
    actx ??= new AudioContext();
    const len = actx.sampleRate * 2, buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = actx.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.6;
    const gain = actx.createGain(); gain.gain.value = 0;
    src.connect(bp); bp.connect(gain); gain.connect(actx.destination); src.start();
    return { gain, stop: () => { try { src.stop(); gain.disconnect(); } catch { /* */ } } };
  } catch { return null; }
}

export class RadioModal implements Modal {
  el: HTMLElement;
  freq: number;
  private dispFreq: HTMLElement;
  private dispName: HTMLElement;
  private needle: HTMLElement;
  private bar: HTMLElement;
  private text: HTMLElement;
  private settle = 0;
  private playing: Station | null = null;
  private staticI = 0;
  private holdT = 0;
  private noise = noiseNode();
  private t = 0;

  constructor(private stack: ModalStack, private host: RadioHost) {
    this.freq = clampFreq(host.freq);
    this.dispFreq = h('div', { class: 'rd-freq' });
    this.dispName = h('div', { class: 'rd-name' });
    this.needle = h('div', { class: 'rd-needle' });
    const scale = h('div', { class: 'rd-scale' }, this.needle, ...[88, 92, 96, 100, 104, 108].map((f) => { const m = h('span', { class: 'rd-mark' }, String(f)); m.style.left = `${((f - FREQ_MIN) / (FREQ_MAX - FREQ_MIN)) * 100}%`; return m; }));
    this.bar = h('div', { class: 'rd-bar-in' });
    this.text = h('div', { class: 'rd-text' });
    // 触屏 / 鼠标：在刻度条上点或拖
    const drag = (e: PointerEvent) => { const r = scale.getBoundingClientRect(); this.setFreq(FREQ_MIN + ((e.clientX - r.left) / r.width) * (FREQ_MAX - FREQ_MIN)); };
    scale.addEventListener('pointerdown', (e) => { e.stopPropagation(); scale.setPointerCapture(e.pointerId); drag(e); });
    scale.addEventListener('pointermove', (e) => { if (scale.hasPointerCapture(e.pointerId)) drag(e); });
    const btn = (label: string, d: number) => { const b = h('div', { class: 'dial-btn' }, label); b.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.setFreq(this.freq + d); }); return b; };
    const close = h('div', { class: 'dial-btn' }, '关掉'); close.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.stack.close(this); });
    this.el = h('div', { class: 'closeup radio' }, h('div', { class: 'rd-panel' },
      h('div', { class: 'rd-title' }, host.device.name),
      h('div', { class: 'rd-top' }, this.dispFreq, this.dispName, h('div', { class: 'rd-bar' }, this.bar)),
      scale, this.text,
      h('div', { class: 'dial-row' }, btn('◀', -FREQ_STEP), btn('▶', FREQ_STEP), close),
      h('div', { class: 'cu-foot' }, '←→ 调台（按住快转）　Esc 关掉')));
    this.render();
  }

  setFreq(f: number): void {
    const n = clampFreq(f);
    if (n === this.freq) return;
    this.freq = n; this.settle = 0;
    if (!this.playing) this.text.textContent = '';
    if (this.playing && tune(this.host.device.stations, n).station !== this.playing) { this.playing = null; this.text.textContent = ''; }
    this.render();
  }

  private render(): void {
    const { station, signal } = tune(this.host.device.stations, this.freq);
    this.dispFreq.textContent = `${this.freq.toFixed(1)} MHz`;
    this.dispName.textContent = station && signal > 0.5 ? station.name : '';
    this.needle.style.left = `${((this.freq - FREQ_MIN) / (FREQ_MAX - FREQ_MIN)) * 100}%`;
    this.bar.style.width = `${Math.round(signal * 100)}%`;
    if (this.noise && actx) this.noise.gain.gain.setTargetAtTime(0.05 * (1 - signal * 0.85), actx.currentTime, 0.05);
  }

  onClose(): void { this.noise?.stop(); this.host.onClose(this.freq); }

  update(inp: InputMap, dt: number): void {
    this.t += dt;
    const l = inp.isDown('move_left'), r = inp.isDown('move_right');
    if (l || r) {
      const d = r ? 1 : -1;
      if (inp.justDown('move_left') || inp.justDown('move_right')) { this.holdT = 0; this.setFreq(this.freq + d * FREQ_STEP); }
      else { this.holdT += dt; if (this.holdT > 0.35) this.setFreq(this.freq + d * FREQ_STEP * (this.holdT > 1.2 ? 3 : 1)); }
    }
    if (this.t > 0.2 && (inp.justDown('cancel') || inp.justDown('pause'))) { this.stack.close(this); return; }
    this.settle += dt;
    const { station } = tune(this.host.device.stations, this.freq);
    if (station && station !== this.playing && this.settle >= TUNE_SETTLE_S) {
      this.playing = station;
      const res = this.host.onStation(station);
      this.text.textContent = '';
      if (res) for (const line of [...res.lines, ...(res.overlay ? [res.overlay] : [])]) this.text.append(h('div', {}, line));
    } else if (!station && this.settle >= TUNE_SETTLE_S && !this.text.textContent) {
      this.text.textContent = this.host.staticHint(this.staticI++);
    }
  }
}
