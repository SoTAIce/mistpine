// 不渲染、直接从时间轴导出音效对位表（格式同引擎的 trailer_cues.json，多了 bar/beat 方便对节拍）。
// 用法见 docs/marketing/trailer_design.md §11.9。正式渲染时 render_engine.py 会输出同格式的 trailer_cues.json。
import type { Timeline } from './types';
import { timeline } from './timeline_main';
import { vertical } from './timeline_vertical';

const SPB = 60 / 110;
function sheet(tl: Timeline) {
  const fps = tl.fps ?? 30;
  const cues: { name: string; shot: string; frame: number; sec: number; bar: number; beat: number }[] = [];
  for (const s of tl.shots) for (const e of s.events) {
    if (e.track !== 'cue') continue;
    const sec = Math.round((s.at + e.t) * 1000) / 1000;
    const b = sec / SPB;
    cues.push({ name: e.name, shot: s.id, frame: Math.round(sec * fps), sec, bar: Math.floor(b / 4) + 1, beat: Math.round(((b % 4) + 1) * 100) / 100 });
  }
  cues.sort((a, b) => a.sec - b.sec);
  return { timeline: tl.id, fps, frames: Math.round(tl.duration * fps), shots: tl.shots.map((s) => ({ id: s.id, at: s.at })), cues };
}
console.log(JSON.stringify({ main: sheet(timeline), vertical: sheet(vertical) }, null, 1));
