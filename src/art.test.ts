import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ITEM_IDS, STRUCTURES } from '@kusatma/rules';
import { ITEM_IMAGES, STRUCTURE_IMAGES } from './art';

const file = (url: string) => resolve(__dirname, '../public', url.replace(/^.*?art\//, 'art/'));

describe('görseller', () => {
  it('her eşyanın kendine ait, var olan bir görseli vardır', () => {
    const urls = ITEM_IDS.map((id) => ITEM_IMAGES[id]);
    expect(new Set(urls).size).toBe(urls.length);
    for (const u of urls) expect(existsSync(file(u)), u).toBe(true);
  });

  it('her yapının kendine ait, var olan bir görseli vardır', () => {
    const urls = Object.keys(STRUCTURES).map((id) => STRUCTURE_IMAGES[id as keyof typeof STRUCTURE_IMAGES]);
    expect(new Set(urls).size).toBe(urls.length);
    for (const u of urls) expect(existsSync(file(u)), u).toBe(true);
  });
});
