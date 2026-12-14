# Akıcı 2D Yan Kesit Hareket, Gizlilik ve Canlı Gece Yağması Planı

Bu geliştirme, gece yağmalarını ve sığınak içi yaşamı statik buton akışından çıkarıp **60 FPS gerçek zamanlı bir 2D yan kesit video oyununa** dönüştürür. Oyuncular karakterlerini hem klavyeyle hem fareyle pürüzsüz biçimde yürütüp merdivenlerden çıkarabilecek, gölgelerde saklanabilecek, ses dalgalarıyla rakipleri sezerek anlık pusu veya çatışmaya girebilecek ve aynı akıcı kontrolü sığınak içinde de kullanabilecektir.

---

## Kullanıcı Onayları ve Kritik Kararlar

> [!IMPORTANT]
> Aşağıdaki temel yönelimler tercihlerinize göre kesinleştirildi; plan onaylandığında doğrudan bu tasarıma göre uygulamaya geçilecektir.

- **Kontrol Şeması (Onaylandı)**: Klavye (`WASD` / Ok tuşları, `Shift` koşma, `C` çömelip gizlenme, `E` etkileşim/saklanma, `Space` anlık saldırı) ve fare (`tıkla-yürü`, `çift tıkla-koş`, nesne veya kapıya doğrudan tıklama) eşzamanlı ve çakışmasız çalışır.
- **Kamera ve Perspektif (Onaylandı)**: *This War of Mine* tarzı çok katlı **2D yan kesit bina** (zemin kat, üst kat, bodrum/depo; gerçek merdiven ve dikey geçişler, kapılar, gölge nişleri ve fener/görüş konisi).
- **Kapsam (Onaylandı)**: Gizlenme ve saklanma nişleri, koşma/adım ses halkaları, anlık gerçek zamanlı çatışma + çok oyunculu pusu/karşılaşma ve sığınak kesitinde seçili karakteri özgürce yürütüp `E` ile etkileşime girme.

---

## 1. Genel Bakış ve Temel Deneyim

- **Ne Sağlar**: Gece keşfine çıkan oyuncu artık oda kartlarına basmak yerine karanlık bir binanın gerçek mimari kesitinde yürür, merdivenlerden tırmanır, kapı deliğinden içeriyi gözetler, gölge nişlerine sinerek devriyeden veya rakip oyuncudan saklanır, dolapları karıştırıp sırt çantasını doldurur ve şafak sökmeden çıkış noktasına koşar.
- **Çok Oyunculu Gerilim**: Aynı binaya giren diğer gerçek oyuncular (veya yerel bot sığınakları) gerçek zamanlı pozisyon, koşu/çömelme duruşu ve çıkardıkları ses halkalarıyla bina kesitinde canlı olarak görünür. Duvar arkasından yaklaşan kırmızı ayak sesi halkaları gerçek bir oyuncunun koştuğunu ele verir.
- **Sığınak Akıcılığı**: Gündüz sığınak kesitinde de seçili karakter klavyeyle veya zemine tıklayarak yürütülebilir, katlar arası merdivenlerden otomatik iner/çıkar ve yaklaştığı soba, tezgâh, çelik kapı ziyaretçisi veya üzgün arkadaşıyla tek tuşla (`E`) etkileşime girer.

---

## 2. Kullanıcı Deneyimi ve Görsel Tasarım

### Temel Oynanış Akışları

1. **Gece Yağmasına Giriş (2D Yan Kesit Bina)**:
   - Keşifçi binanın sokak çıkışında (zemin kat sol kenar) doğar. Kamera karakteri yumuşak bir gecikmeyle (smooth lerp) takip eder; bina kesiti karanlık atmosferik duvar dokuları, kırık pencere sızmaları, kat döşemeleri, merdivenler, kilitli kapılar, ganimet dolapları ve koyu **gölge nişleriyle** çizilir.
   - **Hareket & Ses**: `A/D` veya tıklama ile yürünür (`~125 px/sn`, sessiz). `Shift` veya çift tıklama ile koşulur (`~235 px/sn`, belirgin sarı-kırmızı akustik ses halkaları yayar). `C` tuşuyla çömelerek ilerlenir (`~72 px/sn`, neredeyse sıfır ses). `W/S` veya üst/alt kata tıklama en yakın merdivenden otomatik geçiş yapar.
   - **Kapı Gözetleme & Kilit Açma**: Kapalı kapıya yaklaşıp `E` veya tıklama ile önce anahtar deliğinden içerisi görülür (görüş konisi duvarın ötesini geçici aydınlatır); kilitli kapılar maymuncuk/levye veya elle ilerleme çubuğuyla açılır.
   - **Saklanma & Pusu**: Karanlık nişlere (`Saklan · E`) girildiğinde karakter gölgeye bürünür, düşman/rakip görüş konisi onu fark etmez. Rakip yakından geçerken `Space` ile **Anlık Pusu Darbesi** indirilebilir.
   - **Ganimet Toplama & Çıkış**: Dolap veya yığının yanında `E` / tıklama ile arama ilerleme çubuğu dolar ve binayı tamamen kapatmayan kompakt alt **Dolap ⇄ Sırt Çantası** çekmecesi açılır (arka planda yaklaşan ses halkaları görünmeye devam eder!). Şafaktan (05:00) önce sokak çıkışına ulaşan karakter çantasındaki her şeyle sığınağa döner.

