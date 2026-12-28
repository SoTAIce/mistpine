import type { Manifest } from '../assets/manifest';
// 运行时地图：两层瓦片、碰撞、对象状态（带存档差量）、安全区、感光苔。
import Phaser from 'phaser';
import type { LayerId } from '../types/data';
import type { GameState } from '../core/state';
import type { MapObject, ParsedMap } from '../world/tiled';
import { nearestPassable, type Pt } from '../world/pathfinding';
import { DATA } from '../data';
import { HALF_TILE, TILE, bgKeys, bgTestForced, displaySize, px, texScale } from '../core/units';
import { OLD_ART, pickTex, sheetInfo } from '../assets/v3';
import { npcPose, propFacing } from './facing';
import { darkScenery, inspectMarks, inspectStateName } from './inspect_hint';
import type { Facing } from '../types/data';
import { PRO_DOOR } from './ch2/prologue';
import { NPC_OBJ_TEX, ch2PropDefaults, ch2TimeOfDay, npcTexCandidates, objectPresent } from './ch2/objects';
import { ch2Decor, envDecor } from './ch2/decor';
import { isRedLamp } from './ch3/red_lamp';
import { gateDead, gateKept } from './ch3/pool';

/** 进存档的对象状态键（其余是运行时临时状态） */
const SAVED_KEYS = ['open', 'state', 'on', 'taken', 'revealed', 'done', 'burned', 'off_at', 'loaded', 'charges'];

export interface WObj {
  def: MapObject;
  s: Record<string, unknown>;
  defaults: Record<string, unknown>;
  sprite?: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
  /** 有自己状态图的调查点（电话亭等）另画一个"!"，叠在图上方（GDD #64：D8 来电时电话亭要有"!"） */
  bang?: Phaser.GameObjects.Image;
  /** NPC 当前朝向（静态 NPC 取地图属性 facing / facing_seq 第一个，默认朝下） */
  facing?: Facing;
  /** 运行时：闪烁剩余秒数、下一次闪的计时 */
  flicker: number;
  flickerPulse: number;
  /** 本帧刚亮起（叠影"脚下突然亮灯"） */
  justLit: boolean;
  markedUntil: number;
  occupants: string[];
  /** 噪音目标（铃）被打中后还要显示 ring 图的秒数 */
  ring?: number;
  /** 会走动的 NPC（看守）的当前位置；没有则用地图坐标 */
  pos?: { x: number; y: number };
}

export interface Circle { x: number; y: number; r: number; kind: 'lamp' | 'gate' | 'white_hole'; /** 矩形安全区（第三章池底的粉笔圈）：有它就按矩形判，r 只用来画调试圈 */ rect?: { l: number; t: number; w: number; h: number } }
/** 点在不在这块安全区里 */
export const inZone = (c: Circle, x: number, y: number): boolean => (c.rect ? x >= c.rect.l && y >= c.rect.t && x < c.rect.l + c.rect.w && y < c.rect.t + c.rect.h : Math.hypot(c.x - x, c.y - y) <= c.r);

interface MossCell { lit: number; open: number; regrow: number }

export const layerKey = (l: LayerId): 'real' | 'dark' => (l === 'layer_real' ? 'real' : 'dark');
export const otherLayer = (l: LayerId): LayerId => (l === 'layer_real' ? 'layer_dark' : 'layer_real');

/** 通用贴图 → 状态后缀 */
export const OWN_STATE: Record<string, string> = {
  obj_door_open: 'open', obj_door_closed: 'closed', obj_lamp_on: 'on', obj_lamp_off: 'off', obj_lamp_broken: 'broken',
  obj_switch_on: 'on', obj_switch_off: 'off', obj_noise_target: 'idle',
};
/** 噪音目标被石子打中后显示 ring 图的秒数 */
export const NOISE_RING_S = 1;

export class WorldMap {
  readonly id: string;
  readonly w: number;
  readonly h: number;
  readonly tile = TILE;
  readonly objects = new Map<string, WObj>();
  private tilemap!: Phaser.Tilemaps.Tilemap;
  private tilemapDark!: Phaser.Tilemaps.Tilemap;
  private tl: Record<string, Phaser.Tilemaps.TilemapLayer | null> = {};
  /** 整图背景（GDD §11 #54）：有就代替该层的地面/装饰瓦片显示，碰撞照旧读 collision 图层 */
  private bg: Record<'real' | 'dark', Phaser.GameObjects.Image | null> = { real: null, dark: null };
  private moss = new Map<number, MossCell>();
  private time = 0;

