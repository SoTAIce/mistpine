// 黑暗遮罩 + 光源"挖洞"。暗面里任何时候都看得见：光区、红光点、声波、叠影头部白点（这些画在遮罩上面）。
import Phaser from 'phaser';
import type { LayerId } from '../types/data';
import type { WorldMap } from './world';
import { CANVAS_H, CANVAS_W, SCREEN_OX, SCREEN_OY, TILE, ZOOM } from '../core/units';

export interface LightShape { kind: 'circle' | 'poly'; x: number; y: number; r?: number; pts?: { x: number; y: number }[]; soft?: boolean; strength?: number }

export class Lighting {
  private rt: Phaser.GameObjects.RenderTexture;
  private g: Phaser.GameObjects.Graphics;
  readonly glow: Phaser.GameObjects.Graphics;
  /** 当前遮罩对应的镜头倍数和画布尺寸（平时恒为 ZOOM、CANVAS_W×CANVAS_H；预告片模式会推拉镜头、换竖屏画布） */
  private fit = { z: ZOOM, w: CANVAS_W, h: CANVAS_H };

  /** 遮罩按画布分辨率画（光照边缘平滑），再缩回 1/ZOOM 摆进屏幕空间 */
  constructor(private scene: Phaser.Scene) {
    this.rt = scene.add.renderTexture(SCREEN_OX, SCREEN_OY, CANVAS_W, CANVAS_H).setOrigin(0, 0).setScale(1 / ZOOM).setScrollFactor(0).setDepth(10000);
    this.g = scene.make.graphics({ x: 0, y: 0 }, false);
    this.glow = scene.add.graphics().setDepth(10001).setBlendMode(Phaser.BlendModes.ADD);
  }

  /** alpha=0 时不画遮罩 */
  draw(alpha: number, tint: number, shapes: LightShape[], red: { x: number; y: number; r: number }[]): void {
    const cam = this.scene.cameras.main;
    const ox = cam.worldView.x, oy = cam.worldView.y;
    const Z = cam.zoom;
    this.refit(Z, cam.width, cam.height);
    this.rt.clear();
    this.glow.clear();
    for (const c of red) {
      this.glow.fillStyle(0xff2020, 0.16).fillCircle(c.x, c.y, c.r);
      this.glow.fillStyle(0xff3030, 0.18).fillCircle(c.x, c.y, c.r * 0.55);
    }
    if (alpha <= 0) { this.rt.setVisible(false); return; }
    this.rt.setVisible(true);
    this.rt.fill(tint, alpha);
    const g = this.g;
    g.clear();
    for (const s of shapes) {
      const k = s.strength ?? 1;
      if (s.kind === 'circle' && s.r) {
        const x = (s.x - ox) * Z, y = (s.y - oy) * Z, R = s.r * Z;
        if (s.soft !== false) {
          g.fillStyle(0xffffff, 0.35 * k).fillCircle(x, y, R);
          g.fillStyle(0xffffff, 0.35 * k).fillCircle(x, y, R * 0.8);
          g.fillStyle(0xffffff, 0.6 * k).fillCircle(x, y, R * 0.55);
        } else g.fillStyle(0xffffff, k).fillCircle(x, y, R);
      } else if (s.kind === 'poly' && s.pts && s.pts.length > 2) {
        const pts = s.pts.map((p) => new Phaser.Math.Vector2((p.x - ox) * Z, (p.y - oy) * Z));
        g.fillStyle(0xffffff, 0.55 * k).fillPoints(pts, true);
        // 内层更亮：向原点收缩 70%
        const o = pts[0];
        const inner = pts.map((p, i) => (i === 0 ? p : new Phaser.Math.Vector2(o.x + (p.x - o.x) * 0.7, o.y + (p.y - o.y) * 0.7)));
        g.fillStyle(0xffffff, 0.45 * k).fillPoints(inner, true);
      }
    }
    this.rt.erase(g, 0, 0);
  }

  /** 镜头倍数或画布尺寸变了：遮罩按新画布尺寸重建，摆到 scrollFactor 0 时正好铺满画布的位置（同 SCREEN_OX 的推导） */
  private refit(z: number, w: number, h: number): void {
    const f = this.fit;
    if (f.z === z && f.w === w && f.h === h) return;
    // 尺寸变了就重建（RenderTexture.resize 不会更新内部投影，竖屏 1080 宽时只画满左边一截）
    if (f.w !== w || f.h !== h) {
      const depth = this.rt.depth;
      this.rt.destroy();
      const side = Math.max(w, h); // 竖屏画布：做成正方形，只用左上 w×h 那块（非正方形竖向 RenderTexture 的投影不对）
      this.rt = this.scene.add.renderTexture(0, 0, side, side).setOrigin(0, 0).setScrollFactor(0).setDepth(depth);
    }
    this.fit = { z, w, h };
    this.rt.setPosition((w / 2) * (1 - 1 / z), (h / 2) * (1 - 1 / z)).setScale(1 / z);
  }

  destroy(): void { this.rt.destroy(); this.g.destroy(); this.glow.destroy(); }
}

/** 手电锥形：射线步进到墙（视图层瓦片），返回多边形（第一个点是原点） */
export function conePolygon(world: WorldMap, layer: LayerId, x: number, y: number, dir: number, halfDeg: number, range: number, rays = 16): { x: number; y: number }[] {
  const pts = [{ x, y }];
  const ha = (halfDeg * Math.PI) / 180;
  for (let i = 0; i <= rays; i++) {
    const a = dir - ha + (2 * ha * i) / rays;
    const cx = Math.cos(a), cy = Math.sin(a);
    let d = 0;
    while (d < range) {
      d += 4;
      const px = x + cx * d, py = y + cy * d;
      if (world.tileSolid(layer, Math.floor(px / TILE), Math.floor(py / TILE))) break;
    }
    pts.push({ x: x + cx * Math.min(d, range), y: y + cy * Math.min(d, range) });
  }
  return pts;
}
