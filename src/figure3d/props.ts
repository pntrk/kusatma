// Görev eşyaları: elde tutulan basit, gerçek ölçülü 3B nesneler (çekiç, tencere, bidon...).
// Eşya çerçevesi: Y yukarı (dik eşyalar) ya da çekiç başı yönü, Z sap/ileri yönü. Elde duruşu PropMode belirler.
import * as THREE from 'three';
import type { ActorPose } from '../components/LivingActors';

/**
 * Eşyanın dünyada nasıl durduğu (her karede el kemiğinin yönünden bağımsız hesaplanır):
 * - upright: yerçekimiyle dik (bardak, şişe, kase, bidon, kutu). tilt 'mouth': el ağza yaklaşınca
 *   içmek için ağzı yüze eğilir; 'pour': ara ara öne eğilip döker (sulama kabı); out: bacağa
 *   değmesin diye dışa kayma (m).
 * - fist: yumrukta kavranan sap. Sap, ön kola dik ve başparmak yönündedir; wrist ile bileğin
 *   öne kırılması (rad) eklenir. Eşyanın Z ekseni sap, Y ekseni çekiç başı/kepçe ağzı yönüdür.
 * - broom: sap elden öndeki yere uzanır, fırça yere yatay basar.
 * - hand: elin kendi ekseninde (silah, baston).
 */
export type PropMode =
  | { kind: 'upright'; tilt?: 'mouth' | 'pour'; out?: number }
  | { kind: 'fist'; wrist: number }
  | { kind: 'broom' }
  | { kind: 'hand' };

export interface PropSet {
  right: THREE.Object3D | null;
  left: THREE.Object3D | null;
  rightMode: PropMode;
  leftMode: PropMode;
  dispose: () => void;
}

/**
 * Gece keşfi duruşlarında elde ne olduğu: hareket ederken ve çömelirken el feneri (nöbetteki gibi),
 * kapı zorlarken levye; arama ve kapı dinlemede iki el de serbest.
 */
function propPose(pose: ActorPose): ActorPose | null {
  switch (pose) {
    case 'run':
    case 'sneak':
    case 'crouch':
      return 'guard';
    case 'forceDoor':
      return 'scavenge';
    case 'search':
    case 'searchLow':
    case 'listen':
    case 'knock':
      return null;
    default:
      return pose;
  }
}

