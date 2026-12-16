'use strict';

const fs = require('fs');
const util = require('util');

const { mdrt_vdp_rgb, MDRT_RGB_CONSOLE } = require('./vdp');
const { mdrt_png_read, mdrt_png_free, mdrt_png_write_indexed } = require('./png');
const { rs8, rs16, rs32, romsrc_game } = require('./romsrc');
const {
  RS_TeamList,
  RS_TeamPalettes,
  RS_TeamLogoBitmaps,
  RS_TeamGfxList,
  RS_TeamLogoPalettes,
  RS_Teamblocksmap,
  RS_BannerSlotMap,
  ART_LOGO,
  ART_PHOTO_BYTES,
  ART_ICE_BYTES,
  ART_ICE_MAIN_MAX,
  ART_ICE_6F0_MAX,
  ART_ICE_7C0_MAX,
  ART_ICE_VRAM_MAP2,
  ART_ICE_PLANE_W,
  ART_ICE_CROWD,
  ART_ICE_FULL,
  ART_BANNER_W,
  ART_BANNER_H,
  ART_BANNER_SETUP,
  ART_BANNER_COLOURS,
  ART_TitleScreenImg,
  ART_TitleImg,
  ART_NHLShieldImg,
  ART_PAlogoImg,
  ART_EASportsMap,
  ART_HiScoreImg,
  ART_GameSetUpMap,
  ART_GameSetUpMap2,
  ART_SetupMenuMap,
  ART_SetupFramerMap,
  ART_LogoBoxMap,
  ART_ScoutMap,
  ART_RonBarrMap,
  ART_PlayerCardsScreenPic,
  ART_PicturePalette,
  ART_ReplayMap,
  ART_Rinktilelist,
  ART_Rinktiles,
  ART_HorRinkMap,
  ART_HorRinkTiles,
  ART_ArenaGfxBank,
  ART_CornerLogoMap,
  ART_ScoresMap,
  ART_EASNmap,
  ART_EnergyBarMap,
  ART_FaceOffMap,
  ART_FramerMap,
  ART_Arrowsmap,
  ART_RefsMap,
  ART_RefMap2,
  ART_HotIconMap,
  ART_ColdIconMap,
  ART_BigFontMap,
  ART_SmallFontMap,
  ART_PrintFont2Map,
  ART_Sprites,
  ART_Spritetiles,
  ART_CrowdFrameList,
  ART_ZamFrameList,
  ART_FaceOffSprites,
  ART_PlayoffSprite,
  ART_NoPicSkater1,
  ART_NoPicSkater2,
  ART_NoPicGoalie1,
  ART_NoPicGoalie2,
  ART_RevRinkTilelist,
  ART_RevRinkTiles,
  ART_TeamBitmaps,
  PIECE_SHARED,
  PIECE_LOGO,
  PIECE_ICE,
  PIECE_PHOTO,
  PIECE_BANNERS,
  PIECE_BANNER_SLOTS,
  PIECE_TEAM_BANNERS,
  PIECE_ARENA,
  PIECES,
  ROSTERS_MAX,
} = require('./constants');
const SYM = require('./symbols');
const { rosters, roster_team } = require('./rostersRead.js');

let err = '';
function art_error() { return err; }
function fail(fmt, ...args) {
  err = util.format(fmt, ...args);
  return -1;
}
function fail_size(fmt, ...args) {
  err = util.format(fmt, ...args);
  return 0;
}

function bcmp(a, off, b, len) {
  for (let i = 0; i < len; i++) if (a[off + i] !== b[i]) return 1;
  return 0;
}
function bcmp32(a, off, b) { return bcmp(a, off, b, 32); }

function art_rgb(w) {
  return mdrt_vdp_rgb(w, MDRT_RGB_CONSOLE);
}

const levelCache = new Uint8Array(8);
let levelInit = false;
function art_word(rgb) {
  if (!levelInit) {
    for (let l = 0; l < 8; l++) levelCache[l] = mdrt_vdp_rgb(l << 1, MDRT_RGB_CONSOLE) >> 16;
    levelInit = true;
  }
  let w = 0;
  for (let c = 0; c < 3; c++) {
    let v = (rgb >> (16 - 8 * c)) & 0xff;
    let best = 0;
    for (let l = 1; l < 8; l++)
      if (Math.abs(levelCache[l] - v) < Math.abs(levelCache[best] - v)) best = l;
    w |= best << (1 + 4 * c);
  }
  return w & 0xffff;
}

function tiles_at(s, a, out, max, endRef) {
  const n = rs16(s, a);
  const count = n & 0x7fff;
  if (count > max) return -1;
  const want = count * 32;
  let got = 0;
  if (!(n & 0x8000)) {
    if (out) {
      for (let i = 0; i < want; i++) out[i] = rs8(s, a + 2 + i);
    }
    endRef.end = a + 2 + want;
    return endRef.end <= s.size ? count : -1;
  }
  const ring = new Uint8Array(256);
  let idx = 0;
  let src = a + 2;
  const PUT = (v) => {
    ring[idx] = v & 0xff;
    idx = (idx + 1) & 0xff;
    if (idx === 0) {
      for (let q = 0; q < 256 && got < want; q++, got++) if (out) out[got] = ring[q];
    }
  };
  for (let guard = 0; guard < 1 << 22; guard++) {
    if (src + 2 >= s.size) return -1;
    const op = rs8(s, src++);
    let c; let dist; let step = 1;
    switch (op >> 4) {
      case 0: case 1: {
        for (let k = (op & 0x1f) + 1; k; k--) PUT(rs8(s, src++));
        continue;
      }
      case 2: {
        for (let k = (op & 0xf) + 1; k; k--) PUT(0);
        continue;
      }
      case 3: {
        const v = rs8(s, src++);
        for (let k = (op & 0xf) + 3; k; k--) PUT(v);
        continue;
      }
      case 4: case 5: case 6: case 7:
        c = (op & 7) + 1; dist = ((op >> 3) & 7) + 1; break;
      case 8:
        c = (op & 0xf) + 2; dist = rs8(s, src++); break;
      case 9:
        c = (((op << 1) | (rs8(s, src) >> 7)) & 0x1f) + 2;
        dist = (rs8(s, src++) & 0x7f) + 1;
        break;
      case 10:
        c = (((op << 8 | rs8(s, src)) >> 6) & 0x3f) + 2;
        dist = (rs8(s, src++) & 0x3f) + 1;
        break;
      case 11:
        c = (((op << 8 | rs8(s, src)) >> 5) & 0x7f) + 2;
        dist = (rs8(s, src++) & 0x1f) + 1;
        break;
      case 12: case 13:
        c = (op & 3) + 1; dist = ((op >> 2) & 7) + 1; step = -1; break;
      case 14: {
        c = (op & 0xf) + 2;
        dist = rs8(s, src++);
        step = -1;
        if (!dist) {
          for (let q = 0; q < idx && got < want; q++, got++) if (out) out[got] = ring[q];
          endRef.end = src;
          return got === want ? count : -1;
        }
        break;
      }
      default:
        c = (((op << 1) | (rs8(s, src) >> 7)) & 0x1f) + 2;
        dist = (rs8(s, src++) & 0x7f) + 1;
        step = -1;
        break;
    }
    let from = (idx - dist) & 0xff;
    for (let k = c + 1; k; k--) {
      const v = ring[from];
      from = (from + step) & 0xff;
      PUT(v);
    }
  }
  return -1;
}

