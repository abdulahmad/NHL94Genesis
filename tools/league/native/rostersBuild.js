'use strict';
/** Build and export a roster set in JavaScript (native/rosters.c build, build_dir, read_rosters, use_built, export). */
const S = require('./rosterState');
const B = require('./rosterBuild');
const E = require('./rosterExport');
const read = require('./rostersRead');
const rom = require('./rom');

function buildDir(ctx) {
  const flags = ctx.flags || {};
  S.flags.bannersAlways = flags.bannersAlways ? 1 : 0;
  S.flags.photosCart = flags.photosCart ? 1 : 0;
  S.flags.photosStarters = flags.photosStarters ? 1 : 0;
  S.flags.iceKind = flags.iceKind || 'ice';
  const r = B.rosters_check(ctx.dir, ctx.describe ? 1 : 0);
  if (r < 0) {
    ctx.error = S.err || 'build failed';
    return -1;
  }
  ctx.name = '';
  ctx.hash = 0n;
  ctx.memoryTeams = false;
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
