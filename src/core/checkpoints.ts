import type { LayerId } from '../types/data';

// 进图检查点（slice_flow §4 的表）：null = 不设新检查点，沿用上一个
const MAP_CP: Record<string, string | null | Partial<Record<LayerId, string | null>>> = {
  map_backroom: 'cp_backroom', map_main_street: 'cp_main_street', map_gray_house: 'cp_gray_house',
  map_photo_shop: null, map_hardware_store: null,
  map_school: 'cp_school_yard', map_northridge_outskirts: 'cp_outskirts_tower',
  map_forest_edge: { layer_real: 'cp_forest_road', layer_dark: null },
};
/** 进图检查点 ID；表里没有的地图（测试地图）用 cp_<map>；返回 null 表示不设 */
export const mapCheckpointId = (mapId: string, layer: LayerId = 'layer_real'): string | null => {
  if (!(mapId in MAP_CP)) return `cp_${mapId.replace(/^map_/, '')}`;
  const v = MAP_CP[mapId];
  return v === null || typeof v === 'string' ? v : v[layer] ?? null;
};
