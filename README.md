# Kuşatma — prototip

Kuşatma altındaki bir şehirde bir sığınağı ve küçük bir sivil grubu yönettiğin, strateji ağırlıklı bir hayatta kalma oyunu. Tasarım belgesi: [GDD.md](GDD.md).

Oyun iki biçimde açılır. Sunucu yoksa (ör. statik Vercel yayını) tek oyunculu çalışır: "Geceyi başlat" turu hemen çözer, kayıt tarayıcının `localStorage`'ında tutulur. Çok oyunculu sunucuyla açılırsa oyunun durumu sunucuda tutulur ve bütün sığınakların gecesi ortak bir saatte birlikte çözülür (aşağıya bak).

## Çalıştırma

Node.js 22 veya üstü gerekir.

```bash
npm install
npm run dev         # geliştirme sunucusu: http://localhost:3000
npm test            # kurallar motoru testleri (Vitest)
npm run typecheck   # istemci + sunucu tip denetimi
npm run sim         # denge simülasyonu (varsayılan 200 sezon)
npm run build       # production derlemesi -> dist/
npm start           # dist/ klasörünü production modunda sunar
```

Simülasyon seçenekleri: `npm run sim -- <sezon sayısı> <ilk tohum> [--json]`

## Yapı

```
src/
  rules/              Oyun kuralları. Saf TypeScript, tohumlu RNG ile tekrarlanabilir.
    types.ts          Tüm oyun tipleri (GameState, GameAction, ...)
    content.ts        İçerik: eşyalar, yapılar, tarifler, arketipler, özellikler, bölgeler, ikilemler
    helpers.ts        Durumdan türetilen hesaplar (güç, çanta, savunma, fiyatlar, simülatörler)
    engine.ts         newGame, applyAction (oyuncu emirleri) ve resolveTurn (tur çözücü)
    internal.ts       Motorun iç yardımcıları (dışa aktarılmaz)
    turn/             resolveTurn'ün aşamaları, aynı TurnContext üzerinde sırayla çalışır
    rng.ts            Tohumlu rastgele sayı üreteci
    *.test.ts         Testler
  sim/bot.ts          Testlerde ve simülasyonda kullanılan otomatik oyuncular
  components/         React arayüz bileşenleri (sığınak, depo, harita, ticaret sekmeleri)
  store.ts            Oyun durumu, kayıt ve şehir sunucusu bağlantısı
  art.ts              Görsel yolları ve harita koordinatları
public/art/           Karakalem görseller
scripts/sim.ts        Denge simülasyonu
server.ts             Express + WebSocket ağ katmanı (dev modunda Vite'ı da sunar)
server/world.ts       Çevrimiçi şehrin gerçeği: oyuncu durumları, ortak saat, emanetli takas, baskın, kalkan
server/persist.ts     Şehrin kalıcı kaydı (JSON dosyası)
```

Kurallar motoru `@kusatma/rules` takma adıyla içe aktarılır.

### Tur çözümü

`resolveTurn(state)` bir günü şu sırayla çözer (`src/rules/turn/`):

1. Elektrik (`power`)
2. Gündüz işleri ve üretim kuyruğu (`day`)
3. Yemek, ilaç, hastalıklar ve bağımlılıklar (`care`)
4. Pasif üretim (`passive`)
5. Gece keşfi, uyku/nöbet ve sığınak baskını (`night`)
6. Kış ve salgın (`winter`)
7. İhtiyaçlar, ilişkiler, ölüm ve terk (`needs`)
8. Bölge yenilenmesi, şehir olayları ve tüccar (`world`)
9. Yeni gelen ve sezon sonu (`finish`)

RNG çağrılarının sırası sonucu belirlediği için aşamaların sırası önemlidir.

Açlık, susuzluk ve bölge yenilenmesi gibi denge sayıları `content.ts` içindeki `SURVIVAL` nesnesinde toplanır.

### Testler ve denge

