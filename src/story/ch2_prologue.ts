// 第二章序章《红灯之外》的剧情串联（chapter2.md 序章）：醒来 → 池下 → 电子门（玩家自己按 R）→ 头痛教学 → 排水口 → 标题卡 → 第 1 段。
// 每一场演完才记变量，演到一半读档会从那一场重演；真正的状态交接在 ch2_segments.ts。
import type { WObj } from '../game/world';
import type { Ch2DirectorCtx } from './ch2_director';
import { DATA } from '../data';
import { k1 } from '../core/keybinds';
import { ALARM_LAMPS, doorReached, DOOR_AT, POOL_AT, poolReached, PRO_DOOR, PRO_DRAIN_TRG, PRO_MAP, PRO_OBJ, PRO_POOL_TRG, PRO_VARS, prologueOn, throughDoor, type ProBeat } from '../game/ch2/prologue';

export const PRO_DLG = {
  intro: 'dlg_ch2_prologue_intro', pool: 'dlg_ch2_prologue_pool', door: 'dlg_ch2_prologue_door', door_open: 'dlg_ch2_prologue_door_open',
  headache: 'dlg_ch2_prologue_headache', drain: 'dlg_ch2_prologue_drain', title: 'dlg_ch2_prologue_title',
} as const;

/** 开门的操作提示：键名跟着玩家的键位走，触屏写按钮名 */
export function doorPrompt(touch: boolean): string { return touch ? '点 <b>干扰</b> 让电子门失灵' : `<b>${k1('ability', 'R')}</b> 干扰电子门`; }
export function doorGoal(touch: boolean): string { return `让电子门失灵：${touch ? '点“干扰”' : `按 ${k1('ability', 'R')}`}`; }

export class Ch2Prologue {
  /** 正在演的一场（只在内存里，防重入） */
  private playing = false;
  constructor(private c: Ch2DirectorCtx) {}
  private get s() { return this.c.s; }
  private get st() { return this.c.s.state; }
  get on(): boolean { return prologueOn((f) => this.st.hasFlag(f)); }
  private done(b: ProBeat): boolean { return !!this.st.getVar(PRO_VARS[b]); }
  private get doorOpen(): boolean { return !!this.s.world?.obj(PRO_DOOR)?.s.open; }
  /** 跳段、读档：旧的那场作废 */
  reset(): void { this.playing = false; this.c.s.hud?.cardOnly(false); }

  /** 演一场：演完记上，再存检查点 */
  private beat(b: ProBeat, fn: () => Promise<void>, cp = true): void {
    if (this.playing || this.done(b)) return;
    this.playing = true;
    this.c.cut(async () => {
      await fn();
      this.st.setVar(PRO_VARS[b], 1);
      this.playing = false;
      if (cp) this.s.setCheckpoint(`cp_ch2_prologue_${b}`);
    });
  }

  onMapLoaded(mapId: string): void {
    if (mapId !== PRO_MAP) return;
    this.playing = false;
    const s = this.s;
    if (this.done('pool')) this.showEzra();
    if (DATA.objectives[PRO_OBJ]) this.st.addObjective(PRO_OBJ);
    if (!this.done('intro')) { s.active.setFacingFromVec(0, 1); this.beat('intro', async () => { await s.waitSec(0.6); await this.c.dlg(PRO_DLG.intro); }); }
  }

  onTrigger(id: string): void {
    if (id === PRO_POOL_TRG) this.pool();
    if (id === PRO_DRAIN_TRG && this.done('opened')) this.drain();
  }

