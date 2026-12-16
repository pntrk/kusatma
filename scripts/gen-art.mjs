#!/usr/bin/env node
// Oyun görsellerini Gemini görüntü modeliyle yeniden üretir.
// Her görsel, kendi orijinali referans verilerek üretilir: kompozisyon (harita pinleri, sığınak odaları
// gibi üstüne hizalanmış katmanlar) korunur, kalite ve ışık yükselir, neon vurgular eklenir.
//
//   node scripts/gen-art.mjs --only items --limit 3      # art-staging/ içine üretir (oyuna dokunmaz)
//   node scripts/gen-art.mjs --only items/scrap.jpg      # tek dosya
//   node scripts/gen-art.mjs --apply items/scrap.jpg     # onaylananı oyuna kopyalar (ya da --apply all)
//
// Anahtar: .env içindeki GEMINI_API_KEY (git'e girmez). Model: GEMINI_IMAGE_MODEL (varsayılan aşağıda).
// Boyutlandırma için sharp gerekir; projede yoksa SHARP_FROM ile sharp kurulu bir klasör gösterilebilir.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STAGE = join(ROOT, 'art-staging');

function env(name) {
  if (process.env[name]) return process.env[name];
  const file = join(ROOT, '.env');
  if (!existsSync(file)) return undefined;
  const m = readFileSync(file, 'utf8').match(new RegExp(`^${name}=(.*)$`, 'm'));
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : undefined;
}

function loadSharp() {
  const tries = [ROOT, process.env.SHARP_FROM].filter(Boolean);
  for (const dir of tries) {
    try {
      return createRequire(join(dir, 'package.json'))('sharp');
    } catch {
      /* sıradaki */
    }
  }
  throw new Error('sharp bulunamadı: projeye kur ya da SHARP_FROM=<sharp kurulu klasör> ver');
}

const MODEL = env('GEMINI_IMAGE_MODEL') ?? 'gemini-3-pro-image';

/** Ortak sanat yönetimi: tüm görseller aynı dünyadan görünsün. */
const STYLE = `Art direction for KUSATMA, a survival strategy game set in a besieged Eastern European city during a war winter.
Gritty painterly realism like a high-end PC strategy game: muted, desaturated palette (soot black, rust, concrete grey, cold steel blue),
dramatic chiaroscuro lighting, visible wear, dust and damage, believable materials.
Add selective NEON accents that work as in-world light sources only: cyan emergency glow, sodium-amber lamp light,
a rare faint magenta reflection. Subtle and atmospheric, never cartoonish, never hiding the subject.
Absolutely no text, letters, numbers, logos, watermarks, borders or user interface elements.
Use the attached image as the exact reference: keep the same subject, composition, framing, camera angle,
object placement and silhouette. Improve detail, lighting, materials and clarity.`;

const CATEGORY = {
  items: `This is an inventory ITEM ICON. One single object, centered, filling about 70% of the frame, on a dark neutral
background with a soft vignette. Studio rim light with a faint cyan neon edge so it reads clearly at 64 pixels. Same object as the reference.`,
  characters: `This is a CHARACTER PORTRAIT. Keep the same person: same age, gender, face shape, hair and expression.
Head-and-shoulders, practical wartime civilian clothing (layered jacket, scarf, work clothes; never dresses or formal wear).
Tired, determined, dirt on skin. Warm amber key light from one side, faint cyan neon fill from the other.`,
  locations: `This is a LOCATION illustration of a city building used on the night map. Same building, same viewpoint.
Night in the siege: broken windows, sandbags, debris, a flickering sodium lamp and a cyan emergency light inside.`,
  structures: `This is a piece of SHELTER EQUIPMENT built by survivors in a basement. Same object, same angle,
improvised from scrap, wood and salvaged parts. Lit by a warm lamp with a small cyan neon indicator light.`,
  scenes: `This image is a GAME BOARD with interactive markers aligned to it. Every street, building, river, bridge,
room, wall, door and floor must stay in EXACTLY the same position and size. Only repaint surfaces and lighting.`,
  story: `This is a full-screen STORY CINEMATIC illustration. Same scene and composition, more cinematic and dramatic,
volumetric light, film-grade color grading with neon accents in the dark.`,
};

