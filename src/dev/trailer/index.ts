// 预告片模式入口（docs/marketing/trailer_design.md §11.4）。只在网址带 ?trailer 时由 main.ts 懒加载。
//
//   ?trailer=main            横版 1920×1080，播 timeline_main（没有就播 timeline_demo）
//   ?trailer=vertical        竖版 1080×1920，播 timeline_vertical（没有就播 timeline_demo 的竖版）
//   &tl=demo                 指定时间轴文件 timeline_<名>.ts
//   &capture=1               逐帧导出：不自动播放，由外部脚本调 window.__trailer.frame(n) 一帧帧推进再截图
//                            （tools/trailer_video/render_engine.py）
//   预览时：空格 暂停/继续，R 从头重播，→ 暂停时单步
//
// 定步长：暂停 Phaser 主循环（game.loop.sleep），每帧 game.step(t, 1000/fps)；随机数在 main.ts 里已换成带种子的。
// 关掉：玩家输入、叠影 AI、剧情导演、提示气泡（GameScene.update 整个交给 director.tick）、自动存档、界面层（录制模式）。
import type Phaser from 'phaser';
import type { GameScene } from '../../scenes/GameScene';
import { TRAILER_SEED, trailerState, type TrailerMode } from '../../ui/trailer_flag';
import { setRecMode } from '../../ui/rec_mode';
import { TrailerDirector } from './director';
import { TitleScene, preloadCloseupTextures } from './extras';
import type { Timeline } from './types';

const LOADERS = import.meta.glob('./timeline_*.ts') as Record<string, () => Promise<Record<string, unknown>>>;

/** 按模式找时间轴：?tl=名字 优先；否则 main/vertical 文件；都没有就用 demo */
async function loadTimeline(mode: TrailerMode, tl: string | null): Promise<Timeline> {
  const names = tl ? [tl] : mode === 'vertical' ? ['vertical', 'demo'] : mode === 'demo' ? ['demo'] : ['main', 'demo'];
  for (const n of names) {
    const ld = LOADERS[`./timeline_${n}.ts`];
    if (!ld) continue;
    const mod = await ld();
    // 一个文件可以同时导出横版和竖版：vertical 是竖版，timeline / default 是横版
    const t = (mode === 'vertical' ? mod.vertical : undefined) ?? mod.timeline ?? mod.default;
    if (t) return t as Timeline;
  }
  throw new Error(`[trailer] 找不到时间轴：${names.join(' / ')}（src/dev/trailer/timeline_*.ts）`);
}

function waitScene(game: Phaser.Game): Promise<GameScene> {
  return new Promise((resolve) => {
    const chk = () => {
      const s = game.scene.getScene('game') as GameScene | null;
      if (s && s.sys.isActive() && s.state && s.modals) resolve(s);
      else setTimeout(chk, 50);
    };
    chk();
  });
}

export interface TrailerApi {
  ready: boolean;
  info(): { id: string; fps: number; frames: number; canvas: string; frame: number; done: boolean };
  /** 推进到第 n 帧并画出来（帧号从 0 开始，只能往前）；返回 'stop' 表示时间轴结束 */
  frame(n: number): Promise<'ok' | 'stop'>;
  cues(): ReturnType<TrailerDirector['cueSheet']>;
  error?: string;
}

