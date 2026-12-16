'use strict';
/** RFC 1951 inflate and fixed-Huffman deflate, matching ext/pulseman src/platform/png.c. */

const LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEN_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const WINDOW = 32768;
const HASH_BITS = 15;
const CHAIN = 128;

function codeOf(length, n) {
  const count = new Uint16Array(16);
  const symbol = new Uint16Array(320);
  for (let i = 0; i < n; i++) count[length[i]]++;
  let left = 1;
  for (let len = 1; len < 16; len++) {
    left = (left << 1) - count[len];
    if (left < 0) return null;
  }
  const offset = new Uint16Array(16);
  for (let len = 1; len < 15; len++) offset[len + 1] = (offset[len] + count[len]) & 0xffff;
  for (let i = 0; i < n; i++) {
    if (length[i]) symbol[offset[length[i]]++] = i;
  }
  return { count, symbol };
}

function take(z, need) {
  while (z.count < need) {
    if (z.at >= z.n) return -1;
    z.bits = (z.bits | (z.in[z.at++] << z.count)) >>> 0;
    z.count += 8;
  }
  const v = z.bits & ((1 << need) - 1);
  z.bits >>>= need;
  z.count -= need;
  return v;
}

function symbolOf(z, h) {
  let code = 0;
  let first = 0;
  let index = 0;
  for (let len = 1; len < 16; len++) {
    const b = take(z, 1);
    if (b < 0) return -1;
    code |= b;
    const count = h.count[len];
    if (code - first < count) return h.symbol[index + code - first];
    index += count;
    first = (first + count) << 1;
    code <<= 1;
  }
  return -1;
}

function codes(z, lit, dist) {
  for (;;) {
    let s = symbolOf(z, lit);
    if (s < 0) return -1;
    if (s < 256) {
      if (z.got >= z.max) return -1;
      z.out[z.got++] = s;
      continue;
    }
    if (s === 256) return 0;
    s -= 257;
    if (s >= 29) return -1;
    let extra = take(z, LEN_EXTRA[s]);
    if (extra < 0) return -1;
    const len = LEN_BASE[s] + extra;
    const d = symbolOf(z, dist);
    if (d < 0 || d >= 30) return -1;
    extra = take(z, DIST_EXTRA[d]);
    if (extra < 0) return -1;
    const back = DIST_BASE[d] + extra;
    if (back > z.got || len > z.max - z.got) return -1;
    for (let i = 0; i < len; i++, z.got++) z.out[z.got] = z.out[z.got - back];
  }
}

