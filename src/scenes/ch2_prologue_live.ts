// 第二章序章的画面：横墙、电子门、铁丝网、排水口（借用外围两张整图和第三章的排水口图）、红色应急灯、池子里的以斯拉。
// 规则在 game/ch2/prologue.ts，剧情在 story/ch2_prologue.ts。
import Phaser from 'phaser';
import type { GameScene } from './GameScene';
import type { LightShape, RedGlow } from '../game/lighting';
import { bgKeys, px, TILE } from '../core/units';
import { alarmLevel, ALARM_LAMPS, DOOR_AT, PRO_DOOR, PRO_MAP, PRO_VARS } from '../game/ch2/prologue';

/** 背景图每格的像素 */
const SRC = 64;
/** 从背景上裁一块（格坐标）贴到别处；第三章东门以外没有这些东西的专门图 */
interface Patch { layer: 'real' | 'dark'; from: [number, number, number, number]; to: [number, number]; depth: number }
const WALL_Y = 13.85, WALL_H = 15 - WALL_Y;
/** 泵房右半面砖墙（没有树根的一段）：x33–36，屋檐到墙脚 */
const BRICK: [number, number] = [33, 4.18];
/** 现实层那道完好的铁丝网（和背景对齐，不挪位置）。人在它北边走，所以画在人后面 */
const FENCE = [9.8, 17.6, 21.1, 1.35] as const;
const DOOR_PATCH: Patch = { layer: 'dark', from: [31.88, 5.04, 1.06, 1.26], to: [21.97, 13.74], depth: 14.96 * TILE };

export function prologuePatches(): Patch[] {
  const out: Patch[] = [];
  const wall = (x0: number, x1: number) => { for (let x = x0; x < x1; x += 3) out.push({ layer: 'dark', from: [...BRICK, Math.min(3, x1 - x), WALL_H], to: [x, WALL_Y], depth: 14.95 * TILE }); };
  wall(1, 22); wall(23, 39);
  return out;
}

export class Ch2PrologueLive {
  private imgs: Phaser.GameObjects.Image[] = [];
  private door: Phaser.GameObjects.Image | null = null;
  private g: Phaser.GameObjects.Graphics | null = null;
  private built = false;
  /** 警报从哪一刻开始响（游戏累计时间，秒）；null = 还没响 */
  private alarmAt: number | null = null;
  constructor(private s: GameScene) {}

  private get on(): boolean { return this.s.world?.id === PRO_MAP && this.s.director.ch2.pro.on; }
  /** 游戏自己累计的秒数：切后台、掉帧时不会跳 */
  private get clock(): number { return this.s.now; }

  onMapLoad(): void {
    for (const i of this.imgs) i.destroy();
    this.imgs = []; this.door = null; this.g?.destroy(); this.g = null; this.built = false;
    this.alarmAt = this.s.state.getVar(PRO_VARS.pool) ? -Infinity : null;
  }
  /** 池下那场演完：灯从水塔那边一盏一盏亮过来 */
  startAlarm(): void { this.alarmAt = this.clock; }

  private build(): void {
    const s = this.s;
    const key = { real: bgKeys(PRO_MAP, 'real').find((k) => s.textures.exists(k)), dark: bgKeys(PRO_MAP, 'dark').find((k) => s.textures.exists(k)) };
    if (!key.real || !key.dark) return; // 背景还在加载
    const put = (p: Patch) => {
      const [x, y, w, h] = p.from, k = TILE / SRC;
      const img = s.add.image((p.to[0] - x) * TILE, (p.to[1] - y) * TILE, key[p.layer]!).setOrigin(0, 0).setScale(k).setCrop(x * SRC, y * SRC, w * SRC, h * SRC).setDepth(p.depth);
      this.imgs.push(img);
      return img;
    };
    prologuePatches().forEach(put);
    this.door = put(DOOR_PATCH);
    const [fx, fy, fw, fh] = FENCE;
    this.dark('pro_fence_dark', key.real, [fx * SRC, fy * SRC, fw * SRC, fh * SRC], [fx * SRC, fy * SRC], 17.5 * TILE, 18);
    if (s.textures.exists('prop_ch3_drain_open')) this.dark('pro_drain_dark', 'prop_ch3_drain_open', null, [792, 1142], 17.55 * TILE, 0);
    this.g = s.add.graphics();
    this.built = true;
  }

