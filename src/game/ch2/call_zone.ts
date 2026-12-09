// 【不要应答】call_zone（第 5 段专用，ch2_mechanics §4.1、§9.3）。纯逻辑状态机：宿主每帧 step，发生应答时 respond。
export const CALL_ZONE_MAP = 'map_river_bridge';

export interface CallDef { at: number; name: string; scripted?: string }
export interface CallZoneDef {
  id: string;
  calls: CallDef[];
  chorus_end_at: number;
  radio_lock: boolean;
  response_strain: number;
  counts_as_response: string[];
}

export function parseCallZone(id: string, props: Record<string, unknown>, T: { chorus_end_at: number; response_strain: number }): CallZoneDef {
  const j = (v: unknown) => (typeof v === 'string' ? (() => { try { return JSON.parse(v); } catch { return undefined; } })() : v);
  return {
    id,
    calls: (j(props.calls) as CallDef[] | undefined) ?? [
      { at: 5, name: 'char_theo' }, { at: 11, name: 'char_june' }, { at: 17, name: 'char_marlene' }, { at: 23, name: 'char_wren', scripted: 'evt_wren_near_answer' },
    ],
    chorus_end_at: Number(props.chorus_end_at ?? T.chorus_end_at),
    radio_lock: props.radio_lock !== false,
    response_strain: Number(props.response_strain ?? T.response_strain),
    counts_as_response: (j(props.counts_as_response) as string[] | undefined) ?? ['dialogue', 'interact', 'radio_reply', 'radio_command'],
  };
}

/** 校验：call_zone 只能放在 map_river_bridge */
export function callZoneAllowed(mapId: string): boolean { return mapId === CALL_ZONE_MAP; }

export type CallEvent = { kind: 'call'; name: string; scripted?: string } | { kind: 'finish' } | { kind: 'response' };

export class CallZoneRun {
  t = 0;
  next = 0;
  over: null | 'finished' | 'responded' = null;
  constructor(readonly def: CallZoneDef) {}
  get active(): boolean { return this.over === null; }
  get radioLocked(): boolean { return this.active && this.def.radio_lock; }

  step(dt: number): CallEvent[] {
    if (!this.active) return [];
    this.t += dt;
    const out: CallEvent[] = [];
    while (this.next < this.def.calls.length && this.t >= this.def.calls[this.next].at) {
      const c = this.def.calls[this.next++];
      out.push({ kind: 'call', name: c.name, scripted: c.scripted });
    }
    if (this.t >= this.def.chorus_end_at) { this.over = 'finished'; out.push({ kind: 'finish' }); }
    return out;
  }

  /** 动作算不算应答：只在合唱期间、动作人在区内、动作类型在 counts_as_response 里 */
  isResponse(action: string, actorInZone: boolean): boolean {
    return this.active && actorInZone && this.def.counts_as_response.includes(action);
  }

  respond(): CallEvent[] {
    if (!this.active) return [];
    this.over = 'responded';
    return [{ kind: 'response' }];
  }
}
