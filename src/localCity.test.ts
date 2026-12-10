import { beforeEach, describe, expect, it, vi } from 'vitest';
import { activeCharacters, type GameState } from './rules';
import { planDay } from './sim/bot';

// Tarayıcı ortamının en küçük karşılığı: localStorage, document.hidden, window zamanlayıcıları.
const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  },
  document: { hidden: false },
  window: globalThis,
});

const { LocalCity } = await import('./localCity');
type Msg = import('./localCity').LocalMessage;

function join(city: InstanceType<typeof LocalCity>) {
  const r = city.api('/api/session/join', null, { name: 'Oyuncu' });
  if (!r.ok) throw new Error(r.error);
  return (r.data as { token: string }).token;
}

describe('botlu yerel şehir', () => {
  beforeEach(() => {
    store.clear();
    vi.useRealTimers();
  });

  it('5 bot sığınakla kurulur; botlar hazırdır, oyuncu hazır deyince gece herkes için çözülür', () => {
    vi.useFakeTimers();
    const city = new LocalCity();
    const token = join(city);
    const players = Object.values(city.world.data.players);
    expect(players.filter((p) => p.bot)).toHaveLength(5);
    expect(players.filter((p) => p.bot).every((p) => p.ready)).toBe(true);
    const got: Msg[] = [];
    city.subscribe((m) => got.push(m));
    const r = city.api('/api/game/ready', token, { ready: true });
    expect(r.ok).toBe(true);
    vi.runOnlyPendingTimers();
    expect(got.some((m) => m.type === 'game:night')).toBe(true);
    expect(city.world.data.turn).toBe(2);
    // Yeni turda botlar yeniden plan yapıp hazır.
    expect(Object.values(city.world.data.players).filter((p) => p.bot && city.world.isLive(p)).every((p) => p.ready)).toBe(true);
  });

  it('saat dolunca oyuncu hazır demese de gece gelir; kayıttan aynı şehir açılır', () => {
    vi.useFakeTimers();
    const city = new LocalCity();
    join(city);
    city.setSpeed(120);
    city.start();
    vi.advanceTimersByTime(121_000);
    expect(city.world.data.turn).toBe(2);
    city.stop();
    const again = new LocalCity();
    expect(again.world.data.turn).toBe(2);
    expect(Object.keys(again.world.data.players)).toHaveLength(6);
  });

  it('20 tur boyunca bot sığınaklar oynar; en az biri başka bir sığınağa baskın emri verir', () => {
    vi.useFakeTimers();
    const city = new LocalCity();
    const token = join(city);
    let raids = 0;
    for (let i = 0; i < 20; i++) {
      for (const p of Object.values(city.world.data.players)) {
        if (!p.bot) continue;
        raids += activeCharacters(p.state).filter((c) => c.orders.night.kind === 'raidPlayer' && c.orders.night.targetPlayerId.startsWith('p_')).length;
      }
      const me = Object.values(city.world.data.players).find((p) => !p.bot)!;
      if (me.state.gameOver) break;
      // Oyuncu da makul bir bot gibi oynar.
      const planned: GameState = planDay({ ...me.state });
      me.state = planned;
      city.api('/api/game/ready', token, { ready: true });
      vi.runOnlyPendingTimers();
    }
    expect(city.world.data.turn).toBeGreaterThan(10);
    expect(raids).toBeGreaterThan(0);
    for (const p of Object.values(city.world.data.players)) expect(activeCharacters(p.state).length).toBeLessThanOrEqual(3);
  });
});
