// 功能按键指引（GDD §11 #62）：左下角一条常用键提示（可在暂停菜单关掉），暂停菜单里有完整的"操作说明"。
import { h, uiRoot } from './dom';

const KEY = 'mistpine_keyguide';
function read(): boolean { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } }
function write(on: boolean): void { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 无痕模式 */ } }

/** 完整的操作说明：[键盘, 触屏, 作用] */
export const CONTROLS: [string, string, string][] = [
  ['WASD / 方向键', '左边摇杆', '移动'],
  ['Shift', '摇杆推到底', '跑（声音大）'],
  ['E / 空格', '互动', '调查、对话、确定'],
  ['F', '手电', '开关手电，按住聚光'],
  ['Q', '相机', '举起相机拍照'],
  ['R', '能力键', '当前角色的能力'],
  ['X', '窥视', '在红光点附近窥视另一边'],
  ['Tab / 1 2 3', '点头像', '切换角色'],
  ['G', '等待/跟上', '让队友原地等或跟上'],
  ['B', '骑车', '上车 / 下车（室外现实层）'],
  ['V', '对讲机', '找琼要提示，长按静音'],
  ['C', '☰ → 线索板', '把线索连起来推理'],
  ['I', '☰ → 背包', '道具、换电池、法术卡'],
  ['M', '点小地图', '西奥的手绘地图'],
  ['N', '小地图上的 ×', '开关右下角小地图'],
  ['L', '—', '对话记录'],
  ['P / Esc', '☰', '暂停菜单'],
];

/** HUD 上的常用键（键盘模式才显示，触屏有按钮） */
const STRIP = 'E 互动 · F 手电 · Q 相机 · R 能力 · Tab 换人 · C 线索板 · I 背包 · M 地图 · N 小地图 · P 暂停';

export class KeyGuide {
  readonly el = h('div', { class: 'hud-keyguide hidden' }, STRIP);
  on = read();
  constructor() { uiRoot().append(this.el); }
  toggle(): boolean { this.on = !this.on; write(this.on); return this.on; }
  setShown(shown: boolean): void { this.el.classList.toggle('hidden', !(shown && this.on)); }
}