export function buildProps(rawPose: ActorPose, longGun: boolean, cane: boolean): PropSet {
  const pose = propPose(rawPose);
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
  let rightMode: PropMode = { kind: 'hand' };
  let leftMode: PropMode = { kind: 'hand' };
  // Z ekseni boyunca uzanan silindir (sap)
  const rod = (r0: number, r1: number, len: number, seg = 8) => new THREE.CylinderGeometry(r0, r1, len, seg).rotateX(Math.PI / 2);

  switch (pose) {
    case 'craft': {
      // Marangoz çekici: 33 cm ahşap sap, 12 cm çelik baş; sap yumruktan öne, baş dik (vuruş yüzü aşağı)
      const g = new THREE.Group();
      add(g, rod(0.013, 0.015, 0.33), wood(), 0, 0, 0.1);
      add(g, new THREE.BoxGeometry(0.028, 0.12, 0.03), steel(), 0, -0.01, 0.25);
      add(g, new THREE.CylinderGeometry(0.017, 0.017, 0.02, 10), steel(), 0, -0.075, 0.25);
      right = g;
      rightMode = { kind: 'fist', wrist: 0.6 };
      break;
    }
    case 'cook': {
      // Kepçe: sap yumruktan öne-aşağı, kepçe ağzı yukarı bakar (tencere ocakta durur, elde taşınmaz)
      const ladle = new THREE.Group();
      add(ladle, rod(0.006, 0.006, 0.3, 6), steel(), 0, 0, 0.12);
      add(ladle, new THREE.SphereGeometry(0.035, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), steel(), 0, 0.02, 0.28);
      right = ladle;
      rightMode = { kind: 'fist', wrist: 1.25 };
      break;
    }
    case 'garden': {
      const can = new THREE.Group();
      add(can, new THREE.CylinderGeometry(0.06, 0.07, 0.18, 12), m('#56625a', 0.6, 0.3), 0, -0.1, 0.02);
      const spout = add(can, new THREE.CylinderGeometry(0.008, 0.014, 0.22, 6), m('#56625a', 0.6, 0.3), 0, -0.07, 0.15);
      spout.rotation.x = 1.0;
      add(can, new THREE.TorusGeometry(0.05, 0.007, 5, 10, Math.PI).rotateY(Math.PI / 2), m('#46514a', 0.6, 0.3), 0, -0.01, 0.02);
      right = can;
      rightMode = { kind: 'upright', tilt: 'pour' };
      break;
    }
    case 'radio': {
      // Telsiz el cihazı kulakta: boyu ön kol doğrultusunda, anten yukarıda
      const hs = new THREE.Group();
      add(hs, new THREE.BoxGeometry(0.05, 0.03, 0.13), m('#2b2a28', 0.5), 0, 0, 0.02);
      add(hs, rod(0.003, 0.004, 0.1, 5), m('#1c1b1a', 0.5), 0.012, 0, 0.13);
      right = hs;
      rightMode = { kind: 'fist', wrist: Math.PI / 2 };
      break;
    }
    case 'treat': {
      const roll = new THREE.Group();
      add(roll, new THREE.CylinderGeometry(0.025, 0.025, 0.06, 10).rotateZ(Math.PI / 2), m('#e4ddd0', 0.95), 0, 0, 0.02);
      right = roll;
      rightMode = { kind: 'fist', wrist: 0.3 };
      const kit = new THREE.Group();
      add(kit, new THREE.BoxGeometry(0.2, 0.1, 0.12), m('#b7ae9e', 0.7), 0, -0.02, 0.03);
      add(kit, new THREE.BoxGeometry(0.07, 0.018, 0.122), m('#8a2a22', 0.7), 0, -0.02, 0.03);
      add(kit, new THREE.BoxGeometry(0.018, 0.07, 0.122), m('#8a2a22', 0.7), 0, -0.02, 0.03);
      left = kit;
      leftMode = { kind: 'upright' };
      break;
    }
    case 'warm': {
      // Sıcak çay bardağı/kupa: dik tutulur, ağza gelince eğilir
      const mug = new THREE.Group();
      add(mug, new THREE.CylinderGeometry(0.036, 0.032, 0.095, 14), m('#8e867b', 0.55), 0, 0.01, 0.02);
      add(mug, new THREE.CircleGeometry(0.032, 12).rotateX(-Math.PI / 2), m('#5a3a22', 0.4), 0, 0.05, 0.02);
      add(mug, new THREE.TorusGeometry(0.022, 0.007, 6, 10).rotateY(Math.PI / 2), m('#8e867b', 0.55), 0, 0.01, -0.025);
      right = mug;
      rightMode = { kind: 'upright', tilt: 'mouth' };
      break;
    }
    case 'guard': {
      const g = new THREE.Group();
      if (longGun) {
        add(g, new THREE.BoxGeometry(0.035, 0.05, 0.28), m('#4b3524', 0.6), 0, -0.01, -0.12);
        add(g, new THREE.CylinderGeometry(0.011, 0.011, 0.62, 6).rotateX(Math.PI / 2), m('#262523', 0.4, 0.5), 0, 0.01, 0.3);
        add(g, new THREE.BoxGeometry(0.03, 0.05, 0.16), m('#2e2c2a', 0.5, 0.4), 0, 0.0, 0.08);
        // Nöbette tüfek "aşağıda hazır": kabzadan tutulur, namlu öne-aşağı (sallanmaz)
        rightMode = { kind: 'fist', wrist: 0.55 };
      } else {
        add(g, new THREE.CylinderGeometry(0.018, 0.016, 0.17, 10).rotateX(Math.PI / 2), m('#2f2d2b', 0.4, 0.5), 0, -0.01, 0.07);
        add(g, new THREE.CircleGeometry(0.016, 12), m('#fff6dc', 0.25, 0, '#ffe8b8'), 0, -0.01, 0.156);
        // Hacimsel 3B el feneri ışık konisi (yarı saydam toplamsal huzme, gölge düşürmez)
        const coneGeo = new THREE.ConeGeometry(0.115, 0.56, 16, 1, true);
        coneGeo.rotateX(-Math.PI / 2);
        geos.push(coneGeo);
        const coneMat = new THREE.MeshBasicMaterial({
          color: '#ffefc2',
          transparent: true,
          opacity: 0.13,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        mats.push(coneMat);
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.set(0, -0.01, 0.436);
        cone.userData.noShadow = true;
        g.add(cone);
        // El feneri öne ve biraz aşağı, yere ışık tutar
        rightMode = { kind: 'fist', wrist: 0.35 };
      }
      right = g;
      break;
    }
    case 'scavenge': {
      // Levye: sap ön kolun uzantısı gibi öne-aşağı, kanca ucu aşağı
      const bar = new THREE.Group();
      add(bar, rod(0.009, 0.009, 0.5, 6), m('#4a4845', 0.5, 0.6), 0, 0, 0.14);
      const hook = add(bar, new THREE.TorusGeometry(0.025, 0.009, 5, 8, Math.PI), m('#4a4845', 0.5, 0.6), 0, -0.025, 0.39);
      hook.rotation.y = Math.PI / 2;
      right = bar;
      rightMode = { kind: 'fist', wrist: 1.0 };
      break;
    }
    case 'eat': {
      const bowl = new THREE.Group();
      add(bowl, new THREE.SphereGeometry(0.065, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m('#5e574f', 0.6), 0, 0.03, 0.02);
      add(bowl, new THREE.CircleGeometry(0.06, 14).rotateX(-Math.PI / 2), m('#a87443', 0.7), 0, 0.022, 0.02);
      left = bowl;
      leftMode = { kind: 'upright' };
      const spoon = new THREE.Group();
      add(spoon, new THREE.BoxGeometry(0.008, 0.004, 0.13), steel(), 0, 0, 0.06);
      add(spoon, new THREE.SphereGeometry(0.014, 8, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), steel(), 0, 0.004, 0.13);
      right = spoon;
      rightMode = { kind: 'fist', wrist: 1.2 };
      break;
    }
    case 'drink': {
      // Su şişesi: dik tutulur (su dökülmez); ağza gelince eğilir
      const bottle = new THREE.Group();
      const b = add(bottle, new THREE.CylinderGeometry(0.032, 0.032, 0.21, 12), m('#7d8c92', 0.25), 0, 0.02, 0.02);
      (b.material as THREE.MeshStandardMaterial).transparent = true;
      (b.material as THREE.MeshStandardMaterial).opacity = 0.82;
      add(bottle, new THREE.CylinderGeometry(0.014, 0.022, 0.035, 10), m('#7d8c92', 0.25), 0, 0.14, 0.02);
      add(bottle, new THREE.CylinderGeometry(0.014, 0.014, 0.02, 8), m('#2e5f8a', 0.5), 0, 0.165, 0.02);
      right = bottle;
      rightMode = { kind: 'upright', tilt: 'mouth' };
      break;
    }
    case 'water': {
      // 20 litrelik bidon: sapından tutulur, yerçekimiyle dik sarkar
      const can = new THREE.Group();
      add(can, new THREE.BoxGeometry(0.13, 0.32, 0.24), m('#4c5f6b', 0.55), 0, -0.2, 0.0);
      add(can, new THREE.CylinderGeometry(0.018, 0.018, 0.03, 8), m('#a85c45', 0.6), 0, -0.025, 0.08);
      add(can, rod(0.012, 0.012, 0.1, 6), m('#3e4f59', 0.6), 0, -0.01, 0);
      right = can;
      rightMode = { kind: 'upright', tilt: 'pour', out: 0.09 };
      break;
    }
    case 'clearPanels': {
      // Süpürge: sap elden öndeki yere uzanır (boyu her karede ayarlanır), fırça yere yatay basar
      const broom = new THREE.Group();
      const handle = add(broom, rod(0.012, 0.012, 1, 6), wood(), 0, 0, 0.5);
      handle.name = 'broomHandle';
      const head = new THREE.Group();
      head.name = 'broomHead';
      add(head, new THREE.BoxGeometry(0.3, 0.04, 0.06), m('#4a3d2e', 0.9), 0, 0.03, 0);
      add(head, new THREE.BoxGeometry(0.28, 0.035, 0.05), m('#2f2a24', 0.95), 0, 0.0, 0);
      broom.add(head);
      right = broom;
      rightMode = { kind: 'broom' };
      break;
    }
    default:
      break;
  }
  // Koşarken ya da çömelirken baston taşınmaz; arama/dinlemede eller serbest kalır
  if (!right && cane && pose !== null && rawPose !== 'run' && rawPose !== 'crouch' && rawPose !== 'sneak') {
    const c = new THREE.Group();
    add(c, new THREE.CylinderGeometry(0.011, 0.011, 0.88, 6), m('#43382e', 0.7), 0, -0.44, 0.03);
    add(c, new THREE.TorusGeometry(0.035, 0.011, 5, 10, Math.PI), m('#645648', 0.7), 0.035, 0.0, 0.03);
    right = c;
  }
  return {
    right,
    left,
    rightMode,
    leftMode,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((x) => x.dispose());
    },
  };
}
