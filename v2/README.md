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

## Strateji katmanları (This War of Mine ilhamı)

- **Gece bir kaynaktır:** her kişi gece ya dışarı çıkar, ya nöbet tutar, ya uyur. Dışarı çıkan da nöbet tutan da ertesi gün yorgundur (iş yarım). Savunma bedava değildir.
- **Vicdan:** savunmasızlardan (huzurevi, komşu sığınak) ya da yaralılardan (hastane) alınan her şey vicdanı olanların moralini götürür; dışarı çıkan daha ağır taşır. Terk edilmiş yerler ve silahlılardan almak bedelsizdir. Bedel akşam planında önceden gösterilir (`odds.guiltOf`).
- **Ruh hâli:** moral eşikleri adlı hallere dönüşür: Üzgün (iş %10 düşük), Çökkün (iş %30 düşük, bazı günler hiç çalışmaz), Kırılmış (çalışmaz, gidebilir).
- **Teselli:** gündüz işi; en umutsuz kişiyle konuşmak onun moralini yükseltir ve bağı güçlendirir. Emek ile moral arasında seçim.
- **Hikâye oyunun içinde:** karakterlerin neden sığınakta olduğu tanışmada anlatılır; kararların sonucu gece sinematiğinde ve sabah raporunda karakterlerin kendi tepkileriyle görülür.
