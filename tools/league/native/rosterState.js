'use strict';
/** Shared error, flags and sizes for the roster-set port (native/rosters.c). */
const util = require('util');
const SYM = require('./symbols');

const LEN_CITY = 17, LEN_ABBR = 3, LEN_NICK = 14, LEN_ARENA = 26, LEN_NAME = 24, LEN_CONF = 15;
const LEN_BANNER = 16, ROSTER = 26, CART_TEAMS = 28, PICTURES = 32, PLAYOFF_TILES = 1098;
const PLAYOFF_MAX = 32, ROWS_MAX = 32, LEN_PHOTO = 40, OPTION_NAME = 21, ALT_NAME = 24;
const ALTS = 8, PCJ_N = 112, PALS = 5, IMAGE_MAX = 0xA00000, SRAM_START = 0x200000, SRAM_END = 0x400000;
const ICE_MAX = 16 * 8 * 16 * 8, PHOTOS_MAX = 63 * PICTURES, ROSTERS_SRAM_CROWD = 0xE20;
const ROSTERS_BUILTINS = 3;
const PAL_HOME = 0, PAL_AWAY = 1, PAL_LOGO = 2, PAL_MATCHUP = 3, PAL_MATCHUP2 = 4;
const LR_CHECKING = 6, LR_HANDED_FIGHTING = 7, LR_STICK_HANDLING = 8;
const FNV_OFF = 0xCBF29CE484222325n;
const FNV_PRIME = 0x100000001B3n;
const MASK64 = (1n << 64n) - 1n;

const cart_abbr = [
  'ANH', 'BOS', 'BUF', 'CGY', 'CHI', 'DAL', 'DET', 'EDM', 'FLA', 'HFD', 'LA', 'MTL', 'NJ', 'NYI',
  'NYR', 'OTW', 'PHI', 'PIT', 'QUE', 'SJ', 'STL', 'TB', 'TOR', 'VAN', 'WSH', 'WPG', 'ASE', 'ASW',
];
const pal_names = ['home', 'away', 'logo', 'matchup', 'matchup2'];
const line_names = ['OFF', 'SC1', 'SC2', 'CHK', 'PP1', 'PP2', 'PK1', 'PK2'];
const old_line_names = ['SC1', 'SC2', 'CHK', 'PP1', 'PP2', 'PK1', 'PK2', 'L8'];
const slot_names = ['G', 'LD', 'RD', 'LW', 'C', 'RW', 'X'];
const skater_cols = ['weight', 'agility', 'speed', 'off_awareness', 'def_awareness', 'shot_power', 'checking',
  'handed_fighting', 'stick_handling', 'shot_accuracy', 'endurance', 'shoot_or_pass', 'pass_accuracy', 'aggressiveness'];
const goalie_cols = ['weight', 'agility', 'speed', 'off_awareness', 'def_awareness', 'puck_control', 'unused1',
  'glove_hand', 'unused2', 'unused3', 'stick_right', 'stick_left', 'glove_right', 'glove_left'];
const builtin = [
  { dir: '@sega-cd', list: 'sega-cd', name: "NHL '94 (Sega CD)" },
  { dir: '@1993-94-opening', list: '1993-94-opening', name: '1993-94 Opening Night' },
  { dir: '@1993-94-deadline', list: '1993-94-deadline', name: '1993-94 Trade Deadline' },
];

const pictureNames = require('./data/pictureNames');
const romSyms = [];
for (const [k, v] of Object.entries(SYM)) {
  if (k.startsWith('SYM_') && typeof v === 'number') romSyms.push({ name: k.slice(4), addr: v >>> 0 });
}
for (const [name, addr] of pictureNames) romSyms.push({ name, addr: addr >>> 0 });

let err = '';
let errFile = null;
let errLine = 0;

function fail(fmt, ...args) {
  const m = util.format(fmt, ...args).slice(0, 499);
  if (errFile && errLine) err = `${errFile}, line ${errLine}: ${m}`.slice(0, 699);
  else if (errFile) err = `${errFile}: ${m}`.slice(0, 699);
  else err = m.slice(0, 699);
  return -1;
}

function clearErr() { errFile = null; errLine = 0; }

const flags = {
  bannersAlways: 0,
  photosCart: 0,
  photosStarters: 0,
  iceKind: 'ice',
  cphotos: null,
  cphotosN: 0,
  otherSeasons: 0,
  iceRule: null,
};

function rosters_ice_whole(kind) { return kind === 'ice/full' || kind === 'ice/realistic'; }

function fnv64(h, bytes, n) {
  let x = BigInt(h);
  const len = n == null ? (bytes ? bytes.length : 0) : n;
  for (let i = 0; i < len; i++) x = ((x ^ BigInt(bytes[i] & 0xff)) * FNV_PRIME) & MASK64;
  return x;
}

function same_word(a, b) {
  if (a == null || b == null) return 0;
  if (a.length !== b.length) return 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] >= 'A' && a[i] <= 'Z' ? String.fromCharCode(a.charCodeAt(i) + 32) : a[i];
    const y = b[i] >= 'A' && b[i] <= 'Z' ? String.fromCharCode(b.charCodeAt(i) + 32) : b[i];
    if (x !== y) return 0;
  }
  return 1;
}

