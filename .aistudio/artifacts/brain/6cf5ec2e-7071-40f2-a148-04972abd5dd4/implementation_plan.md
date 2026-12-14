# Kuşatma: Çok Oyunculu Stratejik Savaş, Diplomasi ve Komuta Sistemi

Kuşatma'yı tekil bir hayatta kalma simülasyonundan, aynı haritayı paylaşan sığınakların bölge hakimiyeti, ittifak operasyonları, casusluk/sabotaj ve uzmanlık doktrinleriyle rekabet ettiği **gerçek zamanlı tur saatli çok oyunculu bir strateji oyununa** dönüştürüyoruz.

---

## Kullanıcı İncelemesi ve Onaylanan Kararlar

> [!IMPORTANT]
> Sorularınıza verdiğiniz yanıtlara göre şekillenen ana tasarım kararları aşağıda özetlenmiştir. Planı onayladığınızda tüm mekanikler hem çok oyunculu sunucuda hem de yerel akıllı botlu şehir kipinde eksiksiz olarak uygulanacaktır.

- **Onaylanan Karar 1 — Şehir Haritası ve Komuta Merkezli Strateji Ekranı**: Çok oyunculu unsurları alt sekmelere gizlemek yerine, ana ekranı **Stratejik Harita + Komuta Masası** birleşimi bir harekât odasına (War Room) dönüştürüyoruz. Harita üzerinde diğer oyuncu sığınakları, mahalle hakimiyet bayrakları, gece hareket hatları (yağma, baskın, destek, sabotaj) ve sağ/alt komuta panelinde anlık emir, istihbarat, diplomasi ve sıralama tek bakışta yönetilecek.
- **Onaylanan Karar 2 — 4 Temel Stratejik Rekabet Mekaniği**:
  1. **Bölge ve Stratejik Nokta Hakimiyeti**: Şehirdeki 6 mahallede (Eski Mahalle, Çıkmaz Sokak, Merkez Bulvarı, Sanayi, Köprübaşı, Liman) gece operasyonları ve karakol/devriye görevleriyle **Sığınak Hakimiyet Puanı** kazanma; mahalleyi elinde tutan sığınağa (ve müttefiklerine) her gece düzenli stratejik kaynak temettüsü (yakıt, hurda, konserve, ilaç, mermi) ve o mahallede düşük risk bonusu.
  2. **İttifak Ortak Savunma ve Ortak Baskın**: Müttefik bir sığınağa gece **Destek Birliği (Muhafız)** göndererek savunmasına omuz verme ve birden fazla müttefik sığınağın aynı hedefe verdiği baskın emirlerini gece çözümünde **Birleşik İttifak Ordusu** olarak tek cephede birleştirme.
  3. **Casusluk, Sabotaj ve İstihbarat Raporları**: Rakip sığınaklara gece **Gözetleme (İstihbarat)** veya **Sabotaj** (akü/şebeke kesintisi, tuzak devre dışı bırakma, depo sızması) görevleri gönderme; elde edilen detaylı istihbarat dosyalarını (savunma kırılımı, nöbetçi sayısı, elektrik durumu, en zengin stok kalemleri) harita ve hedef kartında saklama.
  4. **Sığınak Doktrinleri ve Uzmanlık Ağacı**: Her sığınağın seçip kademeli olarak geliştirebileceği **4 Stratejik Doktrin** (*Askeri Vurucu Güç*, *Ticaret ve Lojistik*, *Mühendislik ve Tahkimat*, *Gölge ve İstihbarat*).
- **Onaylanan Karar 3 — Lobi Kurulumu + Eşzamanlı Canlı Tur Saati**: Maç başında ve üst strateji barında **Stratejik Lobi ve Oda Kurulumu** (şehir adı, davet kodu, tur süresi: 2 dk / 4 dk / 8 dk / özel, rakip bot sayısı ve agresiflik dengesi, sezon hedef puanı/tur sayısı) ile canlı tur geri sayımı ve "Hazırım" kilitleme sistemi birlikte çalışacak.

