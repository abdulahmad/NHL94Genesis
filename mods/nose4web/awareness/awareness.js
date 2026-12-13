// nose4webawareness prebuild: asswingo and asscentero reload their decision timer from Offensive Awareness (aioff),
// not Defensive (aidef). A prebuild, not a src.patch, because the cpu mod replaces the same lines with its own wait
// (jsr CpuAidef, which loads aidef and goes on to CpuReload): with it, the line becomes the aioff load and CpuReload.
// Our own code.
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', '..', '..', 'modsrc', 'engine', 'logic94.asm');
let t = fs.readFileSync(file, 'latin1');
const tag = ';nose4webawareness: OfA, as offence jobs read (was aidef)';
let n = 0;
for (const label of ['asswingo', 'asscentero']) {
    const at = t.search(new RegExp('^' + label + '\\b', 'm'));
    if (at < 0) { console.error(`nose4webawareness: no ${label} in modsrc/engine/logic94.asm`); process.exit(1); }
    const rest = t.slice(at);
    const m = /^\tmove\.b\taidef\(a3\),temp1\(a3\)[^\r\n]*|^\tjsr\t\(CpuAidef\)\.l[^\r\n]*/m.exec(rest);
    if (!m || m.index > 4000) { console.error(`nose4webawareness: ${label}'s timer reload not found`); process.exit(1); }
    const cpu = m[0].includes('CpuAidef');
    const line = cpu ? `\tmove.b\taioff(a3),temp1(a3)\t\t${tag}\r\n\tjsr\t(CpuReload).l\t\t\t;cpu mod: its decision wait` : `\tmove.b\taioff(a3),temp1(a3)\t\t${tag}`;
    t = t.slice(0, at + m.index) + line + t.slice(at + m.index + m[0].length);
    n++;
}
fs.writeFileSync(file, t, 'latin1');
console.log(`nose4webawareness: ${n} timer reloads read Offensive Awareness`);
