// Sezon sonu: kişi kişi sonsöz ve kısa sezon özeti. Saf işlevler, test edilebilir.
import { LAWS, PEOPLE } from '../rules/content';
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
  violence: '{ad} bir gece silah seslerinin arasında kaldı. Bodrumdakiler onu eski battaniyesine sarıp avludaki dut ağacının dibine gömdü.',
};

export function personEpilogue(s: GameState, p: Person): string {
  const ad = first(p.name);
  if (p.status === 'dead') return DEATH[p.cause ?? 'wound'].replaceAll('{ad}', ad);
  if (p.status === 'gone') {
    if (p.leftFor === 'family')
      return (s.seed + s.people.indexOf(p)) % 2 === 0
        ? `${ad} kardeşini aramak için nehrin öbür yakasına geçmişti. Ateşkesten iki hafta sonra kapının altından bir kartpostal atıldı: "Buldum. İkimiz de sağız. Bodrumun kapısını hiç unutmadım."`
        : `${ad} kardeşini aramak için nehrin öbür yakasına geçmişti. Okul sığınağının listelerinde ikisinin de adı yoktu. Bodrumdakiler her sabah kapıya bir bakıyor.`;
    return `${ad} bir gece çantasını alıp gitti. Ateşkesten sonra da ondan haber alınamadı; adını sorulduğunda kimse ne diyeceğini bilmiyor.`;
  }
  let t = AFTER[p.id].replaceAll('{ad}', ad);
  const k = s.people.indexOf(p);
  const low = [' Ama geceleri hâlâ bir kapı sesiyle irkilip uyanıyor.', ' Yine de bodrumun kokusu üstünden bir türlü çıkmadı.', ' Kimseye anlatmıyor; sorulunca konuyu değiştiriyor.'];
  const high = [' Yüzünde uzun zamandır görülmeyen bir rahatlık vardı.', ' O gün ilk kez yüksek sesle güldü.', ' Akşam herkesi sofraya çağıran o oldu.'];
  if (p.morale < 35) t += low[k % low.length];
  else if (p.morale >= 75) t += high[k % high.length];
  if (p.injury > 0) t += ' Topallaması hiç geçmedi.';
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
