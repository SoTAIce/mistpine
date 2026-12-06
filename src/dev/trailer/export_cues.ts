// 导出音效对位表：node 跑打包后的这个文件（见 docs/marketing/trailer_design.md §11.8）
import { checkTimeline, cueTable } from './types';
import { TIMELINE_MAIN } from './timeline_main';
import { TIMELINE_VERTICAL } from './timeline_vertical';

const out: Record<string, unknown> = {};
for (const tl of [TIMELINE_MAIN, TIMELINE_VERTICAL]) {
  const errs = checkTimeline(tl);
  if (errs.length) { console.error(tl.id, errs); throw new Error('timeline check failed'); }
  out[tl.id] = { duration: tl.duration, fps: tl.fps, bpm: tl.bpm, shots: tl.shots.map((s) => ({ id: s.id, start: +s.start.toFixed(3), end: +s.end.toFixed(3), note: s.note })), cues: cueTable(tl) };
}
console.log(JSON.stringify(out, null, 1));
