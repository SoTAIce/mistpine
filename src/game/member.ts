// 小队成员：运行时状态（与存档 party[] 同形）+ 精灵。
import Phaser from 'phaser';
import type { CharacterDef, Facing, LayerId, PartyMode } from '../types/data';
import type { MemberSave } from '../core/save';
import { footBox, type FootBox, type Manifest } from '../assets/manifest';
import { darkTex, pickTex } from '../assets/v3';
import { px, texScale } from '../core/units';

export class Member {
  layer: LayerId = 'layer_real';
  x = 0;
  y = 0;
  facing: Facing = 'down';
  /** 朝向角度（弧度，手电用；8 方向） */
  dir = Math.PI / 2;
  mode: PartyMode = 'follow';
  battery = 100;
  ability_cooldown = 0;
  strain = 0;
  hidden = false;
  hide_spot_id: string | null = null;
  /** 跟随者自动躲进去的（当前角色出来时一起出来） */
  autoHidden = false;
  onBike = false;
  bikeSpeed = 0;
  flashlightOn = false;
  /** 琼把手电挂到小屋红光门上之后，她自己没有手电了 */
  flashlightLent = false;
  focus = false;
  /** 换电池剩余时间 */
  swapping = 0;
  lowFlickerTimer = 0;
  stuckTimer = 0;
  /** 西奥"标记地面"下令时的寻路点 */
  orderPath: { x: number; y: number }[] = [];
  /** 本帧是否在走/跑（动画用） */
  moving = false;
  running = false;
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly bike: Phaser.GameObjects.Image;
  readonly label: Phaser.GameObjects.Rectangle;
  /** 脚部碰撞盒（半宽/半高），来自 manifest body */
  foot: FootBox;
  /** 实际用的精灵 key：有 spr_<角色>_c（V3 36×54）就用它，否则旧精灵放大 1.5 倍 */
  readonly base: string;

  constructor(scene: Phaser.Scene, readonly id: string, readonly def: CharacterDef) {
    this.base = pickTex(scene, def.sprite);
    const tex = scene.textures.exists(this.base) ? this.base : 'spr_npc_generic';
    this.bike = scene.add.image(0, 0, 'obj_bike').setOrigin(0.5, 1).setVisible(false).setScale(texScale('obj_bike'));
    this.sprite = scene.add.sprite(0, 0, tex, scene.textures.get(tex).has('0') ? 0 : undefined).setOrigin(0.5, 1).setScale(texScale(tex));
    this.label = scene.add.rectangle(0, 0, px(3), px(1), 0xffffff).setVisible(false);
    this.foot = footBox(scene.registry.get('manifest') as Manifest | null, this.base, texScale(this.base));
  }

  get hw(): number { return this.foot.hw; }
  get hh(): number { return this.foot.hh; }
  /** 精灵显示高度（相机偏移、头顶图标用） */
  get height(): number { return this.sprite.displayHeight || px(32); }
  /** 手电/弹弓的出手高度（脚往上约 1/3 身高） */
  get handY(): number { return this.y - Math.round(this.height * 0.3); }

  get name(): string { return this.def.name; }

  setFacingFromVec(vx: number, vy: number): void {
    if (!vx && !vy) return;
    this.dir = Math.atan2(vy, vx);
    this.facing = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up';
  }

  syncSprite(visible: boolean, active: boolean, dark: boolean): void {
    // (x,y) 是脚部碰撞盒中心；精灵锚点在帧底部中央
    const y = this.y + this.foot.hh + this.foot.bottom_gap;
    const sp = this.sprite;
    sp.setPosition(Math.round(this.x), Math.round(y)).setDepth(y).setVisible(visible && !this.hidden);
    // 美术精灵：暗面用 <key>_dark；动画 <key>_<idle|walk|run>_<facing>（art/style_guide.md §6）
    const scene = sp.scene;
    const base = this.base;
    const dk = dark ? darkTex(scene, base) : null;
    const key = dk ?? (scene.textures.exists(base) ? base : sp.texture.key);
    const sc = texScale(key);
    if (sp.scaleX !== sc) sp.setScale(sc);
    const anim = `${key}_${this.moving && !this.onBike ? (this.running ? 'run' : 'walk') : 'idle'}_${this.facing}`;
    if (scene.anims.exists(anim)) {
      if (sp.anims.currentAnim?.key !== anim) sp.play(anim, true);
      sp.setFlipX(false);
    } else {
      if (sp.texture.key !== key) sp.setTexture(key, scene.textures.get(key).has('0') ? 0 : undefined);
      sp.setFlipX(this.facing === 'left');
    }
    this.bike.setPosition(Math.round(this.x), Math.round(y)).setDepth(y - 0.1).setVisible(visible && this.onBike && !this.hidden);
    this.label.setPosition(Math.round(this.x), Math.round(y - this.height - px(2))).setDepth(y + 0.1).setVisible(visible && active && !this.hidden);
  }

  toSave(): MemberSave {
    return {
      id: this.id, layer: this.layer, x: Math.round(this.x * 10) / 10, y: Math.round(this.y * 10) / 10, facing: this.facing,
      mode: this.mode, battery: Math.round(this.battery * 10) / 10, ability_cooldown: this.ability_cooldown,
      strain: this.strain, hidden: this.hidden, hide_spot_id: this.hide_spot_id,
    };
  }

  fromSave(s: MemberSave): void {
    this.layer = s.layer; this.x = s.x; this.y = s.y; this.facing = s.facing; this.mode = s.mode;
    this.battery = s.battery; this.ability_cooldown = s.ability_cooldown; this.strain = s.strain;
    this.hidden = s.hidden; this.hide_spot_id = s.hide_spot_id;
    this.dir = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[s.facing];
    this.onBike = false; this.bikeSpeed = 0; this.flashlightOn = false; this.focus = false; this.swapping = 0; this.orderPath = [];
    this.autoHidden = false;
  }

  destroy(): void { this.sprite.destroy(); this.bike.destroy(); this.label.destroy(); }
}
