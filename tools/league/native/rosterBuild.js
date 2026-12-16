'use strict';
/** Build a roster set into tables and art past the cartridge (native/rosters.c build). */
const fs = require('fs');
const path = require('path');
const S = require('./rosterState');
const F = require('./rosterFolder');
const art = require('./art');
const banner = require('./banner');
const { mdrt_png_free } = require('./png');
const { rs8, rs16, rs32 } = require('./romsrc');
const rom = require('./rom');
const read = require('./rostersRead');
const { skintone_rosters } = require('./skintone');
const {
  ROM_SIZE, ART_ASSETS, ART_LOGO, ART_LOGO_BYTES, ART_PHOTO_BYTES, ART_ICE_BYTES, ART_ICE_BYTES_FULL,
  ART_ICE_CROWD, ART_BANNER_W, ART_BANNER_H, ART_BANNER_SETUP, ART_BANNER_COLOURS, ART_CPHOTO_BYTES,
  ROSTERS_MAX, ROSTERS_PHOTO_BASE, RS_TEXT, RS_Teamblocksmap, RS_BannerSlotMap, ART_TeamBitmaps,
  ART_Sprites, ART_GameSetUpMap, ART_Rinktilelist, ART_TeamList, BANNER_BLOCKS, BANNER_BITMAPS,
  ROSTERS_FULL_ICE, ROSTERS_LINE_W, ROSTERS_LINE_H,
} = require('./constants');

const SYM = S.SYM;

function blankText() {
  return { at: 0, s: Buffer.alloc(RS_TEXT) };
}
function roster_string(d, str) {
  const n = str.length;
  const len = (2 + n + 1) & ~1;
  d.at = 0;
  d.s = Buffer.alloc(RS_TEXT);
  d.s[0] = (len >> 8) & 0xff;
  d.s[1] = len & 0xff;
  d.s.write(str, 2, 'latin1');
}
function blankRosterTeam() {
  return {
    data: 0,
    city: blankText(), abbr: blankText(), nickname: blankText(), arena: blankText(),
    colours: [new Array(16).fill(0), new Array(16).fill(0)],
    matchup: [new Array(16).fill(0), new Array(16).fill(0)],
    offense: 0, defense: 0, pp: 0, pk: 0, home: 0, away: 0,
    forwards: 0, defensemen: 0, goalies: 0, starts: 0,
    lines: Array.from({ length: 8 }, () => new Array(8).fill(0)),
    players: 0,
    player: Array.from({ length: 26 }, () => ({ name: blankText(), number: 0, rating: new Array(14).fill(0) })),
    rating: 0, songs: new Array(6).fill(0), records: 0, pictures: 0,
    picture: Array.from({ length: 32 }, () => ({ pic: 0, slot: 0 })),
    pictures_at: 0, option_name: blankText(), logo: 0, ice: 0, logo_colours: new Array(16).fill(0),
  };
}
function blankTables() {
  return {
    team: Array.from({ length: ROSTERS_MAX }, blankRosterTeam),
    seats: Array.from({ length: S.ROWS_MAX }, () => new Array(16).fill(0)),
    alt: Array.from({ length: ROSTERS_MAX }, () => Array.from({ length: S.ALTS }, () => new Array(16).fill(0))),
    alt_name: Array.from({ length: ROSTERS_MAX }, () => Array.from({ length: S.ALTS }, () => '')),
    pcj_rec: Array.from({ length: ROSTERS_MAX }, () => new Array(2 + S.ALTS).fill(0)),
    pcj: Array.from({ length: ROSTERS_MAX }, () => Array.from({ length: 2 + S.ALTS }, () => Array.from({ length: S.PCJ_N }, () => [0, 0, 0]))),
    alts: new Array(ROSTERS_MAX).fill(0),
    f4: Array.from({ length: ROSTERS_MAX }, () => [0, 0, 0]),
    full: null, colour_pic: null, colour_rgb: null, colours: 0,
    fullp_pic: null, fullp_rgb: null, fullps: 0, cartp_pic: null, cartp_rgb: null, cartps: 0,
    alt_logo: null, alt_logo_has: Array.from({ length: ROSTERS_MAX }, () => new Array(S.ALTS + 1).fill(0)),
  };
}
function blankRosters() {
  return {
    table: new Array(13).fill(0),
    teams: 0, playoff_teams: 0, playoff_rows: 0,
    art: new Array(ROSTERS_MAX).fill(0),
    block: new Array(ROSTERS_MAX).fill(0),
    block_tiles: new Array(ROSTERS_MAX).fill(0),
    banner_tiles: new Array(ROSTERS_MAX).fill(0),
    asset: read.rosters_cartridge.asset.slice(),
    hiscore_at: [[0, 0], [0, 0]],
    first_team: [0, 0],
  };
}

function c16(c, a) { return ((c[a] << 8) | c[a + 1]) & 0xffff; }
function c32(c, a) { return ((c16(c, a) << 16) | c16(c, a + 2)) >>> 0; }

function records_at(L, t) {
  if (t < S.CART_TEAMS) return 4 * 26 * t;
  const crowd = 16 * (L.teams > 32 ? L.teams - S.CART_TEAMS : 4);
  return S.ROSTERS_SRAM_CROWD + crowd + 4 * 26 * (t - S.CART_TEAMS);
}

function pic_kept(T, i) {
  if (!S.flags.photosStarters) return 1;
  let any = 0;
  for (let k = 0; k < 6; k++) {
    any |= T.line[0][k] !== 0;
    if (T.line[0][k] && T.line[0][k] - 1 === T.pic[i].slot) return 1;
  }
  return any ? 0 : 1;
}

function roster_team_of(L, t, photoAt, logo, ice, G) {
  const T = L.t[t];
  G.data = (0xF00000 | t) >>> 0;
  roster_string(G.city, T.city);
  roster_string(G.abbr, T.abbr);
  roster_string(G.nickname, T.nickname);
  roster_string(G.arena, T.arena);
  for (let k = 0; k < 16; k++) {
    G.colours[0][k] = T.pal[S.PAL_HOME][k];
    G.colours[1][k] = T.pal[S.PAL_AWAY][k];
    G.matchup[0][k] = T.pal[S.PAL_MATCHUP][k];
    G.matchup[1][k] = T.pal[S.PAL_MATCHUP2][k];
    G.logo_colours[k] = T.pal[S.PAL_LOGO][k];
  }
  G.offense = T.offense & 0xff; G.defense = T.defense & 0xff;
  G.pp = T.pp & 0xff; G.pk = T.pk & 0xff; G.home = T.home & 0xff; G.away = T.away & 0xff;
  G.forwards = T.forwards & 0xff;
  G.defensemen = (T.players - T.goalies - T.forwards) & 0xff;
  G.starts = 0;
  for (let k = 0; k < T.goalies; k++) G.starts = (G.starts | (T.pl[k].start << (12 - 4 * k))) & 0xffff;
  G.goalies = 0;
  let w = G.starts;
  do { G.goalies++; w = (w << 4) & 0xffff; } while (w !== 0);
  for (let l = 0; l < 8; l++) {
    for (let k = 0; k < 8; k++) G.lines[l][k] = 0;
    for (let k = 0; k < 7; k++) G.lines[l][k] = T.line[l][k];
  }
  if (T.f4[0] && T.f4[1] && T.f4[2]) for (let k = 0; k < 3; k++) G.lines[1 + k][7] = T.f4[k];
  G.players = T.players & 0xff;
  for (let i = 0; i < T.players; i++) {
    const P = T.pl[i];
    roster_string(G.player[i].name, P.name);
    G.player[i].number = ((Math.floor(P.number / 10) << 4) | (P.number % 10)) & 0xff;
    G.player[i].rating = P.nib.slice();
  }
  G.rating = T.rating & 0xff;
  for (let k = 0; k < 6; k++) G.songs[k] = T.songs[k] & 0xff;
  G.records = (Math.floor(records_at(L, t) / 4)) & 0xffff;
  let n = 0;
  for (let i = 0; i < T.pics; i++) {
    if (!pic_kept(T, i)) continue;
    G.picture[n].pic = T.pic[i].photo >= 0 ? photoAt[T.pic[i].photo] >>> 0 : T.pic[i].pic >>> 0;
    G.picture[n].slot = T.pic[i].slot & 0xffff;
    n++;
  }
  G.pictures = n & 0xff;
  let shared = 0;
  for (let k = 0; k < L.teams; k++) shared += k !== t && S.same_word(L.t[k].city, T.city) ? 1 : 0;
  const whole = `${T.city} ${T.nickname}`;
  roster_string(G.option_name, !shared ? T.city : whole.length <= S.OPTION_NAME ? whole : T.nickname);
  G.logo = logo >>> 0;
  G.ice = ice >>> 0;
}

