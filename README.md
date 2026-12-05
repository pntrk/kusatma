# Kuşatma — prototip

Kuşatma altındaki bir şehirde bir sığınağı ve küçük bir sivil grubu yönettiğin, strateji ağırlıklı bir hayatta kalma oyunu. Tasarım belgesi: [GDD.md](GDD.md).

Şu anki sürüm tek oyunculu bir çekirdek döngü sunar. "Günü bitir" düğmesi turu çözer, kayıt tarayıcının `localStorage`'ında tutulur. Yanında deneysel bir çok oyunculu şehir sunucusu vardır (aşağıya bak).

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
server.ts             Express + WebSocket şehir sunucusu (dev modunda Vite'ı da sunar)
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

## Çok oyunculu şehir sunucusu (deneysel)

`server.ts` ortak şehir durumunu (sığınaklar, telsiz, takas ilanları, oyuncular arası baskın) bellekte tutar ve WebSocket ile yayınlar. Şu an yalnızca bir gösterimdir:

- Durum sunucu yeniden başlayınca silinir, diğer sığınaklar elle yazılmış örneklerdir.
- Kimlik doğrulama yoktur ve sunucu istemcinin gönderdiği değerlere (baskın gücü, gün) güvenir.
- Takas kabul edildiğinde satıcının deposu güncellenmez.

Gerçek çok oyunculu yapı için tur çözümünün sunucuya taşınması planlanıyor (GDD bölüm 12).
