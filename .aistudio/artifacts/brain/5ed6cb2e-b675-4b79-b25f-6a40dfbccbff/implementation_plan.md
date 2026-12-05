# KUŞATMA — Stratejik Komuta Arayüzü, Karakter Güç / Çanta Slotu Sistemi ve Mühendislik Planı

Bu plan; karakter portreleriyle isim, cinsiyet ve biyografilerin tam uyumlu hale getirilmesini, **her karakterin kendine özgü bir Güç derecesi ve Çanta Envanter Slotu (Ganimet Toplama Kapasitesi) ile donatılmasını**, üst stratejik komuta çubuğunu, keşif/baskın olasılık simülatörünü, parça birleştirerek ev aletleri ve ekipman tasarlama mekaniğini ve karakalem strateji görsel bütünlüğünü kapsar.

## Kullanıcı Onayı ve Kritik Kararlar

> [!IMPORTANT]
> Geri bildiriminiz doğrultusunda **Karakter Gücü ve Çanta Envanter Slotu (Ganimet Toplama Kapasitesi)** sistemi plana entegre edilmiştir:

- **Onaylanan Karar 1 — Sabit Karakter Kimlikleri, Güç Derecesi ve Çanta Envanter Slotu**: Her arketip portresinin cinsiyetine ve yaşına uyan sabit isim/hikâye atanacak; ayrıca her karakterin **Temel Güç Puanı**, **Çanta Envanter Slotu Sayısı (8–14 slot)** ve **Ganimet Arama Hızı** açıkça tanımlanıp arayüzde görsel çanta slot ızgarasıyla gösterilecek.
- **Onaylanan Karar 2 — Stratejik Komuta Çubuğu ve Taktik Simülatör**: Üst barda günlük kaynak tüketim hızı (kaç gün yeteceği), hava/kış tahmini ve gece tehdit indeksi yer alacak; keşif ve gece nöbeti ekranlarında canlı başarı, sızma, çanta doluluk ve savunma olasılığı simülasyonu gösterilecek.
- **Onaylanan Karar 3 — Parça Birleştirme, Ev Aletleri ve Çanta/Ekipman Tasarımı**: Oyuncular ham maddeleri ve mekanik/elektronik parçaları birleştirerek yeni ev aletleri (Damıtma Kazanı, El Kranklı Dinamo, Yalıtımlı Erzak Dolabı, Hava Filtresi, Çevre Projektörü) ve çanta slotunu büyüten **Taktik Sırt Çantası** dahil modifiye saha ekipmanları tasarlayabilecek.
- **Onaylanan Karar 4 — Karakalem Görsel Bütünlük ve Dinamik Sahne Katmanları**: Uyumsuz portre (`Öğrenci`) ve eksik eşya/ev aleti görselleri aynı karakalem-sepya strateji çizim diliyle yenilenecek; sığınak ve şehir haritasında dinamik ışık, elektrik kesintisi, hasar ve kış/fırtına katmanları yer alacak.

---

## 1. Karakter Kimlik, Güç ve Çanta Envanter Slotu Sistemi

### A. Arketip Portreleriyle Uyumlu Sabit Karakter Profilleri ve Kapasite Tablosu
Rastgele isim havuzunun kadın portrelere erkek ismi (`Tuna`, `Mert` vb.) ataması hatası kaldırılarak her arketipe sabit kimlik, **Temel Güç Puanı (10 üzerinden)** ve **Çanta Envanter Slotu (Ganimet Toplama Kapasitesi)** tanımlanır:

