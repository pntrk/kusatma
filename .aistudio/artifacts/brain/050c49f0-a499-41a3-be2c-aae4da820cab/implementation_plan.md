# Kuşatma v2 — Çok Oyunculu Provası, Etkileşimli Gece Keşfi ve Sığınak Derinliği Planı

Bu plan, mevcut **Kuşatma v2** strateji çekirdeğini üç bütünleşik aşamada ileri taşır: yapay zeka rakiplerin paylaştığı (ileride gerçek oyuncuların doğrudan yerini alabileceği) diplomatik bir ortak şehir, oda oda oynanan etkileşimli gece yağması ve rakip karşılaşmaları, ayrıca yapı yükseltmeleri ile bireysel hayatta kalma ikilemlerini barındıran derinleştirilmiş sığınak yönetimi.

---

## Kullanıcı Onayı ve Kritik Tasarım Kararları

> [!IMPORTANT]
> Aşağıdaki tercihler 1. tur yanıtlarınız doğrultusunda kesinleştirildi. Planı onayladığınızda geliştirme bu çerçevede ve mevcut v2 deneyimini bozmadan aşamalı olarak uygulanacaktır.

- **Onaylanan Karar 1 — Kapsam:** Üç ana alan (Ortak Şehir & Rakip Sığınaklar, Etkileşimli Gece Keşfi, Derin Sığınak & İklim Yönetimi) tek bir bütünleşik paket hâlinde uygulanacak.
- **Onaylanan Karar 2 — Çok Oyunculu Provası:** Şimdilik şehirdeki diğer sığınaklar gerçekçi yapay zeka rakipler tarafından yönetilecek; ancak veri modeli ve tur çözümü, ileride bu sığınakların yerine gerçek insanların (sunucu/WebSocket) bağlanabilmesi için ortak oyuncu sözleşmesiyle kurulacak.
- **Onaylanan Karar 3 — Etkileşim Dengesi:** Diplomasi odaklı yapı (takas, ateşkes/ittifak anlaşmaları, gözetleme/istihbarat ve yüksek sonuçlu gizli ihanet) merkezde olacak; kaba kuvvete karşı vicdan, moral kırılması ve şehir içi itibar damgası doğal denge freni işlevi görecek.
- **Önerilen Varsayılan — Etkileşimli Gece Geçişi:** Gece keşfi varsayılan olarak oda oda oynanır; ancak hızlı tur atmak isteyen oyuncular için akşam planında tek tıkla mevcut otomatik/sinematik gece çözümüne geçme seçeneği korunur.

---

## 1. Genel Bakış ve Çekirdek Konsept

- **Ne Sağlar:** *This War of Mine* atmosferindeki tek bir bodrumu yönetmek yerine, aynı kuşatma altındaki şehirde hayatta kalmaya çalışan **5 farklı sığınağın** (1 oyuncu + 4 yapay zeka rakip) ortak kıtlık, kış soğuğu, ittifak ve ihanet gerilimi içinde 30 günü atlatmaya çalıştığı canlı bir strateji deneyimi sunar.
- **Hedef Oyuncu:** Derin kaynak yönetimi, ahlaki ikilemler, bilgi asimetrisi ve diplomatik gerilim seven strateji oyuncuları.
- **Temel Değer:** Mevcut v2'nin en güçlü yanları (şeffaf risk hesabı, vicdan/ruh hâli mekaniği, 30 günlük mevsim yayı) korunurken; pasif gece izleme yerini gerilimli anlık kararlara, sabit komşu sayaçları yaşayan rakip sığınaklara, tek kademeli sığınak kararları ise acı verici öncelik seçimlerine bırakır.

---

## 2. Kullanıcı Deneyimi ve Görsel Tasarım

### Temel Oyuncu Akışları