function tables_hash(h, teams, n, seats, rows) {
  for (let t = 0; t < n; t++) {
    const G = teams[t];
    for (const tx of [G.city, G.abbr, G.nickname, G.arena, G.option_name]) h = S.fnv64(h, tx.s, RS_TEXT);
    const b = Buffer.alloc(5 * 16 * 2 + 8);
    for (let k = 0; k < 80; k++) {
      const c = k < 32 ? G.colours[(k / 16) | 0][k % 16] : k < 64 ? G.matchup[((k - 32) / 16) | 0][k % 16] : G.logo_colours[k - 64];
      b[2 * k] = (c >> 8) & 0xff; b[2 * k + 1] = c & 0xff;
    }
    for (let k = 0; k < 4; k++) {
      b[160 + k] = (G.logo >>> (24 - 8 * k)) & 0xff;
      b[164 + k] = (G.ice >>> (24 - 8 * k)) & 0xff;
    }
    h = S.fnv64(h, b, b.length);
    const v = Buffer.from([
      G.offense, G.defense, G.pp, G.pk, G.home, G.away, G.forwards, G.defensemen, G.goalies,
      (G.starts >> 8) & 0xff, G.starts & 0xff, G.players, G.rating, (G.records >> 8) & 0xff, G.records & 0xff, G.pictures,
    ]);
    const lines = Buffer.alloc(64);
    for (let l = 0; l < 8; l++) for (let k = 0; k < 8; k++) lines[l * 8 + k] = G.lines[l][k] & 0xff;
    const songs = Buffer.from(G.songs.map((x) => x & 0xff));
    h = S.fnv64(S.fnv64(S.fnv64(h, v, v.length), lines, 64), songs, 6);
    for (let i = 0; i < G.players; i++) {
      const num = Buffer.from([G.player[i].number & 0xff]);
      const rat = Buffer.from(G.player[i].rating.map((x) => x & 0xff));
      h = S.fnv64(S.fnv64(S.fnv64(h, G.player[i].name.s, RS_TEXT), num, 1), rat, 14);
    }
    for (let i = 0; i < G.pictures; i++) {
      const pic = G.picture[i].pic >>> 0;
      const slot = G.picture[i].slot & 0xffff;
      const p = Buffer.from([(pic >>> 24) & 0xff, (pic >>> 16) & 0xff, (pic >>> 8) & 0xff, pic & 0xff, (slot >> 8) & 0xff, slot & 0xff]);
      h = S.fnv64(h, p, 6);
    }
  }
  const seatb = Buffer.alloc(16 * rows);
  for (let r = 0; r < rows; r++) for (let k = 0; k < 16; k++) seatb[r * 16 + k] = seats[r][k] & 0xff;
  return S.fnv64(h, seatb, seatb.length);
}

function room(b, size) {
  const a = b.at();
  if (a < S.SRAM_END && a + size > S.SRAM_START) {
    b.need(S.SRAM_END - a);
    if (!b.bad) { b.b.fill(0, b.n, S.SRAM_END); b.n = S.SRAM_END; }
  }
}
function dma_align(b, size) {
  room(b, size);
  const a = b.at();
  if ((a >> 17) !== ((a + size - 1) >> 17)) while ((b.at() & 0x1ffff) && !b.bad) b.put8(0);
}

function half(own, set, px) {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 88; x++) {
      const v = own[(16 * set + y) * ART_BANNER_W + x];
      px[y][x] = set ? v - ART_BANNER_SETUP : v % 16;
    }
  }
}
function cell_line(own, c) {
  for (let i = 0; i < 64; i++) {
    const v = own[(Math.floor(c / 11) * 8 + Math.floor(i / 8)) * ART_BANNER_W + (c % 11) * 8 + (i % 8)];
    if (v % 16) return Math.floor(v / 16);
  }
  return Math.floor(own[(Math.floor(c / 11) * 8) * ART_BANNER_W + (c % 11) * 8] / 16);
}

function cart_photo_record(rgba, out) {
  const lv = [];
  const cnt = new Array(512).fill(0);
  const pal = [];
  for (let i = 0; i < ART_LOGO * ART_LOGO; i++) {
    const c = rgba[i] >>> 0;
    const v = [((c >> 16) & 255), ((c >> 8) & 255), (c & 255)];
    const q = [0, 0, 0];
    for (let k = 0; k < 3; k++) q[k] = Math.floor((v[k] * 7 + 127) / 255);
    lv.push(q);
    cnt[(q[0] << 6) | (q[1] << 3) | q[2]]++;
  }
  let np = 0;
  for (; np < 15; np++) {
    let best = -1;
    for (let c = 0; c < 512; c++) if (cnt[c] > 0 && (best < 0 || cnt[c] > cnt[best])) best = c;
    if (best < 0) break;
    pal.push([best >> 6, (best >> 3) & 7, best & 7]);
    cnt[best] = -1;
  }
  if (!np) { pal.push([0, 0, 0]); np = 1; }
  out.fill(0);
  out.write('CCLR', 0, 'latin1');
  for (let k = 0; k < 15; k++) {
    const gc = pal[k < np ? k : np - 1];
    const w = (gc[2] << 9) | (gc[1] << 5) | (gc[0] << 1);
    out[8 + 2 * k] = (w >> 8) & 0xff; out[9 + 2 * k] = w & 0xff;
  }
  out[8 + 30] = 0; out[8 + 31] = 0x24;
  for (let t = 0; t < 36; t++) {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const p = lv[(Math.floor(t / 6) * 8 + y) * ART_LOGO + (t % 6) * 8 + x];
        let bi = 0; let bd = 1 << 30;
        for (let k = 0; k < np; k++) {
          const d = (p[0] - pal[k][0]) ** 2 + (p[1] - pal[k][1]) ** 2 + (p[2] - pal[k][2]) ** 2;
          if (d < bd) { bd = d; bi = k; }
        }
        const o = 8 + 32 + t * 32 + y * 4 + Math.floor(x / 2);
        out[o] |= (bi + 1) << (x & 1 ? 0 : 4);
      }
    }
  }
}

