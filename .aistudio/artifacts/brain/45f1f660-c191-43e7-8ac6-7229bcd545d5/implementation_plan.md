# Kuşatma: Canlı Sahne Motoru, Etkileşimli Gece Taktikleri ve Dallanan Hikâye Sistemi

Bu plan, **Kuşatma** strateji oyununu statik sahnelerden yaşayan, nefes alan bir hikâye-strateji deneyimine yükseltir. Mevcut karakalem ve sepya görsel kimliği koruyarak sığınak içi otonom karakter/makine animasyonlarını, haritada hareketli cephe ve konvoyları, kritik anlarda taktik müdahale sunan etkileşimli gece motorunu ve kararlarınıza göre şekillenen bölüm sinematikleri ile dallanan sonları oyuna entegre eder.

## Kullanıcı Onayları ve Kritik Kararlar

> [!IMPORTANT]
> Aşağıdaki ürün ve tasarım kararları verdiğiniz yanıtlar doğrultusunda kesinleştirilmiştir. Onayladığınızda uygulamaya doğrudan bu mimari üzerinden geçilecektir.

- **Canlı 2D Sahneler ve Hareketli Öğeler**: Sığınak kesitinde odalar arasında yürüyüp çalışan karakterler ve bağlamsal konuşma balonları; çalışan makineler (dönen dinamo/jeneratör çarkı, damlayan damıtma/arıtma, büyüyen UV bahçesi, dalgalanan telsiz osiloskobu); şehir haritasında ise devriye konvoyları ve nabız gibi hareket eden cephe hattı.
- **Profesyonel Hikâye ve Anlatı Motoru**: Tüm katmanlar birlikte kurulacak — dönüm noktası bölüm sinematikleri (İlk Baskın, Kış Bastırıyor, Büyük Cephe Kırılması), karakterler arası canlı sığınak diyalogları ve ahlaki kayıt, hayatta kalan ekip ile fraksiyon dengesine göre **dallanan çoklu sonlar**.
- **Etkileşimli Gece Motoru**: Gece sekansı pasif bir izleme olmaktan çıkarılacak; kritik baskın veya keşif karşılaşmalarında zaman duraklayacak ve oyuncuya kaynak/risk dengeli **anlık taktik müdahale kararları** (ör. Projektörü Yak & Alarmı Tetikle, Sessizce Geri Çekil, Karşı Ateş Aç, Siper Al) sunulacak.
- **Görsel Yönetim**: Mevcut karakalem, mürekkep tarama ve sepya strateji estetiğiyle tam uyumlu yeni **hikâye bölümü ve son illüstrasyonları** üretilecek.

---

## 1. Genel Bakış ve Temel Konsept

- **Ne Sağlar**: Oyuncu yalnızca tablo ve düğme yöneten bir izleyici olmaktan çıkar; bodrumda yürüyen, soba başında ısınan, tezgâhta kıvılcım çıkararak çalışan ve birbiriyle fısıldaşarak konuşan karakterleri görür. Şehir haritasında devriyeler ve ikmal konvoyları sokaklarda akarken, gece başladığında tehlikeli bir anda sahne kilitlenir ve oyuncunun vereceği taktik emir gecenin kaderini doğrudan değiştirir. Sezon ilerledikçe kritik günlerde sinematik bölüm perdeleri açılır ve 45. güne ulaşıldığında (veya sığınak düştüğünde) kararların toplamına göre özgün bir son sahnesi oynar.
- **Hedef Deneyim**: *This War of Mine* ve *Frostpunk* çizgisinde, yüksek okunaklılığa sahip, atmosferik ve her kararın hem sahnede hem hikâyede iz bıraktığı profesyonel bir hikâye-strateji oyunu.
- **Temel Değer**: Görsel canlılık, motor derinliği ve duygusal anlatı tek bir bütünleşik döngüde birleşir; hareket yoğunluğu mevcut `Hareket: Tam / Azaltılmış / Kapalı` ayarıyla ve `prefers-reduced-motion` tercihiyle tam uyumludur.

