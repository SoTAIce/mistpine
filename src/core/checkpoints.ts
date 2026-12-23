import type { LayerId } from '../types/data';

// 进图检查点（slice_flow §4 的表）：null = 不设新检查点，沿用上一个
const MAP_CP: Record<string, string | null | Partial<Record<LayerId, string | null>>> = {
  map_backroom: 'cp_backroom', map_main_street: 'cp_main_street', map_gray_house: 'cp_gray_house',
  map_photo_shop: null, map_hardware_store: null,
  map_school: 'cp_school_yard', map_northridge_outskirts: 'cp_outskirts_tower',
  map_forest_edge: { layer_real: 'cp_forest_road', layer_dark: null },
  map_station_tunnel: 'cp_tunnel_1', map_station_archive: 'cp_archive', map_tower_pool: 'cp_pool_real',
};
/** 进图检查点 ID；表里没有的地图（测试地图）用 cp_<map>；返回 null 表示不设 */
export const mapCheckpointId = (mapId: string, layer: LayerId = 'layer_real'): string | null => {
  if (!(mapId in MAP_CP)) return `cp_${mapId.replace(/^map_/, '')}`;
  const v = MAP_CP[mapId];
  return v === null || typeof v === 'string' ? v : v[layer] ?? null;
};

/**
 * 地图上的检查点按 flag 是否存在：skip_if_flag 满足、或第三章专用的（requires_flag: flag_ch3_*）还没到时候，就当没有这个检查点。
 * 第一、二章的 requires_flag 检查点保持原来的行为（走进去提示"现在还不能去那里"）。
 */
export function checkpointLive(props: Record<string, unknown>, hasFlag: (f: string) => boolean): boolean {
  const req = String(props.requires_flag ?? '');
  return !(req.startsWith('flag_ch3_') && !hasFlag(req)) && !(String(props.skip_if_flag ?? '').startsWith('flag_ch3_') && hasFlag(String(props.skip_if_flag)));
}

/** 第三章专用的东西（flag_ch3_*）还没到第三章：出口、触发区一律静默，第一、二章走过去什么都不提示 */
export function ch3Silent(props: Record<string, unknown>, hasFlag: (f: string) => boolean): boolean {
  return String(props.requires_flag ?? '').startsWith('flag_ch3_') && !hasFlag('flag_ch3_start');
}