function put_banners(b, L, c, ownPx, rs) {
  const tiles = Buffer.alloc(22 * 32);
  const countRef = [0]; const mapRef = [0];
  const cartTiles = banner.banner_set(BANNER_BLOCKS, countRef, mapRef);
  const count = countRef[0]; const map = mapRef[0];
  const size = 8 + 2 + 32 * count + 22 * 32 * ROSTERS_MAX;
  dma_align(b, size);
  const tb = rs.table[RS_Teamblocksmap] = b.at();
  b.put32((SYM.SYM_Teamblocksmap + c32(c, SYM.SYM_Teamblocksmap) - tb) >>> 0);
  b.put32(0);
  const seen = new Uint8Array(2048);
  for (let t = 0; t < L.teams; t++) {
    for (let i = 0; !ownPx[t] && i < 22; i++) {
      const k = c16(c, map + 4 + 2 * (L.t[t].art * 22 + i)) & 0x7ff;
      seen[k] = 1;
    }
  }
  let ownAll = 0;
  for (let t = 0; t < L.teams; t++) ownAll += ownPx[t] ? 1 : 0;
  let need = 0;
  for (let i = 0; i < 2048; i++) need += seen[i];
  let own = 0;
  for (let t = 0; t < L.teams; t++) own += ownPx[t] && (need + 22 * ownAll <= S.PLAYOFF_TILES || t < L.playoff_teams) ? 1 : 0;
  const needed = new Uint8Array(2048);
  const remap = new Uint16Array(2048);
  for (let t = 0; t < L.teams; t++) {
    for (let i = 0; !ownPx[t] && i < 22; i++) needed[c16(c, map + 4 + 2 * (L.t[t].art * 22 + i)) & 0x7ff] = 1;
  }
  let used = 0;
  for (let i = 0; i < count; i++) remap[i] = needed[i] ? used++ : 0;
  b.put16(used + 22 * own);
  for (let i = 0; i < count; i++) if (needed[i]) b.put(cartTiles.subarray(32 * i, 32 * i + 32), 32);
  for (let t = 0, k = 0; t < L.teams; t++) {
    rs.block[t] = L.t[t].art & 0xff;
    if (!ownPx[t]) continue;
    const px = Array.from({ length: 16 }, () => new Array(88).fill(0));
    half(ownPx[t], 0, px);
    banner.banner_tiles(px, tiles);
    rs.block[t] = (S.CART_TEAMS + k++) & 0xff;
    rs.block_tiles[t] = b.at();
    b.put(tiles, tiles.length);
  }
  b.set32(tb + 4, (b.at() - tb) >>> 0);
  b.put16(11);
  b.put16(2 * (S.CART_TEAMS + ownAll));
  for (let i = 0; i < 11 * 2 * S.CART_TEAMS; i++) {
    const w = c16(c, map + 4 + 2 * i);
    const idx = (w & 0x7ff) < count ? (w & 0x7ff) : 0;
    b.put16((w & 0xf800) | remap[idx]);
  }
  for (let t = 0, k = 0; t < L.teams; t++) {
    if (!ownPx[t]) continue;
    for (let i = 0; i < 22; i++) {
      const w = c16(c, map + 4 + 2 * (L.t[t].art * 22 + i));
      b.put16((w & 0x8000) | (cell_line(ownPx[t], i) << 13) | (used + 22 * k + i));
    }
    k++;
  }
  dma_align(b, 22 * 32 * L.teams);
  for (let t = 0; t < L.teams; t++) {
    const px = Array.from({ length: 16 }, () => new Array(88).fill(0));
    if (ownPx[t]) half(ownPx[t], 1, px);
    else banner.banner_pixels(BANNER_BITMAPS, L.t[t].art, null, px);
    banner.banner_tiles(px, tiles);
    rs.banner_tiles[t] = b.at();
    b.put(tiles, tiles.length);
  }
  banner.banner_set(BANNER_BITMAPS, countRef, mapRef);
  const map2 = mapRef[0];
  rs.table[RS_BannerSlotMap] = b.at();
  b.put16(11); b.put16(2);
  for (let i = 0; i < 22; i++) b.put16((c16(c, map2 + 4 + 2 * i) & 0xe000) | i);
  const pal = (SYM.SYM_TeamBitmaps + c32(c, SYM.SYM_TeamBitmaps)) >>> 0;
  const first = rs.banner_tiles[0];
  dma_align(b, 8 + 2 + 22 * 32 + 128 + 4 + 44);
  rs.asset[ART_TeamBitmaps] = b.at();
  b.put32(8 + 2 + 22 * 32);
  b.put32(8 + 2 + 22 * 32 + 128);
  b.put16(22);
  if (!b.bad) {
    b.need(22 * 32);
    b.b.copy(b.b, b.n, first, first + 22 * 32);
    b.n += 22 * 32;
  }
  b.put(c.subarray(pal, pal + 128), 128);
  b.put16(11); b.put16(2);
  for (let i = 0; i < 22; i++) b.put16((c16(c, map2 + 4 + 2 * i) & 0xe000) | i);
}

function shared_colours(s, screen, team) {
  const rink = s.asset[ART_Rinktilelist];
  const pal = rs32(s, rink);
  const b = rs32(s, s.table[0]);
  for (let k = 0; k < 64; k++) screen[k] = rs16(s, rink + pal + 2 * k);
  for (let k = 0; k < 16; k++) team[k] = rs16(s, b + rs16(s, b + 2) + 2 * k);
}

function shared_build(b, L, rs) {
  const cs = F.cart_src();
  const screen = new Array(64).fill(0);
  const team = new Array(16).fill(0);
  shared_colours(cs, screen, team);
  for (let i = 0; i < art.art_shared(); i++) {
    const k = art.art_shared_asset(i);
    const tilesRef = { at: 0 };
    const tk = art.art_shared_tiles(i, tilesRef);
    const rel = `art/game/${art.art_shared_name(i)}.bin`;
    const got = F.src_read(rel, 0x80000);
    if (got.n < 0) return -1;
    let blob = got.n ? got.b : null;
    const bs = Object.assign({}, cs);
    bs.table = cs.table.slice();
    bs.asset = cs.asset.slice();
    let a = cs.asset[k];
    if (got.n) {
      bs.b = blob;
      bs.size = got.n;
      a = 0;
      if (!art.art_shared_size(bs, i, 0)) return S.fail('art/game/%s.bin is not the game\'s %s', art.art_shared_name(i), art.art_shared_name(i));
    }
    if (k === ART_Rinktilelist) {
      for (let c = 0; c < 64; c++) screen[c] = rs16(bs, a + rs32(bs, a) + 2 * c);
    }
    let bytes = got.n ? blob : null;
    let size = got.n || 0;
    const g = F.art_png('game', art.art_shared_name(i), 0, 0);
    if (g.r < 0) return -1;
    if (g.r) {
      for (let c = 0; c < 16; c++) team[c] = L.t[0].pal[S.PAL_HOME][c];
      const base = { pal: new Uint16Array(64) };
      const v = { pal: new Uint16Array(64) };
      if (art.art_shared_view(bs, i, a, screen, team, base) < 0) {
        mdrt_png_free(g.p);
        return S.fail('%s cannot be drawn', art.art_shared_name(i));
      }
      const filePath = `${F.src.path}/art/game/${art.art_shared_name(i)}.png`;
      let r = art.art_shared_read(filePath, g.p, i, base, v);
      mdrt_png_free(g.p);
      if (r === 0 && !art.art_view_same(base, v)) {
        const made = { buf: null };
        size = art.art_shared_make(bs, i, a, v, made);
        if (!size) r = -1;
        bytes = made.buf;
      }
      art.art_view_free(base);
      art.art_view_free(v);
      if (r < 0) return S.fail('%s', art.art_error());
    }
    if (bytes) {
      if (k === ART_Sprites) {
        room(b, size + 0x20000);
        while ((b.at() & 0x1ffff) !== (SYM.SYM_Sprites & 0x1ffff) && !b.bad) b.put8(0);
      } else dma_align(b, size);
      rs.asset[k] = b.at();
      b.put(bytes, size);
      b.even();
      if (tk >= 0) rs.asset[tk] = (rs.asset[k] + tilesRef.at) >>> 0;
    }
  }
  return 0;
}

function photo_bg(x, y, n, c) {
  const xx = (x + 0.5) / n * 48;
  const yy = (y + 0.5) / n * 48;
  const Y = 0.17 + 0.09 * Math.exp(-((((xx - 24) / 22) ** 2) + (((yy - 18) / 20) ** 2)));
  const R = Y + 1.403 * 0.022;
  const B = Y + 1.773 * -0.016;
  return c === 0 ? R : c === 2 ? B : (Y - 0.299 * R - 0.114 * B) / 0.587;
}
function photo_down(px, n, out) {
  const step = n / ART_LOGO;
  for (let oy = 0; oy < ART_LOGO; oy++) {
    for (let ox = 0; ox < ART_LOGO; ox++) {
      const ax = ox * step; const bx = ax + step; const ay = oy * step; const by = ay + step;
      const acc = [0, 0, 0]; let wsum = 0;
      for (let y = Math.floor(ay); y < Math.ceil(by); y++) {
        const wy = Math.min(by, y + 1) - Math.max(ay, y);
        if (wy <= 0) continue;
        for (let x = Math.floor(ax); x < Math.ceil(bx); x++) {
          const wx = Math.min(bx, x + 1) - Math.max(ax, x);
          if (wx <= 0) continue;
          const col = px[y * n + x] >>> 0;
          const a = (col >>> 24) / 255;
          const w = wx * wy;
          for (let ch = 0; ch < 3; ch++) acc[ch] += w * (((col >> (16 - 8 * ch)) & 0xff) / 255 * a + photo_bg(x, y, n, ch) * (1 - a));
          wsum += w;
        }
      }
      for (let ch = 0; ch < 3; ch++) {
        let v = Math.round(acc[ch] / wsum * 255);
        if (v < 0) v = 0; else if (v > 255) v = 255;
        out[3 * (oy * ART_LOGO + ox) + ch] = v;
      }
    }
  }
}

