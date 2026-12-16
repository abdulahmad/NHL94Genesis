'use strict';
/** Write a roster set as a folder (native/rosters.c extract_from / rosters_export_from). */
const fs = require('fs');
const path = require('path');
const S = require('./rosterState');
const F = require('./rosterFolder');
const Bld = require('./rosterBuild');
const art = require('./art');
const banner = require('./banner');
const { romsrc_cartridge, romsrc_hack, romsrc_league, rs8, rs16, rs32 } = require('./romsrc');
const { rating_overall } = require('./ratings');
const { fit93 } = require('./data/rosters93fit');
const rom = require('./rom');
const read = require('./rostersRead');
const { mdrt_zip_open, mdrt_zip_close, mdrt_zip_find, mdrt_zip_read, mdrt_zip_add, mdrt_zip_finish, mdrt_zip_writer_free } = require('./zip');
const {
  ART_LOGO, ART_BANNER_W, ART_BANNER_H, ART_BANNER_SETUP, ART_BANNER_COLOURS, ART_Sprites, BANNER_BITMAPS, ROM_SIZE,
} = require('./constants');

const FROM_94 = 0, FROM_93 = 1, FROM_95 = 2;
const foreign_teams = [
  { abbr: 'LI', art: 'NYI', conference: 'east' },
  { abbr: 'NY', art: 'NYR', conference: 'east' },
  { abbr: 'TBY', art: 'TB', conference: 'west' },
  { abbr: 'MIN', art: 'DAL', conference: 'west', nickname: 'North Stars', arena: 'Met Center' },
  { abbr: 'TB', art: 'TB', conference: 'west' },
  { abbr: 'BOS', art: 'BOS', conference: 'east' },
  { abbr: 'BUF', art: 'BUF', conference: 'east' },
  { abbr: 'HFD', art: 'HFD', conference: 'east' },
  { abbr: 'MTL', art: 'MTL', conference: 'east' },
  { abbr: 'OTW', art: 'OTW', conference: 'east' },
  { abbr: 'QUE', art: 'QUE', conference: 'east' },
  { abbr: 'NJ', art: 'NJ', conference: 'east' },
  { abbr: 'PHI', art: 'PHI', conference: 'east' },
  { abbr: 'PIT', art: 'PIT', conference: 'east' },
  { abbr: 'WSH', art: 'WSH', conference: 'east' },
];

let fromSeats = null;
let fromPhoto = null;
let fromLeague = null;

function field(parts, s, last) {
  const quote = !s ? 0 : s[0] === ' ' || s[s.length - 1] === ' ' || s[0] === '#' || /[,"]/.test(s);
  let out = '';
  if (quote) out += '"';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i) & 0xff;
    if (s[i] === '"') out += '""';
    else if (s[i] === '\\') out += '\\\\';
    else if (c < 0x20 || c > 0x7e) out += `\\x${c.toString(16).toUpperCase().padStart(2, '0')}`;
    else out += s[i];
  }
  if (quote) out += '"';
  if (last !== 2) out += last ? '\n' : ',';
  parts.push(out);
}

function create(dir, name) {
  const p = path.join(dir, name);
  return { path: p, parts: [] };
}
function flush(f) {
  try { fs.writeFileSync(f.path, f.parts.join('')); return 0; }
  catch { return S.fail('cannot write %s', f.path); }
}
function make_dirs(dir) {
  try { fs.mkdirSync(dir, { recursive: true }); } catch { return S.fail('cannot make the folder %s', dir); }
  try { if (!fs.statSync(dir).isDirectory()) return S.fail('cannot make the folder %s', dir); }
  catch { return S.fail('cannot make the folder %s', dir); }
  return 0;
}

function foreign_table(s, teams) {
  for (let a = 0x200; a < 0x4000; a += 2) {
    let ok = 1;
    for (let t = 0; t < teams && ok; t++) {
      const p = rs32(s, a + 4 * t);
      ok = p && !(p & 1) && p + 16 < s.size;
      for (let k = 0; k < 6 && ok; k++) {
        const o = rs16(s, p + 2 * k);
        ok = o >= 8 && o < 0x800;
      }
    }
    if (ok) return a;
  }
  return 0;
}

