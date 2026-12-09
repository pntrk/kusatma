// Denge simülasyonu: bot birçok sezon oynar ve özet istatistikleri yazar.
// Kullanım: npm run sim -- [sezon sayısı=200] [başlangıç tohumu=1] [--json]
import { endingIdFor, type EndingId, SKILL_IDS, skillRank, DISTRICT_IDS, HOME_DISTRICT, activeCharacters, closedRoads, newGame, resolveTurn, roomClimate, type Character, type GameState } from '../src/rules';
import { planDay } from '../src/sim/bot';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const asJson = process.argv.includes('--json');
const seasons = Number(args[0] ?? 200);
const firstSeed = Number(args[1] ?? 1);

type Cause = 'susuzluk' | 'açlık' | 'yara' | 'hastalık' | 'soğuk' | 'diğer';

function deathCause(c: Character): Cause {
  if (c.thirst >= 85) return 'susuzluk';
  if (c.hunger >= 85) return 'açlık';
  if (c.specialCondition === 'hypothermia' || c.specialCondition === 'frostbite') return 'soğuk';
  if (c.wound >= c.illness && c.wound > 0) return 'yara';
  if (c.illness > 0 || c.specialCondition === 'infection' || c.specialCondition === 'diabeticCrisis') return 'hastalık';
  return 'diğer';
}

interface SeasonResult {
  seed: number;
  outcome: 'ceasefire' | 'allDead';
  ending: EndingId;
  lastDay: number;
  score: number;
  survivors: number;
  deaths: Cause[];
  left: number;
  peakCrew: number;
  structures: number;
  moralRecord: number;
  charDays: number;
  hungryDays: number;
  thirstyDays: number;
  dirtyDrinks: number;
  boils: number;
  scoutedDistricts: number;
  captures: number;
  routeIncidents: number;
  homeTaken: boolean;
  requestsPosted: number;
  requestsDone: number;
  offensives: number;
  roadEvents: number;
  trails: number;
  trailRaids: number;
  scoutMissions: number;
  supportMissions: number;
  spoilNights: number;
  dryCollectorNights: number;
  halfHeatNights: number;
  coldNights: number;
  freezingNights: number;
  warmNights: number;
  colds: number;
  frostbites: number;
  snowTurnbacks: number;
  closedRoadDays: number;
  snowMelts: number;
  blueprints: number;
  masters: number;
  experts: number;
  upgradeLevels: number;
  homeRaids: number;
  homeRaidsLost: number;
  retaliations: number;
  outRaids: number;
  outRaidWins: number;
  defenseBuilt: number;
}

