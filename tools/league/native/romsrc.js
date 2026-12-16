'use strict';

const SYM = require('./symbols');
const {
  ROM_SIZE,
  RS_TABLES,
  ART_ASSETS,
  ART_TeamBitmaps,
  ART_Rinktilelist,
  ART_Rinktiles,
  ART_PicturePalette,
  ROSTERS_MAX,
  LEAGUE_DIR_MAGIC,
  LEAGUE_DIR_VERSION,
  RS_TeamList,
  RS_TeamPalettes,
  RS_TeamLogoBitmaps,
  RS_TeamGfxList,
  RS_TeamSongs,
  RS_TeamRatings,
  RS_TeamLogoPalettes,
  RS_FeaturedPictures,
  RS_playoffseats,
  RS_Teamblocksmap,
  RS_BannerSlotMap,
  RS_OptionTeamNames,
} = require('./constants');
const { rosters, rosters_cartridge } = require('./rostersRead.js');
const romMod = require('./rom');
const { rom_ptr } = romMod;

function rs8(s, a) {
  if (a >= s.size) return 0;
  if (s.b) return s.b[a];
  return rom_ptr(a)[0];
}

function rs16(s, a) {
  return (rs8(s, a) << 8) | rs8(s, a + 1);
}

function rs32(s, a) {
  return ((rs16(s, a) << 16) | rs16(s, a + 2)) >>> 0;
}

function emptyRomsrc() {
  return {
    b: null,
    size: 0,
    hack: 0,
    table: new Array(RS_TABLES).fill(0),
    teams: 0,
    playoff_teams: 0,
    rows: 0,
    bitmaps: 0,
    rink: 0,
    rink_tiles: 0,
    photos: 0,
    asset: new Array(ART_ASSETS).fill(0),
    hiscore_at: [[14, 3], [16, 16]],
  };
}

function romsrc_cartridge(s, cart) {
  const retail = [
    SYM.SYM_TeamList, SYM.SYM_TeamPalettes, SYM.SYM_TeamLogoBitmaps, SYM.SYM_TeamGfxList, SYM.SYM_TeamSongs,
    SYM.SYM_TeamRatings, SYM.SYM_TeamLogoPalettes, SYM.SYM_FeaturedPictures, SYM.SYM_playoffseats,
    SYM.SYM_PlayerRecordOffsets, SYM.SYM_Teamblocksmap, 0, 0,
  ];
  Object.assign(s, emptyRomsrc());
  s.b = cart;
  s.size = ROM_SIZE;
  retail.forEach((v, i) => { s.table[i] = v; });
  s.teams = SYM.SYM_NumTeams;
  s.playoff_teams = SYM.SYM_NumPlayoffTeams;
  s.rows = SYM.SYM_PlayoffRows;
  s.bitmaps = SYM.SYM_TeamBitmaps;
  s.rink = SYM.SYM_Rinktilelist;
  s.rink_tiles = SYM.SYM_Rinktiles;
  s.photos = SYM.SYM_PicturePalette;
  rosters_cartridge.asset.forEach((v, i) => { s.asset[i] = v; });
  hiscore_places(s, cart);
}

function romsrc_game(s) {
  if (!s.table) Object.assign(s, emptyRomsrc());
  romsrc_cartridge(s, romMod.rom_cart);
  s.b = null;
  s.size = romMod.rom_limit;
  rosters.table.forEach((v, i) => { s.table[i] = v; });
  rosters.asset.forEach((v, i) => { s.asset[i] = v; });
  s.teams = rosters.teams;
  s.playoff_teams = rosters.playoff_teams;
  s.rows = rosters.playoff_rows;
  s.bitmaps = rosters.asset[ART_TeamBitmaps];
  s.rink = rosters.asset[ART_Rinktilelist];
  s.rink_tiles = rosters.asset[ART_Rinktiles];
  s.photos = rosters.asset[ART_PicturePalette];
}

function hiscore_places(s, cart) {
  const atBase = SYM.SYM_HiScoreScreen;
  s.hiscore_at = rosters_cartridge.hiscore_at.map((row) => row.slice());
  let at = atBase;
  for (let k = 0; k < 2; k++) {
    while (at < atBase + 0x100 && (cart[at] || cart[at + 1] !== 6 || cart[at + 2] !== 0xbe)) at += 2;
    if (at >= atBase + 0x100) return;
    const x = rs8(s, at + 3);
    const y = rs8(s, at + 4);
    if (!rs8(s, at) && rs8(s, at + 1) === 6 && rs8(s, at + 2) === 0xbe && !rs8(s, at + 5) && x < 40 && y < 28) {
      s.hiscore_at[k][0] = x;
      s.hiscore_at[k][1] = y;
    }
    at += 6;
  }
}

function takes_address(op) {
  return (op & 0xf1ff) === 0x207c || (op & 0xf1ff) === 0x41f9;
}

