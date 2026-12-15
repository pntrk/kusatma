import type { ArchetypeId, ItemId, LocationId, StructureId } from '@kusatma/rules';
import chapterFirstRaidImg from './assets/images/chapter-first-raid.jpg';
import chapterWinterImg from './assets/images/chapter-winter-arrives.jpg';
import chapterFrontlineImg from './assets/images/chapter-frontline-close.jpg';
import endingHopeImg from './assets/images/ending-hope-ceasefire.jpg';
import endingIronFistImg from './assets/images/ending-iron-fist.jpg';
import endingSilenceImg from './assets/images/ending-silence-fall.jpg';
import shelterCutawayRealisticImg from './assets/images/shelter_cutaway_realistic_1797093654239.jpg';
import shelterCutawayWinterImg from './assets/images/shelter_cutaway_winter_1797093654608.jpg';
import cityMapRealisticImg from './assets/images/city_map_realistic_1797093657039.jpg';
import cityMapWinterImg from './assets/images/city_map_winter_1797093655969.jpg';

/** Görsellerin kök yolu; statik (göreli) derlemelerde de doğru çalışır. */
const ART = `${import.meta.env.BASE_URL}art/`;

export const CHAPTER_IMAGES = {
  firstRaid: chapterFirstRaidImg,
  winterArrives: chapterWinterImg,
  frontlineClose: chapterFrontlineImg,
  bridgeRestored: chapterFrontlineImg,
  firstLoss: endingSilenceImg,
  thaw: endingHopeImg,
  lastDays: chapterFirstRaidImg,
} as const;

export const ENDING_IMAGES = {
  hope: endingHopeImg,
  ironFist: endingIronFistImg,
  ashes: chapterFrontlineImg,
  lastWatch: endingSilenceImg,
  silence: endingSilenceImg,
} as const;

export const ARCHETYPE_PORTRAITS: Record<ArchetypeId, string> = {
  doctor: `${ART}characters/doctor.jpg`,
  mechanic: `${ART}characters/mechanic.jpg`,
  cook: `${ART}characters/cook.jpg`,
  veteran: `${ART}characters/veteran.jpg`,
  engineer: `${ART}characters/engineer.jpg`,
  merchant: `${ART}characters/merchant.jpg`,
  athlete: `${ART}characters/athlete.jpg`,
  journalist: `${ART}characters/journalist.jpg`,
  student: `${ART}characters/student.jpg`,
  retiree: `${ART}characters/retiree.jpg`,
};

export const LOCATION_IMAGES: Record<LocationId, string> = {
  apartment: `${ART}locations/apartment.jpg`,
  school: `${ART}locations/school.jpg`,
  supermarket: `${ART}locations/supermarket.jpg`,
  hospital: `${ART}locations/hospital.jpg`,
  mall: `${ART}locations/mall.jpg`,
  factory: `${ART}locations/factory.jpg`,
  elderly: `${ART}locations/elderly.jpg`,
  checkpoint: `${ART}locations/checkpoint.jpg`,
  hardware: `${ART}locations/hardware.jpg`,
  bakery: `${ART}locations/bakery.jpg`,
  pharmacy: `${ART}locations/pharmacy.jpg`,
  gasStation: `${ART}locations/gasStation.jpg`,
  railyard: `${ART}locations/railyard.jpg`,
  policeStation: `${ART}locations/policeStation.jpg`,
};

export const ITEM_IMAGES: Record<ItemId, string> = {
  wood: `${ART}items/wood.jpg`,
  scrap: `${ART}items/scrap.jpg`,
  parts: `${ART}items/parts.jpg`,
  electronics: `${ART}items/electronics.jpg`,
  cloth: `${ART}items/cloth.jpg`,
  chemicals: `${ART}items/chemicals.jpg`,
  dirtyWater: `${ART}items/dirtyWater.jpg`,
  cleanWater: `${ART}items/cleanWater.jpg`,
  canned: `${ART}items/canned.jpg`,
  rawFood: `${ART}items/rawFood.jpg`,
  meal: `${ART}items/meal.jpg`,
  bandage: `${ART}items/bandage.jpg`,
  meds: `${ART}items/meds.jpg`,
  cigarettes: `${ART}items/cigarettes.jpg`,
  coffee: `${ART}items/coffee.jpg`,
  battery: `${ART}items/battery.jpg`,
  knife: `${ART}items/knife.jpg`,
  pistol: `${ART}items/pistol.jpg`,
  ammo: `${ART}items/ammo.jpg`,
  crowbar: `${ART}items/crowbar.jpg`,
  antibiotics: `${ART}items/antibiotics.jpg`,
  insulin: `${ART}items/insulin.jpg`,
  painkillers: `${ART}items/painkillers.jpg`,
  seeds: `${ART}items/seeds.jpg`,
  vegetables: `${ART}items/vegetables.jpg`,
  fuel: `${ART}items/fuel.jpg`,
  powerbank: `${ART}items/powerbank.jpg`,
  lockpick: `${ART}items/lockpick.jpg`,
  flashlight: `${ART}items/flashlight.jpg`,
  shovel: `${ART}items/shovel.jpg`,
  armorVest: `${ART}items/armorVest.jpg`,
  rifle: `${ART}items/rifle.jpg`,
  weaponParts: `${ART}items/weaponParts.jpg`,
  tacticalPack: `${ART}items/tacticalPack.jpg`,
  sterileKit: `${ART}items/sterileKit.jpg`,
  shockTrapMod: `${ART}items/shockTrapMod.jpg`,
  machete: `${ART}items/machete.jpg`,
  crossbow: `${ART}items/crossbow.jpg`,
  bolts: `${ART}items/bolts.jpg`,
  shotgun: `${ART}items/shotgun.jpg`,
  shells: `${ART}items/shells.jpg`,
  molotov: `${ART}items/molotov.jpg`,
  riotGear: `${ART}items/riotGear.jpg`,
  nightScope: `${ART}items/nightScope.jpg`,
  breachCharge: `${ART}items/breachCharge.jpg`,
  bearTrap: `${ART}items/bearTrap.jpg`,
  barbedWire: `${ART}items/barbedWire.jpg`,
  plasticTank: `${ART}items/plasticTank.jpg`,
  charcoal: `${ART}items/charcoal.jpg`,
  warmCoat: `${ART}items/warmCoat.jpg`,
  motoJacket: `${ART}items/motoJacket.jpg`,
  gunpowder: `${ART}items/gunpowder.jpg`,
  alcohol: `${ART}items/alcohol.jpg`,
};

