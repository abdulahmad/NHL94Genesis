#!/usr/bin/env node
// build.js: the whole NHL 94 build, one line per step, on Windows and Linux (wine).
//   node tools/build.js [retail|dev|season] [--verbose] full ROM -> output/nhl94.bin (nhl94-dev.bin / nhl94-season.bin)
//   node tools/build.js --seg <name|--all> [--verbose] full ROM, then compare one segment (a file src/nhl94.asm
//                                                      includes) or all of them with the same range of nhl94retail.bin
//   node tools/build.js --segacd [--verbose]           Sega CD fragments, compared with cdbin/
//   node tools/build.js --mods <a,b,...> [--verbose]   a mod ROM: src/ + the mods in mods/ (docs/MODS.md) ->
//                                                      output/nhl94-<a>-<b>.bin (names: mods.lib.js romFile); `npm run mods` picks them
// --no-color (or NO_COLOR) turns the colors off; they are also off when the output is not a terminal.
// retail: CHECKSUM=1 and verified against nhl94retail.bin. dev: CHECKSUM=0, not verified.
// season: the same as --mods season (mods/season; its prebuild needs the NHL 95 ROM: in the repo folder under any name, or NHL95_ROM), not verified.
// The checksum environment variable (set checksum=0 on Windows, checksum=0 node ... on Linux) overrides the default.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'output');
const OBJ = path.join(OUT, 'obj');   // generated intermediates, emptied before each build
const { ROMS, findRom } = require('./roms');
const { formatAssemblerFailureDetail, hasBranchOutOfRange } = require('./assembleHints');
const EXPANDING_ROM_FILL_HINT = 'the 1 MB fill in src/nhl94.asm';
const WIN = process.platform === 'win32';

const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
// ANSI colors: off when stdout is not a terminal, NO_COLOR is set, or --no-color. Windows 10+ cmd and
// PowerShell take ANSI codes from Node directly.
const color = process.stdout.isTTY && !('NO_COLOR' in process.env) && !args.includes('--no-color');
const sgr = (code) => (t) => (color ? `\x1b[${code}m${t}\x1b[0m` : String(t));
const c = { dim: sgr('2'), cyan: sgr('36'), green: sgr('32'), yellow: sgr('33'), red: sgr('31'), bold: sgr('1') };
// Values (numbers, $hex, output paths) bold; OK / MATCH green; warnings yellow.
const paint = (t) => t
    .replace(/(output\/\S+|\$[0-9A-F]+|\b\d+(?:\.\d+)?s?\b)/g, (m) => c.bold(m))
    .replace(/\b(MATCH|OK)\b/g, (m) => c.green(m))
    .replace(/\b([1-9]\d*)(\x1b\[0m)? (warnings|skipped)/g, (m) => c.yellow(m))
    .replace(/not verified \([^)]*\)/, (m) => c.yellow(m));
const segIdx = args.indexOf('--seg');
const seg = segIdx >= 0 ? args[segIdx + 1] : null;
const mode = args.find((a) => a === 'retail' || a === 'dev' || a === 'season') || 'retail';
const env = (k) => process.env[k] ?? process.env[k.toUpperCase()] ?? process.env[k.toLowerCase()];
// --mods a,b: the ROM mods in mods/ (tools/mods.lib.js); src/ is copied to modsrc/ with them laid over it
const modsLib = require('./mods.lib');
const modsIdx = args.indexOf('--mods');
let modList = [];
if (modsIdx >= 0) {
    const names = (args[modsIdx + 1] || '').split(',').map((t) => t.trim()).filter(Boolean);
    if (mode === 'season' && !names.includes('season')) names.unshift('season');
    try { modList = modsLib.resolve(names); } catch (e) { console.error(e.message); process.exit(1); }
    if (!modList.length) { console.error('--mods needs a list, e.g. --mods organ (npm run mods lists them)'); process.exit(1); }
}
if (modsIdx < 0 && mode === 'season') modList = modsLib.resolve(['season']);   // build:season = --mods season
// ROM sizes (Abdul 2026-12-11) for a build with the PC sprites: --sizes default, --sizes extended
// (4,7,8,10,15,32,unlimited), or a list of MB. Default 4,7,15,32,unlimited (Abdul 2026-12-13: 4 and 7 matter most, then 32 and
// unlimited; 8 and 10 are optional, not built unless asked). 4 MB: the plain cartridge (the base templates); past 4 MB the SSF2 mapper pages one
// more jersey template per 512 KB bank: (size - 4) x 2 banks. A size whose bank count is not the data's own is built
// again with that size's data (PCS_SIZE, mods/pcsprites/pcsprites.js), and the 32 MB one with the ssffs mod (krikzz's
// ssf-fs: banks past 8 MB from the SD card on a Mega EverDrive Pro). docs/MODS.md "ROM sizes".
// "unlimited" (999 here): every template the league has, past 32 MB if need be, for a Mega EverDrive Pro with ssf-fs
const UNLIMITED = 999;
const SIZE_SETS = { default: [4, 7, 15, 32, UNLIMITED], extended: [4, 7, 8, 10, 15, 32, UNLIMITED] };
const sizeLabel = (mb) => (mb === UNLIMITED ? 'unlimited' : `${mb} MB`);
const sizesIdx = args.indexOf('--sizes');
const sizeArg = sizesIdx >= 0 ? args[sizesIdx + 1] : env('ROM_SIZES') || 'default';
const romSizes = SIZE_SETS[String(sizeArg).toLowerCase()] || String(sizeArg).split(',').map((x) => (/^(unlimited|max)$/i.test(x.trim()) ? UNLIMITED : Number(x))).filter((x) => (x >= 4 && x <= 32) || x === UNLIMITED);
const childSize = Number(env('PCS_SIZE') || 0);   // (a size's own build, started by the build for the other sizes)
if (childSize >= 32 && modList.some((m) => m.name === 'pcsprites')) {
    try { modList = modsLib.resolve([...modList.map((m) => m.name), 'ssffs']); } catch (e) { console.error(e.message); process.exit(1); }
}
// several rosters (LEAGUE_SET=A;B;...): the rosters mod (the setup menu's Roster line, the save's roster)
if (modList.some((m) => m.name === 'expansion') && String(env('LEAGUE_SET') || '').split(';').filter((s) => s.trim()).length > 1 && !modList.some((m) => m.name === 'rosters')) {
    try { modList = modsLib.resolve([...modList.map((m) => m.name), 'rosters']); } catch (e) { console.error(e.message); process.exit(1); }
}
// a league folder's rules (format.ini [rules]: faceoff_dots, icing, rink, arenas, lines, overtime_skaters) tick the mods that play them
{
    const ruleMods = modsLib.leagueRuleMods(modList);
    if (ruleMods.length) { modList = modsLib.resolve([...modList.map((m) => m.name), ...ruleMods]); console.log(`league rules (format.ini): ${ruleMods.join(', ')}`); }
    // (the settings those play with: overtime_skaters -> nose4webovertime's, only when the league ticked it, not you)
    if (ruleMods.includes('nose4webovertime')) Object.assign(process.env, modsLib.leagueRuleEnv());
}
const modded = modList.length > 0;
// the assembler defines the chosen mods ask for (mod.json "defines"), e.g. season's SEASON=1
const modDefines = Object.assign({}, ...modsLib.list().map((m) => Object.fromEntries(Object.keys(m.defines || {}).filter((k) => k !== 'LEAGUE').map((k) => [k, 0]))),
    ...modList.map((m) => m.defines || {}));   // a mod's switch is 0 unless the mod is picked (another mod's files may test it)