let fixedLit = null;
let fixedDist = null;
function ensureFixed() {
  if (fixedLit) return;
  const l = new Uint8Array(288);
  for (let i = 0; i < 288; i++) l[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8;
  fixedLit = codeOf(l, 288);
  const dlen = new Uint8Array(30);
  dlen.fill(5);
  fixedDist = codeOf(dlen, 30);
}

function dynamic(z) {
  const order = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  let nlit = take(z, 5);
  let ndist = take(z, 5);
  let ncode = take(z, 4);
  if (nlit < 0 || ndist < 0 || ncode < 0) return -1;
  nlit += 257;
  ndist += 1;
  ncode += 4;
  if (nlit > 286 || ndist > 30) return -1;
  const length = new Uint8Array(320);
  for (let i = 0; i < ncode; i++) {
    const v = take(z, 3);
    if (v < 0) return -1;
    length[order[i]] = v;
  }
  const lens = codeOf(length, 19);
  if (!lens) return -1;
  for (let i = 0; i < nlit + ndist;) {
    const s = symbolOf(z, lens);
    if (s < 0) return -1;
    if (s < 16) { length[i++] = s; continue; }
    let rep;
    let v;
    if (s === 16) {
      if (!i) return -1;
      rep = take(z, 2);
      if (rep < 0) return -1;
      v = length[i - 1];
      rep += 3;
    } else if (s === 17) {
      rep = take(z, 3);
      if (rep < 0) return -1;
      v = 0;
      rep += 3;
    } else {
      rep = take(z, 7);
      if (rep < 0) return -1;
      v = 0;
      rep += 11;
    }
    if (i + rep > nlit + ndist) return -1;
    while (rep--) length[i++] = v;
  }
  if (!length[256]) return -1;
  const lit = codeOf(length, nlit);
  const dist = codeOf(length.subarray(nlit), ndist);
  if (!lit || !dist) return -1;
  return codes(z, lit, dist);
}

function mdrt_inflate(inBuf, n, out, max, used) {
  const z = { in: inBuf, n, at: 0, bits: 0, count: 0, out, got: 0, max };
  let last;
  do {
    last = take(z, 1);
    const type = take(z, 2);
    if (last < 0 || type < 0 || type === 3) return -1;
    if (type === 0) {
      z.bits = 0;
      z.count = 0;
      if (z.at + 4 > z.n) return -1;
      const len = inBuf[z.at] | (inBuf[z.at + 1] << 8);
      const nlen = inBuf[z.at + 2] | (inBuf[z.at + 3] << 8);
      if ((len ^ 0xffff) !== nlen) return -1;
      z.at += 4;
      if (len > z.n - z.at || len > z.max - z.got) return -1;
      for (let i = 0; i < len; i++) out[z.got++] = inBuf[z.at++];
    } else if (type === 1) {
      ensureFixed();
      if (codes(z, fixedLit, fixedDist) < 0) return -1;
    } else if (dynamic(z) < 0) return -1;
  } while (!last);
  if (used) used[0] = z.at;
  return z.got;
}

function putBits(d, v, nbits) {
  const mask = nbits >= 31 ? 0xffffffff : ((1 << nbits) - 1);
  d.bits = (d.bits | ((v & mask) << d.count)) >>> 0;
  d.count += nbits;
  while (d.count >= 8) {
    if (d.n === d.cap) {
      const cap = d.cap ? d.cap * 2 : 4096;
      const p = Buffer.alloc(cap);
      if (d.b) d.b.copy(p, 0, 0, d.n);
      d.b = p;
      d.cap = cap;
    }
    d.b[d.n++] = d.bits & 0xff;
    d.bits >>>= 8;
    d.count -= 8;
  }
}

function putCode(d, code, n) {
  let r = 0;
  for (let i = 0; i < n; i++) r |= ((code >> i) & 1) << (n - 1 - i);
  putBits(d, r, n);
}

function putLiteral(d, s) {
  if (s < 144) putCode(d, 0x30 + s, 8);
  else if (s < 256) putCode(d, 0x190 + (s - 144), 9);
  else if (s < 280) putCode(d, s - 256, 7);
  else putCode(d, 0xc0 + (s - 280), 8);
}

function putMatch(d, len, back) {
  let s = 28;
  while (LEN_BASE[s] > len) s--;
  putLiteral(d, 257 + s);
  putBits(d, len - LEN_BASE[s], LEN_EXTRA[s]);
  let c = 29;
  while (DIST_BASE[c] > back) c--;
  putCode(d, c, 5);
  putBits(d, back - DIST_BASE[c], DIST_EXTRA[c]);
}

function hash3(p, at) {
  return (((p[at] << 10) ^ (p[at + 1] << 5) ^ p[at + 2]) >>> 0) & ((1 << HASH_BITS) - 1);
}

function longest(input, n, at, head, prev) {
  let best = 0;
  let back = 0;
  let tries = CHAIN;
  const most = n - at < 258 ? n - at : 258;
  if (most < 3) return { len: 0, back: 0 };
  for (let p = head[hash3(input, at)]; p >= 0 && p < at && at - p < WINDOW && tries--; p = prev[p & (WINDOW - 1)]) {
    let k = 0;
    while (k < most && input[p + k] === input[at + k]) k++;
    if (k > best) {
      best = k;
      back = at - p;
      if (k === most) break;
    }
  }
  return { len: best >= 3 ? best : 0, back };
}

function insert(input, n, at, head, prev) {
  if (at + 3 > n) return;
  const h = hash3(input, at);
  prev[at & (WINDOW - 1)] = head[h];
  head[h] = at;
}

function mdrt_deflate(inBuf, n, outRef) {
  if (outRef) outRef[0] = null;
  const d = { b: Buffer.alloc(0), n: 0, cap: 0, bits: 0, count: 0 };
  const head = new Int32Array(1 << HASH_BITS);
  const prev = new Int32Array(WINDOW);
  head.fill(-1);
  const input = Buffer.isBuffer(inBuf) ? inBuf : Buffer.from(inBuf);
  putBits(d, 1, 1);
  putBits(d, 1, 2);
  for (let at = 0; at < n;) {
    const m = longest(input, n, at, head, prev);
    insert(input, n, at, head, prev);
    let len = m.len;
    if (len && at + 1 < n && longest(input, n, at + 1, head, prev).len > len) len = 0;
    if (!len) {
      putLiteral(d, input[at++]);
      continue;
    }
    putMatch(d, len, m.back);
    for (let k = 1; k < len; k++) insert(input, n, at + k, head, prev);
    at += len;
  }
  putLiteral(d, 256);
  putBits(d, 0, 7);
  const out = d.b.subarray(0, d.n);
  if (outRef) {
    outRef[0] = out;
    outRef.buf = out;
  }
  return d.n;
}

module.exports = { mdrt_inflate, mdrt_deflate };