function foreign_team(s, game, t, cart, T) {
  const fresh = F.newTeam();
  Object.assign(T, fresh);
  T.pl = fresh.pl; T.pal = fresh.pal; T.line = fresh.line; T.songs = fresh.songs; T.f4 = fresh.f4;
  const b = rs32(s, s.table[0] + 4 * t);
  const sr = b + rs16(s, b + 8);
  const so = rs16(s, b + rs16(s, b + 10));
  T.offense = (rs8(s, sr) >> 4) & 7;
  T.defense = rs8(s, sr) & 7;
  T.pk = rs8(s, sr + 1) >> 4;
  T.pp = rs8(s, sr + 1) & 15;
  T.home = rs8(s, sr + 2) >> 4;
  T.away = rs8(s, sr + 2) & 15;
  T.forwards = rs8(s, sr + 3) >> 4;
  const lines = game === FROM_93 ? 7 : 8;
  for (let l = 0; l < lines; l++) for (let k = 0; k < 7; k++) T.line[l + 8 - lines][k] = rs8(s, b + rs16(s, b + 6) + 8 * l + k);
  if (lines === 7) T.line[0] = T.line[1].slice();
  T.has_lines = 0xff;
  const aRef = { a: b + rs16(s, b) };
  while (rs16(s, aRef.a) !== 2 && rs16(s, aRef.a) >= 2 && T.players < S.ROSTER) {
    const P = T.pl[T.players];
    const n = rs16(s, aRef.a);
    let name = '';
    for (let i = 2; i < n && name.length < S.LEN_NAME; i++) {
      const ch = rs8(s, aRef.a + i);
      if (ch) name += String.fromCharCode(ch);
    }
    aRef.a += n;
    P.name = name;
    const numB = rs8(s, aRef.a);
    P.number = ((numB >> 4) * 10) + (numB & 15);
    for (let k = 0; k < 14; k++) P.nib[k] = (rs8(s, aRef.a + 1 + ((k / 2) | 0)) >> (k & 1 ? 0 : 4)) & 15;
    aRef.a += 8;
    T.players++;
  }
  let w = so & 0xffff;
  do { T.pl[T.goalies++].start = w >> 12; w = (w << 4) & 0xffff; } while (w !== 0 && T.goalies < 4);
  for (let i = 0; i < T.players; i++) {
    const P = T.pl[i];
    P.pos = i < T.goalies ? 'G' : i < T.goalies + T.forwards ? 'F' : 'D';
    if (game !== FROM_93) continue;
    const gk = P.pos === 'G' ? 1 : 0;
    const fit = (g, k, nib) => { const cell = fit93[g][k][nib]; return Array.isArray(cell) ? cell[0] : cell; };
    const v = new Array(14);
    for (let k = 0; k < 14; k++) v[k] = fit(gk, k, P.nib[k]);
    if (!gk) v[7] = ((fit(0, 7, P.nib[7] >> 1) << 1) | ((~P.nib[7]) & 1)) & 0xff;
    P.nib = v;
  }
  aRef.a += 2;
  const readStr = (max) => {
    const n = rs16(s, aRef.a);
    let out = '';
    for (let i = 2; i < n && out.length < max; i++) {
      const ch = rs8(s, aRef.a + i);
      if (ch) out += String.fromCharCode(ch);
    }
    aRef.a += n;
    return out;
  };
  T.city = readStr(S.LEN_CITY);
  T.abbr = readStr(S.LEN_ABBR);
  if (game !== FROM_93) { T.nickname = readStr(S.LEN_NICK); T.arena = readStr(S.LEN_ARENA); }
  let artAb = T.abbr; let conf = null; let nick = null; let arena = null;
  for (const row of foreign_teams) if (row.abbr === T.abbr) { artAb = row.art; conf = row.conference; nick = row.nickname || null; arena = row.arena || null; break; }
  T.art = t < S.CART_TEAMS ? t : 0;
  for (let c = 0; c < S.CART_TEAMS; c++) if (S.cart_abbr[c] === artAb) T.art = c;
  const A = cart[T.art];
  if (!T.nickname) T.nickname = nick || A.nickname;
  if (!T.arena) T.arena = arena || A.arena;
  T.conference = game === FROM_93 && conf ? conf : A.conference;
  if (game === FROM_93 && !conf) T.conference = 'west';
  T.songs = A.songs.slice();
  T.pal = A.pal.map((row) => row.slice());
  for (let k = 0; game === FROM_93 && k < 16; k++) {
    T.pal[S.PAL_HOME][k] = rs16(s, b + rs16(s, b + 2) + 2 * k);
    T.pal[S.PAL_AWAY][k] = rs16(s, b + rs16(s, b + 2) + 32 + 2 * k);
  }
  for (let k = 0; k < S.PALS; k++) T.has_pal[k] = 1;
  const best = [[0], new Array(7).fill(0), [0, 0]];
  const want = [1, 7, 2];
  for (let i = 0; i < T.players; i++) {
    const kind = T.pl[i].pos === 'G' ? 0 : T.pl[i].pos === 'F' ? 1 : 2;
    const r = rating_overall(rom.rom_cart, T.pl[i].nib, T.pl[i].number, kind === 0, null);
    for (let k = 0; k < want[kind]; k++) {
      if (r > best[kind][k]) {
        for (let j = want[kind] - 1; j > k; j--) best[kind][j] = best[kind][j - 1];
        best[kind][k] = r;
        break;
      }
    }
  }
  let sum = 0;
  for (let kind = 0; kind < 3; kind++) for (let k = 0; k < want[kind]; k++) sum += best[kind][k];
  T.rating = Math.floor((sum + 5) / 10);
}

function player_cell(T, i) {
  let shared = 0;
  for (let k = 0; k < T.players; k++) shared += T.pl[k].number === T.pl[i].number ? 1 : 0;
  return shared > 1 ? T.pl[i].name : String(T.pl[i].number);
}

