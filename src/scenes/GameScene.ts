// 主场景：把各系统串起来。纯逻辑在 core/ 与 systems/，这里负责输入、渲染和系统之间的联动。
import Phaser from 'phaser';
import { DATA } from '../data';
import { GameState, type EffectHost } from '../core/state';
import { InputMap } from '../core/input';
import { DialogueRunner } from '../core/dialogue';
import { bonusLabel, eligibleSpeakers, previewCheck, rollCheck, type CheckContext } from '../core/d20';
import { rngFromUrl, type Rng } from '../core/rng';
import { restoreViewport } from '../ui/no_zoom';
import { checkpointRestoreSnap, readSave, rollbackVars, SAVE_SLOTS, savedActive, SAVE_VERSION, saveToState, stateToSave, writeSave, type SaveData, type SaveSlot } from '../core/save';
import { CH2_START_SEGMENT, CH3_START_SEGMENT, CHAPTER_DESC, CHAPTERS, readSegmentToggle, segmentEntries, writeSegmentToggle, type ChapterEntry } from '../story/chapter_select';
import { jumpToSegment } from '../story/segments';
import { continueCh2FromSave, endCh2Prologue, jumpToCh2 } from '../story/ch2_segments';
import { Ch2PrologueLive } from './ch2_prologue_live';
import { PRO_ACTIVE } from '../game/ch2/prologue';
import { NoiseField, ringAlpha } from '../systems/noise';
import type { BrainEnv } from '../systems/afterimage';
import { findPath, nearestPassable, type Pt } from '../world/pathfinding';
import { parseTiledMap } from '../world/tiled';
import { NOISE_RING_S, WorldMap, otherLayer, type WObj } from '../game/world';
import { interactDist } from '../game/obj_pos';
import { Member } from '../game/member';
import { Monster, STATE_COLOR, STATE_LABEL } from '../game/monster';
import { type RedGlow, Lighting, conePolygon, type LightShape } from '../game/lighting';
import { aimPrompt, channelPrompt, Hud, touchKeyText } from '../ui/hud';
import { CheckModal, DialogueModal, ListMenu, ModalStack, type MenuItem } from '../ui/modals';
import { DebugPanel, debugAllowed } from '../ui/debug';
import { Watcher } from '../game/watcher';
import { dirToFacing } from '../game/facing';
import { canSwitchAcross, crossGoers, followsAcrossLayer, followTarget, monsterTarget, onExitTile, spreadRank, spreadSpot, strandedMembers } from '../game/party_rules';
import { autoOffDue, echoArmed, lampPull, photoHighlighted, pickHintObjective, roomDarkAlpha } from '../game/puzzles';
import { Director } from '../story/director';
import { LayerTransition } from '../game/layer_fx';
import { mapCheckpointId } from '../core/checkpoints';
import { GameAudio } from '../audio';
import { CloseupModal, prefetchCloseups } from '../ui/closeup';
import { RecapModal, recapSteps } from '../ui/recap';
import { inspectCountVar, inspectVariantSpeaker, pickInspectText } from '../story/inspect_variants';
import { DiceModal } from '../ui/dice';
import { ArcadeModal } from '../ui/arcade';
import { DialModal, ringBell } from '../ui/dial';
import { BOOTH_CALL, boothCallActive, boothRingAudible, radioDeferred, resolveCall } from '../game/phone';
import { canKnock, classifyKnock, HOLD_INSPECT_S, inspectAction, KNOCK_DECIDE, KNOCK_END, rollDice } from '../game/minigames';
import { BARK_COOLDOWN, BARK_RADIUS, GLOW_RADIUS, barkVar, glowAlpha, inspectVerb, markedFromVars, seenOtherwise, CLUEBOARD_OPENED, nextHintMode, readHintMode, showBang, showGlow, tierOf, writeHintMode, HINT_DESC, HINT_LABEL, type HintMode } from '../game/inspect_hint';
import { CONTROLS, KeyGuide } from '../ui/keyguide';
import { KeybindMenu } from '../ui/keybind_menu';
import { RadioModal } from '../ui/radio_modal';
import { portraitKey, portraitSmooth } from '../ui/portrait';
import { TIP_SEEN_KEY, hideMapLoading, setMapLoadProgress, showMapLoading } from '../ui/loading';
import { BgStreamer, neighborMaps } from '../assets/bg_stream';
import { setupTextureFilter } from './BootScene';
import { OLD_ART } from '../assets/v3';
import { assetUrl } from '../ui/closeup';
import {
  CONTENT_EXPLORE, EXPLORE, EXTRAS, PHOTO_SECRETS, PHOTO_SECRET_IDS, PHOTO_SECRET_LINK, RADIO, RADIO_DEVICE_LINK, MASCOT_FRAMES, STICKERS, STICKER_ART, STICKER_VAR, TOKEN_BANK, TOKEN_SOURCES,
  exploreRows, exploreVar, isCreatorKey, psDeveloped, psShotVar, stationMessage, stationVar, stickerInsert, type Station,
} from '../game/extras2';
import { mergeBinds, nameForKeyCode, readSavedBinds, setCurrentBinds, writeSavedBinds, type Binds } from '../core/keybinds';
import { IDLE_AFTER, IDLE_GAP, IDLE_QUIPS, pick, wrongLinkQuip } from '../story/quips';
import { DialogueLog } from '../core/dialogue_log';
import { LogModal, type PortraitLook } from '../ui/log_view';
import { SketchMapModal } from '../ui/sketch_map';
import { Minimap, touchMinimapTop } from '../ui/minimap';
import { TouchControls, type TouchMode } from '../ui/touch';
import { activeObjective, allEdges, allParsed, currentStepIndex, currentTarget, displayName, guidePoint, mainFirst, overviewLayout, sideObjectives, stepKeyDone } from '../game/guide_runtime';
import { arrowPlacement } from '../world/guide';
import * as S from '../game/ch2/strain';
import type { StrainTuning } from '../game/ch2/strain';
import * as E from '../game/ch2/emp';
import { canPry, knockback, pryProps, pryResultPatch, shoveTarget } from '../game/ch2/marlene';
import { countIn, defaultPicks, onMap, planCross, recallList, sortRoster, switchBlock, togglePick, type LayerCap } from '../game/ch2/party';
import { gatherSpots, safeRespawnPoint } from '../game/respawn';
import { pebbleBlocked, type Flight } from '../game/pebble';
import { isRedLamp, POOL_MAP, TUNNEL_MAP } from '../game/ch3/red_lamp';
import { finaleStage, poolMonsterLive } from '../game/ch3/pool';
import type { Manifest, ManifestEntry } from '../assets/manifest';
import { SPAWN_SPREAD, monsterSprite, ch2InspectText, ch2Text, darkAlpha, darkUnplayable, gatePeekable, sharedEcho, signalNext } from '../game/ch2/objects';
import { speakerLabel } from '../game/speaker_name';
import { touchRadioVisible } from '../ui/touch';
import { sodaKeyPressed } from '../game/soda_key';
import { ENLARGER_WAIT_TOAST, enlargerBurning, enlargerEmpReady, enlargerFinishOnLeave, enlargerLookText, enlargerOverbright, enlargerStep, type EnlargerState } from '../game/ch2/scenes';
import { effectsProp, type Ch2Tuning } from '../game/ch2/tuning';
import { ch2NpcDialogueAny } from '../game/ch2/npc_dialogue';
import { NPC_HOOKED_DIALOGUES, pickNpcDialogue, shouldSkipNode, type NpcPick } from '../game/npc_variants';
import { ensureClue, isCh1FinishedSave } from '../game/ch2/init';
import { Ch3Live } from './ch3_live';
import { isCh2FinishedSave } from '../story/ch3_director';
import { continueCh3FromSave, enterCh3, jumpToCh3 } from '../story/ch3_segments';
import { ch3Tuning } from '../game/ch3/tuning';
import { ch3Silent, checkpointLive } from '../core/checkpoints';
import { CH3_TEXT } from '../story/ch3_text';
import { ezraLine } from '../story/ezra_film';
import { Ch2Live, FENN_FACE_PROMPT, FENN_STRAIN_NOTE } from './ch2_live';
import { clueReadyMuted, fennFaceDialogue } from '../story/ch2_director';
export { mapCheckpointId };
import type { DialogueCheck, DialogueDef, DialogueNode, Effect, LayerId, PartyMode, StatId } from '../types/data';
import { HALF_TILE, SCREEN_OX, SCREEN_OY, TILE, VIEW_H, VIEW_W, ZOOM, px, snap, texScale } from '../core/units';

const TU = DATA.tuning;
/** 自动检查点：slice_flow §4 的 ID（GDD §11 #35）；slice 没有的用 cp_<地图短名> */
/** 按住 Tab / RB / 长按头像栏多久算"展开"（秒）；短于它是轻按换人 */
export const PARTY_HOLD_S = 0.3;

const PORTRAIT: Record<string, string> = {
  char_theo: '#4f7d3f', char_june: '#d27a2c', char_felix: '#3a63b5', char_ezra: '#8b4f8f',
  npc_sheriff_caldwell: '#6b5a2a', npc_gus_albright: '#8a5a3a', npc_test_guide: '#2e8fbf', npc_harvey_pike: '#6a6a8a',
  char_marlene: '#7a2a3a', npc_ruth_gray: '#5a7a8a', npc_dr_fenn: '#c8c0a8', npc_otis_miller: '#5a5a3a', npc_lydia_chen: '#e8e8f0', char_wren: '#e0c020',
};

/** "制作者彩蛋"开关（GDD #64 G3，第四面墙一句可关），存 localStorage */
const META_KEY = 'mistpine_meta_eggs';
function readMetaEggs(): boolean { try { return localStorage.getItem(META_KEY) !== '0'; } catch { return true; } }
function writeMetaEggs(on: boolean): void { try { localStorage.setItem(META_KEY, on ? '1' : '0'); } catch { /* 无痕模式等 */ } }

const GUIDE_KEY = 'mistpine_guide_arrow';
function readGuideSetting(): boolean { try { return localStorage.getItem(GUIDE_KEY) !== '0'; } catch { return true; } }
function writeGuideSetting(on: boolean): void { try { localStorage.setItem(GUIDE_KEY, on ? '1' : '0'); } catch { /* 无痕模式等 */ } }

type Mark = { kind: 'object' | 'monster' | 'ground'; id: string; x: number; y: number };
type Aim = { ability: 'ability_mark' | 'ability_slingshot'; x: number; y: number; snap: { kind: 'object' | 'monster'; id: string; x: number; y: number } | null };
type Projectile = { x: number; y: number; vx: number; vy: number; dist: number; max: number; layer: LayerId; flight?: Flight };

export class GameScene extends Phaser.Scene implements EffectHost {
  state!: GameState;
  inp!: InputMap;
  hud!: Hud;
  minimap!: Minimap;
  keyGuide!: KeyGuide;
  touch!: TouchControls;
  modals!: ModalStack;
  debug!: DebugPanel;
  rng: Rng = rngFromUrl();
  noise = new NoiseField(TU.noise.ring_speed);
  world: WorldMap | null = null;
  members: Member[] = [];
  activeIdx = 0;
  monsters: Monster[] = [];
  lighting!: Lighting;
  private gRings!: Phaser.GameObjects.Graphics;
  private gOver!: Phaser.GameObjects.Graphics;
  private gHud!: Phaser.GameObjects.Graphics;

  now = 0;
  playTime = 0;
  /** applySave 读档时要恢复的当前角色（loadMap 换队伍时用，P-3） */
  private loadActive: string | undefined;
  private trail: Pt[] = [];
  private footTimer = 0;
  private switchCooldown = 0;
  private lastSwitchedAway: string | null = null;
  private marks: Mark[] = [];
  /** 被标记、带 mark_bonus 的目标（下一次相关 d20 用掉） */
  markedTargets = new Set<string>();
  private aim: Aim | null = null;
  projectiles: Projectile[] = [];
  private channel: { t: number; total: number } | null = null;
  private hold: { id: string; t: number; need: number; noiseT: number; kind?: 'repair' | 'inspect' | 'pry' | 'enlarger'; /** 进度前面的动作词，不写就是"修理中" */ verb?: string } | null = null;
  /** D5 长按擦拭：松手后进度保留（按物件 ID） */
  private holdKeep = new Map<string, number>();
  /** D7 敲暗号：后门附近按 E 的时刻 */
  private knockTimes: number[] = [];
  private crossing = false;
  /** 穿越过场（底片曝光后处理）；进行中时每帧推进 */
  private layerFx: LayerTransition | null = null;
  private catching = false;
  private peek: { t: number } | null = null;
  private peekCooldown = 0;
  private insideTriggers = new Set<string>();
  checkpoint: { id: string; snap: SaveData } | null = null;
  private viewKey = '';
  /** 整图背景按地图加载（src/assets/bg_stream.ts）；bgWaiting 时加载幕盖着画面、游戏暂停 */
  bgs: BgStreamer | null = null;
  private bgTok = 0;
  bgWaiting = false;
  private bgCurMap: string | null = null;
  private bgPrevMap: string | null = null;
  candidate: { o: WObj; verb: string } | null = null;
  /** 互动提示三档（GDD #64），存 localStorage */
  hintMode: HintMode = readHintMode();
  /** 自言自语：每个角色的冷却、当前气泡 */
  private barkCd = new Map<string, number>();
  private barkBubble: { text: Phaser.GameObjects.Text; t: number; who: string; at?: () => { x: number; y: number } } | null = null;
  /** 触屏：已在光点范围内的 O/G 点（新进入时互动键脉动一次） */
  private glowNear = new Set<string>();
  private hideExitLock = 0;
  /** 剧情导演（第一章事件） */
  director!: Director;
  /** 音效（src/audio/，音效会话） */
  audio: GameAudio | null = null;
  /** 对话记录（GDD §11 #47） */
  dlog = new DialogueLog();
  /** 去过的地图（手绘地图用，GDD §11 #46） */
  visitedMaps = new Set<string>();
  /** 设置：目标指引箭头（GDD §11 #46），存 localStorage */
  guideOn = readGuideSetting();
  /** 最近一次通关的统计（标题画面/报告用） */
  lastRun: { sec: number; caught: number } | null = null;
  get crossingNow(): boolean { return this.crossing; }
  /** 正被叠影抓住、马上要回检查点：这时别开新对白（回档会丢掉它，过场就收不了尾） */
  get catchingNow(): boolean { return this.catching; }
  /** >0 时锁住玩家操作（过场） */
  cutscene = 0;
  ch2live!: Ch2Live;
  ch3live!: Ch3Live;
  ch2pro!: Ch2PrologueLive;
  /** 玛琳推开动作帧剩余秒数 */
  private shoveAnimT = 0;
  /** 线索板：看过的卡（新卡标"·新"）、已经提醒过的推论（GDD #61） */
  private seenCards = new Set<string>();
  private announcedReady = new Set<string>();
  private clueCheckT = 0;
  /** 分步目标的完成判断：flag 已设或变量非 0 */
  readonly objDone = (k: string): boolean => stepKeyDone(this.state, k);
  /** 指引箭头指谁：目标自己的 target，第三章的几张图按进度换（走廊的下一盏灯、档案室的下一件东西） */
  guideTarget(): ReturnType<typeof currentTarget> { return this.director.guideTarget(currentTarget(this.state.d.objectives.active, this.objDone)); }
  private idleT = 0;
  private idleGap = 0;
  private idlePos = { x: 0, y: 0 };
  /** 所有创建过的角色（队伍 roster 是其中一部分） */
  private allMembers = new Map<string, Member>();
  watchers: Watcher[] = [];
  actors = new Map<string, Phaser.GameObjects.Sprite>();
  /** 相机举起（拍照） */
  cameraUp = false;
  private shutterFlash = 0;
  burnProgress = new Map<string, number>();
  transitioning = false;
  radioMuted = false;
  private radioQueue: string[] = [];
  // ── 第二章运行时 ──
  private empAim: { list: { id: string; x: number; y: number; cfg: E.EmpConfig }[]; idx: number } | null = null;
  private empChannel: (E.EmpChannel & { cfg: E.EmpConfig }) | null = null;
  private consentAt = new Map<string, number>();
  private blasts = new Map<string, { t: number; pulse: number }>();
  private enlargerRun = new Map<string, EnlargerState>();
  private rest: { t: number; on: boolean; mul: number } | null = null;
  private drinking = 0;
  private radioScreamT = 0;
  private peekGhostSeen = 0;
  private walkieMuteUntil = 0;
  private forcedRoster: { dark?: string[]; stay?: string[]; note?: string } | null = null;
  private radioHoldT = 0;
  /** 剧情覆盖：时间段（影响画面明暗） */
  todOverride: string | null = null;
  /** 剧情额外光源（序章暗房的红灯等） */
  extraLights: { x: number; y: number; r: number; red?: boolean }[] = [];
  /** 小屋红光门电量锁定（6.3 追逐演出：见底但不熄灭） */
  gatePowerLocked = false;
  private gateLowWarned = false;
  private gateFlickerT = 0;
  // 调试
  godMode = false;
  showCollision = false;
  timeScale = 1;
  easyStealth = false;

  constructor() { super('game'); }

  get active(): Member { return this.members[this.activeIdx]; }
  get viewLayer(): LayerId { return this.peek ? otherLayer(this.active.layer) : this.active.layer; }

