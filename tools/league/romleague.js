#!/usr/bin/env node
'use strict';
/**
 * Build a roster set as cartridge league data (C-Port tools/romleague.c).
 *
 *   node tools/league/romleague.js [--photos cart] [--starters] [--ice KIND] ROM SET OUT_DIR
 *   node tools/league/romleague.js --export ROM WHAT DIR
 */
const fs = require('fs');
const path = require('path');
const rom = require('./native/rom.js');
const { ROM_SIZE, rom_load } = rom;
const {
  ROSTERS_MAX, RS_ROSTER, RS_TEXT, ART_ASSETS, ROSTERS_PHOTO_BASE,
  LEAGUE_DIR_MAGIC, LEAGUE_DIR_VERSION, SF_BYTES, SF_GROUPS,
} = require('./native/constants.js');
const { be16, be32, rom_ptr } = require('./native/rostersRead.js');
const { league_format } = require('./native/leaguefmt.js');
const rostersMod = require('./native/rosters.js');

const SEASON_TEAMS = 34;

const assetName = [
  'GameSetUpMap', 'GameSetUpMap2', 'TitleScreenImg', 'NHLShieldImg', 'PAlogoImg', 'TitleImg', 'ScoutMap', 'FramerMap',
  'FaceOffMap', 'Rinktilelist', 'Rinktiles', 'RefsMap', 'RefMap2', 'Sprites', 'Spritetiles', 'CrowdFrameList',
  'FaceOffSprites', 'ZamFrameList', 'BigFontMap', 'SmallFontMap', 'EnergyBarMap', 'EASNmap', 'Arrowsmap', 'RonBarrMap',
  'ScoresMap', 'EASportsMap', 'RevRinkTilelist', 'RevRinkTiles', 'ReplayMap', 'HorRinkMap', 'HorRinkTiles',
  'PrintFont2Map', 'SetupMenuMap', 'SetupFramerMap', 'LogoBoxMap', 'PicturePalette', 'NoPicSkater1', 'NoPicSkater2',
  'NoPicGoalie1', 'NoPicGoalie2', 'PlayerCardsScreenPic', 'CornerLogoMap', 'ArenaGfxBank', 'PlayoffSprite',
  'HiScoreImg', 'HotIconMap', 'ColdIconMap', 'TeamBitmaps',
];

function rd16(buf, off) { return (buf[off] << 8) | buf[off + 1]; }
function rd32(buf, off) { return (rd16(buf, off) << 16) | rd16(buf, off + 2); }

