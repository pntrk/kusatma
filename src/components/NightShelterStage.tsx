// Gece sahnesinde sığınağın kesiti: uyuyanlar yatakta, çekyatta, masa başında ya da yerde, nöbetçi fenerle volta atıyor, keşifçiler
// kapıdan çıkıp sabaha karşı dönüyor. Baskın gecesi yağmacılar sokaktan gelir, kapıya dayanır;
// çatışma, molotof ve tuzaklar oynar, sonuç (püskürtme ya da yağma) gösterilir.
import { assignSleepSpots, isWinter, type Character, type GameState, type NightLog } from '@kusatma/rules';
import { useEffect, useId, useMemo, useState } from 'react';
import { SCENE_ILLUSTRATIONS } from '../art';
import { play } from '../sound';
import { resolveActorGait } from './LivingActors';
import { SleepSpots } from './SleepSpots';
import { SurvivorActorFigure } from './SurvivorFigure';

/** Baskının çözüm adımları (saatten bağımsız, kendi zamanlayıcısıyla). */
type RaidBeat = 'none' | 'approach' | 'door' | 'clash' | 'inside' | 'leave' | 'done';

const DOOR_X = 76;
const firstName = (c: Character) => c.name.replace(/^Dr\. /, '').split(' ')[0];

/** Baskının olduğu saat dizini (HOURS içinde 02:00). */
export const RAID_HOUR_IDX = 4;
/** Uzak baskın seslerinin duyulduğu saat dizini. */
export const DISTANT_HOUR_IDX = 3;

