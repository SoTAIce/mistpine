// 运行时地图：两层瓦片、碰撞、对象状态（带存档差量）、安全区、感光苔。
import Phaser from 'phaser';
import type { LayerId } from '../types/data';
import type { GameState } from '../core/state';
import type { MapObject, ParsedMap } from '../world/tiled';
import { nearestPassable, type Pt } from '../world/pathfinding';
import { DATA } from '../data';
import type { Manifest } from '../assets/manifest';

/**
 * 不能放进 16×16 瓦片层的高对象（例如 16×32 的晾挂底片），由程序当对象精灵画在对应地图对象的位置，
 * 代替通用的"调查"标记。idle = 调查过之后的动画，active = 还没调查时的高亮动画（"可贴近查看"）。
 * 精灵底边对齐对象所在格的底边，深度按底边排序，角色走到它前面/后面会正确遮挡。
 */
const OBJECT_SPRITES: Record<string, { key: string; idle: string; active: string; doneAlpha?: number }> = {
  inspect_school_dark_hanging_film: {
    key: 'tiles_dark_hanging_film',
    idle: 'tiles_dark_hanging_film_sway',
    active: 'tiles_dark_hanging_film_sway_highlight',
    doneAlpha: 0.85,
  },
};

/** 进存档的对象状态键（其余是运行时临时状态） */
const SAVED_KEYS = ['open', 'state', 'on', 'taken', 'revealed', 'done', 'burned'];

export interface WObj {
  def: MapObject;
  s: Record<string, unknown>;
  defaults: Record<string, unknown>;
  sprite?: Phaser.GameObjects.Image;
  /** 对象精灵（OBJECT_SPRITES）：有它时不画通用标记 */
  deco?: Phaser.GameObjects.Sprite;
  /** 对象精灵的微光副本：画在黑暗遮罩上面，还没调查时在暗处也隐约看得见 */
  decoGlow?: Phaser.GameObjects.Sprite;
  /** 运行时：闪烁剩余秒数、下一次闪的计时 */
  flicker: number;
  flickerPulse: number;
  /** 本帧刚亮起（叠影"脚下突然亮灯"） */
  justLit: boolean;
  markedUntil: number;
  occupants: string[];
  /** 会走动的 NPC（看守）的当前位置；没有则用地图坐标 */
  pos?: { x: number; y: number };
}

export interface Circle { x: number; y: number; r: number; kind: 'lamp' | 'gate' | 'white_hole' }

interface MossCell { lit: number; open: number; regrow: number }

export const layerKey = (l: LayerId): 'real' | 'dark' => (l === 'layer_real' ? 'real' : 'dark');
export const otherLayer = (l: LayerId): LayerId => (l === 'layer_real' ? 'layer_dark' : 'layer_real');

export class WorldMap {
  readonly id: string;
  readonly w: number;
  readonly h: number;
  readonly tile = 16;
  readonly objects = new Map<string, WObj>();
  private tilemap!: Phaser.Tilemaps.Tilemap;
  private tilemapDark!: Phaser.Tilemaps.Tilemap;
  private tl: Record<string, Phaser.Tilemaps.TilemapLayer | null> = {};
  private moss = new Map<number, MossCell>();
  private time = 0;

  constructor(private scene: Phaser.Scene, readonly parsed: ParsedMap, private state: GameState) {
    this.id = parsed.id;
    this.w = parsed.width;
    this.h = parsed.height;
    this.buildTilemap();
    for (const def of parsed.objects) this.addObject(def);
    parsed.tiles.dark_moss?.forEach((v, i) => { if (v >= 0) this.moss.set(i, { lit: 0, open: 0, regrow: 0 }); });
  }

