// The logo of the site's icon (site/favicon.svg, drawn by scripts/favicon.mjs), large and square, for a
// profile picture (a YouTube channel, a store page): every cell of it a block of the same size, on the night
// of the game, with room round it for the circle a profile picture is cut to.
// Writes promo/logo-800.png (800x800) and promo/logo-circle-preview.png (as the circle shows it).
//   node scripts/logo.mjs
import fs from 'node:fs';
import { png } from './lib/png.mjs';

const svg = fs.readFileSync('site/favicon.svg', 'utf8');
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// (The tile of the night is the one rect with no x.)
const NIGHT = hex(/<rect width="\d+" height="\d+"[^>]*fill="(#[0-9a-f]{6})"\/>/.exec(svg)[1]);
const cells = [...svg.matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)" fill="(#[0-9a-f]{6})"\/>/g)].map((m) => ({
  x: +m[1], y: +m[2], w: +m[3], h: +m[4], c: hex(m[5]),
}));
if (cells.length < 40) throw new Error('site/favicon.svg: the logo was not found');

// 24 pixels a cell: the logo 600 pixels tall, its outline centred, its corners well inside the circle.
const SIZE = 800;
const BLOCK = 24;
const left = Math.min(...cells.map((r) => r.x));
const right = Math.max(...cells.map((r) => r.x + r.w));
const top = Math.min(...cells.map((r) => r.y));
const bottom = Math.max(...cells.map((r) => r.y + r.h));
const OX = Math.round(SIZE / 2 - ((left + right) / 2) * BLOCK);
const OY = Math.round(SIZE / 2 - ((top + bottom) / 2) * BLOCK);

function picture(circle) {
  const px = Buffer.alloc(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const o = (y * SIZE + x) * 4;
      const dx = x + 0.5 - SIZE / 2;
      const dy = y + 0.5 - SIZE / 2;
      const out = circle && dx * dx + dy * dy > (SIZE / 2) * (SIZE / 2);
      [px[o], px[o + 1], px[o + 2]] = NIGHT;
      px[o + 3] = out ? 0 : 255;
    }
  }
  for (const r of cells) {
    for (let y = r.y * BLOCK + OY; y < (r.y + r.h) * BLOCK + OY; y++) {
      for (let x = r.x * BLOCK + OX; x < (r.x + r.w) * BLOCK + OX; x++) {
        const o = (y * SIZE + x) * 4;
        if (px[o + 3] === 0) throw new Error('the logo runs out of the circle');
        [px[o], px[o + 1], px[o + 2]] = r.c;
      }
    }
  }
  return png(px, SIZE, SIZE);
}

fs.mkdirSync('promo', { recursive: true });
fs.writeFileSync('promo/logo-800.png', picture(false));
fs.writeFileSync('promo/logo-circle-preview.png', picture(true));
console.log(`logo: promo/logo-800.png (${SIZE}x${SIZE}), promo/logo-circle-preview.png`);
