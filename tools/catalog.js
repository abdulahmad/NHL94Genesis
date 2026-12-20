#!/usr/bin/env node
// catalog.js: output/catalog.json, the one list every mod menu follows (npm run catalog; not kept in git, so parallel
// changes to mods never clash over it: anything that needs it runs this, or require('./catalog').catalog()). npm run
// check:mods checks its rules (problems()). It holds the menu tree (mods/sections.json), every mod the menus show (its name, title, code, section, source,
// credits, whether it is recommended, its family, what it needs and clashes with, its settings) and the presets
// (mods/presets.json, with their settings). The NHL9X Studio copies it; the native port and NHL Classic check their Mods
// rows against it (same ids, titles, sections and preset values). Hidden mods (parts built in with others) and a
// family's parent mod (a group the menus show as Tick all / Recommended / None on its page) are listed under "groups"
// and "hidden", not as rows.
const fs = require('fs');
const path = require('path');
const lib = require('./mods.lib');

const OUT = path.join(lib.ROOT, 'output', 'catalog.json');

function catalog() {
    const mods = lib.list();
    const row = (m) => {
        const o = { name: m.name, title: m.title || m.name, section: m.section };
        o.source = m.source || null;
        if (m.code) o.code = m.code;   // (the boot page mods list's 8-character code)
        if (m.credits) o.credits = m.credits;
        if (m.recommended) o.recommended = true;
        if (m.group) o.group = m.group;
        if (m.needs && m.needs.length) o.needs = m.needs;
        if (m.conflicts && m.conflicts.length) o.conflicts = m.conflicts;
        if (m.settings) o.settings = m.settings.map((s) => ({ env: s.env, title: s.title, choices: s.choices.map((c) => ({ value: c.value, title: c.title })) }));
        o.runs = { rom: true };
        return o;
    };
    return {
        about: 'Made by NHL94Genesis tools/catalog.js (npm run catalog) from every mod.json under mods/ (mods/*/ and the families mods/nose4web/*/, mods/segacd/*/), mods/sections.json and mods/presets.json: do not edit. The one mod list for npm run mods, the NHL9X Studio, the native port and NHL Classic.',
        sections: lib.sections().map((s) => ({ id: s.id, title: s.title, ...(s.parent ? { parent: s.parent } : {}) })),
        mods: mods.filter((m) => !m.hidden && !m.parent).map(row),
        groups: mods.filter((m) => m.parent).map((m) => ({ name: m.name, title: m.title, section: m.section, mods: m.needs || [] })),
        hidden: mods.filter((m) => m.hidden).map((m) => m.name),
        credits: require('./credits.js').table(require('./credits.js').load()),   // (the Deluxe Edition title's pages for a build that knows its mods when it runs)
        presets: lib.presets().map((p) => ({ name: p.name, title: p.title, ...(p.era ? { era: p.era } : {}), mods: p.mods || [], ...(p.whenLeague ? { whenLeague: p.whenLeague } : {}), settings: p.settings || {} })),
    };
}
const text = () => JSON.stringify(catalog(), null, 2) + '\n';
// the rules the catalog keeps: a shown mod has a source (or credits) and a known section, and no page holds more than 9 mods
function problems() {
    const c = catalog(), out = [];
    const ids = new Set(c.sections.map((s) => s.id));
    for (const m of c.mods) {
        if (!m.source && !m.credits) out.push(`${m.name}: no "source" in its mod.json (one line: where it comes from, who found or made it)`);
        if (m.source && m.source.length > 100) out.push(`${m.name}: "source" is ${m.source.length} characters (at most 100)`);
        if (!ids.has(m.section)) out.push(`${m.name}: unknown section ${m.section}`);
    }
    const per = {};
    for (const m of c.mods) per[m.section] = (per[m.section] || 0) + 1;
    for (const [s, n] of Object.entries(per)) if (n > 9) out.push(`section ${s}: ${n} mods on one page (at most 9: add a sub-section to mods/sections.json)`);
    return out;
}
module.exports = { catalog, text, problems, OUT };
if (require.main === module) {
    const out = process.argv[2] || OUT;
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, text());
    const c = catalog();
    console.log(`${path.relative(process.cwd(), out)}: ${c.mods.length} mods, ${c.groups.length} groups, ${c.sections.length} sections, ${c.presets.length} presets`);
    for (const p of problems()) console.log('  ' + p);
}
