'use strict';
/** Read a roster-set folder and the cartridge's teams (native/rosters.c). */
const fs = require('fs');
const path = require('path');
const S = require('./rosterState');
const { romsrc_cartridge, rs8, rs16, rs32 } = require('./romsrc');
const {
  ART_LOGO, ART_BANNER_W, ART_BANNER_H, ART_BANNER_SETUP, ART_BANNER_COLOURS,
} = require('./constants');
const ICE_MAX = S.ICE_MAX;
const art = require('./art');
const { mdrt_png_free } = require('./png');
const { mdrt_zip_open, mdrt_zip_close, mdrt_zip_find, mdrt_zip_read } = require('./zip');
const { MDRT_ZIP_MAX_TOTAL } = require('./zip');
const { season9394 } = require('./data/rosters9394');
const { segacd_teams } = require('./data/segacdRosters');
const { rom95g_key, rom95g_ratings, rom95g_photo } = require('./rom95g');
const rom = require('./rom');

function newPlayer() {
  return { name: '', pos: '', number: 0, nib: new Array(14).fill(0), start: 0 };
}
function copyPlayer(dst, src) {
  dst.name = src.name; dst.pos = src.pos; dst.number = src.number; dst.start = src.start;
  dst.nib = src.nib.slice();
}
function newTeam() {
  return {
    abbr: '', city: '', nickname: '', arena: '', conference: '', banner: '', art: 0,
    rating: 0, offense: 0, defense: 0, pp: 0, pk: 0, home: 0, away: 0,
    songs: new Array(6).fill(0),
    pal: Array.from({ length: S.PALS }, () => new Array(16).fill(0)),
    has_pal: new Array(S.PALS).fill(0),
    alt: Array.from({ length: S.ALTS }, () => new Array(16).fill(0)),
    alt_name: Array.from({ length: S.ALTS }, () => ''),
    alts: 0,
    pcj_rec: new Array(2 + S.ALTS).fill(0),
    pcj: Array.from({ length: 2 + S.ALTS }, () => Array.from({ length: S.PCJ_N }, () => [0, 0, 0])),
    pl: Array.from({ length: S.ROSTER }, newPlayer),
    players: 0, goalies: 0, forwards: 0,
    line: Array.from({ length: 8 }, () => new Array(7).fill(0)),
    f4: [0, 0, 0], has_lines: 0,
    pic: Array.from({ length: S.PICTURES }, () => ({ pic: 0, slot: 0, photo: -1 })),
    pics: 0,
    logo: Buffer.alloc(ART_LOGO * ART_LOGO),
    banners: Buffer.alloc(ART_BANNER_H * ART_BANNER_W),
    ice: Buffer.alloc(ICE_MAX),
    logo_pal: new Array(16).fill(0),
    has_logo: 0, has_banners: 0, has_ice: 0, ice_crowd: 0, ice_w: 0, ice_h: 0, ice_full: 0,
    logo_rgba: new Uint32Array(ART_LOGO * ART_LOGO),
    ice_rgba: new Uint32Array(ICE_MAX),
    has_logo_rgba: 0, has_ice_rgba: 0, ice_rgba_w: 0, ice_rgba_h: 0,
    ice_text: new Uint32Array(ICE_MAX),
    ice_line: new Uint32Array(256 * 6),
    has_ice_text: 0, ice_line_w: 0,
  };
}
function newFolder() {
  return {
    name: '', dir: '', teams: 0, playoff_teams: 0, rows: 0,
    hiscore_at: [[0, 0], [0, 0]], first_team: ['', ''], first: [0, 0],
    seats: Array.from({ length: S.ROWS_MAX }, () => new Array(16).fill(0)),
    t: Array.from({ length: 63 }, newTeam),
    photo: [], photos: 0,
  };
}

const src = { path: '', zip: 0, z: {}, bytes: null };
const sent = { label: '', b: null, n: 0, version: 0 };

function file_bytes(filePath, max) {
  let b;
  try { b = fs.readFileSync(filePath); } catch { return { n: 0, b: null }; }
  if (b.length > max) { S.fail('%s: too big', filePath); return { n: -1, b: null }; }
  const out = Buffer.alloc(b.length + 1);
  b.copy(out);
  return { n: b.length, b: out };
}

function src_close() {
  if (src.zip) mdrt_zip_close(src.z);
  src.path = ''; src.zip = 0; src.z = {}; src.bytes = null;
}

function src_open(dirPath) {
  src_close();
  src.path = dirPath.slice(0, 511);
  if (sent.b && dirPath === sent.label) {
    src.bytes = Buffer.from(sent.b);
    const why = { buf: [''] };
    if (mdrt_zip_open(src.z, src.bytes, sent.n, why, 200) < 0) return S.fail('%s: %s', dirPath, why.buf[0]);
    src.zip = 1;
    return 0;
  }
  if (!S.is_package(dirPath)) return 0;
  const got = file_bytes(dirPath, MDRT_ZIP_MAX_TOTAL);
  if (got.n <= 0) return got.n < 0 ? -1 : S.fail('no package %s', dirPath);
  src.bytes = got.b;
  const why = { buf: [''] };
  if (mdrt_zip_open(src.z, src.bytes, got.n, why, 200) < 0) return S.fail('%s: %s', dirPath, why.buf[0]);
  src.zip = 1;
  return 0;
}

function src_read(name, max) {
  if (src.zip) {
    const i = mdrt_zip_find(src.z, name);
    if (i < 0) return { n: 0, b: null };
    if (src.z.entry[i].size > max) return { n: S.fail('%s/%s: too big', src.path, name), b: null };
    const outRef = [null];
    const n = mdrt_zip_read(src.z, i, outRef);
    if (n < 0) return { n: S.fail('%s/%s: damaged', src.path, name), b: null };
    return { n, b: outRef[0] };
  }
  return file_bytes(`${src.path}/${name}`, max);
}

function slurp(name) {
  const got = src_read(name, 4 << 20);
  const missing = got.n === 0 && !got.b;
  if (got.n < 0) {
    const why = S.err;
    S.errFile = name; S.errLine = 0;
    S.fail('cannot be read (%s)', why);
  }
  const text = got.b ? got.b.toString('latin1', 0, got.n) : null;
  return { text, missing, bad: got.n < 0 };
}

class Csv {
  constructor(text) { this.c = text.split(''); this.c.push('\0'); this.i = 0; this.line = 0; this.rowLine = 0; this.f = []; this.col = []; }
  at(i) { return this.c[i] == null ? '\0' : this.c[i]; }
}

function csv_row(c) {
  for (;;) {
    let q = c.i;
    while (c.at(q) === ' ' || c.at(q) === '\t') q++;
    if (c.at(q) === '\0') return 0;
    if (c.at(q) !== '\n' && c.at(q) !== '\r' && c.at(q) !== '#' && c.at(q) !== ',') break;
    if (c.at(q) === ',') {
      let r = q;
      while (c.at(r) === ',' || c.at(r) === ' ' || c.at(r) === '\t') r++;
      if (c.at(r) !== '\0' && c.at(r) !== '\n' && c.at(r) !== '\r') break;
      q = r;
    }
    while (c.at(q) !== '\0' && c.at(q) !== '\n') q++;
    if (c.at(q)) q++;
    c.line++;
    c.i = q;
  }
  c.rowLine = ++c.line;
  S.errLine = c.rowLine;
  c.f = [];
  let p = c.i;
  for (;;) {
    while (c.at(p) === ' ' || c.at(p) === '\t') p++;
    let start; let end;
    if (c.at(p) === '"') {
      start = end = ++p;
      for (;;) {
        if (c.at(p) === '\0') return S.fail('a quote is not closed');
        if (c.at(p) === '"') {
          if (c.at(p + 1) !== '"') { p++; break; }
          p++;
        }
        if (c.at(p) === '\n') c.line++;
        c.c[end++] = c.at(p++);
      }
      while (c.at(p) === ' ' || c.at(p) === '\t') p++;
      if (c.at(p) !== '\0' && c.at(p) !== ',' && c.at(p) !== '\n' && c.at(p) !== '\r') return S.fail('text after a closing quote');
    } else {
      start = p;
      while (c.at(p) !== '\0' && c.at(p) !== ',' && c.at(p) !== '\n' && c.at(p) !== '\r') p++;
      end = p;
      while (end > start && (c.at(end - 1) === ' ' || c.at(end - 1) === '\t')) end--;
    }
    const sep = c.at(p);
    c.c[end] = '\0';
    if (c.f.length < 40) c.f.push(c.c.slice(start, end).join(''));
    if (sep === ',') { p++; continue; }
    if (sep === '\r') { p++; if (c.at(p) === '\n') p++; }
    else if (sep === '\n') p++;
    break;
  }
  c.i = p;
  return 1;
}

