'use strict';
/** NHL 95 Genesis ratings lookup (native/rom95g.c, ROM95G_NO_SDL). */
const fs = require('fs');
const path = require('path');

const ROM95 = 0x200000;
const TEAMS95 = 26;
const PLAYERS95 = 1024;
const PHOTO95 = 48;
const PHOTOS95 = 160;

const R = {
  tried: 0,
  have: 0,
  n: 0,
  name: [],
  nib: [],
  path: '',
  photo: [],
  photos: 0,
  px: [],
};

function be16(p) { return (p[0] << 8) | p[1]; }
function be32(p) { return ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0; }

function rom95g_key(s, out) {
  const src = typeof s === 'string' ? s : '';
  const cap = out && out.length > 1 ? out.length : 64;
  let k = 0;
  for (let i = 0; i < src.length && k + 1 < cap; i++) {
    const c = src[i];
    if (c === '\0') break;
    if (/[0-9A-Za-z]/.test(c)) out[k++] = c.toLowerCase();
  }
  if (out) out[k] = '';
  let key = '';
  for (let i = 0; i < k; i++) key += out[i];
  return key;
}

function readPhotos(b, a, first) {
  R.photos = 0;
  let idx = 0;
  for (let x = 0x200; x + 28 * 6 + 4 * PHOTOS95 < ROM95 && !idx; x++) {
    let ok = 1;
    for (let t = 0; t < TEAMS95 && ok; t++)
      for (let k = 0; k < 6 && ok; k++) ok = Math.floor(b[x + 6 * t + k] / 6) === t;
    if (ok) idx = x;
  }
  if (!idx) return;
  const list = (idx + 28 * 6 + 1) & ~1;
  for (let t = 0; t < TEAMS95; t++) {
    const p = be32(b.subarray(a + 4 * t));
    const st = p + be16(b.subarray(p + 6));
    if (st + 6 > ROM95) continue;
    for (let k = 0; k < 6; k++) {
      const i = first[t] + b[st + k] - 1;
      const pic = be32(b.subarray(list + 4 * b[idx + 6 * t + k]));
      if (i < first[t] || i >= first[t + 1] || R.photo[i] >= 0 || R.photos === PHOTOS95) continue;
      if (pic + 10 > ROM95) continue;
      const count = be16(b.subarray(pic + 8));
      const mo = be32(b.subarray(pic + 4));
      if (!count || count > 36 || pic + 10 + count * 24 > ROM95) continue;
      if (mo ? (mo & 1) || pic + mo + 4 + 72 > ROM95 || be16(b.subarray(pic + mo)) !== 6 || be16(b.subarray(pic + mo + 2)) !== 6
        : be32(b.subarray(pic)) || count !== 36) continue;
      const tile = [];
      let bad = 0;
      for (let m = 0; m < 36; m++) {
        tile[m] = mo ? (be16(b.subarray(pic + mo + 4 + 2 * m)) & 0x7ff) : m;
        bad |= tile[m] >= count;
      }
      if (bad) continue;
      const px = Buffer.alloc(PHOTO95 * PHOTO95);
      for (let y = 0; y < PHOTO95; y++)
        for (let c = 0; c < PHOTO95; c++) {
          const row = b.subarray(pic + 10 + (tile[Math.floor(y / 8) * 6 + Math.floor(c / 8)] * 8 + y % 8) * 3);
          const v = (row[0] << 16) | (row[1] << 8) | row[2];
          px[y * PHOTO95 + c] = 5 + ((v >> (21 - 3 * (c % 8))) & 7);
        }
      R.photo[i] = R.photos;
      R.px[R.photos] = px;
      R.photos++;
    }
  }
}

