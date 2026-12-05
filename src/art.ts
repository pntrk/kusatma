import type { ArchetypeId, ItemId, LocationId, StructureId } from '@kusatma/rules';

export const ARCHETYPE_PORTRAITS: Record<ArchetypeId, string> = {
  doctor: '/art/characters/doctor.jpg',
  mechanic: '/art/characters/mechanic.jpg',
  cook: '/art/characters/cook.jpg',
  veteran: '/art/characters/veteran.jpg',
  engineer: '/art/characters/engineer.jpg',
  merchant: '/art/characters/merchant.jpg',
  athlete: '/art/characters/athlete.jpg',
  journalist: '/art/characters/journalist.jpg',
  student: '/src/assets/images/student_charcoal_portrait_1796466104458.jpg',
  retiree: '/art/characters/retiree.jpg',
};

export const LOCATION_IMAGES: Record<LocationId, string> = {
  apartment: '/art/locations/apartment.jpg',
  school: '/art/locations/school.jpg',
  supermarket: '/art/locations/supermarket.jpg',
  hospital: '/art/locations/hospital.jpg',
  mall: '/art/locations/mall.jpg',
  factory: '/art/locations/factory.jpg',
  elderly: '/art/locations/elderly.jpg',
  checkpoint: '/art/locations/checkpoint.jpg',
};

export const ITEM_IMAGES: Record<ItemId, string> = {
  wood: '/art/items/wood.jpg',
  scrap: '/art/items/scrap.jpg',
  parts: '/art/items/parts.jpg',
  electronics: '/art/items/electronics.jpg',
  cloth: '/art/items/cloth.jpg',
  chemicals: '/art/items/chemicals.jpg',
  dirtyWater: '/art/items/dirtyWater.jpg',
  cleanWater: '/art/items/cleanWater.jpg',
  canned: '/art/items/canned.jpg',
  rawFood: '/art/items/rawFood.jpg',
  meal: '/art/items/meal.jpg',
  bandage: '/art/items/bandage.jpg',
  meds: '/art/items/meds.jpg',
  cigarettes: '/art/items/cigarettes.jpg',
  coffee: '/art/items/coffee.jpg',
  battery: '/art/items/battery.jpg',
  knife: '/art/items/knife.jpg',
  pistol: '/art/items/pistol.jpg',
  ammo: '/art/items/ammo.jpg',
  crowbar: '/art/items/crowbar.jpg',
  antibiotics: '/art/items/meds.jpg',
  insulin: '/art/items/chemicals.jpg',
  painkillers: '/art/items/meds.jpg',
  seeds: '/art/items/rawFood.jpg',
  vegetables: '/art/items/rawFood.jpg',
  fuel: '/art/items/chemicals.jpg',
  powerbank: '/art/items/battery.jpg',
  lockpick: '/art/items/parts.jpg',
  flashlight: '/art/items/electronics.jpg',
  shovel: '/art/items/crowbar.jpg',
  armorVest: '/art/items/cloth.jpg',
  rifle: '/art/items/pistol.jpg',
  weaponParts: '/art/items/parts.jpg',
  tacticalPack: '/src/assets/images/tactical_backpack_illustration_1796466105049.jpg',
  sterileKit: '/art/items/bandage.jpg',
  shockTrapMod: '/art/items/electronics.jpg',
};

export const STRUCTURE_IMAGES: Record<StructureId, string> = {
  workbench: '/art/structures/workbench.jpg',
  stove: '/art/structures/stove.jpg',
  bed: '/art/structures/bed.jpg',
  waterFilter: '/art/structures/waterFilter.jpg',
  rainCollector: '/art/structures/rainCollector.jpg',
  heater: '/art/structures/heater.jpg',
  barricade: '/art/structures/barricade.jpg',
  garden: '/src/assets/images/garden_structure_illustration_1796458273846.jpg',
  radio: '/src/assets/images/radio_station_illustration_1796458273510.jpg',
  solarPanel: '/src/assets/images/solar_panel_illustration_1796458305677.jpg',
  generator: '/src/assets/images/generator_structure_illustration_1796458305245.jpg',
  trapAlarm: '/src/assets/images/trap_alarm_illustration_1796458306647.jpg',
  distiller: '/src/assets/images/steam_distiller_appliance_1796466107816.jpg',
  dynamo: '/src/assets/images/hand_crank_dynamo_appliance_1796466107063.jpg',
  cooler: '/src/assets/images/insulated_cooler_purifier_1796466108622.jpg',
  airPurifier: '/src/assets/images/insulated_cooler_purifier_1796466108622.jpg',
  floodlight: '/src/assets/images/perimeter_floodlight_siren_1796466107871.jpg',
};

export const HUB_IMAGES = {
  shelter: '/art/locations/shelter.jpg',
  shelterWinter: '/art/locations/shelter_winter.jpg',
  trader: '/art/locations/trader.jpg',
  church: '/art/locations/church.jpg',
} as const;

export const SCENE_ILLUSTRATIONS = {
  shelterCutawayBackdrop: '/src/assets/images/shelter_cutaway_backdrop_1796458273518.jpg',
  cityTacticalMap: '/src/assets/images/city_tactical_map_illustration_1796458271674.jpg',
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
};