function csv_open(text, file, cols, need) {
  const c = new Csv(text);
  S.errFile = file; S.errLine = 0;
  if (c.at(0) === '\u00ef' && c.at(1) === '\u00bb' && c.at(2) === '\u00bf') c.i = 3;
  else if (text.charCodeAt(0) === 0xEF && text.charCodeAt(1) === 0xBB && text.charCodeAt(2) === 0xBF) c.i = 3;
  const r = csv_row(c);
  if (r <= 0) return { c, r: r < 0 ? -1 : S.fail('empty: the first row names the columns') };
  for (let k = 0; k < cols.length; k++) {
    c.col[k] = -1;
    for (let i = 0; i < c.f.length; i++) if (S.same_word(c.f[i], cols[k])) { c.col[k] = i; break; }
    if (k < need && c.col[k] < 0) return { c, r: S.fail('no %s column', cols[k]) };
  }
  return { c, r: 0 };
}
function get(c, k) { const i = c.col[k]; return i >= 0 && i < c.f.length ? c.f[i] : ''; }

function text(inn, max, what) {
  let n = 0;
  let out = '';
  for (let i = 0; i < inn.length; i++) {
    let v = inn.charCodeAt(i) & 0xff;
    if (v === 92) {
      if (inn[i + 1] === '\\') { v = 92; i++; }
      else if (inn[i + 1] === 'x' && S.hexd(inn[i + 2] || '') >= 0 && S.hexd(inn[i + 3] || '') >= 0) {
        v = (S.hexd(inn[i + 2]) << 4) | S.hexd(inn[i + 3]); i += 3;
      } else return { n: S.fail('%s: \\ begins \\xNN (a byte) or \\\\ (a backslash)', what), s: '' };
      if (!v) return { n: S.fail('%s: \\x00 is not a character', what), s: '' };
    } else if (v < 0x20 || v > 0x7e) {
      return { n: S.fail('%s: only plain letters, digits and punctuation (\\xNN for another byte)', what), s: '' };
    }
    if (n === max) return { n: S.fail('%s is longer than %d characters (the screens\' room)', what, max), s: '' };
    out += String.fromCharCode(v); n++;
  }
  return { n, s: out };
}

function num(s, lo, hi, what) {
  if (!s) return { n: S.fail('no %s', what), v: 0 };
  const p = S.strtol(s);
  if (!p.ok || p.rest.length) return { n: S.fail('%s: "%s" is not a number', what, s), v: 0 };
  if (p.v < lo || p.v > hi) return { n: S.fail('%s: %d is not from %d to %d', what, p.v, lo, hi), v: 0 };
  return { n: 0, v: p.v };
}
function num_or_unset(s, lo, hi, what) {
  if (!s) return { n: 0, v: -1 };
  return num(s, lo, hi, what);
}

function team_named(L, abbr) {
  for (let t = 0; t < L.teams; t++) if (S.same_word(L.t[t].abbr, abbr)) return t;
  return -1;
}
function find_team(L, abbr) {
  if (!abbr) return { n: S.fail('no team'), t: -1 };
  const t = team_named(L, abbr);
  if (t < 0) return { n: S.fail('no team %s in teams.csv', abbr), t: -1 };
  return { n: 0, t };
}
function find_player(T, cell, what) {
  let s = cell;
  if (s[0] === '#') s = s.slice(1);
  if (s[0] >= '0' && s[0] <= '9') {
    const nv = num(s, 0, 99, what);
    if (nv.n < 0) return { n: -1, slot: -1 };
    let found = -1; let count = 0;
    for (let i = 0; i < T.players; i++) if (T.pl[i].number === nv.v) { found = i; count++; }
    if (!count) return { n: S.fail('%s %s: no number %d on the team', T.abbr, what, nv.v), slot: -1 };
    if (count > 1) return { n: S.fail('%s %s: %d players wear %d: name him instead', T.abbr, what, count, nv.v), slot: -1 };
    return { n: 0, slot: found };
  }
  let found = -1; let count = 0;
  for (let i = 0; i < T.players; i++) if (S.same_word(T.pl[i].name, s)) { found = i; count++; }
  if (!count) return { n: S.fail('%s %s: no number or player "%s" on the team', T.abbr, what, s), slot: -1 };
  if (count > 1) return { n: S.fail('%s %s: %d players named %s', T.abbr, what, count, s), slot: -1 };
  return { n: 0, slot: found };
}

function read_ini(L) {
  const g = slurp('rosters.ini');
  if (!g.text) return g.missing ? 0 : -1;
  S.errFile = 'rosters.ini'; S.errLine = 0;
  const lines = g.text.split('\n');
  for (let li = 0; li < lines.length; li++) {
    S.errLine = li + 1;
    let line = lines[li].replace(/\r$/, '');
    line = line.replace(/[ \t]+$/, '');
    line = line.replace(/^[ \t]+/, '');
    if (!line || line[0] === '#' || line[0] === ';' || line[0] === '[') continue;
    const eq = line.indexOf('=');
    if (eq < 0) return S.fail('not KEY = VALUE');
    let k = line.slice(0, eq).replace(/[ \t]+$/, '');
    let v = line.slice(eq + 1).replace(/^[ \t]+/, '');
    if (k === 'name') {
      const tv = text(v, 63, 'name');
      if (tv.n < 0) return -1;
      L.name = tv.s;
    } else if (k === 'order') { /* list order */ }
    else if (k === 'playoff_teams') {
      const nv = num(v, 18, S.PLAYOFF_MAX, 'playoff_teams');
      if (nv.n < 0) return -1;
      L.playoff_teams = nv.v;
    } else if (k === 'hiscore_screen') {
      const m = v.match(/^\s*(-?\d+)\s*,\s*(-?\d+)\s+(-?\d+)\s*,\s*(-?\d+)\s*$/);
      if (!m) return S.fail('hiscore_screen is two places, column,row (0-39, 0-27) each: %s', v);
      const at = [+m[1], +m[2], +m[3], +m[4]];
      for (let i = 0; i < 4; i++) if (at[i] < 0 || at[i] >= (i % 2 ? 28 : 40)) return S.fail('hiscore_screen is two places, column,row (0-39, 0-27) each: %s', v);
      for (let i = 0; i < 4; i++) L.hiscore_at[(i / 2) | 0][i % 2] = at[i];
    } else if (k === 'team1' || k === 'team2') {
      const tv = text(v, 7, k);
      if (tv.n < 0) return -1;
      L.first_team[k[4] === '1' ? 0 : 1] = tv.s;
    }
  }
  return 0;
}