---

## 2. Kullanıcı Deneyimi ve Görsel Tasarım

### Temel Oynanış Akışları

1. **Yaşayan Sığınak Kesiti (Gündüz Planlama)**
   - Aktif karakterler atandıkları görevlere göre (Atölye, Ocak/Soba, Revir, Bahçe, Telsiz, Giriş Nöbeti) kesit katları ve kemerleri boyunca yumuşak yürüyüş yörüngeleriyle hareket eder; hedef istasyona ulaştıklarında çalışma animasyonuna geçer (ör. çekiç kıvılcımları, telsiz sinyal halkaları, dinlenme/titreme).
   - Belirli aralıklarla karakterlerin üstünde durumlarına (açlık, soğuk, yüksek moral, yara, ilişki bağı veya gün içi olaylar) göre değişen kısa, okunaklı **ortam konuşma balonları** ve iki karakter yakınlaştığında kısa ikili diyaloglar belirir.
   - Kurulu ve enerjisi/yakıtı olan yapılar canlı mekanik katmanlar kazanır: el kranklı dinamo ve jeneratörde dönen çark ve titreşim, su arıtma/damıtmada düşen su damlaları ve yükselen buhar, UV bahçesinde gün bazlı büyüyen filizler, telsizde canlı frekans dalgası, çevre projektöründe tarayan ışık konisi.
2. **Canlı Taktik Şehir Haritası**
   - Fraksiyon kontrolündeki yollar boyunca yalnızca sabit kesik çizgiler değil, yönlü hareket eden **devriye simgeleri ve yardım konvoyu ışıkları** akar.
   - Saldırı altındaki mahalleler ile cephe sınırlarında hareketli mürekkep cephe hattı, yön okları ve çatışma nabzı görünür; böylece tehlikenin hangi yönden sığınağa yaklaştığı tek bakışta anlaşılır.
3. **Etkileşimli Gece Operasyon Sahnesi**
   - Oyuncu `Geceyi başlat` dediğinde gece haritası ve saat akışı başlar; üstte **Duraklat / Devam / 1x–2x Hız / Atla** kontrolleri bulunur.
   - Gece sırasında kritik bir olay (sığınağa baskın yaklaşması, keşifçinin pusuyla karşılaşması veya cephede ani sıkışma) yaşandığında sahne dramatik ses ve görsel odakla durur; **Taktik Müdahale Kartı** açılır.
   - Oyuncu, mevcut kaynaklarına ve karakter özelliklerine bağlı 2–3 somut taktik seçenekten birini seçer (ör. *Projektör ve Alarmı Tetikle (−4 kWh, baskın hasarını kır)*, *Ganimetten Vazgeçip Gölgelerden Çekil (canı koru)*, *Mermi Harcayıp Bastırma Ateşi Aç (−1 Mermi, ganimeti kurtar)*). Seçim anında gece motoruna işlenir, haritada animasyonlu tepki (kırmızı/amber dalga, ışık patlaması veya geri çekilme izi) oynar ve sabah raporuna kaydolur.
