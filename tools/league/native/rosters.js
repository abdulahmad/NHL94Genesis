'use strict';
/**
 * Roster sets. Read: rostersRead.js. Build and export: rostersBuild.js.
 */
const read = require('./rostersRead.js');
const S = require('./rosterState.js');
const B = require('./rosterBuild.js');
const rostersBuild = require('./rostersBuild.js');

function rosters_error() { return S.err; }

function buildDir(dir, describe) {
  const ctx = {
    dir,
    describe: !!describe,
    flags: {
      bannersAlways: S.flags.bannersAlways,
      photosCart: S.flags.photosCart,
      photosStarters: S.flags.photosStarters,
      iceKind: S.flags.iceKind,
    },
  };
  return rostersBuild.buildDir(ctx);
}

function exportFrom(from, dir) {
  return rostersBuild.exportFrom(from, dir, { setError() {} });
}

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
  buildDir,
  rosters_check: buildDir,
  rosters_next: B.rosters_next,
  rosters_power_on: B.rosters_power_on,
  rosters_hash: B.rosters_hash,
  rosters_dir: B.rosters_dir,
  rosters_name: B.rosters_name,
  exportFrom,
  rosters_export: require('./rosterExport').rosters_export,
  rosters_export_from: exportFrom,
  rosters_extract: require('./rosterExport').rosters_extract,
  rosters_pack: require('./rosterExport').rosters_pack,
};
