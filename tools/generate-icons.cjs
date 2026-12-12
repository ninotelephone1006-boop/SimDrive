#!/usr/bin/env node
/*
 * Générateur déterministe des icônes SimDrive (manifest + favicon).
 * Aucune dépendance : PNG 8 bits RGBA écrits avec zlib, comme les textures.
 *
 *   node tools/generate-icons.cjs
 *
 * Fichiers produits dans assets/ :
 *   icon-192.png   icône 192×192 (favicon + manifest)
 *   icon-512.png   icône 512×512 (installabilité PWA)
 *
 * Motif : volant laiton sur fond encre baigné d'une lueur chaude, dans les
 * couleurs de l'atelier (#12100d, #f6dfb0 → #d8a55e → #96642f). Rendu
 * sur-échantillonné 3× puis réduit : bords nets à toutes les tailles.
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

const SS = 3; // sur-échantillonnage

/* ------------------------------------------------------------- le volant */

// Dégradé laiton 148° (sens du liseré du panneau d'atelier).
const BRASS = [[246, 223, 176], [216, 165, 94], [150, 100, 47]]; // #f6dfb0 #d8a55e #96642f

function renderIcon(size) {
  const big = size * SS;
  const data = Buffer.alloc(big * big * 4);
  const c = (big - 1) / 2;
  const k = big / 512;
  const R_OUT = 170 * k;  // rayon extérieur de la jante
  const R_IN = 140 * k;   // rayon intérieur de la jante
  const R_HUB = 48 * k;   // moyeu
  const R_CORE = 26 * k;  // bossage central sombre
  const HALF = 16 * k;    // demi-largeur des rayons
  const LIP = 6 * k;      // liseré sombre autour de la jante
  // Trois rayons : un vers le bas, deux vers le haut (volant de sport).
  const SPOKES = [Math.PI / 2, (7 * Math.PI) / 6, (11 * Math.PI) / 6].map((a) => ({
    cos: Math.cos(a), sin: Math.sin(a),
  }));

  for (let y = 0; y < big; y++) {
    for (let x = 0; x < big; x++) {
      const dx = x - c, dy = y - c;
      const r = Math.hypot(dx, dy);

      // Fond : encre #12100d + lueur laiton en haut à gauche.
      const glow = Math.max(0, 1 - Math.hypot(dx / big + 0.34, dy / big + 0.38) * 1.5);
      let R = 18 + glow * glow * (216 - 18) * 0.5;
      let G = 16 + glow * glow * (165 - 16) * 0.5;
      let B = 13 + glow * glow * (94 - 13) * 0.5;

      // Teinte laiton du volant selon l'axe du dégradé.
      const t = clamp(0.5 + (dx * 0.53 + dy * 0.848) / (2 * R_OUT));
      const s = t < 0.5 ? t * 2 : (t - 0.5) * 2;
      const from = BRASS[t < 0.5 ? 0 : 1];
      const to = BRASS[t < 0.5 ? 1 : 2];
      const br = mix(from[0], to[0], s);
      const bg = mix(from[1], to[1], s);
      const bb = mix(from[2], to[2], s);

      if (r >= R_OUT && r < R_OUT + LIP) { R = 8; G = 7; B = 6; }        // liseré
      if (r >= R_IN && r <= R_OUT) { R = br; G = bg; B = bb; }           // jante
      for (const spoke of SPOKES) {                                       // rayons
        const u = dx * spoke.cos + dy * spoke.sin;
        const v = -dx * spoke.sin + dy * spoke.cos;
        if (u >= 0 && u <= R_OUT && Math.abs(v) <= HALF) { R = br; G = bg; B = bb; }
      }
      if (r <= R_HUB) { R = br; G = bg; B = bb; }                         // moyeu
      if (r <= R_CORE) { R = 24; G = 20; B = 16; }                        // bossage

      const i = (y * big + x) * 4;
      data[i] = R; data[i + 1] = G; data[i + 2] = B; data[i + 3] = 255;
    }
  }

  // Réduction par moyenne SS×SS.
  const out = Buffer.alloc(size * size * 4);
  const n = SS * SS;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let R = 0, G = 0, B = 0;
      for (let j = 0; j < SS; j++) {
        for (let i = 0; i < SS; i++) {
          const p = (((y * SS + j) * big) + (x * SS + i)) * 4;
          R += data[p]; G += data[p + 1]; B += data[p + 2];
        }
      }
      const o = (y * size + x) * 4;
      out[o] = Math.round(R / n);
      out[o + 1] = Math.round(G / n);
      out[o + 2] = Math.round(B / n);
      out[o + 3] = 255;
    }
  }
  return out;
}

for (const size of [192, 512]) {
  const name = `icon-${size}.png`;
  fs.writeFileSync(path.join(OUT, name), encodePng(size, size, renderIcon(size)));
  console.log(`→ assets/${name} (${size}×${size})`);
}

console.log('Icônes SimDrive générées.');