function write_known_format(dir, T, n) {
  const d94 = [['Northeast', 'BOS BUF HFD MTL OTW PIT QUE'], ['Atlantic', 'FLA NJ NYI NYR PHI TB WSH'], ['Central', 'CHI DAL DET STL TOR WPG'], ['Pacific', 'ANH CGY EDM LA SJ VAN']];
  const d93 = [['Adams', 'BOS BUF HFD MTL OTW QUE'], ['Patrick', 'NJ NYI NYR LI NY PHI PIT WSH'], ['Norris', 'CHI DET MIN STL TB TBY TOR'], ['Smythe', 'CGY EDM LA SJ VAN WPG']];
  const d = n === 26 ? d94 : n === 24 ? d93 : null;
  if (!d) return 0;
  const div = [];
  for (let t = 0; t < n; t++) {
    div[t] = -1;
    for (let k = 0; k < 4 && div[t] < 0; k++) {
      const list = d[k][1];
      let p = list.indexOf(T[t].abbr);
      while (p >= 0) {
        const l = T[t].abbr.length;
        const edge = (p === 0 || list[p - 1] === ' ') && (!list[p + l] || list[p + l] === ' ');
        if (edge) { div[t] = k; break; }
        p = list.indexOf(T[t].abbr, p + 1);
      }
    }
    if (div[t] < 0) return 0;
  }
  const c = n === 26 ? ['Eastern', 'Western'] : ['Wales', 'Campbell'];
  const f = create(dir, 'divisions.csv');
  f.parts.push('team,division,conference\n');
  for (let k = 0; k < 4; k++) for (let t = 0; t < n; t++) if (div[t] === k) f.parts.push(`${T[t].abbr},${d[k][0]},${c[(k / 2) | 0]}\n`);
  if (flush(f) < 0) return -1;
  const ini = create(dir, 'format.ini');
  ini.parts.push(`; How the league's season and playoffs run (docs/ROSTERS.md "format.ini"); each team's division is in divisions.csv\n[season]\nname = ${n === 26 ? '1993-94' : '1992-93'} NHL\ngames = 84\novertime = tie\n\n[conferences]\n${c[0]} = ${d[0][0]}, ${d[1][0]}\n${c[1]} = ${d[2][0]}, ${d[3][0]}\n\n[playoffs]\nteams = 16\n`);
  ini.parts.push(n === 26
    ? 'division_spots = 1\nseeding = conference\ndivision_winners_first = yes\nbracket = reseed\nseries = 7,7,7,7\n'
    : 'division_spots = 4\nseeding = division\nbracket = fixed\nseries = 7,7,7,7\n');
  return flush(ini);
}

function shared_extract(s, dir) {
  const cs = F.cart_src();
  const screen = new Array(64).fill(0);
  const team = new Array(16).fill(0);
  Bld.shared_colours(s, screen, team);
  for (let i = 0; i < art.art_shared(); i++) {
    const k = art.art_shared_asset(i);
    const mine = { buf: null }; const cart = { buf: null };
    const n = art.art_shared_copy(s, i, s.asset[k], mine);
    const cn = art.art_shared_copy(cs, i, cs.asset[k], cart);
    if (!cn) return S.fail('the cartridge\'s %s cannot be read', art.art_shared_name(i));
    if (!n && s.hack) console.log(`  art/game: the hack's ${art.art_shared_name(i)} does not read: the cartridge's`);
    const own = s.hack && n && (n !== cn || !mine.buf || !cart.buf || !mine.buf.subarray(0, n).equals(cart.buf.subarray(0, n)));
    if (own) {
      const filePath = path.join(dir, 'art', 'game', `${art.art_shared_name(i)}.bin`);
      try { fs.writeFileSync(filePath, mine.buf.subarray(0, n)); }
      catch { return S.fail('cannot write %s', filePath); }
    }
    const v = { pal: new Uint16Array(64) };
    const drawn = art.art_shared_view(own ? s : cs, i, own ? s.asset[k] : cs.asset[k], screen, team, v);
    if (drawn < 0) return S.fail('%s cannot be drawn', art.art_shared_name(i));
    const png = path.join(dir, 'art', 'game', `${art.art_shared_name(i)}.png`);
    const r = art.art_save(png, v.px, v.w, v.h, v.pal, v.n, 0);
    art.art_view_free(v);
    if (r < 0) return S.fail('%s', art.art_error());
  }
  return 0;
}

