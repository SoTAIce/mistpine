// 第二章序章的画面：横墙、电子门、红色应急灯（专门的图），铁丝网、排水口（借用外围现实层整图和第三章的排水口图）。
// 规则在 game/ch2/prologue.ts，剧情在 story/ch2_prologue.ts。
import type Phaser from 'phaser';
import type { GameScene } from './GameScene';
import type { LightShape, RedGlow } from '../game/lighting';
import { bgKeys, px, texScale, TILE } from '../core/units';
import { alarmLevel, ALARM_LAMPS, DOOR_AT, PRO_DOOR, PRO_MAP, PRO_VARS } from '../game/ch2/prologue';

/** 背景图每格的像素 */
const SRC = 64;
/** 横墙：左下锚定，墙脚 y=15，12 格一循环，电子门的门柱那里断开（格） */
const WALL = { y: 15, period: 12, from: -2, spans: [[1, 21.75], [23.25, 39]] } as const;
/** 读卡器上的红灯在门图里的位置：离门中线、离墙脚多少世界像素 */
const READER = { dx: 10, up: 21 };
/** 应急灯：灯泡中心在底边上方 15 世界像素，底边是所在格下沿 */
const BULB_UP = 15;
const DOOR_ART = { closed: 'st_door_ecard_prologue_closed', open: 'st_door_ecard_prologue_open' } as const;
const LAMP_ART = { off: 'st_lamp_prologue_alarm_off', on: 'st_lamp_prologue_alarm_on' } as const;
/** 亮度过了这条线就换成亮灯图 */
const LAMP_ON = 0.5;
/** 现实层那道完好的铁丝网（和背景对齐，不挪位置）。人在它北边走，所以画在人后面 */
const FENCE = [9.8, 17.6, 21.1, 1.35] as const;

/** 墙要贴哪几段：图的左边 x、从图里第几格裁到第几格 */
export function wallPieces(): { x: number; a: number; b: number }[] {
  const out: { x: number; a: number; b: number }[] = [];
  for (const [l, r] of WALL.spans) for (let x: number = WALL.from; x < r; x += WALL.period) {
    const a = Math.max(l, x), b = Math.min(r, x + WALL.period);
    if (a < b) out.push({ x, a: a - x, b: b - x });
  }
  return out;
}

export class Ch2PrologueLive {
  private imgs: Phaser.GameObjects.Image[] = [];
  private door: Phaser.GameObjects.Image | null = null;
  private lamps: Phaser.GameObjects.Image[] = [];
  private built = false;
  /** 警报从哪一刻开始响（游戏累计时间，秒）；null = 还没响 */
  private alarmAt: number | null = null;
  constructor(private s: GameScene) {}

  private get on(): boolean { return this.s.world?.id === PRO_MAP && this.s.director.ch2.pro.on; }
  /** 游戏自己累计的秒数：切后台、掉帧时不会跳 */
  private get clock(): number { return this.s.now; }

  onMapLoad(): void {
    for (const i of this.imgs) i.destroy();
    this.imgs = []; this.lamps = []; this.door = null; this.built = false;
    this.alarmAt = this.s.state.getVar(PRO_VARS.pool) ? -Infinity : null;
  }
  /** 池下那场演完：灯从水塔那边一盏一盏亮过来 */
  startAlarm(): void { this.alarmAt = this.clock; }

  private build(): void {
    const s = this.s;
    const real = bgKeys(PRO_MAP, 'real').find((k) => s.textures.exists(k));
    if (!real) return; // 背景还在加载
    const put = (key: string, x: number, y: number, depth: number) => {
      const img = s.add.image(x, y, key).setScale(texScale(key)).setDepth(depth);
      this.imgs.push(img);
      return img;
    };
    if (s.textures.exists('st_wall_prologue')) for (const w of wallPieces()) {
      const img = put('st_wall_prologue', w.x * TILE, WALL.y * TILE, 14.95 * TILE).setOrigin(0, 1);
      img.setCrop(w.a * SRC, 0, (w.b - w.a) * SRC, img.height);
    }
    if (s.textures.exists(DOOR_ART.closed)) this.door = put(DOOR_ART.closed, DOOR_AT.x, WALL.y * TILE, 14.96 * TILE).setOrigin(0.5, 1);
    if (s.textures.exists(LAMP_ART.off)) this.lamps = ALARM_LAMPS.map((p) => put(LAMP_ART.off, p.x, p.y + TILE / 2, p.y + TILE / 2).setOrigin(0.5, 1));
    const [fx, fy, fw, fh] = FENCE;
    this.dark('pro_fence_dark', real, [fx * SRC, fy * SRC, fw * SRC, fh * SRC], [fx * SRC, fy * SRC], 17.5 * TILE, 18);
    if (s.textures.exists('prop_ch3_drain_open')) this.dark('pro_drain_dark', 'prop_ch3_drain_open', null, [792, 1142], 17.55 * TILE, 0);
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
    if (!this.built) return { lights, red };
    const now = this.clock, open = !!this.s.world!.obj(PRO_DOOR)?.s.open;
    // 门开着：人从门洞里走过去要画在门洞和门柱的前面
    this.door?.setTexture(open ? DOOR_ART.open : DOOR_ART.closed).setDepth(open ? 13.9 * TILE : 14.96 * TILE);
    if (!open) {
      // 读卡器的红灯画在图里，这里只加一圈一明一暗的光
      const beat = (now * 1.2) % 1 < 0.5 ? 1 : 0.35, y = WALL.y * TILE - px(READER.up);
      lights.push({ kind: 'circle', x: DOOR_AT.x, y: DOOR_AT.y - px(2), r: px(18), strength: 0.4 + 0.3 * beat });
      red.push({ x: DOOR_AT.x + px(READER.dx), y, r: px(9), k: 0.6 * beat });
    }
    // 排水口漏进来一点外面的天光，远远看得出那里有个口子
    lights.push({ kind: 'circle', x: 13.5 * TILE, y: 18.5 * TILE, r: px(26), strength: 0.7 });
    const since = this.alarmAt === null ? null : now - this.alarmAt;
    ALARM_LAMPS.forEach((p, i) => {
      const v = alarmLevel(i, now, since);
      const y = p.y + TILE / 2 - px(BULB_UP);
      this.lamps[i]?.setTexture(v > LAMP_ON ? LAMP_ART.on : LAMP_ART.off);
      if (v <= 0) return;
      lights.push({ kind: 'circle', x: p.x, y: p.y, r: px(40), strength: 0.25 + 0.5 * v });
      for (const r of [40, 30, 20, 11]) red.push({ x: p.x, y, r: px(r), k: 0.42 * v });
    });
    return { lights, red };
  }
}
