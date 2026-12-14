import { CLIMATE } from '../content';
import { difficultyProfile } from '../difficulty';
import { formatTemp, isVulnerableToCold, roomClimate, TEMP_BAND_LABELS } from '../climate';
import { burnHeat, fuelText } from '../scarcity';
import { clamp } from '../internal';
import type { Character } from '../types';
import type { TurnContext } from './context';

const names = (cs: Character[]) =>
  cs.length <= 2 ? cs.map((c) => c.name).join(' ve ') : `${cs.slice(0, -1).map((c) => c.name).join(', ')} ve ${cs.at(-1)!.name}`;

const isAway = (c: Character) => c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer';

/** 5. Oda sıcaklığı (soba, yakıt, yalıtım, kalabalık), soğuğun sağlığa etkisi ve salgın. */
export function winterPhase(ctx: TurnContext): void {
  const { rng, prevState, entries, inv, structures, active, characters } = ctx;
  const { hasEpidemicEvent } = ctx;

  // Odayı geceyi içeride geçirenler ısıtır; ama dışarı çıkanlar da sabah aynı odaya döner.
  const sleepers = active().filter((c) => !isAway(c));
  const residents = active();
  if (residents.length > 0) {
    const room = roomClimate(
      {
        ...prevState,
        ...(ctx.heaterModeOverride ? { heaterMode: ctx.heaterModeOverride } : {}),
        structures,
        inventory: inv,
        characters,
      },
      { people: sleepers.length },
    );
    const tempText = `dışarısı ${formatTemp(room.outdoor)}, bodrum ${formatTemp(room.temp)}`;
    if (room.burn > 0) {
      const { used } = burnHeat(inv, room.burn);
      entries.push(
        room.short
          ? {
              tone: 'bad',
              text: `Yakıt yetmedi: soba son ${fuelText(used)} ile ancak bir süre yandı (${tempText}).`,
            }
          : { tone: 'neutral', text: `Soba ${fuelText(used)} yaktı; ${tempText}.` },
      );
    } else if (room.band !== 'warm' && room.band !== 'cool') {
      entries.push({
        tone: 'bad',
        text: !room.hasHeater
          ? `Soba yok; ${tempText}. ${TEMP_BAND_LABELS[room.band]} bir gece.`
          : room.mode === 'off'
            ? `Soba kapalıydı; ${tempText}.`
            : `Sobaya atacak yakıt kalmadı; ${tempText}.`,
      });
    }

    const profile = difficultyProfile(prevState);
    const fx = CLIMATE.effects[room.band];
    const purifierOnline =
      (structures.airPurifier ?? 0) > 0 &&
      (prevState.powerSwitches?.airPurifier ?? true) &&
      ctx.powerStorage >= 3;
    const caught: Character[] = [];
    const worsened: Character[] = [];
    const recovered: Character[] = [];
    for (const c of residents) {
      c.morale = clamp(c.morale + fx.morale);
      c.health = clamp(c.health + fx.health);
      c.hunger = clamp(c.hunger + fx.hunger);
      const vulnerable =
        isVulnerableToCold(c) && !(purifierOnline && c.traits.includes('asthma') && c.archetype !== 'retiree');
      const chance = fx.illness * (vulnerable ? CLIMATE.vulnerableMult : 1) * (purifierOnline ? 0.5 : 1);
      if (chance > 0 && rng.chance(chance)) {
        if (room.band === 'freezing' || (room.band === 'veryCold' && c.illness > 0)) {
          c.illness = Math.min(2, c.illness + 1) as 0 | 1 | 2;
          if (c.illness === 2 && room.band === 'freezing' && c.specialCondition === 'none') c.specialCondition = 'hypothermia';
          worsened.push(c);
        } else if (c.illness === 0) {
          c.illness = 1;
          caught.push(c);
        }
      } else if (
        c.illness === 1 &&
        (room.band === 'cold' || room.band === 'veryCold' || room.band === 'freezing' || c.fatigue >= 72) &&
        rng.chance(profile.illnessWorsenChance * (purifierOnline ? 0.6 : 1))
      ) {
        c.illness = 2;
        worsened.push(c);
      }
      // Hipotermi ve donma: sıcak oda iyileştirir, soğuk oda kötüleştirir.
      if (c.specialCondition === 'hypothermia') {
        if (room.temp >= CLIMATE.bands.cool) {
          c.specialCondition = 'none';
          recovered.push(c);
        } else c.health = clamp(c.health - 4);
      } else if (c.specialCondition === 'frostbite') {
        c.health = clamp(c.health - CLIMATE.frostbiteHealthLoss);
        if (room.band === 'warm' && rng.chance(CLIMATE.frostbiteHealChance)) {
          c.specialCondition = 'none';
          recovered.push(c);
        }
      }
    }

    // Hastalık bulaşır: ayrı yatırılmayan her hasta odadaki sağlamlara bulaştırabilir. Soğuk ve kalabalık
    // odada bulaş artar, hava filtresi yarıya indirir. Ayrı yatan hasta bulaştırmaz ama yalnızlık ve soğuk köşe yıpratır.
    const C = CLIMATE.contagion;
    const coldCrowd = room.temp < C.below && residents.length >= C.minCrowd;
    const sources = residents.filter(
      (c) => (c.illness > 0 || c.specialCondition === 'infection') && !c.isolated && !caught.includes(c) && !worsened.includes(c),
    ).length;
    if (sources > 0) {
      const per = (coldCrowd ? C.chance : C.base) * (purifierOnline ? 0.5 : 1);
      const spread: Character[] = [];
      for (const c of residents) {
        if (c.illness > 0 || c.isolated) continue;
        if (rng.chance(Math.min(0.5, sources * per))) {
          c.illness = 1;
          spread.push(c);
        }
      }
      if (spread.length > 0) {
        entries.push({
          tone: 'bad',
          text: coldCrowd
            ? `Soğuk ve kalabalık odada hastalık yayıldı: ${names(spread)} öksürmeye başladı.`
            : `Hastalık bulaştı: ${names(spread)} öksürmeye başladı. Hastayı ayrı yatırmak yayılmayı durdurur.`,
        });
      }
    }
    for (const c of residents) {
      if (!c.isolated) continue;
      if (c.illness === 0 && c.specialCondition !== 'infection') {
        c.isolated = undefined;
        entries.push({ tone: 'good', text: `${c.name} iyileşti ve ekibin yanına döndü.` });
      } else {
        c.morale = clamp(c.morale + C.isolationMorale);
        c.fatigue = clamp(c.fatigue + C.isolationFatigue);
      }
    }

    if (caught.length > 0) entries.push({ tone: 'bad', text: `${names(caught)} soğuk algınlığına yakalandı.` });
    if (worsened.length > 0) {
      const hypo = worsened.filter((c) => c.specialCondition === 'hypothermia');
      entries.push({
        tone: 'bad',
        text:
          hypo.length > 0
            ? `Dondurucu gece: ${names(hypo)} hipotermiye girdi.`
            : `Soğuk gece ${names(worsened)} için hastalığı ağırlaştırdı.`,
      });
    }
    if (recovered.length > 0) entries.push({ tone: 'good', text: `${names(recovered)} sıcak odada kendine geldi.` });
    if (room.band === 'warm' && room.burn > 0 && caught.length === 0) {
      entries.push({ tone: 'good', text: 'Sıcak bir gece: herkes rahat uyudu.' });
    }
  }

  if (hasEpidemicEvent) {
    for (const c of active()) {
      if (rng.chance(0.2)) {
        c.illness = Math.max(1, c.illness) as 0 | 1 | 2;
        entries.push({ tone: 'bad', text: `${c.name}, şehirdeki salgın dalgasından etkilendi.` });
      }
    }
  }
}
