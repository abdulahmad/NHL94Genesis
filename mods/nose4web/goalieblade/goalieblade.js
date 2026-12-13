// nose4webgoalieblade prebuild: the bottom goalie's stick blade where the top goalie's is, mirrored. Each frame of the
// game has a hot spot (HotList: a signed x and y byte a frame), and a puck at the ice near it touches the stick. The
// goalie's facing-up frames (the bottom goalie's) do not mirror his facing-down ones: his blade sits nearer his body.
// This gives each facing-up frame the hot spot of its facing-down partner with y turned over (a glove frame takes the
// other hand's: facing up his right hand is on screen-right, facing down on screen-left). The sideways frames serve
// both nets and stay. Reads Extracted/NHL94/Graphics/Hotlist.bin (from your ROM) and writes Hotlistmod.bin beside it,
// which this mod's src.patch includes in its place. Our own code.
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', '..', '..', 'Extracted', 'NHL94', 'Graphics');
const name = fs.readdirSync(dir).find(f => f.toLowerCase() === 'hotlist.bin');
const d = Buffer.from(fs.readFileSync(path.join(dir, name)));
if (d.length !== 838 * 2) { console.error('nose4webgoalieblade: Hotlist.bin is not the cartridge\'s (838 frames)'); process.exit(1); }
// facing-up frame <- facing-down partner: ready, glove right, glove left for up, up-right, up-left
const pairs = [[407, 419], [408, 421], [409, 420], [410, 416], [411, 418], [412, 417], [428, 422], [429, 424], [430, 423]];
for (const [up, down] of pairs) {
    d.writeInt8(d.readInt8(2 * down), 2 * up);
    d.writeInt8(-d.readInt8(2 * down + 1), 2 * up + 1);
}
fs.writeFileSync(path.join(dir, 'Hotlistmod.bin'), d);
console.log('nose4webgoalieblade: the bottom goalie\'s stick blade (9 frames)');