  constructor(private scene: Phaser.Scene, readonly parsed: ParsedMap, private state: GameState) {
    this.id = parsed.id;
    this.w = parsed.width;
    this.h = parsed.height;
    this.buildTilemap();
    this.buildBackgrounds();
    for (const def of parsed.objects) this.addObject(def);
    this.applyFlagStates();
    // 开关没写 on：按电路上的灯推断默认值（车库开关和开着的顶灯一致），存档差量也按这个默认算
    for (const o of this.objects.values()) {
      if (o.def.type !== 'switch' || 'on' in o.def.props || !o.def.props.circuit) continue;
      const lit = [...this.objects.values()].some((l) => l.def.type === 'lamp' && l.def.props.circuit === o.def.props.circuit && l.defaults.state === 'on');
      o.defaults.on = lit;
      if (!('on' in o.s)) o.s.on = lit;
    }
    parsed.tiles.dark_moss?.forEach((v, i) => { if (v >= 0) this.moss.set(i, { lit: 0, open: 0, regrow: 0 }); });
    this.blockers = parsed.triggers.filter((t) => t.type === 'blocker');
    this.sightTriggers = this.blockers.filter((t) => t.props.blocks_sight === true);
    this.sightObjects = parsed.objects.filter((o) => o.type !== 'blocker' && o.props.blocks_sight === true);
    // env 布景（暗面晾挂底片）：纯图，无碰撞，setView 按层显示
    for (const t of parsed.triggers) {
      if (t.type !== 'env') continue;
      for (const d of envDecor(t.id, (k) => this.scene.textures.exists(k))) {
        const img = this.scene.add.image((d.tx + 0.5) * TILE, (d.ty + 1) * TILE, d.key).setOrigin(0.5, 1).setScale(texScale(d.key));
        img.setDepth(img.y - px(8));
        this.envImgs.push({ img, layer: t.layer });
      }
    }
  }
  private envImgs: { img: Phaser.GameObjects.Image; layer: string }[] = [];
  private blockers: MapObject[] = [];
  /** 地图数据里标了 blocks_sight 的 blocker / 物件（第三章东门的集装箱、箱堆，隧道的铁门）：除了挡路还挡视线 */
  private sightTriggers: MapObject[] = [];
  private sightObjects: MapObject[] = [];

  get outdoor(): boolean { return !!this.parsed.props.outdoor; }
  get timeOfDay(): string { return ch2TimeOfDay(this.parsed.props, (f) => this.state.hasFlag(f)); }

  /** open_when_flag：flag 满足时对象状态变 open（汽水招牌 gate_main_street_soda） */
  applyFlagStates(view?: LayerId): void {
    for (const o of this.objects.values()) {
      const f = o.def.props.open_when_flag;
      const has = (x: string) => this.state.hasFlag(x);
      // 第三章通关：红光点全部失效；学校暗房那处留着
      if (gateDead(o.def.type, o.def.props, has)) { if (o.s.state !== 'dead') this.setObj(o.def.id, { state: 'dead' }, view); continue; }
      if ((f && has(String(f)) || gateKept(o.def.type, o.def.props, has)) && o.s.state !== 'open') this.setObj(o.def.id, { state: 'open' }, view);
    }
  }
  get displayName(): string { return String(this.parsed.props.display_name ?? this.id); }

  // ───────── 瓦片渲染 ─────────
  private buildTilemap(): void {
    const key = `tm_${this.id}`;
    if (!this.scene.cache.tilemap.exists(key)) {
      this.scene.cache.tilemap.add(key, { format: Phaser.Tilemaps.Formats.TILED_JSON, data: this.parsed.raw });
    }
    // 现实层和暗面层各用一份 tilemap：暗面层自动换成美术的 <tileset>_dark 图集（帧号一样，art/style_guide.md §6），
    // 这样关卡地图两层可以用同一套 tileset。没有 _dark 版的就用原图。
    this.tilemap = this.scene.make.tilemap({ key });
    this.tilemapDark = this.scene.make.tilemap({ key });
    const texFor = (name: string, i: number, dark: boolean): string => {
      if (dark && this.scene.textures.exists(`${name}_dark`)) return `${name}_dark`;
      if (this.scene.textures.exists(name)) return name;
      return i === 0 ? 'tiles_real' : 'tiles_dark';
    };
    const addSets = (tm: Phaser.Tilemaps.Tilemap, dark: boolean) => tm.tilesets
      .map((ts, i) => (ts.name ? tm.addTilesetImage(ts.name, texFor(ts.name, i, dark)) : null))
      .filter((t): t is Phaser.Tilemaps.Tileset => !!t);
    const setsReal = addSets(this.tilemap, false);
    const setsDark = addSets(this.tilemapDark, true);
    for (const name of ['real_ground', 'real_deco', 'dark_ground', 'dark_deco', 'dark_moss']) {
      const dark = name.startsWith('dark');
      const tm = dark ? this.tilemapDark : this.tilemap;
      if (!tm.getLayer(name)) { this.tl[name] = null; continue; }
      const l = tm.createLayer(name, dark ? setsDark : setsReal, 0, 0);
      // 旧地图是 16 像素格：瓦片放大到运行时网格（过渡用，V3 地图 = 1 倍）
      if (l) l.setScale(this.parsed.tile / this.parsed.src_tile).setDepth(name.endsWith('moss') ? 1 : name.endsWith('deco') ? 0.5 : 0);
      this.tl[name] = l;
    }
  }

