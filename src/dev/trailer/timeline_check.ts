// 引擎自检时间轴（程序会话用）：每个镜头演一个新功能，?trailer=main&tl=check。也可以当写法范例。
import type { Timeline } from './types';

export const timeline: Timeline = {
  id: 'engine_check', canvas: 'landscape', fps: 30, duration: 24,
  shots: [
    { // 暗房红灯：fx lamp（红）+ fx light tint
      id: 'red_room', at: 0, map: 'map_school', layer: 'real', tod: 'night', events: [
        { track: 'actor', op: 'spawn', t: 0, id: 'theo', char: 'char_theo', at: [21, 19], face: 'up', anim: 'interact' },
        { track: 'fx', op: 'light', t: 0, darkness: 0.82, tint: '#2a0304' },
        { track: 'fx', op: 'lamp', t: 0, id: 'safelight', at: [21, 17], r: 4, red: true },
        { track: 'camera', op: 'cut', t: 0, at: [21, 18.2], zoom: 2.4 },
      ],
    },
    { // 储物柜：tex 演员按素材锚点对准物件点
      id: 'locker', at: 2, map: 'map_school', layer: 'dark', events: [
        { track: 'actor', op: 'spawn', t: 0, id: 'lk', tex: 'st_hide_school_locker_open_dark', at: [3, 11] },
        { track: 'actor', op: 'hide', t: 0.6, id: 'lk' },
        { track: 'actor', op: 'spawn', t: 0.6, id: 'lk2', tex: 'st_hide_school_locker_closed_dark', at: [3, 11] },
        { track: 'fx', op: 'light', t: 0, darkness: 0.5 },
        { track: 'camera', op: 'cut', t: 0, at: [4, 11], zoom: 2.6 },
      ],
    },
    { // 弹弓石子 + 声波环 + 标记框
      id: 'world_fx', at: 3.5, map: 'map_school', layer: 'dark', events: [
        { track: 'actor', op: 'spawn', t: 0, id: 'felix', char: 'char_felix', at: [22, 8], face: 'left', anim: 'aim' },
        { track: 'actor', op: 'spawn', t: 0, id: 'g', monster: 'monster_afterimage', at: [16, 8], face: 'right', anim: 'wander' },
        { track: 'fx', op: 'light', t: 0, darkness: 0.55 },
        { track: 'camera', op: 'cut', t: 0, at: [19, 7.5], zoom: 2.0 },
        { track: 'fx', op: 'projectile', t: 0.2, from: [21.5, 7.6], to: [17, 6.5], dur: 0.45 },
        { track: 'fx', op: 'ring', t: 0.65, at: [17, 7.5], radius: 5, dur: 1.2 },
        { track: 'fx', op: 'mark', t: 1.0, target: 'g', dur: 1.4, path: [[16, 4], [12, 4], [12, 8]] },
      ],
    },
    { id: 'arcade', at: 6, map: 'map_backroom', layer: 'real', events: [{ track: 'ui', op: 'arcade', t: 0, dur: 1.6, input: ['D', 'A', 'A', 'D'] }] },
    { id: 'dial', at: 7.6, map: 'map_main_street', layer: 'real', events: [{ track: 'ui', op: 'dial', t: 0, dur: 1.6, digits: '5550117' }] },
    { id: 'clueboard', at: 9.2, map: 'map_backroom', layer: 'real', events: [{ track: 'ui', op: 'clueboard', t: 0, dur: 1.8, input: ['clue_symbol_tower', 'clue_symbol_drop'] }] },
    { id: 'd20', at: 11, map: 'map_main_street', layer: 'real', events: [{ track: 'ui', op: 'd20', t: 0, dur: 1.5, value: 17 }] },
    { id: 'title', at: 12.5, map: 'map_backroom', layer: 'real', events: [
      { track: 'ui', op: 'title', t: 0, dur: 3.5, text: '雾松镇', sub: '第一章：没有主持人的周六', develop: 1.4 },
      { track: 'fx', op: 'particles', t: 0, kind: 'dust', rate: 20 },
    ] },
    { // 以斯拉（序章，现实层，红灯下）
      id: 'ezra', at: 16, map: 'map_school', layer: 'real', tod: 'night', events: [
        { track: 'actor', op: 'spawn', t: 0, id: 'ezra', char: 'char_ezra', at: [21, 19], face: 'up' },
        { track: 'fx', op: 'light', t: 0, darkness: 0.8, tint: '#2a0304' },
        { track: 'camera', op: 'cut', t: 0, at: [21, 18.2], zoom: 2.4 },
      ],
    },
    { // 烧印 + 以斯拉的粉笔回应
      id: 'burn', at: 17.5, map: 'map_forest_edge', layer: 'dark', events: [
        { track: 'fx', op: 'light', t: 0, darkness: 0.7 },
        { track: 'camera', op: 'cut', t: 0, at: [33.5, 5.5], zoom: 3.0 },
        { track: 'fx', op: 'burn', t: 0.2, at: [33, 5], symbol: 'key', dur: 1.4 },
        { track: 'fx', op: 'burn', t: 2.0, at: [34.3, 4.6], symbol: 'eye', dur: 1.0, style: 'chalk' },
        { track: 'fx', op: 'burn', t: 2.6, at: [34.3, 5.9], symbol: 'bridge', dur: 1.0, style: 'chalk' },
      ],
    },
    { // 特写大图当 tex
      id: 'cu_tex', at: 21.5, map: 'map_school', layer: 'dark', events: [
        { track: 'fx', op: 'light', t: 0, darkness: 0.2 },
        { track: 'actor', op: 'spawn', t: 0, id: 'board', tex: 'cu_dark_blackboard_tower', at: [20, 9], scale: 0.05, depth: 9000 },
        { track: 'camera', op: 'cut', t: 0, at: [20, 7], zoom: 1.6 },
      ],
    },
  ],
};
