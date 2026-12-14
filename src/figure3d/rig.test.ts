import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildRig } from './rig';
import { FIGURE_LOOKS } from '../components/SurvivorFigure';

describe('3B figür modeli', () => {
  it('her arketip gerçek boyda, ayakları zeminde ve yeterince az çizim çağrısıyla kurulur', () => {
    for (const [id, look] of Object.entries(FIGURE_LOOKS)) {
      for (const winter of [false, true]) {
        const r = buildRig({ look, winter, pack: true, longGun: true, armor: false, wound: 2, ill: true });
        r.group.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(r.group);
        const h = box.max.y - box.min.y;
        // Kadın ~1.63, erkek ~1.75 m (saç/bere payı ile)
        expect(h, id).toBeGreaterThan(r.height * 0.95);
        expect(h, id).toBeLessThan(r.height * 1.08);
        expect(Math.abs(box.min.y), id).toBeLessThan(0.02);
        let meshes = 0;
        r.group.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) meshes++;
        });
        expect(meshes, id).toBeLessThan(55);
        r.dispose();
      }
    }
  });

  it('kadın ve erkek figürleri portredeki cinsiyetle aynı boy farkını taşır', () => {
    const f = buildRig({ look: FIGURE_LOOKS.doctor, winter: false, pack: false, longGun: false, armor: false, wound: 0, ill: false });
    const m = buildRig({ look: FIGURE_LOOKS.mechanic, winter: false, pack: false, longGun: false, armor: false, wound: 0, ill: false });
    expect(m.height).toBeGreaterThan(f.height);
  });
});
