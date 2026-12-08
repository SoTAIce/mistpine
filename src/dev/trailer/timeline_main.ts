// A 版主预告（60 秒，1920×1080）主线版时间轴。对应 docs/marketing/trailer_design.md §12.1。
// 以第一章故事为骨架：暗房消失 → 他没有来 → 没有主持人了 → 旧相机拍到那一边 → 去那边找他 → 他还在 → 别过来 → logo → 敲门 → CTA。
// 格式见 types.ts（引擎归程序会话）；本文件归宣传会话。镜头边界用拍号 n（0 起，BPM 110）。
// 主街取景限制：镜头中心 x ≥ 18 格（避开街机厅橱窗的图案）。
import { beat, type Ev, type Timeline, type TilePt } from './types';

const BT = 60 / 110;
/** 第 n 拍（0 起）的秒数 */
const B = (n: number): number => beat(Math.floor(n / 4) + 1, (n % 4) + 1);
/** 从 n0 拍到 n1 拍的时长 */
const D = (n0: number, n1: number): number => B(n1) - B(n0);
type Face = 'down' | 'up' | 'left' | 'right';

const P = {
  trays: [21, 18] as TilePt, sink: [24, 14] as TilePt, darkroomDoor: [23, 19] as TilePt, darkGate: [25, 15] as TilePt,
  locker2: [3, 12] as TilePt, hangingFilm: [46, 11] as TilePt,
  poolTable: [9, 6] as TilePt, backDoor: [3, 11] as TilePt, police: [46, 5] as TilePt,
  ezraPhoto: [11, 4] as TilePt, ezraDesk: [10, 4] as TilePt,
  cabinHook: [18, 13] as TilePt, cabinGate: [18, 14] as TilePt, burnWall: [33, 5] as TilePt,
  guardian: [20, 1] as TilePt,
};
const add = (p: TilePt, dx: number, dy: number): TilePt => [p[0] + dx, p[1] + dy];
const kid = (id: string, char: string) => (at: TilePt, face: Face = 'down', anim?: string, layer?: 'real' | 'dark'): Ev =>
  ({ track: 'actor', op: 'spawn', t: 0, id, char, at, face, anim, layer });
const theo = kid('theo', 'char_theo'), june = kid('june', 'char_june'), felix = kid('felix', 'char_felix'), ezra = kid('ezra', 'char_ezra');
const ghost = (id: string, at: TilePt, anim: string, alpha?: number, layer: 'real' | 'dark' = 'dark', depth?: number): Ev =>
  ({ track: 'actor', op: 'spawn', t: 0, id, monster: 'monster_afterimage', at, face: 'left', anim, alpha, layer, depth });
const cue = (t: number, name: string): Ev => ({ track: 'cue', t, name });
const obj = (t: number, id: string, state: string): Ev => ({ track: 'fx', op: 'object', t, id, state });
const card = (t: number, text: string, dur: number): Ev => ({ track: 'ui', op: 'card', t, text, dur });
/** 暗房红灯：不放临时灯，只把黑暗染成暗红 */
const SAFELIGHT: Ev = { track: 'fx', op: 'light', t: 0, darkness: 0.72, tint: '#3a0505' };
const DARK_LIFT: Ev = { track: 'fx', op: 'light', t: 0, darkness: 0.6 };

