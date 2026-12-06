// 叠影的显示层：身体只在光里看得见；头部 8 px 白点任何时候都看得见（systems §3.1）。
import Phaser from 'phaser';
import { AfterimageBrain, type AIState } from '../systems/afterimage';
import type { MonsterDef } from '../types/data';
import type { Pt } from '../world/pathfinding';
import { footBox, type FootBox, type Manifest } from '../assets/manifest';
import { pickTex } from '../assets/v3';
import { ZOOM, px, snap, texScale } from '../core/units';

export const STATE_COLOR: Record<AIState, number> = {
  PATROL: 0x9aa0aa, ALERT: 0xffd84a, CHASE: 0xff4040, EDGE_WAIT: 0xff9a40, SEARCH: 0xffd84a,
  STUNNED: 0x80c0ff, RETREAT: 0x80c0ff, SCRIPTED_CHASE: 0xff4040,
};
export const STATE_LABEL: Record<AIState, string> = {
  PATROL: '巡逻', ALERT: '警觉', CHASE: '追逐', EDGE_WAIT: '绕边', SEARCH: '搜索', STUNNED: '僵直', RETREAT: '退避', SCRIPTED_CHASE: '追逐！',
};

export class Monster {
  readonly brain: AfterimageBrain;
  readonly body: Phaser.GameObjects.Sprite;
  readonly ghost: Phaser.GameObjects.Image;
  readonly head: Phaser.GameObjects.Arc;
  readonly stateDot: Phaser.GameObjects.Arc;
  readonly heardText: Phaser.GameObjects.Text;
  /** 被西奥标记 / 被琼调频扫描：显形到何时（scene 时间秒） */
  revealUntil = 0;
  /** 跨层"幽灵标记"（琼在现实层扫描） */
  ghostUntil = 0;
  breathTimer = 0;
  /** 剧情示范用：不抓人、不听声音（4.3c 躲柜子教学） */
  harmless = false;
  litTime = 0;
  foot: FootBox;
  /** 预告片模式：强制播的动画名（如 'focus_down'、'listen_down'），null = 按 AI 状态自动选；alpha 同理 */
  animOverride: string | null = null;
  alphaOverride: number | null = null;

  constructor(scene: Phaser.Scene, readonly id: string, def: MonsterDef, start: Pt, patrol: Pt[], startState: AIState) {
    this.brain = new AfterimageBrain(id, def, start, patrol, startState);
    // 叠影：有 spr_afterimage_c（V3 48×72）就用它，否则旧精灵（32×48）放大 1.5 倍
    const base = pickTex(scene, def.sprite);
    const tex = scene.textures.exists(base) ? base : pickTex(scene, 'spr_afterimage');
    this.foot = footBox(scene.registry.get('manifest') as Manifest | null, tex, texScale(tex));
    this.body = scene.add.sprite(start.x, start.y, tex, scene.textures.get(tex).has('0') ? 0 : undefined).setOrigin(0.5, 1).setScale(texScale(tex));
    this.ghost = scene.add.image(start.x, start.y, tex, scene.textures.get(tex).has('0') ? 0 : undefined).setOrigin(0.5, 1).setAlpha(0.35).setTint(0x9fd0ff).setVisible(false).setScale(texScale(tex));
    this.head = scene.add.circle(start.x, start.y, px(2), 0xffffff).setDepth(20010);
    this.stateDot = scene.add.circle(start.x, start.y, px(1.5), 0xffffff).setDepth(20011).setVisible(false);
    this.heardText = scene.add.text(start.x, start.y, '）））', { fontFamily: 'monospace', fontSize: '12px', color: '#ffffff', resolution: ZOOM })
      .setOrigin(0.5, 1).setDepth(20012).setVisible(false);
  }

  get x(): number { return this.brain.x; }
  get y(): number { return this.brain.y; }
  get state(): AIState { return this.brain.state; }
  /** 身体中部（被手电照、被石子打中的判定点） */
  get midY(): number { return this.brain.y - Math.round((this.body.displayHeight || px(48)) * 0.45); }
  /** 头顶 */
  get topY(): number { return this.brain.y + this.foot.hh + this.foot.bottom_gap - (this.body.displayHeight || px(48)); }

  sync(now: number, viewIsDark: boolean, showGhostFromReal: boolean): void {
    const b = this.brain;
    // 锚点：帧底部中央；(b.x,b.y) 是脚部中心
    const x = snap(b.x), y = snap(b.y + this.foot.hh + this.foot.bottom_gap);
    const revealed = now < this.revealUntil;
    this.body.setPosition(x, y).setDepth(revealed ? 20005 : y).setVisible(viewIsDark);
    // 美术动画：wander/chase/listen/focus/stun（art/style_guide.md §7）
    const dir = b.facing < 0 ? 'left' : 'right';
    const st = this.state;
    const name = st === 'STUNNED' ? 'stun_down' : st === 'ALERT' && b.focus > 0 ? 'focus_down' : st === 'EDGE_WAIT' ? 'listen_down'
      : st === 'CHASE' || st === 'SCRIPTED_CHASE' ? `chase_${dir}` : `wander_${dir}`;
    const anim = `${this.body.texture.key}_${this.animOverride ?? name}`;
    if (this.body.scene.anims.exists(anim)) { if (this.body.anims.currentAnim?.key !== anim) this.body.play(anim, true); }
    else this.body.setFlipX(b.facing < 0);
    this.body.setAlpha(this.state === 'STUNNED' ? 0.5 : 0.85).setTint(this.state === 'STUNNED' ? 0x445566 : 0xffffff);
    if (this.state === 'ALERT' && b.focus > 0) this.body.setAlpha(1); // "对焦"：轮廓变清楚
    if (this.alphaOverride !== null) this.body.setAlpha(this.alphaOverride);
    const headY = y - this.body.displayHeight + px(6);
    this.head.setPosition(x, headY).setVisible(viewIsDark);
    this.stateDot.setPosition(x, headY - px(6)).setFillStyle(STATE_COLOR[this.state]).setVisible(viewIsDark && revealed);
    this.heardText.setPosition(x, headY - px(4)).setVisible(viewIsDark && b.heardTimer > 0);
    if (b.heardAt) this.heardText.setText(b.heardAt.x < b.x ? '（（（' : '）））');
    this.ghost.setPosition(x, y).setVisible(!viewIsDark && showGhostFromReal && now < this.ghostUntil).setDepth(20005);
  }

  destroy(): void { this.body.destroy(); this.ghost.destroy(); this.head.destroy(); this.stateDot.destroy(); this.heardText.destroy(); }
}