| Arketip | Sabit İsim | Cinsiyet & Yaş | Temel Güç | Çanta Envanter Slotu | Ganimet & Uzmanlık Bonusu |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Eski Asker** (`veteran`) | **Tuna Bozkurt** | Erkek · 44 | **9.0 / 10** | **11 Slot** | Çatışma ve gece nöbetinde `+2.5` güç, silah/mühimmat aramada `+%25` verim |
| **Tamirci** (`mechanic`) | **Mert Ustaoğlu** | Erkek · 41 | **7.5 / 10** | **11 Slot** | Atölyede `+1` iş gücü, hurda ve mekanik parça toplarken `+1` ekstra slot verimi |
| **Sporcu** (`athlete`) | **Burak Kaya** | Erkek · 26 | **7.0 / 10** | **14 Slot** | En geniş çanta kapasitesi (`14 slot`), pusulardan hızlı kaçış (`+%20` sızma) |
| **Esnaf** (`merchant`) | **Kerem Çelik** | Erkek · 46 | **5.5 / 10** | **10 Slot** | Değerli takas eşyalarını (kahve, sigara, elektronik) bulma şansı `+%20`, ticaret bonusu |
| **Gazeteci** (`journalist`) | **Zeynep Aksoy** | Kadın · 31 | **5.0 / 10** | **10 Slot** | İstihbarat toplama, haritadaki bölge stoklarını ve şehir olaylarını erken tespit |
| **Aşçı** (`cook`) | **Sevgi Demir** | Kadın · 52 | **5.0 / 10** | **9 Slot** | Gıda/konserve aramada `+%20` verim, mutfakta yüksek besleyicilik ve moral |
| **Doktor / Hemşire** (`doctor`) | **Dr. Elif Karaca** | Kadın · 34 | **4.5 / 10** | **9 Slot** | Hastane/eczane aramalarında ekstra ilaç ve antibiyotik bulma, revirde hızlı tedavi |
| **Öğrenci** (`student`) | **İrem Sönmez** | Kadın · 21 | **4.5 / 10** | **9 Slot** | Gece sessiz sızma (`+%18`), kimyasal/tohum aramada uzman, `+%25` hızlı XP |
| **Mühendis / IT** (`engineer`) | **Defne Yalçın** | Kadın · 29 | **4.0 / 10** | **8 Slot** | Elektronik, pil ve jeneratör parçası aramada `+%35` verim, enerji şebekesi uzmanı |
| **Emekli** (`retiree`) | **Hasan Erdem** | Erkek · 66 | **3.5 / 10** | **8 Slot** | Sığınak içi moral ve bahçe/soba yönetiminde uzman; ağır keşiflerde çabuk yorulur |

### B. Dinamik Güç ve Çanta Envanter Slotu Mekaniği
- **Görsel Çanta Slotu Izgarası (Backpack Slot Grid)**:
  - Her karakter kartında ve keşif planlama ekranında karakterin çanta kapasitesi görsel slot kutucukları (`11 / 11 Çanta Slotu`) olarak gösterilir.
  - Her ganimet kalemi veya kuşanılan yardımcı ekipman çanta slotlarını doldurur; oyuncu keşfe göndermeden önce karakterin **maksimum kaç birim ganimet dönebileceğini** ve hangi eşya kategorilerinde bonus alacağını görür.
- **Çanta Slotu ve Güç Modifikatörleri**:
  - **Özellik ve Ekipman Etkisi**: `Güçlü Sırt (strongBack)` özelliği `+2 Çanta Slotu` ve `+1.0 Güç` ekler; atölyede üretilen **Takviyeli Sırt Çantası** kuşanıldığında `+3 Çanta Slotu` sağlar; silah (`Bıçak`, `Tabanca`, `Taarruz Tüfeği`) ve `Çelik Yelek` karakterin efektif gücünü doğrudan artırır.
  - **Yorgunluk, Açlık ve Yaralanma Cezası**: Ağır açlık veya ağır yorgunluk durumunda karakterin efektif gücü `-%25` düşer ve taşıyabileceği aktif çanta slotu `-2 slot` azalır (arayüzde kilitli/uyarı renkli slot olarak gösterilir).

---

## 2. Kullanıcı Deneyimi, Stratejik Arayüz ve Görsel Tasarım

### A. Stratejik Komuta Çubuğu (Strategic Command HUD)
- **Kaynak Tükenme ve Denge Göstergeleri**: Yalnızca mevcut stok sayısı değil, günlük net değişim ve kaç günlük stok kaldığı gösterilir (`Gıda: 8 (-2/gün · 4 gün)`, `Su: 6 (-2/gün)`, `Enerji: 24 kWh (+8/gün)`, `Odun: 5 (Kışın -2/gece)`).
- **Hava Durumu ve Kış Uyarı Sistemi**: Mevcut sıcaklık (`8°C · Bulutlu` veya `-6°C · Tipi`), kışa kalan gün sayısı ve soba/yakacak yeterliliği tek bakışta okunur.
- **Gece Tehdit ve Savunma Dengesi**: Sığınak Savunma Gücü ile Gece Baskın Tehdidi yan yana karşılaştırılır (`Savunma: 8.5 vs Tehdit: 5.0 · Baskın Riski: %22`).