function colour_photos(L, photoAt, T) {
  const sub = ['photos/colour', 'photos/full', 'photos/cart'];
  for (let kind = 0; kind < 3; kind++) {
    for (let k = 0; k < L.photos; k++) {
      const full = kind === 1;
      if (S.flags.photosStarters && !photoAt[k]) continue;
      let ready = 0; let g = { r: 0, p: null };
      if (full) { g = F.art_png('photos/full48', L.photo[k].name, ART_LOGO, ART_LOGO); ready = g.r > 0 ? 1 : 0; }
      if (!ready && g.r >= 0) g = F.art_png(sub[kind], L.photo[k].name, full ? 0 : ART_LOGO, full ? 0 : ART_LOGO);
      if (g.r > 0 && full && !ready && (g.p.width !== g.p.height || g.p.width < ART_LOGO)) {
        console.error(`${L.dir}: art/photos/full/${L.photo[k].name}.png: a full-colour photo is square, from ${ART_LOGO} x ${ART_LOGO} (this one is ${g.p.width} x ${g.p.height})`);
        mdrt_png_free(g.p);
        continue;
      }
      if (g.r < 0) console.error(`${L.dir}: ${S.err} (not in colour)`);
      if (g.r <= 0) continue;
      if (kind === 1) { if (!T.fullp_pic) { T.fullp_pic = []; T.fullp_rgb = []; } }
      else if (kind === 2) { if (!T.cartp_pic) { T.cartp_pic = []; T.cartp_rgb = []; } }
      else if (!T.colour_pic) { T.colour_pic = []; T.colour_rgb = []; }
      const rgb = Buffer.alloc(ART_LOGO * ART_LOGO * 3);
      if (full && !ready) photo_down(g.p.rgba, g.p.width, rgb);
      else for (let i = 0; i < ART_LOGO * ART_LOGO; i++) {
        const c = g.p.rgba[i] >>> 0;
        rgb[3 * i] = (c >> 16) & 0xff; rgb[3 * i + 1] = (c >> 8) & 0xff; rgb[3 * i + 2] = c & 0xff;
      }
      if (kind === 1) { T.fullp_pic.push(photoAt[k]); T.fullp_rgb.push(rgb); T.fullps++; }
      else if (kind === 2) { T.cartp_pic.push(photoAt[k]); T.cartp_rgb.push(rgb); T.cartps++; }
      else { T.colour_pic.push(photoAt[k]); T.colour_rgb.push(rgb); T.colours++; }
      mdrt_png_free(g.p);
    }
  }
}

function alt_logos(L, T) {
  for (let t = 0; t < L.teams; t++) {
    for (let k = 0; k <= S.ALTS; k++) {
      const name = k < S.ALTS ? `${L.t[t].abbr}_alt${k + 1}` : L.t[t].abbr;
      let g = F.art_png('logos/dark', name, ART_LOGO, ART_LOGO);
      if (!g.r && k < S.ALTS) g = F.art_png('logos', name, ART_LOGO, ART_LOGO);
      if (g.r < 0) console.error(`${L.dir}: ${S.err} (its logo shown)`);
      if (g.r <= 0) continue;
      if (!T.alt_logo) T.alt_logo = Array.from({ length: ROSTERS_MAX }, () => Array.from({ length: S.ALTS + 1 }, () => new Uint32Array(ART_LOGO * ART_LOGO)));
      T.alt_logo[t][k].set(g.p.rgba.subarray(0, ART_LOGO * ART_LOGO));
      T.alt_logo_has[t][k] = 1;
      mdrt_png_free(g.p);
    }
  }
}

function full_colour(L, T) {
  const cs = F.cart_src();
  for (let t = 0; t < L.teams; t++) {
    const M = L.t[t];
    if (!M.has_logo_rgba && !M.has_ice_rgba) continue;
    if (!T.full) T.full = Array.from({ length: ROSTERS_MAX }, () => ({
      logo_px: Buffer.alloc(ART_LOGO * ART_LOGO), logo: new Uint32Array(ART_LOGO * ART_LOGO), has_logo: 0,
      ice_px: Buffer.alloc(ROSTERS_FULL_ICE), ice: new Uint32Array(ROSTERS_FULL_ICE),
      ice_w: 0, ice_h: 0, ice_rw: 0, ice_rh: 0, has_ice: 0,
      text: new Uint32Array(ROSTERS_FULL_ICE), has_text: 0,
      line: new Uint32Array(ROSTERS_LINE_W * ROSTERS_LINE_H), line_w: 0,
    }));
    const Fc = T.full[t];
    const pal = new Array(16).fill(0);
    if (M.has_logo_rgba) {
      if (M.has_logo) Fc.logo_px.set(M.logo);
      else if (art.art_logo(cs, M.art, Fc.logo_px, pal) < 0) continue;
      Fc.logo.set(M.logo_rgba);
      Fc.has_logo = 1;
    }
    if (M.has_ice_rgba) {
      const wRef = { w: 0 }; const hRef = { h: 0 };
      const px = Buffer.alloc(S.ICE_MAX);
      if (art.art_ice(cs, M.art, px, wRef, hRef, pal) < 0 || wRef.w * hRef.h > ROSTERS_FULL_ICE) continue;
      Fc.ice_px.set(M.has_ice ? M.ice.subarray(0, wRef.w * hRef.h) : px.subarray(0, wRef.w * hRef.h));
      Fc.ice.set(M.ice_rgba.subarray(0, M.ice_rgba_w * M.ice_rgba_h));
      Fc.ice_w = wRef.w; Fc.ice_h = hRef.h; Fc.ice_rw = M.ice_rgba_w; Fc.ice_rh = M.ice_rgba_h; Fc.has_ice = 1;
      if (M.has_ice_text) { Fc.has_text = 1; Fc.text.set(M.ice_text.subarray(0, M.ice_rgba_w * M.ice_rgba_h)); }
      if (M.ice_line_w) { Fc.line_w = M.ice_line_w; Fc.line.set(M.ice_line.subarray(0, Fc.line_w * ROSTERS_LINE_H)); }
    }
  }
}

function bytesEq(a, b, n) {
  for (let i = 0; i < n; i++) if ((a[i] & 0xff) !== (b[i] & 0xff)) return 0;
  return 1;
}

