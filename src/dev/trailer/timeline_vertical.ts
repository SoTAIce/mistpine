// B 版竖版（25 秒，1080×1920 原生竖屏）主线版时间轴。对应 docs/marketing/trailer_design.md §12.2。
// 暗房消失 → 他没来 → 相机拍到那边 → 他还在 → logo → 敲门 → CTA。
// 竖屏 1 倍视野约 11×20 格；人物放在画面中下部，上三分之一留给字卡（pos: 'top'）。雷恩只露黄雨衣背影。
import { beat, type Ev, type Timeline, type TilePt } from './types';

const BT = 60 / 110;
const B = (n: number): number => beat(Math.floor(n / 4) + 1, (n % 4) + 1);
const D = (n0: number, n1: number): number => B(n1) - B(n0);
type Face = 'down' | 'up' | 'left' | 'right';
const P = {
  trays: [21, 18] as TilePt, darkroomDoor: [23, 19] as TilePt, poolTable: [9, 6] as TilePt, police: [46, 5] as TilePt,
  ezraPhoto: [11, 4] as TilePt, burnWall: [33, 5] as TilePt, backDoor: [3, 11] as TilePt,
};
const add = (p: TilePt, dx: number, dy: number): TilePt => [p[0] + dx, p[1] + dy];
const kid = (id: string, char: string) => (at: TilePt, face: Face = 'down', anim?: string, layer?: 'real' | 'dark'): Ev =>
  ({ track: 'actor', op: 'spawn', t: 0, id, char, at, face, anim, layer });
const theo = kid('theo', 'char_theo'), june = kid('june', 'char_june'), felix = kid('felix', 'char_felix'), ezra = kid('ezra', 'char_ezra');
const cue = (t: number, name: string): Ev => ({ track: 'cue', t, name });
const obj = (t: number, id: string, state: string): Ev => ({ track: 'fx', op: 'object', t, id, state });
const card = (t: number, text: string, dur: number): Ev => ({ track: 'ui', op: 'card', t, text, dur, pos: 'top', size: 84 });
const SAFELIGHT: Ev = { track: 'fx', op: 'light', t: 0, darkness: 0.72, tint: '#3a0505' };

