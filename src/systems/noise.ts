// 声波（systems §4.1）：从声源向外扩张的圆环，扩张到听者位置时才"听到"。纯逻辑。
import type { LayerId } from '../types/data';

export interface Ring {
  id: number;
  x: number;
  y: number;
  layer: LayerId;
  radius: number; // 当前半径
  max: number; // 最大半径
  lure: boolean; // 引诱脉冲（快熄灭的光）
  source: string;
}

export interface Listener {
  id: string;
  x: number;
  y: number;
  layer: LayerId;
}

export interface Heard {
  listener: string;
  ring: Ring;
}

export class NoiseField {
  rings: Ring[] = [];
  private nextId = 1;
  speedMul = 1;
  constructor(public speed: number) {}

  emit(x: number, y: number, layer: LayerId, max: number, source = '', lure = false): Ring | null {
    if (max <= 0) return null;
    const r: Ring = { id: this.nextId++, x, y, layer, radius: 0, max, lure, source };
    this.rings.push(r);
    return r;
  }

  /** 推进 dt 秒；返回本步内被圆环扫过的听者（同层，且距离落在 (旧半径, 新半径]）。 */
  update(dt: number, listeners: Listener[]): Heard[] {
    const heard: Heard[] = [];
    const step = this.speed * this.speedMul * dt;
    for (const r of this.rings) {
      const prev = r.radius;
      r.radius = Math.min(r.max, r.radius + step);
      for (const l of listeners) {
        if (l.layer !== r.layer) continue;
        const d = Math.hypot(l.x - r.x, l.y - r.y);
        if (d <= r.radius && (d > prev || prev === 0)) heard.push({ listener: l.id, ring: r });
      }
    }
    this.rings = this.rings.filter((r) => r.radius < r.max);
    return heard;
  }

  clear(): void { this.rings = []; }
}

/** 圆环绘制透明度：随半径从 0.9 线性降到 0（systems §4.1）。 */
export const ringAlpha = (r: Ring): number => 0.9 * (1 - r.radius / r.max);