function extract_from(s, foreign, dir, name) {
  const T = [];
  const cart = [];
  const seats = Array.from({ length: S.ROWS_MAX }, () => new Array(16).fill(0));
  S.clearErr();
  if (!rom.rom_cart) return S.fail('no cartridge');
  for (let t = 0; t < S.CART_TEAMS; t++) { cart[t] = F.newTeam(); F.cart_team(rom.rom_cart, t, cart[t]); }
  for (let t = 0; t < s.teams; t++) {
    T[t] = F.newTeam();
    if (foreign) {
      const src = foreign[t];
      T[t].abbr = src.abbr; T[t].city = src.city; T[t].nickname = src.nickname; T[t].arena = src.arena;
      T[t].conference = src.conference; T[t].art = src.art; T[t].rating = src.rating;
      T[t].offense = src.offense; T[t].defense = src.defense; T[t].pp = src.pp; T[t].pk = src.pk;
      T[t].home = src.home; T[t].away = src.away; T[t].songs = src.songs.slice();
      T[t].pal = src.pal.map((row) => row.slice()); T[t].has_pal = src.has_pal.slice();
      T[t].players = src.players; T[t].goalies = src.goalies; T[t].forwards = src.forwards;
      T[t].has_lines = src.has_lines; T[t].pics = src.pics; T[t].f4 = src.f4.slice();
      for (let i = 0; i < src.players; i++) F.copyPlayer(T[t].pl[i], src.pl[i]);
      for (let l = 0; l < 8; l++) T[t].line[l] = src.line[l].slice();
      for (let i = 0; i < src.pics; i++) T[t].pic[i] = { pic: src.pic[i].pic, photo: src.pic[i].photo, slot: src.pic[i].slot };
    } else F.src_team(s, t, T[t]);
    if (fromLeague) {
      const a = rs8(s, fromLeague.artteam + t);
      T[t].art = a < S.CART_TEAMS ? a : 0;
    } else if (s.hack) T[t].art = F.art_of(T[t], cart);
    for (let k = 0; k < t; k++) if (S.same_word(T[k].abbr, T[t].abbr)) return S.fail('two teams are %s (the files name teams by their abbreviations)', T[t].abbr);
  }
  let draws = foreign ? s.rows > 0 && fromSeats : F.src_draws(s, T, seats) === 0;
  if (foreign && draws) for (let r = 0; r < S.ROWS_MAX; r++) for (let k = 0; k < 16; k++) seats[r][k] = fromSeats[r][k];
  if (!draws && !foreign) console.log('  playoffs.csv: its draws are not draws of its playoff teams: left to be made from the conferences');
  if (make_dirs(dir) < 0) return -1;
  const ini = create(dir, 'rosters.ini');
  if (foreign) ini.parts.push(`# ${name}'s roster set: its teams, players, ratings (on NHL 94's scale) and lines, to change as you like.\n# Its art (logos, banners, centre ice) is each team's art team's of NHL 94 (teams.csv's art column; docs/ROSTERS.md)\n`);
  else if (s.hack) ini.parts.push(`# ${name}'s roster set, from the hack: the files beside this one are its teams, players, lines,\n# colours and art (art/: logos, banners, centre ice, photos, and in art/game the title screens,\n# rinks, sprites and the rest it has of its own), to change as you like (README.md, "Rosters")\n`);
  else ini.parts.push(`# NHL '94's roster set, from the cartridge: the files beside this one are its teams, players,\n# lines, colours, pictures and art (art/: logos, banners, centre ice, photos), to change as you\n# like (README.md, "Rosters")\n`);
  ini.parts.push(`name = ${name}\nplayoff_teams = ${s.playoff_teams}\n`);
  const cartH = read.rosters_cartridge.hiscore_at;
  let diff = 0;
  for (let i = 0; i < 2 && !diff; i++) for (let k = 0; k < 2; k++) if (s.hiscore_at[i][k] !== cartH[i][k]) diff = 1;
  if (diff) ini.parts.push(`# where the screen after the EA logo puts its two pictures (column,row): its logo, then HiScoreImg\nhiscore_screen = ${s.hiscore_at[0][0]},${s.hiscore_at[0][1]} ${s.hiscore_at[1][0]},${s.hiscore_at[1][1]}\n`);
  if (flush(ini) < 0) return -1;
  const teams = create(dir, 'teams.csv');
  teams.parts.push('team,city,nickname,arena,conference,art,rating,offense,defense,pp,pk,home,away,songs,banner\n');
  for (let t = 0; t < s.teams; t++) {
    const X = T[t];
    const row = [];
    field(row, X.abbr, 0); field(row, X.city, 0); field(row, X.nickname, 0); field(row, X.arena, 0); field(row, X.conference, 0);
    field(row, S.cart_abbr[X.art], 0);
    row.push(`${X.rating},${X.offense},${X.defense},${X.pp},${X.pk},${X.home},${X.away},${X.songs[0]} ${X.songs[1]} ${X.songs[2]} ${X.songs[3]} ${X.songs[4]} ${X.songs[5]},\n`);
    teams.parts.push(row.join(''));
  }
  if (flush(teams) < 0) return -1;
  for (let sk = 0; sk < 2; sk++) {
    const f = create(dir, sk ? 'players.csv' : 'goalies.csv');
    let head = sk ? 'team,pos,number,name' : 'team,number,name';
    for (let k = 0; k < 14; k++) head += `,${sk ? S.skater_cols[k] : S.goalie_cols[k]}`;
    f.parts.push(sk ? `${head}\n` : `${head},start\n`);
    for (let t = 0; t < s.teams; t++) {
      for (let i = sk ? T[t].goalies : 0; i < (sk ? T[t].players : T[t].goalies); i++) {
        const P = T[t].pl[i];
        const row = [];
        field(row, T[t].abbr, 0);
        if (sk) row.push(`${P.pos},`);
        row.push(`${P.number},`);
        field(row, P.name, 0);
        for (let k = 0; k < 14; k++) row.push(`${P.nib[k]}${k < 13 || !sk ? ',' : '\n'}`);
        if (!sk) row.push(`${P.start}\n`);
        f.parts.push(row.join(''));
      }
    }
    if (flush(f) < 0) return -1;
  }
  const lines = create(dir, 'lines.csv');
  lines.parts.push('team,line,G,LD,RD,LW,C,RW,X\n');
  const rest = ['OFF', 'PP1', 'PP2', 'PK1', 'PK2'];
  const restSet = [0, 4, 5, 6, 7];
  for (let t = 0; t < s.teams; t++) {
    const has4 = T[t].f4[0] | T[t].f4[1] | T[t].f4[2];
    for (let row = 0; row < 12; row++) {
      let u; let mask; let nm;
      if (row < 4) {
        if (row === 3 && !has4) continue;
        nm = `F${row + 1}`;
        if (row === 3) { u = [0, 0, 0, T[t].f4[0], T[t].f4[1], T[t].f4[2], 0]; mask = 0x38; }
        else { u = T[t].line[1 + row]; mask = 0x79; }
      } else if (row < 7) { nm = `D${row - 3}`; u = T[t].line[row - 3]; mask = 0x06; }
      else { nm = rest[row - 7]; u = T[t].line[restSet[row - 7]]; mask = 0x7f; }
      const cells = [];
      field(cells, T[t].abbr, 0);
      cells.push(nm);
      for (let k = 0; k < 7; k++) {
        const slot = (mask >> k) & 1 ? u[k] : 0;
        cells.push(',');
        if (slot && slot <= T[t].players) field(cells, player_cell(T[t], slot - 1), 2);
      }
      cells.push('\n');
      lines.parts.push(cells.join(''));
    }
  }
  if (flush(lines) < 0) return -1;
  let ownSprites = 0;
  for (let i = 0; s.hack && i < art.art_shared(); i++) {
    if (art.art_shared_asset(i) === ART_Sprites) {
      const mine = { buf: null }; const theirs = { buf: null };
      const n = art.art_shared_copy(s, i, s.asset[ART_Sprites], mine);
      const cn = art.art_shared_copy(F.cart_src(), i, S.SYM.SYM_Sprites, theirs);
      ownSprites = n && (n !== cn || !mine.buf.subarray(0, n).equals(theirs.buf.subarray(0, n))) ? 1 : 0;
    }
  }
  const colours = create(dir, 'colours.csv');
  colours.parts.push('team,palette,colours\n');
  for (let t = 0; t < s.teams; t++) {
    for (let p = 0; p < S.PALS; p++) {
      if (s.hack && (p === S.PAL_LOGO || (p <= S.PAL_AWAY && !ownSprites))) continue;
      const row = [];
      field(row, T[t].abbr, 0);
      row.push(`${S.pal_names[p]},`);
      for (let k = 0; k < 16; k++) row.push(`${T[t].pal[p][k].toString(16).toUpperCase().padStart(4, '0')}${k < 15 ? ' ' : '\n'}`);
      colours.parts.push(row.join(''));
    }
  }
  if (flush(colours) < 0) return -1;
  const named = [];
  const pics = create(dir, 'pictures.csv');
  pics.parts.push('team,number,picture\n');
  for (let t = 0; t < s.teams; t++) {
    for (let i = 0; i < T[t].pics; i++) {
      let pic = T[t].pic[i].pic >>> 0;
      if (T[t].pic[i].slot >= T[t].players) continue;
      if (T[t].pic[i].photo >= 0) {
        if (!fromPhoto) continue;
        pic = (0x80000000 | T[t].pic[i].photo) >>> 0;
      }
      let k = 0;
      while (k < named.length && named[k].pic !== pic) k++;
      if (k === named.length) {
        let nm;
        const label = (pic & 0x80000000) ? fromPhoto[pic & 0xffff].name : s.hack ? null : S.picture_name(pic);
        if (label) nm = label;
        else {
          nm = 'Card';
          const who = T[t].pl[T[t].pic[i].slot].name;
          for (let q = 0; q < who.length && nm.length < S.LEN_PHOTO - 2; q++) {
            const ch = who[q];
            if (/[A-Za-z0-9]/.test(ch)) nm += ch;
          }
          const baseLen = nm.length;
          for (let again = 2, clash = 1; clash; again++) {
            clash = 0;
            for (let j = 0; j < named.length; j++) if (named[j].name === nm) clash = 1;
            if (clash) nm = nm.slice(0, baseLen) + String(again);
          }
        }
        if (named.length === S.PHOTOS_MAX) continue;
        named.push({ pic, name: nm.slice(0, S.LEN_PHOTO) });
      }
      const row = [];
      field(row, T[t].abbr, 0);
      field(row, player_cell(T[t], T[t].pic[i].slot), 0);
      row.push(`${named[k].name}\n`);
      pics.parts.push(row.join(''));
    }
  }
  if (flush(pics) < 0) return -1;
  for (const kind of ['logos', 'banners', 'ice', 'photos', 'game']) if (make_dirs(path.join(dir, 'art', kind)) < 0) return -1;
  const first = Buffer.alloc(ART_BANNER_H * ART_BANNER_W);
  const apx = Buffer.alloc(Math.max(ART_BANNER_H * ART_BANNER_W, 16 * 8 * 16 * 8));
  const apal = new Array(ART_BANNER_COLOURS).fill(0);
  const cpal = new Array(ART_BANNER_COLOURS).fill(0);
  let same = s.hack && !fromLeague && art.art_banners(s, 0, first, apal) === 0;
  for (let t = 1; t < s.teams && same; t++) {
    same = art.art_banners(s, t, apx, apal) === 0 && apx.subarray(16 * ART_BANNER_W, 32 * ART_BANNER_W).equals(first.subarray(16 * ART_BANNER_W, 32 * ART_BANNER_W));
  }
  if (same && banner.banner_prepare(rom.rom_cart) < 0) return S.fail('the cartridge\'s team banners cannot be read');
  if (same) console.log('  banners: the setup screen\'s the same for every team (a label): each team\'s name there instead');
  for (let t = 0; t < s.teams; t++) {
    const as = foreign ? F.cart_src() : s;
    const at = foreign ? T[t].art : t;
    const wRef = { w: 0 }; const hRef = { h: 0 };
    let filePath = path.join(dir, 'art', 'logos', `${T[t].abbr.slice(0, 3)}.png`);
    if (art.art_logo(as, at, apx, apal) < 0) return S.fail('%s\'s logo cannot be read', T[t].abbr);
    if (art.art_save(filePath, apx, ART_LOGO, ART_LOGO, apal, 16, 1) < 0) return S.fail('%s', art.art_error());
    filePath = path.join(dir, 'art', 'ice', `${T[t].abbr.slice(0, 3)}.png`);
    if (art.art_ice(as, at, apx, wRef, hRef, apal) < 0) return S.fail('%s\'s centre ice cannot be read', T[t].abbr);
    if (art.art_save(filePath, apx, wRef.w, hRef.h, apal, 16, 0) < 0) return S.fail('%s', art.art_error());
    if (foreign && !S.same_word(T[t].city, cart[at].city)) continue;
    filePath = path.join(dir, 'art', 'banners', `${T[t].abbr.slice(0, 3)}.png`);
    if (fromLeague) {
      if (art.art_banners(s, rs8(s, fromLeague.blockrow + t), apx, apal) < 0) return S.fail('%s\'s banners cannot be read', T[t].abbr);
      const tiles = rs32(s, fromLeague.bannertiles + 4 * t);
      const tp = s.table[1] + 64 * t;
      for (let y = 0; tiles && y < 16; y++) for (let x = 0; x < ART_BANNER_W; x++) {
        const b = rs8(s, tiles + 32 * (Math.floor(y / 8) * 11 + Math.floor(x / 8)) + 4 * (y % 8) + Math.floor((x % 8) / 2));
        apx[(16 + y) * ART_BANNER_W + x] = ART_BANNER_SETUP + (x & 1 ? b & 15 : b >> 4);
      }
      apal[ART_BANNER_SETUP + 1] = rs16(s, tp + 2); apal[ART_BANNER_SETUP + 2] = rs16(s, tp + 4);
      apal[ART_BANNER_SETUP + 3] = rs16(s, tp + 0x26); apal[ART_BANNER_SETUP + 4] = rs16(s, tp + 0x28);
    } else if (art.art_banners(as, at, apx, apal) < 0) return S.fail('%s\'s banners cannot be read', T[t].abbr);
    if (same) {
      const label = Array.from({ length: 16 }, () => new Array(88).fill(0));
      const text = T[t].city.replace(/[a-z]/g, (ch) => ch.toUpperCase());
      const why = { write(msg) { this.msg = msg; }, length: 120, msg: '' };
      banner.banner_pixels(BANNER_BITMAPS, T[t].art, banner.banner_check(text, why) === 0 ? text : null, label);
      for (let y = 0; y < 16; y++) for (let x = 0; x < ART_BANNER_W; x++) apx[(16 + y) * ART_BANNER_W + x] = ART_BANNER_SETUP + label[y][x];
      if (art.art_banners(F.cart_src(), T[t].art, first, cpal) < 0) return S.fail('the cartridge\'s team banners cannot be read');
      for (let k = 0; k < 16; k++) if (k < 1 || k > 4) apal[ART_BANNER_SETUP + k] = cpal[ART_BANNER_SETUP + k];
    }
    if (art.art_save(filePath, apx, ART_BANNER_W, ART_BANNER_H, apal, ART_BANNER_COLOURS, 0) < 0) return S.fail('%s', art.art_error());
  }
  if (!foreign && shared_extract(s, dir) < 0) return -1;
  for (let k = 0; k < named.length; k++) {
    const px = Buffer.alloc(ART_LOGO * ART_LOGO);
    const pal = new Array(16).fill(0);
    art.art_photo_palette(s, pal);
    const filePath = path.join(dir, 'art', 'photos', `${named[k].name.slice(0, 40)}.png`);
    if (named[k].pic & 0x80000000) fromPhoto[named[k].pic & 0xffff].px.copy(px);
    else if (art.art_photo(s, named[k].pic, px) < 0) return S.fail('the photo %s cannot be read', named[k].name);
    if (art.art_save(filePath, px, ART_LOGO, ART_LOGO, pal, 16, 0) < 0) return S.fail('%s', art.art_error());
  }
  const po = path.join(dir, 'playoffs.csv');
  try { fs.unlinkSync(po); } catch { /* absent */ }
  if (draws) {
    const f = create(dir, 'playoffs.csv');
    let head = '';
    for (let k = 1; k <= 16; k++) head += `${k}${k < 16 ? ',' : '\n'}`;
    f.parts.push(head);
    for (let r = 0; r < s.rows; r++) {
      const row = [];
      for (let k = 0; k < 16; k++) field(row, T[seats[r][k]].abbr, k === 15);
      f.parts.push(row.join(''));
    }
    if (flush(f) < 0) return -1;
  }
  if (!fromLeague && write_known_format(dir, T, s.playoff_teams) < 0) return -1;
  return 0;
}

