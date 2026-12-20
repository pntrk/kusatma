// Eski sürümün 3B gerçek insan figürlerini (Rocketbox + hareket yakalama) v2 kişileriyle kullanır.
import type { Character } from '@kusatma/rules';
import { useMemo } from 'react';
import { SurvivorActorFigure } from '../../src/components/SurvivorFigure';
import type { ActorGait, ActorPose } from '../../src/components/LivingActors';
import { CHARACTER_LIKENESS } from '../../src/figure3d/likeness';
import type { Person } from '../rules/types';

function shim(p: Person, opts: { out?: boolean; armed?: boolean }): Character {
  return {
    id: p.id,
    name: p.name,
    archetype: p.id,
    age: CHARACTER_LIKENESS[p.id]?.age ?? 40,
    joinedDay: 1,
    status: 'active',
    traits: [],
    backstory: '',
    hunger: 0,
    thirst: 0,
    fatigue: p.tired ? 70 : 0,
    health: p.health,
    morale: p.morale,
    wound: p.injury,
    illness: p.sick ? 1 : 0,
    specialCondition: 'none',
    brokenDays: 0,
    equipment: { weapon: opts.armed ? 'pistol' : 'none', armor: 'none', tool: opts.out ? 'flashlight' : 'none', pack: opts.out ? 'tacticalPack' : 'none' },
    orders: { day: { kind: 'rest' }, night: opts.out ? ({ kind: 'scavenge' } as Character['orders']['night']) : { kind: 'sleep' }, eat: 'auto', medicine: 'auto' },
  } as Character;
}

export function gaitOf(p: Person): ActorGait {
  if (p.injury || p.health < 40) return 'limp';
  if (p.sick) return 'shiver';
  if (p.tired || p.morale < 30) return 'slouch';
  return 'normal';
}

export function Figure({
  person,
  pose,
  winter,
  out,
  armed,
  gait,
}: {
  person: Person;
  pose: ActorPose;
  winter: boolean;
  out?: boolean;
  armed?: boolean;
  gait?: ActorGait;
}) {
  const character = useMemo(
    () => shim(person, { out, armed }),
    // Kişinin görünüşünü etkileyen alanlar değişince yeniden kurulur.
    [person.id, person.injury, person.sick, person.health, person.morale, person.tired, out, armed], // eslint-disable-line react-hooks/exhaustive-deps
  );
  return <SurvivorActorFigure character={character} pose={pose} gait={gait ?? gaitOf(person)} winter={winter} indoorCalm={!out} />;
}
