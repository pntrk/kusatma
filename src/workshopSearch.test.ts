import { describe, expect, it } from 'vitest';
import { RECIPES, ITEM_IDS } from '@kusatma/rules';
import { matchRecipeQuery, recipeTouches } from './components/StorageTab';
import { foldText, matchItemQuery } from './inventory';

describe('atölye ve envanter araması', () => {
  it('Türkçe harfleri ve büyük harfi önemsemez', () => {
    expect(foldText('Çakmak Şişesi')).toBe('cakmak sisesi');
  });
  it('tarifleri malzeme adıyla bulur', () => {
    const hits = RECIPES.filter((r) => matchRecipeQuery(r, 'kumas'));
    expect(hits.length).toBeGreaterThan(2);
    expect(hits.every((r) => r.name.length > 0)).toBe(true);
  });
  it('boş arama her şeyi gösterir', () => {
    expect(RECIPES.filter((r) => matchRecipeQuery(r, '  ')).length).toBe(RECIPES.length);
  });
  it('bağlantılı tarifler: eşyayı yapan ya da kullanan', () => {
    const touching = RECIPES.filter((r) => recipeTouches(r, 'cleanWater'));
    expect(touching.some((r) => r.output.kind === 'item' && r.output.item === 'cleanWater')).toBe(true);
    expect(touching.some((r) => (r.inputs.cleanWater ?? 0) > 0)).toBe(true);
  });
  it('envanterde eşya adıyla arama', () => {
    expect(ITEM_IDS.filter((id) => matchItemQuery(id, 'pil'))).toContain('battery');
  });
});