### B. Gece Baskını ve Keşif Taktik Simülatörü
- **Keşif Operasyonu ve Çanta Kapasitesi Simülasyonu**: Şehir haritasında bir bölge ve keşifçi seçildiğinde canlı olarak:
  - **Karakter Gücü vs Bölge Tehlikesi** (`Güç: 8.5 vs Tehlike: 6.0`),
  - **Çanta Envanter Slotu Kapasitesi** (`12 Slot · Tahmini Doluluk: %100 · +2 Alet Bonusu`),
  - **Sızma ve Başarı Olasılığı (`%`)** ile **Çatışma / Yaralanma Riski (`%`)** hesaplanıp görselleştirilir.
- **Gece Savunma Simülasyonu**: Sığınakta nöbete bırakılan karakterlerin toplam muharebe gücü, barikat seviyesi, tuzak/alarm ve çevre projektörü aktifliğine göre gece baskınını püskürtme yüzdesi ve olası stok kaybı tahmini sunulur.

### C. Görsel Kimlik ve Dinamik 2D Sahne Katmanları
- **Estetik Yönelim**: *This War of Mine* ve klasik kuşatma strateji oyunlarından ilham alan **Karakalem, Mürekkep ve Sepya Taktik Defteri** estetiği.
- **Renk Paleti (60-30-10 Kuralı)**:
  - `%60` Kömür ve Kül Grisi Arka Plan (`#11100e`, `#1a1815`),
  - `%30` Parşömen/Sepya Metin ve Çizim Yüzeyleri (`#e7dfd3`, `#9c9284`, ince `1px` çerçeveler),
  - `%10` Taktik Vurgu Renkleri: Kehribar Uyarı (`#d89a3c`), Kan Kırmızısı Tehdit (`#c4493a`), Zeytin Yeşili Güvenli/Üretim (`#5a8a4a`), Buz Mavisi Kış/Elektrik (`#6ca6cd`).
- **Dinamik Hasar, Işık ve Mevsim Geçişleri**:
  - Sığınak kesitinde elektrik şebekesi aktifken sıcak lamba aydınlatması, enerji bittiğinde karanlık/acil durum gölgelendirmesi, soba yanarken kor kızıllığı ve kış günlerinde çatı/pencere buzlanması.
  - Şehir haritasında aktif şehir olaylarının (Yardım Konvoyu, Salgın Karantinası, Keskin Nişancı Koridoru) harita üzerinde taktik halkalar ve durum rozetleriyle gösterimi.

---

## 3. Stratejik Mühendislik, Parça Birleştirme ve Ev Aletleri Tasarımı

Oyuncuyu her tur **"Elimdeki sınırlı parçayla sığınağa ev aleti mi tasarlamalıyım, yoksa gece keşfi için çanta/ekipman mı üretmeliyim?"** kararını vermeye yönelten yeni mühendislik sistemi:

### A. Tasarlanabilir Ev Aletleri ve Sığınak Cihazları
1. **Buharlı Damıtma Kazanı (`distiller`)**:
   - *Bileşenler*: `Hurda Metal ×4 + Mekanik Parça ×2 + Kimyasal ×2`
   - *Stratejik Etkisi*: Kirli suyu kaynatarak her gece otomatik `+2 Temiz Su` arıtır ve ilaç/antibiyotik sentezinde kimyasal ihtiyacını azaltır.
2. **El Kranklı Şarj Dinamosu (`dynamo`)**:
   - *Bileşenler*: `Mekanik Parça ×3 + Elektronik Parça ×2 + Hurda Metal ×2`
   - *Stratejik Etkisi*: Yakıt veya güneş olmadığında gündüz atanan sivilin iş gücüyle aküye `+12 kWh` acil elektrik üretir.
3. **Yalıtımlı Erzak Dolabı (`cooler`)**:
   - *Bileşenler*: `Odun ×3 + Hurda Metal ×3 + Elektronik Parça ×2 + Kumaş ×2` (`-4 kWh` enerji)
   - *Stratejik Etkisi*: Erzak bozulmasını önler; pişirilen tüm yemeklerin açlık giderme (besleyicilik) değerini `+%25` artırır.
4. **Hava Filtresi ve Buhar Apareyi (`airPurifier`)**:
   - *Bileşenler*: `Elektronik Parça ×2 + Mekanik Parça ×2 + Kumaş ×3 + Kimyasal ×1` (`-3 kWh` enerji)
   - *Stratejik Etkisi*: Sığınaktaki hastalık ve astım krizlerini önler, revirde yatan hastaların iyileşme hızını artırır.
5. **Çevre Projektörü ve Erken Uyarı Sireni (`floodlight`)**:
   - *Bileşenler*: `Elektronik Parça ×3 + Pil ×2 + Hurda Metal ×2` (`-5 kWh` enerji)
   - *Stratejik Etkisi*: Gece baskını olasılığını `%-25` düşürür ve nöbetçilerin gece savunma gücüne `+3.0` ekler.

