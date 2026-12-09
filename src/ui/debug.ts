// 调试面板（F1 或 `）：查看/修改 flag、变量、电量、道具；切换暗面层；传送到各场景；叠影状态。
import { DATA } from '../data';
import { parseTiledMap } from '../world/tiled';
import { deleteSave, SAVE_SLOTS, writeSave } from '../core/save';
import type { GameScene } from '../scenes/GameScene';
import { h } from './dom';
import { SEGMENT_KEYS, jumpToSegment } from '../story/segments';
import { CH2_PRESETS, jumpToCh2 } from '../story/ch2_segments';

/** 调试面板只在开发模式或网址带 ?debug 时可用（GDD §11 #49） */
export function debugAllowed(search: string = typeof location !== 'undefined' ? location.search : '', dev: boolean = !!import.meta.env?.DEV): boolean {
  return dev || new URLSearchParams(search).has('debug');
}

export class DebugPanel {
  private el = document.getElementById('debug')!;
  private info = h('div', { class: 'mono' });
  private flagsEl = h('div', { class: 'flags' });
  private partyEl = h('div', {});
  private varsEl = h('div', { class: 'mono' });
  private needFlags = true;
  private t = 0;
  private focused = false;

  constructor(private s: GameScene) {
    this.el.addEventListener('focusin', (e) => { if ((e.target as HTMLElement).matches('input[type=text],input[type=number],select')) { this.focused = true; s.inp.setEnabled(false); } });
    this.el.addEventListener('focusout', () => { this.focused = false; s.inp.setEnabled(true); });
    this.build();
  }

  toggle(): void { if (!debugAllowed()) { this.el.classList.add('hidden'); return; } this.el.classList.toggle('hidden'); this.dirty(); }
  get visible(): boolean { return !this.el.classList.contains('hidden'); }
  dirty(): void { this.needFlags = true; }

  private btn(label: string, fn: () => void): HTMLButtonElement {
    const b = h('button', {}, label);
    b.addEventListener('click', () => { fn(); b.blur(); this.dirty(); });
    return b;
  }

  private build(): void {
    const s = this.s;
    // 传送
    const mapSel = h('select', {});
    const spawnSel = h('select', {});
    const fillSpawns = () => {
      spawnSel.innerHTML = '';
      const raw = DATA.maps[mapSel.value];
      if (!raw) return;
      const p = parseTiledMap(raw, mapSel.value);
      for (const o of p.objects) if (['spawn', 'gate', 'hide_spot', 'npc', 'exit', 'checkpoint'].includes(o.type)) spawnSel.append(h('option', { value: o.id }, `${o.type === 'spawn' ? '出生点' : o.type}：${o.id}`));
    };
    // 按目录分组：测试地图 / ch1 正式关卡……
    const groups = new Map<string, HTMLOptGroupElement>();
    for (const e of DATA.map_entries) {
      const label = e.folder || '测试地图';
      let g = groups.get(label);
      if (!g) { g = h('optgroup', { label }); groups.set(label, g); mapSel.append(g); }
      const name = (e.raw as { properties?: { name: string; value: unknown }[] }).properties?.find((p) => p.name === 'display_name')?.value;
      g.append(h('option', { value: e.id }, name ? `${e.id}（${name}）` : e.id));
    }
    mapSel.addEventListener('change', fillSpawns);
    fillSpawns();

    const itemSel = h('select', {});
    for (const [id, d] of Object.entries(DATA.items)) itemSel.append(h('option', { value: id }, `${d.name} (${id})`));
    const clueSel = h('select', {});
    for (const [id, d] of Object.entries(DATA.clues)) clueSel.append(h('option', { value: id }, `${d.title} (${id})`));
    const flagIn = h('input', { type: 'text', placeholder: 'flag_xxx', size: '18' });
    const dlgSel = h('select', {});
    for (const id of Object.keys(DATA.dialogues)) dlgSel.append(h('option', { value: id }, id));

    const chk = (label: string, get: () => boolean, set: (v: boolean) => void) => {
      const c = h('input', { type: 'checkbox' }) as HTMLInputElement;
      c.checked = get();
      c.addEventListener('change', () => { set(c.checked); c.blur(); });
      return h('label', {}, c, ` ${label}`);
    };
    const segSel = h('select', {});
    for (const g of SEGMENT_KEYS) segSel.append(h('option', { value: g.key }, g.label));
    const seg2Sel = h('select', {});
    for (const [k, p] of Object.entries(CH2_PRESETS)) seg2Sel.append(h('option', { value: k }, p.label));
    const speed = h('select', {});
    for (const v of ['0.25', '0.5', '1', '2', '4']) speed.append(h('option', { value: v, ...(v === '1' ? { selected: '' } : {}) }, `×${v}`));
    speed.addEventListener('change', () => { s.timeScale = Number(speed.value); speed.blur(); });

    this.el.append(
      h('div', { class: 'row' }, h('b', {}, '调试面板'), h('span', { style: 'color:#888' }, '（F1 / ` 开关）')),
      this.info,
      h('h4', {}, '第一章段落跳转'),
      h('div', { class: 'row' }, segSel, this.btn('跳到段落开头', () => jumpToSegment(s, segSel.value)), this.btn('测试地图', () => s.newTestGame())),
      h('h4', {}, '第二章（调试跳段，ch2_init）'),
      h('div', { class: 'row' }, seg2Sel, this.btn('跳到', () => jumpToCh2(s, seg2Sel.value)), this.btn('开始费恩搜查', () => { if (!s.ch2live.startFenn()) s.hud.toast('要在后屋'); })),
      h('h4', {}, '层 / 传送'),
      h('div', { class: 'row' }, this.btn('切换到另一层（暗面 ⇄ 现实）', () => s.debugSwitchLayer())),
      h('div', { class: 'row' }, mapSel, spawnSel, this.btn('传送', () => s.debugTeleport(mapSel.value, spawnSel.value))),
      h('h4', {}, '队伍 / 电量'),
      this.partyEl,
      h('h4', {}, '道具 / 线索 / 对白'),
      h('div', { class: 'row' }, itemSel, this.btn('+1', () => s.state.giveItem(itemSel.value, 1)), this.btn('−1', () => s.state.removeItem(itemSel.value, 1))),
      h('div', { class: 'row' }, clueSel, this.btn('给线索', () => s.state.giveClue(clueSel.value))),
      h('div', { class: 'row' }, dlgSel, this.btn('播放对白', () => { if (!s.startDialogue(dlgSel.value)) s.hud.toast('require_flags 不满足'); })),
      h('h4', {}, 'Flag（勾选即设置）'),
      h('div', { class: 'row' }, flagIn, this.btn('设置', () => { if (flagIn.value) s.state.setFlag(flagIn.value.trim()); flagIn.value = ''; })),
      this.flagsEl,
      h('h4', {}, '变量'),
      this.varsEl,
      h('h4', {}, '叠影 / 其他'),
      h('div', { class: 'row' },
        this.btn('全部回巡逻', () => s.monsters.forEach((m) => m.brain.enter('PATROL'))),
        this.btn('强制追逐', () => s.scriptedChase(s.monsters.map((m) => m.id))),
        this.btn('全部显形 20s', () => s.monsters.forEach((m) => (m.revealUntil = s.now + 20)))),
      h('div', { class: 'row' }, chk('无敌（不会被抓）', () => s.godMode, (v) => (s.godMode = v)), chk('显示碰撞/安全区', () => s.showCollision, (v) => (s.showCollision = v))),
      h('div', { class: 'row' }, '时间流速', speed),
      h('div', { class: 'row' },
        this.btn('立即设检查点', () => s.setCheckpoint('cp_debug')),
        this.btn('回到检查点', () => s.restoreCheckpoint(null)),
        this.btn('写自动存档', () => writeSave('auto', s.buildSave(s.checkpoint?.id ?? null))),
        this.btn('清空所有存档', () => SAVE_SLOTS.forEach((k) => deleteSave(k)))),
      h('div', { class: 'row' }, this.btn('对讲机测试', () => s.radio('radio_test_hello')), this.btn('新游戏', () => s.newGame())),
    );
  }