function palEq(a, b) {
  for (let i = 0; i < 16; i++) if ((a[i] & 0xffff) !== (b[i] & 0xffff)) return 0;
  return 1;
}
function osClose(a, b) {
  for (let i = 0; i < S.PCJ_N; i++) for (let k = 0; k < 3; k++) if (Math.abs(a[i][k] - b[i][k]) > 6) return 0;
  return 1;
}
function osFile(dir, name) {
  try {
    const b = fs.readFileSync(path.join(dir, name));
    if (b.length >= (4 << 20)) return null;
    return b.toString('latin1');
  } catch { return null; }
}
function osSide(w) {
  if (S.same_word(w, 'home')) return 0;
  if (S.same_word(w, 'away')) return 1;
  for (let k = 0; k < S.ALTS; k++) if (S.same_word(w, `alt${k + 1}`)) return 2 + k;
  return -1;
}
function blankJersey() {
  return {
    pal: new Array(16).fill(0),
    pcj: Array.from({ length: S.PCJ_N }, () => [0, 0, 0]),
    rec: 0, has: 0, name: '',
  };
}
function osRead(dir, L, J) {
  let t = osFile(dir, 'colours.csv');
  if (t) {
    const opened = F.csv_open(t, 'colours.csv', ['team', 'palette', 'colours', 'name'], 3);
    if (opened.r === 0) {
      let r;
      while ((r = F.csv_row(opened.c)) > 0) {
        const tm = (() => { for (let i = 0; i < L.teams; i++) if (S.same_word(L.t[i].abbr, F.get(opened.c, 0))) return i; return -1; })();
        const j = osSide(F.get(opened.c, 1));
        if (tm < 0 || j < 0) continue;
        let s = F.get(opened.c, 2);
        let k = 0;
        for (; k < 16; k++) {
          const u = S.strtoul16(s);
          if (!u.ok) break;
          J[tm][j].pal[k] = u.v & 0xffff;
          s = u.rest;
        }
        if (k < 16) continue;
        J[tm][j].has |= 1;
        J[tm][j].name = F.get(opened.c, 3);
      }
    }
  }
  t = osFile(dir, 'pcjerseys.csv');
  if (t) {
    const opened = F.csv_open(t, 'pcjerseys.csv', ['team', 'jersey', 'record', 'colours'], 4);
    if (opened.r === 0) {
      let r;
      while ((r = F.csv_row(opened.c)) > 0) {
        const tm = (() => { for (let i = 0; i < L.teams; i++) if (S.same_word(L.t[i].abbr, F.get(opened.c, 0))) return i; return -1; })();
        const j = osSide(F.get(opened.c, 1));
        if (tm < 0 || j < 0) continue;
        let s = F.get(opened.c, 3);
        let k = 0;
        for (; k < S.PCJ_N; k++) {
          const u = S.strtoul16(s);
          if (u.digits !== 6) break;
          J[tm][j].pcj[k][0] = (u.v >> 16) & 0xff;
          J[tm][j].pcj[k][1] = (u.v >> 8) & 0xff;
          J[tm][j].pcj[k][2] = u.v & 0xff;
          s = u.rest;
        }
        if (k < S.PCJ_N) continue;
        J[tm][j].rec = S.same_word(F.get(opened.c, 2), 'away') ? 2 : 1;
        J[tm][j].has |= 2;
      }
    }
  }
}
function osSeason(dir, folder) {
  let out = folder.slice(0, 15);
  const t = osFile(dir, 'rosters.ini');
  if (!t) return out;
  for (let i = 0; i < t.length - 6; i++) {
    const p0 = t[i];
    if (!(p0 >= '1' && p0 <= '2' && t[i + 1] >= '0' && t[i + 1] <= '9' && t[i + 2] >= '0' && t[i + 2] <= '9' && t[i + 3] >= '0' && t[i + 3] <= '9' && t[i + 4] === '-' && t[i + 5] >= '0' && t[i + 5] <= '9' && t[i + 6] >= '0' && t[i + 6] <= '9')) continue;
    let line = i;
    while (line > 0 && t[line - 1] !== '\n') line--;
    if (t.slice(line, line + 4) !== 'name') continue;
    out = t.slice(i, i + 7);
    break;
  }
  return out;
}
function setOrder(root, name) {
  let o = 1 << 20;
  const t = osFile(path.join(root, name), 'rosters.ini');
  if (!t) return o;
  for (const raw of t.split('\n')) {
    let p = raw.replace(/^[ \t]+/, '');
    if (!p.startsWith('order')) continue;
    p = p.slice(5).replace(/^[ \t]+/, '');
    if (p[0] !== '=') continue;
    let i = 1;
    while (p[i] === ' ' || p[i] === '\t') i++;
    let n = 0; let any = 0; let sign = 1;
    if (p[i] === '-') { sign = -1; i++; }
    while (p[i] >= '0' && p[i] <= '9') { n = n * 10 + (p.charCodeAt(i) - 48); any = 1; i++; }
    o = any ? sign * n : 0;
    break;
  }
  return o;
}
function other_seasons(L, T) {
  const root = rosters_root();
  let names = [];
  try { names = fs.readdirSync(root); } catch { return; }
  const me = path.basename(L.dir);
  const found = [];
  for (const e of names) {
    if (found.length >= 64) break;
    if (!e || e[0] === '.' || e.length >= 64 || e === me) continue;
    try { fs.statSync(path.join(root, e, 'pcjerseys.csv')); } catch { continue; }
    found.push(e.slice(0, 63));
  }
  if (!found.length) return;
  found.sort((a, b) => {
    const oa = setOrder(root, a); const ob = setOrder(root, b);
    if (oa !== ob) return oa < ob ? -1 : 1;
    return a < b ? -1 : a > b ? 1 : 0;
  });
  for (let i = found.length - 1; i >= 0; i--) {
    const dir = path.join(root, found[i]);
    const J = Array.from({ length: ROSTERS_MAX }, () => Array.from({ length: 2 + S.ALTS }, blankJersey));
    osRead(dir, L, J);
    const season = osSeason(dir, found[i]);
    for (let t = 0; t < L.teams; t++) {
      for (let j = 0; j < 2 + S.ALTS && T.alts[t] < S.ALTS; j++) {
        const o = J[t][j];
        if (o.has !== 3) continue;
        let dup = 0;
        for (let k = 0; k < 2 + T.alts[t] && !dup; k++) {
          if (k < 2 ? L.t[t].pcj_rec[k] : T.pcj_rec[t][k])
            dup = osClose(o.pcj, T.pcj[t][k]) || (k < 2 && !L.t[t].pcj_rec[k] && palEq(o.pal, L.t[t].pal[k]));
          else dup = palEq(o.pal, k < 2 ? L.t[t].pal[k] : T.alt[t][k - 2]) ? 1 : 0;
        }
        if (dup) continue;
        const a = T.alts[t]++;
        T.alt[t][a] = o.pal.slice();
        const own = o.name ? o.name : j === 0 ? 'Home' : j === 1 ? 'Away' : 'Alternate';
        const prec = S.ALT_NAME - 2 - season.length;
        T.alt_name[t][a] = `${own.slice(0, Math.max(0, prec))} ${season.slice(0, 15)}`;
        T.pcj[t][2 + a] = o.pcj.map((rgb) => rgb.slice());
        T.pcj_rec[t][2 + a] = o.rec;
        const logoName = j >= 2 ? `${L.t[t].abbr}_alt${j - 1}` : L.t[t].abbr;
        for (let pass = 0; pass < 2; pass++) {
          const logoPath = path.join(dir, 'art', pass ? 'logos' : 'logos/dark', `${logoName}.png`);
          let b;
          try { b = fs.readFileSync(logoPath); } catch { continue; }
          const p = {};
          if (art.art_load_bytes(logoPath, b, b.length, p, ART_LOGO, ART_LOGO) === 0) {
            if (!T.alt_logo) T.alt_logo = Array.from({ length: ROSTERS_MAX }, () => Array.from({ length: S.ALTS + 1 }, () => new Uint32Array(ART_LOGO * ART_LOGO)));
            T.alt_logo[t][a].set(p.rgba.subarray(0, ART_LOGO * ART_LOGO));
            T.alt_logo_has[t][a] = 1;
            mdrt_png_free(p);
          }
          break;
        }
      }
    }
  }
}

let baseRosters = '';
function rosters_set_base(base) { baseRosters = base ? `${base}rosters` : ''; }
function rosters_root() {
  try { if (fs.statSync('rosters').isDirectory()) return 'rosters'; } catch { /* none */ }
  if (baseRosters) { try { if (fs.statSync(baseRosters).isDirectory()) return baseRosters; } catch { /* none */ } }
  return 'rosters';
}