4. **Bölüm Sinematikleri ve Dallanan Sonlar**
   - Önemli hikâye dönüm noktalarında (İlk Gece Baskını, Kışın Gelişi, Cephenin Eski Mahalle'ye Dayanması) önsöz kalitesinde, karakalem-sepya illüstrasyonlu ve atlanabilir kısa **Bölüm Perdeleri** açılır.
   - Karakter portreleri sağlık, moral ve kış durumuna göre ince atmosferik ifade/durum çerçeveleri taşır.
   - Oyun sonunda tek tip bir bitiş kutusu yerine, `moralRecord`, hayatta kalan sayısı, yardım edilenler ve fraksiyon itibarlarına göre hesaplanan **4 Dallanan Son** (*Umut ve Ateşkes*, *Demir Yumruk Altında Hayatta Kalış*, *Küllerin Ortasında Yalnızlar*, *Sığınak Sessizliğe Büründü*) özel karakalem illüstrasyon, kişisel karakter epilogları ve karar özetiyle sinematik olarak sunulur.

### Görsel Kimlik ve Tema

- **Estetik Yönelim**: El çizimi karakalem eskiz, sepya kâğıt dokusu ve koyu kömür harita masası atmosferi. Yeni eklenecek tüm animasyonlar ve paneller mevcut görsel dille organik bütünlük içinde olacak; parlak neon veya plastik efektlerden kesinlikle kaçınılacak.
- **Renk Paleti (60-30-10 Dağılımı)**:
  - `%60` Koyu kömür-arduvaz tuval ve bodrum gölgeleri (`--bg`, `#111317` – `#171a20`).
  - `%30` Yapısal yüzeyler, eskitilmiş kâğıt/sepya paneller ve ince ayırıcı çizgiler (`--panel`, `--line`).
  - `%10` Odak vurguları: ocak/taktik kehribar-bakır (`--accent`, `#d46b3c`), savunma/sağlık adaçayı (`--good`), kriz/baskın kiremit kırmızısı (`--bad`), kış buzu (`--cold`). Her durum rengi mutlaka metin etiketi veya ikonla desteklenir.
- **Tipografi ve Hiyerarşi**: Mevcut projedeki karakterli yazı tipi eşleşmesi korunur (anlatı ve başlıklar için editoryal serif, arayüz için net sans, saat/kaynak/taktik oranlar için `tabular-nums` monospace). Başlıklar `text-wrap: balance` ile yetim satırsız yerleşir; statik etiketlerde gereksiz hap/kapsül yığılması yapılmaz, temiz ayırıcılar (`·`) kullanılır.
- **Yeni Karakalem & Sepya İllüstrasyon Paketi (Tek Toplu Üretim)**:
  1. *Bölüm: İlk Baskın* — Gece sisinde barikat kapısına dayanan gölgeler ve fener ışığı (`16:9`).
  2. *Bölüm: Kış Bastırıyor* — Kar fırtınası altındaki yıkık sokaklar ve buz tutmuş pencereler (`16:9`).
  3. *Bölüm: Cephe Hattı* — Ufukta topçu alevleri, kum torbaları ve dumanlı şehir silüeti (`16:9`).
  4. *Son: Umut ve Ateşkes* — Şafak ışığında yıkıntıların üstünden sığınağın açılan kapısı ve barış bayrağı (`16:9`).
  5. *Son: Demir Yumruk / Acımasız Hayatta Kalış* — Ağır silahlı nöbetçiler ve sessiz, soğuk kaleye dönmüş bodrum (`16:9`).
  6. *Son: Sığınak Sessizliğe Büründü* — Sönmüş soba, boş ranzalar ve pencereden süzülen kar (`16:9`).

### Etkileşimli Geri Bildirim ve Hareket Bütçesi

- Tüm arayüz mikro geçişleri ve taktik kart açılışları `150–220ms` aralığında yalnızca compositor özellikleri (`transform`, `opacity`, `filter`) kullanılarak çalışır.
- Sığınak yürüyüş ve makine animasyonları tek bir merkezi `requestAnimationFrame` sahne döngüsüyle yönetilir; sekme arka plandayken veya `Hareket: Kapalı` modundayken CPU tüketimi sıfırlanır.

---

## 3. Temel Ürün Kararları ve Ödünleşimler

- **Karar 1: Deterministik Kural Motoru ile Etkileşimli Gece Müdahalesinin Ayrılması**
  - *Seçilen Yaklaşım*: Ana tur çözümü mevcut deterministik yapısını ve test uyumluluğunu korur. Gece sırasında tetiklenen kritik bir karşılaşma veya baskın tespit edildiğinde, gece motoru bunu bir **Taktik Müdahale Fırsatı** olarak işaretler; oyuncu gece sahnesi durakladığında seçimini yaptığında, bu karar özel bir kural eylemi (`resolveNightTactic`) üzerinden mevcut oyun durumuna (enerji, mermi, sağlık, ganimet, moral ve sabah raporu) net ve test edilebilir biçimde uygulanır.
  - *Neden*: Mevcut kayıt dosyaları, geri alma (undo) mantığı ve kural testleri bozulmadan gerçek zamanlı karar heyecanı ve stratejik derinlik sağlanır.
  - *Elenen Alternatif*: Tur çözümünü tamamen iki aşamalı yarı-durumlara bölmek — kayıt uyumluluğunu ve test determinizmini riske atacağı için tercih edilmedi.

- **Karar 2: Sığınak Karakter ve Makine Canlandırması (Hibrit Tuval + Katman Mimarisi)**
  - *Seçilen Yaklaşım*: Makinelerin parçacık/ışık/su damlası/kıvılcım/projektör efektleri doğrudan mevcut yüksek performanslı Canvas sahne motoruna (`SceneSim`) entegre edilir; yürüyen karakter düğümleri, çalışma ifadeleri ve tıklanabilir konuşma balonları ise erişilebilirlik ve keskin portre okunaklılığı için sahne üstündeki senkronize hareket katmanında (`transform: translate3d`) canlandırılır.
  - *Neden*: Hem 60 FPS akıcılık hem de her karakterin/makinenin klavye ve fareyle anında seçilebilmesi garanti edilir.
  - *Elenen Alternatif*: Tüm karakterleri yalnızca piksel tuvaline gömmek — tıklama hedeflerini ve ekran okuyucu erişilebilirliğini zayıflatırdı.

- **Karar 3: Çoklu Dallanan Sonlar ve Hikâye Bölüm İzleyici**
  - *Seçilen Yaklaşım*: Görülen bölüm sinematikleri oyun durumunda (`seenChapters`) saklanır; böylece her dönüm noktası bir sezonda yalnızca bir kez sinematik olarak oynar ve Günlük/Anı Defteri üzerinden tekrar izlenebilir. Oyun sonu motoru 4 özgün son arketipi + her hayatta kalan/kaybedilen karakter için dinamik epilog cümlesi üretir.
  - *Neden*: Oyuncunun 45 gün boyunca verdiği ahlaki ve stratejik kararların gerçek bir hikâye karşılığı olmasını sağlar; tekrar oynanabilirliği belirgin biçimde artırır.

---

## 4. Teknik Mimari ve Veri Stratejisi *(Teknik Referans)*

### Sistem ve Bileşen Mimarisi

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                         OYUN DURUMU VE KURAL MOTORU                        │
│  ┌──────────────────────┐   ┌─────────────────────┐   ┌──────────────────┐ │
│  │ Deterministik Tur    │   │ Taktik Gece Müdahale│   │ Bölüm & Dallanan │ │
│  │ & İlişki Kuralları   │──▶│ Eylemleri           │──▶│ Son Hesaplayıcı  │ │
│  └──────────────────────┘   └─────────────────────┘   └──────────────────┘ │
└──────────────┬─────────────────────────┬───────────────────────┬───────────┘
               │                         │                       │
               ▼                         ▼                       ▼
┌──────────────────────────┐ ┌───────────────────────┐ ┌─────────────────────┐
│   CANLI SAHNE MOTORU     │ │ ETKİLEŞİMLİ GECE      │ │ HİKÂYE & SİNEMATİK  │
│  ┌────────────────────┐  │ │ OPERASYON TİYATROSU   │ │ TİYATROSU           │
│  │ Canvas Parçacık &  │  │ │ • Saat & Hız Kontrolü │ │ • Bölüm Perdeleri   │
│  │ Makine Efektleri   │  │ │ • Harita Rota Akışı   │ │ • Karakalem/Sepya   │
│  ├────────────────────┤  │ │ • Kritik An Duraklat  │ │   Sahne Görselleri  │
│  │ Sığınak Yürüyüş &  │  │ │ • Taktik Karar Kartı  │ │ • 4 Dallanan Son +  │
│  │ Diyalog Motoru     │  │ │ • Canlı Hasar/Ganimet │ │   Karakter Epilogu  │
│  ├────────────────────┤  │ │   Geri Bildirimi      │ └─────────────────────┘
│  │ Harita Konvoy &    │  │ └───────────────────────┘
│  │ Cephe Hattı Akışı  │  │
│  └────────────────────┘  │
└──────────────────────────┘
```

### Veri Modeli ve Durum Akışı

- **Oyun Durumu Genişlemeleri (Geriye Dönük Uyumlu)**:
  - `seenChapters`: Sezon boyunca oynatılmış bölüm sinematiklerinin kimlik listesi (`firstRaid`, `winterArrives`, `frontlineClose`, `bridgeRestored`).
  - `pendingNightTactic`: Gece sekansı sırasında kritik bir baskın veya keşif karşılaşması oluştuğunda üretilen etkileşimli taktik müdahale verisi (karakter/baskın hedefi, tehdit türü, mevcut kaynaklara göre kilitli/açık seçenekler ve sonuç etkileri).
  - `endingSummary`: Sezon bittiğinde hesaplanan dallanan son kimliği (`hope`, `ironFist`, `ashes`, `silence`), başlık, anlatı metni, görsel anahtarı ve karakter bazlı epilog satırları.
- **Sığınak Canlı Yaşam Durumu (İstemci Sahne Katmanı)**:
  - Her aktif karakter için oda istasyonları arasında devriye/çalışma noktası, mevcut konum, yön, çalışma fazı ve zamanlayıcıya bağlı bağlamsal konuşma/diyalog balonu kuyruğu.
  - Her aktif makine için çalışma durumu (dönen dinamo/jeneratör, damlayan damıtma/arıtma, büyüyen bahçe fazı, aktif telsiz dalgası, tarayan çevre projektörü).

### Etkileşimli Bileşen ve Durum Eşlemesi

- **Sığınak Karakter & Makine Etkileşimi**: Yürüyen herhangi bir karaktere tıklandığında karakter seçilir, kısa bir selam/durum repliği tetiklenir ve alt bilgi çekmecesinde görev/ekipman kontrolü açılır. Çalışan bir makineye tıklandığında mevcut yapı çekmecesi açılır ve üretim/yükseltme eylemleri anında sahnedeki animasyona yansır.
- **Şehir Haritası Konvoy & Cephe Etkileşimi**: Hareketli devriye/konvoy hatları ve çatışan cephe okları fraksiyon kontrolüne ve aktif saldırılara doğrudan bağlıdır; bir mahalleye tıklandığında ilgili bölge inceleme paneli ve rota riski anında güncellenir.
- **Gece Taktik Müdahale Akışı**:
  1. Oyuncu `Geceyi başlat` eylemini tetikler → gece haritası ve yürüyüş animasyonu başlar.
  2. Kritik saat diliminde (`01:00–03:00`) eğer `pendingNightTactic` varsa gece saati otomatik duraklatılır, haritada olay noktası vurgulanır ve taktik müdahale kartı açılır.
  3. Oyuncu bir taktik karar seçer → `resolveNightTactic` kural eylemi kaynakları/canı/ganimeti/raporu günceller, ses + görsel geri bildirim oynar ve gece şafağa doğru akarak güncel sabah raporunu açar.
  4. Kullanıcı `Atla` tuşuna basarsa kritik taktik kararı atlamadan doğrudan karar kartına odaklanır; taktik yoksa doğrudan sabah raporuna geçer.
- **Bölüm Sinematikleri & Çoklu Son Akışı**: Sabah raporu kapandığında yeni tetiklenmiş bir hikâye bölümü varsa tam ekran karakalem-sepya bölüm sinematiği oynar (Boşluk/Tıkla ilerlet, Esc atla). Sezon sona erdiğinde klasik özet kutusu yerine dallanan son sinematiği, karakter epilogları ve tek tıkla `Yeni Sezon Başlat` akışı açılır.