const modSwitches = Object.fromEntries(Object.entries(modDefines).filter(([k]) => k !== 'LEAGUE'));
const SRCDIR = modded ? modsLib.MODSRC : path.join(ROOT, 'src');
const checksum = env('checksum') !== undefined ? (env('checksum') === '0' ? 0 : 1) : ((mode === 'dev' || mode === 'season' || modded) && !seg ? 0 : 1);
// LEAGUE=32: the season's league is 32 teams (the port's build for a roster set of 32 teams; output nhl94-season32.bin)
const league = modDefines.LEAGUE !== undefined ? modDefines.LEAGUE : env('league') === '32' ? 32 : 0;   // the expansion mod sets it

let steps = modded ? 8 : 7;
let n = 0;
// Each step is two lines: "[n/6] <step>  <description>", then the result under the description.
// In a colour terminal the step line shows a spinner and a yellow step name while it runs, and is
// redrawn with a green check or a red cross when it ends (cut to the terminal width so it never
// wraps). Otherwise both lines are printed once, after the step.
const ABOUT = {
    names: 'put the real player names and team nicknames (extracted from the ROM) into a copy of src/teamdata94.asm',
    mods: 'copy src/ to modsrc/ and lay the chosen mods (mods/<name>/) over it',
    prebuild: 'check the retail ROM and extract graphics/sound assets into Extracted/',
    z80: 'asm80 builds the Z80 sound driver from src/sound/z80_snd_drv93.asm and checks it against the ROM bytes',
    assemble: 'SNASM68k turns src/*.asm into a raw ROM image',
    fixopcodes: "patch the instructions where SNASM picks a different encoding than EA's original assembler",
    fixrom: 'pad to a valid ROM size, write the header end address and the checksum',
    verify: 'compare byte-for-byte with the retail ROM',
    output: 'delete built ROMs and intermediates in output/',
    Extracted: 'delete extracted graphics/sound assets (rebuilt by the next build)',
};
const live = color;
// Braille spinner and check marks need a UTF-8 terminal; old Windows consoles get ASCII.
const utf8 = WIN ? Boolean(process.env.WT_SESSION || process.env.TERM_PROGRAM || process.env.ConEmuANSI)
    : /utf-?8/i.test(process.env.LC_ALL || process.env.LC_CTYPE || process.env.LANG || '');
