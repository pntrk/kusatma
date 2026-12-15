import { describe, expect, it } from 'vitest';
import { applyAction, newGame, resolveTurn } from './engine';
import { solarFactor } from './helpers';
import {
  activeWinterWave,
  forecastHorizon,
  getSeasonPhase,
  getWinterProfile,
  isSolarClearedToday,
  isSolarSnowCovered,
  seasonMarketMultiplier,
  seasonSolarYield,
} from './season';
import {
  characterFatigueStatus,
  characterHealthStatus,
  characterMoraleStatus,
  characterProvisionsStatus,
  computeCausalChains,
  computeForecastStrip,
  computeSingleSuggestion,
  previewDayTaskImpact,
  previewHeaterImpact,
  previewNightScavengeImpact,
  previewRecipeImpact,
} from './dynamics';

describe('kış fazları, profil ve güneş paneli kar temizliği', () => {
  it('kış profili tohum başına deterministik üretilir ve farklı tohumlarda 3 sertlik kademesini kapsar', () => {
    const s1 = newGame(42);
    const p1a = getWinterProfile(s1);
    const p1b = getWinterProfile(s1);
    expect(p1a).toEqual(p1b);
    // Evreler kuralların kışına bağlıdır: "Erken Kış" yazan gün kurallarda da kıştır.
    expect(p1a.autumnEnd).toBe(s1.winterStart - 1);
    expect(p1a.deepWinterEnd).toBe(s1.winterEnd);
    expect(p1a.earlyWinterEnd).toBeGreaterThan(p1a.autumnEnd);
    expect(p1a.deepWinterEnd).toBeGreaterThan(p1a.earlyWinterEnd);

    const severities = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      for (const diff of ['standard', 'hardcore'] as const) {
        const g = newGame(seed, diff);
        const prof = getWinterProfile(g);
        severities.add(prof.severity);
        for (const w of prof.waves) {
          expect(w.endDay - w.startDay + 1).toBeGreaterThanOrEqual(3);
          expect(w.endDay - w.startDay + 1).toBeLessThanOrEqual(4);
          expect(w.startDay).toBeGreaterThanOrEqual(g.winterStart);
          expect(w.endDay).toBeLessThanOrEqual(g.winterEnd);
        }
      }
    }
    expect(severities.has('mild')).toBe(true);
    expect(severities.has('normal')).toBe(true);
    expect(severities.has('harsh')).toBe(true);
  });

  it('günler ilerledikçe 4 sezon evresi ve karaborsa fiyat çarpanı doğru işler', () => {
    const base = newGame(77);
    const prof = getWinterProfile(base);
    expect(getSeasonPhase(base, 1).id).toBe('autumn');
    expect(getSeasonPhase(base, prof.autumnEnd + 1).id).toBe('earlyWinter');
    expect(getSeasonPhase(base, prof.earlyWinterEnd + 1).id).toBe('deepWinter');
    expect(getSeasonPhase(base, prof.deepWinterEnd + 1).id).toBe('thaw');

    const autumnMult = seasonMarketMultiplier({ ...base, day: 1 }, 'wood');
    const deepWinterMult = seasonMarketMultiplier({ ...base, day: prof.earlyWinterEnd + 2 }, 'wood');
    const scrapMult = seasonMarketMultiplier({ ...base, day: prof.earlyWinterEnd + 2 }, 'scrap');
    expect(autumnMult).toBe(1);
    expect(deepWinterMult).toBeGreaterThan(autumnMult);
    expect(scrapMult).toBe(1);

    if (prof.waves.length > 0) {
      const w = prof.waves[0]!;
      expect(activeWinterWave(base, w.startDay)?.id).toBe(w.id);
    }
  });

  it('tahmin ufku varsayılan 3 gündür; çalışan telsiz veya aktif gazeteciyle 7 güne çıkar', () => {
    const base = newGame(19);
    const noJournalist = {
      ...base,
      structures: { ...base.structures, radio: 0 },
      powerStorage: 0,
      characters: base.characters.map((c) => ({ ...c, archetype: 'mechanic' as const })),
    };
    expect(forecastHorizon(noJournalist)).toEqual({ days: 3, extendedBy: null });

    const withRadio = {
      ...noJournalist,
      structures: { ...noJournalist.structures, radio: 1 },
      powerStorage: 15,
      powerSwitches: { ...noJournalist.powerSwitches, radio: true },
    };
    expect(forecastHorizon(withRadio)).toEqual({ days: 7, extendedBy: 'radio' });

    const withJournalist = {
      ...noJournalist,
      characters: noJournalist.characters.map((c, idx) => (idx === 0 ? { ...c, archetype: 'journalist' as const } : c)),
    };
    expect(forecastHorizon(withJournalist)).toEqual({ days: 7, extendedBy: 'journalist' });
  });

  it('derin kışta panel kar temizliği verimi %25 tabanından %50 düzeyine çıkarır ve tur bitince sıfırlanır', () => {
    const base = newGame(55);
    const prof = getWinterProfile(base);
    // Panellerin kar tuttuğu (karlı) bir kış günü seçelim
    let deepDay = prof.autumnEnd + 1;
    while (deepDay < prof.deepWinterEnd && !isSolarSnowCovered({ ...base, day: deepDay })) deepDay++;

    const deepState = {
      ...base,
      day: deepDay,
      structures: { ...base.structures, solarPanel: 1 },
      panelsClearedToday: false,
    };

    expect(isSolarSnowCovered(deepState)).toBe(true);
    expect(isSolarClearedToday(deepState)).toBe(false);
    const rawYield = seasonSolarYield(deepState);
    expect(rawYield).toBeLessThanOrEqual(0.25);

    const activeChar = deepState.characters.find((c) => c.status === 'active')!;
    const res = applyAction(deepState, { type: 'clearSolarPanels', charId: activeChar.id });
    expect(res.ok).toBe(true);
    if (!res.ok) throw new Error(res.error);
    const clearedByAction = res.state;
    expect(clearedByAction.panelsClearedToday).toBe(true);
    expect(clearedByAction.characters.find((c) => c.id === activeChar.id)?.orders.day.kind).toBe('clearPanels');
    expect(isSolarClearedToday(clearedByAction)).toBe(true);
    expect(seasonSolarYield(clearedByAction)).toBeGreaterThanOrEqual(0.45);
    expect(solarFactor(clearedByAction)).toBeGreaterThanOrEqual(0.5);

    // Tur sonlandırılınca panelsClearedToday ertesi güne sıfırlanır
    const afterNight = resolveTurn(clearedByAction);
    expect(Boolean(afterNight.panelsClearedToday)).toBe(false);
  });
});