  /**
   * 背景图：manifest 的 bg_<map_id>_real / _dark。尺寸应 = 地图格数 × 24，不一致时拉伸并警告。
   * 背景按地图加载（src/assets/bg_stream.ts）：贴图晚到时 GameScene 再调一次，只补还没建的层；返回是否补了新层。
   */
  buildBackgrounds(): boolean {
    const W = this.w * TILE, H = this.h * TILE;
    let added = false;
    for (const lk of ['real', 'dark'] as const) {
      if (this.bg[lk]) continue;
      let key = OLD_ART ? undefined : bgKeys(this.id, lk).find((k) => this.scene.textures.exists(k));
      if (!key && bgTestForced() && !OLD_ART) key = this.makeTestBackground(lk);
      if (!key) continue;
      const img = this.scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(-1);
      // 素材每格 64 像素，世界里按 manifest 的 display（= 格数 × 16）贴；没有 display 的按地图尺寸拉伸
      const d = displaySize(key);
      if (d && (Math.abs(d.w - W) > 0.5 || Math.abs(d.h - H) > 0.5)) {
        console.warn(`[world] 背景 ${key} 的 display 是 ${d.w}×${d.h}，地图应为 ${W}×${H}（${this.w}×${this.h} 格 × ${TILE}），按地图尺寸显示`);
      }
      img.setDisplaySize(W, H);
      this.bg[lk] = img;
      added = true;
    }
    return added;
  }