function same_start(a, b, n) {
  for (let i = 0; i < n; i++) {
    const ac = a[i] || '';
    const x = ac >= 'A' && ac <= 'Z' ? String.fromCharCode(ac.charCodeAt(0) + 32) : ac;
    const bc = b[i] || '';
    const y = bc >= 'A' && bc <= 'Z' ? String.fromCharCode(bc.charCodeAt(0) + 32) : bc;
    if (!x || x !== y) return 0;
  }
  return 1;
}

function hexd(ch) {
  if (ch >= '0' && ch <= '9') return ch.charCodeAt(0) - 48;
  if (ch >= 'a' && ch <= 'f') return ch.charCodeAt(0) - 97 + 10;
  if (ch >= 'A' && ch <= 'F') return ch.charCodeAt(0) - 65 + 10;
  return -1;
}

function strtol(s) {
  let i = 0;
  while (s[i] === ' ' || s[i] === '\t') i++;
  let sign = 1;
  if (s[i] === '+' || s[i] === '-') { if (s[i] === '-') sign = -1; i++; }
  if (!s[i] || s[i] < '0' || s[i] > '9') return { v: 0, rest: s.slice(i), ok: false };
  let v = 0;
  while (s[i] >= '0' && s[i] <= '9') { v = v * 10 + (s.charCodeAt(i) - 48); i++; }
  return { v: sign * v, rest: s.slice(i), ok: true };
}

function strtoul16(s) {
  let i = 0;
  while (s[i] === ' ' || s[i] === '\t') i++;
  if (hexd(s[i] || '') < 0) return { v: 0, rest: s.slice(i), ok: false, digits: 0 };
  let v = 0;
  let digits = 0;
  let h;
  while ((h = hexd(s[i] || '')) >= 0) { v = (v * 16 + h) >>> 0; i++; digits++; }
  return { v, rest: s.slice(i), ok: true, digits };
}

function picture_named(name) {
  if (!name.startsWith('Card') && !name.startsWith('NoPic')) return 0;
  for (let i = 0; i < romSyms.length; i++) if (romSyms[i].name === name) return romSyms[i].addr;
  return 0;
}

function picture_name(addr) {
  const a = addr >>> 0;
  for (let i = 0; i < romSyms.length; i++) {
    const n = romSyms[i].name;
    if (romSyms[i].addr === a && n && (n.startsWith('Card') || n.startsWith('NoPic'))) return n;
  }
  return null;
}

function clean_dir(dir) {
  let s = String(dir || '');
  if (s.length > 511) s = s.slice(0, 511);
  while (s.length > 1 && s.endsWith('/')) s = s.slice(0, -1);
  return s;
}

function is_package(path) {
  const n = path.length;
  if (n <= 4) return 0;
  const e = path.slice(n - 4);
  return e[0] === '.' && (e.charCodeAt(1) | 32) === 122 && (e.charCodeAt(2) | 32) === 105 && (e.charCodeAt(3) | 32) === 112;
}

class Buf {
  constructor() { this.b = Buffer.alloc(0); this.n = 0; this.bad = 0; }
  need(n) {
    if (this.n + n <= this.b.length) return;
    let cap = this.b.length || 65536;
    while (this.n + n > cap) cap *= 2;
    const p = Buffer.alloc(cap);
    this.b.copy(p, 0, 0, this.n);
    this.b = p;
  }
  put(p, n) {
    this.need(n);
    if (this.bad) return;
    if (typeof p === 'number') this.b[this.n] = p & 0xff;
    else this.b.set(p.subarray ? p.subarray(0, n) : p, this.n);
    this.n += n;
  }
  put8(v) { this.put(v & 0xff, 1); }
  put16(v) { this.put8(v >> 8); this.put8(v); }
  put32(v) { this.put16(v >>> 16); this.put16(v & 0xffff); }
  even() { if (this.n & 1) this.put8(0); }
  set16(at, v) { if (!this.bad) { this.b[at] = (v >> 8) & 0xff; this.b[at + 1] = v & 0xff; } }
  set32(at, v) { this.set16(at, v >>> 16); this.set16(at + 2, v & 0xffff); }
  at() { return this.n >>> 0; }
}

module.exports = {
  SYM, LEN_CITY, LEN_ABBR, LEN_NICK, LEN_ARENA, LEN_NAME, LEN_CONF, LEN_BANNER, ROSTER, CART_TEAMS,
  PICTURES, PLAYOFF_TILES, PLAYOFF_MAX, ROWS_MAX, LEN_PHOTO, OPTION_NAME, ALT_NAME, ALTS, PCJ_N, PALS,
  IMAGE_MAX, SRAM_START, SRAM_END, ICE_MAX, PHOTOS_MAX, ROSTERS_SRAM_CROWD, ROSTERS_BUILTINS,
  PAL_HOME, PAL_AWAY, PAL_LOGO, PAL_MATCHUP, PAL_MATCHUP2, LR_CHECKING, LR_HANDED_FIGHTING, LR_STICK_HANDLING,
  FNV_OFF, cart_abbr, pal_names, line_names, old_line_names, slot_names, skater_cols, goalie_cols, builtin,
  fail, clearErr, flags, rosters_ice_whole, fnv64, same_word, same_start, hexd, strtol, strtoul16,
  picture_named, picture_name, clean_dir, is_package, Buf,
  get err() { return err; },
  set errFile(v) { errFile = v; },
  get errFile() { return errFile; },
  set errLine(v) { errLine = v; },
  get errLine() { return errLine; },
};
