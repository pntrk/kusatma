// Kuşatma mekân görselleri: karakalem/kömür tarzı SVG sahneler → JPG (1120x630).
// Var olan mekân resimleriyle aynı ton: koyu grafit gökyüzü, duman, yıkık cephe, tek sıcak ışık.
//   node scripts/draw-locations.cjs public/art [id1,id2]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const OUT = process.argv[2];
const W = 1120;
const H = 630;
const INK = '#120f0c';

// Sabit tohumlu rastgele: çizimler her çalıştırmada aynı çıkar.
function rnd(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const defs = `
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#2b2a29"/><stop offset="0.55" stop-color="#4a4743"/><stop offset="1" stop-color="#1d1c1a"/>
  </linearGradient>
  <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#3a3632"/><stop offset="1" stop-color="#151311"/>
  </linearGradient>
  <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#6d6760"/><stop offset="1" stop-color="#3b3733"/>
  </linearGradient>
  <linearGradient id="wallDark" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#4c4743"/><stop offset="1" stop-color="#25221f"/>
  </linearGradient>
  <linearGradient id="brick" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#6b4a3a"/><stop offset="1" stop-color="#33231b"/>
  </linearGradient>
  <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#ffb35c" stop-opacity="0.85"/><stop offset="0.4" stop-color="#d9772f" stop-opacity="0.35"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="vig" cx="0.5" cy="0.5" r="0.75">
    <stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.8"/>
  </radialGradient>
  <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-40)">
    <line x1="0" y1="0" x2="0" y2="6" stroke="#000" stroke-width="1.3" opacity="0.5"/>
  </pattern>
  <pattern id="bricks" width="28" height="14" patternUnits="userSpaceOnUse">
    <path d="M0 0 H28 M0 7 H28 M14 0 V7 M0 7 V14 M28 7 V14" stroke="#1a1310" stroke-width="1" opacity="0.55"/>
  </pattern>
  <filter id="paper" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.22 0" result="g"/>
    <feBlend in="SourceGraphic" in2="g" mode="multiply"/>
  </filter>
  <filter id="rough" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="turbulence" baseFrequency="0.035" numOctaves="2" seed="7" result="t"/>
    <feDisplacementMap in="SourceGraphic" in2="t" scale="5"/>
  </filter>
  <filter id="smoke" x="-30%" y="-30%" width="160%" height="160%">
    <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="4" seed="2" result="t"/>
    <feDisplacementMap in="SourceGraphic" in2="t" scale="60"/>
    <feGaussianBlur stdDeviation="6"/>
  </filter>
</defs>`;

/** Ortak zemin: gökyüzü, duman bulutları, uzak yıkık siluetler, yer ve moloz. */
function backdrop(seed, opts = {}) {
  const r = rnd(seed);
  let s = `<rect width="${W}" height="${H}" fill="url(#sky)"/>`;
  for (let i = 0; i < 7; i++) {
    const x = r() * W;
    const y = 40 + r() * 200;
    s += `<ellipse cx="${x}" cy="${y}" rx="${180 + r() * 200}" ry="${50 + r() * 60}" fill="#141312" opacity="${0.35 + r() * 0.3}" filter="url(#smoke)"/>`;
  }
  // Uzak şehir silueti
  let x = 0;
  let d = `M0 ${H * 0.62}`;
  while (x < W) {
    const w = 40 + r() * 90;
    const h = 90 + r() * 180;
    d += ` L${x} ${H * 0.62 - h} L${x + w * (0.5 + r() * 0.4)} ${H * 0.62 - h + r() * 40} L${x + w} ${H * 0.62 - h * 0.7}`;
    x += w;
  }
  d += ` L${W} ${H * 0.62} Z`;
  s += `<path d="${d}" fill="#252321" opacity="0.85" filter="url(#rough)"/>`;
  s += `<rect y="${H * 0.78}" width="${W}" height="${H * 0.22}" fill="url(#ground)"/>`;
  // Moloz
  for (let i = 0; i < (opts.rubble ?? 40); i++) {
    const rx = r() * W;
    const ry = H * 0.8 + r() * H * 0.18;
    const sz = 6 + r() * 22;
    s += `<path d="M${rx} ${ry} l${sz} ${-sz * 0.4} l${sz * 0.6} ${sz * 0.5} l${-sz * 0.9} ${sz * 0.3} Z" fill="${r() > 0.5 ? '#4a4540' : '#2d2a26'}" stroke="${INK}" stroke-width="1.5"/>`;
  }
  return s;
}

/** Yıkık cephe: dikdörtgen bina, pencere ızgarası, kırık köşe. */
function facade(x, y, w, h, { floors = 3, cols = 5, fill = 'url(#wall)', brick = false, lit = [] , broken = true, seed = 1 } = {}) {
  const r = rnd(seed);
  let s = `<path d="M${x} ${y + h} L${x} ${y} L${x + w * 0.62} ${y} ${broken ? `L${x + w * 0.7} ${y + 30} L${x + w * 0.78} ${y + 8} L${x + w * 0.88} ${y + 46}` : ''} L${x + w} ${y + (broken ? 60 : 0)} L${x + w} ${y + h} Z" fill="${fill}" stroke="${INK}" stroke-width="4" filter="url(#rough)"/>`;
  if (brick) s += `<rect x="${x}" y="${y + 60}" width="${w}" height="${h - 60}" fill="url(#bricks)" opacity="0.8"/>`;
  s += `<rect x="${x}" y="${y}" width="${w * 0.35}" height="${h}" fill="url(#hatch)" opacity="0.6"/>`;
  const fh = (h - 40) / floors;
  const cw = w / cols;
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const wx = x + c * cw + cw * 0.25;
      const wy = y + 30 + f * fh + fh * 0.2;
      if (broken && f === 0 && c > cols * 0.6) continue;
      const on = lit.some(([lf, lc]) => lf === f && lc === c);
      s += `<rect x="${wx}" y="${wy}" width="${cw * 0.5}" height="${fh * 0.5}" fill="${on ? '#e39a4c' : r() > 0.3 ? '#151311' : '#2a2724'}" stroke="${INK}" stroke-width="2.5"/>`;
      if (on) s += `<circle cx="${wx + cw * 0.25}" cy="${wy + fh * 0.25}" r="${cw * 0.9}" fill="url(#glow)"/>`;
    }
  }
  return s;
}

