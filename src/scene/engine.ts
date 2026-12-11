// Canlı sahne motoru: illüstrasyonun üstünde yağmur, kar, duman, kıvılcım,
// titreyen lambalar, toz, uzak bombardıman, kuşlar ve işaret fişekleri.
// Benzetim (SceneSim) çizimden ayrıdır; testler tuvalsiz çalışır.
// Tüm konumlar illüstrasyonun piksel uzayındadır (baseWidth genişliğinde).

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export type Rgb = readonly [number, number, number];

/**
 * stage: true ise x ve y, görselin değil sahnenin (görünen kutunun) 0..1 oranıdır.
 * Arayüz öğeleriyle (harita çapaları) hizalı efektler için; çözümleme görüntü boyutuna göre yapılır.
 */
export interface Anchor {
  x: number;
  y: number;
  stage?: boolean;
}

export interface LightSpec extends Anchor {
  /** Işık havuzunun yarıçapı (görsel pikseli). */
  radius: number;
  color: Rgb;
  /** 0..1 parlaklık. */
  power: number;
  /** 0..1 titreme miktarı. */
  flicker: number;
  /** Sarsıntıda sallanır (asılı lamba). */
  swing?: boolean;
}

export interface SmokeSpec extends Anchor {
  /** Saniyede çıkan duman topağı. */
  rate: number;
  size: number;
  rise: number;
  drift: number;
  life: number;
  /** 0..255 gri ton. */
  tone: number;
  alpha: number;
}

export interface EmberSpec extends Anchor {
  rate: number;
  spread: number;
  rise: number;
  life: number;
}

export interface DustSpec {
  rect: Rect;
  count: number;
  /** Varsayılan sıcak toz rengi; nehir parıltısı için soğuk renk. */
  color?: Rgb;
  /** Parıltı boyutu (görsel pikseli, varsayılan 3.2). */
  size?: number;
}

/** Dönen projektör ışığı. */
export interface BeamSpec extends Anchor {
  length: number;
  /** Işık konisinin açısı (radyan). */
  spread: number;
  /** Ortadaki yön (radyan, 0 = sağ, -π/2 = yukarı). */
  angle: number;
  /** Sağa sola tarama genliği (radyan). */
  sweep: number;
  /** Tarama hızı (radyan/sn). */
  speed: number;
  color: Rgb;
  alpha: number;
}

/** Çatışma: kısa patlamalar, iz mermileri ve duman. */
export interface BattleSpec extends Anchor {
  radius: number;
  /** 0..1 */
  intensity: number;
}

/** Damlayan su: arıtma, damıtma kazanı ve yağmur toplayıcı için. */
export interface DripSpec extends Anchor {
  /** Düşme mesafesi (görsel pikseli). */
  fall: number;
  /** Saniyede damla sayısı. */
  rate: number;
}

/** Telsiz sinyal halkası. */
export interface RadioWaveSpec extends Anchor {
  radius: number;
  color: Rgb;
}

/** Kırık tavan veya pencereden süzülen hacimsel ışık huzmesi (god-ray). */
export interface LightShaftSpec extends Anchor {
  widthTop: number;
  widthBottom: number;
  length: number;
  /** Eğim açısı (radyan, π/2 = tam aşağı). */
  angle: number;
  color: Rgb;
  alpha: number;
}

export type Precipitation = 'rain' | 'snow' | 'none';

export interface WeatherSpec {
  kind: Precipitation;
  /** 0..1 yoğunluk. */
  intensity: number;
  /** -1..1 rüzgâr (artı: sağa). */
  wind: number;
  /** Yağışın göründüğü açık alanlar. */
  regions: Rect[];
}

export interface ShellingSpec {
  /** 0..1: sarsıntılı patlamaların sıklığı. */
  intensity: number;
  /** Ufuktaki parlamaların çıktığı bant. */
  skyline: Rect;
  /** Sarsıntıda toz ve moloz dökülen tavan şeritleri. */
  ceilings: Rect[];
  /** Cephe çok yakın: sarsıntı daha sert, gecikme daha kısa. */
  near: boolean;
}

export interface SceneSpec {
  /** İllüstrasyonun piksel genişliği (konumlar bu ölçekte). */
  baseWidth: number;
  /** genişlik / yükseklik */
  aspect: number;
  weather: WeatherSpec;
  /** 0..1 gökte sürüklenen kül. */
  ash: number;
  lights: LightSpec[];
  smoke: SmokeSpec[];
  embers: EmberSpec[];
  dust: DustSpec[];
  shelling: ShellingSpec | null;
  /** 0..1 gökyüzünden geçen karga sürüsü olasılığı. */
  birds: number;
  /** 0..1 işaret fişeği olasılığı. */
  flares: number;
  /** Kuşların, fişeklerin ve bulutların gök bandı. */
  sky: Rect;
  /** 0..1 gökte sürüklenen bulut ve is örtüsü. */
  clouds: number;
  /** Bulut tonu: gökte açık gri (varsayılan), haritada koyu bulut gölgesi. */
  cloudTone?: number;
  beams?: BeamSpec[];
  battles?: BattleSpec[];
  drips?: DripSpec[];
  radioWaves?: RadioWaveSpec[];
  shafts?: LightShaftSpec[];
  mist?: Rect[];
}

export type SceneLevel = 'full' | 'reduced';

export interface Drop {
  x: number;
  y: number;
  v: number;
  len: number;
  region: number;
  /** Uzak katman: daha ince, kısa ve yavaş. */
  far: boolean;
}

export interface Cloud {
  x: number;
  y: number;
  r: number;
  v: number;
  alpha: number;
  tone: number;
}

export interface Flake {
  x: number;
  y: number;
  v: number;
  r: number;
  sway: number;
  freq: number;
  phase: number;
  region: number;
}

export interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r0: number;
  growth: number;
  age: number;
  life: number;
  tone: number;
  alpha: number;
}

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  /** ember: turuncu kor, ash: gökte kül, grit: tavandan dökülen ya da patlamada savrulan moloz. */
  kind: 'ember' | 'ash' | 'grit';
  /** Yerçekimi (moloz için). */
  g: number;
}

export interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  rect: number;
}

export interface Flash {
  x: number;
  y: number;
  age: number;
  life: number;
  size: number;
  strength: number;
}

export interface Bird {
  x: number;
  y: number;
  vx: number;
  span: number;
  flap: number;
  phase: number;
}

export interface Flare {
  x: number;
  y: number;
  age: number;
  life: number;
  sway: number;
}

export interface Tracer {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  age: number;
  life: number;
}

export interface WaterDrip {
  x: number;
  y0: number;
  fall: number;
  age: number;
  life: number;
}

export interface LightState {
  dip: number;
  phase: [number, number, number];
}

interface PendingImpact {
  at: number;
  strength: number;
}

const LEVEL_DENSITY: Record<SceneLevel, number> = { full: 1, reduced: 0.45 };

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function area(r: Rect): number {
  return Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0);
}

/** Tuval boyutu için "object-fit: cover" eşlemesi: görsel pikselinden tuval pikseline. */
export function coverTransform(
  width: number,
  height: number,
  baseWidth: number,
  aspect: number,
): { scale: number; offX: number; offY: number } {
  const baseHeight = baseWidth / aspect;
  const scale = Math.max(width / baseWidth, height / baseHeight);
  return {
    scale,
    offX: (width - baseWidth * scale) / 2,
    offY: (height - baseHeight * scale) / 2,
  };
}

function resolveAnchor<T extends Anchor>(a: T, w: number, h: number, base: number, aspect: number): T {
  if (!a.stage) return a;
  const m = coverTransform(w, h, base, aspect);
  return { ...a, x: (a.x * w - m.offX) / m.scale, y: (a.y * h - m.offY) / m.scale, stage: false };
}

/** Sahne oranıyla verilen çapaları, verilen görüntü boyutu için görsel pikseline çevirir. */
export function resolveSpec(spec: SceneSpec, width?: number, height?: number): SceneSpec {
  const base = spec.baseWidth;
  const w = width && width > 0 ? width : base;
  const h = height && height > 0 ? height : base / spec.aspect;
  const r = <T extends Anchor>(a: T) => resolveAnchor(a, w, h, base, spec.aspect);
  return {
    ...spec,
    lights: spec.lights.map(r),
    smoke: spec.smoke.map(r),
    embers: spec.embers.map(r),
    beams: spec.beams?.map(r),
    battles: spec.battles?.map(r),
    drips: spec.drips?.map(r),
    radioWaves: spec.radioWaves?.map(r),
    shafts: spec.shafts?.map(r),
  };
}

/** Lambanın o anki parlaklık çarpanı (yaklaşık 0.5..1.15). */
export function flickerValue(light: Pick<LightSpec, 'flicker'>, st: LightState, t: number): number {
  const [a, b, c] = st.phase;
  const n = 0.5 * Math.sin(t * 7.1 + a) + 0.3 * Math.sin(t * 13.7 + b) + 0.2 * Math.sin(t * 2.3 + c);
  const base = 1 + light.flicker * 0.12 * n;
  return st.dip > 0 ? base * 0.55 : base;
}

export class SceneSim {
  spec: SceneSpec;
  level: SceneLevel;
  rng: () => number;
  time = 0;
  drops: Drop[] = [];
  flakes: Flake[] = [];
  puffs: Puff[] = [];
  sparks: Spark[] = [];
  motes: Mote[] = [];
  flashes: Flash[] = [];
  birds: Bird[] = [];
  flares: Flare[] = [];
  clouds: Cloud[] = [];
  tracers: Tracer[] = [];
  waterDrips: WaterDrip[] = [];
  lightStates: LightState[] = [];
  /** Sarsıntıdan sonra lambaların sallanma genliği (0..1). */
  swing = 0;
  /** Son patlamanın kısa süreli ekran aydınlatması (0..1). */
  glare = 0;
  onShake: ((strength: number) => void) | null = null;
  private smokeAcc: number[] = [];
  private emberAcc: number[] = [];
  private battleAcc: number[] = [];
  private dripAcc: number[] = [];
  private raw: SceneSpec;
  private viewport: { w: number; h: number } | null = null;
  private ashAcc = 0;
  private nextShell = 0;
  private nextFlash = 0;
  private nextBirds = 0;
  private nextFlare = 0;
  private pending: PendingImpact[] = [];

  constructor(spec: SceneSpec, level: SceneLevel = 'full', rng: () => number = Math.random) {
    this.raw = spec;
    this.spec = resolveSpec(spec);
    this.level = level;
    this.rng = rng;
    this.nextShell = this.shellDelay() * 0.5;
    this.nextFlash = this.flashDelay() * 0.3;
    this.nextBirds = 6 + rng() * 14;
    this.nextFlare = 15 + rng() * 25;
    this.setSpec(spec, level);
  }

  get height(): number {
    return this.spec.baseWidth / this.spec.aspect;
  }

  private rand(a: number, b: number): number {
    return a + (b - a) * this.rng();
  }

  /** Görünen kutu boyutu: sahne oranlı çapalar buna göre görsel pikseline çevrilir. */
  setViewport(w: number, h: number): void {
    if (this.viewport && this.viewport.w === w && this.viewport.h === h) return;
    this.viewport = { w, h };
    this.spec = resolveSpec(this.raw, w, h);
  }

