import {
  ITEMS,
  LOCATIONS,
  LOCATION_IDS,
  RECIPES,
  STRUCTURES,
  type ItemCategory,
  type ItemId,
  type LocationDef,
  type Recipe,
  type StructureId,
} from '@kusatma/rules';
import { ITEM_IMAGES, STRUCTURE_IMAGES } from '../art';

export const CATEGORY_ACCENTS: Record<ItemCategory, string> = {
  raw: 'cat-raw',
  food: 'cat-food',
  medical: 'cat-medical',
  luxury: 'cat-luxury',
  tool: 'cat-tool',
  weapon: 'cat-weapon',
};

export const ITEM_FLAVOR: Record<ItemId, string> = {
  wood: 'Yakacak ve inşaat için kuru kereste ve kırık mobilya parçaları. Kışın soba için hayati.',
  scrap: 'Yıkıntılardan sökülmüş paslı sac, boru ve demir parçaları. Hemen her yapının temeli.',
  parts: 'Dişli, yay ve rulmanlar. Su filtresi, soba, ekipman onarımı ve levye yapımı için vazgeçilmez.',
  electronics: 'Devre kartları ve kapasitörler. Telsiz, güneş paneli ve alarm sistemleri için gerekli.',
  cloth: 'Yırtık perde, keten ve kumaş ruloları. Bandaj sarmak, çelik yelek ve yatak döşemek için kullanılır.',
  chemicals: 'Laboratuvar ve hastane dolaplarından kalan çözücü ve etken maddeler. İlaç ve antibiyotik yapımında kullanılır.',
  dirtyWater: 'Yağmur oluklarından ve su birikintilerinden toplanmış bulanık su. Arıtılmadan içilmez.',
  cleanWater: 'Filtreden geçirilmiş temiz içme suyu. Sıcak yemek pişirmek, bahçe sulamak ve ilaç hazırlamak için şart.',
  canned: 'Son kullanma tarihi silinmiş teneke konserve. Pişirme gerektirmeden güvenle doyurur.',
  rawFood: 'Bozulmaya yüz tutmuş kök sebze ve çiğ erzak. Çiğ yenirse zehirleyebilir; ocakta pişirilmeli.',
  meal: 'Ocakta temiz su ve odunla pişirilmiş sıcak aş. Hem doyurur hem de morali yükseltir.',
  bandage: 'Temiz bezden sarılmış sargı. Gece çatışmalarından kalan yaraları kapatır.',
  meds: 'Bitkisel karışım ve temel ateş düşürücüler. Hafif hastalıkları iyileştirir.',
  cigarettes: 'Tiryakilerin elini titretmeyen tek teselli. Çete diplomasisinde ve takasta çok geçerlidir.',
  coffee: 'Kavrulmuş çekirdek ve toz kahve. Uykusuz gecelerin ardından morali ve dinçliği ayakta tutar.',
  battery: 'Şebekenin çöktüğü şehirde fener, telsiz ve taşınabilir cihazlar için güç kaynağı.',
  knife: 'Atölyede bilenmiş yakın dövüş bıçağı. Keşifte ve ev nöbetinde temel savunma sağlar.',
  pistol: 'Yarı otomatik 9mm tabanca. Mermi varsa çatışma ve baskın savunmasında büyük üstünlük kurar.',
  ammo: 'Tabanca ve tüfek için pirinç kovanlı fişek. Çatışma ve yağmacı savunmasında harcanır.',
  crowbar: 'Kilitli dolapları ve sıkışmış kapıları zorlamak için çelik levye. Keşifte taşıma ve ganimet verimini artırır.',
  antibiotics: 'Ağır enfeksiyonları ve şehirdeki salgın hastalığı tedavi eden geniş spektrumlu antibiyotik.',
  insulin: 'Diyabet hastası sivillerin hayatta kalması için düzenli kullanılması gereken soğuk zincir insülin dozu.',
  painkillers: 'Ağır travma ve moral çöküşünü hafifleten güçlü ağrı kesici ve sakinleştirici tabletler.',
  seeds: 'Avludaki naylon örtülü bahçe kasalarına ekilecek sebze tohumu paketleri.',
  vegetables: 'Sebze bahçesinden hasat edilmiş taze ürünler. Hem besleyicidir hem de sağlığı destekler.',
  fuel: 'Jeneratörü çalıştırarak sığınak akülerini hızla dolduran yakıt bidonu.',
  powerbank: 'Acil durumda sığınak elektrik bataryasına +30 Ah aktaran yüksek kapasiteli güç ünitesi.',
  lockpick: 'Okul ve hastane revirlerindeki kilitli ilaç dolaplarını sessizce açan maymuncuk takımı.',
  flashlight: 'Karanlık AVM ve süpermarket koridorlarında pusu riskini düşüren, ganimet verimini artıran el feneri.',
  shovel: 'Molozları temizleyip Yıkık Köprü ve apartman enkazlarından geçit açan dayanıklı çelik kürek.',
  armorVest: 'Plaka takviyeli koruyucu yelek. Çatışma ve baskınlarda alınan hasarı yarı yarıya azaltır.',
  rifle: 'Uzun menzilli taarruz tüfeği. Ev savunmasında ve kontrol noktası operasyonlarında en yüksek gücü sağlar.',
  weaponParts: 'Atölyede bıçak, tabanca ve tüfekleri kalıcı olarak modifiye etmek için kullanılan hassas namlu ve tetik parçaları.',
  tacticalPack: 'Kumaş, metal toka ve takviyeli askılarla dikilmiş geniş hacimli sırt çantası. Kuşanan karakterin ganimet toplama kapasitesini +3 Çanta Slotu artırır.',
  sterileKit: 'Saflaştırılmış kimyasal, temiz su ve sargı bezinden sentezlenen acil cerrahi kit. Tek kullanımda hem ağır yarayı kapatır hem enfeksiyonu temizler.',
  shockTrapMod: 'Kapasitör ve pil devresiyle hazırlanan yüksek voltajlı tuzak modülü. Depoda bulundukça baskında %60 ihtimalle çakar ve saldırganların gücünü 1.8 düşürür; tükenmez.',
  machete: 'Kalın ağızlı pala. Mermi istemez, ses yapmaz; bıçaktan belirgin güçlü (+2.4).',
  crossbow: 'Sessiz uzak silah (+3.0). Cıvata ok ister; atılan okların çoğu geri toplanır. Baskında fark edilme riskini artırmaz.',
  bolts: 'Tatar yayı için demir uçlu cıvata. Atıştan sonra %60 ihtimalle geri toplanır.',
  shotgun: 'Dar koridorda yıkıcı (+4.2, sığınak savunmasında ×1.35). Saçma fişeği ister; çok gürültülü.',
  shells: 'Pompalı tüfek için saçma fişeği.',
  molotov: 'Tek kullanımlık yangın şişesi. Baskında barikatı yakar ya da saldırıya +1.4 katar; savunmada fırlatılırsa +1.8.',
  riotGear: 'Kask, kalkan ve plakalı zırh. Yelekten güçlü (+2.2, hasar %40) ama sesli: baskında fark edilme riski artar.',
  nightScope: 'Termal gece dürbünü (alet yuvası). Baskında fark edilme ihtimalini düşürür.',
  breachCharge: 'Kapı menteşelerine yerleştirilen patlayıcı. Girişte +6 kırma gücü; kasa kapısında yarı etkili. Patlama herkesi uyandırır.',
  bearTrap: 'Kapı önüne gömülen çelik kapan. Baskında saldırganlardan birini yakalar, yaralar ve gücünü düşürür; tetiklenince harcanır.',
  plasticTank: 'Çatıdan sökülmüş 1 tonluk beyaz plastik depo. Sığınağa yerleştirilince 25 birim daha su saklanır; yoksa fazla su dökülür.',
  barbedWire: 'Pencere ve geçitlere gerilen tel. Saldırganları yavaşlatır, sıyırır; harcanmaz (en çok 4 sıra işe yarar).',
  motoJacket: 'Kuryelerin giydiği omuz, dirsek ve sırt korumalı mont. Yelek kadar sağlam değil (hasar %72) ama hafif ve sessiz; ayazda da biraz ısıtır.',
  warmCoat: 'Üç kat kumaştan dikilmiş kalın palto. Zırh yuvasına giyilir: korumaz ama ayazda gece görevinde donma olasılığını üçte birine indirir.',
  charcoal: 'Sobada yavaşça kapalı yakılmış odun. Aynı torbada iki kat ısı taşır; suyu süzer ve barutun yarısıdır.',
  gunpowder: 'Kömür ve kimyasalla karıştırılmış kara barut. Mermi, saçma fişeği ve kapı patlayıcısının yüreği.',
  alcohol: 'Çiğ yiyecekten damıtılmış keskin ispirto. Yarayı temizler, molotofu tutuşturur, bir yudumu moral verir.',
};

