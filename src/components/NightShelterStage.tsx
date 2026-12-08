// Gece sahnesinde sığınağın kesiti: uyuyanlar yatakta, çekyatta, masa başında ya da yerde, nöbetçi fenerle volta atıyor, keşifçiler
// kapıdan çıkıp sabaha karşı dönüyor. Baskın gecesi yağmacılar sokaktan gelir, kapıya dayanır;
// çatışma, molotof ve tuzaklar oynar, sonuç (püskürtme ya da yağma) gösterilir.
import { assignSleepSpots, isWinter, type Character, type GameState, type NightLog } from '@kusatma/rules';
import { useEffect, useMemo, useState } from 'react';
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
  // Kapüşonlu, yüzü sarılı yağmacı silueti; elinde levye ya da sopa.
  const tone = ['#1d1b1a', '#23201c', '#1a1c1f', '#24211f'][i % 4];
  return (
    <svg className="nsh-raider-svg" viewBox="0 0 44 100" width="40" height="92" aria-hidden="true">
      <ellipse cx="22" cy="96" rx="12" ry="3" fill="rgba(0,0,0,0.5)" />
      <g className="nsh-raider-body">
        <path d="M14 58 L12 94 L19 94 L22 66 L25 94 L32 94 L30 58 Z" fill="#141312" />
        <path d="M11 30 Q12 22 22 21 Q32 22 33 30 L34 60 L10 60 Z" fill={tone} stroke="#0a0908" strokeWidth="1" />
        <path d="M15 14 Q15 4 22 4 Q29 4 29 14 Q29 22 22 23 Q15 22 15 14 Z" fill={tone} stroke="#0a0908" strokeWidth="1" />
        <rect x="17" y="12" width="10" height="3" rx="1" fill="#0b0a09" />
        <path d="M31 34 L38 52" stroke={tone} strokeWidth="5" strokeLinecap="round" />
        <path className="nsh-raider-bar" d="M36 40 L41 70" stroke="#4c4f53" strokeWidth="2.4" strokeLinecap="round" />
        {carry && <path d="M2 30 Q0 46 8 52 Q16 54 16 40 Q14 28 6 28 Z" fill="#6b5a40" stroke="#0a0908" strokeWidth="1" />}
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
        <div className="nsh-room" style={{ backgroundImage: `url(${SCENE_ILLUSTRATIONS.shelterCutawayBackdrop})` }}>
          <span className="nsh-room-shade" />
          <span className="nsh-lamp" />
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
                <SurvivorActorFigure character={nowOf(c)} pose="guard" gait={resolveActorGait(nowOf(c))} winter={winter} />
                <span className="nsh-name">{firstName(c)}</span>
              </div>
            );
          })}

        {/* Nöbetçiler fenerle volta atar; baskında kapıya koşar */}
        {guards.map((c, i) => {
          const fight = raidOn && beat !== 'approach';
          const hurt = showHurt && hurtIds.has(c.id);
          return (
            <div
              key={c.id}
              className={`nsh-actor nsh-guard ${fight ? 'fight' : 'patrol'} ${hurt ? 'hurt' : ''}`}
              style={{
                left: fight ? `${DOOR_X - 9 - i * 6}%` : `${46 + i * 7}%`,
                animationDelay: `${-i * 1.7}s`,
              }}
            >
              <div className="nsh-flip">
                <SurvivorActorFigure character={hurt ? nowOf(c) : c} pose="guard" gait={hurt ? 'limp' : 'normal'} winter={winter} />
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
                  <div className="nsh-flip left">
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