  setSpec(rawSpec: SceneSpec, level: SceneLevel = this.level): void {
    this.raw = rawSpec;
    const spec = resolveSpec(rawSpec, this.viewport?.w, this.viewport?.h);
    this.spec = spec;
    this.level = level;
    const d = LEVEL_DENSITY[level];
    const w = spec.weather;
    const rainTarget = w.kind === 'rain' ? Math.round(w.intensity * 260 * d) : 0;
    const snowTarget = w.kind === 'snow' ? Math.round(w.intensity * 150 * d) : 0;
    this.resize(this.drops, rainTarget, () => this.newDrop(true));
    this.resize(this.flakes, snowTarget, () => this.newFlake(true));
    this.resize(this.clouds, Math.round(spec.clouds * 7), () => this.newCloud(true));
    const moteTarget = spec.dust.reduce((s, x) => s + Math.round(x.count * d), 0);
    if (this.motes.length !== moteTarget) {
      this.motes = [];
      spec.dust.forEach((ds, i) => {
        for (let k = 0; k < Math.round(ds.count * d); k++) this.motes.push(this.newMote(i));
      });
    }
    while (this.lightStates.length < spec.lights.length) {
      this.lightStates.push({
        dip: 0,
        phase: [this.rand(0, 6.28), this.rand(0, 6.28), this.rand(0, 6.28)],
      });
    }
    this.lightStates.length = spec.lights.length;
    this.smokeAcc.length = spec.smoke.length;
    this.emberAcc.length = spec.embers.length;
    this.battleAcc.length = spec.battles?.length ?? 0;
    this.dripAcc.length = spec.drips?.length ?? 0;
  }

  private resize<T>(arr: T[], n: number, make: () => T): void {
    if (arr.length > n) arr.length = n;
    while (arr.length < n) arr.push(make());
  }

  private pickRegion(): number {
    const regions = this.spec.weather.regions;
    const total = regions.reduce((s, r) => s + area(r), 0);
    if (total <= 0) return 0;
    let x = this.rng() * total;
    for (let i = 0; i < regions.length; i++) {
      x -= area(regions[i]!);
      if (x <= 0) return i;
    }
    return regions.length - 1;
  }

  private newDrop(anywhere: boolean): Drop {
    const region = this.pickRegion();
    const r = this.spec.weather.regions[region] ?? { x0: 0, y0: 0, x1: this.spec.baseWidth, y1: this.height };
    const far = this.rng() < 0.5;
    const len = far ? this.rand(8, 14) : this.rand(16, 30);
    return {
      x: this.rand(r.x0, r.x1),
      y: anywhere ? this.rand(r.y0, r.y1) : r.y0 - len - this.rand(0, 40),
      v: far ? this.rand(560, 760) : this.rand(900, 1250),
      len,
      region,
      far,
    };
  }

  private newCloud(anywhere: boolean): Cloud {
    const sky = this.spec.sky;
    const dir = this.spec.weather.wind >= 0 ? 1 : -1;
    const r = this.rand(90, 170);
    return {
      x: anywhere ? this.rand(sky.x0, sky.x1) : dir > 0 ? sky.x0 - r : sky.x1 + r,
      y: this.rand(sky.y0 + 10, sky.y0 + (sky.y1 - sky.y0) * 0.6),
      r,
      v: dir * this.rand(5, 13) * (0.6 + Math.abs(this.spec.weather.wind)),
      alpha: this.rand(0.1, 0.2),
      tone: (this.spec.cloudTone ?? 72) + this.rand(-18, 18),
    };
  }

  private newFlake(anywhere: boolean): Flake {
    const region = this.pickRegion();
    const r = this.spec.weather.regions[region] ?? {
      x0: 0,
      y0: 0,
      x1: this.spec.baseWidth,
      y1: this.height,
    };
    return {
      x: this.rand(r.x0, r.x1),
      y: anywhere ? this.rand(r.y0, r.y1) : r.y0 - this.rand(2, 30),
      v: this.rand(22, 58),
      r: this.rand(0.8, 2.4),
      sway: this.rand(6, 22),
      freq: this.rand(0.3, 0.9),
      phase: this.rand(0, 6.28),
      region,
    };
  }

  private newMote(rect: number): Mote {
    const r = this.spec.dust[rect]!.rect;
    return {
      x: this.rand(r.x0, r.x1),
      y: this.rand(r.y0, r.y1),
      vx: this.rand(-5, 5),
      vy: this.rand(-4, 3),
      phase: this.rand(0, 6.28),
      rect,
    };
  }

  private shellDelay(): number {
    const s = this.spec.shelling;
    if (!s) return Infinity;
    const mean = 42 - 32 * Math.min(1, Math.max(0, s.intensity));
    return mean * this.rand(0.55, 1.45);
  }

  private flashDelay(): number {
    const s = this.spec.shelling;
    if (!s) return Infinity;
    const mean = 13 - 8 * Math.min(1, Math.max(0, s.intensity));
    return mean * this.rand(0.5, 1.5);
  }

  /** Ufukta bir patlama: ışık, sonra (impact ise) sarsıntı ve dökülen toz. */
  shell(impact: boolean): void {
    const s = this.spec.shelling;
    if (!s) return;
    const strength = impact ? (s.near ? 1 : 0.6) : 0.35;
    this.flashes.push({
      x: this.rand(s.skyline.x0, s.skyline.x1),
      y: this.rand(s.skyline.y0, s.skyline.y1),
      age: 0,
      life: impact ? 0.9 : 0.6,
      size: impact ? this.rand(150, 240) : this.rand(70, 130),
      strength,
    });
    // Patlamanın ardından yükselen kara duman ve savrulan moloz
    const f = this.flashes[this.flashes.length - 1]!;
    const puffs = impact ? 10 : 5;
    for (let i = 0; i < puffs; i++) {
      this.puffs.push({
        x: f.x + this.rand(-16, 16),
        y: f.y + this.rand(-8, 6),
        vx: this.rand(-8, 8) + this.spec.weather.wind * 10,
        vy: -this.rand(16, 36),
        r0: this.rand(12, 22) * (impact ? 1.25 : 0.85),
        growth: this.rand(9, 16),
        age: -this.rand(0, 0.45),
        life: this.rand(6, 9),
        tone: this.rand(28, 46),
        alpha: impact ? 0.55 : 0.36,
      });
    }
    if (impact) {
      for (let i = 0; i < 14; i++) {
        this.sparks.push({
          x: f.x,
          y: f.y,
          vx: this.rand(-70, 70),
          vy: -this.rand(60, 150),
          age: 0,
          life: this.rand(0.9, 1.6),
          size: this.rand(1.2, 2.4),
          kind: 'ash',
          g: 240,
        });
      }
    }
    if (impact) {
      this.glare = Math.max(this.glare, s.near ? 0.16 : 0.08);
      const delay = s.near ? this.rand(0.12, 0.3) : this.rand(0.45, 1.0);
      this.pending.push({ at: this.time + delay, strength });
    }
  }

