'use strict';

const fs = require('fs');
const { ROM_SIZE, N4W_PEN_FAR, TITLE_CREDITS_FAR } = require('./constants');

let rom_cart = null;
let rom_art = null;
let rom_limit = ROM_SIZE;
let rom_far_hook = null;
let rom_far_hook2 = null;
let title_credits = null;
let title_credits_len = 0;

const n4w_pens = Buffer.from([
  0x0a, 0x02, 0x00, 0x0a, 0x45, 0x6c, 0x62, 0x6f, 0x77, 0x69, 0x6e, 0x67, 0x00, 0x04, 0x0d, 0x01,
  0x0e, 0x01, 0x0d, 0x01, 0x0e, 0x01, 0x0d, 0x01, 0x0e, 0x01, 0x0d, 0x01, 0x0e, 0x01, 0xfe, 0xff,
  0x0a, 0x02, 0x00, 0x0a, 0x4b, 0x6e, 0x65, 0x65, 0x69, 0x6e, 0x67, 0x00, 0x00, 0x04, 0x0d, 0x01,
  0x0e, 0x01, 0x0d, 0x01, 0x0e, 0x01, 0x0d, 0x01, 0x0e, 0x01, 0x0d, 0x01, 0x0e, 0x01, 0xfe, 0xff,
  0x0a, 0x02, 0x00, 0x0a, 0x42, 0x6f, 0x61, 0x72, 0x64, 0x69, 0x6e, 0x67, 0x00, 0x04, 0x0d, 0x01,
  0x0e, 0x01, 0x0d, 0x01, 0x0e, 0x01, 0x0d, 0x01, 0x0e, 0x01, 0x0d, 0x01, 0x0e, 0x01, 0xfe, 0xff,
]);

function rom_bad_address(addr) {
  console.error(`rom_ptr: $${addr.toString(16).padStart(6, '0')} is past the ROM`);
  process.exit(1);
}

function rom_ptr(addr) {
  if (addr < ROM_SIZE) return rom_cart.subarray(addr);
  if (addr >= rom_limit) return rom_far(addr);
  return rom_art.subarray(addr - ROM_SIZE);
}

function rom_far(addr) {
  if (addr >= N4W_PEN_FAR && addr < N4W_PEN_FAR + n4w_pens.length) {
    return n4w_pens.subarray(addr - N4W_PEN_FAR);
  }
  if (title_credits && addr >= TITLE_CREDITS_FAR && addr < TITLE_CREDITS_FAR + title_credits_len) {
    return title_credits.subarray(addr - TITLE_CREDITS_FAR);
  }
  let p = rom_far_hook ? rom_far_hook(addr) : null;
  if (!p && rom_far_hook2) p = rom_far_hook2(addr);
  if (!p) rom_bad_address(addr);
  return p;
}

function rom_load(path) {
  let buf;
  try {
    buf = fs.readFileSync(path);
  } catch {
    return 0;
  }
  if (buf.length !== ROM_SIZE) return 0;
  rom_cart = Buffer.from(buf);
  rom_art = null;
  rom_limit = ROM_SIZE;
  return 1;
}

function rom_find(from, to, bytes, n) {
  const needle = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  for (let a = from; a + n <= to; a++) {
    let ok = true;
    const p = rom_ptr(a);
    for (let i = 0; i < n && ok; i++) ok = p[i] === needle[i];
    if (ok) return a;
  }
  return 0;
}

function be16(addr) {
  const p = rom_ptr(addr);
  return (p[0] << 8) | p[1];
}

function be32(addr) {
  return ((be16(addr) << 16) | be16(addr + 2)) >>> 0;
}

/** Pointer into cart or art buffer at ROM address */
function rom_at(addr) {
  if (addr < ROM_SIZE) return { buf: rom_cart, off: addr };
  if (addr >= rom_limit) rom_bad_address(addr);
  return { buf: rom_art, off: addr - ROM_SIZE };
}

module.exports = {
  ROM_SIZE,
  rom_load,
  rom_ptr,
  rom_far,
  rom_bad_address,
  rom_find,
  be16,
  be32,
  rom_at,
  get rom_cart() { return rom_cart; },
  set rom_cart(v) { rom_cart = v; },
  get rom_art() { return rom_art; },
  set rom_art(v) { rom_art = v; },
  get rom_limit() { return rom_limit; },
  set rom_limit(v) { rom_limit = v; },
  get rom_far_hook() { return rom_far_hook; },
  set rom_far_hook(v) { rom_far_hook = v; },
  get rom_far_hook2() { return rom_far_hook2; },
  set rom_far_hook2(v) { rom_far_hook2 = v; },
  get title_credits() { return title_credits; },
  set title_credits(v) { title_credits = v; },
  get title_credits_len() { return title_credits_len; },
  set title_credits_len(v) { title_credits_len = v; },
};