function build(L, c) {
  const b = new S.Buf();
  const made = Array.from({ length: ROSTERS_MAX }, () => Buffer.alloc(ART_BANNER_H * ART_BANNER_W));
  const ownPx = new Array(ROSTERS_MAX).fill(null);
  let own = 0;
  if (banner.banner_prepare(c) < 0) return { err: S.fail('the cartridge\'s team banners cannot be read') };
  const cs = F.cart_src();
  for (let t = 0; t < L.teams; t++) {
    const T = L.t[t];
    const A = F.newTeam();
    F.cart_team(c, T.art, A);
    let picture = 0;
    if (T.has_banners) {
      const pal = new Array(ART_BANNER_COLOURS).fill(0);
      if (art.art_banners(cs, T.art, made[t], pal) < 0) return { err: S.fail('the cartridge\'s team banners cannot be read') };
      picture = bytesEq(made[t], T.banners, made[t].length) ? 0 : 1;
    }
    if (!T.banner && !picture && !S.same_word(T.city, A.city) && T.city.length <= S.LEN_BANNER) {
      T.banner = T.city.replace(/[a-z]/g, (ch) => ch.toUpperCase());
      const why = { write(s) { this.msg = s; }, length: 200, msg: '' };
      if (banner.banner_check(T.banner, why) < 0) T.banner = '';
    }
    if (!T.banner && picture) { ownPx[t] = T.banners; own++; }
    else if (T.banner) {
      const why = { write(s) { this.msg = s; }, length: 200, msg: '' };
      if (banner.banner_check(T.banner, why) < 0) { S.errFile = 'teams.csv'; S.errLine = 0; return { err: S.fail('%s: %s', T.abbr, why.msg) }; }
      const pal = new Array(ART_BANNER_COLOURS).fill(0);
      if (art.art_banners(cs, T.art, made[t], pal) < 0) return { err: S.fail('the cartridge\'s team banners cannot be read') };
      for (let set = 0; set < 2; set++) {
        const px = Array.from({ length: 16 }, () => new Array(88).fill(0));
        banner.banner_pixels(set ? BANNER_BITMAPS : BANNER_BLOCKS, T.art, T.banner, px);
        for (let y = 0; y < 16; y++) for (let x = 0; x < 88; x++) {
          const at = (16 * set + y) * ART_BANNER_W + x;
          made[t][at] = set ? ART_BANNER_SETUP + px[y][x] : Math.floor(made[t][at] / 16) * 16 + px[y][x];
        }
      }
      ownPx[t] = made[t];
      own++;
    }
    const mine = ['rating', 'offense', 'defense', 'pp', 'pk', 'home', 'away'];
    for (const k of mine) if (T[k] < 0) T[k] = A[k];
    if (T.songs[0] < 0) T.songs = A.songs.slice();
    for (let p = 0; p < S.PALS; p++) if (!T.has_pal[p]) T.pal[p] = A.pal[p].slice();
  }
  b.put(c, ROM_SIZE);
  const rs = blankRosters();
  const tables = blankTables();
  const logoAt = new Array(ROSTERS_MAX).fill(0);
  const iceAt = new Array(ROSTERS_MAX).fill(0);
  const photoAt = new Array(L.photos + 1).fill(0);
  for (let t = 0; t < L.teams; t++) {
    const T = L.t[t];
    const px = Buffer.alloc(S.ICE_MAX);
    const asset = Buffer.alloc(ART_LOGO_BYTES);
    const pal = new Array(16).fill(0);
    const wRef = { w: 0 }; const hRef = { h: 0 };
    logoAt[t] = c32(c, SYM.SYM_TeamLogoBitmaps + 4 * T.art);
    iceAt[t] = c32(c, SYM.SYM_TeamGfxList + 4 * T.art);
    if (T.has_logo && (art.art_logo(cs, T.art, px, pal) < 0 || !bytesEq(px, T.logo, ART_LOGO * ART_LOGO) || pal.some((v, i) => v !== T.logo_pal[i]))) {
      const n = art.art_logo_make(T.logo, asset);
      dma_align(b, n);
      logoAt[t] = b.at();
      b.put(asset, n);
      b.even();
    }
    if (T.has_ice) {
      const full = T.ice_full;
      const iceFull = Buffer.alloc(ART_ICE_BYTES_FULL);
      const iceLen = { len: 0 };
      let iceBytes = asset;
      let iceRom = ART_ICE_BYTES;
      if (full) {
        if (art.art_ice(cs, T.art, px, wRef, hRef, pal) < 0
          || art.art_ice_make_full(cs, T.ice, T.ice_w, T.ice_h, T.ice_crowd, iceFull, iceFull.length, iceLen) < 0) {
          return { err: S.fail('%s: %s', T.abbr, art.art_error()) };
        }
        iceBytes = iceFull;
        iceRom = iceLen.len;
      } else if (art.art_ice(cs, T.art, px, wRef, hRef, pal) < 0 || art.art_ice_make(cs, T.ice, wRef.w, hRef.h, asset) < 0) {
        return { err: S.fail('%s: %s', T.abbr, art.art_error()) };
      } else if (T.ice_crowd) asset[0] = ART_ICE_CROWD;
      if (!bytesEq(iceBytes, c.subarray(iceAt[t], iceAt[t] + iceRom), iceRom)) {
        dma_align(b, iceRom);
        iceAt[t] = b.at();
        b.put(iceBytes.subarray(0, iceRom), iceRom);
      }
    }
  }
  if (shared_build(b, L, rs) < 0) return { err: -1 };
  if (S.flags.photosCart) { S.flags.cphotos = null; S.flags.cphotosN = 0; }
  let shown = null;
  if (S.flags.photosStarters) {
    shown = new Uint8Array(L.photos + 1);
    for (let t = 0; t < L.teams; t++) for (let i = 0; i < L.t[t].pics; i++) {
      if (L.t[t].pic[i].photo >= 0 && pic_kept(L.t[t], i)) shown[L.t[t].pic[i].photo] = 1;
    }
  }
  for (let k = 0; k < L.photos; k++) {
    if (shown && !shown[k]) continue;
    const px = Buffer.alloc(ART_LOGO * ART_LOGO);
    const asset = Buffer.alloc(Math.max(ART_PHOTO_BYTES, ART_CPHOTO_BYTES));
    const pic = S.picture_named(L.photo[k].name);
    if (S.flags.photosCart) {
      const g = F.art_png('photos/cart', L.photo[k].name, ART_LOGO, ART_LOGO);
      let len = 0;
      const rec = Buffer.alloc(ART_CPHOTO_BYTES);
      if (g.r > 0) { cart_photo_record(g.p.rgba, rec); mdrt_png_free(g.p); len = rec.length; }
      else if (pic && art.art_photo(cs, pic, px) === 0 && bytesEq(px, L.photo[k].px, px.length)) { photoAt[k] = pic; continue; }
      else if (art.art_photo_make(L.photo[k].px, rec) === 0) len = ART_PHOTO_BYTES;
      if (!len) return { err: S.fail('art/photos/%s.png: a photo has 8 shades, colours 5 to 12 of its palette', L.photo[k].name) };
      const prev = S.flags.cphotosN;
      const q = Buffer.alloc(prev + len);
      if (S.flags.cphotos) S.flags.cphotos.copy(q, 0, 0, prev);
      rec.copy(q, prev, 0, len);
      S.flags.cphotos = q;
      photoAt[k] = (ROSTERS_PHOTO_BASE + prev) >>> 0;
      S.flags.cphotosN += len;
      continue;
    }
    if (pic && art.art_photo(cs, pic, px) === 0 && bytesEq(px, L.photo[k].px, px.length)) { photoAt[k] = pic; continue; }
    if (art.art_photo_make(L.photo[k].px, asset) < 0) {
      return { err: S.fail('art/photos/%s.png: a photo has 8 shades, colours 5 to 12 of its palette', L.photo[k].name) };
    }
    photoAt[k] = b.at();
    b.put(asset, ART_PHOTO_BYTES);
  }
  for (let t = 0; t < L.teams; t++) roster_team_of(L, t, photoAt, logoAt[t], iceAt[t], tables.team[t]);
  for (let t = 0; t < L.teams; t++) {
    tables.alt[t] = L.t[t].alt.map((row) => row.slice());
    tables.alt_name[t] = L.t[t].alt_name.slice();
    tables.pcj_rec[t] = L.t[t].pcj_rec.slice();
    tables.pcj[t] = L.t[t].pcj.map((j) => j.map((rgb) => rgb.slice()));
    tables.alts[t] = L.t[t].alts & 0xff;
    tables.f4[t] = L.t[t].f4.slice();
  }
  if (L.dir && L.dir[0] !== '@') { colour_photos(L, photoAt, tables); full_colour(L, tables); }
  if (L.dir && L.dir[0] !== '@') alt_logos(L, tables);
  if (S.flags.otherSeasons && L.dir && L.dir[0] !== '@' && !F.is_builtin(L.dir)) other_seasons(L, tables);
  for (let r = 0; r < L.rows; r++) for (let k = 0; k < 16; k++) tables.seats[r][k] = L.seats[r][k];
  rs.table[RS_Teamblocksmap] = SYM.SYM_Teamblocksmap;
  for (let t = 0; t < L.teams; t++) rs.block[t] = L.t[t].art & 0xff;
  const setup = rs.asset[ART_GameSetUpMap];
  const sb = setup >= ROM_SIZE && !b.bad ? b.b : c;
  const setupAt = setup >= ROM_SIZE ? setup : setup;
  const roomMore = (c16(sb, (setup >= ROM_SIZE ? setup : setup) + 8) & 0x7fff) > (c16(c, SYM.SYM_GameSetUpMap + 8) & 0x7fff);
  if (own || roomMore || S.flags.bannersAlways) put_banners(b, L, c, ownPx, rs);
  if (b.bad) return { err: S.fail('out of memory') };
  if (b.at() > S.IMAGE_MAX) {
    const past = b.at() - ROM_SIZE - (b.at() > S.SRAM_END ? S.SRAM_END - S.SRAM_START : 0);
    return { err: S.fail('%d KB past the cartridge: a roster set holds %d KB at most', past >> 10, (S.IMAGE_MAX - ROM_SIZE - (S.SRAM_END - S.SRAM_START)) >> 10) };
  }
  rs.teams = L.teams; rs.playoff_teams = L.playoff_teams;
  rs.hiscore_at = L.hiscore_at.map((x) => x.slice());
  rs.first_team = L.first.slice();
  rs.playoff_rows = L.rows;
  for (let t = 0; t < L.teams; t++) rs.art[t] = L.t[t].art & 0xff;
  const B = { art: null, size: b.at(), rosters: rs, tables, hash: 0n };
  if (B.size > ROM_SIZE) {
    B.art = Buffer.alloc(B.size - ROM_SIZE);
    b.b.copy(B.art, 0, ROM_SIZE, B.size);
  }
  let h = S.fnv64(S.FNV_OFF, B.art || Buffer.alloc(0), B.size - ROM_SIZE);
  const counts = Buffer.from([(rs.teams >> 8) & 0xff, rs.teams & 0xff, (rs.playoff_teams >> 8) & 0xff, rs.playoff_teams & 0xff, (rs.playoff_rows >> 8) & 0xff, rs.playoff_rows & 0xff]);
  const artb = Buffer.from(rs.art);
  const blockb = Buffer.from(rs.block);
  h = S.fnv64(S.fnv64(S.fnv64(h, counts, 6), artb, ROSTERS_MAX), blockb, ROSTERS_MAX);
  h = tables_hash(h, tables.team, L.teams, tables.seats, L.rows);
  for (let t = 0; t < L.teams; t++) {
    if (tables.f4[t][0] | tables.f4[t][1] | tables.f4[t][2]) {
      const tb = Buffer.alloc(4); tb.writeInt32LE(t);
      const f4 = Buffer.from(tables.f4[t]);
      h = S.fnv64(S.fnv64(h, tb, 4), f4, 3);
    }
  }
  const cartH = read.rosters_cartridge.hiscore_at;
  let hiscoreDiff = 0;
  for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) if (rs.hiscore_at[i][k] !== cartH[i][k]) hiscoreDiff = 1;
  if (hiscoreDiff) {
    const hb = Buffer.from([rs.hiscore_at[0][0], rs.hiscore_at[0][1], rs.hiscore_at[1][0], rs.hiscore_at[1][1]]);
    h = S.fnv64(h, hb, 4);
  }
  if (rs.first_team[0] | rs.first_team[1]) {
    const fb = Buffer.from([rs.first_team[0] & 0xff, rs.first_team[1] & 0xff]);
    h = S.fnv64(h, fb, 2);
  }
  B.hash = h ? h : 1n;
  return { B };
}

