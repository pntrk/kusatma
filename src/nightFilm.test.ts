import { describe, expect, it } from 'vitest';
import { newGame, type GameState } from './rules';
import { filmFrame, filmShots, type FilmShot } from './components/NightFilm';
import { doorScenePose } from './components/DoorScene';

const shot = (over: Partial<FilmShot> = {}): FilmShot => ({
  char: newGame(1).characters[0]!,
  locationId: 'pharmacy',
  items: [['meds', 2], ['bandage', 1]],
  encounter: null,
  hurt: false,
  clock: '23:40',
  ...over,
});

describe('gece filmi', () => {
  it('sızar, arar, eşyalar tek tek belirir, çıkar', () => {
    const s = shot();
    expect(filmFrame(s, 1500).pose).toBe('sneak');
    expect(filmFrame(s, 4000).pose).toBe('searchLow');
    expect(filmFrame(s, 3800).lootShown).toBe(1);
    expect(filmFrame(s, 5500).lootShown).toBe(2);
    const out = filmFrame(s, 8000);
    expect(out.facingLeft).toBe(true);
    expect(out.pose).toBe('run');
  });

  it('karşılaşma gece kaydına göre anlatılır; yaralı topallayarak döner', () => {
    expect(filmFrame(shot({ encounter: 'won' }), 6000).flash).toBe('white');
    expect(filmFrame(shot({ encounter: 'ambushed' }), 6000).flash).toBe('red');
    expect(filmFrame(shot({ encounter: 'escaped' }), 6000).pose).toBe('run');
    expect(filmFrame(shot({ hurt: true }), 8000).pose).toBe('walk');
  });

  it('gece kaydından en çok 3 sahne üretir; kaydı olmayan gece film yok', () => {
    const before = newGame(1);
    expect(filmShots(before, before)).toEqual([]);
    const c = before.characters[0]!;
    const after: GameState = {
      ...before,
      nightLog: {
        day: 1,
        threat: 1,
        encounters: [{ charId: c.id, locationId: 'school', kind: 'escaped' }],
        homeRaid: null,
        rivalRaids: [],
        scoutLoot: [{ charId: c.id, locationId: 'school', mission: 'search', items: { wood: 2 } }],
      },
    };
    const shots = filmShots(before, after);
    expect(shots).toHaveLength(1);
    expect(shots[0]!.encounter).toBe('escaped');
    expect(shots[0]!.items).toEqual([['wood', 2]]);
  });
});

describe('kapı sahnesi', () => {
  it('yürür, kapıyı çalar, bekler', () => {
    expect(doorScenePose(500, false).pose).toBe('walk');
    expect(doorScenePose(3000, false)).toEqual({ x: 64, pose: 'knock' });
    expect(doorScenePose(6000, true).pose).toBe('guard');
  });
});