function rosters_extract(s, dir, name) { return extract_from(s, null, dir, name); }

function rosters_export(dir) {
  S.clearErr();
  if (!rom.rom_cart) return S.fail('no cartridge');
  const s = {};
  romsrc_cartridge(s, rom.rom_cart);
  return rosters_extract(s, dir, "NHL '94 (from the cartridge)");
}

function pictureRows(text, max) {
  const key = [];
  const name = [];
  const s = String(text || '');
  let i = 0;
  while (i < s.length && key.length < max) {
    let e = s.indexOf('\n', i);
    if (e < 0) e = s.length;
    const l = s.slice(i, e);
    i = e < s.length ? e + 1 : s.length;
    if (!l || l[0] === '#' || l.startsWith('team,')) continue;
    const c1 = l.indexOf(',');
    if (c1 < 0) continue;
    const c2 = l.indexOf(',', c1 + 1);
    if (c2 < 0 || c2 >= 48) continue;
    let nm = '';
    for (let q = c2 + 1; q < l.length && l[q] !== '\r' && nm.length < S.LEN_PHOTO; q++) nm += l[q];
    if (!nm) continue;
    key.push(l.slice(0, c2));
    name.push(nm);
  }
  return { key, name };
}

function league_files(romBytes, size, dir) {
  const magic = 'NHL94LEAGUEFILES';
  let at = 0;
  for (let p = ROM_SIZE; p + magic.length + 6 <= size; p += 2) {
    if (romBytes[p] === 0x4e && romBytes.subarray(p, p + magic.length).toString('latin1') === magic) { at = p; break; }
  }
  if (!at) { console.log('  the ROM keeps no league files (built with LEAGUE_FILES=none, or before they were kept): names, positions, conferences and PC jerseys are what its tables say'); return 0; }
  const version = (romBytes[at + magic.length] << 8) | romBytes[at + magic.length + 1];
  const len = ((romBytes[at + magic.length + 2] << 24) | (romBytes[at + magic.length + 3] << 16)
    | (romBytes[at + magic.length + 4] << 8) | romBytes[at + magic.length + 5]) >>> 0;
  if (!len) { console.log('  the ROM keeps no league files (built with LEAGUE_FILES=none)'); return 0; }
  if (version > 1) { console.log(`  its league files are a newer version (${version}; this reads up to 1): left out, update the tools`); return 0; }
  if (at + magic.length + 6 + len > size) return S.fail('its league files are cut short');
  const z = {};
  const why = { buf: [''] };
  if (mdrt_zip_open(z, romBytes.subarray(at + magic.length + 6, at + magic.length + 6 + len), len, why, 200) < 0) return S.fail('its league files: %s', why.buf[0]);
  let files = 0;
  for (let i = 0; i < z.count; i++) {
    const nm = z.entry[i].name;
    if (nm.includes('/') || (nm !== 'rosters.ini' && nm !== 'format.ini' && !nm.endsWith('.csv'))) continue;
    const outRef = [null];
    const n = mdrt_zip_read(z, i, outRef);
    if (n < 0) { mdrt_zip_close(z); return S.fail('its league files: %s does not read', nm); }
    if (nm === 'pictures.csv') {
      const was = F.file_bytes(path.join(dir, 'pictures.csv'), 4 << 20);
      const ng = was.n > 0 ? pictureRows(was.b.subarray(0, was.n).toString('latin1'), S.PHOTOS_MAX * 2) : { key: [], name: [] };
      const nz = pictureRows(outRef[0].subarray(0, n).toString('latin1'), S.PHOTOS_MAX * 2);
      for (let a = 0; a < nz.key.length; a++) {
        for (let j = 0; j < ng.key.length; j++) {
          if (nz.key[a] !== ng.key[j] || nz.name[a] === ng.name[j]) continue;
          const from = path.join(dir, 'art', 'photos', `${ng.name[j].slice(0, 40)}.png`);
          const to = path.join(dir, 'art', 'photos', `${nz.name[a].slice(0, 40)}.png`);
          const px = F.file_bytes(from, 1 << 20);
          if (px.n > 0 && px.b) { try { fs.writeFileSync(to, px.b.subarray(0, px.n)); } catch { /* the C writer ignores a failed copy */ } }
          break;
        }
      }
      for (let j = 0; j < ng.name.length; j++) {
        let kept = 0;
        for (let a = 0; a < nz.name.length && !kept; a++) kept = nz.name[a] === ng.name[j] ? 1 : 0;
        if (!kept) { try { fs.unlinkSync(path.join(dir, 'art', 'photos', `${ng.name[j].slice(0, 40)}.png`)); } catch { /* none */ } }
      }
    }
    const filePath = path.join(dir, nm);
    try { fs.writeFileSync(filePath, outRef[0].subarray(0, n)); }
    catch { mdrt_zip_close(z); return S.fail('cannot write %s', filePath); }
    files++;
  }
  if (mdrt_zip_find(z, 'playoffs.csv') < 0) { try { fs.unlinkSync(path.join(dir, 'playoffs.csv')); } catch { /* none */ } }
  mdrt_zip_close(z);
  console.log(`  ${files} of the league's own files, as it was built from`);
  return 0;
}

