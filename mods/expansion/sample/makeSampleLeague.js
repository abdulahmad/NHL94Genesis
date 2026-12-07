#!/usr/bin/env node
// A sample league for the expansion mod, made from nothing but this script: 32 made-up teams with made-up players, four
// divisions and an 84-game schedule. It shows what a roster set holds and lets you build an expansion ROM in two
// commands, before you make a league of your own. No real team, player or rating is in it; its logos and colours are
// the cartridge's own (each team names an "art" team of the cartridge's), read from your ROM when the league is built.
//
//   node mods/expansion/sample/makeSampleLeague.js            (or: npm run league:sample)
//
// It writes
//   output/league-sample/set/      the roster set: rosters.ini, teams.csv, goalies.csv, players.csv, divisions.csv,
//                                  schedule.csv (the C port's format: NHL94Genesis-C-Port docs/ROSTERS.md)
//   output/league-sample/league/   league.inc, league.bin and league.rel: the set as cartridge tables, written by the
//                                  C port's build/romleague (when the port is found beside this repo, or PORT_DIR)
// and prints the build command. To make your own league, copy output/league-sample/set/, change it, and run
//   node mods/expansion/sample/makeSampleLeague.js --set path/to/your/set
// which skips writing the sample and only turns your set into league.inc / league.bin.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { romPath } = require('../../../tools/roms');

const ROOT = path.join(__dirname, '..', '..', '..');
const OUT = path.join(ROOT, 'output', 'league-sample');
const args = process.argv.slice(2);
const own = args.indexOf('--set') >= 0 ? path.resolve(args[args.indexOf('--set') + 1]) : null;
const SET = own || path.join(OUT, 'set');
const LEAGUE = path.join(OUT, 'league');

// ---- a small random generator with a fixed seed, so the sample is the same every time ----
let seed = 94;
const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
const pick = (a) => a[rnd(a.length)];

// ---- the teams: [abbreviation, city, nickname, arena, the cartridge team whose art it shows] ----
// Four divisions of eight. romleague's season tables name them as the season's standings do: Pacific and Central
// (the west), Atlantic and Metropolitan (the east).
const DIVISIONS = [
    ['Pacific', 'west', [
        ['HBR', 'Harbor City', 'Gulls', 'Gull Pier Arena', 'SJ'], ['RDG', 'Red Ridge', 'Rams', 'Ridge Centre', 'CGY'],
        ['SNV', 'Sun Valley', 'Comets', 'Valley Dome', 'LA'], ['PNC', 'Pine Coast', 'Otters', 'Coastline Arena', 'VAN'],
        ['GLD', 'Goldfield', 'Miners', 'Miners Hall', 'EDM'], ['CDR', 'Cedar Falls', 'Lumberjacks', 'Falls Gardens', 'ANH'],
        ['DST', 'Dustin', 'Coyotes', 'Mesa Arena', 'DAL'], ['BAY', 'Baypoint', 'Pelicans', 'Bayfront Centre', 'TB']]],
    ['Central', 'west', [
        ['IRV', 'Ironvale', 'Foxes', 'Foundry Arena', 'CHI'], ['PRA', 'Prairie', 'Bison', 'Prairie Centre', 'WPG'],
        ['LKS', 'Lakeside', 'Pike', 'Lakeside Coliseum', 'STL'], ['MDW', 'Meadowbrook', 'Hornets', 'Brook Arena', 'MTL'],
        ['STN', 'Stoneport', 'Gargoyles', 'Granite Hall', 'DET'], ['RVR', 'Riverbend', 'Paddlers', 'Bend Arena', 'TOR'],
        ['NRT', 'North Tundra', 'Wolves', 'Tundra Dome', 'QUE'], ['KST', 'Kestrel', 'Hawks', 'Kestrel Centre', 'BUF']]],
    ['Atlantic', 'east', [
        ['BRK', 'Brookhaven', 'Beacons', 'Lighthouse Arena', 'BOS'], ['MPL', 'Maple Bay', 'Moose', 'Maple Gardens', 'OTW'],
        ['SLT', 'Saltmarsh', 'Herons', 'Marsh Arena', 'FLA'], ['CPT', 'Capitol Hill', 'Senators', 'Hilltop Centre', 'WSH'],
        ['GRN', 'Greenwood', 'Rangers', 'Forest Arena', 'HFD'], ['FRT', 'Fort Ashby', 'Guards', 'Fortress Hall', 'NJ'],
        ['ELM', 'Elmstead', 'Owls', 'Elm Arena', 'PIT'], ['WDL', 'Windale', 'Kites', 'Windale Coliseum', 'PHI']]],
    ['Metropolitan', 'east', [
        ['MTR', 'Metro Union', 'Express', 'Union Station Arena', 'NYR'], ['HDS', 'Hudsonia', 'Ferries', 'Ferry Point Arena', 'NYI'],
        ['QRY', 'Quarry Town', 'Hammers', 'Quarry Centre', 'PIT'], ['BLV', 'Bellevista', 'Knights', 'Vista Arena', 'TOR'],
        ['CRN', 'Crown Point', 'Monarchs', 'Crown Centre', 'MTL'], ['SVR', 'Silverton', 'Stars', 'Silver Dome', 'DAL'],
        ['ASH', 'Ashford', 'Phantoms', 'Ashford Arena', 'PHI'], ['TID', 'Tidewater', 'Mariners', 'Tide Arena', 'VAN']]],
];
const TEAMS = DIVISIONS.flatMap(([div, conf, list]) => list.map(([ab, city, nick, arena, art]) => ({ ab, city, nick, arena, art, div, conf })));
// Past the 32 playoff teams: the two all-star teams (the cartridge's ASE and ASW numbers go to the first two teams after
// the playoff teams). They play exhibitions only: no division, no schedule.
const ALLSTARS = [{ ab: 'AWS', city: 'West', nick: 'All-Stars', arena: 'All-Star Arena', art: 'ASW', conf: 'west' },
                  { ab: 'AES', city: 'East', nick: 'All-Stars', arena: 'All-Star Arena', art: 'ASE', conf: 'east' }];

