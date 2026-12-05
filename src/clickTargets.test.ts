/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = ['styles.css', 'map.css', 'fx.css', 'guide.css', 'slot.css']
  .map((f) => readFileSync(new URL(`./${f}`, import.meta.url), 'utf8'))
  .join('\n')
  .replace(/\/\*[\s\S]*?\*\//g, '');

/** `sel { ... }` bloklarını döndürür (iç içe @media/@container dahil, kaba ayrıştırma). */
function rules(selectorPart: RegExp): string[] {
  const out: string[] = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css))) {
    if (selectorPart.test(m[1]!)) out.push(m[2]!);
  }
  return out;
}

describe('tıklanabilir yuvalar', () => {
  // Harita ve sığınak yuvaları konumunu transform: translate(-50%, -50%) ile alıyor.
  // Genel button:active kuralı transform yazarsa basılı anda yuva kayıyor ve
  // tıklama başka öğeye düşüyor (panel açılmıyor).
  it('genel button:active kuralı transform yazmaz', () => {
    const blocks = rules(/(^|,)\s*button:active/);
    expect(blocks.length).toBeGreaterThan(0);
    for (const b of blocks) expect(b).not.toMatch(/(^|[;\s])transform\s*:/);
  });

  it('konumlu yuvaların :active kuralı düğmenin kendi transform değerini değiştirmez', () => {
    const slots = /\.(city-2d-loc-pin|shelter-2d-hotspot|city-2d-hub-node|city-ctl-flag|city-fog)[^\s,{]*:active\s*(,|$)/;
    for (const b of rules(slots)) expect(b).not.toMatch(/(^|[;\s])transform\s*:/);
  });
});
