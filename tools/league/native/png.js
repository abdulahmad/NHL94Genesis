'use strict';
const zlib = require('zlib');
const { MDRT_PNG_MAX_SIDE, MDRT_PNG_MAX_PIXELS } = require('./constants');

function crcStep(c, p, n) {
  c = ~c >>> 0;
  for (let i = 0; i < n; i++) {
    c ^= p[i];
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    c >>>= 0;
  }
  return ~c >>> 0;
}

function mdrt_crc32(crc, p, n) {
  const buf = Buffer.isBuffer(p) ? p : Buffer.from(p);
  return crcStep(crc >>> 0, buf, n);
}

function mdrt_inflate(inBuf, n, out, max, used) {
  try {
    const raw = zlib.inflateRawSync(inBuf.subarray(0, n));
    if (raw.length > max) return -1;
    raw.copy(out, 0, 0, raw.length);
    if (used) used[0] = n;
    return raw.length;
  } catch {
    return -1;
  }
}

function mdrt_deflate(inBuf, n, outRef) {
  try {
    const z = zlib.deflateRawSync(inBuf.subarray(0, n), { level: zlib.constants.Z_DEFAULT_COMPRESSION });
    outRef[0] = Buffer.from(z);
    return z.length;
  } catch {
    outRef[0] = null;
    return 0;
  }
}

function be(p) { return (p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]; }

function adler(p, n) {
  let a = 1, b = 0;
  let i = 0;
  while (n) {
    let k = n < 5552 ? n : 5552;
    n -= k;
    while (k--) { a = (a + p[i++]) % 65521; b = (b + a) % 65521; }
  }
  return ((b << 16) | a) >>> 0;
}

function mdrt_png_free(p) {
  p.rgba = null;
  p.index = null;
}

function unfilter(row, prior, len, bpp, type) {
  for (let i = 0; i < len; i++) {
    const a = i >= bpp ? row[i - bpp] : 0;
    const b = prior ? prior[i] : 0;
    const c = prior && i >= bpp ? prior[i - bpp] : 0;
    let v = row[i];
    switch (type) {
      case 0: break;
      case 1: v = (v + a) & 0xff; break;
      case 2: v = (v + b) & 0xff; break;
      case 3: v = (v + ((a + b) >> 1)) & 0xff; break;
      case 4: {
        const pa = a + b - c;
        const paa = Math.abs(pa - a), pab = Math.abs(pa - b), pac = Math.abs(pa - c);
        v = (v + (paa <= pab && paa <= pac ? a : pab <= pac ? b : c)) & 0xff;
        break;
      }
      default: return -1;
    }
    row[i] = v;
  }
  return 0;
}

function sample(row, k, depth) {
  if (depth === 8) return row[k];
  if (depth === 16) return row[2 * k];
  const bit = k * depth;
  return (row[bit >> 3] >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);
}

function pixel(H, row, k, out, at) {
  const v = [];
  for (let c = 0; c < H.channels; c++) v[c] = sample(row, k + c, H.depth);
  const max = H.depth >= 8 ? 255 : (1 << H.depth) - 1;
  let rgba;
  if (H.type === 3) {
    if (v[0] >= out.colours) return -1;
    out.index[at] = v[0];
    rgba = out.palette[v[0]];
  } else if (H.type === 0 || H.type === 4) {
    const raw = H.depth === 16 ? (row[2 * k] << 8 | row[2 * k + 1]) : v[0];
    const g = Math.floor(v[0] * 255 / max);
    const a = H.type === 4 ? v[1] : (H.has_trns && raw === H.trns[0] ? 0 : 255);
    rgba = (a << 24) | (g * 0x010101);
  } else {
    let a = H.type === 6 ? v[3] : 255;
    if (H.type === 2 && H.has_trns) {
      let same = 1;
      for (let c = 0; c < 3; c++) {
        const rv = H.depth === 16 ? (row[2 * (k + c)] << 8 | row[2 * (k + c) + 1]) : v[c];
        if (rv !== H.trns[c]) same = 0;
      }
      if (same) a = 0;
    }
    rgba = (a << 24) | (v[0] << 16) | (v[1] << 8) | v[2];
  }
  out.rgba[at] = rgba >>> 0;
  return 0;
}