---

## 1. Genel Bakış ve Temel Konsept

- **Ne Yapar?**: Oyuncular kendi sığınaklarının iç yaşamını (elektrik şebekesi, mutfak, atölye, revir) yönetirken aynı anda kuşatma altındaki şehrin stratejik haritasında diğer oyuncu ve bot sığınaklarla mahalle hakimiyeti, ortak ticaret piyasası, ittifak diplomasisi, casusluk/sabotaj ve koordineli gece baskınları üzerinden mücadele eder.
- **Hedef Deneyim**: Bir tarafta sığınak içi atmosferik hayatta kalma derinliği korunurken, diğer tarafta *Travian / Frostpunk / masaüstü strateji* tadında kimin hangi mahalleyi tuttuğu, hangi ittifakın kime ortak harekât hazırladığı ve hangi sığınağın sabotajla zayıflatıldığı canlı bir strateji masasında okunur.
- **Temel Değer**: Sığınak içindeki her üretim (üretilen bir patlayıcı, şarj edilen akü, seçilen doktrin, eğitilen nöbetçi) doğrudan şehir haritasındaki güç dengesini ve sezon sıralamasını değiştirir.

---

## 2. Kullanıcı Deneyimi ve Görsel Tasarım

### A. Ana Akışlar (Stratejik Komuta ve Harekât Odası)
1. **Stratejik Lobi ve Şehir Kurulumu**:
   - Oyuncu çağrı adını ve sığınak sancağını/doktrinini seçer; ister açık çevrimiçi şehre / davet kodlu odaya katılır, ister tur süresi (Hızlı 2 dk, Normal 4 dk, Taktik 8 dk), bot sığınak sayısı (3–7 rakip topluluk) ve sezon uzunluğu (30 / 50 / 70 tur) ayarlarıyla yeni bir stratejik şehir başlatır.
2. **Birleşik "Komuta ve Strateji Haritası" Ana Ekranı**:
   - **Sol / Merkez Alan (Taktik Şehir Haritası)**: Şehir haritası üzerinde 6 mahallenin hakimiyet sınırları ve sığınak sancakları, tüm oyuncu/bot sığınaklarının konumları (savunma kademesi, kalkan durumu, ittifak bağı, son istihbarat özeti) ve oyuncunun o gece için planladığı harekât okları (Yağma, Hakimiyet Devriyesi, Ortak Baskın, İttifak Muhafız Desteği, Sabotaj/Casusluk) canlı görünür.
   - **Sağ / Alt Alan (Harekât ve Emir Masası)**:
     - **Ekip & Gece Harekât Emirleri**: Karakterlere gündüz işleri ve gece stratejik görevleri (Yağma, Nöbet, Baskın, Casusluk, Sabotaj, Müttefik Savunma Desteği, Bölge Hakimiyet Devriyesi) tek dokunuşla atanır.
     - **Sığınak Doktrini & Uzmanlık**: Seçili doktrin ve aktif kademe bonusları görüntülenir / geliştirilir.
     - **Diplomasi, Telsiz (104.8 MHz) ve İstihbarat Dosyaları**: Haritadan bir rakip sığınağa tıklandığında doğrudan o sığınağın **İstihbarat Raporu**, **Baskın / Sabotaj / Destek Emri** ve **İttifak / Ateşkes / Haraç Teklifi** çekmecesi açılır.
3. **Eşzamanlı Gece Çözümü ve Stratejik Sabah Bülteni**:
   - Tur süresi dolduğunda veya tüm oyuncular **"Emirleri Kilitle / Hazırım"** dediğinde gece sunucuda (veya yerel şehir motorunda) aynı anda çözülür: önce sabotaj ve casusluklar, ardından birleşik ittifak baskınları ve müttefik savunma destekleri, sonra mahalle hakimiyet çatışmaları ve kaynak paylaşımları hesaplanır.