- `engine.test.ts`: tohum tekrarlanabilirliği, önceki durumun değişmemesi, tam sezon boyunca değişmezler (envanter eksiye düşmez, göstergeler 0-100 arasında kalır), eylem doğrulamaları.
- `golden.test.ts`: 50 sezonun parmak izi. Yeniden düzenlemede (refactor) değişmemelidir. Kuralları bilerek değiştirdiğinde `npx vitest run -u` ile güncelle ve `npm run sim` ile dengeye etkisine bak.

## Çok oyunculu şehir sunucusu

Çevrimiçide oyunun gerçeği sunucudadır; tarayıcı yalnızca emir gönderir.

- **Oturum.** İlk açılışta sunucu yeni bir oyun açar ve gizli bir oturum anahtarı verir (tarayıcıda `kusatma/session-token`). Her istek bu anahtarla gelir; oyuncu kim olduğunu kendisi söyleyemez. Sunucu anahtarın yalnızca özetini saklar.
- **Emirler.** Her eylem `src/rules/actionGuard.ts` ile biçim olarak doğrulanır, sonra sunucudaki durum üzerinde `applyAction` ile uygulanır. Tarayıcı sonucu hemen gösterir ama sunucunun cevabını esas alır. Gece müdahalesinin içeriği istemciden alınmaz; sunucu kendi ürettiği olayı kullanır.
- **Ortak saat.** Şehir tur tur ilerler. "Hazırım" diyen oyuncunun emirleri kilitlenir. Tur süresi dolunca ya da sezonu süren herkes hazırsa bütün oyuncuların gecesi aynı anda `resolveTurn` ile çözülür ve sonuç her oyuncuya ayrı gönderilir.
- **Takas emanetli.** İlan açılınca verilen eşya satıcının deposundan düşer; kabulde iki depo birlikte değişir, iptalde eşya geri döner. Kuşanılmış eşya ilana konamaz.
- **Piyasa.** Ortak tüccarın fiyatları arz ve talebe göre oynar (`MARKET`, `marketMult`): tüccardan alınan her birim o malın fiyatını herkes için %6 artırır, satılan her birim %5 düşürür, baskı her gece %30 söner. Şehrin mekânlarındaki yiyecek ve ilaç başlangıca göre azaldıkça bunlar pahalanır (stok sıfırda ×1,8). Satılan mal ortak tezgâha geçer ve başkası alabilir; tüccar yenilenince oyuncuların satıp alınmamış malı kaybolmaz. Tüccar sattığının en çok %70'ini öder, al-sat döngüsüyle kredi üretilemez. Tek oyunculu fiyatlar değişmez.
- **Anlaşmalar.** Telsiz sekmesinden başka bir sığınağa ittifak, ateşkes ya da haraç önerilir; karşı taraf kabul edince yürürlüğe girer ve şehir telsizden duyar (`PACTS`, `World.proposePact/respondPact/cancelPact/breakPact`). İttifak en çok 3 sığınaklık ve süresizdir; müttefikler aynı mekânda birbirini rakip saymaz. Ateşkes ve haraç 2–10 tur sürer. Anlaşmalı sığınaklar birbirine baskın yapamaz (gözetleme serbest; emir verildikten sonra yapılan anlaşma da o geceki baskını durdurur). Haraç her gece kendiliğinden ödenir, ödenemezse anlaşma biter. Bozan sicil kaybeder (−3) ve anlaşma o gece daha korur. Bekleyen öneriler 3 turda düşer.
- **Sezon hedefleri.** Sabah ekranında son tarihli beş hedef (`src/rules/goals.ts`): 12. güne kadar temiz su, 16. güne kadar sağlam kapı, kış gelmeden soba ve 10 yakıt, 20. güne kadar üç kişilik ekip, 26. güne kadar köprü. Son güne kadar tamamlanan hedef puan verir (tek ve çok oyunculu puan aynı hedefleri sayar), sabah raporunda yazar ve kalıcıdır. Kart her hedefin bir sonraki adımını, eksik malzemeyi ve nereden bulunacağını gösterir; hedefler aynı malzemeyi paylaşıyorsa (hurda hem sobaya hem kapıya hem köprüye) "hepsine yetmiyor, sırayı seç" diye uyarır. Son güne iki gün kala plan kontrolü de uyarır.
- **Sezon.** Şehir sezon sezon ilerler. Sezon `SEASON_TURNS`. turun gecesinde ya da oynayan herkesin oyunu bitince kapanır: sıralama (`SEASON_SCORE`: yaşayan kişi, ateşkes, gün, sicil) arşivlenir, telsiz birinciyi duyurur, şehir sıfırlanır ve herkes yeni oyuna başlar (anahtarlar korunur). `JOIN_UNTIL_TURN`. turdan sonra katılan ya da oyunu bitip yeniden başlayan beklemez, **mülteci** olarak girer: tek kişi, başlangıç erzak ve malzemesinin yarısı, yeni oyuncu kalkanı; sıralamada "Mülteci" işareti taşır. Sezonun son 10 turunda (`LATE_JOIN_UNTIL_TURN`) gelen bir sonraki sezonu bekler: oynamaz, hedef olmaz, saati bekletmez. Telsiz sekmesinde anlık sıralama ve son sezonun sonucu görünür.
- **Baskın (gece emri).** Baskın gündüz anında olmaz: oyuncu bir ya da birkaç kişisine "bu gece şu sığınağa baskın / gözetleme" emri verir (`setNightTask` `raidPlayer`), gece bütün gecelerle birlikte sunucuda çözülür ve iki taraf sonucu sabah raporunda görür. Ekip saldıranın gerçek karakterlerinden, silahlarından ve yanına aldığı molotof/patlayıcıdan kurulur; savunma savunanın o gecenin başındaki evinden (dışarıda arayanlar evde sayılmaz). Çalınan her eşya savunanın deposundan düşer (`src/rules/pvp.ts`). Kurallar `PVP_RAID`: savunanın ev avantajı (×1,3; eşit güçte saldıran ~%35–40 kazanır), bir gecede tek hedef, aynı eve `repeatWindow` tur içinde yeniden girilirse ganimet yarıya iner, kendinden iki kat küçük sığınağa saldırmak ek moral ve sicil kaybı. Emir tek gecelik: dönenler ertesi gece uyur. Gözetleme ganimetsizdir, kalkana takılmaz, kalkanı bozmaz. Yeni oyuncu kalkanı `RAID_GRACE_DAYS` tur, soyulan eve `RAID.shieldDays` tur kalkan; baskın yapan yeni oyuncu kendi kalkanını kaybeder.
- **Ortak şehir.** Mekân stokları ve kara borsa tüccarı bütün sığınaklar için tektir (`server/world.ts` `SharedCity`). Aynı gece aynı mekânı arayan sığınaklar raftaki malı arayan kişi sayısına göre paylaşır (`allotStock`) ve birbirini duyar; karşılaşma riski artar (`SHARED_CITY.rivalRisk`). Mekânlar her gece herkes için bir kez yenilenir, hız sığınak sayısıyla ölçeklenir (`SHARED_CITY.regenPerPlayer`). Tüccardan alınan mal herkesin tezgâhından düşer ve geri alınamaz. Tüccar yiyecek ve ilacı kuşatma uzadıkça daha az getirir.
- **Görünürlük.** Başka oyuncuların deposu ve kesin savunma puanı yayınlanmaz; yalnızca kaba savunma izlenimi, kalabalık, alarm kutusu ve sicil görünür.
- **Kayıt.** Şehir her değişiklikten kısa süre sonra `DATA_FILE`'a yazılır; sunucu yeniden başlayınca oyuncular ve anahtarları korunur.

