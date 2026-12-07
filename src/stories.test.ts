import { ARCHETYPES, LOCATION_IDS, type ArchetypeId } from '@kusatma/rules';
import { describe, expect, it } from 'vitest';
import { SceneSim } from './scene/engine';
import { prologueSceneSpec, storySceneSpec } from './scene/prologueScene';
import { CHARACTER_STORIES, PROLOGUE } from './stories';
import { sceneDuration } from './components/Prologue';

describe('hikâyeler', () => {
  it('her karakterin üç bölümlük hikâyesi ve geçerli bir yeri var', () => {
    for (const id of Object.keys(ARCHETYPES) as ArchetypeId[]) {
      const s = CHARACTER_STORIES[id];
      expect(s, id).toBeDefined();
      expect(s.chapters).toHaveLength(3);
      expect(LOCATION_IDS).toContain(s.place);
      for (const ch of s.chapters) expect(ch.text.length).toBeGreaterThan(40);
      expect(s.hook.length).toBeLessThan(90);
    }
  });

  it('önsöz sahneleri benzetimde hatasız çalışır ve makul sürer', () => {
    expect(PROLOGUE).toHaveLength(6);
    for (const scene of PROLOGUE) {
      const sim = new SceneSim(prologueSceneSpec(scene.id), 'full', () => 0.5);
      sim.setViewport(800, 450);
      for (let i = 0; i < 120; i++) sim.step(1 / 30);
      const ms = sceneDuration(scene);
      expect(ms).toBeGreaterThan(5000);
      expect(ms).toBeLessThan(13000);
    }
    for (const mood of ['rain', 'snow', 'ash', 'fire', 'night'] as const) {
      const sim = new SceneSim(storySceneSpec(mood), 'reduced', () => 0.3);
      sim.setViewport(400, 300);
      for (let i = 0; i < 60; i++) sim.step(1 / 30);
    }
  });
});