function sign(x, y, w, h, text, color = '#d8d0c2', bg = '#2a2622') {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${bg}" stroke="${INK}" stroke-width="3" transform="rotate(-2 ${x} ${y})"/>
  <text x="${x + w / 2}" y="${y + h * 0.7}" font-family="Georgia, serif" font-weight="700" font-size="${h * 0.58}" fill="${color}" text-anchor="middle" transform="rotate(-2 ${x} ${y})" letter-spacing="2">${text}</text>`;
}

function shutter(x, y, w, h, open = 0.45) {
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#0e0c0a" stroke="${INK}" stroke-width="3"/>`;
  const sh = h * (1 - open);
  s += `<rect x="${x}" y="${y}" width="${w}" height="${sh}" fill="#5b5650" stroke="${INK}" stroke-width="3"/>`;
  for (let i = 8; i < sh; i += 8) s += `<line x1="${x}" y1="${y + i}" x2="${x + w}" y2="${y + i}" stroke="${INK}" stroke-width="1.4" opacity="0.7"/>`;
  return s;
}

function figure(x, y, k = 1, lamp = false) {
  return `<g transform="translate(${x} ${y}) scale(${k})" fill="#0c0b0a">
    <ellipse cx="0" cy="-92" rx="9" ry="11"/>
    <path d="M-15 -80 Q0 -86 15 -80 L18 -40 L12 -38 L10 0 L3 0 L0 -30 L-3 0 L-10 0 L-12 -38 L-18 -40 Z"/>
    ${lamp ? '<circle cx="20" cy="-50" r="40" fill="url(#glow)"/><rect x="16" y="-56" width="8" height="10" fill="#e39a4c"/>' : ''}
  </g>`;
}

