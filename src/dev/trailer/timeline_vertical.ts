// B 版竖版（25 秒，1080×1920 原生竖屏）剧本时间轴初稿。对应 docs/marketing/trailer_design.md §11.3。
// 竖屏视野约 6×11 格：镜头倍数和横版不同，取景点以人物居中、上方留字卡位置（offset 往下偏）。
import { at, BEAT, type Shot, type Timeline } from './types';

const B = BEAT;
const THEO = 'char_theo', JUNE = 'char_june', FELIX = 'char_felix';
const DOWN: [number, number] = [0, 1]; // 人物放在画面中下部，上三分之一留给字卡

const shots: Shot[] = [
  {
    id: 'V1a', start: 0, end: at(2, 1), map: 'map_main_street', layer: 'layer_real', reset: true,
    note: '举相机（竖屏）',
    events: [
      { t: 0, do: { op: 'spawn', id: THEO, at: { obj: 'photo_spot_soda_sign', dy: 1 }, face: 'down', anim: 'idle' } },
      { t: 0, do: { op: 'cut', at: { obj: 'photo_spot_soda_sign', dy: 1 }, zoom: 3.0, offset: DOWN } },
      { t: 0, do: { op: 'push', zoom: 3.3, dur: at(2, 1), ease: 'inOut' } },
      { t: 0, do: { op: 'particles', kind: 'leaves', rate: 0.4 } },
      { t: 0, do: { op: 'grain', amount: 0.35 } },
      { t: 0, do: { op: 'card', text: '拍下它', dur: 2.0 } },
      { t: 0.6, do: { op: 'play', id: THEO, anim: 'photo', dir: 'down' } },
      { t: 1.2, do: { op: 'cue', name: 'viewfinder_on' } },
    ],
  },
  {
    id: 'V1b', start: at(2, 1), end: at(2, 3), map: 'same', layer: 'layer_dark',
    note: '快门白闪 → 同一位置翻暗面，叠影转向镜头',
    events: [
      { t: 0, do: { op: 'snapshot', key: 'hook_real' } },
      { t: 0, do: { op: 'flash', color: '#ffffff', frames: 3 } },
      { t: 0, do: { op: 'cue', name: 'shutter' } },
      { t: 0.1, do: { op: 'layer', layer: 'layer_dark' } },
      { t: 0.1, do: { op: 'negative', mode: 'develop', dur: 0.4 } },
      { t: 0.1, do: { op: 'spawn', id: 'afterimage_a', at: { obj: 'photo_spot_soda_sign', dy: 4 }, face: 'down', anim: 'focus', layer: 'layer_dark' } },
      { t: 0.1, do: { op: 'particles', kind: 'leaves', rate: 0 } },
      { t: 0.1, do: { op: 'particles', kind: 'spores', rate: 0.6 } },
      { t: 0.1, do: { op: 'cue', name: 'impact_low' } },
      { t: 0.1, do: { op: 'push', zoom: 3.5, dur: 0.95, ease: 'in' } },
    ],
  },
  {
    id: 'V2a', start: at(2, 3), end: at(3, 3), map: 'map_school', layer: 'layer_real', reset: true,
    note: '显影盘里浮出暗面照片',
    events: [
      { t: 0, do: { op: 'lamp', obj: 'lamp_school_darkroom_safelight', state: 'on' } },
      { t: 0, do: { op: 'cut', at: { obj: 'inspect_darkroom_trays' }, zoom: 2.8 } },
      { t: 0, do: { op: 'photoDevelop', key: 'hook_real', at: { obj: 'inspect_darkroom_trays' }, dur: 1.8 } },
      { t: 0, do: { op: 'cue', name: 'developer_liquid' } },
      { t: 0, do: { op: 'cue', name: 'drums_in_kick_hat' } },
    ],
  },
  {
    id: 'V2b', start: at(3, 3), end: at(4, 3), map: 'same',
    note: '碰水面穿越 → 暗面走廊手电',
    events: [
      { t: 0, do: { op: 'spawn', id: THEO, at: { obj: 'inspect_darkroom_sink', dy: 1 }, face: 'up', anim: 'interact' } },
      { t: 0, do: { op: 'cut', at: { obj: 'inspect_darkroom_sink', dy: 1 }, zoom: 2.8, offset: DOWN } },
      { t: 0, do: { op: 'card', text: '走进去', dur: 2.0 } },
      { t: 0.2, do: { op: 'cue', name: 'water_touch' } },
      { t: 0.25, do: { op: 'cross', to: 'layer_dark', dur: 1.0 } },
      { t: 0.25, do: { op: 'cue', name: 'cross_whoosh' } },
      { t: 1.4, do: { op: 'light', id: THEO, on: true } },
      { t: 1.4, do: { op: 'particles', kind: 'spores', rate: 0.5 } },
    ],
  },
  {
    id: 'V3a', start: at(4, 3), end: at(5, 2), map: 'map_main_street', layer: 'layer_real', reset: true,
    note: '三人骑车（竖屏跟拍，只在 x≥18 段）',
    events: [
      { t: 0, do: { op: 'spawn', id: THEO, at: { tile: [22, 9] }, face: 'right', anim: 'ride' } },
      { t: 0, do: { op: 'spawn', id: JUNE, at: { tile: [20.6, 9] }, face: 'right', anim: 'ride' } },
      { t: 0, do: { op: 'spawn', id: FELIX, at: { tile: [19.2, 9] }, face: 'right', anim: 'ride' } },
      { t: 0, do: { op: 'follow', id: JUNE, lead: [0.5, 0], zoom: 2.4 } },
      { t: 0, do: { op: 'moveTo', id: THEO, to: { tile: [36, 9] }, speed: 7, anim: 'ride' } },
      { t: 0, do: { op: 'moveTo', id: JUNE, to: { tile: [34.6, 9] }, speed: 7, anim: 'ride' } },
      { t: 0, do: { op: 'moveTo', id: FELIX, to: { tile: [33.2, 9] }, speed: 7, anim: 'ride' } },
      { t: 0, do: { op: 'particles', kind: 'leaves', rate: 0.8 } },
      { t: 0.8, do: { op: 'cue', name: 'bike_bell' } },
    ],
  },
  {
    id: 'V3b', start: at(5, 2), end: at(5, 4), map: 'map_main_street', layer: 'layer_real', reset: true,
    note: '寻人启事特写卡',
    events: [
      { t: 0, do: { op: 'cut', at: { obj: 'inspect_main_street_police', dy: 1 }, zoom: 3.0 } },
      { t: 0.1, do: { op: 'closeup', id: 'inspect_main_street_police', dur: 0.95 } },
      { t: 0.1, do: { op: 'card', text: '他失踪了', dur: 0.95 } },
      { t: 0.1, do: { op: 'cue', name: 'paper_rustle' } },
    ],
  },
  {
    id: 'V4', start: at(5, 4), end: at(6, 1), map: 'map_school', layer: 'layer_dark', reset: true,
    note: '手电熄灭，黑里一个白点；一拍静音',
    events: [
      { t: 0, do: { op: 'spawn', id: 'afterimage_a', at: { tile: [14, 7] }, face: 'down', anim: 'listen', layer: 'layer_dark' } },
      { t: 0, do: { op: 'cut', at: { tile: [14, 8] }, zoom: 2.4 } },
      { t: 0, do: { op: 'cue', name: 'flashlight_off' } },
      { t: 0.02, do: { op: 'cue', name: 'silence_start' } },
      { t: 0.35, do: { op: 'cue', name: 'heartbeat_single' } },
    ],
  },
  // 蒙太奇 7 刀，每刀 2 拍；最后一刀追逐 3 拍
  {
    id: 'V5a', start: at(6, 1), end: at(6, 3), map: 'map_backroom', layer: 'layer_real', reset: true, note: '街机',
    events: [
      { t: 0, do: { op: 'arcade', dur: 2 * B, inputs: 'D..A.D' } },
      { t: 0, do: { op: 'card', text: '解谜 · 潜行 · 逃跑', dur: 3.0 } },
      { t: 0, do: { op: 'cue', name: 'drop_impact' } },
    ],
  },
  {
    id: 'V5b', start: at(6, 3), end: at(7, 1), map: 'map_main_street', layer: 'layer_real', reset: true, note: '拨号',
    events: [{ t: 0, do: { op: 'dial', number: '5550117', dur: 2 * B } }, { t: 0, do: { op: 'cue', name: 'dial_keys' } }],
  },
  {
    id: 'V5c', start: at(7, 1), end: at(7, 3), map: 'map_northridge_outskirts', layer: 'layer_dark', reset: true, note: '弹弓',
    events: [
      { t: 0, do: { op: 'spawn', id: FELIX, at: { obj: 'hide_outskirts_bush', dy: 1 }, face: 'right', anim: 'aim', layer: 'layer_dark' } },
      { t: 0, do: { op: 'cut', at: { obj: 'hide_outskirts_bush', dy: 1 }, zoom: 2.8, offset: DOWN } },
      { t: 0.3, do: { op: 'pebble', from: FELIX, to: { obj: 'lamp_outskirts_faulty' } } },
      { t: 0.3, do: { op: 'cue', name: 'slingshot' } },
      { t: 0.5, do: { op: 'lamp', obj: 'lamp_outskirts_faulty', state: 'flicker' } },
    ],
  },
  {
    id: 'V5d', start: at(7, 3), end: at(8, 1), map: 'map_school', layer: 'layer_dark', reset: true, note: '标记',
    events: [
      { t: 0, do: { op: 'spawn', id: THEO, at: { tile: [21, 8] }, face: 'down', anim: 'idle', layer: 'layer_dark' } },
      { t: 0, do: { op: 'spawn', id: 'afterimage_a', at: { tile: [19, 6] }, face: 'left', anim: 'wander', layer: 'layer_dark' } },
      { t: 0, do: { op: 'cut', at: { tile: [20, 7] }, zoom: 2.6 } },
      { t: 0.1, do: { op: 'play', id: THEO, anim: 'mark', dir: 'down' } },
      { t: 0.25, do: { op: 'markRoute', id: 'afterimage_a' } },
      { t: 0.25, do: { op: 'cue', name: 'mark_ping' } },
    ],
  },
  {
    id: 'V5e', start: at(8, 1), end: at(8, 3), map: 'map_school', layer: 'layer_dark', reset: true, note: '躲柜子',
    events: [
      { t: 0, do: { op: 'state', obj: 'hide_school_locker_1', state: 'open' } },
      { t: 0, do: { op: 'spawn', id: 'afterimage_a', at: { tile: [5, 12] }, face: 'left', anim: 'focus', layer: 'layer_dark' } },
      { t: 0, do: { op: 'cut', at: { obj: 'hide_school_locker_2' }, zoom: 3.0 } },
      { t: 0.1, do: { op: 'state', obj: 'hide_school_locker_1', state: 'closed' } },
      { t: 0.1, do: { op: 'cue', name: 'locker_slam' } },
      { t: 0.2, do: { op: 'moveTo', id: 'afterimage_a', to: { tile: [3, 13] }, speed: 1.5, anim: 'focus' } },
    ],
  },
  {
    id: 'V5f', start: at(8, 3), end: at(9, 1), map: 'same', note: '聚光定身',
    events: [
      { t: 0, do: { op: 'spawn', id: THEO, at: { tile: [6, 13] }, face: 'left', anim: 'idle', layer: 'layer_dark' } },
      { t: 0, do: { op: 'light', id: THEO, on: true, cone: 'focus' } },
      { t: 0, do: { op: 'cut', at: { tile: [4.5, 12.5] }, zoom: 3.0 } },
      { t: 0.15, do: { op: 'play', id: 'afterimage_a', anim: 'stun', dir: 'right' } },
      { t: 0.15, do: { op: 'cue', name: 'focus_hiss' } },
    ],
  },
  {
    id: 'V5g', start: at(9, 1), end: at(9, 4), map: 'map_school', layer: 'layer_dark', reset: true, note: '追逐（3 拍）',
    events: [
      { t: 0, do: { op: 'spawn', id: THEO, at: { tile: [25, 3] }, face: 'down', anim: 'run', layer: 'layer_dark' } },
      { t: 0, do: { op: 'spawn', id: 'afterimage_a', at: { tile: [25, 0] }, face: 'down', anim: 'chase', layer: 'layer_dark' } },
      { t: 0, do: { op: 'light', id: THEO, on: true } },
      { t: 0, do: { op: 'fog', density: 0.5 } },
      { t: 0, do: { op: 'follow', id: THEO, lead: [0, 2], zoom: 2.4, lag: 0.1 } },
      { t: 0, do: { op: 'moveTo', id: THEO, to: { obj: 'gate_school_darkroom', dy: -1 }, speed: 3.6, anim: 'run' } },
      { t: 0.2, do: { op: 'moveTo', id: 'afterimage_a', to: { obj: 'gate_school_darkroom', dy: -2 }, speed: 3.9, anim: 'chase' } },
      { t: 0, do: { op: 'shake', amp: 2, dur: 3 * B } },
      { t: 0, do: { op: 'cue', name: 'climax_drums' } },
      { t: 3 * B - 0.001, do: { op: 'black' } },
      { t: 3 * B - 0.001, do: { op: 'cue', name: 'hard_cut' } },
    ],
  },
  {
    id: 'V6', start: at(9, 4), end: at(10, 4), map: 'title', reset: true, note: 'logo（M1-V 竖版片基）',
    events: [
      { t: 0, do: { op: 'title', variant: 'logo', dur: at(10, 4) - at(9, 4) } },
      { t: 0, do: { op: 'negative', mode: 'develop', dur: 1.0 } },
      { t: 0, do: { op: 'particles', kind: 'dust', rate: 0.4 } },
      { t: 0, do: { op: 'cue', name: 'logo_impact' } },
    ],
  },
  {
    id: 'V7', start: at(10, 4), end: at(11, 4), map: 'map_backroom', layer: 'layer_real', reset: true,
    note: '敲门 ×3 → 门开 → 黄雨衣背影（不露脸、不说话）',
    events: [
      { t: 0, do: { op: 'lamp', obj: 'lamp_backroom_ceiling', state: 'on' } },
      { t: 0, do: { op: 'cut', at: { obj: 'door_backroom_back', dy: -1 }, zoom: 2.2 } },
      { t: 0, do: { op: 'cue', name: 'knock' } },
      { t: B * 0.8, do: { op: 'cue', name: 'knock' } },
      { t: B * 0.8, do: { op: 'push', zoom: 2.6, dur: 0.05 } },
      { t: B * 1.6, do: { op: 'cue', name: 'knock' } },
      { t: B * 1.6, do: { op: 'push', zoom: 2.9, dur: 0.05 } },
      { t: B * 2.4, do: { op: 'state', obj: 'door_backroom_back', state: 'open' } },
      { t: B * 2.4, do: { op: 'spawn', id: 'char_wren', at: { obj: 'door_backroom_back', dy: 1 }, face: 'up', anim: 'idle' } },
      { t: B * 2.4, do: { op: 'rain', intensity: 0.8 } },
      { t: B * 2.4, do: { op: 'cue', name: 'door_open_rain' } },
      { t: at(11, 4) - at(10, 4) - 0.001, do: { op: 'black' } },
    ],
  },
  {
    id: 'V8', start: at(11, 4), end: 25, map: 'title', reset: true, note: 'CTA + 网址（占位）',
    events: [
      { t: 0, do: { op: 'title', variant: 'cta', dur: 25 - at(11, 4) } },
      { t: 0, do: { op: 'cue', name: 'riff_last_phrase' } },
    ],
  },
];

export const TIMELINE_VERTICAL: Timeline = { id: 'vertical', size: [1080, 1920], fps: 30, bpm: 110, duration: 25, shots };
