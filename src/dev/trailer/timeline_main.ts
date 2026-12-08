// A 版主预告（60 秒，1920×1080）剧本时间轴。对应 docs/marketing/trailer_design.md §11.2 / §11.8。
// 格式见 types.ts（引擎归程序会话）；本文件归宣传会话。
// 主街取景限制：镜头中心 x ≥ 18 格（视野左边界不越过 x≈14，避开街机厅橱窗的图案），或用暗面层。
// 效果写法见 timeline_check.ts（引擎 a205840）。
import { beat, type Ev, type Timeline, type TilePt } from './types';

const BT = 60 / 110; // 一拍（秒）
type Face = 'down' | 'up' | 'left' | 'right';

// 地图物件的格坐标（取自 src/data/maps/ch1/*.json）
const P = {
  sodaSpot: [27, 7] as TilePt, police: [46, 5] as TilePt, phone: [13, 5] as TilePt, sheriff: [49, 6] as TilePt,
  trays: [21, 18] as TilePt, sink: [24, 14] as TilePt, darkGate: [25, 15] as TilePt,
  locker1: [3, 11] as TilePt, locker2: [3, 12] as TilePt, pebbles: [19, 22] as TilePt,
  poolTable: [9, 6] as TilePt, backDoor: [3, 11] as TilePt,
  juneGuard: [18, 15] as TilePt, cabinHook: [18, 13] as TilePt, cabinGate: [18, 14] as TilePt,
  bush: [13, 15] as TilePt, faultyLamp: [15, 13] as TilePt, guardian: [20, 1] as TilePt,
};
const add = (p: TilePt, dx: number, dy: number): TilePt => [p[0] + dx, p[1] + dy];
const kid = (id: string, char: string) => (at: TilePt, face: Face = 'down', anim?: string, layer?: 'real' | 'dark'): Ev =>
  ({ track: 'actor', op: 'spawn', t: 0, id, char, at, face, anim, layer });
const theo = kid('theo', 'char_theo'), june = kid('june', 'char_june'), felix = kid('felix', 'char_felix');
const ghost = (id: string, at: TilePt, anim: string, alpha?: number): Ev =>
  ({ track: 'actor', op: 'spawn', t: 0, id, monster: 'monster_afterimage', at, face: 'left', anim, alpha, layer: 'dark' });
const cue = (t: number, name: string): Ev => ({ track: 'cue', t, name });
const lamp = (t: number, id: string, state: string): Ev => ({ track: 'fx', op: 'object', t, id, state });