export const timeline: Timeline = {
  id: 'main_story', canvas: 'landscape', fps: 30, bpm: 110, duration: 60, grain: 0.18, vignette: 0.3,
  shots: [
    // ═══ 1 钩子：暗房消失（0–16 拍）═══
    {
      id: '1a', at: B(0), map: 'map_school', layer: 'real', tod: 'night', events: [
        SAFELIGHT, cue(0, 'drone_low'), cue(0.3, 'developer_liquid'),
        ezra(add(P.trays, 0, 1), 'up'),
        { track: 'actor', op: 'play', t: 0, id: 'ezra', anim: 'interact', hold: true },
        { track: 'camera', op: 'cut', t: 0, at: add(P.trays, 0, 1.2), zoom: 3.0 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.3, dur: D(0, 6), ease: 'inOut' },
        // 身后（镜头这一侧）远处，一个淡淡的重影
        { track: 'actor', op: 'spawn', t: 0, id: 'ghost', tex: 'spr_afterimage_c', frame: 0, at: add(P.trays, 0.8, 3.6), alpha: 0, depth: 10700, blur: 0.7, tint: '#140606' }, // 现实层里叠影不画，用贴图
        { track: 'actor', op: 'fade', t: 1.0, id: 'ghost', to: 0.45, dur: 1.0 },
        { track: 'actor', op: 'fade', t: 2.5, id: 'ghost', to: 0, dur: 0.5 },
        cue(1.2, 'heartbeat'),
      ],
    },
    {
      id: '1b', at: B(6), keep: true, events: [
        // 再出现时近了一大截
        { track: 'actor', op: 'hide', t: 0, id: 'ghost' },
        { track: 'actor', op: 'spawn', t: 0, id: 'ghost2', tex: 'spr_afterimage_c', frame: 0, at: add(P.trays, 1.2, 2.0), alpha: 0, depth: 10700, blur: 0.5, tint: '#140606' }, // 现实层里叠影不画，用贴图
        { track: 'actor', op: 'fade', t: 0.2, id: 'ghost2', to: 0.7, dur: 0.8 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.6, dur: D(6, 10), ease: 'in' },
        cue(0.4, 'heartbeat'), cue(1.4, 'heartbeat'),
      ],
    },
    {
      id: '1c', at: B(10), keep: true, events: [
        // 他回头：身后什么都没有
        { track: 'actor', op: 'hide', t: 0.15, id: 'ghost2' },
        { track: 'actor', op: 'play', t: 0.1, id: 'ezra', anim: null },
        { track: 'actor', op: 'face', t: 0.1, id: 'ezra', dir: 'down' },
        { track: 'camera', op: 'cut', t: 0.1, at: add(P.trays, 0, 1.5), zoom: 3.8 },
        cue(0.1, 'turn_sting'),
      ],
    },
    {
      id: '1d', at: B(13), keep: true, events: [
        // 走到门口握门把手 → 白光
        { track: 'actor', op: 'moveTo', t: 0, id: 'ezra', path: [add(P.trays, 1, 1), add(P.darkroomDoor, 0, -0.6)], dur: 0.6, anim: 'walk', face: 'down' },
        { track: 'camera', op: 'follow', t: 0, target: 'ezra', lead: [0, -0.5], lerp: 0.2 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.4, dur: 0.6 },
        { track: 'actor', op: 'play', t: 0.62, id: 'ezra', anim: 'interact', hold: true },
        cue(0.65, 'door_handle'),
      ],
    },
    {
      id: '1e', at: B(15), map: 'map_school', layer: 'real', events: [
        // 白光落在第 15 拍（音乐同点），随后一小段静
        { track: 'fx', op: 'fade', t: 0, to: 1, color: '#eef6ff' }, cue(0, 'white_flash'),
        { track: 'fx', op: 'fade', t: 0.2, to: 1, color: '#000000', dur: 0.15 }, cue(0.2, 'silence'),
      ],
    },
    // ═══ 2 周六，少了一个人（16–27）═══
    {
      id: '2a', at: B(16), map: 'map_backroom', layer: 'real', events: [
        obj(0, 'lamp_backroom_ceiling', 'on'),
        // 以斯拉的位置（台球桌下方正中）空着
        theo(add(P.poolTable, -2, 1), 'right'), june(add(P.poolTable, 2, 1), 'left'), felix(add(P.poolTable, -1, 2.2), 'up'),
        { track: 'camera', op: 'cut', t: 0, at: add(P.poolTable, 0, 1.4), zoom: 2.2 },
        { track: 'camera', op: 'push', t: 0, zoom: 2.6, dur: D(16, 23), to: add(P.poolTable, 1, 2), ease: 'out' },
        card(0.3, '周六，他没有来', 3.2),
        cue(0, 'saturday_pad'),
      ],
    },
    {
      id: '2b', at: B(23), map: 'map_main_street', layer: 'real', events: [
        { track: 'camera', op: 'cut', t: 0, at: add(P.police, 0, 1), zoom: 2.6 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.0, dur: D(23, 27), ease: 'linear' },
        { track: 'ui', op: 'closeup', t: 0.15, id: 'inspect_main_street_police', dur: D(23, 27) - 0.25 },
        cue(0.15, 'paper_rustle'),
      ],
    },
    // ═══ 3 自己做决定（27–39）═══
    {
      id: '3a', at: B(27), map: 'map_backroom', layer: 'real', events: [
        obj(0, 'lamp_backroom_ceiling', 'on'),
        theo(add(P.poolTable, -1, 2), 'down'), june(add(P.poolTable, 1, 2), 'left'), felix(add(P.poolTable, 0, 3), 'up'),
        { track: 'camera', op: 'cut', t: 0, at: add(P.poolTable, 0, 2.2), zoom: 2.6 },
        { track: 'camera', op: 'push', t: 0, zoom: 2.9, dur: D(27, 33), ease: 'out' },
        card(0, '没有主持人了', 1.2),
        { track: 'ui', op: 'dialogue', t: 1.1, speaker: 'char_june', text: '那就照规矩来。主持人不在，玩家投票。', dur: D(27, 33) - 1.15, cps: 12 },
        { track: 'actor', op: 'face', t: 1.8, id: 'theo', dir: 'right' },
      ],
    },
    {
      id: '3b', at: B(33), map: 'map_main_street', layer: 'real', events: [
        theo([20, 9], 'right', 'ride'), june([18.6, 9], 'right', 'ride'), felix([17.2, 9], 'right', 'ride'),
        { track: 'camera', op: 'cut', t: 0, at: [23, 8.5], zoom: 2.0 },
        { track: 'camera', op: 'follow', t: 0, target: 'theo', lead: [3, -0.5], lerp: 0.2 },
        { track: 'actor', op: 'moveTo', t: 0, id: 'theo', path: [[40, 9]], dur: D(33, 39), anim: 'ride' },
        { track: 'actor', op: 'moveTo', t: 0, id: 'june', path: [[38.6, 9]], dur: D(33, 39), anim: 'ride' },
        { track: 'actor', op: 'moveTo', t: 0, id: 'felix', path: [[37.2, 9]], dur: D(33, 39), anim: 'ride' },
        { track: 'fx', op: 'particles', t: 0, kind: 'leaves', rate: 10 },
        cue(0, 'drums_in'), cue(0.8, 'bike_bell'),
      ],
    },
    // ═══ 4 线索：旧相机（39–55）═══
    {
      id: '4a', at: B(39), map: 'map_gray_house', layer: 'real', events: [
        theo(add(P.ezraPhoto, 0, 1.6), 'up'),
        { track: 'camera', op: 'cut', t: 0, at: add(P.ezraPhoto, 0, 1.0), zoom: 2.6 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.0, dur: D(39, 45), ease: 'inOut' },
        { track: 'actor', op: 'play', t: 0.2, id: 'theo', anim: 'interact', hold: true },
        cue(0.4, 'pickup'),
        { track: 'actor', op: 'play', t: 1.6, id: 'theo', anim: 'photo', hold: true },
        { track: 'ui', op: 'viewfinder', t: 2.2, on: true },
        cue(2.4, 'film_advance'),
      ],
    },
    {
      id: '4b', at: B(45), keep: true, events: [
        cue(0, 'shutter'),
        { track: 'fx', op: 'flash', t: 0, dur: 0.1, hold: 0.1 },
      ],
    },
    {
      id: '4c', at: B(46), map: 'map_gray_house', layer: 'dark', events: [
        theo(add(P.ezraPhoto, 0, 1.6), 'up', undefined, 'dark'),
        { track: 'actor', op: 'play', t: 0, id: 'theo', anim: 'photo', hold: true },
        { track: 'ui', op: 'viewfinder', t: 0, on: true },
        { track: 'camera', op: 'cut', t: 0, at: add(P.ezraPhoto, 0, 0.6), zoom: 3.0 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.3, dur: D(46, 50), ease: 'out' },
        DARK_LIFT,
        { track: 'fx', op: 'flash', t: 0, dur: 0.4, hold: 0.05 },
        { track: 'fx', op: 'negative', t: 0, from: 1, to: 0, dur: 1.2, ease: 'out' },
        { track: 'fx', op: 'particles', t: 0, kind: 'ash', rate: 10 },
        // 暗面房间墙上，以斯拉留下的粉笔"水滴"
        { track: 'fx', op: 'burn', t: 0.5, at: [12.5, 3.2], symbol: 'drop', dur: 1.0, style: 'chalk', size: 1.4 },
        card(0.3, '相机拍到那一边', 1.8),
        // 暗面画面显影完再截图，给下一镜显影盘里的相纸用
        { track: 'fx', op: 'snapshot', t: D(46, 50) - 0.05, key: 'ezra_room_dark' },
        cue(0, 'cold_impact'),
      ],
    },
    {
      id: '4d', at: B(50), map: 'map_school', layer: 'real', tod: 'night', events: [
        SAFELIGHT,
        theo(add(P.trays, -1.4, 0.9), 'right'), // 站在盘子左边，别挡住照片
        { track: 'actor', op: 'play', t: 0, id: 'theo', anim: 'interact', hold: true },
        // 显影盘里浮出刚才那张照片
        { track: 'actor', op: 'spawn', t: 0, id: 'print', tex: 'ezra_room_dark', at: add(P.trays, 0.2, -0.1), scale: 0.012, alpha: 0, depth: 10700 },
        { track: 'actor', op: 'fade', t: 0.2, id: 'print', to: 0.95, dur: 1.8 },
        { track: 'camera', op: 'cut', t: 0, at: add(P.trays, 0, 0.3), zoom: 3.4 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.8, dur: D(50, 55), ease: 'out' },
        cue(0.1, 'developer_liquid'),
      ],
    },
    // ═══ 5 走进去（55–77）═══
    {
      id: '5a', at: B(55), map: 'map_school', layer: 'real', tod: 'night', events: [
        SAFELIGHT,
        theo(add(P.sink, 0, 1), 'up'),
        { track: 'actor', op: 'play', t: 0, id: 'theo', anim: 'interact', hold: true },
        { track: 'camera', op: 'cut', t: 0, at: add(P.sink, 0, 0.4), zoom: 2.8 },
        cue(0.1, 'water_touch'),
        { track: 'fx', op: 'cross', t: 0.2, to: 'dark', dur: 1.2 },
        { track: 'fx', op: 'light', t: 0.8, darkness: null, tint: null },
        { track: 'camera', op: 'push', t: 0.2, zoom: 3.3, dur: 1.2, ease: 'in' },
        cue(0.2, 'cross_whoosh'),
        card(0.9, '去那边找他', 1.2),
      ],
    },
    {
      id: '5b', at: B(59), map: 'map_school', layer: 'dark', events: [
        cue(0, 'footsteps_soft'), cue(0, 'riff_filtered'),
        theo([30, 8], 'left', 'sneak', 'dark'), june([31, 8], 'left', 'sneak', 'dark'), felix([32, 8], 'left', 'sneak', 'dark'),
        ghost('ghost', [12, 7], 'wander_right'),
        { track: 'fx', op: 'light', t: 0, id: 'theo', on: true, dir: 180 },
        { track: 'fx', op: 'light', t: 0, darkness: 0.75 },
        { track: 'fx', op: 'particles', t: 0, kind: 'ash', rate: 10 },
        { track: 'camera', op: 'cut', t: 0, at: [28, 8], zoom: 2.2 },
        { track: 'camera', op: 'follow', t: 0, target: 'theo', lead: [-2, 0], lerp: 0.12 },
        { track: 'actor', op: 'moveTo', t: 0, id: 'theo', path: [[22, 8]], speed: 1.8, anim: 'sneak' },
        { track: 'actor', op: 'moveTo', t: 0.15, id: 'june', path: [[23, 8]], speed: 1.8, anim: 'sneak' },
        { track: 'actor', op: 'moveTo', t: 0.3, id: 'felix', path: [[24, 8]], speed: 1.8, anim: 'sneak' },
        { track: 'actor', op: 'moveTo', t: 1.2, id: 'ghost', path: [[17, 7]], speed: 1.4, anim: 'wander' },
        cue(1.2, 'afterimage_reel'),
      ],
    },
    {
      id: '5c', at: B(65), map: 'map_school', layer: 'dark', events: [
        DARK_LIFT,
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
      id: '5d', at: B(67), map: 'map_school', layer: 'dark', events: [
        DARK_LIFT,
        theo([22, 8], 'left', undefined, 'dark'),
        ghost('ghost', [18, 7], 'focus_right'),
        { track: 'fx', op: 'light', t: 0, id: 'theo', on: true, focus: true, dir: 195 },
        { track: 'camera', op: 'cut', t: 0, at: [20, 7.5], zoom: 2.4 },
        { track: 'actor', op: 'play', t: 0.15, id: 'ghost', anim: 'stun_right' },
        cue(0.15, 'focus_hiss'),
        { track: 'actor', op: 'play', t: 0.6, id: 'ghost', anim: 'recoil_right' },
      ],
    },
    {
      // 晾挂的底片：他是怎么消失的
      id: '5e', at: B(69), map: 'map_school', layer: 'dark', events: [
        DARK_LIFT,
        theo(add(P.hangingFilm, 0, 2), 'up', undefined, 'dark'), june(add(P.hangingFilm, -1, 2.4), 'up', undefined, 'dark'),
        { track: 'fx', op: 'light', t: 0, id: 'theo', on: true, dir: 270 },
        { track: 'camera', op: 'cut', t: 0, at: add(P.hangingFilm, 0, 1), zoom: 2.6 },
        { track: 'ui', op: 'closeup', t: 0.4, id: 'inspect_school_dark_hanging_film', dur: D(69, 73) - 0.5 },
        cue(0.4, 'film_reveal'),
      ],
    },
    {
      id: '5f', at: B(73), map: 'map_school', layer: 'dark', events: [
        theo([25, 3], 'down', 'run', 'dark'),
        ghost('ghost', [25, 1.3], 'chase_down'), // 离西奥近一点，两人都入画
        { track: 'fx', op: 'light', t: 0, id: 'theo', on: true, dir: 90 },
        { track: 'fx', op: 'light', t: 0, darkness: 0.6 },
        { track: 'fx', op: 'fog', t: 0, density: 0.5, color: '#5a1010' },
        { track: 'camera', op: 'cut', t: 0, at: [25, 2.2], zoom: 1.8 },
        { track: 'camera', op: 'follow', t: 0, target: 'theo', lead: [0, -0.8], lerp: 0.15 }, // 镜头别太靠前，身后追的叠影要入画
        { track: 'actor', op: 'moveTo', t: 0, id: 'theo', path: [add(P.darkGate, 0, -1)], speed: 3.6, anim: 'run' },
        { track: 'actor', op: 'moveTo', t: 0.2, id: 'ghost', path: [add(P.darkGate, 0, -2)], speed: 3.9, anim: 'chase' },
        { track: 'camera', op: 'shake', t: 0, dur: D(73, 76), amp: 0.6, freq: 9 },
        cue(0, 'chase_drums'),
        { track: 'fx', op: 'fade', t: D(73, 76) - 0.01, to: 1 },
      ],
    },
    {
      id: '5g', at: B(76), map: 'map_school', layer: 'dark', events: [
        { track: 'fx', op: 'fade', t: 0, to: 1 }, cue(0, 'silence'), cue(0.25, 'heartbeat'),
      ],
    },
    // ═══ 6 对上话（77–89）═══
    {
      id: '6a', at: B(77), map: 'map_backroom', layer: 'real', events: [
        { track: 'ui', op: 'clueboard', t: 0, dur: D(77, 80), input: ['clue_symbol_tower', 'clue_symbol_drop'] },
        cue(0, 'burst'), cue(0.05, 'pin_tap'), cue(0.9, 'deduce_stamp'),
      ],
    },
    {
      id: '6b', at: B(80), map: 'map_forest_edge', layer: 'real', tod: 'night', events: [
        june(add(P.cabinHook, 0, 1), 'up'),
        { track: 'actor', op: 'play', t: 0, id: 'june', anim: 'interact', hold: true },
        obj(0, 'gate_forest_cabin', 'closed'),
        { track: 'camera', op: 'cut', t: 0, at: P.cabinGate, zoom: 2.4 },
        { track: 'fx', op: 'fog', t: 0, density: 0.3 },
        obj(0.5, 'gate_forest_cabin', 'open'),
        cue(0.5, 'red_gate_hum'),
      ],
    },
    {
      id: '6c', at: B(83), map: 'map_forest_edge', layer: 'dark', events: [
        DARK_LIFT,
        theo(add(P.burnWall, 0, 1.8), 'up', undefined, 'dark'), felix(add(P.burnWall, 1.2, 2.4), 'up', undefined, 'dark'),
        { track: 'fx', op: 'light', t: 0, id: 'theo', on: true, focus: true, dir: 270 },
        { track: 'camera', op: 'cut', t: 0, at: add(P.burnWall, 0.3, 1.2), zoom: 2.8 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.2, dur: D(83, 89), ease: 'out' },
        { track: 'fx', op: 'fog', t: 0, density: 0.25, speed: 0.2 },
        // 西奥用法术卡 + 手电烧出"钥匙"（我们来救你）；墙上随后浮出他的回应"眼睛""断桥"（守卫在桥上，别过来）
        { track: 'fx', op: 'burn', t: 0.2, at: P.burnWall, symbol: 'key', dur: 1.3 },
        { track: 'fx', op: 'burn', t: 1.7, at: [34.3, 4.6], symbol: 'eye', dur: 0.7, style: 'chalk' },
        { track: 'fx', op: 'burn', t: 2.4, at: [34.3, 5.9], symbol: 'bridge', dur: 0.7, style: 'chalk' },
        cue(0.2, 'burn_rise'), cue(1.7, 'reply_chord'),
        card(1.9, '他还在', 1.3),
      ],
    },
    // ═══ 7 警告和悬念（89–97）═══
    {
      id: '7a', at: B(89), keep: true, events: [
        { track: 'camera', op: 'push', t: 0, zoom: 3.8, dur: D(89, 93), to: add(P.burnWall, 0.6, 0.3), ease: 'in' },
        { track: 'fx', op: 'light', t: 0, id: 'theo', on: false },
        card(0.3, '别过来', 1.6),
        cue(0, 'warning_cold'),
      ],
    },
    {
      id: '7b', at: B(93), map: 'map_northridge_outskirts', layer: 'dark', events: [
        { track: 'actor', op: 'spawn', t: 0, id: 'guardian', tex: 'spr_guardian_silhouette', at: [20, 9.5], layer: 'dark', alpha: 1, scale: 2, depth: 11000, blur: 0.6, tint: '#06080c' },
        { track: 'fx', op: 'glow', t: 0, id: 'backlight', at: [20, 5.5], r: 7, alpha: 0.9, dur: 0.8 },
        ghost('ghost', [16, 10], 'wander_right'), ghost('ghost2', [25, 11], 'wander_left'),
        { track: 'fx', op: 'fog', t: 0, density: 0.55, speed: 0.15, color: '#9aa8b4', depth: 10500 },
        { track: 'fx', op: 'light', t: 0, darkness: 0.3 },
        { track: 'camera', op: 'cut', t: 0, at: [20, 5.5], zoom: 1.2 },
        { track: 'camera', op: 'pull', t: 0, zoom: 0.95, dur: D(93, 97), ease: 'out' },
        { track: 'actor', op: 'play', t: 0.4, id: 'guardian', anim: 'spr_guardian_silhouette_turn', hold: true },
        { track: 'actor', op: 'play', t: 1.0, id: 'ghost', anim: 'focus_up' },
        { track: 'actor', op: 'play', t: 1.0, id: 'ghost2', anim: 'focus_up' },
        cue(0, 'sub_swell'),
        cue(D(93, 97) - 0.01, 'hard_cut'),
        { track: 'fx', op: 'fade', t: D(93, 97) - 0.01, to: 1 },
      ],
    },
    // ═══ 8 logo（97–101）═══
    {
      id: '8', at: B(97), map: 'map_backroom', layer: 'real', events: [
        cue(0, 'logo_impact'), cue(0.05, 'shutter'),
        { track: 'ui', op: 'title', t: 0, text: '雾松镇', sub: '第一章：没有主持人的周六', dur: D(97, 101), develop: 1.0 },
      ],
    },
    // ═══ 9 敲门（101–105）═══
    {
      id: '9a', at: B(101), map: 'map_backroom', layer: 'real', tod: 'night', events: [
        obj(0, 'lamp_backroom_ceiling', 'on'),
        theo(add(P.poolTable, 0, 2), 'up'), june(add(P.poolTable, 2, 1), 'left'), felix(add(P.poolTable, -2, 1), 'right'),
        { track: 'camera', op: 'cut', t: 0, at: [7, 8], zoom: 1.8 },
        cue(0, 'knock'),
        { track: 'actor', op: 'play', t: 0.05, id: 'theo', anim: 'startle', hold: true },
        { track: 'actor', op: 'play', t: 0.05, id: 'june', anim: 'startle', hold: true },
        { track: 'actor', op: 'play', t: 0.05, id: 'felix', anim: 'startle', hold: true },
        cue(BT, 'knock'),
        { track: 'camera', op: 'cut', t: BT, at: [6, 9], zoom: 2.2 },
        cue(2 * BT, 'knock'),
        { track: 'camera', op: 'cut', t: 2 * BT, at: add(P.backDoor, 0, -1), zoom: 2.6 },
      ],
    },
    {
      // 雷恩只露黄雨衣背影：不露脸、不说话
      id: '9b', at: B(103) + BT / 2, keep: true, events: [
        obj(0, 'door_backroom_back', 'open'),
        { track: 'actor', op: 'spawn', t: 0, id: 'wren', char: 'char_wren', at: add(P.backDoor, 0, 1), face: 'up' },
        { track: 'fx', op: 'rain', t: 0, intensity: 0.8 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.0, dur: 1.2, ease: 'out' },
        cue(0, 'door_open_rain'),
        { track: 'fx', op: 'fade', t: B(105) - B(103) - BT / 2 - 0.01, to: 1 },
      ],
    },
    // ═══ 10 CTA（105–110）═══
    {
      id: '10', at: B(105), map: 'map_backroom', layer: 'real', events: [
        cue(0, 'riff_last'), cue(1.6, 'film_runout'),
        { track: 'ui', op: 'title', t: 0, text: '第一章 · 网页免费试玩', small: '（试玩网址）', dur: 60 - B(105), develop: 0.4, dim: 0.5, size: 96 },
      ],
    },
  ],
};
