'use strict';
/**
 * Build / export roster sets (native/rosters.c build_dir, rosters_export_from).
 * Uses studio-leagues romleague.wasm for the maker until the pure-JS build path is complete.
 */
const fs = require('fs');
const path = require('path');
const { run } = require('../lib/romleagueWasi.js');
const {
  ROM_SIZE, ART_ASSETS, ROSTERS_MAX, ROSTERS_PHOTO_BASE, makeRetailRosters, rosters_cartridge,
  RS_TeamList, RS_TeamPalettes, RS_TeamLogoBitmaps, RS_TeamGfxList, RS_TeamSongs, RS_TeamRatings,
  RS_TeamLogoPalettes, RS_FeaturedPictures, RS_playoffseats, RS_PlayerRecordOffsets,
  RS_Teamblocksmap, RS_BannerSlotMap, RS_OptionTeamNames,
} = require('./constants.js');

const WASM_PATH = path.join(__dirname, '../../../studio-leagues/lib/romleague.wasm');
const assetNames = [
  'GameSetUpMap', 'GameSetUpMap2', 'TitleScreenImg', 'NHLShieldImg', 'PAlogoImg', 'TitleImg', 'ScoutMap', 'FramerMap',
  'FaceOffMap', 'Rinktilelist', 'Rinktiles', 'RefsMap', 'RefMap2', 'Sprites', 'Spritetiles', 'CrowdFrameList',
  'FaceOffSprites', 'ZamFrameList', 'BigFontMap', 'SmallFontMap', 'EnergyBarMap', 'EASNmap', 'Arrowsmap', 'RonBarrMap',
  'ScoresMap', 'EASportsMap', 'RevRinkTilelist', 'RevRinkTiles', 'ReplayMap', 'HorRinkMap', 'HorRinkTiles',
  'PrintFont2Map', 'SetupMenuMap', 'SetupFramerMap', 'LogoBoxMap', 'PicturePalette', 'NoPicSkater1', 'NoPicSkater2',
  'NoPicGoalie1', 'NoPicGoalie2', 'PlayerCardsScreenPic', 'CornerLogoMap', 'ArenaGfxBank', 'PlayoffSprite',
  'HiScoreImg', 'HotIconMap', 'ColdIconMap', 'TeamBitmaps',
];

let _error = '';
function setErr(msg) { _error = msg || ''; }

let wasmBytes;
function wasm() {
  if (!wasmBytes) {
    if (!fs.existsSync(WASM_PATH)) throw new Error(`missing ${WASM_PATH} (studio-leagues romleague.wasm)`);
    wasmBytes = fs.readFileSync(WASM_PATH);
  }
  return wasmBytes;
}

const BUILTIN = {
  '@sega-cd': 'sega-cd',
  '@1993-94-opening': '1993-94-opening',
  '@1993-94-deadline': '1993-94-deadline',
  '@built-in': 'cartridge',
};

function exportWhat(from) {
  if (!from || !from.length || from === 'cartridge' || from === 'nhl94') return 'cartridge';
  if (BUILTIN[from]) return BUILTIN[from];
  if (from === 'sega-cd' || from === '1993-94-opening' || from === '1993-94-deadline') return from;
  return 'other';
}

function mountFolder(dir, vfsPrefix, extra) {
  const files = { ...extra };
  function walk(rel, abs) {
    for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      const a = path.join(abs, e.name);
      if (e.isDirectory()) walk(r, a);
      else files[`${vfsPrefix}/${r}`.replace(/\\/g, '/')] = fs.readFileSync(a);
    }
  }
  walk('', dir);
  return files;
}