### B. Görsel Kimlik ve Tema
- **Estetik Yönelim**: Kuşatma karargâhı / askeri-sivil harekât masası (*Tactical Cartography & Command Ledger*). Kömür/karakalem portreler ve kehribar (amber) sığınak ışığıyla tam uyumlu, koyu arduvaz ve barut grisi yüzeyler üzerinde keskin taktiksel renk kodları.
- **Renk Paleti (60-30-10 Kuralı)**:
  - **%60 Hakim Zemin**: Koyu karargâh arduvazı (`#11151c` ve `#171c26`) ile harita parşömen/asfalt dokusu.
  - **%30 Yapısal Yüzeyler**: İnce sınır çizgili (`1px solid rgba(255,255,255,0.08)`) komuta kartları, tablo satırları ve istihbarat dosyaları (`#1e2532`).
  - **%10 Stratejik Vurgu Bütçesi**:
    - Komuta & Kehribar Vurgu: `#f59e0b` (aktif emir, elektrik, doktrin).
    - İttifak & Müttefik Destek: `#10b981` (zümrüt yeşili hatlar ve sancaklar).
    - Baskın & Sabotaj Tehdidi: `#ef4444` (kızıl harekât okları ve çatışma uyarıları).
    - İstihbarat & Casusluk: `#38bdf8` (buz mavisi gözcü raporları ve kalkanlar).
- **Tipografi ve Tablo Disiplini**:
  - Tüm savunma/saldırı puanları, tur geri sayımı, hakimiyet yüzdeleri ve kaynak temettüleri `tabular-nums` (hizalı rakamlar) ile okunaklı, tek satırlı ve taşmasız sunulur.

---

## 3. Temel Ürün Kararları ve Stratejik Mekanik Tasarımı

### 1. Bölge (Mahalle) Hakimiyeti ve Kaynak Temettüsü
- **Seçilen Yaklaşım**: Şehirdeki 6 mahallede (*Eski Mahalle, Çıkmaz Sokak, Merkez Bulvarı, Sanayi, Köprübaşı, Liman*) sığınaklar gece **Hakimiyet Devriyesi (`patrol`)** veya **Yağma (`search`)** göndererek mahalle üzerinde nüfuz (Influence) biriktirir. En yüksek nüfuza ulaşan (en az 2 puan farkla) sığınak veya ittifak o mahallenin **Hakimi** olur.
- **Stratejik Etki**:
  - Hakim olunan her mahalle, sahibine her gece başında özel **Bölge Temettüsü** sağlar (ör. *Eski Mahalle*: +2 Konserve/Su, *Sanayi*: +2 Hurda/Mekanik Parça, *Merkez Bulvarı*: +1 İlaç/Bandaj, *Köprübaşı*: +1 Mermi/Yakıt, *Liman*: +2 Yakıt/Konserve).
  - Ayrıca o mahallede hakim sığınağın (ve müttefiklerinin) yağma karşılaşma riski **-%25** düşer, rakip sığınakların riski **+%15** artar.

### 2. İttifak Ortak Savunma (Destek Birliği) ve Koordineli Ortak Baskın
- **Seçilen Yaklaşım**:
  - **Müttefik Savunma Desteği (`allySupport`)**: İttifak üyesi bir sığınağa gece için 1 veya daha fazla karakteri **Muhafız Desteği** olarak gönderebilirsiniz. Bu karakterler o gece müttefikin sığınağında uyanık nöbetçi olarak savunma gücüne (`defenseScore` ve çatışma kadrosuna) doğrudan eklenir.
  - **Koordineli İttifak Baskını (`jointRaid`)**: Aynı ittifaktaki birden fazla sığınak aynı gece aynı rakip sığınağa baskın emri verdiğinde, saldırı ayrı ayrı zayıf baskınlar yerine **Birleşik İttifak Harekâtı** olarak tek bir güçlü saldırı mangasında birleşir; ele geçirilen ganimet katılan müttefiklerin gönderdiği savaşçı gücüne göre adil paylaştırılır.

