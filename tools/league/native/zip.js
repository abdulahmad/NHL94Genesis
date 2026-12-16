'use strict';
const { mdrt_inflate, mdrt_deflate, mdrt_crc32 } = require('./png.js');

const MDRT_ZIP_MAX_ENTRIES = 20000;
const MDRT_ZIP_MAX_FILE = 32 << 20;
const MDRT_ZIP_MAX_TOTAL = 256 << 20;

function cmpName(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function no(why, whySize, say) {
  if (why && whySize && typeof why.write === 'function') why.write(say.slice(0, whySize));
  else if (why && whySize && typeof why === 'object' && why.buf) why.buf[0] = say;
  return -1;
}

function le16(p) { return p[0] | (p[1] << 8); }
function le32(p) { return (p[0] | (p[1] << 8) | (p[2] << 16) | (p[3] << 24)) >>> 0; }

function plainName(s) {
  if (!s || s[0] === '/') return 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x20 || c > 0x7e || s[i] === '\\' || s[i] === ':') return 0;
  }
  let p = s;
  while (p.length) {
    const slash = p.indexOf('/');
    const n = slash >= 0 ? p.slice(0, slash) : p;
    if ((!n.length && slash >= 0) || n === '.' || n === '..') return 0;
    if (slash < 0) break;
    p = p.slice(slash + 1);
  }
  return 1;
}

function mdrt_zip_close(z) {
  z.entry = null;
  z.names = null;
  z.data = null;
  z.size = 0;
  z.count = 0;
}

function mdrt_zip_open(z, data, size, why, whySize) {
  Object.assign(z, { entry: null, names: null, data, size, count: 0 });
  if (size < 22) return no(why, whySize, 'not a zip archive');
  let end = size - 22;
  const stop = size > 22 + 0xffff ? size - 22 - 0xffff : 0;
  while (le32(data.subarray(end)) !== 0x06054b50) {
    if (end === stop) return no(why, whySize, 'not a zip archive');
    end--;
  }
  const e = data.subarray(end);
  const count = le16(e.subarray(10));
  const cdSize = le32(e.subarray(12));
  const cd = le32(e.subarray(16));
  if (le16(e.subarray(4)) || le16(e.subarray(6)) || le16(e.subarray(8)) !== count) {
    return no(why, whySize, 'a zip archive in parts (only whole ones)');
  }
  if (count === 0xffff || cd === 0xffffffff || cdSize === 0xffffffff) {
    return no(why, whySize, 'a ZIP64 archive (only ordinary ones)');
  }
  if (count > MDRT_ZIP_MAX_ENTRIES) return no(why, whySize, 'a zip archive of too many files');
  if (cd > end || cdSize > end - cd) return no(why, whySize, 'a zip archive damaged (its directory)');
  z.entry = new Array(count || 1);
  const namesBuf = Buffer.alloc(cdSize + count + 1);
  let namesOff = 0;
  let at = cd;
  let total = 0;
  let say = 'a zip archive damaged (an entry)';
  for (let i = 0; i < count; i++) {
    const c = data.subarray(at);
    if (at + 46 > cd + cdSize || le32(c) !== 0x02014b50) break;
    const flags = le16(c.subarray(8));
    const method = le16(c.subarray(10));
    const nlen = le16(c.subarray(28));
    const xlen = le16(c.subarray(30));
    const clen = le16(c.subarray(32));
    const crc = le32(c.subarray(16));
    const packed = le32(c.subarray(20));
    const unpacked = le32(c.subarray(24));
    const local = le32(c.subarray(42));
    if (at + 46 + nlen + xlen + clen > cd + cdSize) break;
    if (flags & 1) { say = 'a zip archive with an encrypted file'; break; }
    if (method !== 0 && method !== 8) { say = 'a zip archive packed some other way than stored or deflated'; break; }
    if (unpacked > MDRT_ZIP_MAX_FILE || (total += unpacked) > MDRT_ZIP_MAX_TOTAL) { say = 'a zip archive too big unpacked'; break; }
    if (method === 0 && packed !== unpacked) break;
    data.copy(namesBuf, namesOff, at + 46, at + 46 + nlen);
    const name = namesBuf.toString('latin1', namesOff, namesOff + nlen);
    namesBuf[namesOff + nlen] = 0;
    namesOff += nlen + 1;
    if (name.length !== nlen || !plainName(name)) { say = 'a zip archive with a file named as no file of a folder may be'; break; }
    if (local > cd || 30 > cd - local || le32(data.subarray(local)) !== 0x04034b50) break;
    const from = local + 30 + le16(data.subarray(local + 26)) + le16(data.subarray(local + 28));
    if (from > cd || packed > cd - from) break;
    z.entry[i] = { name, size: unpacked, packed, crc, at: from, method };
    at += 46 + nlen + xlen + clen;
  }
  if (at !== cd + cdSize) { mdrt_zip_close(z); return no(why, whySize, say); }
  z.names = namesBuf;
  z.count = count;
  z.entry.sort((a, b) => cmpName(a.name, b.name));
  for (let i = 1; i < count; i++) {
    if (z.entry[i - 1].name === z.entry[i].name) {
      mdrt_zip_close(z);
      return no(why, whySize, 'a zip archive with a file twice');
    }
  }
  return 0;
}

