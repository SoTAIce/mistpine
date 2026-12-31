// 倒挂的池子里、印在胶片上的以斯拉（第一章第 6 段、第二章序章共用）。两帧：0 垂手闭嘴，1 抬手贴着胶片、张嘴。不循环，免得像在挥手。
import type Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import { px } from '../core/units';

export const EZRA_FILM = 'spr_ezra_c_trapped';
/** 他动嘴、抬手的那几句：对白 → 节点 */
export const EZRA_SPEAK: Record<string, string[]> = { dlg_ch2_prologue_pool: ['n4'], dlg_ch1_under_pool: ['pool_005'] };
export function ezraFrame(dialogue: string, node: string | null): 0 | 1 { return node && EZRA_SPEAK[dialogue]?.includes(node) ? 1 : 0; }

/** 比站位点高 22 个世界像素：新图高 44，不抬的话会压住从南边走来的西奥的头，雷恩从北边来时又会伸进对白框 */
const LIFT = 22;
export function showEzraFilm(s: GameScene, alpha = 1): Phaser.GameObjects.Sprite | null {
  const at = s.world?.spawn('spawn_ezra_trapped');
  return at ? s.addActor('ezra', s.textures.exists(EZRA_FILM) ? EZRA_FILM : 'actor_ezra_film', { x: at.x, y: at.y - px(LIFT) }, { frame: 0, depth: 20003, originY: 0.5, alpha }) : null;
}
/** 对白换句时换姿势；node = null 是对白结束 */
export function ezraLine(s: GameScene, dialogue: string, node: string | null): void {
  const sp = s.actors.get('ezra');
  if (sp?.texture.key === EZRA_FILM) sp.setFrame(ezraFrame(dialogue, node));
}