function mdrt_png_read(png, size, out, why, whySize) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  Object.assign(out, { width: 0, height: 0, rgba: null, index: null, palette: new Array(256).fill(0), colours: 0 });
  function setWhy(s) {
    if (!why) return;
    if (typeof why === 'object' && why.msg !== undefined) why.msg = s;
    else if (typeof why.write === 'function') why.write(s.slice(0, whySize || s.length));
  }
  if (size < 8 || !png.subarray(0, 8).equals(sig)) {
    setWhy('not a PNG'); return -1;
  }
  const H = { w: 0, h: 0, depth: 0, type: 0, interlace: 0, channels: 0, trns: [0, 0, 0], has_trns: 0 };
  let zParts = [];
  let zn = 0;
  let gotHeader = 0, gotEnd = 0;
  let say = 'a PNG cut short';
  for (let o = 8; o + 12 <= size;) {
    const len = be(png.subarray(o));
    const type = png.subarray(o + 4, o + 8);
    const data = png.subarray(o + 8);
    if (len > size - o - 12) break;
    if (crcStep(0, png.subarray(o + 4), 4 + len) !== be(data.subarray(len))) { say = 'a PNG damaged (a chunk\'s CRC is wrong)'; break; }
    o += 12 + len;
    const t = type.toString('ascii');
    if (!gotHeader && t !== 'IHDR') { say = 'not a PNG (no header first)'; break; }
    if (t === 'IHDR') {
      if (gotHeader || len !== 13) { say = 'a PNG with a bad header'; break; }
      gotHeader = 1;
      H.w = be(data); H.h = be(data.subarray(4));
      H.depth = data[8]; H.type = data[9]; H.interlace = data[12];
      const channels = [1, 0, 3, 1, 2, 0, 4];
      H.channels = H.type <= 6 ? channels[H.type] : 0;
      const d = H.depth;
      const ok = H.channels && (H.type === 0 ? [1, 2, 4, 8, 16].includes(d) : H.type === 3 ? [1, 2, 4, 8].includes(d) : [8, 16].includes(d));
      if (!ok || data[10] || data[11] || H.interlace > 1) { say = 'a PNG of a kind there is none of (its colour type, bit depth or method)'; break; }
      if (!H.w || !H.h || H.w > MDRT_PNG_MAX_SIDE || H.h > MDRT_PNG_MAX_SIDE || H.w * H.h > MDRT_PNG_MAX_PIXELS) {
        say = 'a PNG too big (8192 pixels a side, 16 million in all, at most)'; break;
      }
    } else if (t === 'PLTE') {
      if (len % 3 || len / 3 > 256 || !len) { say = 'a PNG with a bad palette'; break; }
      out.colours = len / 3;
      for (let i = 0; i < out.colours; i++) out.palette[i] = 0xFF000000 | (data[3 * i] << 16) | (data[3 * i + 1] << 8) | data[3 * i + 2];
    } else if (t === 'tRNS') {
      if (H.type === 3) {
        for (let i = 0; i < len && i < 256; i++) out.palette[i] = (out.palette[i] & 0xffffff) | (data[i] << 24);
      } else if ((H.type === 0 && len === 2) || (H.type === 2 && len === 6)) {
        for (let c = 0; c < len / 2; c++) H.trns[c] = (data[2 * c] << 8) | data[2 * c + 1];
        if (H.depth === 8 && H.type === 2) for (let c = 0; c < 3; c++) H.trns[c] &= 0xff;
        H.has_trns = 1;
      }
    } else if (t === 'IDAT' && len) {
      zParts.push(Buffer.from(data.subarray(0, len)));
      zn += len;
    } else if (t === 'IEND') { gotEnd = 1; break; }
    else if (!(type[0] & 0x20)) { say = 'a PNG with a part this reader does not know (a critical chunk)'; break; }
  }
  if (!gotHeader || !gotEnd) {
    setWhy(say);
    mdrt_png_free(out); return -1;
  }
  if (H.type === 3 && !out.colours) say = 'an indexed PNG with no palette';
  if (H.type !== 3) out.colours = 0;
  const z = Buffer.concat(zParts);
  const px0 = [0, 4, 0, 2, 0, 1, 0], py0 = [0, 0, 4, 0, 2, 0, 1], dx = [8, 8, 4, 4, 2, 2, 1], dy = [8, 8, 8, 4, 4, 2, 2];
  const passes = H.interlace ? 7 : 1;
  const bits = H.channels * H.depth;
  const bpp = (bits + 7) >> 3;
  let total = 0;
  for (let p = 0; p < passes; p++) {
    let pw = H.interlace ? Math.floor((H.w - px0[p] + dx[p] - 1) / dx[p]) : H.w;
    let ph = H.interlace ? Math.floor((H.h - py0[p] + dy[p] - 1) / dy[p]) : H.h;
    if (H.interlace && (H.w <= px0[p] || H.h <= py0[p])) pw = ph = 0;
    if (pw && ph) total += ph * (1 + Math.ceil((pw * bits) / 8));
  }
  if (zn < 6 || (z[0] & 0x0f) !== 8 || (z[0] >> 4) > 7 || (((z[0] << 8) | z[1]) % 31) || (z[1] & 0x20)) {
    say = 'a PNG whose picture is not a zlib stream';
  }
  const raw = Buffer.alloc(total || 1);
  let used = [0];
  const n = mdrt_inflate(z.subarray(2), zn - 2, raw, total, used);
  if (n !== total || 2 + used[0] + 4 > zn || adler(raw, total) !== be(z.subarray(2 + used[0]))) say = 'a PNG damaged (its picture\'s data)';
  if (n !== total || say !== 'a PNG cut short') {
    if (n !== total) say = 'a PNG damaged (its picture\'s data)';
    if (say !== 'a PNG cut short') { setWhy(say); mdrt_png_free(out); return -1; }
  }
  out.width = H.w; out.height = H.h;
  out.rgba = new Uint32Array(H.w * H.h);
  if (H.type === 3) out.index = new Uint8Array(H.w * H.h);
  let at = 0;
  for (let p = 0; p < passes; p++) {
    let pw = H.interlace ? Math.floor((H.w - px0[p] + dx[p] - 1) / dx[p]) : H.w;
    let ph = H.interlace ? Math.floor((H.h - py0[p] + dy[p] - 1) / dy[p]) : H.h;
    if (H.interlace && (H.w <= px0[p] || H.h <= py0[p])) continue;
    const row = Math.ceil((pw * bits) / 8);
    let prior = null;
    for (let y = 0; y < ph; y++, at += 1 + row) {
      const rowBuf = raw.subarray(at + 1, at + 1 + row);
      if (unfilter(Buffer.from(rowBuf), prior, row, bpp, raw[at]) < 0) { say = 'a PNG damaged (a row\'s filter)'; break; }
      rowBuf.copy(raw, at + 1);
      prior = raw.subarray(at + 1, at + 1 + row);
      for (let x = 0; x < pw; x++) {
        const ox = H.interlace ? px0[p] + x * dx[p] : x;
        const oy = H.interlace ? py0[p] + y * dy[p] : y;
        if (pixel(H, prior, x * H.channels, out, oy * H.w + ox) < 0) { say = 'an indexed PNG with a pixel past its palette'; break; }
      }
    }
  }
  if (say !== 'a PNG cut short') { setWhy(say); mdrt_png_free(out); return -1; }
  return 0;
}

