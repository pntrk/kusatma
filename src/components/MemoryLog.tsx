import type { Memory } from '@kusatma/rules';

const TONE_ICON: Record<Memory['tone'], string> = { kind: '♥', cruel: '✕', neutral: '•' };

/** Günlükte "Kararlar ve izleri": verilen kararlar ve geri dönen sonuçları. */
export function MemoryLog({ memories }: { memories: Memory[] }) {
  if (memories.length === 0) {
    return (
      <p className="muted small memory-empty">
        Henüz iz bırakan bir karar yok. Keşifte ve kapıda vereceğin kararlar burada birikir; bazıları bir gün geri döner.
      </p>
    );
  }
  const list = [...memories].sort((a, b) => b.day - a.day);
  return (
    <ol className="memory-log">
      {list.map((m) => (
        <li key={m.id} className={`memory tone-${m.tone} ${m.returnedDay !== undefined ? 'returned' : ''}`}>
          <span className="memory-icon" aria-hidden="true">
            {TONE_ICON[m.tone]}
          </span>
          <div>
            <span className="mono small muted">{m.day}. gün</span>
            <p>{m.text}</p>
            {m.returnedDay !== undefined ? (
              <p className="memory-echo">
                ↻ {m.returnedDay}. gün geri döndü{m.outcome ? `: ${m.outcome}` : '.'}
              </p>
            ) : m.echoScene ? (
              <p className="memory-pending">Bu karar henüz kapanmadı.</p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
