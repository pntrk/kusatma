// Kuşatma eşya/yapı görselleri: karakalem tarzı SVG çizimler → JPG (public/art ile aynı tarz).
// Yeni bir eşya eklerken buraya çizimini ekle ve çalıştır:
//   node scripts/draw-art.cjs public/art [id1,id2]   (Playwright ve Chromium gerekir)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const OUT = process.argv[2];

const INK = '#16120e';
const S = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const s2 = `stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;

const defs = `
<defs>
  <pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-40)">
    <line x1="0" y1="0" x2="0" y2="7" stroke="#000" stroke-width="1.4" opacity="0.55"/>
  </pattern>
  <pattern id="hatch2" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
    <line x1="0" y1="0" x2="0" y2="5" stroke="#000" stroke-width="1" opacity="0.35"/>
  </pattern>
  <radialGradient id="spot" cx="0.38" cy="0.3" r="0.6">
    <stop offset="0" stop-color="#6e5a40" stop-opacity="0.75"/>
    <stop offset="0.55" stop-color="#3a3128" stop-opacity="0.35"/>
    <stop offset="1" stop-color="#000" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="vig" cx="0.5" cy="0.5" r="0.72">
    <stop offset="0.6" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity="0.75"/>
  </radialGradient>
  <linearGradient id="metal" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#d9d4c8"/><stop offset="0.5" stop-color="#8d887d"/><stop offset="1" stop-color="#4a463f"/>
  </linearGradient>
  <linearGradient id="darkmetal" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#8a857b"/><stop offset="0.5" stop-color="#4e4a43"/><stop offset="1" stop-color="#26231f"/>
  </linearGradient>
  <linearGradient id="rust" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#b58a63"/><stop offset="0.6" stop-color="#7a5236"/><stop offset="1" stop-color="#3e2a1c"/>
  </linearGradient>
  <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#b89470"/><stop offset="0.6" stop-color="#7d5c3e"/><stop offset="1" stop-color="#46321f"/>
  </linearGradient>
  <linearGradient id="cloth" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#cfc6b3"/><stop offset="1" stop-color="#6f675a"/>
  </linearGradient>
  <linearGradient id="olive" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#8f8f6a"/><stop offset="0.6" stop-color="#5b5c3f"/><stop offset="1" stop-color="#2f3021"/>
  </linearGradient>
  <linearGradient id="black" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#5f5a52"/><stop offset="1" stop-color="#1d1b18"/>
  </linearGradient>
  <linearGradient id="red" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#c4685a"/><stop offset="0.6" stop-color="#8e3a30"/><stop offset="1" stop-color="#4a1d18"/>
  </linearGradient>
  <linearGradient id="glass" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#5d4a2a"/><stop offset="0.35" stop-color="#c9a066"/><stop offset="0.55" stop-color="#8a6a3c"/><stop offset="1" stop-color="#3a2c18"/>
  </linearGradient>
  <linearGradient id="paper" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#e2dac6"/><stop offset="1" stop-color="#8f8673"/>
  </linearGradient>
  <linearGradient id="brass" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#e0c27a"/><stop offset="0.6" stop-color="#9b7a3a"/><stop offset="1" stop-color="#4f3c19"/>
  </linearGradient>
  <linearGradient id="green" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#9db07a"/><stop offset="1" stop-color="#3f4f2c"/>
  </linearGradient>
  <linearGradient id="orange" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#d79a55"/><stop offset="1" stop-color="#7a4a1e"/>
  </linearGradient>
  <linearGradient id="blue" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#8fa3b5"/><stop offset="1" stop-color="#34414e"/>
  </linearGradient>
  <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#f3d79a" stop-opacity="0.85"/><stop offset="1" stop-color="#f3d79a" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="greenglow" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#b6e39a" stop-opacity="0.9"/><stop offset="1" stop-color="#5f9a4a" stop-opacity="0"/>
  </radialGradient>
  <filter id="pencil" x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="d"/>
    <feColorMatrix in="d" type="saturate" values="0.62"/>
  </filter>
  <filter id="grain">
    <feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="1" seed="9"/>
    <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.22 0"/>
    <feComposite in2="SourceGraphic" operator="in"/>
  </filter>
  <filter id="blur6"><feGaussianBlur stdDeviation="6"/></filter>
</defs>`;

/** Eşya kartı (320x320): koyu, taranmış zemin, sıcak ışık, gölge, çerçeve. */
function itemFrame(body, shadow = { cx: 165, cy: 236, rx: 105, ry: 20 }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">${defs}
  <rect width="320" height="320" fill="#2a2620"/>
  <rect width="320" height="320" fill="url(#hatch)"/>
  <rect width="320" height="320" fill="url(#spot)"/>
  <path d="M0 210 Q160 196 320 214 L320 320 L0 320Z" fill="#000" opacity="0.18"/>
  <ellipse cx="${shadow.cx}" cy="${shadow.cy}" rx="${shadow.rx}" ry="${shadow.ry}" fill="#000" opacity="0.5" filter="url(#blur6)"/>
  <g filter="url(#pencil)">${body}</g>
  <rect width="320" height="320" fill="url(#hatch2)" opacity="0.6" style="mix-blend-mode:multiply"/>
  <rect width="320" height="320" fill="url(#vig)"/>
  <rect x="5" y="5" width="310" height="310" fill="none" stroke="#0d0b09" stroke-width="3" opacity="0.8"/>
  <rect x="10" y="10" width="300" height="300" fill="none" stroke="#4d4437" stroke-width="1" opacity="0.6"/>
</svg>`;
}