  private impact(strength: number): void {
    const s = this.spec.shelling;
    if (!s) return;
    if (this.level === 'full') this.onShake?.(strength);
    this.swing = Math.min(1, this.swing + strength * 0.9);
    if (this.level !== 'full' || s.ceilings.length === 0) return;
    const streams = 2 + Math.floor(this.rng() * 3 * strength + 1);
    for (let k = 0; k < streams; k++) {
      const c = s.ceilings[Math.floor(this.rng() * s.ceilings.length)]!;
      const x = this.rand(c.x0, c.x1);
      const n = Math.round(this.rand(20, 34) * strength);
      for (let i = 0; i < n; i++) {
        this.sparks.push({
          x: x + this.rand(-5, 5),
          y: this.rand(c.y0, c.y1),
          vx: this.rand(-10, 10),
          vy: this.rand(0, 50),
          age: -this.rand(0, 0.9),
          life: this.rand(0.9, 1.6),
          size: this.rand(1.4, 2.8),
          kind: 'grit',
          g: 480,
        });
      }
      this.puffs.push({
        x,
        y: c.y1 + 10,
        vx: this.rand(-6, 6),
        vy: this.rand(10, 22),
        r0: this.rand(10, 18),
        growth: this.rand(14, 22),
        age: 0,
        life: this.rand(2.4, 3.6),
        tone: 196,
        alpha: 0.45 * strength,
      });
    }
  }