function buildArgv(ctx) {
  const argv = ['romleague'];
  const f = ctx.flags || {};
  if (f.photosCart) { argv.push('--photos', 'cart'); }
  if (f.photosStarters) argv.push('--starters');
  if (f.iceKind && f.iceKind !== 'ice') {
    const k = String(f.iceKind).replace(/^ice\//, '');
    argv.push('--ice', k);
  }
  argv.push('/w/rom.bin', '/w/set', '/w/out');
  return argv;
}

function fnv64(h, buf) {
  for (let i = 0; i < buf.length; i++) h = BigInt.asUintN(64, (h ^ BigInt(buf[i])) * 0x100000001b3n);
  return h;
}

function tablesHash(h, teams, n, seats, rows) {
  for (let t = 0; t < n; t++) {
    const G = teams[t];
    const texts = [G.city, G.abbr, G.nickname, G.arena, G.option_name];
    for (const tx of texts) h = fnv64(h, tx.s);
    const b = Buffer.alloc(168);
    for (let k = 0; k < 80; k++) {
      const c = k < 32 ? G.colours[Math.floor(k / 16)][k % 16]
        : k < 64 ? G.matchup[Math.floor((k - 32) / 16)][(k - 32) % 16] : G.logo_colours[k - 64];
      b[2 * k] = (c >> 8) & 0xff;
      b[2 * k + 1] = c & 0xff;
    }
    for (let k = 0; k < 4; k++) {
      b[160 + k] = (G.logo >> (24 - 8 * k)) & 0xff;
      b[164 + k] = (G.ice >> (24 - 8 * k)) & 0xff;
    }
    h = fnv64(h, b);
    const v = Buffer.from([
      G.offense, G.defense, G.pp, G.pk, G.home, G.away, G.forwards, G.defensemen, G.goalies,
      (G.starts >> 8) & 0xff, G.starts & 0xff, G.players, G.rating, (G.records >> 8) & 0xff, G.records & 0xff, G.pictures,
    ]);
    h = fnv64(fnv64(fnv64(h, v), Buffer.from(G.lines.flat())), Buffer.from(G.songs));
    for (let i = 0; i < G.players; i++) {
      const P = G.player[i];
      h = fnv64(fnv64(fnv64(h, P.name.s), Buffer.from([P.number])), Buffer.from(P.rating));
    }
    for (let i = 0; i < G.pictures; i++) {
      const pic = G.picture[i].pic; const sl = G.picture[i].slot;
      h = fnv64(h, Buffer.from([(pic >> 24) & 0xff, (pic >> 16) & 0xff, (pic >> 8) & 0xff, pic & 0xff, (sl >> 8) & 0xff, sl & 0xff]));
    }
  }
  const seatBuf = Buffer.alloc(16 * rows);
  for (let r = 0; r < rows; r++) for (let k = 0; k < 16; k++) seatBuf[r * 16 + k] = seats[r][k];
  return fnv64(h, seatBuf);
}

function parseInc(text) {
  const sym = {};
  for (const line of text.split('\n')) {
    const m = /^\s*(Lg\w+)\s+equ\s+(.+?)\s*$/.exec(line);
    if (!m) continue;
    const v = m[2].trim();
    if (v.startsWith('$')) sym[m[1]] = parseInt(v.slice(1), 16);
    else sym[m[1]] = parseInt(v, 10);
  }
  return sym;
}

function rostersFromInc(sym, romPtr) {
  const base = makeRetailRosters();
  base.teams = sym.LgTeams;
  base.playoff_teams = sym.LgPlayoffTeams;
  base.playoff_rows = sym.LgPlayoffRows;
  base.first_team = [sym.LgFirstTeam1 || 0, sym.LgFirstTeam2 || 0];
  base.hiscore_at = [[sym.LgHiScoreLogoX, sym.LgHiScoreLogoY], [sym.LgHiScoreImgX, sym.LgHiScoreImgY]];
  const tab = [
    sym.LgTeamList, sym.LgTeamPalettes, sym.LgTeamLogoBitmaps, sym.LgTeamGfxList, sym.LgTeamSongs, sym.LgTeamRatings,
    sym.LgTeamLogoPalettes, sym.LgFeaturedPictures, sym.Lgplayoffseats, sym.LgPlayerRecordOffsets,
    sym.LgTeamblocksmap, sym.LgBannerSlotMap, sym.LgOptionTeamNames,
  ];
  for (let i = 0; i < tab.length; i++) base.table[i] = tab[i];
  for (let k = 0; k < ART_ASSETS; k++) {
    const key = `LgArt${assetNames[k]}`;
  if (sym[key]) base.asset[k] = sym[key];
  }
  const teams = base.teams;
  for (let t = 0; t < ROSTERS_MAX; t++) { base.art[t] = 0; base.block[t] = 0; }
  if (sym.LgArtTeam && romPtr) {
    const p = romPtr(sym.LgArtTeam);
    for (let t = 0; t < teams; t++) base.art[t] = p[t];
  }
  if (sym.LgBlockRow && romPtr) {
    const p = romPtr(sym.LgBlockRow);
    for (let t = 0; t < teams; t++) base.block[t] = p[t];
  }
  return base;
}

function hydrate(ctx, leagueBin, leagueInc, cphotoBin, read, rom) {
  const art = Buffer.from(leagueBin);
  rom.rom_art = art;
  rom.rom_limit = ROM_SIZE + art.length;
  const sym = parseInc(leagueInc);
  const romPtr = (a) => rom.rom_ptr(a);
  ctx.rosters = rostersFromInc(sym, romPtr);
  read.installRosters(ctx.rosters);
  read.rosters_read();
  let h = fnv64(0xcbf29ce484222325n, art);
  const rs = ctx.rosters;
  const counts = Buffer.from([(rs.teams >> 8) & 0xff, rs.teams & 0xff, (rs.playoff_teams >> 8) & 0xff, rs.playoff_teams & 0xff,
    (rs.playoff_rows >> 8) & 0xff, rs.playoff_rows & 0xff]);
  h = fnv64(fnv64(fnv64(h, counts), Buffer.from(rs.art.slice(0, ROSTERS_MAX))), Buffer.from(rs.block.slice(0, ROSTERS_MAX)));
  h = tablesHash(h, read.roster_team, rs.teams, read.roster_seats, rs.playoff_rows);
  if (JSON.stringify(rs.hiscore_at) !== JSON.stringify(rosters_cartridge.hiscore_at)) {
    h = fnv64(h, Buffer.from(rs.hiscore_at.flat()));
  }
  if (rs.first_team[0] || rs.first_team[1]) h = fnv64(h, Buffer.from(rs.first_team));
  const hi = h ? h : 1n;
  ctx.hash = Number(hi % (2n ** 32n)) + Number(hi / (2n ** 32n)) * 0x100000000;
  const m = /roster set\s+(.+?)\s*\(/.exec(leagueInc.split('\n')[0] || '');
  ctx.name = m ? m[1] : path.basename(ctx.dir);
  if (cphotoBin && cphotoBin.length) ctx.cphotos = Buffer.from(cphotoBin);
  else ctx.cphotos = null;
}

function ensureBuiltinSet(dir, romBuf) {
  const what = BUILTIN[dir];
  if (!what) return { '/w/rom.bin': romBuf };
  const exp = run(wasm(), { rom: romBuf, argv: ['romleague', '--export', '/w/rom.bin', what, '/w/set'], outPrefix: '/w/set/' });
  if (exp.code !== 0) throw new Error(exp.out.trim() || `export ${what} failed`);
  const next = { '/w/rom.bin': romBuf };
  dirsEnsure(next, exp.files);
  return next;
}

function dirsEnsure(filesMap, entries) {
  for (const [name, buf] of Object.entries(entries)) {
    const p = `/w/set/${name}`.replace(/\\/g, '/');
    filesMap[p] = Buffer.from(buf);
  }
}

function runBuild(ctx) {
  const rom = ctx.rom;
  let files = { '/w/rom.bin': rom.rom_cart };
  if (BUILTIN[ctx.dir]) {
    try { files = ensureBuiltinSet(ctx.dir, rom.rom_cart); } catch (e) { ctx.error = e.message; return -1; }
  } else {
    try { Object.assign(files, mountFolder(ctx.dir, '/w/set', {})); } catch (e) { ctx.error = `cannot read ${ctx.dir}: ${e.message}`; return -1; }
  }
  dirsEnsure(files, {});
  const r = run(wasm(), { rom: rom.rom_cart, files, argv: buildArgv(ctx), outPrefix: '/w/out/' });
  if (r.code !== 0) { ctx.error = (r.out || '').trim() || 'romleague build failed'; return -1; }
  if (!r.files['league.bin'] || !r.files['league.inc']) { ctx.error = 'build wrote no league.bin'; return -1; }
  const inc = r.files['league.inc'].toString('utf8');
  hydrate(ctx, r.files['league.bin'], inc, r.files['league-photos.bin'], ctx.read, rom);
  if (ctx.describe) {
    const past = ctx.hash; // eslint-disable-line no-unused-vars
    const kb = Math.floor((rom.rom_limit - ROM_SIZE) / 1024);
    console.log(`${ctx.dir}: ${ctx.name}, ${ctx.rosters.teams} teams (${ctx.rosters.playoff_teams} for the cup), ${ctx.rosters.playoff_rows} playoff draws, ${kb} KB past the cartridge, checksum ${ctx.hash.toString(16).padStart(16, '0')}`);
  }
  return 0;
}

function buildDir(ctx) {
  setErr('');
  ctx.error = '';
  if (!ctx.rom || !ctx.rom.rom_cart) { ctx.error = 'no cartridge'; return -1; }
  ctx.dir = ctx.dir || '';
  const r = runBuild(ctx);
  if (r < 0) setErr(ctx.error);
  return r;
}

function exportFrom(from, dir, hooks) {
  setErr('');
  const rom = require('./rom.js');
  if (!rom.rom_cart) { const msg = 'no cartridge'; if (hooks && hooks.setError) hooks.setError(msg); setErr(msg); return -1; }
  const what = exportWhat(from);
  const opts = { rom: rom.rom_cart, argv: ['romleague', '--export', '/w/rom.bin', what, '/w/out'] };
  if (what === 'other') {
    let otherPath = from;
    if (!path.isAbsolute(otherPath)) otherPath = path.resolve(from);
    if (!fs.existsSync(otherPath)) { const msg = `cannot load ${from}`; if (hooks && hooks.setError) hooks.setError(msg); setErr(msg); return -1; }
    const ob = fs.readFileSync(otherPath);
    opts.files = { '/w/other.bin': ob };
    opts.argv[4] = '/w/other.bin';
  }
  const r = run(wasm(), opts);
  if (r.code !== 0) { const msg = (r.out || '').trim() || 'export failed'; if (hooks && hooks.setError) hooks.setError(msg); setErr(msg); return -1; }
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, buf] of Object.entries(r.files)) {
    const p = path.join(dir, name);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, buf);
  }
  return 0;
}

module.exports = { buildDir, exportFrom, get error() { return _error; } };