// ---- made-up players ----
const FIRST = ['Alex', 'Ben', 'Carl', 'Dan', 'Erik', 'Finn', 'Gus', 'Hank', 'Ivan', 'Jon', 'Kurt', 'Lars', 'Matt', 'Nils',
    'Olli', 'Pete', 'Quinn', 'Rolf', 'Sam', 'Tom', 'Uwe', 'Vic', 'Walt', 'Yuri', 'Zack'];
const LAST_A = ['Ber', 'Cal', 'Dun', 'Fal', 'Gra', 'Hol', 'Kar', 'Lun', 'Mar', 'Nor', 'Ost', 'Pel', 'Ros', 'Sal', 'Tor', 'Vel', 'Wil'];
const LAST_B = ['berg', 'son', 'ström', 'ford', 'ley', 'man', 'ski', 'ton', 'well', 'quist', 'den', 'ner'];
const name = () => `${pick(FIRST)} ${pick(LAST_A)}${pick(LAST_B)}`.replace('ö', 'o');
const r = (lo, hi) => lo + rnd(hi - lo + 1);            // a rating, lo to hi (the game's scale is 0-15; real teams are mostly 1-6)

const SKATER_COLS = 'weight,agility,speed,off_awareness,def_awareness,shot_power,checking,handed_fighting,stick_handling,shot_accuracy,endurance,shoot_or_pass,pass_accuracy,aggressiveness';
const GOALIE_COLS = 'weight,agility,speed,off_awareness,def_awareness,puck_control,unused1,glove_hand,unused2,unused3,stick_right,stick_left,glove_right,glove_left';

function skater(pos) {
    const fwd = pos !== 'LD' && pos !== 'RD';
    // handed_fighting: bit 0 right handed, bits 1-3 how well he fights
    return [r(3, 9), r(2, 6), r(2, 6), fwd ? r(2, 6) : r(1, 4), fwd ? r(1, 4) : r(2, 6), r(2, 6), r(2, 6), rnd(2) | r(0, 5) << 1,
        r(2, 6), r(2, 6), r(3, 6), r(0, 7), r(2, 6), r(1, 5)];
}
const goalie = () => [r(3, 8), r(2, 6), r(2, 5), r(1, 3), r(1, 3), r(1, 4), 0, rnd(2), 0, 0, r(1, 5), r(1, 5), r(1, 5), r(1, 5)];

