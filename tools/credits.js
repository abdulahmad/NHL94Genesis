'use strict';
// The credits of a modded build (mods/credits.json): the title screen's pages, and the Credits list the mod builders show
// (each mod's row in npm run mods, its browser picker and NHL9X Studio's Build page says who built it: by()).
//   const credits = require('./credits');
//   credits.pages(picks, { modern, native, ssffs })  -> [{ lines: [...], why }]   (this checkout's files)
//   credits.byMod(picks)                              -> [{ mod, title, source, credits, people, games }]
//   credits.by(mod)                                   -> its row's words in the mod builders ('Originally created by Tickenest, CoachMac', 'by Abdul Ahmad')
//   credits.compute(set, picks, o) / credits.whoOf(set, picks): the same from set = credits.load()
//     ({ data: mods/credits.json, cartridge: the cartridge's pages, mods: [{ name, title, source, credits }] }): no files
//   node tools/credits.js [--native] [--current] [--ssffs] [--why] mod,mod...   prints the pages
// (Plain maths below load(): the browser copy runs it with no fs, path or __dirname.)

// the cartridge's own pages, from its source (src/teamdata94.asm: Credits = the copyright lines, CreditsPages = the rest)
function cartridgeFrom(text) {
    const pages = { copyright: [], rest: [] };
    let at = null, page = [];
    for (const l of text.replace(/\r/g, '').split('\n')) {
        if (/^Credits\b/.test(l)) { at = 'copyright'; continue; }
        if (/^CreditsPages\b/.test(l)) { at = 'rest'; continue; }
        if (!at) continue;
        const s = l.match(/^\s*String\s+'((?:[^']|'')*)'/);
        if (s) { page.push(s[1].replace(/''/g, "'").replace(/^\$ /, '© ')); continue; }
        if (/^\s*String\s+CC_PageEnd/.test(l)) {
            if (page.length) { pages[at].push(page); page = []; } else if (at === 'rest' && pages.rest.length) break;
            continue;
        }
        if (/^\S/.test(l)) break;
    }
    return pages;
}

// who each ticked mod credits, from its source and credits text
function whoOf(set, picks) {
    const d = set.data, all = new Map(set.mods.map((m) => [m.name, m]));
    return picks.map((n) => all.get(n)).filter(Boolean).map((m) => {
        const text = `${m.source || ''} ${m.credits || ''}`;
        return {
            mod: m.name, title: m.title || m.name, source: m.source || '', credits: m.credits || '',
            people: d.people.filter((p) => new RegExp(p.match).test(text)).map((p) => p.name),
            games: d.games.filter((g) => new RegExp(g.match).test(m.source || '')).map((g) => g.name),
        };
    });
}

// who built a mod, for its row in the mod builders: the people its source and credits name (NOSE4Web's fixes: Tickenest,
// then who found the bug), else the EA game it comes from, else ours
function builtBy(set, m) {
    // (a family's parent with no source of its own: who built the mods it ticks)
    if (m.parent && !m.source && !m.credits && m.needs) {
        const kids = m.needs.map((n) => set.mods.find((x) => x.name === n)).filter(Boolean).map((x) => builtBy(set, x));
        return [...new Set(kids.flatMap((k) => k.split(', ')))].join(', ');
    }
    const d = set.data, text = `${m.source || ''} ${m.credits || ''}`;
    const people = d.people.filter((p) => new RegExp(p.match).test(text)).map((p) => p.short || p.name);
    const games = d.games.filter((g) => new RegExp(g.match).test(m.source || '')).map((g) => g.name);
    const out = [...(games.length ? [`EA (${games.join(', ')})`] : []), ...new Set(people)];
    return out.length ? out.join(', ') : d.own || 'Abdul Ahmad';
}

// 3 lines a page: names up to three to a line (28 characters at most), as many pages as it takes
function namePages(head, names) {
    const lines = [];
    for (const n of names) {
        const last = lines[lines.length - 1];
        if (last != null && last.split('   ').length < 3 && (last + '   ' + n).length <= 28) lines[lines.length - 1] = last + '   ' + n;
        else lines.push(n);
    }
    const per = head ? 2 : 3, out = [];
    for (let i = 0; i < lines.length; i += per) out.push([...(head ? [head] : []), ...lines.slice(i, i + per)]);
    return out;
}

// the disc's pages, less the people the cartridge's pages already credit in the same role (a page left empty goes)
function discOnly(d, ea) {
    const had = new Set();
    for (const [role, ...names] of ea.rest) for (const n of names) had.add(`${role}|${n}`);
    const out = [];
    for (const [role, ...names] of d.disc) {
        const same = (d.discRoles || {})[role] || role.replace(/:$/, '');
        const left = names.filter((n) => !had.has(`${same}|${n}`));
        if (!left.length) continue;
        const prev = out[out.length - 1];
        // (two pages of one role, both cut down, share a page when they fit in 3 lines)
        if (prev && prev[0] === role && prev.length - 1 + left.length <= 3) prev.push(...left);
        else out.push([role, ...left]);
    }
    return out;
}

