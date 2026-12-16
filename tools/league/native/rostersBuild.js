'use strict';
/** Build and export a roster set in JavaScript (native/rosters.c build, build_dir, read_rosters, use_built, export). */
const S = require('./rosterState');
const B = require('./rosterBuild');
const E = require('./rosterExport');
const read = require('./rostersRead');
const rom = require('./rom');
const { ROM_SIZE } = require('./constants');

function hashNum(h) {
  const x = h ? h : 1n;
  const n = Number(x & 0xffffffffn) + Number((x >> 32n) & 0xffffffffn) * 0x100000000;
  return n || 1;
}

function buildDir(ctx) {
  const flags = ctx.flags || {};
  S.flags.bannersAlways = flags.bannersAlways ? 1 : 0;
  S.flags.photosCart = flags.photosCart ? 1 : 0;
  S.flags.photosStarters = flags.photosStarters ? 1 : 0;
  S.flags.iceKind = flags.iceKind || 'ice';
  const built = B.build_dir(ctx.dir);
  if (!built || !built.B) {
    ctx.error = S.err || 'build failed';
    return -1;
  }
  if (ctx.describe) {
    const past = built.B.size - ROM_SIZE - (built.B.size > S.SRAM_END ? S.SRAM_END - S.SRAM_START : 0);
    console.log(`${ctx.dir}: ${built.name}, ${built.B.rosters.teams} teams (${built.B.rosters.playoff_teams} for the cup), ${built.B.rosters.playoff_rows} playoff draws, ${past >>> 0} bytes past the cartridge, checksum ${built.B.hash.toString(16).padStart(16, '0')}`);
  }
  B.use_built(built.B, ctx.dir, built.name || '');
  ctx.name = built.name || '';
  ctx.hash = hashNum(built.B.hash);
  ctx.memoryTeams = true;
  ctx.rosters = read.rosters;
  ctx.art = rom.rom_art;
  ctx.cphotos = S.flags.cphotos;
  return 0;
}

function exportFrom(from, dir, hooks) {
  const r = E.rosters_export_from(from, dir);
  if (r < 0 && hooks && hooks.setError) hooks.setError(S.err || 'export failed');
  return r;
}

module.exports = {
  buildDir,
  exportFrom,
  build: B.build,
  build_dir: B.build_dir,
  use_built: B.use_built,
  read_rosters: require('./rosterFolder').read_rosters,
  rosters_export: E.rosters_export,
  rosters_export_from: E.rosters_export_from,
  get error() { return S.err; },
};
