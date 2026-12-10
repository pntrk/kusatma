// Oyuncular arası gece baskını ölçümü: bot sığınaklar bir süre tek başına oynar, sonra biri
// diğerine en güçlü k kişisini gönderir. Savunan o gecenin bot emirleriyle (bazıları dışarıda) evdedir.
// Kullanım: npx tsx scripts/sim-pvp.ts [çift sayısı=300] [günler=8,16,24]
// Çıktı: ev avantajı 1 (yok) ve PVP_RAID.homeAdvantage ile kazanma oranı; "eşit güç" saldırı gücü /
// (ev avantajsız) savunma gücü oranı 0,8–1,25 arası olan baskınlardır.
import { activeCharacters, combatPower, PVP_RAID, resolveTurn, type GameState } from '../src/rules';
import { newGame } from '../src/rules/engine';
import { resolvePvpNightRaid } from '../src/rules/pvp';
import { planDay } from '../src/sim/bot';
import { Rng } from '../src/rules/rng';

const args = process.argv.slice(2);
const pairs = Number(args[0] ?? 300);
const days = (args[1] ?? '8,16,24').split(',').map(Number);

function playTo(seed: number, day: number): GameState | null {
  let s = newGame(seed);
  while (s.day < day && !s.gameOver) s = resolveTurn(planDay({ ...s, pendingDilemma: null }));
  if (s.gameOver) return null;
  return planDay({ ...s, pendingDilemma: null });
}

type Row = { n: number; win: number; eqN: number; eqWin: number; loot: number; hurt: number };
const mults = (process.env.MULTS ?? `1,${PVP_RAID.homeAdvantage}`).split(",").map(Number);

for (const day of days) {
  for (const k of [1, 2]) {
    const rows = new Map<number, Row>(mults.map((m) => [m, { n: 0, win: 0, eqN: 0, eqWin: 0, loot: 0, hurt: 0 }]));
    for (let i = 0; i < pairs; i++) {
      const a0 = playTo(10_000 + i * 2, day);
      const d = playTo(10_001 + i * 2, day);
      if (!a0 || !d) continue;
      const crew = activeCharacters(a0)
        .filter((c) => c.health > 25 && c.fatigue < 75)
        .sort((x, y) => combatPower(y, y.equipment.weapon, true, a0) - combatPower(x, x.equipment.weapon, true, a0))
        .slice(0, k);
      if (crew.length < k) continue;
      const ids = new Set(crew.map((c) => c.id));
      const a: GameState = {
        ...a0,
        characters: a0.characters.map((c) =>
          ids.has(c.id) ? { ...c, orders: { ...c.orders, night: { kind: 'raidPlayer', targetPlayerId: 'D', weapon: c.equipment.weapon } } } : c,
        ),
      };
      for (const m of mults) {
        (PVP_RAID as { homeAdvantage: number }).homeAdvantage = m;
        const res = resolvePvpNightRaid(a, 'A', d, 'D', 'D', new Rng(77 + i));
        if (!res.outcome) continue;
        const o = res.outcome;
        const r = rows.get(m)!;
        r.n++;
        if (o.success) r.win++;
        r.loot += Object.values(res.loot).reduce((x, q) => x + (q ?? 0), 0);
        r.hurt += o.attackerHurt.length;
        const ratio = o.breached ? o.attackPower / Math.max(0.1, o.defensePower / m) : 0;
        if (ratio >= 0.8 && ratio <= 1.25) {
          r.eqN++;
          if (o.success) r.eqWin++;
        }
      }
    }
    for (const [m, r] of rows) {
      const pct = (x: number, y: number) => `%${((100 * x) / Math.max(1, y)).toFixed(1)}`;
      console.log(
        `gün ${String(day).padStart(2)} · ${k} kişi · ev ×${m.toFixed(2)} · ${r.n} baskın · kazanma ${pct(r.win, r.n)} · ` +
          `eşit güçte ${pct(r.eqWin, r.eqN)} (${r.eqN}) · ort. ganimet ${(r.loot / Math.max(1, r.n)).toFixed(1)} · yaralanan ${(r.hurt / Math.max(1, r.n)).toFixed(2)}`,
      );
    }
  }
}