Ayarlar (ortam değişkeni):

| Değişken | Varsayılan | Anlamı |
| --- | --- | --- |
| `TURN_SECONDS` | 43200 (12 saat) | Bir turun uzunluğu |
| `EARLY_WHEN_READY` | `true` | Herkes hazırsa gece süreyi beklemeden çöker |
| `DATA_FILE` | `./data/world.json` | Kalıcı kayıt dosyası |
| `PORT` | 3000 | Sunucu portu |
| `SEASON_TURNS` | 55 | Sezonun son turu; bu tur çözülünce (ya da herkesin oyunu bitince) sezon kapanır |
| `JOIN_UNTIL_TURN` | 10 | Bu tura kadar katılan normal başlar, sonra gelen mülteci olarak girer |
| `LATE_JOIN_UNTIL_TURN` | sezon − 10 | Bu turdan sonra gelen bir sonraki sezonu bekler |
| `JOIN_CODE` | boş | Kapalı deneme davet kodu; boşsa herkes katılır. Davet bağlantısı: `https://adres/?davet=KOD` |
| `MAX_PLAYERS` | 10 | Şehirdeki en çok sığınak |
| `JOINS_PER_HOUR` | 5 | Bir adresten saatte en çok yeni sığınak |
| `ADMIN_TOKEN` | boş | Yönetim uçlarını ve şehir ayarlarını açar (`Authorization: Bearer …`) |
| `RATE_PER_MIN` | 90 | Oyuncu başına dakikada en çok yazma isteği (aşan 429 alır) |
| `EVENT_LOG` | `./data/events.jsonl` | Olay kaydı (katılım, gece, baskın, takas, anlaşma, çoklu hesap engeli, şikâyet, sezon sonu); `off` kapatır |
| `SNAPSHOT_RETENTION_DAYS` | `14` | Her gece öncesi `backups/` klasörüne alınan dünya yedeklerinin saklanma günü |
| `AUTH_WEBHOOK_URL` | boş | Şifresiz 6 haneli sığınak doğrulama kodunu e-postayla gönderecek HTTP webhook adresi (boşsa kod deneme için yanıtta döner) |
| `TRUST_PROXY` | boş | Barındırma bir vekil arkasındaysa `1` (katılım sınırı ve çoklu hesap ağ koruması gerçek adresi görsün) |

