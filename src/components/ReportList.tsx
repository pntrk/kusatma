import type { TurnReport } from '@kusatma/rules';
import { StatIcon } from './icons';
import { EntryTag } from './MissionPicker';
import { Section } from './ui';

export function ReportView({ report, compact }: { report: TurnReport; compact?: boolean }) {
  return (
    <article className={`report ${compact ? 'compact' : ''}`}>
      <header className="report-head">
        <span className="report-day">
          <StatIcon kind="radio" size={14} />
          {report.day === 0 ? 'KUŞATMA BAŞLANGICI · 1. SABAH' : `${report.day}. GÜNÜN GECESİ · SABAH RAPORU`}
        </span>
        <span className="report-stamp">KAYIT #{String(report.day).padStart(2, '0')}</span>
      </header>
      <div className="report-entries">
        {report.entries.length === 0 ? (
          <p className="entry neutral">Sessiz bir gece geçti. Sokaklardan ne silah ne ayak sesi geldi.</p>
        ) : (
          report.entries.map((e, i) => (
            <p key={i} className={`entry ${e.tone}`}>
              <EntryTag tag={e.tag} />
              {e.text}
            </p>
          ))
        )}
      </div>
    </article>
  );
}

export function ReportList({ reports }: { reports: TurnReport[] }) {
  return (
    <Section
      title="Sığınak Günlüğü"
      subtitle="Gece keşifleri, baskınlar, hastalıklar ve şehirde yaşanan her şeyin kaydı."
      aside={<span className="mono muted small">{reports.length} kayıt</span>}
    >
      <div className="journal-stack">
        {reports.map((r) => (
          <ReportView key={r.day} report={r} />
        ))}
      </div>
    </Section>
  );
}
