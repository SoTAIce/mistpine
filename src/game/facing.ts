// 四方向朝向与精灵帧选择（纯函数，不依赖 Phaser，方便单测）。
// 角色 / NPC 精灵表约定（art/style_guide.md §6）：5 列 × 4 行，行顺序 down / left / right / up，
// 第 0 列站立、1–4 列走路；动画名 <key>_idle_<dir>、<key>_walk_<dir>。
// 自行车 obj_bike_c：4 帧一行，顺序同上；旧占位图 obj_bike 只有一帧侧面（车头朝右），朝左时水平翻转。
import type { Facing } from '../types/data';

export const FACINGS: readonly Facing[] = ['down', 'left', 'right', 'up'];

/** 朝向角度（弧度，0 = 右，π/2 = 下）→ 四方向；正好 45° 时归到上下 */
export function dirToFacing(rad: number): Facing {
  const c = Math.cos(rad), s = Math.sin(rad);
  if (Math.abs(c) > Math.abs(s) + 1e-9) return c > 0 ? 'right' : 'left';
  return s >= 0 ? 'down' : 'up';
}

/** 四方向 → 精灵表的行号 */
export function facingRow(f: Facing): number { return FACINGS.indexOf(f); }

/** 精灵表里某朝向某列的帧号（行优先） */
export function sheetFrame(f: Facing, columns: number, col = 0): number { return facingRow(f) * columns + col; }

/** 地图物件的初始朝向：facing 属性 > facing_seq 的第一个 > 朝下 */
export function propFacing(props: Record<string, unknown>): Facing {
  const raw = String(props.facing ?? String(props.facing_seq ?? '').split(',')[0] ?? '').trim();
  return (FACINGS as readonly string[]).includes(raw) ? (raw as Facing) : 'down';
}

export type Pose =
  | { kind: 'anim'; key: string }
  | { kind: 'frame'; frame: number }
  | { kind: 'none' };

/**
 * NPC 该怎么显示：优先播动画（走动时 walk，停下 idle；没有 walk 就退回 idle）；
 * 没动画但是多帧精灵表（≥ 4 行）时取该朝向那一行的第 0 帧；单帧图保持原样。
 */
export function npcPose(key: string, facing: Facing, moving: boolean, hasAnim: (k: string) => boolean, frameCount: number, columns: number): Pose {
  const walk = `${key}_walk_${facing}`, idle = `${key}_idle_${facing}`;
  if (moving && hasAnim(walk)) return { kind: 'anim', key: walk };
  if (hasAnim(idle)) return { kind: 'anim', key: idle };
  if (columns >= 1 && frameCount >= columns * 4) return { kind: 'frame', frame: sheetFrame(facing, columns, 0) };
  return { kind: 'none' };
}

/** 自行车帧：4 帧一行的 obj_bike_c 按朝向取帧；只有一帧的旧侧面图朝左时水平翻转 */
export function bikeFrame(facing: Facing, frameCount: number): { frame: number; flipX: boolean } {
  if (frameCount >= 4) return { frame: facingRow(facing), flipX: false };
  return { frame: 0, flipX: facing === 'left' };
}