function art_tiles(s, a, out, max) {
  const endRef = { end: 0 };
  return tiles_at(s, a, out, max, endRef);
}

function cell_pixel(tiles, count, first, w, x, y) {
  const ch = (w & 0x7ff) - first;
  const sx = w & 0x800 ? 7 - x : x;
  const sy = w & 0x1000 ? 7 - y : y;
  if (ch < 0 || ch >= count) return 0;
  const b = tiles[ch * 32 + sy * 4 + (sx >> 1)];
  return sx & 1 ? b & 15 : b >> 4;
}

function tiles_of(px, pw, cx, cy, out) {
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x += 2)
      out[y * 4 + (x >> 1)] = (px[(cy * 8 + y) * pw + cx * 8 + x] << 4) | px[(cy * 8 + y) * pw + cx * 8 + x + 1];
}

function art_logo(s, t, px, pal) {
  if (art_logo_at(s, rs32(s, s.table[RS_TeamLogoBitmaps] + 4 * t), px) < 0) return -1;
  for (let k = 0; k < 16; k++) pal[k] = rs16(s, s.table[RS_TeamLogoPalettes] + 32 * t + 2 * k);
  return 0;
}

function art_logo_at(s, bmp, px) {
  const tiles = new Uint8Array(64 * 32);
  const map = bmp + rs32(s, bmp + 4);
  const n = art_tiles(s, bmp + 8, tiles, 64);
  if (n < 0 || rs16(s, map) !== 6 || rs16(s, map + 2) !== 6) return -1;
  for (let y = 0; y < ART_LOGO; y++)
    for (let x = 0; x < ART_LOGO; x++)
      px[y * ART_LOGO + x] = cell_pixel(tiles, n, 0, rs16(s, map + 4 + 2 * (Math.floor(y / 8) * 6 + Math.floor(x / 8))), x % 8, y % 8);
  return 0;
}

function art_logo_make(px, out) {
  const tiles = [];
  let n = 0;
  const slot = new Array(36);
  for (let c = 0; c < 36; c++) {
    const t = new Uint8Array(32);
    tiles_of(px, ART_LOGO, c % 6, Math.floor(c / 6), t);
    let k = 0;
    while (k < n && bcmp32(tiles[k], 0, t)) k++;
    if (k === n) tiles[n++] = t;
    slot[c] = k;
  }
  const map = 8 + 2 + 32 * n;
  let p = 0;
  for (let i = 0; i < 2; i++) {
    out[p++] = (map >> 24) & 0xff; out[p++] = (map >> 16) & 0xff; out[p++] = (map >> 8) & 0xff; out[p++] = map & 0xff;
  }
  out[p++] = 0; out[p++] = n;
  for (let i = 0; i < n; i++) tiles[i].forEach((b) => { out[p++] = b; });
  out[p++] = 0; out[p++] = 6; out[p++] = 0; out[p++] = 6;
  for (let c = 0; c < 36; c++) { out[p++] = 0x20; out[p++] = slot[c]; }
  return p;
}

const PHOTO_GREYS = [0xeee, 0x000, 0xccc, 0xaaa, 0x888, 0x666, 0x444, 0x222];

function art_photo_palette(s, pal) {
  const pp = s.photos + rs32(s, s.photos) + 32;
  for (let k = 0; k < 16; k++)
    pal[k] = pp + 32 <= s.size ? rs16(s, pp + 2 * k) : (k >= 5 && k <= 12 ? PHOTO_GREYS[k - 5] : 0);
}

function art_photo(s, pic, px) {
  let map = rs32(s, pic + 4) ? pic + rs32(s, pic + 4) : s.photos + rs32(s, s.photos + 4);
  const nt = rs16(s, pic + 8);
  const own = rs32(s, pic + 4) !== 0;
  if (!own && (rs16(s, map) !== 6 || rs16(s, map + 2) !== 6)) map = 0;
  if (nt < 1 || nt > 36 || pic + 10 + nt * 24 > s.size || (map && (rs16(s, map) !== 6 || rs16(s, map + 2) !== 6))) return -1;
  for (let y = 0; y < ART_LOGO; y++)
    for (let x = 0; x < ART_LOGO; x++) {
      const ch = map ? rs16(s, map + 4 + 2 * (Math.floor(y / 8) * 6 + Math.floor(x / 8))) & 0x7ff : Math.floor(y / 8) * 6 + Math.floor(x / 8);
      if (ch >= nt) return -1;
      const row = pic + 10 + (ch * 8 + y % 8) * 3;
      const b = (rs8(s, row) << 16) | (rs8(s, row + 1) << 8) | rs8(s, row + 2);
      px[y * ART_LOGO + x] = 5 + ((b >> (21 - 3 * (x % 8))) & 7);
    }
  return 0;
}

function art_photo_make(px, out) {
  out.fill(0, 0, 8);
  out[8] = 0;
  out[9] = 36;
  for (let ch = 0; ch < 36; ch++)
    for (let y = 0; y < 8; y++) {
      let b = 0;
      for (let x = 0; x < 8; x++) {
        const v = px[(Math.floor(ch / 6) * 8 + y) * ART_LOGO + (ch % 6) * 8 + x] - 5;
        if (v < 0 || v > 7) return -1;
        b |= v << (21 - 3 * x);
      }
      const row = 10 + (ch * 8 + y) * 3;
      out[row] = (b >> 16) & 0xff; out[row + 1] = (b >> 8) & 0xff; out[row + 2] = b & 0xff;
    }
  return 0;
}

const PICTURE = 0;
const SPRITES = 1;
const PHOTO = 2;

const rink = {
  w: 0, h: 0, count: 0, x0: 0, y0: 0, cw: 0, ch: 0, line: 0, map: 0, pal: 0, tiles: new Uint8Array(600 * 32),
};

function rink_at(s, list, tiles, R) {
  R.map = list + rs32(s, list + 4);
  R.pal = list + rs32(s, list);
  R.w = rs16(s, R.map);
  R.h = rs16(s, R.map + 2);
  R.count = art_tiles(s, tiles, R.tiles, 600);
  if (R.count < 24 || R.w < 1 || R.w > 64 || R.h < 1 || R.h > 256) return -1;
  let x1 = -1; let y1 = -1;
  R.x0 = R.y0 = 1 << 20;
  R.line = 0;
  for (let y = 0; y < R.h; y++)
    for (let x = 0; x < R.w; x++) {
      const w = rs16(s, R.map + 4 + 2 * (y * R.w + x));
      if ((w & 0x7ff) < R.count - 24 || (w & 0x7ff) >= R.count) continue;
      if (x < R.x0) R.x0 = x;
      if (y < R.y0) R.y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
      R.line = (w >> 13) & 3;
    }
  if (x1 < 0 || x1 - R.x0 > 15 || y1 - R.y0 > 15) return -1;
  R.cw = x1 - R.x0 + 1;
  R.ch = y1 - R.y0 + 1;
  return 0;
}

function rink_of(s) {
  return rink_at(s, s.rink, s.rink_tiles, rink);
}

