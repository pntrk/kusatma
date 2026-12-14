// Görev eşyaları: elde tutulan basit, gerçek ölçülü 3B nesneler (çekiç, tencere, bidon...).
// El yerel ekseninde: parmaklar -Y'ye uzanır, yumruktan geçen sap Z ekseni boyuncadır.
import * as THREE from 'three';
import type { ActorPose } from '../components/LivingActors';

export interface PropSet {
  right: THREE.Object3D | null;
  left: THREE.Object3D | null;
  dispose: () => void;
}

export function buildProps(pose: ActorPose, longGun: boolean, cane: boolean): PropSet {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const m = (color: THREE.ColorRepresentation, rough = 0.7, metal = 0, emissive?: THREE.ColorRepresentation) => {
    const x = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    if (emissive) {
      x.emissive = new THREE.Color(emissive);
      x.emissiveIntensity = 1.6;
    }
    mats.push(x);
    return x;
  };
  const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    geos.push(g);
    const me = new THREE.Mesh(g, mat);
    me.position.set(x, y, z);
    parent.add(me);
    return me;
  };
  const wood = () => m('#6b5238', 0.85);
  const steel = () => m('#77746f', 0.45, 0.6);
  let right: THREE.Object3D | null = null;
  let left: THREE.Object3D | null = null;

  switch (pose) {
    case 'craft': {
      const g = new THREE.Group();
      add(g, new THREE.CylinderGeometry(0.011, 0.013, 0.3, 8).rotateX(Math.PI / 2), wood(), 0, 0, 0.08);
      add(g, new THREE.BoxGeometry(0.03, 0.1, 0.03), steel(), 0, 0.02, 0.22);
      right = g;
      break;
    }
    case 'cook': {
      const ladle = new THREE.Group();
      add(ladle, new THREE.CylinderGeometry(0.006, 0.006, 0.3, 6), steel(), 0, -0.12, 0.02);
      add(ladle, new THREE.SphereGeometry(0.03, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), steel(), 0, -0.27, 0.02);
      right = ladle;
      const pot = new THREE.Group();
      add(pot, new THREE.CylinderGeometry(0.1, 0.09, 0.1, 16, 1, true), m('#3b3936', 0.5, 0.5), 0, -0.03, 0.17);
      add(pot, new THREE.CircleGeometry(0.095, 16).rotateX(-Math.PI / 2), m('#9c6a3c', 0.6), 0, 0.0, 0.17);
      add(pot, new THREE.CylinderGeometry(0.008, 0.008, 0.12, 6).rotateX(Math.PI / 2), m('#1f1e1c', 0.6), 0, 0, 0.04);
      left = pot;
      break;
    }
    case 'garden': {
      const can = new THREE.Group();
      add(can, new THREE.CylinderGeometry(0.06, 0.07, 0.16, 12), m('#56625a', 0.6, 0.3), 0, -0.08, 0.05);
      const spout = add(can, new THREE.CylinderGeometry(0.008, 0.014, 0.2, 6), m('#56625a', 0.6, 0.3), 0, -0.06, 0.16);
      spout.rotation.x = 1.0;
      right = can;
      break;
    }
    case 'radio': {
      const hs = new THREE.Group();
      add(hs, new THREE.BoxGeometry(0.035, 0.12, 0.03), m('#2b2a28', 0.5), 0, -0.02, 0.02);
      add(hs, new THREE.CylinderGeometry(0.003, 0.003, 0.09, 4), m('#1c1b1a', 0.5), 0.01, 0.07, 0.02);
      left = hs;
      break;
    }
    case 'treat': {
      const roll = new THREE.Group();
      add(roll, new THREE.CylinderGeometry(0.022, 0.022, 0.06, 10).rotateZ(Math.PI / 2), m('#e4ddd0', 0.95), 0, -0.02, 0.03);
      right = roll;
      const kit = new THREE.Group();
      add(kit, new THREE.BoxGeometry(0.16, 0.1, 0.06), m('#b7ae9e', 0.7), 0, -0.04, 0.05);
      add(kit, new THREE.BoxGeometry(0.06, 0.016, 0.062), m('#8a2a22', 0.7), 0, -0.04, 0.05);
      add(kit, new THREE.BoxGeometry(0.016, 0.06, 0.062), m('#8a2a22', 0.7), 0, -0.04, 0.05);
      left = kit;
      break;
    }
    case 'warm': {
      const mug = new THREE.Group();
      add(mug, new THREE.CylinderGeometry(0.035, 0.032, 0.09, 12), m('#8e867b', 0.55), 0.03, 0.0, 0.05);
      add(mug, new THREE.TorusGeometry(0.022, 0.007, 6, 10).rotateY(Math.PI / 2), m('#8e867b', 0.55), -0.01, 0.0, 0.05);
      right = mug;
      break;
    }
    case 'guard': {
      const g = new THREE.Group();
      if (longGun) {
        add(g, new THREE.BoxGeometry(0.035, 0.05, 0.28), m('#4b3524', 0.6), 0, -0.01, -0.12);
        add(g, new THREE.CylinderGeometry(0.011, 0.011, 0.62, 6).rotateX(Math.PI / 2), m('#262523', 0.4, 0.5), 0, 0.01, 0.3);
        add(g, new THREE.BoxGeometry(0.03, 0.05, 0.16), m('#2e2c2a', 0.5, 0.4), 0, 0.0, 0.08);
        g.rotation.set(-0.15, 0.55, 0);
      } else {
        add(g, new THREE.CylinderGeometry(0.018, 0.016, 0.17, 10).rotateX(Math.PI / 2), m('#2f2d2b', 0.4, 0.5), 0, -0.01, 0.07);
        add(g, new THREE.CircleGeometry(0.016, 10), m('#fff3d6', 0.3, 0, '#ffe7b8'), 0, -0.01, 0.156);
        g.rotation.x = 0.2;
      }
      right = g;
      break;
    }
    case 'scavenge': {
      const bar = new THREE.Group();
      add(bar, new THREE.CylinderGeometry(0.009, 0.009, 0.5, 6).rotateX(Math.PI / 2), m('#4a4845', 0.5, 0.6), 0, 0, 0.14);
      const hook = add(bar, new THREE.TorusGeometry(0.025, 0.009, 5, 8, Math.PI), m('#4a4845', 0.5, 0.6), 0, 0.02, 0.39);
      hook.rotation.y = Math.PI / 2;
      right = bar;
      break;
    }
    case 'eat': {
      const bowl = new THREE.Group();
      add(bowl, new THREE.SphereGeometry(0.065, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m('#5e574f', 0.6), 0, 0.03, 0.06);
      add(bowl, new THREE.CircleGeometry(0.06, 14).rotateX(-Math.PI / 2), m('#a87443', 0.7), 0, 0.022, 0.06);
      left = bowl;
      const spoon = new THREE.Group();
      add(spoon, new THREE.BoxGeometry(0.008, 0.004, 0.13), steel(), 0, 0, 0.06);
      right = spoon;
      break;
    }
    case 'drink': {
      const bottle = new THREE.Group();
      const b = add(bottle, new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10), m('#7d8c92', 0.25), 0, -0.02, 0.03);
      (b.material as THREE.MeshStandardMaterial).transparent = true;
      (b.material as THREE.MeshStandardMaterial).opacity = 0.82;
      add(bottle, new THREE.CylinderGeometry(0.014, 0.014, 0.03, 8), m('#2e5f8a', 0.5), 0, 0.095, 0.03);
      right = bottle;
      break;
    }
    case 'water': {
      const can = new THREE.Group();
      add(can, new THREE.BoxGeometry(0.11, 0.3, 0.22), m('#4c5f6b', 0.55), 0, -0.17, 0.0);
      add(can, new THREE.CylinderGeometry(0.018, 0.018, 0.03, 8), m('#a85c45', 0.6), 0, -0.01, 0.08);
      right = can;
      break;
    }
    case 'clearPanels': {
      const broom = new THREE.Group();
      add(broom, new THREE.CylinderGeometry(0.012, 0.012, 1.15, 6).rotateX(Math.PI / 2), wood(), 0, 0, 0.12);
      const head = add(broom, new THREE.BoxGeometry(0.26, 0.07, 0.05), m('#3f3a34', 0.95), 0, 0, 0.72);
      head.rotation.x = 0.3;
      broom.rotation.x = 1.0;
      right = broom;
      break;
    }
    default:
      break;
  }
  if (!right && cane) {
    const c = new THREE.Group();
    add(c, new THREE.CylinderGeometry(0.011, 0.011, 0.88, 6), m('#43382e', 0.7), 0, -0.44, 0.03);
    add(c, new THREE.TorusGeometry(0.035, 0.011, 5, 10, Math.PI), m('#645648', 0.7), 0.035, 0.0, 0.03);
    right = c;
  }
  return {
    right,
    left,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((x) => x.dispose());
    },
  };
}
