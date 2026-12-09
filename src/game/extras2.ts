// 第二批互动（GDD #64 第二批）的纯逻辑：D3 收音机调频、D4 隐藏拍摄点 + 相册、探索日志、E14 贴纸机代币。
// 不依赖 Phaser，单测直接测。三个会话的数据 ID 不一致，这里用对照表接起来（待主会话裁决，见 code_handover.md）。
import radioStationsJson from '../data/radio_stations.json';
import photoSecretsJson from '../data/photo_secrets.json';
import exploreJson from '../data/explore_log.json';
import extrasJson from '../data/extras_text.json';

// ───────────── D3 收音机 ─────────────
export interface Station { freq: number; name: string; radio: string | string[]; dark?: string; cue?: string; explore?: string }
export interface RadioDevice { name: string; stations: Station[] }
export const RADIO = radioStationsJson as unknown as { devices: Record<string, RadioDevice>; static_hints: string[]; dark_overlay: string[] };
export const FREQ_MIN = 88.0, FREQ_MAX = 108.0, FREQ_STEP = 0.1;
/** 听得清的窗口（±，MHz） */
export const TUNE_WINDOW = 0.3;
/** 停在台上多久才开始播（秒） */
export const TUNE_SETTLE_S = 0.6;

/** 关卡物件 id → 剧情数据里的收音机 key */
export const RADIO_DEVICE_LINK: Record<string, string> = {
  device_backroom_radio: 'radio_backroom',
  device_photo_shop_radio: 'radio_photo_shop',
};

export const clampFreq = (f: number): number => Math.round(Math.min(FREQ_MAX, Math.max(FREQ_MIN, f)) * 10) / 10;

/** 当前频率落在哪个台的窗口里（最近的那个），信号强度 0–1（正中 = 1，窗口边 = 0） */
export function tune(stations: Station[], freq: number): { station: Station | null; signal: number } {
  let best: Station | null = null, bd = Infinity;
  for (const s of stations) { const d = Math.abs(s.freq - freq); if (d < bd) { bd = d; best = s; } }
  if (!best || bd > TUNE_WINDOW + 1e-6) return { station: null, signal: 0 };
  return { station: best, signal: Math.max(0, 1 - bd / (TUNE_WINDOW + 0.05)) };
}

/** 该播哪条消息：暗面优先 dark；数组按次数轮流 */
export function stationMessage(s: Station, timesHeard: number, dark: boolean): string {
  if (dark && s.dark) return s.dark;
  return Array.isArray(s.radio) ? s.radio[timesHeard % s.radio.length] : s.radio;
}
/** 存次数的 vars 键 */
export const stationVar = (device: string, s: Station): string => `dial_${device}_${String(s.freq).replace('.', '_')}_i`;

// ───────────── D4 隐藏拍摄点 ─────────────
export interface PhotoSecretText { map: string; title: string; caption: string; shoot_text: string; explore: string }
export const PHOTO_SECRETS = photoSecretsJson as unknown as {
  photo_secrets: Record<string, PhotoSecretText>;
  set_bonus: { title: string; caption: string; explore: string };
};
/**
 * 关卡 photo_secret 物件的 photo_id → [剧情文字 id, 美术照片图]。
 * 关卡放的位置、剧情写的六张、美术画的六张是三套，按"同一张地图 / 题材最接近"对上；
 * 五金店防盗镜和松林人影没有对应文字，暂借纸飞机 / 划痕的文字（待剧情 / 美术统一）。
 */
export const PHOTO_SECRET_LINK: Record<string, { text: string; image: string }> = {
  photo_secret_backroom_glow: { text: 'ps_backroom_vent', image: 'photo_secret_glow_scrawl' },
  photo_secret_window_reflection: { text: 'ps_photo_shop_reflection', image: 'photo_secret_window_reflection' },
  photo_secret_water_stain: { text: 'ps_gray_window_prints', image: 'photo_secret_fog_handprint' },
  photo_secret_yard_glow: { text: 'ps_school_water_stain', image: 'photo_secret_stain_figure' },
  photo_secret_forest_figure: { text: 'ps_forest_tree_marks', image: 'photo_secret_puddle_sky' },
  photo_secret_hardware_mirror: { text: 'ps_main_street_paper_plane', image: 'photo_secret_empty_swing' },
};
export const PHOTO_SECRET_IDS = Object.keys(PHOTO_SECRET_LINK);
/** 拍到的 vars：ps_shot_<photo_id> = 拍时的 var_map_transitions + 1（> 0）；换过一次图就算冲洗好 */
export const psShotVar = (id: string): string => `ps_shot_${id}`;
export function psDeveloped(shotAt: number, transitions: number): boolean { return shotAt > 0 && transitions + 1 > shotAt; }