/** Yapı kartı (400x268). */
function structFrame(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="268" viewBox="0 0 400 268">${defs}
  <rect width="400" height="268" fill="#2a2620"/>
  <rect width="400" height="268" fill="url(#hatch)"/>
  <rect width="400" height="268" fill="url(#spot)"/>
  <path d="M0 200 Q200 188 400 204 L400 268 L0 268Z" fill="#000" opacity="0.22"/>
  <g filter="url(#pencil)">${body}</g>
  <rect width="400" height="268" fill="url(#hatch2)" opacity="0.6" style="mix-blend-mode:multiply"/>
  <rect width="400" height="268" fill="url(#vig)"/>
  <rect x="4" y="4" width="392" height="260" fill="none" stroke="#0d0b09" stroke-width="3" opacity="0.8"/>
</svg>`;
}

// Gölge taraması: bir şeklin alt yarısına koyu tarama
const shade = (d, op = 0.5) => `<path d="${d}" fill="url(#hatch)" opacity="${op}"/>`;

const ITEMS = {
  plasticTank: () => `
    <defs><linearGradient id="tankWhite" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8f8a7e"/><stop offset="0.35" stop-color="#e3ddcd"/><stop offset="0.7" stop-color="#cfc8b6"/><stop offset="1" stop-color="#6f6a5f"/></linearGradient></defs>
    <path d="M96 92 Q96 70 160 70 Q224 70 224 92 L224 226 Q224 244 160 244 Q96 244 96 226 Z" fill="url(#tankWhite)" ${S}/>
    ${[110, 142, 174, 206].map((y) => `<path d="M97 ${y} Q160 ${y + 12} 223 ${y}" fill="none" stroke="${INK}" stroke-width="2.4" opacity="0.7"/>`).join('')}
    <ellipse cx="160" cy="76" rx="40" ry="10" fill="#bdb6a6" ${S}/>
    <ellipse cx="160" cy="72" rx="30" ry="8" fill="url(#metal)" ${s2}/>
    <rect x="218" y="214" width="26" height="10" rx="3" fill="url(#brass)" ${s2}/>
    <rect x="238" y="210" width="8" height="20" rx="2" fill="url(#brass)" ${s2}/>
    <path d="M190 96 Q204 150 196 226" fill="none" stroke="#fff" stroke-width="5" opacity="0.25"/>
    ${shade('M170 72 Q224 72 224 92 L224 226 Q224 244 170 244 Z', 0.3)}`,
  bolts: () => {
    const bolt = (y, rot) => `<g transform="translate(160 ${y}) rotate(${rot})">
      <rect x="-95" y="-4" width="170" height="8" rx="3" fill="url(#wood)" ${s2}/>
      <path d="M75 -9 L105 0 L75 9 Z" fill="url(#metal)" ${s2}/>
      <path d="M-95 -4 L-112 -18 L-80 -4 Z" fill="url(#cloth)" ${s2}/>
      <path d="M-95 4 L-112 18 L-80 4 Z" fill="url(#cloth)" ${s2}/>
    </g>`;
    return bolt(175, -12) + bolt(200, -4) + bolt(222, 6);
  },
  bearTrap: () => {
    let teeth = '';
    for (let i = 0; i < 14; i++) {
      const a = Math.PI + (i / 13) * Math.PI;
      const x = 160 + Math.cos(a) * 88, y = 200 + Math.sin(a) * 38;
      teeth += `<path d="M${x - 6} ${y + 2} L${x} ${y - 16} L${x + 6} ${y + 2}Z" fill="url(#metal)" ${s2}/>`;
    }
    let teeth2 = '';
    for (let i = 0; i < 14; i++) {
      const a = (i / 13) * Math.PI;
      const x = 160 + Math.cos(a) * 88, y = 200 + Math.sin(a) * 38;
      teeth2 += `<path d="M${x - 6} ${y - 2} L${x} ${y - 18} L${x + 6} ${y - 2}Z" fill="url(#darkmetal)" ${s2}/>`;
    }
    return `
      <ellipse cx="160" cy="203" rx="96" ry="44" fill="none" stroke="${INK}" stroke-width="12"/>
      <ellipse cx="160" cy="203" rx="96" ry="44" fill="none" stroke="url(#rust)" stroke-width="7"/>
      ${teeth}${teeth2}
      <ellipse cx="160" cy="205" rx="26" ry="11" fill="url(#darkmetal)" ${S}/>
      <rect x="148" y="198" width="24" height="8" rx="2" fill="url(#rust)" ${s2}/>
      <path d="M256 214 q14 10 28 6 q14 -4 22 10" fill="none" stroke="${INK}" stroke-width="6"/>
      <path d="M256 214 q14 10 28 6 q14 -4 22 10" fill="none" stroke="#8d887d" stroke-width="3" stroke-dasharray="6 4"/>`;
  },
  barbedWire: () => {
    let loops = '';
    for (let i = 0; i < 6; i++) {
      const cx = 78 + i * 33;
      loops += `<ellipse cx="${cx}" cy="190" rx="26" ry="46" fill="none" stroke="${INK}" stroke-width="5" transform="rotate(-14 ${cx} 190)"/>
        <ellipse cx="${cx}" cy="190" rx="26" ry="46" fill="none" stroke="#a39d90" stroke-width="2.2" transform="rotate(-14 ${cx} 190)"/>`;
    }
    let barbs = '';
    for (let i = 0; i < 12; i++) {
      const x = 62 + i * 18, y = i % 2 ? 150 : 232;
      barbs += `<path d="M${x - 7} ${y - 7} L${x + 7} ${y + 7} M${x + 7} ${y - 7} L${x - 7} ${y + 7}" stroke="${INK}" stroke-width="4"/>
        <path d="M${x - 6} ${y - 6} L${x + 6} ${y + 6} M${x + 6} ${y - 6} L${x - 6} ${y + 6}" stroke="#c8c2b4" stroke-width="1.6"/>`;
    }
    return `<rect x="40" y="225" width="10" height="20" fill="url(#wood)" ${s2}/>${loops}${barbs}`;
  },
  lockpick: () => `
    <path d="M70 220 L250 220 L262 238 L58 238 Z" fill="url(#rust)" ${S}/>
    <path d="M70 220 L250 220 L240 204 L80 204 Z" fill="#5a3e28" ${S}/>
    ${[0, 1, 2, 3, 4].map((i) => {
      const x = 100 + i * 28;
      const tips = ['l 0 -12 l 8 -4', 'l 6 -6 l -6 -6 l 6 -6', 'q 10 -6 0 -14', 'l 0 -14 l 6 0', 'l 4 -4 l 4 4 l 4 -4'];
      return `<g transform="rotate(${-18 + i * 9} ${x} 215)"><rect x="${x - 6}" y="180" width="12" height="40" rx="3" fill="url(#black)" ${s2}/>
        <path d="M${x} 180 L${x} 100 ${tips[i]}" fill="none" stroke="${INK}" stroke-width="5"/>
        <path d="M${x} 180 L${x} 100 ${tips[i]}" fill="none" stroke="#c9c3b6" stroke-width="2"/></g>`;
    }).join('')}`,
  weaponParts: () => `
    <rect x="50" y="150" width="190" height="20" rx="4" fill="url(#darkmetal)" ${S}/>
    <rect x="232" y="146" width="22" height="28" rx="3" fill="url(#black)" ${S}/>
    <circle cx="58" cy="160" r="5" fill="#111"/>
    <path d="M70 212 ${Array.from({ length: 9 }, (_, i) => `q 6 -18 12 0`).join(' ')}" fill="none" stroke="${INK}" stroke-width="6"/>
    <path d="M70 212 ${Array.from({ length: 9 }, (_, i) => `q 6 -18 12 0`).join(' ')}" fill="none" stroke="#bdb6a6" stroke-width="2.4"/>
    <path d="M200 196 h50 v18 h-14 q-4 22 -18 24 q8 -12 4 -24 h-22 z" fill="url(#metal)" ${S}/>
    <rect x="120" y="226" width="60" height="16" rx="3" fill="url(#black)" ${S}/>
    <circle cx="132" cy="234" r="3" fill="#888"/><circle cx="168" cy="234" r="3" fill="#888"/>`,
  flashlight: () => `
    <path d="M205 170 L320 120 L320 250 L205 200 Z" fill="url(#glow)" opacity="0.8"/>
    <rect x="60" y="170" width="120" height="34" rx="8" fill="url(#black)" ${S}/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<line x1="${72 + i * 14}" y1="172" x2="${72 + i * 14}" y2="202" stroke="#111" stroke-width="2"/>`).join('')}
    <path d="M178 166 L210 156 L210 218 L178 208 Z" fill="url(#darkmetal)" ${S}/>
    <ellipse cx="210" cy="187" rx="8" ry="31" fill="#f1e2b5" ${S}/>
    <rect x="120" y="164" width="18" height="8" rx="2" fill="#7a2c22" ${s2}/>`,
  shockTrapMod: () => `
    <rect x="80" y="160" width="160" height="70" rx="6" fill="url(#olive)" ${S}/>
    <path d="M80 160 l20 -18 h160 l-20 18 z" fill="#8a8a66" ${S}/>
    <path d="M240 160 l20 -18 v70 l-20 18 z" fill="#3c3d2b" ${S}/>
    <rect x="100" y="176" width="52" height="30" rx="3" fill="#1c2414" ${s2}/>
    <path d="M118 180 l-8 14 h10 l-6 12" fill="none" stroke="#e8d27a" stroke-width="3"/>
    <circle cx="190" cy="190" r="10" fill="url(#brass)" ${s2}/><circle cx="220" cy="190" r="10" fill="url(#brass)" ${s2}/>
    <path d="M190 180 q-20 -60 -70 -70" fill="none" stroke="#7a2c22" stroke-width="4"/>
    <path d="M220 180 q30 -60 70 -66" fill="none" stroke="#1a1a1a" stroke-width="4"/>
    <path d="M118 104 l12 6 m-12 -6 l4 12" stroke="#cfc6b3" stroke-width="2"/>
    <path d="M150 128 l10 -18 l8 10 l12 -22" fill="none" stroke="#f1e2b5" stroke-width="3" opacity="0.9"/>`,
  nightScope: () => `
    <ellipse cx="240" cy="190" rx="34" ry="34" fill="url(#greenglow)"/>
    <rect x="70" y="168" width="150" height="46" rx="10" fill="url(#black)" ${S}/>
    <rect x="96" y="150" width="50" height="22" rx="5" fill="url(#darkmetal)" ${S}/>
    <circle cx="120" cy="161" r="5" fill="#111"/>
    <path d="M220 160 L250 156 L250 226 L220 222 Z" fill="url(#black)" ${S}/>
    <ellipse cx="250" cy="191" rx="9" ry="34" fill="#4d7a3a" ${S}/>
    <ellipse cx="252" cy="182" rx="3" ry="12" fill="#d6f0b8" opacity="0.8"/>
    <rect x="50" y="176" width="24" height="30" rx="6" fill="#2b2925" ${S}/>
    <path d="M90 214 q40 26 110 0" fill="none" stroke="${INK}" stroke-width="5"/>`,
  armorVest: () => `
    <path d="M110 92 L140 92 Q160 120 180 92 L210 92 L238 120 L230 250 L90 250 L82 120 Z" fill="url(#black)" ${S}/>
    <rect x="112" y="130" width="96" height="84" rx="6" fill="url(#darkmetal)" ${S}/>
    ${[0, 1, 2].map((i) => `<rect x="106" y="${222 + i * 0}" width="108" height="20" rx="3" fill="#3b3833" ${s2}/>`).join('')}
    ${[0, 1, 2, 3].map((i) => `<line x1="${120 + i * 26}" y1="222" x2="${120 + i * 26}" y2="242" stroke="#111" stroke-width="2"/>`).join('')}
    <circle cx="124" cy="140" r="3" fill="#aaa"/><circle cx="196" cy="140" r="3" fill="#aaa"/><circle cx="124" cy="204" r="3" fill="#aaa"/><circle cx="196" cy="204" r="3" fill="#aaa"/>
    ${shade('M160 130 L208 130 L208 214 L160 214Z', 0.45)}`,
  riotGear: () => `
    <path d="M60 100 L150 92 L156 250 L66 256 Z" fill="url(#blue)" opacity="0.85" ${S}/>
    <rect x="80" y="120" width="56" height="18" rx="3" fill="#cfd8e0" opacity="0.6" ${s2}/>
    <text x="85" y="134" font-family="Arial" font-weight="700" font-size="14" fill="#1a1a1a">POLİS</text>
    <path d="M170 210 Q166 130 228 126 Q290 130 284 210 Z" fill="url(#black)" ${S}/>
    <path d="M178 176 Q228 150 278 176 L276 214 L180 214 Z" fill="#7d93a6" opacity="0.7" ${S}/>
    <path d="M190 182 Q228 166 266 182" fill="none" stroke="#e8eef3" stroke-width="2" opacity="0.7"/>
    <rect x="172" y="212" width="112" height="12" rx="4" fill="#2b2925" ${s2}/>
    ${shade('M60 180 L153 174 L156 250 L66 256Z', 0.4)}`,
  insulin: () => `
    <g transform="rotate(-18 160 190)">
      <rect x="70" y="180" width="150" height="24" rx="4" fill="#e6e1d6" opacity="0.9" ${S}/>
      <rect x="74" y="184" width="70" height="16" fill="#9cc0d2" opacity="0.7"/>
      ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<line x1="${90 + i * 16}" y1="180" x2="${90 + i * 16}" y2="190" stroke="#333" stroke-width="1.5"/>`).join('')}
      <rect x="220" y="186" width="44" height="12" fill="url(#darkmetal)" ${s2}/>
      <rect x="40" y="186" width="32" height="12" fill="#c9c3b6" ${s2}/>
      <rect x="30" y="176" width="10" height="32" rx="2" fill="#c9c3b6" ${s2}/>
      <line x1="264" y1="192" x2="300" y2="192" stroke="${INK}" stroke-width="3"/>
    </g>
    <rect x="200" y="200" width="46" height="52" rx="6" fill="#d9e3e8" opacity="0.85" ${S}/>
    <rect x="200" y="216" width="46" height="22" fill="#f1ede3" ${s2}/>
    <rect x="206" y="186" width="34" height="16" rx="3" fill="#4a6f9a" ${S}/>`,
  fuel: () => `
    <path d="M90 110 L210 110 L226 128 L226 250 L90 250 Z" fill="url(#red)" ${S}/>
    <path d="M110 110 L110 92 L170 92 L170 110" fill="none" stroke="${INK}" stroke-width="12"/>
    <path d="M110 110 L110 92 L170 92 L170 110" fill="none" stroke="#8e3a30" stroke-width="7"/>
    <rect x="186" y="88" width="26" height="26" rx="3" fill="url(#darkmetal)" ${S}/>
    <path d="M104 140 L212 236 M212 140 L104 236" stroke="${INK}" stroke-width="10" opacity="0.6"/>
    <path d="M104 140 L212 236 M212 140 L104 236" stroke="#b55a4c" stroke-width="5"/>
    <path d="M226 128 L240 140 L240 254 L226 250 Z" fill="#3e1812" ${S}/>`,
  molotov: () => `
    <ellipse cx="160" cy="70" rx="38" ry="44" fill="url(#glow)"/>
    <path d="M150 96 q-18 -24 4 -46 q-4 18 10 22 q2 -18 16 -26 q-6 22 6 34 q8 -10 4 -22 q16 20 -4 40 z" fill="#e7a24a" ${s2}/>
    <path d="M156 98 q-6 -14 4 -24 q2 12 10 14 q4 -10 10 -12 q-2 14 -4 22 z" fill="#f6e2a0"/>
    <path d="M148 96 L172 96 L170 130 L150 130 Z" fill="url(#cloth)" ${S}/>
    <path d="M150 130 L170 130 L172 150 Q206 162 206 196 L206 250 L114 250 L114 196 Q114 162 148 150 Z" fill="url(#green)" opacity="0.92" ${S}/>
    <path d="M118 200 L202 200 L202 246 L118 246 Z" fill="#a88a4a" opacity="0.6"/>
    <path d="M128 164 Q124 200 130 236" fill="none" stroke="#e6f0d0" stroke-width="5" opacity="0.5"/>
    <rect x="124" y="176" width="72" height="20" fill="url(#paper)" ${s2}/>`,
  breachCharge: () => `
    <rect x="80" y="150" width="160" height="80" rx="4" fill="url(#olive)" ${S}/>
    <rect x="96" y="160" width="128" height="22" fill="#2b2b1e" ${s2}/>
    <text x="104" y="177" font-family="Courier New" font-weight="700" font-size="18" fill="#e25b45">00:10</text>
    ${[0, 1, 2].map((i) => `<rect x="96" y="${190 + i * 12}" width="128" height="10" fill="url(#brass)" ${s2} opacity="0.9"/>`).join('')}
    <path d="M100 150 q-30 -50 10 -70 q30 -14 60 10" fill="none" stroke="#7a2c22" stroke-width="5"/>
    <path d="M220 150 q30 -40 -4 -70" fill="none" stroke="#2f4b7a" stroke-width="5"/>
    <rect x="212" y="138" width="16" height="16" fill="#3c3d2b" ${s2}/>
    <text x="104" y="246" font-family="Arial" font-weight="700" font-size="11" fill="#d9d4c8">TEHLİKE</text>`,
  charcoal: () => {
    const lumps = [[110, 214, 30, 20, -12], [150, 220, 34, 22, 8], [194, 214, 30, 21, -6], [128, 188, 28, 19, 14], [172, 190, 31, 20, -18], [212, 192, 24, 17, 10], [150, 164, 26, 18, 4], [190, 166, 22, 15, -10]];
    return `
    <path d="M70 236 Q160 262 250 236 L240 250 Q160 272 80 250 Z" fill="url(#rust)" ${S}/>
    ${lumps.map(([x, y, rx, ry, r]) => `<g transform="rotate(${r} ${x} ${y})"><path d="M${x - rx} ${y} L${x - rx * 0.5} ${y - ry} L${x + rx * 0.6} ${y - ry * 0.9} L${x + rx} ${y + ry * 0.1} L${x + rx * 0.4} ${y + ry} L${x - rx * 0.7} ${y + ry * 0.8} Z" fill="url(#black)" ${S}/>
      <path d="M${x - rx * 0.4} ${y - ry * 0.6} L${x + rx * 0.3} ${y - ry * 0.5}" stroke="#8d887d" stroke-width="2" opacity="0.7"/></g>`).join('')}
    <path d="M232 150 q10 -16 0 -30 q-8 -12 4 -24" fill="none" stroke="#e6e1d6" stroke-width="4" opacity="0.3"/>
    <circle cx="150" cy="226" r="5" fill="#e7a24a" opacity="0.8"/>`;
  },
  gunpowder: () => `
    <path d="M84 250 Q160 196 236 250 Z" fill="#1d1b18" ${S}/>
    ${Array.from({ length: 40 }, (_, i) => `<circle cx="${96 + ((i * 37) % 132)}" cy="${232 + ((i * 13) % 16)}" r="1.6" fill="#8d887d" opacity="0.7"/>`).join('')}
    <rect x="186" y="92" width="64" height="112" rx="6" fill="url(#darkmetal)" ${S}/>
    <rect x="182" y="84" width="72" height="16" rx="3" fill="url(#metal)" ${S}/>
    <rect x="192" y="122" width="52" height="46" fill="url(#paper)" ${s2}/>
    <text x="198" y="142" font-family="Courier New" font-weight="700" font-size="13" fill="${INK}">BARUT</text>
    <path d="M206 154 l8 -8 l8 8 l8 -8" fill="none" stroke="#8e3a30" stroke-width="3"/>
    <path d="M70 150 Q100 110 150 120 Q170 150 140 196 Q100 206 70 150 Z" fill="url(#paper)" ${S}/>
    <path d="M150 120 l18 -22 l6 10 l-12 18" fill="url(#paper)" ${s2}/>
    <path d="M96 160 Q118 140 136 150" fill="none" stroke="${INK}" stroke-width="2" opacity="0.6"/>`,
  alcohol: () => `
    <path d="M144 70 L176 70 L176 104 Q206 118 206 150 L206 250 L114 250 L114 150 Q114 118 144 104 Z" fill="#d6e2e0" opacity="0.55" ${S}/>
    <path d="M118 170 L202 170 L202 246 L118 246 Z" fill="#e8f2ee" opacity="0.55"/>
    <rect x="140" y="56" width="40" height="18" rx="3" fill="url(#red)" ${S}/>
    <rect x="124" y="176" width="72" height="46" fill="url(#paper)" ${s2}/>
    <path d="M160 184 L160 214 M145 199 L175 199" stroke="#8e3a30" stroke-width="7"/>
    <text x="134" y="236" font-family="Courier New" font-weight="700" font-size="12" fill="${INK}">%70 SAF</text>
    <path d="M126 130 Q122 180 128 238" fill="none" stroke="#ffffff" stroke-width="5" opacity="0.5"/>
    <path d="M216 236 q12 -22 26 -8 q10 12 -2 20 z" fill="#d6e2e0" opacity="0.6" ${s2}/>`,
  motoJacket: () => `
    <path d="M160 72 L116 82 Q86 92 80 128 L64 226 Q62 238 76 240 L98 242 L108 150 L112 250 L208 250 L212 150 L222 242 L244 240 Q258 238 256 226 L240 128 Q234 92 204 82 Z" fill="url(#black)" ${S}/>
    <path d="M132 84 Q160 66 188 84 L184 94 Q160 80 136 94 Z" fill="#3a3632" ${s2}/>
    <path d="M160 82 L160 250" stroke="#8d887d" stroke-width="3" stroke-dasharray="4 3"/>
    <path d="M100 96 Q120 86 138 92 L134 122 Q116 120 96 126 Z" fill="url(#darkmetal)" ${s2}/>
    <path d="M220 96 Q200 86 182 92 L186 122 Q204 120 224 126 Z" fill="url(#darkmetal)" ${s2}/>
    <path d="M74 176 Q86 168 100 174 L98 204 Q84 200 70 206 Z" fill="url(#darkmetal)" ${s2}/>
    <path d="M246 176 Q234 168 220 174 L222 204 Q236 200 250 206 Z" fill="url(#darkmetal)" ${s2}/>
    <path d="M104 104 L130 100 M104 114 L130 110 M190 100 L216 104 M190 110 L216 114" stroke="#16120e" stroke-width="2"/>
    <path d="M112 196 L208 196 L208 206 L112 206 Z" fill="#c9c3b2" opacity="0.8" ${s2}/>
    <path d="M118 150 L148 150 M172 150 L202 150" stroke="#5a5650" stroke-width="3"/>
    ${shade('M190 90 L240 128 L256 226 L222 242 L212 150 L208 250 L170 250 L170 90 Z', 0.35)}`,
  warmCoat: () => `
    <path d="M160 70 L118 84 Q88 96 84 130 L70 238 L104 244 L112 150 L114 262 L206 262 L208 150 L216 244 L250 238 L236 130 Q232 96 202 84 Z" fill="url(#olive)" ${S}/>
    <path d="M160 70 L140 78 L150 120 L160 100 L170 120 L180 78 Z" fill="#cfc6b3" ${S}/>
    <path d="M140 78 Q130 60 160 56 Q190 60 180 78" fill="#cfc6b3" ${s2}/>
    <path d="M160 100 L160 262" stroke="${INK}" stroke-width="3"/>
    ${[130, 160, 190, 220].map((y) => `<circle cx="170" cy="${y}" r="5" fill="url(#brass)" ${s2}/>`).join('')}
    <path d="M122 190 L150 190 L150 212 L122 212 Z" fill="none" ${s2}/><path d="M176 190 L204 190 L204 212 L176 212 Z" fill="none" ${s2}/>
    ${shade('M190 90 L236 130 L250 238 L216 244 L208 150 L206 262 L170 262 L170 100 Z', 0.4)}
    <path d="M226 52 l6 10 l10 -2 l-6 8 l6 8 l-10 -2 l-6 10 l-2 -10 l-10 -2 l10 -4 z" fill="#e6e1d6" opacity="0.7"/>
    <path d="M74 58 l4 7 l7 -1 l-4 6 l4 6 l-7 -1 l-4 7 l-1 -7 l-7 -2 l7 -3 z" fill="#e6e1d6" opacity="0.55"/>`,
  seeds: () => `
    <path d="M90 90 L200 80 L214 236 L104 246 Z" fill="url(#paper)" ${S}/>
    <path d="M90 90 L200 80 L202 104 L92 114 Z" fill="#b8ad93" ${S}/>
    <path d="M150 130 q-20 30 0 60 q20 -30 0 -60 z" fill="#6e8a4a" ${s2}/>
    <path d="M150 190 L152 216" stroke="${INK}" stroke-width="3"/>
    <path d="M118 210 L196 202" stroke="#5c5444" stroke-width="2"/><path d="M120 224 L180 218" stroke="#5c5444" stroke-width="2"/>
    ${[[220, 222], [236, 230], [228, 240], [246, 220], [252, 238], [212, 244], [240, 248]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="4" fill="#b9935a" ${s2}/>`).join('')}`,
  vegetables: () => `
    <path d="M70 230 Q90 150 150 140 Q138 170 96 240 Z" fill="url(#orange)" ${S}/>
    ${[0, 1, 2, 3].map((i) => `<line x1="${96 + i * 10}" y1="${200 - i * 16}" x2="${106 + i * 10}" y2="${206 - i * 16}" stroke="${INK}" stroke-width="2"/>`).join('')}
    <path d="M150 140 q10 -30 30 -36 M150 140 q22 -16 40 -8 M150 140 q0 -26 10 -40" fill="none" stroke="#5d7a3a" stroke-width="5"/>
    <circle cx="198" cy="208" r="40" fill="url(#red)" ${S}/>
    <path d="M186 170 l12 8 l10 -10 l2 12 l12 2 l-14 6" fill="#5d7a3a" ${s2}/>
    <ellipse cx="186" cy="196" rx="10" ry="6" fill="#e8a99c" opacity="0.6"/>
    <circle cx="122" cy="224" r="30" fill="url(#green)" ${S}/>
    <path d="M104 214 q18 -18 36 0 M100 228 q22 -14 44 0" fill="none" stroke="${INK}" stroke-width="2"/>`,
  sterileKit: () => `
    <path d="M80 140 L240 140 L240 240 L80 240 Z" fill="url(#paper)" ${S}/>
    <path d="M80 140 L110 108 L270 108 L240 140 Z" fill="#d8d0bc" ${S}/>
    <path d="M240 140 L270 108 L270 208 L240 240 Z" fill="#8f8673" ${S}/>
    <rect x="140" y="160" width="40" height="64" fill="#a8342a" ${s2}/>
    <rect x="128" y="172" width="64" height="40" fill="#a8342a" ${s2}/>
    <text x="96" y="234" font-family="Arial" font-weight="700" font-size="11" fill="#3a3329">STERİL</text>
    <rect x="186" y="122" width="40" height="10" rx="2" fill="#bfc8cc" ${s2}/>`,
  antibiotics: () => `
    <rect x="120" y="120" width="80" height="120" rx="8" fill="url(#orange)" opacity="0.92" ${S}/>
    <rect x="114" y="98" width="92" height="28" rx="5" fill="#ece6d8" ${S}/>
    ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<line x1="${120 + i * 13}" y1="100" x2="${120 + i * 13}" y2="124" stroke="#8f8673" stroke-width="2"/>`).join('')}
    <rect x="124" y="150" width="72" height="56" fill="url(#paper)" ${s2}/>
    <text x="130" y="176" font-family="Arial" font-weight="700" font-size="12" fill="#3a3329">AMOKSİ</text>
    <text x="134" y="194" font-family="Arial" font-size="11" fill="#3a3329">500 mg</text>
    ${[[230, 230, 20], [252, 222, -30], [240, 246, 60]].map(([x, y, r]) => `<g transform="rotate(${r} ${x} ${y})"><rect x="${x - 14}" y="${y - 6}" width="14" height="12" rx="6" fill="#d6cfc0" ${s2}/><rect x="${x}" y="${y - 6}" width="14" height="12" rx="6" fill="#a8342a" ${s2}/></g>`).join('')}`,
  painkillers: () => `
    <g transform="rotate(-10 160 190)">
      <rect x="70" y="140" width="180" height="96" rx="6" fill="url(#metal)" ${S}/>
      ${[0, 1].map((r) => [0, 1, 2, 3, 4].map((c) => `<circle cx="${98 + c * 31}" cy="${168 + r * 40}" r="13" fill="#f2eee4" ${s2}/><ellipse cx="${94 + c * 31}" cy="${163 + r * 40}" rx="5" ry="3" fill="#fff" opacity="0.8"/>`).join('')).join('')}
      <circle cx="222" cy="208" r="13" fill="#2b2925" ${s2}/>
    </g>
    <circle cx="250" cy="246" r="11" fill="#f2eee4" ${s2}/><line x1="242" y1="246" x2="258" y2="246" stroke="#555" stroke-width="2"/>`,
  powerbank: () => `
    <rect x="80" y="150" width="140" height="80" rx="12" fill="url(#black)" ${S}/>
    <path d="M80 162 Q80 150 92 150 L208 150 Q220 150 220 162 L230 150 Q232 140 222 140 L104 140 Q92 140 88 148 Z" fill="#5f5a52" ${s2}/>
    ${[0, 1, 2, 3].map((i) => `<circle cx="${110 + i * 14}" cy="212" r="4" fill="${i < 3 ? '#8fd16a' : '#2e3a26'}"/>`).join('')}
    <rect x="160" y="166" width="44" height="26" rx="3" fill="#2b2925" ${s2}/>
    <path d="M178 172 l-6 9 h8 l-6 9" fill="none" stroke="#e8d27a" stroke-width="2.4"/>
    <rect x="220" y="182" width="12" height="16" fill="#8d887d" ${s2}/>
    <path d="M232 190 q40 0 40 30 q0 26 -40 26" fill="none" stroke="${INK}" stroke-width="5"/>
    <path d="M232 190 q40 0 40 30 q0 26 -40 26" fill="none" stroke="#6b665d" stroke-width="2.4"/>`,
  machete: () => `
    <g transform="rotate(-16 160 190)">
      <path d="M118 176 L268 168 Q292 170 290 186 Q270 206 118 204 Z" fill="url(#metal)" ${S}/>
      <path d="M124 196 L270 190" stroke="#efece4" stroke-width="2" opacity="0.7"/>
      <rect x="104" y="170" width="16" height="40" rx="3" fill="url(#darkmetal)" ${S}/>
      <path d="M30 182 Q26 190 30 198 L104 200 L104 180 Z" fill="url(#wood)" ${S}/>
      <circle cx="56" cy="190" r="3" fill="#c9a066"/><circle cx="84" cy="190" r="3" fill="#c9a066"/>
      ${shade('M118 190 L270 186 Q280 196 270 200 L118 204Z', 0.35)}
    </g>`,
  rifle: () => `
    <g transform="rotate(-8 160 180)">
      <rect x="150" y="160" width="150" height="10" fill="url(#darkmetal)" ${S}/>
      <rect x="292" y="154" width="8" height="10" fill="#222" ${s2}/>
      <path d="M90 154 L200 154 L200 184 L90 184 Z" fill="url(#black)" ${S}/>
      <path d="M132 184 L148 184 L158 236 L138 238 Z" fill="url(#black)" ${S}/>
      <path d="M104 184 q4 24 -6 30" fill="none" stroke="${INK}" stroke-width="5"/>
      <path d="M90 156 L30 168 L22 206 L40 208 L92 184 Z" fill="url(#wood)" ${S}/>
      <rect x="110" y="138" width="60" height="14" rx="4" fill="#2b2925" ${S}/>
      <path d="M200 160 L250 160 L250 180 L200 182 Z" fill="url(#wood)" ${S}/>
    </g>`,
  shotgun: () => `
    <g transform="rotate(-6 160 180)">
      <rect x="130" y="158" width="170" height="12" rx="3" fill="url(#darkmetal)" ${S}/>
      <rect x="140" y="172" width="150" height="10" rx="3" fill="url(#black)" ${S}/>
      <rect x="190" y="168" width="64" height="22" rx="5" fill="url(#wood)" ${S}/>
      ${[0, 1, 2, 3, 4, 5].map((i) => `<line x1="${196 + i * 10}" y1="170" x2="${196 + i * 10}" y2="188" stroke="${INK}" stroke-width="1.5"/>`).join('')}
      <path d="M96 156 L140 156 L140 186 L96 190 Z" fill="url(#darkmetal)" ${S}/>
      <path d="M104 188 q6 22 -8 26" fill="none" stroke="${INK}" stroke-width="5"/>
      <path d="M96 158 L28 176 L22 218 L44 218 L98 190 Z" fill="url(#wood)" ${S}/>
    </g>`,
  shells: () => {
    const shell = (x, y, r) => `<g transform="rotate(${r} ${x} ${y})">
      <rect x="${x - 15}" y="${y - 44}" width="30" height="62" rx="4" fill="url(#red)" ${S}/>
      ${[0, 1, 2, 3].map((i) => `<line x1="${x - 14}" y1="${y - 36 + i * 12}" x2="${x + 14}" y2="${y - 36 + i * 12}" stroke="#5a2018" stroke-width="1.5"/>`).join('')}
      <rect x="${x - 17}" y="${y + 16}" width="34" height="20" rx="3" fill="url(#brass)" ${S}/>
      <ellipse cx="${x}" cy="${y - 44}" rx="15" ry="4" fill="#5a2018" ${s2}/>
    </g>`;
    return shell(110, 196, -8) + shell(160, 190, 4) + shell(214, 200, 14) + `<g transform="rotate(84 200 236)">${''}</g>
      <g transform="rotate(88 250 230)"><rect x="235" y="200" width="30" height="62" rx="4" fill="url(#red)" ${S}/><rect x="233" y="256" width="34" height="18" rx="3" fill="url(#brass)" ${S}/></g>`;
  },
  shovel: () => `
    <g transform="rotate(-30 160 180)">
      <rect x="40" y="172" width="150" height="14" rx="5" fill="url(#wood)" ${S}/>
      <path d="M18 166 L40 166 L40 192 L18 192 Q8 179 18 166 Z" fill="url(#black)" ${S}/>
      <rect x="188" y="170" width="24" height="18" fill="url(#darkmetal)" ${S}/>
      <path d="M212 152 L268 146 Q300 179 268 212 L212 206 Z" fill="url(#metal)" ${S}/>
      <path d="M220 160 L262 156" stroke="#efece4" stroke-width="2" opacity="0.6"/>
      ${shade('M212 180 L284 180 Q290 200 268 212 L212 206Z', 0.45)}
    </g>`,
  crossbow: () => `
    <path d="M60 190 L250 172 L254 190 L66 210 Z" fill="url(#wood)" ${S}/>
    <path d="M60 190 L28 200 L30 232 L70 214 Z" fill="url(#wood)" ${S}/>
    <path d="M232 112 Q270 180 236 252" fill="none" stroke="${INK}" stroke-width="11"/>
    <path d="M232 112 Q270 180 236 252" fill="none" stroke="url(#darkmetal)" stroke-width="6"/>
    <path d="M232 112 L150 182 L236 252" fill="none" stroke="#cfc6b3" stroke-width="2"/>
    <path d="M150 178 L270 168" stroke="${INK}" stroke-width="5"/>
    <path d="M150 178 L270 168" stroke="#a88a5a" stroke-width="2.4"/>
    <path d="M266 162 L284 166 L268 176 Z" fill="url(#metal)" ${s2}/>
    <path d="M118 204 q4 22 -8 26" fill="none" stroke="${INK}" stroke-width="5"/>
    <rect x="130" y="166" width="36" height="12" rx="3" fill="url(#darkmetal)" ${s2}/>`,
};

const STRUCTS = {
  waterTank: () => `
    <defs><linearGradient id="tankWhite" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8f8a7e"/><stop offset="0.35" stop-color="#e3ddcd"/><stop offset="0.7" stop-color="#cfc8b6"/><stop offset="1" stop-color="#6f6a5f"/></linearGradient></defs>
    <rect x="0" y="0" width="400" height="206" fill="#3a3229"/>
    ${Array.from({ length: 6 }, (_, r) => Array.from({ length: 9 }, (_, c) => `<rect x="${c * 48 - (r % 2) * 24}" y="${r * 34}" width="46" height="32" fill="#54483c" stroke="#1c1712" stroke-width="2"/>`).join('')).join('')}
    <rect x="96" y="186" width="190" height="16" fill="url(#wood)" ${S}/>
    ${[104, 150, 196, 242].map((x) => `<rect x="${x}" y="200" width="36" height="12" fill="url(#wood)" ${s2}/>`).join('')}
    <path d="M118 62 Q118 44 190 44 Q262 44 262 62 L262 176 Q262 190 190 190 Q118 190 118 176 Z" fill="url(#tankWhite)" ${S}/>
    ${[78, 108, 138, 166].map((y) => `<path d="M119 ${y} Q190 ${y + 12} 261 ${y}" fill="none" stroke="${INK}" stroke-width="2.2" opacity="0.65"/>`).join('')}
    <ellipse cx="190" cy="48" rx="34" ry="8" fill="url(#metal)" ${s2}/>
    <path d="M206 46 Q220 10 300 12 L400 12" fill="none" stroke="${INK}" stroke-width="10"/>
    <path d="M206 46 Q220 10 300 12 L400 12" fill="none" stroke="#2f3a2a" stroke-width="6"/>
    <rect x="256" y="160" width="26" height="9" rx="3" fill="url(#brass)" ${s2}/>
    <rect x="276" y="156" width="7" height="18" rx="2" fill="url(#brass)" ${s2}/>
    <path d="M284 176 L284 190" stroke="#8fa3b5" stroke-width="3" stroke-dasharray="3 4"/>
    <path d="M268 196 L300 196 L296 228 L272 228 Z" fill="url(#darkmetal)" ${S}/>
    <ellipse cx="284" cy="196" rx="16" ry="4" fill="#8fa3b5" opacity="0.8"/>
    <rect x="44" y="150" width="40" height="56" rx="6" fill="url(#blue)" ${S}/>
    <rect x="56" y="142" width="16" height="10" rx="2" fill="url(#darkmetal)" ${s2}/>
    ${shade('M200 44 Q262 44 262 62 L262 176 Q262 190 200 190 Z', 0.3)}`,
  steelDoor: () => `
    <rect x="0" y="0" width="400" height="200" fill="#3a3229"/>
    ${Array.from({ length: 6 }, (_, r) => Array.from({ length: 9 }, (_, c) => `<rect x="${c * 48 - (r % 2) * 24}" y="${r * 34}" width="46" height="32" fill="#4b4036" stroke="#1c1712" stroke-width="2"/>`).join('')).join('')}
    <rect x="128" y="20" width="144" height="196" fill="#15110d" ${S}/>
    <rect x="138" y="28" width="124" height="186" fill="url(#darkmetal)" ${S}/>
    ${[0, 1, 2].map((i) => `<rect x="146" y="${44 + i * 56}" width="108" height="40" fill="none" stroke="#1c1712" stroke-width="2.5"/>`).join('')}
    ${[0, 1, 2, 3, 4, 5].map((i) => `<circle cx="146" cy="${40 + i * 32}" r="3.5" fill="#bdb6a6"/><circle cx="254" cy="${40 + i * 32}" r="3.5" fill="#bdb6a6"/>`).join('')}
    <rect x="232" y="112" width="18" height="30" rx="3" fill="url(#metal)" ${S}/>
    <rect x="112" y="86" width="176" height="14" fill="url(#rust)" ${S}/>
    <rect x="112" y="150" width="176" height="14" fill="url(#rust)" ${S}/>
    <rect x="104" y="80" width="14" height="26" fill="#2b2925" ${s2}/><rect x="282" y="80" width="14" height="26" fill="#2b2925" ${s2}/>
    <rect x="104" y="144" width="14" height="26" fill="#2b2925" ${s2}/><rect x="282" y="144" width="14" height="26" fill="#2b2925" ${s2}/>
    <rect x="180" y="52" width="40" height="10" rx="2" fill="#111" ${s2}/>
    ${shade('M200 28 L262 28 L262 214 L200 214Z', 0.35)}`,
  insulation: () => `
    <rect x="0" y="0" width="400" height="206" fill="#3a3229"/>
    ${Array.from({ length: 6 }, (_, r) => Array.from({ length: 9 }, (_, c) => `<rect x="${c * 48 - (r % 2) * 24}" y="${r * 34}" width="46" height="32" fill="#54483c" stroke="#1c1712" stroke-width="2"/>`).join('')).join('')}
    ${[0, 1, 2, 3].map((i) => `<rect x="${70 + i * 66}" y="34" width="60" height="160" fill="#8a7a5e" ${S}/>
      ${Array.from({ length: 9 }, (_, k) => `<path d="M${74 + i * 66} ${46 + k * 16} q26 ${k % 2 ? 6 : -6} 52 0" fill="none" stroke="#5c4f42" stroke-width="2" opacity="0.8"/>`).join('')}`).join('')}
    ${[60, 194].map((y) => `<rect x="56" y="${y - 8}" width="288" height="14" fill="url(#wood)" ${S}/>`).join('')}
    ${[70, 136, 202, 268, 330].map((x) => `<circle cx="${x}" cy="59" r="3" fill="url(#metal)"/><circle cx="${x}" cy="193" r="3" fill="url(#metal)"/>`).join('')}
    ${shade('M268 34 L328 34 L328 194 L268 194 Z', 0.35)}
    <path d="M24 120 q14 -10 4 -22 q-8 -10 4 -20" fill="none" stroke="#e6e1d6" stroke-width="3" opacity="0.4"/>
    <rect x="0" y="200" width="400" height="8" fill="#1c1712"/>`,
  hiddenStash: () => `
    <rect x="0" y="0" width="400" height="206" fill="#3a3229"/>
    ${Array.from({ length: 6 }, (_, r) => Array.from({ length: 9 }, (_, c) => `<rect x="${c * 48 - (r % 2) * 24}" y="${r * 34}" width="46" height="32" fill="#54483c" stroke="#1c1712" stroke-width="2"/>`).join('')).join('')}
    <path d="M140 70 L262 70 L262 172 L140 172 Z" fill="#100d0a" ${S}/>
    <rect x="150" y="122" width="102" height="6" fill="url(#wood)" ${s2}/>
    ${[0, 1, 2].map((i) => `<rect x="${158 + i * 30}" y="${92}" width="24" height="30" rx="3" fill="url(#metal)" ${s2}/><rect x="${158 + i * 30}" y="${100}" width="24" height="12" fill="#8e3a30" opacity="0.8"/>`).join('')}
    <rect x="160" y="138" width="50" height="30" fill="url(#olive)" ${s2}/>
    <rect x="216" y="134" width="32" height="34" rx="4" fill="url(#red)" ${s2}/>
    <g transform="rotate(-14 300 190)"><rect x="262" y="140" width="96" height="66" fill="#54483c" ${S}/>
      ${[0, 1].map((r) => [0, 1].map((c) => `<rect x="${264 + c * 47}" y="${142 + r * 32}" width="44" height="30" fill="#5c4f42" stroke="#1c1712" stroke-width="2"/>`).join('')).join('')}</g>
    ${[[120, 214], [132, 220], [146, 212], [110, 224]].map(([x, y]) => `<rect x="${x}" y="${y}" width="10" height="7" fill="#6b5c4c" ${s2}/>`).join('')}
    <ellipse cx="200" cy="122" rx="90" ry="70" fill="url(#glow)" opacity="0.25"/>`,
  airPurifier: () => `
    <rect x="0" y="0" width="400" height="200" fill="#3a3229"/>
    <path d="M60 196 L340 196" stroke="#1c1712" stroke-width="3"/>
    <rect x="130" y="70" width="140" height="130" rx="8" fill="url(#metal)" ${S}/>
    <circle cx="200" cy="128" r="46" fill="#2b2925" ${S}/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M200 128 q${Math.cos(i) * 30} ${Math.sin(i) * 30} ${Math.cos(i + 0.9) * 40} ${Math.sin(i + 0.9) * 40}" fill="none" stroke="#8d887d" stroke-width="5"/>`).join('')}
    <circle cx="200" cy="128" r="8" fill="url(#brass)" ${s2}/>
    ${[0, 1, 2, 3, 4].map((i) => `<line x1="${158 + i * 21}" y1="84" x2="${158 + i * 21}" y2="174" stroke="#1c1712" stroke-width="1.6" opacity="0.6"/>`).join('')}
    <rect x="146" y="180" width="108" height="12" rx="2" fill="#2b2925" ${s2}/>
    <circle cx="160" cy="186" r="3" fill="#8fd16a"/>
    <path d="M270 120 L304 120 L304 60 L360 60" fill="none" stroke="${INK}" stroke-width="12"/>
    <path d="M270 120 L304 120 L304 60 L360 60" fill="none" stroke="#8d887d" stroke-width="7"/>
    <path d="M180 60 q-10 -20 6 -30 q14 -10 4 -26 M210 62 q12 -18 -2 -30 q-12 -12 2 -26 M236 66 q-8 -16 6 -26" fill="none" stroke="#e6e1d6" stroke-width="5" opacity="0.35"/>`,
};

(async () => {
  fs.mkdirSync(path.join(OUT, 'items'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'structures'), { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const only = process.argv[3]?.split(',');
  for (const [kind, set, w, h] of [['items', ITEMS, 320, 320], ['structures', STRUCTS, 400, 268]]) {
    for (const [id, fn] of Object.entries(set)) {
      if (only && !only.includes(id)) continue;
      const svg = kind === 'items' ? itemFrame(fn()) : structFrame(fn());
      await page.setViewportSize({ width: w, height: h });
      await page.setContent(`<html><body style="margin:0;background:#000">${svg}</body></html>`);
      await page.screenshot({ path: path.join(OUT, kind, `${id}.jpg`), type: 'jpeg', quality: 86, clip: { x: 0, y: 0, width: w, height: h } });
    }
  }
  await browser.close();
  console.log('ok');
})();