export async function startTrailer(game: Phaser.Game, mode: TrailerMode): Promise<void> {
  const api: TrailerApi = { ready: false, info: () => ({ id: '', fps: 30, frames: 0, canvas: '', frame: 0, done: false }), frame: async () => 'stop', cues: () => ({ timeline: '', fps: 30, frames: 0, cues: [] }) };
  (window as unknown as { __trailer: TrailerApi }).__trailer = api;
  try {
    const q = new URLSearchParams(location.search);
    const [s, tl] = await Promise.all([waitScene(game), loadTimeline(mode, q.get('tl'))]);
    if ((tl.canvas === 'vertical') !== (mode === 'vertical')) console.warn(`[trailer] 时间轴 ${tl.id} 是 ${tl.canvas}，网址是 ?trailer=${mode}：画布尺寸对不上`);
    await document.fonts?.ready;
    trailerState.on = true;
    setRecMode(true);
    // 关掉游戏里的副作用：自动存档、剧情导演、声音
    s.setCheckpoint = () => {};
    s.director.onMapLoaded = () => {};
    s.director.onFlag = () => {};
    s.director.onClue = () => {};
    // 游戏音效整个停掉（每帧轮询的 POST_UPDATE 钩子摘掉；预告片的声音按 trailer_cues.json 在后期混）
    game.sound.mute = true;
    if (s.audio) s.events.off('postupdate', (s.audio as unknown as { tick: () => void }).tick, s.audio);
    (s.audio as unknown as { eng?: { ctx?: AudioContext } } | null)?.eng?.ctx?.suspend?.().catch(() => {});
    s.modals.closeAll();
    s.hud.setVisible(false);
    s.time.removeAllEvents();
    s.rng = Math.random; // main.ts 已换成带种子的
    document.getElementById('boot-loader')?.classList.add('done');

    fixTrailerAnims(s);
    await TitleScene.preload(s);
    // 时间轴里当 tex 用的特写大图（cu_xxx）先加载成贴图
    await preloadCloseupTextures(s, tl.shots.flatMap((sh) => sh.events).flatMap((e) => (e.track === 'actor' && e.op === 'spawn' && e.tex ? [e.tex] : [])));
    const dir = new TrailerDirector(s, tl, TRAILER_SEED);
    s.trailer = { tick: (d) => dir.tick(d), light: dir.lightHook, tint: dir.tintHook };
    (window as unknown as { __trailerDirector: TrailerDirector }).__trailerDirector = dir;

    game.loop.sleep();
    const dt = 1000 / dir.fps;
    let t = performance.now();
    const step = async () => {
      t += dt;
      game.step(t, dt);
      if (dir.pending.length) { const p = dir.pending; dir.pending = []; await Promise.all(p); }
    };
    api.info = () => ({ id: tl.id, fps: dir.fps, frames: dir.frames, canvas: tl.canvas, frame: dir.frame, done: dir.done });
    api.cues = () => dir.cueSheet();
    api.frame = async (n) => {
      while (dir.frame <= n && !dir.done) await step();
      return dir.done ? 'stop' : 'ok';
    };
    api.ready = true;
    console.info(`[trailer] ${tl.id}：${dir.frames} 帧 @ ${dir.fps} fps`);

    if (q.get('capture')) return; // 逐帧导出：等外部脚本驱动
    // 预览：按实时速度播（慢机器上会变慢，但每帧内容不变）
    let paused = false, busy = false;
    window.addEventListener('keydown', (e) => {
      if (e.key === ' ') { paused = !paused; e.preventDefault(); }
      else if (e.key === 'r' || e.key === 'R') location.reload();
      else if (e.key === 'ArrowRight' && paused && !busy) { busy = true; void step().then(() => { busy = false; }); }
    });
    setInterval(() => {
      if (paused || busy || dir.done) return;
      busy = true;
      void step().then(() => { busy = false; });
    }, dt);
  } catch (e) {
    api.error = String(e);
    console.error(e);
  }
}

/**
 * 预告片补帧（美术 87414c8）：西奥新版朝下的 photo 在 spr_theo_c_photo 第 0、1 帧，但 spr_theo_c_photo_down 这个 key
 * 已被旧版占用（在 spr_theo_c 上）。只在预告片模式里把它换成新版，游戏里不动。
 */
function fixTrailerAnims(s: GameScene): void {
  for (const base of ['spr_theo_c', 'spr_theo_c_dark']) {
    const tex = `${base}_photo`, key = `${base}_photo_down`;
    if (!s.textures.exists(tex)) continue;
    s.anims.remove(key);
    s.anims.create({ key, frames: s.anims.generateFrameNumbers(tex, { frames: [0, 1] }), frameRate: 6, repeat: 0 });
  }
}