### 3. Casusluk, Sabotaj ve Kalıcı İstihbarat Raporları
- **Seçilen Yaklaşım**: Bir rakip sığınağa gece gönderilen ekibin görev kipi 3 seçenekli olur:
  1. **Silahlı Baskın (`raid`)**: Kapıyı kırıp depoyu yağmalama.
  2. **Derin Casusluk (`scout`)**: Çatışmaya girmeden sığınağın **İstihbarat Dosyasını** çıkarır (evdeki kişi ve nöbetçi sayısı, ateşli silah/mermi durumu, çelik kapı/tuzak/kamera seviyesi, akü durumu ve depodaki en değerli 4 eşyanın tam adedi). Bu rapor `intelReports` altında tur damgasıyla saklanır ve haritada hedefe tıklandığında görünür.
  3. **Sabotaj (`sabotage`)**: Gizlice sızarak hedefin savunma altyapısını felç eder:
     - *Şebeke Sabotajı*: Hedefin aküsünden `12 Ah` boşaltır ve o gece alarm/projektör/kamerasını devre dışı bırakır.
     - *Tahkimat Sabotajı*: Hedefin kurulmuş 1 ayı tuzağını/dikenli telini etkisiz hale getirir veya barikatını zayıflatır (ardından gelen müttefik baskını için kapıyı açar).

### 4. Sığınak Doktrinleri ve Uzmanlık Ağacı
- **Seçilen Yaklaşım**: Her sığınak Komuta ekranından kendi stratejik kimliğini belirleyen **4 Doktrinden** birini seçer ve kazandığı stratejik deneyim (`xp`) ile 3 kademeye kadar yükseltir:
  - **Askeri Vurucu Güç (`military`)**: Baskın ve nöbet saldırı gücü +%15, ortak baskınlarda ganimet kapasitesi +1 slot, mermi tüketimi / silah aşınması daha düşük.
  - **Ticaret ve Lojistik (`trade`)**: Ortak tüccarda %20 fiyat avantajı, yağma çantası kapasitesi +2 slot, mahalle hakimiyet temettüsü +%30.
  - **Mühendislik ve Tahkimat (`engineering`)**: Savunma puanı (barikat, çelik kapı, tuzak/alarm) +%20, elektrik üretimi +%25, atölye üretim hızı +%20.
  - **Gölge ve İstihbarat (`shadow`)**: Casusluk ve sabotaj başarı şansı +%35, gece devriyelerine yakalanmama (düşük fark edilme), rakip casuslara karşı karşı-istihbarat koruması.

---

## 4. Teknik Mimari ve Veri Stratejisi

### Sistem ve Bileşen Mimarisi

```
┌───────────────────────────────────────────────────────────────────────────────────┐
│                        ÜST STRATEJİ VE TUR SAATİ ŞERİDİ                           │
│  [Sığınak & Doktrin] · [Sezon & Sıralama] · [Canlı Tur Saati / Hazırım] · [Lobi]  │
└─────────────────────────────────────────┬─────────────────────────────────────────┘
                                          │
          ┌───────────────────────────────┼───────────────────────────────┐
          ▼                               ▼                               ▼
┌───────────────────────────┐   ┌───────────────────────────┐   ┌───────────────────────────┐
│  STRATEJİK HARİTA & KOMUTA│   │   SIĞINAK İÇİ YÖNETİM     │   │  ATÖLYE, PAZAR & DİPLOMASİ│
│  (Birleşik Harekât Odası) │   │ (Sahne, Şebeke, Mutfak)   │   │ (Üretim, Takas, İttifak)  │
├───────────────────────────┤   ├───────────────────────────┤   ├───────────────────────────┤
│ • Canlı Şehir Haritası    │   │ • 3B/2B Karakalem Sığınak │   │ • Ortak Tüccar & Borsa    │
│ • Rakip Sığınak Sancakları│   │ • Elektrik Şalter Paneli  │   │ • Emanetli Oyuncu Takası  │
│ • Mahalle Hakimiyet Barı  │   │ • Ocak, Su ve Tayın       │   │ • İttifak / Ateşkes /Haraç│
│ • Harekât Emir Masası     │   │ • Revir ve Karantina      │   │ • 104.8 MHz Canlı Telsiz  │
│ • İstihbarat & Sabotaj    │   │                           │   │ • Sezon Puan Sıralaması   │
│ • Doktrin Seçimi & Ağacı  │   │                           │   │                           │
└─────────────┬─────────────┘   └─────────────┬─────────────┘   └─────────────┬─────────────┘
              │                               │                               │
              └───────────────────────────────┼───────────────────────────────┘
                                              ▼
┌───────────────────────────────────────────────────────────────────────────────────┐
│              SUNUCU & YEREL ŞEHİR MOTORU (Yetkili Ortak Dünya Durumu)             │
│  • Eşzamanlı Gece Çözümü: Sabotaj/Casusluk ➔ Ortak Baskın & Müttefik Savunma      │
│    ➔ Mahalle Hakimiyet Hesabı & Kaynak Temettüsü ➔ Ortak Stok & Tüccar Yenileme   │
│  • Akıllı Rakip Botlar: Doktrin seçer, mahalle tutar, ittifak ve baskın yapar     │
└───────────────────────────────────────────────────────────────────────────────────┘
```

