'use strict';
/**
 * Roster set session (native/rosters.c). Read: rostersRead.js. Build/export: rostersNative.js.
 */
const read = require('./rostersRead.js');
const rom = require('./rom.js');
const { ROM_SIZE } = require('./constants.js');
const { art_map_make } = require('./art.js');
const { skintone_rosters } = require('./skintone.js');

let native;
try {
  native = require('./rostersNative.js');
} catch {
  native = null;
}

let _dir = '';
let _name = '';
let _error = '';
let _hash = 0;
let nextDir = '';

const rosters_banners_always = { value: 0 };
const rosters_rom_photos_cart = { value: 0 };
const rosters_rom_photos_starters = { value: 0 };
const rosters_ice_kind = { value: 'ice' };
const rosters_cphotos = { value: null };
const rosters_cphotos_n = { value: 0 };

function rosters_dir() { return _dir; }
function rosters_name() { return _name[0] ? _name : "NHL '94"; }
function rosters_error() { return _error; }
function rosters_hash() { return _hash; }

function useCartridge() {
  rosters_cphotos.value = null;
  rosters_cphotos_n.value = 0;
  rom.rom_art = null;
  rom.rom_limit = ROM_SIZE;
  read.rosters_retail();
  _dir = '';
  _name = '';
  _hash = 0;
  art_map_make();
  skintone_rosters();
}

function applyBuilt(ctx) {
  if (!ctx) return;
  _dir = ctx.dir || '';
  _name = ctx.name || '';
  _hash = ctx.hash || 0;
  if (ctx.art) {
    rom.rom_art = ctx.art;
    rom.rom_limit = ROM_SIZE + ctx.art.length;
  }
  if (ctx.rosters) read.installRosters(ctx.rosters);
  read.rosters_read();
  if (ctx.cphotos && ctx.cphotos.length) {
    rosters_cphotos.value = ctx.cphotos;
    rosters_cphotos_n.value = ctx.cphotos.length;
  } else {
    rosters_cphotos.value = null;
    rosters_cphotos_n.value = 0;
  }
  art_map_make();
  skintone_rosters();
}

function buildDir(dir, describe) {
  _error = '';
  if (!rom.rom_cart) { _error = 'no cartridge'; return -1; }
  if (!dir || !dir.length) { useCartridge(); return 0; }
  if (!native || typeof native.buildDir !== 'function') {
    _error = 'native/rostersNative.js is missing (port native/rosters.c)';
    return -1;
  }
  const ctx = {
    dir,
    describe: !!describe,
    flags: {
      bannersAlways: rosters_banners_always.value,
      photosCart: rosters_rom_photos_cart.value,
      photosStarters: rosters_rom_photos_starters.value,
      iceKind: rosters_ice_kind.value,
    },
    rosters: read.rosters,
    roster_team: read.roster_team,
    roster_seats: read.roster_seats,
    read,
    rom,
  };
  const r = native.buildDir(ctx);
  if (r < 0) {
    _error = ctx.error || native.error || 'build failed';
    return -1;
  }
  ctx.art = rom.rom_art;
  applyBuilt(ctx);
  return 0;
}

function rosters_next(dir) {
  nextDir = dir ? String(dir) : '';
}

function rosters_power_on() {
  if (!nextDir) { useCartridge(); return; }
  if (buildDir(nextDir, 0) < 0) {
    console.error(`${nextDir}: ${_error}: the game is played with the cartridge's teams`);
    useCartridge();
  }
}

function rosters_check(dir, describe) {
  return buildDir(dir, describe);
}

function rosters_export_from(from, dir) {
  _error = '';
  if (!native || typeof native.exportFrom !== 'function') {
    _error = 'native/rostersNative.js export not ported';
    return -1;
  }
  const hooks = { setError: (e) => { _error = e; } };
  const r = native.exportFrom(from, dir, hooks);
  if (r < 0 && !_error) _error = native.error || 'export failed';
  return r;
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
  rosters_check,
  rosters_next,
  rosters_power_on,
  rosters_hash,
  rosters_export_from,
};