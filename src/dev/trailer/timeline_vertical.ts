// B 版竖版（25 秒，1080×1920 原生竖屏）剧本时间轴。对应 docs/marketing/trailer_design.md §11.3 / §11.8。
// 竖屏 1 倍视野约 11×20 格；人物放在画面中下部（镜头中心比人物高约 1 格），上三分之一留给字卡（pos: 'top'）。
// 雷恩只露黄雨衣背影，不露脸、不说话。
import { beat, type Ev, type Timeline, type TilePt } from './types';

const BT = 60 / 110;
type Face = 'down' | 'up' | 'left' | 'right';
const P = {
  sodaSpot: [27, 7] as TilePt, police: [46, 5] as TilePt, trays: [21, 18] as TilePt, sink: [24, 14] as TilePt,
  darkGate: [25, 15] as TilePt, locker2: [3, 12] as TilePt, backDoor: [3, 11] as TilePt,
  bush: [13, 15] as TilePt, faultyLamp: [15, 13] as TilePt,
};
const add = (p: TilePt, dx: number, dy: number): TilePt => [p[0] + dx, p[1] + dy];
const kid = (id: string, char: string) => (at: TilePt, face: Face = 'down', anim?: string, layer?: 'real' | 'dark'): Ev =>
  ({ track: 'actor', op: 'spawn', t: 0, id, char, at, face, anim, layer });
const theo = kid('theo', 'char_theo'), june = kid('june', 'char_june'), felix = kid('felix', 'char_felix');
const ghost = (id: string, at: TilePt, anim: string, alpha?: number): Ev =>
  ({ track: 'actor', op: 'spawn', t: 0, id, monster: 'monster_afterimage', at, face: 'left', anim, alpha, layer: 'dark' });
const cue = (t: number, name: string): Ev => ({ track: 'cue', t, name });
const obj = (t: number, id: string, state: string): Ev => ({ track: 'fx', op: 'object', t, id, state });
const card = (t: number, text: string, dur: number): Ev => ({ track: 'ui', op: 'card', t, text, dur, pos: 'top' });

