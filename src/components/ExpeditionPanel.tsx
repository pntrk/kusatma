import {
  ABUNDANCE_LABELS,
  ARCHETYPES,
  DISTRICTS,
  ITEMS,
  ITEM_RARITY,
  LOCATIONS,
  RARITY_LABELS,
  activeCharacters,
  isBroken,
  type Character,
  type GameState,
  type LocationId,
  type Stance,
} from '@kusatma/rules';
import { ARCHETYPE_PORTRAITS, LOCATION_IMAGES } from '../art';
import { typicalLoot, type TargetIntel } from '../expedition';
import { ItemThumb } from './ItemMedia';

const first = (c: Character) => c.name.replace(/^Dr\. /, '').split(' ')[0]!;

/** Belirtme hâli: Burak'ı, Sevgi'yi, Oya'yı, Ümit'i. */
export function accusative(name: string): string {
  const lower = name.toLocaleLowerCase('tr');
  const vowels = [...lower].filter((ch) => 'aeıioöuü'.includes(ch));
  const last = vowels[vowels.length - 1] ?? 'e';
  const suffix = 'aı'.includes(last) ? 'ı' : 'ei'.includes(last) ? 'i' : 'ou'.includes(last) ? 'u' : 'ü';
  const endsVowel = 'aeıioöuü'.includes(lower[lower.length - 1] ?? '');
  return `${name}'${endsVowel ? 'y' : ''}${suffix}`;
}

function orderLabel(state: GameState, c: Character): string {
  const n = c.orders.night;
  if (n.kind === 'scavenge') return `→ ${LOCATIONS[n.locationId].name}`;
  if (n.kind === 'guard') return 'Nöbette';
  if (n.kind === 'raidPlayer') return 'Baskında';
  return isBroken(c) ? 'Morali çökük' : 'Evde uyuyor';
}