function read_teams(t, L) {
  const cols = ['team', 'city', 'nickname', 'arena', 'conference', 'art', 'rating', 'offense', 'defense', 'pp', 'pk', 'home', 'away', 'songs', 'banner'];
  const opened = csv_open(t, 'teams.csv', cols, 2);
  if (opened.r < 0) return -1;
  const c = opened.c;
  let r;
  while ((r = csv_row(c)) > 0) {
    if (L.teams === 63) return S.fail('more than %d teams', 63);
    const T = L.t[L.teams];
    let tv = text(get(c, 0), S.LEN_ABBR, 'team');
    if (tv.n <= 0) return tv.n < 0 ? -1 : S.fail('no team (its abbreviation)');
    T.abbr = tv.s;
    if (team_named(L, T.abbr) >= 0) return S.fail('team %s twice', T.abbr);
    L.teams++;
    tv = text(get(c, 1), S.LEN_CITY, 'city');
    if (tv.n <= 0) return tv.n < 0 ? -1 : S.fail('%s: no city', T.abbr);
    T.city = tv.s;
    tv = text(get(c, 2), S.LEN_NICK, 'nickname'); if (tv.n < 0) return -1; T.nickname = tv.s;
    tv = text(get(c, 3), S.LEN_ARENA, 'arena'); if (tv.n < 0) return -1; T.arena = tv.s;
    tv = text(get(c, 4), S.LEN_CONF, 'conference'); if (tv.n < 0) return -1; T.conference = tv.s;
    const artName = get(c, 5);
    T.art = -1;
    const look = artName || T.abbr;
    for (let k = 0; k < S.CART_TEAMS; k++) if (S.same_word(look, S.cart_abbr[k])) T.art = k;
    if (T.art < 0) return S.fail('%s: art: %s is not a cartridge team (ANH BOS BUF ... WPG ASE ASW: whose logo and banners it shows)', T.abbr, artName || 'none given, and it');
    const fields = [['rating', 6, 0, 99], ['offense', 7, 0, 7], ['defense', 8, 0, 7], ['pp', 9, 0, 15], ['pk', 10, 0, 15], ['home', 11, 0, 15], ['away', 12, 0, 15]];
    for (const [name, col, lo, hi] of fields) {
      const nv = num_or_unset(get(c, col), lo, hi, name);
      if (nv.n < 0) return -1;
      T[name] = nv.v;
    }
    tv = text(get(c, 14), S.LEN_BANNER, 'banner');
    if (tv.n < 0) return -1;
    T.banner = tv.s.replace(/[a-z]/g, (ch) => ch.toUpperCase());
    const songs = get(c, 13);
    T.songs[0] = -1;
    if (songs) {
      let s = songs;
      for (let k = 0; k < 6; k++) {
        const p = S.strtol(s);
        if (!p.ok || p.v < 0 || p.v > 255) return S.fail('songs: 6 numbers (0-255) with spaces between');
        T.songs[k] = p.v;
        s = p.rest;
      }
      s = s.replace(/^ +/, '');
      if (s) return S.fail('songs: 6 numbers (0-255) with spaces between');
    }
  }
  if (r < 0) return -1;
  S.errLine = 0;
  if (L.teams < 18) return S.fail('%d teams: a roster set has at least 18 (16 in a playoff draw, and the two playing)', L.teams);
  return 0;
}

function read_players(t, L, skaters) {
  const cols = ['team', 'number', 'name', skaters ? 'pos' : 'start'];
  for (let k = 0; k < 14; k++) cols.push(skaters ? S.skater_cols[k] : S.goalie_cols[k]);
  const opened = csv_open(t, skaters ? 'players.csv' : 'goalies.csv', cols, 18);
  if (opened.r < 0) return -1;
  const c = opened.c;
  let r;
  while ((r = csv_row(c)) > 0) {
    const ft = find_team(L, get(c, 0));
    if (ft.n < 0) return -1;
    const T = L.t[ft.t];
    if (T.players === S.ROSTER) return S.fail('%s: more than %d players', T.abbr, S.ROSTER);
    const P = T.pl[T.players];
    let nv = num(get(c, 1), 0, 99, 'number');
    if (nv.n < 0) return -1;
    P.number = nv.v;
    const tv = text(get(c, 2), S.LEN_NAME, 'name');
    if (tv.n <= 0) return tv.n < 0 ? -1 : S.fail('no name');
    P.name = tv.s;
    if (skaters) {
      const p = get(c, 3);
      if (S.same_word(p, 'F') || S.same_word(p, 'C') || S.same_word(p, 'LW') || S.same_word(p, 'RW')) P.pos = 'F';
      else if (S.same_word(p, 'D') || S.same_word(p, 'LD') || S.same_word(p, 'RD')) P.pos = 'D';
      else return S.fail('pos: F or D (C LW RW LD RD), not "%s"', p);
    } else {
      nv = num(get(c, 3), 1, 15, 'start');
      if (nv.n < 0) return -1;
      P.pos = 'G';
      P.start = nv.v;
    }
    for (let k = 0; k < 14; k++) {
      nv = num(get(c, 4 + k), 0, 15, cols[4 + k]);
      if (nv.n < 0) return -1;
      P.nib[k] = nv.v;
    }
    T.players++;
  }
  return r;
}

function read_lines(t, L) {
  const cols = ['team', 'line', 'G', 'LD', 'RD', 'LW', 'C', 'RW', 'X'];
  let names = S.old_line_names;
  {
    const opened = csv_open(t, 'lines.csv', cols, 9);
    if (opened.r < 0) return -1;
    let r0;
    while ((r0 = csv_row(opened.c)) > 0) {
      const nm = get(opened.c, 1);
      if (S.same_word(nm, 'OFF') || S.same_word(nm, 'F1') || S.same_word(nm, 'D1')) names = S.line_names;
    }
    if (r0 < 0) return -1;
  }
  const half = Array.from({ length: 63 }, () => [0, 0]);
  const opened = csv_open(t, 'lines.csv', cols, 9);
  if (opened.r < 0) return -1;
  const c = opened.c;
  let r;
  while ((r = csv_row(c)) > 0) {
    const ft = find_team(L, get(c, 0));
    if (ft.n < 0) return -1;
    const T = L.t[ft.t];
    const nm = get(c, 1);
    if (S.same_word(nm, 'F4')) {
      for (let k = 0; k < 3; k++) {
        const cell = get(c, 5 + k);
        if (!cell || cell === '#') { T.f4[k] = 0; continue; }
        const fp = find_player(T, cell, S.slot_names[3 + k]);
        if (fp.n < 0) return -1;
        T.f4[k] = fp.slot + 1;
      }
      continue;
    }
    if (names === S.line_names && (nm[0] === 'F' || nm[0] === 'f' || nm[0] === 'D' || nm[0] === 'd') && nm[1] >= '1' && nm[1] <= '3' && !nm[2]) {
      const k = nm.charCodeAt(1) - 49;
      const d = nm[0] === 'D' || nm[0] === 'd' ? 1 : 0;
      if (half[ft.t][d] & (1 << k)) return S.fail('%s: line %s twice', T.abbr, nm);
      if (T.has_lines & (1 << (1 + k))) return S.fail('%s: line %s and %s both', T.abbr, nm, S.line_names[1 + k]);
      half[ft.t][d] |= 1 << k;
      for (let j = 0; j < 7; j++) {
        if ((j === 1 || j === 2) !== !!d) continue;
        const cell = get(c, 2 + j);
        if (!cell || cell === '#') { T.line[1 + k][j] = 0; continue; }
        const fp = find_player(T, cell, S.slot_names[j]);
        if (fp.n < 0) return -1;
        T.line[1 + k][j] = fp.slot + 1;
      }
      continue;
    }
    let line = -1;
    for (let k = 0; k < 8; k++) if (S.same_word(nm, names[k]) || (nm === String(1 + k))) line = k;
    if (line < 0) {
      return S.fail(names === S.line_names
        ? 'line: F1 F2 F3 F4 D1 D2 D3 OFF PP1 PP2 PK1 PK2, not "%s"'
        : 'line: F1 F2 F3 F4 D1 D2 D3 OFF PP1 PP2 PK1 PK2 (an older file: SC1 ... PK2 L8), not "%s"', nm);
    }
    if (T.has_lines & (1 << line)) return S.fail('%s: line %s twice', T.abbr, names[line]);
    if (line >= 1 && line <= 3 && ((half[ft.t][0] | half[ft.t][1]) & (1 << (line - 1))))
      return S.fail('%s: line %s and F%d / D%d both', T.abbr, nm, line, line);
    T.has_lines |= 1 << line;
    for (let k = 0; k < 7; k++) {
      const cell = get(c, 2 + k);
      if (!cell || cell === '#') { T.line[line][k] = 0; continue; }
      const fp = find_player(T, cell, S.slot_names[k]);
      if (fp.n < 0) return -1;
      T.line[line][k] = fp.slot + 1;
    }
  }
  if (r < 0) return r;
  for (let tm = 0; tm < L.teams; tm++) {
    for (let k = 0; k < 3; k++) {
      const f = (half[tm][0] >> k) & 1;
      const d = (half[tm][1] >> k) & 1;
      if (f !== d) return S.fail('%s: %s%d without %s%d (a forward line and its defence pair go together)', L.t[tm].abbr, f ? 'F' : 'D', k + 1, f ? 'D' : 'F', k + 1);
      if (f) L.t[tm].has_lines |= 1 << (1 + k);
    }
  }
  return r;
}