function emptyLeague() {
  return { at: 0, version: 0, season: 0, first_team: [0, 0], first_y: 0, first_m: 0, first_d: 0, names: 0, blockrow: 0, artteam: 0, blocktiles: 0, bannertiles: 0, sched: 0, sched_end: 0, cal: 0, groups: 0, name: '' };
}

function rosters_export_from(from, dir) {
  S.clearErr();
  if (!rom.rom_cart) return S.fail('no cartridge');
  if (!from || from === 'cartridge' || from === 'nhl94') return rosters_export(dir);
  for (let k = 0; k < S.ROSTERS_BUILTINS; k++) {
    if (from === S.builtin[k].list) {
      const L = F.newFolder();
      if (F.builtin_folder(L, k) < 0) return -1;
      const s = {};
      romsrc_cartridge(s, rom.rom_cart);
      s.teams = L.teams; s.playoff_teams = L.playoff_teams; s.rows = L.rows;
      fromSeats = L.seats; fromPhoto = L.photo;
      const r = extract_from(s, L.t, dir, S.builtin[k].name);
      fromSeats = null; fromPhoto = null;
      return r;
    }
  }
  let buf;
  try { buf = fs.readFileSync(from); } catch { return S.fail('%s: none (--from takes cartridge, sega-cd, 1993-94-opening, 1993-94-deadline or a ROM file)', from); }
  if (buf.length > 0x400000) buf = buf.subarray(0, 0x400000);
  let head = '';
  if (buf.length > 0x180) head = buf.subarray(0x120, 0x180).toString('latin1').toUpperCase();
  const game = head.includes('NHLPA') && head.includes('93') ? FROM_93 : head.includes('95') ? FROM_95 : FROM_94;
  if (head.includes('96') || head.includes('97')) return S.fail('%s: NHL \'96 and \'97 keep their rosters another way; --from reads NHLPA 93, NHL 94, its hacks and NHL 95', from);
  if (game === FROM_94) {
    const s = {};
    const why = [''];
    const d = emptyLeague();
    const lg = romsrc_league(s, d, buf, buf.length, why);
    if (lg < 0) return S.fail('%s: %s', from, why[0]);
    if (lg) {
      fromLeague = d;
      let r = rosters_extract(s, dir, d.name || from);
      fromLeague = null;
      if (!r) r = league_files(buf, buf.length, dir);
      return r;
    }
    if (romsrc_hack(s, buf, buf.length, rom.rom_cart, why) < 0) return S.fail('%s: %s', from, why[0]);
    const slash = Math.max(from.lastIndexOf('/'), from.lastIndexOf('\\'));
    return rosters_extract(s, dir, slash >= 0 ? from.slice(slash + 1) : from);
  }
  const s = {};
  romsrc_cartridge(s, rom.rom_cart);
  s.b = buf; s.size = buf.length;
  const teams = game === FROM_93 ? 26 : 28;
  s.table[0] = foreign_table(s, teams);
  if (!s.table[0]) return S.fail('%s: its team table is not where the series keeps it', from);
  const T = []; const cart = [];
  for (let t = 0; t < S.CART_TEAMS; t++) { cart[t] = F.newTeam(); F.cart_team(rom.rom_cart, t, cart[t]); }
  let clubs = teams;
  for (let t = 0; t < teams; t++) {
    T[t] = F.newTeam();
    foreign_team(s, game, t, cart, T[t]);
    if (T[t].players < 10 || T[t].goalies < 1) return S.fail('%s: team %d does not read as a team', from, t + 1);
    if (T[t].abbr === 'ASE' && clubs === teams) clubs = t;
  }
  s.teams = teams; s.playoff_teams = clubs; s.rows = 0;
  const what = game === FROM_93 ? "NHLPA Hockey '93" : "NHL '95";
  return extract_from(s, T, dir, `${what} (from the cartridge)`);
}

