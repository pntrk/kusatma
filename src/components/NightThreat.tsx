// Gece tehdidi göstergesi ve "bu gece neyle çıkmalı" uyarısı.
import { NIGHT_THREAT, nightThreat, nextThreatDay, type ScavengeSimulationResult } from '@kusatma/rules';

/** Üst çubukta gecenin tehdit seviyesi: beş çentik ve ad. */
export function ThreatBadge({ day, compact = false }: { day: number; compact?: boolean }) {
  const t = nightThreat(day);
  const next = nextThreatDay(day);
  const title = `Gece tehdidi ${t.level}/5 · ${t.name}. ${t.blurb}${next ? ` ${next}. günden itibaren daha sert.` : ''}`;
  return (
    <span className={`threat-badge lvl-${t.level}`} title={title} data-testid="night-threat">
      <span className="threat-notches" aria-hidden="true">
        {NIGHT_THREAT.levels.map((l) => (
          <i key={l.level} className={l.level <= t.level ? 'on' : ''} />
        ))}
      </span>
      {compact ? (
        <>
          <b>{t.name}</b> gece
        </>
      ) : (
        <>
          Gece: <b>{t.name}</b>
        </>
      )}
    </span>
  );
}

/** Görev panelinde kişinin silah/zırhı gecenin tehdidine yetmiyorsa kısa bir uyarı. */
export function GearWarning({ sim }: { sim: ScavengeSimulationResult }) {
  if (sim.weaponOk && sim.armorOk) {
    if (sim.threatLevel < 3) return null;
    return <p className="gear-warn ok">Donanım bu gece için yeterli (tehdit {sim.threatLevel}/5).</p>;
  }
  const parts: string[] = [];
  if (!sim.weaponOk && sim.needWeapon) parts.push(`${sim.needWeapon} ya da daha güçlü bir silah`);
  if (!sim.armorOk && sim.needArmor) parts.push(`${sim.needArmor} ya da daha sağlam bir zırh`);
  return (
    <p className={`gear-warn lvl-${sim.threatLevel}`} role="note">
      <b>Hazırlıksız ({sim.threatLevel}/5):</b> bu gece için {parts.join(' ve ')} önerilir.{' '}
      {!sim.weaponOk ? 'Silahsız çıkan daha sık yakalanır ve düşman daha güçlü gelir. ' : ''}
      {!sim.armorOk ? 'Zırhsız alınan darbeler daha ağır, yara olasılığı yüksek.' : ''}
    </p>
  );
}
