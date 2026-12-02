// 对话记录（GDD §11 #47）：对白、选项、对讲机都记进来，保留最近 300 条，随存档保存。纯逻辑，可单测。

export type LogEntry =
  | { kind: 'line'; speaker: string; name: string; text: string }
  | { kind: 'choice'; options: string[]; picked: number }
  | { kind: 'radio'; speaker: string; name: string; text: string };

export const LOG_LIMIT = 300;

export class DialogueLog {
  entries: LogEntry[] = [];
  /** 每次变动 +1（界面判断要不要重画） */
  rev = 0;
  constructor(public limit = LOG_LIMIT) {}

  push(e: LogEntry): void {
    // 同一句连续记两次（重画同一节点）只算一条
    const last = this.entries[this.entries.length - 1];
    if (last && e.kind !== 'choice' && last.kind === e.kind && last.speaker === e.speaker && last.text === e.text) return;
    this.entries.push(e);
    if (this.entries.length > this.limit) this.entries.splice(0, this.entries.length - this.limit);
    this.rev++;
  }

  line(speaker: string, name: string, text: string): void { this.push({ kind: 'line', speaker, name, text }); }
  radio(speaker: string, name: string, text: string): void { this.push({ kind: 'radio', speaker, name, text }); }
  choice(options: string[], picked: number): void { this.push({ kind: 'choice', options: [...options], picked }); }

  clear(): void { this.entries = []; this.rev++; }

  toSave(): LogEntry[] { return this.entries.map((e) => ({ ...e, ...(e.kind === 'choice' ? { options: [...e.options] } : {}) }) as LogEntry); }

  /** 读档：只收认得的条目，超出上限的截掉旧的 */
  load(raw: unknown): void {
    const out: LogEntry[] = [];
    if (Array.isArray(raw)) for (const r of raw) {
      if (!r || typeof r !== 'object') continue;
      const o = r as Record<string, unknown>;
      if ((o.kind === 'line' || o.kind === 'radio') && typeof o.text === 'string') out.push({ kind: o.kind, speaker: String(o.speaker ?? ''), name: String(o.name ?? ''), text: o.text });
      else if (o.kind === 'choice' && Array.isArray(o.options)) out.push({ kind: 'choice', options: o.options.map(String), picked: Number(o.picked ?? -1) });
    }
    this.entries = out.slice(-this.limit);
    this.rev++;
  }
}
