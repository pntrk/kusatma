# Kuşatma Oyunu — Tasarım Belgesi (GDD)

> Çalışma adı. Oyunun adı henüz belli değil.
> Durum: **Tasarım aşaması.** Kodlamaya tasarım netleşince geçilecek.
> Son güncelleme: 4 Aralık 2026

İşaretler:
- ✅ Karar verildi
- 📝 Taslak, onay bekliyor

---

## 1. Konsept ✅

This War of Mine tonunda, strateji ağırlıklı, asenkron çok oyunculu bir hayatta kalma oyunu.

Oyuncu, kuşatma altındaki bir şehirde bir sığınağı ve oradaki küçük bir sivil grubu yönetir. Gruba yiyecek, ilaç ve ısı bulur, zor ahlaki kararlar verir. Aynı şehirde başka oyuncuların grupları ve NPC yerleşimleri de vardır. Onlarla ticaret yapabilir, ittifak kurabilir ya da onları soyabilir.

Önceden yazılmış bir senaryo yok. Hikaye oyuncuların yaşadığı olaylardan, karakterlerin geçmişlerinden ve verilen kararlardan doğar.

**Özgünlük kuralı:** This War of Mine'ın kodu, görselleri, sesleri, karakterleri ve metinleri kullanılmaz. Şehir, ülke ve çatışma kurgusaldır.

## 2. Dünya ✅

- **Mekan:** İsimsiz, genel bir Avrupa şehri. Ülke ve çatışma kurgusal, taraflar adlandırılmaz.
- **Dönem:** Günümüz. Telefonlar ve internet var ama şebeke çökmüş, elektrik kesik.
  - Şarj, pil ve powerbank değerli kaynaklardır.
  - Telsiz, güneş paneli ve jeneratör gibi modern çözümler oyunda yer alır.
  - Şebekenin ara sıra kısa süreliğine gelmesi bir olay olarak kullanılabilir (haber, mesaj, bilgi).

📝 Şehrin bölge yapısı (mahalleler, nehir, cephe hattı) sonra tasarlanacak.

## 3. Oyun yapısı ✅

| Konu | Karar |
| --- | --- |
| Platform | Web + mobil (tek sunucu, aynı kod tabanı) |
| Dünya | Şehir başına 12-16 oyuncu + NPC yerleşimleri |
| Katılım | Sezon başında |
| Sezon | 6-8 hafta (yaklaşık 45-60 tur) |
| Tur | Günde 1 tur. Herkes için sabit saatte çözülür (örnek: 06:00) |
| Sezon sonu | Ateşkes ilan edilir. Hayatta kalanlar sezonu tamamlar |

### Sezon puanı ✅ (ağırlıklar 📝)

