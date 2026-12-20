// Sabah: dün gecenin raporu, telsiz şehir akışı, diplomatik teklifler, ev kuralı ve sabahın olayı.
import { LAWS, LAW_SCHEDULE, PEOPLE, WINTER_END, WINTER_START } from '../rules/content';
import { choiceAvailable } from '../rules/engine';
import { EVENTS_BY_ID, fillName, type Choice } from '../rules/events';
import type { GameState, LogEntry } from '../rules/types';
import { ART, portrait, shelterArt } from './art';
import { Tip } from './guide';
import { Portrait, StockLine, crewOf } from './parts';

const CHAPTERS: Record<number, { img: string; title: string; text: string }> = {
  1: { img: ART.chapterFront, title: 'Birinci gün', text: 'Şehir kuşatıldı. Elektrik yok, su kesik. Ateşkese otuz gün var, diyor telsiz. Bodrumda üç kişisiniz.' },
  [WINTER_START]: { img: ART.chapterWinter, title: 'Kış geldi', text: 'Gece boyunca kar yağdı. Bundan sonra soba yanmazsa bodrum donar.' },
  [WINTER_END + 1]: { img: ART.chapterRaid, title: 'Son baskı', text: 'Ateşkes yaklaştıkça sokaklar daha tehlikeli. Çeteler ve aç kalan sığınaklar son kez ne bulursa almak istiyor.' },
};

const KIND_ICON: Partial<Record<LogEntry['kind'], string>> = { night: '☾', raid: '⚠', death: '✝', build: '⚒', morale: '◌', law: '§', event: '✉', info: '·', radio: '📻' };