function chunk(outOff, type, len) {
  const p = Buffer.alloc(12 + len);
  p.writeUInt32BE(len, 0);
  p.write(type, 4, 4, 'ascii');
  const c = crcStep(0, p.subarray(4), 4 + len);
  p.writeUInt32BE(c, 8 + len);
  return p;
}

function mdrt_png_write_indexed(index, width, height, pitch, palette, colours, transparent0, outRef) {
  outRef[0] = null;
  if (width <= 0 || height <= 0 || pitch < width || colours < 1 || colours > 256) return 0;
  if (width > MDRT_PNG_MAX_SIDE || height > MDRT_PNG_MAX_PIXELS / height) return 0;
  const row = 1 + width;
  const rawN = row * height;
  const raw = Buffer.alloc(rawN);
  for (let y = 0; y < height; y++) {
    raw[y * row] = 0;
    for (let x = 0; x < width; x++) raw[y * row + 1 + x] = index[y * pitch + x];
  }
  const zRef = [null];
  const zn = mdrt_deflate(raw, rawN, zRef);
  const sum = adler(raw, rawN);
  if (!zn) return 0;
  const z = zRef[0];
  const total = 8 + 25 + 12 + 3 * colours + (transparent0 ? 13 : 0) + 22 + zn + 12;
  const b = Buffer.alloc(total);
  let p = 0;
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, p); p += 8;
  const ihdr = chunk(0, 'IHDR', 13);
  ihdr.writeUInt32BE(width, 8); ihdr.writeUInt32BE(height, 12);
  ihdr[16] = 8; ihdr[17] = 3; ihdr[18] = 0; ihdr[19] = 0; ihdr[20] = 0;
  ihdr.copy(b, p); p += ihdr.length;
  const plte = Buffer.alloc(12 + 3 * colours + 8);
  plte.writeUInt32BE(3 * colours, 0); plte.write('PLTE', 4);
  for (let i = 0; i < colours; i++) {
    plte[8 + 3 * i] = (palette[i] >> 16) & 0xff;
    plte[9 + 3 * i] = (palette[i] >> 8) & 0xff;
    plte[10 + 3 * i] = palette[i] & 0xff;
  }
  const pc = crcStep(0, plte.subarray(4), 4 + 3 * colours);
  plte.writeUInt32BE(pc, 8 + 3 * colours);
  plte.copy(b, p, 0, 12 + 3 * colours); p += 12 + 3 * colours;
  if (transparent0) {
    const tr = chunk(0, 'tRNS', 1); tr[8] = 0; tr.copy(b, p); p += tr.length;
  }
  const idatLen = 2 + zn + 4;
  const idat = Buffer.alloc(12 + idatLen);
  idat.writeUInt32BE(idatLen, 0); idat.write('IDAT', 4);
  idat[8] = 0x78; idat[9] = 0x01;
  z.copy(idat, 10); idat.writeUInt32BE(sum, 10 + zn);
  idat.writeUInt32BE(crcStep(0, idat.subarray(4), 4 + idatLen), 8 + idatLen);
  idat.copy(b, p, 0, 12 + idatLen); p += 12 + idatLen;
  chunk(0, 'IEND', 0).copy(b, p); p += 12;
  outRef[0] = b.subarray(0, p);
  return p;
}

module.exports = {
  mdrt_crc32, mdrt_inflate, mdrt_deflate, mdrt_png_read, mdrt_png_free, mdrt_png_write_indexed,
};
