import { describe, expect, it } from 'vitest';
import { ablative, genitive, locative } from './ek';

describe('Türkçe ekler', () => {
  it('iyelik eki ünlü uyumuna ve kaynaştırmaya uyar', () => {
    expect(genitive('Tuna')).toBe("Tuna'nın");
    expect(genitive('Elif')).toBe("Elif'in");
    expect(genitive('Burak')).toBe("Burak'ın");
    expect(genitive('Defne')).toBe("Defne'nin");
    expect(genitive('Kerem')).toBe("Kerem'in");
    expect(genitive('Dr. Elif')).toBe("Dr. Elif'in");
  });
  it('yer adlarına bulunma ve ayrılma ekleri', () => {
    expect(locative('Market')).toBe('Markette');
    expect(locative('Fırın')).toBe('Fırında');
    expect(locative('Eczane')).toBe('Eczanede');
    expect(locative('Huzurevi')).toBe('Huzurevinde');
    expect(locative('Benzinlik')).toBe('Benzinlikte');
    expect(ablative('Tren garı')).toBe('Tren garından');
    expect(ablative('Kontrol noktası')).toBe('Kontrol noktasından');
    expect(ablative('Market')).toBe('Marketten');
  });
});