const iceTiles = new Uint8Array(24 * 32);

function art_ice(s, t, px, wRef, hRef, pal) {
  if (rink_of(s) < 0) return -1;
  const gfx = rs32(s, s.table[RS_TeamGfxList] + 4 * t);
  if (art_tiles(s, gfx + 8, iceTiles, 24) !== 24) return -1;
  wRef.w = rink.cw * 8;
  hRef.h = rink.ch * 8;
  const w = wRef.w; const h = hRef.h;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const word = rs16(s, rink.map + 4 + 2 * ((rink.y0 + Math.floor(y / 8)) * rink.w + rink.x0 + Math.floor(x / 8)));
      const ch = word & 0x7ff;
      px[y * w + x] = ch >= rink.count - 24
        ? cell_pixel(iceTiles, 24, rink.count - 24, word, x % 8, y % 8)
        : cell_pixel(rink.tiles, rink.count, 0, word, x % 8, y % 8);
    }
  const b = rs32(s, s.table[RS_TeamList] + 4 * t);
  const line = gfx < s.size && rs8(s, gfx) === ART_ICE_CROWD ? 1 : rink.line;
  for (let k = 0; k < 16; k++)
    pal[k] = line === 2 ? rs16(s, b + rs16(s, b + 2) + 2 * k) : rs16(s, rink.pal + 32 * line + 2 * k);
  return 0;
}

function art_ice_crowd(s, p) {
  if (!p.index || p.colours < 16 || rink_of(s) < 0) return 0;
  for (let k = 0; k < 16; k++)
    if (art_word(p.palette[k] & 0xffffff) !== rs16(s, rink.pal + 32 + 2 * k)) return 0;
  return 1;
}

function art_ice_make(s, px, w, h, out) {
  if (rink_of(s) < 0) return fail('the rink cannot be read');
  if (w !== rink.cw * 8 || h !== rink.ch * 8) return fail('a centre ice picture is %d x %d pixels', rink.cw * 8, rink.ch * 8);
  const got = new Uint8Array(24);
  out.fill(0, 0, ART_ICE_BYTES);
  out[9] = 24;
  const tiles = out.subarray(10);
  for (let cy = 0; cy < rink.ch; cy++)
    for (let cx = 0; cx < rink.cw; cx++) {
      const word = rs16(s, rink.map + 4 + 2 * ((rink.y0 + cy) * rink.w + rink.x0 + cx));
      const k = (word & 0x7ff) - (rink.count - 24);
      if (k < 0 || k >= 24) continue;
      const t = new Uint8Array(32);
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const sx = word & 0x800 ? 7 - x : x;
          const sy = word & 0x1000 ? 7 - y : y;
          t[sy * 4 + (sx >> 1)] |= px[(cy * 8 + y) * w + cx * 8 + x] << (sx & 1 ? 0 : 4);
        }
      if (got[k] && bcmp32(tiles, 32 * k, t)) return fail('the centre ice picture differs at %d, %d from where the rink shows the same tile', cx * 8, cy * 8);
      tiles.set(t, 32 * k);
      got[k] = 1;
    }
  return 0;
}

function ice_cell_opaque(px, w, icx, icy) {
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++)
      if (px[(icy * 8 + y) * w + icx * 8 + x]) return 1;
  return 0;
}

function ice_cell_blank(px, w, icx, icy) {
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++)
      if (px[(icy * 8 + y) * w + icx * 8 + x] !== 16) return 0;
  return 1;
}

function ice_cell_tile(px, w, icx, icy, word, t) {
  t.fill(0);
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const sx = word & 0x800 ? 7 - x : x;
      const sy = word & 0x1000 ? 7 - y : y;
      const col = px[(icy * 8 + y) * w + icx * 8 + x] & 0xf;
      t[sy * 4 + (sx >> 1)] |= col << (sx & 1 ? 0 : 4);
    }
}

function ice_full_slot_of(tab, n, tile, rinkline) {
  for (let i = 0; i < n; i++)
    if (tab[i].rinkline === rinkline && !bcmp32(tab[i].tile, 0, tile)) return i;
  return -1;
}

function ice_tile_flip(t, f, o) {
  o.fill(0);
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const c = (t[y * 4 + (x >> 1)] >> (x & 1 ? 0 : 4)) & 0xf;
      const ox = f & 1 ? 7 - x : x;
      const oy = f & 2 ? 7 - y : y;
      o[oy * 4 + (ox >> 1)] |= c << (ox & 1 ? 0 : 4);
    }
}

