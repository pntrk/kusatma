import { DOCTRINES, SEASON_SCORE, type MultiplayerCityState, type SeasonScore } from '@kusatma/rules';
import { Chip } from './ui';

function Row({ s, i, me }: { s: SeasonScore; i: number; me: string }) {
  const doc = s.doctrine ? DOCTRINES[s.doctrine] : null;
  return (
    <li className={`season-row ${s.playerId === me ? 'is-me' : ''}`}>
      <span className="mono season-rank">{i + 1}.</span>
      <strong>{s.name}</strong>
      {doc && (
        <span className="small muted">
          {doc.icon} {doc.name}
        </span>
      )}
      <span className="small muted">
        {s.survivors} kişi · {s.day}. gün · {s.districtsHeld ?? 0} mahalle · sicil {s.moralRecord > 0 ? `+${s.moralRecord}` : s.moralRecord}
      </span>
      {s.titles?.map((t) => (
        <Chip key={t} tone="warn">
          🏅 {t}
        </Chip>
      ))}
      {s.lateJoin && <Chip tone="cold">Mülteci</Chip>}
      {s.outcome === 'ceasefire' && <Chip tone="good">Ateşkese ulaştı</Chip>}
      {s.outcome === 'dead' && <Chip tone="bad">Sığınak düştü</Chip>}
      <span className="mono season-score">{s.score}</span>
    </li>
  );
}

/** Sezonun anlık sıralaması ve son biten sezonun sonucu. */
export function SeasonBoard({ city, playerId }: { city: MultiplayerCityState | null; playerId: string }) {
  if (!city?.season) return null;
  const board = city.scoreboard ?? [];
  const last = city.history?.[0];
  const S = SEASON_SCORE;
  return (
    <div className="card season-board" style={{ marginTop: '1rem' }}>
      <div className="section-head">
        <div>
          <h4>
            {city.season.number}. sezon · tur {city.turn}/{city.season.lastTurn}
          </h4>
          <p className="muted small">
            Sezon {city.season.lastTurn}. turun gecesinde ya da herkesin oyunu bitince kapanır; sonra şehir sıfırlanır ve herkes
            yeniden başlar. Katılım {city.season.joinUntilTurn}. tura kadar açık; sonra gelenler{' '}
            {city.season.lateJoinUntilTurn ? `${city.season.lateJoinUntilTurn}. tura kadar ` : ''}mülteci olarak (tek kişi, yarım erzak, kalkanla) girer, en son turlarda gelenler yeni sezonu bekler. Puan:
            yaşayan kişi başına {S.survivor}, hakim olunan mahalle başına {S.district}, ateşkese ulaşmak {S.ceasefire}, her gün {S.day}, sicilin her puanı {S.moral}.
          </p>
        </div>
      </div>
      {board.length > 0 ? (
        <ol className="season-list">
          {board.slice(0, 10).map((s, i) => (
            <Row key={s.playerId} s={s} i={i} me={playerId} />
          ))}
        </ol>
      ) : (
        <p className="muted small">Henüz sıralamada kimse yok.</p>
      )}
      {last && (
        <details className="season-last">
          <summary className="small">
            {last.number}. sezonun sonucu: birinci {last.ranking[0]?.name ?? '—'} ({last.ranking[0]?.score ?? 0} puan)
          </summary>
          <ol className="season-list">
            {last.ranking.slice(0, 10).map((s, i) => (
              <Row key={s.playerId} s={s} i={i} me={playerId} />
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
