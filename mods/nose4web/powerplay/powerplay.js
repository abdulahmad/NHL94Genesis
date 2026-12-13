// nose4webpowerplay prebuild: the cartridge's teams play with the power play and penalty kill ratings EA gave them.
// Each team's scouting byte srpppk (the second byte of its .sr ratings) holds the power play rating in its high
// nibble and the penalty kill rating in its low one, as the rosters were written, but setplayer reads them the other
// way round (the disassembly marks it "(bug)"). Swapping the two nibbles of each cartridge team's byte makes the
// game read the ratings EA meant. League folders (the expansion mod) keep their pp and pk columns as written: those
// already mean what the game reads. Our own code; NOSE4Web fixes it in the code instead.
const fs = require('fs');
const path = require('path');
const mods = (process.env.NHL94_MODS || '').split(',');
const file = path.join(__dirname, '..', '..', '..', 'modsrc', 'teamdata94.asm');
let t = fs.readFileSync(file, 'latin1');
let n = 0;
t = t.replace(/(\n\.sr[^\n]*\n(?:;[^\n]*\n)*\s*dc\.w\s+\$[0-9A-Fa-f]{2})([0-9A-Fa-f])([0-9A-Fa-f])/g, (all, head, hi, lo) => { n++; return head + lo + hi; });
if (n !== 28) { console.error(`nose4webpowerplay: expected 28 teams' scouting bytes in modsrc/teamdata94.asm, found ${n}`); process.exit(1); }
fs.writeFileSync(file, t, 'latin1');
console.log(`nose4webpowerplay: power play / penalty kill nibbles swapped for ${n} teams${mods.includes('expansion') ? ' (the league folder\'s teams keep their own columns)' : ''}`);