function art_ice_make_full(s, px, w, h, crowd, out, outCap, outLenRef) {
  if (rink_of(s) < 0) return -1;
  if ((w & 7) || (h & 7) || w < rink.cw * 8 || h < rink.ch * 8)
    return fail('a full-circle centre ice picture must be a multiple of 8 px and at least %d x %d', rink.cw * 8, rink.ch * 8);
  if (w > 128 || h > 128) return fail('a full-circle centre ice picture can be up to 128 x 128');

  if (w === rink.cw * 8 && h === rink.ch * 8) {
    const classic = Buffer.alloc(ART_ICE_BYTES);
    if (art_ice_make(s, px, w, h, classic) < 0) return -1;
    const tiles = 24 * 32;
    const need = 10 + tiles + 2;
    if (outCap < need) return fail('internal buffer too small for ART_ICE_FULL');
    out.fill(0, 0, need);
    out[0] = ART_ICE_FULL;
    out[1] = crowd ? 1 : 0;
    out[2] = 24;
    classic.copy(out, 10, 10, 10 + tiles);
    outLenRef.len = need;
    return 0;
  }

  const fcw = w >> 3;
  const fch = h >> 3;
  const pad_x = (fcw - rink.cw) >> 1;
  const pad_y = (fch - rink.ch) >> 1;
  const mx0 = rink.x0 - pad_x;
  const my0 = rink.y0 - pad_y;
  const cell = [];
  const slots = [];
  let nslots = 0;
  let nmain = 0; let n6 = 0; let n7 = 0;
  let ncell = 0;
  let rinklines = 0;

  let anyrink = 0;
  for (let icy = 0; icy < fch; icy++)
    for (let icx = 0; icx < fcw; icx++) {
      if (ice_cell_blank(px, w, icx, icy)) continue;
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) if (px[(icy * 8 + y) * w + icx * 8 + x] >= 16) anyrink = 1;
    }

  for (let icy = 0; icy < fch; icy++)
    for (let icx = 0; icx < fcw; icx++) {
      if (!ice_cell_opaque(px, w, icx, icy)) continue;
      const mx = mx0 + icx;
      const my = my0 + icy;
      if (mx < 0 || my < 0 || mx >= rink.w || my >= rink.h) continue;
      const oldw = rs16(s, rink.map + 4 + 2 * (my * rink.w + mx));
      let hi = 0; let lo = 0;
      const blank = ice_cell_blank(px, w, icx, icy);
      if (!blank) {
        for (let y = 0; y < 8; y++)
          for (let x = 0; x < 8; x++) {
            const v = px[(icy * 8 + y) * w + icx * 8 + x];
            if (v >= 16) hi = 1; else if (v) lo = 1;
          }
      }
      if (hi && lo) return fail('the full-circle centre ice cell at %d, %d has colours of both lines (home 1-15, rink 16-31)', icx * 8, icy * 8);
      const t = new Uint8Array(32);
      const m = new Uint8Array(32);
      ice_cell_tile(px, w, icx, icy, 0, t);
      let si = -1;
      let flip = 0;
      for (let f = 0; f < 4 && si < 0; f++) {
        ice_tile_flip(t, f, m);
        si = ice_full_slot_of(slots, nslots, m, hi);
        if (si >= 0) flip = f;
      }
      if (si < 0) {
        if (nslots >= ART_ICE_MAIN_MAX + ART_ICE_6F0_MAX + ART_ICE_7C0_MAX) return fail('too many unique centre ice tiles');
        si = nslots++;
        slots.push({ tile: t.slice(), pool: 0, slot: 0, rinkline: hi });
        if (anyrink && hi) {
          if (n7 >= ART_ICE_7C0_MAX) return fail('full-circle centre ice: more than %d tiles on the rink\'s line', ART_ICE_7C0_MAX);
          slots[si].pool = 2;
          slots[si].slot = n7++;
        } else if (nmain < ART_ICE_MAIN_MAX) {
          slots[si].pool = 0;
          slots[si].slot = nmain++;
        } else if (n6 < ART_ICE_6F0_MAX) {
          slots[si].pool = 1;
          slots[si].slot = n6++;
        } else if (!anyrink && n7 < ART_ICE_7C0_MAX) {
          slots[si].pool = 2;
          slots[si].slot = n7++;
        } else
          return fail('full-circle centre ice needs more than %d tiles for this team', ART_ICE_MAIN_MAX + ART_ICE_6F0_MAX + ART_ICE_7C0_MAX);
      }
      if (ncell >= 512) return fail('too many centre ice map cells');
      cell.push({ mx, my, icx, icy, oldw, neww: 0, slot: si, flip, rinkline: hi });
      if (hi) rinklines = 1;
      ncell++;
    }

  const main_base = rink.count - nmain;
  for (let i = 0; i < ncell; i++) {
    const sl = slots[cell[i].slot];
    const ch = sl.pool === 0 ? main_base + sl.slot : sl.pool === 1 ? 0x6f0 + sl.slot : 0x7c0 + sl.slot;
    cell[i].neww = (cell[i].oldw & 0x8000) | (cell[i].rinkline ? 0 : 0x4000) | (cell[i].flip & 1 ? 0x800 : 0) | (cell[i].flip & 2 ? 0x1000 : 0) | (ch & 0x7ff);
  }

  let npatch = 0;
  for (let i = 0; i < ncell; i++) if (cell[i].neww !== cell[i].oldw) npatch++;

  const tile_bytes = (nmain + n6 + n7) * 32;
  const need = 10 + tile_bytes + npatch * 4 + 2;
  if (outCap < need) return fail('internal buffer too small for ART_ICE_FULL');
  out.fill(0, 0, need);
  out[0] = ART_ICE_FULL;
  out[1] = (crowd ? 1 : 0) | (rinklines ? 2 : 0);
  out[2] = nmain;
  out[3] = 0;
  out[4] = n6;
  out[5] = 0;
  out[6] = n7;
  out[7] = 0;
  out[8] = npatch & 0xff;
  out[9] = (npatch >> 8) & 0xff;

  let toff = 10;
  for (let i = 0; i < nslots; i++) {
    const idx = slots[i].pool === 0 ? slots[i].slot : slots[i].pool === 1 ? nmain + slots[i].slot : nmain + n6 + slots[i].slot;
    out.set(slots[i].tile, toff + 32 * idx);
  }
  let patch = toff + tile_bytes;
  for (let i = 0; i < ncell; i++) {
    if (cell[i].neww === cell[i].oldw) continue;
    const vram = ART_ICE_VRAM_MAP2 + 2 * (cell[i].my * ART_ICE_PLANE_W + cell[i].mx);
    out[patch++] = vram & 0xff;
    out[patch++] = (vram >> 8) & 0xff;
    out[patch++] = cell[i].neww & 0xff;
    out[patch++] = (cell[i].neww >> 8) & 0xff;
  }

  const rv = { w: 0, h: 0, count: 0, x0: 0, y0: 0, cw: 0, ch: 0, line: 0, map: 0, pal: 0, tiles: new Uint8Array(600 * 32) };
  const nrev = patch;
  patch += 2;
  let nr = 0;
  const revList = rosters.asset[ART_RevRinkTilelist];
  const revTiles = rosters.asset[ART_RevRinkTiles];
  if (revList && revTiles && rink_at(s, revList, revTiles, rv) === 0 && rv.cw === rink.cw && rv.ch === rink.ch) {
    for (let i = 0; i < ncell; i++) {
      const rmx = rv.x0 + (rink.x0 + rink.cw - 1 - cell[i].mx);
      const rmy = rv.y0 + (rink.y0 + rink.ch - 1 - cell[i].my);
      if (rmx < 0 || rmy < 0 || rmx >= rv.w || rmy >= rv.h) continue;
      const oldr = rs16(s, rv.map + 4 + 2 * (rmy * rv.w + rmx));
      const sl = slots[cell[i].slot];
      const ch = sl.pool === 0 ? rv.count - nmain + sl.slot : sl.pool === 1 ? 0x6f0 + sl.slot : 0x7c0 + sl.slot;
      const f = cell[i].flip ^ 3;
      const neww = (oldr & 0x8000) | (cell[i].rinkline ? 0 : 0x4000) | (f & 1 ? 0x800 : 0) | (f & 2 ? 0x1000 : 0) | (ch & 0x7ff);
      if (neww === oldr) continue;
      if (patch + 4 > outCap) return fail('internal buffer too small for ART_ICE_FULL');
      const vram = ART_ICE_VRAM_MAP2 + 2 * (rmy * ART_ICE_PLANE_W + rmx);
      out[patch++] = vram & 0xff;
      out[patch++] = (vram >> 8) & 0xff;
      out[patch++] = neww & 0xff;
      out[patch++] = (neww >> 8) & 0xff;
      nr++;
    }
  }
  out[nrev] = nr & 0xff;
  out[nrev + 1] = (nr >> 8) & 0xff;
  outLenRef.len = patch;
  return 0;
}

const bannerTiles = new Uint8Array(2048 * 32);

function art_banners(s, t, px, pal) {
  for (let set = 0; set < 2; set++) {
    const base = set ? s.bitmaps : s.table[RS_Teamblocksmap];
    const map = base + rs32(s, base + 4);
    const pp = base + rs32(s, base);
    const n = art_tiles(s, base + 8, bannerTiles, 2048);
    if (n < 0 || rs16(s, map) !== 11 || map + 4 + 2 * 22 * (t + 1) > s.size) return -1;
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < ART_BANNER_W; x++) {
        const w = rs16(s, map + 4 + 2 * ((2 * t + Math.floor(y / 8)) * 11 + Math.floor(x / 8)));
        px[(set * 16 + y) * ART_BANNER_W + x] = (set ? ART_BANNER_SETUP : ((w >> 13) & 3) * 16)
          + cell_pixel(bannerTiles, n, 0, w, x % 8, y % 8);
      }
    if (set) {
      for (let k = 0; k < 16; k++) pal[ART_BANNER_SETUP + k] = rs16(s, pp + 32 + 2 * k);
    } else {
      for (let k = 0; k < 64; k++) pal[k] = rs16(s, pp + 2 * k);
    }
  }
  const tp = s.table[RS_TeamPalettes] + 64 * t;
  pal[ART_BANNER_SETUP + 1] = rs16(s, tp + 2);
  pal[ART_BANNER_SETUP + 2] = rs16(s, tp + 4);
  pal[ART_BANNER_SETUP + 3] = rs16(s, tp + 0x26);
  pal[ART_BANNER_SETUP + 4] = rs16(s, tp + 0x28);
  pal[ART_BANNER_SETUP + 5] = 0xeee;
  return 0;
}