  // ═════════════════════════════ 启动 ═════════════════════════════
  create(): void {
    LayerTransition.register(this.game);
    const man = this.registry.get('manifest') as import('../assets/manifest').Manifest | null;
    this.bgs = man && !OLD_ART ? new BgStreamer(this.textures, man, (key, img) => { this.textures.addImage(key, img); setupTextureFilter(this.textures, key, man); }) : null;
    this.state = new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives, ensure: DATA.ch2_ensure });
    this.state.host = this;
    // 按键换绑：存档里的改动合到默认绑定上（未知键名丢掉）
    const binds = mergeBinds(DATA.bindings.keyboard, readSavedBinds(), (n) => n in Phaser.Input.Keyboard.KeyCodes);
    setCurrentBinds(binds);
    this.inp = new InputMap(this.input.keyboard!, { ...DATA.bindings, keyboard: binds }, debugAllowed());
    this.hud = new Hud();
    this.minimap = new Minimap();
    this.keyGuide = new KeyGuide();
    this.hud.avoidEl(this.keyGuide.el);
    this.modals = new ModalStack();
    this.lighting = new Lighting(this);
    this.cameras.main.setZoom(ZOOM);
    this.gRings = this.add.graphics().setDepth(20000);
    this.gOver = this.add.graphics().setDepth(20020);
    this.gHud = this.add.graphics().setDepth(30000).setScrollFactor(0).setPosition(SCREEN_OX, SCREEN_OY);
    this.director = new Director(this);
    this.audio = new GameAudio(this);
    this.setRoster(this.state.d.roster);
    this.debug = new DebugPanel(this);
    if (this.input.gamepad) this.inp.attachGamepad(this.input.gamepad);
    // 触屏（GDD §11 #57）：虚拟摇杆和按钮；点队伍头像切人，点小地图开地图
    this.touch = new TouchControls();
    this.inp.attachTouch(this.touch);
    this.touch.onActiveChange((on) => { this.hud.touchKeys = on; });
    // 点头像切到这个人；长按头像栏展开完整列表，松手收起（不切人）
    this.hud.partyEl.addEventListener('pointerdown', (e) => {
      if (!this.touch.active) return;
      const m = (e.target as HTMLElement).closest('.hud-member, .hud-chip');
      const i = m ? [...this.hud.partyEl.children].indexOf(m) : -1;
      const t0 = performance.now();
      this.touchPartyHold = true; this.touchPartyTapConsumed = true;
      const up = () => {
        window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        this.touchPartyHold = false;
        if (performance.now() - t0 < PARTY_HOLD_S * 1000 && i >= 0 && i < 5) this.touch.tap((['switch_1', 'switch_2', 'switch_3', 'switch_4', 'switch_5'] as const)[i]);
      };
      window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
    this.minimap.el.addEventListener('pointerdown', () => { if (this.touch.active) this.touch.tap('map'); });
    this.hud.clueBadge.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.touch.tap('clue_board'); });

    const ev = this.state.events;
    ev.on('clue', ({ id }) => this.hud.toast(`📌 已钉到线索板：${DATA.clues[id]?.title ?? id}`));
    ev.on('item', ({ id, delta }) => { if (delta > 0 && id !== 'item_pebble') this.hud.toast(`获得 ${DATA.items[id]?.name ?? id}${delta > 1 ? ` ×${delta}` : ''}`); });
    ev.on('objective', ({ id, status }) => this.hud.toast(`${status === 'done' ? '✔ 完成' : '◆ 新目标'}：${DATA.objectives[id]?.text ?? id}`));
    ev.on('toast', ({ text }) => this.hud.toast(text));
    ev.on('flag', (e) => {
      this.debug.dirty(); this.director.onFlag(e.id, e.value);
      // 第二章：玛琳入队（§2）；requires_flag / skip_if_flag 门控的物件刷新显示
      // ch2_ensure.json 的 when：这个 flag 设上时补发线索（第一章跳过可选内容的玩家）
      if (e.value) for (const [cid, en] of Object.entries(DATA.ch2_ensure)) if (en.when === e.id && ensureClue(this.state, cid)) this.hud.toast('线索板上多了一张卡');
      if (e.id === 'flag_marlene_joined' && e.value) { this.state.giveItem('item_crowbar_marlene'); this.state.applyEffect({ type: 'join_roster', char: 'char_marlene' }); }
      // 带 requires_flag 的叠影：flag 刚满足时在本图生成（推开教学叠影 flag_ch2_dark_pushdemo 等）
      if (e.value && this.world) for (const o of this.world.parsed.objects) if (o.type === 'monster' && o.props.requires_flag === e.id && poolMonsterLive(o, (f) => this.state.hasFlag(f)) && !this.monsters.some((m) => m.id === o.id)) this.spawnMapMonster(o.id);
      // open_when_flag（汽水招牌）跟着 flag 变 open；状态图（路障、招牌、椅子）跟着 flag 换，所以全部刷新
      if (this.world) { this.world.applyFlagStates(this.viewLayer); for (const o of this.world.objects.values()) this.world.refreshSprite(o, this.viewLayer); }
    });
    ev.on('clue', ({ id }) => this.director.onClue(id));
    ev.on('item', ({ id, delta }) => { if (delta > 0) this.director.onItem(id); });

    this.input.keyboard!.on('keydown-TAB', (e: KeyboardEvent) => e.preventDefault());
    // 弹窗（对白、特写、缩微胶片、菜单）打开时 toast 排队，关掉后再出，不盖在窗口上
    this.hud.holdToasts = () => this.modals.open;
    // 第二章一次性机关的运行时（合唱、暗面来电、费恩搜查、缩微胶片、追踪叠影、头痛表现）
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const gs = this;
    this.ch2live = new Ch2Live({
      get state() { return gs.state; }, get world() { return gs.world; }, get active() { return gs.active; }, get members() { return gs.members; },
      get viewLayer() { return gs.viewLayer; }, get cutscene() { return gs.cutscene + (gs.modals.open ? 1 : 0); }, get modals() { return gs.modals; }, get peeking() { return !!gs.peek; },
      memberById: (id) => gs.memberById(id), inRect: (m, t) => gs.inRect(m, t), radio: (id) => gs.radio(id),
      startDialogue: (id, onEnd) => gs.startDialogue(id, onEnd), playDialogue: (id) => gs.playDialogue(id), say: (t, sp) => gs.say(t, sp),
      toast: (t) => gs.hud.toast(t), emitNoise: (x, y, l, r, src) => gs.noise.emit(x, y, l, r, src), leaveHide: (m) => gs.leaveHide(m), collapse: (m) => { S.startCollapse(m, gs.strainT); gs.onCollapse(m, 'loud'); },
      interactPressed: () => gs.inp.justDown('interact'), scene: gs, watcher: (id) => gs.watchers.find((x) => x.o.def.id === id),
    }, this.ch2T, this.strainT);
    this.ch3live = new Ch3Live(this);
    this.ch2pro = new Ch2PrologueLive(this);
    this.showTitle();
    // 标题画面时后台预取最可能先进的图：自动存档所在的图（继续）和序章的学校（新游戏）
    const auto = this.safeRead('auto');
    this.bgs?.prefetch([...(auto?.map ? [auto.map] : []), 'map_school', 'map_backroom']);
  }

  // ═════════════════════════════ 新游戏 / 地图 ═════════════════════════════
  /** 新游戏：从序章开始（第一章） */
  newGame(): void {
    this.modals.closeAll();
    this.hud.setVisible(true);
    this.director.startNewGame();
  }

  /** 状态清零（新游戏/段落跳转用） */
  resetState(): void {
    this.state.load({ ...this.state.serialize(), flags: {}, vars: {}, inventory: { items: {}, equipped_spell_card: null }, clues: [], deductions: [], objectives: { active: [], done: [] }, unlocked_maps: [], world: {}, assist: {}, prologue_base: undefined, film: { state: 'none', exposures: [], requested_at_transition: null, shots: 0 }, hints: {}, roster: this.state.d.roster });
    this.markedTargets.clear(); this.marks = [];
    this.playTime = 0; this.gatePower = null; this.gatePowerLocked = false; this.gateLowWarned = false;
    this.todOverride = null; this.extraLights = []; this.cutscene = 0; this.cameraUp = false;
    this.burnProgress.clear();
    // 12-18 实机测试 P-24：放大机过曝中"回到标题"再新游戏 / 选章节，换图兜底（enlargerFinishOnLeave）把上一局的底片烧进了新进度
    this.enlargerRun.clear();
    this.seenCards.clear(); this.announcedReady.clear();
    // 上一段排的定时回调（追逐起跑、对讲机延迟回话等）和没消失的提示一起清掉，免得在新场景里触发
    // removeAllEvents 不含本帧刚排上、还没进 active 的事件，要一起清
    this.time.clearPendingEvents();
    this.time.removeAllEvents();
    this.hud.clearTransient();
    this.clearActors();
    this.checkpoint = null;
    this.dlog.clear(); this.visitedMaps.clear();
    this.allMembers.forEach((m) => { m.battery = 100; m.mode = 'follow'; m.hidden = false; m.hide_spot_id = null; m.ability_cooldown = 0; m.flashlightLent = false; m.onBike = false; m.orderPath = []; });
    // 12-19 实机测试 P-27：上一局的层 / 跨图 / 头痛也要清。以前上一局停在暗面时"回到标题 → 选择章节 → 第 5 段"，
    // loadMap 按"和上一局当前角色不同层"把玛琳放到现实层支援点，追逐没人领跑（雷恩头痛 100 自己跑，一直被抓）
    this.allMembers.forEach((m) => {
      m.layer = 'layer_real'; m.map = null; m.pendingSpawn = null; m.supportAt = null; m.autoHidden = false;
      m.strain = 0; m.since_press = 999; m.collapse = 0; m.ability_lock = 0; m.pending_collapse = false;
      m.switchable = true; m.grey_text = null;
    });
  }

  /**
   * 跳段/新游戏（Director.reset）：清掉上一段留下的补间、相机淡入淡出及其回调、穿越过场、穿越/被抓/转场标记、对讲机排队。
   * 定时器和 HUD 提示由 resetState 清（jumpToSegment 里两者都会调）。被取消的过场 Promise 不再 resolve，Director 用 epoch 防止旧过场再动。
   */
  clearTransient(): void {
    this.time.clearPendingEvents();
    this.time.removeAllEvents();
    this.tweens.killAll();
    const cam = this.cameras.main;
    cam.removeAllListeners(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE);
    cam.removeAllListeners(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE);
    cam.resetFX();
    this.layerFx?.cancel(); this.layerFx = null;
    this.crossing = false; this.catching = false; this.transitioning = false;
    this.radioQueue = [];
    this.hud.clearTransient();
  }

  /** 调试入口：测试地图 */
  newTestGame(): void {
    this.modals.closeAll();
    this.hud.setVisible(true);
    this.resetState();
    this.setRoster(['char_theo', 'char_june', 'char_felix']);
    this.state.load({ ...this.state.serialize(), flags: {}, vars: {}, inventory: { items: {}, equipped_spell_card: null }, clues: [], deductions: [], objectives: { active: [], done: [] }, unlocked_maps: [], world: {}, assist: {} });
    this.state.giveItem('item_pebble', 15);
    this.state.giveItem('item_walkie_talkie');
    this.state.giveItem('item_clipboard');
    this.state.giveItem('item_battery', 1);
    this.state.setFlag('flag_clueboard_unlocked');
    this.state.unlockMap('map_test_town');
    this.state.unlockMap('map_test_room');
    this.state.addObjective('obj_test_explore');
    this.members.forEach((m) => { m.battery = 100; m.mode = 'follow'; m.hidden = false; m.hide_spot_id = null; m.ability_cooldown = 0; });
    this.activeIdx = 0;
    this.active.mode = 'active';
    this.markedTargets.clear();
    this.marks = [];
    this.playTime = 0;
    this.loadMap('map_test_town', 'spawn_start', 'layer_real');
    this.hud.subtitle('测试地图：WASD 移动，E 交互，Tab 换人，F 手电，R 能力，B 自行车，C 线索板，I 背包，P 暂停，F1 调试面板', 8);
  }

  // ═════════════════════════════ 队伍 roster ═════════════════════════════
  memberById(id: string): Member | undefined { return this.members.find((m) => m.id === id); }

  /** 设置当前队伍（序章只有以斯拉；第 6 段外围只有西奥和菲利克斯） */
  setRoster(ids: string[], activeId?: string): void {
    const want = activeId ?? this.members[this.activeIdx]?.id;
    for (const m of this.allMembers.values()) if (!ids.includes(m.id)) m.syncSprite(false, false, false);
    this.members = ids.map((id) => {
      let m = this.allMembers.get(id);
      if (!m) { m = new Member(this, id, DATA.characters[id]); this.allMembers.set(id, m); }
      return m;
    });
    this.state.d.roster = [...ids];
    this.activeIdx = Math.max(0, ids.indexOf(want ?? ''));
    this.members.forEach((m, i) => { if (i === this.activeIdx) m.mode = 'active'; else if (m.mode === 'active') m.mode = 'follow'; });
    if (this.world) { this.follow(this.active, 0.2); this.trail = [{ x: this.active.x, y: this.active.y }]; }
  }

  /** 把某个角色放到出生点/坐标，设定模式（剧情站位） */
  placeMember(id: string, at: string | Pt, mode?: PartyMode, layer?: LayerId): void {
    const m = this.memberById(id);
    if (!m || !this.world) return;
    const p = typeof at === 'string' ? this.world.spawn(at) : at;
    if (!p) return;
    if (layer) m.layer = layer;
    const q = this.world.nearestFree(m.layer, p, 3);
    m.x = q.x; m.y = q.y;
    if (mode && m !== this.active) m.mode = mode;
    if (m === this.active) this.trail = [{ x: m.x, y: m.y }];
  }

  /** 载入地图。spawn 为出生点 ID；party=null 时全队排在出生点 */
  loadMap(mapId: string, spawn: string | null, layer: LayerId, party?: SaveData['party'], monsters?: SaveData['monsters']): void {
    const isTransition = !party; // 读档/回滚不算"切换地图"（冲洗计数用）
    const raw = DATA.maps[mapId];
    if (!raw) { this.hud.toast(`没有地图 ${mapId}`); return; }
    // 放大机过曝中走出暗房：底片照样烧完（读档 / 回滚不算，那是回到存档时的状态）
    if (isTransition) for (const [id, e] of [...this.enlargerRun]) if (enlargerFinishOnLeave(e)) this.burnNegative(id);
    this.world?.destroy();
    this.monsters.forEach((m) => m.destroy());
    this.noise.clear();
    this.projectiles = [];
    this.marches = []; this.allMembers.forEach((m) => { m.skin = null; });
    this.aim = null; this.channel = null; this.hold = null; this.peek = null;
    this.empAim = null; this.empChannel = null; this.rest = null; this.drinking = 0; this.blasts.clear(); this.enlargerRun.clear();
    const parsed = parseTiledMap(raw, mapId);
    this.world = new WorldMap(this, parsed, this.state);
    this.world.bangFor = (o) => !finaleStage((f) => this.state.hasFlag(f)) && this.inspectBang(o); // 第 9 段和尾声是过场，不画"!"
    // 后台预取本图调查点的特写图（GDD #64），等进图转场过去再发，不和地图加载抢带宽
    const cuNames = [...this.world.objects.keys()].map((id) => DATA.closeups[id]?.image).filter((n): n is string => !!n);
    window.setTimeout(() => prefetchCloseups(cuNames), 800);
    const w = this.world;

    // 叠影：带 requires_flag 的在 flag 满足时才生成（关卡 README §4-2）
    this.monsters = [];
    for (const o of parsed.objects) {
      if (o.type !== 'monster') continue;
      if (!poolMonsterLive(o, (f) => this.state.hasFlag(f)) || (o.props.skip_if_flag === PRO_ACTIVE && this.director.ch2.pro.on)) continue; // 第二章序章：没有叠影
      this.spawnMapMonster(o.id);
    }
    if (monsters) for (const m of this.monsters) if (monsters[m.id]) m.brain.restore(monsters[m.id]);
    // 现实层看守（奥蒂斯）
    this.rebuildWatchers();
    this.clearActors();

    if (party) {
      this.setRoster(party.map((s) => s.id), this.loadActive ?? savedActive(party, undefined));
      for (const s of party) this.members.find((m) => m.id === s.id)?.fromSave(s);
      // 存档里的 active 只能有一个、且就是当前角色；别的人（旧档、外部改过的档）按跟随恢复（P-3）
      this.members.forEach((m, i) => { if (i !== this.activeIdx && (m.mode as string) === 'active') m.mode = 'follow'; });
      for (const m of this.members) if (m.hidden && m.hide_spot_id) w.obj(m.hide_spot_id)?.occupants.push(m.id);
    } else {
      const p = (spawn && w.spawn(spawn)) || { x: px(40), y: px(40) };
      // 第二章换图（§3.3-2）：新图有 support_spawn 时，留在另一层的人出现在现实层的支援出生点
      const sup = w.parsed.props.support_spawn ? String(w.parsed.props.support_spawn) : null;
      const prevActiveLayer = this.active.layer;
      this.members.forEach((m) => {
        if (m.map === mapId) { m.map = null; const sp = w.spawn(m.pendingSpawn === 'support_spawn' ? sup ?? '' : m.pendingSpawn ?? '') ?? (sup ? w.spawn(sup) : null); m.pendingSpawn = null; if (sp) m.supportAt = sp; }
        else if (sup && m !== this.active && m.layer !== prevActiveLayer && !m.map) { const sp = w.spawn(sup); if (sp) { m.supportAt = sp; this.time.delayedCall(800, () => this.hud.subtitle(`📻 ${m.name}：我跟上了。`, 3)); } }
      });
      this.members.forEach((m, i) => {
        if (m.map && m.map !== mapId) return;
        if (m.supportAt) { const q = w.nearestFree('layer_real', m.supportAt, 3); m.layer = 'layer_real'; m.x = q.x; m.y = q.y; m.mode = 'wait'; m.hidden = false; m.hide_spot_id = null; m.supportAt = null; return; }
        m.layer = layer; m.hidden = false; m.hide_spot_id = null; m.onBike = false; m.orderPath = [];
        // 跟随者散开站在出生点周围的相邻格（同一格会叠成一个人）
        // 按跟随顺序取偏移（当前角色不是 1 号时，以前 1 号和当前角色都取 [0,0]，叠在一格）
        const off = SPAWN_SPREAD[Math.min(spreadRank(this.members, this.active, m), SPAWN_SPREAD.length - 1)];
        let q = w.nearestFree(layer, m === this.active ? p : { x: p.x + off[0] * TILE, y: p.y + off[1] * TILE }, 2);
        // 跟随者别散到出口格上（切过去就会立刻出图），也别和先站好的人叠在一起：换别的散开位
        if (m !== this.active) {
          const taken = this.members.filter((o2, j) => (o2 === this.active || j < i) && o2 !== m && o2.layer === layer && !(o2.map && o2.map !== mapId));
          q = spreadSpot(q, p, (t) => w.nearestFree(layer, t, 2), (t) => onExitTile(parsed.triggers, t), taken, (t) => w.lineClear(layer, p, t));
        }
        m.x = q.x; m.y = q.y;
        if (m.mode === 'wait' || m.mode === 'guard') m.mode = 'follow';
      });
      // dark_unplayable：不能进暗面
      if (darkUnplayable(parsed.props)) for (const m of this.members) if (m.layer === 'layer_dark') m.layer = 'layer_real';
      this.active.mode = 'active';
    }
    this.trail = [{ x: this.active.x, y: this.active.y }];
    const cam = this.cameras.main;
    cam.setBounds(0, 0, w.w * TILE, w.h * TILE);
    this.follow(this.active, 0.2);
    cam.setRoundPixels(false);
    this.viewKey = '';
    this.insideTriggers = new Set(parsed.triggers.filter((t) => this.inRect(this.active, t)).map((t) => t.id));
    this.visitedMaps.add(mapId);
    if (isTransition) { this.state.incVar('var_map_transitions'); this.developSecrets(); }
    this.syncTipSeen();
    this.debug.dirty();
    this.ch2live.onMapLoad();
    this.ch3live.onMapLoad();
    this.ch2pro.onMapLoad();
    this.director.onMapLoaded(mapId, isTransition);
    const cp = party ? null : mapCheckpointId(mapId, this.active.layer);
    // 进暗面图：出生点离巡逻线太近时同样收拢（R-4：河湾桥进图点 (8,6) 离 x9 只 1 格，散开的跟随者正站在线上），再存检查点
    if (cp) this.regroupAtCheckpoint(cp);
    // 不设新检查点的地图：如果还一个都没有（直接读档/跳段进来），仍设一个保底，免得被抓无处可回
    if (cp) this.setCheckpoint(cp);
    else if (!party && !this.checkpoint) this.setCheckpoint(`cp_${mapId.replace(/^map_/, '')}`);
    this.streamBackgrounds(mapId);
  }

  /**
   * 背景按地图加载：本图两层背景还没成贴图时盖上加载幕、暂停游戏，加载完补上背景再揭开。
   * 之后释放较远地图的背景贴图（留当前图和刚离开的图），后台预取相邻地图的文件。
   */
  private streamBackgrounds(mapId: string): void {
    const bs = this.bgs;
    if (!bs) return;
    const tok = ++this.bgTok;
    if (this.bgCurMap !== mapId) { this.bgPrevMap = this.bgCurMap; this.bgCurMap = mapId; }
    const after = () => {
      bs.release([mapId, ...(this.bgPrevMap ? [this.bgPrevMap] : [])]);
      const w = this.world;
      if (w?.id === mapId) bs.prefetch(neighborMaps(mapId, [...w.parsed.triggers, ...w.parsed.objects]));
    };
    if (bs.ready(mapId)) { this.endBgWait(); after(); return; }
    this.bgWaiting = true;
    this.time.paused = true;
    showMapLoading();
    void bs.ensure(mapId, (p) => setMapLoadProgress(p)).then(() => {
      if (tok !== this.bgTok) return; // 加载途中又换了图：由新的那次负责
      if (this.world?.id === mapId && this.world.buildBackgrounds()) this.viewKey = '';
      this.endBgWait();
      after();
    });
  }

  private endBgWait(): void {
    if (!this.bgWaiting) return;
    this.bgWaiting = false;
    this.time.paused = false;
    hideMapLoading();
  }

  /** 生成地图里定义的某只叠影（忽略 requires_flag，剧情脚本用） */
  /** 剧情撤掉的叠影（第三章池厅：换轮、停池） */
  dropMonsters(gone: (id: string) => boolean): void {
    for (const m of this.monsters) if (gone(m.id)) m.destroy();
    this.monsters = this.monsters.filter((m) => !gone(m.id));
  }
  get scriptedRetrySpeed(): number { return this.checkpoint && (this.state.d.assist[this.checkpoint.id] ?? 0) > 0 ? TU.scripted_chase.retry_speed : TU.scripted_chase.speed; }
  manifestEntry(key: string): ManifestEntry | undefined { return (this.registry.get('manifest') as Manifest | null)?.byKey.get(key); }
  /** 过场走路：自己走到某点（不找路，走直线），走路动画照常。updateFollowers 之后推进 */
  private marches: { m: Member; to: Pt; speed: number; done: () => void }[] = [];
  march(id: string, to: Pt, speed: number = TU.move.walk): Promise<void> {
    const m = this.memberById(id);
    if (!m) return Promise.resolve();
    this.marches = this.marches.filter((x) => { if (x.m !== m) return true; x.done(); return false; });
    if (m !== this.active) m.mode = 'wait';
    return new Promise((done) => this.marches.push({ m, to, speed, done }));
  }
  private updateMarches(dt: number): void {
    for (const x of [...this.marches]) {
      const dx = x.to.x - x.m.x, dy = x.to.y - x.m.y, d = Math.hypot(dx, dy), step = x.speed * dt;
      if (d <= step) { x.m.x = x.to.x; x.m.y = x.to.y; x.m.moving = false; x.m.running = false; this.marches.splice(this.marches.indexOf(x), 1); x.done(); }
      else { x.m.x += (dx / d) * step; x.m.y += (dy / d) * step; x.m.setFacingFromVec(dx, dy); x.m.moving = true; x.m.running = x.speed > TU.move.walk + 1; }
    }
  }

  spawnMapMonster(id: string): Monster | null {
    const w = this.world;
    const o = w?.parsed.objects.find((x) => x.id === id && x.type === 'monster');
    if (!w || !o) return null;
    const exist = this.monsters.find((m) => m.id === id);
    if (exist) return exist;
    const path = w.parsed.paths[String(o.props.patrol_path)]?.pts ?? [];
    const def = DATA.monsters[String(o.props.monster ?? 'monster_afterimage')];
    const spr = monsterSprite(o.id, o.props);
    const mo = new Monster(this, o.id, spr ? { ...def, sprite: spr } : def, { x: o.x, y: o.y }, path, String(o.props.start_state ?? 'PATROL') as never);
    this.monsters.push(mo);
    return mo;
  }

  /** 换地图（出入口）：淡出 → 载入 → 淡入（转场效果） */
  transitionTo(mapId: string, spawn: string | null, layer: LayerId, color = 0, ms = 300): Promise<void> {
    if (this.transitioning) return Promise.resolve();
    this.transitioning = true;
    this.setBike(false);
    this.cameraUp = false;
    const cam = this.cameras.main;
    const [r, g, b] = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
    return new Promise((resolve) => {
      cam.fadeOut(ms, r, g, b);
      cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.loadMap(mapId, spawn, layer);
        cam.fadeIn(ms, r, g, b);
        this.hud.toast(`— ${this.world?.displayName ?? mapId} —`);
        cam.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => { this.transitioning = false; resolve(); });
      });
    });
  }

  // ═════════════════════════════ 主循环 ═════════════════════════════
  update(time: number, delta: number): void {
    this.inp.menuOpen = this.modals.open;
    this.inp.update(time);
    if (this.bgWaiting) return; // 进图背景还在加载：加载幕盖着，游戏和对白都等一等
    const dt = Math.min(delta, 50) / 1000 * this.timeScale;
    if (this.inp.justDown('debug')) this.debug.toggle();
    if (this.inp.justDown('dialogue_log') && this.canOpenOverlay() && !(this.modals.top instanceof LogModal)) { this.openLog(); this.render(); return; }
    this.layerFx?.update(delta);
    this.hud.update(dt);
    this.updateMinimap(dt);
    this.updateTouch();
    this.debug.update(dt);
    // 进图就弹对白时也要刷新右上角地名 / 目标（以前要等对白关掉才更新，显示的是上一张图）
    this.switchNextTap = this.partyHoldTick(dt);
    if (this.modals.open) { this.modals.update(this.inp, dt); if (this.world) this.refreshTop(); this.render(); return; }
    if (!this.world) return;
    if (!this.crossing && !this.catching && !this.transitioning) this.step(dt);
    if (!this.modals.open) this.director.update(dt);
    this.render();
  }

  private step(dt: number): void {
    const w = this.world!;
    const a = this.active;
    this.now += dt;
    this.playTime += dt;
    this.switchCooldown = Math.max(0, this.switchCooldown - dt);
    this.peekCooldown = Math.max(0, this.peekCooldown - dt);
    this.hideExitLock = Math.max(0, this.hideExitLock - dt);
    this.members.forEach((m) => (m.ability_cooldown = Math.max(0, m.ability_cooldown - dt)));
    if ((this.clueCheckT -= dt) <= 0) { this.clueCheckT = 1; this.checkClueReady(); }
    this.updateIdleQuip(dt);

    // ── 菜单类按键 ──
    const ctl = this.cutscene <= 0;
    // 举相机/瞄准/雷恩瞄准和读条时 Esc（手柄 START、触屏右上角）是"取消"，不是暂停：什么都没放出去，不涨头痛
    if (ctl && this.inp.justDown('pause') && (this.cameraUp || this.aim || this.empAim || this.empChannel)) {
      if (this.cameraUp) this.putCameraDown();
      this.aim = null; this.empAim = null; this.interruptEmp('cancel');
      return;
    }
    if (ctl && this.inp.justDown('pause')) { this.openPause(); return; }
    if (ctl && this.inp.justDown('clue_board')) { this.openClueBoard(); return; }
    if (ctl && this.inp.justDown('inventory')) { this.openInventory(); return; }
    if (ctl && this.inp.justDown('map')) { this.openMap(); return; }
    if (ctl && this.inp.justDown('minimap')) { this.hud.toast(this.minimap.toggle() ? '小地图：开（N）' : '小地图：关（N）'); }
    if (ctl) this.updateRadioKey(dt);
    if (ctl && this.inp.justDown('camera')) this.toggleCamera();

    this.ch2Step(dt, ctl);
    if (ctl) this.ch3live.update(dt, this.inp.isDown('interact'));
    if (!ctl) { this.candidate = null; this.hold = null; this.aim = null; this.empAim = null; }
    else if (a.collapse > 0) { this.candidate = null; this.hold = null; this.tickSwitchKeys(); }
    else if (this.ch3live.seatBusy) { this.candidate = null; this.hold = null; if (this.ch3live.compass.busy && this.ch3live.compass.canSwitch) this.tickSwitchKeys(); } // 牵手练习：互动键只用来牵手，也不能换人
    else if (this.cameraUp) this.updateCamera();
    else if (this.aim) this.updateAim(dt);
    else if (this.empAim) this.updateEmpAim();
    else {
      if (this.switchNextTap) this.trySwitch((this.activeIdx + 1) % this.members.length);
      if (this.inp.justDown('switch_prev')) this.trySwitch((this.activeIdx + this.members.length - 1) % this.members.length);
      (['switch_1', 'switch_2', 'switch_3', 'switch_4', 'switch_5'] as const).forEach((k, i) => { if (this.inp.justDown(k)) this.trySwitch(i); });
      if (this.inp.justDown('party_wait')) this.toggleWait();
      if (this.inp.justDown('bike')) { if (this.bikeLeft) this.hud.toast('自行车没带来。'); else this.toggleBike(); }
      if (this.inp.justDown('ability')) this.useAbility();
      this.updatePeek(dt);
      this.updateInteract(dt);
    }
    if (ctl) this.updateFlashlight(dt);
    if (this.channel) {
      this.channel.t += dt;
      if (this.channel.t >= this.channel.total) { this.channel = null; this.finishTune(); }
    }

    // ── 移动 ──
    const locked = !ctl || !!this.aim || !!this.channel || !!this.hold || !!this.peek || a.hidden || a.swapping > 0
      || a.collapse > 0 || !!this.empAim || !!this.empChannel || !!this.rest?.on || this.drinking > 0;
    this.moveActive(dt, locked);
    this.recallStranded();
    this.updateAutoOff();
    this.updateFollowers(dt);
    this.updateMarches(dt);
    this.updateGuard();

    // ── 世界 ──
    w.update(dt, this.viewLayer, (o) => {
      for (const l of ['layer_dark'] as LayerId[]) if (w.existsIn(o, l) || o.def.sync === 'real_to_dark') this.noise.emit(o.def.x, o.def.y, l, TU.noise.lure_pulse, o.def.id, true);
    });
    w.updateMoss(dt, (x, y) => this.beamAt(x, y, 'layer_dark', true),
      (tx, ty) => this.members.some((m) => m.layer === 'layer_dark' && Math.floor(m.x / TILE) === tx && Math.floor(m.y / TILE) === ty),
      (tx, ty) => this.members.forEach((m) => {
        if (m.layer === 'layer_dark' && Math.floor(m.x / TILE) === tx && Math.floor(m.y / TILE) === ty) { const q = w.nearestFree('layer_dark', { x: m.x, y: m.y + TILE }, 3); m.x = q.x; m.y = q.y; }
      }));
    this.updateLampFaultyFocus(dt);
    this.updateProjectiles(dt);
    this.updateBurn(dt);
    this.updateEchoSpots();
    this.updateGatePower(dt);
    this.updateWatchers(dt);
    this.shutterFlash = Math.max(0, this.shutterFlash - dt);

    // ── 声音与叠影 ──
    const assist = this.assistMul();
    this.noise.speedMul = assist.ring;
    const heard = this.noise.update(dt, this.monsters.map((m) => ({ id: m.id, x: m.x, y: m.y, layer: 'layer_dark' as LayerId })));
    const env = this.brainEnv();
    for (const hd of heard) { const mo = this.monsters.find((m) => m.id === hd.listener); if (mo && !mo.harmless) mo.brain.hear({ x: hd.ring.x, y: hd.ring.y }, hd.ring.lure, env); }
    this.updateMonsters(dt, env, assist.speed);

    w.clearJustLit();

    // ── 触发区 ──
    this.updateTriggers();
    this.updateHud();
  }

  // ═════════════════════════════ 移动 ═════════════════════════════
  private moveActive(dt: number, locked: boolean): void {
    const a = this.active, w = this.world!;
    const ax = locked ? { x: 0, y: 0 } : this.inp.axis();
    const moving = ax.x !== 0 || ax.y !== 0;
    let speed: number;
    const sev = a.id === 'char_wren' && S.strainLevel(a.strain, this.strainT) === 'severe';
    const running = !a.onBike && this.inp.isDown('run') && moving && !sev;
    if (a.onBike) {
      const M = TU.move;
      if (moving) a.bikeSpeed = Math.min(M.bike_max, a.bikeSpeed + (M.bike_max / M.bike_accel_time) * dt);
      else a.bikeSpeed = Math.max(0, a.bikeSpeed - (M.bike_max / M.bike_decel_time) * dt);
      speed = a.bikeSpeed;
    } else speed = running ? TU.move.run : sev ? TU.move.strain_slow : TU.move.walk;
    let vx = ax.x, vy = ax.y;
    if (a.onBike && !moving && a.bikeSpeed > 0) { vx = Math.cos(a.dir); vy = Math.sin(a.dir); } // 松手滑行
    if (moving) a.setFacingFromVec(vx, vy);
    speed *= this.ch3live.pool.slowMul(a.layer, a.x, a.y);
    const before = { x: a.x, y: a.y };
    const blocked = this.tryMove(a, vx * speed * dt, vy * speed * dt);
    if (blocked && a.onBike) a.bikeSpeed = 0; // 撞墙立即停
    const moved = Math.hypot(a.x - before.x, a.y - before.y) > 0.01;
    a.moving = moved; a.running = running;
    if (moved) {
      const last = this.trail[this.trail.length - 1];
      if (!last || Math.hypot(last.x - a.x, last.y - a.y) >= 2) { this.trail.push({ x: a.x, y: a.y }); if (this.trail.length > 300) this.trail.shift(); }
    }
    // 脚步声（只在暗面有意义，systems §4.2）
    if (moved && a.layer === 'layer_dark' && !a.onBike) {
      this.footTimer -= dt;
      if (this.footTimer <= 0) {
        const N = TU.noise;
        const noisy = w.noisyAt(a.x, a.y);
        const r = running ? (noisy ? N.run_noisy : N.run.radius) : (noisy ? N.walk_noisy : N.walk.radius);
        this.noise.emit(a.x, a.y, 'layer_dark', r, `step_${a.id}`);
        this.footTimer = running ? N.run.interval : N.walk.interval;
      }
    } else if (!moved) this.footTimer = Math.min(this.footTimer, 0.05);
  }

  /** 先 x 后 y 分轴移动；返回是否被挡 */
  private tryMove(m: Member, dx: number, dy: number): boolean {
    const w = this.world!;
    let blocked = false;
    const B = (x: number, y: number) => w.boxBlocked(m.layer, x, y, m.hw, m.hh);
    // 触屏摇杆很难推得完全横平竖直：操作的角色偏斜不到约 20 度也算正着推，照样对准门口
    const lean = m === this.active ? 0.36 : 0, straightX = Math.abs(dy) <= Math.abs(dx) * lean, straightY = Math.abs(dx) <= Math.abs(dy) * lean;
    if (dx) { if (!B(m.x + dx, m.y)) m.x += dx; else { blocked = true; if (straightX) this.slide(m, dx, 'x', B); } }
    if (dy) { if (!B(m.x, m.y + dy)) m.y += dy; else { blocked = true; if (straightY) this.slide(m, dy, 'y', B); } }
    return blocked;
  }

  /** 撞到门框/墙角时，沿垂直方向轻推（最多 9 px），让 18 px 宽的脚部碰撞盒能对准 1 格宽的门和走廊 */
  private slide(m: Member, d: number, axis: 'x' | 'y', B: (x: number, y: number) => boolean): void {
    const step = Math.min(Math.abs(d), px(1.5));
    for (let off = 1; off <= px(6); off++) {
      for (const sgn of [-1, 1]) {
        const ox = axis === 'y' ? sgn * off : 0, oy = axis === 'x' ? sgn * off : 0;
        const ax = axis === 'x' ? d : 0, ay = axis === 'y' ? d : 0;
        if (!B(m.x + ox, m.y + oy) && !B(m.x + ox + ax, m.y + oy + ay)) {
          if (axis === 'x') m.y += sgn * step; else m.x += sgn * step;
          return;
        }
      }
    }
  }

  /** 相机对准角色身体中部（精灵锚点在脚底，所以向上偏半个身高） */
  follow(m: Member, lerp: number): void {
    this.cameras.main.startFollow(m.sprite, false, lerp, lerp, 0, Math.round(m.height / 2));
  }

  /** 轨迹上往回 dist 的点；轨迹不够长时返回 null（跟随者原地站着，见 followTarget） */
  private trailPoint(dist: number): Pt | null {
    return followTarget(this.trail, this.active, dist);
  }

  private updateFollowers(dt: number): void {
    const a = this.active, w = this.world!, M = TU.move;
    let k = 0;
    for (const m of this.members) {
      if (m === a) continue;
      m.moving = m.orderPath.length > 0; m.running = false;
      // 标记地面下令：走到位置后待命（行走声按步行计算）
      if (m.orderPath.length) {
        const n = m.orderPath[0];
        const d = Math.hypot(n.x - m.x, n.y - m.y);
        const step = M.walk * dt;
        if (d <= step) { m.x = n.x; m.y = n.y; m.orderPath.shift(); if (!m.orderPath.length) { m.mode = 'wait'; this.hud.toast(`${m.name}：到位了，我在这儿等。`); } }
        else { m.setFacingFromVec(n.x - m.x, n.y - m.y); m.x += ((n.x - m.x) / d) * step; m.y += ((n.y - m.y) / d) * step; }
        if (m.layer === 'layer_dark') { m.stuckTimer -= dt; if (m.stuckTimer <= 0) { this.noise.emit(m.x, m.y, 'layer_dark', TU.noise.walk.radius, `step_${m.id}`); m.stuckTimer = TU.noise.walk.interval; } }
        continue;
      }
      if (m.mode !== 'follow' || m.hidden) { m.onBike = false; continue; }
      // 另一层的跟随者原地等（跟着另一层的领队）：以前会被瞬移到当前角色这一层，
      // 例如暗面里换人换到留守现实层的菲利克斯，暗面的整队都被拉回现实层（云端测试 B）
      if (!followsAcrossLayer(m.layer, a.layer)) { m.moving = false; continue; }
      k++;
      m.onBike = a.onBike;
      const tp = this.trailPoint(k * M.follow_gap);
      const far = Math.hypot(a.x - m.x, a.y - m.y);
      // 轨迹还不够长：同层、离得不远就原地站着（进图散开的站位保留，不挤到领队脚下）
      if (!tp && m.layer === a.layer && far <= k * M.follow_gap + px(24)) { m.stuckTimer = 0; continue; }
      const target = tp ?? this.trail[0] ?? { x: a.x, y: a.y };
      const dist = Math.hypot(target.x - m.x, target.y - m.y);
      if (far > M.follow_teleport_tiles * TILE || (m.stuckTimer > 1.5 && far > px(48))) {
        const q = w.nearestFree(a.layer, target, 3);
        m.layer = a.layer; m.x = q.x; m.y = q.y; m.stuckTimer = 0;
        continue;
      }
      if (dist < px(1.5)) { m.stuckTimer = 0; continue; }
      const sp = (a.onBike ? M.bike_max : far > px(48) ? M.follow_catch_up : Math.max(M.walk, Math.min(M.run, dist * 6))) * this.ch3live.pool.slowMul(m.layer, m.x, m.y);
      const step = Math.min(dist, sp * dt);
      const bx = m.x, by = m.y;
      this.tryMove(m, ((target.x - m.x) / dist) * step, ((target.y - m.y) / dist) * step);
      m.setFacingFromVec(target.x - m.x, target.y - m.y);
      if (Math.hypot(m.x - bx, m.y - by) < step * 0.3) m.stuckTimer += dt; else m.stuckTimer = 0;
      m.moving = Math.hypot(m.x - bx, m.y - by) > 0.05; m.running = sp > M.walk + 1;
    }
  }

  // ═════════════════════════════ 小队 ═════════════════════════════
  /** 切换限制（controls §5，systems §1.3）。返回 null 表示允许 */
  switchBlockReason(i: number): string | null {
    const a = this.active, t = this.members[i];
    if (!t || t === a) return '已经是他了';
    const cb = switchBlock(t, this.world?.id ?? '', t.grey_text);
    if (cb) return cb;
    // 剧情限制（第二章 B 线菲利克斯独自潜入格雷家时，不能切到路口等着的人）
    const db = this.director.switchBlock(t.id) ?? this.director.seatSwitchBlock(t.id);
    if (db) return db;
    if (this.switchCooldown > 0) return '切换冷却中';
    if (this.aim || this.channel || this.hold || this.empAim || this.empChannel) return '正在用能力';
    if (a.onBike) return '骑车时不能换人';
    // controls §5：当前角色正被追（CHASE 且目标是他）时不能换人；躲着的人不算
    const chasedMe = (m: Monster) => m.state === 'SCRIPTED_CHASE' || (m.state === 'CHASE' && !!m.brain.target && Math.hypot(m.brain.target.x - a.x, m.brain.target.y - a.y) < px(40));
    if (!a.hidden && a.layer === 'layer_dark' && this.monsters.some((m) => chasedMe(m) && Math.hypot(m.x - a.x, m.y - a.y) < px(160))) return '正被追着！';
    if (t.layer !== a.layer && !canSwitchAcross(this.nearOpenGate(a), this.nearOpenGate(t))) return '离红光点太远了，对讲机里只有杂音';
    return null;
  }

  /** 能穿的红光点：open；第三章的红灯是 on 而且还有趟数 */
  private gateOpen(o: WObj): boolean { return isRedLamp(o.def) ? this.ch3live.lamps.usable(o) : o.s.state === 'open'; }

  /** 某人是否在一个可用（open）红光点的对讲范围内 */
  private nearOpenGate(m: Member): boolean {
    const r = TU.party.cross_layer_switch_radius_tiles * TILE;
    for (const o of this.world!.objects.values()) {
      if (o.def.type !== 'gate' || !this.gateOpen(o)) continue;
      if (Math.hypot(o.def.x - m.x, o.def.y - m.y) <= r) return true;
    }
    return false;
  }

  /** 地图上没有可用红光点时，把留在另一层的队员收回当前角色身边（如 4.4 逃回后暗房红光熄灭） */
  private recallStranded(): void {
    const w = this.world;
    if (!w || this.crossing || this.transitioning) return;
    if (w.id === TUNNEL_MAP || w.id === POOL_MAP) return; // 红灯换乘：留守的人由 ch3_lamps 接到下一段，不收进暗面
    const anyOpen = [...w.objects.values()].some((o) => o.def.type === 'gate' && o.s.state === 'open');
    const a = this.active;
    void strandedMembers;
    for (const m of recallList(this.members, a, anyOpen, this.layerCap, w.id)) {
      if (m.hidden) this.leaveHide(m);
      const q = w.nearestFree(a.layer, { x: a.x, y: a.y + px(8) }, 3);
      m.layer = a.layer; m.x = q.x; m.y = q.y; m.mode = 'follow'; m.orderPath = []; m.stuckTimer = 0;
      this.hud.toast(`${m.name}跟上来了。`);
    }
  }

  trySwitch(i: number, force = false): boolean {
    const reason = force ? null : this.switchBlockReason(i);
    if (reason) { if (reason !== '已经是他了') this.hud.toast(`🚫 ${reason}`); return false; }
    const prev = this.active, next = this.members[i];
    prev.flashlightOn = false; prev.focus = false;
    prev.mode = prev.hidden || prev.layer !== next.layer ? 'wait' : 'follow';
    prev.autoHidden = false;
    next.mode = 'active';
    next.orderPath = [];
    this.activeIdx = i;
    this.lastSwitchedAway = prev.id;
    this.trail = [{ x: next.x, y: next.y }];
    // 换过去的人本来就站在触发区里（例如进图时散开站到了门口出口格上）：算"已在里面"，不当成刚走进去
    // 以前第 8 段一换成雷恩就从暗房出口被送回照相馆（云端测试 B）
    if (this.world) this.insideTriggers = new Set(this.world.parsed.triggers.filter((t) => this.inRect(next, t)).map((t) => t.id));
    this.switchCooldown = TU.party.switch_cooldown;
    this.follow(next, 0.12);
    this.state.incVar('var_switch_count');
    this.viewKey = '';
    return true;
  }

  private toggleWait(): void {
    const a = this.active;
    let t = this.members.find((m) => m.id === this.lastSwitchedAway && m !== a);
    if (!t) t = [...this.members].reverse().find((m) => m !== a && m.mode === 'follow');
    if (!t) return;
    if (t.mode === 'follow') { t.mode = 'wait'; this.hud.toast(`${t.name}：好，我在这儿等。`); }
    else if (t.layer !== a.layer) this.hud.toast(`🚫 ${t.name}不在这一层`);
    else if (t.hidden) this.hud.toast(`${t.name}还躲着`);
    else if (this.director.recallBlock(t.id)) this.hud.toast(this.director.recallBlock(t.id)!);
    else { t.mode = 'follow'; t.orderPath = []; this.hud.toast(`${t.name}：来了。`); }
  }

  /** 琼待命在现实层、红光点 2 格内 → 守门（systems §2.3） */
  private updateGuard(): void {
    const P = DATA.abilities.passive_gate_listen;
    for (const m of this.members) {
      if (!m.def.passives?.includes('passive_gate_listen') || (m.mode !== 'wait' && m.mode !== 'guard')) continue;
      const near = m.layer === 'layer_real' && [...this.world!.objects.values()].some((o) => o.def.type === 'gate' && this.gateOpen(o) && Math.hypot(o.def.x - m.x, o.def.y - m.y) <= P.gate_radius_tiles * TILE + HALF_TILE);
      m.mode = near ? 'guard' : 'wait';
    }
  }

  private toggleBike(): void {
    const a = this.active;
    if (a.onBike) { this.setBike(false); return; }
    if (a.layer !== 'layer_real' || !this.world!.outdoor) { this.hud.toast('这里不能骑车'); return; }
    if (a.hidden) return;
    this.setBike(true);
  }

  /** 正在巡逻的看守的路线（第三章东门：画在地上） */
  patrolRoutes(): Pt[][] { return this.watchers.filter((w) => w.enabled && w.patrol.length > 1).map((w) => w.patrol); }

  setBike(on: boolean): void {
    for (const m of this.members) if (m === this.active || m.mode === 'follow') { m.onBike = on; m.bikeSpeed = 0; }
    if (!on) this.members.forEach((m) => (m.onBike = false));
  }

  // ═════════════════════════════ 手电（systems §3） ═════════════════════════════
  private updateFlashlight(dt: number): void {
    const a = this.active, F = TU.flashlight;
    if (a.swapping > 0) {
      a.swapping -= dt;
      if (a.swapping <= 0) {
        if (this.state.removeItem('item_battery')) { a.battery = F.battery_max; this.hud.toast('换上新电池'); }
        if (a.layer === 'layer_dark') this.noise.emit(a.x, a.y, 'layer_dark', TU.noise.battery_swap, 'battery_swap');
      }
      return;
    }
    if (!a.def.has_flashlight || a.flashlightLent) { a.flashlightOn = false; return; }
    if (!this.aim) {
      if (this.inp.justDown('flashlight') && a.battery <= 0) this.startBatterySwap();
      // 手电已经亮着：按下立刻聚光（不等 300 ms，GDD §11 #37 的拐角时间按"看见就照"算）；300 ms 内松开仍算轻按 → 关灯。
      // 手电关着：按住满 300 ms 才直接进聚光，轻按 = 开灯。
      else if (this.inp.isDown('flashlight') && a.battery > 0 && (a.flashlightOn || this.inp.heldMs('flashlight') >= F.hold_threshold_ms)) { a.flashlightOn = true; a.focus = true; }
      if (this.inp.justUp('flashlight')) {
        if (this.inp.releasedAfterMs('flashlight') < F.hold_threshold_ms && a.battery > 0) a.flashlightOn = !a.flashlightOn;
        a.focus = false;
      }
      // 在对白/过场期间松开 F 时，justUp 会被吞掉；按"现在没按住"兜底，否则聚光会一直卡住（耗电、重复烧印）
      if (!this.inp.isDown('flashlight')) a.focus = false;
    }
    if (a.flashlightOn && a.focus) this.focusAimAssist();
    if (a.flashlightOn) {
      a.battery -= (a.focus ? F.focus.drain_per_sec : F.normal.drain_per_sec) * dt;
      if (a.battery <= 0) { a.battery = 0; a.flashlightOn = false; a.focus = false; this.hud.toast('手电没电了（按 F 换电池）'); }
      // 低电量闪烁 → 在玩家位置产生引诱脉冲（systems §3.2 / §4.5）
      if (a.battery <= F.low_battery && a.battery > 0) {
        a.lowFlickerTimer -= dt;
        if (a.lowFlickerTimer <= 0) {
          a.lowFlickerTimer = F.low_flicker_interval;
          if (a.layer === 'layer_dark') this.noise.emit(a.x, a.y, 'layer_dark', TU.noise.lure_pulse, `flicker_${a.id}`, true);
        }
      }
    }
  }

  /**
   * 聚光吸附：聚光锥只有 ±12°，键盘朝向只有 8 个方向（相隔 45°），斜着靠近的叠影根本照不到。
   * 聚光时，把光束轻轻吸到朝向 ±25° 内最近的叠影 / 烧印点 / 坏灯上（程序补充的手感规则，记在交接文档里）。
   */
  private focusAimAssist(): void {
    const a = this.active, w = this.world!;
    const R = TU.flashlight.focus.range;
    const cands: Pt[] = [];
    // 叠影 48 px 高，身体中部可能和上面一排墙重叠（贴着墙走时）：瞄第一个不在墙里的点（身体中部 → 脚 → 头）
    const open = (p: Pt) => !w.solid(a.layer, Math.floor(p.x / TILE), Math.floor(p.y / TILE));
    if (a.layer === 'layer_dark') for (const m of this.monsters) {
      const pt = [{ x: m.x, y: m.midY }, { x: m.x, y: m.y - px(4) }, { x: m.x, y: m.topY + px(8) }].find(open);
      if (pt) cands.push(pt);
    }
    for (const o of w.objects.values()) if ((o.def.type === 'burn_spot' || o.def.type === 'lamp_faulty') && w.existsIn(o, a.layer)) cands.push({ x: o.def.x, y: o.def.y });
    let best: number | null = null, bd = Infinity;
    for (const c of cands) {
      const dx = c.x - a.x, dy = c.y - a.handY, d = Math.hypot(dx, dy);
      if (d > R || d < px(4)) continue;
      const ang = Math.atan2(dy, dx);
      let diff = ang - a.dir; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (Math.abs(diff) <= (25 * Math.PI) / 180 && d < bd) { bd = d; best = ang; }
    }
    if (best !== null) a.dir = best;
  }

  startBatterySwap(): void {
    const a = this.active;
    if (!a.def.has_flashlight) return;
    if (this.state.itemCount('item_battery') <= 0) { this.hud.toast('没有备用电池了'); return; }
    a.flashlightOn = false; a.focus = false;
    a.swapping = TU.flashlight.swap_time;
    this.hud.toast('换电池……');
  }

  /** 手电闪烁的"灭"相位（低电量） */
  private flashlightBlinkOff(m: Member): boolean {
    return m.battery <= TU.flashlight.low_battery && m.lowFlickerTimer > TU.flashlight.low_flicker_interval - 0.15;
  }

  /** 某点是否被当前角色的手电照到。ignoreTargetTile：目标格自身是墙（感光苔）时不算遮挡 */
  beamAt(x: number, y: number, layer: LayerId, ignoreTargetTile = false): 'none' | 'normal' | 'focus' {
    const a = this.active;
    if (!a.flashlightOn || a.battery <= 0 || a.layer !== layer || a.hidden || this.flashlightBlinkOff(a)) return 'none';
    const F = a.focus ? TU.flashlight.focus : TU.flashlight.normal;
    const oy = a.handY; // 与画出来的光锥同一个原点
    const dx = x - a.x, dy = y - oy;
    const d = Math.hypot(dx, dy);
    if (d > F.range) return 'none';
    if (d > px(6)) {
      let diff = Math.atan2(dy, dx) - a.dir;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (Math.abs(diff) > (F.half_angle_deg * Math.PI) / 180) return 'none';
    }
    // 遮挡检测的起点：一般是手的高度；贴着北墙站时手的高度落在墙格里，整条光线都会被判成被墙挡住，
    // 这时改从脚下算（俯视角下墙挡的是地面上的光路）
    const sy = this.world!.tileSolid(layer, Math.floor(a.x / TILE), Math.floor(oy / TILE)) ? a.y : oy;
    const sdy = y - sy;
    const n = Math.ceil(Math.hypot(dx, sdy) / 4);
    const ttx = Math.floor(x / TILE), tty = Math.floor(y / TILE);
    for (let i = 1; i < n; i++) {
      const px = a.x + (dx * i) / n, py = sy + (sdy * i) / n;
      const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
      if (ignoreTargetTile && tx === ttx && ty === tty) continue;
      if (this.world!.tileSolid(layer, tx, ty)) return 'none';
    }
    return a.focus ? 'focus' : 'normal';
  }

  /** 聚光照暗面坏灯 1 s → 闪烁 8 s（systems §3.1） */
  private faultyLit = new Map<string, number>();
  private updateLampFaultyFocus(dt: number): void {
    for (const o of this.world!.objects.values()) {
      if (o.def.type !== 'lamp_faulty' || o.flicker > 0) continue;
      const lit = this.beamAt(o.def.x, o.def.y, 'layer_dark') === 'focus' && this.world!.existsIn(o, 'layer_dark');
      const t = lit ? (this.faultyLit.get(o.def.id) ?? 0) + dt : 0;
      this.faultyLit.set(o.def.id, t);
      if (t >= TU.flashlight.focus.faulty_lamp_time) { o.flicker = TU.flashlight.focus.faulty_lamp_flicker; o.flickerPulse = 0; this.faultyLit.set(o.def.id, 0); this.hud.toast('坏灯闪起来了'); }
    }
  }

  // ═════════════════════════════ 叠影 ═════════════════════════════
  private safeCache: { t: number; zones: ReturnType<WorldMap['safeZones']> } = { t: -1, zones: [] };
  private darkZones() {
    if (this.safeCache.t !== this.now) this.safeCache = { t: this.now, zones: this.world!.safeZones('layer_dark') };
    return this.safeCache.zones;
  }

  brainEnv(): BrainEnv {
    const w = this.world!;
    const zones = this.darkZones();
    const safeTile = (tx: number, ty: number) => w.isSafe('layer_dark', tx * TILE + HALF_TILE, ty * TILE + HALF_TILE, zones);
    const pass = (tx: number, ty: number) => !w.solid('layer_dark', tx, ty) && !safeTile(tx, ty);
    const T = (p: Pt) => ({ x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) });
    return {
      findPath: (from, to) => {
        // 起点已经在光里（脚下突然亮灯）：只按墙寻路，好让它走出去
        const startLit = w.isSafe('layer_dark', from.x, from.y, zones);
        const fn = startLit ? (tx: number, ty: number) => !w.solid('layer_dark', tx, ty) : pass;
        // 声源在墙/柜子上：走到旁边最近的可通行格
        const goal = nearestPassable(w.w, w.h, fn, T(to), 2) ?? T(to);
        const p = findPath(w.w, w.h, fn, T(from), goal);
        return p ? p.map((q) => ({ x: q.x * TILE + HALF_TILE, y: q.y * TILE + HALF_TILE })) : null;
      },
      isSafe: (x, y) => w.isSafe('layer_dark', x, y, zones),
      nearestOutsideSafe: (p) => {
        const s = T(p);
        let best: Pt | null = null, bd = Infinity;
        for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) {
          const x = s.x + dx, y = s.y + dy;
          if (!w.inBounds(x, y) || !pass(x, y)) continue;
          const d = Math.hypot(dx, dy);
          if (d < bd) { bd = d; best = { x: x * TILE + HALF_TILE, y: y * TILE + HALF_TILE }; }
        }
        return best;
      },
      randomNear: (p, r) => {
        for (let i = 0; i < 10; i++) {
          const a = this.rng() * Math.PI * 2, d = this.rng() * r;
          const q = T({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d });
          if (w.inBounds(q.x, q.y) && pass(q.x, q.y)) return { x: q.x * TILE + HALF_TILE, y: q.y * TILE + HALF_TILE };
        }
        return null;
      },
      rng: this.rng,
    };
  }

  private updateMonsters(dt: number, env: BrainEnv, speedMul: number): void {
    const w = this.world!;
    const zones = this.darkZones();
    const justLit = [...w.objects.values()].filter((o) => o.justLit);
    for (const mo of this.monsters) {
      const prey = monsterTarget(this.active, this.members, mo);
      // 叠影有 48 px 高：光锥照到脚、身体中部或头部任何一处都算照到
      const hits = [mo.y - px(4), mo.midY, mo.topY + px(8)].map((yy) => this.beamAt(mo.x, yy, 'layer_dark'));
      const beam = hits.includes('focus') ? 'focus' : hits.includes('normal') ? 'normal' : 'none';
      const onFeet = justLit.some((o) => Math.hypot(o.def.x - mo.x, o.def.y - mo.y) <= Number(o.def.props.radius ?? px(48)));
      mo.brain.update(dt, { beam, lamp_on_feet: onFeet, player: { x: prey.x, y: prey.y }, speed_mul: speedMul * this.ch3live.pool.slowMul('layer_dark', mo.x, mo.y) * (beam === 'normal' ? mo.brain.def.light.normal_beam_speed_mul : 1) }, env);
      if (mo.state === 'CHASE' && this.aim && this.active.layer === 'layer_dark') { this.aim = null; this.hud.toast('被发现了！取消瞄准'); }
      // 呼吸：任意队员距叠影 ≤ 24 px，每 1 s 自动被听到
      mo.breathTimer -= dt;
      if (mo.harmless) continue;
      for (const m of this.members) {
        if (m.layer !== 'layer_dark' || m.hidden) continue;
        const d = Math.hypot(m.x - mo.x, m.y - mo.y);
        if (d <= TU.noise.breath_range && mo.breathTimer <= 0) { mo.brain.hear({ x: m.x, y: m.y }, false, env); mo.breathTimer = 1; }
        // GDD §11 #41：剧本强制追逐里，跟随中的队友不判抓（位置由 AI 决定，玩家控制不了），只判当前角色
        if (mo.state === 'SCRIPTED_CHASE' && m !== this.active && m.mode === 'follow') continue;
        if (d <= mo.brain.def.catch_radius && mo.state !== 'STUNNED' && !w.isSafe('layer_dark', m.x, m.y, zones) && !this.godMode) { this.caught(m); return; }
      }
    }
  }

  private assistMul(): { speed: number; ring: number } {
    const C = TU.catch;
    const n = this.checkpoint ? this.state.d.assist[this.checkpoint.id] ?? 0 : 0;
    if (this.easyStealth || n >= C.assist_after) return { speed: C.assist_speed_mul, ring: C.assist_ring_speed_mul };
    return { speed: 1, ring: 1 };
  }

  // ═════════════════════════════ 被抓 / 检查点 / 存档（systems §4.7 §10） ═════════════════════════════
  private caught(m: Member): void {
    if (this.catching) return;
    this.interruptEmp('caught'); this.empAim = null; this.rest = null;
    this.catching = true;
    this.cameras.main.shake(200, 0.004);
    this.hud.whiteout(true);
    this.time.delayedCall(TU.catch.whiteout_time * 1000, () => {
      // 被抓的同一刻正好在播过场对白：回滚会把对白关掉，过场就永远等不到它播完，整个游戏锁住。先作废那段过场，进度按 flag 接着走
      if (this.director.isBusy && this.modals.open) this.director.reset();
      this.restoreCheckpoint(this.active.id);
      this.hud.whiteout(false);
      this.catching = false;
      void m;
    });
  }

  /** 现实层看守按当前地图对象重建（进图；第 7 段在后屋里开始时费恩随行被放回来，12-18 P-23） */
  rebuildWatchers(): void {
    if (!this.world) return;
    this.watchers = [...this.world.objects.values()].filter((o) => o.def.type === 'searchlight' || (o.def.type === 'npc' && o.def.props.watcher)).map((o) => new Watcher(o));
  }

  /**
   * 响声惊动看守。radius 缺省 = 打响铁桶：站岗的看守全都来看（systems §4.8），巡逻的只来一个——路线离响声最近的那个（第三章东门：两只铁桶各管一条路）。
   * 给了 radius（撬门声）就只惊动这么近的。
   */
  private alertWatchers(p: Pt, radius?: number): void {
    const on = this.watchers.filter((wt) => wt.enabled && !wt.light);
    const patrols = on.filter((wt) => wt.patrol.length > 1);
    const near = patrols.reduce<Watcher | null>((b, wt) => (!b || wt.routeDist(p) < b.routeDist(p) ? wt : b), null);
    for (const wt of on) {
      if (radius !== undefined ? Math.hypot(wt.pos.x - p.x, wt.pos.y - p.y) > radius : patrols.includes(wt) && wt !== near) continue;
      wt.hear(p, this.world!);
      this.director.onWatcherHear(wt);
    }
  }

  setCheckpoint(id: string): void {
    // E7：回到后屋存档时（第 4 段以后），琼说一句"吃完薯条满血"（event_save_chips）
    const chips = DATA.barks.event_save_chips;
    if (chips && this.world?.id === 'map_backroom' && this.state.hasFlag('flag_school_dark_done') && !this.state.getVar(barkVar('event_save_chips')) && (!chips.char || chips.char === this.active.id)) {
      this.state.setVar(barkVar('event_save_chips'), 1);
      this.explore(CONTENT_EXPLORE.event_save_chips);
      this.showBark(chips.text, this.active.id, undefined, chips.follow, chips.follow_delay_ms);
    }
    const snap = this.buildSave(id);
    this.checkpoint = { id, snap };
    try { writeSave('auto', snap); } catch (e) { console.warn('[save] 自动存档失败', e); }
    this.hud.film();
    this.debug.dirty();
  }

  /** 回滚到检查点；线索、推论、关键道具、flag 保留（systems §4.7） */
  restoreCheckpoint(caughtId: string | null, subtitle: string | null = '……画面过曝了。你们回到了刚才的地方。'): void {
    if (!this.checkpoint) return;
    const cur = this.state.serialize();
    const snap = this.checkpoint.snap;
    const playTime = this.playTime;
    const logKeep = this.dlog.toSave(), visitedKeep = [...this.visitedMaps];
    this.applySave(checkpointRestoreSnap(snap, cur.flags, cur.vars));
    this.checkpoint = { id: this.checkpoint.id, snap };
    this.dlog.load(logKeep); visitedKeep.forEach((m) => this.visitedMaps.add(m));
    this.playTime = playTime; // 游戏时间不回滚（尾声显示的"游戏时间"要算上被抓后重来的时间）
    const d = this.state.d;
    d.clues = cur.clues;
    d.deductions = cur.deductions;
    d.flags = { ...d.flags, ...cur.flags };
    d.objectives = cur.objectives;
    const rolled = rollbackVars(d.vars);
    d.vars = { ...cur.vars, ...rolled };
    d.film = cur.film;
    this.markedTargets = markedFromVars(d.vars); // 回滚后保留检查点之后做的标记（和线索一样不回滚）
    for (const [id, n] of Object.entries(cur.inventory.items)) if (DATA.items[id]?.category !== 'consumable') d.inventory.items[id] = n;
    if (caughtId) {
      this.active.battery = Math.max(this.active.battery, TU.catch.battery_floor);
      this.state.setFlag(`flag_faded_${caughtId}`);
      this.state.incVar('var_catch_count');
      d.assist[this.checkpoint.id] = (d.assist[this.checkpoint.id] ?? 0) + 1;
      this.checkpoint.snap.assist = { ...d.assist };
      if (d.assist[this.checkpoint.id] === TU.catch.assist_after) this.hud.toast('（辅助已开启：叠影变慢了）');
    }
    if (subtitle) this.hud.subtitle(subtitle, 3);
    this.director.onCheckpointRestored(caughtId);
  }

  /** manual：手动存档，第三章把看守的位置也记下来（检查点不记，回来时看守从起点走） */
  buildSave(checkpoint: string | null, manual = false): SaveData {
    return {
      save_version: SAVE_VERSION,
      saved_at: new Date().toISOString(),
      play_time_sec: Math.round(this.playTime),
      chapter: 1,
      checkpoint,
      map: this.world?.id ?? 'map_test_town',
      room: null,
      active_char: this.active.id,
      party: this.members.map((m) => m.toSave()),
      ...stateToSave(this.state.d),
      settings: { auto_assist: true, easy_stealth: this.easyStealth, rumble: true },
      monsters: Object.fromEntries(this.monsters.map((m) => [m.id, m.brain.snapshot()])),
      ...(manual && this.director.inCh3 && this.watchers.length ? { watchers: Object.fromEntries(this.watchers.map((wt) => [wt.o.def.id, wt.toSave()])) } : {}),
      dialogue_log: this.dlog.toSave(),
      visited_maps: [...this.visitedMaps],
    };
  }

  /** 读档入口（标题"继续" / 读档、暂停读档）：第一章通关存档直接进第二章开头（A-14），其余照常读 */
  loadSlot(s: SaveData): void {
    const ch3 = isCh2FinishedSave(s.flags, s.vars);
    if (!ch3 && !isCh1FinishedSave(s.flags)) {
      // 牵手练习中途读档：那段过场还没结束，不作废的话导演一直算忙，出口走不了
      if (this.director.isBusy) this.director.reset();
      this.applySave(s);
      return;
    }
    if (ch3) continueCh3FromSave(this, s); else continueCh2FromSave(this, s);
    this.writeAutoSave();
  }

  /** 第二章序章演完：接第 1 段开头 */
  startCh2Seg1(): void { endCh2Prologue(this); }

  /** 第二章演完：接第三章 */
  startCh3(): void { this.director.reset(); enterCh3(this); this.writeAutoSave(); }

  /** 进图后（下一帧）写一次自动存档：新游戏、选择章节、第一章通关进第二章 */
  writeAutoSave(): void {
    this.time.delayedCall(0, () => { try { writeSave('auto', this.buildSave(this.checkpoint?.id ?? null)); } catch (e) { console.warn('[save] 自动存档失败', e); } });
  }

  applySave(s: SaveData): void {
    this.modals.closeAll();
    this.state.load(saveToState(s));
    this.activeIdx = Math.max(0, this.members.findIndex((m) => m.id === s.active_char));
    this.easyStealth = !!s.settings?.easy_stealth;
    this.playTime = s.play_time_sec ?? 0;
    this.markedTargets = markedFromVars(this.state.d.vars); this.marks = [];
    this.dlog.load(s.dialogue_log ?? []);
    this.visitedMaps = new Set(s.visited_maps ?? []);
    this.loadActive = savedActive(s.party, s.active_char);
    this.loadMap(s.map, null, s.party[0]?.layer ?? 'layer_real', s.party, s.monsters);
    this.loadActive = undefined;
    this.checkpoint = { id: s.checkpoint ?? `cp_${s.map}`, snap: s };
    this.regroupAtCheckpoint(this.checkpoint.id);
    this.settleWatchers(s.watchers);
  }

  /** 回来后看守先不看你：剩几秒、从哪儿算起（离开几格就结束）、有没有提示过 */
  private watchGrace: { t: number; x: number; y: number; told: boolean } | null = null;
  /** 读手动存档：看守停在存档时的样子，你一动就继续；最多停几秒 */
  private watchHold: { t: number; x: number; y: number; told: boolean } | null = null;
  /**
   * 第三章读档 / 回检查点以后的看守（12-24 复查问题 A）。
   * 手动存档里有看守的位置：摆回去、停住，等玩家动；被盯了多久也照旧，反复读档占不到便宜。
   * 检查点、自动存档、旧存档没有：看守从起点走，给几秒安全时间，走出几格就结束（只够站稳，不够从看守眼前跑过去）。
   */
  private settleWatchers(saved: SaveData['watchers']): void {
    this.watchGrace = this.watchHold = null;
    if (!this.director.inCh3 || !this.watchers.length) return;
    const X = ch3Tuning().watcher_extra, at = { x: this.active.x, y: this.active.y, told: false };
    if (!saved) { this.watchGrace = { t: X.return_grace_s, ...at }; return; }
    for (const wt of this.watchers) { const v = saved[wt.o.def.id]; if (v) wt.restore(v); }
    this.watchHold = { t: X.load_hold_s, ...at };
  }

  /**
   * 被抓回 / 读检查点后的站位（R-4，2026-12-14）：只管暗面。快照是队长走进检查点那一刻存的，跟随者拖在身后 3–4 格，
   * 第 5 段桥头正好落在 2 号叠影的巡逻线上，站着不动也被抓。
   * ①队长离巡逻线不到 2 格（如河湾桥进图出生点 (8,6) 离 x9 巡逻线只 1 格）：挪到这个检查点区域里离巡逻线最远的格；
   * ②同层跟随者收拢到队长身边离巡逻线远的空格。
   */
  regroupAtCheckpoint(cpId: string): void {
    const w = this.world, a = this.active;
    if (!w || !a || a.layer !== 'layer_dark' || a.hidden) return;
    const L = a.layer;
    const mons = this.monsters.filter((m) => !m.harmless);
    const patrols = mons.map((m) => m.brain.patrol).filter((p) => p.length > 0);
    const points = mons.filter((m) => !m.brain.patrol.length).map((m) => ({ x: m.x, y: m.y }));
    const free = (tx: number, ty: number) => w.inBounds(tx, ty) && !w.solid(L, tx, ty) && !onExitTile(w.parsed.triggers, { x: tx * TILE + HALF_TILE, y: ty * TILE + HALF_TILE });
    const rect = w.parsed.triggers.find((t) => t.type === 'checkpoint' && (t.id === cpId || t.props.cp_id === cpId) && (!t.props.layer || t.props.layer === 'both' || t.props.layer === 'dark')) ?? null;
    const q = safeRespawnPoint({ x: a.x, y: a.y }, rect, free, patrols, points);
    if (q) { a.x = q.x; a.y = q.y; this.trail = [{ x: a.x, y: a.y }]; }
    const fol = this.members.filter((m) => m !== a && !m.map && m.layer === L && m.mode === 'follow' && !m.hidden);
    // 第三章池厅：队长在安全区里，队友也收在安全区里，不要摆到圈外面（地方不够就照旧）
    const zones = w.safeZones(L);
    const inSafe = w.id === POOL_MAP && w.isSafe(L, a.x, a.y, zones) ? (tx: number, ty: number) => free(tx, ty) && w.isSafe(L, tx * TILE + HALF_TILE, ty * TILE + HALF_TILE, zones) : free;
    const spots = gatherSpots({ x: a.x, y: a.y }, fol.length, inSafe, patrols, points);
    fol.forEach((m, i) => { m.x = spots[i].x; m.y = spots[i].y; m.orderPath = []; m.stuckTimer = 0; });
    this.insideTriggers = new Set(w.parsed.triggers.filter((t) => this.inRect(a, t)).map((t) => t.id));
  }

  /** 有看守正看着当前角色（或刚看见、还没忘） */
  private get beingWatched(): boolean {
    const a = this.active;
    return this.director.inCh3 && !a.hidden && a.layer === 'layer_real' && this.watchers.some((wt) => wt.enabled && (!wt.light || wt.lit) && (wt.spot > 0 || wt.sees(this.world!, a)));
  }

  canManualSave(): string | null {
    if (this.beingWatched) return CH3_TEXT.save_seen;
    // 第二章序章整段都在暗面，但没有叠影：可以随时手动存
    if (this.director.ch2.pro.on) return null;
    if (this.active.layer === 'layer_dark' || this.members.some((m) => m.layer === 'layer_dark')) return '在底片那边停不下来';
    if (this.monsters.some((m) => m.state === 'SCRIPTED_CHASE')) return '正在被追';
    return null;
  }

  // ═════════════════════════════ 触发区 ═════════════════════════════
  private inRect(m: Member, t: { left: number; top: number; w: number; h: number }): boolean {
    return m.x >= t.left && m.x < t.left + t.w && m.y >= t.top && m.y < t.top + t.h;
  }

  /** 触发区按层过滤（关卡 README §4-1）：带 layer: real/dark 的只对当前角色所在层生效 */
  private triggerActive(t: { props: Record<string, unknown> }): boolean {
    const l = t.props.layer;
    return !l || l === 'both' || (l === 'real' ? 'layer_real' : 'layer_dark') === this.active.layer;
  }

  updateTriggers(): void {
    const w = this.world!;
    // 过场在跑、或者还有排队的过场（once 标记写了、效果没生效）：先不处理，免得在这一帧存出缺目标的检查点（云端测试 A-6）
    if (this.cutscene > 0 || this.director.hasPending) return;
    for (const t of w.parsed.triggers) {
      // 第二章：blocker / env / call_zone 不是进入触发；普通触发区按 requires_flag / skip_if_flag 存在（不满足时静默）
      if (t.type === 'blocker' || t.type === 'env' || t.type === 'call_zone' || t.type === 'safe_zone' || t.type === 'slow_zone') continue;
      if (t.type !== 'exit' && t.type !== 'checkpoint' && !w.triggerPresent(t)) { this.insideTriggers.delete(t.id); continue; }
      if (t.type === 'soft_clock' || (t.type === 'checkpoint' && !checkpointLive(t.props, (f) => this.state.hasFlag(f)))) { this.insideTriggers.delete(t.id); continue; }
      if (ch3Silent(t.props, (f) => this.state.hasFlag(f))) { this.insideTriggers.delete(t.id); continue; }
      const inside = this.inRect(this.active, t) && this.triggerActive(t);
      const was = this.insideTriggers.has(t.id);
      if (inside && !was) {
        this.insideTriggers.add(t.id);
        if (t.props.requires_flag && !this.state.hasFlag(String(t.props.requires_flag))) {
          const why = this.director.lockedExitText(t.id);
          this.hud.toast(why ?? '现在还不能去那里');
          continue;
        }
        if (t.type === 'checkpoint') {
          // 剧情强制追逐中不换检查点：被抓要回追逐开始处（systems §4.7）
          const chasing = this.director.inForcedChase() || this.monsters.some((m) => m.state === 'SCRIPTED_CHASE');
          if (this.checkpoint?.id !== t.id && !chasing) { this.director.beforeCheckpoint(t.id); this.setCheckpoint(t.id); }
          this.director.onTrigger(t.id, t.type);
        }
        else if (t.type === 'exit') {
          // 放大机还在过曝：等底片烧完再走（12-16 R-10：以前走出去过曝就没了，要再放一次干扰）
          if (enlargerBurning(this.enlargerRun.values())) { this.hud.toast(ENLARGER_WAIT_TOAST); continue; }
          if (this.director.beforeExit(t.id)) { void this.transitionTo(String(t.props.to_map), String(t.props.to_spawn), this.active.layer); return; }
        } else {
          if (t.props.on_enter) this.state.applyEffects(t.props.on_enter as Effect[]);
          this.director.onTrigger(t.id, t.type);
        }
      } else if (!inside && was) this.insideTriggers.delete(t.id);
    }
  }

  // ═════════════════════════════ 交互 ═════════════════════════════
  private findCandidate(): { o: WObj; verb: string } | null {
    const a = this.active, w = this.world!;
    if (a.hidden) {
      const o = a.hide_spot_id ? w.obj(a.hide_spot_id) : undefined;
      return o ? { o, verb: '出来' } : null;
    }
    let best: { o: WObj; verb: string } | null = null, bd = Infinity;
    const fx = a.x + Math.cos(a.dir) * px(12), fy = a.y + Math.sin(a.dir) * px(12);
    for (const o of w.objects.values()) {
      if (!w.existsIn(o, a.layer) || !w.isRevealed(o)) continue;
      const t = o.def.type;
      const verb = this.verbFor(o);
      if (!verb) continue;
      // 会走动的对象（奥蒂斯让开、看守巡逻、费恩随行）按当前位置 pos 算（云端测试 2026-12-12 P-2：以前按地图原位，
      // 奥蒂斯让开后站在他身边没有"对话"，站到他原来的门口空地反而有）
      const d = interactDist(o, a.x, a.y, fx, fy);
      const reach = t === 'gate' ? TU.gate.radius : px(14);
      if (d > reach) continue;
      if (a.onBike && t !== 'npc') continue; // 骑车时只能对话
      if (d < bd) { bd = d; best = { o, verb }; }
    }
    return best;
  }

  // ── 调查点分级与互动提示（GDD #64，interactions_design §2） ──
  /** 这个调查点现在要不要画"!" */
  inspectBang(o: WObj): boolean {
    if (this.cutscene > 0 && !this.hud.visible) return false; // 过场收了 HUD，"!"也收
    const p = o.def.props;
    if (String(o.s.state ?? '').startsWith('ring')) return this.hintMode !== 'minimal'; // D8 来电：唯一一次电话亭上有"!"
    const t = this.guideTarget();
    const isTarget = !!t && t.object === o.def.id;
    return showBang(this.hintMode, tierOf(p, this.state.d.objectives.active), {
      // 看过 = 调查过，或（标记类目标步骤）被西奥标记过
      done: !!o.s.done || Number(this.state.getVar(inspectCountVar(o.def.id)) ?? 0) >= 1 || this.objDone(`ev_marked_${o.def.id}`) || seenOtherwise(o.def.id, (k) => this.state.getVar(k)),
      isTarget,
      untilMet: !!p.bang_until && this.state.hasFlag(String(p.bang_until)),
      whenActive: !p.bang_when || this.state.d.objectives.active.includes(String(p.bang_when)),
    });
  }

  /** 每帧：调查点"!"跟着状态变化刷新；第一次看见 K 级"!"给一次提示；O/G 光点范围（触屏脉动）；自言自语 */
  private updateInspectHints(dt: number): void {
    const w = this.world!, a = this.active, v = this.viewLayer;
    const cam = this.cameras.main.worldView;
    let bangOnScreen = false;
    const near = new Set<string>();
    for (const o of w.objects.values()) {
      if (o.def.type !== 'inspect') continue;
      const want = w.existsIn(o, v) && w.isRevealed(o) && this.inspectBang(o);
      if (o.sprite && w.bangShown(o, v) !== want) w.refreshSprite(o, v);
      if (want && tierOf(o.def.props, this.state.d.objectives.active) === 'key' && cam.contains(o.def.x, o.def.y)) bangOnScreen = true;
      const d = Math.hypot(o.def.x - a.x, o.def.y - a.y);
      if (showGlow(this.hintMode, tierOf(o.def.props, this.state.d.objectives.active)) && w.existsIn(o, a.layer) && w.isRevealed(o) && d < GLOW_RADIUS) near.add(o.def.id);
      // 自言自语：第一次走到 2 格内说一句（每个角色 20 s 冷却），存 vars.bark_<id>
      const bk = DATA.barks[o.def.id];
      if (bk && d < BARK_RADIUS && w.existsIn(o, a.layer) && !this.state.getVar(barkVar(o.def.id)) && (!bk.char || bk.char === a.id) && !(this.barkCd.get(a.id)! > 0) && this.cutscene <= 0) {
        this.state.setVar(barkVar(o.def.id), 1);
        this.barkCd.set(a.id, BARK_COOLDOWN);
        if (CONTENT_EXPLORE[o.def.id]) this.explore(CONTENT_EXPLORE[o.def.id]);
        this.showBark(bk.text, a.id, undefined, bk.follow, bk.follow_delay_ms);
      }
    }
    for (const id of near) if (!this.glowNear.has(id)) this.touch.pulse('interact');
    this.glowNear = near;
    if (bangOnScreen && !this.state.getVar('tip_bang_seen') && this.cutscene <= 0) {
      this.state.setVar('tip_bang_seen', 1);
      this.hud.toast('带"!"的是接下来要做的事，其他地方可以随便看看。');
    }
    for (const [k, t] of this.barkCd) this.barkCd.set(k, t - dt);
    if (this.barkBubble) {
      const b = this.barkBubble, m = this.members.find((x) => x.id === b.who) ?? a;
      b.t -= dt;
      const pos = b.at ? b.at() : { x: m.x, y: m.y - m.height - px(4) };
      b.text.setPosition(pos.x, pos.y).setAlpha(Math.min(1, b.t / 0.4));
      if (b.t <= 0) { b.text.destroy(); this.barkBubble = null; }
    }
  }

  /** 头顶气泡（不暂停、不进对话记录） */
  private showBark(text: string, who: string, at?: () => { x: number; y: number }, follow?: string, followMs = 2000): void {
    if (follow) window.setTimeout(() => { if (!this.modals.open) this.showBark(follow, who, at); }, followMs);
    this.barkBubble?.text.destroy();
    const t = this.add.text(0, 0, text, { fontFamily: 'sans-serif', fontSize: '6px', color: '#2a241b', backgroundColor: '#efe6d0', padding: { x: 2, y: 1 }, resolution: ZOOM })
      .setOrigin(0.5, 1).setDepth(20010);
    this.barkBubble = { text: t, t: 2.8, who, at };
  }

  private verbFor(o: WObj): string | null {
    const t = o.def.type, s = o.s;
    if (this.world?.id === POOL_MAP) { const v = this.director.ch3.b3.verb(o); if (v && !(t === 'door_pry' && this.active.id === 'char_marlene')) return v; }
    switch (t) {
      case 'npc': return '对话';
      case 'inspect': {
        const act = inspectAction(o.def.props);
        if (act === 'hold' && s.state !== 'wiped') return '擦一擦（按住）';
        if (act === 'flip') return '翻翻看';
        return inspectVerb(tierOf(o.def.props, this.state.d.objectives.active)) || '查看';
      }
      case 'pickup': return s.taken ? null : '拾取';
      case 'pebble_pile': return '捡石子';
      case 'door': return s.open ? '关门' : '开门';
      case 'switch': return s.state === 'broken' ? (this.active.def.can_repair ? '修理（按住）' : '查看') : '拉开关';
      case 'hide_spot': return '躲藏';
      case 'gate': return isRedLamp(o.def) ? (this.gateOpen(o) && !this.director.lampLocked(o) ? '穿过' : '查看') : s.state === 'open' ? '穿过' : s.state === 'broken' ? (this.active.def.can_repair ? '修理（按住）' : '查看') : '查看';
      case 'lamp': return s.state === 'broken' ? (this.active.def.can_repair ? '修理（按住）' : '查看') : o.def.props.requires_item || o.def.props.pull_cord ? '拉灯绳' : null;
      case 'door_locked': return s.open ? null : '查看';
      case 'device': if (o.def.props.device_type === 'enlarger') return '查看';
        if (o.def.props.device_type === 'card_reader') return this.director.ch3.b2.readerOpen(o) ? null : '刷卡';
        if (o.def.props.device_type === 'reel_deck' || o.def.props.device_type === 'red_phone') return '查看';
        if (o.def.props.device_type === 'lock4') return s.state === 'open' ? null : '开锁';
        // 第二章：要装零件的设备（汽水招牌变压器）
        if (o.def.props.repair_requires_item && s.state !== (o.def.props.repaired_state ?? 'fitted')) return this.active.def.can_repair && this.state.itemCount(String(o.def.props.repair_requires_item)) > 0 ? '换上（按住）' : '查看';
        return s.state === 'broken' ? (this.active.def.can_repair ? '修理（按住）' : '查看') : o.def.props.device_type === 'radio' ? '调台' : o.def.props.device_type === 'sticker_machine' ? '投币' : null;
      case 'burn_spot': return '查看';
      case 'door_pry': return s.open ? null : this.active.id === 'char_marlene' ? (o.def.props.variant === 'wheel' ? '转阀轮（按住）' : '撬开（按住）') : '查看';
      case 'door_electronic': return s.open ? null : '查看';
      case 'rest': case 'rest_spot': return this.active.id === 'char_wren' && this.active.strain > 0 ? '休息（按住）' : null;
      default: return null;
    }
  }

  private updateInteract(dt: number): void {
    const a = this.active;
    this.candidate = this.findCandidate();
    this.updateInspectHints(dt);
    this.updateHideEgg(dt);
    this.updateIncoming(dt);
    this.flushAfterArcade();
    if (this.hold) {
      const o = this.world!.obj(this.hold.id);
      if (!this.inp.isDown('interact') || !o) { if (this.hold.kind === 'inspect') this.holdKeep.set(this.hold.id, this.hold.t); this.hold = null; }
      else if (this.hold.kind === 'pry' || this.hold.kind === 'enlarger') {
        this.hold.t += dt;
        if (this.hold.t >= this.hold.need) {
          const kind = this.hold.kind;
          this.hold = null;
          if (kind === 'pry') this.finishPry(o);
          else { this.world!.setObj(o.def.id, { state: 'lamp_weak' }, this.viewLayer); this.state.setFlag('flag_ch2_enlarger_fixed'); this.hud.toast(`${a.name}修好了灯座`); }
        }
      } else if (this.hold.kind === 'inspect') {
        // D5 长按擦拭 / 翻找：按满 1 s → 物件换 wiped 状态（有 st_<id>_wiped 图就显示），再走正常调查
        this.hold.t += dt;
        if (this.hold.t >= this.hold.need) {
          this.holdKeep.delete(o.def.id);
          this.hold = null;
          this.world!.setObj(o.def.id, { state: 'wiped' }, this.viewLayer);
          this.interact(o);
        }
      } else {
        this.hold.t += dt;
        this.hold.noiseT -= dt;
        if (a.layer === 'layer_dark' && this.hold.noiseT <= 0) { this.noise.emit(a.x, a.y, 'layer_dark', DATA.abilities.ability_tune.repair.noise_per_sec_in_dark, 'repair'); this.hold.noiseT = 1; }
        if (this.hold.t >= this.hold.need) {
          const st = String(o.def.props.repaired_state ?? (o.def.type === 'gate' ? 'open' : o.def.type === 'switch' ? 'off' : 'on'));
          // 开关修好后不算"坏"了，开 / 关看 on（repaired_state: on 就直接合闸）
          this.world!.setObj(o.def.id, o.def.type === 'switch' ? { state: 'ok', on: st === 'on' } : { state: st }, this.viewLayer);
          this.hud.toast(`${a.name}修好了${o.def.type === 'gate' ? '红光点' : o.def.type === 'device' ? '它' : o.def.type === 'switch' ? '电闸' : '灯'}`);
          // 装零件：用掉道具、设完成 flag（fitted_flag）
          if (o.def.props.repair_requires_item) { this.state.removeItem(String(o.def.props.repair_requires_item), 1); if (o.def.props.fitted_flag) this.state.setFlag(String(o.def.props.fitted_flag)); }
          this.hold = null;
          this.director.onRepaired(o);
        }
      }
      return;
    }
    if (this.rest && !this.rest.on) {
      if (!this.inp.isDown('interact')) this.rest = null;
      else if ((this.rest.t += dt) >= (this.strainT.rest_start_hold ?? 0.5)) { this.rest.on = true; this.hud.toast('雷恩坐下来休息……（方向键 / Esc 结束）'); }
      return;
    }
    this.updateKnock();
    if (!this.inp.justDown('interact')) return;
    // D7 敲暗号：后屋后门附近的 E 先记下来，0.45 s 内没有第二下才当普通的按（updateKnock）
    if (this.knockDoorNear()) { this.knockTimes.push(this.now); return; }
    if (!this.candidate) {
      if (a.onBike) this.setBike(false);
      // 暗面安全区休息（§1.4）：没有可交互对象时按住 E
      else { const mul = this.restHere(); if (mul > 0) this.rest = { t: 0, on: false, mul }; }
      return;
    }
    const co = this.candidate.o;
    // D5：action: hold 的调查点按住 1 s（进度松手保留）
    if (co.def.type === 'inspect' && inspectAction(co.def.props) === 'hold' && co.s.state !== 'wiped') {
      this.hold = { id: co.def.id, t: this.holdKeep.get(co.def.id) ?? 0, need: HOLD_INSPECT_S, noiseT: 1, kind: 'inspect' };
      return;
    }
    this.interact(co);
  }

  // ── D7 后门敲暗号（GDD #64、E13） ──
  private knockDoorNear(): WObj | null {
    const o = this.world?.obj('door_backroom_back');
    const a = this.active;
    const other = !!this.candidate && this.candidate.o !== o;
    return o && canKnock(!!o.s.open, a.onBike, Math.hypot(o.def.x - a.x, o.def.y - a.y), px(22), other) ? o : null;
  }
  private updateKnock(): void {
    const ts = this.knockTimes;
    if (!ts.length) return;
    const wait = ts.length === 1 ? KNOCK_DECIDE : ts.length === 2 ? 1.5 : KNOCK_END;
    if (this.now - ts[ts.length - 1] < wait && ts.length < 4) return;
    if (ts.length === 4 && this.now - ts[3] < 0.05) return;
    const pat = classifyKnock(ts.map((t) => t - ts[0]));
    this.knockTimes = [];
    if (pat === 'three') this.onKnock3();
    else if (pat === 'two_two') this.onKnock22();
    else if (this.candidate) this.interact(this.candidate.o); // 单按（或节奏不对）：照常开门 / 查看
  }
  private onKnock3(): void {
    this.state.incVar('egg_knock');
    this.startDialogue(this.state.hasFlag('flag_ch1_complete') ? 'dlg_extra_knock_late' : 'dlg_extra_knock_early');
  }
  private onKnock22(): void {
    if (this.state.getVar('egg_knock22')) { this.hud.toast('门后没有动静。'); return; }
    this.state.setVar('egg_knock22', 1);
    this.startDialogue('dlg_extra_knock_secret'); // 对白节点里 give: item_arcade_token
  }

  // ── D1 街机《火箭回收》（GDD #64、E1–E4） ──
  openArcade(): void {
    // 第一次开机先播开机对白（含 555-0117 线索）
    if (!this.state.getVar('arcade_booted')) {
      this.state.setVar('arcade_booted', 1);
      void this.playDialogue('dlg_extra_arcade_boot').then(() => this.time.delayedCall(0, () => this.openArcade()));
      return;
    }
    // 古斯偶尔在门口说一句（event_arcade_gus，气泡属于古斯）
    const gb = DATA.barks.event_arcade_gus, gus = this.world?.obj('npc_gus_albright');
    if (gb && gus && Math.random() < 0.35) { const g = gus; this.showBark(gb.text, 'npc_gus_albright', () => ({ x: g.sprite?.x ?? g.def.x, y: (g.sprite?.y ?? g.def.y) - px(30) }), gb.follow, gb.follow_delay_ms); }
    const sfx: Record<string, string> = { catch: 'ui_move', hit: 'd20_fail', over: 'ui_cancel', start: 'ui_confirm', good: 'd20_success' };
    this.modals.push(new ArcadeModal(this.modals, {
      get: (k) => this.state.getVar(k),
      set: (k, v) => this.state.setVar(k, v),
      sfx: (id) => { const c = sfx[id]; if (c) this.audio?.play(c, { bus: 'ui' }); },
      after: (d) => this.afterArcade.push(d),
      metaEggs: () => readMetaEggs(),
      explore: (k) => this.explore(k),
    }));
  }

  // ── D2 电话亭拨号、D8 来电（GDD #64、E11） ──
  openDial(): void { this.modals.push(new DialModal(this.modals, (d) => this.time.delayedCall(0, () => this.placeCall(d)))); }
  placeCall(digits: string): void {
    const calls = Number(this.state.getVar(`dial_${digits}`) ?? 0), fb = Number(this.state.getVar('dial_fb') ?? 0);
    const r = resolveCall(DATA.phone, digits, calls, fb);
    this.state.setVar(`dial_${digits}`, calls + 1);
    if (r.fallback) this.state.setVar('dial_fb', fb + 1);
    if (r.entry) {
      r.entry.set_flags?.forEach((f) => this.state.setFlag(f));
      if (r.entry.egg) this.state.setVar(`egg_${r.entry.egg}`, 1);
    }
    if (r.radio) this.radio(r.radio, { phone: true });
  }
  private ringT = 0;
  /** D8 来电（剧情 interactions_story_notes §5）：决定去北岭之后回到主街，电话亭响铃（K 级"!"、两帧图左右晃、铃声）；接一次，不可重播；进了松林自动作废 */
  private updateIncoming(dt: number): void {
    const w = this.world!;
    if (w.id !== BOOTH_CALL.map) return;
    const o = [...w.objects.values()].find((x) => x.def.props.game === 'phone');
    if (!o) return;
    const want = boothCallActive((f) => this.state.hasFlag(f));
    const ringing = String(o.s.state ?? '').startsWith('ring');
    if (!want) { if (ringing) w.setObj(o.def.id, { state: 'idle' }, this.viewLayer); return; }
    this.ringT -= dt;
    const frame = Math.floor(this.now * 6) % 2 ? 'ring_a' : 'ring_b';
    if (o.s.state !== frame) w.setObj(o.def.id, { state: frame }, this.viewLayer);
    if (this.ringT <= 0 && this.cutscene <= 0) { this.ringT = 2.5; if (boothRingAudible(this.active.layer, Math.hypot(o.def.x - this.active.x, o.def.y - this.active.y), px(200))) ringBell(); }
  }
  private answerIncoming(o: WObj): void {
    this.state.setFlag(BOOTH_CALL.done);
    this.world!.setObj(o.def.id, { state: 'idle' }, this.viewLayer);
    this.startDialogue(BOOTH_CALL.dialogue);
  }

  /** 街机关掉后依次播的对白（纪念章、榜首、秘籍） */
  private afterArcade: string[] = [];
  private flushAfterArcade(): void {
    if (this.modals.open || this.cutscene > 0) return;
    // E17：第一次看过街机角标的小雾团之后，古斯在门口说一句
    if (this.state.getVar('arcade_booted') && this.state.getVar(exploreVar('mascot_seen')) && !this.state.getVar('gus_mascot_remark') && this.world?.id === 'map_backroom') {
      const m = EXTRAS.e17_mascot, gus = this.world.obj(m.gus_remark_char);
      this.state.setVar('gus_mascot_remark', 1);
      if (gus) this.showBark(m.gus_remark, m.gus_remark_char, () => ({ x: gus.sprite?.x ?? gus.def.x, y: (gus.sprite?.y ?? gus.def.y) - px(30) }));
    }
    if (!this.afterArcade.length) return;
    const ids = this.afterArcade.splice(0);
    void (async () => { for (const id of ids) await this.playDialogue(id); })();
  }

  // ── E8 菲利克斯躲满 20 秒 ──
  private hideEggT = 0;
  private updateHideEgg(dt: number): void {
    const a = this.active, b = DATA.barks.event_hide_20s;
    if (!b || !a.hidden || (b.char && a.id !== b.char) || this.state.getVar(barkVar('event_hide_20s'))) { this.hideEggT = 0; return; }
    this.hideEggT += dt;
    if (this.hideEggT < 20) return;
    this.state.setVar(barkVar('event_hide_20s'), 1);
    this.explore(CONTENT_EXPLORE.event_hide_20s);
    this.showBark(b.text, a.id, undefined, b.follow, b.follow_delay_ms);
  }

  // ── D6 掷骰（GDD #64、E12） ──
  private openDiceMenu(): void {
    const menu: ListMenu = new ListMenu(this.modals, () => [
      { label: '掷一下 d20', action: () => { menu.close(); this.rollD20(); } },
      { label: '算了', action: () => menu.close() },
    ], { title: '台球桌上的 d20' });
    this.modals.push(menu);
  }
  rollD20(value = 1 + Math.floor(Math.random() * 20)): void {
    const st = { n20: Number(this.state.getVar('dice_n20') ?? 0), n1: Number(this.state.getVar('dice_n1') ?? 0) };
    const r = rollDice(st, value);
    this.state.setVar('dice_n20', r.st.n20); this.state.setVar('dice_n1', r.st.n1);
    this.state.incVar('dice_rolls');
    if (value === 20) this.state.incVar('dice_nat20');
    this.modals.push(new DiceModal(this.modals, value, () => {
      const id = r.ev === 'triple20' ? 'three20' : r.ev === 'triple1' ? 'three1' : r.ev;
      if (id) this.time.delayedCall(0, () => this.startDialogue(`dlg_extra_dice_${id}`));
    }));
  }

  private interact(o: WObj): void {
    const a = this.active;
    if (a.hidden) { if (this.hideExitLock <= 0) this.exitHide(a); return; }
    // 特写图（GDD #59）：先弹特写，关掉后再接原来的调查
    const cu = DATA.closeups[o.def.id];
    const seenKey = `ev_cu_${o.def.id}`;
    if (cu && (!cu.requires_flag || this.state.hasFlag(cu.requires_flag)) && !(cu.once && this.state.getVar(seenKey))) {
      this.state.setVar(seenKey, 1);
      const next = () => this.time.delayedCall(0, () => this.interactNow(o));
      this.modals.push(new CloseupModal(this.modals, cu, cu.then ? () => this.time.delayedCall(0, () => this.modals.push(new CloseupModal(this.modals, cu.then!, next))) : next));
      return;
    }
    this.interactNow(o);
  }

  private interactNow(o: WObj): void {
    const a = this.active, w = this.world!, p = o.def.props, v = this.viewLayer;
    if (o.def.type !== 'npc') this.setBike(false);
    // 调查次数（GDD #63、#64）：在导演接管之前就记，K 级"!"按它熄灭
    let inspPrev = 0;
    if (o.def.type === 'inspect') {
      const cv = inspectCountVar(o.def.id);
      inspPrev = Number(this.state.getVar(cv) ?? 0);
      this.state.setVar(cv, inspPrev + 1);
      this.world!.refreshSprite(o, this.viewLayer);
    }
    // 【不要应答】合唱期间在区内互动 = 应答（动作照常执行）
    this.ch2live.respond('interact');
    this.ch3live.pool.respond();
    if (this.director.onInteract(o)) return;
    switch (o.def.type) {
      case 'npc': {
        this.ch2live.respond('dialogue');
        this.setBike(false);
        // 第二章：按 flag 换对白（ch2/npc_dialogue.ts）
        // 规则表按 NPC 对象 ID 写（npc_marlene），地图的 npc 属性可能是角色 ID（玛琳是 char_marlene）：两个都查
        const ids = [String(p.npc ?? ''), o.def.id];
        const rule = ch2NpcDialogueAny(ids, {
          hasFlag: (f) => this.state.hasFlag(f), getVar: (k) => Number(this.state.getVar(k) ?? 0), seen: (d) => !!this.state.getVar(`seen_${d}`),
          canStart: (d) => this.canStartDialogue(d),
        });
        // NPC 闲聊按操作角色换对白（npc_variants.json）：主线对白照常，落到闲聊才换
        const pick = this.pickNpcLine(ids, rule, String(p.dialogue ?? ''));
        // 原对白是选项菜单：变体播完接着播菜单
        const then = pick.kind === 'dialogue' ? pick.then : undefined;
        if (pick.kind === 'dialogue' && pick.variant && this.startDialogue(pick.id, then ? () => { void Promise.resolve().then(() => this.startDialogue(then)); } : undefined, { variant: ids })) break;
        // 原行为
        const id = rule ?? String(p.dialogue ?? '');
        if (id.startsWith('say:')) { this.say(id.slice(4)); break; }
        if (!this.startDialogue(id)) this.say(String(p.locked_text ?? '……'));
        break;
      }
      case 'inspect': {
        // 带 dialogue 的调查点：对白已看过、或条件不满足时，显示 text
        const dlg = p.dialogue ? String(p.dialogue) : null;
        const seen = dlg && this.state.getVar(`seen_${dlg}`);
        // 调查变体（GDD #63）：第 2 次起按角色 / 次数换文字；次数存在 vars 里，随存档保存
        const prev = inspPrev;
        // D1 街机：直接进小游戏（第一次先弹过特写卡"开机画面"）
        if (p.game === 'arcade') { if (!o.s.done) w.setObj(o.def.id, { done: true }); this.openArcade(); break; }
        // D2 / D8 电话亭：在响就接来电，否则弹拨号盘
        // 暗面电话亭来电（ch2 §4.2）、缩微胶片阅读器（§4.5）
        if (this.ch2live.tryAnswerBooth(o)) break;
        if (p.present === 'play:microfilm') { if (!o.s.done) w.setObj(o.def.id, { done: true }); this.ch2live.openMicrofilm(); break; }
        if (p.game === 'phone') { if (!o.s.done) w.setObj(o.def.id, { done: true }); if (String(o.s.state ?? '').startsWith('ring')) this.answerIncoming(o); else this.openDial(); break; }
            const variant = DATA.inspect_variants[o.def.id];
        // 第二章调查点：剧情 ch2_inspect_text.json 优先（专属句 / 翻页 / 看过之后），否则地图 text_ch2 / text
        const ct = DATA.ch2_inspect_text[o.def.id];
        const base = (ct && ch2InspectText(ct, prev, a.id, o.s.state === 'occupied')) || ch2Text(p, (f) => this.state.hasFlag(f));
        const text = pickInspectText(base, variant, prev, a.id);
        // D5 翻页 / 开合：物件换状态（有 st_<id>_<状态> 图就显示）
        const act = inspectAction(p);
        if (act === 'flip') { const n = Math.max(1, Number(p.pages ?? 3)); w.setObj(o.def.id, { state: `p${(prev % n) + 1}` }, v); }
        if (act === 'open') w.setObj(o.def.id, { state: o.s.state === 'open' ? 'closed' : 'open' }, v);
        // D6：台球桌开场对白之后，变体台词说完多一个"掷一下 d20"
        const dice = p.dice && this.state.hasFlag(String(p.dice)) ? () => this.time.delayedCall(0, () => this.openDiceMenu()) : undefined;
        if (dlg && !seen && this.startDialogue(dlg)) { /* 播放对白 */ }
        else if (text) this.say(text, inspectVariantSpeaker(variant, prev, a.id) ?? 'narrator', dice);
        else dice?.();
        if (!o.s.done) { this.state.applyEffects(p.on_interact as Effect[] | undefined); w.setObj(o.def.id, { done: true }); }
        break;
      }
      case 'door_locked': this.say(String(p.text ?? '锁着。')); break;
      case 'door_pry': this.startPry(o); break;
      case 'door_electronic': this.say(String(p.text ?? '电子锁。红灯亮着。')); break;
      case 'rest': case 'rest_spot': {
        const mul = Number(p.rate_mul ?? 1);
        this.rest = { t: 0, on: false, mul };
        break;
      }
      case 'device':
        if (o.def.props.device_type === 'enlarger') { this.useEnlarger(o); break; }
        if (o.def.props.repair_requires_item && o.s.state !== (o.def.props.repaired_state ?? 'fitted')) {
          if (!this.active.def.can_repair) this.say(String(p.text ?? '要换个零件。琼会弄。')); else this.startRepair(o);
          break;
        }
        if (o.s.state === 'broken') this.startRepair(o);
        else if (o.def.props.device_type === 'radio') this.openRadio(o);
        else if (o.def.props.device_type === 'sticker_machine') this.useStickerMachine(o);
        break;
      case 'burn_spot': this.say(String(p.text ?? '平整的墙面。')); break;
      case 'pickup':
        if (this.state.giveItem(String(p.item), Number(p.count ?? 1)) > 0) w.setObj(o.def.id, { taken: true }, v);
        break;
      case 'pebble_pile': {
        const n = DATA.items.item_pebble.stack_max! - this.state.itemCount('item_pebble');
        if (n > 0) { this.state.giveItem('item_pebble', n); this.hud.toast(`石子补满了（${DATA.items.item_pebble.stack_max}）`); } else this.hud.toast('石子已经满了');
        break;
      }
      case 'door': {
        w.setObj(o.def.id, { open: !o.s.open }, v);
        // shared 对象的动作在两层同时产生声波（systems §4.1）
        if (w.existsIn(o, 'layer_dark')) this.noise.emit(o.def.x, o.def.y, 'layer_dark', TU.noise.door, o.def.id);
        if (!o.s.open && w.boxBlocked(a.layer, a.x, a.y)) { const q = w.nearestFree(a.layer, a); a.x = q.x; a.y = q.y; }
        break;
      }
      case 'switch': {
        // P5：坏开关走修理（systems §2.3）；不会修的人只看一眼
        if (o.s.state === 'broken') { this.startRepair(o); break; }
        this.flipSwitch(o, !this.switchOn(o), v);
        this.hud.toast(o.s.on ? '啪——灯亮了' : '灯灭了');
        break;
      }
      case 'hide_spot': this.enterHide(a, o); break;
      case 'gate': this.interactGate(o); break;
      case 'lamp': {
        if (o.s.state === 'broken') { this.startRepair(o); break; }
        if (!p.requires_item && !p.pull_cord) break;
        // P2：带 requires_item 的灯（车库安全灯）先要装上道具；拉绳直接开关（不接电路）
        const item = p.requires_item ? String(p.requires_item) : undefined;
        const fittedFlag = `flag_${o.def.id}_fitted`;
        const act = lampPull(item, this.state.hasFlag(fittedFlag), !!item && this.state.itemCount(item) > 0);
        if (act === 'need_item') { this.say(String(p.requires_item_text ?? '缺了点什么。')); break; }
        if (act === 'fit') { this.state.setFlag(fittedFlag); this.director.onLampFitted(o); break; }
        w.setObj(o.def.id, { state: o.s.state === 'on' ? 'off' : 'on' }, v);
        this.director.onLampPulled(o);
        break;
      }
    }
  }

  /** 开关当前是否合上：地图没写 on 时，按这条电路上有没有灯亮着推断（车库开关和亮着的顶灯一致） */
  switchOn(o: WObj): boolean {
    if (typeof o.s.on === 'boolean') return o.s.on;
    const c = o.def.props.circuit;
    return !!c && [...this.world!.objects.values()].some((l) => l.def.type === 'lamp' && l.def.props.circuit === c && l.s.state === 'on');
  }

  /** 拉开关：切整条电路；带 auto_off_s 的开关（P5 电闸）记下跳闸时间（按游戏时间，随存档） */
  flipSwitch(o: WObj, on: boolean, view: LayerId): void {
    const w = this.world!;
    const sec = Number(o.def.props.auto_off_s ?? 0);
    w.setObj(o.def.id, { on, off_at: on && sec > 0 ? Math.round((this.playTime + sec) * 10) / 10 : undefined }, view);
    w.setCircuit(String(o.def.props.circuit), on, view);
  }

  /** 到期自动跳闸（P5）：整条电路熄灭，播 on_auto_off_radio */
  private updateAutoOff(): void {
    const w = this.world!;
    for (const o of w.objects.values()) {
      if (o.def.type !== 'switch' || !autoOffDue(!!o.s.on, o.s.off_at as number | undefined, this.playTime)) continue;
      this.flipSwitch(o, false, this.viewLayer);
      const r = o.def.props.on_auto_off_radio;
      if (r) this.radio(String(r));
    }
  }

  /** 正在倒计时的自动跳闸开关（HUD 用） */
  private autoOffRemaining(): number | null {
    for (const o of this.world?.objects.values() ?? []) if (o.def.type === 'switch' && o.s.on && typeof o.s.off_at === 'number') return Math.max(0, (o.s.off_at as number) - this.playTime);
    return null;
  }

  private startRepair(o: WObj): void {
    const a = this.active;
    if (!a.def.can_repair) { this.hud.toast('坏了。也许琼能修好。'); return; }
    const need = o.def.props.repair_requires_item ? String(o.def.props.repair_requires_item) : null;
    if (need && this.state.itemCount(need) <= 0) { this.hud.toast(`缺一个${DATA.items[need]?.name ?? need}。`); return; }
    const marked = o.markedUntil > this.now;
    const base = Number(o.def.props.repair_s ?? DATA.abilities.ability_tune.repair.hold_time);
    this.hold = { id: o.def.id, t: 0, need: base * (marked ? DATA.abilities.ability_mark.repair_time_mul : 1), noiseT: 0 };
  }

  private interactGate(o: WObj): void {
    if (isRedLamp(o.def)) {
      if (this.gateOpen(o)) this.ch3live.lamps.ask(o);
      else this.hud.toast(o.s.state === 'off' ? (this.active.id === 'char_wren' ? CH3_TEXT.lamp_off_wren : CH3_TEXT.lamp_off) : CH3_TEXT.lamp_spent);
      return;
    }
    switch (o.s.state) {
      case 'open': this.crossGate(o); break;
      case 'broken': if (o.def.props.emp) this.hud.toast(this.active.id === 'char_wren' ? '（按 R 试试干扰）' : '暗红的雾，一动不动。'); else this.startRepair(o); break;
      case 'unstable': this.hud.toast('红光不稳……过不去，只能在这里拍照。'); break;
      case 'spent': this.hud.toast('信号灯烧掉了。'); break;
      case 'covered': this.hud.toast('好像需要红色的东西蒙住灯。'); break;
      case 'dead': this.hud.toast(CH3_TEXT.gate_dead); break;
      default: this.hud.toast('红光熄灭了。');
    }
  }

  /** 穿过红光点（systems §1.1）：1.5 s 转场；跟随且 6 格内的队员一起过 */
  crossGate(o: WObj, auto = false, chosen?: Member[]): void {
    if (this.crossing) return;
    const red = isRedLamp(o.def);
    if (red && !chosen) { this.ch3live.lamps.ask(o); return; } // 点亮后的自动穿越也先分队
    const a = this.active, w = this.world!, G = TU.gate;
    const from = a.layer, to = otherLayer(from);
    // 2026-12-03：同一层所有跟随者都一起过（不再限 6 格），免得落在后面的人被留在暗面；待命 / 守门的人照旧留下
    const base = crossGoers(this.members, a).filter((m) => onMap(m, w.id));
    let goers = base;
    if (chosen && red) {
      goers = [a, ...chosen.filter((m) => m !== a)];
      if (from === 'layer_real') this.ch3live.lamps.stay(o, this.members.filter((m) => m.layer === from && onMap(m, w.id) && !goers.includes(m)));
    } else if (chosen) {
      goers = chosen;
      for (const m of base) if (!chosen.includes(m)) { m.mode = 'wait'; this.hud.toast(`${m.name}留守`); }
    } else if (!auto) {
      // 第二章队伍上限（§3.2）：去暗面超员弹分队面板；暗面已满拒绝
      const plan = planCross(this.members, a, to, this.layerCap, w.id, base);
      if (plan.blocked) { this.hud.toast(`🚫 ${plan.blocked}`); return; }
      if (plan.needPanel || (to === 'layer_dark' && this.forcedRoster)) { this.openSplitPanel(o, base); return; }
    }
    for (const m of goers) if (m !== a && m.hidden) this.leaveHide(m);
    this.crossing = true;
    this.setBike(false);
    a.flashlightOn = false;
    if (from === 'layer_dark') this.noise.emit(o.def.x, o.def.y, 'layer_dark', G.noise, 'gate');
    const mid = () => {
      goers.forEach((m, i) => {
        m.layer = to;
        if (red && m !== a) { m.x = a.x; m.y = a.y; m.mode = 'follow'; m.orderPath = []; } // 落在后面、待命的人也带上
        const q = w.nearestFree(to, { x: m.x + (i === 0 ? 0 : (i % 2 ? 1 : -1) * px(10)), y: m.y + (i === 0 ? 0 : px(8)) }, 3);
        m.x = q.x; m.y = q.y;
      });
      this.trail = [{ x: a.x, y: a.y }];
      if (to === 'layer_dark') this.noise.emit(o.def.x, o.def.y, 'layer_dark', G.noise, 'gate');
      else for (const mo of this.monsters) if (mo.state === 'CHASE') mo.brain.hear({ x: o.def.x, y: o.def.y }, false); // 目标设为红光点 → 到达后 SEARCH
      if (to === 'layer_dark' && !this.state.hasFlag('flag_first_cross')) this.state.setFlag('flag_first_cross');
      this.viewKey = '';
    };
    const end = () => {
      this.crossing = false;
      this.layerFx = null;
      // 穿越本身不生成检查点（GDD §11 #43、slice_flow §4.1）：落点在检查点触发区里就按触发区设置，否则沿用上一个
      if (red) this.ch3live.lamps.crossed(o, to, goers);
      this.updateTriggers();
      this.director.onGateCrossed(o, to);
      if (red) { const wr = this.wren; if (wr?.pending_collapse) { this.releasePendingCollapse(wr); this.director.ch3.b2.onKneel(); } return; }
      // 信号灯（§4.6.2）：全队过完 3 s 后 spent；推迟的透支这时才跪
      if (auto && o.def.props.emp) {
        const wr = this.wren; if (wr) this.releasePendingCollapse(wr);
        this.time.delayedCall(3000, () => { const nx = signalNext(String(o.s.state), 'crossed_done'); if (nx && this.world?.obj(o.def.id)) this.world.setObj(o.def.id, { state: nx }, this.viewLayer); });
        this.state.applyEffects(effectsProp(o.def.props.on_cross));
      }
    };
    // 过场："底片曝光"后处理（src/game/layer_fx.ts）；不支持 WebGL 时退回相机淡入淡出
    if (LayerTransition.supported(this)) {
      this.layerFx = new LayerTransition(this, to === 'layer_dark', G.cross_time * 1000, mid, end);
      return;
    }
    const cam = this.cameras.main;
    const half = (G.cross_time * 1000) / 2;
    cam.fadeOut(half, from === 'layer_real' ? 20 : 255, from === 'layer_real' ? 0 : 255, from === 'layer_real' ? 0 : 255);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      mid();
      cam.fadeIn(half);
      cam.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, end);
    });
  }

  // ── 躲藏（systems §4.6） ──
  private enterHide(m: Member, o: WObj): void {
    const cap = Number(o.def.props.capacity ?? 1);
    if (o.occupants.length >= cap) { this.hud.toast('里面没地方了'); return; }
    this.hideMember(m, o);
    this.hideExitLock = 0.5;
    if (m.layer === 'layer_dark') this.noise.emit(o.def.x, o.def.y, 'layer_dark', TU.noise.hide, 'hide');
    // 跟随者自动躲进 3 格内的其他空位；没空位原地待命
    for (const f of this.members) {
      if (f === m || f.mode !== 'follow' || f.layer !== m.layer) continue;
      const spot = [...this.world!.objects.values()].find((s) => s.def.type === 'hide_spot' && this.world!.existsIn(s, m.layer)
        && s.occupants.length < Number(s.def.props.capacity ?? 1) && Math.hypot(s.def.x - o.def.x, s.def.y - o.def.y) <= px(48));
      if (spot) { this.hideMember(f, spot); f.autoHidden = true; }
      // 第三章的看守只看当前角色，队友没空位不要紧：不警告，出来时自动跟上
      else if (this.director.inCh3 && m.layer === 'layer_real') { f.mode = 'wait'; f.autoWait = true; }
      else { f.mode = 'wait'; this.hud.toast(`⚠ ${f.name}没地方躲！`); }
    }
  }

  hideMember(m: Member, o: WObj): void {
    m.hidden = true; m.hide_spot_id = o.def.id; m.flashlightOn = false; m.onBike = false;
    o.occupants.push(m.id);
    if (m !== this.active) m.mode = 'wait';
  }

  /** 让某个队员悄悄离开藏身处（不发声、不连带别人；穿红光点 / 收回队员时用） */
  leaveHide(m: Member): void {
    const o = m.hide_spot_id ? this.world!.obj(m.hide_spot_id) : undefined;
    if (o) o.occupants = o.occupants.filter((id) => id !== m.id);
    m.hidden = false; m.hide_spot_id = null; m.autoHidden = false;
  }

  private exitHide(m: Member): void {
    const w = this.world!;
    const release = (x: Member) => {
      const o = x.hide_spot_id ? w.obj(x.hide_spot_id) : undefined;
      if (o) o.occupants = o.occupants.filter((id) => id !== x.id);
      x.hidden = false; x.hide_spot_id = null;
    };
    release(m);
    if (m.layer === 'layer_dark') this.noise.emit(m.x, m.y, 'layer_dark', TU.noise.hide, 'hide');
    for (const f of this.members) if (f.autoHidden) { release(f); f.autoHidden = false; f.mode = 'follow'; }
    for (const f of this.members) if (f.autoWait) { f.autoWait = false; if (f !== m && f.mode === 'wait' && !f.hidden) f.mode = 'follow'; }
  }

  // ── 窥视（systems §1.4） ──
  private updatePeek(dt: number): void {
    const a = this.active, P = TU.peek;
    if (this.peek) {
      this.peek.t += dt;
      const chased = this.monsters.some((m) => m.state === 'CHASE' && a.layer === 'layer_dark');
      const collapsed = this.wrenPeekTick(a, dt);
      if (collapsed || !this.inp.isDown('peek') || this.peek.t >= P.max_duration || chased) { this.peek = null; this.peekCooldown = P.cooldown; this.viewKey = ''; }
      return;
    }
    if (!this.inp.justDown('peek') || this.peekCooldown > 0 || a.onBike) return;
    if (darkUnplayable(this.world!.parsed.props) && a.id !== 'char_wren') { this.hud.toast('这里看不到另一边'); return; }
    const why = this.peekStartBlock(a);
    if (why !== null) { if (why) this.hud.toast(why); return; }
    this.peekGhostSeen = 0;
    this.peek = { t: 0 };
    this.viewKey = '';
  }

  // ═════════════════════════════ 能力（systems §2.3） ═════════════════════════════
  private useAbility(): void {
    const a = this.active;
    const ab = a.def.ability;
    if (!ab) return;
    if (a.onBike) { this.hud.toast('骑车时不能用能力'); return; }
    if (a.hidden) return;
    if (ab === 'ability_crowbar') { this.shove(); return; }
    if (a.ability_cooldown > 0) { this.hud.toast(`能力冷却中（${Math.ceil(a.ability_cooldown)}s）`); return; }
    if (ab === 'ability_emp') { this.startEmpAim(); return; }
    if (ab === 'ability_mark' || ab === 'ability_slingshot') {
      if (ab === 'ability_slingshot' && this.state.itemCount('item_pebble') <= 0) { this.hud.toast('没有石子了'); return; }
      const start = this.markedDeviceNearby() ?? { x: a.x + Math.cos(a.dir) * px(32), y: a.y + Math.sin(a.dir) * px(32) };
      this.aim = { ability: ab, x: start.x, y: start.y, snap: null };
      // 弹弓自动锁定（GDD §11 #44、systems §2.3）：朝向 ±45° 内、射程内最近的可打目标，准星直接放上去
      if (ab === 'ability_slingshot' && !this.markedDeviceNearby()) {
        const lock = this.slingshotAutoLock();
        if (lock) { this.aim.x = lock.x; this.aim.y = lock.y; this.aim.snap = lock; }
      }
      this.flashAim();
    } else if (ab === 'ability_tune') {
      const T = DATA.abilities.ability_tune;
      this.channel = { t: 0, total: T.channel_time };
      a.ability_cooldown = T.cooldown;
      if (a.layer === 'layer_dark') this.noise.emit(a.x, a.y, 'layer_dark', T.noise_in_dark, 'tune');
      this.hud.toast('琼在调频……');
    }
  }

  /** 被标记的设备：进入瞄准时准星直接落在它身上（controls §1 瞄准） */
  private markedDeviceNearby(): Pt | null {
    for (const o of this.world!.objects.values()) {
      if (o.markedUntil > this.now && Math.hypot(o.def.x - this.active.x, o.def.y - this.active.y) <= px(128)) return { x: o.def.x, y: o.def.y };
    }
    return null;
  }

  /** 弹弓进入瞄准时的自动锁定目标：灯、坏灯、开关、noise_target，朝向 ±45° 内、射程内最近的那个 */
  private slingshotAutoLock(): { kind: 'object' | 'monster'; id: string; x: number; y: number } | null {
    const a = this.active, range = DATA.abilities.ability_slingshot.range;
    let best: ReturnType<GameScene['slingshotAutoLock']> = null, bd = Infinity;
    for (const t of this.aimTargets()) {
      if (t.kind !== 'object') continue;
      const d = Math.hypot(t.x - a.x, t.y - a.y);
      if (d > range || d < 1) continue;
      if (t.id === 'valve_hook' && this.ch3live.pool.valveOn) return t; // 池底的铁钩：不管脸朝哪边，一按就锁上（触屏不用再挪准星）
      let da = Math.atan2(t.y - a.y, t.x - a.x) - a.dir;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) <= Math.PI / 4 && d < bd) { bd = d; best = t; }
    }
    return best;
  }

  private aimTargets(): { kind: 'object' | 'monster'; id: string; x: number; y: number }[] {
    const a = this.active, w = this.world!;
    const out: { kind: 'object' | 'monster'; id: string; x: number; y: number }[] = [];
    const types = this.aim?.ability === 'ability_mark'
      ? ['lamp', 'lamp_faulty', 'switch', 'noise_target', 'gate', 'door', 'inspect', 'npc']
      : ['lamp', 'lamp_faulty', 'switch', 'noise_target'];
    for (const o of w.objects.values()) {
      if (!types.includes(o.def.type) || !w.existsIn(o, a.layer) || this.hookDone(o)) continue;
      if (o.def.type === 'inspect' && !o.def.props.mark_bonus && !o.def.props.hidden) continue;
      if (o.def.type === 'npc' && !o.def.props.mark_bonus) continue;
      if (!w.isRevealed(o) && this.aim?.ability !== 'ability_mark') continue;
      out.push({ kind: 'object', id: o.def.id, x: o.def.x, y: o.def.y });
    }
    if (a.layer === 'layer_dark') for (const m of this.monsters) out.push({ kind: 'monster', id: m.id, x: m.x, y: m.midY });
    return out;
  }

  private flashAim(): void { /* 预留：瞄准开始的音效/提示 */ }

  private updateAim(dt: number): void {
    const a = this.active, aim = this.aim!;
    if (this.inp.justDown('cancel') || this.inp.justDown('pause')) { this.aim = null; return; }
    const ax = this.inp.axis();
    aim.x += ax.x * px(160) * dt; aim.y += ax.y * px(160) * dt;
    const range = aim.ability === 'ability_mark' ? DATA.abilities.ability_mark.range : DATA.abilities.ability_slingshot.range;
    const d = Math.hypot(aim.x - a.x, aim.y - a.y);
    if (d > range) { aim.x = a.x + ((aim.x - a.x) / d) * range; aim.y = a.y + ((aim.y - a.y) / d) * range; }
    aim.snap = null;
    let bd = px(12);
    for (const t of this.aimTargets()) {
      const dd = Math.hypot(t.x - aim.x, t.y - aim.y);
      if (dd <= bd && Math.hypot(t.x - a.x, t.y - a.y) <= range) { bd = dd; aim.snap = t; }
    }
    if (Math.abs(aim.x - a.x) + Math.abs(aim.y - a.y) > 1) a.setFacingFromVec(aim.x - a.x, aim.y - a.y);
    if (this.inp.justDown('ability') || this.inp.justDown('interact')) this.fireAim();
  }

  private fireAim(): void {
    const a = this.active, aim = this.aim!, w = this.world!;
    const tx = aim.snap?.x ?? aim.x, ty = aim.snap?.y ?? aim.y;
    if (aim.ability === 'ability_mark') {
      const M = DATA.abilities.ability_mark;
      if (M.needs_los && !w.lineClear(a.layer, a, { x: tx, y: ty })) { this.hud.toast('看不到那里'); return; }
      if (aim.snap?.kind === 'monster') {
        const mo = this.monsters.find((m) => m.id === aim.snap!.id)!;
        mo.revealUntil = this.now + M.monster_reveal_time;
        this.addMark({ kind: 'monster', id: mo.id, x: tx, y: ty });
        this.hud.toast('标记了叠影：20 秒内看得见它');
      } else if (aim.snap?.kind === 'object') {
        const o = w.obj(aim.snap.id)!;
        if (o.def.props.mark_bonus) { this.markedTargets.add(o.def.id); this.state.setVar(`ev_marked_${o.def.id}`, 1); this.hud.toast('标记了！队友下次相关检定 +2'); } // ev_marked_*：目标分步用
        if (o.def.props.hidden && !o.s.revealed) { w.setObj(o.def.id, { revealed: true }, this.viewLayer); this.hud.toast('发现了不对劲的地方'); }
        if (!o.def.props.mark_bonus && !o.def.props.hidden) { o.markedUntil = this.now + M.device_mark_time; this.hud.toast('标记了设备：30 秒内弹弓自动瞄准，修理更快'); }
        this.addMark({ kind: 'object', id: o.def.id, x: tx, y: ty });
      } else {
        // 标记地面 = 下令：跟随队列里第一个人走过去待命
        const f = this.members.find((m) => m !== a && m.mode === 'follow' && m.layer === a.layer && !m.hidden);
        if (!f) { this.hud.toast('没有可以下令的队友'); return; }
        const pass = (x: number, y: number) => !w.solid(a.layer, x, y);
        const p = findPath(w.w, w.h, pass, { x: Math.floor(f.x / TILE), y: Math.floor(f.y / TILE) }, { x: Math.floor(tx / TILE), y: Math.floor(ty / TILE) });
        if (!p) { this.hud.toast('那里过不去'); this.aim = null; return; } // 路径不存在：失败、不进冷却
        f.orderPath = p.map((q) => ({ x: q.x * TILE + HALF_TILE, y: q.y * TILE + HALF_TILE }));
        f.mode = 'wait';
        this.addMark({ kind: 'ground', id: `ground_${Date.now()}`, x: tx, y: ty });
        this.hud.toast(`${f.name}：收到，我过去。`);
      }
      a.ability_cooldown = M.cooldown;
    } else {
      const S = DATA.abilities.ability_slingshot;
      this.state.removeItem('item_pebble');
      const d = Math.hypot(tx - a.x, ty - a.handY) || 1;
      this.projectiles.push({ x: a.x, y: a.handY, vx: ((tx - a.x) / d) * S.projectile_speed, vy: ((ty - a.handY) / d) * S.projectile_speed, dist: 0, max: S.range, layer: a.layer, flight: { from: { x: a.x, y: a.y }, to: { x: tx, y: ty }, total: d } });
      if (a.layer === 'layer_dark') this.noise.emit(a.x, a.y, 'layer_dark', TU.noise.pebble_fire, 'sling');
      a.ability_cooldown = S.cooldown;
    }
    this.aim = null;
  }

  private addMark(m: Mark): void {
    this.marks.push(m);
    while (this.marks.length > DATA.abilities.ability_mark.max_active) this.marks.shift();
  }

  /** 池底的铁钩打下来以后不再算靶子 */
  private hookDone(o: WObj): boolean { return o.def.id === 'valve_hook' && this.state.hasFlag('flag_ch3_valve_hook'); }
  private updateProjectiles(dt: number): void {
    const w = this.world!, N = TU.noise;
    for (const p of [...this.projectiles]) {
      const step = Math.hypot(p.vx, p.vy) * dt;
      const x0 = p.x, y0 = p.y, d0 = p.dist;
      p.x += p.vx * dt; p.y += p.vy * dt; p.dist += step;
      // 命中按本帧走过的线段检测（GDD §11 #44），不只看帧末位置：帧时间长时也不会穿过去
      const segD = (qx: number, qy: number) => {
        const dx = p.x - x0, dy = p.y - y0, l2 = dx * dx + dy * dy;
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((qx - x0) * dx + (qy - y0) * dy) / l2)) : 0;
        return Math.hypot(x0 + dx * t - qx, y0 + dy * t - qy);
      };
      const done = (x: number, y: number, r: number) => {
        if (p.layer === 'layer_dark' && r > 0) this.noise.emit(x, y, 'layer_dark', r, 'pebble');
        this.projectiles.splice(this.projectiles.indexOf(p), 1);
      };
      // 集装箱、货车这类挡视线的东西也挡石子，按碰墙算（没标 blocks_sight 的照旧飞过去）
      if (p.flight && pebbleBlocked(p.flight, d0, p.dist, (tx, ty) => w.sightBlockerAt(p.layer, tx, ty))) { done(p.x, p.y, N.pebble_wall); continue; }
      // 打到物件
      const hit = [...w.objects.values()].find((o) => ['lamp', 'lamp_faulty', 'switch', 'noise_target'].includes(o.def.type) && w.existsIn(o, p.layer) && segD(o.def.x, o.def.y) <= px(Number(o.def.props.hit_radius_px ?? 7)) && !this.hookDone(o));
      if (hit) {
        const t = hit.def.type;
        if (t === 'lamp' && hit.s.state === 'on') { w.setObj(hit.def.id, { state: 'broken' }, this.viewLayer); this.hud.toast('啪！灯被打灭了'); done(p.x, p.y, N.pebble_wall); }
        else if (t === 'lamp_faulty') { hit.flicker = DATA.abilities.ability_slingshot.faulty_lamp_flicker; hit.flickerPulse = 0; this.hud.toast('坏灯开始闪了'); done(p.x, p.y, N.pebble_wall); }
        else if (t === 'switch') { const on = !hit.s.on; w.setObj(hit.def.id, { on }, this.viewLayer); w.setCircuit(String(hit.def.props.circuit), on, this.viewLayer); done(p.x, p.y, N.pebble_wall); }
        else if (t === 'noise_target') {
          done(hit.def.x, hit.def.y, Number(hit.def.props.radius ?? hit.def.props.noise_radius ?? N.pebble_target));
          this.hud.toast('哐——！');
          if (hit.def.id === 'valve_hook') { this.state.applyEffects(effectsProp(hit.def.props.on_hit)); }
          hit.ring = NOISE_RING_S; w.refreshSprite(hit, this.viewLayer);
          const echo = sharedEcho(hit.def.props, hit.def.sync, p.layer, this.ch2T.shared_noise.dark_echo);
          if (echo > 0) this.noise.emit(hit.def.x, hit.def.y, 'layer_dark', echo, `shared_${hit.def.id}`);
          if (p.layer === 'layer_real') {
            // systems §4.8：看守对被击中的 noise_target 有反应（不限距离）
            this.alertWatchers({ x: hit.def.x, y: hit.def.y });
          }
        }
        else done(p.x, p.y, N.pebble_wall);
        continue;
      }
      const mo = p.layer === 'layer_dark' ? this.monsters.find((m) => Math.hypot(m.x - p.x, m.midY - p.y) <= px(10)) : undefined;
      if (mo) { done(mo.x, mo.y, N.pebble_monster); continue; } // 石子穿过重影，无效果
      if (w.tileSolid(p.layer, Math.floor(p.x / TILE), Math.floor(p.y / TILE)) || p.dist >= p.max) done(p.x, p.y, N.pebble_wall);
    }
  }

  private finishTune(): void {
    const a = this.active, T = DATA.abilities.ability_tune;
    let n = 0;
    for (const m of this.monsters) {
      if (Math.hypot(m.x - a.x, m.y - a.y) > T.radius_tiles * TILE) continue;
      n++;
      if (a.layer === 'layer_real') m.ghostUntil = this.now + T.reveal_time;
      else m.revealUntil = this.now + T.reveal_time;
    }
    let e = 0;
    for (const o of this.world!.objects.values()) if (o.def.type === 'echo_spot' && !o.s.done && Math.hypot(o.def.x - a.x, o.def.y - a.y) <= T.radius_tiles * TILE) { o.markedUntil = this.now + 30; e++; }
    if (this.director.onTuned(a)) return;
    this.hud.toast(n || e ? `调频：收到 ${n} 个叠影的回声${e ? `，${e} 处人声回声` : ''}` : '调频：只有杂音');
  }

  // ═════════════════════════════ 对白 / d20 ═════════════════════════════
  /** 对白存在且 require_flags 满足 */
  canStartDialogue(id: string): boolean { const d = DATA.dialogues[id]; return !!d && DialogueRunner.canStart(d, this.state); }

  /**
   * NPC 该播哪段（npc_variants.ts）：rule 是第二章规则表结果，fallback 是地图 / 导演给的默认对白。
   * 主线优先；落到闲聊时按当前操作角色查 npc_variants.json。
   */
  pickNpcLine(ids: string[], rule: string | null, fallback: string): NpcPick {
    return pickNpcDialogue({
      ids, rule, fallback, char: this.active.id, variants: DATA.npc_variants,
      hasFlag: (f) => this.state.hasFlag(f), seen: (d) => !!this.state.getVar(`seen_${d}`),
      canStart: (d) => this.canStartDialogue(d), dialogue: (d) => DATA.dialogues[d], hooked: NPC_HOOKED_DIALOGUES,
    });
  }

  /** opts.variant：NPC 闲聊变体（值是这个 NPC 的 ID 列表），写了队友说话、队友不在队伍里的句子跳过；整段都被跳过时返回 false */
  startDialogue(id: string, onEnd?: () => void, opts: { variant?: string[] } = {}): boolean {
    const def = DATA.dialogues[id];
    if (!def) { console.warn(`[dialogue] 没有对白 ${id}`); return false; }
    if (!DialogueRunner.canStart(def, this.state)) return false;
    const party = this.members.map((m) => m.id);
    const npcIds = opts.variant;
    const skip = npcIds ? (n: DialogueNode) => shouldSkipNode(n, party, (sp) => !!DATA.characters[sp], npcIds) : undefined;
    const runner = new DialogueRunner(id, def, this.state, skip);
    if (runner.view().kind === 'end') return false;
    this.setBike(false);
    this.cameraUp = false;
    if (CONTENT_EXPLORE[id]) this.explore(CONTENT_EXPLORE[id]);
    this.modals.push(new DialogueModal(this.modals, runner, {
      speakerName: (sp) => speakerLabel(sp, id, this.state.hasFlag('flag_ch2_start')),
      portrait: (sp, np) => this.portraitLook(sp, np),
      onCheck: (check, done) => this.openCheck(check, done),
      onLine: (sp, name, text) => this.dlog.line(sp, name, text),
      onChoice: (opts, i) => this.dlog.choice(opts, i),
      onNode: (n) => ezraLine(this, id, n),
      onEnd: () => {
        ezraLine(this, id, null);
        this.state.setVar(`seen_${id}`, 1);
        this.debug.dirty();
        onEnd?.();
        this.director.onDialogueEnd(id);
      },
    }));
    return true;
  }

  /** 播放对白并等它结束；不存在或条件不满足时立即返回 false */
  playDialogue(id: string, opts: { variant?: string[] } = {}): Promise<boolean> {
    return new Promise((resolve) => { if (!this.startDialogue(id, () => resolve(true), opts)) resolve(false); });
  }

  /** 播放单句旁白并等它结束 */
  sayAsync(text: string, speaker = 'narrator'): Promise<void> {
    return new Promise((resolve) => this.say(text, speaker, resolve));
  }

  /** 单句旁白（调查对象的 text） */
  say(text: string, speaker = 'narrator', onEnd?: () => void): void {
    const def: DialogueDef = { start: 'n', nodes: { n: { speaker, text, next: null } } };
    this.modals.push(new DialogueModal(this.modals, new DialogueRunner('dlg_inline', def, this.state), {
      // 调查变体（by_char）、自言自语等单句也有说话人：名字和头像跟正式对白一样查（NPC 也有）
      speakerName: (sp) => speakerLabel(sp, null, this.state.hasFlag('flag_ch2_start')),
      portrait: (sp) => this.portraitLook(sp),
      onCheck: () => undefined, onEnd: () => onEnd?.(),
      onLine: (sp, name, t) => this.dlog.line(sp, name, t),
    }));
  }

  checkContext(): CheckContext {
    return {
      stats: Object.fromEntries(Object.entries(DATA.characters).map(([k, c]) => [k, c.stats])) as Record<string, Record<StatId, number>>,
      names: Object.fromEntries(Object.entries(DATA.characters).map(([k, c]) => [k, c.name])),
      hasFlag: (f) => this.state.hasFlag(f),
      itemCount: (i) => this.state.itemCount(i),
      hasClue: (c) => this.state.hasClue(c),
      marked: this.markedTargets,
      marker: 'char_theo',
      bonus_cap: TU.d20.bonus_cap,
      stat_offset: TU.d20.stat_offset,
      mark_bonus: DATA.abilities.ability_mark.dc_bonus_for_teammate,
      getVar: (id) => this.state.getVar(id),
      // ch2 §5.2：雷恩头痛 ≥ 80 的场景惩罚（在场即扣）；她自己出面的"对话类 −2"并成同一次
      penaltyActive: (p) => {
        if (p.when !== 'strain_wren_ge') return false;
        const wr = this.wren;
        return !!wr && wr.layer === this.active.layer && wr.strain >= (p.value ?? this.strainT.severe);
      },
      selfPenalty: (sp) => {
        const wr = this.wren;
        return sp === 'char_wren' && wr && wr.strain >= this.strainT.severe ? { when: 'strain_wren_ge', value: this.strainT.severe, delta: -2 } : null;
      },
    };
  }

  private openCheck(check: DialogueCheck, done: (r: 'success' | 'fail' | 'crit') => void): void {
    const ctx = this.checkContext();
    const ids = eligibleSpeakers(check, this.members.map((m) => m.id));
    const statName: Record<string, string> = { stat_nerve: '胆量', stat_speech: '口才', stat_wits: '机灵', stat_agility: '身手' };
    // 用户裁决 2026-12-17 Q-8：check_fenn 的"选谁出面"——选中的人走出躲藏点，站着没躲的其他人才算暴露（机制 §5.2、§4.3.2）。
    // 每个候选的成功率按"他出面时的暴露数"算；掷骰前先结算出面
    const fenn = check.id === 'check_fenn' && this.ch2live?.fennPick ? this.ch2live : null;
    const ctxFor = (id: string): CheckContext => {
      const n = fenn?.fennExposedIf(id);
      return n == null ? ctx : { ...ctx, getVar: (v) => (v === 'var_ch2_fenn_exposed' ? n : ctx.getVar?.(v)) };
    };
    this.modals.push(new CheckModal(this.modals, {
      title: `d20 检定 · ${statName[check.stat] ?? check.stat} · DC ${check.dc}`,
      prompt: fenn ? FENN_FACE_PROMPT : undefined,
      foot: fenn && (this.wren?.strain ?? 0) >= this.strainT.severe ? FENN_STRAIN_NOTE : undefined,
      candidates: ids.map((id) => ({ id, name: DATA.characters[id]?.name ?? id, preview: previewCheck(check, id, ctxFor(id)) })),
      defaultIndex: Math.max(0, ids.indexOf(this.active.id)),
      roll: (sp) => { fenn?.fennFace(sp); return rollCheck(check, sp, ctx, this.rng); },
      animTime: TU.d20.roll_anim_time,
      labelOf: (l) => bonusLabel(l, (id) => DATA.flags[id]?.desc ?? DATA.items[id]?.name ?? DATA.clues[id]?.title),
      onDone: (r) => {
        const cid = check.id ?? 'check_unnamed';
        this.state.setVar(`${cid}_result`, r.result);
        if (check.mark_target && r.bonuses.some((b) => b.label.startsWith('mark:'))) { this.markedTargets.delete(check.mark_target); this.state.setVar(`ev_mark_used_${check.mark_target}`, 1); } // 用掉即消失（记进存档，读档时不再补回）
        // Q-8（剧情定稿 B.2）：check_fenn 掷完、费恩回话之前，播出面那个人的两句应付台词（过 / 没过共用）
        const face = fenn ? fennFaceDialogue(this.state.getVar('ch2_fenn_face')) : null;
        if (face && this.startDialogue(face, () => done(r.result))) return;
        done(r.result);
      },
    }));
  }

  // ═════════════════════════════ EffectHost ═════════════════════════════
  setObjectState(map: string | undefined, object: string, st: string): void {
    if (!map || map === this.world?.id) this.world?.setObj(object, { state: st }, this.viewLayer);
    else this.state.setObjectDiff(map, object, { ...(this.state.objectDiff(map, object) ?? {}), state: st });
  }
  setPartyMode(char: string, mode: string): void {
    const m = this.members.find((x) => x.id === char);
    if (m && m !== this.active) m.mode = mode as PartyMode;
  }
  /** phone：电话亭听筒里的录音（D2），不受对讲机静音影响，字幕用 ☎ */
  /** pa = 池厅的广播（不是对讲机，静音了也听得见）；quiet = 剧情里说的，不引来叠影 */
  radio(id: string, opts: { phone?: boolean; pa?: boolean; quiet?: boolean } = {}): void {
    const r = DATA.radio[id];
    if (!r) { console.warn(`[radio] 没有消息 ${id}`); return; }
    if (CONTENT_EXPLORE[id]) this.explore(CONTENT_EXPLORE[id]);
    if (!opts.pa && radioDeferred(this.radioMuted || this.now < this.walkieMuteUntil, r.channel, !!opts.phone)) { this.radioQueue.push(id); this.hud.toast('🔇 对讲机有新消息'); return; }
    const a = this.active;
    const nearGate = [...(this.world?.objects.values() ?? [])].some((o) => o.def.type === 'gate' && Math.hypot(o.def.x - a.x, o.def.y - a.y) <= TU.radio.clear_radius_tiles * TILE);
    const garble = r.garble === 'always' || (r.garble === 'auto' && a.layer === 'layer_dark' && !nearGate);
    const text = r.lines.map((l) => (garble ? [...l].map((c) => (this.rng() < TU.radio.garble_ratio ? '▒' : c)).join('') : l)).join(' ');
    const rname = DATA.characters[r.speaker]?.name ?? DATA.speakers[r.speaker]?.name ?? r.speaker;
    this.hud.subtitle(opts.pa ? `📢 广播：${text}` : `${opts.phone ? '☎' : '📻'} ${rname}：${text}`, TU.radio.sec_per_line * r.lines.length);
    this.dlog.radio(r.speaker, rname, text);
    this.audio?.radio(r.channel, TU.radio.sec_per_line * r.lines.length, garble);
    // 合唱叫名字期间对讲机本来就锁着（radio_lock），来电不再在当前角色处发声波（云端测试 R-3：天桥离巡逻线 64 px，偶尔被听到 → 合唱重来）
    r.give?.forEach((g) => this.state.give(g));
    if (opts.pa || opts.quiet) return;
    if (a.layer === 'layer_dark' && !this.ch2live.radioLocked) this.noise.emit(a.x, a.y, 'layer_dark', r.channel === 'whisper' ? TU.noise.radio_whisper : TU.noise.radio_in, 'radio');
  }
  /** checkpoint：追逐开始的检查点（第 5 段 cp_bridge_chase，地图 on_finish 给的；以前忽略了，被抓回的是追逐之前的检查点） */
  scriptedChase(ids: string[], checkpoint?: string): void {
    if (checkpoint) this.setCheckpoint(checkpoint);
    const retry = (this.checkpoint && (this.state.d.assist[this.checkpoint.id] ?? 0) > 0);
    for (const m of this.monsters) if (ids.includes(m.id)) m.brain.startScriptedChase(retry ? TU.scripted_chase.retry_speed : TU.scripted_chase.speed);
  }
  checkpointEffect(id: string): void { this.setCheckpoint(id); }

  // ═════════════════════════════ 菜单 ═════════════════════════════
  /** 标题画面、没有地图时不开对话记录/地图 */
  canOpenOverlay(): boolean {
    return !!this.world && !this.modals.stack.some((m) => m.el.classList.contains('title'));
  }

  openLog(): void {
    this.modals.push(new LogModal(this.modals, this.dlog, (sp) => this.portraitLook(sp)));
  }

  openMap(): void {
    if (!this.world) return;
    const t = this.guideTarget();
    this.modals.push(new SketchMapModal(this.modals, {
      curMap: this.world.id, dark: this.active.layer === 'layer_dark', player: { x: this.active.x, y: this.active.y },
      visited: new Set([...this.visitedMaps, this.world.id]), target: t ? { map: t.map, object: t.object } : null,
      maps: allParsed(), edges: allEdges(), layout: overviewLayout(this.world.id), name: displayName,
    }));
  }

  /** 触屏按钮的情境（GDD §11 #57）：只显示现在用得上的按钮 */
  private updateTouch(): void {
    if (!this.touch.active) return;
    const top = this.modals.top;
    let mode: TouchMode = 'play';
    if (top) mode = top instanceof DialogueModal ? 'dialog' : 'menu';
    else if (!this.world || this.cutscene > 0 || this.transitioning) mode = 'hidden';
    else if (this.cameraUp || this.aim || this.empAim || this.empChannel) mode = 'aim';
    const a = this.world ? this.active : null;
    const P = TU.peek;
    const nearGate = !!a && !!this.world && [...this.world.objects.values()].some((o) => o.def.type === 'gate' && o.s.state !== 'closed' && Math.hypot(o.def.x - a.x, o.def.y - a.y) <= P.radius_tiles * TILE);
    const ab = a?.def.ability;
    this.touch.setContext({
      mode,
      flashlight: !!a && !!a.def.has_flashlight && !a.flashlightLent,
      camera: !!a && this.state.itemCount('item_dad_camera') > 0 && a.layer === 'layer_real',
      ability: ab ? ({ ability_mark: '标记', ability_tune: '调频', ability_slingshot: '弹弓', ability_emp: '干扰', ability_crowbar: '撬棍' } as Record<string, string>)[ab] ?? '能力' : null,
      peek: nearGate || !!this.peek,
      bike: !!a && a.layer === 'layer_real' && !!this.world?.outdoor && !this.bikeLeft,
      onBike: !!a?.onBike,
      wait: this.members.length > 1,
      // 12-16 实机测试 P-21：键盘 V 在有人待命时开对讲机菜单（第 5 段 E2 叫菲利克斯打铃、开关灯、叫回来），触屏按钮以前只在静音 / 有排队时显示，手机上没有入口
      radio: touchRadioVisible(this.radioMuted, this.radioQueue.length, this.waitingMembers().length),
      target: this.candidate ? (this.candidate.o.def.type === 'inspect' ? 'lens' : 'hand') : null,
      back: !top && (this.aim || this.empAim || this.empChannel) ? '取消' : undefined,
      noConfirm: !top && !!this.empChannel,
    });
  }

  /** 第三章坐皮卡去北岭，自行车没带 */
  private get bikeLeft(): boolean { return this.state.hasFlag('flag_ch3_departed'); }

  /** 悬浮小地图（GDD §11 #56）：有地图、HUD 可见、没有菜单/过场/切图时显示 */
  private updateMinimap(dt: number): void {
    const shown = !!this.world && this.hud.visible && !this.modals.open && this.cutscene <= 0 && !this.transitioning && !this.cameraUp && !this.aim;
    this.minimap.setShown(shown);
    this.keyGuide.setShown(shown && !this.hud.touchKeys);
    if (!shown || !this.minimap.on) return;
    const m = allParsed().get(this.world!.id);
    if (!m) return;
    const t = this.guideTarget();
    const gp = guidePoint(this.world!.id, t, (f) => this.state.hasFlag(f));
    this.minimap.update(dt, {
      map: m, dark: this.viewLayer === 'layer_dark', player: { x: this.active.x, y: this.active.y },
      guide: gp ? { x: gp.x, y: gp.y, kind: gp.kind, label: gp.label } : null,
      exits: allEdges().filter((e) => e.from === m.id), name: displayName, visited: this.visitedMaps,
    });
    // 角色走到小地图底下（手机横屏贴着右墙时）：小地图变淡，看得见自己
    const root = document.getElementById('ui')?.getBoundingClientRect(), r = this.minimap.el.getBoundingClientRect(), v = this.cameras.main.worldView;
    if (!root?.width || !v.width) return;
    const x = root.left + ((this.active.x - v.x) / v.width) * root.width, foot = root.top + ((this.active.y + px(8) - v.y) / v.height) * root.height, tall = (this.active.height / v.height) * root.height;
    this.minimap.el.classList.toggle('faint', x > r.left - 8 && x < r.right + 8 && foot > r.top && foot - tall < r.bottom);
  }

  /** 目标指引箭头（GDD §11 #46）：屏幕边缘指向目标；目标在别的地图时指向出口；靠近后消失 */
  private drawGuideArrow(g: Phaser.GameObjects.Graphics): void {
    if (!this.guideOn || !this.world || this.cutscene > 0 || this.cameraUp || this.aim || this.transitioning) return;
    const t = this.guideTarget();
    const gp = guidePoint(this.world.id, t, (f) => this.state.hasFlag(f));
    if (!gp) return;
    const a = this.active;
    const dist = Math.hypot(gp.x - a.x, gp.y - a.y);
    if (dist < (gp.kind === 'exit' ? px(24) : px(40))) return;
    const cam = this.cameras.main;
    const v = cam.worldView;
    const p = arrowPlacement({ x: v.x, y: v.y, w: v.width, h: v.height }, { x: a.x, y: a.y - px(8) }, { x: gp.x, y: gp.y }, px(9));
    if (!p.onScreen) {
      // 别压在左上角队伍栏 / 右上角目标栏下面：沿着所在的边滑出去
      const W = v.width, Hh = v.height;
      const hudRects = this.hudRects(W);
      for (const r of hudRects) {
        if (p.x < r.x0 || p.x > r.x1 || p.y < r.y0 || p.y > r.y1) continue;
        const onTop = p.y <= px(12), onSide = p.x <= px(12) || p.x >= W - px(12);
        if (onSide) p.y = r.y1 + px(6);
        else if (onTop) p.x = r.x0 <= 0 ? r.x1 + px(6) : r.x0 - px(6);
        p.y = Math.min(p.y, Hh - px(9));
      }
    }
    const bob = Math.sin(this.time.now / 180) * px(1.5);
    const col = gp.kind === 'exit' ? 0xffe080 : 0xffd84a;
    const fade = Math.min(1, (dist - px(30)) / px(40));
    if (p.onScreen) {
      // 目标在屏幕里：头顶一个朝下的小箭头
      const x = Math.round(p.x), y = Math.round(p.y - px(18) + bob * 2);
      g.fillStyle(0x000000, 0.7 * fade).fillTriangle(x - px(7), y - px(5), x + px(7), y - px(5), x, y + px(6));
      g.fillStyle(col, 0.95 * fade).fillTriangle(x - px(5.5), y - px(4), x + px(5.5), y - px(4), x, y + px(4.5));
      // 目标脚下一圈呼吸光环
      const ring = (this.time.now / 900) % 1;
      g.lineStyle(px(1), col, 0.8 * (1 - ring) * fade).strokeEllipse(Math.round(p.x), Math.round(p.y), px(10 + ring * 10), px(5 + ring * 5));
      return;
    }
    const c = Math.cos(p.angle), s = Math.sin(p.angle);
    const x = p.x + c * bob, y = p.y + s * bob;
    const pulse = 1 + Math.sin(this.time.now / 160) * 0.15;
    const A = px(9) * pulse, B = px(5) * pulse, C = px(7) * pulse;
    const tip = { x: x + c * A, y: y + s * A };
    const l = { x: x - c * B - s * C, y: y - s * B + c * C };
    const r = { x: x - c * B + s * C, y: y - s * B - c * C };
    const o = px(1.5);
    g.fillStyle(0x000000, 0.7 * fade).fillTriangle(tip.x + c * o * 1.5, tip.y + s * o * 1.5, l.x - (c + s) * o, l.y + (c - s) * o, r.x + (s - c) * o, r.y - (s + c) * o);
    g.fillStyle(col, 0.95 * fade).fillTriangle(tip.x, tip.y, l.x, l.y, r.x, r.y);
  }

  private portraitUrls = new Map<string, string>();
  /** 左上队伍栏、右上地名/目标栏在画面上占的区域（游戏像素） */
  /** 队伍栏底边（视野坐标 0..VIEW_H）：读 DOM；读不到时按圆标一行估 */
  private partyBottomY(): number {
    const root = document.getElementById('ui')?.getBoundingClientRect();
    const r = this.hud.partyEl.getBoundingClientRect();
    if (!root || !root.height || !r.height) return px(24);
    return ((r.bottom - root.top) / root.height) * VIEW_H;
  }

  /** 表盘的上沿：当前角色是最左边那个时，他的名字正好写在表盘的位置，往下让一行 */
  private dialTopY(): number {
    const y = this.partyBottomY() + px(2), root = document.getElementById('ui')?.getBoundingClientRect();
    const nm = this.members[0] === this.active ? this.hud.partyEl.querySelector('.hud-chip.active .nm')?.getBoundingClientRect() : undefined;
    return root?.height && nm?.height ? Math.max(y, ((nm.bottom - root.top) / root.height) * VIEW_H + px(1)) : y;
  }

  private hudRects(W: number): { x0: number; y0: number; x1: number; y1: number }[] {
    const root = document.getElementById('ui')?.getBoundingClientRect();
    const out: { x0: number; y0: number; x1: number; y1: number }[] = [];
    // 读不到 DOM 时的估计：队伍圆标一行（5 人约 80×24，含当前角色名字和验电器表盘再往下 26）、右上角目标
    if (!root || !root.width) return [{ x0: 0, y0: 0, x1: px(84), y1: px(50) }, { x0: W - px(120), y0: 0, x1: W, y1: px(26) }];
    const k = W / root.width;
    for (const sel of ['.hud-party', '.hud-top', '.hud-minimap:not(.hidden)']) {
      const r = document.querySelector(sel)?.getBoundingClientRect();
      if (r && r.width) out.push({ x0: (r.left - root.left) * k - px(4), y0: (r.top - root.top) * k - px(4), x1: (r.right - root.left) * k + px(4), y1: (r.bottom - root.top) * k + px(4) });
    }
    return out;
  }

  /** 说话人的头像（第 0 帧转 data URL）：对白节点写的 portrait → characters.json → 对白文件 speakers；都没有图才是色块 */
  portraitLook(sp: string, nodePortrait?: string | null): PortraitLook {
    const key = portraitKey(sp, nodePortrait, (k) => this.textures.exists(k));
    const color = PORTRAIT[sp] ?? '#555';
    if (!key || !this.textures.exists(key)) return { color };
    const smooth = portraitSmooth(this.textures.getFrame(key, 0)?.cutWidth ?? 0);
    let url = this.portraitUrls.get(key);
    if (url === undefined) {
      // 图集的 blob 地址加载后就失效了：把第 0 帧（neutral）画到小画布上转成 data URL
      url = '';
      try {
        const fr = this.textures.getFrame(key, 0) ?? this.textures.getFrame(key);
        const cv = document.createElement('canvas');
        cv.width = fr.cutWidth; cv.height = fr.cutHeight;
        cv.getContext('2d')!.drawImage(fr.source.image as CanvasImageSource, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, 0, 0, fr.cutWidth, fr.cutHeight);
        url = cv.toDataURL();
      } catch (e) { console.warn('[log] 头像转换失败', key, e); }
      this.portraitUrls.set(key, url);
    }
    return url ? { url, frames: 1, color, smooth } : { color };
  }

  showTitle(): void {
    this.hud.setVisible(false);
    const m = new ListMenu(this.modals, () => {
      const items: MenuItem[] = [{ label: '新游戏', action: () => this.newGame() }, { label: '选择章节', right: '分章 / 分段测试', action: () => this.openChapterSelect() }];
      for (const slot of SAVE_SLOTS) {
        const s = this.safeRead(slot);
        items.push({ label: slot === 'auto' ? '继续（自动存档）' : `读档 ${slot}`, right: s ? `${displayName(s.map)} · ${new Date(s.saved_at).toLocaleTimeString()}` : '空', disabled: !s, action: () => { this.hud.setVisible(true); this.loadSlot(s!); } });
      }
      return items;
    }, { title: '', cls: 'title', foot: '↑↓ 选择　E 确定', cancelable: false });
    m.el.querySelector('h2')!.replaceWith(Object.assign(document.createElement('h1'), { textContent: '雾 松 镇' }), Object.assign(document.createElement('div'), { className: 'sub', textContent: '第一章：没有主持人的周六' }));
    this.modals.push(m);
  }

  /** 选择章节：两章开头；"按段开始（测试用）"打开时再列出每章的段落。选中后和新游戏一样从头玩，并写入自动存档 */
  openChapterSelect(): void {
    let segs = readSegmentToggle();
    const go = (fn: () => void) => {
      this.modals.closeAll();
      this.hud.setVisible(true);
      fn();
      // 沿用新游戏的存档逻辑：进图后写一次自动存档（检查点快照）
      this.time.delayedCall(0, () => { try { writeSave('auto', this.buildSave(this.checkpoint?.id ?? null)); } catch (e) { console.warn('[save] 自动存档失败', e); } });
    };
    const start = (e: ChapterEntry, route?: 'A' | 'B') => go(() => {
      if (e.kind === 'chapter') { if (e.chapter === 1) this.director.startNewGame(); else if (e.chapter === 2) jumpToCh2(this, CH2_START_SEGMENT, route); else jumpToCh3(this, CH3_START_SEGMENT, route); }
      else if (e.chapter === 1) jumpToSegment(this, e.key);
      else if (e.chapter === 3) jumpToCh3(this, e.key);
      else jumpToCh2(this, e.key);
    });
    // 第二章从头开始：没有第一章存档，先选第一章的结局（A 相信大人 / B 保守秘密；B 线以前没有入口）
    const pickRoute = (e: ChapterEntry) => {
      const rm: ListMenu = new ListMenu(this.modals, () => [
        { label: '相信大人（A 线）', desc: '第一章结尾支持琼：把事情告诉大人。第 2 段去警局。', action: () => start(e, 'A') },
        { label: '保守秘密（B 线）', desc: '第一章结尾支持西奥：先别告诉任何人。第 2 段在街上被警长拦住。', action: () => start(e, 'B') },
        { label: '返回', action: () => rm.close() },
      ], { title: '第一章的结局', cls: 'chapter-select route-pick', foot: '↑↓ 选择　E 确定　Esc 返回', cancelable: true });
      this.modals.push(rm);
    };
    const menu: ListMenu = new ListMenu(this.modals, () => {
      const items: MenuItem[] = CHAPTERS.map((c) => ({ label: c.label, desc: CHAPTER_DESC[c.chapter], action: () => (c.chapter === 1 ? start(c) : pickRoute(c)) }));
      items.push({ label: `按段开始（测试用）：${segs ? '开' : '关'}`, desc: '在下面列出每章的段落，可以从任意一段开始。', action: () => { segs = !segs; writeSegmentToggle(segs); } });
      if (segs) {
        for (const ch of [1, 2, 3] as const) {
          items.push({ label: `— 第${'一二三'[ch - 1]}章 —`, disabled: true, action: () => {} });
          for (const e of segmentEntries().filter((x) => x.chapter === ch)) items.push({ label: `　${e.label}`, action: () => start(e) });
        }
      }
      items.push({ label: '返回', action: () => menu.close() });
      return items;
    }, { title: '选择章节', cls: 'chapter-select', foot: '↑↓ 选择　E 确定　Esc 返回', cancelable: true });
    this.modals.push(menu);
  }

  safeRead(slot: SaveSlot): SaveData | null {
    try { return readSave(slot); } catch (e) { console.warn(e); return null; }
  }

  private openPause(): void {
    const menu: ListMenu = new ListMenu(this.modals, () => {
      const why = this.canManualSave();
      const items: MenuItem[] = [{ label: '继续', action: () => menu.close() }, { label: '对话记录', right: 'L', action: () => this.openLog() }, { label: '地图', right: 'M', action: () => this.openMap() }];
      if (this.state.hasFlag('flag_clueboard_unlocked')) items.splice(1, 0, { label: this.readyDeductions().length ? '线索板 📌' : '线索板', right: 'C', action: () => { menu.close(); this.openClueBoard(); } });
      items.splice(2, 0, { label: '背包', right: 'I', action: () => { menu.close(); this.openInventory(); } });
      for (const slot of ['1', '2', '3'] as SaveSlot[]) {
        const s = this.safeRead(slot);
        items.push({ label: `存档到 ${slot}`, right: s ? new Date(s.saved_at).toLocaleString() : '空', disabled: !!why, desc: why ?? '', action: () => { writeSave(slot, this.buildSave(this.checkpoint?.id ?? null, true)); this.hud.toast(`已存到槽位 ${slot}`); } });
      }
      for (const slot of SAVE_SLOTS) {
        const s = this.safeRead(slot);
        items.push({ label: `读取 ${slot === 'auto' ? '自动存档' : slot}`, right: s ? displayName(s.map) : '空', disabled: !s, action: () => this.loadSlot(s!) });
      }
      items.push({ label: `目标指引：${this.guideOn ? '开' : '关'}`, desc: '箭头指向当前目标，目标在画面里时头顶有标记', action: () => { this.guideOn = !this.guideOn; writeGuideSetting(this.guideOn); } });
      items.push({ label: `互动提示：${HINT_LABEL[this.hintMode]}`, desc: HINT_DESC[this.hintMode], action: () => { this.hintMode = nextHintMode(this.hintMode); writeHintMode(this.hintMode); } });
      items.push({ label: `制作者彩蛋：${readMetaEggs() ? '开' : '关'}`, desc: '街机榜首留言用"对玩家说"的版本（关掉就只对追上来的人说）', action: () => writeMetaEggs(!readMetaEggs()) });
      items.push({ label: `小地图：${this.minimap.on ? '开' : '关'}`, right: 'N', desc: '右下角的手绘小地图', action: () => { this.minimap.toggle(); } });
      items.push({ label: `按键提示：${this.keyGuide.on ? '开' : '关'}`, desc: '左下角的常用按键提示条（触屏时不显示）', action: () => { this.keyGuide.toggle(); } });
      items.push({ label: '收集册', desc: '探索日志、隐藏照片相册、贴纸', action: () => this.openCollection() });
      items.push({ label: '按键', desc: '改键盘按键（冲突会提示、可恢复默认）；手柄暂不能改', action: () => this.openKeybinds() });
      items.push({ label: '操作说明', desc: '所有按键和触屏按钮', action: () => this.openControls() });
      items.push({ label: `轻松潜行：${this.easyStealth ? '开' : '关'}`, desc: '叠影速度 −20%，声波扩张 −25%', action: () => { this.easyStealth = !this.easyStealth; } });
      items.push({ label: '回到标题', action: () => { this.modals.closeAll(); this.showTitle(); } });
      return items;
    }, { title: '暂停' });
    this.modals.push(menu);
  }

  // ═════════════════════════════ 第二批互动（GDD #64 第二批） ═════════════════════════════
  /** 探索日志记一条（只记第一次）；制作者彩蛋关着时 C 层条目不记。代币来源同时发代币（不受开关影响） */
  /** E16：加载画面看到过制作者提示（localStorage），进游戏后补记 */
  private syncTipSeen(): void { try { if (localStorage.getItem(TIP_SEEN_KEY)) this.explore('loading_tip_seen'); } catch { /* */ } }
  explore(key: string | undefined): void {
    if (!key || !EXPLORE.entries[key]) return;
    const tk = `token_from_${key}`, n = TOKEN_SOURCES[key];
    if (n && !this.state.getVar(tk)) {
      this.state.setVar(tk, 1);
      this.state.setVar(TOKEN_BANK, Number(this.state.getVar(TOKEN_BANK) ?? 0) + n);
      this.hud.toast(`得到 ${n} 枚古斯的代币（后屋的贴纸机收这个）`);
    }
    if (isCreatorKey(key) && !readMetaEggs()) return;
    if (this.state.getVar(exploreVar(key))) return;
    this.state.setVar(exploreVar(key), 1);
    this.debug.dirty();
  }

  /** D3 收音机 */
  private openRadio(o: WObj): void {
    const key = RADIO_DEVICE_LINK[o.def.id] ?? o.def.id;
    const dev = RADIO.devices[key];
    if (!dev) { this.say('收音机沙沙地响着。'); return; }
    this.cameraUp = false;
    const dark = () => this.active.layer === 'layer_dark';
    this.world!.setObj(o.def.id, { state: 'on' }, this.viewLayer);
    this.modals.push(new RadioModal(this.modals, {
      device: dev,
      freq: Number(this.state.getVar(`radio_freq_${key}`) ?? 96.0),
      onStation: (st: Station) => {
        const vk = stationVar(key, st), i = Number(this.state.getVar(vk) ?? 0);
        this.state.setVar(vk, i + 1);
        const id = stationMessage(st, i, dark());
        const r = DATA.radio[id];
        if (!r) return { lines: ['（沙沙……）'] };
        this.explore(st.explore);
        this.dlog.radio(r.speaker, st.name, r.lines.join(' '));
        // 暗面里没有专门变体的台，多叠一句杂音
        const ov = dark() && !st.dark ? DATA.radio[RADIO.dark_overlay[Math.floor(Math.random() * RADIO.dark_overlay.length)]]?.lines.join(' ') : undefined;
        if (st.cue) this.audio?.play('ui_confirm', { bus: 'ui' });
        return { lines: r.lines, overlay: ov };
      },
      staticHint: (i) => RADIO.static_hints[i % RADIO.static_hints.length],
      onClose: (f) => { this.state.setVar(`radio_freq_${key}`, f); },
    }));
  }

  /** E14 贴纸机：固定顺序，一枚代币一张 */
  private useStickerMachine(o: WObj): void {
    const T = EXTRAS.e14_sticker_machine;
    const n = Number(this.state.getVar(STICKER_VAR) ?? 0), bank = Number(this.state.getVar(TOKEN_BANK) ?? 0);
    const r = stickerInsert(n, this.state.itemCount('item_arcade_token') > 0, bank);
    if (r.kind === 'done') { this.say(T.done); return; }
    if (r.kind === 'no_token') { this.say(n === 0 ? `${T.inspect_text}\n${T.need_token}` : T.need_token); return; }
    if (r.useItem) this.state.removeItem('item_arcade_token'); else this.state.setVar(TOKEN_BANK, bank - 1);
    this.state.setVar(STICKER_VAR, n + 1);
    if (n === 0) this.explore('sticker_1');
    if (r.last) this.explore('sticker_all');
    this.world!.setObj(o.def.id, { state: 'dispense' }, this.viewLayer);
    this.time.delayedCall(1200, () => this.world?.obj(o.def.id) && this.world.setObj(o.def.id, { state: 'on' }, this.viewLayer));
    this.audio?.play('ui_confirm', { bus: 'ui' });
    this.say(`${T.insert}\n得到贴纸：${r.sticker.name}。${r.sticker.text}${r.last ? `\n${T.all_collected_note}` : ''}`);
  }

  /** 收集册：探索日志 / 相册 / 贴纸 */
  private openCollection(): void {
    const creator = readMetaEggs();
    const rows = exploreRows((k) => !!this.state.getVar(exploreVar(k)), creator);
    const devd = PHOTO_SECRET_IDS.filter((id) => this.state.getVar(`ps_dev_${id}`)).length;
    const nSt = Number(this.state.getVar(STICKER_VAR) ?? 0);
    const menu: ListMenu = new ListMenu(this.modals, () => [
      { label: '探索日志', right: `${rows.filter((r) => r.found).length} / ${rows.length}`, action: () => this.openExploreLog() },
      { label: '相册', right: `${devd} / ${PHOTO_SECRET_IDS.length}`, action: () => this.openAlbum() },
      { label: '贴纸', right: `${nSt} / ${STICKERS.length}`, desc: `手里的代币：${this.state.itemCount('item_arcade_token') + Number(this.state.getVar(TOKEN_BANK) ?? 0)} 枚`, action: () => this.openStickers() },
    ], { title: '收集册' });
    this.modals.push(menu);
  }
  private openExploreLog(): void {
    const GROUP: Record<string, string> = { egg: '彩蛋', hidden: '隐藏', radio: '收音机', tv: '电视', photo: '照片', sticker: '贴纸' };
    const rows = exploreRows((k) => !!this.state.getVar(exploreVar(k)), readMetaEggs());
    this.modals.push(new ListMenu(this.modals, () => rows.map((r) => ({ label: r.found ? r.e.title : '？？？', right: GROUP[r.e.group] ?? '', desc: r.found ? r.e.text : '还没发现。', disabled: !r.found } as MenuItem)),
      { title: `探索日志　${rows.filter((r) => r.found).length} / ${rows.length}` }));
  }
  private openAlbum(): void {
    const items = (): MenuItem[] => {
      const list: MenuItem[] = PHOTO_SECRET_IDS.map((id) => {
        const ok = !!this.state.getVar(`ps_dev_${id}`), shot = !!this.state.getVar(psShotVar(id));
        const t = PHOTO_SECRETS.photo_secrets[PHOTO_SECRET_LINK[id].text];
        return { label: ok ? t?.title ?? id : shot ? '（冲洗中）' : '？？？', desc: ok ? t?.caption : shot ? '换个地方，哈维就冲好了。' : '举起相机，取景框里有时能看见别的东西。', image: ok ? PHOTO_SECRET_LINK[id].image : null };
      });
      if (PHOTO_SECRET_IDS.every((id) => this.state.getVar(`ps_dev_${id}`))) list.push({ label: PHOTO_SECRETS.set_bonus.title, desc: PHOTO_SECRETS.set_bonus.caption });
      return list;
    };
    this.modals.push(new ListMenu(this.modals, items, { title: '相册（隐藏照片）' }));
  }
  private openStickers(): void {
    const n = Number(this.state.getVar(STICKER_VAR) ?? 0);
    this.modals.push(new ListMenu(this.modals, () => STICKERS.map((st, i) => {
      const got = i < n, art = STICKER_ART[st.n] ?? {};
      return { label: got ? `${st.n}. ${st.name}` : `${st.n}. ？？？`, desc: got ? st.text : '贴纸机按顺序吐，一枚代币一张。', imageUrl: got && art.icon ? assetUrl(`icons/${art.icon}.png`) : undefined, mascotFrame: got && art.mascot ? MASCOT_FRAMES.indexOf(art.mascot) : undefined } as MenuItem;
    }), { title: `贴纸　${n} / ${STICKERS.length}` }));
  }

  /** E15：第一章完之后的片尾预告（制作者彩蛋）：黑屏等 10 秒或按任意键，出一行字 3 秒 */
  async endTeaser(): Promise<void> {
    if (!readMetaEggs()) return;
    const t0 = this.now;
    this.hud.card(' ', '#000'); // 保持黑屏
    await new Promise<void>((resolve) => {
      // 很快的轻按也要算：直接听 keydown / pointerdown，不靠逐帧轮询
      let poked = false;
      const poke = () => { if (this.now - t0 > 0.5) poked = true; };
      window.addEventListener('keydown', poke); window.addEventListener('pointerdown', poke);
      const tick = () => {
        if (this.now - t0 < 10 && !poked) return;
        ev.remove(); window.removeEventListener('keydown', poke); window.removeEventListener('pointerdown', poke); resolve();
      };
      const ev = this.time.addEvent({ delay: 50, loop: true, callback: tick });
    });
    this.explore('ch1_end_teaser');
    await this.titleCard(EXTRAS.e15_ch1_teaser.text, 3.5);
  }

  private openKeybinds(): void {
    this.modals.push(new KeybindMenu(this.modals, {
      defaults: DATA.bindings.keyboard,
      get: () => this.inp.keyboard,
      set: (b: Binds) => { this.inp.rebind(b); setCurrentBinds(b); writeSavedBinds(DATA.bindings.keyboard, b); this.keyGuide.refresh(); },
      nameOf: (e) => nameForKeyCode(Phaser.Input.Keyboard.KeyCodes as Record<string, number>, e.keyCode),
    }));
  }

  private openControls(): void {
    const touch = this.hud.touchKeys;
    // Q-10：最后一次输入是手柄时按手柄键位显示
    const pad = !touch && this.inp.lastDevice === 'gamepad';
    this.modals.push(new ListMenu(this.modals, () => CONTROLS().map(([k, t, what, p]) => ({ label: touch ? t : pad ? p : k, right: what } as MenuItem)), { title: touch ? '操作说明（触屏）' : pad ? '操作说明（手柄）' : '操作说明（键盘）', foot: touch ? '点 返回 关闭' : pad ? 'B 关闭　长按 = 按住约半秒' : 'Esc 关闭　手柄：左摇杆移动，A 互动，Start 暂停' }));
  }

  private openInventory(): void {
    const menu = new ListMenu(this.modals, () => Object.entries(this.state.d.inventory.items).filter(([id]) => !(DATA.items[id] as { hidden_in_ui?: boolean } | undefined)?.hidden_in_ui).map(([id, n]) => {
      const d = DATA.items[id];
      const eq = this.state.d.inventory.equipped_spell_card;
      return {
        label: d?.name ?? id,
        right: d?.category === 'spell_card' ? `挡在手电前：${eq ? DATA.symbols[eq]?.name ?? eq : '无'}` : d?.category === 'consumable' ? `×${n}` : '',
        desc: d?.desc ?? '',
        action: d?.use?.type === 'swap_battery' ? () => { menu.close(); this.startBatterySwap(); }
          : d?.use?.type === 'reduce_strain' ? () => { menu.close(); this.drinkSoda(); }
          : d?.category === 'spell_card' ? () => {
            const subs = d.sub_cards ?? [];
            const i = eq ? subs.indexOf(eq) : -1;
            this.state.d.inventory.equipped_spell_card = i + 1 < subs.length ? subs[i + 1] : null;
          } : undefined,
      } as MenuItem;
    }), { title: '背包（全队共享）', foot: '↑↓ 选择　E 使用 / 装备　Esc 关闭' });
    this.modals.push(menu);
  }

  openClueBoard(): void {
    if (!this.state.hasFlag('flag_clueboard_unlocked')) { this.hud.toast('线索板还没解锁'); return; }
    // 用 C 键 / 暂停菜单打开也算看过后屋那块板：它的"!"只在它是当前目标时才亮（云端测试 A-10）
    if (!this.state.getVar(CLUEBOARD_OPENED)) this.state.setVar(CLUEBOARD_OPENED, 1);
    // 选中顺序有意义（红线按顺序连），所以用数组
    const picked: string[] = [];
    const NUM = ['①', '②', '③', '④'];
    const titleOf = (id: string): string => id.startsWith('deduce_') ? DATA.deductions[id]?.title ?? id : id.startsWith('item_') ? DATA.items[id]?.name ?? id : this.state.clueDetail(id).title;
    let hintNote = '';
    const title = (): string => this.readyDeductions().length ? '线索板 · 📌 有线索能连起来了' : '线索板';
    const menu: ListMenu = new ListMenu(this.modals, () => {
      const ready = this.readyDeductions();
      const chain = picked.map((id, i) => `${NUM[i]} ${titleOf(id)}`).join('\n   ┃ 红线\n');
      const items: MenuItem[] = [
        {
          label: picked.length >= 2 ? `【连线】把 ${picked.length} 张卡连起来 ←` : `【连线】${picked.length ? '再选至少 1 张' : '先在下面选 2–4 张卡'}`,
          disabled: picked.length < 2,
          desc: picked.length ? `现在的红线：\n${chain}` : '依次选 2–4 张卡（E 选中，再按一次取消），选好后回到这一项确认。',
          action: () => { this.tryDeduce([...picked]); picked.length = 0; hintNote = ''; menu.setTitle(title()); },
        },
      ];
      if (ready.length) items.push({
        label: '【想不通？】看看以斯拉会怎么想',
        right: `提示 ${Math.min(3, this.deduceHintTier(ready[0]) + 1)}/3`,
        desc: hintNote || '给一条提示。多看几次会越来越直白。',
        action: () => { hintNote = this.nextDeduceHint(ready[0]); },
      });
      items.push(...this.clueCards().map((id) => {
        const isDed = id.startsWith('deduce_');
        const isItem = id.startsWith('item_');
        const c = isDed ? { title: DATA.deductions[id]?.title ?? id, summary: '推论', detail: '' } : isItem ? { title: DATA.items[id].name, summary: '资料', detail: DATA.items[id].desc } : this.state.clueDetail(id);
        const type = isDed ? '推论' : isItem ? '资料' : ({ testimony: '证词', evidence: '物证', photo: '照片', symbol: '符号', reference: '资料', deduction: '推论' } as Record<string, string>)[DATA.clues[id]?.type ?? ''] ?? '';
        const n = picked.indexOf(id);
        const isNew = !this.seenCards.has(id);
        return {
          label: `${n >= 0 ? NUM[n] + ' ' : ''}${c.title}${isNew ? ' ·新' : ''}`, right: type, picked: n >= 0,
          image: isDed ? null : isItem ? (DATA.items[id] as { card_image?: string }).card_image : DATA.clues[id]?.image,
          desc: [c.summary, c.detail].filter(Boolean).join('\n'),
          action: () => { if (n >= 0) picked.splice(n, 1); else if (picked.length < 4) picked.push(id); else this.hud.toast('最多连 4 张'); },
        } as MenuItem;
      }));
      return items;
    }, {
      title: title(),
      foot: '↑↓ 选择　E 选中/取消（编号是红线顺序）　选【连线】确认　Esc 关闭',
      cls: 'clueboard',
      onCancel: () => { for (const id of this.clueCards()) this.seenCards.add(id); },
    });
    menu.sel = 0;
    this.modals.push(menu);
    this.hud.setClueBadge(false);
  }

  /** 线索板上现有的卡（线索 + 资料类道具 + 已得出的推论） */
  private clueCards(): string[] {
    return [
      ...this.state.d.clues,
      ...Object.keys(this.state.d.inventory.items).filter((i) => DATA.items[i]?.clue_card),
      ...this.state.d.deductions,
    ];
  }

  /** 卡已经凑齐、但还没想通的推论 */
  readyDeductions(): string[] {
    const have = new Set(this.clueCards());
    return Object.entries(DATA.deductions)
      .filter(([id, d]) => !this.state.d.deductions.includes(id) && d.inputs.every((i) => have.has(i)))
      .sort(([, a], [, b]) => Number(!!a.optional) - Number(!!b.optional))
      .map(([id]) => id);
  }

  private deduceHintTier(id: string): number { return this.state.d.hints[id]?.tier ?? 0; }

  private nextDeduceHint(id: string): string {
    const hs = (DATA.deductions[id] as { hints?: string[] }).hints ?? [];
    if (!hs.length) return '再翻翻手上的卡，哪几张说的是同一件事？';
    const h = (this.state.d.hints[id] ??= { tier: 0, last_at: 0, started_at: this.playTime });
    const text = hs[Math.min(h.tier, hs.length - 1)];
    h.tier = Math.min(h.tier + 1, hs.length - 1);
    h.last_at = this.playTime;
    return `💭 ${text}`;
  }

  /** 每秒查一次：有新的推论凑齐了卡，就提醒去线索板（GDD #61） */
  private checkClueReady(): void {
    if (!this.state.hasFlag('flag_clueboard_unlocked')) { this.hud.setClueBadge(false); return; }
    const ready = this.readyDeductions();
    const fresh = ready.filter((id) => !this.announcedReady.has(id));
    // Q-13：第 6 段看挂历之前不弹（也不记为已提示，看过挂历再弹）
    if (fresh.length && !this.modals.open && this.cutscene <= 0 && !this.transitioning && !clueReadyMuted((f) => this.state.hasFlag(f))) {
      fresh.forEach((id) => this.announcedReady.add(id));
      this.hud.toast(`📌 线索好像能连起来了——按 ${this.clueKeyName()} 打开线索板`);
    }
    this.hud.setClueBadge(ready.length > 0);
  }

  /** 站着发呆时队友插一句（GDD #61）：只在现实层、地图上没有叠影、没有过场时 */
  private updateIdleQuip(dt: number): void {
    const a = this.active;
    const moved = Math.hypot(a.x - this.idlePos.x, a.y - this.idlePos.y) > 1;
    this.idlePos = { x: a.x, y: a.y };
    this.idleGap = Math.max(0, this.idleGap - dt);
    const calm = this.cutscene <= 0 && !this.cameraUp && !this.aim && !a.hidden && a.layer === 'layer_real' && this.monsters.length === 0 && !this.inp.anyDown();
    if (moved || !calm) { this.idleT = 0; return; }
    this.idleT += dt;
    if (this.idleT < IDLE_AFTER || this.idleGap > 0) return;
    const others = this.members.filter((m) => m !== a && IDLE_QUIPS[m.id]);
    if (!others.length) return;
    this.hud.subtitle(pick(IDLE_QUIPS[pick(others).id]), 4);
    this.idleT = 0;
    this.idleGap = IDLE_GAP;
  }

  private clueKeyName(): string { return this.hud.touchKeys ? '☰ → 线索板' : 'C'; }

  /** 推论匹配（systems §6.3）：输入集合完全相同才成功；真子集且 ≥2 → "还差点什么" */
  tryDeduce(sel: string[]): void {
    if (sel.length < 2) { this.hud.toast('至少选两张卡'); return; }
    const set = new Set(sel);
    for (const [id, d] of Object.entries(DATA.deductions)) {
      if (d.inputs.length === set.size && d.inputs.every((i) => set.has(i))) {
        if (this.state.d.deductions.includes(id)) { this.hud.toast('这个已经想通了。'); return; }
        this.state.d.deductions.push(id);
        this.state.events.emit('deduction', { id });
        this.hud.toast(`💡 想通了：${d.title}`);
        this.state.applyEffects(d.effects);
        return;
      }
    }
    if (Object.values(DATA.deductions).some((d) => sel.every((s) => d.inputs.includes(s)))) this.hud.toast('好像有关系……还差点什么。');
    else {
      this.state.incVar('var_wrong_links');
      this.hud.toast('这几条好像连不上。');
      // 连错两次起，队友吐槽一句，再提醒有提示可看
      const n = Number(this.state.getVar('var_wrong_links'));
      if (n >= 2) {
        const name = (id: string) => DATA.characters[id]?.name ?? id;
        const others = this.members.filter((m) => m !== this.active).map((m) => name(m.id));
        this.hud.subtitle(wrongLinkQuip(name(this.active.id), others), 3.5);
      }
      if (n === 3 && this.readyDeductions().length) this.hud.toast('想不通的话，试试【想不通？】那一项。');
    }
  }

  // ═════════════════════════════ HUD / 渲染 ═════════════════════════════
  /** 右上角：地名、层、当前目标、附属目标（setTop 内部按内容去重，可每帧调） */
  private refreshTop(): void {
    const cur = activeObjective(this.state.d.objectives.active, this.objDone);
    const objective = cur ? `${DATA.objectives[cur.obj]?.optional ? '（可选）' : ''}${this.director.guideText(cur.obj, cur.text)}` : '';
    // 拍照/烧印的取景提示由 render 覆盖
    this.hud.setTop(this.viewLayer === 'layer_dark', this.world!.displayName, objective, this.peek ? '窥视中' : '', sideObjectives(this.state.d.objectives.active, this.objDone), this.ch3live.clock?.hud() ?? null);
    this.placeTouchMinimap();
  }

  updateHud(): void {
    const a = this.active;
    this.hud.setParty(this.members.map((m, i) => ({
      id: m.id, name: `${i + 1} ${m.name}`, battery: m.battery, active: m === a, layer: m.layer,
      portrait: this.portraitLook(m.id), waiting: m !== a && (m.mode === 'wait' || m.mode === 'guard'), hidden: m.hidden,
      mode: m === a ? (m.hidden ? '躲藏中' : m.onBike ? '骑车' : m.flashlightOn ? (m.focus ? '聚光' : '手电') : '') : ({ follow: '跟随', wait: '待命', guard: '守门', active: '' } as Record<string, string>)[m.mode] + (m.hidden ? '·躲藏' : ''),
      grey: m !== a && !!this.switchBlockReason(i) && this.switchBlockReason(i) !== '切换冷却中',
      cooldown: m.ability_cooldown,
      extra: m === a && m.swapping > 0 ? '换电池…' : undefined,
    })));
    this.refreshTop();
    let prompt: string | null = this.ch3live.seatPrompt ?? this.ch3live.pool.prompt;
    const tk = this.hud.touchKeys;
    const proPrompt = this.director.ch2.pro.prompt(tk);
    if (this.aim) prompt = aimPrompt(this.aim.ability === 'ability_mark' ? '标记' : '发射', '移动准星', tk, this.aim.snap ? '　→ 已锁定目标' : '');
    else if (this.empAim) prompt = aimPrompt('放出干扰', this.empAim.list.length > 1 ? '换目标' : null, tk);
    else if (this.empChannel) prompt = channelPrompt(Math.floor((this.empChannel.t / this.empChannel.total) * 100), tk);
    else if (this.hold) prompt = `${this.hold.verb ?? '修理中'}…… ${Math.floor((this.hold.t / this.hold.need) * 100)}%`;
    else if (this.channel) prompt = `调频中…… ${Math.floor((this.channel.t / this.channel.total) * 100)}%`;
    else if (proPrompt) prompt = proPrompt; // 第二章序章：站在门前先教怎么开门
    else if (this.candidate) prompt = `<b>E</b> ${this.candidate.verb}`;
    this.hud.setPrompt(prompt);
  }

  private render(): void {
    const w = this.world;
    if (!w) return;
    const view = this.viewLayer;
    const key = `${view}|${!!this.peek}`;
    if (key !== this.viewKey) { this.viewKey = key; w.setView(view, this.peek ? this.active.layer : null, TU.peek.overlay_alpha); }
    // 第二章动作帧：雷恩（透支 / 休息 / 窥视 / 头痛），玛琳（撬 / 推）
    for (const m of this.members) {
      if (m.id === 'char_wren') m.pose = S.wrenPose(m, this.strainT, { peeking: !!this.peek && m === this.active, resting: !!this.rest?.on && m === this.active });
      else if (m.id === 'char_marlene') m.pose = this.hold?.kind === 'pry' && m === this.active ? 'pry' : this.shoveAnimT > 0 && m === this.active ? 'shove' : null;
    }
    this.members.forEach((m) => m.syncSprite(m.layer === view && onMap(m, w.id), m === this.active, view === 'layer_dark'));
    // 回来后的安全时间：当前角色一明一暗，过了就恢复
    const pulse = this.watchGrace && this.watchers.some((wt) => wt.enabled) ? 0.65 + 0.35 * Math.sin(this.now * 14) : 1;
    this.members.forEach((m) => m.sprite.setAlpha(m === this.active ? pulse : 1));
    const dark = view === 'layer_dark';
    this.monsters.forEach((m) => m.sync(this.now, dark, this.active.layer === 'layer_real'));

    // ── 灯光 ──
    const tod = this.todOverride ?? w.timeOfDay;
    let alpha = dark ? darkAlpha(w.id, w.parsed.props) : tod === 'night' ? 0.8 : tod === 'prologue' ? 0.9 : tod === 'dusk' || tod === 'evening' ? 0.45 : 0;
    // P2：现实层局部暗房（触发区写 dark_room_circuit，电路上没有灯亮着时套 0.85 黑暗）
    if (!dark) {
      const room = w.parsed.triggers.find((t) => t.props.dark_room_circuit && this.inRect(this.active, t));
      if (room) {
        const c = String(room.props.dark_room_circuit);
        const lit = [...w.objects.values()].some((o) => o.def.type === 'lamp' && o.def.props.circuit === c && o.s.state === 'on');
        alpha = roomDarkAlpha(alpha, true, lit);
      }
    }
    const shapes: LightShape[] = [];
    const red: RedGlow[] = [];
    for (const m of this.members) if (m.layer === view && !m.hidden) shapes.push({ kind: 'circle', x: m.x, y: m.y - Math.round(m.height * 0.35), r: TU.flashlight.ambient_radius, strength: 0.8 });
    const a = this.active;
    if (a.layer === view && a.flashlightOn && a.battery > 0 && !this.flashlightBlinkOff(a)) {
      const F = a.focus ? TU.flashlight.focus : TU.flashlight.normal;
      shapes.push({ kind: 'poly', x: a.x, y: a.y, pts: conePolygon(w, view, a.x, a.handY, a.dir, F.half_angle_deg, F.range) });
    }
    for (const o of w.objects.values()) {
      const t = o.def.type, r = Number(o.def.props.radius ?? px(48));
      const exists = w.existsIn(o, view);
      if ((t === 'lamp' || t === 'lamp_faulty') && o.s.state === 'on' && (exists || (dark && o.def.sync === 'real_to_dark'))) {
        shapes.push({ kind: 'circle', x: o.def.x, y: o.def.y, r });
        if (o.def.props.color === 'red' && exists) red.push({ x: o.def.x, y: o.def.y, r }); // 红色安全灯：光圈画成暗红
      }
      if (t === 'lamp_faulty' && o.flicker > 0 && exists && Math.floor(this.now * 8) % 3 !== 0) shapes.push({ kind: 'circle', x: o.def.x, y: o.def.y, r, strength: 0.7 });
      if (t === 'gate' && exists && (o.s.state === 'open' || o.s.state === 'unstable' || (o.s.state === 'on' && isRedLamp(o.def)))) { shapes.push({ kind: 'circle', x: o.def.x, y: o.def.y, r: TU.gate.radius }); red.push({ x: o.def.x, y: o.def.y, r: TU.gate.radius + px(6) }); }
    }
    const pro = this.ch2pro.render();
    shapes.push(...pro.lights); red.push(...pro.red);
    for (const l of this.extraLights) { shapes.push({ kind: 'circle', x: l.x, y: l.y, r: l.r }); if (l.red) red.push({ x: l.x, y: l.y, r: l.r + px(4) }); }
    const pg = this.poweredGate();
    if (pg && pg.s.state === 'open' && this.gatePower !== null && this.gatePower <= 0 && Math.floor(this.now * 6) % 2) {
      const i = red.findIndex((c) => c.x === pg.def.x && c.y === pg.def.y);
      if (i >= 0) red.splice(i, 1); // 没电：门在闪
    }
    this.lighting.draw(alpha, dark ? 0x05060c : 0x0a0a18, shapes, red);

    // ── 声波（暗面可见；代码画，1 px 白线，透明度随半径 0.9 → 0） ──
    const gr = this.gRings;
    gr.clear();
    if (dark) for (const r of this.noise.rings) {
      if (r.layer !== 'layer_dark') continue;
      gr.lineStyle(1, r.lure ? 0xff9a9a : 0xffffff, ringAlpha(r)).strokeCircle(r.x, r.y, Math.max(1, r.radius));
    }

    // ── 叠加层：标记、准星、进度、提示 ──
    const g = this.gOver;
    g.clear();
    for (const mk of this.marks) {
      let x = mk.x, y = mk.y;
      if (mk.kind === 'monster') { const mo = this.monsters.find((m) => m.id === mk.id); if (!mo || this.now > mo.revealUntil) continue; x = mo.x; y = mo.topY - px(6); }
      g.lineStyle(1, 0xffd84a, 1).strokeRect(x - px(3), y - px(3), px(6), px(6));
      g.fillStyle(0xffd84a, 1).fillRect(x - 0.5, y - px(6), 1, px(3));
    }
    for (const mo of this.monsters) {
      // 只有被西奥标记的叠影才画路线；其他显形（被动听声、调试"全部显形"）不画，免得满屏横线
      if (this.now < mo.revealUntil && dark && mo.brain.patrol.length && this.marks.some((mk) => mk.kind === 'monster' && mk.id === mo.id)) {
        // 标记叠影：显示接下来 3 个巡逻节点的虚线路线
        const b = mo.brain;
        let px = b.x, py = b.y;
        for (let k = 0; k < 3; k++) {
          const n = b.patrol[(b.patrolIdx + k) % b.patrol.length];
          this.dashed(g, px, py, n.x, n.y, STATE_COLOR[mo.state]);
          px = n.x; py = n.y;
        }
      }
    }
    if (this.aim) {
      const t = this.aim.snap ?? this.aim;
      g.lineStyle(1, this.aim.snap ? 0xffd84a : 0xffffff, 1).strokeCircle(t.x, t.y, this.aim.snap ? px(6) : px(4));
      g.fillStyle(0xffffff, 1).fillRect(t.x - 0.5, t.y - 0.5, 1, 1);
      g.lineStyle(1, 0xffffff, 0.25).lineBetween(a.x, a.handY, t.x, t.y);
    }
    for (const p of this.projectiles) if (p.layer === view) g.fillStyle(0xeeeeee, 1).fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    this.renderCh2World(g);
    this.ch3live.render(g);
    this.ch2live.renderFollower();
    this.ch2live.renderStrainFx(this.game.loop.delta / 1000);
    const prog = this.hold ? this.hold.t / this.hold.need : this.channel ? this.channel.t / this.channel.total : this.empChannel ? this.empChannel.t / this.empChannel.total
      : this.rest && !this.rest.on ? this.rest.t / (this.strainT.rest_start_hold ?? 0.5) : this.drinking > 0 ? 1 - this.drinking / (this.strainT.quick_drink_time ?? 1) : a.swapping > 0 ? 1 - a.swapping / TU.flashlight.swap_time : 0;
    if (prog > 0) {
      g.lineStyle(3, 0x222222, 0.8).strokeCircle(a.x, a.y - a.height - px(6), px(5));
      g.lineStyle(3, 0xffd84a, 1).beginPath().arc(a.x, a.y - a.height - px(6), px(5), -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2).strokePath();
    }
    // O/G 走近浮淡光点（GDD #64）
    if (!this.aim) for (const id of this.glowNear) {
      const o = w.obj(id);
      if (!o || o === this.candidate?.o) continue;
      const al = glowAlpha(Math.hypot(o.def.x - a.x, o.def.y - a.y), this.now);
      if (al > 0.01) g.fillStyle(0xffffff, al).fillCircle(o.def.x, o.def.y - px(10), px(1.5)).fillStyle(0xffffff, al * 0.35).fillCircle(o.def.x, o.def.y - px(10), px(3));
    }
    if (this.candidate && !this.aim && !a.hidden) {
      const o = this.candidate.o;
      g.fillStyle(0xffd84a, 1).fillTriangle(o.def.x - px(2), o.def.y - px(13), o.def.x + px(2), o.def.y - px(13), o.def.x, o.def.y - px(10));
    }
    // 看守视野（地上那片是他看得见的范围）
    if (view === 'layer_real') for (const wt of this.watchers) {
      // 视野关掉的看守（第二章费恩随行被摆到扫视位）也要站在 pos 上
      if (!wt.enabled && wt.light) continue;
      if (!wt.enabled) { if (wt.o.sprite) { wt.o.sprite.setPosition(snap(wt.pos.x), snap(wt.pos.y + px(8))).setDepth(wt.pos.y); this.world!.poseNpc(wt.o, dirToFacing(wt.dir), false); } continue; }
      if (wt.light && !wt.lit) continue; // 探照灯被关掉：没有光束
      const pts = wt.viewShape(this.director.inCh3 ? w : null).map((p) => new Phaser.Math.Vector2(p.x, p.y));
      // 回来后的几秒：视野画成灰蓝色，表示现在不算数
      if (this.watchGrace || this.watchHold) g.fillStyle(0x8ab0d0, 0.12).fillPoints(pts, true);
      else g.fillStyle(wt.spot > 0 ? 0xff5040 : 0xffe080, wt.spot > 0 ? 0.28 : 0.14).fillPoints(pts, true);
      if (wt.o.sprite && !wt.light) {
        wt.o.sprite.setPosition(snap(wt.pos.x), snap(wt.pos.y + px(8))).setDepth(wt.pos.y);
        this.world!.poseNpc(wt.o, dirToFacing(wt.dir), wt.moving && !this.watchHold);
      }
    }
    // 拍照点（相机举起时高亮）、回声点（调频后显示）、烧印进度
    for (const o of w.objects.values()) {
      if (o.def.type === 'photo_spot' && this.cameraUp && w.existsIn(o, view) && photoHighlighted(!o.def.props.requires_flag || this.state.hasFlag(String(o.def.props.requires_flag)), o.def.props.highlight_flag ? String(o.def.props.highlight_flag) : undefined, (f) => this.state.hasFlag(f))) {
        g.lineStyle(1, 0xffe080, 0.5 + 0.4 * Math.sin(this.now * 6)).strokeCircle(o.def.x, o.def.y, px(6));
      }
      // D4：隐藏拍摄点只在取景框里有一圈淡淡的亮边
      if (o.def.type === 'photo_secret' && this.cameraUp && w.existsIn(o, view) && !this.state.getVar(psShotVar(String(o.def.props.photo_id))) && (!o.def.props.requires_flag || this.state.hasFlag(String(o.def.props.requires_flag)))) {
        g.lineStyle(1, 0xbfe8ff, 0.25 + 0.2 * Math.sin(this.now * 3)).strokeCircle(o.def.x, o.def.y, px(7));
      }
      if (o.def.type === 'echo_spot' && !o.s.done && o.markedUntil > this.now && w.existsIn(o, view)) g.lineStyle(1, 0x9fd0ff, 0.8).strokeCircle(o.def.x, o.def.y, px(4) + px(2) * Math.sin(this.now * 5));
      if (o.def.type === 'burn_spot' && w.existsIn(o, view)) {
        const bp = this.burnProgress.get(o.def.id) ?? 0;
        if (bp > 0) { g.lineStyle(3, 0xffd84a, 1).beginPath().arc(o.def.x, o.def.y - px(18), px(5), -Math.PI / 2, -Math.PI / 2 + (bp / TU.burn.time) * Math.PI * 2).strokePath(); }
        this.ensureBurnMark(o, view);
      }
    }
    if (this.showCollision) {
      g.lineStyle(1, 0xff00ff, 0.5);
      const cam = this.cameras.main.worldView;
      for (let ty = Math.floor(cam.y / TILE); ty <= (cam.bottom / TILE); ty++) for (let tx = Math.floor(cam.x / TILE); tx <= cam.right / TILE; tx++) if (w.solid(a.layer, tx, ty)) g.strokeRect(tx * TILE, ty * TILE, TILE, TILE);
      for (const c of w.safeZones('layer_dark')) if (dark) g.lineStyle(1, 0x00ff88, 0.6).strokeCircle(c.x, c.y, c.r);
      for (const m of this.members) g.lineStyle(1, 0x00ffff, 1).strokeRect(m.x - m.hw, m.y - m.hh, m.hw * 2, m.hh * 2);
    }

    // ── 屏幕空间：守门监听箭头（琼守门时，暗面里的当前角色看到 16 格内叠影的方向） ──
    const gh = this.gHud;
    gh.clear();
    if (this.cameraUp) {
      const cam = this.cameras.main;
      const aim = this.cameraAim();
      const sx = aim.x - cam.worldView.x, sy = aim.y - cam.worldView.y;
      const ok = !!this.photoSpotInView();
      gh.lineStyle(1, ok ? 0xffe080 : 0xffffff, 0.9);
      const W2 = px(48), H2 = px(32), c = px(8);
      for (const [x, y, dx, dy] of [[sx - W2, sy - H2, 1, 1], [sx + W2, sy - H2, -1, 1], [sx - W2, sy + H2, 1, -1], [sx + W2, sy + H2, -1, -1]]) {
        gh.lineBetween(x, y, x + dx * c, y); gh.lineBetween(x, y, x, y + dy * c);
      }
      gh.lineBetween(sx - px(3), sy, sx + px(3), sy); gh.lineBetween(sx, sy - px(3), sx, sy + px(3));
      gh.fillStyle(0x000000, 0.35).fillRect(0, 0, VIEW_W, sy - H2).fillRect(0, sy + H2, VIEW_W, VIEW_H).fillRect(0, sy - H2, sx - W2, H2 * 2).fillRect(sx + W2, sy - H2, VIEW_W, H2 * 2);
      const film = this.state.d.film;
      this.hud.setPrompt(`取景中　<b>E</b> 拍照　<b>Esc</b> 放下　（剩 ${TU.photo.roll_size - film.shots} 张）`);
    }
    this.drawGuideArrow(gh);
    // 验电器表盘：贴在队伍栏（圆标或展开列表）正下方
    this.renderElectroscope(gh, px(4), this.dialTopY());
    if (this.shutterFlash > 0) gh.fillStyle(0xffffff, this.shutterFlash * 3).fillRect(0, 0, VIEW_W, VIEW_H);
    const guard = this.members.some((m) => m.mode === 'guard');
    if (guard && a.layer === 'layer_dark') {
      const cam = this.cameras.main;
      const cx = VIEW_W / 2, cy = VIEW_H / 2;
      for (const mo of this.monsters) {
        if (Math.hypot(mo.x - a.x, mo.y - a.y) > DATA.abilities.passive_gate_listen.monster_radius_tiles * TILE) continue;
        const sx = mo.x - cam.worldView.x, sy = mo.y - cam.worldView.y;
        if (sx > px(8) && sy > px(8) && sx < VIEW_W - px(8) && sy < VIEW_H - px(8)) continue;
        const ang = Math.atan2(sy - cy, sx - cx);
        const ex = Phaser.Math.Clamp(cx + Math.cos(ang) * px(200), px(6), VIEW_W - px(6)), ey = Phaser.Math.Clamp(cy + Math.sin(ang) * px(200), px(6), VIEW_H - px(6));
        const col = mo.state === 'CHASE' || mo.state === 'SCRIPTED_CHASE' ? 0xff4040 : mo.state === 'ALERT' || mo.state === 'SEARCH' ? 0xffd84a : 0x9aa0aa;
        const k4 = px(4);
        gh.fillStyle(col, 1).fillTriangle(ex + Math.cos(ang) * k4, ey + Math.sin(ang) * k4, ex + Math.cos(ang + 2.4) * k4, ey + Math.sin(ang + 2.4) * k4, ex + Math.cos(ang - 2.4) * k4, ey + Math.sin(ang - 2.4) * k4);
      }
    }
  }

  private burnMarks = new Map<string, Phaser.GameObjects.GameObject>();
  /** 烧上去的符号：美术有 tiles_dark_burn_mark 的 <sym>_glow 帧就用它，否则画字 */
  private ensureBurnMark(o: WObj, view: LayerId): void {
    const sym = o.s.burned as string | undefined;
    const key = `${this.world!.id}:${o.def.id}`;
    const old = this.burnMarks.get(key) as (Phaser.GameObjects.GameObject & { symbol?: string; setVisible(v: boolean): unknown }) | undefined;
    if (!sym) { if (old) { old.destroy(); this.burnMarks.delete(key); } return; }
    if (old && old.symbol !== sym) { old.destroy(); this.burnMarks.delete(key); }
    let mk = this.burnMarks.get(key) as (Phaser.GameObjects.GameObject & { symbol?: string; setVisible(v: boolean): unknown }) | undefined;
    if (!mk) {
      const m = this.registry.get('manifest') as import('../assets/manifest').Manifest | null;
      const fi = m?.byKey.get('tiles_dark_burn_mark')?.frame_names?.[`${sym}_glow`];
      if (fi !== undefined && this.textures.exists('tiles_dark_burn_mark')) mk = this.add.image(o.def.x, o.def.y - px(8), 'tiles_dark_burn_mark', fi).setScale(texScale('tiles_dark_burn_mark')).setDepth(o.def.y + 1);
      else mk = this.add.text(o.def.x, o.def.y - px(8), DATA.symbols[sym]?.name ?? sym, { fontFamily: 'monospace', fontSize: '12px', color: '#fff3c0', resolution: ZOOM }).setOrigin(0.5).setDepth(o.def.y + 1);
      (mk as { symbol?: string }).symbol = sym;
      this.burnMarks.set(key, mk);
    }
    mk.setVisible(view === 'layer_dark');
  }

  private dashed(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, col: number): void {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(d / px(4));
    g.lineStyle(1, col, 0.7);
    for (let i = 0; i < n; i += 2) g.lineBetween(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n, y0 + ((y1 - y0) * (i + 1)) / n);
  }


  /** 触屏时小地图在右上角：排在目标框下面（目标两三行时以前会被小地图压住，云端测试 A-15） */
  private mmTopKey = '';
  private placeTouchMinimap(): void {
    const el = this.minimap.el;
    const badge = this.hud.clueBadge;
    if (!this.touch.active) { if (this.mmTopKey) { el.style.top = ''; badge.style.top = ''; this.mmTopKey = ''; } return; }
    const parent = el.offsetParent as HTMLElement | null;
    if (!parent) return;
    const top = this.hud.topEl.getBoundingClientRect(), pr = parent.getBoundingClientRect();
    const y = touchMinimapTop(top.bottom - pr.top, pr.height, el.offsetHeight);
    // "线索能连起来了"标签接在小地图（关掉时接在目标框）下面
    const by = Math.round((this.minimap.on ? y + el.offsetHeight : top.bottom - pr.top) + 4);
    const key = `${y}|${by}`;
    if (key !== this.mmTopKey) { el.style.top = `${y}px`; badge.style.top = `${by}px`; this.mmTopKey = key; }
  }

  // ═════════════════════════════ 拍照与冲洗（systems §8.1） ═════════════════════════════
  private toggleCamera(): void {
    if (this.cameraUp) { this.putCameraDown(); return; }
    if (this.state.itemCount('item_dad_camera') <= 0) return;
    if (this.active.layer !== 'layer_real') { this.hud.toast('这边拍不了照'); return; }
    if (this.aim || this.active.hidden || this.active.onBike) return;
    this.cameraUp = true;
    this.hud.toast('举起相机：取景框中间对准要拍的地方，E 拍照，Esc/Q 放下');
  }

  /** 取景框中心（世界坐标）：角色前方 42 px（旧规格 28）、手的高度 */
  cameraAim(): Pt {
    const a = this.active;
    return { x: a.x + Math.cos(a.dir) * px(28), y: a.handY + Math.sin(a.dir) * px(28) };
  }

  private updateCamera(): void {
    if (this.inp.justDown('cancel') || this.inp.justDown('pause') || this.active.layer !== 'layer_real') { this.putCameraDown(); return; }
    if (this.inp.justDown('interact')) this.shoot();
  }

  /** 放下相机：同时保证画面缩放复位（手机浏览器被双击放大过就复位，镜头缩放回到 ZOOM） */
  private putCameraDown(): void {
    this.cameraUp = false;
    if (this.cameras.main.zoom !== ZOOM) this.cameras.main.setZoom(ZOOM);
    restoreViewport();
  }

  /** D4：取景框里能看见、还没拍过的隐藏拍摄点 */
  private secretInView(): WObj | null {
    const aim = this.cameraAim();
    let best: WObj | null = null, bd = TU.photo.spot_radius;
    for (const o of this.world!.objects.values()) {
      if (o.def.type !== 'photo_secret' || !this.world!.existsIn(o, 'layer_real') || this.state.getVar(psShotVar(String(o.def.props.photo_id)))) continue;
      if (o.def.props.requires_flag && !this.state.hasFlag(String(o.def.props.requires_flag))) continue;
      const d = Math.hypot(o.def.x - aim.x, o.def.y - aim.y);
      if (d <= bd) { bd = d; best = o; }
    }
    return best;
  }
  /** 换图时：拍过、还没冲好的隐藏照片冲洗完成 */
  private developSecrets(): void {
    const tr = Number(this.state.getVar('var_map_transitions') ?? 0);
    let n = 0;
    for (const id of PHOTO_SECRET_IDS) {
      const at = Number(this.state.getVar(psShotVar(id)) ?? 0);
      if (!psDeveloped(at, tr) || this.state.getVar(`ps_dev_${id}`)) continue;
      this.state.setVar(`ps_dev_${id}`, 1); n++;
      const t = PHOTO_SECRETS.photo_secrets[PHOTO_SECRET_LINK[id].text];
      if (t) this.explore(t.explore);
    }
    if (!n) return;
    this.hud.toast(`隐藏照片冲好了 ${n} 张（暂停 → 收集册 → 相册）`);
    if (PHOTO_SECRET_IDS.every((id) => this.state.getVar(`ps_dev_${id}`))) this.explore(PHOTO_SECRETS.set_bonus.explore);
  }

  /** 当前取景框能拍到的拍照点（requires_flag 满足、在半径内） */
  private photoSpotInView(): WObj | null {
    const aim = this.cameraAim();
    let best: WObj | null = null, bd = TU.photo.spot_radius;
    for (const o of this.world!.objects.values()) {
      if (o.def.type !== 'photo_spot' || !this.world!.existsIn(o, 'layer_real')) continue;
      if (o.def.props.requires_flag && !this.state.hasFlag(String(o.def.props.requires_flag))) continue;
      const d = Math.hypot(o.def.x - aim.x, o.def.y - aim.y);
      if (d <= bd) { bd = d; best = o; }
    }
    return best;
  }

  private shoot(): void {
    // D4 隐藏拍摄点：取景框里有、主线拍照点没有 → 拍它（不占胶卷，换一次地图后"冲洗好"进相册）
    const sec = this.photoSpotInView() ? null : this.secretInView();
    if (sec) {
      const id = String(sec.def.props.photo_id);
      this.state.setVar(psShotVar(id), Number(this.state.getVar('var_map_transitions') ?? 0) + 1);
      this.shutterFlash = 0.25;
      const t = PHOTO_SECRETS.photo_secrets[PHOTO_SECRET_LINK[id]?.text ?? '']?.shoot_text;
      this.hud.toast(`咔嚓。${t ?? ''}（隐藏的一张，换个地方就冲好了）`);
      return;
    }
    const film = this.state.d.film;
    if (film.shots >= TU.photo.roll_size) { this.hud.toast('这卷胶卷拍完了。交给哈维冲洗吧。'); return; }
    const spot = this.photoSpotInView();
    const photoId = spot ? String(spot.def.props.photo_id) : 'photo_none';
    film.shots++;
    film.exposures.push(photoId);
    this.shutterFlash = 0.25;
    if (this.state.itemCount('item_film_roll') <= 0) this.state.giveItem('item_film_roll');
    if (spot) { this.state.setFlag(`flag_${photoId}`); this.hud.toast('咔嚓。（这张应该拍到了什么）'); }
    else this.hud.toast('咔嚓。（只拍到一片雾）');
    this.director.onPhoto(photoId);
  }

  // ═════════════════════════════ 烧印（systems §8.2） ═════════════════════════════
  private updateBurn(dt: number): void {
    const a = this.active, w = this.world!, B = TU.burn;
    const card = this.state.d.inventory.equipped_spell_card;
    for (const o of w.objects.values()) {
      if (o.def.type !== 'burn_spot' || !w.existsIn(o, a.layer)) continue;
      // 已经烧对了，或者烧的就是现在这张卡：不再重复触发（换一张卡才重新烧）
      if (o.s.burned && (o.s.burned === o.def.props.correct_symbol || o.s.burned === card)) { this.burnProgress.set(o.def.id, 0); continue; }
      const lit = !!card && a.focus && this.beamAt(o.def.x, o.def.y, a.layer, true) === 'focus';
      let t = this.burnProgress.get(o.def.id) ?? 0;
      t = lit ? t + dt : Math.max(0, t - B.decay_per_sec * dt);
      if (lit && t > 0 && t - dt <= 0) this.hud.toast(`把"${DATA.symbols[card!]?.name ?? card}"烧上去……别移开光`);
      if (t >= B.time && card) {
        t = 0;
        w.setObj(o.def.id, { burned: card }, this.viewLayer);
        this.state.setFlag(`flag_${o.def.id}_${card}`);
        const correct = card === o.def.props.correct_symbol;
        if (!this.director.onBurn(o, card, correct)) this.state.applyEffects((correct ? o.def.props.on_correct : o.def.props.on_wrong) as Effect[] | undefined);
      }
      this.burnProgress.set(o.def.id, t);
    }
  }

  // ═════════════════════════════ 回声点（systems §9.1） ═════════════════════════════
  private updateEchoSpots(): void {
    const a = this.active, w = this.world!;
    for (const o of w.objects.values()) {
      if (o.def.type !== 'echo_spot' || o.s.done || !w.existsIn(o, a.layer)) continue;
      if (Math.hypot(o.def.x - a.x, o.def.y - a.y) > px(32)) continue;
      // P3：requires_tune 的回声点要先被琼的调频标亮
      if (!echoArmed(!!o.def.props.requires_tune, o.markedUntil, this.now)) continue;
      if (!this.director.allowEcho(o)) continue;
      if (o.def.props.once !== false) w.setObj(o.def.id, { done: true });
      for (const f of (o.def.props.set_flags as string[] | undefined) ?? []) this.state.setFlag(f);
      if (o.def.props.radio) this.radio(String(o.def.props.radio));
      this.director.onEcho(o);
    }
  }

  // ═════════════════════════════ 小屋红光门的电量（systems §1.5） ═════════════════════════════
  get gatePower(): number | null { const v = this.state?.getVar('var_gate_power'); return v === undefined ? null : Number(v); }
  set gatePower(v: number | null) { if (!this.state) return; if (v === null) delete this.state.d.vars.var_gate_power; else this.state.d.vars.var_gate_power = Math.round(v * 100) / 100; }

  private poweredGate(): WObj | undefined {
    return [...(this.world?.objects.values() ?? [])].find((o) => o.def.type === 'gate' && o.def.props.powered_by);
  }

  private updateGatePower(dt: number): void {
    const p0 = this.gatePower;
    if (p0 === null) { this.hud.setGateBar(null); return; }
    const G = TU.gate;
    const anyDark = this.members.some((m) => m.layer === 'layer_dark') || this.world?.id === 'map_northridge_outskirts';
    let p = p0;
    if (this.gatePowerLocked) p = Math.max(p, 2);
    else if (anyDark && p > 0) p = Math.max(0, p - G.cabin_drain_per_sec * dt);
    if (p <= G.cabin_low_warn && p > 0 && !this.gateLowWarned) { this.gateLowWarned = true; this.radio('radio_gate_low'); }
    if (p <= 0 && !this.gatePowerLocked) {
      if (this.state.removeItem('item_battery')) { p = TU.flashlight.battery_max; this.gateLowWarned = false; this.hud.toast('琼给红光门换上了一节电池'); }
      else {
        // 没有电池：门不关，但开始闪烁，在暗面一侧引诱叠影
        this.gateFlickerT -= dt;
        const g = this.poweredGate();
        if (this.gateFlickerT <= 0 && g) { this.gateFlickerT = G.cabin_flicker_pulse_interval; this.noise.emit(g.def.x, g.def.y, 'layer_dark', TU.noise.lure_pulse, 'gate_flicker', true); }
      }
    }
    this.gatePower = p;
    const june = this.allMembers.get('char_june');
    if (june) june.battery = p;
    const lamp = this.autoOffRemaining();
    const lampTxt = lamp !== null && anyDark ? ` · 💡 探照灯 ${Math.ceil(lamp)}s${lamp <= 5 && Math.floor(this.now * 4) % 2 ? ' ！' : ''}` : '';
    this.hud.setGateBar(anyDark ? `红光门（琼的手电）${Math.ceil(p)}%${p <= 0 ? ' · 闪烁！' : ''}${lampTxt}` : null);
  }

  // ═════════════════════════════ 人类看守（systems §4.8） ═════════════════════════════
  private updateWatchers(dt: number): void {
    const w = this.world!;
    for (const wt of this.watchers) wt.enabled = w.flagPresent(wt.o) && this.director.watcherEnabled(wt.o.def.id);
    if (this.watchers.some((wt) => wt.enabled)) this.stepWatchPause(dt);
    const grace = !!this.watchGrace;
    for (const wt of this.watchers) {
      if (this.watchHold) { wt.o.pos = { ...wt.pos }; continue; }
      // 跨图成员（第 2 段留在暗房的雷恩，m.map 有值）不在这张图上，坐标是旧的，不能被看见
      const targets = this.members.filter((m) => m.layer === 'layer_real' && !m.hidden && !m.map).map((m) => ({ id: m.id, x: m.x, y: m.y }));
      const spotted = wt.update(dt, w, targets, (t) => grace || this.director.watcherExempt(wt.o.def.id, t));
      wt.o.pos = { ...wt.pos };
      if (spotted) this.director.onSpotted(wt, spotted.id);
    }
  }

  /** 回来后的安全时间 / 读档后的停顿往前走；第一次能看见看守时提示一句 */
  private stepWatchPause(dt: number): void {
    const a = this.active, g = this.watchGrace, h = this.watchHold;
    const p = g ?? h;
    if (!p) return;
    if (!p.told) { p.told = true; this.hud.toast(g ? CH3_TEXT.watch_grace : CH3_TEXT.watch_hold); }
    p.t -= dt;
    const moved = Math.hypot(a.x - p.x, a.y - p.y);
    if (g && (g.t <= 0 || moved > ch3Tuning().watcher_extra.return_grace_tiles * TILE)) this.watchGrace = null;
    if (h && (h.t <= 0 || moved > 1 || this.inp.anyJustDown())) this.watchHold = null;
  }

  // ═════════════════════════════ 对讲机：提示三级、静音（systems §9） ═════════════════════════════
  private radioHeldFired = false;
  private autoHintT = 0;
  private updateRadioKey(dt: number): void {
    const R = TU.radio;
    if (this.inp.isDown('radio')) {
      this.radioHoldT += dt;
      if (this.radioHoldT * 1000 >= R.mute_hold_ms && !this.radioHeldFired) {
        this.radioHeldFired = true;
        this.radioMuted = !this.radioMuted;
        this.hud.toast(this.radioMuted ? '🔇 对讲机静音' : '🔊 对讲机打开');
        if (!this.radioMuted) this.flushRadioQueue();
      }
    } else if (this.radioHoldT > 0) {
      if (!this.radioHeldFired) { if (this.waitingMembers().length) this.openRadioMenu(); else this.requestHint(false); }
      this.radioHoldT = 0; this.radioHeldFired = false;
    }
    // 自动提示：同一目标 240 s 没推进
    this.autoHintT += dt;
    if (this.autoHintT >= 5) {
      this.autoHintT = 0;
      const obj = this.currentHintObjective();
      if (obj) {
        const h = this.hintState(obj);
        if (this.playTime - Math.max(h.started_at, h.last_at) >= R.auto_hint_idle) this.requestHint(true);
      }
    }
  }

  // ───────────── 给待命队员下指令（systems §9.3） ─────────────
  waitingMembers(): Member[] { return this.members.filter((m) => m !== this.active && (m.mode === 'wait' || m.mode === 'guard')); }

  /** 轻按 V 且有待命队员：求提示 / 叫 XX：开灯 / 关灯 / 回来 */
  openRadioMenu(): void {
    if (this.ch2live.radioLocked) { this.hud.toast('📻 对讲机里只有叫名字的声音。……别回答。'); return; }
    const muted = '静音时不能下指令（长按 V 打开对讲机）';
    const menu: ListMenu = new ListMenu(this.modals, () => {
      const items: MenuItem[] = [{ label: '求提示', action: () => { menu.close(); this.requestHint(false); } }];
      for (const m of this.waitingMembers()) {
        const cmd = (label: string, fn: () => void, why: string | null = null): MenuItem => {
          const reason = this.radioMuted ? muted : why;
          return { label: `叫${m.name}：${label}`, disabled: !!reason, desc: reason ?? '', action: () => { menu.close(); this.radioCommand(m, fn); } };
        };
        items.push(cmd('开灯', () => this.commandLight(m, true)));
        items.push(cmd('关灯', () => this.commandLight(m, false)));
        items.push(cmd('回来', () => this.commandComeBack(m), m.layer !== this.active.layer ? `${m.name}不在这一层` : this.director.recallBlock(m.id)));
        for (const sk of this.skillCommands(m)) items.push(cmd(sk.label, sk.fn, sk.why));
      }
      return items;
    }, { title: '📻 对讲机', cls: 'radio-menu' });
    this.modals.push(menu);
  }

  /** 下指令：在当前角色位置产生 64 px 声波 */
  private radioCommand(m: Member, fn: () => void): void {
    const a = this.active;
    if (this.ch2live.respond('radio_command')) return;
    this.ch3live.pool.respond();
    this.noise.emit(a.x, a.y, a.layer, TU.noise.radio_command, 'radio_cmd');
    this.hud.subtitle(`📻 ${a.name}：${m.name}，听到吗？`, 2);
    fn();
  }

  /** 待命者 2 格内的开关 / 灯：开关切电路，没接电路的灯直接开关 */
  private commandLight(m: Member, on: boolean): void {
    const w = this.world!, R = 2 * TILE + HALF_TILE;
    const near = [...w.objects.values()]
      .filter((o) => (o.def.type === 'switch' || o.def.type === 'lamp') && w.existsIn(o, m.layer) && Math.hypot(o.def.x - m.x, o.def.y - m.y) <= R)
      .sort((p, q) => (p.def.type === 'switch' ? 0 : 1) - (q.def.type === 'switch' ? 0 : 1) || Math.hypot(p.def.x - m.x, p.def.y - m.y) - Math.hypot(q.def.x - m.x, q.def.y - m.y));
    const sw = near.find((o) => o.def.type === 'switch');
    const lamp = near.find((o) => o.def.type === 'lamp' && !o.def.props.circuit);
    const say = (t: string) => this.time.delayedCall(700, () => this.hud.subtitle(`📻 ${m.name}：${t}`, 3));
    if (sw) {
      if (sw.s.state === 'broken') { say('这灯坏了。'); return; }
      // 计时中再叫"开灯"：重新计满（P5）
      if (this.switchOn(sw) === on && !(on && sw.def.props.auto_off_s)) { say(on ? '已经开着了。' : '已经关了。'); return; }
      this.flipSwitch(sw, on, m.layer);
      if (m.layer === 'layer_dark' || w.existsIn(sw, 'layer_dark')) this.noise.emit(sw.def.x, sw.def.y, 'layer_dark', TU.noise.door, sw.def.id);
      say(on ? '好，开了。' : '好，关了。');
      this.director.onCommandLight(m.id, sw.def.id, on);
      return;
    }
    if (lamp) {
      if (lamp.s.state === 'broken') { say('这灯坏了。'); return; }
      if ((lamp.s.state === 'on') === on) { say(on ? '已经开着了。' : '已经关了。'); return; }
      w.setObj(lamp.def.id, { state: on ? 'on' : 'off' }, m.layer);
      say(on ? '好，开了。' : '好，关了。');
      this.director.onCommandLight(m.id, lamp.def.id, on);
      return;
    }
    say('我这边没有开关。');
  }

  /** 回来：同层才可用；躲着的先出来，然后跟随 */
  private commandComeBack(m: Member): void {
    if (m.hidden) this.exitHide(m);
    m.mode = 'follow'; m.orderPath = [];
    if (this.lastSwitchedAway === m.id) this.lastSwitchedAway = null;
    this.time.delayedCall(700, () => this.hud.subtitle(`📻 ${m.name}：来了。`, 2));
  }

  /** 求提示的目标：主目标优先；主目标的提示已经给到最后一级、或没有主目标时，才轮到附属目标（slice_flow §7） */
  currentHintObjective(): string | null {
    const withHints = mainFirst(this.state.d.objectives.active).filter((o) => (DATA.objectives[o]?.hints?.length ?? 0) > 0);
    return pickHintObjective(withHints, (o) => !!DATA.objectives[o]?.optional, (o) => {
      const d = DATA.objectives[o];
      if (d.steps && (d.hints?.length ?? 0) >= d.steps.length) return false; // 分步提示不会"用完"
      return (this.state.d.hints[o]?.tier ?? 0) >= (d.hints?.length ?? 0);
    });
  }

  private hintState(obj: string): { tier: number; last_at: number; started_at: number } {
    return (this.state.d.hints[obj] ??= { tier: 0, last_at: 0, started_at: this.playTime });
  }

  /** 按 V：给当前目标的提示。1 级随时可要；2 级在 1 级后 60 s；3 级再 60 s（auto=true 时给当前可用的最高一级） */
  requestHint(auto: boolean): void {
    const obj = this.currentHintObjective();
    if (!obj) { if (!auto) this.hud.subtitle('📻 琼：……现在没什么要说的。', 3); return; }
    const hints = DATA.objectives[obj].hints!;
    // 分步目标：提示直接对应当前这一步（不按时间升级），免得人已经在显影盘了还在说放大机
    const steps = DATA.objectives[obj].steps;
    if (steps && hints.length >= steps.length) {
      const i = currentStepIndex(steps, (k) => this.objDone(k));
      this.speakHint(hints[i < 0 ? hints.length - 1 : i]);
      return;
    }
    const R = TU.radio;
    const h = this.hintState(obj);
    const since = this.playTime - h.last_at;
    let tier = h.tier;
    if (tier === 0) tier = 1;
    else if (tier === 1 && since >= R.hint_tier2_delay) tier = 2;
    else if (tier === 2 && since >= R.hint_tier3_delay) tier = 3;
    else if (!auto) {
      const wait = Math.ceil((tier === 1 ? R.hint_tier2_delay : R.hint_tier3_delay) - since);
      this.speakHint(`再找找看。${tier < 3 ? `（${Math.max(1, wait)} 秒后可以问更具体的）` : ''}\n上一条：${hints[tier - 1]}`);
      return;
    } else if (auto && tier === h.tier) { h.last_at = this.playTime; return; }
    tier = Math.min(tier, hints.length);
    h.tier = tier; h.last_at = this.playTime;
    this.speakHint(hints[tier - 1]);
  }

  /** 提示的说话人是琼：同层跟随 → 当面耳语；她是当前角色 → 自言自语；否则走对讲机（暗面会乱码、有声音） */
  private speakHint(text: string): void {
    if (this.hud.touchKeys) text = touchKeyText(text);
    // 序章只有以斯拉一个人，琼还没登场
    if (this.director.inPrologue()) { this.hud.subtitle(`以斯拉（自言自语）：${text}`, 6); this.dlog.line('char_ezra', '以斯拉（自言自语）', text); return; }
    if (this.director.ch2.pro.on) { this.hud.subtitle(`雷恩（自言自语）：${text}`, 6); this.dlog.line('char_wren', '雷恩（自言自语）', text); return; }
    const a = this.active, june = this.memberById('char_june');
    if (june && (june === a || (june.layer === a.layer && june.mode === 'follow'))) { this.hud.subtitle(`${june === a ? '琼（自言自语）' : '琼（小声）'}：${text}`, 6); this.dlog.line('char_june', june === a ? '琼（自言自语）' : '琼（小声）', text); return; }
    if (this.radioMuted) { this.hud.toast('🔇 对讲机静音中（长按 V 打开）'); return; }
    this.hud.subtitle(`📻 琼：${text}`, 6);
    this.dlog.radio('char_june', '琼', text);
    this.audio?.radio(june?.mode === 'guard' ? 'whisper' : 'normal', 6, a.layer === 'layer_dark');
    if (a.layer === 'layer_dark') this.noise.emit(a.x, a.y, 'layer_dark', june?.mode === 'guard' ? TU.noise.radio_whisper : TU.noise.radio_in, 'radio');
  }

  private flushRadioQueue(): void {
    const q = this.radioQueue.splice(0);
    q.forEach((id, i) => this.time.delayedCall(i * 2500, () => this.radio(id)));
  }

  /** 剧情等对讲机消息排完再继续 */
  radioAsync(id: string): Promise<void> {
    this.radio(id);
    const r = DATA.radio[id];
    const sec = r ? TU.radio.sec_per_line * r.lines.length : 1;
    return this.waitSec(Math.min(sec, 4));
  }

  // ═════════════════════════════ 过场工具 ═════════════════════════════
  waitSec(sec: number): Promise<void> {
    return new Promise((resolve) => this.time.delayedCall(sec * 1000, () => resolve()));
  }

  /** 白/黑屏 + 字卡（标题卡、章节结束） */
  /** 章末回顾（GDD #63）：按 flag 过滤后播放，播完或跳过时 resolve；没有可播的直接 resolve */
  playRecap(ch = 'ch1'): Promise<void> {
    const steps = recapSteps(DATA.recap[ch], (f) => this.state.hasFlag(f));
    if (!steps.length) return Promise.resolve();
    return new Promise((resolve) => this.modals.push(new RecapModal(this.modals, steps, resolve)));
  }

  titleCard(text: string, sec: number, color = '#000'): Promise<void> {
    this.hud.card(text, color);
    return this.waitSec(sec).then(() => this.hud.card(null));
  }

  addActor(key: string, tex: string, at: Pt, opts: { frame?: number | string; anim?: string; alpha?: number; depth?: number; scale?: number; originY?: number } = {}): Phaser.GameObjects.Sprite {
    this.actors.get(key)?.destroy();
    const t = this.textures.exists(tex) ? tex : 'spr_npc_generic';
    const sp = this.add.sprite(at.x, at.y, t, opts.frame ?? (this.textures.get(t).has('0') ? 0 : undefined)).setOrigin(0.5, opts.originY ?? 1);
    sp.setAlpha(opts.alpha ?? 1).setDepth(opts.depth ?? at.y).setScale((opts.scale ?? 1) * texScale(t));
    if (opts.anim && this.anims.exists(opts.anim)) sp.play(opts.anim);
    this.actors.set(key, sp);
    return sp;
  }

  removeActor(key: string): void { this.actors.get(key)?.destroy(); this.actors.delete(key); }
  clearActors(): void { this.actors.forEach((a) => a.destroy()); this.actors.clear(); }

  /** 让一个演员走到某点（过场） */
  moveActor(key: string, to: Pt, sec: number): Promise<void> {
    const a = this.actors.get(key);
    if (!a) return Promise.resolve();
    const from = { x: a.x, y: a.y };
    return this.animate(sec, (p) => { a.setPosition(from.x + (to.x - from.x) * p, from.y + (to.y - from.y) * p).setDepth(a.y); });
  }

  /** 按场景时钟（游戏时间）推进的插值动画；不用 Phaser tween（它按真实时间走，和游戏逻辑步长不同步） */
  animate(sec: number, fn: (p: number) => void): Promise<void> {
    const start = this.time.now;
    return new Promise((resolve) => {
      const ev = this.time.addEvent({
        delay: 16, loop: true, callback: () => {
          const p = Math.min(1, (this.time.now - start) / (sec * 1000));
          fn(p);
          if (p >= 1) { ev.remove(); resolve(); }
        },
      });
    });
  }

  /** 剧情强制穿过红光点（带上全队跟随者），等转场结束 */
  forceCross(gateId: string): Promise<void> {
    const o = this.world?.obj(gateId);
    if (!o) return Promise.resolve();
    this.members.forEach((m) => { if (m !== this.active && m.layer === this.active.layer && !m.hidden && m.mode !== 'guard') { m.mode = 'follow'; const q = this.world!.nearestFree(m.layer, this.active, 2); m.x = q.x; m.y = q.y; } });
    return new Promise((resolve) => {
      this.crossGate(o);
      const check = () => { if (!this.crossing) resolve(); else this.time.delayedCall(100, check); };
      this.time.delayedCall(100, check);
    });
  }

  /** 'say' effect（关卡数据里烧印错误的提示） */
  sayEffect(text: string, speaker?: string): void { this.say(text, speaker ?? 'narrator'); }

  // ═════════════════════════════ 调试接口 ═════════════════════════════
  // ═════════════════════════════ 第二章：雷恩 / 玛琳 / 队伍（ch2_mechanics §1–§4） ═════════════════════════════
  /** 雷恩（花名册里、在当前地图） */
  get wren(): Member | undefined { const m = this.memberById('char_wren'); return m && onMap(m, this.world?.id ?? '') ? m : undefined; }
  private get strainT(): StrainTuning { return TU.strain as unknown as StrainTuning; }
  private get ch2T(): Ch2Tuning { return DATA.tuning as unknown as Ch2Tuning; }

  /** 每帧：头痛计时、读条、喝汽水、休息、汽水快捷键、来电与暗面布景 */
  private ch2Step(dt: number, ctl: boolean): void {
    const w = this.wren;
    if (w) {
      const resting = this.rest?.on && this.active === w ? this.rest.mul : 0;
      const wasCollapsed = w.collapse > 0;
      S.tick(w, dt, { layer: w.layer, running: ctl, rest_mul: resting, hold: !!this.ch2live?.strainHold }, this.strainT);
      if (wasCollapsed && w.collapse <= 0) this.hud.toast('雷恩缓过来了。（能力锁 10 秒）');
      if (!this.cutscene && w.strain >= this.strainT.mild && !this.state.getVar('ev_tip_wren_soda') && this.state.hasFlag('flag_ch2_electroscope_built')) {
        this.state.setVar('ev_tip_wren_soda', 1);
        if (this.state.itemCount('item_soda') > 0) this.hud.toast('背包里有汽水，雷恩可以喝（Z）');
      }
      // 重度：雷恩在 8 格内的收音机每 3 s 尖叫一次（暗面 64 px）
      if (w.layer === 'layer_dark' && w.strain >= this.strainT.mild) {
        this.radioScreamT -= dt;
        if (this.radioScreamT <= 0) {
          this.radioScreamT = 3;
          for (const o of this.world!.objects.values()) if (o.def.type === 'device' && o.def.props.device_type === 'radio' && this.world!.existsIn(o, 'layer_dark') && Math.hypot(o.def.x - w.x, o.def.y - w.y) <= 8 * TILE) this.noise.emit(o.def.x, o.def.y, 'layer_dark', 64, `scream_${o.def.id}`);
        }
      }
    }
    // 干扰：设备大声（blast）每秒一圈 96 px
    for (const [id, b] of [...this.blasts]) {
      b.t -= dt; b.pulse -= dt;
      const o = this.world!.obj(id);
      if (o && b.pulse <= 0) { b.pulse = DATA.abilities.ability_emp.radio_blast_interval; if (this.world!.existsIn(o, 'layer_dark')) this.noise.emit(o.def.x, o.def.y, 'layer_dark', DATA.abilities.ability_emp.radio_blast_noise, `blast_${id}`); }
      if (b.t <= 0) this.blasts.delete(id);
    }
    // 读条
    if (this.empChannel) {
      const a = this.active;
      if (a.id !== 'char_wren' || a.collapse > 0 || !ctl) this.interruptEmp('script');
      else if (this.inp.justDown('cancel')) this.interruptEmp('cancel');
      else if (E.channelStep(this.empChannel, dt) === 'done') { const c = this.empChannel; this.empChannel = null; this.resolveEmp(c.target, c.cfg); }
    }
    if (this.drinking > 0) { this.drinking -= dt; if (this.drinking <= 0) this.finishDrink(); }
    this.updateEnlargers(dt);
    this.ch2live.update(dt);
    this.shoveAnimT = Math.max(0, this.shoveAnimT - dt);
    // quick_item：键盘 Z 与"特写放大"共用（放大只在特写弹窗里生效）。
    // 12-16 实机测试 P-22：手柄"特写放大"和"能力"都是 X，雷恩放干扰时同一帧也喝掉一瓶汽水——能力键同时按下就不算喝。Q-10：手柄另有 L3 = 喝汽水（quick_item）
    if (ctl && !this.aim && !this.empAim && (sodaKeyPressed(this.inp.justDown('zoom'), this.inp.justDown('ability')) || this.inp.justDown('quick_item')) && this.active.id === 'char_wren') this.drinkSoda();
    if (this.rest?.on) {
      const a = this.active;
      const ax = this.inp.axis();
      if (a.id !== 'char_wren' || ax.x || ax.y || this.inp.justDown('cancel') || a.strain <= 0 || !ctl) { this.rest = null; if (a.strain <= 0) this.hud.toast('雷恩：……好多了。'); }
    }
  }

  // ── 干扰（R） ──
  private empCandidates(): E.EmpCandidate[] {
    const a = this.active, wm = this.world!;
    const out: E.EmpCandidate[] = [];
    for (const o of wm.objects.values()) {
      if (!wm.existsIn(o, a.layer) || !wm.isRevealed(o)) continue;
      const cfg = E.empConfigOf(o.def.type, o.def.props) ?? this.director.ch3.b2.empFor(o);
      if (!cfg) continue;
      let valid = E.empValid(cfg, String(o.s.state ?? ''), (f) => this.state.hasFlag(f));
      if (valid && (cfg.effect === 'overbright' || o.def.props.device_type === 'enlarger') && enlargerEmpReady(this.enlargerOf(o))) valid = false;
      if (valid && cfg.effect === 'toggle' && o.s.state === 'broken') valid = false;
      if (valid && cfg.effect === 'repair_to' && o.s.state !== 'broken' && !isRedLamp(o.def)) valid = false;
      if (valid && cfg.effect === 'off' && !this.watchers.find((x) => x.o === o)?.lit) valid = false;
      if (valid && (cfg.effect === 'power_on' || cfg.effect === 'unlock') && (o.s.state === (cfg.to_state ?? 'on') || o.s.open === true)) valid = false;
      if (valid && a.ability_lock > 0 && !cfg.ignore_lock) valid = false;
      if (valid && this.director.ch2.pro.empBlocked(o.def.id)) valid = false;
      if (!valid && cfg.effect === 'overbright') cfg.invalid_bark ??= enlargerEmpReady(this.enlargerOf(o));
      out.push({ id: o.def.id, x: o.def.x, y: o.def.y, cfg, valid });
    }
    return out;
  }

  private startEmpAim(): void {
    const a = this.active;
    if (this.peek) { this.hud.toast('窥视中不能干扰'); return; }
    if (a.collapse > 0) return;
    const cands = this.empCandidates();
    const range = DATA.abilities.ability_emp.range;
    const list = E.empTargets(a, cands, range);
    // 第二章序章：她身上没有对讲机，附近没有电器就不进瞄准
    if (this.director.ch2.pro.on) { list.pop(); if (!list.length) { this.showBark('附近没有要关掉的电器', a.id, () => ({ x: a.x, y: a.y - a.height - px(4) })); return; } }
    const anyIgnoreLock = list.some((t) => t.cfg.ignore_lock);
    const block = S.abilityBlock(a, anyIgnoreLock);
    if (block) { this.hud.toast(block); return; }
    if (a.ability_lock > 0) { const only = list.filter((t) => t.cfg.ignore_lock); list.splice(0, list.length, ...only); }
    if (list.length === 1 && list[0].id === E.WALKIE_TARGET) {
      const bad = E.invalidBark(a, cands, range);
      this.showBark(bad ?? '附近没有电器', a.id, () => ({ x: a.x, y: a.y - a.height - px(4) }));
    }
    this.empAim = { list, idx: 0 };
  }

  private updateEmpAim(): void {
    const ea = this.empAim!;
    if (this.inp.justDown('cancel') || this.inp.justDown('pause')) { this.empAim = null; return; }
    if (this.inp.justDown('move_right') || this.inp.justDown('move_down') || this.inp.justDown('switch_next')) ea.idx = (ea.idx + 1) % ea.list.length;
    if (this.inp.justDown('move_left') || this.inp.justDown('move_up')) ea.idx = (ea.idx + ea.list.length - 1) % ea.list.length;
    const t = ea.list[ea.idx];
    if (t.id !== E.WALKIE_TARGET) this.active.setFacingFromVec(t.x - this.active.x, t.y - this.active.y);
    if (this.inp.justDown('ability') || this.inp.justDown('interact')) { this.empAim = null; this.castEmp(t.id, t.cfg); }
  }

  /** 预计头痛（验电器预览指针）：已含标记减免 */
  private empPredicted(id: string, cfg: E.EmpConfig): number {
    const o = this.world!.obj(id);
    const marked = !!o && (o.markedUntil > this.now || this.markedTargets.has(id));
    const A = DATA.abilities.ability_emp;
    return this.active.strain + S.empCost(cfg.class, marked, A.strain_cost, A.marked_discount, cfg.strain_override);
  }

  /** 确认 → （可选）"可以吗？"对白 → 读条 → 结算 */
  private castEmp(id: string, cfg: E.EmpConfig): void {
    const a = this.active;
    const others = this.members.filter((m) => m !== a && m.layer === a.layer && onMap(m, this.world!.id)).map((m) => ({ id: m.id, dist: Math.hypot(m.x - a.x, m.y - a.y) }));
    const asker = E.consentAsker(cfg, { termsSet: this.state.hasFlag('flag_ch2_wren_terms'), others, lastConsentAt: this.consentAt.get(id) ?? null, now: this.now, memory_s: this.ch2T.emp.consent_memory_s });
    const go = () => { this.consentAt.set(id, this.now); this.startEmpChannel(id, cfg); };
    if (!asker) { this.startEmpChannel(id, cfg); return; }
    this.askConsent(asker, cfg, this.empPredicted(id, cfg) >= this.strainT.max, go, () => { this.state.incVar('var_ch2_consent_declined'); this.hud.toast('雷恩：……等一下。'); });
  }

  /**
   * "可以吗？"确认（§1.7）：读 DATA.dialogues[cfg.consent] 的第一个节点（speaker: asker、by_speaker、warn_line）。
   * 对白数据还没到时用占位句。选项：consent_decline 才有"等一下"。
   */
  private askConsent(asker: string, cfg: E.EmpConfig, warn: boolean, cast: () => void, cancel: () => void): void {
    const raw = cfg.consent ? (DATA.dialogues as Record<string, unknown>)[cfg.consent] as { nodes?: unknown } | undefined : undefined;
    type CNode = { speaker?: string; by_speaker?: Record<string, string>; text?: string; warn_line?: Record<string, string>; choices?: { text: string; action?: string; next?: string | null }[] };
    const nodes = raw?.nodes as Record<string, CNode> | CNode[] | undefined;
    const start = (raw as { start?: string } | undefined)?.start;
    const first = (Array.isArray(nodes) ? nodes[0] : nodes ? (start && nodes[start]) || Object.values(nodes)[0] : undefined) as CNode | undefined;
    // 选完后播雷恩的回答（选项 next 指向的节点，剧情 ch2_handover §4-3）
    const reply = (act: string) => { const nx = first?.choices?.find((c) => (c.action ?? 'cast') === act)?.next; const n = nx && nodes && !Array.isArray(nodes) ? nodes[nx] : undefined; if (n?.text) this.say(n.text, n.speaker ?? 'char_wren'); };
    const name = DATA.characters[asker]?.name ?? asker;
    const q = first?.by_speaker?.[asker] ?? first?.text ?? '……可以吗？';
    const wl = warn ? first?.warn_line?.[asker] ?? '你的指针……已经快顶到头了。' : null;
    const choices = E.consentChoices(cfg).map((act) => ({ act, text: first?.choices?.find((c) => (c.action ?? 'cast') === act)?.text ?? (act === 'cast' ? '……可以。' : '等一下。') }));
    const menu: ListMenu = new ListMenu(this.modals, () => choices.map((c) => ({ label: c.text, action: () => { menu.close(); reply(c.act); if (c.act === 'cast') cast(); else cancel(); } })), {
      title: `${name}：${wl ? `${wl}　` : ''}${q}`, foot: this.hud.touchKeys && this.director.inCh3 ? '点一项回答' : '↑↓ 选择　E 确定', cancelable: cfg.consent_decline === true, onCancel: cancel,
    });
    this.dlog.radio(asker, name, `${wl ? `${wl} ` : ''}${q}`);
    this.modals.push(menu);
  }

  private startEmpChannel(id: string, cfg: E.EmpConfig): void {
    const total = E.channelTime(cfg, this.ch2T.emp);
    const a = this.active;
    if (total <= 0) { this.resolveEmp(id, cfg); return; }
    const o = this.world!.obj(id);
    if (o && a.layer === 'layer_dark') this.noise.emit(o.def.x, o.def.y, 'layer_dark', TU.noise.emp, 'emp_warm');
    this.empChannel = { target: id, cfg, t: 0, total };
    if (o?.def.type === 'gate') { o.s.transition = 'powering'; this.world!.refreshSprite(o, this.viewLayer); }
    this.hud.toast('雷恩闭上眼睛……');
  }

  /** 读条被打断：只取消，不加头痛、不进冷却（§1.1） */
  interruptEmp(_why: E.ChannelInterrupt): void {
    if (!this.empChannel) return;
    const o = this.world?.obj(this.empChannel.target);
    if (o) { delete o.s.transition; this.world!.refreshSprite(o, this.viewLayer); }
    this.empChannel = null;
  }

  /** 结算：效果先生效 → 头痛（可能透支）→ 冷却 */
  private resolveEmp(id: string, cfg: E.EmpConfig): void {
    const a = this.active, wm = this.world!, A = DATA.abilities.ability_emp;
    const cost = this.empPredicted(id, cfg) - a.strain;
    const tgt = wm.obj(id);
    if (tgt && 'transition' in tgt.s) { delete tgt.s.transition; wm.refreshSprite(tgt, this.viewLayer); }
    if (id === E.WALKIE_TARGET) {
      this.walkieMuteUntil = this.now + A.walkie_mute_time;
      this.hud.toast('📻 对讲机全是雪花声（20 秒）');
    } else {
      const o = wm.obj(id);
      if (!o) return;
      delete o.s.transition;
      if (a.layer === 'layer_dark' || wm.existsIn(o, 'layer_dark')) this.noise.emit(o.def.x, o.def.y, 'layer_dark', TU.noise.emp, 'emp');
      this.applyEmpEffect(o, cfg);
    }
    a.ability_cooldown = A.cooldown;
    const mode = cfg.collapse_mode ?? 'loud';
    if (S.press(a, cost, this.strainT, mode).collapsed) this.onCollapse(a, mode);
    if (id !== E.WALKIE_TARGET) {
      const o = wm.obj(id);
      if (o && o.def.type === 'gate' && this.gateOpen(o) && (o.def.props.auto_cross || cfg.effect === 'repair_to' && cfg.collapse_mode === 'kneel_after_cross')) this.time.delayedCall(200, () => this.crossGate(o, true));
    }
  }

  private applyEmpEffect(o: WObj, cfg: E.EmpConfig): void {
    const wm = this.world!, v = this.viewLayer, p = o.def.props;
    switch (cfg.effect) {
      case 'toggle': wm.setObj(o.def.id, { state: o.s.state === 'on' ? 'off' : 'on' }, v); break;
      case 'off': { const sec = cfg.duration_s ?? ch3Tuning().watcher_extra.searchlight_off_s; this.watchers.find((x) => x.o === o)?.turnOff(sec); this.hud.toast(`探照灯灭了（${sec} 秒）`); break; }
      case 'flicker': o.flicker = DATA.abilities.ability_emp.faulty_lamp_flicker; o.flickerPulse = 0; this.hud.toast('灯开始闪了'); break;
      case 'blast': this.blasts.set(o.def.id, { t: DATA.abilities.ability_emp.radio_blast_time, pulse: 0 }); this.hud.toast('收音机突然大声响起来！'); break;
      case 'unlock': wm.setObj(o.def.id, { open: true, state: 'open' }, v); this.hud.toast('咔嗒——锁开了'); break;
      case 'power_on': {
        // 关卡地图把放大机写成 power_on → overbright：按过曝处理（机制 §4.4）
        if (p.device_type === 'enlarger' && cfg.to_state === 'overbright') {
          const e = this.enlargerOf(o);
          if (enlargerOverbright(e, this.ch2T.enlarger.overbright_s)) { this.enlargerRun.set(o.def.id, e); this.hud.toast('放大机的灯亮得刺眼……'); }
          break;
        }
        wm.setObj(o.def.id, { state: cfg.to_state ?? 'on', on: true }, v);
        if (p.circuit) wm.setCircuit(String(p.circuit), true, v);
        if (p.opens_gate) wm.setObj(String(p.opens_gate), { state: 'open' }, v);
        this.hud.toast(o.def.id === 'valve_motor' ? '嗡——停了' : '嗡——亮了');
        break;
      }
      case 'repair_to': {
        const to = cfg.to_state ?? 'open';
        const next = o.def.type === 'gate' && (o.s.state === 'broken' || (isRedLamp(o.def) && o.s.state === 'off')) ? to : null;
        if (next) wm.setObj(o.def.id, { state: next }, v);
        break;
      }
      case 'overbright': {
        const e = this.enlargerOf(o);
        if (enlargerOverbright(e, this.ch2T.enlarger.overbright_s)) { this.enlargerRun.set(o.def.id, e); this.hud.toast('放大机的灯亮得刺眼……'); }
        break;
      }
      default: break;
    }
    this.state.applyEffects(effectsProp(p.on_emp));
    this.state.applyEffects(effectsProp(p.on_success)); // 关卡地图用的名字（机制 §9.3），两个都认
    this.director.onRepaired(o);
  }

  /** 透支开始：暗面 96 px（quiet 不发）、计数 */
  private onCollapse(m: Member, mode: S.CollapseMode): void {
    this.state.incVar('var_ch2_wren_collapses');
    this.peek = null; this.empAim = null; this.interruptEmp('collapse'); this.rest = null;
    if (m.layer === 'layer_dark' && mode !== 'quiet') this.noise.emit(m.x, m.y, 'layer_dark', TU.noise.strain_collapse, 'collapse');
    this.cameras.main.shake(250, 0.003);
    this.hud.toast(`${m.name}抱着头蹲了下去……`);
  }

  /** 剧本推迟的透支（kneel_after_cross）：过完红光点后跪下 */
  private releasePendingCollapse(m: Member): void {
    if (!m.pending_collapse) return;
    S.startCollapse(m, this.strainT);
    this.state.incVar('var_ch2_wren_collapses');
    this.hud.toast(`${m.name}跪了下去。`);
  }

  // ── 汽水、休息 ──
  drinkSoda(): void {
    const w = this.wren;
    if (!w) { this.hud.toast('雷恩不在队里'); return; }
    const why = S.sodaBlock(w, w.layer === this.active.layer, this.state.itemCount('item_soda'));
    if (why === 'collapse') return;
    if (why) { this.hud.toast(why); return; }
    this.drinking = this.strainT.quick_drink_time ?? 1;
    if (w.layer === 'layer_dark') this.noise.emit(w.x, w.y, 'layer_dark', 16, 'soda');
  }
  private finishDrink(): void {
    const w = this.wren;
    if (!w || !this.state.removeItem('item_soda')) return;
    S.drinkSoda(w, this.strainT);
    this.hud.toast('雷恩喝了一口汽水。（头痛 −30）');
  }

  /** 能不能在这里休息：rest 物件（由交互开始）或暗面安全区（这里判断） */
  private restHere(): number {
    const a = this.active;
    if (a.id !== 'char_wren' || a.strain <= 0 || a.collapse > 0) return 0;
    if (this.monsters.some((m) => m.state === 'SCRIPTED_CHASE')) return 0;
    if (a.layer === 'layer_dark' && this.world!.isSafe('layer_dark', a.x, a.y)) return 1;
    return 0;
  }

  // ── 窥视（§1.3）：雷恩任意位置 ──
  private peekStartBlock(a: Member): string | null {
    const pb = this.director.peekBlock(a);
    if (pb) return pb;
    if (a.id === 'char_wren') {
      if (this.empAim || this.empChannel) return '';
      const b = S.abilityBlock(a);
      if (b) return b;
      const tr = this.world!.parsed.triggers.find((t) => t.props.peek_blocked && this.inRect(a, t));
      if (tr) return '这里看不过去';
      return null;
    }
    const P = TU.peek;
    const near = [...this.world!.objects.values()].some((o) => o.def.type === 'gate' && gatePeekable(o.s.state) && Math.hypot(o.def.x - a.x, o.def.y - a.y) <= P.radius_tiles * TILE);
    return near ? null : '离红光点太远，看不到另一边';
  }

  /** 雷恩窥视中：+6/s，到 100 立刻结束并透支；追踪叠影 peek_ghost 累计看见 */
  private wrenPeekTick(a: Member, dt: number): boolean {
    if (a.id !== 'char_wren') return false;
    if (S.press(a, TU.peek.wren_strain_per_sec * dt, this.strainT).collapsed) { this.onCollapse(a, 'loud'); return true; }
    for (const o of this.world!.objects.values()) {
      if (o.def.type !== 'peek_ghost') continue;
      const f = this.memberById(String(o.def.props.follow ?? 'char_theo'));
      if (!f || Math.hypot(f.x - a.x, f.y - a.y) > 6 * TILE) continue;
      this.peekGhostSeen += dt;
      const flag = String(o.def.props.seen_flag ?? 'flag_ch2_follower_seen');
      if (this.peekGhostSeen >= 2 && !this.state.hasFlag(flag)) { this.state.setFlag(flag); this.state.applyEffects(effectsProp(o.def.props.on_seen)); }
    }
    return false;
  }

  // ── 玛琳：撬、推开 ──
  private startPry(o: WObj): void {
    const a = this.active;
    const why = canPry(a.id, !!o.s.open);
    if (why) { this.say(String(o.def.props.text ?? why)); return; }
    const pp = pryProps(o.def.props, DATA.abilities.ability_crowbar as unknown as { pry_time: number; pry_noise: number });
    const mul = o.markedUntil > this.now ? (this.ch2T.crowbar_extra.pry_mark_mul ?? 1) : 1;
    this.hold = { id: o.def.id, t: 0, need: pp.pry_s * mul, noiseT: 999, kind: 'pry', verb: o.def.props.variant === 'wheel' ? '转阀门中' : undefined };
  }
  private finishPry(o: WObj): void {
    const wm = this.world!, pp = pryProps(o.def.props, DATA.abilities.ability_crowbar as unknown as { pry_time: number; pry_noise: number });
    wm.setObj(o.def.id, pryResultPatch(pp.variant), this.viewLayer);
    if (this.active.layer === 'layer_dark' || (pp.shared && wm.existsIn(o, 'layer_dark'))) this.noise.emit(o.def.x, o.def.y, 'layer_dark', pp.noise_radius, `pry_${o.def.id}`);
    this.hud.toast(o.def.props.variant === 'wheel' ? '吱——阀轮转开了' : pp.variant === 'door' ? '嘎吱——门撬开了' : '木板 / 铁条被撬了下来');
    if (this.active.layer === 'layer_real') this.alertWatchers({ x: o.def.x, y: o.def.y }, px(pp.noise_radius));
    this.state.applyEffects(effectsProp(o.def.props.on_pry));
  }

  private shove(): void {
    const a = this.active, A = DATA.abilities.ability_crowbar, X = this.ch2T.crowbar_extra;
    if (a.ability_cooldown > 0) { this.hud.toast(`推开冷却中（${Math.ceil(a.ability_cooldown)}s）`); return; }
    const t = shoveTarget(a, this.monsters.filter((m) => m.brain && this.monsterLayer(m) === a.layer).map((m) => ({ id: m.id, x: m.x, y: m.y, state: m.state, shovable: this.monsterShovable(m) })), X.shove_range_px);
    if (!t) return; // 没有目标：不触发、不进冷却
    this.shoveAnimT = 0.45;
    this.shoveMonster(t.id, false);
    a.ability_cooldown = A.shove_cooldown;
  }
  /** 推开一只叠影；scripted = 剧本推开（5.4 信号灯读条时），不吃冷却 */
  shoveMonster(id: string, scripted: boolean): void {
    const mo = this.monsters.find((m) => m.id === id);
    if (!mo) return;
    const a = scripted ? (this.memberById('char_marlene') ?? this.active) : this.active;
    const X = this.ch2T.crowbar_extra;
    const k = knockback(a, mo, X.shove_knockback_px);
    mo.brain.shove(k.dx, k.dy, DATA.abilities.ability_crowbar.shove_stun);
    if (this.monsterLayer(mo) === 'layer_dark') this.noise.emit(mo.x, mo.y, 'layer_dark', X.shove_noise, 'shove');
    this.hud.toast('玛琳一把把它推开了！');
    // 第 4 段强制教学：推开一次就解除（§2.2）
    if (!scripted && !this.state.hasFlag('flag_ch2_dark_shove_done') && this.monsterLayer(mo) === 'layer_dark') this.state.setFlag('flag_ch2_dark_shove_done');
  }
  private monsterLayer(_m: Monster): LayerId { return 'layer_dark'; }
  private monsterShovable(m: Monster): boolean {
    const o = this.world!.parsed.objects.find((x) => x.id === m.id);
    return o?.props.shovable !== false && !m.harmless;
  }

  // ── 底片曝光（§4.4）：放大机 ──
  private enlargerOf(o: WObj): EnlargerState {
    return this.enlargerRun.get(o.def.id) ?? { state: (['lamp_dead', 'lamp_weak', 'lamp_burnt'].includes(String(o.s.state)) ? o.s.state : 'lamp_dead') as EnlargerState['state'], loaded: !!o.s.loaded, dose: 0, overbright: 0 };
  }
  private updateEnlargers(dt: number): void {
    for (const [id, e] of [...this.enlargerRun]) {
      const r = enlargerStep(e, dt, this.ch2T.enlarger.dose_needed_s);
      if (r === 'burned') this.burnNegative(id);
      else if (r === 'idle') {
        // 过曝结束了、剂量不够：底片没烧完（R-10，提示先休息再来一次）
        this.enlargerRun.delete(id);
        this.director.onEnlargerFizzled();
      }
    }
  }
  /** 底片烧完：灯烧掉、收走底片、设 flag（过曝跑满 / 过曝中离开暗房共用） */
  private burnNegative(id: string): void {
    this.enlargerRun.delete(id);
    this.world?.setObj(id, { state: 'lamp_burnt' }, this.viewLayer);
    if (this.state.itemCount('item_negative_registered') > 0) this.state.removeItem('item_negative_registered');
    this.state.setFlag('flag_negative_burned'); this.state.setFlag('flag_afterimage_follower_gone');
    this.hud.toast('整卷底片烧成了一片白。');
  }
  /** 放大机交互：有底片就装；灯座坏了琼修；其余只看 */
  private useEnlarger(o: WObj): void {
    const e = this.enlargerOf(o);
    if (!e.loaded && this.state.itemCount('item_negative_registered') > 0) {
      this.world!.setObj(o.def.id, { loaded: true, state: e.state }, this.viewLayer);
      // 剧情 dlg_ch2_enlarger_loaded（之前没挂，只有 toast）；它的 seen_ 变量也是烧底片目标的一步
      if (!this.startDialogue('dlg_ch2_enlarger_loaded')) this.hud.toast('把底片装进了放大机');
      return;
    }
    if (e.state === 'lamp_dead') {
      if (!this.active.def.can_repair) { this.say(String(o.def.props.text ?? '灯座是坏的。也许琼能修好。')); return; }
      const marked = o.markedUntil > this.now;
      this.hold = { id: o.def.id, t: 0, need: DATA.abilities.ability_tune.repair.hold_time * (marked ? DATA.abilities.ability_mark.repair_time_mul : 1), noiseT: 999, kind: 'enlarger' };
      return;
    }
    // 地图 text（"灯座裂了"）只描述坏的时候；修好以后按状态说（以前修好了还说灯座裂了）
    this.say(enlargerLookText(e.state, e.loaded));
  }

  // ── 队伍（§3） ──
  get layerCap(): LayerCap { return (TU.party as unknown as { layer_cap: LayerCap }).layer_cap; }

  /** 分队面板（§3.2）：勾选进暗面的人，当前角色固定 */
  private openSplitPanel(o: WObj, goers: Member[]): void {
    const a = this.active, mapId = this.world!.id;
    const room = this.layerCap.dark - countIn(this.members, 'layer_dark', mapId);
    const locked = this.forcedRoster ? this.members.map((m) => m.id) : [];
    let picks = defaultPicks(goers.map((m) => m.id), a.id, room, this.forcedRoster);
    const menu: ListMenu = new ListMenu(this.modals, () => [
      ...goers.map((m) => ({ label: `${picks.includes(m.id) ? '☑' : '☐'} ${m.name}`, right: m === a ? '当前' : picks.includes(m.id) ? '进暗面' : '留守', disabled: m === a || locked.includes(m.id),
        action: () => { picks = togglePick(picks, m.id, a.id, room, locked); menu.refresh(); } })),
      { label: '▶ 出发', right: `${picks.length}/${room}`, action: () => { menu.close(); this.time.delayedCall(0, () => this.crossGate(o, true, goers.filter((m) => picks.includes(m.id)))); } },
    ], { title: `分队：暗面最多 ${this.layerCap.dark} 人`, foot: '↑↓ 选择　E 勾选 / 出发　Esc 不过去' + (this.forcedRoster?.note ? `　${this.forcedRoster.note}` : '') });
    this.modals.push(menu);
  }

  /** 对讲机技能指令（§3.4）：叫菲利克斯打 radio_ok 的目标 */
  private skillCommands(m: Member): { label: string; why: string | null; fn: () => void }[] {
    const out: { label: string; why: string | null; fn: () => void }[] = [];
    if (m.layer !== 'layer_real') return out;
    const wm = this.world!;
    if (m.def.ability === 'ability_slingshot') {
      const targets = [...wm.objects.values()].filter((o) => ['noise_target', 'lamp_faulty', 'switch_target', 'switch'].includes(o.def.type) && o.def.props.radio_ok && wm.existsIn(o, 'layer_real') && Math.hypot(o.def.x - m.x, o.def.y - m.y) <= 8 * TILE);
      if (!targets.length) out.push({ label: '打……', why: '他够不着。', fn: () => {} });
      for (const o of targets) out.push({ label: `打 ${String(o.def.props.radio_label ?? o.def.id)}`, why: this.state.itemCount('item_pebble') <= 0 ? '没有石子了' : m.ability_cooldown > 0 ? '他还在装石子' : null, fn: () => this.commandShoot(m, o) });
    }
    if (m.def.ability === 'ability_tune') out.push({ label: '调频', why: m.ability_cooldown > 0 ? '她的调频还没准备好' : null, fn: () => this.commandTune(m) });
    return out;
  }
  private commandShoot(m: Member, o: WObj): void {
    this.state.removeItem('item_pebble');
    m.ability_cooldown = DATA.abilities.ability_slingshot.cooldown;
    this.time.delayedCall(700, () => {
      this.hud.subtitle(`📻 ${m.name}：看我的。`, 2);
      this.pebbleHit(o, 'layer_real');
    });
  }
  private commandTune(m: Member): void {
    const T = DATA.abilities.ability_tune;
    m.ability_cooldown = T.cooldown;
    let n = 0;
    for (const mo of this.monsters) if (Math.hypot(mo.x - m.x, mo.y - m.y) <= T.radius_tiles * TILE) { mo.revealUntil = this.now + T.reveal_time; mo.ghostUntil = this.now + T.reveal_time; n++; }
    this.time.delayedCall(700, () => this.hud.subtitle(`📻 ${m.name}：${n ? `我这边收到 ${n} 个。` : '只有杂音。'}`, 3));
  }

  /** 弹弓 / 对讲机指令命中物件（复用石子的效果），shared 噪声对象在暗面同时发 80 px */
  private pebbleHit(hit: WObj, layer: LayerId): void {
    const wm = this.world!, N = TU.noise;
    const t = hit.def.type;
    if (t === 'lamp' && hit.s.state === 'on') { wm.setObj(hit.def.id, { state: 'broken' }, this.viewLayer); return; }
    if (t === 'lamp_faulty') { hit.flicker = DATA.abilities.ability_slingshot.faulty_lamp_flicker; hit.flickerPulse = 0; return; }
    if (t === 'switch' || t === 'switch_target') { const on = !hit.s.on; wm.setObj(hit.def.id, { on }, this.viewLayer); if (hit.def.props.circuit) wm.setCircuit(String(hit.def.props.circuit), on, this.viewLayer); return; }
    if (t === 'noise_target') {
      if (layer === 'layer_dark') this.noise.emit(hit.def.x, hit.def.y, 'layer_dark', Number(hit.def.props.radius ?? N.pebble_target), hit.def.id);
      const echo = sharedEcho(hit.def.props, hit.def.sync, layer, this.ch2T.shared_noise.dark_echo);
      if (echo > 0) this.noise.emit(hit.def.x, hit.def.y, 'layer_dark', echo, `shared_${hit.def.id}`);
      hit.ring = NOISE_RING_S; wm.refreshSprite(hit, this.viewLayer);
      this.hud.toast('哐——！');
      if (layer === 'layer_real') this.alertWatchers({ x: hit.def.x, y: hit.def.y });
      this.state.applyEffects(effectsProp(hit.def.props.on_hit));
      this.director.onNoiseHit(hit.def.id);
    }
  }

  // ── 剧本 effect 宿主（ch2 §9.4） ──
  setStrain(char: string, value: number, mode: 'set' | 'add' | 'at_least' | 'at_most'): void {
    const m = this.memberById(char) ?? this.allMembers.get(char);
    if (!m) return;
    S.setStrain(m, value, mode, this.strainT);
    if (mode === 'set' || mode === 'at_least') m.since_press = 0;
  }
  forceActive(char: string): void {
    const i = this.members.findIndex((m) => m.id === char);
    if (i >= 0 && i !== this.activeIdx) this.trySwitch(i, true);
  }
  forceRoster(dark: string[] | undefined, stay: string[] | undefined): void {
    this.forcedRoster = dark || stay ? { dark, stay, note: stay?.length ? `${stay.map((id) => DATA.characters[id]?.name ?? id).join('、')}留守` : undefined } : null;
  }
  relocateMember(char: string, map: string, spawn?: string): void {
    const m = this.memberById(char);
    if (!m || m === this.active) return;
    if (this.world && map === this.world.id) { this.placeMember(char, spawn === 'support_spawn' ? String(this.world.parsed.props.support_spawn ?? '') : spawn ?? '', 'wait', 'layer_real'); m.map = null; }
    else { m.map = map; m.mode = 'wait'; m.pendingSpawn = spawn ?? 'support_spawn'; }
  }
  setMember(char: string, patch: { switchable?: boolean; map?: string | null; grey_text?: string | null }): void {
    const m = this.memberById(char) ?? this.allMembers.get(char);
    if (!m) return;
    if (patch.switchable !== undefined) m.switchable = patch.switchable;
    if (patch.map !== undefined) m.map = patch.map;
    if (patch.grey_text !== undefined) m.grey_text = patch.grey_text;
    if (m.map && this.world && m.map !== this.world.id && m.mode === 'follow') m.mode = 'wait';
  }
  rosterChanged(): void {
    const ids = sortRoster(this.state.d.roster.filter((id) => DATA.characters[id]));
    if (ids.join() !== this.members.map((m) => m.id).join()) {
      const fresh = ids.filter((id) => !this.memberById(id));
      this.setRoster(ids);
      for (const id of fresh) { const m = this.memberById(id)!; if (this.world && m !== this.active) { const q = this.world.nearestFree(this.active.layer, { x: this.active.x, y: this.active.y + px(8) }, 3); m.layer = this.active.layer; m.x = q.x; m.y = q.y; m.mode = 'follow'; } }
    }
  }

  /** 世界层：干扰目标圈、读条、追踪叠影（雷恩窥视时）、头痛雪花 */
  private renderCh2World(g: Phaser.GameObjects.Graphics): void {
    const a = this.active;
    if (this.empAim) {
      const cur = this.empAim.list[this.empAim.idx];
      for (const t of this.empAim.list) {
        if (t.id === E.WALKIE_TARGET) continue;
        const sel = t === cur;
        g.lineStyle(1, t.cfg.class === 'large' ? 0xff8a3a : 0x8ad8ff, sel ? 1 : 0.5).strokeCircle(t.x, t.y, sel ? px(9) : px(7));
        if (sel) g.lineStyle(1, 0xffffff, 0.3).lineBetween(a.x, a.handY, t.x, t.y);
      }
      if (cur.id === E.WALKIE_TARGET) g.lineStyle(1, 0x8ad8ff, 1).strokeCircle(a.x, a.y - a.height - px(6), px(4));
    }
    if (this.empChannel) {
      const o = this.world!.obj(this.empChannel.target);
      if (o) g.lineStyle(1, 0xff8a3a, 0.4 + 0.4 * Math.sin(this.now * 20)).strokeCircle(o.def.x, o.def.y, px(10));
    }
    // 追踪叠影：只有雷恩窥视时画出来（§1.3）
    // 有 spr_afterimage_follower 时由 ch2live.renderFollower 画 sprite，这里只是没图时的占位
    if (this.peek && a.id === 'char_wren' && this.world && !this.textures.exists('spr_afterimage_follower')) {
      for (const o of this.world.objects.values()) {
        if (o.def.type !== 'peek_ghost' || (o.def.props.gone_flag && this.state.hasFlag(String(o.def.props.gone_flag))) || this.state.hasFlag('flag_afterimage_follower_gone')) continue;
        const f = this.memberById(String(o.def.props.follow ?? 'char_theo'));
        const x = f ? f.x - px(10) : o.def.x, y = f ? f.y : o.def.y;
        g.fillStyle(0x9aa0a8, 0.55).fillEllipse(x, y - px(14), px(12), px(26));
      }
    }
  }

  /** 屏幕层：琼的验电器（§1.6） */
  private renderElectroscope(gh: Phaser.GameObjects.Graphics, x0: number, y0: number): void {
    const w = this.wren;
    const mode = S.electroscopeMode(this.state.hasFlag('flag_ch2_electroscope_built'), !!w, this.active === w, w?.strain ?? 0, this.strainT.hud_show_threshold_when_follow ?? 30);
    if (!w || mode === 'none') return;
    const r = mode === 'full' ? px(11) : px(7);
    const cx = x0 + r + px(2), cy = y0 + r + px(2);
    const ang = (deg: number) => (deg - 90) * Math.PI / 180;
    gh.fillStyle(0x1a1612, 0.75).fillCircle(cx, cy, r + px(1));
    gh.lineStyle(1, 0xd8c8a8, 0.9).beginPath().arc(cx, cy, r, ang(-70), ang(70)).strokePath();
    const tick = (v: number, col: number) => { const t = ang(S.needleDeg(v)); gh.lineStyle(1, col, 1).lineBetween(cx + Math.cos(t) * (r - px(3)), cy + Math.sin(t) * (r - px(3)), cx + Math.cos(t) * r, cy + Math.sin(t) * r); };
    tick(this.strainT.mild, 0xffb040); tick(this.strainT.severe, 0xff4030);
    const lvl = S.strainLevel(w.strain, this.strainT);
    const jit = lvl === 'severe' ? 2 : lvl === 'mild' ? 1 : 0;
    const j = jit ? (Math.floor(this.now * 4) % 2 ? jit : -jit) : 0;
    const locked = w.ability_lock > 0 || w.collapse > 0;
    const col = locked ? 0x888888 : lvl === 'severe' ? 0xff4030 : lvl === 'mild' ? 0xffb040 : 0xf0f0f0;
    const needle = (v: number, c: number, alpha: number) => { const t = ang(S.needleDeg(v) + j); gh.lineStyle(1, c, alpha).lineBetween(cx, cy, cx + Math.cos(t) * (r - px(1)), cy + Math.sin(t) * (r - px(1))); };
    // 预览：瞄准干扰时画 strain + 消耗
    if (this.empAim && this.active === w) {
      const cur = this.empAim.list[this.empAim.idx];
      const pv = this.empPredicted(cur.id, cur.cfg);
      needle(Math.min(100, pv), pv >= this.strainT.max ? 0xff2020 : 0xffffff, 0.45);
      if (pv >= this.strainT.max) gh.fillStyle(0xff2020, 1).fillTriangle(cx + r, cy - r, cx + r - px(3), cy - r + px(4), cx + r, cy - r + px(3));
    }
    needle(w.strain, col, 1);
    if (locked) {
      const left = w.collapse > 0 ? 1 : w.ability_lock / this.strainT.ability_lock_after_collapse;
      gh.lineStyle(1, 0xaaaaaa, 1).beginPath().arc(cx, cy, r + px(1), -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2).strokePath();
      gh.fillStyle(0xaaaaaa, 1).fillRect(cx - px(1.5), cy + px(2), px(3), px(2.5));
    }
  }

  /** 数字键在蹲下时也能切走（controls §5 的唯一例外） */
  private tickSwitchKeys(): void {
    (['switch_1', 'switch_2', 'switch_3', 'switch_4', 'switch_5'] as const).forEach((k, i) => { if (this.inp.justDown(k)) this.trySwitch(i); });
    if (this.switchNextTap) this.trySwitch((this.activeIdx + 1) % this.members.length);
  }

  /**
   * 队伍栏展开（用户选的"头像圆标"方案）：Tab / 手柄 RB 轻按 = 换下一个人（松开时换），按住 ≥ PARTY_HOLD_S 秒 = 展开完整列表，松开收起；
   * 触屏长按头像栏同理。返回本帧是否是一次"轻按"。
   */
  private partyHoldT = -1;
  private switchNextTap = false;
  touchPartyHold = false;
  private partyHoldTick(dt: number): boolean {
    const down = this.inp.isDown('switch_next') || this.touchPartyHold;
    if (down) {
      this.partyHoldT = this.partyHoldT < 0 ? 0 : this.partyHoldT + dt;
      if (this.partyHoldT >= PARTY_HOLD_S) this.hud.setPartyExpanded(true);
      return false;
    }
    const tap = this.partyHoldT >= 0 && this.partyHoldT < PARTY_HOLD_S && !this.hud.partyIsExpanded && !this.touchPartyTapConsumed;
    this.partyHoldT = -1; this.touchPartyTapConsumed = false;
    this.hud.setPartyExpanded(false);
    return tap;
  }
  private touchPartyTapConsumed = false;

  debugSwitchLayer(): void {
    const a = this.active, to = otherLayer(a.layer);
    for (const m of this.members) if (m === a || m.mode === 'follow') { m.layer = to; const q = this.world!.nearestFree(to, m, 4); m.x = q.x; m.y = q.y; }
    this.setBike(false);
    this.viewKey = '';
  }
  debugTeleport(map: string, spawn: string): void {
    this.setBike(false);
    if (map !== this.world?.id) this.loadMap(map, spawn, this.active.layer);
    else {
      const p = this.world.spawn(spawn); // 对象 ID 时已经落在对象下方一格
      if (!p) return;
      this.members.forEach((m, i) => { if (m === this.active || m.mode === 'follow') { const q = this.world!.nearestFree(m.layer, { x: p.x - i * px(6), y: p.y }, 4); m.x = q.x; m.y = q.y; } });
      this.trail = [{ x: this.active.x, y: this.active.y }];
    }
  }
  debugInfo(): string {
    const a = this.active;
    const lines = [
      `地图 ${this.world?.id ?? '-'}  视图 ${this.viewLayer}`,
      `当前 ${a.id} (${a.x.toFixed(0)},${a.y.toFixed(0)}) 电量 ${a.battery.toFixed(1)} ${a.flashlightOn ? (a.focus ? '聚光' : '普通光') : '关'}`,
      `检查点 ${this.checkpoint?.id ?? '-'}  被抓 ${this.state.getVar('var_catch_count') ?? 0}  声波 ${this.noise.rings.length}`,
      `资源 ${String(this.registry.get('asset_source') ?? '')}  FPS ${this.game.loop.actualFps.toFixed(0)}`,
      `段落 ${this.director.segmentLabel()}  队伍 ${this.state.d.roster.join(',')}  胶卷 ${this.state.d.film.state}/${this.state.d.film.exposures.join(',')}  门电量 ${this.gatePower ?? '-'}`,
      ...this.monsters.map((m) => `${m.id}: ${STATE_LABEL[m.state]} (${m.x.toFixed(0)},${m.y.toFixed(0)})${m.harmless ? ' 示范' : ''}`),
    ];
    return lines.join('\n');
  }
}
