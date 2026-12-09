/**
 * Türkçe ek uyumu: özel adlara ve sayılara kesme işaretiyle eklenen hal ekleri.
 * Ünlü uyumu (büyük/küçük), kaynaştırma harfi (n/y) ve sert ünsüz benzeşmesi (d/t) uygulanır.
 * Özel adlarda yumuşama yapılmaz (Mert'e, Burak'ı).
 */

export type TurkishCase = 'gen' | 'acc' | 'dat' | 'loc' | 'abl';

const VOWELS = 'aıoueiöüAIOUEİÖÜ';
const HARD = 'fstkçşhpFSTKÇŞHP';

const DIGITS = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const TENS = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];

/** Sayının okunuşunun son kelimesi (ek uyumu için yeter). */
function spokenTail(n: number): string {
  const abs = Math.abs(Math.trunc(n));
  if (abs === 0) return DIGITS[0]!;
  if (abs % 1000 === 0) return abs % 1_000_000 === 0 ? 'milyon' : 'bin';
  if (abs % 100 === 0) return 'yüz';
  if (abs % 10 === 0) return TENS[Math.floor(abs / 10) % 10]!;
  return DIGITS[abs % 10]!;
}

function lastVowel(word: string): string {
  for (let i = word.length - 1; i >= 0; i--) {
    const ch = word[i]!;
    if (VOWELS.includes(ch)) return ch.toLocaleLowerCase('tr');
  }
  return 'e';
}

function endsWithVowel(word: string): boolean {
  return VOWELS.includes(word.at(-1) ?? '');
}

/** İki yönlü uyum (a/e). */
function twoWay(v: string): 'a' | 'e' {
  return 'aıou'.includes(v) ? 'a' : 'e';
}

/** Dört yönlü uyum (ı/i/u/ü). */
function fourWay(v: string): 'ı' | 'i' | 'u' | 'ü' {
  if (v === 'a' || v === 'ı') return 'ı';
  if (v === 'e' || v === 'i') return 'i';
  if (v === 'o' || v === 'u') return 'u';
  return 'ü';
}

/** Ekin kendisi (kesme işareti olmadan): suffix('Defne', 'gen') → 'nin'. */
export function suffix(word: string | number, c: TurkishCase): string {
  const base = typeof word === 'number' ? spokenTail(word) : word.trim();
  const v = lastVowel(base);
  const vowelEnd = endsWithVowel(base);
  const hardEnd = HARD.includes(base.at(-1) ?? '');
  switch (c) {
    case 'gen':
      return (vowelEnd ? 'n' : '') + fourWay(v) + 'n';
    case 'acc':
      return (vowelEnd ? 'y' : '') + fourWay(v);
    case 'dat':
      return (vowelEnd ? 'y' : '') + twoWay(v);
    case 'loc':
      return (hardEnd ? 't' : 'd') + twoWay(v);
    case 'abl':
      return (hardEnd ? 't' : 'd') + twoWay(v) + 'n';
  }
}

/** Ad + kesme + ek: withSuffix('Tuna', 'dat') → "Tuna’ya". */
export function withSuffix(word: string | number, c: TurkishCase, apostrophe = '’'): string {
  return `${word}${apostrophe}${suffix(word, c)}`;
}

/** "Dr. Elif Karaca" → "Elif": hitapta ve metinlerde kullanılan ilk ad. */
export function firstName(fullName: string): string {
  return fullName.replace(/^Dr\.\s*/, '').split(' ')[0] ?? fullName;
}