2. **Anlık Çatışma ve Çok Oyunculu Karşılaşma**:
   - **Yerel Yağmacılar (NPC)**: Bina içinde gerçek devriye rotalarında yürür, fener/görüş konisi taşır ve ses halkalarına doğru dönerler. Yakın temasta `Space` veya hedefe tıklayarak gerçek zamanlı silah/bıçak vuruşu yapılır (bekleme yayı, namlu flaşı, mikro ekran sarsıntısı, hasar sayısı).
   - **Gerçek Oyuncular (ve Rakip Bot Sığınakları)**: Aynı odaya veya yakın görüş hattına girildiğinde hem canlı hareketli siluetler görünür hem de anlık taktik çubuğu (`Saldır / Pusu`, `Silah Doğrult`, `Gölgelere Çekil`, `Ateşkes`) açılır; kazanan rakibin sırt çantasından eşyaları alır.

3. **Sığınak İçi Akıcı Yürütme**:
   - Sığınak ekranında seçili karakter `WASD` / Ok tuşlarıyla yürütülebilir ya da zeminde istenen noktaya tıklanabilir (çift tıkla hızlı yürüme).
   - Karakter yakındaki etkileşimli nesneye (ocak, atölye tezgâhı, su filtresi, yatak, kapı ziyaretçisi, üzgün arkadaş) geldiğinde üzerinde sade bir **`E · Kullan / Konuş`** ipucu belirir.

### Görsel Kimlik, Renk ve Hareket Disiplini

- **Palet (60-30-10)**: `%60` kömür-arduvaz karanlık mimari kesit (`#111110` – `#1B1917`), `%30` soğuk beton/ahşap yapı yüzeyleri ve yumuşak sis perdesi (`#262320`), `%10` yalnızca işlevsel vurgu renkleri (fener ve aktif etkileşim için kehribar `#D98E46`, ses halkası ve çatışma uyarısı için pas kırmızısı `#C94C3D`, saklanma güvenliği için mat adaçayı `#6BA37A`).
- **HUD ve Temizlik**: Üstte tek satır sade durum bandı (saat `21:40`, can, çanta `4/8`, gürültü ve kısayol ipucu). Sabit dekoratif etiket/kapsül yok; tüm sayısal göstergeler `tabular-nums`.
- **Akıcı Animasyon**: 60 FPS `requestAnimationFrame` döngüsü ve yalnızca GPU kompozitör katmanı (`transform`, `opacity`) ile titreşimsiz kamera kaydırması, yürüyüş/koşu/çömelme/tırmanma figür döngüsü, genişleyen ses halkaları ve anlık vuruş geri bildirimi.

---

## 3. Önemli Ürün Kararları ve Denge Seçimleri

- **Karar 1 — Hibrit 60 FPS İstemci Fiziği + Sunucu Otoriteli Ekonomi**:
  - *Seçilen Yaklaşım*: Hareket, çarpışma, merdiven tırmanışı, gizlenme ve görüş konisi istemcide 60 FPS akıcılıkla çalışır; oda geçişi, kilit açma, ganimet alma/bırakma, canlı konum yayını (~150 ms aralıklı) ve çatışma sonuçları sunucudaki ortak bina oturumu tarafından doğrulanır.
  - *Neden*: Gecikmesiz video oyunu hissi korunurken çok oyunculu stok ve PvP ganimet hilesi önlenir.
  - *Alternatifler*: Her karenin sunucudan dönmesini beklemek internet gecikmesinde karakteri kütükleştirirdi.

- **Karar 2 — Mevcut Karakter Figürleriyle Tam Uyumlu Sahne Katmanı**:
  - *Seçilen Yaklaşım*: Çok katlı gece binasında mimari kesit, dinamik karanlık/görüş konisi ve ses halkaları yüksek performanslı 2D katman üzerinde çizilirken karakterler mevcut gerçekçi tam boy figür sistemiyle (yürüme, koşma, çömelme, tırmanma, gizlenme, nişan/saldırı duruşlarıyla) hareket ettirilir.
  - *Neden*: Sığınak, harita ve gece yağması tek bir tutarlı sanat dilinde birleşir.