function read_colours(t, L) {
  const opened = csv_open(t, 'colours.csv', ['team', 'palette', 'colours', 'name'], 3);
  if (opened.r < 0) return -1;
  const c = opened.c;
  let r;
  while ((r = csv_row(c)) > 0) {
    const ft = find_team(L, get(c, 0));
    if (ft.n < 0) return -1;
    let p = -1;
    for (let k = 0; k < S.PALS; k++) if (S.same_word(get(c, 1), S.pal_names[k])) p = k;
    for (let k = 0; k < S.ALTS; k++) if (S.same_word(get(c, 1), `alt${k + 1}`)) p = S.PALS + k;
    if (p < 0) return S.fail('palette: home away logo matchup matchup2 alt1 ... alt%d, not "%s"', S.ALTS, get(c, 1));
    if (p >= S.PALS && p - S.PALS !== L.t[ft.t].alts) return S.fail('%s: alt%d before alt%d', get(c, 0), p - S.PALS + 1, L.t[ft.t].alts + 1);
    const pal = p < S.PALS ? L.t[ft.t].pal[p] : L.t[ft.t].alt[p - S.PALS];
    let s = get(c, 2);
    for (let k = 0; k < 16; k++) {
      const u = S.strtoul16(s);
      if (!u.ok || u.v > 0xffff || (u.rest && u.rest[0] !== ' ')) return S.fail('colours: 16 Genesis colour words (0EEE ...) with spaces between');
      pal[k] = u.v;
      s = u.rest;
    }
    s = s.replace(/^ +/, '');
    if (s) return S.fail('colours: 16 Genesis colour words (0EEE ...) with spaces between');
    if (p < S.PALS) L.t[ft.t].has_pal[p] = 1;
    else {
      if (get(c, 3)) {
        const tv = text(get(c, 3), S.ALT_NAME - 1, 'name');
        if (tv.n < 0) return -1;
        L.t[ft.t].alt_name[p - S.PALS] = tv.s;
      }
      L.t[ft.t].alts++;
    }
  }
  return r;
}

function read_pcjerseys(t, L) {
  const opened = csv_open(t, 'pcjerseys.csv', ['team', 'jersey', 'record', 'colours'], 4);
  if (opened.r < 0) return -1;
  const c = opened.c;
  let r;
  while ((r = csv_row(c)) > 0) {
    const ft = find_team(L, get(c, 0));
    if (ft.n < 0) return -1;
    let j = -1;
    if (S.same_word(get(c, 1), 'home')) j = 0;
    else if (S.same_word(get(c, 1), 'away')) j = 1;
    for (let k = 0; k < S.ALTS; k++) if (S.same_word(get(c, 1), `alt${k + 1}`)) j = 2 + k;
    if (j < 0) return S.fail('jersey: home away alt1 ... alt%d, not "%s"', S.ALTS, get(c, 1));
    const rec = S.same_word(get(c, 2), 'home') ? 0 : S.same_word(get(c, 2), 'away') ? 1 : -1;
    if (rec < 0) return S.fail('record: home or away, not "%s"', get(c, 2));
    let s = get(c, 3);
    for (let k = 0; k < S.PCJ_N; k++) {
      const u = S.strtoul16(s);
      if (u.digits !== 6 || (u.rest && u.rest[0] !== ' ')) return S.fail('colours: %d colours RRGGBB with spaces between', S.PCJ_N);
      L.t[ft.t].pcj[j][k][0] = (u.v >> 16) & 0xff;
      L.t[ft.t].pcj[j][k][1] = (u.v >> 8) & 0xff;
      L.t[ft.t].pcj[j][k][2] = u.v & 0xff;
      s = u.rest;
    }
    s = s.replace(/^ +/, '');
    if (s) return S.fail('colours: %d colours RRGGBB with spaces between', S.PCJ_N);
    L.t[ft.t].pcj_rec[j] = rec + 1;
  }
  return r;
}

let cartSrc = null;
function cart_src() {
  if (!cartSrc || cartSrc.b !== rom.rom_cart) {
    cartSrc = {};
    romsrc_cartridge(cartSrc, rom.rom_cart);
  }
  return cartSrc;
}

function art_png(kind, name, w, h) {
  const rel = `art/${kind}/${name}.png`;
  const filePath = `${src.path}/${rel}`;
  const got = src_read(rel, 16 << 20);
  S.errFile = null; S.errLine = 0;
  if (got.n <= 0 && !got.b) return { r: got.n < 0 ? -1 : 0, p: null };
  const p = {};
  const r = art.art_load_bytes(filePath, got.b, got.n, p, w, h);
  if (r < 0) return { r: S.fail('%s', art.art_error()), p: null };
  return { r: 1, p };
}

function read_photo(name, px) {
  const g = art_png('photos', name, ART_LOGO, ART_LOGO);
  if (g.r <= 0) return g.r;
  const pal = new Array(16).fill(0);
  art.art_photo_palette(cart_src(), pal);
  let byIndex = g.p.index != null;
  for (let i = 0; byIndex && i < ART_LOGO * ART_LOGO; i++) byIndex = g.p.index[i] >= 5 && g.p.index[i] <= 12;
  for (let i = 0; i < ART_LOGO * ART_LOGO; i++) {
    if (byIndex) { px[i] = g.p.index[i]; continue; }
    const col = g.p.rgba[i] >>> 0;
    const lum = ((col >> 16) & 0xff) * 299 + ((col >> 8) & 0xff) * 587 + (col & 0xff) * 114;
    let best = -1;
    for (let k = 5; k <= 12; k++) {
      const q = art.art_rgb(pal[k]) >>> 0;
      const d = Math.abs(((q >> 16) & 0xff) * 299 + ((q >> 8) & 0xff) * 587 + (q & 0xff) * 114 - lum);
      if (best < 0 || d < best) { best = d; px[i] = k; }
    }
  }
  mdrt_png_free(g.p);
  return 1;
}

function find_photo(L, name) {
  for (let k = 0; k < L.photos; k++) if (L.photo[k].name === name) return { n: 0, photo: k, pic: 0 };
  if (name.length > S.LEN_PHOTO || name.includes('/') || name.includes('\\') || name[0] === '.')
    return { n: S.fail('picture: "%s" is no name for a photo', name), photo: -1, pic: 0 };
  if (L.photos === S.PHOTOS_MAX) return { n: S.fail('more than %d photos', S.PHOTOS_MAX), photo: -1, pic: 0 };
  const px = Buffer.alloc(ART_LOGO * ART_LOGO);
  const r = read_photo(name, px);
  if (r < 0) return { n: -1, photo: -1, pic: 0 };
  if (r > 0) {
    L.photo.push({ name: name.slice(0, S.LEN_PHOTO), px });
    return { n: 0, photo: L.photos++, pic: 0 };
  }
  const pic = S.picture_named(name);
  if (!pic) return { n: S.fail('picture: "%s" is neither a photo of the folder\'s (art/photos/%s.png) nor one of the cartridge\'s (CardMarioLemieux, NoPicSkater1 ...)', name, name), photo: -1, pic: 0 };
  return { n: 0, photo: -1, pic };
}

