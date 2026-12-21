// benchstaff prebuild: the backup goalie's two pictures in every jersey template -> output/pcs/pcsgoal.bin (16 chars a template:
// pose A, then pose B, each laid out as the side-view box man's in pcsbox.bin: 2 chars across, 4 down, down then across).
// Pose B is AdamCatalyst's pads shuffle (his bench animation's second pads sprite): the pads and skates (the pad colours from
// row 17 down, everything from row 22 down) moved 2 pixels toward the ice and 1 down; the bench shows A on 3 of every 10
// steps (pcs94.asm PcsGkAnim). The skate blade (08) is not drawn: with benchstaff no bench man shows his light blue
// skate blades (Abdul 2026-12-13, "the blue dots are offputting").
//
// The goalie is AdamCatalyst's backup goalie (his NHL 94 2024 Edition rink: cap, pads, legs out in front), pixel for
// pixel, facing left as the box man is stored, in NHL 95 PC's sprite colours as our seated man wears them: jersey A5 with
// its shades A6 / A7, shoulders A3 edged in A1 as the seated man's are (Abdul 2026-12-12: the edge was A7), skin 85 / 87, cap 92 with a B2 peak, pants B1 / B4 with a B2 stripe, pads 97 / 9B /
// 9A with 92, 9C and B4 stripes, blade 08. No stick (Abdul 2026-12-12). Every colour he uses is one the seated man (MAN below: the C port's XBOX.PPV picture 26
// (with Abdul's 2026-12-20 face shading and brown eyes) with the stick and the PC seated man 382's yoke mods/pcsprites/tools/box.py gives him) already has, so no template's colour table is needed: a goalie
// pixel takes the palette slot the man's pixel of the same PC colour has in that template's pcsbox.bin.
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', '..', 'output', 'pcs');
const MAN = [
    '.. .. .. .. .. .. .. .. .. .. .. .. .. .. .. ..',
    '.. .. .. .. .. .. .. .. .. .. .. .. .. .. .. ..',
    '.. .. .. .. .. .. .. .. .. BF BF BE .. .. .. ..',
    '.. .. .. .. .. .. .. .. BF BF BF BE BE .. .. ..',
    '.. .. .. .. .. .. .. .. BF BE BE BE BE .. .. ..',
    '.. .. .. .. .. .. .. .. 85 85 BF BE BF .. .. ..',
    '.. .. 88 .. .. .. .. .. 85 8C 86 BF BF 87 A2 ..',
    '.. .. 88 .. .. .. .. .. 85 86 86 86 86 87 A2 A3',
    '.. .. .. 88 .. .. .. .. .. 87 87 87 A3 A2 A2 A1',
    '.. .. .. 88 .. .. .. .. .. .. 49 A3 A2 A2 A2 A1',
    '.. .. .. 88 .. .. .. .. .. A3 A3 A3 A2 A2 A3 A1',
    '.. .. .. 88 .. .. .. .. .. A1 A1 9F A3 A3 A3 A1',
    '.. .. .. .. 88 .. .. .. .. A5 9C 9C 9C A5 A1 A6',
    '.. .. .. .. 88 .. .. .. .. A6 9C 9C 9C A5 A6 A5',
    '.. .. .. .. 88 .. .. .. .. A6 9A 9C 9C A6 A5 A6',
    '.. .. .. .. 88 .. .. .. .. A6 97 9A 9B A6 A7 91',
    '.. .. .. .. 88 .. .. .. A6 A6 94 97 97 A7 AA ..',
    '.. .. .. .. .. 88 00 00 92 92 AC 9B B3 90 AF B0',
    '.. .. .. .. .. 00 00 00 00 A7 A7 90 B3 AF B3 B4',
    '.. .. .. .. .. 00 00 00 00 B4 BA B3 B2 B4 B4 B4',
    '.. .. .. .. .. 00 00 B4 B3 B3 B2 B4 B4 B4 B4 B4',
    '.. .. .. .. B4 B4 B3 B3 B2 B4 B4 B4 B4 B1 B4 ..',
    '.. .. .. .. B4 BA B2 B4 B4 B4 B4 B1 B1 .. .. ..',
    '.. .. .. .. B5 B2 B4 B4 B4 .. .. .. .. .. .. ..',
    '.. .. .. .. BC BA B9 BA .. .. .. .. .. .. .. ..',
    '.. .. .. .. .. BC BC BC .. .. .. .. .. .. .. ..',
    '.. .. .. .. .. 00 00 00 .. .. .. .. .. .. .. ..',
    '.. .. .. 00 00 00 00 00 .. .. .. .. .. .. .. ..',
    '.. .. 00 00 00 00 00 00 .. .. .. .. .. .. .. ..',
    '.. .. 08 08 08 08 08 08 .. .. .. .. .. .. .. ..',
    '.. .. .. .. .. .. .. .. .. .. .. .. .. .. .. ..',
    '.. .. .. .. .. .. .. .. .. .. .. .. .. .. .. ..'
].map((r) => r.split(' '));
const GOALIE = [
    '.. .. .. .. .. .. .. .. .. .. .. .. .. .. .. ..',
    '.. .. .. .. .. .. .. .. .. .. .. .. .. .. .. ..',
    '.. .. .. .. .. .. .. B2 92 92 B2 B2 .. .. .. ..',
    '.. .. .. .. .. .. .. 92 92 92 B2 B2 .. .. .. ..',
    '.. .. .. .. .. B2 B2 B2 B2 B2 B2 B2 A6 A5 A5 A5',
    '.. .. .. .. .. .. 85 00 87 00 00 00 A3 A1 A5 A5',
    '.. .. .. .. .. .. 85 87 85 87 00 00 A3 A3 A1 A6',
    '.. .. .. .. .. .. .. 87 87 87 00 A3 A3 A3 A1 A5',
    '.. .. .. .. .. .. .. .. A3 A3 A3 A3 A3 A1 A6 A5',
    '.. .. .. .. .. .. .. A3 A3 A3 A3 A1 A1 A6 A5 A5',
    '.. .. .. .. .. .. .. A1 A1 A1 A1 A6 A5 A5 A5 A5',
    '.. .. .. .. .. 00 00 A5 A5 A5 A6 A7 A6 A5 A5 A5',
    '.. .. .. .. .. 00 00 A6 A5 A5 A7 A3 A7 A6 A5 A5',
    '.. .. .. .. .. .. .. .. A6 A7 A3 A7 A6 A7 A6 A5',
    '.. .. .. .. .. .. .. .. .. A3 A7 A6 A5 B2 A6 B2',
    '.. .. .. .. .. .. .. .. .. A6 A5 A5 A5 A5 B2 B2',
    '.. .. .. .. .. .. .. .. A7 A5 A5 A5 A5 A6 B1 B1',
    '.. .. .. .. .. .. .. 9C 97 9C 9B 97 9B B1 B1 B4',
    '.. .. .. .. .. .. 9C 92 97 92 9C 9B B1 B4 B2 B2',
    '.. .. .. .. .. 9C 92 97 92 92 9C 9A B4 B2 B4 B4',
    '.. .. .. .. 9B 9C 97 92 92 9C 9A B4 92 B4 B1 B1',
    '.. .. .. .. 9A 9B 9C 92 9C 9A 9B B4 B4 B4 .. ..',
    '.. .. .. .. B4 92 9B 9C 9A 97 97 .. .. .. .. ..',
    '.. .. .. .. 9A B4 92 9B 97 92 9B .. .. .. .. ..',
    '.. .. .. .. 9B B4 92 9B 9B 97 92 .. .. .. .. ..',
    '.. .. .. .. .. 9A B4 92 9B 97 9B .. .. .. .. ..',
    '.. .. .. .. .. 9B 9B 92 9B 9B 92 .. .. .. .. ..',
    '.. .. .. .. .. .. 9B B4 92 97 00 .. .. .. .. ..',
    '.. .. .. .. .. 9B 92 92 9B 00 00 .. .. .. .. ..',
    '.. .. .. .. .. 9B 9B 9B 00 00 00 .. .. .. .. ..',
    '.. .. .. .. .. 08 08 08 08 08 08 .. .. .. .. ..',
    '.. .. .. .. .. .. .. .. .. .. .. .. .. .. .. ..'
].map((r) => r.split(' '));
// (the goalie is the pcsprites mod's last seated man: without that mod this mod is only the coaches, coach94.asm)
if (process.env.NHL94_MODS && !process.env.NHL94_MODS.split(',').includes('pcsprites')) { console.log('benchstaff: no PC sprites, no backup goalie'); process.exit(0); }
// (mods run their prebuilds in name order, so this one comes before pcsprites.js, which puts the league's PC sprite set in
// output/pcs/, emptying it first: run it now for the box man, and write the goalie to output/obj/, which it leaves alone)
if (process.env.NHL94_MODS) {
    try { require('child_process').execFileSync(process.execPath, [path.join(__dirname, '..', 'pcsprites', 'pcsprites.js')], { stdio: 'inherit' }); } catch { process.exit(1); }
}
// the colour review's changes (mods/pcsprites/tools/pcs-review.json, set goalie, item A: {"x,y": PC colour number or null})
{
    const rv = process.env.PCS_REVIEW || path.join(__dirname, '..', 'pcsprites', 'tools', 'pcs-review.json');
    const e = fs.existsSync(rv) ? (((JSON.parse(fs.readFileSync(rv, 'utf8')).sets || {}).goalie || {}).A || {}).edits || {} : {};
    for (const [k, v] of Object.entries(e)) {
        const [x, y] = k.split(',').map(Number);
        if (GOALIE[y] && x >= 0 && x < 16) GOALIE[y][x] = v == null ? '..' : v.toString(16).toUpperCase().padStart(2, '0');
    }
}
const file = path.join(dir, 'pcsbox.bin');
if (!fs.existsSync(file)) { console.error('benchstaff: no output/pcs/pcsbox.bin (the pcsprites mod\'s data: mods/pcsprites/docs/PIPELINE.md)'); process.exit(1); }
const box = fs.readFileSync(file), n = box.length / (14 * 32);
if (!Number.isInteger(n)) { console.error('benchstaff: output/pcs/pcsbox.bin is not 14 chars a template'); process.exit(1); }
const at = (x, y) => y * 4 + (x & 8) * 16 + ((x & 7) >> 1);
// pose B: AdamCatalyst's second pads sprite (stored facing left: toward the ice is x - 2)
const PAD = new Set(['97', '9B', '9A', '9C', '92']);
const POSE_B = GOALIE.map((r) => r.map(() => '..'));
for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) {
    const v = GOALIE[y][x], moves = v !== '..' && ((y >= 17 && PAD.has(v)) || y >= 22);
    if (!moves) { if (v !== '..') POSE_B[y][x] = v; continue; }
}
for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) {
    const v = GOALIE[y][x], moves = v !== '..' && ((y >= 17 && PAD.has(v)) || y >= 22);
    if (moves && y + 1 < 32 && x - 2 >= 0) POSE_B[y + 1][x - 2] = v;
}
const out = Buffer.alloc(n * 16 * 32);
for (let t = 0; t < n; t++) {
    const slot = { '..': 0 };
    for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) {
        const b = box[t * 448 + at(x, y)], s = x & 1 ? b & 15 : b >> 4, v = MAN[y][x];
        if (v === '88' && s === 0) continue;          // (data made before the men got their sticks)
        if (v === '..' ? s !== 0 : s === 0 || (slot[v] !== undefined && slot[v] !== s)) {
            console.error(`benchstaff: template ${t}'s box man in output/pcs/pcsbox.bin is not the seated man this script knows (pixel ${x}, ${y}): update MAN in mods/benchstaff/benchGoalie.js`);
            process.exit(1);
        }
        slot[v] = s;
    }
    slot['08'] = 0;                                    // (the skate blade: not drawn, as the bench men's aren't: Abdul 2026-12-13)
    [GOALIE, POSE_B].forEach((pic, p) => {
        for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) {
            const s = slot[pic[y][x]];
            out[t * 512 + p * 256 + at(x, y)] |= x & 1 ? s : s << 4;
        }
    });
}
const obj = path.join(dir, '..', 'obj');
fs.mkdirSync(obj, { recursive: true });
fs.writeFileSync(path.join(obj, 'pcsgoal.bin'), out);
console.log(`benchstaff: the backup goalie (two pads poses) in ${n} templates -> output/obj/pcsgoal.bin`);
