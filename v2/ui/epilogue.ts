// Sezon sonu: kişi kişi sonsöz ve kısa sezon özeti. Saf işlevler, test edilebilir.
import { ARCS } from '../rules/arcs';
import { LAWS, PEOPLE } from '../rules/content';
import { fillName } from '../rules/events';
import type { DeathCause, Faction, GameState, Person, PersonId } from '../rules/types';

const first = (n: string) => (n.startsWith('Dr. ') ? n.split(' ').slice(0, 2).join(' ') : n.split(' ')[0]!);

/** Ateşkesi görenlerin sonrası: mesleğine göre somut bir sahne. */
const AFTER: Record<PersonId, string> = {
  doctor: '{ad} ateşkesin üçüncü günü devlet hastanesinin acil servisinde nöbete başladı. İlk hastası yan sokaktan bir çocuktu.',
  mechanic: '{ad} mahallenin ilk çalışan jeneratörünü kurdu. Bir hafta boyunca kimse ondan para almasına izin vermedi.',
  cook: '{ad} ateşkes sabahı bodrumdaki son unla pişi yaptı. Kokusu bütün merdiven boşluğunu sardı.',
  veteran: '{ad} silahını temizleyip teslim etti. Kontrol noktasındaki genç askerin omzuna dokunup bir şey söylemeden yürüdü.',
  engineer: '{ad} çöken binaların listesini çıkaran ekibe katıldı. Defterine sığınağın krokisini de çizdi.',
  merchant: '{ad} çarşıdaki dükkânının kepengini kaldırdı. Rafları boştu ama kapıya "Açığız" yazdı.',
  athlete: '{ad} ateşkesten sonraki ilk sabah boş caddede koştu. Nefesi tükenene kadar durmadı.',
  journalist: '{ad} bodrumda tuttuğu notları bir gazeteye gönderdi. Yazının başlığı "Otuz gün" oldu.',
  student: '{ad} okulun yıkık duvarının önünde sınıf arkadaşlarını saydı. Eksik olanların adlarını tek tek yazdı.',
  retiree: '{ad} balkonundaki saksılara su verdi. Biri, sadece biri, yeniden filiz vermişti.',
};

const DEATH: Record<DeathCause, string> = {
  hunger: '{ad} son günlerinde payını sessizce başkalarına bıraktı. Kimse fark etmedi, fark ettiklerinde geçti.',
  thirst: '{ad} su bitince kar eritmeye çalıştı, ama yetmedi.',
  cold: '{ad} sobanın söndüğü bir gece battaniyesinin altında uyudu ve uyanmadı.',
  wound: '{ad} yarası iltihaplandı. Son sözü "Kapıyı kilitleyin" oldu.',
  sickness: '{ad} günlerce öksürdü. İlaç bulunduğunda çok geçti.',
  violence: '{ad} bir gece dışarı çıktı ve geri dönmedi. Bodrumdakiler onu sokağın köşesinde buldu.',
};

export function personEpilogue(s: GameState, p: Person): string {
  const ad = first(p.name);
  if (p.status === 'dead') return DEATH[p.cause ?? 'wound'].replaceAll('{ad}', ad);
  if (p.status === 'gone') return `${ad} bir gün çantasını alıp gitti. Ateşkesten sonra da ondan haber alınamadı; adını sorulduğunda kimse ne diyeceğini bilmiyor.`;
  let t = AFTER[p.id].replaceAll('{ad}', ad);
  const k = s.people.indexOf(p);
  const low = [' Ama geceleri hâlâ bir kapı sesiyle irkilip uyanıyor.', ' Yine de bodrumun kokusu üstünden bir türlü çıkmadı.', ' Kimseye anlatmıyor; sorulunca konuyu değiştiriyor.'];
  const high = [' Yüzünde uzun zamandır görülmeyen bir rahatlık vardı.', ' O gün ilk kez yüksek sesle güldü.', ' Akşam herkesi sofraya çağıran o oldu.'];
  if (p.morale < 35) t += low[k % low.length];
  else if (p.morale >= 75) t += high[k % high.length];
  if (p.injury > 0) t += ' Topallaması hiç geçmedi.';
  const vow = vowOutcome(s, p);
  if (vow === 'kept') t += ` Kuşatmanın ortasında ${ARCS[p.id].short} için verilen söz tutulmuştu; bunu hiç unutmadı.`;
  else if (vow === 'broken') t += ` ${ARCS[p.id].short.charAt(0).toLocaleUpperCase('tr') + ARCS[p.id].short.slice(1)} için verilen söz tutulamamıştı. Bunu kimseye söylemedi.`;
  return t;
}

const FACTION_NAME: Record<Faction, string> = { military: 'Askerler', gang: 'Çete', neighbors: 'Mahalleli' };
const standing = (v: number) => (v >= 2 ? 'size güveniyor' : v >= 1 ? 'size iyi gözle bakıyor' : v <= -2 ? 'adınızı unutmayacak' : v <= -1 ? 'size kırgın' : 'sizi tanımıyor bile');

export function seasonSummary(s: GameState): string[] {
  const lines: string[] = [];
  const laws = Object.values(s.laws).map((id) => LAWS[id!].name);
  if (laws.length) lines.push(`Bodrumun kuralları: ${laws.join(', ').toLocaleLowerCase('tr')}.`);
  const t = s.stats;
  const trips = t.tripsOk + t.tripsWounded + t.tripsCaught;
  if (trips) lines.push(`${trips} gece dışarı çıkıldı: ${t.tripsOk} sorunsuz, ${t.tripsWounded} yaralı, ${t.tripsCaught} yakalanma.`);
  const raids = t.raidsRepelled + t.raidsLost;
  if (raids) lines.push(`Kapınıza ${raids} kez gelindi; ${t.raidsRepelled} kez püskürttünüz.`);
  lines.push((Object.keys(FACTION_NAME) as Faction[]).map((f) => `${FACTION_NAME[f]} ${standing(s.rep[f])}`).join('. ') + '.');
  const alive = s.neighbors.filter((n) => n.alive);
  lines.push(alive.length === s.neighbors.length ? 'Komşu sığınakların hepsi kışı çıkardı.' : alive.length ? `Komşu sığınaklardan ${alive.map((n) => n.name).join(' ve ')} ayakta kaldı.` : 'Komşu sığınaklardan ses gelmiyor.');
  return lines;
}

export const roleOf = (p: Person) => PEOPLE[p.id].role;

/** Kişiye verilen söz tutuldu mu, tutulmadı mı (kayıttaki olay başlıklarından). */
export function vowOutcome(s: GameState, p: Person): 'kept' | 'broken' | null {
  const a = ARCS[p.id];
  const has = (title: string) => s.log.some((l) => l.kind === 'event' && l.text.startsWith(`${fillName(title, p.name)}:`));
  if (has(a.doneTitle)) return 'kept';
  if (has(a.failTitle)) return 'broken';
  return null;
}