  /** 没有过场、没有菜单时每帧问一次 */
  update(mapId: string | null): void {
    if (mapId !== PRO_MAP || this.playing || !this.done('intro')) return;
    const a = this.s.active;
    if (!this.done('pool')) { if (poolReached(a)) this.pool(); return; }
    if (this.doorOpen) {
      if (!this.done('opened')) this.opened(); // 门开了、话还没说完的存档
      else if (!this.done('through')) { if (throughDoor(a)) this.st.setVar(PRO_VARS.through, 1); }
      else { const t = this.s.world?.parsed.triggers.find((z) => z.id === PRO_DRAIN_TRG); if (t && a.x >= t.left && a.x < t.left + t.w && a.y >= t.top && a.y < t.top + t.h) this.drain(); }
      return;
    }
    if (!this.done('door') && doorReached(a)) this.beat('door', async () => { this.face(DOOR_AT); await this.c.dlg(PRO_DLG.door); });
  }

  /** 池子里的以斯拉：和第一章一样，演到池下才出现 */
  private showEzra(): Phaser.GameObjects.Sprite | null {
    const s = this.s, ep = s.world?.spawn('spawn_ezra_trapped');
    return ep ? s.addActor('ezra', s.textures.exists('spr_ezra_trapped') ? 'spr_ezra_trapped' : 'actor_ezra_film', ep, { anim: 'spr_ezra_trapped_float', depth: 20003, originY: 0.5, alpha: this.done('pool') ? 1 : 0 }) : null;
  }

  private face(p: { x: number; y: number }): void { const a = this.s.active; a.moving = false; a.setFacingFromVec(p.x - a.x, p.y - a.y); }

  private pool(): void {
    this.beat('pool', async () => {
      this.face(POOL_AT);
      const ez = this.showEzra();
      if (ez) await this.s.animate(1.2, (p) => ez.setAlpha(p));
      else await this.s.waitSec(0.5);
      await this.c.dlg(PRO_DLG.pool);
      // 灯一盏一盏往南亮过去，镜头跟着，看完再回到她身上
      const cam = this.s.cameras.main;
      this.s.ch2pro.startAlarm();
      cam.stopFollow();
      cam.pan(ALARM_LAMPS[3].x, ALARM_LAMPS[3].y, 1500, 'Sine.easeInOut');
      await this.s.waitSec(2.6);
      cam.pan(this.s.active.x, this.s.active.y - this.s.active.height / 2, 600, 'Sine.easeInOut');
      await this.s.waitSec(0.65);
      this.s.follow(this.s.active, 0.2);
    });
  }

  /** 电子门刚被她弄开（GameScene 干扰结算） */
  onEmp(o: WObj): void { if (o.def.id === PRO_DOOR) this.opened(); }
  private opened(): void { this.beat('opened', async () => { await this.s.waitSec(0.7); await this.c.dlg(PRO_DLG.door_open); await this.c.dlg(PRO_DLG.headache); }); }

  private drain(): void {
    const s = this.s;
    this.beat('drain', async () => {
      await this.c.dlg(PRO_DLG.drain);
      s.cameras.main.fadeOut(500, 0, 0, 0);
      await s.waitSec(0.6);
      s.hud.cardOnly(true);
      await s.titleCard(Object.values(DATA.dialogues[PRO_DLG.title]?.nodes ?? {})[0]?.text ?? '第二章', 3.5);
      // 等这段过场收尾后再换图，免得两段过场叠在一起
      s.time.delayedCall(0, () => s.startCh2Seg1());
    }, false);
  }

  /** 能干扰的只有电子门（应急灯不算，免得白白头痛）；话没说到门口之前，门也不算 */
  empBlocked(id: string): boolean { return this.on && (id !== PRO_DOOR || !this.done('door')); }
  /** 站在门附近、还没开门：底部一直写着怎么开 */
  prompt(touch: boolean): string | null {
    const a = this.s.active;
    if (!this.on || !this.done('door') || this.doorOpen || this.s.cutscene > 0 || a.ability_cooldown > 0) return null;
    return Math.hypot(a.x - DOOR_AT.x, a.y - DOOR_AT.y) <= (DATA.abilities.ability_emp.range ?? 80) ? doorPrompt(touch) : null;
  }
  guideText(obj: string, text: string, touch: boolean): string { return obj === PRO_OBJ && this.done('door') && !this.doorOpen ? doorGoal(touch) : text; }
}
