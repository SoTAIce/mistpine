// 现实层 ↔ 暗面层的穿越过场（systems §1.1，时长 tuning gate.cross_time 不变）。
// 原创效果"底片曝光"：画面慢慢反相成一张底片（带片基的橙色底）、起颗粒和划痕，
// 中点整屏"曝光"盖成一种颜色（进暗面是暗红，回现实是白），在这一刻换层，然后新的一层从曝光色里显影出来。
// 用 WebGL 后处理（PostFXPipeline）挂在主相机上，只在过场期间挂；Canvas 渲染时退回原来的相机淡入淡出。
import Phaser from 'phaser';
import { filmCurve } from '../systems/layer_curve';

const FRAG = `
precision mediump float;
uniform sampler2D uMainSampler;
uniform vec2 uRes;
uniform float uTime;
uniform float uInvert;
uniform float uGrain;
uniform float uBurn;
uniform vec3 uBurnColor;
uniform float uSlip;
varying vec2 outTexCoord;

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec2 uv = outTexCoord;
  uv.y = clamp(uv.y + uSlip, 0.0, 1.0);            // 片门跳一下（几像素的竖直错位）
  vec4 c = texture2D(uMainSampler, uv);
  float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  vec3 neg = mix(vec3(1.0) - c.rgb, (1.0 - l) * vec3(1.0, 0.78, 0.55), 0.5); // 反相 + 片基橙色
  vec3 col = mix(c.rgb, neg, uInvert);
  col = mix(vec3(0.5), col, 1.0 + 0.35 * uInvert); // 反相时对比更硬
  vec2 px = floor(outTexCoord * uRes);              // 按原生像素出颗粒，保持像素风
  float t = floor(uTime * 24.0);
  col += (hash(px + t) - 0.5) * uGrain;
  float scratch = step(0.995, hash(vec2(px.x, floor(uTime * 12.0))));
  col = mix(col, vec3(0.95), scratch * uGrain);
  col = mix(col, uBurnColor, uBurn);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
}
`;

export class FilmNegativeFX extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  static readonly KEY = 'FilmNegativeFX';
  invert = 0;
  grain = 0;
  burn = 0;
  slip = 0;
  burnColor: [number, number, number] = [0, 0, 0];
  t = 0;

  constructor(game: Phaser.Game) {
    super({ game, name: FilmNegativeFX.KEY, fragShader: FRAG });
  }

  onPreRender(): void {
    this.set2f('uRes', this.renderer.width, this.renderer.height);
    this.set1f('uTime', this.t);
    this.set1f('uInvert', this.invert);
    this.set1f('uGrain', this.grain);
    this.set1f('uBurn', this.burn);
    this.set1f('uSlip', this.slip);
    this.set3f('uBurnColor', ...this.burnColor);
  }
}

/** 一次穿越过场。onMid 在整屏盖住时调用（换层），onEnd 在结束时调用。 */
export class LayerTransition {
  private elapsed = 0;
  private midDone = false;
  private fx: FilmNegativeFX | null = null;
  private done = false;

  static supported(scene: Phaser.Scene): boolean {
    return scene.game.renderer.type === Phaser.WEBGL;
  }

  static register(game: Phaser.Game): void {
    const r = game.renderer;
    if (r.type !== Phaser.WEBGL) return;
    const pm = (r as Phaser.Renderer.WebGL.WebGLRenderer).pipelines;
    if (!pm.getPostPipeline(FilmNegativeFX.KEY)) pm.addPostPipeline(FilmNegativeFX.KEY, FilmNegativeFX);
  }

  constructor(
    private scene: Phaser.Scene,
    toDark: boolean,
    private totalMs: number,
    private onMid: () => void,
    private onEnd: () => void,
  ) {
    const cam = scene.cameras.main;
    cam.setPostPipeline(FilmNegativeFX.KEY);
    const p = cam.getPostPipeline(FilmNegativeFX.KEY);
    this.fx = (Array.isArray(p) ? p[p.length - 1] : p) as FilmNegativeFX;
    this.fx.burnColor = toDark ? [0.08, 0, 0.01] : [1, 0.97, 0.9];
    this.apply(0);
  }

  get running(): boolean { return !this.done; }

  update(deltaMs: number): void {
    if (this.done) return;
    this.elapsed += deltaMs;
    const p = Math.min(1, this.elapsed / this.totalMs);
    if (!this.midDone && p >= 0.5) { this.midDone = true; this.onMid(); }
    if (this.done) return; // onMid 里可能被取消
    this.apply(p);
    if (p >= 1) { this.finish(); this.onEnd(); }
  }

  /** 取消（跳段时）：卸掉后处理，不调用回调 */
  cancel(): void { this.finish(); }

  private apply(p: number): void {
    if (!this.fx) return;
    Object.assign(this.fx, filmCurve(p));
    this.fx.t = this.elapsed / 1000;
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.scene.cameras.main.removePostPipeline(FilmNegativeFX.KEY);
    this.fx = null;
  }
}
