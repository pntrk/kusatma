import { ITEMS, ITEM_RARITY, type ItemId, type TurnReport } from '@kusatma/rules';
import { itemShortUse } from '../itemGraph';
import { ItemThumb } from './ItemMedia';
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
          report.entries.map((e, i) => {
            const itemPairs = e.items
              ? (Object.entries(e.items) as [ItemId, number][]).filter(([, q]) => q > 0)
              : [];
            const isStolen = e.itemKind === 'stolen';
            return (
              <div key={i} className={`entry ${e.tone}`}>
                <p className="entry-line">
                  <EntryTag tag={e.tag} />
                  {e.text}
                </p>
                {itemPairs.length > 0 && (
                  <div className={`entry-items-strip ${isStolen ? 'stolen' : 'loot'}`} aria-label={isStolen ? 'Çalınan eşyalar' : 'Toplanan ganimetler'}>
                    {itemPairs.map(([itemId, qty]) => (
                      <div key={itemId} className={`entry-item-card rarity-${ITEM_RARITY[itemId]} ${isStolen ? 'is-stolen' : ''}`}>
                        <ItemThumb item={itemId} size={30} />
                        <span className="entry-item-name">
                          {ITEMS[itemId].name}
                          {!isStolen && <em className="entry-item-use">{itemShortUse(itemId)}</em>}
                        </span>
                        <strong className={`entry-item-qty mono ${isStolen ? 'bad-text' : 'good-text'}`}>
                          {isStolen ? `-${qty}` : `+${qty}`}
                        </strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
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
