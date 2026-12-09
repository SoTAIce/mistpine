// GDD #64 第二批互动：收音机、隐藏拍摄点、探索日志、贴纸机、E9、E16
import { describe, expect, it } from 'vitest';
import manifestJson from '../../public/assets/manifest.json';
import { DATA } from '../data';
import {
  CONTENT_EXPLORE, EXPLORE, EXTRAS, PHOTO_SECRETS, PHOTO_SECRET_LINK, RADIO, RADIO_DEVICE_LINK, STICKERS, STICKER_ART, TOKEN_SOURCES,
  clampFreq, exploreRows, isCreatorKey, psDeveloped, stationMessage, stickerInsert, tune,
} from '../game/extras2';
import { debugRoomReady } from '../ui/arcade';
import { mixTips } from '../ui/loading';

const manifest = manifestJson as unknown as { key: string }[] | { assets?: { key: string }[]; entries?: { key: string }[] };
const MAPS = import.meta.glob('../data/maps/ch1/*.json', { eager: true }) as Record<string, { default: { layers: { type: string; objects: unknown[] }[] } }>;
const keys = new Set<string>((Array.isArray(manifest) ? manifest : manifest.assets ?? manifest.entries ?? []).map((e) => e.key));
const mapObjs = (id: string): { name: string; type: string; properties?: { name: string; value: unknown }[] }[] => {
  const m = MAPS[`../data/maps/ch1/${id}.json`].default;
  return m.layers.filter((l) => l.type === 'objectgroup').flatMap((l) => l.objects) as { name: string; type: string; properties?: { name: string; value: unknown }[] }[];
};
const prop = (o: { properties?: { name: string; value: unknown }[] }, n: string) => o.properties?.find((p) => p.name === n)?.value;

describe('D3 收音机', () => {
  const st = RADIO.devices.radio_backroom.stations;
  it('窗口 ±0.3 内命中最近的台，正中信号最强；窗口外只有静电', () => {
    expect(tune(st, 91.7).station?.name).toBe('雾松调频');
    expect(tune(st, 91.7).signal).toBeCloseTo(1);
    expect(tune(st, 91.5).station?.freq).toBe(91.7);
    expect(tune(st, 91.5).signal).toBeLessThan(tune(st, 91.6).signal);
    expect(tune(st, 92.1).station).toBeNull();
    expect(clampFreq(87)).toBe(88); expect(clampFreq(108.94)).toBe(108); expect(clampFreq(100.25)).toBe(100.3);
  });
  it('数组按次数轮流；暗面用 dark 变体', () => {
    const news = st[0];
    expect([0, 1, 2, 3].map((i) => stationMessage(news, i, false))).toEqual(['radio_dial_news_1', 'radio_dial_news_2', 'radio_dial_news_3', 'radio_dial_news_1']);
    expect(stationMessage(news, 0, true)).toBe('radio_dial_news_dark');
    expect(stationMessage(st[3], 0, true)).toBe('radio_dial_farm'); // 没有 dark 变体
  });
  it('两台收音机物件都在地图上，对上剧情数据；所有台的消息都在 radio.json', () => {
    expect(mapObjs('map_backroom').some((o) => o.name === 'device_backroom_radio')).toBe(true);
    expect(mapObjs('map_photo_shop').some((o) => o.name === 'device_photo_shop_radio')).toBe(true);
    for (const k of Object.values(RADIO_DEVICE_LINK)) expect(RADIO.devices[k]).toBeTruthy();
    const ids = Object.values(RADIO.devices).flatMap((d) => d.stations.flatMap((s) => [...[s.radio].flat(), ...(s.dark ? [s.dark] : [])]));
    for (const id of [...ids, ...RADIO.dark_overlay]) expect(DATA.radio[id], id).toBeTruthy();
    expect(keys.has('st_radio_on') && keys.has('st_radio_off') && keys.has('st_sticker_machine_idle') && keys.has('st_sticker_machine_dispense')).toBe(true);
  });
});

describe('D4 隐藏拍摄点', () => {
  it('关卡放的 6 个 photo_secret 都对得上文字和照片图', () => {
    const maps = ['map_backroom', 'map_main_street', 'map_gray_house', 'map_school', 'map_forest_edge', 'map_hardware_store'];
    const placed = maps.flatMap(mapObjs).filter((o) => o.type === 'photo_secret').map((o) => String(prop(o, 'photo_id')));
    expect(placed.sort()).toEqual(Object.keys(PHOTO_SECRET_LINK).sort());
    for (const l of Object.values(PHOTO_SECRET_LINK)) {
      expect(PHOTO_SECRETS.photo_secrets[l.text], l.text).toBeTruthy();
      expect(keys.has(l.image), l.image).toBe(true);
    }
    expect(new Set(Object.values(PHOTO_SECRET_LINK).map((l) => l.text)).size).toBe(6);
    expect(new Set(Object.values(PHOTO_SECRET_LINK).map((l) => l.image)).size).toBe(6);
  });
  it('换过一次图才冲好', () => {
    expect(psDeveloped(0, 5)).toBe(false);
    expect(psDeveloped(4, 3)).toBe(false); // 在第 3 次换图后拍的（记 4）
    expect(psDeveloped(4, 4)).toBe(true);
  });
});

