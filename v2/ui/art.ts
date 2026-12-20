// Görsellerin yolları ve sahne üzerindeki konumlar. Görseller eski sürümden aynen taşındı.
import shelterAutumn from '../../src/assets/images/shelter_cutaway_realistic_1797093654239.jpg';
import shelterWinter from '../../src/assets/images/shelter_cutaway_winter_1797093654608.jpg';
import mapAutumn from '../../src/assets/images/city_map_realistic_1797093657039.jpg';
import mapWinter from '../../src/assets/images/city_map_winter_1797093655969.jpg';
import endingHope from '../../src/assets/images/ending-hope-ceasefire.jpg';
import endingSilence from '../../src/assets/images/ending-silence-fall.jpg';
import chapterWinter from '../../src/assets/images/chapter-winter-arrives.jpg';
import chapterRaid from '../../src/assets/images/chapter-first-raid.jpg';
import chapterFront from '../../src/assets/images/chapter-frontline-close.jpg';
import structureDoor from '../../src/assets/images/structure_steel_door_1797760170464.jpg';
import structureStove from '../../src/assets/images/structure_stove_1797760168483.jpg';
import structureFilter from '../../src/assets/images/structure_water_filter_1797760169735.jpg';
import structureWorkbench from '../../src/assets/images/structure_workbench_1797760171758.jpg';
import itemPistol from '../../src/assets/images/item_pistol_1797760171889.jpg';
import itemCrowbar from '../../src/assets/images/item_crowbar_1797760172728.jpg';
import locBakery from '../../src/assets/images/loc_bakery_1797760430411.jpg';
import locPharmacy from '../../src/assets/images/loc_pharmacy_1797760431708.jpg';
import locHardware from '../../src/assets/images/loc_hardware_1797760433451.jpg';
import locGasStation from '../../src/assets/images/loc_gas_station_1797760432840.jpg';
import locRailyard from '../../src/assets/images/loc_railyard_1797760435591.jpg';
import locSupermarket from '../../src/assets/images/loc_supermarket_1797760435430.jpg';
import type { Job, LocationId, NeighborShelter, PersonId, Resource, StructureId } from '../rules/types';
import { phaseOf } from '../rules/content';

export const SCENE_W = 1376;
export const SCENE_H = 768;

export const shelterArt = (day: number) => (phaseOf(day) === 'winter' ? shelterWinter : shelterAutumn);
export const mapArt = (day: number) => (phaseOf(day) === 'winter' ? mapWinter : mapAutumn);
export const ART = { endingHope, endingSilence, chapterWinter, chapterRaid, chapterFront };

export const portrait = (id: PersonId) => `/art/characters/${id}.jpg`;

const LOCATION_ART: Partial<Record<LocationId, string>> = {
  bakery: locBakery,
  pharmacy: locPharmacy,
  hardware: locHardware,
  gasStation: locGasStation,
  railyard: locRailyard,
  supermarket: locSupermarket,
};
export const locationArt = (id: LocationId) => LOCATION_ART[id] ?? `/art/locations/${id}.jpg`;

export const RES_LABEL: Record<Resource, string> = { food: 'Yiyecek', water: 'Su', fuel: 'Yakıt', meds: 'İlaç', parts: 'Parça' };

export const ITEM_ART: Record<'weapon' | 'tool', string> = {
  weapon: itemPistol,
  tool: itemCrowbar,
};

export const STRUCTURE_ART: Record<StructureId, string> = {
  stove: structureStove,
  filter: structureFilter,
  door: structureDoor,
  garden: '/art/structures/garden.jpg',
  workshop: structureWorkbench,
  radio: '/art/structures/radio.jpg',
};

/** Harita üzerindeki yerler (görselin yüzdesi). */
export const LOC_POS: Record<LocationId, [number, number]> = {
  apartment: [12, 64],
  school: [31, 89],
  elderly: [6, 86],
  bakery: [37, 57],
  pharmacy: [50, 68],
  hardware: [45, 47],
  supermarket: [61, 36],
  gasStation: [35, 33],
  hospital: [90, 30],
  factory: [15, 13],
  railyard: [41, 15],
  checkpoint: [58, 50],
};
export const HOME_POS: [number, number] = [22, 79];
export const NEIGHBOR_POS: Record<NeighborShelter['id'], [number, number]> = {
  hilal: [29, 71],
  nalbant: [55, 59],
  kuyu: [82, 72],
  demirhane: [24, 24],
};

export const JOB_LABEL: Record<Job['kind'], string> = {
  rest: 'Dinlen',
  chores: 'Ev işi',
  care: 'Bakım',
  comfort: 'Teselli',
  build: 'Yapı',
  repair: 'Tamir',
  craft: 'Atölye',
  scout: 'Keşif',
  spy: 'Gözetle',
};
export const JOB_HINT: Record<Job['kind'], string> = {
  rest: 'Sağlık +7, moral +5. Yaralar daha hızlı kapanır.',
  chores: 'Su taşır (+2,5, filtreyle +3,5/+4,5); bahçe varsa +1 yiyecek.',
  care: 'Yaralıyı ve hastayı iyileştirir; herkese biraz sağlık.',
  comfort: 'En umutsuz kişiyle bütün gün konuşur: onun morali +6 (bakım becerisi başına +4 daha), aralarındaki bağ güçlenir.',
  build: 'Yeni yapı kurar ya da kurulu yapıyı 2. seviyeye yükseltir.',
  repair: 'Baskın ya da tipide hasar gören yapıyı tamir eder.',
  craft: 'Atölyede ilaç, silah, alet ya da kapı tuzağı (bir baskında +2 savunma) yapar.',
  scout: 'Bir mekânın şimdiki stoklarını öğrenir.',
  spy: 'Bir rakip sığınağı gözetleyip savunma, stok ve gece yönelimi istihbaratı getirir.',
};
