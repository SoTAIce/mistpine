// 预告片时间轴的类型（docs/marketing/trailer_design.md §11.4）。引擎（director.ts）归程序会话，时间轴数据（timeline_*.ts）归宣传会话。
// 改格式时先改这里，再通知宣传会话。
//
// 约定：
// - 时间一律用秒。镜头的 at 是绝对时间；镜头里每个事件的 t 是相对镜头开始的秒数。按节拍写可以用 beat(小节, 拍)。
// - 位置一律用格坐标 [x, y]（可以带小数），换算成世界像素是格子中心：(x + 0.5) × 16。
// - 镜头倍数 zoom 相对游戏正常视野：1 = 正常（横版约 20×11 格），2 = 视野一半。竖版画布每格像素数和横版一样，所以 1 倍时视野约 11×20 格。
// - 层写 'real' / 'dark'。
// - 渲染按 fps（默认 30）逐帧走，帧号 = round(秒 × fps)。

export type Sec = number;
export type TilePt = [number, number];
export type Layer = 'real' | 'dark';
export type Facing = 'down' | 'up' | 'left' | 'right';
export type Ease = 'linear' | 'in' | 'out' | 'inOut';

/** 节拍 → 秒（BPM 110，一拍 0.545 秒）。beat(12, 1) = 第 12 小节第 1 拍 = 24.0 秒 */
export const BPM = 110;
export function beat(bar: number, b = 1, bpm = BPM): Sec {
  return Math.round(((bar - 1) * 4 + (b - 1)) * (60 / bpm) * 1000) / 1000;
}

export interface Timeline {
  id: string;
  /** landscape = 1920×1080；vertical = 1080×1920（网址要配 ?trailer=vertical） */
  canvas: 'landscape' | 'vertical';
  fps?: number;
  bpm?: number;
  /** 总长（秒），到这里停止 */
  duration: Sec;
  /** 胶片颗粒 / 暗角的默认强度（0–1），镜头里可以用 fx grain / vignette 改 */
  grain?: number;
  vignette?: number;
  shots: Shot[];
}

export interface Shot {
  /** 分镜编号，如 '#1'、'V3' */
  id: string;
  /** 绝对开始时间（秒）。镜头之间是硬切 */
  at: Sec;
  /** 换图：载入这张地图（不写就沿用上一个镜头的地图） */
  map?: string;
  /** 视图层；换层是硬切（要过场用 fx cross） */
  layer?: Layer;
  /** 时间段覆盖（'day' | 'dusk' | 'night' …，同地图的 timeOfDay） */
  tod?: string;
  /** true：保留上一镜头的演员、镜头、特效（同一场景连续镜头）。默认 false：切镜头时清空演员和特效，镜头复位 */
  keep?: boolean;
  /** 本镜头的事件，t 相对镜头开始 */
  events: Ev[];
}

// ─────────────── actor ───────────────
/** 演员三类：char = 游戏里的队员（有走跑动画、手电和光照）；monster = 叠影；tex = 任意贴图（剪影、道具、截图贴图） */
/** tex 可以是任何已加载的贴图 key，也可以是特写大图名（cu_ / cg_ / card_ / photo_ 开头，开场前自动加载；原图很大，scale 要配小，如 0.03）。
 *  tex 演员的锚点默认取素材清单里的 origin（储物柜 [0.5, 0.75]），没有就是底边中点 [0.5, 1]；origin 可以手动覆盖 */
