// Botlu şehir simülasyonu: tarayıcıdaki yerel şehirle aynı düzen (src/localCity.ts) — 6 sığınak, hepsi
// src/sim/cityBot.ts ile oynar (oyuncunun yerinde de bot var). Ortak stok, tüccar, oyuncular arası baskın.
// Kullanım: npx tsx scripts/sim-bots.ts [şehir sayısı=60]
import { BOT_PERSONAS, planCityBot } from '../src/sim/cityBot';
import { Rng } from '../src/rules/rng';
import { World } from '../server/world';
import { dailyFoodUse } from '../src/rules/helpers';

import { SHARED_CITY } from '../src/rules/content';
if (process.env.SHELF) (SHARED_CITY as { shelfPerPlayer: number }).shelfPerPlayer = Number(process.env.SHELF);
if (process.env.NPC) (SHARED_CITY as { npcRaidMult: number }).npcRaidMult = Number(process.env.NPC);
if (process.env.REGEN) (SHARED_CITY as { regenPerPlayer: number }).regenPerPlayer = Number(process.env.REGEN);
const cities = Number(process.argv[2] ?? 60);
const personas = ['raider', 'normal', 'calm', 'normal', 'calm', 'normal'] as const;
let seasons = 0;
let ceasefire = 0;
let raids = 0;
let wins = 0;
let loot = 0;
const causes: Record<string, number> = {};
const DEF = ['barricade', 'steelDoor', 'hiddenStash', 'garden'] as const;
const defSum: Record<string, number> = {};
let defN = 0;
// Yiyecek üretimi payı: bahçeden toplanan sebze (porsiyon) / tüketilen porsiyon (dailyFoodUse).
let grown = 0;
let eaten = 0;
const perPersona: Record<string, { n: number; cf: number }> = {};
for (let k = 0; k < cities; k++) {
  let seed = 5000 + k * 53;
  const world = new World({ turnSeconds: 60, earlyWhenAllReady: true, now: () => 0, seed: () => seed++, seasonTurns: 200 });
  const rng = new Rng(seed * 3 + 1);
  const players = personas.map((_, i) => world.addBot(`S${i}`));
  const ended = new Map<string, string>();
  for (let turn = 0; turn < 60 && ended.size < players.length; turn++) {
    players.forEach((p, i) => {
      if (!world.isLive(p)) return;
      const persona = process.env.NORAID ? { aggression: 0, minOdds: 100 } : BOT_PERSONAS[personas[i]!]!;
      const next = planCityBot({ ...p.state }, persona, rng);
      if (!world.setBotOrders(p, next)) world.setBotOrders(p, p.state);
    });
    const turnNow = world.data.turn;
    const res = world.resolveNight();
    for (const l of world.data.raidLogs) if (l.turn === turnNow) {
      raids++;
      if (l.success) wins++;
      loot += Object.values(l.loot).reduce((a, b) => a + (b ?? 0), 0);
    }
    for (const [, r] of res) {
      eaten += dailyFoodUse(r.before);
      for (const e of r.after.reports[0]?.entries ?? []) {
        const m = /(\d+)\s+(adet\s+)?taze sebze/.exec(e.text);
        if (m && e.tone === 'good') grown += Number(m[1]) * (30 / 35);
      }
    }
    for (const [id, r] of res) {
      for (const c of r.after.characters) {
        const was = r.before.characters.find((x) => x.id === c.id);
        if (c.status === 'dead' && was?.status === 'active') {
          const cause = c.thirst >= 85 ? 'susuzluk' : c.hunger >= 85 ? 'açlık' : c.illness > 0 ? 'hastalık' : c.wound > 0 ? 'yara' : 'diğer';
          causes[cause] = (causes[cause] ?? 0) + 1;
        }
      }
      if (r.after.gameOver && !ended.has(id)) {
        ended.set(id, r.after.gameOver.reason);
        // Sezon herkes bitince kapanıp durumlar sıfırlandığı için yapılar bitiş anında okunur.
        defN++;
        for (const k of DEF) defSum[k] = (defSum[k] ?? 0) + ((r.after.structures as Record<string, number>)[k] ?? 0);
      }
    }
  }
  players.forEach((p, i) => {
    seasons++;
    const cf = ended.get(p.id) === 'ceasefire' ? 1 : 0;
    ceasefire += cf;
    const key = personas[i]!;
    perPersona[key] ??= { n: 0, cf: 0 };
    perPersona[key].n++;
    perPersona[key].cf += cf;
  });
}
const pct = (a: number, b: number) => `%${((100 * a) / Math.max(1, b)).toFixed(1)}`;
console.log(`${cities} şehir · ${seasons} sığınak-sezon · ateşkes ${pct(ceasefire, seasons)}`);
for (const [k, v] of Object.entries(perPersona)) console.log(`  ${k.padEnd(7)} ateşkes ${pct(v.cf, v.n)} (${v.n})`);
console.log(
  `Oyuncular arası baskın: şehir başına ${(raids / cities).toFixed(1)} · başarı ${pct(wins, raids)} · ort. ganimet ${(loot / Math.max(1, wins)).toFixed(1)}`,
);
console.log('Ölüm nedenleri:', Object.entries(causes).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · '));
console.log('Sezon sonu yapı (sığınak başına):', DEF.map((k) => `${k} ${((defSum[k] ?? 0) / Math.max(1, defN)).toFixed(2)}`).join(' · '));
console.log(`Yiyecek üretimi (bahçe) / tüketim: ${pct(grown, eaten)}`);
