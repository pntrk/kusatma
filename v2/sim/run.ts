// v2 denge simülasyonu: npx tsx v2/sim/run.ts [sezon] [zorluk]
import { STRUCTURE_IDS } from '../rules/content';
import { alive, newGame } from '../rules/engine';
import type { DeathCause, GameState } from '../rules/types';
import { botDay } from './bot';

export interface SimReport {
  seasons: number;
  ceasefire: number;
  survivors: number;
  deaths: Record<DeathCause, number>;
  gone: number;
  structures: Record<string, number>;
  trips: { ok: number; wounded: number; caught: number };
  raids: { repelled: number; lost: number };
  avgDayOfWipe: number;
}

export function simulate(seasons: number, difficulty: GameState['difficulty'] = 'normal', seed0 = 1000): SimReport {
  const rep: SimReport = {
    seasons,
    ceasefire: 0,
    survivors: 0,
    deaths: { hunger: 0, thirst: 0, cold: 0, wound: 0, sickness: 0, violence: 0 },
    gone: 0,
    structures: Object.fromEntries(STRUCTURE_IDS.map((id) => [id, 0])),
    trips: { ok: 0, wounded: 0, caught: 0 },
    raids: { repelled: 0, lost: 0 },
    avgDayOfWipe: 0,
  };
  let wipes = 0;
  for (let i = 0; i < seasons; i++) {
    let s = newGame(seed0 + i * 7919, difficulty);
    let guard = 0;
    while (!s.over && guard++ < 40) s = botDay(s);
    if (s.over === 'ceasefire') {
      rep.ceasefire++;
      rep.survivors += alive(s).length;
    } else {
      wipes++;
      rep.avgDayOfWipe += s.day;
    }
    for (const p of s.people) {
      if (p.status === 'dead' && p.cause) rep.deaths[p.cause]++;
      if (p.status === 'gone') rep.gone++;
    }
    for (const id of STRUCTURE_IDS) rep.structures[id]! += s.structures[id];
    rep.trips.ok += s.stats.tripsOk;
    rep.trips.wounded += s.stats.tripsWounded;
    rep.trips.caught += s.stats.tripsCaught;
    rep.raids.repelled += s.stats.raidsRepelled;
    rep.raids.lost += s.stats.raidsLost;
  }
  rep.survivors = rep.ceasefire ? rep.survivors / rep.ceasefire : 0;
  rep.avgDayOfWipe = wipes ? rep.avgDayOfWipe / wipes : 0;
  return rep;
}

const pct = (a: number, b: number) => `%${((a / Math.max(1, b)) * 100).toFixed(1)}`;

export function printReport(r: SimReport) {
  const totalDeaths = Object.values(r.deaths).reduce((a, b) => a + b, 0);
  const lines = [
    `Sezon                    : ${r.seasons}`,
    `Ateşkese ulaşan          : ${r.ceasefire} (${pct(r.ceasefire, r.seasons)})`,
    `Ateşkeste hayatta kalan  : ${r.survivors.toFixed(2)} kişi`,
    `Silinen sezonun ort. günü: ${r.avgDayOfWipe.toFixed(1)}`,
    `Sezon başına ölüm/ayrılan: ${(totalDeaths / r.seasons).toFixed(2)} / ${(r.gone / r.seasons).toFixed(2)}`,
    `Gece seferi (sezon başı) : ${(r.trips.ok / r.seasons).toFixed(1)} sorunsuz, ${(r.trips.wounded / r.seasons).toFixed(1)} yaralı, ${(r.trips.caught / r.seasons).toFixed(1)} yakalandı`,
    `Eve baskın (sezon başı)  : ${(r.raids.repelled / r.seasons).toFixed(1)} püskürtüldü, ${(r.raids.lost / r.seasons).toFixed(1)} kaybedildi`,
    `Yapılar (kurulma oranı)  : ${Object.entries(r.structures).map(([k, v]) => `${k} ${pct(v, r.seasons)}`).join(' · ')}`,
    'Ölüm nedenleri:',
    ...Object.entries(r.deaths)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `  ${k.padEnd(9)} ${String(v).padStart(4)}  (${pct(v, totalDeaths)})`),
  ];
  console.log(lines.join('\n'));
}

if (process.argv[1]?.endsWith('run.ts')) {
  const n = Number(process.argv[2] ?? 200);
  const d = (process.argv[3] ?? 'normal') as GameState['difficulty'];
  printReport(simulate(n, d));
}
