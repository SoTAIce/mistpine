// 手柄同一个键分"短按 / 长按"两个动作（用户裁决 2026-12-17 Q-10）：
//   短按 BACK = 线索板，长按 BACK = 地图；短按十字键上 = 骑车，长按十字键上 = 对话记录。
// 规则（两种互不误触）：
//   - 按住到 threshold ms 时发一次 hold 动作（松开前不再发，松开也不再发 tap）；
//   - 不到 threshold 就松开 → 松开那一帧发一次 tap 动作。
// 发出的动作只在那一帧算"按下"，InputMap.justDown 能读到。纯逻辑，不依赖 Phaser。

export interface PadHoldRule { tap?: string; hold?: string }

export class PadHold {
  private since = new Map<string, number>();
  private fired = new Set<string>();
  constructor(private rules: Record<string, PadHoldRule>, private thresholdMs: number) {}

  /** 这个按钮由短按 / 长按规则管（普通绑定里不该再出现） */
  has(btn: string): boolean { return !!this.rules[btn]; }
  get buttons(): string[] { return Object.keys(this.rules); }

  /** 每帧调一次：pressed = 这一帧按着的按钮名。返回这一帧发出的动作 */
  step(pressed: (btn: string) => boolean, now: number): string[] {
    const out: string[] = [];
    for (const [btn, r] of Object.entries(this.rules)) {
      if (pressed(btn)) {
        if (!this.since.has(btn)) this.since.set(btn, now);
        if (!this.fired.has(btn) && now - this.since.get(btn)! >= this.thresholdMs) {
          this.fired.add(btn);
          if (r.hold) out.push(r.hold);
        }
      } else if (this.since.has(btn)) {
        if (!this.fired.has(btn) && r.tap) out.push(r.tap);
        this.since.delete(btn);
        this.fired.delete(btn);
      }
    }
    return out;
  }

  /** 手柄断开 / 换场景：按着的状态清掉（不补发） */
  reset(): void { this.since.clear(); this.fired.clear(); }
}
