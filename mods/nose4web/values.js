// nose4web values: the prebuild of the nose4web mods that change numbers (mod.json "values"). Our own code.
// A mod's prebuild is one line, require('../nose4web/values.js')(__dirname): this reads that mod's mod.json "values", each
//   { "env": a setting's environment variable (mod.json "settings"), "file": a file under modsrc/, "find": the text of one
//     line that must be in it exactly once (with the mods before this one laid over src/), "to": the line's new text }
// and, when the setting is not its default (empty: the cartridge's own), puts "to" in place of "find" with {v} the setting's
// value, {h} it in hex and {nh} minus it as a 16-bit hex word (for a lower limit). Nothing changes when every setting is
// the cartridge's.
const fs = require('fs');
const path = require('path');

module.exports = function values(dir) {
    const mod = JSON.parse(fs.readFileSync(path.join(dir, 'mod.json'), 'utf8'));
    const name = path.basename(dir);
    const src = path.join(dir, '..', '..', 'modsrc');
    const done = [];
    for (const e of mod.values || []) {
        const raw = (process.env[e.env] || '').trim();
        if (raw === '') continue;
        const setting = (mod.settings || []).find((s) => s.env === e.env);
        if (setting && !setting.choices.some((c) => c.value === raw)) {
            console.error(`${name}: ${e.env}=${raw} is not one of ${setting.choices.map((c) => c.value || '(default)').join(', ')}`);
            process.exit(1);
        }
        const v = parseInt(raw, 10);
        const file = path.join(src, e.file);
        let t = fs.readFileSync(file, 'latin1');
        const at = t.indexOf(e.find);
        if (at < 0 || t.indexOf(e.find, at + 1) >= 0) {
            console.error(`${name}: modsrc/${e.file}: "${e.find.trim()}" is not there exactly once (another mod changed it?)`);
            process.exit(1);
        }
        const to = e.to.replace(/\{v\}/g, String(v)).replace(/\{h\}/g, v.toString(16).toUpperCase())
            .replace(/\{nh\}/g, ((-v) & 0xFFFF).toString(16).toUpperCase());
        t = t.slice(0, at) + to + t.slice(at + e.find.length);
        fs.writeFileSync(file, t, 'latin1');
        done.push(`${e.env}=${raw}`);
    }
    console.log(`${name}: ${done.length ? [...new Set(done)].join(', ') : "the cartridge's values"}`);
};