export const vertical: Timeline = {
  id: 'vertical', canvas: 'vertical', fps: 30, bpm: 110, duration: 25, grain: 0.18, vignette: 0.3,
  shots: [
    {
      id: 'V1a', at: 0, map: 'map_main_street', layer: 'real', events: [
        cue(0, 'wind'), obj(0, 'gate_main_street_soda', 'closed'),
        theo(P.sodaSpot, 'down'),
        { track: 'camera', op: 'cut', t: 0, at: add(P.sodaSpot, 0, -1), zoom: 2.7 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.0, dur: beat(2, 1), ease: 'inOut' },
        { track: 'fx', op: 'particles', t: 0, kind: 'leaves', rate: 6 },
        card(0.2, '拍下它', 1.9),
        { track: 'actor', op: 'play', t: 0.5, id: 'theo', anim: 'photo', hold: true },
        { track: 'ui', op: 'viewfinder', t: 1.2, on: true },
      ],
    },
    {
      id: 'V1b', at: beat(2, 1), map: 'map_main_street', layer: 'dark', events: [
        { track: 'fx', op: 'snapshot', t: 0, key: 'hook_real' },
        cue(0, 'shutter'), cue(0.05, 'low_impact'),
        obj(0, 'gate_main_street_soda', 'closed'),
        theo(P.sodaSpot, 'down', 'photo', 'dark'),
        { track: 'actor', op: 'play', t: 0, id: 'theo', anim: 'photo', hold: true },
        ghost('ghost', [27.6, 10.2], 'focus_down', 0),
        { track: 'actor', op: 'fade', t: 0.1, id: 'ghost', to: 0.9, dur: 0.5 },
        { track: 'camera', op: 'cut', t: 0, at: [27.3, 8], zoom: 3.0 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.3, dur: 2 * BT, ease: 'in' },
        { track: 'fx', op: 'light', t: 0, darkness: 0.62 },
        { track: 'fx', op: 'flash', t: 0, dur: 0.3, hold: 0.1 },
        { track: 'fx', op: 'negative', t: 0, from: 1, to: 0, dur: 0.8, ease: 'out' },
        { track: 'fx', op: 'particles', t: 0, kind: 'ash', rate: 14 },
      ],
    },
    {
      id: 'V2a', at: beat(2, 3), map: 'map_school', layer: 'real', tod: 'night', events: [
        cue(0, 'drums_in'), cue(0, 'developer_liquid'),
        { track: 'actor', op: 'spawn', t: 0, id: 'print', tex: 'hook_real', at: add(P.trays, 0, -0.1), scale: 0.06, alpha: 0, depth: 5 },
        { track: 'actor', op: 'fade', t: 0.1, id: 'print', to: 0.95, dur: 1.6 },
        { track: 'camera', op: 'cut', t: 0, at: P.trays, zoom: 3.0 },
        { track: 'fx', op: 'lamp', t: 0, id: 'safelight', at: [22.5, 15.5], r: 3, red: true },
        { track: 'fx', op: 'light', t: 0, darkness: 0.88, tint: '#1c0203' },
      ],
    },
    {
      id: 'V2b', at: beat(3, 3), map: 'map_school', layer: 'real', tod: 'night', events: [
        theo(add(P.sink, 0, 1), 'up'),
        { track: 'actor', op: 'play', t: 0, id: 'theo', anim: 'interact', hold: true },
        { track: 'camera', op: 'cut', t: 0, at: add(P.sink, 0, 0), zoom: 2.8 },
        { track: 'fx', op: 'lamp', t: 0, id: 'safelight', at: [22.5, 15.5], r: 3, red: true },
        { track: 'fx', op: 'light', t: 0, darkness: 0.88, tint: '#1c0203' },
        card(0, '走进去', 2.0),
        cue(0.2, 'water_touch'),
        { track: 'fx', op: 'cross', t: 0.25, to: 'dark', dur: 1.0 },
        cue(0.25, 'cross_whoosh'),
        { track: 'fx', op: 'lamp', t: 0.75, id: 'safelight', on: false },
        { track: 'fx', op: 'light', t: 0.75, darkness: null, tint: null },
        { track: 'fx', op: 'light', t: 1.4, id: 'theo', on: true, dir: 270 },
        { track: 'fx', op: 'particles', t: 1.4, kind: 'ash', rate: 10 },
      ],
    },
    {
      id: 'V3a', at: beat(4, 3), map: 'map_main_street', layer: 'real', events: [
        theo([22, 9], 'right', 'ride'), june([20.6, 9], 'right', 'ride'), felix([19.2, 9], 'right', 'ride'),
        { track: 'camera', op: 'cut', t: 0, at: [21, 8], zoom: 2.2 },
        { track: 'camera', op: 'follow', t: 0, target: 'june', lead: [0.5, -1], lerp: 0.25 },
        { track: 'actor', op: 'moveTo', t: 0, id: 'theo', path: [[34, 9]], speed: 7, anim: 'ride' },
        { track: 'actor', op: 'moveTo', t: 0, id: 'june', path: [[32.6, 9]], speed: 7, anim: 'ride' },
        { track: 'actor', op: 'moveTo', t: 0, id: 'felix', path: [[31.2, 9]], speed: 7, anim: 'ride' },
        { track: 'fx', op: 'particles', t: 0, kind: 'leaves', rate: 10 },
        cue(0.8, 'bike_bell'),
      ],
    },
    {
      id: 'V3b', at: beat(5, 2), map: 'map_main_street', layer: 'real', events: [
        { track: 'camera', op: 'cut', t: 0, at: add(P.police, 0, 1), zoom: 2.8 },
        { track: 'ui', op: 'closeup', t: 0.05, id: 'inspect_main_street_police', dur: 1.0 },
        card(0.05, '他失踪了', 1.0),
        cue(0.05, 'paper_rustle'),
      ],
    },
    {
      id: 'V4', at: beat(5, 4), map: 'map_school', layer: 'dark', events: [
        ghost('ghost', [14, 7], 'listen_down'),
        { track: 'camera', op: 'cut', t: 0, at: [14, 7], zoom: 2.4 },
        { track: 'fx', op: 'light', t: 0, blackout: true },
        cue(0, 'flashlight_off'), cue(0.02, 'silence'), cue(0.35, 'heartbeat'),
      ],
    },
    // 蒙太奇：每刀 2 拍，追逐 3 拍
    {
      id: 'V5a', at: beat(6, 1), map: 'map_backroom', layer: 'real', events: [
        cue(0, 'drop_impact'),
        { track: 'ui', op: 'arcade', t: 0, dur: 2 * BT, input: ['D', 'A', 'D'] },
        card(0, '解谜 · 潜行 · 逃跑', 2 * BT - 0.02),
      ],
    },
    {
      id: 'V5b', at: beat(6, 3), map: 'map_main_street', layer: 'real', events: [
        { track: 'camera', op: 'cut', t: 0, at: [18, 6], zoom: 2.0 },
        { track: 'ui', op: 'dial', t: 0, dur: 2 * BT, digits: '5550117' },
        card(0, '解谜 · 潜行 · 逃跑', 2 * BT - 0.02),
        cue(0, 'dial_keys'),
      ],
    },
    {
      id: 'V5c', at: beat(7, 1), map: 'map_northridge_outskirts', layer: 'dark', events: [
        { track: 'fx', op: 'light', t: 0, darkness: 0.6 }, // 暗面蒙太奇提亮，人物和叠影要看得清
        felix(add(P.bush, 0, 1), 'right', undefined, 'dark'),
        { track: 'actor', op: 'play', t: 0, id: 'felix', anim: 'aim', hold: true },
        { track: 'camera', op: 'cut', t: 0, at: add(P.bush, 0.5, 0), zoom: 2.8 },
        cue(0.3, 'slingshot'),
        { track: 'fx', op: 'projectile', t: 0.3, from: add(P.bush, 0.4, 0.3), to: add(P.faultyLamp, 0, -1.5), dur: 0.2, arc: 0.4 },
        obj(0.5, 'lamp_outskirts_faulty', 'off'), obj(0.65, 'lamp_outskirts_faulty', 'on'), obj(0.8, 'lamp_outskirts_faulty', 'off'),
      ],
    },
    {
      id: 'V5d', at: beat(7, 3), map: 'map_school', layer: 'dark', events: [
        { track: 'fx', op: 'light', t: 0, darkness: 0.6 }, // 暗面蒙太奇提亮，人物和叠影要看得清
        theo([21, 8], 'down', undefined, 'dark'),
        ghost('ghost', [19, 6], 'wander_left'),
        { track: 'camera', op: 'cut', t: 0, at: [20, 6.5], zoom: 2.6 },
        { track: 'actor', op: 'play', t: 0.1, id: 'theo', anim: 'mark', hold: true },
        cue(0.25, 'mark_ping'),
        { track: 'fx', op: 'mark', t: 0.25, target: 'ghost', dur: 2 * BT - 0.25, path: [[15, 6], [11, 6]] },
      ],
    },
    {
      id: 'V5e', at: beat(8, 1), map: 'map_school', layer: 'dark', events: [
        { track: 'fx', op: 'light', t: 0, darkness: 0.6 }, // 暗面蒙太奇提亮，人物和叠影要看得清
        // 柜子没有状态贴图映射：用 tex 演员换图（锚点底边中点，柜子图锚点 0.5,0.75，所以 y 往下挪 0.5 格）
        { track: 'actor', op: 'spawn', t: 0, id: 'locker_open', tex: 'st_hide_school_locker_open_dark', at: [3, 11], layer: 'dark' },
        ghost('ghost', [5, 12], 'focus_left'),
        { track: 'camera', op: 'cut', t: 0, at: add(P.locker2, 0, -1), zoom: 3.0 },
        { track: 'actor', op: 'hide', t: 0.1, id: 'locker_open' },
        { track: 'actor', op: 'spawn', t: 0.1, id: 'locker_closed', tex: 'st_hide_school_locker_closed_dark', at: [3, 11], layer: 'dark' },
        cue(0.1, 'locker_slam'),
        { track: 'actor', op: 'moveTo', t: 0.2, id: 'ghost', path: [[3.6, 13]], speed: 1.5, anim: 'focus' },
      ],
    },
    {
      id: 'V5f', at: beat(8, 3), keep: true, events: [
        theo([6, 13], 'left', undefined, 'dark'),
        { track: 'fx', op: 'light', t: 0, id: 'theo', on: true, focus: true, dir: 190 },
        { track: 'camera', op: 'cut', t: 0, at: [4.5, 11.5], zoom: 3.0 },
        { track: 'actor', op: 'play', t: 0.15, id: 'ghost', anim: 'stun_right' },
        cue(0.15, 'focus_hiss'),
      ],
    },
    {
      id: 'V5g', at: beat(9, 1), map: 'map_school', layer: 'dark', events: [
        { track: 'fx', op: 'light', t: 0, darkness: 0.6 }, // 暗面蒙太奇提亮，人物和叠影要看得清
        theo([25, 3], 'down', 'run', 'dark'),
        ghost('ghost', [25, 0], 'chase_down'),
        { track: 'fx', op: 'light', t: 0, id: 'theo', on: true, dir: 90 },
        { track: 'fx', op: 'fog', t: 0, density: 0.5, color: '#5a1010' },
        { track: 'camera', op: 'cut', t: 0, at: [25, 3.5], zoom: 2.4 },
        { track: 'camera', op: 'follow', t: 0, target: 'theo', lead: [0, 0.5], lerp: 0.15 },
        { track: 'actor', op: 'moveTo', t: 0, id: 'theo', path: [add(P.darkGate, 0, -1)], speed: 3.6, anim: 'run' },
        { track: 'actor', op: 'moveTo', t: 0.2, id: 'ghost', path: [add(P.darkGate, 0, -2)], speed: 3.9, anim: 'chase' },
        { track: 'camera', op: 'shake', t: 0, dur: 3 * BT, amp: 0.6, freq: 9 },
        cue(0, 'climax_drums'),
        cue(3 * BT - 0.01, 'hard_cut'),
        { track: 'fx', op: 'fade', t: 3 * BT - 0.01, to: 1 },
      ],
    },
    {
      // 标题场景：M1-V 竖版片基，从负片显影
      id: 'V6', at: beat(9, 4), map: 'map_backroom', layer: 'real', events: [
        cue(0, 'logo_impact'),
        { track: 'ui', op: 'title', t: 0, text: '雾松镇', sub: '第一章：没有主持人的周六', dur: beat(10, 4) - beat(9, 4), develop: 1.0 },
      ],
    },
    {
      id: 'V7', at: beat(10, 4), map: 'map_backroom', layer: 'real', tod: 'night', events: [
        obj(0, 'lamp_backroom_ceiling', 'on'),
        { track: 'camera', op: 'cut', t: 0, at: add(P.backDoor, 0, -1), zoom: 2.2 },
        cue(0, 'knock'),
        // 敲门对齐音乐里已有的三声（拍 39 / 40 / 41）
        cue(BT, 'knock'), { track: 'camera', op: 'push', t: BT, zoom: 2.6, dur: 0.05 },
        cue(BT * 2, 'knock'), { track: 'camera', op: 'push', t: BT * 2, zoom: 2.9, dur: 0.05 },
        obj(BT * 2.6, 'door_backroom_back', 'open'),
        { track: 'actor', op: 'spawn', t: BT * 2.6, id: 'wren', char: 'char_wren', at: add(P.backDoor, 0, 1), face: 'up' },
        { track: 'fx', op: 'rain', t: BT * 2.6, intensity: 0.8 },
        cue(BT * 2.6, 'door_open_rain'),
        { track: 'fx', op: 'fade', t: beat(11, 4) - beat(10, 4) - 0.01, to: 1 },
      ],
    },
    {
      // 结尾卡。网址未定，占位
      id: 'V8', at: beat(11, 4), map: 'map_backroom', layer: 'real', events: [
        cue(0, 'riff_last'),
        { track: 'ui', op: 'title', t: 0, text: '第一章 · 网页免费玩', small: '（试玩网址）', dur: 25 - beat(11, 4), develop: 0.3, dim: 0.5, size: 88 },
      ],
    },
  ],
};