  step(dtRaw: number): void {
    const dt = Math.min(0.05, Math.max(0, dtRaw));
    this.time += dt;
    const t = this.time;
    const spec = this.spec;
    const w = spec.weather;
    const full = this.level === 'full';

    // Yağmur
    const windX = w.wind * 0.28;
    for (const d of this.drops) {
      d.y += d.v * dt;
      d.x += d.v * windX * dt;
      const r = w.regions[d.region];
      if (!r || d.y - d.len > r.y1 || d.x < r.x0 - 30 || d.x > r.x1 + 30) Object.assign(d, this.newDrop(false));
    }
    // Kar
    for (const f of this.flakes) {
      f.y += f.v * dt;
      f.x += (w.wind * 30 + Math.cos(t * f.freq + f.phase) * f.sway * 0.6) * dt;
      const r = w.regions[f.region];
      if (!r || f.y > r.y1 || f.x < r.x0 - 20 || f.x > r.x1 + 20) Object.assign(f, this.newFlake(false));
    }

    // Bulutlar
    for (const c of this.clouds) {
      c.x += c.v * dt;
      if (c.x < spec.sky.x0 - c.r * 1.5 || c.x > spec.sky.x1 + c.r * 1.5) Object.assign(c, this.newCloud(false));
    }

    // Duman bacaları
    spec.smoke.forEach((sm, i) => {
      const acc = (this.smokeAcc[i] ?? this.rng()) + sm.rate * dt * (full ? 1 : 0.6);
      let n = Math.floor(acc);
      this.smokeAcc[i] = acc - n;
      while (n-- > 0) {
        this.puffs.push({
          x: sm.x + this.rand(-3, 3),
          y: sm.y + this.rand(-2, 2),
          vx: sm.drift * this.rand(0.6, 1.4) + w.wind * 14,
          vy: -sm.rise * this.rand(0.7, 1.3),
          r0: sm.size * this.rand(0.45, 0.75),
          growth: (sm.size * this.rand(0.7, 1.1)) / sm.life,
          age: 0,
          life: sm.life * this.rand(0.8, 1.2),
          tone: sm.tone + this.rand(-12, 12),
          alpha: sm.alpha * this.rand(0.75, 1.15),
        });
      }
    });
    for (const p of this.puffs) {
      p.age += dt;
      if (p.age < 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx += w.wind * 4 * dt;
    }
    this.puffs = this.puffs.filter((p) => p.age < p.life);

    // Kıvılcımlar (ocak) ve gökteki kül
    spec.embers.forEach((em, i) => {
      const acc = (this.emberAcc[i] ?? 0) + em.rate * dt * (full ? 1 : 0.5);
      let n = Math.floor(acc);
      this.emberAcc[i] = acc - n;
      while (n-- > 0) {
        this.sparks.push({
          x: em.x + this.rand(-em.spread, em.spread),
          y: em.y + this.rand(-2, 2),
          vx: this.rand(-10, 10),
          vy: -em.rise * this.rand(0.6, 1.3),
          age: 0,
          life: em.life * this.rand(0.6, 1.3),
          size: this.rand(0.8, 1.8),
          kind: 'ember',
          g: 0,
        });
      }
    });
    if (spec.ash > 0 && w.regions.length > 0) {
      this.ashAcc += spec.ash * 9 * dt * (full ? 1 : 0.5);
      while (this.ashAcc >= 1) {
        this.ashAcc -= 1;
        const r = w.regions[this.pickRegion()]!;
        const hot = this.rng() < 0.22;
        this.sparks.push({
          x: this.rand(r.x0, r.x1),
          y: hot ? this.rand(r.y0 + (r.y1 - r.y0) * 0.5, r.y1) : this.rand(r.y0, r.y0 + (r.y1 - r.y0) * 0.6),
          vx: this.rand(8, 26) * (w.wind >= 0 ? 1 : -1) + this.rand(-6, 6),
          vy: hot ? -this.rand(10, 28) : this.rand(6, 20),
          age: 0,
          life: this.rand(3, 6),
          size: hot ? this.rand(0.8, 1.5) : this.rand(1, 2.2),
          kind: hot ? 'ember' : 'ash',
          g: 0,
        });
      }
    }
    for (const s of this.sparks) {
      s.age += dt;
      if (s.age < 0) continue;
      s.vy += s.g * dt;
      s.x += (s.vx + (s.kind === 'ember' ? Math.sin(t * 6 + s.y * 0.05) * 8 : 0)) * dt;
      s.y += s.vy * dt;
    }
    this.sparks = this.sparks.filter((s) => s.age < s.life);

    // Toz zerreleri
    for (const m of this.motes) {
      const r = spec.dust[m.rect]?.rect;
      if (!r) continue;
      m.vx += this.rand(-6, 6) * dt;
      m.vy += this.rand(-6, 6) * dt;
      m.vx = Math.max(-7, Math.min(7, m.vx));
      m.vy = Math.max(-6, Math.min(5, m.vy));
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x < r.x0) m.x = r.x1;
      if (m.x > r.x1) m.x = r.x0;
      if (m.y < r.y0) m.y = r.y1;
      if (m.y > r.y1) m.y = r.y0;
    }

    // Lambalar: arada bir kısa sönme
    spec.lights.forEach((l, i) => {
      const st = this.lightStates[i]!;
      if (st.dip > 0) st.dip = Math.max(0, st.dip - dt);
      else if (this.rng() < l.flicker * 0.06 * dt * (full ? 1 : 0.4)) st.dip = this.rand(0.06, 0.22);
    });
    this.swing = Math.max(0, this.swing - dt * 0.45);
    this.glare = Math.max(0, this.glare - dt * 0.5);

    // Çatışmalar: kısa patlamalar, iz mermileri, duman
    (spec.battles ?? []).forEach((b, i) => {
      const acc = (this.battleAcc[i] ?? this.rng()) + b.intensity * 2.2 * dt * (full ? 1 : 0.5);
      let n = Math.floor(acc);
      this.battleAcc[i] = acc - n;
      while (n-- > 0) {
        const ang = this.rand(0, Math.PI * 2);
        const dist = this.rand(0, b.radius);
        const x = b.x + Math.cos(ang) * dist;
        const y = b.y + Math.sin(ang) * dist * 0.6;
        if (this.rng() < 0.55) {
          // iz mermisi
          const a2 = this.rand(0, Math.PI * 2);
          const len = this.rand(b.radius * 0.4, b.radius * 1.1);
          this.tracers.push({
            x0: x,
            y0: y,
            x1: x + Math.cos(a2) * len,
            y1: y + Math.sin(a2) * len * 0.6,
            age: 0,
            life: this.rand(0.18, 0.32),
          });
        } else {
          this.flashes.push({ x, y, age: 0, life: 0.45, size: this.rand(26, 48), strength: 0.7 });
          this.puffs.push({
            x,
            y,
            vx: this.rand(-5, 5) + w.wind * 8,
            vy: -this.rand(8, 18),
            r0: this.rand(6, 10),
            growth: this.rand(5, 9),
            age: 0,
            life: this.rand(3, 5),
            tone: this.rand(30, 50),
            alpha: 0.4,
          });
        }
      }
    });
    for (const tr of this.tracers) tr.age += dt;
    this.tracers = this.tracers.filter((tr) => tr.age < tr.life);

    // Bombardıman
    if (spec.shelling) {
      if (t >= this.nextShell) {
        this.shell(true);
        this.nextShell = t + this.shellDelay();
      }
      if (t >= this.nextFlash) {
        this.shell(false);
        this.nextFlash = t + this.flashDelay();
      }
    }
    const due = this.pending.filter((p) => p.at <= t);
    if (due.length) {
      this.pending = this.pending.filter((p) => p.at > t);
      for (const p of due) this.impact(p.strength);
    }
    for (const f of this.flashes) f.age += dt;
    this.flashes = this.flashes.filter((f) => f.age < f.life);

    // Kargalar
    if (full && spec.birds > 0 && w.kind === 'none' && t >= this.nextBirds) {
      this.nextBirds = t + this.rand(28, 70) / spec.birds;
      const dir = this.rng() < 0.5 ? 1 : -1;
      const sky = spec.sky;
      const y = this.rand(sky.y0 + 10, sky.y0 + (sky.y1 - sky.y0) * 0.55);
      const n = 3 + Math.floor(this.rng() * 5);
      const speed = this.rand(70, 110);
      for (let i = 0; i < n; i++) {
        this.birds.push({
          x: (dir > 0 ? sky.x0 - 20 : sky.x1 + 20) - dir * i * this.rand(14, 30),
          y: y + this.rand(-18, 18),
          vx: dir * speed * this.rand(0.9, 1.1),
          span: this.rand(4.5, 7.5),
          flap: this.rand(7, 10),
          phase: this.rand(0, 6.28),
        });
      }
    }
    for (const b of this.birds) {
      b.x += b.vx * dt;
      b.y += Math.sin(t * 0.9 + b.phase) * 6 * dt;
    }
    this.birds = this.birds.filter((b) => b.x > spec.sky.x0 - 200 && b.x < spec.sky.x1 + 200);

    // İşaret fişekleri
    if (full && spec.flares > 0 && t >= this.nextFlare) {
      this.nextFlare = t + this.rand(30, 70) / spec.flares;
      const sky = spec.sky;
      this.flares.push({
        x: this.rand(sky.x0 + 60, sky.x1 - 60),
        y: sky.y0 + this.rand(4, 30),
        age: 0,
        life: this.rand(8, 12),
        sway: this.rand(0, 6.28),
      });
    }
    for (const f of this.flares) {
      f.age += dt;
      f.y += 16 * dt;
      f.x += Math.sin(f.age * 0.8 + f.sway) * 6 * dt + w.wind * 8 * dt;
      if (this.rng() < dt * 6) {
        this.puffs.push({
          x: f.x,
          y: f.y - 4,
          vx: this.rand(-2, 2),
          vy: -this.rand(2, 6),
          r0: 3,
          growth: 3,
          age: 0,
          life: 3,
          tone: 190,
          alpha: 0.12,
        });
      }
    }
    this.flares = this.flares.filter((f) => f.age < f.life);

    // Damlayan su (arıtma ve damıtma)
    (spec.drips ?? []).forEach((dr, i) => {
      const acc = (this.dripAcc[i] ?? this.rng()) + dr.rate * dt * (full ? 1 : 0.55);
      let n = Math.floor(acc);
      this.dripAcc[i] = acc - n;
      while (n-- > 0) {
        this.waterDrips.push({
          x: dr.x + this.rand(-5, 5),
          y0: dr.y,
          fall: dr.fall,
          age: 0,
          life: this.rand(0.65, 0.95),
        });
      }
    });
    for (const wd of this.waterDrips) wd.age += dt;
    this.waterDrips = this.waterDrips.filter((wd) => wd.age < wd.life);
  }

