'use strict';

const fs = require('fs');
const path = require('path');
const SYM = require('./symbols');
const { ROM_SIZE, BANNER_BLOCKS, BANNER_BITMAPS, BANNER_SETS } = require('./constants');

const BW = 88;
const BH = 16;
const CART_TEAMS = 28;
const TOP = 2;
const BOTTOM = 13;
const LEFT = 2;
const RIGHT = 85;
const GAP = 1;
const SPACE = 4;
const MAXLEN = 32;

const set_addr = [SYM.SYM_Teamblocksmap, SYM.SYM_TeamBitmaps];
const ink_of = [1, 5];
const shadow_of = [4, 6];

const cart_text = [
  'ANAHEIM', 'BOSTON', 'BUFFALO', 'CALGARY', 'CHICAGO', 'DALLAS', 'DETROIT', 'EDMONTON', 'FLORIDA', 'HARTFORD',
  'LOS ANGELES', 'MONTREAL', 'NEW JERSEY', 'NEW YORK', 'NEW YORK', 'OTTAWA', 'PHILADELPHIA', 'PITTSBURGH', 'QUEBEC',
  'SAN JOSE', 'ST. LOUIS', 'TAMPA BAY', 'TORONTO', 'VANCOUVER', 'WASHINGTON', 'WINNIPEG', 'ALL STARS E.', 'ALL STARS W.',
];

const drawn = [
  { c: 'X', rows: ['##...##', '###.###', '.#####.', '..###..', '..###..', '.#####.', '###.###', '##...##', '##...##'] },
  { c: 'Z', rows: ['######', '######', '...###', '..###.', '.###..', '###...', '##....', '######', '######'] },
  { c: '0', rows: ['.####.', '######', '##..##', '##..##', '##..##', '##..##', '##..##', '######', '.####.'] },
  { c: '1', rows: ['.##', '###', '###', '.##', '.##', '.##', '.##', '.##', '.##'] },
  { c: '2', rows: ['.####.', '######', '##..##', '...###', '..###.', '.###..', '###...', '######', '######'] },
  { c: '3', rows: ['#####.', '######', '....##', '.####.', '.####.', '....##', '....##', '######', '#####.'] },
  { c: '4', rows: ['##..##', '##..##', '##..##', '##..##', '######', '######', '....##', '....##', '....##'] },
  { c: '5', rows: ['######', '######', '##....', '#####.', '######', '....##', '....##', '######', '#####.'] },
  { c: '6', rows: ['.####.', '#####.', '##....', '#####.', '######', '##..##', '##..##', '######', '.####.'] },
  { c: '7', rows: ['######', '######', '...###', '..###.', '..##..', '.###..', '.##...', '.##...', '.##...'] },
  { c: '8', rows: ['.####.', '######', '##..##', '.####.', '.####.', '##..##', '##..##', '######', '.####.'] },
  { c: '9', rows: ['.####.', '######', '##..##', '##..##', '######', '.#####', '....##', '.#####', '.####.'] },
  { c: '-', rows: ['....', '....', '....', '####', '####', '....', '....', '....', '....'] },
  { c: '\'', rows: ['##', '##', '##', '..', '..', '..', '..', '..', '..'] },
];

const sets = [{ tiles: null, count: 0, map: 0, mw: 0 }, { tiles: null, count: 0, map: 0, mw: 0 }];
let made_from = null;
const glyphs = Array.from({ length: 128 }, () => ({ w: 0, rows: new Array(BOTTOM - TOP + 1).fill(0) }));

function c16(c, a) { return (c[a] << 8) | c[a + 1]; }
function c32(c, a) { return ((c16(c, a) << 16) | c16(c, a + 2)) >>> 0; }