function art_save(path, px, w, h, pal, n, transparent0) {
  const rgb = new Uint32Array(256);
  for (let k = 0; k < n; k++) rgb[k] = art_rgb(pal[k]);
  const outRef = { buf: null };
  const size = mdrt_png_write_indexed(px, w, h, w, rgb, n, transparent0, outRef);
  const png = outRef.buf || outRef[0];
  if (!size || !png) return fail('cannot write %s', path);
  try {
    fs.writeFileSync(path, png);
  } catch {
    return fail('cannot write %s', path);
  }
  return 0;
}

function art_load_bytes(name, b, nbytes, p, w, h) {
  const why = { msg: '' };
  if (mdrt_png_read(b, nbytes, p, why) < 0) return fail('%s: %s', name, why.msg || 'invalid PNG');
  if ((w && p.width !== w) || (h && p.height !== h)) {
    mdrt_png_free(p);
    return fail('%s: %d x %d pixels; it must be %d x %d', name, p.width, p.height, w, h);
  }
  return 0;
}

function art_load(path, p, w, h) {
  let b;
  try {
    b = fs.readFileSync(path);
  } catch {
    return 0;
  }
  const r = art_load_bytes(path, b, b.length, p, w, h);
  return r < 0 ? -1 : 1;
}

function art_indexes(path, p, x0, y0, w, h, pal, n, base, out) {
  let byIndex = p.index != null;
  if (byIndex) {
    for (let y = 0; byIndex && y < h; y++)
      for (let x = 0; byIndex && x < w; x++) {
        const i = p.index[(y0 + y) * p.width + x0 + x] - base;
        byIndex = i >= 0 && i < n;
      }
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const at = (y0 + y) * p.width + (x0 + x);
      if (byIndex) { out[y * w + x] = p.index[at]; continue; }
      const c = p.rgba[at];
      let k = 0;
      if (c >> 24 >= 0x80) {
        const want = art_word(c & 0xffffff);
        for (k = 1; k < n && pal[k] !== want; k++) {}
        if (k === n && pal[0] !== want)
          return fail('%s: the colour #%06X at %d, %d is none of its palette\'s (the PNG as written has them)', path, c & 0xffffff, x0 + x, y0 + y);
        if (k === n) k = 0;
      }
      out[y * w + x] = k + base;
    }
  return 0;
}

function art_own_palette(path, p, pal, out) {
  const npix = p.width * p.height;
  let top = -1;
  if (p.index) {
    for (let i = 0; i < npix; i++) if (p.index[i] > top) top = p.index[i];
    if (top < 16) {
      for (let k = 0; k < 16; k++) pal[k] = k < p.colours ? art_word(p.palette[k] & 0xffffff) : 0;
      for (let i = 0; i < npix; i++) out[i] = p.index[i];
      return 0;
    }
  }
  let used = 1;
  pal[0] = 0;
  for (let k = 1; k < 16; k++) pal[k] = 0;
  for (let i = 0; i < npix; i++) {
    const c = p.rgba[i];
    if (c >> 24 < 0x80) { out[i] = 0; continue; }
    const want = art_word(c & 0xffffff);
    let k = 1;
    while (k < used && pal[k] !== want) k++;
    if (k === used) {
      if (used === 16) return fail('%s: more than 15 colours (a logo has 15 and the transparent one)', path);
      pal[used++] = want;
    }
    out[i] = k;
  }
  return 0;
}