const SPIN = utf8 ? ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'] : ['|', '/', '-', '\\'];
const OK = utf8 ? '✅' : 'OK';
const BAD = utf8 ? '❌' : 'X';
const MARK = 2;                                                      // columns of the mark: the emoji are two wide
const wide = (m) => /\p{Extended_Pictographic}/u.test(m) ? 1 : 0;   // extra columns beyond .length
const padMark = (m) => m + ' '.repeat(Math.max(0, MARK - m.length - wide(m)));
const INDENT = ' '.repeat(`[0/0] ${live ? ' '.repeat(MARK + 1) : ''}${''.padEnd(10)} `.length);
let current = null;
let dirty = false;
let timer = null;
let frame = 0;
function header(name, paintName, mark) {
    const head = `[${n}/${steps}] ${live ? `${padMark(mark)} ` : ''}${name.padEnd(10)} `;
    let desc = ABOUT[name] || '';
    const width = live ? (process.stdout.columns || 80) - 1 : Infinity;
    if (head.length + wide(mark) + desc.length > width) desc = desc.slice(0, Math.max(0, width - head.length - wide(mark) - 1)) + (width > head.length ? '…'.slice(0, utf8 ? 1 : 0) : '');
    const markPart = live ? `${paintName(padMark(mark))} ` : '';
    return `${c.cyan(`[${n}/${steps}]`)} ${markPart}${paintName(name.padEnd(10))} ${c.dim(desc)}`;
}
const draw = (text) => process.stdout.write(`\r\x1b[2K${text}`);
function stopSpin() { if (timer) { clearInterval(timer); timer = null; } }
function begin(name) {
    n++;
    current = name;
    dirty = false;
    if (!live) return;
    frame = 0;
    draw(header(name, c.yellow, SPIN[0]));
    timer = setInterval(() => { frame = (frame + 1) % SPIN.length; draw(header(name, c.yellow, SPIN[frame])); }, 80);
}
function finish(name, paintName, mark) {
    if (current !== name) begin(name);
    stopSpin();
    if (!live) console.log(header(name, (t) => t, ''));
    else if (!dirty) draw(`${header(name, paintName, mark)}\n`);
    else console.log(header(name, paintName, mark));
    current = null;
}
// Output is wrapped to the terminal width (a TTY only), each continuation line indented under its text, so long messages stay aligned.
// Colors (ANSI codes) do not count toward the width.
const visible = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');
function wrap(text) {
    const width = process.stdout.columns ? process.stdout.columns - 1 : Infinity;
    const out = [];
    for (const raw of String(text).replace(/\s+$/, '').split(/\r?\n/)) {
        const lead = /^\s*/.exec(raw)[0];
        const room = Math.max(20, width - INDENT.length - lead.length - 2);
        if (visible(raw).length - lead.length <= room + 2) { out.push(raw); continue; }
        let line = lead;
        for (let word of raw.slice(lead.length).split(' ')) {
            while (visible(word).length > room && !word.includes('\x1b')) {   // an unbreakable token (a long path)
                if (line.trim()) { out.push(line); line = lead + '  '; }
                out.push(line + word.slice(0, room)); word = word.slice(room); line = lead + '  ';
            }
            if (line.trim() && visible(line).length + 1 + visible(word).length > room + lead.length + 2) { out.push(line); line = lead + '  '; }
            line += (line.trim() ? ' ' : '') + word;
        }
        out.push(line);
    }
    return out;
}
const step = (name, text) => { finish(name, c.green, OK); console.log(wrap(text).map((l) => INDENT + paint(l)).join('\n')); };
function detail(text, always) {
    if ((!verbose && !always) || !text.trim()) return;
    if (live && current && !dirty) { stopSpin(); process.stdout.write('\n'); }
    dirty = true;
    console.log(wrap(text).map((l) => INDENT + l).join('\n'));
}
function fail(name, text, log, label = 'FAILED') {
    finish(name, c.red, BAD);
    console.log(wrap(`${label}: ${text}`).map((l, i) => INDENT + (i ? l : l.replace(label, c.red(label)))).join('\n'));
    if (log) console.log(wrap(log).map((l) => INDENT + l).join('\n'));
    // (several rosters take room before the PC sprites' pool: a roster of the cartridge's art keeps the stock logos and
    // cards, rosters on different rinks each carry their own rink and arena rinks)
    if (log && /tile pool passes/.test(log) && modList.some((m) => m.name === 'rosters'))
        console.log(wrap('note: the extra rosters need room in window 2 before the PC sprites\' pool (each roster\'s own rink and arena rinks when their rink markings differ; the cartridge\'s logos and cards for a roster of the cartridge\'s art): make the PC sprites data with one base template fewer (PCS_NBASE=5 npm run pcs:data -- SET), or give the rosters the same rink markings (format.ini [rules] rink)').map((l) => INDENT + l).join('\n'));
    console.log(c.red(`BUILD FAILED at ${name}`));
    process.exit(1);
}
// Child processes run async (spawn) so the spinner keeps turning while the assembler works.
function run(cmd, argv, opts = {}) {
    return new Promise((resolve) => {
        const chunks = [];
        let p;
        try { p = spawn(cmd, argv, { cwd: ROOT, ...opts }); } catch (e) { resolve({ status: -1, out: String(e) }); return; }
        p.stdout.on('data', (d) => chunks.push(d));
        p.stderr.on('data', (d) => chunks.push(d));
        p.on('error', (e) => resolve({ status: -1, out: Buffer.concat(chunks).toString('latin1') + String(e) }));
        p.on('close', (code) => resolve({ status: code, out: Buffer.concat(chunks).toString('latin1') }));
    });
}
// The child tools get the color / emoji choice of this terminal (prebuild.js colors its ROM message with it).
const node = async (script, argv) => {
    const r = await run(process.execPath, [path.join(__dirname, script), ...argv], { env: { ...process.env, ...(color ? { NHL_COLOR: '1' } : {}), NHL_EMOJI: utf8 ? '1' : '0' } });
    r.out = Buffer.from(r.out, 'latin1').toString('utf8');                 // run() reads output as latin1 (the assembler's); these tools write UTF-8
    return r;
};

// The generated file gets each player's id (the number of his placeholder, P001) as a comment at the end of his row, followed by the
// name of his player card picture (Card001, see tools/playerCards.js) when he has one.
const idNote = (rest, ph, card) => rest + (rest.includes(';') ? ' ' : '\t;') + ph.slice(0, 4) + (card ? ' ' + card : '');
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

