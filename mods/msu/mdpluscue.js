#!/usr/bin/env node
// MD+ cue for the msu mod: npm run msu:cue -- "<Sega CD disc>.cue" <rom.bin>
// Writes <rom name>.cue in the disc's folder. It is the disc's own cue (same FILE, TRACK
// and INDEX lines, so the same track numbers) with the MegaSD loop marks added:
// REM LOOP on the looping tracks (2 crowd bed, 3 scouting, 4 title, 5 intermission) and
// REM NOLOOP on the organ songs (7-78). Put the ROM in that folder under the same name.
// Genesis Plus GX switches to its MegaSD (MD+) mode when it sees those marks; without them
// it treats the cue as a Mega CD disc (MSU-MD, needs a Sega CD BIOS).
'use strict';
const fs = require('fs'), path = require('path');
const [cueIn, rom] = process.argv.slice(2);
if (!cueIn || !rom) {
  console.error('usage: npm run msu:cue -- "<Sega CD disc>.cue" <rom.bin>');
  process.exit(1);
}
const LOOP = new Set([2, 3, 4, 5]);
const lines = fs.readFileSync(cueIn, 'latin1').split(/\r?\n/);
const out = [];
let track = 0, tracks = 0;
const mark = () => {
  if (track >= 2 && track <= 78 && track !== 6) out.push(LOOP.has(track) ? '    REM LOOP' : '    REM NOLOOP');
};
for (const line of lines) {
  if (/^\s*REM\s+(NO)?LOOP\b/i.test(line)) continue;      // ours replace any old marks
  const t = /^\s*TRACK\s+(\d+)/i.exec(line);
  if (t || /^\s*FILE\s/i.test(line)) { if (track) mark(); track = 0; }
  if (t) { track = +t[1]; tracks++; }
  out.push(line);
}
if (track) mark();
while (out.length && out[out.length - 1] === '') out.pop();
if (tracks < 78) console.warn(`warning: ${tracks} tracks; the NHL '94 Sega CD disc has 79`);
const dest = path.join(path.dirname(cueIn), path.basename(rom).replace(/\.[^.]*$/, '') + '.cue');
if (path.resolve(dest) === path.resolve(cueIn)) {
  console.error('the ROM name is the disc cue name; rename the ROM so the disc cue is kept');
  process.exit(1);
}
fs.writeFileSync(dest, out.join('\r\n') + '\r\n');
console.log(`wrote ${dest} (${tracks} tracks). Put ${path.basename(rom)} next to it.`);