describe('birbirine bağlı neden-sonuç dinamikleri ve önizlemeler', () => {
  it('4 kademeli karakter durumları ve neden zincirleri doğru sınıflanır', () => {
    const state = newGame(31);
    const c = state.characters[0]!;
    expect(characterProvisionsStatus({ ...c, hunger: 10, thirst: 10 }, state).tier).toBe('good');
    expect(characterProvisionsStatus({ ...c, hunger: 85, thirst: 20 }, state).tier).toBe('bad');
    expect(characterHealthStatus({ ...c, health: 90, wound: 0, illness: 0, specialCondition: 'none' }, state).tier).toBe('good');
    const hypo = characterHealthStatus({ ...c, health: 30, illness: 2, specialCondition: 'hypothermia' }, state);
    expect(hypo.tier).toBe('bad');
    expect(hypo.whyChain?.length).toBeGreaterThan(0);
    expect(characterFatigueStatus({ ...c, fatigue: 85 }).tier).toBe('bad');
    expect(characterMoraleStatus({ ...c, morale: 20 }, state).tier).toBe('bad');
  });

  it('tahmin şeridi, neden-sonuç zinciri, tek stratejik öneri ve etki önizlemeleri çalışır', () => {
    const state = newGame(44);
    const strip = computeForecastStrip(state);
    expect(strip.days).toHaveLength(7);
    expect(strip.days.filter((d) => !d.locked)).toHaveLength(strip.horizonDays);

    // Soba yokken sonbaharda soba kurma önerisi verir
    const noHeater = {
      ...state,
      day: 1,
      structures: { ...state.structures, heater: 0 },
      craftQueue: [],
    };
    const suggestion = computeSingleSuggestion(noHeater);
    expect(suggestion?.id).toBe('suggest_build_heater');

    // Akü 0 ve soğuk oda için neden zincirleri üretilir
    const coldDark = {
      ...state,
      day: getWinterProfile(state).earlyWinterEnd + 2,
      structures: { ...state.structures, heater: 0, solarPanel: 1 },
      powerStorage: 0,
    };
    const chains = computeCausalChains(coldDark);
    expect(chains.some((ch) => ch.id === 'cold_room')).toBe(true);
    expect(chains.some((ch) => ch.id === 'power_blackout')).toBe(true);
    expect(chains.some((ch) => ch.id === 'solar_snow')).toBe(true);

    // Önizleme metinleri boş değil
    expect(previewRecipeImpact(noHeater, 'build_heater')).toContain('Soba');
    expect(previewHeaterImpact(state, 'warm')).toContain('Ev');
    expect(previewDayTaskImpact(coldDark, coldDark.characters[0]!, 'clearPanels')).toContain('%50');

    const nightPrev = previewNightScavengeImpact(state, state.characters[0]!, 'supermarket', 'cautious');
    expect(['Açık', 'Zor', 'Kapalı']).toContain(nightPrev.roadLabel);
    expect(nightPrev.summary).toContain('Risk');
  });
});