  /** 现实层的图调成暗面的青灰色再贴上去；fade = 上下边缘渐隐的像素，免得看出接缝 */
  private dark(key: string, src: string, rect: [number, number, number, number] | null, at: [number, number], depth: number, fade: number): void {
    const s = this.s;
    if (!s.textures.exists(key)) {
      const im = s.textures.get(src).getSourceImage() as HTMLImageElement;
      const [x, y, w, h] = (rect ?? [0, 0, im.width, im.height]).map(Math.round);
      const t = s.textures.createCanvas(key, w, h);
      if (!t) return;
      const c = t.getContext();
      c.drawImage(im, x, y, w, h, 0, 0, w, h);
      const d = c.getImageData(0, 0, w, h), a = d.data;
      for (let i = 0; i < a.length; i += 4) {
        const l = a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11, row = Math.floor(i / 4 / w);
        a[i] = l * 0.5; a[i + 1] = l * 0.72; a[i + 2] = l * 0.74;
        if (fade) a[i + 3] *= Math.min(1, Math.min(row, h - 1 - row) / fade);
      }
      c.putImageData(d, 0, 0);
      t.refresh();
    }
    const k = TILE / SRC;
    this.imgs.push(s.add.image(at[0] * k, at[1] * k, key).setOrigin(0, 0).setScale(k).setDepth(depth));
  }

  /** 每帧画一次；返回要加进光照的光（红灯、门上的小灯） */
  render(): { lights: LightShape[]; red: RedGlow[] } {
    const lights: LightShape[] = [], red: RedGlow[] = [];
    if (!this.on) { if (this.built) this.onMapLoad(); return { lights, red }; }
    if (!this.built) this.build();
    const g = this.g, now = this.clock;
    if (!g) return { lights, red };
    g.clear();
    const open = !!this.s.world!.obj(PRO_DOOR)?.s.open;
    // 门开着：人从门洞里走过去要画在门的上面
    this.door?.setDepth(open ? 13.9 * TILE : 14.96 * TILE);
    g.setDepth(open ? 13.95 * TILE : 14.97 * TILE);
    if (open) g.fillStyle(0x010304, 0.94).fillRect(DOOR_AT.x - px(6), 13.88 * TILE, px(12), 1.1 * TILE);
    else {
      const beat = (now * 1.2) % 1 < 0.5 ? 1 : 0.35;
      g.fillStyle(0xff3a30, beat).fillRect(DOOR_AT.x + px(9), DOOR_AT.y - px(4), px(2), px(3));
      lights.push({ kind: 'circle', x: DOOR_AT.x, y: DOOR_AT.y - px(2), r: px(18), strength: 0.4 + 0.3 * beat });
      if (beat === 1) red.push({ x: DOOR_AT.x + px(10), y: DOOR_AT.y - px(3), r: px(9) });
    }
    // 排水口漏进来一点外面的天光，远远看得出那里有个口子
    lights.push({ kind: 'circle', x: 13.5 * TILE, y: 18.5 * TILE, r: px(26), strength: 0.7 });
    const since = this.alarmAt === null ? null : now - this.alarmAt;
    ALARM_LAMPS.forEach((p, i) => {
      const v = alarmLevel(i, now, since);
      // 矮灯柱 + 罩子里的红灯泡
      g.fillStyle(0x05080a, 1).fillRect(p.x - px(1.5), p.y - px(1), px(3), px(8)).fillRect(p.x - px(3), p.y + px(6), px(6), px(1.5));
      g.fillStyle(0x4a1c1a, 1).fillCircle(p.x, p.y - px(3), px(3));
      if (v > 0) g.fillStyle(0xff4a3a, v).fillCircle(p.x, p.y - px(3), px(3)).fillStyle(0xffc0a8, 0.8 * v).fillCircle(p.x - px(0.8), p.y - px(3.8), px(1));
      g.lineStyle(px(0.6), 0x05080a, 1).lineBetween(p.x, p.y - px(6.5), p.x, p.y).strokeCircle(p.x, p.y - px(3), px(3.4));
      if (v <= 0) return;
      lights.push({ kind: 'circle', x: p.x, y: p.y, r: px(40), strength: 0.25 + 0.5 * v });
      for (const r of [40, 30, 20, 11]) red.push({ x: p.x, y: p.y - px(3), r: px(r), k: 0.42 * v });
    });
    return { lights, red };
  }
}
