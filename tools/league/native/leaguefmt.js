'use strict';
/** League format.ini + divisions.csv as SeasonFormat bytes (C-Port mods/season/leaguefmt.c). */
const fs = require('fs');
const path = require('path');
const {
  SF_TEAMS, SF_LAST, SF_DIVISIONS, SF_CONFDIVS, SF_SEEDING, SF_SPOTS, SF_WINNERS_FIRST, SF_RESEED, SF_GAMES,
  SF_CONFERENCES, SF_WINS, SF_GROUPS, SF_TITLES, SF_TITLE_ROOM, SF_OVERTIME, SF_BYTES, SF_MAX_DIVISIONS,
} = require('./constants.js');

const MAX_CONF = 2;
const MAX_DIV_CONF = 3;
const MAX_DIV_TEAMS = 8;
const NAME = 32;

function trim(s) {
  let e = s.length;
  while (e > 0 && /\s/.test(s[e - 1])) e--;
  let b = 0;
  while (b < e && /\s/.test(s[b])) b++;
  return s.slice(b, e);
}

function same(a, b) {
  for (let i = 0; a[i] && b[i]; i++) if (a[i].toLowerCase() !== b[i].toLowerCase()) return false;
  return !a && !b || (a.length === 0 && b.length === 0) || (!a[a.length - 1] && !b[b.length - 1] && a.length === b.length);
}

/** case-insensitive string compare for full strings */
function sameStr(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i].toLowerCase() !== b[i].toLowerCase()) return false;
  return true;
}

function title(out, off, conf, div) {
  let c = conf.length <= 9 ? `${conf} CONFERENCE` : conf.slice(0, 20);
  let d = div.length <= 9 ? `${div} DIV.` : div.slice(0, 14);
  c = c.toUpperCase();
  d = d.toUpperCase();
  let k = 2;
  out[off + k++] = 0xff; out[off + k++] = 3; out[off + k++] = 6;
  for (let i = 0; i < 20; i++) out[off + k++] = i < c.length ? c.charCodeAt(i) : 32;
  out[off + k++] = 0xff; out[off + k++] = 0x17; out[off + k++] = 6;
  for (let i = 0; i < 14; i++) out[off + k++] = i < d.length ? d.charCodeAt(i) : 32;
  if (k & 1) out[off + k++] = 0;
  out[off] = (k >> 8) & 0xff;
  out[off + 1] = k & 0xff;
  return k;
}

function readLines(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return fs.readFileSync(filePath, 'utf8').replace(/\r/g, '').split('\n');
}

/**
 * @param {string} dir
 * @param {number} teams
 * @param {(ab: string) => number} teamOf
 * @param {Uint8Array|Buffer} out
 * @param {{ conf: string[], div: string[], div_conf: number[] }|null} names
 * @param {{ buf?: string[], push?: (s: string) => void }} why
 * @returns {number} 1 ok, 0 no format files, -1 error
 */
