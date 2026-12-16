'use strict';
/**
 * Roster set build and export (C-Port native/rosters.c).
 * Read path: rostersRead.js. Build / export: not yet ported (romleague needs native/rosters.c).
 */
const read = require('./rostersRead.js');

let _dir = '';
let _name = '';
let _error = 'native/rosters.js build not ported yet (native/rosters.c)';

function rosters_dir() { return _dir; }
function rosters_name() { return _name; }
function rosters_error() { return _error; }

function notReady(fn) {
  return () => {
    _error = `native/rosters.js: ${fn} not implemented`;
    return -1;
  };
}

function notReadyThrow(fn) {
  return () => {
    throw new Error(`native/rosters.js: ${fn} not implemented`);
  };
}

const rosters_banners_always = { value: 0 };
const rosters_rom_photos_cart = { value: 0 };
const rosters_rom_photos_starters = { value: 0 };
const rosters_ice_kind = { value: null };
const rosters_cphotos = { value: null };
const rosters_cphotos_n = { value: 0 };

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
  get rosters_banners_always() { return rosters_banners_always.value; },
  set rosters_banners_always(v) { rosters_banners_always.value = v; },
  get rosters_rom_photos_cart() { return rosters_rom_photos_cart.value; },
  set rosters_rom_photos_cart(v) { rosters_rom_photos_cart.value = v; },
  get rosters_rom_photos_starters() { return rosters_rom_photos_starters.value; },
  set rosters_rom_photos_starters(v) { rosters_rom_photos_starters.value = v; },
  get rosters_ice_kind() { return rosters_ice_kind.value; },
  set rosters_ice_kind(v) { rosters_ice_kind.value = v; },
  get rosters_cphotos() { return rosters_cphotos.value; },
  set rosters_cphotos(v) { rosters_cphotos.value = v; },
  get rosters_cphotos_n() { return rosters_cphotos_n.value; },
  set rosters_cphotos_n(v) { rosters_cphotos_n.value = v; },
  rosters_dir,
  rosters_name,
  rosters_error,
  rosters_check: notReady('rosters_check'),
  rosters_next: notReadyThrow('rosters_next'),
  rosters_power_on: notReadyThrow('rosters_power_on'),
  rosters_hash: () => { _error = 'native/rosters.js: rosters_hash not implemented'; return 0; },
  rosters_export_from: notReady('rosters_export_from'),
};