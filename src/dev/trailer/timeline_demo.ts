// 演示时间轴（程序会话用来跑通整条链路）：A 版钩子镜头 #1–3，约 5.5 秒。
// 正式时间轴由宣传会话写在 timeline_main.ts / timeline_vertical.ts，格式见 types.ts。
import { beat, type Ev, type Timeline } from './types';

const THEO: [number, number] = [27, 7];
const GHOST: [number, number] = [29.2, 10.2];

function shots(vertical: boolean): Timeline['shots'] {
  const z = vertical ? 0.9 : 1; // 竖版画面窄，倍数略小，人物和叠影都留在画里
  const hook1: Ev[] = [
    { track: 'cue', t: 0, name: 'wind' },
    { track: 'fx', op: 'object', t: 0, id: 'gate_main_street_soda', state: 'closed' },
    { track: 'actor', op: 'spawn', t: 0, id: 'theo', char: 'char_theo', at: THEO, face: 'down' },
    { track: 'camera', op: 'cut', t: 0, at: [THEO[0], THEO[1] - 0.9], zoom: 3.0 * z },
    { track: 'camera', op: 'push', t: 0, zoom: 3.3 * z, dur: 2.5, ease: 'linear' },
    { track: 'fx', op: 'particles', t: 0, kind: 'leaves', rate: 6 },
    { track: 'actor', op: 'play', t: 0.5, id: 'theo', anim: 'photo', hold: true },
    { track: 'ui', op: 'viewfinder', t: 1.4, on: true },
    { track: 'cue', t: 1.6, name: 'film_advance' },
  ];
  if (vertical) hook1.push({ track: 'ui', op: 'card', t: 0.4, text: '拍下它', dur: 2.6, pos: 'top' });
  return [
    { id: '#1', at: 0, map: 'map_main_street', layer: 'real', events: hook1 },
    {
      id: '#2', at: beat(2, 1), keep: true, events: [
        { track: 'cue', t: 0, name: 'shutter' },
        { track: 'fx', op: 'flash', t: 0, dur: 0.1, hold: 0.1 },
      ],
    },
    {
      id: '#3', at: 2.5, map: 'map_main_street', layer: 'dark', events: [
        { track: 'cue', t: 0, name: 'low_impact' },
        { track: 'fx', op: 'object', t: 0, id: 'gate_main_street_soda', state: 'closed' },
        { track: 'cue', t: 0, name: 'film_whir' },
        { track: 'actor', op: 'spawn', t: 0, id: 'theo', char: 'char_theo', at: THEO, face: 'down', anim: 'photo' },
        { track: 'actor', op: 'play', t: 0, id: 'theo', anim: 'photo', hold: true },
        { track: 'actor', op: 'spawn', t: 0, id: 'ghost', monster: 'monster_afterimage', at: GHOST, face: 'left', anim: 'wander_left', alpha: 0 },
        { track: 'actor', op: 'fade', t: 0.2, id: 'ghost', to: 0.9, dur: 0.9 },
        { track: 'actor', op: 'play', t: 1.1, id: 'ghost', anim: 'focus_down' },
        { track: 'actor', op: 'play', t: 2.1, id: 'ghost', anim: 'listen_down' },
        { track: 'camera', op: 'cut', t: 0, at: [THEO[0] + 1.1, THEO[1] + 0.5], zoom: 3.3 * z },
        { track: 'fx', op: 'light', t: 0, darkness: 0.62 },
        { track: 'camera', op: 'push', t: 0, zoom: 3.6 * z, dur: 2.95, ease: 'out' },
        { track: 'camera', op: 'shake', t: 2.45, dur: 0.5, amp: 0.8 },
        { track: 'ui', op: 'viewfinder', t: 0, on: true },
        // 从白闪里负片显影成暗面
        { track: 'fx', op: 'flash', t: 0, dur: 0.5, hold: 0.05 },
        { track: 'fx', op: 'negative', t: 0, from: 1, to: 0, dur: 1.6, ease: 'out' },
        { track: 'fx', op: 'particles', t: 0, kind: 'ash', rate: 14 },
        { track: 'fx', op: 'fog', t: 0, density: 0.35, speed: 0.3 },
        { track: 'cue', t: 2.95, name: 'cut_black' },
        { track: 'fx', op: 'fade', t: 2.95, to: 1 },
      ],
    },
  ];
}

export const timeline: Timeline = { id: 'demo_hook', canvas: 'landscape', fps: 30, duration: 5.6, shots: shots(false) };
export const vertical: Timeline = { id: 'demo_hook_vertical', canvas: 'vertical', fps: 30, duration: 5.6, shots: shots(true) };