export const timeline: Timeline = {
  id: 'main', canvas: 'landscape', fps: 30, bpm: 110, duration: 60, grain: 0.18, vignette: 0.3,
  shots: [
    // ═══ 钩子 ═══
    {
      id: '#1', at: 0, map: 'map_main_street', layer: 'real', events: [
        cue(0, 'wind'),
        lamp(0, 'gate_main_street_soda', 'closed'),
        theo(P.sodaSpot, 'down'),
        { track: 'camera', op: 'cut', t: 0, at: add(P.sodaSpot, 0, -0.9), zoom: 3.0 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.3, dur: beat(2, 1), ease: 'inOut' },
        { track: 'fx', op: 'particles', t: 0, kind: 'leaves', rate: 6 },
        { track: 'actor', op: 'play', t: 0.6, id: 'theo', anim: 'photo', hold: true },
        { track: 'ui', op: 'viewfinder', t: 1.4, on: true },
        cue(1.6, 'film_advance'),
      ],
    },
    {
      id: '#2', at: beat(2, 1), keep: true, events: [
        { track: 'fx', op: 'snapshot', t: 0, key: 'hook_real' },
        cue(0, 'shutter'),
        { track: 'fx', op: 'flash', t: 0, dur: 0.1, hold: 0.1 },
      ],
    },
    {
      id: '#3', at: beat(2, 2), map: 'map_main_street', layer: 'dark', events: [
        cue(0, 'low_impact'), cue(0, 'film_whir'),
        lamp(0, 'gate_main_street_soda', 'closed'),
        theo(P.sodaSpot, 'down', 'photo', 'dark'),
        { track: 'actor', op: 'play', t: 0, id: 'theo', anim: 'photo', hold: true },
        ghost('ghost', [29.4, 8.7], 'wander_left', 0), // 拉近到西奥右下，和西奥一起入画
        { track: 'actor', op: 'fade', t: 0.2, id: 'ghost', to: 0.9, dur: 0.9 },
        { track: 'actor', op: 'play', t: 1.1, id: 'ghost', anim: 'focus_down' },
        { track: 'actor', op: 'play', t: 2.1, id: 'ghost', anim: 'listen_down' },
        // 取景：西奥头顶约 y=5.1、叠影脚底约 y=9.2；中心 y=7.0，2.6→2.85 倍时视野高约 4.2→3.9 格，头脚都在画里
        { track: 'camera', op: 'cut', t: 0, at: [28.2, 7.0], zoom: 2.6 },
        { track: 'camera', op: 'push', t: 0, zoom: 2.85, dur: 2.7, ease: 'out' },
        { track: 'camera', op: 'shake', t: 2.2, dur: 0.5, amp: 0.8 },
        { track: 'ui', op: 'viewfinder', t: 0, on: true },
        { track: 'fx', op: 'light', t: 0, darkness: 0.62 },
        { track: 'fx', op: 'flash', t: 0, dur: 0.5, hold: 0.05 },
        { track: 'fx', op: 'negative', t: 0, from: 1, to: 0, dur: 1.6, ease: 'out' },
        { track: 'fx', op: 'particles', t: 0, kind: 'ash', rate: 14 },
        { track: 'fx', op: 'fog', t: 0, density: 0.35, speed: 0.3 },
        cue(beat(3, 3) - beat(2, 2) - 0.01, 'cut_black'),
        { track: 'fx', op: 'fade', t: beat(3, 3) - beat(2, 2) - 0.01, to: 1 },
      ],
    },
    // ═══ 玩法循环 ═══
    {
      // 暗房红色安全灯：临时红灯 + 深红黑暗遮罩（学校地图里没有灯物件）
      id: '#4', at: beat(3, 3), map: 'map_school', layer: 'real', tod: 'night', events: [
        cue(0, 'drums_in'), cue(0.2, 'developer_liquid'),
        theo(add(P.trays, 0, 1), 'up'),
        { track: 'actor', op: 'play', t: 0, id: 'theo', anim: 'interact', hold: true },
        // 显影盘里的相纸 = #2 截下的画面，由暗慢慢浮现
        { track: 'actor', op: 'spawn', t: 0, id: 'print', tex: 'hook_real', at: add(P.trays, 0, -0.1), scale: 0.06, alpha: 0, depth: 5 },
        { track: 'actor', op: 'fade', t: 0.2, id: 'print', to: 0.95, dur: 2.0 },
        { track: 'camera', op: 'cut', t: 0, at: add(P.trays, 0, 0.2), zoom: 2.4 },
        { track: 'camera', op: 'push', t: 0, zoom: 2.8, dur: 2.7, ease: 'out' },
        { track: 'fx', op: 'light', t: 0, darkness: 0.72, tint: '#3a0505' },
        { track: 'ui', op: 'card', t: 0, text: '拍下它', dur: 1.05 },
        { track: 'ui', op: 'card', t: 1.65, text: '冲洗出来', dur: 1.05 },
      ],
    },
    {
      id: '#5', at: beat(4, 4), keep: true, events: [
        { track: 'actor', op: 'hide', t: 0, id: 'print' },
        { track: 'actor', op: 'moveTo', t: 0, id: 'theo', path: [add(P.sink, 0, 1)], dur: 1.0, anim: 'walk', face: 'up' },
        { track: 'camera', op: 'follow', t: 0, target: 'theo', lead: [0, -0.5] },
        { track: 'camera', op: 'push', t: 0, zoom: 2.6, dur: 1.0 },
        { track: 'actor', op: 'play', t: 1.0, id: 'theo', anim: 'interact', hold: true },
        cue(1.05, 'water_touch'),
        { track: 'fx', op: 'cross', t: 1.1, to: 'dark', dur: 1.2 },
        { track: 'fx', op: 'light', t: 1.7, darkness: null, tint: null },
        { track: 'camera', op: 'push', t: 1.1, zoom: 3.2, dur: 1.2, ease: 'in' },
        cue(1.1, 'cross_whoosh'),
        { track: 'ui', op: 'card', t: 1.6, text: '走进去', dur: 1.1 },
      ],
    },
    {
      id: '#6', at: beat(6, 1), map: 'map_school', layer: 'dark', events: [
        cue(0, 'footsteps_soft'), cue(0, 'riff_filtered'),
        theo([30, 8], 'left', 'sneak', 'dark'), june([31, 8], 'left', 'sneak', 'dark'), felix([32, 8], 'left', 'sneak', 'dark'),
        ghost('ghost', [9, 7], 'wander_right'),
        { track: 'fx', op: 'light', t: 0, id: 'theo', on: true, dir: 180 },
        { track: 'fx', op: 'particles', t: 0, kind: 'ash', rate: 10 },
        { track: 'camera', op: 'cut', t: 0, at: [28, 8], zoom: 2.2 },
        { track: 'camera', op: 'follow', t: 0, target: 'theo', lead: [-2, 0], lerp: 0.12 },
        { track: 'actor', op: 'moveTo', t: 0, id: 'theo', path: [[20, 8]], speed: 1.8, anim: 'sneak' },
        { track: 'actor', op: 'moveTo', t: 0.15, id: 'june', path: [[21, 8]], speed: 1.8, anim: 'sneak' },
        { track: 'actor', op: 'moveTo', t: 0.3, id: 'felix', path: [[22, 8]], speed: 1.8, anim: 'sneak' },
        { track: 'actor', op: 'moveTo', t: 2.7, id: 'ghost', path: [[14, 7]], speed: 1.2, anim: 'wander' },
        { track: 'camera', op: 'pan', t: 2.7, to: [14, 7], dur: 0.9, ease: 'inOut' },
        cue(2.7, 'afterimage_reel'),
        { track: 'camera', op: 'follow', t: 3.9, target: 'theo', lead: [-2, 0], lerp: 0.1 },
      ],
    },
    // ═══ 人物与世界 ═══
    {
      id: '#7', at: beat(8, 3), map: 'map_main_street', layer: 'real', events: [
        theo([20, 9], 'right', 'ride'), june([18.6, 9], 'right', 'ride'), felix([17.2, 9], 'right', 'ride'),
        { track: 'camera', op: 'cut', t: 0, at: [23, 8.5], zoom: 2.0 },
        { track: 'camera', op: 'follow', t: 0, target: 'theo', lead: [3, -0.5], lerp: 0.2 },
        { track: 'actor', op: 'moveTo', t: 0, id: 'theo', path: [[38, 9]], dur: 2.6, anim: 'ride', ease: 'out' },
        { track: 'actor', op: 'moveTo', t: 0, id: 'june', path: [[36.6, 9]], dur: 2.6, anim: 'ride', ease: 'out' },
        { track: 'actor', op: 'moveTo', t: 0, id: 'felix', path: [[35.2, 9]], dur: 2.6, anim: 'ride', ease: 'out' },
        { track: 'fx', op: 'particles', t: 0, kind: 'leaves', rate: 10 },
        { track: 'ui', op: 'card', t: 0, text: '1984 · 雾松镇', dur: 1.4 },
        cue(1.1, 'bike_bell'), cue(2.5, 'bike_brake'),
      ],
    },
    {
      id: '#8', at: beat(9, 4), map: 'map_backroom', layer: 'real', events: [
        cue(0, 'music_drop'),
        lamp(0, 'lamp_backroom_ceiling', 'on'),
        theo(add(P.poolTable, -1, 2), 'down'), felix(add(P.poolTable, 1, 2), 'down'),
        { track: 'camera', op: 'cut', t: 0, at: add(P.poolTable, 0, 1.6), zoom: 2.4 },
        { track: 'camera', op: 'push', t: 0, zoom: 2.8, dur: 2.7, ease: 'out' },
        { track: 'actor', op: 'face', t: 0.3, id: 'felix', dir: 'left' },
        { track: 'ui', op: 'dialogue', t: 0.4, speaker: '菲利克斯', text: '那天晚上你本来要去暗房的，对吧？', dur: 2.1, cps: 9 },
        cue(1.6, 'lamp_creak'),
        { track: 'actor', op: 'face', t: 1.9, id: 'theo', dir: 'down' },
      ],
    },
    {
      id: '#9', at: beat(11, 1), map: 'map_main_street', layer: 'real', events: [
        { track: 'camera', op: 'cut', t: 0, at: add(P.police, 0, 1), zoom: 2.6 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.0, dur: 1.6, ease: 'linear' },
        { track: 'ui', op: 'closeup', t: 0.25, id: 'inspect_main_street_police', dur: 1.35 },
        cue(0.25, 'paper_rustle'),
        { track: 'ui', op: 'card', t: 0.5, text: '他失踪了', dur: 1.1 },
      ],
    },
    // ═══ 静：一拍 ═══
    {
      id: '#10', at: beat(11, 4), map: 'map_school', layer: 'dark', events: [
        theo([20, 8], 'left', undefined, 'dark'),
        ghost('ghost', [14, 7], 'listen_right'),
        { track: 'camera', op: 'cut', t: 0, at: [17, 8], zoom: 2.0 },
        { track: 'fx', op: 'light', t: 0, id: 'theo', on: false, blackout: true },
        cue(0, 'flashlight_off'), cue(0.02, 'silence'), cue(0.4, 'heartbeat'),
      ],
    },
    // ═══ 爆发蒙太奇：每刀 2 拍 ═══
    {
      id: '#11', at: beat(12, 1), map: 'map_backroom', layer: 'real', events: [
        cue(0, 'drop_impact'), cue(0.1, 'arcade_blips'),
        { track: 'ui', op: 'arcade', t: 0, dur: 2 * BT, input: ['D', 'A', 'A', 'D'] },
      ],
    },
    {
      id: '#12', at: beat(12, 3), map: 'map_main_street', layer: 'real', events: [
        { track: 'camera', op: 'cut', t: 0, at: [18, 6], zoom: 2.0 },
        { track: 'ui', op: 'dial', t: 0, dur: 2 * BT, digits: '5550117' },
        cue(0, 'dial_keys'),
      ],
    },
    {
      id: '#13', at: beat(13, 1), map: 'map_backroom', layer: 'real', events: [
        { track: 'ui', op: 'clueboard', t: 0, dur: 2 * BT, input: ['clue_symbol_tower', 'clue_symbol_drop'] },
        cue(0.05, 'pin_tap'), cue(0.7, 'deduce_stamp'),
      ],
    },
    {
      id: '#14', at: beat(13, 3), map: 'map_main_street', layer: 'real', events: [
        { track: 'camera', op: 'cut', t: 0, at: add(P.sheriff, -1, 1), zoom: 1.8 },
        { track: 'ui', op: 'd20', t: 0, dur: 2 * BT, value: 17, label: '成功' },
        cue(0, 'd20_roll'), cue(0.75, 'd20_success'),
      ],
    },
    {
      // 菲利克斯拉弹弓（aim），石子划弧打中坏路灯
      id: '#15', at: beat(14, 1), map: 'map_northridge_outskirts', layer: 'dark', events: [
        { track: 'fx', op: 'light', t: 0, darkness: 0.6 }, // 暗面蒙太奇提亮，人物和叠影要看得清
        felix(add(P.bush, 0, 1), 'right', undefined, 'dark'),
        { track: 'actor', op: 'play', t: 0, id: 'felix', anim: 'aim', hold: true },
        { track: 'camera', op: 'cut', t: 0, at: add(P.bush, 1, 0.5), zoom: 2.4 },
        cue(0.4, 'slingshot'), cue(0.6, 'glass_ping'),
        { track: 'fx', op: 'projectile', t: 0.4, from: add(P.bush, 0.4, 0.3), to: add(P.faultyLamp, 0, -1.5), dur: 0.2, arc: 0.4 },
        lamp(0.6, 'lamp_outskirts_faulty', 'off'), lamp(0.75, 'lamp_outskirts_faulty', 'on'),
        lamp(0.85, 'lamp_outskirts_faulty', 'off'), lamp(1.0, 'lamp_outskirts_faulty', 'on'),
      ],
    },
    {
      id: '#16', at: beat(14, 3), map: 'map_forest_edge', layer: 'real', tod: 'night', events: [
        june(P.juneGuard, 'down'),
        { track: 'camera', op: 'cut', t: 0, at: P.juneGuard, zoom: 2.6 },
        { track: 'ui', op: 'dialogue', t: 0, speaker: '对讲机', portrait: 'portrait_ezra', text: '……西奥……你说过……会来的……', dur: 2 * BT, cps: 14 },
        cue(0, 'radio_static'),
      ],
    },
    {
      // 西奥标记 → 叠影头顶标记框 + 虚线巡逻路线
      id: '#17', at: beat(15, 1), map: 'map_school', layer: 'dark', events: [
        { track: 'fx', op: 'light', t: 0, darkness: 0.6 }, // 暗面蒙太奇提亮，人物和叠影要看得清
        theo([22, 8], 'down', undefined, 'dark'),
        ghost('ghost', [18, 7], 'wander_left'),
        { track: 'camera', op: 'cut', t: 0, at: [20, 7.6], zoom: 2.2 },
        { track: 'actor', op: 'play', t: 0.15, id: 'theo', anim: 'mark', hold: true },
        cue(0.3, 'mark_ping'),
        { track: 'fx', op: 'mark', t: 0.3, target: 'ghost', dur: 2 * BT - 0.3, path: [[14, 7], [10, 7]] },
      ],
    },
    {
      id: '#18', at: beat(15, 3), keep: true, events: [
        { track: 'actor', op: 'play', t: 0, id: 'theo', anim: null },
        { track: 'actor', op: 'face', t: 0, id: 'theo', dir: 'left' },
        { track: 'fx', op: 'light', t: 0, id: 'theo', on: true, focus: true, dir: 195 },
        { track: 'camera', op: 'cut', t: 0, at: [19, 7.5], zoom: 2.4 },
        { track: 'actor', op: 'play', t: 0.2, id: 'ghost', anim: 'stun_right' },
        cue(0.2, 'focus_hiss'),
        { track: 'ui', op: 'card', t: 0, text: '解谜 · 潜行 · 逃跑', dur: 2 * BT - 0.02 }, // 换镜头会清掉字卡，所以放满本镜头
        { track: 'actor', op: 'play', t: 0.7, id: 'ghost', anim: 'recoil_right' },
      ],
    },
    {
      // 储物柜状态图已由美术合进 claude/trailer-engine bc9e99d
      id: '#19', at: beat(16, 1), map: 'map_school', layer: 'dark', events: [
        { track: 'fx', op: 'light', t: 0, darkness: 0.6 }, // 暗面蒙太奇提亮，人物和叠影要看得清
        // 柜子没有状态贴图映射：用 tex 演员换图（锚点底边中点，柜子图锚点 0.5,0.75，所以 y 往下挪 0.5 格）
        { track: 'actor', op: 'spawn', t: 0, id: 'locker_open', tex: 'st_hide_school_locker_open_dark', at: [3, 11], layer: 'dark' },
        ghost('ghost', [6, 12], 'focus_left'),
        { track: 'camera', op: 'cut', t: 0, at: P.locker2, zoom: 2.6 },
        { track: 'actor', op: 'hide', t: 0.1, id: 'locker_open' },
        { track: 'actor', op: 'spawn', t: 0.1, id: 'locker_closed', tex: 'st_hide_school_locker_closed_dark', at: [3, 11], layer: 'dark' },
        cue(0.1, 'locker_slam'),
        { track: 'actor', op: 'moveTo', t: 0.2, id: 'ghost', path: [[3.6, 13]], speed: 1.5, anim: 'focus' },
        cue(0.3, 'breath_held'),
      ],
    },
    {
      // 踢到罐子：声波环荡开
      id: '#20', at: beat(16, 3), map: 'map_school', layer: 'dark', events: [
        { track: 'fx', op: 'light', t: 0, darkness: 0.6 }, // 暗面蒙太奇提亮，人物和叠影要看得清
        felix(P.pebbles, 'left', undefined, 'dark'),
        ghost('ghost', add(P.pebbles, -6, -1), 'wander_left'),
        { track: 'camera', op: 'cut', t: 0, at: add(P.pebbles, -2, 0), zoom: 2.0 },
        cue(0.1, 'can_kick'),
        { track: 'actor', op: 'play', t: 0.5, id: 'ghost', anim: 'listen_right' },
        cue(0.6, 'ring_low'),
        { track: 'fx', op: 'ring', t: 0.1, at: P.pebbles, radius: 6, dur: 1.0, lure: true },
      ],
    },
    {
      id: '#21', at: beat(17, 1), map: 'map_forest_edge', layer: 'real', tod: 'night', events: [
        june(add(P.cabinHook, 0, 1), 'up'),
        { track: 'actor', op: 'play', t: 0, id: 'june', anim: 'interact', hold: true },
        lamp(0, 'gate_forest_cabin', 'closed'),
        { track: 'camera', op: 'cut', t: 0, at: P.cabinGate, zoom: 2.4 },
        { track: 'fx', op: 'fog', t: 0, density: 0.35 },
        lamp(0.4, 'gate_forest_cabin', 'open'),
        cue(0.4, 'red_gate_hum'),
      ],
    },
    {
      id: '#22', at: beat(17, 3), map: 'map_forest_edge', layer: 'dark', events: [
        { track: 'fx', op: 'light', t: 0, darkness: 0.6 }, // 暗面蒙太奇提亮，人物和叠影要看得清
        theo([26, 9], 'up', 'sneak', 'dark'), felix([27, 10], 'up', 'sneak', 'dark'),
        { track: 'actor', op: 'moveTo', t: 0, id: 'theo', path: [[28, 6]], speed: 1.6, anim: 'sneak' },
        { track: 'actor', op: 'moveTo', t: 0, id: 'felix', path: [[29, 7]], speed: 1.6, anim: 'sneak' },
        { track: 'camera', op: 'cut', t: 0, at: [27, 8], zoom: 1.6 },
        { track: 'camera', op: 'pan', t: 0, to: [29, 6], dur: 2 * BT, ease: 'linear' },
        { track: 'fx', op: 'fog', t: 0, density: 0.3, speed: 0.3 },
        { track: 'fx', op: 'particles', t: 0, kind: 'ash', rate: 10 },
        cue(0, 'afterimage_reel'),
      ],
    },
    {
      id: '#23', at: beat(18, 1), map: 'map_school', layer: 'dark', events: [
        { track: 'fx', op: 'light', t: 0, darkness: 0.6 }, // 暗面蒙太奇提亮，人物和叠影要看得清
        ghost('ghost', [18, 7], 'focus_left'),
        { track: 'camera', op: 'cut', t: 0, at: [18, 6.5], zoom: 2.6 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.2, dur: BT, ease: 'in' },
        { track: 'actor', op: 'play', t: 0.05, id: 'ghost', anim: 'chase_down' },
        { track: 'fx', op: 'negative', t: 0.05, from: 1, to: 0, dur: 0.1 },
        cue(0.05, 'impact_hit'),
      ],
    },
    {
      id: '#24', at: beat(18, 2), map: 'map_northridge_outskirts', layer: 'dark', events: [
        { track: 'fx', op: 'light', t: 0, darkness: 0.6 }, // 暗面蒙太奇提亮，人物和叠影要看得清
        felix([20, 15], 'left', 'run', 'dark'),
        ghost('ghost', [22, 10], 'wander_left'), ghost('ghost2', [25, 11], 'wander_left'),
        { track: 'camera', op: 'cut', t: 0, at: [18, 14.5], zoom: 2.0 },
        { track: 'camera', op: 'follow', t: 0, target: 'felix', lead: [-2, 0], lerp: 0.2 },
        { track: 'actor', op: 'moveTo', t: 0, id: 'felix', path: [add(P.faultyLamp, 1, 1)], speed: 4, anim: 'run' },
        lamp(0.6, 'lamp_outskirts_faulty', 'on'), lamp(0.9, 'lamp_outskirts_faulty', 'off'),
        lamp(1.1, 'lamp_outskirts_faulty', 'on'), lamp(1.6, 'lamp_outskirts_faulty', 'off'), lamp(1.8, 'lamp_outskirts_faulty', 'on'),
        { track: 'actor', op: 'moveTo', t: 1.0, id: 'ghost', path: [add(P.faultyLamp, 2, 0)], speed: 1.6, anim: 'chase' },
        { track: 'actor', op: 'moveTo', t: 1.2, id: 'ghost2', path: [add(P.faultyLamp, 3, -1)], speed: 1.6, anim: 'chase' },
        cue(0, 'footsteps_run'), cue(1.6, 'riser'),
      ],
    },
    // ═══ 高潮 ═══
    {
      // 4.4 追逐路线按地图大致位置写，调镜头时以实际碰撞为准
      id: '#25', at: beat(19, 3), map: 'map_school', layer: 'dark', events: [
        theo([25, 3], 'down', 'run', 'dark'),
        ghost('ghost', [25, 0], 'chase_down'),
        { track: 'fx', op: 'light', t: 0, id: 'theo', on: true, dir: 90 },
        { track: 'fx', op: 'fog', t: 0, density: 0.5, color: '#5a1010' },
        { track: 'camera', op: 'cut', t: 0, at: [25, 5.5], zoom: 2.0 },
        { track: 'camera', op: 'follow', t: 0, target: 'theo', lead: [0, 2.5], lerp: 0.15 },
        { track: 'actor', op: 'moveTo', t: 0, id: 'theo', path: [add(P.darkGate, 0, -1)], speed: 3.6, anim: 'run' },
        { track: 'actor', op: 'moveTo', t: 0.3, id: 'ghost', path: [add(P.darkGate, 0, -2)], speed: 3.9, anim: 'chase' },
        { track: 'camera', op: 'shake', t: 0, dur: 3.8, amp: 0.6, freq: 9 },
        cue(0, 'climax_drums'), cue(0, 'afterimage_reel_loud'),
        { track: 'camera', op: 'push', t: 3.1, zoom: 2.6, dur: 0.7, ease: 'in' },
      ],
    },
    {
      id: '#26', at: beat(21, 2), keep: true, events: [
        { track: 'fx', op: 'cross', t: 0, to: 'real', dur: 0.55 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.2, dur: 0.55, ease: 'in' },
        cue(0, 'cross_whoosh'),
      ],
    },
    {
      id: '#27', at: beat(21, 3), map: 'map_northridge_outskirts', layer: 'dark', events: [
        { track: 'fx', op: 'light', t: 0, darkness: 0.3 },
        { track: 'actor', op: 'spawn', t: 0, id: 'guardian', tex: 'spr_guardian_silhouette', at: [20, 9.5], layer: 'dark', alpha: 1, scale: 2, depth: 11000, blur: 0.6, tint: '#06080c' },
        { track: 'fx', op: 'glow', t: 0, id: 'backlight', at: [20, 5.5], r: 7, alpha: 0.9, dur: 0.8 }, // 背光衬出剪影
        ghost('ghost', [16, 10], 'wander_right'), ghost('ghost2', [25, 11], 'wander_left'),
        { track: 'fx', op: 'fog', t: 0, density: 0.55, speed: 0.15, color: '#9aa8b4', depth: 10500 }, // 浅灰雾托底，深色剪影才显得出来
        { track: 'camera', op: 'cut', t: 0, at: [20, 5.5], zoom: 1.2 },
        { track: 'camera', op: 'pull', t: 0, zoom: 0.9, dur: 3.2, ease: 'out' },
        { track: 'actor', op: 'play', t: 0.6, id: 'guardian', anim: 'spr_guardian_silhouette_turn', hold: true },
        { track: 'actor', op: 'play', t: 1.4, id: 'ghost', anim: 'focus_up' },
        { track: 'actor', op: 'play', t: 1.4, id: 'ghost2', anim: 'focus_up' },
        cue(0, 'sub_swell'),
        cue(beat(23, 1) - beat(21, 3) - 0.01, 'hard_cut'),
        { track: 'fx', op: 'fade', t: beat(23, 1) - beat(21, 3) - 0.01, to: 1 },
      ],
    },
    // ═══ logo ═══
    {
      // 标题场景：M1 片基，从负片显影
      id: '#28', at: beat(23, 1), map: 'map_backroom', layer: 'real', events: [
        cue(0, 'logo_impact'), cue(0.05, 'shutter'),
        { track: 'ui', op: 'title', t: 0, text: '雾松镇', sub: '第一章：没有主持人的周六', dur: beat(25, 3) - beat(23, 1), develop: 1.2 },
      ],
    },
    // ═══ 敲门结尾 ═══
    {
      id: '#29', at: beat(25, 3), map: 'map_backroom', layer: 'real', tod: 'night', events: [
        lamp(0, 'lamp_backroom_ceiling', 'on'),
        theo(add(P.poolTable, 0, 2), 'up'), june(add(P.poolTable, 2, 1), 'left'), felix(add(P.poolTable, -2, 1), 'right'),
        { track: 'camera', op: 'cut', t: 0, at: [7, 8], zoom: 1.8 },
        cue(0, 'clock_tick'),
      ],
    },
    {
      // 需美术：三人 startle
      id: '#30', at: beat(26, 1), keep: true, events: [
        cue(0, 'knock'),
        { track: 'actor', op: 'play', t: 0, id: 'theo', anim: 'startle', hold: true },
        { track: 'actor', op: 'play', t: 0, id: 'june', anim: 'startle', hold: true },
        { track: 'actor', op: 'play', t: 0, id: 'felix', anim: 'startle', hold: true },
        cue(BT, 'knock'),
        { track: 'camera', op: 'cut', t: BT, at: [6, 9], zoom: 2.2 },
        cue(2 * BT, 'knock'),
        { track: 'camera', op: 'cut', t: 2 * BT, at: add(P.backDoor, 0, -1), zoom: 2.6 },
      ],
    },
    {
      // 雷恩只露黄雨衣背影：后门在下墙，她站在门外朝上（面向屋里），镜头从上方只看到雨衣背面和兜帽；不露脸、不说话
      id: '#31', at: beat(26, 4), keep: true, events: [
        lamp(0, 'door_backroom_back', 'open'),
        { track: 'actor', op: 'spawn', t: 0, id: 'wren', char: 'char_wren', at: add(P.backDoor, 0, 1), face: 'up' },
        { track: 'fx', op: 'rain', t: 0, intensity: 0.8 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.0, dur: BT * 2, ease: 'out' },
        cue(0, 'door_open_rain'),
        { track: 'fx', op: 'fade', t: beat(27, 2) - beat(26, 4) - 0.01, to: 1 },
      ],
    },
    // ═══ CTA ═══
    {
      // 结尾卡：M1 片基压暗。网址未定，占位
      id: '#32', at: beat(27, 2), map: 'map_backroom', layer: 'real', events: [
        cue(0, 'riff_last'), cue(1.6, 'film_runout'),
        { track: 'ui', op: 'title', t: 0, text: '第一章 · 网页免费试玩', small: '（试玩网址）', dur: 60 - beat(27, 2), develop: 0.4, dim: 0.5, size: 96 },
      ],
    },
  ],
};
