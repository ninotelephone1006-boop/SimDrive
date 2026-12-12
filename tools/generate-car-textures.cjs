#!/usr/bin/env node
/*
 * Générateur déterministe des textures de la voiture.
 * Aucune dépendance : PNG 8 bits RGBA écrits avec zlib.
 *
 *   node tools/generate-car-textures.cjs
 *
 * Fichiers produits dans assets/ :
 *   paint-flake-normal.png   micro-facettes métallisées de la peinture
 *   paint-roughness.png      peau d'orange / variation du vernis
 *   tire-tread-normal.png    sculpture de la bande de roulement
 *   tire-sidewall.png        flanc de pneu (marquages moulés + grain)
 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const OUT = path.join(__dirname, '..', 'assets');

/* ------------------------------------------------------------------ PNG */

function chunk(type, data) {
  const size = Buffer.alloc(4);
  size.writeUInt32BE(data.length, 0);
  const tag = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(Buffer.concat([tag, data])) >>> 0, 0);
  return Buffer.concat([size, tag, data, crc]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filtre "none"
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // 8 bits par canal
  header[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* --------------------------------------------------------------- helpers */

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const TAU = Math.PI * 2;

function hash(x, y) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Bruit de valeur lissé et raccordable (grille dont les bords bouclent).
function tileNoise(u, v, freq, seed) {
  const fx = u * freq, fy = v * freq;
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const tx = fx - x0, ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const corner = (i, j) => hash(
    ((i % freq) + freq) % freq + seed * 131,
    ((j % freq) + freq) % freq + seed * 577,
  );
  const top = mix(corner(x0, y0), corner(x0 + 1, y0), sx);
  const bottom = mix(corner(x0, y0 + 1), corner(x0 + 1, y0 + 1), sx);
  return mix(top, bottom, sy);
}

function writePng(name, width, height, painter) {
  const data = Buffer.alloc(width * height * 4);
  const px = [0, 0, 0, 255];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      painter(x, y, px);
      const i = (y * width + x) * 4;
      data[i] = clamp(px[0], 0, 255);
      data[i + 1] = clamp(px[1], 0, 255);
      data[i + 2] = clamp(px[2], 0, 255);
      data[i + 3] = clamp(px[3], 0, 255);
    }
  }
  fs.writeFileSync(path.join(OUT, name), encodePng(width, height, data));
  console.log(`→ assets/${name} (${width}×${height})`);
}

/* ------------------------------------------------------ peinture : flakes */

// Normal map de micro-facettes : chaque petite cellule reçoit une inclinaison
// aléatoire (paillettes métallisées), plus une ondulation douce de vernis.
const FLAKE = 256;
const CELL = 4; // taille d'une paillette en pixels
const flakeNormals = new Float32Array((FLAKE / CELL) * (FLAKE / CELL) * 2);
for (let i = 0; i < flakeNormals.length / 2; i++) {
  const a = hash(i, 17) * TAU;
  const r = 0.18 + hash(i, 91) * 0.42;
  flakeNormals[i * 2] = Math.cos(a) * r;
  flakeNormals[i * 2 + 1] = Math.sin(a) * r;
}

writePng('paint-flake-normal.png', FLAKE, FLAKE, (x, y, px) => {
  const u = x / FLAKE, v = y / FLAKE;
  const gx = Math.floor(x / CELL), gy = Math.floor(y / CELL);
  const fi = (gy * (FLAKE / CELL) + gx) * 2;
  // Peau d'orange : deux ondulations basses fréquences, périodiques.
  const peelX = 0.055 * Math.sin(TAU * (u * 3 + v * 2)) + 0.03 * Math.sin(TAU * (u * 7 - v * 4) + 1.7);
  const peelY = 0.055 * Math.cos(TAU * (v * 3 - u * 2)) + 0.03 * Math.cos(TAU * (v * 7 + u * 4) + 0.6);
  let nx = flakeNormals[fi] + peelX;
  let ny = flakeNormals[fi + 1] + peelY;
  const len = Math.hypot(nx, ny, 1);
  px[0] = (nx / len * 0.5 + 0.5) * 255;
  px[1] = (ny / len * 0.5 + 0.5) * 255;
  px[2] = (1 / len * 0.5 + 0.5) * 255;
  px[3] = 255;
});

/* --------------------------------------------------- peinture : roughness */

writePng('paint-roughness.png', 256, 256, (x, y, px) => {
  const u = x / 256, v = y / 256;
  // Vernis irrégulier : taches organiques + peau d'orange fine, sans motif directionnel.
  const blotch = 0.5
    + (tileNoise(u, v, 5, 1) - 0.5) * 0.9
    + (tileNoise(u, v, 11, 2) - 0.5) * 0.35;
  const peel = 0.5 + (tileNoise(u, v, 33, 3) - 0.5) * 0.5;
  const grain = hash(x, y) - 0.5;
  const value = 132 + (blotch - 0.5) * 46 + (peel - 0.5) * 12 + grain * 6;
  px[0] = px[1] = px[2] = value;
  px[3] = 255;
});

/* ----------------------------------------------------- pneu : sculpture */

const TREAD = 512;