const sizeJobs = [];   // (ROM sizes built after this one: step 6)
(async () => {
    if (args.includes('--clean')) {
        steps = 2;
        const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((a, e) => {
            const f = path.join(d, e.name);
            if (e.isDirectory()) { const r = walk(f); return [a[0] + r[0], a[1] + r[1]]; }
            return [a[0] + 1, a[1] + fs.statSync(f).size];
        }, [0, 0]);
        for (const dir of ['output', 'Extracted']) {
            begin(dir);
            const full = path.join(ROOT, dir);
            if (!fs.existsSync(full)) { step(dir, 'already clean'); continue; }
            const [files, bytes] = walk(full);
            try { fs.rmSync(full, { recursive: true, force: true }); } catch (e) { fail(dir, e.message); }
            step(dir, `removed ${files} files, ${(bytes / 1048576).toFixed(1)} MB`);
        }
        console.log(c.green('CLEAN'));
        return;
    }
// --segacd: the transcribed Sega CD fragments (src/segacd/, options per fragment in tools/segacd.json),
// compared with the disc files in cdbin/ by tools/verifySegacd.js. Does not touch the cartridge build.
if (args.includes('--segacd')) {
    steps = 2;
    ABOUT.assemble = 'SNASM68k assembles each src/segacd/*.asm fragment with its own options';
    ABOUT.verify = 'compare each fragment with its bytes on the disc (cdbin/)';
    const frags = require('./segacd.json');
    const BUILD = OBJ;
    const CD = path.join(OUT, 'segacd');
    // output/obj/ is shared by all builds: empty it so this build cannot pick up another build's intermediates.
    fs.rmSync(OBJ, { recursive: true, force: true });
    fs.mkdirSync(OBJ, { recursive: true });
    fs.mkdirSync(CD, { recursive: true });
    require('child_process').execFileSync('node', [path.join(__dirname, 'extractAssetsSegaCD.js')], { stdio: 'ignore' });
    // names: src/segacd/hockey/teamdata94cd.asm holds placeholders instead of the licensed player names and team
    // nicknames (like src/teamdata94.asm); the extractor wrote the real ones from the disc. Copy with each placeholder
    // replaced, hockey.asm includes the copy. A name has the length of its placeholder (the Player macro writes the row length).
    {
        begin('names');
        const rd = (f) => { const l = fs.readFileSync(path.join(ROOT, 'Extracted', 'SegaCD', 'HOCKEY', f), 'latin1').split('\n'); if (l[l.length - 1] === '') l.pop(); return l; };
        const players = rd('PlayerNames.txt'), nicks = rd('TeamNicknames.txt');
        let p = 0;
        const srcT = path.join(ROOT, 'src', 'segacd', 'hockey', 'teamdata94cd.asm');
        const outT = fs.readFileSync(srcT, 'latin1')
            .replace(/^([ \t]*Player[ \t]+')((?:[^']|'')*)(')/gm, (m, a, ph, z) => {
                const real = players[p++];
                if (real === undefined) fail('names', `${rel(srcT)} has more Player rows than PlayerNames.txt has names (${players.length})`);
                if (real.length !== ph.replace(/''/g, "'").length) fail('names', `Player row ${p}: '${real}' does not have the length of '${ph}'`);
                return a + real.replace(/'/g, "''") + z;
            })
            .replace(/'(N(\d\d)_*)'/g, (m, ph, id) => {
                const real = nicks[Number(id) - 1];
                if (real === undefined || real.length !== ph.length) fail('names', `nickname ${id} '${real}' does not fit '${ph}'`);
                return "'" + real.replace(/'/g, "''") + "'";
            });
        if (p !== players.length) fail('names', `PlayerNames.txt has ${players.length} names, teamdata.asm has ${p} Player rows`);
        fs.writeFileSync(path.join(OBJ, 'hockey_teamdata.asm'), outT, 'latin1');
        step('names', `${p} player names, ${nicks.length} team nicknames -> ${rel(path.join(OBJ, 'hockey_teamdata.asm'))}`);
    }
    const exe = path.join(ROOT, 'assembler', 'Assembler.exe');
    begin('assemble');
    const t0 = Date.now();
    for (const f of frags) {
        const out = path.join(CD, `${f.name}.bin`);
        fs.rmSync(out, { force: true });
        const a = ['/p', '/m', '/g', ...f.options, `segacd\\${f.name}.asm,..\\output\\segacd\\${f.name}.bin,..\\output\\obj\\${f.name},..\\output\\obj\\${f.name}`];
        const r = await (WIN ? run(exe, a, { cwd: path.join(ROOT, 'src') })
            : run('wine', [exe, ...a], { cwd: path.join(ROOT, 'src'), env: { ...process.env, WINEDEBUG: '-all' } }));
        const logPath = path.join(BUILD, `Build_${f.name}.log`);
        fs.writeFileSync(logPath, r.out, 'latin1');
        const sum = r.out.match(/(\d+) error\(s\) from/);
        if (!sum || Number(sum[1]) > 0 || !fs.existsSync(out)) {
            const lines = r.out.split(/\r\n|\n|\r/);
            fail('assemble', `${f.name} (see ${rel(logPath)})`, formatAssemblerFailureDetail(lines, { fillHint: EXPANDING_ROM_FILL_HINT })
                || lines.filter((l) => /\.(asm|inc|mac)\(\d+|error|not recognised|undefined/i.test(l) && !/error\(s\) from/.test(l)).slice(0, 40).join('\n') || lines.slice(-20).join('\n'));
        }
        detail(`${f.name}: ${sum[0]} -> ${rel(out)}`);
    }
    step('assemble', `${frags.length} fragments, 0 errors in ${((Date.now() - t0) / 1000).toFixed(1)}s -> output/segacd/`);
    begin('verify');
    // The six disc files are the user's own: copied from the data track of an NHL '94 Sega CD disc, not
    // built here and not in the repo (cdbin/ is gitignored). Name every missing one before comparing.
    const DISC = ['MAIN.BIN', 'STARTER.BIN', 'HOCKEY.BIN', 'PLAYER.BIN', 'GRAPH2.BIN', 'GTABLE.BIN'];
    const missing = DISC.filter((n) => !fs.existsSync(path.join(ROOT, 'cdbin', n)));
    if (missing.length) {
        fail('verify', `missing Sega CD disc file(s) in cdbin/: ${missing.join(', ')}`,
            `The fragments assembled into output/segacd/; the compare needs the six files from the data track\n`
            + `of your own NHL '94 Sega CD disc (${DISC.join(', ')}) copied into cdbin/.\n`
            + 'They are not build products and are not in the repo. See docs/segacd.md.', 'MISSING INPUT');
    }
    const r = await node('verifySegacd.js', []);
    const matches = (r.out.match(/ MATCH /g) || []).length;
    if (r.status !== 0) {
        fail('verify', r.out.trim().split(/\r?\n/).pop(), verbose ? r.out : '', /missing .*cdbin/.test(r.out) ? 'FAILED' : 'MISMATCH');
    }
    step('verify', `MATCH ${matches} fragments against cdbin/`);
    detail(r.out);
    process.exit(0);
}

if (segIdx >= 0 && !seg) {
    console.error('--seg needs a segment name or --all');
    process.exit(1);
}
// A segment build is the full build; the verify step then compares the segment's address range only.
const name = 'nhl94';
// Intermediate files go in output/obj/: the raw assembler image, its listing and the log.
// The one result is output/<final>: nhl94.bin (retail or a segment check) or nhl94-dev.bin.
const BUILD = OBJ;
const bin = path.join(BUILD, `${name}.raw.bin`);
const lst = path.join(BUILD, `${name} .lst`);
const fixed = path.join(BUILD, `modified_${name}.raw.bin`);
const logPath = path.join(BUILD, `Build_${name}.log`);
// a modded ROM's name: tools/mods.lib.js romFile (short labels; a long list -> nhl94-<N>mods-<hash>.bin + a .txt list)
const romFile = modded ? modsLib.romFile(modList.filter((m) => m.name !== 'ssffs'), {   // (ssffs: the 32 MB size's own, not a pick)
    dev: !seg && mode === 'dev', league: !!league }) : null;
const final = romFile ? romFile.file : `nhl94${!seg && mode === 'dev' ? '-dev' : ''}.bin`;
const sizeName = (f, mb) => f.replace(/\.bin$/, mb === UNLIMITED ? '-unlimited.bin' : `-${mb}mb.bin`);
const mod = path.join(OUT, childSize ? sizeName(final, childSize) : final);   // (4: the 4 MB file's own build, -4mb.bin, then put in place of the base one)

// output/obj/ is shared by all builds: empty it so this build cannot pick up another build's intermediates.
fs.rmSync(OBJ, { recursive: true, force: true });
fs.mkdirSync(OBJ, { recursive: true });

// 1. prebuild: ROM check and Extracted/ assets (and output/obj/teamcounts.inc).
{
    begin('prebuild');
    const r = await node('prebuild.js', ['retail']);
    if (r.status !== 0) fail('prebuild', 'ROM or asset extraction', r.out);
    let count = '?';
    try { count = JSON.parse(fs.readFileSync(path.join(ROOT, 'Extracted', '.extract-complete.json'), 'utf8')).files.length; } catch (e) { /* keep ? */ }
    step('prebuild', `ROM OK, ${count} assets extracted`);
    detail(r.out);
    if (modded) {
        begin('mods');
        let notes;
        try { notes = modsLib.prepare(modList); } catch (e) { fail('mods', 'mods', e.message); }
        fs.writeFileSync(path.join(OBJ, 'modinfo.inc'), modsLib.modInfo(modList), 'latin1');   // (the boot screen's league, mods, date)
        // the mods' switches (mod.json "defines", 0 when not picked) go in modsrc/moddefs.inc, not on the assembler's
        // command line: SNASM68K garbles its output (no summary line) once the command line passes about 256 characters
        // (ROSTERRINKS: several rosters on different rinks, each roster's own in its league: the expansion's getLeague.js sets it)
        fs.writeFileSync(path.join(SRCDIR, 'moddefs.inc'), Object.entries(modSwitches).map(([k, v]) => `${k}\tequ\t${v}\t\t;mod.json "defines"`).join('\r\n') + '\r\nROSTERRINKS\tequ\t0\t\t;getLeague.js\r\n', 'latin1');
        const topAsm = path.join(SRCDIR, 'nhl94.asm');
        fs.writeFileSync(topAsm, '\tinclude\tmoddefs.inc\t\t;the mods\' switches (tools/build.js)\r\n' + fs.readFileSync(topAsm, 'latin1'), 'latin1');
        // ("prebuildLast": after every other mod's prebuild: packpics packs the pictures the others left in place)
        for (const m of [...modList.filter((x) => !x.prebuildLast), ...modList.filter((x) => x.prebuildLast)]) {
            if (!m.prebuild) continue;
            // (NHL94_MODS: the mods of this build, for a prebuild whose checks depend on them: the expansion's league with the season)
            const r3 = await run(process.execPath, [path.join(m.dir, m.prebuild)], { env: { ...process.env, NHL94_MODS: modList.map((x) => x.name).join(',') } });
            if (r3.status !== 0) fail('mods', `mod ${m.name} (mods/${m.name}/${m.prebuild})`, r3.out);
            if (verbose) detail(r3.out);
            else detail(r3.out.split('\n').filter((l) => /^warning /.test(l)).join('\n'), true);   // (what a mod leaves out: always said)
        }
        step('mods', `${notes.join('; ')} -> ${rel(modsLib.MODSRC)}/`);
    }
}

// 2. z80: asm80 (npm devDependency) assembles src/sound/z80_snd_drv93.asm into output/obj/z80_snd_drv93.bin, which
// sound94.asm includes. It must equal the bytes extracted from the ROM (Extracted/NHL94/Sound/z80_snd_drv93.bin)
// except Z80 $278-$27C, the FM patch address operands that sound94.asm writes from fm_instrument_patches.
{
    begin('z80');
    fs.mkdirSync(BUILD, { recursive: true });
    const src = path.join(ROOT, 'src', 'sound', 'z80_snd_drv93.asm');
    const out = path.join(BUILD, 'z80_snd_drv93.bin');
    let asm80;
    try { asm80 = require.resolve('asm80/asm80.js'); } catch (e) { fail('z80', 'asm80 is not installed, run npm i'); }
    fs.rmSync(out, { force: true });
    // asm80 writes the output (and its .lst) relative to the source folder.
    const r = await run(process.execPath, [asm80, '-m', 'Z80', '-t', 'bin', '-o', path.relative(path.dirname(src), out), path.relative(ROOT, src)]);
    const zlog = path.join(BUILD, 'Build_z80_snd_drv93.log');
    fs.writeFileSync(zlog, r.out, 'latin1');
    if (r.status !== 0 || !fs.existsSync(out) || /ERROR/.test(r.out)) fail('z80', `asm80 failed, see ${rel(zlog)}`, r.out.split(/\r?\n/).slice(-12).join('\n'));
    detail(r.out);
    const built = fs.readFileSync(out);
    const ref = fs.readFileSync(path.join(ROOT, 'Extracted', 'NHL94', 'Sound', 'z80_snd_drv93.bin'));
    let i = 0;
    while (i < built.length && i < ref.length && (built[i] === ref[i] || (i >= 0x278 && i < 0x27D))) i++;
    if (built.length !== ref.length || i < built.length) fail('z80', `${rel(out)} (${built.length} bytes) differs from the ROM bytes (${ref.length} bytes) at Z80 $${i.toString(16).toUpperCase()}`, null, 'MISMATCH');
    step('z80', `MATCH ${built.length} bytes (except the FM patch address at $278-$27C) == ROM $1AD90-$1B01A -> ${rel(out)}`);
}

// 3. names: src/teamdata94.asm holds placeholders instead of the licensed names (the NHLPA player names
// and the NHL team nicknames). The extractor writes the real ones from the ROM to Extracted/PlayerNames.txt and
// Extracted/TeamNicknames.txt (one per line, in source order); this copies the file to output/obj/ with each
// placeholder replaced, and nhl94.asm includes the copy. A name must have the length of its placeholder (the Player macro
// writes the row length). Player rows are replaced in order; a nickname placeholder is 'N' + its two-digit number in
// TeamNicknames.txt, padded with '_'.
{
    begin('names');
    const read = (f) => { const l = fs.readFileSync(path.join(ROOT, 'Extracted', f), 'latin1').split('\n'); if (l[l.length - 1] === '') l.pop(); return l; };
    const players = read('PlayerNames.txt'), nicks = read('TeamNicknames.txt');
    const cards = require('./playerCards').playerCards();
    let p = 0, unnumbered = 0;
    const used = new Set(), seen = new Set();
    const nickRe = /'(N(\d\d)_*)'/g;
    const put = (name, dir = SRCDIR, outName = name) => {
        const src = path.join(dir, name);
        const out = fs.readFileSync(src, 'latin1')
            .replace(/^([ \t]*Player[ \t]+')((?:[^']|'')*)(')([^\r\n]*)/gm, (m, a, ph, z, rest) => {
                // a placeholder P<n> is the n-th name, so a mod may drop Player rows (segacd-rosters); else the next in order
                const id = /^P(\d+)_*$/.exec(ph);
                const k = id ? Number(id[1]) - 1 : p;
                if (!id) unnumbered++;
                if (seen.has(k)) fail('names', `${rel(src)}: player ${k + 1} has two Player rows`);
                seen.add(k);
                p++;
                const real = players[k];
                if (real === undefined) fail('names', `${rel(src)} has more Player rows than PlayerNames.txt has names (${players.length})`);
                const want = ph.replace(/''/g, "'").length;
                if (real.length !== want) fail('names', `Player row ${p}: the name '${real}' has ${real.length} characters, its placeholder '${ph}' has ${want}`);
                return a + real.replace(/'/g, "''") + z + idNote(rest, ph, cards[k] && cards[k].card);
            })
            .replace(nickRe, (m, ph, id) => {
                const real = nicks[Number(id) - 1];
                if (real === undefined) fail('names', `${rel(src)}: nickname placeholder '${ph}' has no entry in TeamNicknames.txt (${nicks.length})`);
                if (real.length !== ph.length) fail('names', `nickname ${id}: '${real}' has ${real.length} characters, its placeholder '${ph}' has ${ph.length}`);
                used.add(id);
                return "'" + real.replace(/'/g, "''") + "'";
            });
        fs.writeFileSync(path.join(BUILD, outName), out, 'latin1');
    };
    fs.mkdirSync(BUILD, { recursive: true });
    put('teamdata94.asm');
    fs.writeFileSync(path.join(BUILD, 'PlayerCards.txt'), cards.map((r, i) => `P${String(i + 1).padStart(3, '0')}\t${r.team}\t${r.slot}\t${r.card || '-'}`).join('\n') + '\n');   // every player with his team, roster index and card (- when none)
    // every name used once, unless the rows are all numbered placeholders (a mod may drop players: segacd-rosters)
    if (p !== players.length && (unnumbered || p > players.length)) fail('names', `PlayerNames.txt has ${players.length} names, src/teamdata94.asm has ${p} Player rows`);
    if (modList.some((m) => m.relocate)) { p = 0; unnumbered = 0; seen.clear(); put('teamdata94.asm', path.join(ROOT, 'src'), 'teamdata94.stock.asm'); }   // for the stock reference assemble
    step('names', `${p} player names, ${nicks.length} team nicknames, ${cards.filter((r) => r.card).length} player cards -> ${rel(path.join(BUILD, 'teamdata94.asm'))}`);
}

// 4. assemble: SNASM68k, directly on Windows, under wine elsewhere. Its console output is the log.
{
    begin('assemble');
    fs.mkdirSync(BUILD, { recursive: true });
    for (const f of [bin, fixed, mod]) fs.rmSync(f, { force: true });
    const src = 'nhl94.asm';
    const exe = path.join(ROOT, 'assembler', 'Assembler.exe');
    const assemble = (oname, dir, defs) => {
        const o = `..\\output\\obj\\${oname}`;
        const asmArgs = ['/p', '/m', '/g', '/o', 'd-', '/o', 's-', '/o', 'r+', '/o', 'l+', '/o', 'l.', '/o', 'ow+', '/o', 'op-',
            '/o', 'os+', '/o', 'oz+', '/o', 'omq-', '/o', 'oaq+', '/o', 'osq+',
            ...Object.entries(defs).flatMap(([k, v]) => ['/e', `${k}=${v}`]), `${src},${o}.raw.bin,${o},${o}`];
        // the arguments go in a response file (@file): SNASM's command line is short, and a ninth mod switch
        // (all of them are passed, 0 when not picked) overflowed it and broke even the stock build
        fs.writeFileSync(path.join(BUILD, `${oname}.rsp`), asmArgs.join(' '), 'latin1');
        const rsp = [`@..\\output\\obj\\${oname}.rsp`];
        const r = WIN ? run(exe, rsp, { cwd: dir })
            : run('wine', [exe, ...rsp], { cwd: dir, env: { ...process.env, WINEDEBUG: '-all' } });
        // (from the command line SNASM named the listing '<name> .lst'; the tools read that name)
        const lst = () => { const a = path.join(BUILD, `${oname}.lst`), b = path.join(BUILD, `${oname} .lst`); if (fs.existsSync(a)) fs.renameSync(a, b); };
        return Promise.resolve(r).then((x) => { lst(); return x; });
    };
    const defs = { CHECKSUM: checksum, LEAGUE: league, MEASURE: 0, PCS4MB: childSize === 4 ? 1 : 0 };   // the mods' own switches are in modsrc/moddefs.inc; MEASURE 1 = lowFill's measuring assemble (past the room checks)
    // a mod with "relocate" (expansion: the league's pointers into the first 1 MB) gets the stock and this build's
    // listings when the other mods move that megabyte: the stock src/ is assembled, this build once, the mod's script
    // moves its pointers, then the real assemble
    let stockrefDone = false;
    const stockref = async () => {
        if (stockrefDone) return;
        const zero = Object.fromEntries(Object.keys(defs).map((k) => [k, 0]));
        const td = path.join(BUILD, 'teamdata94.asm'), tdMod = path.join(BUILD, 'teamdata94.mod.asm');
        fs.renameSync(td, tdMod);
        fs.copyFileSync(path.join(BUILD, 'teamdata94.stock.asm'), td);
        const a = await assemble('stockref', path.join(ROOT, 'src'), zero);
        fs.renameSync(tdMod, td);
        if (!fs.existsSync(path.join(BUILD, 'stockref.raw.bin'))) fail('assemble', 'the stock reference assemble (src/)', a.out.split(/\r?\n/).filter((l) => /error/i.test(l)).slice(0, 8).join('\n'));
        stockrefDone = true;
    };
    // the stock data the mods replace (mod.json "drops") leaves modsrc/ and the build's teamdata94.asm; with a league,
    // what its tables still point to stays (the relocate script's --uses, from the stock listing)
    fs.rmSync(path.join(BUILD, 'dropped.txt'), { force: true });
    if (modded && modList.some((m) => m.drops)) {
        let keep = new Set();
        for (const m of modList.filter((x) => x.relocate)) {
            await stockref();
            const u = await run(process.execPath, [path.join(m.dir, m.relocate), '--uses', path.join(BUILD, 'stockref .lst'), BUILD]);
            if (u.status !== 0) fail('assemble', `mod ${m.name}'s uses of the stock data (mods/${m.name}/${m.relocate} --uses)`, u.out);
            for (const l of JSON.parse(u.out.trim().split(/\r?\n/).pop())) keep.add(l);
        }
        const files = [];
        const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.asm$/i.test(e.name)) files.push(f); } };
        walk(SRCDIR);
        files.push(path.join(BUILD, 'teamdata94.asm'));
        const d = modsLib.dropStock(modList, files, keep);
        fs.writeFileSync(path.join(BUILD, 'dropped.txt'), d.dropped.join('\n') + '\n', 'latin1');
        detail(`${d.dropped.length} stock blocks dropped (mod.json "drops")${d.notes.length ? ': ' + d.notes.join('; ') : ''}`, true);
    }
    // lowFill: the first MB's free room (after ModsLowEnd, below $FFF00) takes whole mod files from after $100000 (mods'
    // code and "includeHigh" data, biggest first, while they fit), so everything after them, the PC sprites pool too,
    // moves down: more base templates below $300000 (Abdul 2026-12-11 "as many templates as possible in the base ROM").
    // Measured from an assemble's listing (before a relocate mod's, which reads the addresses of the final layout); the
    // moved files end with a check that they stay below $FFF00.
    if (modded && process.env.LOWFILL !== '0') {
        if (!fs.existsSync(bin)) { const b = await assemble(name, SRCDIR, { ...defs, MEASURE: 1 }); if (!fs.existsSync(bin)) fail('assemble', 'the measuring assemble (lowFill)', b.out.split(/\r?\n/).filter((l) => /error/i.test(l)).slice(0, 8).join('\n')); }
        const n = modsLib.lowFill(fs.readFileSync(lst, 'latin1'));
        fs.rmSync(bin, { force: true });   // (the next assemble lays the moved files)
        if (n.files.length) detail(`lowFill: ${n.files.length} mod files, ${Math.round(n.bytes / 1024)} KB, moved into the first MB's free room (${Math.round(n.room / 1024)} KB): ${n.files.join(', ')}`, true);
    }
    for (const m of modList.filter((x) => x.relocate)) {
        await stockref();
        const b = await assemble(name, SRCDIR, defs);
        if (!fs.existsSync(bin)) fail('assemble', `the first assemble for mod ${m.name}'s addresses`, b.out.split(/\r?\n/).filter((l) => /error/i.test(l)).slice(0, 8).join('\n'));
        const rl = await run(process.execPath, [path.join(m.dir, m.relocate), path.join(BUILD, 'stockref .lst'), path.join(BUILD, 'stockref.raw.bin'), lst, bin, BUILD]);
        if (rl.status !== 0) fail('assemble', `mod ${m.name}'s addresses (mods/${m.name}/${m.relocate})`, rl.out);
        detail(rl.out);
    }
    const r = await assemble(name, SRCDIR, defs);
    fs.writeFileSync(logPath, r.out, 'latin1');
    const lines = r.out.split(/\r\n|\n|\r/);
    let sum = r.out.match(/(\d+) error\(s\) from (\d+) lines in ([\d.]+) seconds/);
    // (under wine a long command line, one define per mod, can overwrite the summary's "N error(s) from" on its console
    // line: then its "lines in" part and no error lines mean none; any error prints "Errors during pass" or the line)
    if (!sum) {
        const tail = r.out.match(/ (\d+) lines in ([\d.]+) seconds/);
        if (tail && !/error|illegal|multiply defined|undefined/i.test(r.out.replace(/0 error\(s\)/g, ''))) sum = [null, '0', tail[1], tail[2]];
    }
    const warnings = lines.filter((l) => /warning/i.test(l)).length;
    const short = lines.filter((l) => /SHORTCALL /.test(l));
    if (short.length) {
        fail('assemble', 'a routine called with a short jsr/jmp (x).w moved past $7FFF',
            short.join('\n') + '\nPut the added data after menu94 (or after the 1MB pad), or change those calls to .l.\nSee docs/EXPANDING_THE_ROM.md.');
    }
    if (!sum) fail('assemble', `no assembler summary in ${rel(logPath)} (exit ${r.status})`, lines.slice(-20).join('\n'));
    const errors = Number(sum[1]);
    if (errors > 0 || !fs.existsSync(bin)) {
        const detail = formatAssemblerFailureDetail(lines, { fillHint: EXPANDING_ROM_FILL_HINT });
        const headline = hasBranchOutOfRange(lines)
            ? `branch out of range — see ${require('./assembleHints').DEFAULT_DOC}`
            : `${errors} error(s), see ${rel(logPath)}`;
        fail('assemble', headline, detail);
    }
    step('assemble', `${errors} errors, ${warnings} warnings, ${sum[2]} lines in ${sum[3]}s (CHECKSUM=${checksum}${modded ? `, mods ${modList.map((m) => m.name).join(" ")}` : ""}) -> ${rel(bin)}`);
    detail(r.out);
}