function compute(set, picks, o = {}) {
    const d = set.data, ea = set.cartridge, info = whoOf(set, picks);
    const who = (name) => info.filter((x) => x.people.includes(name) || x.games.includes(name)).map((x) => x.mod);
    const segacd = picks.filter((n) => new RegExp(d.segacdMods).test(n));
    const refixes = info.filter((x) => /our own code/i.test(x.credits) && x.people.length).map((x) => x.mod);
    const on = { always: true, native: !!o.native, rom: !o.native, current: !!o.modern, refixes: refixes.length > 0, ssffs: !o.native && (!!o.ssffs || picks.includes('ssffs')), segacd: segacd.length > 0 };
    const why = { always: 'always', native: 'native version', rom: 'cartridge ROM', current: 'Current roster', refixes: `re-coded fixes: ${refixes.join(', ')}`, ssffs: 'SD card banks (32 MB and unlimited ROMs)', segacd: `Sega CD mods: ${segacd.join(', ')}` };
    const out = ea.copyright.map((lines) => ({ lines, why: "EA's own page" }));
    for (const p of d.pages) {
        if (p.when) { if (on[p.when]) out.push({ lines: p.lines, why: why[p.when] }); continue; }
        if (p.from === 'cartridge') { for (const lines of ea.rest) out.push({ lines, why: "EA's own page" }); continue; }
        if (p.from === 'disc') { if (on.segacd) for (const lines of discOnly(d, ea)) out.push({ lines, why: "the disc's page, new names only" }); continue; }
        const list = p.from === 'games' ? d.games.filter((g) => g.page !== 'none').map((g) => g.name) : d.people.filter((x) => x.page === p.from).map((x) => x.name);
        const names = list.filter((n) => who(n).length);
        if (!names.length) continue;
        for (const lines of namePages(p.head, names)) out.push({ lines, why: 'mods: ' + [...new Set(names.flatMap(who))].join(', ') });
    }
    return out;
}

// compute()'s pages as a table for a build that knows its mods only when it runs (the native port's Deluxe Edition title:
// tools/catalog.js puts it in the catalog). Each entry: { lines, when } shown when 'always' / 'native' / 'rom' / 'current' is
// true, { lines, anyOf: [mods] } when one of those mods is on, or { head, names: [{ name, anyOf }] }: the names whose mods are
// on, put on pages as namePages does (3 names a line at most, 28 characters, 2 lines a page under the head, 3 with none)
function table(set) {
    const d = set.data, ea = set.cartridge, names = set.mods.map((m) => m.name);
    const info = whoOf(set, names);
    const who = (name) => info.filter((x) => x.people.includes(name) || x.games.includes(name)).map((x) => x.mod);
    const segacd = names.filter((n) => new RegExp(d.segacdMods).test(n));
    const refixes = info.filter((x) => /our own code/i.test(x.credits) && x.people.length).map((x) => x.mod);
    const cond = { refixes, segacd };
    const out = ea.copyright.map((lines) => ({ lines, when: 'always' }));
    for (const p of d.pages) {
        if (p.when) { out.push(cond[p.when] ? { lines: p.lines, anyOf: cond[p.when] } : { lines: p.lines, when: p.when }); continue; }
        if (p.from === 'cartridge') { for (const lines of ea.rest) out.push({ lines, when: 'always' }); continue; }
        if (p.from === 'disc') { for (const lines of discOnly(d, ea)) out.push({ lines, anyOf: segacd }); continue; }
        const list = p.from === 'games' ? d.games.filter((g) => g.page !== 'none').map((g) => g.name) : d.people.filter((x) => x.page === p.from).map((x) => x.name);
        out.push({ head: p.head || '', names: list.map((n) => ({ name: n, anyOf: who(n) })).filter((x) => x.anyOf.length) });
    }
    return out.map((e) => (e.lines ? { ...e, lines: e.lines.filter((l) => l !== '').map((l) => l.replace(/^\u00a9 /, '$ ')) } : e));
}

// this checkout's files
function load() {
    const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
    const lib = require('./mods.lib');
    return {
        data: JSON.parse(fs.readFileSync(path.join(root, 'mods', 'credits.json'), 'utf8')),
        cartridge: cartridgeFrom(fs.readFileSync(path.join(root, 'src', 'teamdata94.asm'), 'latin1')),
        mods: lib.list().map((m) => ({ name: m.name, title: m.title, source: m.source, credits: m.credits, parent: m.parent, needs: m.needs })),
    };
}
const pages = (picks, o) => compute(load(), picks, o);
const byMod = (picks) => whoOf(load(), picks);
const by = (m, set = load()) => byLabel(set, m);
// the row's words: someone else's work we re-made says so ('Originally created by Tickenest, CoachMac'); ours is 'by Abdul Ahmad'
function byLabel(set, m) {
    const who = builtBy(set, m), own = set.data.own || 'Abdul Ahmad';
    return who === own ? `by ${own}` : `Originally created by ${who}`;
}

module.exports = { pages, byMod, by, compute, table, whoOf, builtBy, byLabel, load, cartridgeFrom };

if (typeof require !== 'undefined' && require.main === module) {
    const a = process.argv.slice(2);
    const picks = a.filter((x) => !x.startsWith('--')).flatMap((x) => x.split(',')).filter(Boolean);
    const ps = pages(picks, { native: a.includes('--native'), modern: a.includes('--current'), ssffs: a.includes('--ssffs') });
    ps.forEach((p, i) => console.log(`${String(i + 1).padStart(3)}. ${p.lines.filter(Boolean).join(' / ')}${a.includes('--why') ? `   (${p.why})` : ''}`));
}