function playOne(seed: number): SeasonResult {
  let s: GameState = newGame(seed);
  let peakCrew = activeCharacters(s).length;
  const deaths: Cause[] = [];
  let charDays = 0;
  let hungryDays = 0;
  let thirstyDays = 0;
  let dirtyDrinks = 0;
  let boils = 0;
  let captures = 0;
  let routeIncidents = 0;
  let requestsPosted = 0;
  let requestsDone = 0;
  let offensives = 0;
  let roadEvents = 0;
  let trails = 0;
  let trailRaids = 0;
  let scoutMissions = 0;
  let supportMissions = 0;
  let spoilNights = 0;
  let dryCollectorNights = 0;
  let halfHeatNights = 0;
  let coldNights = 0;
  let freezingNights = 0;
  let warmNights = 0;
  let colds = 0;
  let frostbites = 0;
  let snowTurnbacks = 0;
  let closedRoadDays = 0;
  let snowMelts = 0;
  let homeRaids = 0;
  let homeRaidsLost = 0;
  let retaliations = 0;
  let outRaids = 0;
  let rivalWars = 0;
  let nightFights = 0;
  let nightHurts = 0;
  let lateHurts = 0;
  let outRaidWins = 0;
  for (let i = 0; i < 200 && !s.gameOver; i++) {
    const planned = planDay(s);
    requestsDone += (s.factionRequests ?? []).filter((r) => !planned.factionRequests.some((p) => p.id === r.id)).length;
    const next = resolveTurn(planned);
    const band = roomClimate(planned).band;
    if (band === 'cold' || band === 'veryCold' || band === 'freezing') coldNights++;
    if (band === 'freezing') freezingNights++;
    if (band === 'warm') warmNights++;
    if (closedRoads(planned).length > 0) closedRoadDays++;
    snowMelts += planned.snowMeltedToday ?? 0;
    for (const c of next.characters) {
      const before = planned.characters.find((p) => p.id === c.id);
      if (before?.status === 'active' && c.status === 'dead') deaths.push(deathCause(c));
    }
    for (const c of activeCharacters(next)) {
      charDays++;
      if (c.hunger >= 65) hungryDays++;
      if (c.thirst >= 65) thirstyDays++;
    }
    boils += next.reports[0]!.entries.filter((e) => e.text.includes('kaynatıl')).length;
    dirtyDrinks += next.reports[0]!.entries.filter((e) => e.text.includes('kirli su içti') || e.text.includes('kirlenmiş sudan')).length;
    for (const id of DISTRICT_IDS) if (next.districts[id].controller !== planned.districts[id].controller) captures++;
    routeIncidents += next.reports[0]!.entries.filter(
      (e) => (!e.tag && e.text.includes('dönüşte')) || e.text.includes('keskin nişancı ateşine') || e.text.includes('devriyeye yakalandı'),
    ).length;
    requestsPosted += next.factionRequests.filter((r) => !planned.factionRequests.some((p) => p.id === r.id)).length;
    offensives += next.offensives.filter((o) => !planned.offensives.some((p) => p.id === o.id)).length;
    const todays = next.reports[0]!.entries;
    roadEvents += todays.filter((e) => e.tag === 'road').length;
    trails += todays.filter((e) => e.tag === 'trail').length;
    trailRaids += todays.filter((e) => e.text.startsWith('İzleri sürüp gelen')).length;
    spoilNights += todays.some((e) => e.text.includes('yiyecekler bozuldu') || e.text.includes('bozulan yiyecekler')) ? 1 : 0;
    dryCollectorNights += todays.some((e) => e.text.includes('toplayıcı boş kaldı') || e.text.includes('buz tuttu') || e.text.includes('eritecek ateş')) ? 1 : 0;
    halfHeatNights += todays.some((e) => e.text.includes('Yakıt yetmedi')) ? 1 : 0;
    colds += todays.filter((e) => e.text.includes('soğuk algınlığına') || e.text.includes('öksürmeye')).length;
    frostbites += todays.filter((e) => e.text.includes('parmaklarını dondurdu')).length;
    snowTurnbacks += todays.filter((e) => e.tag === 'snow').length;
    const defenseEntry = todays.find((e) => e.tag === 'defense' && e.tone !== 'event');
    if (defenseEntry) {
      homeRaids++;
      if (defenseEntry.tone === 'bad') homeRaidsLost++;
      if ((next.rivals ?? []).some((r) => defenseEntry.text.startsWith(r.name))) retaliations++;
    }
    const log = next.nightLog;
    if (log) {
      rivalWars += log.rivalRaids.length;
      nightFights += log.encounters.length;
      const hurt = log.encounters.filter((e) => e.kind === 'lost' || e.kind === 'ambushed' || e.kind === 'shot' || e.kind === 'rubble').length;
      nightHurts += hurt;
      if (log.threat >= 4) lateHurts += hurt;
    }
    outRaids += todays.filter((e) => e.tag === 'raid' && (e.text.includes('baskınını kazandı') || e.text.includes('püskürtüldü') || e.text.includes('geri çekildi'))).length;
    outRaidWins += todays.filter((e) => e.tag === 'raid' && e.text.includes('baskınını kazandı')).length;
    for (const c of activeCharacters(planned)) {
      const n = c.orders.night;
      if (n.kind !== 'scavenge') continue;
      if (n.mission === 'scout') scoutMissions++;
      if (n.mission === 'support') supportMissions++;
    }
    s = next;
    peakCrew = Math.max(peakCrew, activeCharacters(s).length);
  }
  return {
    seed,
    rivalWars,
    nightFights,
    nightHurts,
    lateHurts,
    outcome: s.gameOver?.reason ?? 'allDead',
    ending: endingIdFor(s),
    lastDay: s.day - 1,
    score: s.gameOver?.score ?? 0,
    survivors: activeCharacters(s).length,
    deaths,
    left: s.characters.filter((c) => c.status === 'left').length,
    peakCrew,
    structures: Object.values(s.structures).reduce((a, b) => a + (b ?? 0), 0),
    moralRecord: s.moralRecord,
    charDays,
    hungryDays,
    thirstyDays,
    dirtyDrinks,
    boils,
    scoutedDistricts: DISTRICT_IDS.filter((id) => s.districts[id].fog === 'scouted').length,
    captures,
    routeIncidents,
    homeTaken: s.districts[HOME_DISTRICT].controller !== null,
    requestsPosted,
    requestsDone,
    offensives,
    roadEvents,
    trails,
    trailRaids,
    scoutMissions,
    supportMissions,
    spoilNights,
    dryCollectorNights,
    halfHeatNights,
    coldNights,
    freezingNights,
    warmNights,
    colds,
    frostbites,
    snowTurnbacks,
    closedRoadDays,
    snowMelts,
    blueprints: (s.blueprints ?? []).length,
    masters: s.characters.reduce((n, c) => n + SKILL_IDS.filter((id) => skillRank(c, id) >= 2).length, 0),
    experts: s.characters.reduce((n, c) => n + SKILL_IDS.filter((id) => skillRank(c, id) >= 3).length, 0),
    upgradeLevels: Object.values(s.structureLevels ?? {}).reduce((a, b) => a + Math.max(0, (b ?? 1) - 1), 0),
    homeRaids,
    homeRaidsLost,
    retaliations,
    outRaids,
    outRaidWins,
    defenseBuilt: (s.structures.steelDoor ?? 0) + (s.structures.hiddenStash ?? 0) + (s.structures.barricade ?? 0),
  };
}

