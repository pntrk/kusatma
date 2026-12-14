import { describe, expect, it } from 'vitest';
import type { ScavengeRoomView } from '@kusatma/rules';
import {
  clampRaidX,
  computeRaidRoute,
  findNearestInteractable,
  FLOOR_Y,
  roomAtPosition,
} from './raidWorld';

function makeRoomMap(overrides: Partial<Record<string, Partial<ScavengeRoomView>>> = {}): Record<string, ScavengeRoomView> {
  const base = (id: string, name: string, obstacleCleared = true): ScavengeRoomView => ({
    id,
    name,
    floor: id === 'upper' || id === 'locked' ? 1 : 0,
    x: 0,
    y: 0,
    w: 200,
    h: 120,
    containerName: `${name} Dolabı`,
    obstacle: obstacleCleared ? 'none' : 'locked',
    obstacleCleared,
    visited: true,
    searched: false,
    listened: false,
    links: [],
    stock: {},
    soundRipple: null,
    occupants: [],
    ...overrides[id],
  });
  return {
    entry: base('entry', 'Giriş', true),
    hall: base('hall', 'Salon', true),
    upper: base('upper', 'Üst Kat', true),
    locked: base('locked', 'Kilitli Oda', false),
    storage: base('storage', 'Bodrum', true),
  };
}

describe('raidWorld — 2D yan kesit fizik, rota ve etkileşim motoru', () => {
  it('konuma göre doğru oda ve katı döndürür', () => {
    expect(roomAtPosition(200, FLOOR_Y[0])).toBe('entry');
    expect(roomAtPosition(760, FLOOR_Y[0])).toBe('hall');
    expect(roomAtPosition(340, FLOOR_Y[1])).toBe('upper');
    expect(roomAtPosition(900, FLOOR_Y[1])).toBe('locked');
    expect(roomAtPosition(880, FLOOR_Y[-1])).toBe('storage');
  });

  it('kilitli oda kapısında yatay geçişi durdurur ve kilit açılınca geçişe izin verir', () => {
    const lockedMap = makeRoomMap({ locked: { obstacle: 'locked', obstacleCleared: false } });
    expect(clampRaidX(620, 720, 1, lockedMap)).toBe(638);

    const openMap = makeRoomMap({ locked: { obstacle: 'locked', obstacleCleared: true } });
    expect(clampRaidX(620, 720, 1, openMap)).toBe(720);
  });

  it('üst kattan bodruma merdiven ve el merdiveni üzerinden çok katlı rota hesaplar', () => {
    const rooms = makeRoomMap();
    const route = computeRaidRoute({ x: 400, y: FLOOR_Y[1] }, { x: 1000, y: FLOOR_Y[-1] }, rooms);
    expect(route.length).toBeGreaterThanOrEqual(4);
    expect(route[0]).toEqual({ x: 240, y: FLOOR_Y[1] });
    expect(route[1]).toEqual({ x: 240, y: FLOOR_Y[0] });
    expect(route[route.length - 1]).toEqual({ x: 1000, y: FLOOR_Y[-1] });
  });

  it('oyuncunun yakınındaki çıkış, kilitli kapı, dolap ve saklanma nişini doğru önceliklendirir', () => {
    const rooms = makeRoomMap({ locked: { obstacle: 'locked', obstacleCleared: false } });

    const exit = findNearestInteractable(108, FLOOR_Y[0], false, rooms);
    expect(exit?.kind).toBe('exit');

    const door = findNearestInteractable(632, FLOOR_Y[1], false, rooms);
    expect(door?.kind).toBe('door');
    if (door?.kind === 'door') {
      expect(door.blocked).toBe(true);
    }

    const alcove = findNearestInteractable(675, FLOOR_Y[0], false, rooms);
    expect(alcove?.kind).toBe('alcove');

    const container = findNearestInteractable(1020, FLOOR_Y[0], false, rooms);
    expect(container?.kind).toBe('container');
  });
});
