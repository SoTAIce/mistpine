// 第二章序章的画面：横墙、电子门、铁丝网、排水口（借用外围两张整图和第三章的排水口图）、红色应急灯、池子里的以斯拉。
// 规则在 game/ch2/prologue.ts，剧情在 story/ch2_prologue.ts。
import Phaser from 'phaser';
import type { GameScene } from './GameScene';
import type { LightShape } from '../game/lighting';
import { bgKeys, px, TILE } from '../core/units';
import { alarmLevel, ALARM_LAMPS, DOOR_AT, PRO_DOOR, PRO_MAP, PRO_VARS } from '../game/ch2/prologue';

/** 背景图每格的像素 */
const SRC = 64;
/** 从背景上裁一块（格坐标）贴到别处；第三章东门以外没有这些东西的专门图 */
interface Patch { layer: 'real' | 'dark'; from: [number, number, number, number]; to: [number, number]; depth: number; tint?: number }
const WALL_Y = 13.85, WALL_H = 15 - WALL_Y;
/** 泵房右半面砖墙（没有树根的一段）：x33–36，屋檐到墙脚 */
const BRICK: [number, number] = [33, 4.18];
const DOOR_PATCH: Patch = { layer: 'dark', from: [31.88, 5.04, 1.06, 1.26], to: [21.97, 13.74], depth: 14.96 * TILE };

export function prologuePatches(): Patch[] {
  const out: Patch[] = [];
  const wall = (x0: number, x1: number) => { for (let x = x0; x < x1; x += 3) out.push({ layer: 'dark', from: [...BRICK, Math.min(3, x1 - x), WALL_H], to: [x, WALL_Y], depth: 14.95 * TILE }); };
  wall(1, 22); wall(23, 39);
  // 现实层那道完好的铁丝网，调成暗面的颜色；和背景对齐，不挪位置
  out.push({ layer: 'real', from: [9.8, 17.6, 21.1, 1.35], to: [9.8, 17.6], depth: 18.9 * TILE, tint: 0x7fa2a6 });
  return out;
}

export class Ch2PrologueLive {
  private imgs: Phaser.GameObjects.Image[] = [];
  private door: Phaser.GameObjects.Image | null = null;
  private g: Phaser.GameObjects.Graphics | null = null;
  private built = false;
  /** 警报从哪一刻开始响（场景时钟，秒）；null = 还没响 */
  private alarmAt: number | null = null;
  constructor(private s: GameScene) {}

  private get on(): boolean { return this.s.world?.id === PRO_MAP && this.s.director.ch2.pro.on; }
  private get clock(): number { return this.s.time.now / 1000; }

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
      if (p.tint !== undefined) img.setTint(p.tint);
      this.imgs.push(img);
      return img;
    };
    prologuePatches().forEach(put);
    this.door = put(DOOR_PATCH);
    if (s.textures.exists('prop_ch3_drain_open')) this.imgs.push(s.add.image((792 / SRC) * TILE, (1142 / SRC) * TILE, 'prop_ch3_drain_open').setOrigin(0, 0).setScale(0.25).setTint(0x86a2a4).setDepth(17.9 * TILE));
    this.g = s.add.graphics();
    this.built = true;
  }

  /** 每帧画一次；返回要加进光照的光（红灯、门上的小灯） */
  render(): { lights: LightShape[]; red: { x: number; y: number; r: number }[] } {
    const lights: LightShape[] = [], red: { x: number; y: number; r: number }[] = [];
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
    const since = this.alarmAt === null ? null : now - this.alarmAt;
    ALARM_LAMPS.forEach((p, i) => {
      const v = alarmLevel(i, now, since);
      g.fillStyle(0x11181b, 1).fillRect(p.x - px(3), p.y - px(2), px(6), px(6));
      g.fillStyle(v > 0 ? 0xff4a3a : 0x4a1c1a, v > 0 ? 0.35 + 0.65 * v : 1).fillRect(p.x - px(2), p.y - px(4), px(4), px(4));
      if (v <= 0) return;
      lights.push({ kind: 'circle', x: p.x, y: p.y, r: px(40), strength: 0.25 + 0.5 * v });
      if (v > 0.5) red.push({ x: p.x, y: p.y, r: px(28) + px(12) * v });
    });
    return { lights, red };
  }
}
