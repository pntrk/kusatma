# Kuşatma v2 (yeniden tasarım)

Görseller korunarak sil baştan kurulan oyun. Tasarım belgesi: projedeki "Kuşatma: sil baştan yeniden tasarım önerisi".

**Aşama 1 (bu klasör):** ekransız kurallar çekirdeği ve denge botu.

- `rules/types.ts` oyun durumu ve 10 eylem
- `rules/content.ts` karakterler, mekânlar, yapılar, ev kuralları, takvim ve denge sayıları
- `rules/events.ts` olay destesi, geri dönen anılar, takvimin büyük olayları
- `rules/odds.ts` görünür risk: gece seferi ve eve baskın olasılıkları (arayüz aynen gösterir)
- `rules/engine.ts` yeni oyun, eylemler, günün çözümü (saf ve belirlenimci)
- `sim/bot.ts`, `sim/run.ts` sezgisel oyuncu ve denge raporu

Bir gün: sabah olay/kural → gündüz herkese tek iş → akşam gece ekibi, hedef, giriş biçimi ve nöbet → gece çözülür.

Komutlar: `npm run sim:v2 -- 300 normal`, `npx vitest run v2`.

Denge hedefi: normal zorlukta sezonların %40–55'i ateşkese ulaşır, hiçbir ölüm nedeni %35'i geçmez.

## Mantık denetimi (aşama 1 sonrası)

Düzeltilen hatalar:

- **Bahçe** metindeki "her gün +1 yiyecek"i vermiyordu (yalnız ev işi yapan verim alıyordu); artık kendiliğinden verir, ev işi bonusu tek kişiyle sınırlı, kışın toprak donar. Denge için bedeli 4 parça / 5 iş.
- **Eve baskın**: arayüzün gösterdiği olasılık ile motorun attığı zar farklıydı (aç komşu için gizli ikinci bir %12 zar vardı). Artık tek zar, akşam görülen olasılıkla atılır; komşudan gelme payı `neighborShare` ile gösterilir.
- **Ağır yara** dinlenerek hiç iyileşmiyordu (iyileşme dalı ulaşılamaz yerdeydi); artık dinlenen ağır yaralı her gün %15 olasılıkla hafife döner.
- **Takas istismarı**: yukarı yuvarlama ve sınırsız takasla 1 parça → 1 yiyecek → 2 parça döngüsü kurulabiliyordu. Artık aşağı yuvarlanır ve her sığınakla günde bir takas yapılır.
- **Hediye istismarı**: 1 şişe su bile tutumu +1 yapıyordu; artık her 6 değer birimi +1.
- **Silahlı sefer**: ekibin yanındaki silahlar evi de savunuyordu; artık evden düşer, ölen taşıyıcının silahı kaybolur.
- Baskında gece dışarıda olan ekip üyesi yaralanabiliyordu; düzeltildi.
- Son taarruzun kapı desteği son geceyi (30.) kapsamıyordu; artık ateşkese kadar sürer.
- Sezon silinince gün sayacı bir gün ileri kayıyordu; düzeltildi.
- Günlükte Türkçe ek hataları ("Market'da", "Eczane'dan") vardı; mekânlara çekimli adlar (`at`, `from`) eklendi.

Hikâye: 5 geri dönen anı (çete yeniden gelir, sardığınız genç, hemşire, komşunun karşılığı, firari askerin paketi), 7 yeni deste olayı (keskin nişancı, kurye mektubu, firari asker, doğum günü, donan tesisat, devrilmiş kamyon, duvardaki resim), kişileri adıyla tanıtan açılış ve sonu özetleyen ateşkes metni.

Denge (300 sezon): kolay %87, normal %59, zor %35. Normalde en sık ölüm nedeni soğuk %37.
