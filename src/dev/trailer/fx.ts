// 预告片特效：主相机后处理（颗粒、暗角、负片、整屏闪 / 遮罩），屏幕空间叠加层（粒子、雾、雨、取景框）。
// 全部按帧推进，随机数走带种子的 RNG，同一时间轴每次输出一致。
import Phaser from 'phaser';
import { seededRng, type Rng } from '../../core/rng';
import { TILE } from '../../core/units';

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec2 uRes;
uniform float uFrame;
uniform float uInvert;
uniform float uGrain;
uniform float uVignette;
uniform float uBurn;
uniform vec3 uBurnColor;
uniform float uSlip;
varying vec2 outTexCoord;

// 不用 sin 哈希（大坐标时精度不够，会出竖条纹）
float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }

void main() {
  vec2 uv = outTexCoord;
  uv.y = clamp(uv.y + uSlip, 0.0, 1.0);
  vec4 c = texture2D(uMainSampler, uv);
  float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  vec3 neg = mix(vec3(1.0) - c.rgb, (1.0 - l) * vec3(1.0, 0.78, 0.55), 0.5);
  vec3 col = mix(c.rgb, neg, uInvert);
  col = mix(vec3(0.5), col, 1.0 + 0.35 * uInvert);
  vec2 px = floor(outTexCoord * uRes / 2.0);
  col += (hash(px + vec2(uFrame * 17.0, uFrame * 31.0)) - 0.5) * uGrain;
  vec2 d = outTexCoord - 0.5;
  float vig = smoothstep(0.35, 0.85, length(d * vec2(uRes.x / max(uRes.x, uRes.y), uRes.y / max(uRes.x, uRes.y)) * 1.25));
  col *= 1.0 - vig * uVignette;
  col = mix(col, uBurnColor, uBurn);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
}
`;

export class TrailerFX extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  static readonly KEY = 'TrailerFX';
  invert = 0;
  grain = 0.06;
  vignette = 0.35;
  burn = 0;
  burnColor: [number, number, number] = [1, 1, 1];
  slip = 0;
  frame = 0;

  constructor(game: Phaser.Game) { super({ game, name: TrailerFX.KEY, fragShader: FRAG }); }

  onPreRender(): void {
    this.set2f('uRes', this.renderer.width, this.renderer.height);
    this.set1f('uFrame', this.frame % 997);
    this.set1f('uInvert', this.invert);
    this.set1f('uGrain', this.grain);
    this.set1f('uVignette', this.vignette);
    this.set1f('uBurn', this.burn);
    this.set3f('uBurnColor', ...this.burnColor);
    this.set1f('uSlip', this.slip);
  }

  static attach(scene: Phaser.Scene): TrailerFX | null {
    const r = scene.game.renderer;
    if (r.type !== Phaser.WEBGL) return null;
    const pm = (r as Phaser.Renderer.WebGL.WebGLRenderer).pipelines;
    if (!pm.getPostPipeline(TrailerFX.KEY)) pm.addPostPipeline(TrailerFX.KEY, TrailerFX);
    const cam = scene.cameras.main;
    cam.setPostPipeline(TrailerFX.KEY);
    const p = cam.getPostPipeline(TrailerFX.KEY);
    return (Array.isArray(p) ? p[p.length - 1] : p) as TrailerFX;
  }
}

export function parseColor(c: string | undefined, def: [number, number, number]): [number, number, number] {
  if (!c) return def;
  if (c === 'white') return [1, 1, 1];
  if (c === 'black') return [0, 0, 0];
  if (c === 'red') return [0.55, 0.02, 0.03];
  const n = parseInt(c.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// ─────────────── 屏幕空间叠加层 ───────────────

type P = { x: number; y: number; vx: number; vy: number; life: number; age: number; size: number; rot: number; vr: number; col: number; a: number };
type Kind = 'leaves' | 'ash' | 'dust' | 'embers' | 'rain';

const LEAF_COLS = [0xb5651d, 0xd08a2c, 0x8a4b1a, 0xc9a24a, 0x9c3b1b];

/**
 * 叠加层容器：每帧摆到"scrollFactor 0 时铺满画布"的位置，容器内坐标 = 画布像素（和镜头倍数无关）。
 * 粒子在世界坐标里模拟（跟镜头视差），画的时候换算成画布像素；出了视野就绕到另一边。
 */
export class Overlay {
  readonly root: Phaser.GameObjects.Container;
  /** 雾单独一个容器：深度可调（默认 15000 盖在最上面；调到演员后面，剪影才能衬在雾里） */
  private fogRoot: Phaser.GameObjects.Container;
  private g: Phaser.GameObjects.Graphics;
  private fogA: Phaser.GameObjects.TileSprite;
  private fogB: Phaser.GameObjects.TileSprite;
  private vf: Phaser.GameObjects.Graphics;
  private ps: { kind: Kind; p: P }[] = [];
  private acc: Record<Kind, number> = { leaves: 0, ash: 0, dust: 0, embers: 0, rain: 0 };
  rates: Record<Kind, number> = { leaves: 0, ash: 0, dust: 0, embers: 0, rain: 0 };
  fog = { density: 0, target: 0, from: 0, t: 0, dur: 0, speed: 0.4, x: 0, color: 0xc8ccd8 };
  viewfinder: { on: boolean; t: number } = { on: false, t: 0 };
  private rng: Rng;

  constructor(scene: Phaser.Scene, seed: number) {
    this.rng = seededRng(seed);
    makeFogTexture(scene, 'trailer_fog', seededRng(seed + 7));
    this.fogA = scene.add.tileSprite(0, 0, 16, 16, 'trailer_fog').setOrigin(0, 0).setAlpha(0).setBlendMode(Phaser.BlendModes.SCREEN);
    this.fogB = scene.add.tileSprite(0, 0, 16, 16, 'trailer_fog').setOrigin(0, 0).setAlpha(0).setBlendMode(Phaser.BlendModes.SCREEN);
    this.g = scene.add.graphics();
    this.vf = scene.add.graphics();
    this.fogRoot = scene.add.container(0, 0, [this.fogA, this.fogB]).setScrollFactor(0).setDepth(15000);
    this.root = scene.add.container(0, 0, [this.g, this.vf]).setScrollFactor(0).setDepth(15000);
  }

  /** 清掉粒子和雾（切镜头） */
  reset(): void {
    this.ps = [];
    (Object.keys(this.rates) as Kind[]).forEach((k) => { this.rates[k] = 0; this.acc[k] = 0; });
    Object.assign(this.fog, { density: 0, target: 0, from: 0, t: 0, dur: 0 });
    this.fogRoot.setDepth(15000);
    this.viewfinder = { on: false, t: 0 };
  }

  setFog(density: number, dur: number, speed?: number, color?: number, depth?: number): void {
    this.fogRoot.setDepth(depth ?? 15000);
    const f = this.fog;
    f.from = f.density; f.target = density; f.t = 0; f.dur = dur;
    if (speed !== undefined) f.speed = speed;
    if (color !== undefined) f.color = color;
    if (dur <= 0) f.density = density;
  }

  /** 预热：切镜头后让粒子先铺满画面（不然开头是空的） */
  prewarm(kind: Kind, cam: Phaser.Cameras.Scene2D.Camera): void {
    const v = cam.worldView;
    const n = Math.round(this.rates[kind] * (kind === 'rain' ? 0.6 : 3));
    for (let i = 0; i < n; i++) this.spawn(kind, v, true);
  }

  update(dt: number, cam: Phaser.Cameras.Scene2D.Camera): void {
    const Z = cam.zoom, W = cam.width, H = cam.height;
    this.root.setPosition((W / 2) * (1 - 1 / Z), (H / 2) * (1 - 1 / Z)).setScale(1 / Z);
    this.fogRoot.setPosition(this.root.x, this.root.y).setScale(1 / Z);
    const v = cam.worldView;
    // 生成
    for (const k of Object.keys(this.rates) as Kind[]) {
      this.acc[k] += this.rates[k] * dt;
      while (this.acc[k] >= 1) { this.acc[k] -= 1; this.spawn(k, v, false); }
    }
    // 模拟
    const m = 24;
    this.ps = this.ps.filter(({ kind, p }) => {
      p.age += dt;
      if (kind === 'leaves') { p.vx += Math.sin(p.age * 2.1 + p.rot) * 6 * dt; }
      if (kind === 'ash' || kind === 'dust') { p.vx += Math.sin(p.age * 1.3 + p.size * 7) * 1.5 * dt; p.vy += Math.cos(p.age * 0.9 + p.size) * 1.0 * dt; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.x < v.x - m) p.x += v.width + 2 * m; else if (p.x > v.right + m) p.x -= v.width + 2 * m;
      if (kind !== 'rain' && kind !== 'leaves') { if (p.y < v.y - m) p.y += v.height + 2 * m; else if (p.y > v.bottom + m) p.y -= v.height + 2 * m; }
      return p.age < p.life && !(kind === 'rain' && p.y > v.bottom + m) && !(kind === 'leaves' && p.y > v.bottom + m);
    });
    // 画
    const g = this.g;
    g.clear();
    for (const { kind, p } of this.ps) {
      const sx = (p.x - v.x) * Z, sy = (p.y - v.y) * Z;
      const fade = Math.min(1, p.age / 0.6, (p.life - p.age) / 0.8);
      const a = p.a * Math.max(0, fade);
      if (kind === 'rain') {
        g.lineStyle(Math.max(1, Z * 0.18), p.col, a).lineBetween(sx, sy, sx - p.vx * 0.03 * Z, sy - p.vy * 0.03 * Z);
      } else if (kind === 'leaves') {
        const s = p.size * Z, c = Math.cos(p.rot), sn = Math.sin(p.rot);
        const w = s, h = s * 0.5 * Math.abs(Math.cos(p.rot * 1.7));
        g.fillStyle(p.col, a).fillTriangle(sx - c * w, sy - sn * w, sx + c * w, sy + sn * w, sx - sn * h, sy + c * h);
      } else {
        g.fillStyle(p.col, a).fillCircle(sx, sy, Math.max(1, p.size * Z));
      }
    }
    // 雾
    const f = this.fog;
    if (f.dur > 0 && f.t < f.dur) { f.t = Math.min(f.dur, f.t + dt); f.density = f.from + (f.target - f.from) * (f.t / f.dur); }
    f.x += f.speed * TILE * dt;
    for (const [i, ts] of [this.fogA, this.fogB].entries()) {
      const par = i === 0 ? 0.6 : 1.1;
      ts.setSize(W, H).setDisplaySize(W, H);
      ts.tileScaleX = ts.tileScaleY = (i === 0 ? 3 : 2) * (Z / 6);
      ts.tilePositionX = ((v.x + f.x * par) * Z) / ts.tileScaleX;
      ts.tilePositionY = ((v.y * par) * Z) / ts.tileScaleY + i * 97;
      ts.setTint(f.color).setAlpha(f.density * (i === 0 ? 0.55 : 0.4)).setVisible(f.density > 0.001);
    }
    // 取景框
    this.drawViewfinder(dt, W, H);
  }

  private drawViewfinder(dt: number, W: number, H: number): void {
    const vf = this.vf, s = this.viewfinder;
    vf.clear();
    if (!s.on) return;
    s.t += dt;
    const k = Math.min(1, s.t / 0.25);
    const ease = 1 - (1 - k) ** 3;
    const grow = 1.25 - 0.25 * ease; // 取景框从大往里收一下
    const bw0 = Math.min(W * 0.34, H * 0.5);
    const bw = bw0 * grow, bh = Math.min(H * 0.32, bw0 * 0.66) * grow;
    const cx = W / 2, cy = H / 2, c = Math.min(W, H) * 0.06, lw = Math.max(3, Math.min(W, H) * 0.005);
    vf.lineStyle(lw, 0xffffff, 0.9 * ease);
    for (const [x, y, dx, dy] of [[cx - bw, cy - bh, 1, 1], [cx + bw, cy - bh, -1, 1], [cx - bw, cy + bh, 1, -1], [cx + bw, cy + bh, -1, -1]]) {
      vf.lineBetween(x, y, x + dx * c, y); vf.lineBetween(x, y, x, y + dy * c);
    }
    vf.lineBetween(cx - c * 0.35, cy, cx + c * 0.35, cy); vf.lineBetween(cx, cy - c * 0.35, cx, cy + c * 0.35);
    vf.fillStyle(0x000000, 0.3 * ease).fillRect(0, 0, W, cy - bh).fillRect(0, cy + bh, W, H - cy - bh).fillRect(0, cy - bh, cx - bw, bh * 2).fillRect(cx + bw, cy - bh, W - cx - bw, bh * 2);
  }

  private spawn(kind: Kind, v: Phaser.Geom.Rectangle, anywhere: boolean): void {
    const r = this.rng;
    const x = v.x + r() * v.width, yAny = v.y + r() * v.height;
    let p: P;
    switch (kind) {
      case 'leaves': p = { x: anywhere ? x : v.x - 10 + r() * (v.width + 20), y: anywhere ? yAny : v.y - 8, vx: 6 + r() * 10, vy: 9 + r() * 7, life: 12, age: anywhere ? 0.6 : 0, size: 1.2 + r() * 0.9, rot: r() * 6.28, vr: (r() - 0.5) * 5, col: LEAF_COLS[Math.floor(r() * LEAF_COLS.length)], a: 0.95 }; break;
      case 'ash': p = { x, y: yAny, vx: (r() - 0.5) * 3, vy: -1 - r() * 3, life: 6 + r() * 6, age: 0, size: 0.12 + r() * 0.28, rot: 0, vr: 0, col: r() < 0.7 ? 0xb9bcc6 : 0xe6e2da, a: 0.55 + r() * 0.3 }; break;
      case 'dust': p = { x, y: yAny, vx: (r() - 0.5) * 2, vy: (r() - 0.5) * 2, life: 5 + r() * 5, age: 0, size: 0.2 + r() * 0.3, rot: 0, vr: 0, col: 0xfff2d0, a: 0.35 + r() * 0.3 }; break;
      case 'embers': p = { x, y: yAny, vx: (r() - 0.5) * 4, vy: -4 - r() * 6, life: 3 + r() * 3, age: 0, size: 0.3 + r() * 0.3, rot: 0, vr: 0, col: r() < 0.5 ? 0xff7a30 : 0xffb050, a: 0.8 }; break;
      case 'rain': p = { x: v.x - 20 + r() * (v.width + 40), y: anywhere ? yAny : v.y - 10 - r() * 20, vx: -25, vy: 260 + r() * 60, life: 3, age: 0.7, size: 1, rot: 0, vr: 0, col: 0xbfd4ff, a: 0.35 + r() * 0.3 }; break;
    }
    this.ps.push({ kind, p });
  }
}

/** 雾的贴图：带种子的值噪声，几层叠加，边缘可平铺 */
function makeFogTexture(scene: Phaser.Scene, key: string, rng: Rng): void {
  if (scene.textures.exists(key)) return;
  const N = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(N, N);
  const grids = [4, 8, 16, 32].map((n) => ({ n, v: Array.from({ length: n * n }, () => rng()) }));
  const sm = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let val = 0, amp = 0.55, tot = 0;
    for (const { n, v } of grids) {
      const fx = (x / N) * n, fy = (y / N) * n;
      const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0);
      const g = (i: number, j: number) => v[((j % n + n) % n) * n + ((i % n + n) % n)];
      const a = g(x0, y0) + (g(x0 + 1, y0) - g(x0, y0)) * tx, b = g(x0, y0 + 1) + (g(x0 + 1, y0 + 1) - g(x0, y0 + 1)) * tx;
      val += (a + (b - a) * ty) * amp; tot += amp; amp *= 0.5;
    }
    val = Math.max(0, Math.min(1, (val / tot - 0.35) * 1.8));
    const i = (y * N + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = Math.round(val * 255);
  }
  ctx.putImageData(img, 0, 0);
  scene.textures.addCanvas(key, cv);
}