const now = { dir: '', name: '', hash: 0n, art: null };
let nextDir = '';
const extra = { full: null, fullGen: 0n, f4: null, alts: null, alt_name: null, alt: null, pcj: null, pcj_rec: null, alt_logo: null, alt_logo_has: null, colour_pic: null, colour_rgb: null, colours: 0, fullp_pic: null, fullp_rgb: null, fullps: 0, cartp_pic: null, cartp_rgb: null, cartps: 0 };

function blankFull() {
  return {
    logo_px: Buffer.alloc(ART_LOGO * ART_LOGO), logo: new Uint32Array(ART_LOGO * ART_LOGO), has_logo: 0,
    ice_px: Buffer.alloc(ROSTERS_FULL_ICE), ice: new Uint32Array(ROSTERS_FULL_ICE),
    ice_w: 0, ice_h: 0, ice_rw: 0, ice_rh: 0, has_ice: 0,
    text: new Uint32Array(ROSTERS_FULL_ICE), has_text: 0,
    line: new Uint32Array(ROSTERS_LINE_W * ROSTERS_LINE_H), line_w: 0,
  };
}
function classic_ice(season) {
  const cs = F.cart_src();
  const px = Buffer.alloc(S.ICE_MAX);
  for (let a = 0; a < S.CART_TEAMS; a++) {
    let filePath = path.join(rosters_root(), 'centre-ice', season, `${S.cart_abbr[a]}.png`);
    const p = {};
    if (art.art_load(filePath, p, 0, 0) <= 0) continue;
    const wRef = { w: 0 }; const hRef = { h: 0 };
    const pal = new Array(16).fill(0);
    if (p.width > 128 || p.height > 128 || art.art_ice(cs, a, px, wRef, hRef, pal) < 0 || wRef.w * hRef.h > ROSTERS_FULL_ICE) {
      mdrt_png_free(p);
      continue;
    }
    if (!extra.full) extra.full = Array.from({ length: ROSTERS_MAX }, blankFull);
    const Fc = extra.full[a];
    Fc.ice_px.set(px.subarray(0, wRef.w * hRef.h));
    Fc.ice.set(p.rgba.subarray(0, p.width * p.height));
    Fc.ice_w = wRef.w; Fc.ice_h = hRef.h; Fc.ice_rw = p.width; Fc.ice_rh = p.height; Fc.has_ice = 1;
    mdrt_png_free(p);
    filePath = path.join('rosters', 'centre-ice', season, 'text', `${S.cart_abbr[a]}.png`);
    Fc.has_text = 0;
    const tp = {};
    if (art.art_load(filePath, tp, Fc.ice_rw, Fc.ice_rh) > 0) {
      Fc.text.set(tp.rgba.subarray(0, tp.width * tp.height));
      Fc.has_text = 1;
      mdrt_png_free(tp);
    }
    filePath = path.join('rosters', 'centre-ice', season, 'line', `${S.cart_abbr[a]}.png`);
    Fc.line_w = 0;
    const lp = {};
    if (art.art_load(filePath, lp, 0, ROSTERS_LINE_H) > 0) {
      if (lp.width <= ROSTERS_LINE_W) { Fc.line.set(lp.rgba.subarray(0, lp.width * lp.height)); Fc.line_w = lp.width; }
      mdrt_png_free(lp);
    }
  }
}
function takeExtra(tables) {
  extra.alt = tables.alt;
  extra.alt_name = tables.alt_name;
  extra.pcj_rec = tables.pcj_rec;
  extra.pcj = tables.pcj;
  extra.f4 = tables.f4;
  extra.alts = tables.alts;
  extra.full = tables.full;
  extra.colour_pic = tables.colour_pic;
  extra.colour_rgb = tables.colour_rgb;
  extra.colours = tables.colours;
  extra.fullp_pic = tables.fullp_pic;
  extra.fullp_rgb = tables.fullp_rgb;
  extra.fullps = tables.fullps;
  extra.cartp_pic = tables.cartp_pic;
  extra.cartp_rgb = tables.cartp_rgb;
  extra.cartps = tables.cartps;
  extra.alt_logo = tables.alt_logo;
  extra.alt_logo_has = tables.alt_logo_has;
}

function installTeam(dst, src) {
  dst.data = src.data;
  for (const k of ['city', 'abbr', 'nickname', 'arena', 'option_name']) {
    dst[k].at = src[k].at;
    dst[k].s = Buffer.from(src[k].s);
  }
  for (let s = 0; s < 2; s++) for (let k = 0; k < 16; k++) {
    dst.colours[s][k] = src.colours[s][k];
    dst.matchup[s][k] = src.matchup[s][k];
  }
  for (let k = 0; k < 16; k++) dst.logo_colours[k] = src.logo_colours[k];
  for (const k of ['offense', 'defense', 'pp', 'pk', 'home', 'away', 'forwards', 'defensemen', 'goalies', 'starts', 'players', 'rating', 'records', 'pictures', 'logo', 'ice', 'pictures_at']) dst[k] = src[k];
  for (let l = 0; l < 8; l++) for (let k = 0; k < 8; k++) dst.lines[l][k] = src.lines[l][k];
  dst.player = [];
  for (let i = 0; i < src.players; i++) {
    dst.player.push({ name: { at: src.player[i].name.at, s: Buffer.from(src.player[i].name.s) }, number: src.player[i].number, rating: src.player[i].rating.slice() });
  }
  dst.songs = src.songs.slice();
  dst.picture = [];
  for (let i = 0; i < src.pictures; i++) dst.picture.push({ pic: src.picture[i].pic, slot: src.picture[i].slot });
}

