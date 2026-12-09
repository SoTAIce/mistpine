// 功能按键指引（GDD §11 #62）：左下角一条常用键提示（可在暂停菜单关掉），暂停菜单里有完整的"操作说明"。
import { h, uiRoot } from './dom';
import { actionKeys, currentBinds, k1, keyLabel } from '../core/keybinds';

const KEY = 'mistpine_keyguide';
function read(): boolean { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } }
function write(on: boolean): void { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 无痕模式 */ } }

/** 完整的操作说明：[键盘, 触屏, 作用]。键盘一栏按当前绑定（设置 → 按键 可改） */
export function CONTROLS(): [string, string, string][] {
  const b = currentBinds();
  const k = (a: string, fb: string, max = 2) => (b ? actionKeys(b, a, max) : fb);
  const move = b ? ['move_up', 'move_left', 'move_down', 'move_right'].map((a) => k1(a, '')).join('') + ' / ' + ['move_up', 'move_left', 'move_down', 'move_right'].map((a) => (b[a]?.[1] ? keyLabel(b[a][1]) : '')).join('') : 'WASD / 方向键';
  return [
    [move === 'WASD / ↑←↓→' ? 'WASD / 方向键' : move, '左边摇杆', '移动'],
    [k('run', 'Shift'), '摇杆推到底', '跑（声音大）'],
    [k('interact', 'E / 空格'), '互动', '调查、对话、确定'],
    [k('flashlight', 'F'), '手电', '开关手电，按住聚光'],
    [k('camera', 'Q'), '相机', '举起相机拍照'],
    [k('ability', 'R'), '能力键', '当前角色的能力'],
    [k('peek', 'X'), '窥视', '在红光点附近窥视另一边'],
    [`${k('switch_next', 'Tab', 1)} / ${k1('switch_1', '1')} ${k1('switch_2', '2')} ${k1('switch_3', '3')}`, '点头像', '切换角色（按住 Tab / RB 或长按头像栏：展开队伍详情）'],
    [k('party_wait', 'G'), '等待/跟上', '让队友原地等或跟上'],
    [k('bike', 'B'), '骑车', '上车 / 下车（室外现实层）'],
    [k('radio', 'V'), '对讲机', '找琼要提示，长按静音'],
    [k('clue_board', 'C'), '☰ → 线索板', '把线索连起来推理'],
    [k('inventory', 'I'), '☰ → 背包', '道具、换电池、法术卡'],
    [k('map', 'M'), '点小地图', '西奥的手绘地图'],
    [k('minimap', 'N'), '小地图上的 ×', '开关右下角小地图'],
    [k('dialogue_log', 'L'), '—', '对话记录'],
    [k('zoom', 'Z'), '点特写图', '特写放大 / 收回（手柄 X）'],
    [`${k('pause', 'P', 1)} / Esc`, '☰', '暂停菜单'],
  ];
}

/** HUD 上的常用键（键盘模式才显示，触屏有按钮） */
function strip(): string {
  const parts: [string, string, string][] = [['interact', 'E', '互动'], ['flashlight', 'F', '手电'], ['camera', 'Q', '相机'], ['ability', 'R', '能力'], ['switch_next', 'Tab', '换人'], ['clue_board', 'C', '线索板'], ['inventory', 'I', '背包'], ['map', 'M', '地图'], ['minimap', 'N', '小地图'], ['pause', 'P', '暂停']];
  return parts.map(([a, fb, t]) => `${k1(a, fb)} ${t}`).join(' · ');
}

export class KeyGuide {
  readonly el = h('div', { class: 'hud-keyguide hidden' }, strip());
  on = read();
  constructor() { uiRoot().append(this.el); }
  /** 换绑后重写提示条 */
  refresh(): void { this.el.textContent = strip(); }
  toggle(): boolean { this.on = !this.on; write(this.on); return this.on; }
  setShown(shown: boolean): void { this.el.classList.toggle('hidden', !(shown && this.on)); }
}