function unpack(c, srcRef, out, cap) {
  const ring = new Uint8Array(256);
  let idx = 0;
  let n = 0;
  let src = srcRef[0];
  const PUT = (v) => {
    ring[idx] = v & 0xff;
    idx = (idx + 1) & 0xff;
    if (idx === 0) {
      if (n + 256 > cap) return false;
      Buffer.from(ring).copy(out, n);
      n += 256;
    }
    return true;
  };
  for (;;) {
    if (src + 2 >= ROM_SIZE) return -1;
    const op = c[src++];
    let count;
    let dist;
    let step = 1;
    switch (op >> 4) {
      case 0: case 1:
        for (let k = (op & 0x1f) + 1; k; k--) { if (!PUT(c[src++])) return -1; }
        continue;
      case 2:
        for (let k = (op & 0xf) + 1; k; k--) { if (!PUT(0)) return -1; }
        continue;
      case 3: {
        const v = c[src++];
        for (let k = (op & 0xf) + 3; k; k--) { if (!PUT(v)) return -1; }
        continue;
      }
      case 4: case 5: case 6: case 7:
        count = (op & 7) + 1; dist = ((op >> 3) & 7) + 1; break;
      case 8:
        count = (op & 0xf) + 2; dist = c[src++]; break;
      case 9:
        count = (((op << 1) | (c[src] >> 7)) & 0x1f) + 2; dist = (c[src++] & 0x7f) + 1; break;
      case 10:
        count = (((op << 8 | c[src]) >> 6) & 0x3f) + 2; dist = (c[src++] & 0x3f) + 1; break;
      case 11:
        count = (((op << 8 | c[src]) >> 5) & 0x7f) + 2; dist = (c[src++] & 0x1f) + 1; break;
      case 12: case 13:
        count = (op & 3) + 1; dist = ((op >> 2) & 7) + 1; step = -1; break;
      case 14:
        count = (op & 0xf) + 2;
        dist = c[src++];
        step = -1;
        if (!dist) {
          if (n + idx > cap) return -1;
          Buffer.from(ring.subarray(0, idx)).copy(out, n);
          srcRef[0] = src;
          return n + idx;
        }
        break;
      default:
        count = (((op << 1) | (c[src] >> 7)) & 0x1f) + 2; dist = (c[src++] & 0x7f) + 1; step = -1; break;
    }
    let from = (idx - dist) & 0xff;
    for (let k = count + 1; k; k--) {
      const v = ring[from];
      from = (from + step) & 0xff;
      if (!PUT(v)) return -1;
    }
  }
}

function cart_banner(s, t, px) {
  const S = sets[s];
  for (let y = 0; y < BH; y++) {
    for (let x = 0; x < BW; x++) {
      const w = c16(made_from, S.map + 4 + 2 * ((t * 2 + (y / 8 | 0)) * S.mw + (x / 8 | 0)));
      const ch = w & 0x7ff;
      const sx = w & 0x800 ? 7 - (x % 8) : x % 8;
      const sy = w & 0x1000 ? 7 - (y % 8) : y % 8;
      const b = ch < S.count ? S.tiles[ch * 32 + sy * 4 + (sx / 2 | 0)] : 0;
      px[y][x] = sx & 1 ? b & 15 : b >> 4;
    }
  }
}