export interface ActorSpawn { track: 'actor'; op: 'spawn'; t: Sec; id: string; char?: string; monster?: string; tex?: string; at: TilePt; layer?: Layer; face?: Facing; anim?: string; alpha?: number; scale?: number; frame?: number | string; depth?: number; origin?: [number, number]; /** tex 演员：模糊强度（如 2），把抖动半透明的旧像素剪影抹柔；只在 WebGL 下生效 */ blur?: number; /** tex 演员：整张填成这个颜色（剪影用，如 '#06080c'） */ tint?: string }
/** 沿路径走：dur 或 speed（格/秒）给一个；anim = walk | run | sneak | ride | 其他动画名 */
export interface ActorMove { track: 'actor'; op: 'moveTo'; t: Sec; id: string; path: TilePt[]; dur?: Sec; speed?: number; anim?: string; ease?: Ease; /** 走完后的朝向（默认保持最后一段的方向） */ face?: Facing }
export interface ActorFace { track: 'actor'; op: 'face'; t: Sec; id: string; dir: Facing }
/** 播一个动画（队员：'photo'、'interact'、'mark'… 自动接朝向；叠影：'focus_down' 这样的全名；贴图：动画 key）。anim=null 恢复自动。hold：停在最后一帧 */
export interface ActorPlay { track: 'actor'; op: 'play'; t: Sec; id: string; anim: string | null; hold?: boolean }
export interface ActorHide { track: 'actor'; op: 'hide'; t: Sec; id: string }
/** 淡入淡出（透明度补间） */
export interface ActorFade { track: 'actor'; op: 'fade'; t: Sec; id: string; to: number; dur: Sec }
export type ActorEv = ActorSpawn | ActorMove | ActorFace | ActorPlay | ActorHide | ActorFade;

// ─────────────── camera ───────────────
export interface CamCut { track: 'camera'; op: 'cut'; t: Sec; at: TilePt; zoom: number }
/** push / pull：倍数补间，可同时移到 to */
export interface CamPush { track: 'camera'; op: 'push' | 'pull'; t: Sec; zoom: number; dur: Sec; to?: TilePt; ease?: Ease }
/** 跟拍：lead 是镜头相对目标的偏移（格），lerp 是每帧追赶比例（默认 0.15，1 = 锁死） */
export interface CamFollow { track: 'camera'; op: 'follow'; t: Sec; target: string; lead?: TilePt; lerp?: number }
export interface CamPan { track: 'camera'; op: 'pan'; t: Sec; to: TilePt; dur: Sec; ease?: Ease }
/** 抖动：amp 是世界像素振幅；freq 次/秒 */
export interface CamShake { track: 'camera'; op: 'shake'; t: Sec; dur: Sec; amp?: number; freq?: number }
export type CameraEv = CamCut | CamPush | CamFollow | CamPan | CamShake;

// ─────────────── fx ───────────────
/** 闪：整屏盖成 color，在 dur 里退掉（白闪 3 帧 = dur 0.1） */
export interface FxFlash { track: 'fx'; op: 'flash'; t: Sec; dur: Sec; color?: string; hold?: Sec }
/** 整屏颜色遮罩补间（切黑 / 淡入）：to = 0–1 */
export interface FxFade { track: 'fx'; op: 'fade'; t: Sec; to: number; dur?: Sec; color?: string }
/** 负片程度补间：from → to（1 = 全负片）。显影 = from 1 to 0 */
export interface FxNegative { track: 'fx'; op: 'negative'; t: Sec; from: number; to: number; dur: Sec; ease?: Ease }
/** 游戏现成的穿越过场（底片曝光），中点换层 */
export interface FxCross { track: 'fx'; op: 'cross'; t: Sec; to: Layer; dur?: Sec }
/** 光：id 的手电开关 / 聚光 / 方向（度，0 = 向右，90 = 向下）；blackout = 本层全黑只剩叠影头上的白点 */
/** tint：黑暗遮罩的颜色（暗房红光用 '#3a0606' 这类深红；null 恢复默认） */
export interface FxLight { track: 'fx'; op: 'light'; t: Sec; id?: string; on?: boolean; focus?: boolean; dir?: number; blackout?: boolean; darkness?: number | null; ambient?: boolean; tint?: string | null }
/** 临时光源（地图里没有灯物件时用）：在 at 放一盏半径 r 格的灯；red = 红色安全灯 / 红光点的光晕；on=false 关掉同 id 的灯 */
export interface FxLamp { track: 'fx'; op: 'lamp'; t: Sec; id: string; at?: TilePt; r?: number; red?: boolean; on?: boolean }
/** 弹弓石子：从 from 飞到 to（dur 秒），arc 是抛物线高度（格） */
export interface FxProjectile { track: 'fx'; op: 'projectile'; t: Sec; from: TilePt; to: TilePt; dur: Sec; arc?: number }
/** 声波环（游戏里的白线圈，lure = 引诱用的红圈）：从 at 扩到 radius 格，dur 秒 */
export interface FxRing { track: 'fx'; op: 'ring'; t: Sec; at: TilePt; radius: number; dur: Sec; lure?: boolean }
/** 标记：target 演员头顶的黄色标记框；path 给了就画虚线巡逻路线（从演员脚下依次连）；dur 秒后消失 */
export interface FxMark { track: 'fx'; op: 'mark'; t: Sec; target: string; dur: Sec; path?: TilePt[] }
/** 雾：density 0–1，speed 格/秒（水平飘），dur 是渐变时间 */
/**
 * depth：雾画在哪一层（默认 15000，盖住一切）。黑暗遮罩是 10000、叠影约等于脚的 y。
 * 想让黑色剪影（spr_guardian_silhouette）衬在雾里：雾 depth 10500（在遮罩上面，不被压暗），剪影演员 depth 11000（在雾前面）。
 */