// 5. fixopcodes: rewrite the EA cmp / exg encodings SNASM picks differently; the result becomes output/<final>.
{
    begin('fixopcodes');
    const r = await node('fixopcodes.js', [lst, bin]);
    const m = r.out.match(/Modified (\d+) instructions/);
    if (r.status !== 0 || !m || !fs.existsSync(fixed)) fail('fixopcodes', `did not write ${rel(fixed)}`, r.out);
    fs.mkdirSync(OUT, { recursive: true });
    try { fs.rmSync(mod, { force: true }); fs.renameSync(fixed, mod); }
    catch (e) { fail('fixopcodes', `could not move ${rel(fixed)} to ${rel(mod)} (${mod.length} characters)`, `${e.code || ''} ${e.message}`); }
    if (romFile && romFile.listed) fs.writeFileSync(mod.replace(/\.bin$/, '.txt'), `${final}: ${romFile.preset ? `preset ${romFile.preset}: ` : ''}mods ${modList.map((x) => x.name).join(', ')}${league ? `, a ${league}-team league` : ''}\n`);
    const skipped = (r.out.match(/Skipping/g) || []).length;
    step('fixopcodes', `${m[1]} opcodes fixed${skipped ? `, ${skipped} skipped` : ''}`);
    detail(r.out);
}