export const vertical: Timeline = {
  id: 'vertical_story', canvas: 'vertical', fps: 30, bpm: 110, duration: 25, grain: 0.18, vignette: 0.3,
  shots: [
    // ═══ 1 暗房消失（0–12）═══
    {
      id: 'V1a', at: B(0), map: 'map_school', layer: 'real', tod: 'night', events: [
        SAFELIGHT, cue(0, 'drone_low'), cue(0.2, 'developer_liquid'),
        ezra(add(P.trays, 0, 1), 'up'),
        { track: 'actor', op: 'play', t: 0, id: 'ezra', anim: 'interact', hold: true },
        { track: 'camera', op: 'cut', t: 0, at: add(P.trays, 0, 2.2), zoom: 2.6 },
        { track: 'camera', op: 'push', t: 0, zoom: 2.9, dur: D(0, 7), ease: 'inOut' },
        { track: 'actor', op: 'spawn', t: 0, id: 'ghost', tex: 'spr_afterimage_c', frame: 0, at: add(P.trays, 0.6, 4.2), alpha: 0, depth: 10700, blur: 0.7, tint: '#140606' }, // 现实层里叠影不画，用贴图
        { track: 'actor', op: 'fade', t: 0.6, id: 'ghost', to: 0.45, dur: 0.8 },
        { track: 'actor', op: 'hide', t: 1.9, id: 'ghost' },
        { track: 'actor', op: 'spawn', t: 0, id: 'ghost2', tex: 'spr_afterimage_c', frame: 0, at: add(P.trays, 1.2, 2.2), alpha: 0, depth: 10700, blur: 0.5, tint: '#140606' }, // 现实层里叠影不画，用贴图
        { track: 'actor', op: 'fade', t: 2.1, id: 'ghost2', to: 0.7, dur: 0.6 },
        cue(1.0, 'heartbeat'), cue(2.3, 'heartbeat'),
      ],
    },
    {
      id: 'V1b', at: B(7), keep: true, events: [
        // 回头落在第 9 拍（音乐刺音），白光落在第 11 拍
        { track: 'actor', op: 'hide', t: D(7, 9) + 0.05, id: 'ghost2' },
        { track: 'actor', op: 'play', t: D(7, 9), id: 'ezra', anim: null },
        { track: 'actor', op: 'face', t: D(7, 9), id: 'ezra', dir: 'down' },
        { track: 'camera', op: 'cut', t: D(7, 9), at: add(P.trays, 0, 1.2), zoom: 3.2 },
        cue(D(7, 9), 'turn_sting'),
        { track: 'actor', op: 'moveTo', t: D(7, 9) + 0.3, id: 'ezra', path: [add(P.trays, 1, 1), add(P.darkroomDoor, 0, -0.6)], dur: 0.5, anim: 'walk', face: 'down' },
        { track: 'actor', op: 'play', t: D(7, 9) + 0.82, id: 'ezra', anim: 'interact', hold: true },
        cue(D(7, 9) + 0.85, 'door_handle'),
        { track: 'fx', op: 'flash', t: D(7, 11), dur: 0.3, hold: 0.2, color: '#eef6ff' },
        cue(D(7, 11), 'white_flash'),
        { track: 'actor', op: 'hide', t: D(7, 11) + 0.1, id: 'ezra' },
        { track: 'fx', op: 'fade', t: D(7, 12) - 0.01, to: 1 },
      ],
    },
    // ═══ 2 他没来（12–18）═══
    {
      id: 'V2a', at: B(12), map: 'map_backroom', layer: 'real', events: [
        obj(0, 'lamp_backroom_ceiling', 'on'),
        theo(add(P.poolTable, -1, 1.2), 'right'), june(add(P.poolTable, 1.4, 1.2), 'left'), felix(add(P.poolTable, -0.6, 2.4), 'up'),
        { track: 'camera', op: 'cut', t: 0, at: add(P.poolTable, 0, 1.6), zoom: 2.2 },
        { track: 'camera', op: 'push', t: 0, zoom: 2.5, dur: D(12, 15), ease: 'out' },
        card(0.1, '周六，他没有来', D(12, 18) - 0.2),
      ],
    },
    {
      id: 'V2b', at: B(15), map: 'map_main_street', layer: 'real', events: [
        { track: 'camera', op: 'cut', t: 0, at: add(P.police, 0, 1), zoom: 2.8 },
        { track: 'ui', op: 'closeup', t: 0.05, id: 'inspect_main_street_police', dur: D(15, 18) - 0.1 },
        card(0, '周六，他没有来', D(15, 18) - 0.1),
        cue(0.05, 'paper_rustle'),
      ],
    },
    // ═══ 3 相机拍到那边（18–28）═══
    {
      id: 'V3a', at: B(18), map: 'map_gray_house', layer: 'real', events: [
        theo(add(P.ezraPhoto, 0, 1.6), 'up'),
        { track: 'camera', op: 'cut', t: 0, at: add(P.ezraPhoto, 0, 0.6), zoom: 2.8 },
        { track: 'actor', op: 'play', t: 0.1, id: 'theo', anim: 'photo', hold: true },
        { track: 'ui', op: 'viewfinder', t: 0.6, on: true },
        card(0.1, '相机拍到那一边', D(18, 21) - 0.15),
        cue(0, 'drums_in'),
      ],
    },
    {
      id: 'V3b', at: B(21), map: 'map_gray_house', layer: 'dark', events: [
        cue(0, 'shutter'), cue(0.05, 'cold_impact'),
        theo(add(P.ezraPhoto, 0, 1.6), 'up', undefined, 'dark'),
        { track: 'actor', op: 'play', t: 0, id: 'theo', anim: 'photo', hold: true },
        { track: 'ui', op: 'viewfinder', t: 0, on: true },
        { track: 'camera', op: 'cut', t: 0, at: add(P.ezraPhoto, 0, 0.6), zoom: 2.8 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.1, dur: D(21, 24), ease: 'out' },
        { track: 'fx', op: 'light', t: 0, darkness: 0.6 },
        { track: 'fx', op: 'flash', t: 0, dur: 0.4, hold: 0.1 },
        { track: 'fx', op: 'negative', t: 0, from: 1, to: 0, dur: 1.0, ease: 'out' },
        { track: 'fx', op: 'particles', t: 0, kind: 'ash', rate: 10 },
        card(0, '相机拍到那一边', D(21, 24) - 0.05),
        { track: 'fx', op: 'snapshot', t: D(21, 24) - 0.03, key: 'ezra_room_dark' },
      ],
    },
    {
      id: 'V3c', at: B(24), map: 'map_school', layer: 'real', tod: 'night', events: [
        SAFELIGHT,
        { track: 'actor', op: 'spawn', t: 0, id: 'print', tex: 'ezra_room_dark', at: add(P.trays, 0, 0.2), scale: 0.014, alpha: 0, depth: 10700 },
        { track: 'actor', op: 'fade', t: 0.1, id: 'print', to: 0.95, dur: 1.4 },
        { track: 'camera', op: 'cut', t: 0, at: add(P.trays, 0, 0.2), zoom: 3.8 },
        cue(0, 'developer_liquid'),
      ],
    },
    // ═══ 4 他还在（28–36）═══
    {
      id: 'V4a', at: B(28), map: 'map_forest_edge', layer: 'dark', events: [
        { track: 'fx', op: 'light', t: 0, darkness: 0.6 },
        theo(add(P.burnWall, 0, 1.8), 'up', undefined, 'dark'),
        { track: 'fx', op: 'light', t: 0, id: 'theo', on: true, focus: true, dir: 270 },
        { track: 'camera', op: 'cut', t: 0, at: add(P.burnWall, 0.6, 1.4), zoom: 2.6 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.2, dur: D(28, 33), ease: 'out' },
        { track: 'fx', op: 'burn', t: 0.1, at: P.burnWall, symbol: 'key', dur: 1.1 },
        { track: 'fx', op: 'burn', t: 1.3, at: [34.3, 4.6], symbol: 'eye', dur: 0.5, style: 'chalk' },
        { track: 'fx', op: 'burn', t: 1.8, at: [34.3, 5.9], symbol: 'bridge', dur: 0.5, style: 'chalk' },
        cue(0, 'burst'), cue(0.1, 'burn_rise'), cue(1.3, 'reply_chord'),
        card(1.4, '他还在', D(28, 33) - 1.45),
      ],
    },
    {
      id: 'V4b', at: B(33), map: 'map_northridge_outskirts', layer: 'dark', events: [
        { track: 'actor', op: 'spawn', t: 0, id: 'guardian', tex: 'spr_guardian_silhouette', at: [20, 9.5], layer: 'dark', alpha: 1, scale: 2, depth: 11000, blur: 0.6, tint: '#06080c' },
        { track: 'fx', op: 'glow', t: 0, id: 'backlight', at: [20, 5.5], r: 6, alpha: 0.9, dur: 0.5 },
        { track: 'fx', op: 'fog', t: 0, density: 0.55, speed: 0.15, color: '#9aa8b4', depth: 10500 },
        { track: 'fx', op: 'light', t: 0, darkness: 0.3 },
        { track: 'camera', op: 'cut', t: 0, at: [20, 6], zoom: 1.4 },
        { track: 'actor', op: 'play', t: 0.2, id: 'guardian', anim: 'spr_guardian_silhouette_turn', hold: true },
        cue(0, 'sub_swell'),
        cue(D(33, 36) - 0.01, 'hard_cut'),
        { track: 'fx', op: 'fade', t: D(33, 36) - 0.01, to: 1 },
      ],
    },
    // ═══ 5 logo（36–39）═══
    {
      id: 'V5', at: B(36), map: 'map_backroom', layer: 'real', events: [
        cue(0, 'logo_impact'),
        { track: 'ui', op: 'title', t: 0, text: '雾松镇', sub: '第一章：没有主持人的周六', dur: D(36, 39), develop: 0.8 },
      ],
    },
    // ═══ 6 敲门（39–43）═══
    {
      id: 'V6', at: B(39), map: 'map_backroom', layer: 'real', tod: 'night', events: [
        { track: 'fx', op: 'light', t: 0, darkness: 0.55 },
        obj(0, 'lamp_backroom_ceiling', 'on'),
        { track: 'camera', op: 'cut', t: 0, at: add(P.backDoor, 0, -1), zoom: 2.2 },
        cue(0, 'knock'),
        cue(BT, 'knock'), { track: 'camera', op: 'push', t: BT, zoom: 2.6, dur: 0.05 },
        cue(BT * 2, 'knock'), { track: 'camera', op: 'push', t: BT * 2, zoom: 2.9, dur: 0.05 },
        obj(BT * 2.6, 'door_backroom_back', 'open'),
        { track: 'actor', op: 'spawn', t: BT * 2.6, id: 'wren', char: 'char_wren', at: add(P.backDoor, 0, 1), face: 'up' },
        { track: 'fx', op: 'rain', t: BT * 2.6, intensity: 0.8 },
        cue(BT * 2.6, 'door_open_rain'),
        { track: 'fx', op: 'fade', t: D(39, 43) - 0.01, to: 1 },
      ],
    },
    // ═══ 7 CTA（43–）═══
    {
      id: 'V7', at: B(43), map: 'map_backroom', layer: 'real', events: [
        cue(0, 'riff_last'),
        { track: 'ui', op: 'title', t: 0, text: '第一章 · 网页免费玩', small: '（试玩网址）', dur: 25 - B(43), develop: 0.3, dim: 0.5, size: 88 },
      ],
    },
  ],
};
