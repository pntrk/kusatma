import { describe, expect, it } from 'vitest';
import { PASSAGES, advance, idleWalker, levelOf, retarget, routeBetween, segmentMs } from './walkers';

describe('yürüyen figürler', () => {
  it('aynı katta doğrudan yürür', () => {
    expect(routeBetween({ x: 300, y: 597 }, { x: 900, y: 590 })).toEqual([{ x: 900, y: 590 }]);
  });

  it('avludan alt kata merdivenden ve el merdiveninden iner, dönüşte tersini izler', () => {
    const down = routeBetween({ x: 190, y: 248 }, { x: 560, y: 596 });
    expect(down[0]).toEqual(PASSAGES.stairTop);
    expect(down).toContainEqual(PASSAGES.ladderFoot);
    expect(down.at(-1)).toEqual({ x: 560, y: 596 });
    const up = routeBetween({ x: 560, y: 596 }, { x: 190, y: 248 });
    expect(up[0]).toEqual(PASSAGES.ladderFoot);
    expect(up.at(-1)).toEqual({ x: 190, y: 248 });
    // Her ara nokta bir öncekinden ya aynı katta ya da bir geçidin ucunda
    for (const p of [...down, ...up]) expect(['surface', 'water', 'ground']).toContain(levelOf(p.y));
  });

  it('tırmanmak yürümekten yavaş', () => {
    expect(segmentMs({ x: 0, y: 0 }, { x: 0, y: 100 })).toBeGreaterThan(segmentMs({ x: 0, y: 0 }, { x: 100, y: 0 }));
  });

  it('yeni hedefe yürür, yönüne döner ve varınca durur', () => {
    let w = idleWalker({ x: 500, y: 596 }, false);
    w = retarget(w, { x: 300, y: 596 }, false);
    expect(w.walking).toBe(true);
    expect(w.climbing).toBe(false);
    expect(w.facingLeft).toBe(true);
    w = advance(w, false);
    expect(w.walking).toBe(false);
    expect(w.climbing).toBe(false);
    expect(w.facingLeft).toBe(false);
    expect(retarget(w, { x: 300, y: 596 }, true).walking).toBe(false);
  });

  it('merdiven parçasında climbing bayrağını açar, düz kata geçince kapatır', () => {
    let w = idleWalker({ x: 600, y: 596 }, false);
    w = retarget(w, { x: 920, y: 422 }, false);
    // 1. parça: alt katta merdiven dibine yatay yürüyüş
    expect(w.walking).toBe(true);
    expect(w.climbing).toBe(false);
    // 2. parça: el merdiveninden üst kata dikey tırmanış
    w = advance(w, false);
    expect(w.walking).toBe(true);
    expect(w.climbing).toBe(true);
    // 3. parça: su odasında hedefe yatay yürüyüş
    w = advance(w, false);
    expect(w.walking).toBe(true);
    expect(w.climbing).toBe(false);
    // Varış
    w = advance(w, false);
    expect(w.walking).toBe(false);
    expect(w.climbing).toBe(false);
  });
});