export function Morning({
  s,
  lastNight,
  onChooseLaw,
  onChooseEvent,
  onRespondOffer,
  onStart,
}: {
  s: GameState;
  lastNight: LogEntry[];
  onChooseLaw: (law: keyof typeof LAWS) => void;
  onChooseEvent: (i: number) => void;
  onRespondOffer: (offerId: string, accept: boolean) => void;
  onStart: () => void;
}) {
  const chapter = CHAPTERS[s.day];
  const radio = s.log.filter((l) => l.day === s.day && l.kind === 'radio');
  const cityNews = (s.radioFeed ?? []).filter((r) => r.day >= s.day - 1).slice(-3);
  const offers = s.offers ?? [];
  const report = lastNight.filter((l) => l.kind !== 'radio' && l.kind !== 'event' && l.kind !== 'law');
  const deaths = report.filter((l) => l.kind === 'death');
  const crew = crewOf(s);
  const lawDef = s.pendingLaw ? LAW_SCHEDULE.find((l) => l.slot === s.pendingLaw) : null;
  const ev = s.pendingEvent ? EVENTS_BY_ID[s.pendingEvent.id] : null;
  const subject = s.pendingEvent?.subject ? s.neighbors.find((n) => n.id === s.pendingEvent!.subject) : null;
  const who = s.pendingEvent?.person ? s.people.find((p) => p.id === s.pendingEvent!.person) : undefined;
  const nm = (t: string) => fillName(t, who?.name);
  const intro = s.day === 1 && !lastNight.length ? crew : [];

  return (
    <div className="v2-screen v2-morning" style={{ backgroundImage: `url(${shelterArt(s.day)})` }}>
      <div className="v2-morning-veil" />
      <div className="v2-morning-col">
        <Tip id="morning" show={s.day <= 3} />
        {chapter && (
          <section className="v2-chapter" style={{ backgroundImage: `url(${chapter.img})` }}>
            <div>
              <h1>{chapter.title}</h1>
              <p>{chapter.text}</p>
            </div>
          </section>
        )}

        {s.blizzard && (
          <section className="v2-card v2-blizzard-card">
            <span className="v2-eyebrow">Hava durumu · Tipi</span>
            <p className="v2-report-line">Dışarıda göz gözü görmüyor. Bugün soba fazladan yakıt ister; sıcak yatakları en zayıflara ayır.</p>
          </section>
        )}

        <section className="v2-card v2-report">
          <h2>{s.day === 1 ? 'Bodrum' : 'Dün gece'}</h2>
          {s.day === 1 && !lastNight.length && (
            <>
              <p className="v2-report-line">Kapıyı kilitlediniz. Raflarda birkaç konserve, bidonlarda biraz su var. Şehirde sizin gibi dört sığınak daha hayatta kalmaya çalışıyor:</p>
              <ul className="v2-crew-intro">
                {crew.map((p) => (
                  <li key={p.id}>
                    <Portrait p={p} size={52} />
                    <div>
                      <strong>{PEOPLE[p.id].name}</strong>
                      <span className="v2-muted"> · {PEOPLE[p.id].role}</span>
                      <p className="v2-bio">{PEOPLE[p.id].bio}</p>
                      <p>{PEOPLE[p.id].perkText}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          {!intro.length && !report.length && <p className="v2-report-line v2-muted">Sessiz bir geceydi. Kimse dışarı çıkmadı, kimse gelmedi.</p>}
          {report.map((l, i) => (
            <p key={i} className={`v2-report-line kind-${l.kind}`}>
              <span className="v2-report-icon" aria-hidden>{KIND_ICON[l.kind]}</span>
              {l.text}
            </p>
          ))}
          {deaths.length > 0 && <p className="v2-report-grief">Kimse konuşmadı. Yatağı toplandı, eşyaları bir kutuya kondu.</p>}
          {radio.map((l, i) => (
            <p key={`r${i}`} className="v2-report-line kind-radio">{l.text}</p>
          ))}
          {cityNews.length > 0 && s.day > 1 && (
            <div className="v2-morning-city">
              <span className="v2-eyebrow">Şehirde konuşulanlar</span>
              {cityNews.map((item, i) => (
                <p key={i} className={`v2-report-line kind-radio is-${item.kind}`}>{item.text}</p>
              ))}
            </div>
          )}
        </section>

        {offers.length > 0 && (
          <section className="v2-card v2-offers">
            <span className="v2-eyebrow">Diplomatik gelen kutusu</span>
            <h2>Komşu sığınaklardan haber var</h2>
            <ul className="v2-offer-list">
              {offers.map((o) => {
                const canAfford = !o.give || !o.giveN || s.stock[o.give] >= o.giveN;
                return (
                  <li key={o.id}>
                    <p>{o.text}</p>
                    <div className="v2-offer-actions">
                      <button className="v2-btn is-primary is-small" disabled={!canAfford} onClick={() => onRespondOffer(o.id, true)}>
                        {canAfford ? 'Kabul et' : 'Stok yetersiz'}
                      </button>
                      <button className="v2-btn is-small" onClick={() => onRespondOffer(o.id, false)}>
                        Reddet
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {lawDef && (
          <section className="v2-card v2-decision is-law">
            <span className="v2-eyebrow">Ev kuralı</span>
            <h2>Bodrumda bir kural konmalı</h2>
            <p className="v2-decision-text">Herkes masanın etrafında. Bu karar kalıcı: kimi rahatlatacak, kimi kıracak.</p>
            <div className="v2-law-options">
              {lawDef.options.map((id) => {
                const law = LAWS[id];
                const likes = crew.filter((p) => law.likes.includes(p.id));
                const dislikes = crew.filter((p) => law.dislikes.includes(p.id));
                return (
                  <button key={id} className="v2-law" onClick={() => onChooseLaw(id)}>
                    <strong>{law.name}</strong>
                    <span>{law.text}</span>
                    <span className="v2-law-people">
                      {likes.map((p) => (
                        <span key={p.id} className="v2-law-who is-like" title={`${p.name} destekler`}>
                          <img src={portrait(p.id)} alt="" />+
                        </span>
                      ))}
                      {dislikes.map((p) => (
                        <span key={p.id} className="v2-law-who is-dislike" title={`${p.name} karşı çıkar`}>
                          <img src={portrait(p.id)} alt="" />−
                        </span>
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {ev && !lawDef && (
          <section className="v2-card v2-decision">
            <span className="v2-eyebrow">{subject ? subject.name : who ? PEOPLE[who.id].role : 'Sabah'}</span>
            <div className={who ? 'v2-decision-head has-person' : 'v2-decision-head'}>
              {who && <Portrait p={who} size={64} />}
              <h2>{nm(ev.title)}</h2>
            </div>
            <p className="v2-decision-text">{nm(ev.text)}</p>
            <div className="v2-choices">
              {ev.choices.map((c, i) => (
                <ChoiceButton key={i} s={s} c={c} label={nm(c.label)} onClick={() => onChooseEvent(i)} />
              ))}
            </div>
          </section>
        )}

        {!lawDef && !ev && (
          <section className="v2-card v2-crew-glance">
            <div className="v2-crew-row">
              {crew.map((p) => (
                <span key={p.id} className="v2-crew-mini">
                  <Portrait p={p} size={52} />
                  <small>{PEOPLE[p.id].name.split(' ').slice(-2, -1)[0] ?? p.name}</small>
                </span>
              ))}
            </div>
            <button className="v2-btn is-primary is-big" onClick={onStart}>
              Güne başla
            </button>
          </section>
        )}
      </div>
    </div>
  );
}

function ChoiceButton({ s, c, label, onClick }: { s: GameState; c: Choice; label: string; onClick: () => void }) {
  const ok = choiceAvailable(s, c);
  const cost = c.requires ? Object.fromEntries(Object.entries(c.requires).filter(([k]) => k !== 'weapons').map(([k, v]) => [k, -(v ?? 0)])) : null;
  return (
    <button className="v2-choice" disabled={!ok} onClick={onClick}>
      <span>{label}</span>
      {cost && Object.keys(cost).length > 0 && <StockLine stock={cost} signed />}
      {c.requires?.weapons ? <small className="v2-muted">silah gerekir</small> : null}
      {c.gamble && <small className="v2-chance">şans: {Math.round(c.gamble.p * 100)}%</small>}
      {!ok && <small className="v2-muted">yeterli yok</small>}
    </button>
  );
}