describe('探索日志', () => {
  it('每个条目都有触发点（电视台没物件，暂缺）', () => {
    const triggered = new Set<string>([
      ...Object.values(CONTENT_EXPLORE),
      ...Object.values(RADIO.devices).flatMap((d) => d.stations.map((s) => s.explore ?? '')),
      ...Object.values(PHOTO_SECRETS.photo_secrets).map((p) => p.explore), PHOTO_SECRETS.set_bonus.explore,
      'arcade_ranking_zzz', 'arcade_fastest', 'arcade_debug_room', 'arcade_debug_inner', 'mascot_seen', 'sticker_1', 'sticker_all', 'ch1_end_teaser', 'loading_tip_seen',
    ]);
    const missing = Object.keys(EXPLORE.entries).filter((k) => !triggered.has(k));
    expect(missing).toEqual(['tv_midnight', 'tv_farm', 'tv_gym', 'tv_signoff']);
  });
  it('内容 ID 都真实存在（对白 / 电话录音 / 自言自语）', () => {
    for (const id of Object.keys(CONTENT_EXPLORE)) expect(!!(DATA.dialogues[id] || DATA.radio[id] || DATA.barks[id]), id).toBe(true);
    for (const k of Object.values(CONTENT_EXPLORE)) expect(EXPLORE.entries[k], k).toBeTruthy();
  });
  it('制作者彩蛋关掉时不列 C 层条目', () => {
    const all = exploreRows(() => false, true).length;
    const off = exploreRows(() => false, false);
    expect(all - off.length).toBe(EXPLORE.creator_keys.length);
    expect(off.some((r) => r.key === 'ch1_end_teaser')).toBe(false);
    expect(off.some((r) => r.key === 'arcade_debug_room')).toBe(true); // E9 已改 A 层
  });
});

describe('E14 贴纸机', () => {
  it('固定顺序：先用道具代币，再用存量；吐完就停', () => {
    expect(stickerInsert(0, false, 0).kind).toBe('no_token');
    const a = stickerInsert(0, true, 3);
    expect(a.kind === 'dispense' && a.sticker.n === 1 && a.useItem).toBe(true);
    const b = stickerInsert(1, false, 3);
    expect(b.kind === 'dispense' && b.sticker.n === 2 && !b.useItem).toBe(true);
    const last = stickerInsert(STICKERS.length - 1, false, 1);
    expect(last.kind === 'dispense' && last.last).toBe(true);
    expect(stickerInsert(STICKERS.length, true, 9).kind).toBe('done');
  });
  it('代币总数（E13 一枚 + 各来源）正好够吐完；每张贴纸都有图', () => {
    expect(1 + Object.values(TOKEN_SOURCES).reduce((a, b) => a + b, 0)).toBe(STICKERS.length);
    for (const st of STICKERS) expect(keys.has(STICKER_ART[st.n]?.icon ?? ''), String(st.n)).toBe(true); // 8 张都有图标
    expect(DATA.items.item_arcade_token).toBeTruthy();
  });
});

describe('E9 / E16 / 遗留特写', () => {
  it('调试画面（A 层，不看制作者彩蛋开关）：秘籍或三章集齐、没进过', () => {
    const v = (o: Record<string, number>) => (k: string) => o[k];
    expect(debugRoomReady(v({ egg_ezr: 1 }))).toBe(true);
    expect(debugRoomReady(v({ egg_ezr: 1, arcade_debug_seen: 1 }))).toBe(false);
    expect(debugRoomReady(v({ arcade_badge_dust: 1, arcade_badge_full: 1 }))).toBe(false);
    expect(debugRoomReady(v({ arcade_badge_dust: 1, arcade_badge_full: 1, arcade_badge_empty: 1 }))).toBe(true);
    expect(isCreatorKey('arcade_debug_room') || isCreatorKey('arcade_debug_inner')).toBe(false);
    expect(EXPLORE.creator_keys.sort()).toEqual(['arcade_top_beaten', 'ch1_end_teaser', 'loading_tip_seen']);
    expect(EXTRAS.e9_debug_room.hidden_cell.text).toBeTruthy();
  });
  it('加载提示隔条混排', () => {
    expect(mixTips(['a', 'b', 'c'], ['X', 'Y'])).toEqual(['a', 'X', 'b', 'Y', 'c']);
    expect(EXTRAS.e16_loading_tips.tips.length).toBeGreaterThan(0);
  });
  it('两张遗留特写叠号码：取件单 0142、机箱背面 0117（接在街机正面后面）', () => {
    const slip = DATA.closeups.inspect_photo_shop_counter;
    expect(slip.image).toBe('cu_photo_shop_pickup_slip');
    expect(slip.overlay?.lines.join('')).toContain('555-0142');
    const back = DATA.closeups.inspect_backroom_arcade.then!;
    expect(back.image).toBe('cu_backroom_arcade_back');
    expect(back.overlay?.lines.join('')).toContain('555-0117');
    expect(DATA.closeups.inspect_backroom_arcade.overlay).toBeUndefined();
  });
});