export interface FxFog { track: 'fx'; op: 'fog'; t: Sec; density: number; speed?: number; dur?: Sec; color?: string; depth?: number }
export interface FxRain { track: 'fx'; op: 'rain'; t: Sec; intensity: number }
/** 粒子：leaves 落叶、ash 灰絮、dust 灰尘、embers 火星。rate 每秒个数（0 = 停） */
export interface FxParticles { track: 'fx'; op: 'particles'; t: Sec; kind: 'leaves' | 'ash' | 'dust' | 'embers'; rate: number }
/** 截当前画面存成贴图 key，之后可以当 actor 的 tex 用（#4 显影盘里的相纸） */
export interface FxSnapshot { track: 'fx'; op: 'snapshot'; t: Sec; key: string }
export interface FxGrain { track: 'fx'; op: 'grain'; t: Sec; amount: number }
export interface FxVignette { track: 'fx'; op: 'vignette'; t: Sec; amount: number }
/** 改地图物件的状态（如红光点 gate 设 'closed' 不发红光，灯 'on' / 'off'） */
export interface FxObject { track: 'fx'; op: 'object'; t: Sec; id: string; state: string }
/**
 * 背光：在 at 放一团柔和的径向光晕（加色混合），半径 r 格。黑色剪影放在它前面才显形（#27 巨大轮廓）。
 * depth 默认 10600（在黑暗遮罩 10000 上面，不被压暗）；剪影演员 depth 要比它大（如 11000）。dur 是淡入时间；on=false 淡出并移除。
 */
export interface FxGlow { track: 'fx'; op: 'glow'; t: Sec; id: string; at?: TilePt; r?: number; color?: string; alpha?: number; depth?: number; dur?: Sec; on?: boolean }
/**
 * 烧印 / 粉笔符号：在 at 把图例符号从无到有显出来，dur 秒，之后保留（hold:false 则 0.4 秒淡出）。
 * symbol：key 钥匙、eye 眼睛、bridge 断桥、tower 塔、drop 水滴、arrow_down 向下（也认 lamp、hand、sym_xxx 全名）。
 * style：'burn'（默认，游戏里烧印点的发光烙印：白热 → 橙色光晕 → 留余光）/ 'chalk'（粉笔一笔笔从上往下画出来，不发光）。
 * size 是符号边长（格，默认 1.2）；depth 默认在黑暗遮罩上面（暗处也看得见）。
 */
