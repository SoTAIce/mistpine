// 第二章物件 → 美术状态图（art_handover 2026-12-09「第二章正式出图」表）。纯逻辑。
// 返回贴图名和锚点；null = 不画（或交给通用 st_<id>_<state> 规则）。
import { signalArt } from './objects';

export interface Decor {
  key: string;
  /** 锚点：bottom = 底边中点对齐物件格下沿（通用规则）；tl = 左上角放在 at（格坐标）；center = 中心放在 at（格坐标） */
  anchor: 'bottom' | 'tl' | 'center';
  at?: [number, number];
  /** 有这个动画就播（monster_bridge_mass_idle 等） */
  anim?: string;
}

export interface DecorCtx {
  id: string;
  type: string;
  state: unknown;
  /** 对象按 requires_flag / skip_if_flag 判定的"存在" */
  present: boolean;
  dark: boolean;
  hasFlag: (f: string) => boolean;
  hasTex: (k: string) => boolean;
  /** gate_river_signal 的过渡（暗面点亮读条中 = powering） */
  transition?: string | null;
}

const pick = (c: DecorCtx, base: string): string | null => (c.dark && c.hasTex(`${base}_dark`) ? `${base}_dark` : c.hasTex(base) ? base : null);

export function ch2Decor(c: DecorCtx): Decor | null {
  switch (c.id) {
    case 'gate_river_signal': {
      // spent 复用 broken；flicker 只有暗面版
      const art = signalArt(String(c.state), c.transition ?? null, c.dark);
      const key = art === 'flicker' ? (c.hasTex('st_gate_river_signal_flicker_dark') ? 'st_gate_river_signal_flicker_dark' : null) : pick(c, `st_gate_river_signal_${art}`);
      return key ? { key, anchor: 'bottom', anim: art === 'flicker' ? 'st_gate_river_signal_flicker_dark_flicker' : undefined } : null;
    }
    case 'gate_main_street_soda': {
      // 招牌点亮后盖住背景原招牌；左上角 = 背景像素 (1664,40)（背景每格 64 px）= 格 (26, 0.625)
      if (c.state === 'dead') return c.hasTex('st_gate_main_street_soda_closed') ? { key: 'st_gate_main_street_soda_closed', anchor: 'tl', at: [26, 0.625] } : null; // 第三章通关后灯管全灭
      if (c.state !== 'open' && !c.hasFlag('flag_ch2_gate_soda_open')) return null;
      const key = pick(c, 'st_gate_main_street_soda_open');
      return key ? { key, anchor: 'tl', at: [26, 0.625] } : null;
    }
    case 'blocker_main_van_a': {
      // 一张图画两辆车 + 路障；van_b 不画。车撤走后（第二章、暗面主街走完）换 _gone 图
      if (!c.hasFlag('flag_ch2_start')) return null;
      const key = c.present ? 'st_main_street_roadblock_present' : 'st_main_street_roadblock_gone';
      return c.hasTex(key) ? { key, anchor: 'tl', at: [1.5, 16] } : null;
    }
    case 'chair_backroom_seat': {
      if (!c.present || c.state === 'absent') return null;
      const key = c.state === 'occupied' ? 'st_backroom_empty_chair_b' : 'st_backroom_empty_chair_a';
      return c.hasTex(key) ? { key, anchor: 'bottom' } : null;
    }
    case 'door_frame_dark_a':
      // 暗面主街门框（美术左上锚点背景像素 (256,1088) = 格 (4,17)）；两格竖排共用一张图，_b 不画
      return c.dark && c.present && c.hasTex('st_door_frame_dark') ? { key: 'st_door_frame_dark', anchor: 'tl', at: [4, 17] } : null;
    case 'door_pry_main_dark_boards': {
      // 木板：钉着 / 撬开（中心背景像素 (288,1248) = 格 (4.5,19.5)）
      const key = c.state === 'open' ? 'st_door_pry_main_dark_boards_pried' : 'st_door_pry_main_dark_boards_nailed';
      return c.dark && c.present && c.hasTex(key) ? { key, anchor: 'center', at: [4.5, 19.5] } : null;
    }
    case 'rest_spot_darkroom':
      return c.present && c.hasTex('st_darkroom_rest_point') ? { key: 'st_darkroom_rest_point', anchor: 'bottom' } : null;
    case 'monster_bridge_mass':
      // 只在暗面；中心放格 (31.6,12.5)（美术按背景断口实际位置）
      return c.dark && c.present && c.hasTex('monster_bridge_mass')
        ? { key: 'monster_bridge_mass', anchor: 'center', at: [31.6, 12.5], anim: c.state === 'turning' ? 'monster_bridge_mass_turn' : 'monster_bridge_mass_idle' }
        : null;
  }
  return null;
}

/** env 触发区的布景图（暗面晾挂底片三张，格 (20,17)(22,17)(24,17)） */
export function envDecor(id: string, hasTex: (k: string) => boolean): { key: string; tx: number; ty: number }[] {
  if (id !== 'env_hanging_film') return [];
  return (['a', 'b', 'c'] as const).map((s, i) => ({ key: `st_env_hanging_film_${s}`, tx: 20 + i * 2, ty: 17 })).filter((d) => hasTex(d.key));
}
