// nose4web values: the prebuild of the nose4web mods that change numbers (mod.json "values"). Our own code.
// A mod's prebuild is one line, require('../values.js')(__dirname): this reads that mod's mod.json "values", each
//   { "env": a setting's environment variable (mod.json "settings"), "file": a file under modsrc/, "find": the text of one
//     line (or lines) that must be in it exactly once, or "count" times (with the mods before this one laid over src/),
//     "to": the new text }
// (an entry with "when": [choices] only for those; "optional": true, left alone when "find" is not there), and, when the setting is not its default (empty: the cartridge's own), puts "to" in place of every "find" with {v} the
// setting's value, {m} the entry's "map" for it, {h} it in hex, {h2} it as two hex digits and {nh} minus it as a 16-bit hex word (for a lower limit). Nothing changes when every setting is
// the cartridge's.
const fs = require('fs');
const path = require('path');

module.exports = function values(dir) {
    const mod = JSON.parse(fs.readFileSync(path.join(dir, 'mod.json'), 'utf8'));
    const name = mod.name || 'nose4web' + path.basename(dir);   // (mods/nose4web/<folder>/ is the mod nose4web<folder>)
    const src = path.join(__dirname, '..', '..', 'modsrc');
    const done = [];
    for (const e of mod.values || []) {
        const raw = (process.env[e.env] || '').trim();
        if (raw === '' || (e.when && !e.when.includes(raw))) continue;   // ("when": only for those choices)
        const setting = (mod.settings || []).find((s) => s.env === e.env);
        if (setting && !setting.choices.some((c) => c.value === raw)) {
            console.error(`${name}: ${e.env}=${raw} is not one of ${setting.choices.map((c) => c.value || '(default)').join(', ')}`);
            process.exit(1);
        }
        const v = parseInt(raw, 10);
        const file = path.join(src, e.file);
        let t = fs.readFileSync(file, 'latin1');
        // (a Windows checkout has CRLF line ends: match and write "find"/"to" with the file's own line ends)
        const eol = (s) => (t.includes('\r\n') ? s.replace(/\r?\n/g, '\r\n') : s);
        const find = eol(e.find);
        const want = e.count || 1;
        const parts = t.split(find);
        if (e.optional && parts.length === 1) continue;   // ("optional": already changed by another mod, e.g. the fight mod's rtss21)
        if (parts.length - 1 !== want) {
            console.error(`${name}: modsrc/${e.file}: "${e.find.trim()}" is there ${parts.length - 1} times, not ${want} (another mod changed it?)`);
            process.exit(1);
        }
        const m = e.map ? e.map[raw] : undefined;   // (a value of its own for each choice: {m})
        const to = eol(e.to).replace(/\{m\}/g, String(m)).replace(/\{v\}/g, String(v)).replace(/\{h2\}/g, v.toString(16).toUpperCase().padStart(2, '0'))
            .replace(/\{h\}/g, v.toString(16).toUpperCase()).replace(/\{nh\}/g, ((-v) & 0xFFFF).toString(16).toUpperCase());
        t = parts.join(to);
        fs.writeFileSync(file, t, 'latin1');
        done.push(`${e.env}=${raw}`);
    }
    console.log(`${name}: ${done.length ? [...new Set(done)].join(', ') : "the cartridge's values"}`);
};