  private renderParty(): void {
    const s = this.s;
    this.partyEl.innerHTML = '';
    s.members.forEach((m, i) => {
      const inp = h('input', { type: 'number', value: String(Math.round(m.battery)), min: '0', max: '100', style: 'width:52px' }) as HTMLInputElement;
      inp.addEventListener('change', () => { m.battery = Math.max(0, Math.min(100, Number(inp.value))); });
      this.partyEl.append(h('div', { class: 'row' },
        h('span', { style: `width:70px;color:${m === s.active ? '#ffd84a' : '#ccc'}` }, m.name),
        '电量', inp,
        h('span', { style: 'color:#888' }, `${m.mode}${m.hidden ? '·躲' : ''} ${m.layer === 'layer_dark' ? '暗' : '现'}`),
        this.btn('切到', () => s.trySwitch(i, true))));
    });
    this.partyEl.append(h('div', { class: 'row' },
      `电池 ${s.state.itemCount('item_battery')}  石子 ${s.state.itemCount('item_pebble')}`,
      this.btn('电池补满', () => s.state.giveItem('item_battery', 4)), this.btn('石子补满', () => s.state.giveItem('item_pebble', 15))));
  }

  private renderFlags(): void {
    const s = this.s;
    const ids = new Set([...Object.keys(DATA.flags).filter((f) => f.startsWith('flag_')), ...Object.keys(s.state.d.flags)]);
    this.flagsEl.innerHTML = '';
    for (const id of [...ids].sort()) {
      const c = h('input', { type: 'checkbox' }) as HTMLInputElement;
      c.checked = s.state.hasFlag(id);
      c.addEventListener('change', () => { s.state.setFlag(id, c.checked); c.blur(); });
      const reg = DATA.flags[id];
      this.flagsEl.append(h('label', { title: reg?.desc ?? '（未注册）' }, c, ` ${id}`, reg ? null : h('span', { style: 'color:#f88' }, ' ?')));
    }
    const v = s.state.d.vars;
    this.varsEl.textContent = Object.keys(v).length ? Object.entries(v).map(([k, x]) => `${k} = ${x}`).join('\n') : '（无）';
  }

  update(dt: number): void {
    if (!this.visible) return;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.25;
    this.info.textContent = this.s.world ? this.s.debugInfo() : '';
    if (!this.focused) {
      this.renderParty();
      if (this.needFlags) { this.renderFlags(); this.needFlags = false; }
    }
  }
}
