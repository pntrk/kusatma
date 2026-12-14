import { ITEMS, ITEM_ROLES, SCARCITY, SURVIVAL } from '../content';
import { difficultyProfile } from '../difficulty';
import { burnHeat, heatStock, waterTainted } from '../scarcity';
import { count, isBroken } from '../helpers';
import { clamp, removeItem } from '../internal';
import type { TurnContext } from './context';

/** 2. Yemek, ilaç, özel hastalıklar ve bağımlılıklar. */
export function carePhase(ctx: TurnContext): void {
  const { rng, day, entries, inv, structures, active } = ctx;
  const { powerStorage, doctorsTreating } = ctx;

  // 2. YEMEK, İLAÇ, ÖZEL HASTALIKLAR VE BAĞIMLILIKLAR
  const tainted = waterTainted(ctx.prevState);
  // Temiz su bitince kirli su önce kaynatılır: bir tencere bütün grubun o günkü suyunu kaynatır.
  // Ocak ya da sobada 1 odun değeri, ocaksız (tuğla arasında açık ateş) 2. Kaynatmak mikrobu
  // öldürür, külü ve kimyasalı gidermez.
  const hasCooker = (structures.stove ?? 0) > 0 || (structures.heater ?? 0) > 0;
  const boilFuel = hasCooker ? SURVIVAL.thirst.boilFuel : SURVIVAL.thirst.boilFuelOpenFire;
  let boiledToday = false;
  const ration = SURVIVAL.rations[ctx.prevState.rationPolicy ?? 'measured'];
  for (const c of active()) {
    let ateItem: 'meal' | 'canned' | 'vegetables' | 'rawFood' | null = null;
    if (c.orders.eat === 'auto') {
      if (c.hunger >= ration.eatAt) {
        // Önce bozulacak olanlar; konserve yedek olarak saklanır, çiğ yiyecek en son.
        if (count(inv, 'meal') > 0) ateItem = 'meal';
        else if (count(inv, 'vegetables') > 0) ateItem = 'vegetables';
        else if (count(inv, 'canned') > 0) ateItem = 'canned';
        else if (count(inv, 'rawFood') > 0) ateItem = 'rawFood';
      }
    } else if (c.orders.eat !== 'none') {
      if (count(inv, c.orders.eat) > 0) {
        ateItem = c.orders.eat;
      }
    }

    if (ateItem) {
      removeItem(inv, ateItem, 1);
      const baseNutrition = ITEMS[ateItem].nutrition ?? 25;
      const coolerActive =
        (structures.cooler ?? 0) > 0 &&
        (ctx.prevState.powerSwitches?.cooler ?? true) &&
        powerStorage >= 4;
      const coolerBonus = coolerActive ? Math.round(baseNutrition * 0.25) : 0;
      const cookBonus = c.archetype === 'cook' ? 8 : 0;
      c.hunger = clamp(c.hunger - (baseNutrition + coolerBonus + cookBonus));
      if (c.orders.eat === 'auto' && ration.moraleIfAte) c.morale = clamp(c.morale + ration.moraleIfAte);
      if (ateItem === 'meal') {
        c.morale = clamp(c.morale + (c.archetype === 'cook' ? 5 : 3));
      } else if (ateItem === 'vegetables') {
        c.health = clamp(c.health + 3);
      } else if (ateItem === 'rawFood' && !coolerActive && rng.chance(0.18)) {
        c.illness = Math.max(c.illness, 1) as 0 | 1 | 2;
        entries.push({ tone: 'bad', text: `${c.name} çiğ yiyecekten midesini bozdu.` });
      }
    }

    // Su: önce temiz su, yoksa kirli su (hastalık riski)
    if (c.thirst >= SURVIVAL.thirst.drinkThreshold) {
      if (count(inv, 'cleanWater') > 0) {
        removeItem(inv, 'cleanWater', 1);
        c.thirst = clamp(c.thirst - SURVIVAL.thirst.cleanWaterRelief);
      } else if (count(inv, 'dirtyWater') > 0) {
        removeItem(inv, 'dirtyWater', 1);
        if (!boiledToday && heatStock(inv) >= boilFuel) {
          burnHeat(inv, boilFuel);
          boiledToday = true;
          entries.push({
            tone: 'neutral',
            text: hasCooker
              ? 'Su ocakta kaynatılıp içildi (1 odun).'
              : `Su tuğlaların arasında yakılan ateşte kaynatıldı (${boilFuel} odun). Ocak olsa daha az yakardı.`,
          });
        }
        // Kaynamış su temiz su sayılır; kirlenme olayında kül ve yakıt kaynatmakla gitmez.
        c.thirst = clamp(c.thirst - (boiledToday ? SURVIVAL.thirst.cleanWaterRelief : SURVIVAL.thirst.dirtyWaterRelief));
        const illness = boiledToday
          ? tainted
            ? SURVIVAL.thirst.dirtyWaterIllnessChance * SURVIVAL.thirst.boiledIllnessMult * SCARCITY.taint.illnessMult
            : 0
          : Math.min(0.9, SURVIVAL.thirst.dirtyWaterIllnessChance * (tainted ? SCARCITY.taint.illnessMult : 1));
        if (rng.chance(illness)) {
          c.illness = Math.max(c.illness, 1) as 0 | 1 | 2;
          entries.push({
            tone: 'bad',
            text: tainted
              ? `${c.name} küllü, kirlenmiş sudan içmek zorunda kaldı ve hastalandı.`
              : `${c.name} suyu kaynatacak yakıt kalmadığı için çiğ su içti ve hastalandı.`,
          });
        }
      }
    }

    // Diyabet kontrolü
    if (c.traits.includes('diabetic') && day % 2 === 0) {
      if (count(inv, 'insulin') > 0) {
        removeItem(inv, 'insulin', 1);
        // İnsülin yalnızca diyabet krizini giderir; enfeksiyon, donma ya da travma ayrı tedavi ister.
        if (c.specialCondition === 'diabeticCrisis') c.specialCondition = 'none';
        entries.push({ tone: 'good', text: `${c.name} düzenli insülin dozunu aldı.` });
      } else {
        // Var olan başka bir durum (ör. enfeksiyon) krizle üzerine yazılıp sessizce kaybolmasın.
        if (c.specialCondition === 'none') c.specialCondition = 'diabeticCrisis';
        c.health = clamp(c.health - 12);
        entries.push({
          tone: 'bad',
          text: `${c.name} için insülin bulunamadı; diyabet krizi sağlığını hızla düşürüyor!`,
        });
      }
    }

    // İlaç, steril müdahale kiti ve bandaj tüketimi
    const woundBefore = c.wound;
    let woundDressed = false;
    if (c.orders.medicine === 'auto') {
      const doctorPresent = doctorsTreating > 0 || active().some((x) => x.archetype === 'doctor' && !isBroken(x));
      const purifierActive =
        (structures.airPurifier ?? 0) > 0 &&
        (ctx.prevState.powerSwitches?.airPurifier ?? true) &&
        powerStorage >= 3;

      if (c.specialCondition === 'diabeticCrisis' && count(inv, 'insulin') > 0) {
        removeItem(inv, 'insulin', 1);
        c.specialCondition = 'none';
        c.health = clamp(c.health + 15);
        entries.push({ tone: 'good', text: `${c.name} insülin alarak diyabet krizini atlattı.` });
      }

      if ((c.wound > 0 || c.specialCondition === 'infection' || c.illness >= 2) && count(inv, 'sterileKit') > 0) {
        removeItem(inv, 'sterileKit', 1);
        woundDressed = true;
        if (c.specialCondition === 'infection') c.specialCondition = 'none';
        c.wound = 0;
        c.illness = Math.max(0, c.illness - 1) as 0 | 1 | 2;
        c.health = clamp(c.health + (doctorPresent ? 28 : 22));
        entries.push({
          tone: 'good',
          text: `${c.name} üzerinde Steril Cerrahi Müdahale Kiti kullanıldı; yarası ve enfeksiyonu hızla temizlendi.`,
        });
      }

      if ((c.specialCondition === 'infection' || c.illness >= 2) && count(inv, 'antibiotics') > 0) {
        removeItem(inv, 'antibiotics', 1);
        if (c.specialCondition === 'infection') c.specialCondition = 'none';
        c.illness = 0;
        c.health = clamp(c.health + (doctorPresent ? 24 : 16));
        entries.push({ tone: 'good', text: `${c.name} antibiyotik tedavisiyle enfeksiyonu yendi.` });
      }

      if (c.wound > 0 && count(inv, 'bandage') > 0) {
        removeItem(inv, 'bandage', 1);
        woundDressed = true;
        c.wound = Math.max(0, c.wound - (doctorPresent ? 2 : 1)) as 0 | 1 | 2;
        c.health = clamp(c.health + (doctorPresent ? 18 : 10));
        entries.push({ tone: 'good', text: `${c.name} için bandaj kullanıldı.` });
      }

      if (c.illness > 0 && count(inv, 'meds') > 0) {
        removeItem(inv, 'meds', 1);
        // Ağır hastalıkta bitkisel ilaç tek başına tam iyileştirmez; antibiyotik veya doktor+hava filtresi gerekir.
        const step = c.illness >= 2 ? (doctorPresent && purifierActive ? 2 : 1) : 1;
        c.illness = Math.max(0, c.illness - step) as 0 | 1 | 2;
        c.health = clamp(c.health + (doctorPresent ? 16 : 10));
        entries.push({
          tone: 'good',
          text:
            c.illness > 0
              ? `${c.name} bitkisel ilaç aldı; ateşi biraz düştü ama tam iyileşmedi.`
              : `${c.name} bitkisel ilaç alarak rahatladı.`,
        });
      }

      if ((c.specialCondition === 'trauma' || c.morale < 35) && count(inv, 'painkillers') > 0) {
        removeItem(inv, 'painkillers', 1);
        if (c.specialCondition === 'trauma') c.specialCondition = 'none';
        c.morale = clamp(c.morale + 14);
        entries.push({ tone: 'good', text: `${c.name} ağrı kesici ve sakinleştirici alarak kendine geldi.` });
      }
    }

    if (doctorsTreating > 0 && (c.wound > 0 || c.illness > 0 || c.health < 75)) {
      c.health = clamp(c.health + 4 * doctorsTreating);
      if (c.wound > 0 && rng.chance(0.35 * doctorsTreating)) {
        c.wound = (c.wound - 1) as 0 | 1 | 2;
      }
      if (c.illness > 0 && rng.chance(0.35 * doctorsTreating)) {
        c.illness = (c.illness - 1) as 0 | 1 | 2;
      }
    }

    // Bakılmayan yara mikrop kapar: bandaj, kit ya da revirde bakım görmeyen yaralı enfeksiyona yakalanabilir.
    if (woundBefore > 0 && c.wound > 0 && !woundDressed && doctorsTreating === 0 && c.specialCondition === 'none') {
      const W = SCARCITY.woundInfection;
      const infMult = difficultyProfile(ctx.prevState).infectionChanceMult;
      // Bandaj yoksa yara alkolle temizlenir: mikrop kapma olasılığı düşer.
      let cleaned = 1;
      if (count(inv, 'alcohol') > 0) {
        removeItem(inv, 'alcohol', 1);
        cleaned = ITEM_ROLES.alcoholInfectionMult;
        entries.push({ tone: 'neutral', text: `Bandaj yoktu; ${c.name}'in yarası alkolle temizlendi.` });
      }
      if (rng.chance(Math.min(0.85, (c.wound >= 2 ? W.heavy : W.light) * cleaned * infMult))) {
        c.specialCondition = 'infection';
        entries.push({
          tone: 'bad',
          text: `${c.name} yarası sarılmadığı için mikrop kaptı; ateşi yükseliyor. Antibiyotik ya da steril kit gerekiyor.`,
        });
      }
    }

    // Bağımlılıklar
    if (c.traits.includes('smoker')) {
      if (count(inv, 'cigarettes') > 0) {
        removeItem(inv, 'cigarettes', 1);
        c.morale = clamp(c.morale + 2);
      } else {
        c.morale = clamp(c.morale - 6);
      }
    }
    if (c.traits.includes('coffeeAddict')) {
      if (count(inv, 'coffee') > 0) {
        removeItem(inv, 'coffee', 1);
        c.fatigue = clamp(c.fatigue - 5);
        c.morale = clamp(c.morale + 2);
      } else {
        c.morale = clamp(c.morale - 4);
        c.fatigue = clamp(c.fatigue + 5);
      }
    }
  }
}