function read_pictures(t, L) {
  const opened = csv_open(t, 'pictures.csv', ['team', 'number', 'picture'], 3);
  if (opened.r < 0) return -1;
  const c = opened.c;
  let r;
  while ((r = csv_row(c)) > 0) {
    const ft = find_team(L, get(c, 0));
    if (ft.n < 0) return -1;
    const T = L.t[ft.t];
    const fp = find_player(T, get(c, 1), 'number');
    if (fp.n < 0) return -1;
    const line = S.errLine;
    const ph = find_photo(L, get(c, 2));
    if (ph.n < 0) {
      if (!S.errFile) {
        const why = S.err;
        S.errFile = 'pictures.csv'; S.errLine = line;
        return S.fail('%s', why);
      }
      return -1;
    }
    S.errFile = 'pictures.csv'; S.errLine = line;
    if (T.pics === S.PICTURES) return S.fail('%s: more than %d pictures', T.abbr, S.PICTURES);
    T.pic[T.pics].pic = ph.pic;
    T.pic[T.pics].photo = ph.photo;
    T.pic[T.pics].slot = fp.slot;
    T.pics++;
  }
  return r;
}

function read_art(L) {
  const cs = cart_src();
  const pal = new Array(ART_BANNER_COLOURS).fill(0);
  const icePal = new Array(16).fill(0);
  const px = Buffer.alloc(ICE_MAX);
  const wh = { w: 0 }; const hh = { h: 0 };
  S.errFile = null; S.errLine = 0;
  if (art.art_banners(cs, 0, px, pal) < 0 || art.art_ice(cs, 0, px, wh, hh, icePal) < 0) return S.fail('the cartridge\'s art cannot be read');
  const iw = wh.w; const ih = hh.h;
  for (let t = 0; t < L.teams; t++) {
    const T = L.t[t];
    let g = art_png('logos', T.abbr, ART_LOGO, ART_LOGO);
    if (g.r < 0) return -1;
    if (g.r) {
      const filePath = `${L.dir}/art/logos/${T.abbr}.png`;
      const r = art.art_own_palette(filePath, g.p, T.logo_pal, T.logo);
      mdrt_png_free(g.p);
      if (r < 0) return S.fail('%s', art.art_error());
      T.has_logo = 1;
      for (let k = 0; k < 16; k++) T.pal[S.PAL_LOGO][k] = T.logo_pal[k];
      T.has_pal[S.PAL_LOGO] = 1;
    }
    g = art_png('banners', T.abbr, ART_BANNER_W, ART_BANNER_H);
    if (g.r < 0) return -1;
    if (g.r) {
      const filePath = `${L.dir}/art/banners/${T.abbr}.png`;
      let r = art.art_indexes(filePath, g.p, 0, 0, ART_BANNER_W, 16, pal, 64, 0, T.banners) < 0
        || art.art_indexes(filePath, g.p, 0, 16, ART_BANNER_W, 16, pal.slice(ART_BANNER_SETUP), 16, ART_BANNER_SETUP, T.banners.subarray(16 * ART_BANNER_W)) < 0 ? -1 : 0;
      mdrt_png_free(g.p);
      if (r < 0) return S.fail('%s', art.art_error());
      for (let cell = 0; cell < 22; cell++) {
        let line = -1;
        for (let i = 0; i < 64; i++) {
          const v = T.banners[(Math.floor(cell / 11) * 8 + Math.floor(i / 8)) * ART_BANNER_W + (cell % 11) * 8 + (i % 8)];
          if (v % 16 && line >= 0 && Math.floor(v / 16) !== line) return S.fail('%s: the cell at %d, %d has colours of two lines (%d and %d)', filePath, (cell % 11) * 8, Math.floor(cell / 11) * 8, line * 16, Math.floor(v / 16) * 16);
          if (v % 16) line = Math.floor(v / 16);
        }
      }
      T.has_banners = 1;
    }
    let ik = 'ice';
    const fullIce = S.rosters_ice_whole(S.flags.iceKind);
    const pw = fullIce ? 0 : iw; const ph = fullIce ? 0 : ih;
    if (S.flags.iceKind !== 'ice') {
      g = art_png(S.flags.iceKind, T.abbr, pw, ph);
      if (g.r < 0) return -1;
      if (g.r) { ik = S.flags.iceKind; mdrt_png_free(g.p); }
    }
    const w2 = S.rosters_ice_whole(ik) ? pw : iw;
    const h2 = S.rosters_ice_whole(ik) ? ph : ih;
    g = art_png(ik, T.abbr, w2, h2);
    if (g.r < 0) return -1;
    if (g.r) {
      const filePath = `${L.dir}/art/${ik}/${T.abbr}.png`;
      const pal32 = new Array(32).fill(0);
      for (let k = 0; k < 32; k++) pal32[k] = k < 16 ? icePal[k] : 0xffff;
      const use = S.rosters_ice_whole(ik) ? pal32 : icePal;
      const n = S.rosters_ice_whole(ik) ? 32 : 16;
      const r = art.art_indexes(filePath, g.p, 0, 0, g.p.width, g.p.height, use, n, 0, T.ice);
      T.ice_crowd = r === 0 && art.art_ice_crowd(cs, g.p) ? 1 : 0;
      const ww = g.p.width; const hh2 = g.p.height;
      mdrt_png_free(g.p);
      if (r < 0) return S.fail('%s', art.art_error());
      T.ice_w = ww; T.ice_h = hh2; T.has_ice = 1; T.ice_full = S.rosters_ice_whole(ik) ? 1 : 0;
    }
    g = art_png('logos/rgba', T.abbr, ART_LOGO, ART_LOGO);
    if (g.r < 0) return -1;
    if (g.r) { T.logo_rgba.set(g.p.rgba.subarray(0, ART_LOGO * ART_LOGO)); T.has_logo_rgba = 1; mdrt_png_free(g.p); }
    g = art_png('ice/rgba', T.abbr, 0, 0);
    if (g.r < 0) return -1;
    if (g.r) {
      if (g.p.width > 128 || g.p.height > 128) { mdrt_png_free(g.p); return S.fail('%s/art/ice/rgba/%s.png: %d x %d pixels; it can be up to 128 x 128', L.dir, T.abbr, g.p.width, g.p.height); }
      T.ice_rgba.set(g.p.rgba.subarray(0, g.p.width * g.p.height));
      T.ice_rgba_w = g.p.width; T.ice_rgba_h = g.p.height; T.has_ice_rgba = 1;
      mdrt_png_free(g.p);
      g = art_png('ice/text', T.abbr, T.ice_rgba_w, T.ice_rgba_h);
      if (g.r < 0) return -1;
      if (g.r) { T.ice_text.set(g.p.rgba.subarray(0, g.p.width * g.p.height)); T.has_ice_text = 1; mdrt_png_free(g.p); }
      g = art_png('ice/line', T.abbr, 0, 6);
      if (g.r < 0) return -1;
      if (g.r) {
        if (g.p.width > 256) { mdrt_png_free(g.p); return S.fail('%s/art/ice/line/%s.png: %d pixels long; it can be up to %d', L.dir, T.abbr, g.p.width, 256); }
        T.ice_line.set(g.p.rgba.subarray(0, g.p.width * g.p.height));
        T.ice_line_w = g.p.width;
        mdrt_png_free(g.p);
      }
    }
  }
  return 0;
}

function read_playoffs(t, L) {
  const cols = [];
  for (let k = 1; k <= 16; k++) cols.push(String(k));
  const opened = csv_open(t, 'playoffs.csv', cols, 16);
  if (opened.r < 0) return -1;
  const c = opened.c;
  let r;
  while ((r = csv_row(c)) > 0) {
    if (L.rows === S.ROWS_MAX) return S.fail('more than %d draws', S.ROWS_MAX);
    let inn = 0;
    for (let k = 0; k < 16; k++) {
      const ft = find_team(L, get(c, k));
      if (ft.n < 0) return -1;
      if (ft.t >= L.playoff_teams) return S.fail('%s does not play for the cup (playoff_teams in rosters.ini)', L.t[ft.t].abbr);
      if (inn & (1 << ft.t)) return S.fail('%s twice in a draw', L.t[ft.t].abbr);
      inn |= 1 << ft.t;
      L.seats[L.rows][k] = ft.t;
    }
    L.rows++;
  }
  if (r < 0) return -1;
  S.errLine = 0;
  if (L.rows & (L.rows - 1)) return S.fail('%d draws: 1, 2, 4, 8, 16 or 32', L.rows);
  for (let tm = 0; tm < L.playoff_teams; tm++) {
    let seen = 0;
    for (let i = 0; i < L.rows * 16 && !seen; i++) seen = L.seats[i >> 4][i & 15] === tm;
    if (!seen) return S.fail('%s is in no draw: every playoff team needs one', L.t[tm].abbr);
  }
  return 0;
}