1. **Sabah (Rapor, Telsiz & Diplomatik Gelen Kutusu):**
   - Dün gecenin sığınak raporu, şehirde yankılanan telsiz haberleri (hangi mahallede çatışma oldu, hangi rakip kıtlığa düştü, hangi ittifak kuruldu/bozuldu) ve diğer sığınaklardan gelen takas/ittifak/yardım teklifleri tek akışta sunulur.
   - Ev kuralları ve sabah olayları bu akışa sorunsuz entegre olur.
2. **Gündüz (Derin Sığınak, Bireysel Öncelik & Diplomasi Masası):**
   - Sığınak kesiti ana odak olarak kalır; yan ve alt alanlarda üç net karar grubu yer alır:
     - **Bireysel İhtiyaçlar:** Genel tayın ayarına ek olarak her karakterin kartında tek tıkla kişisel tayın ayrımı (*Tam / Yarım / Yok*) ve yaralı/hasta için sıcak yatak önceliği.
     - **Yapı Yükseltme ve Bakım:** Kurulu 6 yapının 2. seviyeye yükseltilmesi, baskın/tipi sonrası hasarlı yapıların tamiri ve kış acil durumunda *parça/mobilya yakma* kararı.
     - **Şehir Diplomasisi & İstihbarat:** 4 rakip sığınağın tutumu, güvenilirlik geçmişi, anlaşma durumu (*Ateşkes / Savunma İttifakı / Tedarik Sözü*), teklif gönderme, gizli ihanet planlama ve gündüz **Gözetleme** göreviyle elde edilen (tarih damgalı) istihbarat kartları.
3. **Akşam (Ortak Şehir Haritası & Hazırlık):**
   - Haritada 12 mekân ve 4 rakip sığınak görünür; telsiz 2. seviye ise bazı rakiplerin muhtemel gece yönelimleri hakkında bulanık ipuçları belirir.
   - Ekip, hedef, giriş biçimi, nöbetçiler ve **Keşif Modu** (*Etkileşimli Keşif* veya *Hızlı Çözüm*) seçilip geceye geçilir.
4. **Gece (Etkileşimli Oda Oda Yağma & Rakip Karşılaşması):**
   - Seçilen mekân 3–4 bağlı oda/bölge kartı şeklinde açılır; üstte **Gece Saati (22:00 → 05:00)**, **Gürültü Seviyesi** ve **Sırt Çantası Slotu** sade, okunaklı bir üst şeritte durur.
   - Her odada *Sessiz Ara*, *Hızlı Talan Et*, *Dinle / Gözetle* veya kilitliyse *Levye ile Aç* eylemleri yapılır; bulunan kaynaklar çantaya elle seçilip alınır veya bırakılır.
   - **Aynı Mekânda Rakip Karşılaşması:** O gece aynı yere gelen bir yapay zeka rakip ekibiyle karşılaşıldığında sahne duraklar ve 4 net karar sunulur: *Gölgede Saklan*, *Ganimeti Paylaş / Pazarlık Et*, *Tehdit Et*, *Pusu Kur / Çatış*.
   - Çıkışa dönüldüğünde (veya şafak/çatışma sonrası) gece sonucu ve varsa eve yapılan baskın kısa ve çarpıcı dönüş sahnesiyle sabaha bağlanır.

### Görsel Kimlik ve Tema

- **Estetik Yön:** Mevcut v2'nin karanlık, sıcak gaz lambası ışıklı, sinematik *This War of Mine* atmosferi korunur ve derinleştirilir (mevcut görseller, portreler ve kesit sanatı aynen kullanılır; uyumsuz parlak/neon efektlerden kaçınılır).
- **Renk Paleti (60-30-10 Disiplini):**
  - `%60` derin gece/kömür tuvali (`--bg: #0c0c0e`, `--panel-solid: #161513`),
  - `%30` sıcak ince çizgili yapısal yüzeyler (`--panel`, `--line`, `--ink2`),
  - `%10` işlevsel vurgu renkleri: birincil kararlar ve lamba sıcaklığı için kehribar (`--amber: #d98a4a`), tehlike/ihanet/yaralanma için pas kırmızısı (`--red: #cf5a40`), ittifak/güvenli durum için mat zeytin (`--green: #86a873`), kış/tipi için donuk buz mavisi (`--frost: #9cb8cc`).
  - Hiçbir kritik durum yalnız renkle verilmez; her zaman açık Türkçe etiket ve sayısal gösterge eşlik eder.