function pack_files(dir, w) {
  const files = ['rosters.ini', 'teams.csv', 'goalies.csv', 'players.csv', 'lines.csv', 'colours.csv', 'pictures.csv', 'playoffs.csv', 'pcjerseys.csv', 'divisions.csv', 'schedule.csv', 'format.ini'];
  const kinds = ['logos', 'banners', 'ice', 'photos', 'game'];
  let count = 0;
  for (const name of files) {
    const filePath = path.join(dir, name);
    const got = F.file_bytes(filePath, 4 << 20);
    if (got.n < 0) return -1;
    if (!got.b) continue;
    if (mdrt_zip_add(w, name, got.b, got.n) < 0) return S.fail('%s cannot be packed', filePath);
    count++;
  }
  for (const kind of kinds) {
    const folder = path.join(dir, 'art', kind);
    let names = [];
    try { names = fs.readdirSync(folder); } catch { names = []; }
    for (const name of names) {
      if (name[0] === '.') continue;
      const low = name.slice(-4).toLowerCase();
      if (low !== '.png' && low !== '.bin') continue;
      const rel = `art/${kind}/${name}`;
      const filePath = path.join(dir, rel);
      const got = F.file_bytes(filePath, 16 << 20);
      if (got.n < 0 || !got.b) return got.n < 0 ? -1 : S.fail('%s cannot be read', filePath);
      if (mdrt_zip_add(w, rel, got.b, got.n) < 0) return S.fail('%s cannot be packed (its name: letters, digits, . _ - only)', filePath);
      count++;
    }
  }
  return count;
}

