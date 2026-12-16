'use strict';
/** Read roster tables from a ROM image (C-Port src/rosters.c). */
const {
  makeRetailRosters, ROSTERS_MAX, RS_TEXT, RS_ROSTER, RS_PICTURES, LR_RATINGS, RS_TeamList,
  RS_TeamPalettes, RS_TeamLogoBitmaps, RS_TeamGfxList, RS_TeamSongs, RS_TeamRatings,
  RS_TeamLogoPalettes, RS_FeaturedPictures, RS_playoffseats, RS_PlayerRecordOffsets, RS_OptionTeamNames,
  RS_TABLES, ART_ASSETS,
} = require('./constants');
const { rom_ptr } = require('./rom');

const RS_NAMES = [
  'TeamList', 'TeamPalettes', 'TeamLogoBitmaps', 'TeamGfxList', 'TeamSongs', 'TeamRatings',
  'TeamLogoPalettes', 'FeaturedPictures', 'playoffseats', 'PlayerRecordOffsets', 'Teamblocksmap', 'BannerSlotMap', 'OptionTeamNames',
];

function be16(a) {
  const p = rom_ptr(a);
  return (p[0] << 8) | p[1];
}

function be32(a) {
  return ((be16(a) << 16) | be16(a + 2)) >>> 0;
}

function RS(name) {
  const key = RS_NAMES.indexOf(name);
  if (key < 0) throw new Error(`unknown roster table ${name}`);
  return rosters.table[key];
}

const rosters_cartridge = makeRetailRosters();
let rosters = makeRetailRosters();

const roster_seats = Array.from({ length: 32 }, () => new Uint8Array(16));

function emptyPlayer() {
  return { name: { at: 0, s: Buffer.alloc(RS_TEXT) }, number: 0, rating: new Array(LR_RATINGS).fill(0) };
}

function emptyTeam() {
  return {
    data: 0,
    city: { at: 0, s: Buffer.alloc(RS_TEXT) },
    abbr: { at: 0, s: Buffer.alloc(RS_TEXT) },
    nickname: { at: 0, s: Buffer.alloc(RS_TEXT) },
    arena: { at: 0, s: Buffer.alloc(RS_TEXT) },
    colours: [new Array(16).fill(0), new Array(16).fill(0)],
    matchup: [new Array(16).fill(0), new Array(16).fill(0)],
    offense: 0, defense: 0, pp: 0, pk: 0, home: 0, away: 0,
    forwards: 0, defensemen: 0, goalies: 0, starts: 0,
    lines: Array.from({ length: 8 }, () => new Array(8).fill(0)),
    players: 0, player: [],
    rating: 0, songs: new Array(6).fill(0), records: 0, pictures: 0, picture: [],
    pictures_at: 0,
    option_name: { at: 0, s: Buffer.alloc(RS_TEXT) },
    logo: 0, ice: 0, logo_colours: new Array(16).fill(0),
  };
}

const roster_team = Array.from({ length: ROSTERS_MAX }, emptyTeam);

function rosters_bad_team(team) {
  console.error(`roster set: team ${team} is past the roster set's ${ROSTERS_MAX}`);
  process.exit(1);
}

function read_text(addrRef, t) {
  const n = be16(addrRef.addr);
  if (n > RS_TEXT) {
    console.error(`roster set: a String of ${n} bytes at $${addrRef.addr.toString(16)}`);
    process.exit(1);
  }
  t.at = addrRef.addr;
  const p = rom_ptr(addrRef.addr);
  const s = Buffer.alloc(RS_TEXT);
  p.copy(s, 0, 0, n);
  t.s = s;
  addrRef.addr += n;
}

function roster_attr(p, k) {
  if (k === 0) return p.number;
  return (p.rating[2 * k - 2] << 4) | p.rating[2 * k - 1];
}

function installRosters(src) {
  const art = src.art.slice();
  const block = src.block.slice();
  while (art.length < ROSTERS_MAX) art.push(0);
  while (block.length < ROSTERS_MAX) block.push(0);
  Object.assign(rosters, src, { art, block });
}

function rosters_retail() {
  installRosters(makeRetailRosters());
  rosters_read();
}