const shared = [
  { art: ART_TitleScreenImg, name: 'TitleScreenImg', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_TitleImg, name: 'TitleImg', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_NHLShieldImg, name: 'NHLShieldImg', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_PAlogoImg, name: 'PAlogoImg', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_EASportsMap, name: 'EASportsMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_HiScoreImg, name: 'HiScoreImg', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_GameSetUpMap, name: 'GameSetUpMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_GameSetUpMap2, name: 'GameSetUpMap2', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_SetupMenuMap, name: 'SetupMenuMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_SetupFramerMap, name: 'SetupFramerMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_LogoBoxMap, name: 'LogoBoxMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_ScoutMap, name: 'ScoutMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_RonBarrMap, name: 'RonBarrMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_PlayerCardsScreenPic, name: 'PlayerCardsScreenPic', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_PicturePalette, name: 'PicturePalette', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_ReplayMap, name: 'ReplayMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_Rinktilelist, name: 'Rinktilelist', kind: PICTURE, tiles_art: ART_Rinktiles, tiles_at: 8, sub: 0 },
  { art: ART_RevRinkTilelist, name: 'RevRinkTilelist', kind: PICTURE, tiles_art: ART_RevRinkTiles, tiles_at: 8, sub: 0 },
  { art: ART_HorRinkMap, name: 'HorRinkMap', kind: PICTURE, tiles_art: ART_HorRinkTiles, tiles_at: 8, sub: 0 },
  { art: ART_ArenaGfxBank, name: 'ArenaGfxBank', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_CornerLogoMap, name: 'CornerLogoMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_ScoresMap, name: 'ScoresMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_EASNmap, name: 'EASNmap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_EnergyBarMap, name: 'EnergyBarMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_FaceOffMap, name: 'FaceOffMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_FramerMap, name: 'FramerMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_Arrowsmap, name: 'Arrowsmap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_RefsMap, name: 'RefsMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_RefMap2, name: 'RefMap2', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_HotIconMap, name: 'HotIconMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_ColdIconMap, name: 'ColdIconMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_BigFontMap, name: 'BigFontMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_SmallFontMap, name: 'SmallFontMap', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_PrintFont2Map, name: 'PrintFont2Map', kind: PICTURE, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_Sprites, name: 'Sprites', kind: SPRITES, tiles_art: ART_Spritetiles, tiles_at: 10, sub: 0 },
  { art: ART_CrowdFrameList, name: 'CrowdFrameList', kind: SPRITES, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_ZamFrameList, name: 'ZamFrameList', kind: SPRITES, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_FaceOffSprites, name: 'FaceOffSprites', kind: SPRITES, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_PlayoffSprite, name: 'PlayoffSprite', kind: SPRITES, tiles_art: -1, tiles_at: 0, sub: 0x12e0 },
  { art: ART_NoPicSkater1, name: 'NoPicSkater1', kind: PHOTO, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_NoPicSkater2, name: 'NoPicSkater2', kind: PHOTO, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_NoPicGoalie1, name: 'NoPicGoalie1', kind: PHOTO, tiles_art: -1, tiles_at: 0, sub: 0 },
  { art: ART_NoPicGoalie2, name: 'NoPicGoalie2', kind: PHOTO, tiles_art: -1, tiles_at: 0, sub: 0 },
];
const SHARED = shared.length;
const SHARED_MAX = 0x60000;
const TILES_MAX = 9000;

function art_shared() { return SHARED; }
function art_shared_name(i) { return shared[i].name; }
function art_shared_asset(i) { return shared[i].art; }
function art_shared_tiles(i, atRef) { atRef.at = shared[i].tiles_at; return shared[i].tiles_art; }

function max_u32(a, b) { return a > b ? a : b; }

function picture_size(s, a) {
  const pal = rs32(s, a);
  const map = rs32(s, a + 4);
  const endRef = { end: 0 };
  if (map >= s.size || (pal !== 0xffffffff && pal >= s.size) || tiles_at(s, a + 8, null, TILES_MAX, endRef) < 0) return 0;
  let n = endRef.end - a;
  const mw = rs16(s, a + map);
  const mh = rs16(s, a + map + 2);
  if (!mw || !mh || mw > 128 || mh > 256) return 0;
  n = max_u32(n, map + 4 + 2 * mw * mh);
  if (pal !== 0xffffffff) n = max_u32(n, pal + 128);
  return a + n <= s.size ? n : 0;
}

function sprites_size(s, a) {
  const pal = rs32(s, a);
  const frames = rs32(s, a + 4);
  const endRef = { end: 0 };
  if (frames >= s.size || (pal !== 0xffffffff && pal >= s.size) || tiles_at(s, a + 8, null, TILES_MAX, endRef) < 0) return 0;
  let n = endRef.end - a;
  const table = a + frames;
  const first = rs16(s, table + 2);
  if (first < 4 || first & 1) return 0;
  n = max_u32(n, frames + rs16(s, table + first - 2));
  if (pal !== 0xffffffff) n = max_u32(n, pal + 128);
  return a + n <= s.size ? n : 0;
}

function art_shared_size(s, i, a) {
  switch (shared[i].kind) {
    case PICTURE:
      return picture_size(s, a);
    case SPRITES: {
      let n = sprites_size(s, a);
      if (n && shared[i].sub) {
        const sub = picture_size(s, a + shared[i].sub);
        n = sub ? max_u32(n, shared[i].sub + sub) : 0;
      }
      return n;
    }
    default: {
      const t = rs16(s, a + 8);
      const n = 10 + 24 * t;
      return t >= 1 && t <= 36 && a + n <= s.size ? n : 0;
    }
  }
}

function art_view_free(v) {
  v.px = null;
}

function put_be32(p, off, v) {
  p[off] = (v >> 24) & 0xff; p[off + 1] = (v >> 16) & 0xff; p[off + 2] = (v >> 8) & 0xff; p[off + 3] = v & 0xff;
}

function span(s, a, off, len) {
  return off === 0xffffffff ? 0 : (a + off + len <= s.size ? len : 0);
}

function art_shared_copy(s, i, a, outRef) {
  let n = art_shared_size(s, i, a);
  outRef.buf = null;
  if (shared[i].kind === PHOTO || shared[i].sub || (n && n <= SHARED_MAX)) {
    if (!n) return 0;
    const b = Buffer.alloc(n);
    for (let k = 0; k < n; k++) b[k] = rs8(s, a + k);
    outRef.buf = b;
    return n;
  }
  const endRef = { end: 0 };
  if (tiles_at(s, a + 8, null, TILES_MAX, endRef) < 0) return 0;
  const pal = rs32(s, a);
  const rest = rs32(s, a + 4);
  const tiles_len = endRef.end - a - 8;
  const pal_len = span(s, a, pal, 128);
  let rest_len;
  if (shared[i].kind === PICTURE) rest_len = 4 + 2 * rs16(s, a + rest) * rs16(s, a + rest + 2);
  else rest_len = rs16(s, a + rest + rs16(s, a + rest + 2) - 2);
  if ((pal !== 0xffffffff && !pal_len) || !span(s, a, rest, rest_len) || rest_len < 4) return 0;
  n = 8 + tiles_len + pal_len + rest_len;
  const b = Buffer.alloc(n);
  put_be32(b, 0, pal_len ? 8 + tiles_len : 0xffffffff);
  put_be32(b, 4, 8 + tiles_len + pal_len);
  for (let k = 0; k < tiles_len; k++) b[8 + k] = rs8(s, a + 8 + k);
  for (let k = 0; k < pal_len; k++) b[8 + tiles_len + k] = rs8(s, a + pal + k);
  for (let k = 0; k < rest_len; k++) b[8 + tiles_len + pal_len + k] = rs8(s, a + rest + k);
  outRef.buf = b;
  return n;
}

const sharedViewTiles = new Uint8Array(TILES_MAX * 32);

function art_shared_view(s, i, a, screen, team, v) {
  v.w = 0; v.h = 0; v.n = 0; v.own = 0; v.px = null;
  v.pal = v.pal || new Uint16Array(64);
  if (!art_shared_size(s, i, a)) return -1;
  if (shared[i].kind === PHOTO) {
    v.w = v.h = ART_LOGO;
    v.n = 16;
    v.px = new Uint8Array(ART_LOGO * ART_LOGO);
    art_photo_palette(s, v.pal);
    if (art_photo(s, a, v.px) < 0) { art_view_free(v); return -1; }
    return 0;
  }
  const pal = rs32(s, a);
  const endRef = { end: 0 };
  const n = tiles_at(s, a + 8, sharedViewTiles, TILES_MAX, endRef);
  if (n < 0) return -1;
  if (shared[i].kind === SPRITES) {
    v.w = 128;
    v.h = Math.ceil(n / 16) * 8;
    v.n = 16;
    for (let k = 0; k < 16; k++) v.pal[k] = (pal !== 0xffffffff ? rs16(s, a + pal + 2 * k) : team[k]) & 0x0eee;
    v.px = new Uint8Array(v.w * (v.h || 1));
    for (let t = 0; t < n; t++)
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++)
          v.px[(Math.floor(t / 16) * 8 + y) * 128 + (t % 16) * 8 + x]
            = (sharedViewTiles[t * 32 + y * 4 + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15;
    return 0;
  }
  const map = a + rs32(s, a + 4);
  const mw = rs16(s, map);
  const mh = rs16(s, map + 2);
  v.w = mw * 8;
  v.h = mh * 8;
  v.n = 64;
  v.own = pal !== 0xffffffff;
  for (let k = 0; k < 64; k++) v.pal[k] = (v.own ? rs16(s, a + pal + 2 * k) : screen[k]) & 0x0eee;
  v.px = new Uint8Array(v.w * v.h);
  for (let y = 0; y < v.h; y++)
    for (let x = 0; x < v.w; x++) {
      const w = rs16(s, map + 4 + 2 * (Math.floor(y / 8) * mw + Math.floor(x / 8)));
      v.px[y * v.w + x] = (((w >> 13) & 3) * 16) + cell_pixel(sharedViewTiles, n, 0, w, x % 8, y % 8);
    }
  return 0;
}

function art_shared_read(path, p, i, base, v) {
  v.w = base.w; v.h = base.h; v.n = base.n; v.own = base.own;
  v.pal = new Uint16Array(64);
  for (let k = 0; k < 64; k++) v.pal[k] = base.pal[k];
  v.px = null;
  if (p.width !== base.w || p.height !== base.h)
    return fail('%s: %d x %d pixels; it must be %d x %d', path, p.width, p.height, base.w, base.h);
  v.px = new Uint8Array(v.w * v.h);
  const kind = shared[i].kind;
  if (kind === PICTURE && base.own && p.index && p.colours >= 64)
    for (let k = 0; k < 64; k++) v.pal[k] = art_word(p.palette[k] & 0xffffff);
  for (let at = 0; at < v.w * v.h; at++) {
  const line = kind === PICTURE ? Math.floor(base.px[at] / 16) : 0;
    if (kind === PHOTO) {
      if (p.index && p.index[at] >= 5 && p.index[at] <= 12) { v.px[at] = p.index[at]; continue; }
      const c = p.rgba[at];
      const lum = ((c >> 16) & 0xff) * 299 + ((c >> 8) & 0xff) * 587 + (c & 0xff) * 114;
      let best = -1;
      for (let k = 5; k <= 12; k++) {
        const q = art_rgb(base.pal[k]);
        const d = Math.abs(((q >> 16) & 0xff) * 299 + ((q >> 8) & 0xff) * 587 + (q & 0xff) * 114 - lum);
        if (best < 0 || d < best) { best = d; v.px[at] = k; }
      }
      continue;
    }
    if (p.index) {
      const k = p.index[at];
      if (kind === PICTURE ? k >= 64 : 0) return fail('%s: the pixel at %d, %d is colour %d (a picture has 64)', path, at % v.w, Math.floor(at / v.w), k);
      v.px[at] = kind === PICTURE ? k : k & 15;
      continue;
    }
    const c = p.rgba[at];
    let k = 0;
    if (c >> 24 >= 0x80) {
      const want = art_word(c & 0xffffff);
      for (k = 1; k < 16 && v.pal[line * 16 + k] !== want; k++) {}
      if (k === 16 && v.pal[line * 16] !== want)
        return fail('%s: the colour #%06X at %d, %d is none of its line\'s (the PNG as written has them)', path, c & 0xffffff, at % v.w, Math.floor(at / v.w));
      if (k === 16) k = 0;
    }
    v.px[at] = line * 16 + k;
  }
  return 0;
}

function art_view_same(a, b) {
  if (a.w !== b.w || a.h !== b.h || a.n !== b.n) return 0;
  for (let k = 0; k < 64; k++) if (a.pal[k] !== b.pal[k]) return 0;
  if (!a.px || !b.px) return a.px === b.px ? 1 : 0;
  for (let i = 0; i < a.w * a.h; i++) if (a.px[i] !== b.px[i]) return 0;
  return 1;
}

const makeTiles = new Uint8Array(TILES_MAX * 32);
const makeGot = new Uint8Array(TILES_MAX);

function art_shared_make(s, i, a, v, outRef) {
  outRef.buf = null;
  let size = art_shared_size(s, i, a);
  if (!size) return fail_size('%s cannot be read', shared[i].name);
  if (shared[i].kind === PHOTO) {
    const b = Buffer.alloc(ART_PHOTO_BYTES);
    if (art_photo_make(v.px, b) < 0) return fail_size('%s: a photo has 8 shades, colours 5 to 12 of its palette', shared[i].name);
    outRef.buf = b;
    return ART_PHOTO_BYTES;
  }
  const endRef = { end: 0 };
  const n = tiles_at(s, a + 8, makeTiles, TILES_MAX, endRef);
  if (n < 0) return fail_size('%s cannot be read', shared[i].name);
  makeGot.fill(0, 0, n);
  const pal = rs32(s, a);
  const map = a + rs32(s, a + 4);
  if (shared[i].kind === SPRITES) {
    for (let t = 0; t < n; t++) {
      makeTiles.fill(0, t * 32, t * 32 + 32);
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++)
          makeTiles[t * 32 + y * 4 + (x >> 1)] |= (v.px[(Math.floor(t / 16) * 8 + y) * 128 + (t % 16) * 8 + x] & 15) << (x & 1 ? 0 : 4);
    }
  } else {
    const mw = rs16(s, map);
    const mh = rs16(s, map + 2);
    for (let cy = 0; cy < mh; cy++)
      for (let cx = 0; cx < mw; cx++) {
        const w = rs16(s, map + 4 + 2 * (cy * mw + cx));
        const k = w & 0x7ff;
        const line = (w >> 13) & 3;
        if (k >= n) continue;
        const t = new Uint8Array(32);
        for (let y = 0; y < 8; y++)
          for (let x = 0; x < 8; x++) {
            const c = v.px[(cy * 8 + y) * v.w + cx * 8 + x] - line * 16;
            const sx = w & 0x800 ? 7 - x : x;
            const sy = w & 0x1000 ? 7 - y : y;
            if (c < 0 || c > 15) return fail_size('%s: the pixel at %d, %d is not one of its line\'s colours (%d to %d)', shared[i].name, cx * 8 + x, cy * 8 + y, line * 16, line * 16 + 15);
            t[sy * 4 + (sx >> 1)] |= c << (sx & 1 ? 0 : 4);
          }
        if (makeGot[k] && bcmp32(makeTiles, k * 32, t)) return fail_size('%s: the picture differs at %d, %d from another place the same tile shows', shared[i].name, cx * 8, cy * 8);
        makeTiles.set(t, k * 32);
        makeGot[k] = 1;
      }
  }
  const packed = rs16(s, a + 8) & 0x8000;
  if (packed && shared[i].sub) return fail_size('%s: its tiles are packed and a picture inside it is where the game knows it: it is taken as it is', shared[i].name);
  if (!packed) {
    const b = Buffer.alloc(size);
    for (let k = 0; k < size; k++) b[k] = rs8(s, a + k);
    Buffer.from(makeTiles.subarray(0, 32 * n)).copy(b, 10);
    if (shared[i].kind === PICTURE && pal !== 0xffffffff)
      for (let k = 0; k < 64 && pal + 2 * k + 2 <= size; k++) {
        const cur = ((b[pal + 2 * k] << 8) | b[pal + 2 * k + 1]) & 0x0eee;
        if (v.pal[k] !== cur) { b[pal + 2 * k] = (v.pal[k] >> 8) & 0xff; b[pal + 2 * k + 1] = v.pal[k] & 0xff; }
      }
    outRef.buf = b;
    return size;
  }
  const tiles_len = 10 + 32 * n;
  const pal_len = pal !== 0xffffffff ? 128 : 0;
  let rest_at; let rest_len;
  if (shared[i].kind === PICTURE) { rest_at = map; rest_len = 4 + 2 * rs16(s, map) * rs16(s, map + 2); }
  else { rest_at = a + rs32(s, a + 4); rest_len = rs16(s, rest_at + rs16(s, rest_at + 2) - 2); }
  const b = Buffer.alloc(tiles_len + pal_len + rest_len);
  put_be32(b, 0, pal_len ? tiles_len : 0xffffffff);
  put_be32(b, 4, tiles_len + pal_len);
  b[8] = (n >> 8) & 0xff;
  b[9] = n & 0xff;
  Buffer.from(makeTiles.subarray(0, 32 * n)).copy(b, 10);
  for (let k = 0; k < pal_len / 2; k++) {
    let c = rs16(s, a + pal + 2 * k);
    if (shared[i].kind === PICTURE && v.pal[k] !== (c & 0x0eee)) c = v.pal[k];
    b[tiles_len + 2 * k] = (c >> 8) & 0xff;
    b[tiles_len + 2 * k + 1] = c & 0xff;
  }
  for (let k = 0; k < rest_len; k++) b[tiles_len + pal_len + k] = rs8(s, rest_at + k);
  outRef.buf = b;
  return tiles_len + pal_len + rest_len;
}

const pieces = [];
let npieces = 0;
let overlaps = 0;
const overlapped = Array.from({ length: 8 }, () => [null, null]);

function logo_size(s, a) {
  const endRef = { end: 0 };
  const map = a + rs32(s, a + 4);
  if (tiles_at(s, a + 8, null, 64, endRef) < 0) return 0;
  return max_u32(endRef.end, map + 4 + 2 * 6 * 6) - a;
}

function banners_size(s, a) {
  const endRef = { end: 0 };
  const map = a + rs32(s, a + 4);
  if (tiles_at(s, a + 8, null, TILES_MAX, endRef) < 0) return 0;
  return max_u32(endRef.end, map + 4 + 2 * rs16(s, map) * rs16(s, map + 2)) - a;
}

function photo_size(s, a) {
  const n = 10 + 24 * rs16(s, a + 8);
  const map = rs32(s, a + 4);
  return map ? max_u32(n, map + 4 + 2 * 6 * 6) : n;
}

function piece(at, psize, kind, which) {
  if (!at || !psize || npieces >= 512) return;
  for (let i = 0; i < npieces; i++) if (pieces[i].at === at) return;
  pieces[npieces++] = { at, size: psize, kind, which };
}

function art_map_make() {
  const s = {};
  romsrc_game(s);
  overlaps = 0;
  npieces = 0;
  pieces.length = 0;
  for (let i = 0; i < SHARED; i++) {
    const addr = rosters.asset[shared[i].art];
    piece(addr, art_shared_size(s, i, addr), PIECE_SHARED, shared[i].art);
  }
  piece(rosters.asset[ART_TeamBitmaps], banners_size(s, rosters.asset[ART_TeamBitmaps]), PIECE_BANNERS, ART_TeamBitmaps);
  piece(SYM.SYM_Teamblocksmap, banners_size(s, SYM.SYM_Teamblocksmap), PIECE_BANNERS, 0);
  piece(rosters.table[RS_Teamblocksmap], banners_size(s, rosters.table[RS_Teamblocksmap]), PIECE_BANNERS, 0);
  for (let k = 0; k < 8; k++) {
    const addr = rs32(s, SYM.SYM_ArenaAnims + 8 * k + 4);
    piece(addr, sprites_size(s, addr), PIECE_ARENA, k);
  }
  const slots = rosters.table[RS_BannerSlotMap];
  if (slots) piece(slots, 4 + 2 * rs16(s, slots) * rs16(s, slots + 2), PIECE_BANNER_SLOTS, 0);
  for (let t = 0; t < rosters.teams && t < ROSTERS_MAX; t++) {
    const T = roster_team[t];
    piece(T.logo, logo_size(s, T.logo), PIECE_LOGO, t);
    const endRef = { end: 0 };
    if (tiles_at(s, T.ice + 8, null, 24, endRef) === 24) piece(T.ice, endRef.end - T.ice, PIECE_ICE, t);
    for (let k = 0; k < T.pictures; k++) piece(T.picture[k].pic, photo_size(s, T.picture[k].pic), PIECE_PHOTO, t);
    piece(rosters.banner_tiles[t], 22 * 32, PIECE_TEAM_BANNERS, t);
  }
  pieces.sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
  let n = 0;
  for (let i = 0; i < npieces; i++) {
    const cur = pieces[i];
    if (n && cur.at < pieces[n - 1].at + pieces[n - 1].size) {
      if (cur.at + cur.size > pieces[n - 1].at + pieces[n - 1].size) pieces[n - 1].size = cur.at - pieces[n - 1].at;
      else {
        if (overlaps < 8) { overlapped[overlaps][0] = cur; overlapped[overlaps][1] = pieces[n - 1]; }
        overlaps++;
        continue;
      }
    }
    pieces[n++] = cur;
  }
  npieces = n;
  pieces.length = npieces;
}

function art_map(nRef) {
  nRef.n = npieces;
  return pieces;
}

function art_map_overlaps() { return overlaps; }

function art_map_report() {
  for (let k = 0; k < overlaps && k < 8; k++) {
    const n0 = art_piece_name(overlapped[k][0]);
    const n1 = art_piece_name(overlapped[k][1]);
    console.log('  overlapping: %s at $%06X (%u bytes), inside %s at $%06X (%u bytes)',
      n0, overlapped[k][0].at, overlapped[k][0].size,
      n1, overlapped[k][1].at, overlapped[k][1].size);
  }
}

let pieceLast = 0;

function art_piece_at(number) {
  if (pieceLast < npieces && number - pieces[pieceLast].at < pieces[pieceLast].size) return pieces[pieceLast];
  let lo = 0; let hi = npieces - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (number < pieces[mid].at) hi = mid - 1;
    else if (number - pieces[mid].at >= pieces[mid].size) lo = mid + 1;
    else return pieces[pieceLast = mid];
  }
  return null;
}