const SCENES = {
  hardware: () => {
    let s = backdrop(11);
    s += facade(220, 150, 640, 360, { floors: 3, cols: 6, seed: 3, lit: [[1, 1]] });
    s += `<rect x="220" y="420" width="640" height="90" fill="#23201d" stroke="${INK}" stroke-width="4"/>`;
    s += shutter(250, 430, 240, 80, 0.35) + shutter(510, 430, 160, 80, 0) + shutter(690, 430, 150, 80, 0.6);
    s += sign(300, 380, 460, 40, 'NALBUR · HIRDAVAT');
    // Dışarı saçılmış: dikenli tel rulosu, bidonlar, kürek
    s += `<g stroke="${INK}" stroke-width="3">
      <circle cx="900" cy="540" r="34" fill="none" stroke="#7a746b" stroke-width="5" stroke-dasharray="6 5"/>
      <circle cx="900" cy="540" r="22" fill="none" stroke="#5f5a53" stroke-width="4" stroke-dasharray="5 6"/>
      <rect x="150" y="490" width="44" height="62" rx="6" fill="#4f6b7d"/><rect x="200" y="500" width="40" height="52" rx="6" fill="#5d7a8a"/>
      <path d="M960 470 L1010 560" stroke="#6b5b49" stroke-width="7"/><path d="M1002 548 l22 10 l-6 18 l-24 -8 Z" fill="#77716a"/>
    </g>`;
    s += figure(560, 560, 1.1, true);
    return s;
  },
  bakery: () => {
    let s = backdrop(23);
    s += facade(160, 200, 520, 320, { floors: 2, cols: 4, fill: 'url(#brick)', brick: true, seed: 5 });
    s += `<path d="M260 520 L260 420 Q340 360 420 420 L420 520 Z" fill="#0d0b09" stroke="${INK}" stroke-width="4"/>`;
    s += `<path d="M300 520 L300 450 Q340 425 380 450 L380 520 Z" fill="#d9772f" opacity="0.8"/><circle cx="340" cy="480" r="120" fill="url(#glow)"/>`;
    s += sign(200, 360, 300, 40, 'EKMEK FIRINI', '#f0e2c8', '#3b2a1e');
    // Un çuvalları, odun yığını
    for (let i = 0; i < 4; i++) s += `<path d="M${480 + i * 52} 548 q-4 -56 22 -60 q28 4 24 60 Z" fill="#cfc6b4" stroke="${INK}" stroke-width="3"/><text x="${502 + i * 52}" y="530" font-size="13" text-anchor="middle" fill="#5b5145" font-family="Georgia">UN</text>`;
    for (let i = 0; i < 12; i++) s += `<circle cx="${760 + (i % 4) * 34}" cy="${548 - Math.floor(i / 4) * 30}" r="15" fill="#7d5c3e" stroke="${INK}" stroke-width="3"/><circle cx="${760 + (i % 4) * 34}" cy="${548 - Math.floor(i / 4) * 30}" r="6" fill="none" stroke="#3e2b1b" stroke-width="2"/>`;
    s += `<path d="M560 200 L560 110 L600 110 L600 200" fill="#3a2a20" stroke="${INK}" stroke-width="4"/><ellipse cx="590" cy="90" rx="50" ry="22" fill="#2a2725" opacity="0.7" filter="url(#smoke)"/>`;
    return s;
  },
  pharmacy: () => {
    let s = backdrop(37);
    s += facade(300, 130, 560, 390, { floors: 4, cols: 5, seed: 9, lit: [] });
    s += `<rect x="300" y="420" width="560" height="100" fill="#1d1b19" stroke="${INK}" stroke-width="4"/>`;
    s += `<rect x="330" y="432" width="330" height="80" fill="#0f0e0d" stroke="${INK}" stroke-width="3"/>`;
    s += `<path d="M330 432 l60 40 l-30 40 M420 432 l20 80 M520 450 l70 50" stroke="#8a857c" stroke-width="2" opacity="0.6"/>`;
    s += `<rect x="690" y="436" width="140" height="84" fill="#0d0c0b" stroke="${INK}" stroke-width="3"/>`;
    // Yeşil eczane işareti (sönük), "ECZANE" tabelası
    s += `<g transform="translate(240 300)"><rect x="-26" y="-60" width="52" height="120" fill="#3f6b4a" stroke="${INK}" stroke-width="3"/><rect x="-60" y="-26" width="120" height="52" fill="#3f6b4a" stroke="${INK}" stroke-width="3"/><line x1="0" y1="60" x2="60" y2="120" stroke="${INK}" stroke-width="5"/></g>`;
    s += sign(380, 384, 400, 34, 'ECZANE', '#a8d4b0', '#1f2c22');
    for (let i = 0; i < 6; i++) s += `<rect x="${360 + i * 44}" y="${540 + (i % 2) * 8}" width="26" height="16" rx="3" fill="#d8d0c2" stroke="${INK}" stroke-width="2" transform="rotate(${i * 17} ${360 + i * 44} 548)"/>`;
    s += figure(920, 560, 1, false) + figure(960, 566, 0.95, false);
    return s;
  },
  gasStation: () => {
    let s = backdrop(41, { rubble: 25 });
    // Kanopi ve pompalar
    s += `<path d="M120 250 L1000 230 L1000 270 L120 292 Z" fill="#5b5650" stroke="${INK}" stroke-width="4" filter="url(#rough)"/>`;
    s += `<path d="M120 292 L1000 270" stroke="#c2402d" stroke-width="8" opacity="0.7"/>`;
    for (const px of [260, 560, 860]) s += `<rect x="${px - 8}" y="${px === 860 ? 268 : 280}" width="16" height="${px === 860 ? 270 : 260}" fill="#3d3935" stroke="${INK}" stroke-width="3"/>`;
    for (const px of [400, 700]) s += `<rect x="${px}" y="400" width="54" height="120" rx="6" fill="#7a2f24" stroke="${INK}" stroke-width="4"/><rect x="${px + 10}" y="414" width="34" height="26" fill="#d8d0c2" stroke="${INK}" stroke-width="2"/><path d="M${px + 54} 450 q30 10 20 70" fill="none" stroke="${INK}" stroke-width="5"/>`;
    s += facade(860, 330, 230, 190, { floors: 1, cols: 3, seed: 13, broken: false, lit: [[0, 1]] });
    s += sign(880, 310, 190, 30, 'MARKET');
    // Devrilmiş araç
    s += `<path d="M120 548 L150 500 L300 494 L340 540 L340 560 L120 566 Z" fill="#3a3733" stroke="${INK}" stroke-width="4"/><circle cx="170" cy="566" r="22" fill="#141210" stroke="${INK}" stroke-width="3"/><circle cx="300" cy="562" r="22" fill="#141210" stroke="${INK}" stroke-width="3"/>`;
    s += `<ellipse cx="600" cy="560" rx="120" ry="12" fill="#000" opacity="0.4"/>`;
    s += figure(620, 560, 1, true);
    return s;
  },
  railyard: () => {
    let s = backdrop(53, { rubble: 30 });
    s += facade(560, 170, 500, 340, { floors: 2, cols: 6, fill: 'url(#brick)', brick: true, seed: 17 });
    s += `<path d="M560 230 L810 140 L1060 230" fill="none" stroke="${INK}" stroke-width="6"/>`;
    // Raylar ve devrilmiş vagonlar
    s += `<path d="M0 560 L1120 520 M0 600 L1120 560" stroke="#6b665f" stroke-width="5"/>`;
    for (let i = 0; i < 24; i++) s += `<line x1="${i * 50}" y1="${566 - i * 1.6}" x2="${i * 50 + 10}" y2="${604 - i * 1.6}" stroke="#4a3a2a" stroke-width="7"/>`;
    s += `<g transform="rotate(-8 260 470)"><rect x="60" y="390" width="400" height="140" fill="#5b3a2a" stroke="${INK}" stroke-width="5"/><rect x="60" y="390" width="400" height="140" fill="url(#hatch)" opacity="0.6"/>${[0, 1, 2, 3, 4].map((i) => `<line x1="${110 + i * 75}" y1="390" x2="${110 + i * 75}" y2="530" stroke="${INK}" stroke-width="3"/>`).join('')}</g>`;
    s += `<path d="M120 380 q60 -40 120 -10 q60 -30 130 0 L360 400 L130 410 Z" fill="#1b1917" stroke="${INK}" stroke-width="3"/>`;
    s += `<rect x="470" y="470" width="80" height="60" fill="#6b5b49" stroke="${INK}" stroke-width="3"/><rect x="500" y="440" width="60" height="40" fill="#7d6a55" stroke="${INK}" stroke-width="3"/>`;
    s += `<circle cx="420" cy="360" r="90" fill="url(#glow)" opacity="0.8"/><path d="M410 380 l10 -24 l10 24 Z" fill="#e39a4c"/>`;
    s += figure(380, 400, 0.8, false) + figure(450, 404, 0.78, false);
    return s;
  },
  policeStation: () => {
    let s = backdrop(67);
    s += facade(220, 140, 680, 380, { floors: 3, cols: 7, seed: 21, broken: true });
    s += `<rect x="220" y="440" width="680" height="80" fill="#2a2623" stroke="${INK}" stroke-width="4"/>`;
    s += `<rect x="500" y="430" width="120" height="90" fill="#0c0b0a" stroke="${INK}" stroke-width="4"/>`;
    s += sign(420, 390, 280, 40, 'KARAKOL', '#d8d0c2', '#1f2633');
    s += `<rect x="520" y="340" width="80" height="30" fill="#c2402d" stroke="${INK}" stroke-width="3" opacity="0.8"/>`;
    // Kum torbaları ve dikenli tel
    for (let i = 0; i < 14; i++) s += `<ellipse cx="${300 + (i % 7) * 44}" cy="${560 - Math.floor(i / 7) * 24}" rx="24" ry="13" fill="#8a7d66" stroke="${INK}" stroke-width="3"/>`;
    for (let i = 0; i < 14; i++) s += `<ellipse cx="${640 + (i % 7) * 44}" cy="${560 - Math.floor(i / 7) * 24}" rx="24" ry="13" fill="#7d7060" stroke="${INK}" stroke-width="3"/>`;
    s += `<path d="M180 500 ${Array.from({ length: 30 }, (_, i) => `l15 ${i % 2 ? 10 : -10}`).join(' ')}" fill="none" stroke="#9a948a" stroke-width="2.5"/>`;
    // Projektör ışığı ve nöbetçi
    s += `<path d="M880 160 L1120 330 L1120 420 Z" fill="#f2e6c8" opacity="0.12"/><rect x="866" y="150" width="28" height="22" fill="#d8d0c2" stroke="${INK}" stroke-width="3"/>`;
    s += figure(760, 520, 0.9, false) + `<path d="M772 470 L812 450" stroke="#0c0b0a" stroke-width="5"/>`;
    return s;
  },
};

(async () => {
  fs.mkdirSync(path.join(OUT, 'locations'), { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const only = process.argv[3]?.split(',');
  for (const [id, fn] of Object.entries(SCENES)) {
    if (only && !only.includes(id)) continue;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs}<g filter="url(#paper)">${fn()}</g><rect width="${W}" height="${H}" fill="url(#vig)"/></svg>`;
    await page.setContent(`<html><body style="margin:0;background:#000">${svg}</body></html>`);
    await page.screenshot({ path: path.join(OUT, 'locations', `${id}.jpg`), type: 'jpeg', quality: 86, clip: { x: 0, y: 0, width: W, height: H } });
  }
  await browser.close();
  console.log('ok');
})();
