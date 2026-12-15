// nose4webinstigator prebuild: with the fight mod, the instigator's minor goes to the player who started the fight,
// not to a teammate who serves it (NHLPA 93's way, which the fight mod keeps). Edits the fight mod's FightSetInst in
// modsrc/engine/fight94.asm: after its roll for the penalty, FightPen $2A for a3 (the instigator) and return (FightPen:
// AddPenalty2, or after the final horn the stats log only in a season / playoff game).
// Our own code.
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', '..', '..', 'modsrc', 'engine', 'fight94.asm');
let t = fs.readFileSync(file, 'latin1');
const at = t.indexOf('\nFightSetInst');
const roll = /\tbne\.w\tFightRts[^\r\n]*3 of 4 times no penalty[^\r\n]*\r?\n/.exec(t.slice(at));
if (at < 0 || !roll) { console.error('nose4webinstigator: FightSetInst\'s penalty roll not found in modsrc/engine/fight94.asm'); process.exit(1); }
const end = at + roll.index + roll[0].length;
t = t.slice(0, end) + '\tmove.l\t#$2A,d0\t\t\t\t\t;nose4webinstigator: the instigator minor to the fighter who started it (a3)\r\n\tjmp\t(FightPen).l\r\n' + t.slice(end);
// NHL 92's and the hybrid fights (FIGHT_STYLE 92 / hybrid) go through FightInst92: the same, after its shoulder check test
const at92 = t.indexOf('\nFightInst92');
if (at92 >= 0) {
  const chk = /\n\.chk[^\r\n]*a3 started it[^\r\n]*\r?\n/.exec(t.slice(at92));
  if (!chk) { console.error('nose4webinstigator: FightInst92\'s .chk not found in modsrc/engine/fight94.asm'); process.exit(1); }
  const e92 = at92 + chk.index + chk[0].length;
  t = t.slice(0, e92) + '\tmove.l\t#$2A,d0\t\t\t\t\t;nose4webinstigator: the instigator minor to the fighter who started it (a3)\r\n\tjmp\t(FightPen).l\r\n' + t.slice(e92);
}
fs.writeFileSync(file, t, 'latin1');
console.log('nose4webinstigator: the instigator serves his own minor');