const pieceKinds = ['', 'logo', 'centre ice', 'photo', 'banners', 'banner slots', 'banner tiles', ''];

function art_piece_name(p, out, size) {
  let shared_name = '?';
  for (let i = 0; i < SHARED; i++) if (shared[i].art === p.which) shared_name = shared[i].name;
  let name;
  if (p.kind === PIECE_SHARED) name = shared_name;
  else if (p.kind === PIECE_BANNERS) name = p.which ? 'TeamBitmaps' : 'Teamblocksmap';
  else if (p.kind === PIECE_BANNER_SLOTS) name = 'BannerSlotMap';
  else if (p.kind === PIECE_ARENA) name = `arena animation ${p.which + 1}`;
  else name = `team ${p.which}'s ${pieceKinds[p.kind]}`;
  if (out != null && size) {
    const s = name.slice(0, size - 1);
    if (Buffer.isBuffer(out)) out.write(s, 0, 'utf8');
    else if (typeof out === 'object' && out.fill) { out.fill(0); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); }
  }
  return name;
}

module.exports = {
  art_error,
  art_rgb,
  art_word,
  art_tiles,
  art_logo,
  art_logo_at,
  art_logo_make,
  art_photo_palette,
  art_photo,
  art_photo_make,
  art_ice,
  art_ice_crowd,
  art_ice_make,
  art_ice_make_full,
  art_banners,
  art_save,
  art_load,
  art_load_bytes,
  art_indexes,
  art_own_palette,
  art_shared,
  art_shared_name,
  art_shared_asset,
  art_shared_tiles,
  art_shared_size,
  art_shared_view,
  art_shared_read,
  art_view_same,
  art_view_free,
  art_shared_make,
  art_shared_copy,
  art_map_make,
  art_map,
  art_map_overlaps,
  art_map_report,
  art_piece_at,
  art_piece_name,
};