// 6. fixrom: pad to the cartridge size, header ROM end, boot checksum.
{
    begin('fixrom');
    const r = await node('fixrom.js', [lst, mod]);
    const m = r.out.match(/size (\w+) \(end (\w+)\), checksum (\w+) -> (\w+)/);
    if (r.status !== 0 || !m) fail('fixrom', 'size or checksum', r.out);
    // pcsprites: the ROM sizes (--sizes). This build's 4 MB image is the plain cartridge (base templates); a size
    // whose bank count is this data's gets its banks appended here; the others are built again after this one.
    let both = '';
    // several rosters (expansion, LEAGUE_SET=A;B;...): each other roster takes an SSF2 bank (tools/league/multi.js), in
    // place of a PC sprites template bank, so a size stays its size; a build without pcsprites gets them past its 4 MB
    const multi = require('./league/multi'), nRosters = modList.some((x) => x.name === 'expansion') ? multi.rosterCount(BUILD) : 0;
    if (nRosters && !modList.some((x) => x.name === 'pcsprites')) {
        try {
            const s = multi.appendRosters(fs.readFileSync(mod), BUILD);
            fs.writeFileSync(mod, s.rom);
            both = `\n${rel(mod)}: ${s.rosters + 1} rosters (${(s.rom.length / 0x100000).toFixed(1)} MB, ${s.rosters} SSF2 banks)`;
        } catch (e) { fail('fixrom', 'the rosters\' SSF2 banks', e.message); }
    }
    if (modList.some((x) => x.name === 'pcsprites')) {
        const { ssf2: ssf2t } = require(path.join(ROOT, 'mods', 'pcsprites', 'ssf2.js'));
        const ssf2 = (rom) => {   // (the template banks, the last nRosters of them given to the other rosters)
            if (!nRosters) return ssf2t(rom);
            const have = fs.existsSync(path.join(OUT, 'pcs', 'pcsbanks.bin')) ? fs.statSync(path.join(OUT, 'pcs', 'pcsbanks.bin')).size / 0x80000 : 0;
            const keep = have - nRosters;
            const t = keep > 0 ? ssf2t(rom, keep) : { rom, banks: 0 };
            const r = multi.appendRosters(t.rom, BUILD);
            return { rom: r.rom, banks: t.banks, rosters: r.rosters };
        };
        const have = fs.existsSync(path.join(OUT, 'pcs', 'pcsbanks.bin')) ? fs.statSync(path.join(OUT, 'pcs', 'pcsbanks.bin')).size / 0x80000 : 0;
        if (childSize === 4) {
            both = `\n4 MB cartridge ${rel(mod)} (its own base templates, output/pcs-<set>/base4/)`;
        } else if (childSize) {
            try {
                const s = ssf2(fs.readFileSync(mod));
                fs.writeFileSync(mod, s.rom);
                both = `\n${sizeLabel(childSize)} cartridge ${rel(mod)} (${(s.rom.length / 0x100000).toFixed(1)} MB, ${s.banks} template banks${s.rosters ? `, ${s.rosters + 1} rosters` : ''}${modList.some((x) => x.name === 'ssffs') ? ', ssf-fs' : ''})`;
            } catch (e) { fail('fixrom', `the ${sizeLabel(childSize)} cartridge`, e.message); }
        } else {
            for (const f of fs.readdirSync(OUT)) if (f.startsWith(final.replace(/\.bin$/, '-')) && /-(\d+mb|ssf2)\.bin$/.test(f)) fs.unlinkSync(path.join(OUT, f));
            const lines = [`4 MB cartridge ${rel(mod)}`];
            // a 4 MB file with its own data (more base templates past $300000: no banks to page): built again after this
            const setTxt = path.join(OUT, 'pcs', 'SET.txt'), pcsSet = fs.existsSync(setTxt) ? fs.readFileSync(setTxt, 'utf8').trim() : '93-94';
            if (romSizes.includes(4) && fs.existsSync(path.join(OUT, `pcs-${pcsSet}`, 'base4', 'pcspool.bin'))) { sizeJobs.push(4); lines[0] += ' (base for the bigger sizes; its own 4 MB build next)'; }
            for (const mb of romSizes.filter((x) => x > 4)) {
                if ((mb - 4) * 2 === have && mb < 32) {
                    const out = path.join(OUT, sizeName(final, mb));
                    try {
                        const s = ssf2(fs.readFileSync(mod));
                        fs.writeFileSync(out, s.rom);
                        lines.push(`${mb} MB cartridge ${rel(out)} (${s.banks} template banks${s.rosters ? `, ${s.rosters + 1} rosters` : ''})`);
                    } catch (e) { lines.push(`warning pcsprites: no ${mb} MB cartridge (${e.message})`); }
                } else sizeJobs.push(mb);
            }
            both = '\n' + lines.join('; ') + (sizeJobs.length ? `; ${sizeJobs.map(sizeLabel).join(', ')}: built next` : '');
        }
    }
    step('fixrom', `size $${m[1].toUpperCase()}, header end $${m[2].toUpperCase()}, checksum $${m[4].toUpperCase()}${m[3] !== m[4] ? ` (was $${m[3].toUpperCase()})` : ''}${both}`);
    detail(r.out);
}

