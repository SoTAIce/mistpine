// 事件 → 声音的映射（audio.md §3、§3.1、§7）。纯逻辑，可单测。
// noise.emit 的 source 标签 → 音效 ID，这样声波和声音永远对得上（audio.md §10 第 3 条）。

export interface NoiseHint {
  /** 声源附近的地图物件（门、开关、noise_target、坏灯、躲藏点） */
  objId?: string;
  objType?: string;
  /** 石子是不是打在叠影身上 */
  monsterHit?: boolean;
}

/** 由轮询负责、emit 时不再重复播放的 source（避免同一事件响两次） */
export const POLLED_SOURCES = new Set(['battery_swap', 'radio', 'hide', 'tune', 'repair']);
/** 门、开关的状态变化也由轮询负责（两层都要播） */
export const POLLED_TYPES = new Set(['door', 'switch']);

export function hideKind(id: string | undefined): 'locker' | 'bush' | 'wardrobe' {
  const s = id ?? '';
  if (/locker/.test(s)) return 'locker';
  if (/bush|shrub|hedge/.test(s)) return 'bush';
  return 'wardrobe';
}

/**
 * 一次 noise.emit → 播放哪个音效。返回 null = 不由这里播（脚步、轮询负责的事件）。
 * 脚步用 'step'，由调用方按地面材质另行处理。
 */
export function cueForNoise(source: string, radius: number, lure: boolean, hint: NoiseHint = {}): string | null {
  if (source.startsWith('step_')) return 'step';
  if (POLLED_SOURCES.has(source) || (hint.objType && POLLED_TYPES.has(hint.objType))) return null;
  switch (source) {
    case 'gate': return 'gate_land';
    case 'sling': return 'sling_fire';
    case 'pebble': {
      if (hint.monsterHit) return 'pebble_monster';
      if (hint.objType === 'noise_target') {
        const id = hint.objId ?? '';
        if (/bell/.test(id)) return 'pebble_bell';
        if (/locker|cabinet/.test(id)) return 'pebble_locker';
        return 'pebble_can';
      }
      return radius >= 80 ? 'pebble_can' : 'pebble_ground';
    }
    case 'can_kick': return 'can_kick';
    case 'radio_cmd': return 'radio_cmd';
    case 'gate_flicker': return 'gate_flicker';
    default: break;
  }
  if (source.startsWith('flicker_')) return 'flashlight_flicker';
  if (lure || hint.objType === 'lamp_faulty' || hint.objType === 'lamp') return 'lamp_buzz';
  return 'thud';
}

/** 大声波（最大半径 ≥ 80）额外叠一层低频尾音，长度 = 圆环扩散时长（audio.md §3）。null = 不加。 */
export function lowTailFor(radius: number, ringSpeed = 64): number | null {
  return radius >= 80 ? radius / ringSpeed : null;
}

/** 叠影状态切换 → 一次性音效（audio.md §3.1）。null = 没有。 */
export function monsterCue(prev: string | null, next: string): string | null {
  if (prev === next) return null;
  if (next === 'ALERT') return 'af_alert';
  if (next === 'STUNNED') return 'af_stun';
  if (prev === 'STUNNED' && (next === 'SCRIPTED_CHASE' || next === 'CHASE')) return 'af_recover';
  if (next === 'RETREAT') return 'af_retreat';
  if (next === 'SEARCH') return 'af_search';
  return null;
}

/** 低鸣循环的参数：音高倍率、摩擦声速率（0 = 停）、起伏深度 */
export function humParams(state: string, listening: boolean): { pitch: number; scrape: number; wobble: number } {
  switch (state) {
    case 'CHASE':
    case 'SCRIPTED_CHASE': return { pitch: Math.SQRT2, scrape: 2.2, wobble: 0.1 }; // 升高半个八度，摩擦变急
    case 'EDGE_WAIT': return { pitch: 1, scrape: 0, wobble: 0.6 }; // 起伏，像在嗅
    case 'ALERT': return { pitch: 1.06, scrape: 0, wobble: 0.15 };
    case 'STUNNED': return { pitch: 0.8, scrape: 0, wobble: 0 };
    case 'RETREAT': return { pitch: 0.9, scrape: 1.2, wobble: 0.1 };
    case 'SEARCH': return { pitch: 1, scrape: 0.6, wobble: 0.2 };
    default: return { pitch: 1, scrape: listening ? 0 : 0.8, wobble: 0.1 }; // PATROL：停下倾听时摩擦声停
  }
}

// ───────── 音乐与环境声 ─────────

export type MusicTrack = 'none' | 'title' | 'real' | 'real_night' | 'dark' | 'chase';

export function musicFor(s: { hasWorld: boolean; title: boolean; layer: string; night: boolean; chase: boolean }): MusicTrack {
  if (s.title || !s.hasWorld) return s.title ? 'title' : 'none';
  if (s.layer === 'layer_dark') return s.chase ? 'chase' : 'dark';
  return s.night ? 'real_night' : 'real';
}

export type Ambience = 'none' | 'street' | 'school' | 'forest' | 'forest_night' | 'room' | 'dark';

export function ambienceFor(mapId: string | null, layer: string, outdoor: boolean, night: boolean): Ambience {
  if (!mapId) return 'none';
  if (layer === 'layer_dark') return 'dark';
  if (/school/.test(mapId)) return 'school';
  if (/forest|northridge|outskirts/.test(mapId)) return night ? 'forest_night' : 'forest';
  if (/street|town/.test(mapId)) return 'street';
  return outdoor ? 'street' : 'room';
}

/** 对白打字音：每个说话人一个固定音高（Hz），不同角色听得出区别 */
export function typeVoicePitch(speaker: string): number {
  let h = 0;
  for (const c of speaker) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  if (speaker === 'narrator' || speaker === 'system') return 520;
  return 600 + (h % 9) * 55;
}

/** 门 / 开关状态变化 → 音效 */
export function doorCue(type: string, id: string): string {
  if (type === 'switch') return 'switch_click';
  return /locker|cabinet/.test(id) ? 'door_metal' : 'door_wood';
}