function writeSet() {
    fs.mkdirSync(SET, { recursive: true });
    const w = (f, lines) => fs.writeFileSync(path.join(SET, f), lines.join('\n') + '\n');
    w('rosters.ini', ['# A sample league made by mods/expansion/sample/makeSampleLeague.js: every team and player is made up',
        'name = Sample League', 'playoff_teams = 32', `team1 = ${TEAMS[0].ab}`, `team2 = ${TEAMS[16].ab}`]);
    // teams.csv: rating, offense ... songs are left empty: the art team's then (docs/ROSTERS.md, teams.csv)
    w('teams.csv', ['team,city,nickname,arena,conference,art,rating,offense,defense,pp,pk,home,away,songs,banner',
        ...[...TEAMS, ...ALLSTARS].map((t) => `${t.ab},${t.city},${t.nick},${t.arena},${t.conf},${t.art},${50 + rnd(30)},,,,,,,,`)]);
    w('divisions.csv', ['team,division,conference', ...TEAMS.map((t) => `${t.ab},${t.div},${t.conf}`)]);
    const goalies = [], skaters = [];
    for (const t of [...TEAMS, ...ALLSTARS]) {
        const used = new Set();
        const num = (lo, hi) => { let n; do n = r(lo, hi); while (used.has(n)); used.add(n); return n; };
        goalies.push(`${t.ab},${num(1, 39)},${name()},${goalie().join(',')},10`);
        goalies.push(`${t.ab},${num(1, 39)},${name()},${goalie().join(',')},5`);
        for (const pos of ['C', 'C', 'C', 'C', 'LW', 'LW', 'LW', 'LW', 'RW', 'RW', 'RW', 'RW', 'LD', 'LD', 'LD', 'RD', 'RD', 'RD', 'RD'])
            skaters.push(`${t.ab},${pos},${num(2, 98)},${name()},${skater(pos).join(',')}`);
    }
    w('goalies.csv', [`team,number,name,${GOALIE_COLS},start`, ...goalies]);
    w('players.csv', [`team,pos,number,name,${SKATER_COLS}`, ...skaters]);
    w('schedule.csv', ['date,away,home', ...schedule()]);
}

// 84 games a team: 4 against each team of its division, 3 against the rest of its conference, 2 against the other
// conference; half at home. Then days from October 1, no team twice a day, at most 12 games a day.
function schedule() {
    const n = TEAMS.length, games = [], home = new Array(n).fill(0);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const a = TEAMS[i], b = TEAMS[j];
        const k = a.div === b.div ? 4 : a.conf === b.conf ? 3 : 2;
        for (let g = 0; g < k; g++) {
            // the odd game of three goes to whichever of the two has fewer home games so far
            const h = g < k - (k & 1) ? (g & 1 ? i : j) : (home[i] <= home[j] ? i : j);
            home[h]++;
            games.push([h === i ? j : i, h]);            // [away, home]
        }
    }
    for (let i = games.length - 1; i > 0; i--) { const j = rnd(i + 1); [games[i], games[j]] = [games[j], games[i]]; }
    const out = [], day0 = Date.UTC(2030, 9, 1);
    let day = 0;
    while (games.length) {
        const busy = new Set();
        let count = 0;
        for (let i = 0; i < games.length && count < 12; ) {
            const [a, h] = games[i];
            if (busy.has(a) || busy.has(h)) { i++; continue; }
            busy.add(a); busy.add(h); count++;
            const d = new Date(day0 + day * 86400000).toISOString().slice(0, 10);
            out.push(`${d},${TEAMS[a].ab},${TEAMS[h].ab}`);
            games.splice(i, 1);
        }
        day++;
    }
    if (day > 255) throw new Error('the schedule takes more than 255 days');
    return out;
}

// ---- the league: the C port's romleague turns the set into the cartridge's tables ----
function findPort() {
    for (const d of [process.env.PORT_DIR, path.join(ROOT, '..', 'NHL94Genesis-C-Port')].filter(Boolean))
        if (fs.existsSync(path.join(d, 'tools', 'romleague.c'))) return d;
    return null;
}

if (!own) writeSet();
console.log(`roster set: ${path.relative(ROOT, SET) || SET}`);
const port = findPort();
const rom = romPath('retail');
if (!port || !rom) {
    console.log(`\nNext: turn it into league.inc / league.bin with the C port (github.com/abdulahmad/NHL94Genesis-C-Port):\n` +
        `  make build/romleague && build/romleague "NHL 94 ROM" "${SET}" "${LEAGUE}"\n` +
        (port ? 'Your NHL 94 ROM is not in this repo folder (any file name will do).\n' : 'Clone the port beside this repo, or set PORT_DIR, and this script runs it for you.\n'));
    process.exit(0);
}
execFileSync('make', ['-C', port, 'build/romleague'], { stdio: 'inherit' });
fs.mkdirSync(LEAGUE, { recursive: true });
execFileSync(path.join(port, 'build', 'romleague'), [rom, SET, LEAGUE], { stdio: 'inherit' });
const rel = path.relative(ROOT, LEAGUE);
const setRel = path.relative(ROOT, SET) || SET;
console.log(`\nleague: ${rel}/league.inc, league.bin, league.rel\nBuild a ROM with it:\n` +
    `  LEAGUE_SET=${setRel} npm run build -- --mods expansion           -> output/nhl94-expansion.bin\n` +
    `  LEAGUE_SET=${setRel} npm run build -- --mods expansion,season    -> a 32-team season (needs your NHL 95 ROM too)\n` +
    `(LEAGUE_SET checks the folder first: npm run league:check -- ${setRel} --season lists every rule it breaks.)`);