function banner_prepare(cart) {
  if (made_from === cart) return 0;
  for (let s = 0; s < BANNER_SETS; s++) {
    const base = set_addr[s];
    const n = c16(cart, base + 8);
    const S = sets[s];
    S.count = n & 0x7fff;
    S.tiles = Buffer.alloc(S.count * 32 + 256);
    if (n & 0x8000) {
      const srcRef = [base + 10];
      if (unpack(cart, srcRef, S.tiles, S.count * 32 + 256) < S.count * 32) return -1;
    } else {
      cart.copy(S.tiles, 0, base + 10, base + 10 + S.count * 32);
    }
    S.map = base + c32(cart, base + 4);
    S.mw = c16(cart, S.map);
    if (S.mw !== 11 || c16(cart, S.map + 2) < 2 * CART_TEAMS) return -1;
  }
  made_from = cart;
  glyphs.forEach((g) => { g.w = 0; g.rows.fill(0); });
  for (let t = 0; t < CART_TEAMS; t++) {
    const px = Array.from({ length: BH }, () => new Uint8Array(BW));
    cart_banner(BANNER_BLOCKS, t, px);
    const runs = [[], []];
    let nr = 0;
    for (let x = LEFT, ins = 0; x <= RIGHT + 1; x++) {
      let any = 0;
      for (let y = TOP; y <= BOTTOM && x <= RIGHT; y++) any |= px[y][x] === ink_of[BANNER_BLOCKS] ? 1 : 0;
      if (any && !ins && nr < 16) runs[0][nr] = x;
      if (!any && ins) runs[1][nr++] = x;
      ins = any;
    }
    let letters = 0;
    for (const p of cart_text[t]) if (p !== ' ') letters++;
    if (letters !== nr) continue;
    let k = 0;
    for (let si = 0; cart_text[t][si]; si++) {
      const ch = cart_text[t][si];
      if (ch === ' ') continue;
      const g = glyphs[ch.charCodeAt(0)];
      const x0 = runs[0][k];
      const w = runs[1][k] - x0;
      k++;
      if (g.w || w > 16) continue;
      g.w = w;
      for (let y = TOP; y <= BOTTOM; y++) {
        for (let x = 0; x < w; x++) {
          if (px[y][x0 + x] === ink_of[BANNER_BLOCKS]) g.rows[y - TOP] |= 1 << x;
        }
      }
    }
  }
  for (const d of drawn) {
    const g = glyphs[d.c.charCodeAt(0)];
    if (g.w) continue;
    g.w = d.rows[0].length;
    for (let y = 0; y < 9; y++) {
      for (let x = 0; x < g.w; x++) {
        if (d.rows[y][x] === '#') g.rows[y + 3 - TOP] |= 1 << x;
      }
    }
  }
  return 0;
}

function width_sp(text, gap, space, badRef) {
  let w = 0;
  let first = 1;
  for (const p of text) {
    if (p === ' ') { w += space; continue; }
    const c = p.charCodeAt(0);
    if (c >= 128 || !glyphs[c].w) { badRef[0] = p; return -1; }
    w += glyphs[c].w + (first ? 0 : gap);
    first = 0;
  }
  return w;
}

function narrowed(g, out) {
  let best = -1;
  for (let k = 1; k + 1 < g.w - 1; k++) {
    let same = 1;
    for (let y = 0; y <= BOTTOM - TOP && same; y++) {
      same = ((g.rows[y] >> k) & 1) === ((g.rows[y] >> (k + 1)) & 1) ? 1 : 0;
    }
    if (same && (best < 0 || Math.abs(2 * k + 1 - g.w) < Math.abs(2 * best + 1 - g.w))) best = k;
  }
  if (best < 0) return 0;
  out.w = g.w - 1;
  for (let y = 0; y <= BOTTOM - TOP; y++) {
    const r = g.rows[y];
    out.rows[y] = (r & ((1 << best) - 1)) | ((r >> (best + 1)) << best);
  }
  return 1;
}

function fit(text, gapRef, spaceRef, narrow) {
  const sp = [SPACE, 2, 1];
  const room = RIGHT - LEFT - 1;
  const bad = [0];
  gapRef[0] = GAP;
  narrow.fill(0);
  for (let i = 0; i < 3; i++) {
    spaceRef[0] = sp[i];
    if (width_sp(text, GAP, spaceRef[0], bad) <= room) return;
  }
  spaceRef[0] = 2;
  let over = width_sp(text, GAP, spaceRef[0], bad) - room;
  const n = text.length;
  for (let w = 16; w > 0 && over > 0; w--) {
    for (let i = 0; i < n && i < MAXLEN && over > 0; i++) {
      const g = glyphs[text.charCodeAt(i)];
      const t = { w: 0, rows: new Array(BOTTOM - TOP + 1).fill(0) };
      if (text[i] !== ' ' && g.w === w && narrowed(g, t)) { narrow[i] = 1; over--; }
    }
  }
  if (over > 0) { narrow.fill(0); gapRef[0] = 0; spaceRef[0] = SPACE; }
}

function banner_check(text, whyBuf) {
  const bad = ['\0'];
  const room = RIGHT - LEFT - 1;
  const w = width_sp(text, GAP, SPACE, bad);
  if (w < 0) {
    const msg = `banner: the banners have no letter '${bad[0]}' (A-Z, 0-9, . - ')`;
    if (whyBuf) whyBuf.write(msg.slice(0, whyBuf.length));
    return -1;
  }
  const w0 = width_sp(text, 0, SPACE, bad);
  if (w > room && w0 > room) {
    const msg = `banner: "${text}" is ${w0} pixels wide, a banner holds ${room}: give the team a shorter banner`;
    if (whyBuf) whyBuf.write(msg.slice(0, whyBuf.length));
    return -1;
  }
  return 0;
}