function mdrt_zip_find(z, name) {
  let lo = 0;
  let hi = z.count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const c = cmpName(z.entry[mid].name, name);
    if (!c) return mid;
    if (c < 0) lo = mid + 1;
    else hi = mid;
  }
  return -1;
}

function mdrt_zip_read(z, i, outRef) {
  outRef[0] = null;
  if (i < 0 || i >= z.count) return -1;
  const E = z.entry[i];
  const b = Buffer.alloc(E.size + 1);
  const used = [0];
  if (E.method === 0) z.data.copy(b, 0, E.at, E.at + E.size);
  else if (mdrt_inflate(z.data.subarray(E.at), E.packed, b, E.size, used) !== E.size) return -1;
  if (mdrt_crc32(0, b, E.size) !== E.crc) return -1;
  outRef[0] = b;
  return E.size;
}

function mdrt_zip_add(w, name, data, size) {
  if (!plainName(name) || name.length > 0xffff || size > MDRT_ZIP_MAX_FILE || w.count >= MDRT_ZIP_MAX_ENTRIES) return -1;
  if (w.count === w.cap) {
    const cap = w.cap ? w.cap * 2 : 64;
    w.file = w.file ? w.file.concat(new Array(cap - w.file.length)) : new Array(cap);
    w.cap = cap;
  }
  const f = { name, data: Buffer.from(data.subarray(0, size)), size };
  w.file[w.count++] = f;
  return 0;
}

function mdrt_zip_writer_free(w) {
  w.file = null;
  w.count = 0;
  w.cap = 0;
}

function put16le(p, v, off = 0) { p[off] = v & 0xff; p[off + 1] = (v >> 8) & 0xff; }
function put32le(p, v, off = 0) { put16le(p, v & 0xffff, off); put16le(p, v >> 16, off + 2); }

function mdrt_zip_finish(w, outRef) {
  outRef[0] = null;
  const files = w.file.slice(0, w.count);
  files.sort((a, b) => cmpName(a.name, b.name));
  w.file = files;
  for (let i = 1; i < w.count; i++) if (w.file[i - 1].name === w.file[i].name) { mdrt_zip_writer_free(w); return 0; }
  const pk = [];
  let total = 22;
  for (let i = 0; i < w.count; i++) {
    const f = w.file[i];
    const crc = mdrt_crc32(0, f.data, f.size);
    const zRef = [null];
    let zn = f.size ? mdrt_deflate(f.data, f.size, zRef) : 0;
    let method = 8;
    let z = zRef[0];
    if (!z || zn >= f.size) { z = f.data; zn = f.size; method = 0; }
    pk.push({ z, n: zn, method, crc, at: 0 });
    total += 30 + 46 + 2 * f.name.length + zn;
  }
  const b = Buffer.alloc(total);
  let p = 0;
  for (let i = 0; i < w.count; i++) {
    const f = w.file[i];
    const nlen = f.name.length;
    pk[i].at = p;
    put32le(b, 0x04034b50, p); put16le(b, 20, p + 4); put16le(b, 0, p + 6); put16le(b, pk[i].method, p + 8);
    put16le(b, 0, p + 10); put16le(b, 0x21, p + 12);
    put32le(b, pk[i].crc, p + 14); put32le(b, pk[i].n, p + 18); put32le(b, f.size, p + 22);
    put16le(b, nlen, p + 26); put16le(b, 0, p + 28);
    b.write(f.name, p + 30);
    p += 30 + nlen;
    pk[i].z.copy(b, p, 0, pk[i].n);
    p += pk[i].n;
  }
  const cd = p;
  for (let i = 0; i < w.count; i++) {
    const f = w.file[i];
    const nlen = f.name.length;
    put32le(b, 0x02014b50, p); put16le(b, 20, p + 4); put16le(b, 20, p + 6); put16le(b, 0, p + 8);
    put16le(b, pk[i].method, p + 10); put16le(b, 0, p + 12); put16le(b, 0x21, p + 14);
    put32le(b, pk[i].crc, p + 16); put32le(b, pk[i].n, p + 20); put32le(b, f.size, p + 24);
    put16le(b, nlen, p + 28); put16le(b, 0, p + 30); put16le(b, 0, p + 32); put16le(b, 0, p + 34);
    put16le(b, 0, p + 36); put32le(b, 0, p + 38); put32le(b, pk[i].at, p + 42);
    b.write(f.name, p + 46);
    p += 46 + nlen;
  }
  put32le(b, 0x06054b50, p); put16le(b, 0, p + 4); put16le(b, 0, p + 6); put16le(b, w.count, p + 8);
  put16le(b, w.count, p + 10);
  put32le(b, p - cd, p + 12); put32le(b, cd, p + 16); put16le(b, 0, p + 20);
  p += 22;
  mdrt_zip_writer_free(w);
  outRef[0] = b.subarray(0, p);
  return p;
}

module.exports = {
  MDRT_ZIP_MAX_ENTRIES,
  MDRT_ZIP_MAX_FILE,
  MDRT_ZIP_MAX_TOTAL,
  mdrt_zip_close,
  mdrt_zip_open,
  mdrt_zip_find,
  mdrt_zip_read,
  mdrt_zip_add,
  mdrt_zip_writer_free,
  mdrt_zip_finish,
};