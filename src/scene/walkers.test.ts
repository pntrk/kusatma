import { describe, expect, it } from 'vitest';
import { LADDER_X, PASSAGES, advance, climbKindOf, idleWalker, levelOf, retarget, routeBetween, segmentMs } from './walkers';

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

  it('merdiven çizimdeki basamakları izler, el merdiveni kapaktan dik iner', () => {
    const down = routeBetween({ x: 190, y: 248 }, { x: 560, y: 596 });
    expect(down.slice(0, 3)).toEqual([PASSAGES.stairTop, PASSAGES.stairMid, PASSAGES.stairFoot]);
    expect(climbKindOf(PASSAGES.stairTop, PASSAGES.stairMid)).toBe('stairsDown');
    expect(climbKindOf(PASSAGES.stairFoot, PASSAGES.stairMid)).toBe('stairsUp');
    expect(climbKindOf(PASSAGES.ladderTop, PASSAGES.ladderFoot)).toBe('ladderDown');
    expect(climbKindOf(PASSAGES.ladderFoot, PASSAGES.ladderTop)).toBe('ladderUp');
    expect(PASSAGES.ladderTop.x).toBe(LADDER_X);
    expect(PASSAGES.ladderFoot.x).toBe(LADDER_X);
    // Düz yürüyüş kat geçişi değildir
    expect(climbKindOf({ x: 300, y: 592 }, { x: 600, y: 592 })).toBeNull();
    expect(climbKindOf(PASSAGES.stairFoot, { x: 900, y: 423 })).toBeNull();
  });

  it('el merdiveni merdivenden, merdiven düz yoldan yavaş', () => {
    const ladder = segmentMs(PASSAGES.ladderTop, PASSAGES.ladderFoot) / Math.hypot(0, 169);
    const stair = segmentMs(PASSAGES.stairMid, PASSAGES.stairFoot) / Math.hypot(28, 77);
    const flat = segmentMs({ x: 0, y: 592 }, { x: 300, y: 592 }) / 300;
    expect(ladder).toBeGreaterThan(stair);
    expect(stair).toBeGreaterThan(flat);
  });

  it('yürüyüşçü geçidin türünü taşır', () => {
    let w = idleWalker({ x: 900, y: 423 }, false);
    w = retarget(w, { x: 600, y: 592 }, false);
    expect(w.climb).toBeNull();
    w = advance(w, false);
    expect(w.climb).toBe('ladderDown');
    w = advance(w, false);
    expect(w.climb).toBeNull();
  });
});