const results: SeasonResult[] = [];
for (let i = 0; i < seasons; i++) results.push(playOne(firstSeed + i));

const pct = (n: number) => `%${((100 * n) / results.length).toFixed(1)}`;
const avg = (f: (r: SeasonResult) => number, rs = results) =>
  rs.length ? (rs.reduce((a, r) => a + f(r), 0) / rs.length).toFixed(1) : '-';
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)]! : 0;
};

const ceasefire = results.filter((r) => r.outcome === 'ceasefire');
const wiped = results.filter((r) => r.outcome === 'allDead');
const causeCounts = new Map<Cause, number>();
for (const r of results) for (const c of r.deaths) causeCounts.set(c, (causeCounts.get(c) ?? 0) + 1);
const totalDeaths = [...causeCounts.values()].reduce((a, b) => a + b, 0);

const summary = {
  seasons: results.length,
  seeds: `${firstSeed}..${firstSeed + results.length - 1}`,
  ceasefireRate: ceasefire.length / results.length,
  avgScore: Number(avg((r) => r.score)),
  avgSurvivorsAtCeasefire: Number(avg((r) => r.survivors, ceasefire)),
  medianWipeDay: median(wiped.map((r) => r.lastDay)),
  avgPeakCrew: Number(avg((r) => r.peakCrew)),
  avgDeathsPerSeason: totalDeaths / results.length,
  avgLeftPerSeason: Number(avg((r) => r.left)),
  avgStructures: Number(avg((r) => r.structures)),
  avgMoralRecord: Number(avg((r) => r.moralRecord)),
  endings: Object.fromEntries(
    (['hope', 'ashes', 'ironFist', 'silence'] as const).map((id) => [id, results.filter((r) => r.ending === id).length]),
  ),
  deathCauses: Object.fromEntries(causeCounts),
  hungryDayShare: results.reduce((a, r) => a + r.hungryDays, 0) / Math.max(1, results.reduce((a, r) => a + r.charDays, 0)),
  thirstyDayShare: results.reduce((a, r) => a + r.thirstyDays, 0) / Math.max(1, results.reduce((a, r) => a + r.charDays, 0)),
  avgDirtyDrinkIllness: Number(avg((r) => r.dirtyDrinks)),
  avgBoils: Number(avg((r) => r.boils)),
  avgScoutedDistricts: Number(avg((r) => r.scoutedDistricts)),
  avgCaptures: Number(avg((r) => r.captures)),
  avgRouteIncidents: Number(avg((r) => r.routeIncidents)),
  homeTakenRate: results.filter((r) => r.homeTaken).length / results.length,
  avgHomeRaids: Number(avg((r) => r.homeRaids)),
  avgHomeRaidsLost: Number(avg((r) => r.homeRaidsLost)),
  avgRetaliations: Number(avg((r) => r.retaliations)),
  avgOutRaids: Number(avg((r) => r.outRaids)),
  avgOutRaidWins: Number(avg((r) => r.outRaidWins)),
  avgDefenseBuilt: Number(avg((r) => r.defenseBuilt)),
};

