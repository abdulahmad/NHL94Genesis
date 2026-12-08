// nose4webinstigator prebuild: with the fight mod, the instigator's minor goes to the player who started the fight,
// not to a teammate who serves it (NHLPA 93's way, which the fight mod keeps). Edits the fight mod's FightSetInst in
// modsrc/engine/fight94.asm: after its roll for the penalty, AddPenalty2 $2A for a3 (the instigator) and return.
// Our own code.
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', '..', 'modsrc', 'engine', 'fight94.asm');
let t = fs.readFileSync(file, 'latin1');
const at = t.indexOf('\nFightSetInst');
const roll = /\tbne\.w\tFightRts[^\r\n]*3 of 4 times no penalty[^\r\n]*\r?\n/.exec(t.slice(at));
if (at < 0 || !roll) { console.error('nose4webinstigator: FightSetInst\'s penalty roll not found in modsrc/engine/fight94.asm'); process.exit(1); }
const end = at + roll.index + roll[0].length;
t = t.slice(0, end) + '\tmove.l\t#$2A,d0\t\t\t\t\t;nose4webinstigator: the instigator minor to the fighter who started it (a3)\r\n\tjmp\t(AddPenalty2).l\r\n' + t.slice(end);
fs.writeFileSync(file, t, 'latin1');
console.log('nose4webinstigator: the instigator serves his own minor');