export function ItemThumb({
  item,
  size = 44,
  qty,
  dimmed,
  className = '',
}: {
  item: ItemId;
  size?: number;
  qty?: number;
  dimmed?: boolean;
  className?: string;
}) {
  const def = ITEMS[item];
  return (
    <span
      className={`item-thumb ${CATEGORY_ACCENTS[def.category]} ${dimmed ? 'dimmed' : ''} ${className}`}
      style={{ width: size, height: size }}
      title={`${def.name} — ${ITEM_FLAVOR[item]}`}
    >
      <img src={ITEM_IMAGES[item]} alt={def.name} loading="lazy" />
      {qty !== undefined && <em className="item-thumb-qty">×{qty}</em>}
    </span>
  );
}

export function StructureThumb({
  id,
  dimmed,
  className = '',
}: {
  id: StructureId;
  dimmed?: boolean;
  className?: string;
}) {
  const def = STRUCTURES[id];
  return (
    <div className={`structure-thumb ${dimmed ? 'dimmed' : ''} ${className}`}>
      <img src={STRUCTURE_IMAGES[id]} alt={def.name} loading="lazy" />
    </div>
  );
}

export function findItemSources(item: ItemId): LocationDef[] {
  return LOCATION_IDS.map((id) => LOCATIONS[id]).filter((loc) => (loc.stock[item] ?? 0) > 0);
}

export function findRecipesUsing(item: ItemId): Recipe[] {
  return RECIPES.filter((r) => (r.inputs[item] ?? 0) > 0);
}

export function findRecipesProducing(item: ItemId): Recipe[] {
  return RECIPES.filter((r) => r.output.kind === 'item' && r.output.item === item);
}