### B. Parça Birleştirme & Çanta / Taktik Ekipman Tasarım Laboratuvarı
Atölye sekmesinde yer alan **Taktik Tasarım Matrisi** üzerinden oyuncu elindeki parçaları seçerek özel saha ekipmanları sentezleyebilir:
- `Kumaş ×4 + Mekanik Parça ×2 + Hurda Metal ×1` → **Takviyeli Taktik Sırt Çantası (`tacticalPack`)** (Kuşanan karakterin ganimet toplama kapasitesini **`+3 Çanta Slotu`** artırır)
- `Mekanik Parça + Hurda Metal + Odun` → **Takviyeli Kırıcı Levye** / **Ağır Kürek** (Bölge engellerini açar, ganimet çıkarma verimini artırır)
- `Elektronik Parça + Pil + Hurda Metal` → **Taktik Gece Feneri** (Karanlık depolarda ganimet toplama hızını `+%30` artırır ve pusuları erken fark ettirir)
- `Silah Parçası + Mekanik Parça + Hurda Metal` → **Silah & Zırh Modifikasyonu** (Karakterin muharebe gücünü ve ekipman dayanıklılığını yükseltir)
- `Kimyasal + Temiz Su + Kumaş` → **Steril Acil Müdahale Kiti** (Hem yarayı hem enfeksiyon başlangıcını tek hamlede stabilize eder)

---

## 4. Teknik Mimari ve Veri Akışı

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                        KUŞATMA STRATEJİ MOTORU (@kusatma/rules)              │
│  ┌─────────────────────────┐  ┌─────────────────────────┐  ┌──────────────┐  │
│  │ Sabit Karakter Kimlik,  │  │ Taktik Olasılık, Güç &  │  │ Ev Aletleri &│  │
│  │ Temel Güç & Çanta Slotu │  │ Çanta Doluluk Simülatörü│  │ Parça Tasarım│  │
│  │ Tablosu (10 Arketip)    │  │ (Keşif & Gece Baskını)  │  │ Tarif Motoru │  │
│  └───────────┬─────────────┘  └───────────┬─────────────┘  └──────┬───────┘  │
└──────────────┼────────────────────────────┼───────────────────────┼──────────┘
               │                            │                       │
               ▼                            ▼                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                         STRATEJİK KOMUTA ARAYÜZÜ (React)                     │
│  ┌────────────────────────────────────────────────────────────────────────┐  │
│  │ Üst Stratejik Komuta Çubuğu: Kaynak Tükenme Hızı · Hava · Tehdit      │  │
│  └────────────────────────────────────────────────────────────────────────┘  │
│  ┌─────────────────────────┐  ┌─────────────────────────┐  ┌──────────────┐  │
│  │ Karakter Kartları:      │  │ 2D Taktik Şehir Haritası│  │ Mühendislik  │  │
│  │ Görsel Çanta Slotu      │  │ (Keşif Simülatörü,      │  │ Laboratuvarı │  │
│  │ Izgarası & Güç Göstergesi│ │ Çanta Kapasitesi & Olay)│  │ & Ev Aletleri│  │
│  └─────────────────────────┘  └─────────────────────────┘  └──────────────┘  │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Etkileşimli Bileşen ve Durum Eşlemesi
1. **Karakter Gücü ve Çanta Slotu Hesaplayıcıları (`characterPowerBreakdown`, `backpackSlotBreakdown`)**: Her karakter için temel güç + silah/zırh/özellik bonusları - açlık/yorgunluk/yara cezalarını ve temel çanta slotu (`baseSlots`) + sırt çantası/özellik bonuslarını - yorgunluk kayıplarını detaylı kırılımla hesaplar; gece keşfinde toplanan ganimet doğrudan bu çanta slotu kapasitesiyle sınırlandırılır ve önceliklendirilir.
2. **Kayıtlı Oyun Kimlik Düzeltici (`normalizeCharacterIdentities`)**: Oyun yüklendiğinde veya yeni oyun başlatıldığında her karakterin ismi, yaşı, gücü ve çanta slotu arketipinin sabit profiliyle senkronize edilir.
3. **Ev Aletleri ve Parça Kombinasyon İşleyicisi**: Tasarlanan yeni ev aletleri sığınak kesitinde ilgili odalarda görsel olarak yerini alır ve gece/gündüz döngüsünde stratejik etkilerini uygular.
