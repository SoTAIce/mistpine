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

/**
 * 第一章全部合法检查点 ID（slice_flow §4 总表，GDD §11 #35、#43）。
 * 穿越红光点本身不生成检查点（#43）；第一章地图里 setCheckpoint 收到表外 ID，开发/测试模式下在控制台警告。
 */
export const CH1_CHECKPOINT_IDS: readonly string[] = [
  'cp_backroom', 'cp_main_street', 'cp_gray_house', 'cp_school_yard', 'cp_school_hall',
  'cp_school_dark_entry', 'cp_school_long_hall', 'cp_school_classroom', 'cp_school_darkroom_back',
  'cp_forest_road', 'cp_forest_cabin', 'cp_dark_forest_entry', 'cp_dark_forest_wall',
  'cp_outskirts_tower', 'cp_outskirts_escape',
];

/** 是第一章地图（进图检查点表里有它） */
export const isCh1Map = (mapId: string): boolean => mapId in MAP_CP;

/** 第一章地图里的表外检查点 ID → 返回警告文本；合法或非第一章地图返回 null */
export const checkpointWarning = (mapId: string, id: string): string | null =>
  isCh1Map(mapId) && !CH1_CHECKPOINT_IDS.includes(id) ? `[checkpoint] ${mapId} 里设置了表外检查点 ${id}（slice_flow §4）` : null;