function use_cartridge() {
  S.flags.cphotos = null; S.flags.cphotosN = 0;
  rom.rom_art = null;
  rom.rom_limit = ROM_SIZE;
  read.rosters_retail();
  now.art = null; now.dir = ''; now.name = ''; now.hash = 0n;
  extra.full = null; extra.f4 = null; extra.alts = null; extra.alt = null; extra.alt_name = null;
  extra.pcj = null; extra.pcj_rec = null; extra.alt_logo = null; extra.alt_logo_has = null;
  extra.colour_pic = null; extra.colour_rgb = null; extra.colours = 0;
  extra.fullp_pic = null; extra.fullp_rgb = null; extra.fullps = 0;
  extra.cartp_pic = null; extra.cartp_rgb = null; extra.cartps = 0;
  extra.fullGen += 1n;
  art.art_map_make();
  classic_ice('1992-93');
  skintone_rosters();
}

function use_built(B, dir, name) {
  const clean = S.clean_dir(dir);
  rom.rom_art = B.art;
  rom.rom_limit = B.size;
  read.installRosters(B.rosters);
  now.art = B.art;
  now.hash = B.hash;
  now.dir = clean;
  now.name = name.slice(0, 63);
  for (let t = 0; t < ROSTERS_MAX; t++) installTeam(read.roster_team[t], B.tables.team[t]);
  for (let r = 0; r < 32; r++) for (let k = 0; k < 16; k++) read.roster_seats[r][k] = (B.tables.seats[r] && B.tables.seats[r][k]) || 0;
  extra.full = null;
  extra.fullGen += 1n;
  takeExtra(B.tables);
  art.art_map_make();
  if (!extra.full && F.is_builtin(clean)) classic_ice(F.builtin_of(clean) ? '1993-94' : '1992-93');
  skintone_rosters();
}

function build_dir(dir) {
  if (F.is_builtin(dir) || dir === '@built-in') {
    if (!rom.rom_cart) return { err: S.fail('no cartridge') };
    const L = F.newFolder();
    const r = F.builtin_folder(L, dir === '@built-in' ? -1 : F.builtin_of(dir));
    S.clearErr();
    if (r < 0) return { err: r, name: L.name };
    const built = build(L, rom.rom_cart);
    built.name = L.name;
    return built;
  }
  if (!rom.rom_cart) return { err: S.fail('no cartridge') };
  const L = F.read_rosters(dir, 1);
  if (!L) { F.src_close(); return { err: -1 }; }
  S.clearErr();
  const built = build(L, rom.rom_cart);
  built.name = L.name;
  F.src_close();
  return built;
}

function ice_kind_of_rule() {
  const kind = ['ice', 'ice/turned', 'ice/realistic', 'ice/full'];
  if (!S.flags.iceRule) return;
  const v = S.flags.iceRule();
  S.flags.iceKind = kind[v >= 0 && v < 4 ? v : 0];
}

function rosters_next(dir) { nextDir = S.clean_dir(dir || ''); }
function rosters_check(dir, describe) {
  const built = build_dir(dir);
  if (built.err != null && built.B == null) return -1;
  if (!built.B) return -1;
  const B = built.B;
  if (describe) {
    const past = B.size - ROM_SIZE - (B.size > S.SRAM_END ? S.SRAM_END - S.SRAM_START : 0);
    console.log(`${dir}: ${built.name}, ${B.rosters.teams} teams (${B.rosters.playoff_teams} for the cup), ${B.rosters.playoff_rows} playoff draws, ${past >>> 0} bytes past the cartridge, checksum ${B.hash.toString(16).padStart(16, '0')}`);
  }
  return 0;
}
function rosters_power_on() {
  ice_kind_of_rule();
  if (!nextDir) { use_cartridge(); return; }
  const built = build_dir(nextDir);
  if (!built.B) {
    console.error(`${nextDir}: ${S.err}: the game is played with the cartridge's teams`);
    use_cartridge();
    return;
  }
  use_built(built.B, nextDir, built.name || '');
}
function rosters_hash() { return now.hash; }
function rosters_dir() { return now.dir; }
function rosters_name() { return now.name ? now.name : "NHL '94"; }

function rosters_fourth_line(team, f4) {
  if (team >= ROSTERS_MAX || !extra.f4 || !extra.f4[team][0] || !extra.f4[team][1] || !extra.f4[team][2]) return 0;
  f4[0] = extra.f4[team][0]; f4[1] = extra.f4[team][1]; f4[2] = extra.f4[team][2];
  return 1;
}
function rosters_jerseys(team) { return team < ROSTERS_MAX && extra.alts ? extra.alts[team] : 0; }
function rosters_jersey_name(team, k) {
  if (team >= ROSTERS_MAX || !extra.alts || k < 0 || k >= extra.alts[team] || !extra.alt_name || !extra.alt_name[team][k]) return null;
  return extra.alt_name[team][k];
}
function rosters_jersey(team, k, c) {
  if (team >= ROSTERS_MAX || !extra.alts || k < 0 || k >= extra.alts[team]) return -1;
  for (let i = 0; i < 16; i++) c[i] = extra.alt[team][k][i];
  return 0;
}
function rosters_pc_jersey(team, which, rgb) {
  if (team >= ROSTERS_MAX || !extra.pcj_rec || which < 0 || which >= 2 + S.ALTS || !extra.pcj_rec[team][which]) return -1;
  for (let i = 0; i < S.PCJ_N; i++) { rgb[i][0] = extra.pcj[team][which][i][0]; rgb[i][1] = extra.pcj[team][which][i][1]; rgb[i][2] = extra.pcj[team][which][i][2]; }
  return extra.pcj_rec[team][which] - 1;
}
function rosters_full_colour(team, gen) {
  if (gen) gen[0] = extra.fullGen;
  return extra.full && team >= 0 && team < ROSTERS_MAX ? extra.full[team] : null;
}
function rosters_alt_logo(team, k) {
  if (k < 0) k = S.ALTS;
  if (team >= ROSTERS_MAX || k > S.ALTS || !extra.alt_logo || !extra.alt_logo_has || !extra.alt_logo_has[team][k]) return null;
  return extra.alt_logo[team][k];
}
function rosters_colour_photo(pic, kind) {
  if (kind === 2 && extra.fullp_pic) for (let k = 0; k < extra.fullps; k++) if (extra.fullp_pic[k] === pic) return extra.fullp_rgb[k];
  if (kind === 3 && extra.cartp_pic) for (let k = 0; k < extra.cartps; k++) if (extra.cartp_pic[k] === pic) return extra.cartp_rgb[k];
  if (extra.colour_pic) for (let k = 0; k < extra.colours; k++) if (extra.colour_pic[k] === pic) return extra.colour_rgb[k];
  return null;
}
function city_is_nickname(team) {
  const T = read.roster_team[team];
  const a = T && T.city && T.city.s; const b = T && T.nickname && T.nickname.s;
  if (!a || !b) return 0;
  const n = (a[0] << 8) | a[1];
  if (!(n > 2 && n === ((b[0] << 8) | b[1]))) return 0;
  for (let i = 0; i < n - 2; i++) if (a[2 + i] !== b[2 + i]) return 0;
  return 1;
}
function rosters_national(team) { return team < read.rosters.teams && city_is_nickname(team); }
function rosters_season_key() {
  const b = F.builtin_of(now.dir);
  if (!now.dir) return '1992-93-cart';
  if (b === 0) return '1992-93-segacd';
  if (b > 0) return '1993-94';
  return null;
}
function rosters_cart_abbr(team) {
  if (team >= read.rosters.teams) return null;
  const a = read.rosters_art(team);
  return a < S.CART_TEAMS ? S.cart_abbr[a] : null;
}

module.exports = {
  build, build_dir, use_built, use_cartridge, rosters_check, rosters_power_on, rosters_next, rosters_hash,
  rosters_dir, rosters_name, now, extra, blankRosters, shared_colours, cart_photo_record,
  rosters_set_base, rosters_root, rosters_fourth_line, rosters_jerseys, rosters_jersey, rosters_jersey_name,
  rosters_pc_jersey, rosters_full_colour, rosters_alt_logo, rosters_colour_photo, rosters_national,
  rosters_season_key, rosters_cart_abbr,
  get nextDir() { return nextDir; },
};
