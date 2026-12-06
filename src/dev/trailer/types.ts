// 预告片时间轴的类型（docs/marketing/trailer_design.md §11.4）。
// 只描述数据，不含引擎逻辑：引擎（director.ts，待程序会话实现）读这些数据逐帧演出。
// 时间一律用秒（相对镜头开始），节拍用 at(小节, 拍) 换算；渲染时按 30 fps 换成帧号。

export const FPS = 30;
export const BPM = 110;
export const BEAT = 60 / BPM; // 0.5454… 秒
export const BAR = BEAT * 4;
/** 第 bar 小节第 beat 拍的起点（秒），从 1 开始数 */
export const at = (bar: number, beat = 1): number => ((bar - 1) * 4 + (beat - 1)) * BEAT;
/** 秒 → 帧号（四舍五入到最近一帧） */
export const frameOf = (t: number): number => Math.round(t * FPS);

export type Sec = number;
export type MapId =
  | 'map_main_street' | 'map_backroom' | 'map_school' | 'map_photo_shop'
  | 'map_gray_house' | 'map_hardware_store' | 'map_forest_edge' | 'map_northridge_outskirts';
export type Layer = 'layer_real' | 'layer_dark';
export type Dir = 'down' | 'up' | 'left' | 'right';
export type Ease = 'linear' | 'in' | 'out' | 'inOut';

/** 位置：格子坐标（格中心），或地图物件 ID（可带格偏移） */
export type Pos = { tile: [number, number] } | { obj: string; dx?: number; dy?: number };

/** 演员：孩子用角色 ID；叠影、巨大轮廓用预告片里自起的 ID */
export type ActorId = 'char_theo' | 'char_june' | 'char_felix' | 'char_wren' | 'afterimage_a' | 'afterimage_b' | 'guardian';

/** 动画名 = manifest 动画的动作部分（不含角色前缀和方向），如 walk / run / sneak / ride / photo / aim / startle / chase / focus */
export type Anim = string;

export type ActorOp =
  | { op: 'spawn'; id: ActorId; at: Pos; face?: Dir; anim?: Anim; layer?: Layer }
  | { op: 'moveTo'; id: ActorId; to: Pos; speed: number /* 格/秒 */; anim: Anim }
  | { op: 'face'; id: ActorId; dir: Dir }
  | { op: 'play'; id: ActorId; anim: Anim; dir?: Dir; loop?: boolean }
  | { op: 'hide'; id: ActorId };

export type CameraOp =
  | { op: 'cut'; at: Pos; zoom: number; offset?: [number, number] /* 格 */ }
  | { op: 'push'; zoom: number; dur: Sec; ease?: Ease; to?: Pos }
  | { op: 'follow'; id: ActorId; lead?: [number, number] /* 格 */; zoom?: number; lag?: number /* 0–1，惯性 */ }
  | { op: 'pan'; to: Pos; dur: Sec; ease?: Ease }
  | { op: 'shake'; amp: number /* 屏幕像素 */; dur: Sec };

export type FxOp =
  | { op: 'flash'; color?: string; frames: number }
  | { op: 'negative'; mode: 'develop' | 'expose'; dur: Sec } // 负片显影 / 曝光（FilmNegativeFX）
  | { op: 'cross'; to: Layer; dur?: Sec } // 游戏现成的穿越过场
  | { op: 'layer'; layer: Layer } // 立即换层（不带过场）
  | { op: 'light'; id: ActorId; on: boolean; cone?: 'normal' | 'focus' }
  | { op: 'lamp'; obj: string; state: 'on' | 'off' | 'broken' | 'flicker' }
  | { op: 'safelight'; on: boolean } // 暗房红色安全灯（学校地图里没有灯物件，用序章暗房的红灯效果）
  | { op: 'state'; obj: string; state: string } // 物件状态图，如门 open / closed
  | { op: 'fog'; density: number /* 0–1 */; speed?: number }
  | { op: 'rain'; intensity: number /* 0 = 关 */ }
  | { op: 'particles'; kind: 'leaves' | 'spores' | 'dust'; rate: number /* 0 = 关 */ }
  | { op: 'snapshot'; key: string } // 截当前画面存成贴图
  | { op: 'photoDevelop'; key: string; at: Pos; dur: Sec } // 把 snapshot 贴到显影盘里由白显影
  | { op: 'soundRing'; at: Pos } // 游戏的声波环
  | { op: 'markRoute'; id: ActorId } // 西奥标记：标记框 + 虚线巡逻路线
  | { op: 'pebble'; from: ActorId; to: Pos } // 弹弓石子轨迹
  | { op: 'grain'; amount: number }
  | { op: 'black' }; // 整屏切黑（直到下一个镜头）

