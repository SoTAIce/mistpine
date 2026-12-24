// 小队成员：运行时状态（与存档 party[] 同形）+ 精灵。
import Phaser from 'phaser';
import type { CharacterDef, Facing, LayerId, PartyMode } from '../types/data';
import type { MemberSave } from '../core/save';
import { footBox, type FootBox, type Manifest } from '../assets/manifest';
import { darkTex, pickTex, sheetInfo } from '../assets/v3';
import { bikeFrame } from './facing';
import { px, snap, texScale } from '../core/units';
import { poseAnim, type Ch2Pose } from './ch2/strain';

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
  // ── 第二章头痛（StrainState 同形，src/game/ch2/strain.ts） ──
  since_press = 999;
  collapse = 0;
  ability_lock = 0;
  pending_collapse = false;
  /** 不在当前地图（第 2 段雷恩留在暗房）；null = 跟着当前图 */
  map: string | null = null;
  switchable = true;
  /** 不能切换时头像灰色的提示文字 */
  grey_text: string | null = null;
  /** 跨图成员到达那张图时的出生点（relocate_member） */
  pendingSpawn: string | null = null;
  /** 换图时要放到的支援出生点（运行时） */
  supportAt: { x: number; y: number } | null = null;
  hidden = false;
  /** 第二章动作帧（每帧由场景设，null = 普通站走帧） */
  pose: Ch2Pose | null = null;
  hide_spot_id: string | null = null;
  /** 跟随者自动躲进去的（当前角色出来时一起出来） */
  autoHidden = false;
  /** 第三章现实潜行：没空位、原地等的跟随者（当前角色出来时自动跟上） */
  autoWait = false;
  /** 剧情换装（玛琳背着以斯拉）：现实层用这张贴图；换图时由导演重新设 */
  skin: string | null = null;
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
  /** 自行车贴图：有 obj_bike_c（4 方向）就用它，否则旧占位图 obj_bike（侧面） */
  private readonly bikeKey: string;
  readonly label: Phaser.GameObjects.Rectangle;
  /** 脚部碰撞盒（半宽/半高），来自 manifest body */
  foot: FootBox;
  /** 实际用的精灵 key：有 spr_<角色>_c（V3 36×54）就用它，否则旧精灵放大 1.5 倍 */
  readonly base: string;

  constructor(scene: Phaser.Scene, readonly id: string, readonly def: CharacterDef) {
    this.base = pickTex(scene, def.sprite);
    const tex = scene.textures.exists(this.base) ? this.base : 'spr_npc_generic';
    this.bikeKey = pickTex(scene, 'obj_bike');
    this.bike = scene.add.image(0, 0, this.bikeKey, scene.textures.get(this.bikeKey).has('0') ? 0 : undefined).setOrigin(0.5, 1).setVisible(false).setScale(texScale(this.bikeKey));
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
    sp.setPosition(snap(this.x), snap(y)).setDepth(y).setVisible(visible && !this.hidden);
    // 美术精灵：暗面用 <key>_dark；动画 <key>_<idle|walk|run>_<facing>（art/style_guide.md §6）
    const scene = sp.scene;
    const base = this.skin && !dark && scene.textures.exists(this.skin) ? this.skin : this.base;
    const dk = dark ? darkTex(scene, base) : null;
    const key = dk ?? (scene.textures.exists(base) ? base : sp.texture.key);
    // 骑车（人车一体贴图）：<key>_ride（暗面 <base>_dark_ride），动画 <key>_ride_<dir>；有它就换贴图并隐藏单独的自行车
    const rideKey = `${key}_ride`;
    const rideAnim = `${rideKey}_${this.facing}`;
    const riding = this.onBike && scene.textures.exists(rideKey) && scene.anims.exists(rideAnim);
    const sc = texScale(riding ? rideKey : key);
    if (sp.scaleX !== sc) sp.setScale(sc);
    // 第二章动作帧（雷恩头痛 / 透支 / 窥视 / 休息，玛琳撬 / 推）：贴图 <base>_<pose>（暗面 _dark），没有就照常
    if (this.pose && !riding) {
      const pk = `${base}_${this.pose}`, pkd = dark && scene.textures.exists(`${pk}_dark`) ? `${pk}_dark` : pk;
      const pa = poseAnim(this.pose, this.facing), panim = `${pkd}_${pa.suffix}`;
      if (scene.anims.exists(panim)) {
        if (sp.anims.currentAnim?.key !== panim) { sp.setScale(texScale(pkd)); sp.play(panim, true); }
        if (sp.anims.isPaused) sp.anims.resume();
        sp.setFlipX(pa.flip);
        this.bike.setVisible(false);
        this.label.setPosition(snap(this.x), snap(y - this.height - px(2))).setDepth(y + 0.1).setVisible(visible && active && !this.hidden);
        return;
      }
    }
    const anim = riding ? rideAnim : `${key}_${this.moving && !this.onBike ? (this.running ? 'run' : 'walk') : 'idle'}_${this.facing}`;
    if (scene.anims.exists(anim)) {
      if (sp.anims.currentAnim?.key !== anim) sp.play(anim, true);
      // 骑车停着时不蹬：停在第一帧
      if (riding) { if (this.moving && sp.anims.isPaused) sp.anims.resume(); else if (!this.moving && !sp.anims.isPaused) { sp.anims.pause(sp.anims.currentAnim!.frames[0]); } }
      else if (sp.anims.isPaused) sp.anims.resume();
      sp.setFlipX(false);
    } else {
      if (sp.texture.key !== key) sp.setTexture(key, scene.textures.get(key).has('0') ? 0 : undefined);
      sp.setFlipX(this.facing === 'left');
    }
    const showBike = visible && this.onBike && !this.hidden && !riding;
    if (showBike) this.syncBike(scene, dark);
    this.bike.setPosition(snap(this.x), snap(y)).setDepth(y - 0.1).setVisible(showBike);
    this.label.setPosition(snap(this.x), snap(y - this.height - px(2))).setDepth(y + 0.1).setVisible(visible && active && !this.hidden);
  }

  /** 自行车按骑车人朝向换帧；暗面优先用 <key>_dark；旧侧面占位图朝左时翻转 */
  private syncBike(scene: Phaser.Scene, dark: boolean): void {
    const key = (dark ? darkTex(scene, this.bikeKey) : null) ?? this.bikeKey;
    const { frames } = sheetInfo(scene, key);
    const bf = bikeFrame(this.facing, frames);
    const b = this.bike;
    if (b.texture.key !== key) b.setTexture(key, frames > 1 ? bf.frame : undefined).setScale(texScale(key));
    else if (frames > 1 && b.frame.name !== String(bf.frame)) b.setFrame(bf.frame);
    b.setFlipX(bf.flipX);
  }

  toSave(): MemberSave {
    return {
      id: this.id, layer: this.layer, x: Math.round(this.x * 10) / 10, y: Math.round(this.y * 10) / 10, facing: this.facing,
      mode: this.mode, battery: Math.round(this.battery * 10) / 10, ability_cooldown: this.ability_cooldown,
      strain: this.strain, hidden: this.hidden, hide_spot_id: this.hide_spot_id,
      ability_lock: this.ability_lock, map: this.map, switchable: this.switchable, grey_text: this.grey_text,
    };
  }

  fromSave(s: MemberSave): void {
    this.layer = s.layer; this.x = s.x; this.y = s.y; this.facing = s.facing; this.mode = s.mode;
    this.battery = s.battery; this.ability_cooldown = s.ability_cooldown; this.strain = s.strain;
    this.hidden = s.hidden; this.hide_spot_id = s.hide_spot_id;
    this.ability_lock = s.ability_lock ?? 0; this.map = s.map ?? null; this.switchable = s.switchable ?? true; this.grey_text = s.grey_text ?? null;
    this.collapse = 0; this.pending_collapse = false; this.since_press = 999;
    this.dir = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[s.facing];
    this.onBike = false; this.bikeSpeed = 0; this.flashlightOn = false; this.focus = false; this.swapping = 0; this.orderPath = [];
    this.autoHidden = false;
  }

  destroy(): void { this.sprite.destroy(); this.bike.destroy(); this.label.destroy(); }
}