  get outdoor(): boolean { return !!this.parsed.props.outdoor; }
  get timeOfDay(): string { return String(this.parsed.props.time_of_day ?? 'noon'); }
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
      if (l) l.setDepth(name.endsWith('moss') ? 1 : name.endsWith('deco') ? 0.5 : 0);
      this.tl[name] = l;
    }
  }

  /** 视图层：显示哪一层；overlay = 窥视时叠加的另一层（30% 透明） */
  setView(view: LayerId, overlay: LayerId | null = null, overlayAlpha = 0.3): void {
    for (const [name, l] of Object.entries(this.tl)) {
      if (!l) continue;
      const lk = name.startsWith('real') ? 'layer_real' : 'layer_dark';
      if (lk === view) { l.setVisible(true).setAlpha(1).setDepth(name.endsWith('moss') ? 1 : 0); }
      else if (lk === overlay) { l.setVisible(true).setAlpha(overlayAlpha).setDepth(9000); }
      else l.setVisible(false);
    }
    for (const o of this.objects.values()) this.refreshSprite(o, view);
  }

  // ───────── 对象 ─────────
  private addObject(def: MapObject): void {
    const p = def.props;
    const defaults: Record<string, unknown> = {};
    if ('open' in p) defaults.open = !!p.open;
    if ('state' in p) defaults.state = p.state;
    if ('on' in p) defaults.on = !!p.on;
    if (def.type === 'pickup') defaults.taken = false;
    if (p.hidden) defaults.revealed = false;
    const diff = this.state.objectDiff(this.id, def.id) ?? {};
    const o: WObj = { def, s: { ...defaults, ...diff }, defaults, flicker: 0, flickerPulse: 0, justLit: false, markedUntil: 0, occupants: [] };
    if (!['spawn', 'monster', 'npc'].includes(def.type)) {
      o.sprite = this.scene.add.image(def.x, def.y, 'obj_inspect').setOrigin(0.5, 0.5);
    }
    const ds = OBJECT_SPRITES[def.id];
    if (ds && this.scene.textures.exists(ds.key)) {
      const m = this.scene.registry.get('manifest') as Manifest | null;
      const [ox, oy] = m?.byKey.get(ds.key)?.origin ?? [0.5, 0];
      const fh = this.scene.textures.getFrame(ds.key, 0)?.height ?? 32;
      const bottom = Math.floor(def.y / 16) * 16 + 16;
      o.deco = this.scene.add.sprite(def.x, bottom - fh * (1 - oy), ds.key, 0).setOrigin(ox, oy).setDepth(bottom - 1);
      o.decoGlow = this.scene.add.sprite(o.deco.x, o.deco.y, ds.key, 0).setOrigin(ox, oy).setDepth(10000.5)
        .setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.28);
    }
    if (def.type === 'npc') {
      const npcId = String(p.npc ?? def.id);
      const cand = [`spr_${npcId}`, DATA.characters[npcId]?.sprite, `spr_${npcId.replace(/^(npc|char)_/, '')}`].filter(Boolean) as string[];
      const tex = cand.find((k) => this.scene.textures.exists(k)) ?? 'spr_npc_generic';
      o.sprite = this.scene.add.image(def.x, def.y + 8, tex).setOrigin(0.5, 1);
    }
    this.objects.set(def.id, o);
  }

  obj(id: string): WObj | undefined { return this.objects.get(id); }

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
    else if (o.deco) this.refreshDeco(o, this.lastView);
  }

  existsIn(o: WObj, layer: LayerId): boolean {
    const l = o.def.layer;
    return l === 'both' || l === layerKey(layer);
  }

  isRevealed(o: WObj): boolean { return !o.def.props.hidden || !!o.s.revealed; }

  private lampLit(o: WObj): boolean {
    if (o.def.type !== 'lamp' && o.def.type !== 'lamp_faulty') return false;
    return o.s.state === 'on';
  }

  refreshSprite(o: WObj, view: LayerId): void {
    if (o.deco) this.refreshDeco(o, view);
    const sp = o.sprite;
    if (!sp) return;
    const t = o.def.type;
    let tex = 'obj_inspect';
    let visible = this.existsIn(o, view) && this.isRevealed(o);
    switch (t) {
      case 'gate': tex = view === 'layer_dark' ? 'obj_gate_dark' : o.s.state === 'open' || o.s.state === 'unstable' ? 'obj_gate' : 'obj_gate_broken'; break;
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
      case 'inspect': tex = 'obj_inspect'; break;
      case 'npc': tex = sp.texture.key; break;
      case 'device': tex = 'obj_device'; break;
      case 'door_locked': tex = o.s.open ? 'obj_door_open' : 'obj_door_closed'; break;
      default: visible = false;
    }
    if (t !== 'npc' && sp.texture.key !== tex) sp.setTexture(tex);
    if (o.deco) visible = false;
    sp.setVisible(visible);
    sp.setDepth(t === 'door' ? 2 : sp.y + (t === 'npc' ? 0 : -8));
  }

  private lastView: LayerId = 'layer_real';
  private refreshDeco(o: WObj, view: LayerId): void {
    this.lastView = view;
    const d = o.deco!, ds = OBJECT_SPRITES[o.def.id];
    const visible = this.existsIn(o, view) && this.isRevealed(o);
    const done = !!o.s.done;
    d.setVisible(visible);
    o.decoGlow?.setVisible(visible && !done);
    if (!visible) { d.anims.pause(); o.decoGlow?.anims.pause(); return; }
    const anim = done ? ds.idle : ds.active;
    for (const sp of [d, done ? null : o.decoGlow]) {
      if (!sp || !this.scene.anims.exists(anim)) continue;
      if (sp.anims.currentAnim?.key !== anim) sp.play(anim);
      else if (sp.anims.isPaused) sp.anims.resume();
    }
    d.setAlpha(done ? ds.doneAlpha ?? 1 : 1);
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
      if (Math.floor(ox / 16) === tx && Math.floor(oy / 16) === ty) return true;
    }
    return false;
  }

  solid(layer: LayerId, tx: number, ty: number): boolean {
    return this.tileSolid(layer, tx, ty) || this.objectSolid(layer, tx, ty);
  }

  /** 角色脚下碰撞盒（中心 x,y，半宽 hw，半高 hh）是否被挡 */
  boxBlocked(layer: LayerId, x: number, y: number, hw = 5, hh = 3): boolean {
    const x0 = Math.floor((x - hw) / 16), x1 = Math.floor((x + hw - 0.01) / 16);
    const y0 = Math.floor((y - hh) / 16), y1 = Math.floor((y + hh - 0.01) / 16);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (this.solid(layer, tx, ty)) return true;
    return false;
  }

  /** 沿直线采样，看两点之间有没有墙（视线） */
  lineClear(layer: LayerId, a: Pt, b: Pt): boolean {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.ceil(d / 4);
    for (let i = 1; i < n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n, y = a.y + ((b.y - a.y) * i) / n;
      if (this.tileSolid(layer, Math.floor(x / 16), Math.floor(y / 16))) return false;
    }
    return true;
  }

  nearestFree(layer: LayerId, p: Pt, radius = 3): Pt {
    const t = nearestPassable(this.w, this.h, (x, y) => !this.solid(layer, x, y), { x: Math.floor(p.x / 16), y: Math.floor(p.y / 16) }, radius);
    return t ? { x: t.x * 16 + 8, y: t.y * 16 + 8 } : p;
  }

  noisyAt(x: number, y: number): boolean {
    const n = this.parsed.tiles.noisy;
    if (!n) return false;
    const tx = Math.floor(x / 16), ty = Math.floor(y / 16);
    return this.inBounds(tx, ty) && n[ty * this.w + tx] >= 0;
  }

  // ───────── 光与安全区（systems §3.3） ─────────
  /** 某层里稳定的光源（安全区）。闪烁的灯、手电不算。 */
  safeZones(layer: LayerId): Circle[] {
    const out: Circle[] = [];
    for (const o of this.objects.values()) {
      const t = o.def.type;
      const r = Number(o.def.props.radius ?? 48);
      if ((t === 'lamp' || t === 'lamp_faulty') && o.s.state === 'on') {
        if (this.existsIn(o, layer)) out.push({ x: o.def.x, y: o.def.y, r, kind: 'lamp' });
        else if (layer === 'layer_dark' && o.def.sync === 'real_to_dark') out.push({ x: o.def.x, y: o.def.y, r, kind: 'white_hole' });
      }
      if (t === 'gate' && (o.s.state === 'open' || o.s.state === 'unstable')) {
        out.push({ x: o.def.x, y: o.def.y, r: DATA.tuning.gate.radius, kind: 'gate' });
      }
    }
    return out;
  }

  isSafe(layer: LayerId, x: number, y: number, zones = this.safeZones(layer)): boolean {
    return zones.some((c) => Math.hypot(c.x - x, c.y - y) <= c.r);
  }

  // ───────── 感光苔（systems §3.4） ─────────
  /** lit(x,y,mode) 返回该格是否被照到、照的模式 */
  updateMoss(dt: number, lit: (x: number, y: number) => 'none' | 'normal' | 'focus', occupied: (tx: number, ty: number) => boolean, onPush: (tx: number, ty: number) => void): void {
    const T = DATA.tuning;
    const zones = this.safeZones('layer_dark');
    for (const [i, m] of this.moss) {
      const tx = i % this.w, ty = Math.floor(i / this.w);
      const cx = tx * 16 + 8, cy = ty * 16 + 8;
      if (zones.some((c) => Math.hypot(c.x - cx, c.y - cy) <= c.r)) { m.open = T.moss.open_time; m.regrow = 0; continue; }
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
    o?.deco?.destroy();
    o?.decoGlow?.destroy();
    this.objects.delete(id);
  }

  spawn(id: string): Pt | null {
    const s = this.parsed.objects.find((o) => o.type === 'spawn' && (o.props.spawn_id === id || o.id === id))
      ?? this.parsed.objects.find((o) => o.id === id); // 也接受任意对象 ID（调试传送用）
    if (!s) return null;
    return s.type === 'spawn' ? { x: s.x, y: s.y } : this.nearestFree('layer_real', { x: s.x, y: s.y + 16 }, 3);
  }

  destroy(): void {
    for (const o of this.objects.values()) { o.sprite?.destroy(); o.deco?.destroy(); o.decoGlow?.destroy(); }
    this.tilemap.destroy();
    this.tilemapDark.destroy();
  }
}