function moved(s, cart, addr) {
  const seen = [];
  const votes = [];
  let n = 0;
  for (let p = 0x202; p + 4 <= ROM_SIZE; p += 2) {
    if (!takes_address((cart[p - 2] << 8) | cart[p - 1])) continue;
    const want = ((cart[p] << 24) | (cart[p + 1] << 16) | (cart[p + 2] << 8) | cart[p + 3]) >>> 0;
    if (want !== addr) continue;
    if (rs16(s, p - 2) !== ((cart[p - 2] << 8) | cart[p - 1])) continue;
    const v = rs32(s, p);
    let k = 0;
    while (k < n && seen[k] !== v) k++;
    if (k === n && n < 16) { seen[n] = v; votes[n++] = 0; }
    if (k < n) votes[k]++;
  }
  let best = -1;
  for (let k = 0; k < n; k++) if (best < 0 || votes[k] > votes[best]) best = k;
  return best < 0 ? 0 : seen[best];
}

function string_ok(s, aRef, max) {
  const n = rs16(s, aRef[0]);
  if (n < 2 || n > 2 + max + 1 || aRef[0] + n > s.size) return 0;
  for (let i = 2; i < n; i++) {
    const ch = rs8(s, aRef[0] + i);
    if (ch && (ch < 0x20 || ch > 0x7e)) return 0;
  }
  aRef[0] += n;
  return 1;
}

function romsrc_block_ok(s, t) {
  let b = rs32(s, s.table[RS_TeamList] + 4 * t);
  if (b & 1 || b < 0x200 || b + 160 > s.size) return 0;
  for (let k = 0; k < 6; k++) {
    if (rs16(s, b + 2 * k) & 0x8000 || b + rs16(s, b + 2 * k) + 8 > s.size) return 0;
  }
  let p = b + rs16(s, b);
  let n = 0;
  while (rs16(s, p) !== 2) {
    if (++n > 26) return 0;
    const aRef = [p];
    if (!string_ok(s, aRef, 30)) return 0;
    p = aRef[0] + 8;
  }
  if (n < 17 || (p + 2 !== b + rs16(s, b + 4) && p + 2 !== b + rs16(s, b + 2))) return 0;
  p = b + rs16(s, b + 4);
  for (let k = 0; k < 4; k++) {
    const aRef = [p];
    if (!string_ok(s, aRef, 30)) return 0;
    p = aRef[0];
  }
  return 1;
}

function romsrc_hack(s, rom, size, cart, whyRef) {
  Object.assign(s, emptyRomsrc());
  s.b = rom;
  s.size = size;
  s.hack = 1;
  if (size <= ROM_SIZE || size > 0x400000) {
    if (whyRef) whyRef[0] = `${size >> 10} KB: a hack on the 32-team template is bigger than the cartridge's 1 MB, at most 4 MB`;
    return -1;
  }
  const find = [
    [RS_TeamList, SYM.SYM_TeamList], [RS_TeamPalettes, SYM.SYM_TeamPalettes],
    [RS_TeamLogoBitmaps, SYM.SYM_TeamLogoBitmaps], [RS_TeamGfxList, SYM.SYM_TeamGfxList],
    [RS_TeamSongs, SYM.SYM_TeamSongs], [RS_TeamRatings, SYM.SYM_TeamRatings],
    [RS_TeamLogoPalettes, SYM.SYM_TeamLogoPalettes], [RS_FeaturedPictures, SYM.SYM_FeaturedPictures],
    [RS_playoffseats, SYM.SYM_playoffseats], [RS_Teamblocksmap, SYM.SYM_Teamblocksmap],
  ];
  for (const [table, addr] of find) {
    const a = moved(s, cart, addr);
    if (!a || a & 1 || a >= size) {
      if (whyRef) whyRef[0] = `not a hack on the 32-team template: its code does not read table ${table} where the cartridge's does`;
      return -1;
    }
    s.table[table] = a;
  }
  const artFields = [
    [SYM.SYM_TeamBitmaps, 'bitmaps'], [SYM.SYM_Rinktilelist, 'rink'],
    [SYM.SYM_Rinktiles, 'rink_tiles'], [SYM.SYM_PicturePalette, 'photos'],
  ];
  for (const [addr, field] of artFields) {
    let a = moved(s, cart, addr);
    if (!a || a & 1 || a >= size) a = addr;
    s[field] = a;
  }
  for (let k = 0; k < ART_ASSETS; k++) {
    const a = moved(s, cart, rosters_cartridge.asset[k]);
    s.asset[k] = a && !(a & 1) && a < size ? a : rosters_cartridge.asset[k];
  }
  hiscore_places(s, cart);
  while (s.teams < ROSTERS_MAX && romsrc_block_ok(s, s.teams)) s.teams++;
  if (cart[SYM.SYM_NewPO] !== 0x70 || rs16(s, SYM.SYM_NewPO + 0x1e) !== 0xb47c || cart[SYM.SYM_NewPO] !== 0x70) {
    if (whyRef) whyRef[0] = 'not a hack on the 32-team template: its playoff code is its own';
    return -1;
  }
  s.rows = rs8(s, SYM.SYM_NewPO + 1);
  s.playoff_teams = rs16(s, SYM.SYM_NewPO + 0x20) + 1;
  if (s.teams < 18) { if (whyRef) whyRef[0] = `only ${s.teams} teams read well (a roster set has 18 to 32)`; return -1; }
  if (s.rows < 1 || s.rows > 32 || (s.rows & (s.rows - 1))) {
    if (whyRef) whyRef[0] = `${s.rows} playoff draws (a power of two, at most 32)`; return -1;
  }
  if (s.playoff_teams > s.teams) s.playoff_teams = s.teams;
  if (s.table[RS_playoffseats] + 16 * s.rows > size
    || s.table[RS_TeamPalettes] + 64 * s.teams > size
    || s.table[RS_TeamLogoPalettes] + 32 * s.teams > size
    || s.table[RS_TeamRatings] + s.teams > size
    || s.table[RS_TeamSongs] + 6 * s.teams > size) {
    if (whyRef) whyRef[0] = 'its tables run past its end';
    return -1;
  }
  return 0;
}