function treadHeight(u, v) {
  let h = 0.55;
  // Rainures circonférentielles (3) + épaules.
  for (const center of [0.19, 0.5, 0.81]) {
    h -= 0.95 * smoothstep(0.052, 0.018, Math.abs(v - center));
  }
  const edge = Math.min(v, 1 - v);
  h -= 0.8 * smoothstep(0.05, 0.016, edge);

  // Lamelles obliques sur les deux couronnes.
  for (const center of [0.345, 0.655]) {
    const lean = center < 0.5 ? 0.55 : -0.55;
    const uu = u + lean * (v - center);
    const phase = ((uu * 6) % 1 + 1) % 1;
    const line = Math.min(Math.abs(phase - 0.5), 1 - Math.abs(phase - 0.5));
    h -= 0.5 * smoothstep(0.052, 0.014, line) * smoothstep(0.16, 0.075, Math.abs(v - center));
  }

  // Entailles d'épaulement.
  const shoulder = smoothstep(0.15, 0.075, Math.abs(v - 0.5));
  if (shoulder > 0) {
    const phase = ((u * 4 + (v > 0.5 ? 0.5 : 0)) % 1 + 1) % 1;
    const line = Math.min(Math.abs(phase - 0.5), 1 - Math.abs(phase - 0.5));
    h -= 0.42 * smoothstep(0.06, 0.016, line) * shoulder;
  }

  // Grain de gomme.
  h += 0.018 * Math.sin(TAU * (u * 29 + v * 11)) + 0.012 * Math.sin(TAU * (u * 7 - v * 43) + 2.1);
  return h;
}

writePng('tire-tread-normal.png', TREAD, TREAD, (x, y, px) => {
  const e = 1 / TREAD;
  const u = x / TREAD, v = y / TREAD;
  const dx = treadHeight((u + e) % 1, v) - treadHeight((u - e + 1) % 1, v);
  const dy = treadHeight(u, (v + e) % 1) - treadHeight(u, (v - e + 1) % 1);
  const strength = 26;
  const nx = -dx * strength, ny = -dy * strength, nz = 1;
  const len = Math.hypot(nx, ny, nz);
  px[0] = (nx / len * 0.5 + 0.5) * 255;
  px[1] = (ny / len * 0.5 + 0.5) * 255;
  px[2] = (nz / len * 0.5 + 0.5) * 255;
  px[3] = 255;
});

/* -------------------------------------------------------- pneu : flanc */

// Police 3×5 minimale pour les marquages moulés.
const FONT = {
  S: ['111', '100', '111', '001', '111'],
  I: ['111', '010', '010', '010', '111'],
  M: ['101', '111', '111', '101', '101'],
  D: ['110', '101', '101', '101', '110'],
  R: ['110', '101', '110', '101', '101'],
  V: ['101', '101', '101', '101', '010'],
  E: ['111', '100', '110', '100', '111'],
  A: ['010', '101', '111', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  T: ['111', '010', '010', '010', '010'],
  O: ['111', '101', '101', '101', '111'],
  P: ['110', '101', '110', '100', '100'],
  ' ': ['000', '000', '000', '000', '000'],
};

const WALL = 512;
const WALL_TEXT = 'SIMDRIVE';
const GLYPH = 3;                       // échelle de la police
const CHAR_W = 4 * GLYPH;              // 3 colonnes + 1 d'espacement
const TEXT_H = 5 * GLYPH;
// Le flanc est rendu par un anneau (le centre est occupé par la jante) :
// les marquages sont placés dans la bande extérieure visible.
const TEXT_RADIUS = WALL * 0.405;
const TEXT_CIRCUMFERENCE = TAU * TEXT_RADIUS;
const TEXT_REPEATS = Math.max(1, Math.round(TEXT_CIRCUMFERENCE / (WALL_TEXT.length * CHAR_W * 3.2)));

function glyphPixel(char, gx, gy) {
  const rows = FONT[char] || FONT[' '];
  if (gx < 0 || gx >= 3 || gy < 0 || gy >= 5) return 0;
  return rows[gy][gx] === '1' ? 1 : 0;
}

function sidewallPixel(x, y, px) {
  const cx = (WALL - 1) / 2, cy = (WALL - 1) / 2;
  const dx = x - cx, dy = y - cy;
  const r = Math.hypot(dx, dy);
  const rn = r / (WALL / 2);
  const angle = (Math.atan2(dy, dx) / TAU + 1) % 1;
  const grain = hash(x, y) - 0.5;

  // Gomme noire légèrement chaude.
  let v = 24 + grain * 9;
  v += Math.sin(rn * 90) * 1.6;                    // stries concentriques de moulage
  v += Math.sin(angle * TAU * 140 + rn * 30) * 1.2; // micro-rayures circonférentielles

  // Bourrelet extérieur (protège-jante).
  const bead = smoothstep(0.86, 0.9, rn) * (1 - smoothstep(0.95, 0.975, rn));
  v += bead * 9;
  v -= smoothstep(0.985, 1, rn) * 10;

  // Marquages moulés, en anneau.
  const textTop = TEXT_RADIUS - TEXT_H / 2;
  if (r > textTop - 2 && r < textTop + TEXT_H + 2) {
    const along = (angle * TEXT_CIRCUMFERENCE * TEXT_REPEATS) % (WALL_TEXT.length * CHAR_W);
    const charIndex = Math.floor(along / CHAR_W);
    const char = WALL_TEXT[charIndex % WALL_TEXT.length];
    const gx = Math.floor((along - charIndex * CHAR_W) / GLYPH);
    const gy = Math.floor((r - textTop) / GLYPH);
    if (glyphPixel(char, gx, gy)) {
      const highlight = glyphPixel(char, gx, gy - 1) ? 168 : 132;
      v = highlight + grain * 8;
    }
  }

  // Bandes de repère d'usure (petits rectangles) près du bourrelet.
  if (rn > 0.78 && rn < 0.795) {
    const tick = Math.floor(angle * 48) % 2;
    if (tick) v += 7;
  }

  px[0] = v * 0.99;
  px[1] = v;
  px[2] = v * 1.02; // très léger bleu dans l'ombre
  px[3] = 255;
}

writePng('tire-sidewall.png', WALL, WALL, sidewallPixel);

console.log('Textures de la voiture générées.');