### Veri Modeli ve Durum Genişletmeleri
- **Sığınak Doktrini (`ShelterDoctrineId`)**: `'military' | 'trade' | 'engineering' | 'shadow'` ve seviyesi (`doctrineLevel: 1 | 2 | 3`); `GameState` üzerinde tutulur ve `setDoctrine` emriyle seçilir/yükseltilir.
- **Genişletilmiş Gece Harekât Emirleri (`NightTask`)**:
  - `raidPlayer`: `mode: 'raid' | 'scout' | 'sabotage' | 'support'`, `sabotageTarget?: 'power' | 'traps' | 'barricade'`. (`mode: 'support'` seçildiğinde müttefik sığınağa gece savunma muhafızı olarak gider).
  - `scavenge`: mevcut `'search' | 'scout' | 'support'` görevlerine ek olarak mahalle hakimiyetini artıran `'patrol'` (Hakimiyet Devriyesi).
- **Ortak Şehir Bölge Hakimiyeti (`DistrictControlState`)**: Her `DistrictId` için sığınakların nüfuz puanları (`influence: Record<string, number>`), hakim sığınak (`ownerId`, `ownerName`, `allianceId`) ve günlük temettü paketi.
- **Kalıcı İstihbarat Raporları (`RivalIntelReport`)**: Gözetleme veya başarılı baskın sonrası hedef sığınak hakkında elde edilen tur damgalı savunma, nöbetçi, elektrik ve stok raporu.
- **Lobi ve Maç Kurulum Ayarları (`LobbyConfig`)**: Şehir adı, tur süresi (saniye), bot sayısı (0–7), sezon tur uzunluğu (30/50/70) ve davet kodu; hem yerel şehirde hem sunucu odasında anında yapılandırılabilir.

### Etkileşimli Bileşen ve Durum Eşleşmesi
1. **Stratejik Komuta & Harita Görünümü**:
   - Harita üzerindeki rakip sığınak pimine veya mahalle sancağına tıklandığında sağdaki **Taktik Hedef Çekmecesi** açılır; buradan tek tıkla karakterlere *Baskın*, *Casusluk*, *Sabotaj* veya (müttefikse) *Savunma Desteği* emri verilir.
2. **Doktrin Seçim ve Geliştirme Barı**:
   - Komuta ekranının üst kısmında sığınağın aktif doktrini yer alır; oyuncu başlangıçta ücretsiz seçer ve biriken `XP` ile kademe 2 ve 3'ü açarak saldırı, savunma, ticaret veya casusluk çarpanlarını büyütür.
3. **Lobi & Oda Kurulum Modalı**:
   - Üst bardaki **"Şehir Lobisi / Kurulum"** düğmesinden açılır; aktif oyuncuları, hazır durumlarını, davet kodunu, tur hızını ve bot sığınak ayarlarını canlı gösterir ve yeni stratejik sezon başlatmaya izin verir.