function readAt(b, a) {
  const first = new Array(TEAMS95 + 1).fill(0);
  for (let t = 0; t < 28; t++) {
    const p = be32(b.subarray(a + 4 * t));
    if (!p || (p & 1) || p + 16 > ROM95) return 0;
    for (let k = 0; k < 6; k++) {
      const o = be16(b.subarray(p + 2 * k));
      if (o < 8 || o >= 0x800) return 0;
    }
  }
  R.n = 0;
  for (let t = 0; t < TEAMS95; t++) {
    const p = be32(b.subarray(a + 4 * t));
    let q = p + be16(b.subarray(p));
    first[t] = R.n;
    for (let i = 0; i < 40 && q + 2 < ROM95; i++) {
      const len = be16(b.subarray(q));
      if (len <= 2) break;
      if (len > 40 || q + len + 8 > ROM95) return 0;
      if (R.n < PLAYERS95) {
        const raw = b.toString('latin1', q + 2, q + len);
        const keyBuf = new Array(64);
        R.name[R.n] = rom95g_key(raw, keyBuf);
        const nib = R.nib[R.n] ||= new Array(14).fill(0);
        for (let k = 0; k < 14; k++) nib[k] = (b[q + len + 1 + (k >> 1)] >> ((k & 1) ? 0 : 4)) & 15;
        R.nib[R.n] = nib;
        R.photo[R.n] = -1;
        R.n++;
      }
      q += len + 8;
    }
  }
  first[TEAMS95] = R.n;
  if (R.n <= 400) return 0;
  readPhotos(b, a, first);
  return 1;
}

function tryFile(filePath) {
  let b;
  try { b = fs.readFileSync(filePath); } catch { return 0; }
  if (b.length !== ROM95 || b.toString('ascii', 0x100, 0x104) !== 'SEGA') return 0;
  for (let a = 0x200; a < 0x2000; a += 2) {
    if (readAt(b, a)) { R.path = filePath; return 1; }
  }
  return 0;
}

function header95(filePath) {
  try {
    const h = fs.readFileSync(filePath, { start: 0x120, end: 0x180 }).toString('ascii');
    return h.includes('95');
  } catch { return false; }
}

function romfile(name) {
  const m = name.match(/\.([^.]+)$/i);
  if (!m) return 0;
  const x = m[1].toLowerCase();
  return ['bin', 'md', 'gen', 'smd'].includes(x);
}

function tryDir(dir) {
  const d = dir && dir.length ? dir : '.';
  let ok = 0;
  for (const name of fs.readdirSync(d)) {
    if (ok || !romfile(name)) continue;
    const p = path.join(d, name);
    let st;
    try { st = fs.statSync(p); } catch { continue; }
    if (st.size === ROM95 && (name.includes('95') || header95(p))) ok = tryFile(p);
  }
  return ok;
}

function rom95g_have() {
  if (R.tried) return R.have;
  R.tried = 1;
  let ok = process.env.NHL95_ROM && tryFile(process.env.NHL95_ROM);
  if (!ok) ok = tryDir(process.cwd());
  R.have = ok;
  if (ok) process.stderr.write(`1993-94 rosters: NHL 95's ratings from ${R.path} (${R.n} players, ${R.photos} photos)\n`);
  return ok;
}

let img = null;
let imgRead = 0;

function rom95g_image(sizeRef) {
  if (!imgRead) {
    imgRead = 1;
    if (rom95g_have()) {
      try { img = fs.readFileSync(R.path); } catch { img = null; }
      if (img && img.length !== ROM95) img = null;
    }
  }
  sizeRef[0] = img ? ROM95 : 0;
  return img;
}

function rom95g_ratings(name, nib) {
  if (!rom95g_have()) return 0;
  const key = rom95g_key(name, new Array(64));
  for (let i = 0; i < R.n; i++) {
    if (R.name[i] === key) {
      for (let j = 0; j < 14; j++) nib[j] = R.nib[i][j];
      return 1;
    }
  }
  return 0;
}

function rom95g_photo(name, px) {
  if (!rom95g_have()) return 0;
  const key = rom95g_key(name, new Array(64));
  for (let i = 0; i < R.n; i++) {
    if (R.name[i] === key && R.photo[i] >= 0) {
      R.px[R.photo[i]].copy(px, 0, 0, PHOTO95 * PHOTO95);
      return 1;
    }
  }
  return 0;
}

module.exports = {
  rom95g_have,
  rom95g_ratings,
  rom95g_photo,
  rom95g_key,
  rom95g_image,
};