/** "Kim gidiyor?": haritadaki rozetler seçili kişiye göre hesaplanır. */
export function CrewPickBar({
  state,
  focusId,
  onFocus,
}: {
  state: GameState;
  focusId: string | null;
  onFocus: (id: string) => void;
}) {
  const crew = activeCharacters(state);
  return (
    <div className="xp-crew" role="radiogroup" aria-label="Haritada kimin için hedef seçiyorsun">
      <span className="xp-crew-label">Kim gidiyor?</span>
      {crew.map((c) => {
        const on = c.id === focusId;
        const out = c.orders.night.kind === 'scavenge';
        const hurt = c.wound > 0 || c.illness > 0 || c.fatigue >= 70;
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={on}
            className={`xp-crew-chip ${on ? 'on' : ''} ${out ? 'is-out' : ''} ${isBroken(c) ? 'is-broken' : ''}`}
            onClick={() => onFocus(c.id)}
            title={`${c.name} · ${ARCHETYPES[c.archetype].name}`}
          >
            <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" />
            <span className="xp-crew-text">
              <strong>
                {first(c)}
                {hurt && <i className="xp-hurt" aria-label="Yaralı, hasta ya da bitkin" />}
              </strong>
              <em>{orderLabel(state, c)}</em>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Meter({ label, pct, good }: { label: string; pct: number; good: 'high' | 'low' }) {
  const ok = good === 'high' ? pct >= 75 : pct <= 15;
  const mid = good === 'high' ? pct >= 50 : pct <= 35;
  const tone = ok ? 'good' : mid ? 'warn' : 'bad';
  return (
    <div className={`xp-meter tone-${tone}`}>
      <span className="xp-meter-label">{label}</span>
      <strong className="mono">%{pct}</strong>
      <span className="xp-meter-track">
        <i style={{ width: `${Math.max(3, Math.min(100, pct))}%` }} />
      </span>
    </div>
  );
}

/** Seçili mekân için tek bakışta özet ve tek tuşla gönderme. */
export function TargetCard({
  state,
  locationId,
  intel,
  focus,
  onSend,
  onRecall,
  onStance,
  onDetails,
  onEnterBuilding,
  enteredAlready,
}: {
  state: GameState;
  locationId: LocationId;
  intel: TargetIntel | undefined;
  focus: Character | null;
  onSend: (charId: string) => void;
  onRecall: (charId: string) => void;
  onStance: (charId: string, stance: Stance) => void;
  onDetails: () => void;
  onEnterBuilding?: (charId: string) => void;
  enteredAlready?: boolean;
}) {
  const def = LOCATIONS[locationId];
  const locState = state.locations.find((l) => l.id === locationId);
  const crew = activeCharacters(state);
  const here = crew.filter((c) => c.orders.night.kind === 'scavenge' && c.orders.night.locationId === locationId);
  const focusHere = !!focus && here.some((c) => c.id === focus.id);
  const loot = typicalLoot(locationId);
  const broken = !!focus && isBroken(focus);
  const night = focus?.orders.night;

  return (
    <aside className={`xp-card ${intel ? `tone-${intel.tone}` : ''}`} aria-label={`${def.name} hedef kartı`}>
      <div className="xp-card-art">
        <img src={LOCATION_IMAGES[locationId]} alt="" />
        <div className="xp-card-title">
          {intel?.best && <span className="xp-best">★ {focus ? `${first(focus)} için önerilen` : 'Önerilen'}</span>}
          <h3>{def.name}</h3>
          <span>{DISTRICTS[def.district].name}</span>
        </div>
      </div>

      <div className="xp-card-body">
        {intel?.blocker ? (
          <p className="xp-blocked">🔒 {intel.blocker}. Bu gece buraya gidilemez.</p>
        ) : intel && focus ? (
          <>
            <div className="xp-meters">
              <Meter label="Başarı" pct={intel.successPct} good="high" />
              <Meter label="Yaralanma" pct={intel.injuryPct} good="low" />
              <Meter label="Yol riski" pct={intel.routePct} good="low" />
            </div>
            <div className="xp-bag" title={`Çanta ${intel.slots} slot. Koyu: büyük olasılıkla dolar · açık: kimseyle karşılaşmazsa · boş: rafta o kadar yok`}>
              <span className="small muted">
                🎒 {first(focus)} dönüşte yaklaşık <strong>{intel.lootExp}</strong> eşya getirir
                {intel.lootMax > intel.lootMin ? ` (${intel.lootMin}–${intel.lootMax})` : ''}
              </span>
              <span className="xp-pips">
                {Array.from({ length: Math.max(1, intel.slots) }, (_, i) => (
                  <i key={i} className={i < intel.lootMin ? 'sure' : i < intel.lootExp ? 'likely' : i < intel.lootMax ? 'maybe' : ''} />
                ))}
              </span>
            </div>
          </>
        ) : null}

        <div className="xp-loot">
          <span className="xp-sub">Burada ne bulunur?</span>
          {intel?.rumored ? (
            <p className="small muted no-margin">
              Henüz kimse gitmedi: ne bulunacağı belli değil. İlk ziyaret bölgeyi ve çevresindeki yolları haritaya işler.
            </p>
          ) : (
            <div className="xp-loot-grid">
              {loot.map((item) => (
                <span key={item} className={`xp-loot-item rarity-${ITEM_RARITY[item]}`} title={`${ITEMS[item].name} · ${RARITY_LABELS[ITEM_RARITY[item]]}`}>
                  <ItemThumb item={item} size={34} />
                  <span>{ITEMS[item].name}</span>
                </span>
              ))}
            </div>
          )}
          {locState?.lastSeenAbundance && !intel?.rumored && (
            <span className="small muted">
              Son görüldüğünde raflar:{' '}
              {ABUNDANCE_LABELS[locState.lastSeenAbundance].toLocaleLowerCase('tr')}
            </span>
          )}
        </div>

        {here.length > 0 && (
          <div className="xp-here small">
            Bu gece burada:{' '}
            {here.map((c) => (
              <span key={c.id} className="xp-here-chip">
                <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" />
                {first(c)}
              </span>
            ))}
          </div>
        )}

        {focus && (
          <div className="xp-actions">
            {focusHere && night?.kind === 'scavenge' ? (
              <>
                <div className="segmented xp-stance" role="radiogroup" aria-label="Duruş">
                  {(['cautious', 'aggressive'] as Stance[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={night.stance === s ? 'active' : ''}
                      onClick={() => onStance(focus.id, s)}
                      title={s === 'cautious' ? 'Sessiz girer, az risk, biraz az ganimet' : 'Hızlı ve gürültülü: daha çok ganimet, daha çok risk'}
                    >
                      {s === 'cautious' ? 'Temkinli' : 'Agresif'}
                    </button>
                  ))}
                </div>
                <div className="xp-cta-row">
                  {onEnterBuilding &&
                    (night.mission ?? 'search') === 'search' &&
                    (enteredAlready ? (
                      <span className="small good-text">Binadan döndü ✓</span>
                    ) : (
                      <button type="button" className="primary" onClick={() => onEnterBuilding(focus.id)}>
                        Binaya gir →
                      </button>
                    ))}
                  <button type="button" onClick={() => onRecall(focus.id)}>
                    Geri çağır
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                className="primary xp-send"
                disabled={!!intel?.blocker || broken}
                onClick={() => onSend(focus.id)}
                data-guide="scout-send"
              >
                {broken
                  ? `${first(focus)} morali çökmüşken çıkamaz`
                  : intel?.blocker
                    ? intel.blocker
                    : `${accusative(first(focus))} buraya gönder`}
              </button>
            )}
            <button type="button" className="small xp-details" onClick={onDetails}>
              Silah, arama önceliği ve görev türü →
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
