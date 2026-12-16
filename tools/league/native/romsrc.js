'use strict';

const SYM = require('./symbols');
const {
  ROM_SIZE,
  RS_TABLES,
  ART_TeamBitmaps,
  ART_Rinktilelist,
  ART_Rinktiles,
  ART_PicturePalette,
  makeRetailRosters,
} = require('./constants');
const { rosters, rosters_cartridge } = require('./rostersState');
const { rom_cart, rom_limit, rom_ptr } = require('./rom');

function rs8(s, a) {
  if (a >= s.size) return 0;
  if (s.b) return s.b[a];
  return rom_ptr(a)[0];
}

function rs16(s, a) {
  return (rs8(s, a) << 8) | rs8(s, a + 1);
}

function rs32(s, a) {
  return (rs16(s, a) << 16) | rs16(s, a + 2);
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
    asset: new Array(48).fill(0),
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
  s.hiscore_at = rosters_cartridge.hiscore_at.map((row) => row.slice());
}

function romsrc_game(s) {
  if (!s.table) Object.assign(s, emptyRomsrc());
  romsrc_cartridge(s, rom_cart);
  s.b = null;
  s.size = rom_limit;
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

module.exports = {
  rs8,
  rs16,
  rs32,
  romsrc_cartridge,
  romsrc_game,
  emptyRomsrc,
  makeRetailRosters,
};