export interface FxBurn { track: 'fx'; op: 'burn'; t: Sec; at: TilePt; symbol: string; dur: Sec; hold?: boolean; style?: 'burn' | 'chalk'; size?: number; depth?: number }
export type FxEv = FxBurn | FxGlow | FxLamp | FxProjectile | FxRing | FxMark | FxObject | FxFlash | FxFade | FxNegative | FxCross | FxLight | FxFog | FxRain | FxParticles | FxSnapshot | FxGrain | FxVignette;

// ─────────────── ui ───────────────
/** 字卡：居中大字（约 110 px），pos=top 时在上三分之一（竖版） */
export interface UiCard { track: 'ui'; op: 'card'; t: Sec; text: string; dur: Sec; pos?: 'center' | 'top' | 'bottom'; size?: number; sub?: string }
/**
 * 对白框：逐字打出（cps 字/秒，默认按 dur 的 60% 打完）。
 * speaker 写角色 ID（char_felix）或显示名（菲利克斯）都行；头像默认用角色的 portrait_<名> 第 0 帧。
 * portrait 可以指定头像贴图 key（如 'portrait_ezra'），写 null 不显示头像；找不到头像时也不显示（不画灰块）。
 */
export interface UiDialogue { track: 'ui'; op: 'dialogue'; t: Sec; speaker: string; text: string; dur: Sec; cps?: number; portrait?: string | null }
export interface UiCloseup { track: 'ui'; op: 'closeup'; t: Sec; id: string; dur: Sec }
/** 相机取景框四角（游戏的拍照 UI） */
export interface UiViewfinder { track: 'ui'; op: 'viewfinder'; t: Sec; on: boolean; at?: TilePt }
/**
 * 打开游戏界面并喂脚本输入，dur 秒后关掉：
 * - arcade 街机《火箭回收》：input 是一串 'A' / 'D'（左右换道），均匀排在 dur 里；warm 秒数先在后台玩一会儿，让画面里已经有陨石和齿轮（默认 2.5）
 * - dial 拨号：digits 按键，均匀排在 dur 的前 70% 里
 * - clueboard 线索板：input 是两三张线索卡 ID（自动给到线索板上），依次选中，最后盖"推论成立"章（stamp 改字）
 * - d20：骰子滚动后停在 value，label 是停住后显示的字（如 '成功'）
 */
export interface UiGame { track: 'ui'; op: 'arcade' | 'dial' | 'clueboard' | 'd20'; t: Sec; dur: Sec; input?: string[]; digits?: string; value?: number; warm?: Sec; label?: string; stamp?: string; /** 街机放大倍数（默认 1.5） */ zoom?: number; /** d20：开场后几秒停在点数上（默认 0.35） */ roll?: Sec }
/**
 * 标题场景（#28 logo、#32 CTA）：盖住整个画面的片基背景 + 大字标题。bg：'title'（横版片基）/ 'title_vertical'（竖版）/ null 纯黑；
 * develop 秒：标题从负片显影（同一个负片后处理，默认 1.2，0 = 直接出现）；dim：背景压暗 0–1；dur 后消失
 */
export interface UiTitle { track: 'ui'; op: 'title'; t: Sec; dur: Sec; text: string; sub?: string; small?: string; bg?: 'title' | 'title_vertical' | null; develop?: Sec; dim?: number; size?: number }
export type UiEv = UiCard | UiDialogue | UiCloseup | UiViewfinder | UiGame | UiTitle;

// ─────────────── cue ───────────────
/** 音效点：渲染时把帧号写进 trailer_cues.json */
export interface CueEv { track: 'cue'; t: Sec; name: string }

export type Ev = ActorEv | CameraEv | FxEv | UiEv | CueEv;

/** trailer_cues.json 的格式 */
export interface CueSheet { timeline: string; fps: number; frames: number; cues: { name: string; shot: string; frame: number; sec: number }[] }