// ───────────── 探索日志 ─────────────
export interface ExploreEntry { group: string; title: string; text: string; source: string }
export const EXPLORE = exploreJson as unknown as { creator_keys: string[]; entries: Record<string, ExploreEntry> };
export const exploreVar = (key: string): string => `explore_${key}`;
/** 制作者彩蛋关掉时不记、不显示 */
export const isCreatorKey = (key: string): boolean => EXPLORE.creator_keys.includes(key);
/** 播放的内容 ID（对白 / 电话录音 / 自言自语）→ 探索日志 key。没列的内容不记 */
export const CONTENT_EXPLORE: Record<string, string> = {
  dlg_extra_arcade_cheat_ezr: 'arcade_cheat_ezr',
  dlg_extra_arcade_badge_dust: 'arcade_badge_dust', dlg_extra_arcade_badge_full: 'arcade_badge_full', dlg_extra_arcade_badge_empty: 'arcade_badge_empty',
  dlg_extra_arcade_top: 'arcade_top_beaten', dlg_extra_arcade_top_alt: 'arcade_top_beaten',
  dlg_extra_dice_nat20: 'dice_nat20', dlg_extra_dice_nat1: 'dice_nat1', dlg_extra_dice_three20: 'dice_three20', dlg_extra_dice_three1: 'dice_three1',
  dlg_extra_knock_secret: 'knock_secret', dlg_extra_knock_early: 'knock_early', dlg_extra_booth_call: 'booth_call',
  radio_phone_not_here: 'phone_not_here', radio_phone_answering_machine: 'phone_answering', radio_phone_request_line: 'phone_request_line',
  radio_phone_video_rental: 'phone_video_rental', radio_phone_911: 'phone_911', radio_phone_crossed_out: 'crossed_out_call',
  inspect_forest_fence: 'bark_fence', inspect_school_police_tape: 'bark_patrol', event_save_chips: 'bark_chips', event_hide_20s: 'bark_hide',
};
/** 日志里显示的条目（按数据顺序）：已记的给标题 + 正文，没记的给 null；制作者彩蛋关掉时不列 */
export function exploreRows(has: (key: string) => boolean, creatorOn: boolean): { key: string; e: ExploreEntry; found: boolean }[] {
  return Object.entries(EXPLORE.entries).filter(([k]) => creatorOn || !isCreatorKey(k)).map(([key, e]) => ({ key, e, found: has(key) }));
}

// ───────────── E14 贴纸机 ─────────────
export interface Sticker { n: number; name: string; text: string }
export const EXTRAS = extrasJson as unknown as {
  e9_debug_room: { title: string; body: string; hidden_cell: { label: string; text: string; after: string }; exit_hint: string };
  e14_sticker_machine: { inspect_text: string; need_token: string; insert: string; done: string; all_collected_note: string; stickers: Sticker[] };
  e15_ch1_teaser: { text: string };
  e16_loading_tips: { tips: string[] };
  e17_mascot: { name: string; arcade_corner_caption: string; gus_remark: string; gus_remark_char: string };
};
export const STICKERS = EXTRAS.e14_sticker_machine.stickers;
/** 贴纸图：8 张都有图标（mascot 字段保留给以后没图的贴纸，用 spr_mascot_mist 的表情帧） */
export const STICKER_ART: Record<number, { icon?: string; mascot?: string }> = {
  1: { icon: 'icon_sticker_smile' }, 2: { icon: 'icon_sticker_yawn' }, 3: { icon: 'icon_sticker_flashlight' }, 4: { icon: 'icon_sticker_camera' },
  5: { icon: 'icon_sticker_gold' }, 6: { icon: 'icon_sticker_redlight' }, 7: { icon: 'icon_sticker_rocket' }, 8: { icon: 'icon_sticker_sleep' },
};
export const MASCOT_FRAMES = ['neutral', 'happy', 'sleepy', 'surprised', 'sad', 'wink'];
/** 已吐几张（vars.sticker_n）；代币：古斯的代币道具（E13）+ 代币存量 vars.token_bank（纪念章 / 榜首 / 拍摄点集齐 / E9 格子） */
export const STICKER_VAR = 'sticker_n';
export const TOKEN_BANK = 'token_bank';
/** 每个来源给几枚、只给一次（vars.token_from_<来源>） */
export const TOKEN_SOURCES: Record<string, number> = {
  arcade_badge_dust: 1, arcade_badge_full: 1, arcade_badge_empty: 1, arcade_top_beaten: 1, photo_set: 2, arcade_debug_inner: 1,
};
export type StickerResult = { kind: 'done' } | { kind: 'no_token' } | { kind: 'dispense'; sticker: Sticker; useItem: boolean; last: boolean };
/** 投一枚：先用道具代币，再用存量 */
export function stickerInsert(dispensed: number, hasItemToken: boolean, bank: number): StickerResult {
  if (dispensed >= STICKERS.length) return { kind: 'done' };
  if (!hasItemToken && bank <= 0) return { kind: 'no_token' };
  return { kind: 'dispense', sticker: STICKERS[dispensed], useItem: hasItemToken, last: dispensed + 1 >= STICKERS.length };
}