/** Oyunun kullandığı görseller ve kategorileri. */
function manifest() {
  const out = [];
  for (const cat of ['items', 'characters', 'locations', 'structures', 'scenes']) {
    const dir = join(ROOT, 'public', 'art', cat);
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.jpg'))) {
      out.push({ id: `${cat}/${f}`, cat, path: join(dir, f) });
    }
  }
  const art = readFileSync(join(ROOT, 'src', 'art.ts'), 'utf8');
  for (const m of art.matchAll(/from '\.\/assets\/images\/([^']+\.jpg)'/g)) {
    const f = m[1];
    const cat = /city_map|shelter_cutaway/.test(f) ? 'scenes' : 'story';
    out.push({ id: `images/${f}`, cat, path: join(ROOT, 'src', 'assets', 'images', f) });
  }
  return out;
}

const RATIOS = [
  ['1:1', 1],
  ['4:3', 4 / 3],
  ['3:2', 3 / 2],
  ['16:9', 16 / 9],
  ['21:9', 21 / 9],
];
const nearestRatio = (w, h) => RATIOS.reduce((a, b) => (Math.abs(b[1] - w / h) < Math.abs(a[1] - w / h) ? b : a))[0];

async function generate(item, sharp, key) {
  const src = readFileSync(item.path);
  const meta = await sharp(src).metadata();
  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: src.toString('base64') } },
          { text: `${STYLE}\n\n${CATEGORY[item.cat]}` },
        ],
      },
    ],
    generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: nearestRatio(meta.width, meta.height) } },
  };
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
    });
    if (res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, 4000 * 2 ** attempt));
      continue;
    }
    const json = await res.json();
    if (!res.ok) throw new Error(`${res.status} ${JSON.stringify(json).slice(0, 300)}`);
    const part = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!part) throw new Error(`görsel dönmedi: ${JSON.stringify(json).slice(0, 300)}`);
    const out = await sharp(Buffer.from(part.inlineData.data, 'base64'))
      .resize(meta.width, meta.height, { fit: 'cover', position: 'centre' })
      .jpeg({ quality: 86, mozjpeg: true })
      .toBuffer();
    const dest = join(STAGE, item.id);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, out);
    return dest;
  }
  throw new Error('çok fazla yeniden deneme (kota)');
}

function writeContactSheet(items) {
  const rows = items
    .filter((it) => existsSync(join(STAGE, it.id)))
    .map((it) => {
      const before = relative(STAGE, it.path).replace(/\\/g, '/');
      return `<figure><figcaption>${it.id}</figcaption><div><img src="${before}" loading="lazy"><img src="${it.id}" loading="lazy"></div></figure>`;
    })
    .join('\n');
  writeFileSync(
    join(STAGE, 'index.html'),
    `<!doctype html><meta charset="utf-8"><title>Görsel önizleme</title><style>
body{background:#111;color:#ddd;font:14px system-ui;margin:20px}figure{margin:0 0 24px}
div{display:grid;grid-template-columns:1fr 1fr;gap:8px}img{width:100%;border-radius:6px;background:#000}
figcaption{margin-bottom:6px;color:#aaa}</style><h1>Önce / sonra</h1>${rows}`,
  );
}

async function main() {
  const args = process.argv.slice(2);
  const all = manifest();
  const applyIdx = args.indexOf('--apply');
  if (applyIdx >= 0) {
    const which = args[applyIdx + 1];
    const chosen = which === 'all' ? all : all.filter((x) => x.id === which || x.id.startsWith(`${which}/`));
    let n = 0;
    for (const it of chosen) {
      const staged = join(STAGE, it.id);
      if (!existsSync(staged)) continue;
      copyFileSync(staged, it.path);
      n++;
    }
    console.log(`${n} görsel oyuna kopyalandı`);
    return;
  }
  const key = env('GEMINI_API_KEY');
  if (!key) throw new Error('.env içinde GEMINI_API_KEY yok');
  const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
  const limit = args.includes('--limit') ? Number(args[args.indexOf('--limit') + 1]) : Infinity;
  const skipDone = args.includes('--resume');
  let list = all.filter((x) => !only || x.id === only || x.cat === only || x.id.startsWith(`${only}/`));
  if (skipDone) list = list.filter((x) => !existsSync(join(STAGE, x.id)));
  list = list.slice(0, limit);
  const sharp = loadSharp();
  console.log(`${MODEL}: ${list.length} görsel`);
  let next = 0;
  let ok = 0;
  const failed = [];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      while (next < list.length) {
        const it = list[next++];
        try {
          await generate(it, sharp, key);
          ok++;
          console.log(`✓ ${it.id}`);
        } catch (err) {
          failed.push(it.id);
          console.log(`✗ ${it.id}: ${String(err.message ?? err).slice(0, 200)}`);
        }
      }
    }),
  );
  writeContactSheet(all);
  console.log(`bitti: ${ok} üretildi, ${failed.length} başarısız · önizleme: art-staging/index.html`);
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