- Hayatta kalan karakterler
- Ahlaki sicil
- Yardım edilen insanlar (NPC'ler ve oyuncular)

## 4. Bir turun akışı ✅

1. **Sabah raporu:** Gece keşiflerinin sonuçları, baskınlar (yapılan ve yenilen), olaylar ve karakter durumları. Kısa anlatı metinleriyle yazılır.
2. **Gündüz emirleri** (gün içinde istenen zamanda verilir):
   - Her karaktere bir gündüz görevi: üretim, inşa, tedavi, dinlenme, ticaret.
   - Üretim kuyruğu.
   - Tayın dağıtımı: kim yemek yiyecek, kim ilaç alacak.
   - Oyuncularla ve NPC'lerle ticaret ve mesajlaşma.
3. **Gece planı:**
   - Keşif: kim çıkacak, nereye, hangi duruşla (temkinli veya agresif), hangi ekipmanla.
   - Nöbet ve uyku.
   - Varsa başka bir oyuncunun evine baskın.
4. **Tur çözümü:** Sunucu sabit saatte tüm oyuncuların emirlerini aynı anda çözer.

### Oyuncu giriş yapmazsa ✅

Karakterler kendi başlarına idare eder:
- Dünkü gündüz görevlerine devam ederler.
- Yemek varsa yerler.
- Biri nöbet tutar.
- Keşfe ve baskına çıkılmaz.

## 5. Karakterler

### Temel kurallar ✅

- Karakter = arketip + rastgele özellikler + rastgele geçmiş.
- Oyuncu 1 karakterle başlar. Seviye atladıkça yeni karakter slotu açılır, en fazla 5-10 karakter.
- XP eylemlerden gelir: keşif, üretim, ticaret ve savunma.
- Ölüm kalıcıdır. Tüm karakterlerini kaybetmeyen oyuncu oyunda kalır.

### Arketipler 📝

| Arketip | Güçlü yönü | Zayıf yönü |
| --- | --- | --- |
| Doktor / hemşire | Tedavi, ilaç üretimi | Şiddet sonrası ağır moral kaybı |
| Tamirci | Üretim ve inşa hızı, parça tasarrufu | — |
| Aşçı | Daha az malzemeyle daha besleyici yemek | — |
| Eski asker / polis | Savaş, nöbet, silah kullanımı | Travma geçmişi (moral olayları) |
| Mühendis / IT | Elektronik, telsiz, güneş paneli, drone | Fiziksel olarak zayıf |
| Esnaf | Ticarette daha iyi fiyat, kara borsa bağlantısı | Bencil davranma eğilimi |
| Sporcu | Taşıma kapasitesi, kaçma | Fazla yemek ister |
| Gazeteci | Keşif öncesi bölge bilgisi, şehir haberleri | Riskli yerlere ilgi duyar |
| Öğrenci | Hızlı öğrenir (XP bonusu), sessiz hareket | Deneyimsiz |
| Emekli | Grubun moralini yükseltir, bahçecilik | Hastalığa yatkın |

### Özellikler 📝 (her karaktere 1-2 adet)

- **Olumlu:** Cesur, Empatik, Sessiz adım, Güçlü sırt, Pratik zekâ, İyimser
- **Olumsuz:** Korkak, Bencil, Kinik, Uykusuz, Astım, Diyabet (düzenli insülin ister)
- **Bağımlılıklar:** Sigara, kahve, alkol. Bulunamazsa moral düşer, ama takas malı olarak da değerlidir.

### Geçmiş 📝

Kısa, rastgele hikaye kancaları. Örnekler: "Kız kardeşi şehrin öbür yakasında kaldı", "Savaştan önce bu mahallede fırın işletiyordu". Sabah raporundaki olayları ve moral tepkilerini etkiler.

## 6. İhtiyaçlar ✅

| Gösterge | Kademeler | Not |
| --- | --- | --- |
| Açlık | Tok → Aç → Çok aç → Açlıktan bitkin | Uzun süreli açlık sağlığı düşürür |
| Susuzluk | Susuz değil → Susamış → Çok susamış → Susuzluktan bitkin | Önce temiz su içilir. Yoksa kirli su içilir, hastalık riski taşır |
| Yorgunluk | Dinç → Yorgun → Bitkin | Gece keşfi ve nöbet yorar. Yatak ihtiyacı |
| Sağlık | Yara ve hastalık ayrı takip edilir | Tedavi için bandaj, ilaç ve dinlenme gerekir |
| Moral | İyi → Üzgün → Depresif → Çökmüş | Çökmüş karakter gruptan ayrılabilir |
| Isı (barınak) | Her gece oda sıcaklığı hesaplanır (dış hava, toprak, kalabalık, yalıtım, soba) | Soba ayarı (kapalı/idareli/sıcak) yakıtla sıcaklığı dengeler. Soğuk oda moral, sağlık ve açlığa vurur, soğuk algınlığı ve hipotermi yapar; sıcak oda iyileştirir |

## 7. Kaynaklar ve eşyalar 📝

- **Ham madde:** ahşap, hurda metal, mekanik parça, elektronik parça, kumaş, kimyasal, kirli su, yakıt, tohum
- **İşlenmiş:** temiz su, yakacak, sağlam parça, bandaj, ilaç hammaddesi
- **Gıda:** konserve, çiğ et, sebze, pişmiş yemek
- **Tıbbi:** bandaj, ağrı kesici, antibiyotik, insülin
- **Takas ve lüks:** sigara, kahve, alkol, şeker, pil, şarjlı powerbank
- **Ekipman:** levye, kürek, testere, maymuncuk, el feneri, çelik yelek
- **Silah:** bıçak, sopa, tabanca, tüfek, mermi
- **Barınak yapıları:** atölye, ocak, su filtresi, yatak, soba, yağmur toplayıcı, sebze bahçesi, telsiz, güneş paneli, jeneratör, barikat, alarm

## 8. Gece keşfi

### Kurallar ✅

- Keşif otomatik çözülür. Oyuncu duruşu seçer, sonucu sabah görür.
- Keşfe çıkan kişi sayısında sınır yok. Ancak her giden kişi evin savunmasını zayıflatır.

### Duruşlar 📝

- **Temkinli:** Daha az ganimet, düşük risk. Tehlike görünce geri çekilir. Kimseden çalmaz.
- **Agresif:** Daha çok ganimet. Çatışmaya girer. Gerekirse çalar ya da öldürür; bu da moralini ve ahlaki sicilini etkiler.

### Bölgeler 📝

| Bölge | Risk | Ne bulunur | Ahlaki boyut |
| --- | --- | --- | --- |
| Terk edilmiş apartman | Düşük | Ahşap, kumaş, az yiyecek | — |
| Okul | Düşük | Kimyasal, kağıt, kumaş | — |
| Süpermarket | Orta | Gıda, takas malları | Başka hayatta kalanlarla karşılaşma |
| Hastane | Orta | İlaç, bandaj | Yaralılar ilaca ihtiyaç duyar |
| AVM | Orta-yüksek | Elektronik, pil, giyim | Çete varlığı |
| Fabrika | Orta | Metal, parça, yakıt | — |
| Yaşlıların evi | Düşük | Yiyecek, ilaç | Savunmasız insanlardan çalmak |
| Askeri kontrol noktası | Çok yüksek | Silah, mermi, konserve | — |
| Diğer oyuncuların evleri | Değişken | Onların deposu | Baskın kuralları (bölüm 9) |

Kaynaklar sezon boyunca tükenir ve yavaş yenilenir. Yani başta zengin olan bölgeler zamanla fakirleşir.

### Kar ve ayaz
- Dış sıcaklık ve kar tohumdan gelir; arayüz bu gecenin ve yarının sıcaklığını gösterir.
- Kar kışın birikir, her gece oturur, kıştan sonra erir. Köprüler ~28 cm, bulvarlar ~34 cm, diğer yollar ~42 cm, arka sokaklar ~60 cm karda kapanır; yarı derinlikte yol yorar ve riski artırır.
- Kapalı yolun ötesine gece görevi verilemez; daha önce verilen emir yarı yoldan döner. Kısa yol kapalıysa ekip dolambaçlı yoldan gider.
- Yerde kar varken yağmayan gecede ayak izi kalır (iz olasılığı artar); yağan kar izleri örter.
- Ayazda (−4°C altı) gece görevindekiler donabilir; Kalın Palto (3 kumaş, zırh yuvası) bunu üçte birine indirir.
- Kar eritme: soba ya da ocakla 1 yakıt → 3 kirli su, kaynatınca 2 yakıt → 3 temiz su; günde 2 kez.

## 9. Oyuncular arası baskın

### Kurallar ✅

- Baskın var ama sınırlı.
- Yeni oyunculara koruma süresi tanınır.
- Baskın yapan karakterler suçluluk ve moral kaybı yaşar.
- Soyulan ev deposunun yalnızca bir kısmını kaybeder.

### Sayılar 📝

- Yeni oyuncu koruması: ilk 5 tur.
- Kayıp: depodaki her kaynağın en fazla %25'i.
- Soyulan eve baskından sonra 2 tur koruma.
- Savunma gücü = nöbetçi sayısı × silah + barikat ve alarm.
- Tanık mekaniği: Baskın bazen iz bırakır, soyulan oyuncu saldırganın kim olduğunu öğrenebilir.

## 10. NPC yerleşimleri 📝

- **Tüccar:** Değişken fiyatlarla takas yapar. Kara borsanın kapısıdır.
- **Sığınak / yaşlılar:** Yardım ister. Yardım etmek ahlaki sicile ve sezon puanına yazılır.
- **Çete:** Haraç ister ya da silah satar. Tehlikelidir.
- **Askeri birlik:** Bazen yardım konvoyu getirir. Konvoy bütün şehrin ortak hedefi olur: oyuncular paylaşır mı, kapışır mı?

## 11. Olaylar 📝

Kış, salgın, ateşkes söylentisi, keskin nişancı ve şebekenin kısa süreliğine gelmesi.

### Hikâye bölümleri ve sonlar (`src/rules/narrative.ts`)

Senaryo yazılı değildir ama sezonun dönüm noktaları kısa sinematiklerle işaretlenir. Bölüm I önsözdür; diğer bölümler oyuncunun yaşadığı sıraya göre numaralanır:

- **İlk Baskın:** sığınağa ilk gece baskını (bizim rakibe yaptığımız baskın sayılmaz).
- **İlk Kayıp:** ekipten biri ilk kez ölür ya da sığınağı terk eder; metin o kişinin adını anar.
- **Kış Bastırıyor**, **Cephe Yaklaşıyor**, **Demir Köprü** (numarasız dönüm noktası), **Çözülme** ve **Ateşkes Arifesi** (son dört gün).

Gece başına bir bölüm gösterilir. Yalnızca o geceye ait olaylar (baskın) önce gelir; kalıcı durumlar gösterilene kadar tetiklenmeye devam eder, böylece çakışan dönüm noktaları kaybolmaz.

Beş son vardır: **Umut** (vicdan ≥ 2 ve yardım), **Son Nöbetçi** (tek kurtulan, en az iki kayıp), **Demir Yumruk** (vicdan ≤ −2), **Küller** ve **Sessizlik** (herkes öldü). Son metni oyuna göre zenginleşir: duvardaki kayıpların adları, onarılan köprü, düşen Eski Mahalle, yardım edilen insan sayısı. Hayatta kalanın bağ kurduğu biri öldüyse ya da gittiyse epilogu bunu anar.

Geçmiş kararların geri dönen sahnelerinde kararı veren artık sığınakta değilse sahne kapıdaki nöbetçiye ya da ekipten birine açılır; sonuçla kalanlar yüzleşir.

## 12. Teknoloji ✅

- **İstemci:** React web uygulaması, mobilde Capacitor ile paketlenir.
- **Sunucu:** Supabase (Postgres, kimlik doğrulama, gerçek zamanlı mesajlaşma).
- **Tur çözücü:** TypeScript ile yazılır, sabit saatte zamanlanmış görev olarak çalışır.
- **Ortak kurallar paketi:** Oyun kuralları TypeScript paketi olarak yazılır. Hem istemci (önizleme) hem sunucu (gerçek çözüm) aynı kodu kullanır.

## 13. Prototip v0 (4 Aralık 2026)

Tek oyunculu, tarayıcıda, sunucusuz. Amaç çekirdek döngünün eğlenceli olup olmadığını görmek. Kod: `packages/rules` ve `apps/web`.

**Var:**
- Gün akışı ve "Günü bitir" ile tur çözümü
- 10 arketip, 12 özellik, rastgele geçmiş. Seviyeyle açılan slotlar ve kapıya gelen yeni kişiler
- 4 ihtiyaç göstergesi ve kış ısısı
- 20 eşya, 7 yapı, 12 tarif ve iş puanlı üretim kuyruğu
- 8 gece bölgesi: tükenen stok, temkinli/agresif duruş, çatışma ve yaşlı çift ikilemi
- NPC yağmacı baskınları ve nöbet
- Tüccar (takas bakiyesi) ve kiliseye bağış
- Ateşkes ve sezon puanı

**Henüz yok:** Çok oyunculu kısım (diğer oyuncular, oyuncular arası baskın ve ticaret), sunucu, gerçek zamanlı 24 saatlik tur, olay kartları (salgın, konvoy...), karakterler arası ilişkiler, sebze bahçesi, güneş paneli ve telsiz.

**Denge notu:** Botla yapılan 20 sezonluk simülasyonda sezonların ~%55'i ateşkese ulaştı. Ölümlerin çoğu açlıktan. Yalnız başlangıçta keşfe çıkmak sığınağı boş bırakıyor; bu bilinçli bir gerilim.

## 14. Açık sorular

- Oyunun adı
- Şehrin haritası ve bölge yapısı
- Arketip, özellik ve eşya listelerinin onayı (bölüm 5, 7)
- Keşif ve baskın sayılarının onayı (bölüm 8, 9)
- Sezon puanının ağırlıkları
- Para kazanma modeli (ücretsiz, tek seferlik satın alma, sezon bileti...)
- Görsel stil (karakalem ve kasvetli palet önerilmişti)