function main(argv) {
  if (argv.length === 5 && argv[1] === '--export') {
    if (!rom_load(argv[2])) { console.error(`cannot load ${argv[2]}`); return 1; }
    try {
      if (rostersMod.rosters_export_from(argv[3], argv[4]) < 0) {
        console.error(`${argv[3]}: ${rostersMod.rosters_error()}`);
        return 1;
      }
    } catch (e) {
      console.error(e.message);
      return 1;
    }
    console.log(`the roster set from ${argv[3]} is in ${argv[4]}`);
    return 0;
  }

  rostersMod.rosters_banners_always = 1;
  if (argv.length >= 3 && argv[1] === '--photos' && argv[2] === 'cart') {
    rostersMod.rosters_rom_photos_cart = 1;
    argv = argv.slice(2);
  }
  if (argv.length >= 2 && argv[1] === '--starters') {
    rostersMod.rosters_rom_photos_starters = 1;
    argv = argv.slice(1);
  }
  if (argv.length >= 3 && argv[1] === '--ice') {
    rostersMod.rosters_ice_kind = `ice/${argv[2]}`;
    argv = argv.slice(2);
  }
  if (argv.length !== 4) {
    console.error(`usage: ${argv[0]} ROM SET OUT_DIR`);
    console.error(`       ${argv[0]} --export ROM WHAT DIR (WHAT: cartridge, sega-cd, 1993-94-opening, 1993-94-deadline, a ROM)`);
    return 2;
  }

  const [, romPath, setDir, outDir] = argv;
  if (!rom_load(romPath)) { console.error(`cannot load ${romPath}`); return 1; }

  if (rostersMod.rosters_check(setDir, 0) < 0) {
    console.error(`${setDir}: ${rostersMod.rosters_error()}`);
    return 1;
  }
  try {
    rostersMod.rosters_next(setDir);
    rostersMod.rosters_power_on();
  } catch (e) {
    console.error(`${setDir}: ${e.message}`);
    return 1;
  }
  if (!rostersMod.rosters_hash()) {
    console.error(`${setDir}: ${rostersMod.rosters_error() || 'not built'}`);
    return 1;
  }

  const { rosters, roster_team, roster_seats, roster_attr, rosters_art, rosters_block, rosters_read, rosters_cartridge } = rostersMod;

  const relAt = [];
  const relKind = [];
  function reloc(kind, at) { if (relAt.length < 4096) { relKind.push(kind); relAt.push(at); } }

  let img = Buffer.alloc(0);
  let n = 0;
  let cap = 0;
  function need(more) {
    if (n + more <= cap) return;
    while (n + more > cap) cap = cap ? cap * 2 : 0x100000;
    const next = Buffer.alloc(cap);
    img.copy(next, 0, 0, n);
    img = next;
  }
  const here = () => ROM_SIZE + n;
  function put8(v) { need(1); img[n++] = v & 0xff; }
  function put16(v) { put8(v >> 8); put8(v); }
  function put32(v) { put16(v >> 16); put16(v & 0xffff); }
  function putAddr(v) {
    if (v && (v < ROM_SIZE || (v >= ROSTERS_PHOTO_BASE && v < ROSTERS_PHOTO_BASE + 0x200000))) reloc('a', n);
    else if (v >= ROM_SIZE) reloc('o', n);
    put32(v);
  }
  function even() { if (n & 1) put8(0); }
  function set16(a, v) { const i = a - ROM_SIZE; img[i] = (v >> 8) & 0xff; img[i + 1] = v & 0xff; }
  function set32(a, v) { set16(a, v >> 16); set16(a + 2, v & 0xffff); }
  function setOwn(a, v) { reloc('o', a - ROM_SIZE); set32(a, v); }
  function text(t) {
    const s = t.s;
    let k = (s[0] << 8) | s[1];
    if (k < 2) { put16(2); return; }
    if (k > RS_TEXT) k = RS_TEXT;
    for (let i = 0; i < k; i++) put8(s[i]);
  }

  function record(T) {
    const b = here();
    for (let k = 0; k < 6; k++) put16(0);
    set16(b, here() - b);
    for (let k = 0; k < T.players && k < RS_ROSTER; k++) {
      const P = T.player[k];
      text(P.name);
      for (let i = 0; i < 8; i++) put8(roster_attr(P, i));
    }
    put16(2);
    set16(b + 2, here() - b);
    for (let j = 0; j < 2; j++) for (let k = 0; k < 16; k++) put16(T.colours[j][k]);
    set16(b + 4, here() - b);
    text(T.city); text(T.abbr); text(T.nickname); text(T.arena);
    set16(b + 6, here() - b);
    for (let j = 0; j < 8; j++) for (let k = 0; k < 8; k++) put8(T.lines[j][k]);
    set16(b + 8, here() - b);
    put8((T.offense << 4) | (T.defense & 15));
    put8((T.pk << 4) | (T.pp & 15));
    put8((T.home << 4) | (T.away & 15));
    put8((T.forwards << 4) | (T.defensemen & 15));
    set16(b + 10, here() - b);
    put16(T.starts);
    even();
  }

  function teamOf(ab) {
    for (let t = 0; t < rosters.teams && t < ROSTERS_MAX; t++) {
      const a = roster_team[t].abbr.s;
      let k = ((a[0] << 8) | a[1]) - 2;
      const body = Buffer.from(a).slice(2, 2 + k).toString('ascii');
      if (ab.length === k && body === ab) return t;
      if (k && a[2 + k - 1] === 0 && ab.length === k - 1 && body.slice(0, k - 1) === ab) return t;
    }
    return -1;
  }

  function dayNo(y, m, d) {
    if (m < 3) { y--; m += 12; }
    return 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) + Math.floor((153 * (m - 3) + 2) / 5) + d;
  }

  let atSched = 0; let atSchedEnd = 0; let atCal = 0; let atCalX = 0; let atCalD = 0;
  let atGroups = 0; let atFormat = 0; let atBlocks = 0;
  let firstY = 0; let firstM = 0; let firstD = 0;

  function season() {
    const schedPath = path.join(rostersMod.rosters_dir(), 'schedule.csv');
    if (!fs.existsSync(schedPath)) return -1;
    const lines = fs.readFileSync(schedPath, 'utf8').replace(/\r/g, '').split('\n');
    const gm = [];
    let y0 = 0;
    for (const line of lines) {
      const m = /^(\d+)-(\d+)-(\d+),([^,]+),([^,\r\n]+)/.exec(line);
      if (!m) continue;
      const y = +m[1]; const mo = +m[2]; const d = +m[3];
      const away = m[4].trim(); const home = m[5].trim();
      const ta = teamOf(away); const th = teamOf(home);
      if (ta < 0 || th < 0 || ta >= rosters.playoff_teams || th >= rosters.playoff_teams) {
        console.error(`${schedPath}: ${away} or ${home} is not one of the ${rosters.playoff_teams} teams in the season`);
        return -2;
      }
      if (!gm.length) { y0 = y; firstY = y; firstM = mo; firstD = d; }
      gm.push({ day: dayNo(y, mo, d), h: th, a: ta });
    }
    if (!gm.length) return -1;
    const first = gm[0].day; const last = gm[gm.length - 1].day;
    if (last - first + 1 > 255) { console.error(`${schedPath}: more than 255 days`); return -2; }
    atSched = here();
    put8(last - first + 1);
    let k = 0;
    for (let day = first; day <= last; day++) {
      const c = here();
      put8(0);
      let cnt = 0;
      while (k < gm.length && gm[k].day === day) { put8(gm[k].h); put8(gm[k].a); k++; cnt++; }
      img[c - ROM_SIZE] = cnt;
    }
    if (here() - atSched > 0x1000) { console.error(`${schedPath}: the schedule takes more than the season's 4 KB`); return -2; }
    atSchedEnd = here();
    even();
    let y = y0;
    let sep1 = dayNo(y, 9, 1);
    if (first < sep1) sep1 = dayNo(--y, 9, 1);
    const base = first - sep1;
    if (base > 255) return -2;
    atCal = here();
    const cal = new Array(14).fill(0);
    let fm = 0;
    for (let mi = 0; mi < 10; mi++) {
      let mm = 9 + mi; let yy = y;
      if (mm > 12) { mm -= 12; yy++; }
      const start = dayNo(yy, mm, 1);
      const next = mm === 12 ? dayNo(yy + 1, 1, 1) : dayNo(yy, mm + 1, 1);
      cal[2 + mi] = next - start - 1;
      if (first >= start) fm = mi;
    }
    cal[0] = base; cal[1] = fm; cal[12] = 0xff; cal[13] = 0;
    for (let i = 0; i < 14; i++) put8(cal[i]);
    atCalX = here();
    for (let mi = 0; mi < 10; mi++) {
      let mm = 9 + mi; let yy = y;
      if (mm > 12) { mm -= 12; yy++; }
      put16(0xa + 3 * ((dayNo(yy, mm, 1) + 2) % 7));
    }
    atCalD = here();
    for (let mi = 0; mi < 10; mi++) {
      let mm = 9 + mi; let yy = y;
      if (mm > 12) { mm -= 12; yy++; }
      put16(dayNo(yy, mm, 1) - sep1 - base);
    }
    const sf = Buffer.alloc(SF_BYTES);
    const why = [''];
    const r = league_format(rostersMod.rosters_dir(), rosters.playoff_teams, teamOf, sf, why, 300);
    if (r === 0) { console.error(`${rostersMod.rosters_dir()}/divisions.csv: none (each team's division)`); return -2; }
    if (r < 0) { console.error(`${rostersMod.rosters_dir()}: ${why[0]}`); return -2; }
    atFormat = here();
    for (let i = 0; i < SF_BYTES; i++) put8(sf[i]);
    atGroups = atFormat + SF_GROUPS;
    even();

    const src = rosters.table[10]; // RS_Teamblocksmap
    const sp = rom_ptr(src);
    const map = src + rd32(sp, 4);
    const count = rd16(sp, 8);
    const mapV = rom_ptr(map);
    const w = rd16(mapV, 0);
    const h = rd16(mapV, 2);
    let extra = 0;
    if (w !== 11 || count > 2048) { console.error('the roster set\'s banners are not the game\'s shape'); return -2; }
    const words = Array.from({ length: SEASON_TEAMS }, () => Buffer.alloc(44));
    const more = Buffer.alloc(SEASON_TEAMS * 22 * 32);
    let moreOff = 0;
    for (let t = 0; t < SEASON_TEAMS; t++) {
      let b = t < rosters.teams ? rosters_block(t) : rosters_block(0);
      if (2 * b + 1 >= h) b = 0;
      const m = rom_ptr(map + 4 + 2 * 22 * b);
      let missing = 0;
      for (let i = 0; i < 22; i++) missing |= (rd16(m, 2 * i) & 0x7ff) >= count;
      if (missing && t < rosters.teams && rosters.block_tiles[t]) {
        const bt = rom_ptr(rosters.block_tiles[t]);
        bt.copy(more, moreOff, 0, 22 * 32);
        for (let i = 0; i < 22; i++) {
          const v = (rd16(m, 2 * i) & 0xf800) | (count + extra + i);
          words[t][2 * i] = (v >> 8) & 0xff;
          words[t][2 * i + 1] = v & 0xff;
        }
        extra += 22;
        moreOff += 22 * 32;
      } else {
        for (let i = 0; i < 44; i++) words[t][i] = m[i];
      }
    }
    while ((here() + 10) & 0x1f) put8(0);
    if (((here() + 10) >> 17) !== ((here() + 10 + 32 * (count + extra)) >> 17)) while ((here() + 10) & 0x1ffff) put8(0);
    atBlocks = here();
    reloc('r', atBlocks - ROM_SIZE);
    put32((src + rd32(sp.buf, sp.off)) - atBlocks);
    put32(0);
    put16(count + extra);
    const spTiles = sp.subarray(10, 10 + 32 * count);
    for (let i = 0; i < spTiles.length; i++) put8(spTiles[i]);
    for (let i = 0; i < 32 * extra; i++) put8(more[i]);
    even();
    const mo = here();
    set16(atBlocks + 4, (mo - atBlocks) >> 16);
    set16(atBlocks + 6, mo - atBlocks);
    put16(11); put16(2 * SEASON_TEAMS);
    for (let t = 0; t < SEASON_TEAMS; t++) for (let i = 0; i < 44; i++) put8(words[t][i]);
    return 0;
  }

  const teams = rosters.teams;
  if (rom.rom_limit > ROM_SIZE) {
    need(rom.rom_limit - ROM_SIZE);
    if (rom.rom_art) rom.rom_art.copy(img, 0, 0, rom.rom_limit - ROM_SIZE);
    n = rom.rom_limit - ROM_SIZE;
  }
  even();
  if (rosters.table[10] >= ROM_SIZE) reloc('r', rosters.table[10] - ROM_SIZE);
  const tl = here();
  const rec = new Array(ROSTERS_MAX).fill(0);
  const listed = teams < SEASON_TEAMS ? SEASON_TEAMS : teams;
  for (let t = 0; t < listed; t++) put32(0);
  for (let t = 0; t < teams; t++) { rec[t] = here(); record(roster_team[t]); setOwn(tl + 4 * t, rec[t]); }
  for (let t = teams; t < listed; t++) setOwn(tl + 4 * t, rec[teams - 1]);
  const pals = here();
  for (let t = 0; t < teams; t++) for (let j = 0; j < 2; j++) for (let k = 0; k < 16; k++) put16(roster_team[t].matchup[j][k]);
  const logos = here();
  for (let t = 0; t < teams; t++) putAddr(roster_team[t].logo);
  const ice = here();
  for (let t = 0; t < teams; t++) putAddr(roster_team[t].ice);
  const songs = here();
  for (let t = 0; t < teams; t++) for (let k = 0; k < 6; k++) put8(roster_team[t].songs[k]);
  const ratings = here();
  for (let t = 0; t < teams; t++) put8(roster_team[t].rating);
  even();
  const logopals = here();
  for (let t = 0; t < teams; t++) for (let k = 0; k < 16; k++) put16(roster_team[t].logo_colours[k]);
  const feat = here();
  for (let t = 0; t < teams; t++) put32(0);
  for (let t = 0; t < teams; t++) {
    setOwn(feat + 4 * t, here());
    for (let k = 0; k < roster_team[t].pictures; k++) {
      putAddr(roster_team[t].picture[k].pic);
      put16(roster_team[t].picture[k].slot);
    }
    put32(0);
  }
  const seats = here();
  for (let r = 0; r < rosters.playoff_rows; r++) for (let k = 0; k < 16; k++) put8(roster_seats[r][k]);
  const recs = here();
  for (let t = 0; t < teams; t++) put16(roster_team[t].records);
  const names = here();
  for (let t = 0; t < teams; t++) put32(0);
  for (let t = 0; t < teams; t++) {
    setOwn(names + 4 * t, here());
    const s = roster_team[t].option_name.s[0] || roster_team[t].option_name.s[1]
      ? roster_team[t].option_name : roster_team[t].city;
    text(s);
  }
  const blockrow = here();
  for (let t = 0; t < teams; t++) put8(rosters_block(t));
  even();
  const artteam = here();
  for (let t = 0; t < teams; t++) put8(rosters_art(t));
  even();
  const blocktiles = here();
  for (let t = 0; t < teams; t++) putAddr(rosters.block_tiles[t]);
  const bannertiles = here();
  for (let t = 0; t < teams; t++) putAddr(rosters.banner_tiles[t]);
  const hasSeason = rosters.playoff_teams <= 32 && rosters.teams >= rosters.playoff_teams + 2 ? season() : -1;
  if (hasSeason === -2) return 1;
  even();
  const dir = here();
  for (let i = 0; i < LEAGUE_DIR_MAGIC.length; i++) put8(LEAGUE_DIR_MAGIC.charCodeAt(i));
  put16(LEAGUE_DIR_VERSION);
  const dirLen = here();
  put16(0);
  put16(teams); put16(rosters.playoff_teams); put16(rosters.playoff_rows);
  put16(hasSeason === 0 ? 1 : 0);
  put8(rosters.first_team[0]); put8(rosters.first_team[1]);
  for (let k = 0; k < 2; k++) { put8(rosters.hiscore_at[k][0]); put8(rosters.hiscore_at[k][1]); }
  put16(hasSeason === 0 ? firstY : 0);
  put8(hasSeason === 0 ? firstM : 0);
  put8(hasSeason === 0 ? firstD : 0);
  const tabs = [tl, pals, logos, ice, songs, ratings, logopals, feat, seats, recs, rosters.table[10], rosters.table[11], names, blockrow, artteam, blocktiles, bannertiles];
  for (const a of tabs) putAddr(a);
  const sea = [atSched, atSchedEnd, atCal, atCalX, atCalD, atGroups, atBlocks];
  for (const a of sea) putAddr(hasSeason === 0 ? a : 0);
  put16(ART_ASSETS);
  for (let k = 0; k < ART_ASSETS; k++) putAddr(rosters.asset[k]);
  const lname = rostersMod.rosters_name();
  for (let k = 0; k < 63 && lname[k]; k++) put8(lname.charCodeAt(k));
  put8(0);
  even();
  set16(dirLen, here() - dir);

  const was = JSON.parse(JSON.stringify(roster_team.slice(0, teams)));
  const seatsWas = roster_seats.map((r) => Buffer.from(r));
  rom.rom_art = img;
  rom.rom_limit = here();
  const atRead = [tl, pals, logos, ice, songs, ratings, logopals, feat, seats, recs, rosters.table[10], rosters.table[11], names];
  for (let i = 0; i < atRead.length; i++) rosters.table[i] = atRead[i];
  rosters_read();

  let bad = 0;
  for (let t = 0; t < teams; t++) {
    const A = was[t]; const B = roster_team[t];
    let same = true;
    // shallow compare key fields (same as C)
    const cmpBuf = (x, y) => Buffer.isBuffer(x) ? x.equals(y) : JSON.stringify(x) === JSON.stringify(y);
    if (JSON.stringify(A.colours) !== JSON.stringify(B.colours)) same = false;
    if (JSON.stringify(A.matchup) !== JSON.stringify(B.matchup)) same = false;
    const fields = ['offense', 'defense', 'pp', 'pk', 'home', 'away', 'forwards', 'defensemen', 'starts', 'players', 'rating', 'records', 'pictures', 'logo', 'ice'];
    for (const f of fields) if (A[f] !== B[f]) same = false;
    if (same) {
      for (let k = 0; k < A.players; k++) {
        if (!cmpBuf(A.player[k].name.s, B.player[k].name.s) || A.player[k].number !== B.player[k].number) same = false;
      }
    }
    if (!same) { console.error(`team ${t} does not read back as it was built`); bad = 1; }
  }
  for (let r = 0; r < rosters.playoff_rows; r++) {
    if (!seatsWas[r].equals(Buffer.from(roster_seats[r]))) { console.error('the playoff draws do not read back'); bad = 1; break; }
  }
  if (bad) return 1;

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'league.bin'), img.subarray(0, n));
  const cphotos = rostersMod.rosters_cphotos;
  const cphotosN = rostersMod.rosters_cphotos_n || 0;
  fs.writeFileSync(path.join(outDir, 'league-photos.bin'), cphotos ? cphotos.subarray(0, cphotosN) : Buffer.alloc(0));
  fs.writeFileSync(path.join(outDir, 'league.rel'), relAt.map((at, k) => `${relKind[k] === 'a' ? 'abs' : relKind[k] === 'o' ? 'own' : 'rel'} ${at.toString(16).toUpperCase()}`).join('\n') + (relAt.length ? '\n' : ''));
  const inc = [];
  inc.push(`;\tThe league of the roster set ${rostersMod.rosters_name()} (${setDir}), written by tools/league/romleague.js: league.bin goes at $${ROM_SIZE.toString(16).toUpperCase()}.`);
  inc.push(`LgPhotoBase equ $${ROSTERS_PHOTO_BASE.toString(16).toUpperCase()}`);
  inc.push(`LgPhotoBytes equ $${cphotosN.toString(16).toUpperCase()}`);
  inc.push(`LgBytes equ $${n.toString(16).toUpperCase()}`);
  inc.push(`LgEnd equ $${here().toString(16).toUpperCase()}`);
  inc.push(`LgTeams equ ${teams}`);
  inc.push(`LgPlayoffTeams equ ${rosters.playoff_teams}`);
  inc.push(`LgPlayoffRows equ ${rosters.playoff_rows}`);
  inc.push(`LgTeamList equ $${tl.toString(16).toUpperCase()}`);
  inc.push(`LgTeamPalettes equ $${pals.toString(16).toUpperCase()}`);
  inc.push(`LgTeamLogoBitmaps equ $${logos.toString(16).toUpperCase()}`);
  inc.push(`LgTeamGfxList equ $${ice.toString(16).toUpperCase()}`);
  inc.push(`LgTeamSongs equ $${songs.toString(16).toUpperCase()}`);
  inc.push(`LgTeamRatings equ $${ratings.toString(16).toUpperCase()}`);
  inc.push(`LgTeamLogoPalettes equ $${logopals.toString(16).toUpperCase()}`);
  inc.push(`LgFeaturedPictures equ $${feat.toString(16).toUpperCase()}`);
  inc.push(`Lgplayoffseats equ $${seats.toString(16).toUpperCase()}`);
  inc.push(`LgPlayerRecordOffsets equ $${recs.toString(16).toUpperCase()}`);
  inc.push(`LgOptionTeamNames equ $${names.toString(16).toUpperCase()}`);
  inc.push(`LgTeamblocksmap equ $${rosters.table[10].toString(16).toUpperCase()}`);
  inc.push(`LgBannerSlotMap equ $${rosters.table[11].toString(16).toUpperCase()}`);
  inc.push(`LgBlockRow equ $${blockrow.toString(16).toUpperCase()}`);
  inc.push(`LgArtTeam equ $${artteam.toString(16).toUpperCase()}`);
  inc.push(`LgBlockTiles equ $${blocktiles.toString(16).toUpperCase()}`);
  inc.push(`LgBannerTiles equ $${bannertiles.toString(16).toUpperCase()}`);
  inc.push(`LgSeason equ ${hasSeason === 0 ? 1 : 0}`);
  inc.push(`LgDirectory equ $${dir.toString(16).toUpperCase()}`);
  if (hasSeason === 0) {
    inc.push(`LgSeasonSchedule equ $${atSched.toString(16).toUpperCase()}`);
    inc.push(`LgSeasonScheduleEnd equ $${atSchedEnd.toString(16).toUpperCase()}`);
    inc.push(`LgSeasonCalendar equ $${atCal.toString(16).toUpperCase()}`);
    inc.push(`LgCalendarFirstX equ $${atCalX.toString(16).toUpperCase()}`);
    inc.push(`LgCalendarFirstDay equ $${atCalD.toString(16).toUpperCase()}`);
    inc.push(`LgStandingsGroups equ $${atGroups.toString(16).toUpperCase()}`);
    inc.push(`LgSeasonFormat equ $${atFormat.toString(16).toUpperCase()}`);
    inc.push(`LgSeasonBlocks equ $${atBlocks.toString(16).toUpperCase()}`);
  }
  inc.push(`LgFirstTeam1 equ ${rosters.first_team[0]}`);
  inc.push(`LgFirstTeam2 equ ${rosters.first_team[1]}`);
  inc.push(`LgHiScoreLogoX equ ${rosters.hiscore_at[0][0]}`);
  inc.push(`LgHiScoreLogoY equ ${rosters.hiscore_at[0][1]}`);
  inc.push(`LgHiScoreImgX equ ${rosters.hiscore_at[1][0]}`);
  inc.push(`LgHiScoreImgY equ ${rosters.hiscore_at[1][1]}`);
  for (let k = 0; k < ART_ASSETS; k++) {
    const v = rosters.asset[k] !== rosters_cartridge.asset[k] ? rosters.asset[k] : 0;
    inc.push(`LgArt${assetName[k]} equ $${v.toString(16).toUpperCase()}`);
  }
  for (let t = 0; t < teams; t++) {
    const a = roster_team[t].abbr.s;
    const len = ((a[0] << 8) | a[1]) - 2;
    inc.push(`;\tteam ${String(t).padStart(2)} ${Buffer.from(a).slice(2, 2 + len).toString('ascii')}: record $${rec[t].toString(16).toUpperCase()}, art team ${rosters_art(t)}, banner row ${rosters_block(t)}${rosters.block_tiles[t] ? ' (its own)' : ''}`);
  }
  fs.writeFileSync(path.join(outDir, 'league.inc'), inc.join('\n') + '\n');
  console.log(`${rostersMod.rosters_name()}: ${teams} teams (${rosters.playoff_teams} playoff), ${n >> 10} KB from $${ROM_SIZE.toString(16)} to $${here().toString(16)} -> ${outDir}/league.bin, league.inc`);
  return 0;
}

if (require.main === module) process.exit(main(process.argv));
else main(['romleague']);
module.exports = { main };