- **Tipografi ve Hiyerarşi:** Projenin mevcut yerleşik yazı tipleri korunur (başlıklarda serif anlatı karakteri, arayüzde net sans-serif, saat/olasılık/stok ve gürültü sayaçlarında hizalı monospace + `tabular-nums`).
- **Arayüz Disiplini:** Statik etiketler için şişkin hap/rozet kümeleri yerine `·` ayraçlı sade metin kullanılır; aktif oyun sahnesini kapatan üst üste binmiş pencerelerden kaçınılır; tüm düğmeler tek satır, dokunma/tıklama hedefleri rahat boyutlu (`>= 40px`) ve masaüstü (`1440px`) ile mobil ekranlarda taşmasız olur.
- **Etkileşim ve Ses Geri Bildirimi:** Oda arama, kilit kırma, ayak sesi, karşılaşma gerilimi, telsiz cızırtısı ve ittifak/ihanet damgaları mevcut Web Audio ses sistemiyle 150–200ms içinde keskin görsel/işitsel tepki verir.

---

## 3. Temel Ürün Kararları ve Ödünleşmeler

### Karar 1: Çok Oyunculuya Hazır "Ortak Şehir" Motoru (AI Provası)
- **Seçilen Yaklaşım:** Şehirdeki tüm sığınaklar (oyuncu + 4 yapay zeka rakip) aynı `Shelter` veri yapısını, aynı kaynak kurallarını ve aynı ortak 12 mekân havuzunu paylaşır. Yapay zeka yalnızca "gündüz emri + diplomasi + gece hedefi" üreten değiştirilebilir bir karar katmanıdır.
- **Neden:** Bugün tek başına oynanabilen, hatasız ve belirlenimci bir çok oyunculu provası sunar; yarın gerçek oyuncular bağlandığında oyun kurallarını sıfırdan yazmadan sadece karar kaynağını yapay zekadan ağ oyuncusuna çevirmek yeterli olur.
- **Elenen Alternatif:** Sabit sayılarla çalışan basit NPC listesi — ortak kıtlık, rakibin kışın donması veya aynı gece markete gelmesi gibi gerçek çok oyunculu dinamikleri üretemezdi.

### Karar 2: Diplomatik Odak ve Gizli İhanet Dengesi
- **Seçilen Yaklaşım:** Takas, Ateşkes, Savunma İttifakı ve Ortak Tedarik anlaşmaları gerçek karşılıklı fayda sağlar. Ancak hem oyuncu hem de fırsatçı yapay zeka rakipler anlaşma altındayken **gizli ihanet** (anlaşmalı rakibin bodrumunu basma veya aynı mekânda sırtından vurma) yapabilir. İhanet yüksek anlık ganimet getirir ama açığa çıkınca:
  1. Ekip içinde vicdanlı karakterlerde sert moral kırılması,
  2. Şehir telsizinde **İhanetçi / Yağmacı** itibar damgası (diğer sığınakların güvenini kaybetme, ittifak kopması),
  3. Mağdur sığınağın (ve müttefiklerinin) misilleme olasılığı doğar.
- **Neden:** Çok oyunculu *This War of Mine* deneyiminin en güçlü psikolojik gerilimi "kime güveneceğim?" sorusudur; bu fren mekanizması ayrıca acımasız yağmacılığın oyunu tek tip bir savaş oyununa çevirmesini engeller.