function make_draws(L) {
  let seed = 2166136261;
  for (let t = 0; t < L.teams; t++) {
    for (let i = 0; i < L.t[t].abbr.length; i++) seed = Math.imul(seed ^ L.t[t].abbr.charCodeAt(i), 16777619) >>> 0;
  }
  seed = (seed | 1) >>> 0;
  const pool = [[], []];
  const n = [0, 0];
  let sides = 2;
  const conf = [null, null];
  for (let t = 0; t < L.playoff_teams; t++) {
    const c = L.t[t].conference;
    let s = !conf[0] || conf[0] === c ? 0 : !conf[1] || conf[1] === c ? 1 : 2;
    if (s === 2 || !c) { sides = 1; break; }
    conf[s] = c;
    pool[s][n[s]++] = t;
  }
  if (sides === 2 && (n[0] < 8 || n[1] < 8)) sides = 1;
  if (sides === 1) {
    n[0] = L.playoff_teams;
    for (let t = 0; t < n[0]; t++) pool[0][t] = t;
  }
  const deck = [[], []];
  const left = [0, 0];
  L.rows = S.ROWS_MAX;
  for (let row = 0; row < S.ROWS_MAX; row++) {
    for (let s = 0; s < sides; s++) {
      const per = 16 / sides;
      let inn = 0;
      for (let k = 0; k < per; k++) {
        if (!left[s]) {
          for (let i = 0; i < n[s]; i++) if (!(inn & (1 << pool[s][i]))) deck[s][left[s]++] = pool[s][i];
          for (let i = left[s] - 1; i > 0; i--) {
            seed = (seed ^ (seed << 13)) >>> 0;
            seed = (seed ^ (seed >>> 17)) >>> 0;
            seed = (seed ^ (seed << 5)) >>> 0;
            const j = seed % (i + 1);
            const x = deck[s][i];
            deck[s][i] = deck[s][j];
            deck[s][j] = x;
          }
        }
        const tm = deck[s][--left[s]];
        if (inn & (1 << tm)) { k--; continue; }
        inn |= 1 << tm;
        L.seats[row][s * per + k] = tm;
      }
    }
  }
}

function make_lines(T) {
  let f = 0; let d = 0;
  const nf = T.forwards;
  const nd = T.players - T.goalies - T.forwards;
  for (let l = 0; l < 8; l++) {
    if (T.has_lines & (1 << l)) continue;
    const s = T.line[l];
    s[0] = 1;
    s[1] = 1 + T.goalies + nf + (d++ % nd);
    s[2] = 1 + T.goalies + nf + (d++ % nd);
    for (let k = 3; k < 7; k++) s[k] = 1 + T.goalies + (f++ % nf);
  }
}

function read_rosters(folder, wantArt) {
  const dir = S.clean_dir(folder);
  const L = newFolder();
  const files = ['teams.csv', 'goalies.csv', 'players.csv', 'lines.csv', 'colours.csv', 'pictures.csv', 'playoffs.csv', 'pcjerseys.csv'];
  const t = new Array(8).fill(null);
  S.clearErr();
  L.dir = dir;
  const cart = require('./rostersRead').rosters_cartridge;
  L.hiscore_at = cart.hiscore_at.map((x) => x.slice());
  if (src_open(dir) < 0) return null;
  const slash = dir.lastIndexOf('/');
  const base = slash >= 0 && dir[slash + 1] ? dir.slice(slash + 1) : dir;
  L.name = base.slice(0, 63);
  if (S.is_package(L.name)) L.name = L.name.slice(0, -4);
  if (read_ini(L) < 0) { src_close(); return null; }
  for (let i = 0; i < 8; i++) {
    const g = slurp(files[i]);
    if (!g.text && !g.missing) { src_close(); return null; }
    if (!g.text && i < 3) { S.errFile = files[i]; S.errLine = 0; S.fail('not in %s', dir); src_close(); return null; }
    t[i] = g.text;
  }
  if (read_teams(t[0], L) < 0) { src_close(); return null; }
  if (!L.playoff_teams) L.playoff_teams = L.teams < S.PLAYOFF_MAX ? L.teams : S.PLAYOFF_MAX;
  S.errFile = 'rosters.ini'; S.errLine = 0;
  if (L.playoff_teams > L.teams) { S.fail('playoff_teams is %d, of %d teams', L.playoff_teams, L.teams); src_close(); return null; }
  for (let k = 0; k < 2; k++) {
    if (!L.first_team[k]) continue;
    const ft = find_team(L, L.first_team[k]);
    if (ft.n < 0) { src_close(); return null; }
    L.first[k] = ft.t + 1;
  }
  if (read_players(t[1], L, 0) < 0) { src_close(); return null; }
  for (let i = 0; i < L.teams; i++) L.t[i].goalies = L.t[i].players;
  if (read_players(t[2], L, 1) < 0) { src_close(); return null; }
  S.errLine = 0;
  for (let i = 0; i < L.teams; i++) {
    const T = L.t[i];
    const keep = T.pl.map((p) => ({ name: p.name, pos: p.pos, number: p.number, start: p.start, nib: p.nib.slice() }));
    let n = T.goalies;
    for (let k = T.goalies; k < T.players; k++) if (keep[k].pos === 'F') copyPlayer(T.pl[n++], keep[k]);
    T.forwards = n - T.goalies;
    for (let k = T.goalies; k < T.players; k++) if (keep[k].pos === 'D') copyPlayer(T.pl[n++], keep[k]);
    const nd = n - T.goalies - T.forwards;
    S.errFile = T.goalies < 2 || T.goalies > 4 ? 'goalies.csv' : 'players.csv';
    if (T.goalies < 1 || T.goalies > 4) { S.fail('%s has %d goalies: 1 to 4', T.abbr, T.goalies); src_close(); return null; }
    if (T.forwards < 9 || T.forwards > 15) { S.fail('%s has %d forwards: 9 to 15', T.abbr, T.forwards); src_close(); return null; }
    if (nd < 6 || nd > 15) { S.fail('%s has %d defensemen: 6 to 15', T.abbr, nd); src_close(); return null; }
  }
  if (t[3] && read_lines(t[3], L) < 0) { src_close(); return null; }
  for (let i = 0; i < L.teams; i++) make_lines(L.t[i]);
  if (t[4] && read_colours(t[4], L) < 0) { src_close(); return null; }
  if (t[7] && read_pcjerseys(t[7], L) < 0) { src_close(); return null; }
  if (wantArt && t[5] && read_pictures(t[5], L) < 0) { src_close(); return null; }
  if (wantArt && read_art(L) < 0) { src_close(); return null; }
  if (t[6]) { if (read_playoffs(t[6], L) < 0) { src_close(); return null; } }
  else make_draws(L);
  return L;
}

function src_string(s, aRef, max) {
  const n = rs16(s, aRef.a);
  let k = 0; let out = '';
  for (let i = 2; i < n && k < max; i++) {
    const ch = rs8(s, aRef.a + i);
    if (ch) { out += String.fromCharCode(ch); k++; }
  }
  aRef.a += n;
  return out;
}

