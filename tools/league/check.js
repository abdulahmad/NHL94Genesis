#!/usr/bin/env node
// npm run league:check -- FOLDER [--season] [--fourlines] [--port-only] [--fix]
//
// Lists every rule a league folder (a roster set: the native port's format, its docs/ROSTERS.md) breaks for a cartridge ROM
// built with the expansion mod (--season: with the season mod too), then what the cartridge leaves out of it. When no rule
// is broken, the native port's romleague builds it as the cartridge will (each picture's colours, the league's size) and
// says how big the ROM's league is. Exits 1 when a rule is broken. --port-only: the native port's rules only (no
// cartridge rules). The expansion mod's prebuild runs the same check (mods/expansion/getLeague.js).
// --fix first mends in the folder what people and spreadsheets do to its files (tools/league/fix.js: semicolons, dates,
// lost leading zeros, renamed teams ...; NHL9XStudio's League editor has the same fixes as buttons), then checks.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { checkLeague, format } = require('./rules');
const { romleague, cartridge, findPort } = require('./port');
const { findFixes, fixLeague } = require('./fix');

/** a folder's files as { 'teams.csv': Buffer, 'art/logos/BOS.png': Buffer ... } */
function readFolder(dir) {
    const out = {};
    const walk = (d, rel) => {
        for (const e of fs.readdirSync(d, { withFileTypes: true })) {
            const p = path.join(d, e.name), r = rel ? rel + '/' + e.name : e.name;
            if (e.isDirectory()) walk(p, r);
            else if (e.isFile()) out[r] = fs.readFileSync(p);
        }
    };
    walk(dir, '');
    return out;
}

/** the league folder dir checked: { errors, warnings, lines, league } (league: romleague's output folder, when built) */
function checkFolder(dir, opts = {}) {
    if (!fs.readdirSync(dir).some((n) => n.toLowerCase() === 'teams.csv')) return { errors: 1, warnings: 0, lines: [`ERROR   ${dir}: no teams.csv here: not a league folder`] };
    const report = checkLeague(readFolder(dir), { cartridge: !opts.portOnly, season: !!opts.season, fourlines: !!opts.fourlines });
    const lines = format(report);
    let errors = report.filter((r) => r.level === 'error').length;
    const warnings = report.length - errors;
    let league = null;
    if (!errors && !opts.noBuild) {                       // (the port builds it: what only a build shows)
        const exe = romleague(true), rom = cartridge();
        if (!exe || !rom) lines.push(`note    ${!exe ? (findPort() ? `the native port's build/romleague is not built (and make could not build it): make -C ${findPort()} build/romleague (MSYS2 on Windows)` : 'the native port is not beside this repository (or PORT_DIR)') : 'no NHL 94 ROM in this folder'}: the pictures' colours and the league's size are checked when the ROM is built`);
        else {
            league = opts.out || fs.mkdtempSync(path.join(os.tmpdir(), 'league-'));
            fs.mkdirSync(league, { recursive: true });
            let crest = process.env.LEAGUE_CREST || opts.crest;   // (LEAGUE_CREST: romleague --ice KIND; docs/CENTRE_ICE_ROM.md)
            if (crest === 'realistic') crest = '';                 // (same art path as upright; flag is for the mod picker only)
            const photos = opts.photos || process.env.LEAGUE_PHOTOS;   // (cart: art/photos/cart in colour for the colourcards mod: romleague --photos cart)
            const r = spawnSync(exe, [...(photos === 'cart' ? ['--photos', 'cart'] : []), ...(crest ? ['--ice', crest] : []), rom, path.resolve(dir), league], { encoding: 'utf8' });
            if (r.status !== 0) {
                errors++;
                lines.unshift(`ERROR   ${(r.stderr || r.stdout || 'romleague failed').trim().split('\n').join('\n        ')}`);
                league = null;
            } else {
                const inc = fs.readFileSync(path.join(league, 'league.inc'), 'utf8');
                const eq = (name) => { const m = new RegExp('^' + name + ' equ \\$?([0-9A-F]+)', 'mi').exec(inc); return m ? parseInt(m[1], inc.match(new RegExp('^' + name + ' equ \\$', 'mi')) ? 16 : 10) : 0; };
                const end = eq('LgEnd');
                if (!opts.portOnly && end > 0x200000) { errors++; lines.unshift(`ERROR   the league ends at $${end.toString(16).toUpperCase()}, past the cartridge's 2 MB: fewer photos or teams of their own art (a league past 2 MB needs the save RAM switch, not built yet)`); }
                if (!opts.portOnly && !eq('LgArtTeamBitmaps')) { errors++; lines.unshift('ERROR   every team shows the cartridge\'s own setup banners: such a league needs no expansion ROM (the cartridge, or the segacd-rosters mod, plays it); give a team a city or banner of its own'); }
                if (opts.season && !opts.portOnly && !eq('LgSeason')) { errors++; lines.unshift('ERROR   romleague wrote no season tables (32 playoff teams, 34 teams or more, schedule.csv and divisions.csv)'); }
                lines.push(`ok      built by the native port: ${eq('LgTeams')} teams (${eq('LgPlayoffTeams')} playoff), the league ${Math.round((end - 0x100000) / 1024)} KB from $100000 to $${end.toString(16).toUpperCase()}`);
            }
        }
    }
    return { errors, warnings, lines, league };
}

if (require.main === module) {
    const args = process.argv.slice(2);
    const dir = args.find((a) => !a.startsWith('--'));
    if (!dir) { console.error('usage: npm run league:check -- FOLDER [--season] [--fourlines] [--port-only] [--fix]'); process.exit(2); }
    if (fs.existsSync(dir) && fs.readdirSync(dir).some((n) => n.toLowerCase() === 'teams.csv')) {
        const files = readFolder(dir), found = findFixes(files);
        if (found.length && !args.includes('--fix')) {
            for (const f of found) console.log(`fixable ${f.title} (${f.count}): ${f.examples.slice(0, 2).join('; ')}`);
            console.log('        (--fix mends these in the folder)\n');
        } else if (found.length) fixFolder(dir, files);
    }
    const r = checkFolder(dir, { season: args.includes('--season'), fourlines: args.includes('--fourlines'), portOnly: args.includes('--port-only') });
    for (const l of r.lines) console.log(l);
    console.log(r.errors ? `\n${dir}: ${r.errors} rule${r.errors === 1 ? '' : 's'} broken${r.warnings ? `, ${r.warnings} warning${r.warnings === 1 ? '' : 's'}` : ''}` :
        `\n${dir}: no rule broken${r.warnings ? ` (${r.warnings} warning${r.warnings === 1 ? '' : 's'}: what the cartridge leaves out)` : ''}`);
    process.exit(r.errors ? 1 : 0);
}

/** the fixes made in the folder: changed files written, renamed files moved, each said */
function fixFolder(dir, files) {
    const { files: out, done } = fixLeague(files);
    for (const k of Object.keys(files)) if (!(k in out)) fs.rmSync(path.join(dir, k));
    for (const [k, v] of Object.entries(out)) {
        const was = files[k], now = typeof v === 'string' ? Buffer.from(v, 'latin1') : Buffer.from(v);
        if (was && Buffer.compare(Buffer.from(was), now) === 0) continue;
        fs.mkdirSync(path.dirname(path.join(dir, k)), { recursive: true });
        fs.writeFileSync(path.join(dir, k), now);
    }
    for (const d of done) console.log(`fixed   ${d.title} (${d.count})`);
    console.log('');
    return done;
}

module.exports = { checkFolder, readFolder, fixFolder };