### Karar 3: Oda Oda Taktiksel Gece Keşfi (Hızlı Çözüm Alternatifiyle)
- **Seçilen Yaklaşım:** Gerçek zamanlı aksiyon yerine *This War of Mine* hissini strateji ritmiyle birleştiren **zaman + gürültü + çanta bütçeli oda oda keşif** kurulur (3–4 oda, 22:00–05:00 saat akışı, anlık rakip karşılaşma sahnesi).
- **Neden:** Bir sezonda 30 gece olduğu için her gece 5 dakikalık ağır fizik oyunu tempoyu yorar; 30–60 saniyelik yoğun taktiksel oda kararları hem yüksek gerilim verir hem 30 günlük strateji akışını canlı tutar. İstenirse hızlı çözüm de tek tıkla kullanılabilir.

### Karar 4: Yapı Yükseltme, Yıpranma ve Bireysel İhtiyaçlar
- **Seçilen Yaklaşım:** 6 mevcut yapı 2. seviyeye yükseltilebilir ve baskın/tipide hasar görebilir; global tayın kolaylığı korunurken her karakter için bireysel tayın geçersiz kılma (override) ve sıcak yatak/karantina önceliği eklenir; kışın yakıt biterse *parça yakma* acil çıkış yolu açılır.
- **Neden:** 10. günden sonra tüm yapılar bitince gündüz kararlarının tekrar etmesini önler; kış aylarında "kimi doyurayım, sobayı mı tamir edeyim yoksa kapıyı mı güçlendireyim?" gerilimini son güne kadar taşır.

---

## 4. Teknik Mimari ve Veri Stratejisi