  /** ?bgtest：按碰撞图层画一张测试背景（渐变底 + 24 格网格 + 墙格），用来核对背景和碰撞是否对齐 */
  private makeTestBackground(lk: 'real' | 'dark'): string {
    const key = `bg_test_${this.id}_${lk}`;
    if (this.scene.textures.exists(key)) return key;
    const W = this.w * TILE, H = this.h * TILE;
    const tex = this.scene.textures.createCanvas(key, W, H)!;
    const g = tex.getContext();
    const grad = g.createLinearGradient(0, 0, W, H);
    if (lk === 'real') { grad.addColorStop(0, '#3a4a5a'); grad.addColorStop(1, '#5a4a3a'); }
    else { grad.addColorStop(0, '#101828'); grad.addColorStop(1, '#281018'); }
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    const col = this.parsed.tiles[`${lk}_collision`];
    g.fillStyle = lk === 'real' ? 'rgba(20,20,20,0.75)' : 'rgba(0,0,0,0.8)';
    if (col) col.forEach((v, i) => { if (v >= 0) g.fillRect((i % this.w) * TILE, Math.floor(i / this.w) * TILE, TILE, TILE); });
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1;
    for (let x = 0; x <= W; x += TILE) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); g.stroke(); }
    for (let y = 0; y <= H; y += TILE) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.font = '10px monospace';
    g.fillText(`BGTEST ${this.id} ${lk} ${W}x${H}`, 4, 12);
    tex.refresh();
    return key;
  }

  /** 该层是否用整图背景 */
  hasBackground(view: LayerId): boolean { return !!this.bg[layerKey(view)]; }

  /** 视图层：显示哪一层；overlay = 窥视时叠加的另一层（30% 透明） */
  setView(view: LayerId, overlay: LayerId | null = null, overlayAlpha = 0.3): void {
    for (const [name, l] of Object.entries(this.tl)) {
      if (!l) continue;
      const lk = name.startsWith('real') ? 'layer_real' : 'layer_dark';
      // 有整图背景的层：地面/装饰瓦片不显示（感光苔会变化，仍然画在背景上）
      if (this.bg[layerKey(lk)] && !name.endsWith('moss')) { l.setVisible(false); continue; }
      if (lk === view) { l.setVisible(true).setAlpha(1).setDepth(name.endsWith('moss') ? 1 : name.endsWith('deco') ? 0.5 : 0); }
      else if (lk === overlay) { l.setVisible(true).setAlpha(overlayAlpha).setDepth(9000); }
      else l.setVisible(false);
    }
    for (const lk of ['layer_real', 'layer_dark'] as LayerId[]) {
      const b = this.bg[layerKey(lk)];
      if (!b) continue;
      if (lk === view) b.setVisible(true).setAlpha(1).setDepth(-1);
      else if (lk === overlay) b.setVisible(true).setAlpha(overlayAlpha).setDepth(8999);
      else b.setVisible(false);
    }
    for (const o of this.objects.values()) this.refreshSprite(o, view);
    for (const e of this.envImgs) e.img.setVisible(e.layer === 'both' || e.layer === layerKey(view));
  }

  // ───────── 对象 ─────────
  private addObject(def: MapObject): void {
    const p = def.props;
    ch2PropDefaults(def.id, p);
    const defaults: Record<string, unknown> = {};
    if ('open' in p) defaults.open = !!p.open;
    if ('state' in p) defaults.state = p.state;
    if ('on' in p) defaults.on = !!p.on;
    if (isRedLamp(def)) defaults.charges = Number(p.charges ?? 1);
    if (def.type === 'pickup') defaults.taken = false;
    if (p.hidden) defaults.revealed = false;
    const diff = this.state.objectDiff(this.id, def.id) ?? {};
    const o: WObj = { def, s: { ...defaults, ...diff }, defaults, flicker: 0, flickerPulse: 0, justLit: false, markedUntil: 0, occupants: [] };
    if (def.type === 'prop') {
      // 第二章状态物件（货车、桥上的大团、椅子）：可能要播动画，用 Sprite
      o.sprite = this.scene.add.sprite(def.x, def.y, 'obj_inspect').setVisible(false);
    } else if (!['spawn', 'monster', 'npc'].includes(def.type)) {
      o.sprite = this.scene.add.image(def.x, def.y, 'obj_inspect').setOrigin(0.5, 0.5).setScale(texScale('obj_inspect'));
    }
    if (def.type === 'npc') {
      const npcId = String(p.npc ?? def.id);
      const cand = npcTexCandidates(npcId, DATA.characters[npcId]?.sprite); // npc_fenn_aide → spr_fenn_aide（美术出图后直接生效，没图时灰块）
      const own = NPC_OBJ_TEX[def.id];
      if (own) cand.unshift(own); // 同一种 npc 的几个人各用各的配色
      const tex = pickTex(this.scene, cand.find((k) => this.scene.textures.exists(k)) ?? 'spr_npc_generic');
      o.sprite = this.scene.add.sprite(def.x, def.y + px(8), tex).setOrigin(0.5, 1).setScale(texScale(tex));
      o.facing = propFacing(p);
      this.poseNpc(o, o.facing, false);
    }
    this.objects.set(def.id, o);
  }

  obj(id: string): WObj | undefined { return this.objects.get(id); }

  /**
   * NPC 朝向和走路动画：有 <key>_walk_<dir> / <key>_idle_<dir> 动画就播；没动画但是 5×4 精灵表就取该朝向第 0 帧；
   * 单帧图（现在的 spr_npc_*_c）什么都不做。贴图 key 不变，所以 refreshSprite 的 npc 分支不受影响。
   */
  poseNpc(o: WObj, facing: Facing, moving: boolean): void {
    const sp = o.sprite;
    if (!sp || !(sp instanceof Phaser.GameObjects.Sprite)) return;
    o.facing = facing;
    const key = sp.texture.key;
    const { frames, columns } = sheetInfo(this.scene, key);
    const pose = npcPose(key, facing, moving, (k) => this.scene.anims.exists(k), frames, columns);
    if (pose.kind === 'anim') { if (sp.anims.currentAnim?.key !== pose.key || !sp.anims.isPlaying) sp.play(pose.key, true); }
    else if (pose.kind === 'frame') { if (sp.anims.isPlaying) sp.stop(); if (sp.frame.name !== String(pose.frame)) sp.setFrame(pose.frame); }
  }

  /** 修改对象状态，并把与默认值不同的部分写进存档差量 */
  setObj(id: string, patch: Record<string, unknown>, view?: LayerId): void {
    const o = this.objects.get(id);
    if (!o) { console.warn(`[world] 没有对象 ${id}`); return; }
    const wasLit = this.lampLit(o);
    Object.assign(o.s, patch);
    if (!wasLit && this.lampLit(o)) o.justLit = true;
    const diff: Record<string, unknown> = {};
    for (const k of SAVED_KEYS) if (k in o.s && o.s[k] !== o.defaults[k]) diff[k] = o.s[k];
    this.state.setObjectDiff(this.id, id, diff);
    if (view) this.refreshSprite(o, view);
  }

  /** 只看 requires_flag / skip_if_flag（不看层） */
  flagPresent(o: WObj): boolean {
    return !(o.def.props.requires_flag || o.def.props.skip_if_flag) || objectPresent(o.def.type, o.def.props, (f) => this.state.hasFlag(f));
  }

  /** 触发区层对象（blocker / env / call_zone / trigger）是否按 flag 存在 */
  triggerPresent(t: MapObject): boolean {
    return objectPresent(t.type, t.props, (f) => this.state.hasFlag(f));
  }

  existsIn(o: WObj, layer: LayerId): boolean {
    // 第二章：requires_flag / skip_if_flag 门控（ch2 §9.3，关卡 #11）
    if ((o.def.props.requires_flag || o.def.props.skip_if_flag) && !objectPresent(o.def.type, o.def.props, (f) => this.state.hasFlag(f))) return false;
    const l = o.def.layer;
    return l === 'both' || l === layerKey(layer);
  }

  /** 调查点"!"要不要画（GameScene 按分级和"互动提示"设置决定，GDD #64）；没设就都画 */
  bangFor: ((o: WObj) => boolean) | null = null;

  isRevealed(o: WObj): boolean { return !o.def.props.hidden || !!o.s.revealed; }

  private lampLit(o: WObj): boolean {
    if (o.def.type !== 'lamp' && o.def.type !== 'lamp_faulty') return false;
    return o.s.state === 'on';
  }

  refreshSprite(o: WObj, view: LayerId): void {
    const sp = o.sprite;
    if (!sp) return;
    const t = o.def.type;
    let tex = 'obj_inspect';
    let visible = this.existsIn(o, view) && this.isRevealed(o);
    const base = visible;
    const scenery = t === 'inspect' && this.isRevealed(o) && darkScenery(this.existsIn(o, view), view, !!this.inspectStateTex(o, view)?.endsWith('_dark'));
    let bangWant = false;
    // 第二章物件状态图（信号灯、汽水招牌、路障、椅子、休息点、桥上的大团）
    const deco = ch2Decor({
      id: o.def.id, type: t, state: t === 'door_pry' ? (o.s.open ? 'open' : 'closed') : o.s.state, present: this.flagPresent(o), dark: view === 'layer_dark',
      hasFlag: (f) => this.state.hasFlag(f), hasTex: (k) => this.scene.textures.exists(k), transition: (o.s.transition as string | undefined) ?? null,
    });
    if (deco) {
      if (sp.texture.key !== deco.key) sp.setTexture(deco.key).setScale(texScale(deco.key));
      if (deco.anchor === 'bottom') sp.setOrigin(0.5, 1).setPosition(o.def.x, o.def.y + px(8));
      else if (deco.anchor === 'tl') sp.setOrigin(0, 0).setPosition(deco.at![0] * TILE, deco.at![1] * TILE);
      else sp.setOrigin(0.5, 0.5).setPosition(deco.at![0] * TILE, deco.at![1] * TILE);
      if (sp instanceof Phaser.GameObjects.Sprite) {
        if (deco.anim && this.scene.anims.exists(deco.anim)) { if (sp.anims.currentAnim?.key !== deco.anim) sp.play(deco.anim, true); }
        else if (sp.anims.isPlaying) sp.stop();
      }
      // 路障 _gone 图在对象"不存在"（车撤走）后仍要画；其余跟随对象可见性
      const show = o.def.id === 'blocker_main_van_a' ? view === 'layer_real' : base;
      sp.setVisible(show).setDepth(deco.anchor === 'tl' ? sp.y + sp.displayHeight - px(8) : sp.y - px(8));
      // 桥上大团是布景级的庞然大物：画在暗面遮罩（10000）之上、半透明，不靠手电也看得见轮廓
      if (o.def.id === 'monster_bridge_mass') sp.setDepth(10000.5).setAlpha(0.6);
      o.bang?.setVisible(false);
      return;
    }
    // 第二章序章的门和应急灯由 scenes/ch2_prologue_live.ts 画
    if (t === 'prop' || o.def.id === PRO_DOOR || o.def.id.startsWith('lamp_prologue_alarm_')) { sp.setVisible(false); return; }
    switch (t) {
      case 'gate':
        if (isRedLamp(o.def)) { this.lampSprite(o, sp, visible); return; }
        tex = view === 'layer_dark' ? 'obj_gate_dark' : o.s.state === 'open' || o.s.state === 'unstable' ? 'obj_gate' : 'obj_gate_broken'; break;
      case 'lamp': case 'lamp_faulty': {
        const st = String(o.s.state);
        tex = st === 'on' || (st === 'faulty' && o.flicker > 0 && Math.floor(this.time * 8) % 2 === 0) ? 'obj_lamp_on' : st === 'broken' ? 'obj_lamp_broken' : 'obj_lamp_off';
        break;
      }
      case 'switch': tex = o.s.on ? 'obj_switch_on' : 'obj_switch_off'; break;
      case 'door': tex = o.s.open ? 'obj_door_open' : 'obj_door_closed'; break;
      case 'hide_spot': tex = 'obj_hide_spot'; break;
      case 'pickup': tex = 'obj_pickup'; visible &&= !o.s.taken; break;
      case 'pebble_pile': tex = 'obj_pebble_pile'; break;
      case 'noise_target': tex = 'obj_noise_target'; break;
      // 调查点：有自己的状态图（D5 擦拭 / 翻页 / 开合，st_<id>_<state>）就一直显示它，否则按分级决定画不画"!"
      case 'inspect': tex = 'obj_inspect'; bangWant = this.bangFor ? this.bangFor(o) : true; visible = inspectMarks(base, this.inspectStateTex(o, view) !== null, bangWant).sprite || scenery; break;
      case 'npc': tex = sp.texture.key; break;
      case 'device': tex = 'obj_device'; break;
      case 'door_locked': tex = o.s.open ? 'obj_door_open' : 'obj_door_closed'; break;
      default: visible = false;
    }
    // 每个物件自己的状态图（GDD §11 #58）：st_<物件id>_<open|closed|on|off|broken>，暗面优先 _dark；底边中点对齐物件格子的下沿
    const own = t !== 'npc' ? this.ownStateTex(o, tex, view) : null;
    if (own) {
      if (sp.texture.key !== own) {
        // manifest 写了 origin 就以格子中心为锚点（吊灯光晕可以向四周铺开）；没写就底边中点对齐格子下沿
        const org = (this.scene.registry.get('manifest') as Manifest | null)?.byKey.get(own)?.origin;
        sp.setTexture(own).setScale(texScale(own));
        if (org) sp.setOrigin(org[0], org[1]).setPosition(o.def.x, o.def.y);
        // 噪音目标（体育馆铃）是壁挂的：物件格在墙脚下，图往上挪一格挂到墙上
        else sp.setOrigin(0.5, 1).setPosition(o.def.x, o.def.y + (t === 'noise_target' ? -px(8) : px(8)));
      }
    } else if (t !== 'npc') {
      tex = pickTex(this.scene, tex);
      if (sp.texture.key !== tex) sp.setTexture(tex).setScale(texScale(tex)).setOrigin(0.5, 0.5).setPosition(o.def.x, o.def.y);
    }
    sp.setVisible(visible);
    sp.setDepth(t === 'door' ? 2 : sp.y + (t === 'npc' ? 0 : -px(8)));
    // 状态图盖掉了"!"：另画一个在图的上方
    if (t === 'inspect' && inspectMarks(base, !!own, bangWant).bang) {
      const bt = pickTex(this.scene, 'obj_inspect');
      if (!o.bang) o.bang = this.scene.add.image(0, 0, bt).setOrigin(0.5, 1).setScale(texScale(bt));
      // 贴着图里第一行不透明像素（图上方常留透明空白），不悬在半空
      const top = sp.y - sp.displayHeight * sp.originY + sp.displayHeight * this.opaqueTop(own!);
      o.bang.setPosition(o.def.x, top - px(1)).setDepth(sp.depth + 1).setVisible(true);
    } else o.bang?.setVisible(false);
  }

  /** 红灯换乘的灯（第三章）：亮 / 灭两张图，两层共用 */
  private lampSprite(o: WObj, sp: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, visible: boolean): void {
    const key = `st_${o.def.id}_${o.s.state === 'on' ? 'on' : 'off'}`;
    const tex = this.scene.textures.exists(key) ? key : pickTex(this.scene, o.s.state === 'on' ? 'obj_gate' : 'obj_gate_broken');
    if (sp.texture.key !== tex) {
      const org = (this.scene.registry.get('manifest') as Manifest | null)?.byKey.get(tex)?.origin ?? [0.5, 0.5];
      sp.setTexture(tex).setScale(texScale(tex)).setOrigin(org[0], org[1]).setPosition(o.def.x, o.def.y);
    }
    sp.setVisible(visible).setDepth(sp.y - px(8));
  }

  private opaqueTopCache = new Map<string, number>();
  /** 贴图第一行不透明像素在高度上的比例（0 = 顶边）；读不到像素就当 0 */
  private opaqueTop(key: string): number {
    let v = this.opaqueTopCache.get(key);
    if (v !== undefined) return v;
    v = 0;
    try {
      const img = this.scene.textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      const w = img.width, h = img.height, c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true })!;
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, w, h).data;
      outer: for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 32) { v = y / h; break outer; }
    } catch { v = 0; }
    this.opaqueTopCache.set(key, v);
    return v;
  }

  /** 调查点的"!"现在画没画（状态图上方的另算） */
  bangShown(o: WObj, view: LayerId): boolean {
    return this.inspectStateTex(o, view) !== null ? !!o.bang?.visible : !!o.sprite?.visible;
  }

  /** 物件专属状态图的贴图名，没有就返回 null（继续用通用贴图） */
  /** 调查点的状态图（GDD #64 D5）：o.s.state 为 wiped / open / closed / p1… 且有 st_<id>_<state> 图 */
  private inspectStateTex(o: WObj, view: LayerId): string | null {
    if (o.def.type !== 'inspect') return null;
    // 没有状态时用 idle 图（电话亭：平时也用自己的图盖住背景里的电话亭，响铃时换 ring_a / ring_b 不跳）
    // 暗面布景（只属于现实层的物件）一律静止 idle（用户裁决：来电响铃时暗面电话亭不晃）
    const k = `st_${o.def.id}_${inspectStateName(o.s.state, view === 'layer_dark' && !this.existsIn(o, view))}`, tx = this.scene.textures;
    return view === 'layer_dark' && tx.exists(`${k}_dark`) ? `${k}_dark` : tx.exists(k) ? k : null;
  }

  private ownStateTex(o: WObj, generic: string, view: LayerId): string | null {
    const ins = this.inspectStateTex(o, view);
    if (ins) return ins;
    // 第二批 device（收音机 / 贴纸机）：美术按 device_type 出图 st_<device_type>_<状态>，几台共用
    const dtype = o.def.type === 'device' ? o.def.props.device_type : undefined;
    if (dtype === 'radio' || dtype === 'sticker_machine') {
      const k = `st_${dtype}_${dtype === 'radio' ? (o.s.state === 'off' ? 'off' : 'on') : o.s.state === 'dispense' ? 'dispense' : 'idle'}`;
      if (this.scene.textures.exists(k)) return k;
    }
    if (o.def.type === 'gate' && o.s.state === 'dead' && this.scene.textures.exists(`st_${o.def.id}_dead`)) return `st_${o.def.id}_dead`;
    const base = OWN_STATE[generic];
    if (!base) return null;
    // 坏掉的开关（电闸）用 broken 图、刚被打响的铃用 ring 图；没有这张图就退回 on/off/idle
    const special = o.def.type === 'switch' && o.s.state === 'broken' ? 'broken' : o.def.type === 'noise_target' && (o.ring ?? 0) > 0 ? 'ring' : null;
    const tx = this.scene.textures;
    for (const st of special ? [special, base] : [base]) {
      const k = `st_${o.def.id}_${st}`;
      if (view === 'layer_dark' && tx.exists(`${k}_dark`)) return `${k}_dark`;
      if (tx.exists(k)) return k;
    }
    return null;
  }

  // ───────── 碰撞 ─────────
  inBounds(tx: number, ty: number): boolean { return tx >= 0 && ty >= 0 && tx < this.w && ty < this.h; }

  tileSolid(layer: LayerId, tx: number, ty: number): boolean {
    if (!this.inBounds(tx, ty)) return true;
    const i = ty * this.w + tx;
    const col = this.parsed.tiles[`${layerKey(layer)}_collision`];
    if (col && col[i] >= 0) return true;
    if (layer === 'layer_dark') {
      const m = this.moss.get(i);
      if (m && m.open <= 0 && m.regrow <= 0) return true;
    }
    return false;
  }

  /** 动态阻挡：关着的门、NPC、躲藏点家具 */
  private objectSolid(layer: LayerId, tx: number, ty: number): boolean {
    return this.objectSolidExcept(layer, tx, ty, null);
  }

  /** 同上，但忽略某个对象（看守寻路时不被自己挡住） */
  objectSolidExcept(layer: LayerId, tx: number, ty: number, except: string | null): boolean {
    for (const o of this.objects.values()) {
      if (!this.existsIn(o, layer) || o.def.id === except) continue;
      const t = o.def.type;
      const solid = ((t === 'door' || t === 'door_locked') && !o.s.open) || t === 'hide_spot' || (t === 'npc' && layer === 'layer_real') || t === 'noise_target';
      if (!solid) continue;
      const ox = o.pos?.x ?? o.def.x, oy = o.pos?.y ?? o.def.y;
      if (Math.floor(ox / TILE) === tx && Math.floor(oy / TILE) === ty) return true;
    }
    return false;
  }

  solid(layer: LayerId, tx: number, ty: number): boolean {
    return this.tileSolid(layer, tx, ty) || this.objectSolid(layer, tx, ty) || this.blockerAt(layer, tx, ty);
  }

  /** 第二章 blocker 矩形（triggers 层）：存在时矩形内每格不可走；layer 缺省两层（关卡 README §3） */
  blockerAt(layer: LayerId, tx: number, ty: number): boolean {
    if (!this.blockers.length) return false;
    const cx = (tx + 0.5) * TILE, cy = (ty + 0.5) * TILE;
    for (const b of this.blockers) {
      if (b.layer !== 'both' && b.layer !== layerKey(layer)) continue;
      if (cx < b.left || cx >= b.left + b.w || cy < b.top || cy >= b.top + b.h) continue;
      if (this.triggerPresent(b)) return true;
    }
    return false;
  }

  /** 角色脚下碰撞盒（中心 x,y，半宽 hw，半高 hh）是否被挡 */
  boxBlocked(layer: LayerId, x: number, y: number, hw = 5, hh = 3): boolean {
    const x0 = Math.floor((x - hw) / TILE), x1 = Math.floor((x + hw - 0.01) / TILE);
    const y0 = Math.floor((y - hh) / TILE), y1 = Math.floor((y + hh - 0.01) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (this.solid(layer, tx, ty)) return true;
    return false;
  }

  /** 这一格有没有标了 blocks_sight 的东西。没标的 blocker（铁丝网、路障栏……）看得穿 */
  sightBlockerAt(layer: LayerId, tx: number, ty: number): boolean {
    const cx = (tx + 0.5) * TILE, cy = (ty + 0.5) * TILE;
    for (const b of this.sightTriggers) {
      if (b.layer !== 'both' && b.layer !== layerKey(layer)) continue;
      if (cx >= b.left && cx < b.left + b.w && cy >= b.top && cy < b.top + b.h && this.triggerPresent(b)) return true;
    }
    for (const d of this.sightObjects) {
      if (Math.floor(d.x / TILE) !== tx || Math.floor(d.y / TILE) !== ty) continue;
      const o = this.objects.get(d.id);
      if (o && this.existsIn(o, layer)) return true;
    }
    return false;
  }

  /** 沿直线采样，看两点之间有没有东西挡视线：墙，或标了 blocks_sight 的东西（两头自己站的那格不算，免得标记不了门本身） */
  lineClear(layer: LayerId, a: Pt, b: Pt): boolean {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.ceil(d / 4);
    const cell = (p: Pt) => Math.floor(p.y / TILE) * this.w + Math.floor(p.x / TILE);
    const ca = cell(a), cb = cell(b);
    for (let i = 1; i < n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n, y = a.y + ((b.y - a.y) * i) / n;
      const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE), c = ty * this.w + tx;
      if (this.tileSolid(layer, tx, ty) || (c !== ca && c !== cb && this.sightBlockerAt(layer, tx, ty))) return false;
    }
    return true;
  }

  nearestFree(layer: LayerId, p: Pt, radius = 3): Pt {
    const t = nearestPassable(this.w, this.h, (x, y) => !this.solid(layer, x, y), { x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) }, radius);
    return t ? { x: t.x * TILE + HALF_TILE, y: t.y * TILE + HALF_TILE } : p;
  }

  noisyAt(x: number, y: number): boolean {
    const n = this.parsed.tiles.noisy;
    if (!n) return false;
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    return this.inBounds(tx, ty) && n[ty * this.w + tx] >= 0;
  }

  // ───────── 光与安全区（systems §3.3） ─────────
  /** 某层里稳定的光源（安全区）。闪烁的灯、手电不算。 */
  safeZones(layer: LayerId): Circle[] {
    const out: Circle[] = [];
    for (const o of this.objects.values()) {
      const t = o.def.type;
      const r = Number(o.def.props.radius ?? px(48));
      if ((t === 'lamp' || t === 'lamp_faulty') && o.s.state === 'on') {
        if (this.existsIn(o, layer)) out.push({ x: o.def.x, y: o.def.y, r, kind: 'lamp' });
        else if (layer === 'layer_dark' && o.def.sync === 'real_to_dark') out.push({ x: o.def.x, y: o.def.y, r, kind: 'white_hole' });
      }
      if (t === 'gate' && (o.s.state === 'open' || o.s.state === 'unstable' || (o.s.state === 'on' && isRedLamp(o.def) && this.existsIn(o, layer)))) {
        out.push({ x: o.def.x, y: o.def.y, r: DATA.tuning.gate.radius, kind: 'gate' });
      }
      if (t === 'safe_zone' && this.existsIn(o, layer)) out.push({ x: o.def.x, y: o.def.y, r, kind: 'white_hole' });
    }
    for (const z of this.parsed.triggers) {
      if (z.type !== 'safe_zone' || (z.props.layer === 'dark') !== (layer === 'layer_dark') || !this.triggerPresent(z)) continue;
      out.push({ x: z.left + z.w / 2, y: z.top + z.h / 2, r: Math.min(z.w, z.h) / 2, kind: 'white_hole', rect: { l: z.left, t: z.top, w: z.w, h: z.h } });
    }
    return out;
  }

  isSafe(layer: LayerId, x: number, y: number, zones = this.safeZones(layer)): boolean {
    return zones.some((c) => inZone(c, x, y));
  }

  // ───────── 感光苔（systems §3.4） ─────────
  /** lit(x,y,mode) 返回该格是否被照到、照的模式 */
  updateMoss(dt: number, lit: (x: number, y: number) => 'none' | 'normal' | 'focus', occupied: (tx: number, ty: number) => boolean, onPush: (tx: number, ty: number) => void): void {
    const T = DATA.tuning;
    const zones = this.safeZones('layer_dark');
    for (const [i, m] of this.moss) {
      const tx = i % this.w, ty = Math.floor(i / this.w);
      const cx = tx * TILE + HALF_TILE, cy = ty * TILE + HALF_TILE;
      if (zones.some((c) => inZone(c, cx, cy))) { m.open = T.moss.open_time; m.regrow = 0; continue; }
      const l = lit(cx, cy);
      if (m.open > 0) {
        m.open -= dt;
        if (m.open <= 0) m.regrow = T.moss.regrow_time;
      } else if (m.regrow > 0) {
        m.regrow -= dt;
        if (m.regrow <= 0 && occupied(tx, ty)) onPush(tx, ty);
      } else if (l !== 'none') {
        m.lit += dt;
        if (m.lit >= (l === 'focus' ? T.flashlight.focus.moss_time : T.flashlight.normal.moss_time)) { m.open = T.moss.open_time; m.lit = 0; }
      } else m.lit = Math.max(0, m.lit - dt);
      const tile = this.tl.dark_moss?.getTileAt(tx, ty);
      if (tile) tile.setAlpha(m.open > 0 ? 0.15 : m.regrow > 0 ? 0.55 : 1);
    }
  }

  /** 每帧：灯的闪烁计时（引诱脉冲由回调发出） */
  update(dt: number, view: LayerId, onFlickerPulse: (o: WObj) => void): void {
    this.time += dt;
    for (const o of this.objects.values()) {
      if (o.flicker > 0) {
        o.flicker -= dt;
        o.flickerPulse -= dt;
        if (o.flickerPulse <= 0) { o.flickerPulse = 1.0; onFlickerPulse(o); }
        this.refreshSprite(o, view);
        if (o.flicker <= 0) this.refreshSprite(o, view);
      }
      if (o.ring && o.ring > 0) {
        o.ring -= dt;
        if (o.ring <= 0) { o.ring = 0; this.refreshSprite(o, view); }
      }
    }
  }

  /** 每步结束时清掉"刚亮起"标记（叠影读完之后） */
  clearJustLit(): void { for (const o of this.objects.values()) o.justLit = false; }

  /** 开关所控电路：同一 circuit 的灯同时开关（坏灯不受影响） */
  setCircuit(circuit: string, on: boolean, view: LayerId): void {
    for (const o of this.objects.values()) {
      if ((o.def.type === 'lamp') && o.def.props.circuit === circuit && o.s.state !== 'broken') {
        this.setObj(o.def.id, { state: on ? 'on' : 'off' }, view);
      }
    }
  }

  /** 运行时加一个对象（剧情：露丝拿出的坏相机等）。状态同样进存档差量 */
  addRuntimeObject(def: MapObject, view: LayerId): WObj {
    if (!this.objects.has(def.id)) this.addObject(def);
    const o = this.objects.get(def.id)!;
    this.refreshSprite(o, view);
    return o;
  }

  removeObject(id: string): void {
    const o = this.objects.get(id);
    o?.sprite?.destroy();
    o?.bang?.destroy();
    this.objects.delete(id);
  }

  spawn(id: string): Pt | null {
    const s = this.parsed.objects.find((o) => o.type === 'spawn' && (o.props.spawn_id === id || o.id === id))
      ?? this.parsed.objects.find((o) => o.id === id); // 也接受任意对象 ID（调试传送用）
    if (!s) return null;
    return s.type === 'spawn' ? { x: s.x, y: s.y } : this.nearestFree('layer_real', { x: s.x, y: s.y + TILE }, 3);
  }

  destroy(): void {
    for (const o of this.objects.values()) { o.sprite?.destroy(); o.bang?.destroy(); }
    this.bg.real?.destroy(); this.bg.dark?.destroy();
    for (const e of this.envImgs) e.img.destroy();
    this.tilemap.destroy();
    this.tilemapDark.destroy();
  }
}
