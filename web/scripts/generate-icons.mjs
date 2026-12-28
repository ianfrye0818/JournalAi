// Writes every icon in public/ from icon-source.png (512x512). Run: npm run generate-pwa-assets
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const source = new URL('./icon-source.png', import.meta.url).pathname;
const out = (name) => new URL(`../public/${name}`, import.meta.url).pathname;
const png = (size) => sharp(source).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

for (const [name, size] of [
  ['pwa-64x64.png', 64],
  ['pwa-192x192.png', 192],
  ['pwa-512x512.png', 512],
  ['apple-touch-icon-180x180.png', 180],
]) {
  await writeFile(out(name), await png(size));
}

// Android crops maskable icons to a circle or squircle. Shrink the paper into the safe zone and
// mirror the background outwards, so the crop never shows an edge.
const inner = 400;
const pad = (512 - inner) / 2;
await sharp(await png(inner))
  .extend({ top: pad, bottom: pad, left: pad, right: pad, extendWith: 'mirror' })
  .png({ compressionLevel: 9 })
  .toFile(out('maskable-icon-512x512.png'));

// favicon.ico: a 6-byte header, a 16-byte entry per image, then the PNGs themselves.
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map(png));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
sizes.forEach((size, i) => {
  const at = 6 + 16 * i;
  head[at] = size;
  head[at + 1] = size;
  head.writeUInt16LE(1, at + 4);
  head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(images[i].length, at + 8);
  head.writeUInt32LE(offset, at + 12);
  offset += images[i].length;
});
await writeFile(out('favicon.ico'), Buffer.concat([head, ...images]));