export type UiOp =
  | { op: 'card'; text: string; dur: Sec } // 字卡：居中大字
  | { op: 'dialogue'; speaker: string; portrait?: string; text: string; dur: Sec; cps?: number /* 每秒字数 */ }
  | { op: 'radioLine'; text: string; dur: Sec } // 对讲机字幕
  | { op: 'closeup'; id: string; dur: Sec } // 游戏特写卡（closeups.json 的键）
  | { op: 'arcade'; dur: Sec; inputs?: string } // 打开街机界面；inputs 是脚本按键序列
  | { op: 'dial'; number: string; dur: Sec }
  | { op: 'clueboard'; link: [string, string]; dur: Sec }
  | { op: 'd20'; roll: number; result: 'success' | 'fail'; dur: Sec }
  | { op: 'title'; variant: 'logo' | 'cta'; dur: Sec }
  | { op: 'clear' };

/** 音效点：音效会话按 cueTable() 导出的帧号对位 */
export type CueOp = { op: 'cue'; name: string; gain?: number; note?: string };

export type Track = ActorOp | CameraOp | FxOp | UiOp | CueOp;
export interface TimedOp { t: Sec; do: Track }

export interface Shot {
  id: string; // 对应 §11.2 / §11.3 的镜头号，如 'A01'
  start: Sec;
  end: Sec;
  /** 'title' = 独立的标题小场景（M1 片基背景） */
  map: MapId | 'title' | 'same';
  layer?: Layer;
  /** 镜头开始时整体清场：移除上一镜的演员、UI、特效 */
  reset?: boolean;
  note?: string;
  events: TimedOp[];
}

export interface Timeline {
  id: 'main' | 'vertical';
  size: [number, number];
  fps: typeof FPS;
  bpm: typeof BPM;
  duration: Sec;
  shots: Shot[];
}

export interface CueRow { name: string; t: number; frame: number; bar: number; beat: number; shot: string; gain: number; note?: string }

/** 导出音效对位表（绝对时间、帧号、所在小节和拍） */
export function cueTable(tl: Timeline): CueRow[] {
  const rows: CueRow[] = [];
  for (const s of tl.shots) for (const e of s.events) {
    if (e.do.op !== 'cue') continue;
    const t = +(s.start + e.t).toFixed(3);
    const beats = t / BEAT;
    rows.push({ name: e.do.name, t, frame: frameOf(t), bar: Math.floor(beats / 4) + 1, beat: +((beats % 4) + 1).toFixed(2), shot: s.id, gain: e.do.gain ?? 1, note: e.do.note });
  }
  return rows.sort((a, b) => a.t - b.t);
}

/** 基本自检：镜头首尾相接、按时间排序、事件落在镜头内 */
export function checkTimeline(tl: Timeline): string[] {
  const errs: string[] = [];
  let prev = 0;
  for (const s of tl.shots) {
    if (Math.abs(s.start - prev) > 0.02) errs.push(`${s.id}: start ${s.start.toFixed(3)} 和上一镜结尾 ${prev.toFixed(3)} 不接`);
    if (s.end <= s.start) errs.push(`${s.id}: end <= start`);
    for (const e of s.events) if (e.t < 0 || e.t > s.end - s.start + 1e-6) errs.push(`${s.id}: 事件 ${e.do.op} 在 ${e.t} 秒，超出镜头长度`);
    prev = s.end;
  }
  if (Math.abs(prev - tl.duration) > 0.02) errs.push(`最后一镜结束在 ${prev.toFixed(3)}，总长 ${tl.duration}`);
  return errs;
}