function rosters_read() {
  for (let t = 0; t < ROSTERS_MAX; t++) Object.assign(roster_team[t], emptyTeam());
  for (let t = 0; t < rosters.teams && t < ROSTERS_MAX; t++) {
    const T = roster_team[t];
    const b = be32(RS('TeamList') + 4 * t);
    T.data = b;
    for (let k = 0; k < 16; k++) {
      T.colours[0][k] = be16(b + be16(b + 2) + 2 * k);
      T.colours[1][k] = be16(b + be16(b + 2) + 32 + 2 * k);
      T.matchup[0][k] = be16(RS('TeamPalettes') + 64 * t + 2 * k);
      T.matchup[1][k] = be16(RS('TeamPalettes') + 64 * t + 32 + 2 * k);
    }
    const sr = rom_ptr(b + be16(b + 8));
    T.offense = sr[0] >> 4;
    T.defense = sr[0] & 15;
    T.pk = sr[1] >> 4;
    T.pp = sr[1] & 15;
    T.home = sr[2] >> 4;
    T.away = sr[2] & 15;
    T.forwards = sr[3] >> 4;
    T.defensemen = sr[3] & 15;
    T.starts = be16(b + be16(b + 10));
    let w = T.starts;
    T.goalies = 0;
    do { T.goalies++; } while ((w = (w << 4) & 0xffff) !== 0); // eslint-disable-line no-cond-assign

    const ln = rom_ptr(b + be16(b + 6));
    for (let j = 0; j < 8; j++) for (let k = 0; k < 8; k++) T.lines[j][k] = ln[j * 8 + k];

    let p = b + be16(b);
    T.players = 0;
    while (be16(p) !== 2) {
      if (T.players === RS_ROSTER) {
        console.error(`roster set: team ${t} has more than ${RS_ROSTER} players`);
        process.exit(1);
      }
      const P = emptyPlayer();
      T.player.push(P);
      const addrRef = { addr: p };
      read_text(addrRef, P.name);
      p = addrRef.addr;
      const a = rom_ptr(p);
      P.number = a[0];
      for (let k = 0; k < LR_RATINGS; k++) P.rating[k] = (a[1 + (k >> 1)] >> ((k & 1) ? 0 : 4)) & 15;
      p += 8;
      T.players++;
    }
    p = b + be16(b + 4);
    const addr2 = { addr: p };
    read_text(addr2, T.city);
    addr2.addr = p = addr2.addr;
    read_text(addr2, T.abbr);
    addr2.addr = p = addr2.addr;
    read_text(addr2, T.nickname);
    addr2.addr = p = addr2.addr;
    read_text(addr2, T.arena);

    T.rating = rom_ptr(RS('TeamRatings') + t)[0];
    const songs = rom_ptr(RS('TeamSongs') + 6 * t);
    for (let k = 0; k < 6; k++) T.songs[k] = songs[k];
    T.records = be16(RS('PlayerRecordOffsets') + 2 * t);
    T.pictures_at = be32(RS('FeaturedPictures') + 4 * t);
    for (let a = T.pictures_at; be32(a) !== 0; a += 6) {
      if (T.pictures === RS_PICTURES) {
        console.error(`roster set: team ${t} has more than ${RS_PICTURES} pictures`);
        process.exit(1);
      }
      T.picture.push({ pic: be32(a), slot: be16(a + 4) });
      T.pictures++;
    }
    if (RS('OptionTeamNames')) {
      const ar = { addr: be32(RS('OptionTeamNames') + 4 * t) };
      read_text(ar, T.option_name);
    }
    T.logo = be32(RS('TeamLogoBitmaps') + 4 * t);
    T.ice = be32(RS('TeamGfxList') + 4 * t);
    for (let k = 0; k < 16; k++) T.logo_colours[k] = be16(RS('TeamLogoPalettes') + 32 * t + 2 * k);
  }
  for (let r = 0; r < 32; r++) roster_seats[r].fill(0);
  const seats = rom_ptr(RS('playoffseats'));
  for (let r = 0; r < rosters.playoff_rows; r++)
    for (let k = 0; k < 16; k++) roster_seats[r][k] = seats[r * 16 + k];
}

function rosters_art(team) { return team < ROSTERS_MAX ? rosters.art[team] : team; }
function rosters_block(team) { return team < ROSTERS_MAX ? rosters.block[team] : team; }

module.exports = {
  get rosters() { return rosters; },
  set rosters(v) { rosters = v; },
  rosters_cartridge,
  roster_team,
  roster_seats,
  rosters_retail,
  rosters_read,
  rosters_bad_team,
  rosters_art,
  rosters_block,
  roster_attr,
  RS,
  be16,
  be32,
  ROSTERS_MAX,
  RS_ROSTER,
  RS_TEXT,
  RS_PICTURES,
  LR_RATINGS,
  ART_ASSETS,
  RS_TeamList,
  RS_TABLES,
  installRosters,
};