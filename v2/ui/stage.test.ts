import { describe, expect, it } from 'vitest';
import { footOf, occludersOf, placeAll, roomsOf, route, type Spot } from './stage';

const SPOTS: Spot[] = ['rest', 'chores', 'care', 'comfort', 'build', 'craft', 'scout', 'guard', 'out'];

describe('sığınak sahnesi', () => {
  for (const v of ['autumn', 'winter'] as const) {
    const rooms = roomsOf(v);

    it(`${v}: herkes odasının duvarları arasında ve zemininde durur (kalabalıkta bile)`, () => {
      for (const spot of SPOTS) {
        const jobs = Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, spot }));
        const places = placeAll(rooms, jobs);
        const seen: { room: string; x: number; z: number }[] = [];
        for (const p of places.values()) {
          const r = rooms[p.room];
          expect(p.x).toBeGreaterThanOrEqual(r.x1);
          expect(p.x).toBeLessThanOrEqual(r.x2);
          expect(p.z).toBeGreaterThanOrEqual(0);
          expect(p.z).toBeLessThanOrEqual(1);
          const f = footOf(rooms, p);
          const lo = Math.min(r.back, r.front);
          const hi = Math.max(r.back, r.front);
          expect(f.y).toBeGreaterThanOrEqual(lo);
          expect(f.y).toBeLessThanOrEqual(hi);
          seen.push(p);
        }
        // İki kişi aynı noktada üst üste durmaz
        for (let i = 0; i < seen.length; i++)
          for (let j = i + 1; j < seen.length; j++) {
            const a = seen[i]!;
            const b = seen[j]!;
            expect(a.room === b.room && Math.abs(a.x - b.x) < 1 && Math.abs(a.z - b.z) < 0.01).toBe(false);
          }
      }
    });
  }

  it('insan boyu görseldeki nesnelerle uyumlu: ana tonozda ~110 px, alçak yatakhanede daha küçük', () => {
    const rooms = roomsOf('autumn');
    const hall = footOf(rooms, { room: 'hall', x: 600, z: 0 }).person;
    const bunk = footOf(rooms, { room: 'bunk', x: 950, z: 0 }).person;
    expect(hall).toBeGreaterThan(104);
    expect(hall).toBeLessThan(116);
    expect(bunk).toBeLessThan(hall);
    // Öne gelen biraz büyür ama ön kenarda bile kapıdan (~130 px) kısa kalır
    expect(footOf(rooms, { room: 'hall', x: 600, z: 1 }).person).toBeLessThan(130);
  });

  it('odadan odaya kapılardan geçilir: yol her adımda komşu odaya ya da aynı odaya gider', () => {
    const rooms = roomsOf('autumn');
    const path = route({ room: 'store', x: 300, z: 0.5 }, { room: 'boiler', x: 1150, z: 0.5 });
    const rooms_ = path.map((w) => w.room);
    expect(rooms_[0]).toBe('store');
    expect(rooms_.at(-1)).toBe('boiler');
    // Sütunların arkasından geçerken görünmez; sol tonozun kapı aralığında loş
    expect(path.filter((w) => w.dark === 'hidden').map((w) => Math.round(w.x))).toEqual([822, 1060]);
    expect(path.some((w) => w.dark === 'dim')).toBe(true);
    // x hiç geri dönmez (soldan sağa tek yön)
    for (let i = 1; i < path.length; i++) expect(path[i]!.x).toBeGreaterThanOrEqual(path[i - 1]!.x);
    expect(footOf(rooms, path.at(-1)!).y).toBeGreaterThan(600);
  });

  it('merdivene ana tonozun sağından çıkılır; önde kalanlar her mevsim için tanımlı', () => {
    const path = route({ room: 'bunk', x: 900, z: 0.7 }, { room: 'stairs', x: 868, z: 0.55 });
    expect(path.map((w) => w.room)).toContain('hall');
    expect(path.at(-1)!.room).toBe('stairs');
    expect(occludersOf('autumn').length).toBeGreaterThanOrEqual(4);
    expect(occludersOf('winter').length).toBeGreaterThanOrEqual(3);
  });
});