function draw_mask(s, px, mask) {
  for (let y = TOP; y <= BOTTOM; y++) {
    const band = [px[y][LEFT], px[y][LEFT + 1]];
    for (let x = LEFT; x <= RIGHT; x++) {
      px[y][x] = mask[y][x] ? ink_of[s] : mask[y - 1][x - 1] ? shadow_of[s] : band[(x - LEFT) & 1];
    }
  }
}

function banner_pixels(s, art, text, px) {
  cart_banner(s, art, px);
  if (!text) return;
  const mask = Array.from({ length: BH }, () => new Uint8Array(BW));
  const gap = [0];
  const space = [0];
  const narrow = new Uint8Array(MAXLEN);
  fit(text, gap, space, narrow);
  let w = width_sp(text, gap[0], space[0], ['\0']);
  if (w < 0) return;
  for (let i = 0; text[i] && i < MAXLEN; i++) w -= narrow[i];
  let x = LEFT + 1 + Math.floor((RIGHT - LEFT - 1 - w) / 2);
  let first = 1;
  for (let i = 0; text[i]; i++) {
    if (text[i] === ' ') { x += space[0]; continue; }
    const tglyph = { w: 0, rows: new Array(BOTTOM - TOP + 1).fill(0) };
    let g = glyphs[text.charCodeAt(i)];
    if (i < MAXLEN && narrow[i] && narrowed(g, tglyph)) g = tglyph;
    if (!first) x += gap[0];
    first = 0;
    for (let y = 0; y <= BOTTOM - TOP; y++) {
      for (let k = 0; k < g.w; k++) {
        if (g.rows[y] >> k & 1 && x + k <= RIGHT - 1) mask[TOP + y][x + k] = 1;
      }
    }
    x += g.w;
  }
  draw_mask(s, px, mask);
}

function banner_tiles(px, out) {
  for (let i = 0; i < 22; i++) {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x += 2) {
        out[i * 32 + y * 4 + x / 2] = (px[(i / 11 | 0) * 8 + y][(i % 11) * 8 + x] << 4)
          | px[(i / 11 | 0) * 8 + y][(i % 11) * 8 + x + 1];
      }
    }
  }
}

function banner_set(s, countRef, mapRef) {
  countRef[0] = sets[s].count;
  mapRef[0] = sets[s].map;
  return sets[s].tiles;
}

function banner_selfcheck(lettersRef, sameRef) {
  lettersRef[0] = 0;
  for (let c = 0; c < 128; c++) lettersRef[0] += glyphs[c].w !== 0 ? 1 : 0;
  sameRef[0] = 0;
  for (let s = 0; s < BANNER_SETS; s++) {
    for (let t = 0; t < CART_TEAMS; t++) {
      const px = Array.from({ length: BH }, () => new Uint8Array(BW));
      const again = Array.from({ length: BH }, () => new Uint8Array(BW));
      const mask = Array.from({ length: BH }, () => new Uint8Array(BW));
      cart_banner(s, t, px);
      for (let y = 0; y < BH; y++) again[y].set(px[y]);
      for (let y = TOP; y <= BOTTOM; y++) {
        for (let x = LEFT; x <= RIGHT; x++) mask[y][x] = px[y][x] === ink_of[s] ? 1 : 0;
      }
      draw_mask(s, again, mask);
      let eq = 1;
      for (let y = 0; y < BH && eq; y++) {
        for (let x = 0; x < BW; x++) if (again[y][x] !== px[y][x]) eq = 0;
      }
      sameRef[0] += eq ? 1 : 0;
    }
  }
  return BANNER_SETS * CART_TEAMS;
}

module.exports = {
  banner_prepare,
  banner_check,
  banner_pixels,
  banner_tiles,
  banner_set,
  banner_selfcheck,
  BW,
  BH,
};