function src_team(s, t, T) {
  const fresh = newTeam();
  Object.assign(T, fresh);
  T.pl = fresh.pl; T.pal = fresh.pal; T.line = fresh.line; T.pic = fresh.pic;
  T.songs = fresh.songs; T.f4 = fresh.f4; T.logo_pal = fresh.logo_pal;
  T.has_pal = fresh.has_pal; T.alt = fresh.alt; T.alt_name = fresh.alt_name;
  T.pcj = fresh.pcj; T.pcj_rec = fresh.pcj_rec;
  const b = rs32(s, s.table[0] + 4 * t);
  const sr = b + rs16(s, b + 8);
  const so = rs16(s, b + rs16(s, b + 10));
  T.art = t;
  for (let k = 0; k < 16; k++) {
    T.pal[S.PAL_HOME][k] = rs16(s, b + rs16(s, b + 2) + 2 * k);
    T.pal[S.PAL_AWAY][k] = rs16(s, b + rs16(s, b + 2) + 32 + 2 * k);
    T.pal[S.PAL_LOGO][k] = rs16(s, s.table[6] + 32 * t + 2 * k);
    T.pal[S.PAL_MATCHUP][k] = rs16(s, s.table[1] + 64 * t + 2 * k);
    T.pal[S.PAL_MATCHUP2][k] = rs16(s, s.table[1] + 64 * t + 32 + 2 * k);
  }
  for (let p = 0; p < S.PALS; p++) T.has_pal[p] = 1;
  T.offense = (rs8(s, sr) >> 4) & 7;
  T.defense = rs8(s, sr) & 7;
  T.pk = rs8(s, sr + 1) >> 4;
  T.pp = rs8(s, sr + 1) & 15;
  T.home = rs8(s, sr + 2) >> 4;
  T.away = rs8(s, sr + 2) & 15;
  T.forwards = rs8(s, sr + 3) >> 4;
  T.rating = rs8(s, s.table[5] + t);
  for (let k = 0; k < 6; k++) T.songs[k] = rs8(s, s.table[4] + 6 * t + k);
  for (let l = 0; l < 8; l++) for (let k = 0; k < 7; k++) T.line[l][k] = rs8(s, b + rs16(s, b + 6) + 8 * l + k);
  for (let k = 0; k < 3; k++) T.f4[k] = rs8(s, b + rs16(s, b + 6) + 8 * (1 + k) + 7);
  if (!T.f4[0] || !T.f4[1] || !T.f4[2] || T.f4[0] > S.ROSTER || T.f4[1] > S.ROSTER || T.f4[2] > S.ROSTER) T.f4 = [0, 0, 0];
  T.has_lines = 0xff;
  const aRef = { a: b + rs16(s, b) };
  while (rs16(s, aRef.a) !== 2 && T.players < S.ROSTER) {
    const P = T.pl[T.players];
    P.name = src_string(s, aRef, S.LEN_NAME);
    const numB = rs8(s, aRef.a);
    P.number = ((numB >> 4) * 10) + (numB & 15);
    for (let k = 0; k < 14; k++) P.nib[k] = (rs8(s, aRef.a + 1 + ((k / 2) | 0)) >> (k & 1 ? 0 : 4)) & 15;
    aRef.a += 8;
    T.players++;
  }
  let w = so & 0xffff;
  do { T.pl[T.goalies++].start = w >> 12; w = (w << 4) & 0xffff; } while (w !== 0);
  for (let i = 0; i < T.players; i++) T.pl[i].pos = i < T.goalies ? 'G' : i < T.goalies + T.forwards ? 'F' : 'D';
  aRef.a = b + rs16(s, b + 4);
  T.city = src_string(s, aRef, S.LEN_CITY);
  T.abbr = src_string(s, aRef, S.LEN_ABBR);
  T.nickname = src_string(s, aRef, S.LEN_NICK);
  T.arena = src_string(s, aRef, S.LEN_ARENA);
  let a = rs32(s, s.table[7] + 4 * t);
  for (let k = 0; rs32(s, a) && T.pics < S.PICTURES && k < 64; a += 6, k++) {
    T.pic[T.pics].pic = rs32(s, a) >>> 0;
    T.pic[T.pics].photo = -1;
    T.pic[T.pics].slot = rs16(s, a + 4) & 0xff;
    T.pics++;
  }
  for (let r = 0; r < s.rows && !T.conference; r++) {
    for (let k = 0; k < 16; k++) {
      if (rs8(s, s.table[8] + 16 * r + k) === t) { T.conference = k < 8 ? 'east' : 'west'; break; }
    }
  }
}

function cart_team(c, t, T) {
  const s = {};
  romsrc_cartridge(s, c);
  src_team(s, t, T);
}

function has_word(a, b) {
  const n = b.length;
  for (let i = 0; i < a.length; i++) {
    if ((i === 0 || a[i - 1] === ' ') && S.same_start(a.slice(i), b, n) && (!a[i + n] || a[i + n] === ' ')) return 1;
  }
  return 0;
}

function art_of(T, cart) {
  const moved = [
    ['Carolina', 'HFD'], ['Colorado', 'QUE'], ['Arizona', 'WPG'], ['Phoenix', 'WPG'], ['Utah', 'WPG'],
    ['Minnesota', 'DAL'], ['Atlanta', 'WPG'],
  ];
  const sp = T.nickname.lastIndexOf(' ');
  const nickLast = sp >= 0 ? T.nickname.slice(sp + 1) : T.nickname;
  for (let k = 0; k < S.CART_TEAMS - 2; k++) if (nickLast && has_word(cart[k].nickname, nickLast)) return k;
  let only = -1; let count = 0;
  for (let k = 0; k < S.CART_TEAMS - 2; k++) {
    const cl = cart[k].city.length;
    if (S.same_start(T.city, cart[k].city, cl) && (!T.city[cl] || T.city[cl] === ' ')) { only = k; count++; }
  }
  if (count === 1) return only;
  for (const [city, was] of moved) {
    if (S.same_start(T.city, city, city.length)) {
      for (let k = 0; k < S.CART_TEAMS; k++) if (S.cart_abbr[k] === was) return k;
    }
  }
  let best = 0; let bestD = -1;
  for (let k = 0; k < S.CART_TEAMS - 2; k++) {
    let d = 0;
    for (let i = 1; i < 16; i++) {
      for (let sh = 1; sh < 12; sh += 4) {
        const x = ((T.pal[S.PAL_HOME][i] >> sh) & 7) - ((cart[k].pal[S.PAL_HOME][i] >> sh) & 7);
        d += x * x;
      }
    }
    if (bestD < 0 || d < bestD) { best = k; bestD = d; }
  }
  return best;
}

function keyOf(name) {
  const out = new Array(32);
  return rom95g_key(name, out);
}

function starters_first(T, line1) {
  const pic = [];
  const used = new Array(S.PICTURES).fill(0);
  for (let k = 0; k < 6; k++) {
    const slot = line1[k] - 1;
    if (slot < 0 || slot >= T.players) continue;
    let j = 0;
    for (; j < T.pics && T.pic[j].slot !== slot; j++);
    if (j < T.pics) { if (!used[j]) { used[j] = 1; pic.push({ pic: T.pic[j].pic, photo: T.pic[j].photo, slot: T.pic[j].slot }); } continue; }
    const f = T.pl[slot].nib[S.LR_HANDED_FIGHTING] & 1;
    const a = S.picture_named(k === 0 ? (f ? 'NoPicGoalie1' : 'NoPicGoalie2') : (f ? 'NoPicSkater2' : 'NoPicSkater1'));
    if (a && pic.length < S.PICTURES) pic.push({ pic: a, photo: -1, slot });
  }
  for (let j = 0; j < T.pics && pic.length < S.PICTURES; j++) if (!used[j]) pic.push({ pic: T.pic[j].pic, photo: T.pic[j].photo, slot: T.pic[j].slot });
  for (let i = 0; i < pic.length; i++) T.pic[i] = pic[i];
  T.pics = pic.length;
}

function carded(T, i) {
  for (let k = 0; k < T.pics; k++) {
    const pn = S.picture_name(T.pic[k].pic);
    if (T.pic[k].slot === i && !(pn && pn.startsWith('NoPic'))) return 1;
  }
  return 0;
}