Ortak şehrin dengesini ölçmek için `npx tsx scripts/sim-city.ts [şehir sayısı] [sığınak sayıları]` (ör. `80 1,3,6,10`): botlar aynı şehirde oynar, ateşkes oranı ve açlık sığınak sayısına göre yazılır. Botlar baskın ve takas yapmaz. Baskın dengesi için `npx tsx scripts/sim-pvp.ts [çift] [günler]`: bot sığınaklar belirli bir güne kadar oynar, sonra biri diğerine en güçlü kişilerini gönderir; ev avantajlı ve avantajsız kazanma oranı yazılır (`MULTS=1,1.3,1.6` ile katlar denenir).

Yerelde iki tarayıcıyla denemek için: `TURN_SECONDS=120 npm run dev`, sonra oyunu iki ayrı tarayıcı profilinde aç.

### Kapalı deneme

Vercel yalnızca statik sayfa yayınlar; çok oyunculu sunucu WebSocket destekleyen ve kalıcı diski olan ayrı bir barındırmada (ör. Railway, Fly.io, Render ya da bir VPS) çalıştırılmalı:

1. `npm ci && npm run build`, başlatma komutu `npm start`.
2. `DATA_FILE`'ı kalıcı diske yönlendir (ör. `/data/world.json`); disk yoksa her yeniden başlatmada şehir sıfırlanır.
3. `JOIN_CODE`, `ADMIN_TOKEN` ve gerekiyorsa `TRUST_PROXY=1` tanımla. Deneme için kısa tur iyi olur (ör. `TURN_SECONDS=1800`, `SEASON_TURNS=30`, `JOIN_UNTIL_TURN=5`).
4. Oyunculara `https://adres/?davet=KOD` bağlantısını gönder. Kod bir kez okunur ve tarayıcıda saklanır.

Yönetim (`ADMIN_TOKEN` ile): `GET /api/admin/players` (oyuncular, gün, hazır, çevrimiçi), `GET /api/admin/analytics` (anonim tur katılım, yokluk ve baskın denge özeti), `POST /api/admin/night` (geceyi hemen çöz), `POST /api/admin/end-season` (sezonu kapat), `POST /api/admin/kick {playerId}` (oyuncuyu çıkar), `POST /api/city/config {cityName?, turnSeconds?, seasonTurns?}` (şehir ayarları; oyuncu oturumuyla 403 döner). Kalıcı diski olan barındırmalarda kök dizindeki `Dockerfile` (`/data` birimi ve `/api/health` sağlık denetimiyle) doğrudan kullanılabilir. Örnek: `curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" https://adres/api/admin/night`.
