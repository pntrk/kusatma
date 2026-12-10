// Ortak şehir simülasyonu: N bot sığınak aynı şehirde, aynı mekânları ve aynı tüccarı paylaşarak oynar.
// Kullanım: npx tsx scripts/sim-city.ts [şehir sayısı=40] [sığınak sayıları=1,3,6,10]
// Botlar oyuncular arası baskın yapmaz ve takas etmez; bu ölçüm yalnızca paylaşılan kıtlığı gösterir.
// Gerçek oyuncular hep aynı "en iyi" yere gitmez: her arayan yarı olasılıkla en iyi üç hedeften birini seçer.
import { activeCharacters, ITEMS, type Character, type GameState } from '../src/rules';
import { planDay } from '../src/sim/bot';
import { rankTargets } from '../src/plan';
import { Rng } from '../src/rules/rng';
import { World } from '../server/world';

const args = process.argv.slice(2);
const cities = Number(args[0] ?? 40);
const sizes = (args[1] ?? '1,3,6,10').split(',').map(Number);

function foodUnits(s: GameState): number {
  return (Object.entries(s.inventory) as [keyof typeof ITEMS, number][]).reduce(
    (n, [id, q]) => n + (ITEMS[id].category === 'food' && id !== 'cleanWater' ? q : 0),
    0,
  );
}

/** sim.ts'teki ölüm nedeni sırasıyla aynı: önce susuzluk, sonra açlık. */
function starving(c: Character): boolean {
  return c.status === 'dead' && c.thirst < 85 && c.hunger >= 85;
}

function spread(state: GameState, rng: Rng): GameState {
  const characters = state.characters.map((c) => {
    const t = c.orders.night;
    if (c.status !== 'active' || t.kind !== 'scavenge' || (t.mission ?? 'search') !== 'search' || !rng.chance(0.5)) return c;
    const top = rankTargets(state, c).filter((o) => o.score > 0).slice(0, 3);
    if (top.length === 0) return c;
    return { ...c, orders: { ...c.orders, night: { ...t, locationId: rng.pick(top).id } } };
  });
  return { ...state, characters };
}

for (const n of sizes) {
  let seasons = 0;
  let ceasefire = 0;
  let deaths = 0;
  let hungerDeaths = 0;
  let charDays = 0;
  let hungryDays = 0;
  let contested = 0;
  let searchNights = 0;
  let food = 0;
  let foodSamples = 0;
  for (let k = 0; k < cities; k++) {
    let seed = 1000 * n + k * 37 + 1;
    const world = new World({ turnSeconds: 3600, earlyWhenAllReady: true, now: () => 0, seed: () => seed++ });
    const botRng = new Rng(seed * 7 + 3);
    const players = Array.from({ length: n }, (_, i) => world.join(`Bot${i + 1}`).player);
    for (let turn = 0; turn < 80 && players.some((p) => !p.state.gameOver); turn++) {
      for (const p of players) {
        if (p.state.gameOver) continue;
        p.state = spread(planDay({ ...p.state, pendingDilemma: null }), botRng);
        for (const c of activeCharacters(p.state)) {
          if (c.orders.night.kind === 'scavenge' && (c.orders.night.mission ?? 'search') === 'search') searchNights++;
        }
      }
      for (const p of players) if (!p.state.gameOver) p.ready = true;
      world.resolveNight();
      for (const p of players) {
        if (p.state.gameOver) continue;
        const crew = activeCharacters(p.state);
        charDays += crew.length;
        hungryDays += crew.filter((c) => c.hunger >= 65).length;
        food += foodUnits(p.state);
        foodSamples++;
        contested += p.state.reports[0]?.entries.filter((e) => e.text.includes('başka bir sığınaktan')).length ?? 0;
      }
    }
    for (const p of players) {
      seasons++;
      if (p.state.gameOver?.reason === 'ceasefire') ceasefire++;
      const dead = p.state.characters.filter((c) => c.status === 'dead');
      deaths += dead.length;
      hungerDeaths += dead.filter(starving).length;
    }
  }
  const pct = (a: number, b: number) => `%${((100 * a) / Math.max(1, b)).toFixed(1)}`;
  console.log(
    `${String(n).padStart(2)} sığınak · ${seasons} sezon · ateşkes ${pct(ceasefire, seasons)} · ` +
      `ölümlerin açlık payı ${pct(hungerDeaths, deaths)} · çok aç gün ${pct(hungryDays, charDays)} · ` +
      `depoda ort. yiyecek ${(food / Math.max(1, foodSamples)).toFixed(1)} · paylaşılan arama ${pct(contested, searchNights)}`,
  );
}
