import { describe, expect, it } from 'vitest';
import { newGame, type GameState } from './rules';
import { filmFrame, filmShots, otherKindAt, type FilmShot } from './components/NightFilm';
import { fakeCharForFigure } from './figureChar';
import { doorScenePose } from './components/DoorScene';

const soldier = (hostile: boolean) => ({
  kind: 'soldier' as const,
  char: fakeCharForFigure('veteran', 'Asker', 'rifle'),
  hostile,
});

const shot = (over: Partial<FilmShot> = {}): FilmShot => ({
  char: newGame(1).characters[0]!,
  locationId: 'pharmacy',
  items: [['meds', 2], ['bandage', 1]],
  encounter: null,
  hurt: false,
  clock: '23:40',
  other: null,
  danger: '',
  ...over,
});

describe('gece filmi', () => {
  it('korka korka sızar (durur, dinler, arkasına bakar), arar, eşyalar tek tek belirir, çıkar', () => {
    const s = shot();
    expect(filmFrame(s, 1000).pose).toBe('sneak');
    expect(filmFrame(s, 2000).pose).toBe('listen');
    expect(filmFrame(s, 3800).facingLeft).toBe(true);
    expect(filmFrame(s, 5200).pose).toBe('search');
    expect(filmFrame(s, 5200).lootShown).toBe(1);
    expect(filmFrame(s, 5500).lootShown).toBe(2);
    const out = filmFrame(s, 8000);
    expect(out.facingLeft).toBe(true);
    expect(out.pose).toBe('run');
  });

  it('asker sorgular (konuşma balonları), ateş açarsa kaçar; el koyarsa çanta yarıya iner', () => {
    const shotAt = shot({ encounter: 'shot', other: soldier(true) });
    expect(filmFrame(shotAt, 8200).bubble).toEqual({ who: 'other', text: expect.stringContaining('Kimsin') });
    expect(filmFrame(shotAt, 9000).bubble?.who).toBe('me');
    const fire = filmFrame(shotAt, 10000);
    expect(fire.flash).toBe('red');
    expect(fire.pose).toBe('run');
    expect(fire.bubble?.text).toContain('Ateş');
    const taken = filmFrame(shot({ encounter: 'lost', other: soldier(true) }), 10000);
    expect(taken.lootShown).toBe(1);
    expect(taken.bubble?.text).toContain('el koyuyorum');
  });

  it('karşılaşma gece kaydına göre anlatılır; yaralı topallayarak döner', () => {
    const gang = { kind: 'gang' as const, char: fakeCharForFigure('athlete', 'Çeteci', 'pistol'), hostile: true };
    expect(filmFrame(shot({ encounter: 'won', other: gang }), 10000).flash).toBe('white');
    expect(filmFrame(shot({ encounter: 'rubble' }), 8000).flash).toBe('dust');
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
        encounters: [{ charId: c.id, locationId: 'checkpoint', kind: 'escaped' }],
        homeRaid: null,
        rivalRaids: [],
        scoutLoot: [{ charId: c.id, locationId: 'checkpoint', mission: 'search', items: { wood: 2 } }],
      },
    };
    const shots = filmShots(before, after);
    expect(shots).toHaveLength(1);
    expect(shots[0]!.encounter).toBe('escaped');
    expect(shots[0]!.items).toEqual([['wood', 2]]);
    expect(shots[0]!.other?.kind).toBe('soldier');
  });

  it('karşılaşılan kişi mekâna göre: kontrol noktası asker, huzurevi sakin, terk edilmiş bina yabancı', () => {
    const g = newGame(1);
    expect(otherKindAt(g, 'checkpoint')).toBe('soldier');
    expect(otherKindAt(g, 'elderly')).toBe('resident');
    expect(otherKindAt(g, 'factory')).toBe('gang');
  });
});

describe('kapı sahnesi', () => {
  it('yürür, kapıyı çalar, bekler', () => {
    expect(doorScenePose(500, false).pose).toBe('walk');
    expect(doorScenePose(3000, false)).toEqual({ x: 392, pose: 'knock' });
    expect(doorScenePose(6000, true).pose).toBe('guard');
  });
});
