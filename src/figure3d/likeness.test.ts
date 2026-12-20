import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ARCHETYPES, type ArchetypeId } from '@kusatma/rules';
import { FIGURE_LOOKS } from '../components/SurvivorFigure';
import { wearShader } from './avatars';
import {
  CHARACTER_LIKENESS,
  buildCollarLikenessGroup,
  buildGradeGlsl,
  buildHeadLikenessGroup,
  extractFaceFrame,
} from './likeness';

function meshCount(root: THREE.Object3D): number {
  let n = 0;
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) n++;
  });
  return n;
}

describe('portre-uyumlu 3B karakter tiplemesi (likeness)', () => {
  it('10 arketipin tamamı için cinsiyet uyumlu tipleme tanımı ve çok parçalı 3B kafa/yaka grupları üretilir', () => {
    const ids = Object.keys(ARCHETYPES) as ArchetypeId[];
    expect(ids.length).toBe(10);
    for (const id of ids) {
      const spec = CHARACTER_LIKENESS[id];
      expect(spec, id).toBeTruthy();
      expect(spec.sex, id).toBe(FIGURE_LOOKS[id].sex);
      const frame = extractFaceFrame(
        new THREE.Vector3(0, 1.55, 0),
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(1, 0, 0),
        spec.sex,
        () => null,
      );
      const head = buildHeadLikenessGroup(id, frame);
      expect(meshCount(head), `${id} head meshes`).toBeGreaterThan(0);
      const collar = buildCollarLikenessGroup(id, 0.45);
      expect(collar, `${id} collar`).toBeTruthy();
      expect(meshCount(collar!), `${id} collar meshes`).toBeGreaterThan(0);
    }
  });

  it('portrelerdeki belirgin sima imzaları (Hasan ak sakal, Tüccar kasket/sakal, Mühendis gözlük/fener) 3B gruplarda yer alır', () => {
    const maleFrame = extractFaceFrame(
      new THREE.Vector3(),
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(1, 0, 0),
      'm',
      () => null,
    );
    const femaleFrame = extractFaceFrame(
      new THREE.Vector3(),
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(1, 0, 0),
      'f',
      () => null,
    );

    // Hasan (retiree): gür ak sakal + gümüş saç + yüksek saç ağartma
    expect(CHARACTER_LIKENESS.retiree.beard).toBe('elderFull');
    expect(CHARACTER_LIKENESS.retiree.grade.hairSilver).toBeGreaterThan(0.85);
    const hasanHead = buildHeadLikenessGroup('retiree', maleFrame);
    expect(hasanHead.getObjectByName('likenessBeard')).toBeTruthy();
    expect(hasanHead.getObjectByName('likenessHair')).toBeTruthy();
    expect(meshCount(hasanHead.getObjectByName('likenessBeard')!)).toBeGreaterThanOrEqual(8);

    // Tüccar (merchant): yün kasket + kırçıllı tam sakal
    const merchantHead = buildHeadLikenessGroup('merchant', maleFrame);
    expect(merchantHead.getObjectByName('likenessFlatcap')).toBeTruthy();
    expect(merchantHead.getObjectByName('likenessBeard')).toBeTruthy();

    // Mühendis (engineer): dikdörtgen gözlük + üst kayışlı kafa feneri + arkadan toplu saç
    const engHead = buildHeadLikenessGroup('engineer', femaleFrame);
    expect(engHead.getObjectByName('likenessGlasses')).toBeTruthy();
    expect(engHead.getObjectByName('likenessHeadlamp')).toBeTruthy();
    expect(engHead.getObjectByName('likenessHair')).toBeTruthy();

    // Tamirci & Gazi & Atlet: sakal/kirli sakal katmanı
    for (const id of ['mechanic', 'veteran', 'athlete'] as const) {
      expect(buildHeadLikenessGroup(id, maleFrame).getObjectByName('likenessBeard'), id).toBeTruthy();
    }
  });

  it('yüz kemiklerinden gerçek göz ve dudak koordinatlarını okur', () => {
    const headPos = new THREE.Vector3(0, 1.58, 0);
    const bones = new Map<string, THREE.Object3D>();
    const put = (name: string, x: number, y: number, z: number) => {
      const o = new THREE.Object3D();
      o.position.set(headPos.x + x, headPos.y + y, headPos.z + z);
      o.updateMatrixWorld(true);
      bones.set(name, o);
    };
    put('Bip01_LEye', 0.033, 0.1, 0.088);
    put('Bip01_REye', -0.033, 0.1, 0.088);
    put('Bip01_MUpperLip', 0, 0.034, 0.126);

    const frame = extractFaceFrame(
      headPos,
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(1, 0, 0),
      'm',
      (n) => bones.get(n) ?? null,
    );
    expect(frame.eyeX).toBeCloseTo(0.033, 4);
    expect(frame.eyeY).toBeCloseTo(0.1, 4);
    expect(frame.upperLipZ).toBeCloseTo(0.126, 4);
  });

  it('gölgelendirici renk uyarlaması (wearShader + grade) saç ağartma ve giysi tonu enjekte eder', () => {
    const headShader = {
      vertexShader: THREE.ShaderLib.standard.vertexShader,
      fragmentShader: THREE.ShaderLib.standard.fragmentShader,
    };
    wearShader(headShader, 0.5, 'head', CHARACTER_LIKENESS.retiree.grade);
    expect(headShader.fragmentShader).toContain('silverK');
    expect(headShader.fragmentShader).toContain('diffuseColor.rgb = c;');

    const bodyShader = {
      vertexShader: THREE.ShaderLib.standard.vertexShader,
      fragmentShader: THREE.ShaderLib.standard.fragmentShader,
    };
    wearShader(bodyShader, 1, 'body', CHARACTER_LIKENESS.doctor.grade);
    expect(bodyShader.fragmentShader).toContain('targetCoat');
    expect(buildGradeGlsl('body', undefined)).toBe('');
  });
});
