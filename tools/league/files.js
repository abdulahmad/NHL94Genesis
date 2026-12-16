// The league folder's own files kept in a ROM built with it (the expansion mod's league_files.asm), so that a tool can open
// the ROM again as the league it was built from: `node tools/league/romleague.js --export NHL94ROM BUILT.bin DIR`, NHL9XStudio's
// League editor (New from: another game's ROM). Its tables and pictures are found by the directory romleague writes at
// the end of league.bin; these are the folder's text files as they were (rosters.ini and every top-level .csv: names,
// positions, conferences, PC jerseys, divisions, the schedule ...), which the ROM's tables do not keep word for word.
//
//   "NHL94LEAGUEFILES", a version word (1), a long: the zip's length (0: none), the zip (deflated entries), a 0 to make it even
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const MAGIC = 'NHL94LEAGUEFILES';
const VERSION = 1;

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c; });
function crc32(b) { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }

/** a zip of { name: Buffer } (deflated, fixed date 1980-01-01 so the same files make the same bytes) */
function zip(files) {
    const local = [], central = [];
    let off = 0;
    for (const [name, data] of Object.entries(files)) {
        const nm = Buffer.from(name, 'latin1'), z = zlib.deflateRawSync(data, { level: 9 }), crc = crc32(data);
        const h = Buffer.alloc(30);
        h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt16LE(0x21, 12);
        h.writeUInt32LE(crc, 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nm.length, 26);
        const c = Buffer.alloc(46);
        c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(8, 10); c.writeUInt16LE(0x21, 14);
        c.writeUInt32LE(crc, 16); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nm.length, 28);
        c.writeUInt32LE(off, 42);
        local.push(h, nm, z); central.push(c, nm);
        off += 30 + nm.length + z.length;
    }
    const cd = Buffer.concat(central), end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length / 2, 8); end.writeUInt16LE(central.length / 2, 10);
    end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
    return Buffer.concat([...local, cd, end]);
}

/** the text files of league folder dir: { name: Buffer }, sorted */
function textFiles(dir) {
    const out = {};
    for (const n of fs.readdirSync(dir).sort()) {
        if (!/^(rosters\.ini|format\.ini|[A-Za-z0-9_-]+\.csv)$/.test(n) || !fs.statSync(path.join(dir, n)).isFile()) continue;
        out[n] = fs.readFileSync(path.join(dir, n));
    }
    return out;
}

/** the block for the ROM: dir's files, or none (dir null) */
function block(dir) {
    const z = dir ? zip(textFiles(dir)) : Buffer.alloc(0);
    const h = Buffer.alloc(MAGIC.length + 6);
    h.write(MAGIC, 0, 'latin1'); h.writeUInt16BE(VERSION, MAGIC.length); h.writeUInt32BE(z.length, MAGIC.length + 2);
    return Buffer.concat([h, z, Buffer.alloc(z.length & 1)]);
}

module.exports = { MAGIC, VERSION, zip, textFiles, block, crc32 };