function league_format_names(dir, teams, teamOf, out, names, why) {
  const whyArr = why.buf || [];
  const setWhy = (msg) => { if (why.push) why.push(msg); else if (why.buf) { whyArr[0] = msg; } };
  const BAD = (fmt, ...args) => {
    const msg = typeof fmt === 'string' ? args.length ? require('util').format(fmt, ...args) : fmt : String(fmt);
    setWhy(msg);
    return -1;
  };

  /** @type {{ conf: string[], confs: number, div: { name: string, conf: number, n: number, team: number[] }[], divs: number, games: number, overtime: number, spots: number, seeding: number, winners_first: number, reseed: number, series: number[] }} */
  const F = {
    conf: ['', ''], confs: 0, div: [], divs: 0,
    games: 82, overtime: 0, spots: 3, seeding: 1, winners_first: 1, reseed: 0, series: [7, 7, 7, 7],
  };

  if (teams < 2 || teams > 32) return BAD('%d teams in the season: 2 to 32', teams);

  const fiPath = path.join(dir, 'format.ini');
  const fdPath = path.join(dir, 'divisions.csv');
  const fiLines = readLines(fiPath);
  const fdLines = readLines(fdPath);
  if (!fiLines && !fdLines) return 0;

  function div_of(f, name) {
    for (let d = 0; d < f.divs; d++) if (sameStr(f.div[d].name, name)) return d;
    return -1;
  }

  let named = 0;
  let seedingInvalid = false;
  let reseedInvalid = false;
  if (fiLines) {
    let sec = '';
    for (const raw of fiLines) {
      let p = trim(raw);
      if (!p || p[0] === ';' || p[0] === '#') continue;
      if (p[0] === '[') {
        const e = p.indexOf(']');
        sec = e >= 0 ? trim(p.slice(1, e)).toLowerCase() : '';
        continue;
      }
      const eq = p.indexOf('=');
      if (eq < 0) continue;
      let k = trim(p.slice(0, eq));
      let v = p.slice(eq + 1);
      const cm = v.search(/[;#]/);
      if (cm >= 0) v = v.slice(0, cm);
      v = trim(v);
      if (sameStr(sec, 'season')) {
        if (sameStr(k, 'games')) {
          F.games = parseInt(v, 10);
          if (F.games < 1 || F.games > 120) return BAD('format.ini: games %s: 1 to 120', v);
        } else if (sameStr(k, 'overtime')) {
          if (sameStr(v, 'tie')) F.overtime = 0;
          else if (sameStr(v, 'tie-otl')) F.overtime = 1;
          else if (sameStr(v, 'shootout')) F.overtime = 2;
          else return BAD('format.ini: overtime %s: tie, tie-otl or shootout', v);
        }
      } else if (sameStr(sec, 'playoffs')) {
        if (sameStr(k, 'teams') && v !== '16') return BAD('format.ini: playoffs teams %s: 16', v);
        else if (sameStr(k, 'division_spots')) F.spots = parseInt(v, 10);
        else if (sameStr(k, 'seeding')) {
          if (sameStr(v, 'conference')) F.seeding = 0;
          else if (sameStr(v, 'division')) F.seeding = 1;
          else if (sameStr(v, 'league')) F.seeding = 2;
          else seedingInvalid = true;
        } else if (sameStr(k, 'division_winners_first')) {
          F.winners_first = /^(yes|1|true|on)$/i.test(v) ? 1 : 0;
        } else if (sameStr(k, 'bracket')) {
          if (sameStr(v, 'reseed')) F.reseed = 1;
          else if (sameStr(v, 'fixed')) F.reseed = 0;
          else reseedInvalid = true;
        } else if (sameStr(k, 'series')) {
          const parts = v.split(/[,\s\t]+/).filter(Boolean);
          if (parts.length !== 4) return BAD('format.ini: series: 4 numbers, rounds 1 to 4');
          for (let r = 0; r < 4; r++) F.series[r] = parseInt(parts[r], 10);
        }
      } else if (sameStr(sec, 'conferences')) {
        let c = -1;
        for (let i = 0; i < F.confs; i++) if (sameStr(F.conf[i], k)) { c = i; break; }
        if (c < 0) {
          if (F.confs === MAX_CONF) return BAD('format.ini: more than %d conferences', MAX_CONF);
          F.conf[F.confs] = k;
          c = F.confs++;
        }
        for (const t of v.split(',')) {
          const nm = trim(t);
          if (!nm) continue;
          if (div_of(F, nm) >= 0 || F.divs === SF_MAX_DIVISIONS) return BAD('format.ini: division %s twice, or more than %d', nm, SF_MAX_DIVISIONS);
          F.div[F.divs] = { name: nm, conf: c, n: 0, team: [] };
          F.divs++;
          named = 1;
        }
      }
    }
  }

  if (seedingInvalid) return BAD('format.ini: seeding: conference, division or league');
  if (reseedInvalid) return BAD('format.ini: bracket: fixed or reseed');
  for (let r = 0; r < 4; r++) {
    if (![1, 3, 5, 7].includes(F.series[r])) return BAD('format.ini: series: each 1, 3, 5 or 7');
  }
  if (![1, 7].includes(F.series[3])) return BAD('format.ini: the final (round 4): best of 7 or 1');
  if (!fdLines) return BAD('divisions.csv: none (each team\'s division)');

  const placed = new Array(64).fill(0);
  let kt = -1; let kd = -1; let kc = -1; let first = 1;
  for (const raw of fdLines) {
    const line = raw.replace(/\r/g, '').split(/[\r\n]/)[0];
    if (!line || line[0] === '#') continue;
    const cells = [];
    let nc = 0;
    for (let p = line; nc < 8;) {
      cells[nc++] = p;
      const e = p.indexOf(',');
      if (e < 0) break;
      cells[nc - 1] = p.slice(0, e);
      p = p.slice(e + 1);
    }
    for (let i = 0; i < nc; i++) {
      cells[i] = trim(cells[i]);
      if (cells[i].length >= 2 && cells[i][0] === '"' && cells[i][cells[i].length - 1] === '"')
        cells[i] = cells[i].slice(1, -1);
    }
    if (first) {
      first = 0;
      for (let i = 0; i < nc; i++) {
        if (sameStr(cells[i], 'team')) kt = i;
        else if (sameStr(cells[i], 'division')) kd = i;
        else if (sameStr(cells[i], 'conference')) kc = i;
      }
      if (kt < 0 || kd < 0) return BAD('divisions.csv: no team or division column');
      continue;
    }
    if (kt >= nc || kd >= nc || !cells[kt]) continue;
    const t = teamOf(cells[kt]);
    if (t < 0) return BAD('divisions.csv: no team %s', cells[kt]);
    if (t >= teams) return BAD('divisions.csv: %s is not one of the %d teams in the season', cells[kt], teams);
    if (placed[t]++) return BAD('divisions.csv: %s twice', cells[kt]);
    let d = div_of(F, cells[kd]);
    if (d < 0) {
      if (named) return BAD('divisions.csv: %s: division %s is not in format.ini\'s [conferences]', cells[kt], cells[kd]);
      if (F.divs === SF_MAX_DIVISIONS) return BAD('divisions.csv: more than %d divisions', SF_MAX_DIVISIONS);
      let cn = kc >= 0 && kc < nc && cells[kc] ? cells[kc] : 'League';
      if (sameStr(cn, 'west')) cn = 'Western';
      else if (sameStr(cn, 'east')) cn = 'Eastern';
      let c = -1;
      for (let i = 0; i < F.confs; i++) if (sameStr(F.conf[i], cn)) { c = i; break; }
      if (c < 0) {
        if (F.confs === MAX_CONF) return BAD('divisions.csv: more than %d conferences', MAX_CONF);
        F.conf[F.confs] = cn;
        c = F.confs++;
      }
      d = F.divs++;
      F.div[d] = { name: cells[kd], conf: c, n: 0, team: [] };
    }
    if (F.div[d].n === MAX_DIV_TEAMS) return BAD('divisions.csv: division %s has more than %d teams', F.div[d].name, MAX_DIV_TEAMS);
    F.div[d].team[F.div[d].n++] = t;
  }

  for (let t = 0; t < teams; t++) if (!placed[t]) return BAD('divisions.csv: team %d (one of the %d in the season) is in no division', t + 1, teams);

  const per = [0, 0];
  const confTeams = [0, 0];
  for (let d = 0; d < F.divs; d++) {
    if (F.div[d].n < 2) return BAD('division %s has %d teams: 2 at least', F.div[d].name, F.div[d].n);
    if (F.div[d].name.length > 14) return BAD('division %s: more than 14 letters', F.div[d].name);
    per[F.div[d].conf]++;
    confTeams[F.div[d].conf] += F.div[d].n;
  }
  for (let c = 0; c < F.confs; c++) {
    if (!per[c]) return BAD('conference %s has no divisions', F.conf[c]);
    if (per[c] > MAX_DIV_CONF) return BAD('conference %s has %d divisions: %d at most', F.conf[c], per[c], MAX_DIV_CONF);
    if (F.conf[c].length > 20) return BAD('conference %s: more than 20 letters', F.conf[c]);
  }
  if (F.seeding !== 2) {
    if (F.confs !== 2) return BAD('seeding %s needs 2 conferences (1: seeding league)', F.seeding ? 'division' : 'conference');
    for (let c = 0; c < F.confs; c++) {
      if (confTeams[c] < 8) return BAD('conference %s has %d teams: its 8 playoff places need 8', F.conf[c], confTeams[c]);
      if (F.spots * per[c] > 8 || F.spots < 0) return BAD('division_spots %d: %s\'s divisions would take more than its 8 places', F.spots, F.conf[c]);
    }
  } else if (teams < 16) return BAD('%d teams in the season: 16 playoff places need more', teams);
  if (F.seeding === 1) {
    if (per[0] !== 2 || per[1] !== 2) return BAD('seeding division needs 2 conferences of 2 divisions');
    if (F.spots !== 3 && F.spots !== 4) return BAD('seeding division: division_spots 3 or 4');
    F.reseed = 0;
  }

  out.fill(0);
  if (names) {
    names.conf = ['', ''];
    names.div = [];
    names.div_conf = [];
  }
  out[SF_TEAMS] = teams;
  out[SF_LAST] = teams - 1;
  out[SF_DIVISIONS] = F.divs;
  out[SF_CONFDIVS] = per[0];
  out[SF_SEEDING] = F.seeding;
  out[SF_SPOTS] = F.spots;
  out[SF_WINNERS_FIRST] = F.winners_first ? 1 : 0;
  out[SF_RESEED] = F.reseed;
  out[SF_GAMES] = F.games;
  out[SF_CONFERENCES] = F.confs;
  out[SF_OVERTIME] = F.overtime;
  for (let r = 0; r < 4; r++) out[SF_WINS + r] = (F.series[r] + 1) >> 1;

  let g = 0;
  for (let c = 0; c < F.confs; c++) {
    for (let d = 0; d < F.divs; d++) {
      if (F.div[d].conf !== c) continue;
      const o = SF_GROUPS + 9 * g;
      out[o] = F.div[d].n;
      for (let i = 0; i < F.div[d].n; i++) out[o + 1 + i] = F.div[d].team[i];
      title(out, SF_TITLES + SF_TITLE_ROOM * g, F.conf[c], F.div[d].name);
      if (names) {
        names.div[g] = F.div[d].name;
        names.div_conf[g] = c;
        if (!names.conf[c]) names.conf[c] = F.conf[c];
      }
      g++;
    }
  }
  return 1;
}

/**
 * @param {string} dir
 * @param {number} teams
 * @param {(ab: string) => number} teamOf
 * @param {Uint8Array|Buffer} out length SF_BYTES
 * @param {string[]} whyBuf single-element array for error message
 */
function league_format(dir, teams, teamOf, out, whyBuf, whySize) {
  const why = whyBuf || (whySize ? { buf: [''] } : { buf: [''] });
  if (Array.isArray(whyBuf)) {
    const ret = league_format_names(dir, teams, teamOf, out, null, {
      push(msg) { if (whySize) whyBuf[0] = String(msg).slice(0, whySize - 1); },
    });
    return ret;
  }
  return league_format_names(dir, teams, teamOf, out, null, why);
}

function rulesRead(dir) {
  const out = { dots: 0, hybrid: 0, rink: -1, arenas: -1, lines: -1, ot: 0 };
  if (!dir) return out;
  const lines = readLines(path.join(dir, 'format.ini'));
  if (!lines) return out;
  let sec = '';
  for (const raw of lines) {
    let p = trim(raw);
    if (!p || p[0] === ';' || p[0] === '#') continue;
    if (p[0] === '[') {
      const e = p.indexOf(']');
      sec = e >= 0 ? trim(p.slice(1, e)).toLowerCase() : '';
      continue;
    }
    const eq = p.indexOf('=');
    if (eq < 0 || sec !== 'rules') continue;
    const k = trim(p.slice(0, eq));
    let v = p.slice(eq + 1);
    const cm = v.search(/[;#]/);
    if (cm >= 0) v = v.slice(0, cm);
    v = trim(v);
    if (sameStr(k, 'faceoff_dots')) out.dots = /^(1|yes|true|on)$/i.test(v) ? 1 : 0;
    else if (sameStr(k, 'icing')) out.hybrid = sameStr(v, 'hybrid') ? 1 : 0;
    else if (sameStr(k, 'rink')) {
      if (sameStr(v, 'modern')) out.rink = 2;
      else if (sameStr(v, 'solid')) out.rink = 1;
      else if (sameStr(v, 'cartridge')) out.rink = 0;
    } else if (sameStr(k, 'arenas')) {
      if (/^(1|yes|true|on)$/i.test(v)) out.arenas = 1;
      else if (/^(0|no|false|off)$/i.test(v)) out.arenas = 0;
    } else if (sameStr(k, 'lines')) {
      if (v === '4') out.lines = 1;
      else if (v === '3') out.lines = 0;
    } else if (sameStr(k, 'overtime_skaters')) {
      if (v === '3') out.ot = 2;
      else if (v === '4') out.ot = 1;
    }
  }
  return out;
}

function league_rules(dir, dots, hybrid) {
  const r = rulesRead(dir);
  dots[0] = r.dots;
  hybrid[0] = r.hybrid;
}

function league_rules_more(dir, rink, arenas, lines) {
  const r = rulesRead(dir);
  rink[0] = r.rink;
  arenas[0] = r.arenas;
  lines[0] = r.lines;
}

function league_rules_ot(dir) {
  return rulesRead(dir).ot;
}

module.exports = {
  league_format,
  league_format_names,
  league_rules,
  league_rules_more,
  league_rules_ot,
  SF_BYTES,
  SF_TEAMS,
  SF_GROUPS,
};