import zlib from 'node:zlib';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const tableCrc = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let c = 0xffffffff;
  for (const b of buffer) c = tableCrc[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  typeBuffer.copy(out, 4);
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 8 + data.length);
  return out;
}

function png(taille, pixel) {
  const stride = taille * 4 + 1;
  const raw = Buffer.alloc(stride * taille);
  for (let y = 0; y < taille; y += 1) {
    const ligne = y * stride;
    raw[ligne] = 0;
    for (let x = 0; x < taille; x += 1) {
      const [r, g, b, a] = pixel(x, y, taille);
      const p = ligne + 1 + x * 4;
      raw[p] = r;
      raw[p + 1] = g;
      raw[p + 2] = b;
      raw[p + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(taille, 0);
  ihdr.writeUInt32BE(taille, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const FOND = [79, 70, 229, 255];
const BLANC = [255, 255, 255, 255];
const BARRES = [
  { x0: 0.2, x1: 0.32, h: 0.22 },
  { x0: 0.44, x1: 0.56, h: 0.36 },
  { x0: 0.68, x1: 0.8, h: 0.52 },
];
const BASE = 0.78;

function icone(x, y, taille) {
  const xi = x / taille;
  const yi = y / taille;
  for (const b of BARRES) {
    if (xi >= b.x0 && xi <= b.x1 && yi >= BASE - b.h && yi <= BASE) return BLANC;
  }
  return FOND;
}

const dossier = fileURLToPath(new URL('../assets/icons/', import.meta.url));
fs.mkdirSync(dossier, { recursive: true });
for (const [nom, taille] of [['icon-192.png', 192], ['icon-512.png', 512], ['icon-180.png', 180], ['favicon-32.png', 32]]) {
  fs.writeFileSync(`${dossier}${nom}`, png(taille, icone));
  console.log(`Icône créée : ${nom} (${taille}x${taille})`);
}
