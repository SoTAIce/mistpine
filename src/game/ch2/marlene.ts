// 玛琳：撬（door_pry）、推开（R）（ch2_mechanics §2）。纯逻辑。

export interface PryProps { pry_s: number; noise_radius: number; shared: boolean; variant: 'door' | 'board' | 'bars' }

export function pryProps(props: Record<string, unknown>, defaults: { pry_time: number; pry_noise: number }): PryProps {
  const v = String(props.variant ?? 'door');
  return {
    pry_s: Number(props.pry_s ?? defaults.pry_time),
    noise_radius: Number(props.noise_radius ?? defaults.pry_noise),
    shared: props.sync === 'shared' || props.shared === true,
    variant: (v === 'board' || v === 'bars' ? v : 'door'),
  };
}

/** 撬开后的对象状态：门 → open；木板 / 铁条 → 消失（taken） */
export function pryResultPatch(variant: PryProps['variant']): Record<string, unknown> {
  return variant === 'door' ? { open: true, state: 'open' } : { open: true, taken: true, state: 'open' };
}

export function canPry(charId: string, opened: boolean): string | null {
  if (opened) return null;
  return charId === 'char_marlene' ? null : '撬不开。也许玛琳有办法。';
}

/** 撬的进度：按住推进，松手清零。返回 'done' 表示完成。 */
export function pryStep(t: number, held: boolean, dt: number, total: number): { t: number; done: boolean } {
  if (!held) return { t: 0, done: false };
  const n = t + dt;
  return { t: n, done: n >= total };
}

export interface ShoveTarget { id: string; x: number; y: number; state: string; shovable: boolean }

/** 推开的目标：碰撞框中心 ≤ range、CHASE / SCRIPTED_CHASE、可推，取最近 */
export function shoveTarget(from: { x: number; y: number }, monsters: ShoveTarget[], range: number): ShoveTarget | null {
  let best: ShoveTarget | null = null, bd = Infinity;
  for (const m of monsters) {
    if (!m.shovable) continue;
    if (m.state !== 'CHASE' && m.state !== 'SCRIPTED_CHASE') continue;
    const d = Math.hypot(m.x - from.x, m.y - from.y);
    if (d <= range && d < bd) { bd = d; best = m; }
  }
  return best;
}

/** 推开后的走向：普通追逐 → 僵直后 RETREAT；剧本追逐 → 僵直后继续追 */
export function shoveAfter(state: string): 'RETREAT' | 'SCRIPTED_CHASE' {
  return state === 'SCRIPTED_CHASE' ? 'SCRIPTED_CHASE' : 'RETREAT';
}

/** 击退向量：从推的人指向叠影，长 knock 像素 */
export function knockback(from: { x: number; y: number }, to: { x: number; y: number }, knock: number): { dx: number; dy: number } {
  const d = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { dx: ((to.x - from.x) / d) * knock, dy: ((to.y - from.y) / d) * knock };
}
