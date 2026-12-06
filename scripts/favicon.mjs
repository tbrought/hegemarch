// The icon of the site and of the game: a crown with a flame rising out of it, in the game's own palette, on
// the night. It is drawn twice: the logo on a 32x32 grid, and the same again on 16x16, by hand, for the
// 16-pixel icon of a tab (the logo halved goes soft there, and its fine lines run together).
// Writes site/favicon.svg (the logo; the scripts of the promo pictures and the trailer take it from there),
// site/favicon.ico (16 and 48 pixels from the small drawing, 32 and 64 from the logo: a browser takes the
// one its screen wants), site/apple-touch-icon.png (180 pixels) and the icon inside index.html (the game's
// own page carries it in a data address, so one file is the game).
//   node scripts/favicon.mjs
import fs from 'node:fs';
import { png } from './lib/png.mjs';

const PAL = { V: '#0b0a1a', W: '#8c1d40', R: '#e0402f', E: '#ff8a1f', G: '#ffd23f', B: '#fff4e0' };
// The logo: the flame red at its edge, ember, and white-hot at its heart; the crown gold, outlined in the
// night where the flame meets it, its jewels and its band wine.
const LOGO = [
  '................................',
  '................................',
  '................................',
  '................W...............',
  '...............RR...............',
  '..............RER...............',
  '..............RER...............',
  '...........R..REER..W...........',
  '...........RR.REER.RR...........',
  '...........RR.REEERER...........',
  '...........REREEEERER...........',
  '...........REEEEBEEER...........',
  '...........REEEBBGEEER..........',
  '..........REEEBBBBEEEER.........',
  '.........RREEBBBBBBEEER.........',
  '.......V.RREEBBVVBBEEER.V.......',
  '......VGVRREEBVGGVBEERRVGV......',
  '......VGGVREEBVGGVBRRRVGGV......',
  '......VGGVWWEVGGGGVRRWVGGV......',
  '......VGGGVVVGGGGGGVVVGGGV......',
  '......VEGGGGGGGGGGGGGGGGRV......',
  '......VWGGGGGGGWWGGGGGGEWV......',
  '.......VEGWWGGWWWWGGWWGEV.......',
  '.......VRGGGGGGWWGGGGGGWV.......',
  '.......VRGGGGGGGGGGGGGGWV.......',
  '.......VVWWWWWWWWWWWWWWVV.......',
  '........VWRGGGGGGGGGERRV........',
  '.........VVVVVVVVVVVVVV.........',
  '................................',
  '................................',
  '................................',
  '................................',
];
// The small one: the crown's points stand clear of the flame against the night, the jewels in one row, and
// no outline (at this size it reads as a face).
const SMALL = [
  '................',
  '................',
  '........R.......',
  '.......RR.......',
  '....R..RER.R....',
  '....R.REERRR....',
  '...REREBBEER....',
  '..GREEBBBBEERG..',
  '..GREEEGGEEERG..',
  '..GGRRGGGGRRGG..',
  '..GGGGGGGGGGGG..',
  '..EGWGGWWGGWGR..',
  '..EGGGGGGGGGGR..',
  '...WWWWWWWWWW...',
  '...RGGGGGGGER...',
  '................',
];
for (const [name, rows] of [['LOGO', LOGO], ['SMALL', SMALL]]) {
  if (rows.some((r) => r.length !== rows.length || /[^.VWREGB]/.test(r))) throw new Error(`${name}: not a square of the palette's letters`);
}

/** The drawing's cells as rects: each run of one colour in a row, then runs alike in the rows under it joined. */
function rects(rows) {
  const out = [];
  const open = new Map();
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      let w = 1;
      while (x + w < row.length && row[x + w] === c) w++;
      if (c !== '.') {
        const key = `${x},${w},${c}`;
        const above = open.get(key);
        if (above && above.y + above.h === y) above.h++;
        else {
          const r = { x, y, w, h: 1, c };
          out.push(r);
          open.set(key, r);
        }
      }
      x += w;
    }
  });
  return out.sort((a, b) => a.y - b.y || a.x - b.x);
}

/** The logo as an SVG: the tile of the night, then the cells. (Scripts find the tile as the one rect with no x.) */
function svg(rows, round) {
  const n = rows.length;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" rx="${round}" fill="${PAL.V}"/>`;
  for (const r of rects(rows)) s += `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${PAL[r.c]}"/>`;
  return s + '</svg>';
}

