// 第三章布景 → 美术图（art_handover 2026-12-23「第三章第一批出图」、关卡地图的 prop_ch3_* / gate_ch3_* / 物件）。纯逻辑。
// 位置单位是背景像素（每格 64）；图的锚点取 manifest 的 origin。
export interface Ch3Decor {
  key: string;
  /** 锚点落在背景图的哪个像素 */
  bg: [number, number];
  /** 补丁图（东门、泵房门、排水口）：紧贴背景，画在所有角色下面 */
  patch?: boolean;
  /** 遮挡排序用的底边（背景像素），默认 = bg 的 y */
  foot?: number;
}
export interface Ch3DecorCtx { state: unknown; hasFlag: (f: string) => boolean; /** 探照灯亮着 */ lit: boolean; /** 胶卷已经从铁盒里拿走 */ rollTaken: boolean }

const CELL = 64;
/** 物件格的下沿中点 */
const cell = (x: number, y: number): [number, number] => [(x + 0.5) * CELL, (y + 1) * CELL];
/** 立高木箱的躲藏点 → 地图格（关卡 northridge_outskirts.mjs） */
export const HIDE_CRATES: Record<string, [number, number]> = { hide_ch3_lane_a1: [23, 13], hide_ch3_lane_a2: [25, 13], hide_ch3_lane_b1: [29, 13], hide_ch3_lane_b2: [31, 13], hide_ch3_truck_back: [29, 9] };
const PUMPKIN: Record<string, string> = { smile: 'a', tri: 'b', round: 'c' };

/** 自己有图、不再画通用小图标的物件 */
export const CH3_OWN_ART = ['inspect_hess_toolbox', 'device_pry_pump_house', 'hide_ch3_lane_a1', 'hide_ch3_lane_a2', 'hide_ch3_lane_b1', 'hide_ch3_lane_b2', 'hide_ch3_truck_back', 'hide_ch3_crate_1', 'hide_ch3_crate_2', 'hide_ch3_crate_3',
  // 第二批：读卡门有自己的开关图；隧道三扇锁着的门、开盘机、红色电话画在背景里
  ...['n1', 'n2', 'n3', 'n4', 'n6', 'n7', 'n8', 'n9'].flatMap((n) => [`hide_tunnel_${n}a`, `hide_tunnel_${n}b`]), // 木箱、铁柜画在背景里
  'door_pump_key', 'door_archive_reader', 'door_tunnel_boiler_locked', 'door_tunnel_dead_end_locked', 'door_tunnel_annex_locked', 'device_archive_reel_deck', 'device_archive_red_phone'];
/** 竖着的 3 格门：锚点在中间那格的中心；开着的图画在人下面 */
const vdoor = (name: string, open: boolean, x: number, y: number): Ch3Decor[] => [{ key: `st_door_${name}_${open ? 'open' : 'closed'}`, bg: [(x + 0.5) * CELL, (y + 0.5) * CELL], patch: open, foot: (y + 2) * CELL }];

export function ch3Decor(id: string, props: Record<string, unknown>, c: Ch3DecorCtx): Ch3Decor[] | null {
  switch (id) {
    // 东侧集装箱：后排底边在 y13 线（壁龛里的人画在它前面），前面三块底边在 y15 线
    case 'prop_ch3_container_east':
      return [{ key: 'prop_ch3_container_row_back', bg: [1728, 832] }, { key: 'prop_ch3_container_a', bg: [1376, 960] }, { key: 'prop_ch3_container_b', bg: [1760, 960] }, { key: 'prop_ch3_container_c', bg: [2112, 960] }];
    case 'prop_ch3_container_west': return [{ key: 'prop_ch3_container_west', bg: [512, 960] }];
    case 'prop_ch3_truck_box': return [{ key: 'prop_ch3_truck_box', bg: [2016, 704] }, { key: 'prop_ch3_pallets', bg: [2176, 704] }];
    case 'gate_ch3_east': return [{ key: `st_gate_ch3_east_${c.state === 'closed' ? 'closed' : 'open'}`, bg: [2438, 832], patch: true }];
    case 'prop_ch3_drain_open': return [{ key: 'prop_ch3_drain_open', bg: [792, 1142], patch: true }];
    case 'prop_ch3_pump_door_open': return [{ key: `st_device_pry_pump_house_${c.hasFlag('flag_ch3_pump_door_open') ? 'open' : 'closed'}`, bg: [2016, 288], patch: true }];
    case 'searchlight_ch3_yard': return [{ key: `st_searchlight_ch3_yard_${c.lit ? 'on' : 'off'}`, bg: [1952, 288], foot: 384 }];
    case 'prop_ch3_pickup': return [{ key: c.hasFlag('flag_ch3_departed') ? 'prop_ch3_pickup_loaded' : 'prop_ch3_pickup', bg: [800, 896] }];
    case 'chair_backroom_host': return [{ key: 'st_chair_backroom_host_empty', bg: [608, 512] }];
    case 'inspect_hess_toolbox': return [{ key: `st_inspect_hess_toolbox_${c.hasFlag('flag_ch3_toolbox_open') ? 'open' : 'closed'}`, bg: [224, 576] }];
    case 'inspect_hess_ledger': return [{ key: 'st_inspect_hardware_ledger', bg: [928, 240], foot: 256 }];
    case 'door_pump_key': return vdoor('pump_key', c.hasFlag('flag_ch3_key_door_open'), 45, 9);
    case 'door_archive_reader': return vdoor('archive_reader', c.hasFlag('flag_ch3_archive_door_open'), 3, 8);
    case 'prop_tunnel_shutter_s1': return vdoor('shutter_s1', false, 33, 9);
    case 'prop_tunnel_shutter_s2': return vdoor('shutter_s2', false, 19, 9);
    case 'door_tunnel_boiler_locked': case 'door_tunnel_dead_end_locked': case 'door_tunnel_annex_locked': case 'device_archive_reel_deck': case 'device_archive_red_phone': return [];
    case 'inspect_photo_cabinet_ch3': return c.rollTaken ? [{ key: 'st_inspect_photo_cabinet_disassembled', bg: [672, 192] }] : [];
  }
  // 躲藏点：通道壁龛和货车旁各立一只高木箱；场地上的三处已经有 prop_ch3_crates_* 的箱堆，不重复画
  if (HIDE_CRATES[id]) return [{ key: 'prop_ch3_crate_tall', bg: cell(...HIDE_CRATES[id]) }];
  if (/^hide_(ch3_crate|tunnel)_/.test(id)) return [];
  if (/^prop_ch3_crates/.test(id)) {
    const [x, y] = String(props.span).split(',').map(Number);
    return [{ key: 'prop_ch3_crates_a', bg: [(x + 1) * CELL, (y + 1) * CELL] }];
  }
  if (/^prop_ch3_pumpkin/.test(id)) {
    const [x, y] = String(props.span).split(',').map(Number);
    return [{ key: `prop_ch3_pumpkin_${PUMPKIN[String(props.art_key).split('_').pop()!] ?? 'a'}_${c.hasFlag('flag_ch3_plan_set') ? 'on' : 'off'}`, bg: cell(x, y) }];
  }
  return null;
}