### Sistem ve Bileşen Mimarisi

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    v2 İstemci Kabuğu ve Kalıcı Kayıt                    │
│        (Yerel Kayıt v2 + Gece Oturumu Durumu + Ses/Müzik Katmanı)       │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ Eylemler / Durum Güncellemesi
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                   Saf ve Belirlenimci v2 Kural Motoru                   │
├──────────────────────────┬─────────────────────────┬────────────────────┤
│  Sığınak & İhtiyaç Çek.  │  Ortak Şehir & AI Rakip │ Etkileşimli Gece   │
│  • Yapı Sv.1→2 & Hasar   │  • 4 AI Sığınak Motoru  │ • 3-4 Oda Üretimi  │
│  • Kişisel Tayın/Isınma  │  • Ortak Mekân Havuzu   │ • Saat & Gürültü   │
│  • Tipi & Parça Yakma    │  • Anlaşma / İhanet     │ • Çanta Seçimi     │
│  • Vicdan & Bağlar       │  • İstihbarat & Telsiz  │ • Rakip Karşılaşma │
└──────────────────────────┴─────────────────────────┴────────────────────┘
                                │ Projeksiyon (Oyuncunun Bildiği Şehir)
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                          v2 Ekran Akışı (UI)                            │
│  ┌───────────┐   ┌──────────────┐   ┌─────────────┐   ┌──────────────┐  │
│  │   Sabah   │──▶│    Gündüz    │──▶│    Akşam    │──▶│     Gece     │  │
│  │ Rapor &   │   │ Kesit, İhtiy.│   │ Ortak Harita│   │ Oda Oda Yağma│  │
│  │ Telsiz &  │   │ Yapı Sv.2 &  │   │ İstihbarat  │   │ Çanta & Rakip│  │
│  │ Teklifler │   │ Diplomasi    │   │ Gece Planı  │   │ Karşılaşması │  │
│  └───────────┘   └──────────────┘   └─────────────┘   └──────┬───────┘  │
│        ▲                                                      │         │
│        └──────────────────── Dönüş / Baskın ──────────────────┘         │
└─────────────────────────────────────────────────────────────────────────┘
```

### Veri Modeli ve Durum Yapısı

- **Ortak Şehir ve Rakip Sığınaklar:** Mevcut sabit komşu listesi, her biri kendi nüfusuna, erzak/parça/yakıt/ilaç/silah stokuna, yapı/savunma seviyesine, kişilik profiline (*İşbirlikçi / Tüccar / Fırsatçı / Çaresiz*), güvenilirlik puanına, oyuncunun sahip olduğu **tarih damgalı istihbarat kopyasına** ve o gece gideceği hedefe sahip tam rakip sığınak kayıtlarına genişletilir.
- **Diplomatik Anlaşmalar ve Telsiz Akışı:** Aktif anlaşmalar (`ateşkes`, `ittifak`, `tedarik`), bekleyen sabah teklifleri, gizli ihanet kayıtları ve şehir telsiz akışı oyun durumunda belirlenimci olarak tutulur. Oyuncunun şehirdeki **Güvenilirlik / İtibar Damgası** (`dürüst / temkinli / ihanetçi`) hem yapay zeka kararlarını hem gece karşılaşma seçeneklerini doğrudan etkiler.
- **Etkileşimli Gece Oturumu:** Akşam planı onaylandığında saf bir üreteç o gecenin mekânını (3–4 oda, oda ganimetleri, kilit/gürültü özellikleri, o mekâna aynı gece gelen rakip sığınak ekibi varsa karşılaşma tetikleyicisi) deterministik olarak oluşturur. Her oyuncu hamlesi (oda seç, sessiz/hızlı ara, dinle, çantaya al/bırak, karşılaşma kararı ver, çıkışa dön) saf bir durum geçişiyle işlenir ve dönüşte ana gün sonu çözümüne beslenir.
- **Sığınak Derinliği Alanları:** Yapılar seviye (`0 | 1 | 2`) ve hasar (`boolean`) bilgisi taşır; ekip üyelerinde isteğe bağlı kişisel tayın önceliği (`null | 0 | 1 | 2`) ve sıcak yatak/karantina durumu bulunur; hava durumunda dönemsel **Tipi Dalgası** günleri tanımlanır.
- **Geriye Dönük Kayıt Güvenliği:** Kayıt sürümü yükseltilerek eski yerel kayıtların çökmeden yeni alanlarla uyumlu başlatılması sağlanır.

### Etkileşimli Bileşen ve Durum Eşleşmesi

- **Gündüz Sığınak Kartları:** Her karakter kartındaki kişisel tayın seçicisi ve yatak önceliği düğmeleri doğrudan sığınak tüketim ve iyileşme hesabını günceller; `Erzak ne kadar yeter?` paneli bu bireysel ayarları anlık yansıtır.
- **Yapı ve Bakım Paneli:** Kurulu yapılarda *Yükselt (Sv.2)* veya hasarlıysa *Tamir Et* görevi doğrudan çalışan atama listesine bağlanır; kışın yakıt kritikse *Parça Yak (+1 Yakıt, −2 Parça)* acil eylemi anında uygulanır ve günlük tüketimi günceller.
- **Diplomasi & İstihbarat Masası:** Her rakip sığınak kartında *Takas*, *Hediye*, *Ateşkes / İttifak Teklif Et*, *Gözetlemeye Gönder* ve anlaşma varsa *Anlaşmayı Boz / İhanet Et* eylemleri çalışır; gelen sabah teklifleri kabul/ret düğmeleriyle doğrudan anlaşma listesini ve stokları günceller.
- **Etkileşimli Gece Keşfi Ekranı:** Oda geçişleri, arama/dinleme/kilit kırma düğmeleri, sırt çantası öğe ekle-çıkar kontrolleri, rakip karşılaşma karar kartları ve *Sığınağa Dön* çıkışı eksiksiz olay işleyicileriyle çalışır; zaman 05:00'e ulaştığında veya çatışma kaybedildiğinde otomatik kaçış/sonuç çözümü devreye girer.

### Doğrulama ve Denge Stratejisi

- Yeni kurallar (AI rakip tur döngüsü, anlaşma ve ihanet sonuçları, oda oda keşif oturumu, yapı yükseltme/hasar ve bireysel tayın) saf kural motoru birim testleriyle doğrulanır.
- Mevcut 30 günlük denge simülasyon botu güncellenerek normal zorlukta sezon hayatta kalma oranının hedeflenen dengede (%40–55 civarı) kaldığı ve yapay zeka rakiplerin 30 gün boyunca tutarlı bir şehir ekonomisi ürettiği doğrulanır.