- **Karar 3 — Klavye ve Fare Çakışmasının Önlenmesi**:
  - *Seçilen Yaklaşım*: Bir yere tıklayınca otomatik rota (pathfinding + merdiven) başlar; oyuncu herhangi bir anda `WASD`/Ok tuşuna basarsa otomatik rota anında iptal olup doğrudan manuel kontrole geçer. Metin girişi odaklandığında klavye kısayolları otomatik susar.

---

## 4. Teknik Mimari ve Veri Akışı *(Teknik Referans)*

### Sistem ve Bileşen Mimarisi

```
┌────────────────────────────────────────────────────────────────────────────┐
│                         2D YAN KESİT OYUN MOTORU                           │
├──────────────────────────────┬─────────────────────────────────────────────┤
│  GECE YAĞMASI SAHNESİ        │  SIĞINAK SERBEST YÜRÜTME KATMANI            │
│  • 60 FPS rAF Fizik & Kamera │  • WASD + Tıkla-Yürü + Merdiven Rotası      │
│  • WASD/Shift/C/E/Space      │  • Yakın Nesne / Ziyaretçi / Teselli Algısı │
│  • Tıkla-Yürü & Çift Tık Koş │  • E Tuşu ile Doğrudan İstasyon Etkileşimi  │
│  • Gölge Nişi & Görüş Konisi │                                             │
│  • Anlık NPC Devriye & Vuruş │                                             │
└──────────────┬───────────────┴─────────────────────┬───────────────────────┘
               │ Hareket/Konum/Etkileşim             │ Gündüz Görevi / Teselli
               ▼                                     ▼
┌──────────────────────────────────────┐   ┌─────────────────────────────────┐
│  CANLI SENKRON & HİBRİT KÖPRÜ       │   │  OYUN DURUMU VE KURALLAR        │
│  • Konum/Duruş Yayını (150ms delta)  │   │  • Tekil Sığınak & Envanter     │
│  • WebSocket + Yerel Bot Şehir Sync  │   │  • Kapı Ziyaretçisi & Moral     │
└──────────────┬───────────────────────┘   └─────────────────────────────────┘
               │
               ▼
┌────────────────────────────────────────────────────────────────────────────┐
│               SUNUCU OTORİTELİ ORTAK BİNA OTURUMU (WORLD)                  │
│  • 5 Oda + Çok Katlı Geçiş Grafiği & Paylaşılan Bina Stoğu                 │
│  • Oyuncu Konumu (x, kat, duruş, gizli, gürültü) & Ses Halkası Yayını      │
│  • Anlık PvP / NPC Çatışma Doğrulama & Sırt Çantası Ganimet Transferi      │
└────────────────────────────────────────────────────────────────────────────┘
```

### Veri Modeli ve Durum Eşlemesi

- **Bina Mimari Haritası**: Her mekân için çok katlı koordinat şeması (kat zemin yükseklikleri, oda sınırları, merdiven/el merdiveni bağlantı noktaları, kilitli/molozlu kapılar, ganimet dolabı konumları, gölge saklanma nişleri ve sokak çıkış noktası).
- **Canlı Oyuncu Hareket Durumu**: Mevcut oturum aktörlerine eklenen sürekli koordinat (`posX`, `floor`), yön (`facingLeft`), hareket duruşu (`idle | walk | run | crouch | climb | hidden | loot | attack`), ses halkası zaman damgası ve saldırı bekleme süresi.
- **Etkileşim Akışı**:
  - İstemci 60 FPS fizik adımı → duvar/kilitli kapı çarpışması + merdiven tırmanışı + yerel NPC devriye ve görüş konisi hesabı.
  - Oyuncu yeni odaya geçerse, saklanırsa, ses çıkarırsa veya 150 ms dolarsa sunucuya hafif `syncPose` / `move` güncellemesi gider; aynı binadaki tüm oyuncular WebSocket üzerinden anında rakiplerin yürüyüşünü ve ses halkalarını görür.
  - Yakın mesafe `Space` / tıklama saldırısı anında vuruş geri bildirimi oynatır ve hasar/ganimet sunucuda işlenerek hem saldırgana hem savunana eşzamanlı yansıtılır.
  - Şafak (05:00) yaklaştığında veya çıkışa ulaşıldığında toplanan çanta, hasar, mermi ve moral etkileri sığınağa eksiksiz aktarılır.