function romsrc_league(s, d, rom, size, whyRef) {
  const ml = LEAGUE_DIR_MAGIC.length;
  let at = 0;
  const magicBuf = Buffer.from(LEAGUE_DIR_MAGIC);
  for (let p = ROM_SIZE; p + ml + 4 <= size; p += 2) {
    if (rom[p] === magicBuf[0] && rom.subarray(p, p + ml).equals(magicBuf)) { at = p; break; }
  }
  if (!at) return 0;
  Object.assign(s, emptyRomsrc());
  Object.keys(d).forEach((k) => {
    if (Array.isArray(d[k])) d[k].fill(0);
    else d[k] = 0;
  });
  if (!Array.isArray(d.first_team)) d.first_team = [0, 0];
  s.b = rom;
  s.size = size;
  s.hack = 1;
  let p = at + ml;
  d.at = at;
  d.version = rs16(s, p);
  const len = rs16(s, p + 2);
  if (d.version < 1 || d.version > LEAGUE_DIR_VERSION) {
    if (whyRef) whyRef[0] = `its league was built by a newer mod builder (league directory version ${d.version}; this reads up to ${LEAGUE_DIR_VERSION}): update the tools`;
    return -1;
  }
  if (len < 64 || at + len > size) { if (whyRef) whyRef[0] = 'its league directory is cut short'; return -1; }
  p += 4;
  s.teams = rs16(s, p);
  s.playoff_teams = rs16(s, p + 2);
  s.rows = rs16(s, p + 4);
  d.season = rs16(s, p + 6) & 1;
  d.first_team[0] = rs8(s, p + 8);
  d.first_team[1] = rs8(s, p + 9);
  for (let k = 0; k < 2; k++) {
    s.hiscore_at[k][0] = rs8(s, p + 10 + 2 * k);
    s.hiscore_at[k][1] = rs8(s, p + 11 + 2 * k);
  }
  d.first_y = rs16(s, p + 14);
  d.first_m = rs8(s, p + 16);
  d.first_d = rs8(s, p + 17);
  p += 18;
  for (let k = 0; k < RS_TABLES; k++, p += 4) s.table[k] = rs32(s, p);
  d.names = s.table[RS_OptionTeamNames];
  d.blockrow = rs32(s, p);
  d.artteam = rs32(s, p + 4);
  d.blocktiles = rs32(s, p + 8);
  d.bannertiles = rs32(s, p + 12);
  p += 16;
  d.sched = rs32(s, p);
  d.sched_end = rs32(s, p + 4);
  d.cal = rs32(s, p + 8);
  d.groups = rs32(s, p + 20);
  p += 28;
  const assets = rs16(s, p);
  p += 2;
  for (let k = 0; k < ART_ASSETS; k++) {
    s.asset[k] = k < assets ? rs32(s, p + 4 * k) : rosters_cartridge.asset[k];
  }
  p += 4 * assets;
  d.name = '';
  for (let k = 0; k + 1 < 64 && p < at + len && rs8(s, p); k++, p++) d.name += String.fromCharCode(rs8(s, p));
  s.bitmaps = s.asset[ART_TeamBitmaps];
  s.rink = s.asset[ART_Rinktilelist];
  s.rink_tiles = s.asset[ART_Rinktiles];
  s.photos = s.asset[ART_PicturePalette];
  if (s.teams < 1 || s.teams > ROSTERS_MAX || s.playoff_teams > s.teams || s.rows > 32) {
    if (whyRef) whyRef[0] = `its league directory's counts do not read (${s.teams} teams)`;
    return -1;
  }
  for (let k = 0; k < RS_TABLES; k++) {
    if (s.table[k] >= size) { if (whyRef) whyRef[0] = 'its league directory points past its end'; return -1; }
  }
  for (let t = 0; t < s.teams; t++) {
    if (!romsrc_block_ok(s, t)) {
      if (whyRef) whyRef[0] = `its league's team ${t + 1} does not read as a team`;
      return -1;
    }
  }
  return 1;
}

module.exports = {
  rs8,
  rs16,
  rs32,
  romsrc_cartridge,
  romsrc_game,
  romsrc_hack,
  romsrc_league,
  romsrc_block_ok,
  emptyRomsrc,
};