function RaiderFigure({ i, carry }: { i: number; carry: boolean }) {
  // Gerçekçi hacimli gölgeli, kapüşonlu ve yüzü sarılı gece yağmacısı figürü; elinde levye ya da kısa tüfek.
  const uid = useId().replace(/:/g, '');
  const coatPalette = [
    { light: '#35312e', mid: '#252220', dark: '#141210' },
    { light: '#3d362f', mid: '#2b2621', dark: '#171411' },
    { light: '#2f3438', mid: '#212529', dark: '#121518' },
    { light: '#3b322d', mid: '#29221e', dark: '#161210' },
  ][i % 4]!;
  const armedGun = i % 2 === 1;
  const coatGradId = `rg-coat-${uid}`;
  const shadowGradId = `rg-sh-${uid}`;

  return (
    <svg className="nsh-raider-svg" viewBox="0 0 50 104" width="44" height="94" aria-hidden="true">
      <defs>
        <linearGradient id={coatGradId} x1="0.88" y1="0.1" x2="0.12" y2="0.92">
          <stop offset="0%" stopColor={coatPalette.light} />
          <stop offset="52%" stopColor={coatPalette.mid} />
          <stop offset="100%" stopColor={coatPalette.dark} />
        </linearGradient>
        <radialGradient id={shadowGradId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(4, 3, 2, 0.72)" />
          <stop offset="58%" stopColor="rgba(4, 3, 2, 0.34)" />
          <stop offset="100%" stopColor="rgba(4, 3, 2, 0)" />
        </radialGradient>
      </defs>

      {/* Yumuşak çift katmanlı zemin temas gölgesi */}
      <ellipse cx="24" cy="99.6" rx="14.5" ry="3.6" fill={`url(#${shadowGradId})`} />
      <ellipse cx="24" cy="99.4" rx="8.8" ry="1.8" fill="rgba(2, 2, 2, 0.56)" />

      <g className="nsh-raider-body" style={{ transformOrigin: '24px 96px', transformBox: 'view-box' }}>
        {/* Yağmalanan erzak çuvalı (kaçarken sırtta) */}
        {carry && (
          <g className="nsh-raider-loot">
            <path
              d="M4.2 31.5 Q1.8 46.5 9.8 53.8 Q18.2 55.2 18.2 41 Q16.2 28.6 7.4 29 Z"
              fill="#6a5943"
              stroke="rgba(16, 12, 9, 0.45)"
              strokeWidth="0.6"
            />
            <path d="M6.4 37.8 Q12 39.8 16.8 36.8 M8.2 45.8 Q13 47.6 16.8 44.8" fill="none" stroke="rgba(34, 26, 18, 0.55)" strokeWidth="0.7" />
          </g>
        )}

        {/* Eklemli arka ve ön bacaklar — anatomik incelen pantolon ve botlar */}
        <g className="nsh-raider-leg b" style={{ transformOrigin: '20px 59px', transformBox: 'view-box' }}>
          <path d="M16.8 58 L15.6 78 L15.2 94.8 L20.1 94.8 L21.2 78 L22.4 58 Z" fill="#171615" stroke="rgba(10, 9, 8, 0.4)" strokeWidth="0.45" />
          <path d="M14.4 94.2 H21.6 Q22.4 95.8 22.1 98.4 H14.2 Z" fill="#11100f" />
        </g>
        <g className="nsh-raider-leg a" style={{ transformOrigin: '27px 59px', transformBox: 'view-box' }}>
          <path d="M23.8 58 L24.8 78 L25.5 94.8 L30.8 94.8 L30.8 78 L29.8 58 Z" fill="#211f1d" stroke="rgba(10, 9, 8, 0.4)" strokeWidth="0.45" />
          <path d="M28.6 60 L29.4 93" stroke="rgba(255, 224, 188, 0.08)" strokeWidth="0.8" />
          <path d="M25.0 94.2 H33.6 Q34.8 96.0 34.4 98.4 H24.8 Z" fill="#151311" />
        </g>

        {/* Yıpranmış kapüşonlu palto, kumaş kıvrımları ve çapraz kayış */}
        <path
          d="M13.2 31.2 Q14.6 22.6 24 21.8 Q33.2 22.6 34.6 31.2 L36.0 62.2 Q24 63.4 11.8 62.0 Z"
          fill={`url(#${coatGradId})`}
          stroke="rgba(14, 11, 9, 0.44)"
          strokeWidth="0.55"
          strokeLinejoin="round"
        />
        <path d="M14.2 34.5 Q18.5 38 22.5 36.2 M13.8 44 Q19 46.8 24.5 45.2" fill="none" stroke="rgba(10, 8, 7, 0.42)" strokeWidth="0.65" />
        <path d="M32.8 25.4 Q34.4 34 35.2 60.5" fill="none" stroke="rgba(232, 178, 124, 0.24)" strokeWidth="0.85" />
        <path d="M16.2 26.8 L32.8 53.5" stroke="#14110f" strokeWidth="1.9" strokeLinecap="round" opacity="0.86" />
        <path d="M16.8 26.4 L33.2 52.8" stroke="rgba(192, 152, 112, 0.16)" strokeWidth="0.55" />

        {/* Kapüşon, yüz sargısı ve doğal göz gölgesi */}
        <path
          d="M16.8 14.4 Q16.6 4.4 24.2 4.2 Q31.4 4.6 31.8 14.4 Q31.2 22.4 24.2 23.2 Q17.2 22.2 16.8 14.4 Z"
          fill={`url(#${coatGradId})`}
          stroke="rgba(14, 11, 9, 0.45)"
          strokeWidth="0.55"
        />
        <path d="M18.8 15.0 Q24.5 14.0 30.8 15.2 L30.2 21.8 Q24.2 23.0 18.6 21.2 Z" fill="#1b1816" />
        <rect x="20.6" y="11.8" width="9.2" height="2.7" rx="1.1" fill="#0d0b0a" />
        <circle cx="27.5" cy="13.1" r="0.65" fill="#d9b282" opacity="0.72" />
        <path d="M28.4 5.8 Q31.2 8.6 31.5 14.2" fill="none" stroke="rgba(232, 178, 124, 0.28)" strokeWidth="0.7" />

        {/* Ön kol (incelen kol kesimi) ve silah/levye */}
        <g className="nsh-raider-arm" style={{ transformOrigin: '30.5px 32px', transformBox: 'view-box' }}>
          <path
            d="M28.4 31.6 Q30.5 29.8 33.2 31.6 L40.2 49.4 Q39.0 51.2 36.8 50.4 L28.4 31.6 Z"
            fill={`url(#${coatGradId})`}
            stroke="rgba(14, 11, 9, 0.42)"
            strokeWidth="0.5"
          />
          <circle cx="38.8" cy="51.0" r="1.8" fill="#211d1a" />
          {armedGun ? (
            <path d="M35 48.5 L48.2 44.6 L48.7 46.7 L35.8 51.0 Z" fill="#323539" stroke="rgba(12, 10, 9, 0.55)" strokeWidth="0.55" />
          ) : (
            <path
              className="nsh-raider-bar"
              d="M37.4 42.5 L43.0 71.2 Q43.6 73.8 46.0 72.5"
              fill="none"
              stroke="#686d74"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          )}
        </g>
      </g>
    </svg>
  );
}

export function NightShelterStage({
  before,
  after,
  hourIdx,
  speed,
  log,
  holdRaid,
}: {
  before: GameState;
  after: GameState;
  hourIdx: number;
  speed: 1 | 2;
  log: NightLog | null;
  /** Taktik kararı beklenirken yağmacılar kapıda bekler; karar verilince çatışma oynar. */
  holdRaid: boolean;
}) {
  const crew = before.characters.filter((c) => c.status === 'active');
  const outside = crew.filter((c) => c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer');
  const guards = crew.filter((c) => c.orders.night.kind === 'guard');
  const sleepers = crew.filter((c) => c.orders.night.kind === 'sleep');
  const raid = log?.homeRaid ?? null;
  const winter = isWinter(before);
  const nowOf = (c: Character) => after.characters.find((x) => x.id === c.id) ?? c;

  const [beat, setBeat] = useState<RaidBeat>('none');
  const [patrolPhase, setPatrolPhase] = useState<0 | 1>(0);

  useEffect(() => {
    if (guards.length === 0) return;
    const id = window.setInterval(() => {
      setPatrolPhase((p) => (p === 0 ? 1 : 0));
    }, 3600 / speed);
    return () => window.clearInterval(id);
  }, [guards.length, speed]);

  useEffect(() => {
    if (!raid) return;
    if (hourIdx === RAID_HOUR_IDX - 1) setBeat('approach');
    if (hourIdx !== RAID_HOUR_IDX) return;
    if (holdRaid) {
      setBeat('door');
      play('bang');
      return;
    }
    const alreadyAtDoor = beat === 'door';
    const k = 1 / speed;
    const steps: [RaidBeat, number][] = [
      ['door', 0],
      ['clash', 650],
      ['inside', 1350],
      ['leave', 2000],
      ['done', 2700],
    ];
    const timers = steps.map(([b, at]) =>
      window.setTimeout(() => {
        if (b === 'inside' && !raid.breached) return;
        setBeat(b);
        if (b === 'door' && !alreadyAtDoor) play('bang');
        if (b === 'clash') play('shots');
      }, at * k),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hourIdx, raid, speed, holdRaid]);

  useEffect(() => {
    if (hourIdx === DISTANT_HOUR_IDX && (log?.rivalRaids.length ?? 0) > 0) play('distant');
  }, [hourIdx, log]);

  const raidOn = raid && beat !== 'none' && beat !== 'done';
  const alerted = !!raid && (raid.detected || raid.breached) && ['clash', 'inside', 'leave', 'done'].includes(beat);
  const hurtIds = new Set(raid?.hurt ?? []);
  const showHurt = ['clash', 'inside', 'leave', 'done'].includes(beat);

  const raiderX = (i: number): number => {
    switch (beat) {
      case 'approach':
        return 96 + i * 3;
      case 'door':
      case 'clash':
        return DOOR_X + 4 + i * 4;
      case 'inside':
        return raid?.success ? 56 + i * 5 : 66 + i * 4;
      case 'leave':
      case 'done':
        return 108 + i * 3;
      default:
        return 112;
    }
  };

  const caption = useMemo(() => {
    // Baskın anlatısı; baskın bittikten bir saat sonra gecenin olağan akışına dönülür.
    if (raid && beat !== 'none' && (beat !== 'done' || hourIdx <= RAID_HOUR_IDX + 1)) {
      const who = raid.attackers;
      switch (beat) {
        case 'approach':
          return `Sokaktan ayak sesleri: ${raid.size} kişi kapıya yaklaşıyor.`;
        case 'door':
          return raid.charge > 0 ? `${who} kapıya patlayıcı yerleştirdi!` : `${who} levyeyle kapıyı zorluyor.`;
        case 'clash':
          return raid.detected
            ? `Nöbetçi fark etti${raid.trapped > 0 ? ', tuzaklar çaktı' : ''}${raid.molotov > 0 ? ', molotof patladı' : ''}. Herkes ayakta.`
            : `Kimse fark etmedi${raid.trapped > 0 ? '; yalnızca tuzaklar çaktı' : ''}.`;
        case 'inside':
          return raid.success ? 'İçeri girdiler: depoyu boşaltıyorlar.' : 'İçeri girdiler ama göğüs göğüse püskürtüldüler.';
        case 'leave':
        case 'done':
          return raid.success
            ? `${raid.stolen > 0 ? `${raid.stolen} parça erzak ve malzemeyle` : 'Eli boş'} karanlığa karıştılar.`
            : raid.breached
              ? 'Kaçıştılar. Kapının önünde kan izi var.'
              : 'Kapı dayandı; geri çekildiler.';
      }
    }
    if (hourIdx === DISTANT_HOUR_IDX && log && log.rivalRaids.length > 0) {
      const r = log.rivalRaids[0]!;
      const name = before.rivals?.find((x) => x.id === r.targetId)?.name ?? 'bir sığınak';
      return `Uzaktan silah sesleri: ${name} baskında.`;
    }
    if (hourIdx <= 1 && outside.length > 0) return `${outside.map(firstName).join(', ')} kapıdan sessizce çıktı.`;
    if (hourIdx >= 7 && outside.length > 0) {
      const back = outside.filter((c) => nowOf(c).status === 'active');
      return back.length > 0 ? `${back.map(firstName).join(', ')} gün ağarmadan döndü.` : 'Kimse dönmedi.';
    }
    if (guards.length > 0) return `${guards.map(firstName).join(', ')} nöbette; fenerle kapıyı kolluyor.`;
    if (sleepers.length > 0) {
      const spots = assignSleepSpots(before.characters, before.structures);
      const floor = sleepers.filter((c) => spots[c.id] === 'floor').map(firstName);
      return floor.length > 0
        ? `Nöbetçi yok. ${floor.join(', ')} yatak bulamadı, yerde yatıyor; kapı kendi başına.`
        : 'Nöbetçi yok. Herkes uyuyor; kapı kendi başına.';
    }
    return 'Sığınak boş.';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat, hourIdx, raid, log]);

  const doorState =
    beat === 'door' || beat === 'clash' ? 'shake' : raid?.breached && ['inside', 'leave', 'done'].includes(beat) ? 'broken' : '';

  return (
    <div className={`nsh ${raidOn ? 'is-raid' : ''} ${winter ? 'is-winter' : ''}`} data-beat={beat} aria-hidden="true">
      <div className="nsh-stage">
        {/* Arka plan: bodrum kesiti ve kapının dışındaki sokak */}
        <div
          className="nsh-room"
          style={{
            backgroundImage: `url(${winter ? SCENE_ILLUSTRATIONS.shelterCutawayWinter : SCENE_ILLUSTRATIONS.shelterCutawayBackdrop})`,
          }}
        >
          <span className="nsh-room-shade" />
          <span className="nsh-lamp" />
          <span className="nsh-lamp-beam" />
          {winter && <span className="nsh-frost-rim" />}
        </div>
        <div className="nsh-street">
          <span className="nsh-streetlamp" />
          {winter && <span className="nsh-snow" />}
        </div>
        <div className={`nsh-door ${doorState}`} style={{ left: `${DOOR_X}%` }}>
          <span className="nsh-door-leaf" />
        </div>

        {/* Uyku yerleri: yatak, çekyat, masa başı, yer. Uyuyanlar eşyanın üstünde; baskında kalkıp ayakta görünür. */}
        <SleepSpots state={before} awake={alerted} winter={winter} />
        {alerted &&
          sleepers.map((c, i) => {
            const hurt = showHurt && hurtIds.has(c.id);
            return (
              <div key={c.id} className={`nsh-actor nsh-sleeper awake ${hurt ? 'hurt' : ''}`} style={{ left: `${12 + i * 9}%` }}>
                <SurvivorActorFigure character={nowOf(c)} pose="guard" gait={resolveActorGait(nowOf(c))} winter={winter} indoorCalm />
                <span className="nsh-name">{firstName(c)}</span>
              </div>
            );
          })}

        {/* Nöbetçiler fenerle volta atar (gerçek yürüyüş döngüsü ve 3B dönüş ile); baskında kapıya koşar */}
        {guards.map((c, i) => {
          const fight = raidOn && beat !== 'approach';
          const hurt = showHurt && hurtIds.has(c.id);
          const patrolLeft = !fight && (patrolPhase + i) % 2 === 1;
          return (
            <div
              key={c.id}
              className={`nsh-actor nsh-guard ${fight ? 'fight lit-fire-night' : 'patrol lit-warm'} ${
                patrolLeft ? 'is-heading-left' : 'is-heading-right'
              } ${hurt ? 'hurt' : ''}`}
              style={{
                left: fight ? `${DOOR_X - 9 - i * 6}%` : `${46 + i * 7}%`,
              }}
            >
              <div className={`nsh-flip ${patrolLeft ? 'left facing-left' : ''}`}>
                <SurvivorActorFigure
                  character={hurt ? nowOf(c) : c}
                  pose={fight ? 'guard' : 'walk'}
                  gait={hurt ? 'limp' : 'normal'}
                  winter={winter}
                  indoorCalm={!fight}
                />
              </div>
              <span className="nsh-name">{firstName(c)}</span>
            </div>
          );
        })}

        {/* Keşifçiler: gece başında çıkar, sabaha karşı döner (yaralıysa topallayarak) */}
        {outside.map((c, i) => {
          const leaving = hourIdx <= 1;
          return leaving ? (
            <div
              key={`out_${c.id}`}
              className={`nsh-actor nsh-scout ${hourIdx >= 1 ? 'gone' : ''}`}
              style={{ left: hourIdx >= 1 ? '96%' : `${50 + i * 5}%`, transitionDelay: `${i * 120}ms` }}
            >
              <SurvivorActorFigure character={c} pose="walk" gait="normal" winter={winter} />
            </div>
          ) : null;
        })}
        {hourIdx >= 6 &&
          outside
            .filter((c) => nowOf(c).status === 'active')
            .map((c, i) => {
              const now = nowOf(c);
              const home = hourIdx >= 7;
              return (
                <div
                  key={`back_${c.id}`}
                  className={`nsh-actor nsh-scout back ${home ? '' : 'gone'} ${now.health < c.health - 4 ? 'hurt-soft' : ''}`}
                  style={{ left: home ? `${44 + i * 6}%` : '98%', transitionDelay: `${i * 160}ms` }}
                >
                  <div className="nsh-flip left facing-left">
                    <SurvivorActorFigure character={now} pose="walk" gait={resolveActorGait(now)} winter={winter} />
                  </div>
                  {home && <span className="nsh-name">{firstName(c)}</span>}
                </div>
              );
            })}

        {/* Yağmacılar */}
        {raid &&
          beat !== 'none' &&
          Array.from({ length: Math.min(4, raid.size) }, (_, i) => (
            <div
              key={`raider_${i}`}
              className={`nsh-actor nsh-raider ${beat === 'leave' || beat === 'done' ? 'flee' : ''}`}
              style={{ left: `${raiderX(i)}%`, transitionDelay: `${i * 90}ms` }}
            >
              <div className={`nsh-flip ${beat === 'leave' || beat === 'done' ? '' : 'left'}`}>
                <RaiderFigure i={i} carry={!!raid.success && (beat === 'leave' || beat === 'done') && i < 2} />
              </div>
            </div>
          ))}

        {/* Efektler: namlu ateşi, molotof, tuzak kıvılcımı */}
        {raid && beat === 'clash' && (
          <>
            {(guards.length > 0 || alerted) && (
              <>
                <span className="nsh-flash" style={{ left: `${DOOR_X - 4}%`, top: '46%' }} />
                <span className="nsh-flash d2" style={{ left: `${DOOR_X - 8}%`, top: '52%' }} />
              </>
            )}
            <span className="nsh-flash d3" style={{ left: `${DOOR_X + 6}%`, top: '48%' }} />
            {raid.trapped > 0 && <span className="nsh-spark" style={{ left: `${DOOR_X + 3}%` }} />}
            {raid.molotov > 0 && <span className="nsh-fire" style={{ left: `${DOOR_X + 2}%` }} />}
          </>
        )}
        {raid && beat === 'inside' && <span className="nsh-flash d2" style={{ left: raid.success ? '58%' : '68%', top: '50%' }} />}
      </div>
      <p className={`nsh-caption ${raidOn ? 'alarm' : ''}`} key={caption}>
        {caption}
      </p>
    </div>
  );
}