export const STRUCTURE_IMAGES: Record<StructureId, string> = {
  workbench: `${ART}structures/workbench.jpg`,
  stove: `${ART}structures/stove.jpg`,
  bed: `${ART}structures/bed.jpg`,
  sofa: `${ART}structures/sofa.jpg`,
  tableChairs: `${ART}structures/tableChairs.jpg`,
  batteryBank: `${ART}structures/batteryBank.jpg`,
  waterFilter: `${ART}structures/waterFilter.jpg`,
  rainCollector: `${ART}structures/rainCollector.jpg`,
  heater: `${ART}structures/heater.jpg`,
  insulation: `${ART}structures/insulation.jpg`,
  waterTank: `${ART}structures/waterTank.jpg`,
  barricade: `${ART}structures/barricade.jpg`,
  garden: `${ART}structures/garden.jpg`,
  radio: `${ART}structures/radio.jpg`,
  solarPanel: `${ART}structures/solarPanel.jpg`,
  generator: `${ART}structures/generator.jpg`,
  trapAlarm: `${ART}structures/trapAlarm.jpg`,
  distiller: `${ART}structures/distiller.jpg`,
  dynamo: `${ART}structures/dynamo.jpg`,
  cooler: `${ART}structures/cooler.jpg`,
  airPurifier: `${ART}structures/airPurifier.jpg`,
  floodlight: `${ART}structures/floodlight.jpg`,
  steelDoor: `${ART}structures/steelDoor.jpg`,
  hiddenStash: `${ART}structures/hiddenStash.jpg`,
};

export const HUB_IMAGES = {
  shelter: `${ART}locations/shelter.jpg`,
  shelterWinter: `${ART}locations/shelter_winter.jpg`,
  trader: `${ART}locations/trader.jpg`,
  church: `${ART}locations/church.jpg`,
} as const;

export const SCENE_ILLUSTRATIONS = {
  shelterCutawayBackdrop: shelterCutawayRealisticImg,
  shelterCutawayWinter: shelterCutawayWinterImg,
  cityTacticalMap: cityMapRealisticImg,
  cityTacticalMapWinter: cityMapWinterImg,
} as const;

export interface MapNodeMeta {
  x: number; // 0..1000 SVG coordinate
  y: number; // 0..480 SVG coordinate
  worldX: number;
  worldZ: number;
  district: string;
}

export const SHELTER_NODE: MapNodeMeta = {
  x: 310,
  y: 285,
  worldX: -7.5,
  worldZ: 1.5,
  district: 'Eski Mahalle (Sığınak)',
};

export const HUB_NODES = {
  trader: { x: 235, y: 345, worldX: -10.5, worldZ: 5.5, label: 'Kara Borsa Köşesi' },
  church: { x: 405, y: 355, worldX: -3.5, worldZ: 6.0, label: 'Aziz Nikola Kilisesi' },
} as const;

export const LOCATION_MAP_META: Record<LocationId, MapNodeMeta> = {
  apartment: { x: 205, y: 215, worldX: -12.0, worldZ: -3.2, district: 'Eski Mahalle' },
  elderly: { x: 135, y: 320, worldX: -15.0, worldZ: 3.8, district: 'Çıkmaz Sokak' },
  school: { x: 415, y: 210, worldX: -3.2, worldZ: -3.5, district: 'Eski Mahalle' },
  supermarket: { x: 525, y: 295, worldX: 0.5, worldZ: 2.2, district: 'Merkez Bulvar' },
  hospital: { x: 645, y: 175, worldX: 6.5, worldZ: -5.2, district: 'Nehir Kıyısı' },
  factory: { x: 755, y: 365, worldX: 11.2, worldZ: 6.2, district: 'Sanayi Bölgesi' },
  mall: { x: 695, y: 275, worldX: 8.5, worldZ: 0.8, district: 'Ticaret Meydanı' },
  checkpoint: { x: 875, y: 155, worldX: 15.5, worldZ: -6.5, district: 'Kuzey Cephe Hattı' },
  hardware: { x: 178, y: 288, worldX: -13.2, worldZ: 1.7, district: 'Eski Mahalle' },
  bakery: { x: 328, y: 462, worldX: -7.1, worldZ: 13.1, district: 'Eski Mahalle' },
  pharmacy: { x: 420, y: 316, worldX: -3.3, worldZ: 3.5, district: 'Merkez Bulvar' },
  gasStation: { x: 492, y: 452, worldX: -0.3, worldZ: 12.5, district: 'Merkez Bulvar' },
  railyard: { x: 300, y: 104, worldX: -8.2, worldZ: -10.5, district: 'Eski Mahalle' },
  policeStation: { x: 928, y: 272, worldX: 17.5, worldZ: 0.6, district: 'Ticaret Meydanı' },
};
