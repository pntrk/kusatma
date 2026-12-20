// Etkileşimli oda oda gece keşfi ve aynı mekânda rakip sığınak karşılaşması ekranı.
import { play } from '../../src/sound';
import { PACT_INFO, PERSONA_INFO } from '../rules/content';
import {
  bagUsed,
  formatClock,
  raidEncounter,
  raidExtract,
  raidListen,
  raidMove,
  raidSearch,
  raidTake,
  raidTakeWeapon,
  toInteractiveResult,
  type NightSession,
} from '../rules/nightRaid';
import type { GameState, InteractiveTripResult, Resource } from '../rules/types';
import { RESOURCES } from '../rules/types';
import { ITEM_ART, RES_LABEL, locationArt } from './art';
import { Controls } from './controls';
import { Portrait, ResIcon } from './parts';

const noiseBand = (n: number) => (n >= 70 ? { label: 'Tehlike', cls: 'is-crit' } : n >= 40 ? { label: 'Dikkat', cls: 'is-warn' } : { label: 'Sessiz', cls: 'is-ok' });

export function NightRaid({
  session,
  state,
  onUpdate,
  onFinish,
}: {
  session: NightSession;
  state: GameState;
  onUpdate: (next: NightSession) => void;
  onFinish: (result: InteractiveTripResult) => void;
}) {
  const room = session.rooms[session.activeRoom]!;
  const used = bagUsed(session.bag);
  const free = Math.max(0, Math.round((session.carryCap - used) * 100) / 100);
  const nb = noiseBand(session.noise);
  const minsLeft = Math.max(0, session.maxMinute - session.minute);
  const team = session.team
    .map((id) => state.people.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => !!p);
  const enc = session.encounter;

  const move = (idx: number) => {
    if (idx === session.activeRoom || session.done || session.encounterOpen) return;
    play('step');
    onUpdate(raidMove(session, idx));
  };

  const listen = () => {
    play('tick');
    onUpdate(raidListen(session));
  };

  const search = (mode: 'quiet' | 'fast') => {
    const next = raidSearch(session, mode);
    if (next.encounterOpen) play('knock');
    else if (next.caught) play('shots');
    else if (next.woundedId && !session.woundedId) play('bang');
    else play(room.locked ? 'lockpick' : 'open');
    onUpdate(next);
  };

  const take = (r: Resource, delta: 1 | -1) => {
    play('tick');
    onUpdate(raidTake(session, r, delta));
  };

  const takeWeapon = () => {
    play('confirm');
    onUpdate(raidTakeWeapon(session));
  };

  const decideEncounter = (choice: 'hide' | 'share' | 'threaten' | 'ambush') => {
    const next = raidEncounter(session, choice);
    if (choice === 'ambush' || next.woundedId !== session.woundedId) play('shots');
    else if (choice === 'threaten') play('bang');
    else play('confirm');
    onUpdate(next);
  };

  const extract = () => {
    play('dawn');
    onUpdate(raidExtract(session));
  };

  const complete = () => {
    play('night');
    onFinish(toInteractiveResult(session));
  };

  const roomLootList = RESOURCES.filter((r) => room.loot[r] >= 1);
  const bagList = RESOURCES.filter((r) => session.bag[r] >= 1);

  return (
    <div className="v2-screen v2-raid" style={{ ['--raid-bg' as string]: `url(${locationArt(session.targetId)})` }}>
      <header className="v2-raid-hud">
        <div className="v2-raid-place">
          <span className="v2-eyebrow">{session.day}. gece · {session.approach === 'quiet' ? 'Sessiz sızma' : 'Hızlı giriş'}</span>
          <h2>{session.locationName}</h2>
        </div>

        <div className="v2-raid-meters">
          <div className={`v2-raid-meter ${minsLeft <= 60 ? 'is-crit' : ''}`}>
            <span>Saat</span>
            <b>{formatClock(session.minute)}</b>
            <small>şafak 05:00</small>
          </div>
          <div className={`v2-raid-meter ${nb.cls}`}>
            <span>Gürültü</span>
            <b>{Math.round(session.noise)}% · {nb.label}</b>
            <i className="v2-raid-bar"><em style={{ width: `${Math.min(100, session.noise)}%` }} /></i>
          </div>
          <div className={`v2-raid-meter ${free <= 0 ? 'is-warn' : ''}`}>
            <span>Sırt çantası</span>
            <b>{used} / {session.carryCap}</b>
            <small>{free > 0 ? `${free} boş yer` : 'çanta dolu'}</small>
          </div>
        </div>

        <div className="v2-raid-exit">
          <Controls />
          {!session.done ? (
            <button className="v2-btn is-primary" disabled={session.encounterOpen} onClick={extract}>
              Sığınağa dön
            </button>
          ) : (
            <button className="v2-btn is-primary" onClick={complete}>
              Dönüş yoluna çık
            </button>
          )}
        </div>
      </header>

      <div className="v2-raid-grid">
        <main className="v2-raid-main">
          <section className="v2-panel v2-raid-rooms" aria-label="Bina kesiti ve odalar">
            <div className="v2-raid-sec-head">
              <h3>Bina odaları</h3>
              <small>Geçiş +18 dk · {session.hasTool ? 'Levye hazır' : 'Levye yok (kilitler gürültülü)'}</small>
            </div>
            <div className="v2-raid-room-list">
              {session.rooms.map((rm, idx) => {
                const active = idx === session.activeRoom;
                const lootLeft = RESOURCES.reduce((a, r) => a + rm.loot[r], 0) + (rm.weaponHere ? 1 : 0);
                return (
                  <button
                    key={rm.id}
                    type="button"
                    disabled={session.done || session.encounterOpen}
                    className={`v2-raid-room ${active ? 'is-active' : ''} ${rm.searched ? 'is-searched' : ''} ${rm.locked ? 'is-locked' : ''}`}
                    onClick={() => move(idx)}
                  >
                    <span className="v2-raid-room-top">
                      <small>{rm.floor}</small>
                      <small className="v2-raid-danger">{'●'.repeat(Math.min(5, rm.danger))}</small>
                    </span>
                    <b>{rm.name}</b>
                    <span className="v2-raid-room-meta">
                      {rm.locked && 'Kilitli'}
                      {rm.searched ? (lootLeft > 0 ? `Arandı · ${lootLeft} parça` : 'Temizlendi') : rm.listened ? 'Dinlendi' : 'Bilinmiyor'}
                      {rm.listened && rm.rivalHere && enc && !enc.resolved && ' · ⚠ Ses var'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {session.encounterOpen && enc ? (
            <section className="v2-panel v2-raid-encounter" aria-live="assertive">
              <div className="v2-raid-enc-head">
                <span className="v2-eyebrow">Canlı karşılaşma · {room.name}</span>
                <h3>{enc.shelterName} ekibiyle karşılaştınız</h3>
                <p>
                  {PERSONA_INFO[enc.persona].name} sığınak
                  {enc.pact ? ` · Aktif anlaşma: ${PACT_INFO[enc.pact].name}` : ''}
                  {' · '}Tahmini güç {enc.strength}
                </p>
              </div>
              <p className="v2-raid-enc-desc">
                İki ekibin fener ışıkları karanlıkta kesişti. Karşındaki de başka bir sığınağın hayatta kalanları — ne yapacaksın?
              </p>
              {enc.pact && (
                <p className="v2-warn">
                  Dikkat: {enc.shelterName} ile {PACT_INFO[enc.pact].name.toLowerCase()} anlaşmanız var. Pusu kurarsanız anlaşma bozulur ve şehirde ihanet damgası yersiniz.
                </p>
              )}
              <div className="v2-raid-enc-choices">
                <button className="v2-btn" onClick={() => decideEncounter('hide')}>
                  <b>Gölgede saklan</b>
                  <small>Sessiz kal, geçip gitmelerini bekle. Çatışma yok, odanın bir kısmı gider.</small>
                </button>
                <button className="v2-btn is-primary" onClick={() => decideEncounter('share')}>
                  <b>Ganimeti paylaş</b>
                  <small>Kan dökmeden bölüş. İlişki güçlenir; ama fırsatçılar ikiyüzlü çıkabilir.</small>
                </button>
                <button className="v2-btn" onClick={() => decideEncounter('threaten')}>
                  <b>Tehdit et</b>
                  <small>Silah ve kararlılıkla geri püskürt. Gürültü artar, düşmanlık doğar.</small>
                </button>
                <button className="v2-btn is-danger" onClick={() => decideEncounter('ambush')}>
                  <b>Pusu kur / Çatış</b>
                  <small>Çantalarını da ele geçirme şansı; yaralanma, yüksek gürültü ve vicdan bedeli.</small>
                </button>
              </div>
            </section>
          ) : session.done ? (
            <section className="v2-panel v2-raid-summary">
              <span className="v2-eyebrow">Gece keşfi bitti</span>
              <h3>{session.caught ? 'Karanlığa kaçtınız' : `${formatClock(session.minute)} — Dönüş vakti`}</h3>
              <p>{session.log[session.log.length - 1]}</p>
              <div className="v2-raid-summary-meta">
                <span>Taşınan yük: <b>{used} / {session.carryCap}</b></span>
                {session.bagWeapon && <span>· <b>+1 tabanca</b></span>}
                {session.woundedId && (
                  <span className="v2-crit">
                    · Yaralı: {state.people.find((p) => p.id === session.woundedId)?.name}
                  </span>
                )}
              </div>
              <button className="v2-btn is-primary is-big" onClick={complete}>
                Dönüş yoluna çık
              </button>
            </section>
          ) : (
            <section className="v2-panel v2-raid-active">
              <div className="v2-raid-sec-head">
                <div>
                  <span className="v2-eyebrow">{room.floor} · Tehlike {'●'.repeat(Math.min(5, room.danger))}</span>
                  <h3>{room.name}</h3>
                </div>
                {room.locked && <span className="v2-raid-lock">{session.hasTool ? 'Kilitli (levye ile açılır)' : 'Kilitli (gürültülü)'}</span>}
              </div>
              <p className="v2-raid-desc">{room.desc}</p>

              {!room.searched ? (
                <div className="v2-raid-actions">
                  <button className="v2-btn" disabled={room.listened} onClick={listen}>
                    {room.listened ? 'Dinlendi' : 'Kapıyı dinle'}
                    <small>+15 dk · −3% gürültü</small>
                  </button>
                  <button className="v2-btn is-primary" onClick={() => search('quiet')}>
                    Sessiz ara
                    <small>+42 dk · düşük ses</small>
                  </button>
                  <button className="v2-btn" onClick={() => search('fast')}>
                    Hızlı talan et
                    <small>+22 dk · yüksek ses</small>
                  </button>
                </div>
              ) : (
                <div className="v2-raid-loot">
                  <h4>Odada bulunanlar <small>çantaya seç ({free} boş yer)</small></h4>
                  {roomLootList.length === 0 && !room.weaponHere ? (
                    <p className="v2-hint">Bu odada alınacak bir şey kalmadı. Başka odaya geç ya da sığınağa dön.</p>
                  ) : (
                    <div className="v2-raid-loot-grid">
                      {roomLootList.map((r) => (
                        <div key={r} className="v2-raid-item">
                          <ResIcon r={r} size={22} />
                          <span>
                            <b>{RES_LABEL[r]}</b>
                            <small>odada {room.loot[r]}</small>
                          </span>
                          <button
                            className="v2-btn is-small is-primary"
                            disabled={free < 1}
                            onClick={() => take(r, 1)}
                          >
                            + Al
                          </button>
                        </div>
                      ))}
                      {room.weaponHere && (
                        <div className="v2-raid-item is-weapon">
                          <img className="v2-res-icon" src={ITEM_ART.weapon} alt="Tabanca" width={22} height={22} referrerPolicy="no-referrer" />
                          <span>
                            <b>Tabanca</b>
                            <small>yer kaplamaz</small>
                          </span>
                          <button className="v2-btn is-small is-primary" onClick={takeWeapon}>
                            + Al
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </main>

        <aside className="v2-raid-side">
          <section className="v2-panel v2-raid-bag">
            <h3>
              Sırt çantası <small>{used} / {session.carryCap}</small>
            </h3>
            {bagList.length === 0 && !session.bagWeapon ? (
              <p className="v2-hint">Çanta henüz boş. Odaları arayıp neyi taşıyacağına kendin karar ver.</p>
            ) : (
              <ul className="v2-raid-bag-list">
                {bagList.map((r) => (
                  <li key={r}>
                    <span className="v2-raid-bag-item">
                      <ResIcon r={r} size={18} />
                      <b>{RES_LABEL[r]}</b>
                      <em>×{session.bag[r]}</em>
                    </span>
                    {!session.done && !session.encounterOpen && room.searched && (
                      <button className="v2-btn is-small" onClick={() => take(r, -1)} title="Bu odaya bırak">
                        − Bırak
                      </button>
                    )}
                  </li>
                ))}
                {session.bagWeapon && (
                  <li>
                    <span className="v2-raid-bag-item">
                      <img className="v2-res-icon" src={ITEM_ART.weapon} alt="Tabanca" width={18} height={18} referrerPolicy="no-referrer" />
                      <b>Tabanca</b>
                      <em>×1</em>
                    </span>
                  </li>
                )}
              </ul>
            )}
          </section>

          <section className="v2-panel v2-raid-crew">
            <h3>Ekip <small>{session.weapons > 0 ? `${session.weapons} silah` : 'silahsız'}</small></h3>
            <div className="v2-raid-crew-list">
              {team.map((p) => {
                const hurt = session.woundedId === p.id;
                return (
                  <div key={p.id} className={`v2-raid-member ${hurt ? 'is-hurt' : ''}`}>
                    <Portrait p={p} size={36} />
                    <span>
                      <b>{p.name}</b>
                      <small>{hurt ? 'Bu gece yaralandı' : `yağma ${p.skills.scav} · dövüş ${p.skills.fight}`}</small>
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="v2-panel v2-raid-log">
            <h3>Gece günlüğü</h3>
            <ul>
              {session.log.slice(-8).reverse().map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