  /** Lambanın sarsıntı sonrası yatay kayması (görsel pikseli). */
  swingOffset(i: number): number {
    const l = this.spec.lights[i];
    if (!l?.swing || this.swing <= 0) return 0;
    return Math.sin(this.time * 4.2 + i) * this.swing * l.radius * 0.12;
  }
}

// ----- Çizim -----

type Sprite = HTMLCanvasElement;

const WARM_DUST: Rgb = [255, 222, 170];

const spriteCache = new Map<string, Sprite>();

function glowSprite(r: number, g: number, b: number, soft = false): Sprite {
  const key = `${r},${g},${b},${soft}`;
  const hit = spriteCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (soft) {
      grad.addColorStop(0, `rgba(${r},${g},${b},0.9)`);
      grad.addColorStop(0.45, `rgba(${r},${g},${b},0.45)`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    } else {
      grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
      grad.addColorStop(0.25, `rgba(${r},${g},${b},0.55)`);
      grad.addColorStop(0.6, `rgba(${r},${g},${b},0.16)`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  spriteCache.set(key, c);
  return c;
}

function clipTo(ctx: CanvasRenderingContext2D, rects: Rect[]): void {
  ctx.beginPath();
  for (const r of rects) ctx.rect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
  ctx.clip();
}

/** Benzetimi tuvale çizer. ctx, görsel pikselinden tuvale dönüştürülmüş olmalı. */
export function drawScene(ctx: CanvasRenderingContext2D, sim: SceneSim): void {
  const spec = sim.spec;
  const t = sim.time;
  const w = spec.weather;

  // Bulutlar ve yağış örtüsü
  for (const c of sim.clouds) {
    const tone = Math.round(c.tone);
    ctx.globalAlpha = c.alpha;
    ctx.drawImage(glowSprite(tone, tone, tone + 6, true), c.x - c.r * 1.6, c.y - c.r * 0.6, c.r * 3.2, c.r * 1.2);
  }
  ctx.globalAlpha = 1;
  if (w.kind !== 'none' && w.regions.length) {
    const sky = w.regions[0]!;
    const grad = ctx.createLinearGradient(0, sky.y0, 0, sky.y1);
    const veil = w.kind === 'rain' ? '24, 30, 42' : '206, 214, 228';
    const a = (w.kind === 'rain' ? 0.26 : 0.12) * w.intensity;
    grad.addColorStop(0, `rgba(${veil}, ${a.toFixed(3)})`);
    grad.addColorStop(1, `rgba(${veil}, ${(a * 0.4).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(sky.x0, sky.y0, sky.x1 - sky.x0, sky.y1 - sky.y0);
  }

  // Ufuk parlamaları (yağışın arkasında)
  ctx.globalCompositeOperation = 'lighter';
  for (const f of sim.flashes) {
    const k = f.age / f.life;
    const a = Math.pow(1 - k, 2) * 0.75 * f.strength * (k < 0.08 ? k / 0.08 : 1);
    const s = f.size * (0.8 + k * 0.5);
    ctx.globalAlpha = a;
    ctx.drawImage(glowSprite(255, 170, 90), f.x - s, f.y - s * 0.7, s * 2, s * 1.4);
    ctx.globalAlpha = Math.min(1, a * 1.6);
    const c = s * 0.18;
    ctx.drawImage(glowSprite(255, 240, 200), f.x - c, f.y - c, c * 2, c * 2);
  }
  // Açık gökte de görünsün diye ateş topu normal karışımla
  ctx.globalCompositeOperation = 'source-over';
  for (const f of sim.flashes) {
    const k = f.age / f.life;
    if (k > 0.6) continue;
    const a = Math.pow(1 - k / 0.6, 1.5) * f.strength;
    const c = f.size * (0.16 + k * 0.2);
    ctx.globalAlpha = a;
    ctx.drawImage(glowSprite(255, 132, 40), f.x - c, f.y - c, c * 2, c * 2);
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const f of sim.flares) {
    const k = f.age / f.life;
    const a = (k < 0.05 ? k / 0.05 : 1) * (k > 0.8 ? (1 - k) / 0.2 : 1);
    const flick = 0.85 + 0.15 * Math.sin(t * 23 + f.sway);
    ctx.globalAlpha = 0.55 * a * flick;
    ctx.drawImage(glowSprite(255, 236, 190), f.x - 70, f.y - 70, 140, 140);
    ctx.globalAlpha = 0.95 * a;
    ctx.drawImage(glowSprite(255, 252, 235), f.x - 5, f.y - 5, 10, 10);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // Duman
  for (const p of sim.puffs) {
    if (p.age < 0) continue;
    const k = p.age / p.life;
    const fadeIn = k < 0.15 ? k / 0.15 : 1;
    const a = p.alpha * fadeIn * Math.pow(1 - k, 1.3);
    if (a <= 0.003) continue;
    const r = p.r0 + p.growth * p.age;
    const tone = Math.round(p.tone);
    ctx.globalAlpha = a;
    ctx.drawImage(glowSprite(tone, tone, tone, true), p.x - r, p.y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;

  // Yağış (yalnızca açık alanlarda: çok katmanlı derinlik, yağmur sıçraması ve rüzgârlı kar)
  if ((sim.drops.length || sim.flakes.length) && w.regions.length) {
    ctx.save();
    clipTo(ctx, w.regions);
    if (sim.drops.length) {
      const slant = w.wind * 0.28;
      for (const far of [true, false]) {
        ctx.strokeStyle = far ? 'rgba(196, 210, 232, 0.28)' : 'rgba(226, 235, 248, 0.58)';
        ctx.lineWidth = far ? 0.8 : 1.25;
        ctx.beginPath();
        for (const d of sim.drops) {
          if (d.far !== far) continue;
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - d.len * slant, d.y - d.len);
        }
        ctx.stroke();
      }
      // Zemine yakın ön plan damlalarında ince su sıçrama halkaları
      ctx.strokeStyle = 'rgba(220, 234, 250, 0.36)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (const d of sim.drops) {
        if (d.far) continue;
        const r = w.regions[d.region];
        if (!r) continue;
        const dist = r.y1 - d.y;
        if (dist >= 0 && dist < 13) {
          const rx = 1.6 + (1 - dist / 13) * 2.8;
          ctx.moveTo(d.x + rx, r.y1 - 1.5);
          ctx.ellipse(d.x, r.y1 - 1.5, rx, rx * 0.34, 0, 0, Math.PI * 2);
        }
      }
      ctx.stroke();
    }
    if (sim.flakes.length) {
      // Uzak puslu kar taneleri
      ctx.fillStyle = 'rgba(218, 228, 242, 0.45)';
      ctx.beginPath();
      for (const f of sim.flakes) {
        if (f.r >= 1.45) continue;
        ctx.moveTo(f.x + f.r, f.y);
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      }
      ctx.fill();
      // Yakın parlak kar taneleri ve yumuşak bokeh halesi
      ctx.fillStyle = 'rgba(244, 248, 255, 0.88)';
      ctx.beginPath();
      for (const f of sim.flakes) {
        if (f.r < 1.45) continue;
        ctx.moveTo(f.x + f.r, f.y);
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      }
      ctx.fill();
      for (const f of sim.flakes) {
        if (f.r < 2.0) continue;
        ctx.globalAlpha = 0.24;
        ctx.drawImage(glowSprite(230, 240, 255, true), f.x - f.r * 2.4, f.y - f.r * 2.4, f.r * 4.8, f.r * 4.8);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // Zemin pus/soğuk bodrum buğusu
  if (spec.mist?.length) {
    for (let mi = 0; mi < spec.mist.length; mi++) {
      const mr = spec.mist[mi]!;
      const mw = mr.x1 - mr.x0;
      const mh = mr.y1 - mr.y0;
      const drift = Math.sin(t * 0.32 + mi * 1.9) * 26;
      ctx.globalAlpha = 0.16 + 0.04 * Math.sin(t * 0.55 + mi);
      ctx.drawImage(glowSprite(186, 204, 224, true), mr.x0 - 20 + drift, mr.y0, mw + 40, mh);
    }
    ctx.globalAlpha = 1;
  }

  // Kargalar
  if (sim.birds.length) {
    ctx.strokeStyle = 'rgba(18, 18, 20, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const b of sim.birds) {
      const lift = Math.sin(t * b.flap + b.phase) * b.span * 0.55;
      ctx.moveTo(b.x - b.span, b.y - lift);
      ctx.quadraticCurveTo(b.x - b.span * 0.4, b.y - b.span * 0.2, b.x, b.y);
      ctx.quadraticCurveTo(b.x + b.span * 0.4, b.y - b.span * 0.2, b.x + b.span, b.y - lift);
    }
    ctx.stroke();
  }

  // Kül ve moloz (soğuk parçacıklar)
  for (const [kind, color] of [
    ['ash', 'rgba(52, 48, 44, 0.75)'],
    ['grit', 'rgba(218, 200, 170, 0.95)'],
  ] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const s of sim.sparks) {
      if (s.kind !== kind || s.age < 0) continue;
      if (s.age / s.life > 0.85) continue;
      ctx.rect(s.x, s.y, s.size, s.size);
    }
    ctx.fill();
  }

  // Işıklar, hacimsel huzmeler, korlar ve toz zerreleri (eklemeli)
  ctx.globalCompositeOperation = 'lighter';
  for (const sh of spec.shafts ?? []) {
    const pulse = 0.88 + 0.12 * Math.sin(t * 0.7 + sh.x * 0.01);
    const dx = Math.cos(sh.angle) * sh.length;
    const dy = Math.sin(sh.angle) * sh.length;
    const nx = -Math.sin(sh.angle);
    const ny = Math.cos(sh.angle);
    const grad = ctx.createLinearGradient(sh.x, sh.y, sh.x + dx, sh.y + dy);
    grad.addColorStop(0, `rgba(${sh.color[0]}, ${sh.color[1]}, ${sh.color[2]}, ${(sh.alpha * pulse).toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(${sh.color[0]}, ${sh.color[1]}, ${sh.color[2]}, ${(sh.alpha * 0.42 * pulse).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${sh.color[0]}, ${sh.color[1]}, ${sh.color[2]}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sh.x - nx * (sh.widthTop / 2), sh.y - ny * (sh.widthTop / 2));
    ctx.lineTo(sh.x + nx * (sh.widthTop / 2), sh.y + ny * (sh.widthTop / 2));
    ctx.lineTo(sh.x + dx + nx * (sh.widthBottom / 2), sh.y + dy + ny * (sh.widthBottom / 2));
    ctx.lineTo(sh.x + dx - nx * (sh.widthBottom / 2), sh.y + dy - ny * (sh.widthBottom / 2));
    ctx.closePath();
    ctx.fill();
  }
  for (const b of spec.beams ?? []) {
    const ang = b.angle + Math.sin(t * b.speed) * b.sweep;
    const half = b.spread / 2;
    const grad = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.length);
    grad.addColorStop(0, `rgba(${b.color[0]}, ${b.color[1]}, ${b.color[2]}, ${b.alpha})`);
    grad.addColorStop(0.6, `rgba(${b.color[0]}, ${b.color[1]}, ${b.color[2]}, ${(b.alpha * 0.35).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${b.color[0]}, ${b.color[1]}, ${b.color[2]}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.arc(b.x, b.y, b.length, ang - half, ang + half);
    ctx.closePath();
    ctx.fill();
    // Işığın yere düştüğü yer ve lamba
    const ex = b.x + Math.cos(ang) * b.length * 0.82;
    const ey = b.y + Math.sin(ang) * b.length * 0.82;
    ctx.globalAlpha = Math.min(1, b.alpha * 1.5);
    ctx.drawImage(glowSprite(b.color[0], b.color[1], b.color[2]), ex - 34, ey - 20, 68, 40);
    ctx.globalAlpha = Math.min(1, b.alpha * 3);
    ctx.drawImage(glowSprite(255, 255, 255), b.x - 7, b.y - 7, 14, 14);
    ctx.globalAlpha = 1;
  }
  if (sim.tracers.length) {
    ctx.strokeStyle = 'rgba(255, 214, 140, 0.9)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (const tr of sim.tracers) {
      const k = tr.age / tr.life;
      const hx = tr.x0 + (tr.x1 - tr.x0) * k;
      const hy = tr.y0 + (tr.y1 - tr.y0) * k;
      const tx = tr.x0 + (tr.x1 - tr.x0) * Math.max(0, k - 0.35);
      const ty = tr.y0 + (tr.y1 - tr.y0) * Math.max(0, k - 0.35);
      ctx.moveTo(tx, ty);
      ctx.lineTo(hx, hy);
    }
    ctx.stroke();
  }
  spec.lights.forEach((l, i) => {
    const st = sim.lightStates[i];
    if (!st || l.power <= 0) return;
    const f = flickerValue(l, st, t);
    const x = l.x + sim.swingOffset(i);
    const r = l.radius * (0.97 + 0.03 * f);
    ctx.globalAlpha = Math.min(1, l.power * f * 0.55);
    ctx.drawImage(glowSprite(l.color[0], l.color[1], l.color[2]), x - r, l.y - r * 0.85, r * 2, r * 1.9);
    const c = Math.max(5, l.radius * 0.12);
    ctx.globalAlpha = Math.min(1, l.power * f * 0.9);
    ctx.drawImage(glowSprite(255, 236, 200), x - c, l.y - c, c * 2, c * 2);
  });
  for (const s of sim.sparks) {
    if (s.kind !== 'ember' || s.age < 0) continue;
    const k = s.age / s.life;
    const a = (1 - k) * (0.6 + 0.4 * Math.sin(t * 30 + s.x));
    ctx.globalAlpha = Math.max(0, a);
    const r = s.size * 2.4;
    ctx.drawImage(glowSprite(255, 150, 60), s.x - r, s.y - r, r * 2, r * 2);
  }
  for (const m of sim.motes) {
    const a = 0.18 + 0.22 * Math.sin(t * 1.3 + m.phase);
    if (a <= 0.02) continue;
    const ds = spec.dust[m.rect];
    const c = ds?.color ?? WARM_DUST;
    const size = ds?.size ?? 3.2;
    ctx.globalAlpha = a;
    ctx.drawImage(glowSprite(c[0], c[1], c[2]), m.x - size / 2, m.y - size / 2, size, size);
  }

  // Damlayan su damlaları ve yüzey halkaları
  if (sim.waterDrips.length) {
    ctx.globalCompositeOperation = 'source-over';
    for (const wd of sim.waterDrips) {
      const k = wd.age / wd.life;
      if (k < 0.78) {
        const p = k / 0.78;
        const y = wd.y0 + wd.fall * p * p;
        ctx.fillStyle = `rgba(176, 218, 245, ${(0.85 * (1 - p * 0.2)).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(wd.x, y, 1.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const r = ((k - 0.78) / 0.22) * 9;
        const a = (1 - (k - 0.78) / 0.22) * 0.65;
        ctx.strokeStyle = `rgba(180, 224, 248, ${a.toFixed(2)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(wd.x, wd.y0 + wd.fall, r, r * 0.38, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  // Telsiz sinyal halkaları
  if (spec.radioWaves?.length) {
    ctx.globalCompositeOperation = 'lighter';
    for (const rw of spec.radioWaves) {
      for (let k = 0; k < 2; k++) {
        const phase = (t * 0.55 + k * 0.5) % 1;
        const r = 6 + phase * rw.radius;
        const a = Math.sin(phase * Math.PI) * 0.36;
        ctx.strokeStyle = `rgba(${rw.color[0]}, ${rw.color[1]}, ${rw.color[2]}, ${a.toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(rw.x, rw.y, r, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.stroke();
      }
    }
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // Patlamadan sonraki kısa sıcak parlama
  if (sim.glare > 0.002) {
    ctx.fillStyle = `rgba(255, 196, 140, ${sim.glare.toFixed(3)})`;
    ctx.fillRect(0, 0, spec.baseWidth, spec.baseWidth / spec.aspect);
  }
}