// 7. verify against the retail ROM.
if (!seg && (mode === 'dev' || mode === 'season' || modded)) {
    step('verify', `${rel(mod)} not verified (${modded ? 'mods ' + modList.map((m) => m.name).join(', ') : mode} build)`);
} else {
    begin('verify');
    const REF = findRom(ROMS.retail).path;
    const r = await (seg ? node('verifySegment.js', [seg, mod, REF, lst]) : node('verifyRom.js', [mod, REF]));
    const first = r.out.split(/\r?\n/).find((l) => l.trim()) || '';
    if (r.status !== 0 || !/^MATCH/.test(first)) {
        fail('verify', rel(mod), r.out, 'MISMATCH');
    }
    step('verify', `MATCH ${rel(mod)}${seg ? ` (${first.replace(/^MATCH:?\s*/, '')})` : ''}`);
    detail(r.out);
}

// 8. the other ROM sizes (--sizes): this build again for each, with that size's PC sprite data (PCS_SIZE)
for (const mb of sizeJobs) {
    console.log(`\n${c.bold(`${sizeLabel(mb)} cartridge`)} (${mb === 4 ? 'its own base templates, no' : mb === UNLIMITED ? 'every' : (mb - 4) * 2} SSF2 template banks${mb >= 32 ? ', ssf-fs' : ''})`);
    const r = require('child_process').spawnSync(process.execPath, [__filename, ...args.filter((a, k) => a !== '--sizes' && args[k - 1] !== '--sizes')],
        { cwd: ROOT, env: { ...process.env, PCS_SIZE: String(mb) }, stdio: 'inherit' });
    if (r.status !== 0) console.log(c.yellow(`warning: no ${sizeLabel(mb)} cartridge (its build stopped: above)${mb === 4 ? `; ${rel(mod)} keeps the base templates` : ''}`));
    else if (mb === 4 && fs.existsSync(path.join(OUT, sizeName(final, 4)))) {
        fs.renameSync(path.join(OUT, sizeName(final, 4)), mod);
        console.log(`4 MB cartridge ${rel(mod)}: its own base templates`);
    }
}
})();
