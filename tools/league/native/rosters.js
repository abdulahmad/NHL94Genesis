'use strict';
/**
 * Roster sets (native/rosters.c and src/rosters.c).
 * A folder or a built-in set becomes the tables and the art past the cartridge.
 */
const read = require('./rostersRead.js');
const S = require('./rosterState.js');
const B = require('./rosterBuild.js');
const E = require('./rosterExport.js');

function rosters_error() { return S.err; }

module.exports = {
  get rosters() { return read.rosters; },
  set rosters(v) { read.rosters = v; },
  get rosters_cartridge() { return read.rosters_cartridge; },
  get roster_team() { return read.roster_team; },
  get roster_seats() { return read.roster_seats; },
  rosters_retail: read.rosters_retail,
  rosters_read: read.rosters_read,
  rosters_bad_team: read.rosters_bad_team,
  rosters_art: read.rosters_art,
  rosters_block: read.rosters_block,
  roster_attr: read.roster_attr,
  get rosters_banners_always() { return S.flags.bannersAlways; },
  set rosters_banners_always(v) { S.flags.bannersAlways = v ? 1 : 0; },
  get rosters_rom_photos_cart() { return S.flags.photosCart; },
  set rosters_rom_photos_cart(v) { S.flags.photosCart = v ? 1 : 0; },
  get rosters_rom_photos_starters() { return S.flags.photosStarters; },
  set rosters_rom_photos_starters(v) { S.flags.photosStarters = v ? 1 : 0; },
  get rosters_ice_kind() { return S.flags.iceKind; },
  set rosters_ice_kind(v) { S.flags.iceKind = v || 'ice'; },
  get rosters_cphotos() { return S.flags.cphotos; },
  set rosters_cphotos(v) { S.flags.cphotos = v; },
  get rosters_cphotos_n() { return S.flags.cphotosN; },
  set rosters_cphotos_n(v) { S.flags.cphotosN = v; },
  rosters_ice_whole: S.rosters_ice_whole,
  rosters_set_other_seasons(on) { S.flags.otherSeasons = on ? 1 : 0; },
  rosters_error,
  rosters_check: B.rosters_check,
  rosters_next: B.rosters_next,
  rosters_power_on: B.rosters_power_on,
  rosters_hash: B.rosters_hash,
  rosters_dir: B.rosters_dir,
  rosters_name: B.rosters_name,
  rosters_export: E.rosters_export,
  rosters_export_from: E.rosters_export_from,
  rosters_extract: E.rosters_extract,
  rosters_pack: E.rosters_pack,
  rosters_set_base: B.rosters_set_base,
  rosters_root: B.rosters_root,
  rosters_fourth_line: B.rosters_fourth_line,
  rosters_jerseys: B.rosters_jerseys,
  rosters_jersey: B.rosters_jersey,
  rosters_jersey_name: B.rosters_jersey_name,
  rosters_pc_jersey: B.rosters_pc_jersey,
  rosters_full_colour: B.rosters_full_colour,
  rosters_alt_logo: B.rosters_alt_logo,
  rosters_colour_photo: B.rosters_colour_photo,
  rosters_national: B.rosters_national,
  rosters_season_key: B.rosters_season_key,
  rosters_cart_abbr: B.rosters_cart_abbr,
};