function cart_player(pool, teams, name, pos) {
  const want = keyOf(name);
  let best = -1; let ft = 0; let fi = 0;
  for (let t = 0; t < teams; t++) {
    for (let i = 0; i < pool[t].players; i++) {
      if (keyOf(pool[t].pl[i].name) !== want) continue;
      const score = 2 * (pool[t].pl[i].pos === pos) + carded(pool[t], i);
      if (score > best) { best = score; ft = t; fi = i; }
    }
  }
  return best >= 0 ? { ft, fi } : null;
}

function season_folder(L, set) {
  if (L.teams !== 28) return S.fail('not the cartridge\'s 28 teams');
  const pool = L.t.slice(0, 28).map((T) => {
    const c = newTeam();
    c.abbr = T.abbr; c.city = T.city; c.players = T.players; c.pics = T.pics; c.goalies = T.goalies; c.forwards = T.forwards;
    for (let i = 0; i < T.players; i++) copyPlayer(c.pl[i], T.pl[i]);
    for (let i = 0; i < T.pics; i++) c.pic[i] = { pic: T.pic[i].pic, photo: T.pic[i].photo, slot: T.pic[i].slot };
    return c;
  });
  for (let t = 0; t < 28; t++) {
    const Sea = season9394[set][t];
    const T = L.t[t];
    if (!Sea.players) continue;
    if (Sea.players > S.ROSTER || Sea.goalies < 2 || Sea.goalies + Sea.forwards > Sea.players) return S.fail('1993-94: %s\'s roster', T.abbr);
    T.players = 0; T.pics = 0;
    for (let i = 0; i < Sea.players; i++) {
      const R = Sea.pl[i];
      const P = T.pl[T.players];
      const found = R.cart && cart_player(pool, 28, R.cart, R.pos);
      if (found) {
        copyPlayer(P, pool[found.ft].pl[found.fi]);
        for (let k = 0; k < pool[found.ft].pics && T.pics < S.PICTURES; k++) {
          const pn = S.picture_name(pool[found.ft].pic[k].pic);
          if (pool[found.ft].pic[k].slot === found.fi && !(pn && pn.startsWith('NoPic'))) {
            T.pic[T.pics] = { pic: pool[found.ft].pic[k].pic, photo: -1, slot: T.players };
            T.pics++;
          }
        }
      } else {
        P.name = R.name.slice(0, S.LEN_NAME);
        P.nib = R.nib.slice();
        const n95 = new Array(14).fill(0);
        if (R.n95 && rom95g_ratings(R.n95, n95)) {
          for (let k = 0; k < 14; k++) if (k !== S.LR_HANDED_FIGHTING && k !== S.LR_CHECKING && k !== S.LR_STICK_HANDLING) P.nib[k] = n95[k];
        }
      }
      let pictured = 0;
      for (let k = 0; k < T.pics; k++) pictured |= T.pic[k].slot === T.players;
      const px = Buffer.alloc(ART_LOGO * ART_LOGO);
      if (!pictured && T.pics < S.PICTURES && rom95g_photo(R.n95 ? R.n95 : R.name, px)) {
        if (L.photos < S.PHOTOS_MAX) {
          const nm = `NHL95_${T.abbr.slice(0, 8)}_${T.players}`;
          L.photo.push({ name: nm.slice(0, S.LEN_PHOTO), px });
          T.pic[T.pics] = { pic: 0, photo: L.photos++, slot: T.players };
          T.pics++;
        }
      }
      P.number = R.number; P.pos = R.pos; P.start = R.start;
      T.players++;
    }
    starters_first(T, Sea.lines[0]);
    T.goalies = Sea.goalies;
    T.forwards = Sea.forwards;
    for (let l = 0; l < 8; l++) for (let k = 0; k < 7; k++) T.line[l][k] = Sea.lines[l][k];
    T.f4 = Sea.f4.slice();
    T.has_lines = 0xff;
  }
  return 0;
}

function src_draws(s, T, seats) {
  const count = new Array(63).fill(0);
  for (let r = 0; r < s.rows; r++) {
    let inn = 0;
    for (let k = 0; k < 16; k++) {
      const t = seats[r][k] = rs8(s, s.table[8] + 16 * r + k);
      if (t >= s.playoff_teams || ((inn >> t) & 1)) return -1;
      inn |= 1 << t;
      count[t]++;
    }
  }
  for (let m = 0; m < s.playoff_teams; m++) {
    if (count[m]) continue;
    let br = 0; let bk = 0;
    for (let r = 0; r < s.rows; r++) for (let k = 0; k < 16; k++) if (count[seats[r][k]] > count[seats[br][bk]]) { br = r; bk = k; }
    if (count[seats[br][bk]] < 2) return -1;
    console.log(`  playoffs.csv: ${T[m].abbr} was in no draw (the game would look for it forever): in draw ${br + 1} in place of ${T[seats[br][bk]].abbr}`);
    count[seats[br][bk]]--;
    seats[br][bk] = m;
    count[m]++;
  }
  return 0;
}

function builtin_of(dir) {
  for (let k = 0; dir && k < S.ROSTERS_BUILTINS; k++) if (dir === S.builtin[k].dir) return k;
  return -1;
}
function is_builtin(dir) { return builtin_of(dir) >= 0; }

function builtin_folder(L, kind) {
  const s = {};
  const segacd = kind === 0;
  romsrc_cartridge(s, rom.rom_cart);
  const fresh = newFolder();
  Object.assign(L, fresh);
  L.t = fresh.t; L.seats = fresh.seats; L.photo = []; L.photos = 0;
  L.name = kind >= 0 ? S.builtin[kind].name : "NHL '94 (built in)";
  L.dir = kind >= 0 ? S.builtin[kind].dir : S.builtin[0].dir;
  L.hiscore_at = s.hiscore_at.map((x) => x.slice());
  L.teams = s.teams;
  L.playoff_teams = s.playoff_teams;
  for (let t = 0; t < s.teams; t++) {
    src_team(s, t, L.t[t]);
    L.t[t].banner = '';
  }
  if (src_draws(s, L.t, L.seats) < 0) return S.fail('the cartridge\'s playoff draws');
  L.rows = s.rows;
  if (kind > 0) return season_folder(L, kind - 1);
  if (!segacd) return 0;
  if (s.teams !== 28) return S.fail('not the cartridge\'s 28 teams');
  for (let t = 0; t < 28; t++) {
    const T = L.t[t];
    const map = [];
    let n = 0;
    const kept = [];
    for (let i = 0; i < T.players; i++) {
      let out = 0;
      for (let k = 0; k < 3; k++) out |= segacd_teams[t].removed[k] === i + 1;
      map[i] = out ? -1 : n;
      if (!out) { copyPlayer(T.pl[n], T.pl[i]); kept.push(i); n++; }
    }
    T.players = n;
    T.goalies = 0;
    let w = segacd_teams[t].godds & 0xffff;
    do { T.pl[T.goalies++].start = w >> 12; w = (w << 4) & 0xffff; } while (w !== 0);
    T.forwards = segacd_teams[t].forwards;
    for (let i = 0; i < T.players; i++) T.pl[i].pos = i < T.goalies ? 'G' : i < T.goalies + T.forwards ? 'F' : 'D';
    for (let l = 0; l < 8; l++) for (let k = 0; k < 7; k++) T.line[l][k] = segacd_teams[t].lines[l][k];
    let pk = 0;
    const pics = [];
    for (let i = 0; i < T.pics; i++) pics.push({ pic: T.pic[i].pic, photo: T.pic[i].photo, slot: T.pic[i].slot });
    for (let i = 0; i < pics.length; i++) {
      if (pics[i].slot < S.ROSTER && map[pics[i].slot] >= 0) {
        T.pic[pk] = { pic: pics[i].pic, photo: pics[i].photo, slot: map[pics[i].slot] };
        pk++;
      }
    }
    T.pics = pk;
  }
  return 0;
}

module.exports = {
  newTeam, newFolder, copyPlayer, read_rosters, src_team, cart_team, art_of, src_draws,
  builtin_folder, builtin_of, is_builtin, src_close, src_open, src_read, file_bytes, sent, src,
  cart_src, art_png, csv_open, csv_row, get,
};
