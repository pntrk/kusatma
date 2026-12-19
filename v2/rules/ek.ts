// Türkçe ek uyumu: kişi adlarına iyelik (Tuna'nın), yer adlarına bulunma ve ayrılma ekleri (Markette, Fırından).
const VOWELS = 'aeıioöuü';
const HARD = 'fstkçşhp';

function lastVowel(word: string): string {
  const w = word.toLocaleLowerCase('tr');
  for (let i = w.length - 1; i >= 0; i--) if (VOWELS.includes(w[i]!)) return w[i]!;
  return 'e';
}
const lastWord = (s: string) => s.trim().split(/\s+/).pop() ?? s;
const endsVowel = (s: string) => VOWELS.includes(s.toLocaleLowerCase('tr').slice(-1));
const endsHard = (s: string) => HARD.includes(s.toLocaleLowerCase('tr').slice(-1));

/** Tuna → Tuna'nın, Elif → Elif'in, Burak → Burak'ın, Mert → Mert'in */
export function genitive(name: string): string {
  const w = lastWord(name);
  const v = lastVowel(w);
  const base = { a: 'ın', ı: 'ın', e: 'in', i: 'in', o: 'un', u: 'un', ö: 'ün', ü: 'ün' }[v] ?? 'in';
  return `${name}'${endsVowel(w) ? 'n' : ''}${base}`;
}

function back(v: string) {
  return 'aıou'.includes(v);
}
/** Yer adları (cins ad, kesme işaretsiz): Market → Markette, Fırın → Fırında, Eczane → Eczanede,
 *  Tren garı → Tren garında, Huzurevi → Huzurevinde (iyelikli tamlamada n kaynaştırması). */
export function locative(name: string): string {
  const w = lastWord(name);
  const lc = w.toLocaleLowerCase('tr');
  const buffer = 'ıiuü'.includes(lc.slice(-1)) ? 'n' : '';
  const d = !buffer && endsHard(w) ? 't' : 'd';
  return `${name}${buffer}${d}${back(lastVowel(w)) ? 'a' : 'e'}`;
}
/** Market → Marketten, Fırın → Fırından, Tren garı → Tren garından */
export function ablative(name: string): string {
  return `${locative(name)}n`;
}
