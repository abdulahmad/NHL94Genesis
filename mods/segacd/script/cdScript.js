#!/usr/bin/env node
// cdScript.js: the segacd-script mod's prebuild. The Sega CD's Ron Barr script, as text (no voice): GRAPH2.BIN chunk 0
// ($5C-$F016, the disc's ScoutingReportText). The disc ends a paragraph at CR LF, except after a '!' (its text player
// skips "!" CR LF and goes on with the same line: ScoutParaOffset, UpdateScoutingDisplay in src/segacd/hockey/). Here
// "!" CR LF is taken out and CR LF becomes the cartridge's CR, so the paragraphs keep the disc's numbers and the
// cartridge's text player types them. Writes Extracted/SegaCD/Script/ and modsrc/cdmods/scriptdata94.asm: the text and
// a table of where each paragraph starts (the cartridge's player keeps a word offset, so it starts each paragraph from
// its own address).
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..', '..');
const MODSRC = path.join(ROOT, 'modsrc');
const DISC = process.env.SEGACD_DIR || path.join(ROOT, 'cdbin');
const OUTDIR = path.join(ROOT, 'Extracted', 'SegaCD', 'Script');
const file = path.join(DISC, 'GRAPH2.BIN');
if (!fs.existsSync(file)) { console.error(`segacd-script: GRAPH2.BIN not in ${DISC} (copy it from your NHL '94 Sega CD disc, or set SEGACD_DIR)`); process.exit(1); }
const g2 = fs.readFileSync(file);
let t = g2.toString('latin1', 0x5C, 0xF016);
if (!t.startsWith('\r\n\r\n') || !t.includes("Hi, I'm Ron Barr")) { console.error('segacd-script: GRAPH2.BIN chunk 0 is not the script'); process.exit(1); }
t = t.split('!\r\n').join('').split('\r\n').join('\r');
const paras = t.split('\r');
if (paras.length < 0x106) { console.error(`segacd-script: ${paras.length} paragraphs, fewer than the disc's list needs`); process.exit(1); }
fs.mkdirSync(OUTDIR, { recursive: true });
fs.writeFileSync(path.join(OUTDIR, 'script.bin'), Buffer.from(t + '\r', 'latin1'));
const asm = [';\tmods/segacd/script: the Sega CD\'s Ron Barr script (written by cdScript.js from GRAPH2.BIN)',
    `CdScoutParas\t\t\t\t\t\t\t;where each of the ${paras.length} paragraphs starts`];
let at = 0;
const offs = paras.map((p) => { const o = at; at += p.length + 1; return o; });
for (let i = 0; i < offs.length; i += 8) asm.push(`\tdc.l\t${offs.slice(i, i + 8).map((o) => `CdScoutText+${o}`).join(',')}`);
asm.push(`CdScoutParaCount\tequ\t${paras.length}`, 'CdScoutText', '\tincbin\t..\\Extracted\\SegaCD\\Script\\script.bin', '\teven', '');
fs.mkdirSync(path.join(MODSRC, 'cdmods'), { recursive: true });
fs.writeFileSync(path.join(MODSRC, 'cdmods', 'scriptdata94.asm'), asm.join('\n'), 'latin1');
console.log(`segacd-script: ${paras.length} paragraphs, ${t.length} bytes`);