if (asJson) {
  console.log(JSON.stringify(summary, null, 2));
} else {
  console.log(`Kuşatma denge simülasyonu: ${results.length} sezon (tohum ${summary.seeds})\n`);
  console.log(`Ateşkese ulaşan sezon     : ${ceasefire.length} (${pct(ceasefire.length)})`);
  console.log(`Herkesin öldüğü sezon     : ${wiped.length} (${pct(wiped.length)}), medyan gün ${summary.medianWipeDay}`);
  console.log(`Ortalama sezon puanı      : ${summary.avgScore}`);
  console.log(`Ateşkeste hayatta kalan   : ${summary.avgSurvivorsAtCeasefire} kişi (ort.)`);
  console.log(`En kalabalık grup         : ${summary.avgPeakCrew} kişi (ort.)`);
  console.log(`Sezon başına ölüm / ayrılma: ${summary.avgDeathsPerSeason.toFixed(2)} / ${summary.avgLeftPerSeason}`);
  console.log(`Kurulan yapı (ort.)       : ${summary.avgStructures}`);
  console.log(`Ahlaki sicil (ort.)       : ${summary.avgMoralRecord}`);
  console.log(`Son (umut/kül/demir/sessiz): ${summary.endings.hope} / ${summary.endings.ashes} / ${summary.endings.ironFist} / ${summary.endings.silence}`);
  console.log(`Çok aç geçen gün oranı    : %${(100 * summary.hungryDayShare).toFixed(1)} (karakter-gün)`);
  console.log(`Çok susuz geçen gün oranı : %${(100 * summary.thirstyDayShare).toFixed(1)} (karakter-gün)`);
  console.log(`Kirli sudan hastalanma    : ${summary.avgDirtyDrinkIllness} kez / sezon (kaynatılan gün ${summary.avgBoils})`);
  console.log(`Keşfedilen mahalle (ort.) : ${summary.avgScoutedDistricts} / ${DISTRICT_IDS.length}`);
  console.log(`El değiştiren bölge       : ${summary.avgCaptures} / sezon`);
  console.log(`Fraksiyon saldırısı       : ${avg((r) => r.offensives)} / sezon`);
  console.log(`Fraksiyon isteği          : ${avg((r) => r.requestsPosted)} / sezon, teslim edilen ${avg((r) => r.requestsDone)}`);
  console.log(`Rota kazası (takip/ateş)  : ${summary.avgRouteIncidents} / sezon`);
  console.log(`Yol olayı                 : ${avg((r) => r.roadEvents)} / sezon`);
  console.log(`İz bırakma / izden baskın : ${avg((r) => r.trails)} / ${avg((r) => r.trailRaids)} sezon başına`);
  console.log(`Gözetleme / cephe desteği : ${avg((r) => r.scoutMissions)} / ${avg((r) => r.supportMissions)} gece`);
  console.log(`Ev mahallesi düştü        : ${pct(results.filter((r) => r.homeTaken).length)}`);
  console.log(`Yiyecek bozulan gece      : ${avg((r) => r.spoilNights)} / sezon`);
  console.log(`Susuz toplayıcı gecesi    : ${avg((r) => r.dryCollectorNights)} / sezon`);
  console.log(`Yakıtı yetmeyen gece      : ${avg((r) => r.halfHeatNights)} / sezon`);
  console.log(`Soğuk oda / donan / sıcak: ${avg((r) => r.coldNights)} / ${avg((r) => r.freezingNights)} / ${avg((r) => r.warmNights)} gece`);
  console.log(`Soğuk algınlığı / donma  : ${avg((r) => r.colds)} / ${avg((r) => r.frostbites)} sezon başına`);
  console.log(`Karla kapalı yol günü    : ${avg((r) => r.closedRoadDays)} · kardan dönen görev ${avg((r) => r.snowTurnbacks)} · kar eritme ${avg((r) => r.snowMelts)}`);
  console.log(`Usta / uzman beceri       : ${avg((r) => r.masters)} / ${avg((r) => r.experts)} sezon sonunda (ölenler dahil)`);
  console.log(`Bulunan şema / yükseltme  : ${avg((r) => r.blueprints)} / ${avg((r) => r.upgradeLevels)} sezon sonunda`);
  console.log(`Eve baskın / kaybedilen   : ${summary.avgHomeRaids} / ${summary.avgHomeRaidsLost} sezon başına (misilleme ${summary.avgRetaliations})`);
  console.log(`Yapılan baskın / kazanılan: ${summary.avgOutRaids} / ${summary.avgOutRaidWins} sezon başına`);
  console.log(`Sığınaklar arası baskın    : ${avg((r) => r.rivalWars)} sezon başına`);
  console.log(`Gece karşılaşması / yaralı: ${avg((r) => r.nightFights)} / ${avg((r) => r.nightHurts)} sezon başına (tehdit 4+: ${avg((r) => r.lateHurts)})`);
  console.log(`Savunma yapısı (kapı+zula+barikat): ${summary.avgDefenseBuilt} sezon sonunda`);
  console.log('\nÖlüm nedenleri (tahmini):');
  for (const [cause, n] of [...causeCounts].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${cause.padEnd(10)} ${String(n).padStart(4)}  (%${((100 * n) / Math.max(1, totalDeaths)).toFixed(0)})`);
  }
}