/**
 * A drawing as a PNG: `scale` pixels a cell, on a tile of the night `pad` cells wider each side, its corners
 * rounded by `round` cells. The corners are drawn smooth (four by four samples a pixel); the cells sharp.
 */
function picture(rows, { scale, pad = 0, round = 0 }) {
  const n = (rows.length + pad * 2) * scale;
  const px = Buffer.alloc(n * n * 4);
  const rad = round * scale;
  const night = [1, 3, 5].map((i) => parseInt(PAL.V.slice(i, i + 2), 16));
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let inside = 16;
      if (rad) {
        inside = 0;
        for (let sy = 0; sy < 4; sy++) {
          for (let sx = 0; sx < 4; sx++) {
            const qx = x + (sx + 0.5) / 4;
            const qy = y + (sy + 0.5) / 4;
            const dx = qx - Math.min(Math.max(qx, rad), n - rad);
            const dy = qy - Math.min(Math.max(qy, rad), n - rad);
            if (dx * dx + dy * dy <= rad * rad) inside++;
          }
        }
      }
      const o = (y * n + x) * 4;
      [px[o], px[o + 1], px[o + 2]] = night;
      px[o + 3] = Math.round((inside / 16) * 255);
    }
  }
  rows.forEach((row, cy) => {
    [...row].forEach((c, cx) => {
      if (c === '.') return;
      const rgb = [1, 3, 5].map((i) => parseInt(PAL[c].slice(i, i + 2), 16));
      for (let y = (cy + pad) * scale; y < (cy + pad + 1) * scale; y++) {
        for (let x = (cx + pad) * scale; x < (cx + pad + 1) * scale; x++) {
          const o = (y * n + x) * 4;
          [px[o], px[o + 1], px[o + 2]] = rgb;
          px[o + 3] = 255;
        }
      }
    });
  });
  return { size: n, data: png(px, n, n) };
}

/** An .ico: a list of pictures, where a PNG may be one as it is. */
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let at = head.length;
  images.forEach((img, i) => {
    const o = 6 + i * 16;
    head.writeUInt8(img.size, o);
    head.writeUInt8(img.size, o + 1);
    head.writeUInt8(0, o + 2);
    head.writeUInt8(0, o + 3);
    head.writeUInt16LE(1, o + 4);
    head.writeUInt16LE(32, o + 6);
    head.writeUInt32LE(img.data.length, o + 8);
    head.writeUInt32LE(at, o + 12);
    at += img.data.length;
  });
  return Buffer.concat([head, ...images.map((img) => img.data)]);
}

const logo = svg(LOGO, 6);
fs.writeFileSync('site/favicon.svg', logo + '\n');

// (The corners as the old icon had them: a fifth of the side, near enough.)
const p16 = picture(SMALL, { scale: 1, round: 3 });
const p32 = picture(LOGO, { scale: 1, round: 6 });
const p48 = picture(SMALL, { scale: 3, round: 3 });
const p64 = picture(LOGO, { scale: 2, round: 6 });
fs.writeFileSync('site/favicon.ico', ico([p16, p32, p48, p64]));
// (A phone rounds the corners of its icons itself, and wants no see-through ones: the tile to the edge, with
// room round the logo, 36 cells of 5 pixels.)
const touch = picture(LOGO, { scale: 5, pad: 2 });
fs.writeFileSync('site/apple-touch-icon.png', touch.data);

// The game's page: the small one and the logo, in an .ico in the address of its icon.
const page = fs.readFileSync('index.html', 'utf8');
const link = /<link rel="icon"[^>]*href="data:[^"]*"[^>]*\/>/;
if (!link.test(page)) throw new Error('index.html: the icon link was not found');
const uri = 'data:image/x-icon;base64,' + ico([p16, p32]).toString('base64');
fs.writeFileSync('index.html', page.replace(link, `<link rel="icon" sizes="16x16 32x32" href="${uri}" />`));

console.log(
  `favicon: site/favicon.svg (${logo.length} bytes), site/favicon.ico (16, 32, 48, 64 px), ` +
    `site/apple-touch-icon.png (${touch.size} px), and the icon of index.html (${uri.length} bytes)`,
);
