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
import type { Job, LocationId, NeighborShelter, PersonId, Resource, StructureId } from '../rules/types';
import { phaseOf } from '../rules/content';

export const SCENE_W = 1376;
export const SCENE_H = 768;

export const shelterArt = (day: number) => (phaseOf(day) === 'winter' ? shelterWinter : shelterAutumn);
export const mapArt = (day: number) => (phaseOf(day) === 'winter' ? mapWinter : mapAutumn);
export const ART = { endingHope, endingSilence, chapterWinter, chapterRaid, chapterFront };

export const portrait = (id: PersonId) => `/art/characters/${id}.jpg`;
export const locationArt = (id: LocationId) => `/art/locations/${id}.jpg`;

export const RES_LABEL: Record<Resource, string> = { food: 'Yiyecek', water: 'Su', fuel: 'Yakıt', meds: 'İlaç', parts: 'Parça' };

export const STRUCTURE_ART: Record<StructureId, string> = {
  stove: '/art/structures/stove.jpg',
  filter: '/art/structures/waterFilter.jpg',
  door: '/art/structures/steelDoor.jpg',
  garden: '/art/structures/garden.jpg',
  workshop: '/art/structures/workbench.jpg',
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
};

/** Sığınak kesitinde işe göre durulan yer (görselin yüzdesi; y = ayak hizası). */
export function spotFor(job: Job | 'guard' | 'out'): [number, number] {
  if (job === 'guard') return [58, 79];
  if (job === 'out') return [62.5, 55];
  switch (job.kind) {
    case 'rest':
      return [67, 80];
    case 'chores':
      return [84, 79];
    case 'build':
    case 'craft':
      return [13, 80];
    case 'care':
      return [27, 80];
    case 'comfort':
      return [33, 80];
    case 'scout':
      return [62.5, 55];
  }
}

export const JOB_LABEL: Record<Job['kind'], string> = {
  rest: 'Dinlen',
  chores: 'Ev işi',
  care: 'Bakım',
  comfort: 'Teselli',
  build: 'Yapı',
  craft: 'Atölye',
  scout: 'Keşif',
};
export const JOB_HINT: Record<Job['kind'], string> = {
  rest: 'Sağlık +7, moral +5. Yaralar daha hızlı kapanır.',
  chores: 'Su taşır (+2, filtreyle +3); bahçe varsa +1 yiyecek.',
  care: 'Yaralıyı ve hastayı iyileştirir; herkese biraz sağlık.',
  comfort: 'En umutsuz kişiyle bütün gün konuşur: onun morali +6 (bakım becerisi başına +4 daha), aralarındaki bağ güçlenir.',
  build: 'Bir yapıya emek verir. Bitince parça harcanır.',
  craft: 'Atölyede ilaç, silah ya da alet yapar.',
  scout: 'Bir mekânın şimdiki stoklarını öğrenir.',
};