function rosters_pack(dir, zipPath) {
  S.clearErr();
  if (S.is_package(dir)) return S.fail('%s is a package already', dir);
  if (!S.is_package(zipPath)) return S.fail('%s: a package\'s name ends in .zip', zipPath);
  const built = Bld.build_dir(dir);
  if (!built.B) return -1;
  const hash = built.B.hash;
  const name = built.name;
  const w = { file: null, count: 0, cap: 0 };
  const count = pack_files(dir, w);
  if (count < 0) { mdrt_zip_writer_free(w); return -1; }
  const outRef = [null];
  const n = mdrt_zip_finish(w, outRef);
  if (!n) return S.fail('%s cannot be made', zipPath);
  try { fs.writeFileSync(zipPath, outRef[0]); }
  catch { return S.fail('cannot write %s', zipPath); }
  const again = Bld.build_dir(zipPath);
  if (!again.B) return -1;
  if (again.B.hash !== hash) return S.fail('%s builds another roster set than %s', zipPath, dir);
  const packHash = S.fnv64(S.FNV_OFF, outRef[0], n);
  console.log(`${zipPath}: ${name}, ${count} files, ${(n + 1023) >> 10} KB; the package's checksum ${packHash.toString(16).padStart(16, '0')}, its roster set's ${hash.toString(16).padStart(16, '0')}`);
  return 0;
}

module.exports = { rosters_export, rosters_export_from, rosters_extract, rosters_pack, extract_from };
