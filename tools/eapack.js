// eapack.js: EA's tile bytecode, the packed form DecompressGraphics (src/decompress94.asm) unpacks when a picture's
// tile count word has bit 15 set. decode() follows DecompressBytecode op for op (256 byte ring buffer); encode() is
// an optimal parse (cost in bytes) over the same ops. Copies reach at most 255 bytes back (the ring buffer) and
// never before the start (the buffer is not cleared between pictures).
'use strict';

function decode(src, pos = 0) {
    const out = [];
    const buf = new Uint8Array(256);
    let d1 = 0, i = pos;
    const put = (b) => { buf[d1] = b; out.push(b); d1 = (d1 + 1) & 255; };
    for (;;) {
        const op = src[i++], hi = op >> 4;
        let n, d, rev = false;
        if (hi <= 1) { for (let k = 0; k <= (op & 0x1f); k++) put(src[i++]); continue; }
        if (hi === 2) { for (let k = 0; k <= (op & 15); k++) put(0); continue; }
        if (hi === 3) { const b = src[i++]; for (let k = 0; k < (op & 15) + 3; k++) put(b); continue; }
        if (hi <= 7) { n = (op & 7) + 2; d = ((op >> 3) & 7) + 1; }
        else if (hi === 8) { n = (op & 15) + 3; d = src[i++]; }
        else if (hi === 9) { n = (((op << 1) | (src[i] >> 7)) & 0x1f) + 3; d = (src[i] & 0x7f) + 1; i++; }
        else if (hi === 0xA) { const v = (op << 8) | src[i]; n = ((v >> 6) & 0x3f) + 3; d = (src[i] & 0x3f) + 1; i++; }
        else if (hi === 0xB) { const v = (op << 8) | src[i]; n = ((v >> 5) & 0x7f) + 3; d = (src[i] & 0x1f) + 1; i++; }
        else if (hi <= 0xD) { n = (op & 3) + 2; d = ((op >> 2) & 7) + 1; rev = true; }
        else if (hi === 0xE) { n = (op & 15) + 3; d = src[i++]; rev = true; if (d === 0) return { data: Buffer.from(out), end: i }; }
        else { n = (((op << 1) | (src[i] >> 7)) & 0x1f) + 3; d = (src[i] & 0x7f) + 1; i++; rev = true; }
        let s = (d1 - d) & 255;
        for (let k = 0; k < n; k++) { put(buf[s]); s = (s + (rev ? -1 : 1)) & 255; }
    }
}

// the bytes a forward copy of length L from distance d takes (0: no op can say it)
function copyCost(L, d) {
    if (L <= 9 && d <= 8) return 1;
    if (L < 3) return 0;
    if (L <= 18) return 2;
    if ((d <= 128 && L <= 34) || (d <= 64 && L <= 66) || (d <= 32 && L <= 130)) return 2;
    return 0;
}

function encode(data) {
    const n = data.length;
    const cost = new Float64Array(n + 1), choice = new Array(n + 1);
    for (let p = n - 1; p >= 0; p--) {
        let best = cost[p + 1] + 1 + 1 / 32, ch = ['L'];
        let z = 0;
        while (p + z < n && data[p + z] === 0 && z < 16) z++;
        for (let L = 1; L <= z; L++) if (1 + cost[p + L] < best) { best = 1 + cost[p + L]; ch = ['Z', L]; }
        let r = 1;
        while (p + r < n && data[p + r] === data[p] && r < 18) r++;
        for (let L = 3; L <= r; L++) if (2 + cost[p + L] < best) { best = 2 + cost[p + L]; ch = ['F', L]; }
        for (let d = 1; d <= Math.min(255, p); d++) {
            let L = 0;
            const maxL = Math.min(130, n - p);
            while (L < maxL && data[p + L] === data[p - d + L]) L++;
            for (let LL = 2; LL <= L; LL++) {
                const c = copyCost(LL, d);
                if (c && c + cost[p + LL] < best) { best = c + cost[p + LL]; ch = ['C', LL, d]; }
            }
        }
        cost[p] = best; choice[p] = ch;
    }
    const out = [];
    let lit = [];
    const flush = () => { while (lit.length) { const c = lit.splice(0, 32); out.push(c.length - 1, ...c); } };
    for (let p = 0; p < n;) {
        const ch = choice[p];
        if (ch[0] === 'L') { lit.push(data[p++]); continue; }
        flush();
        if (ch[0] === 'Z') { out.push(0x20 | (ch[1] - 1)); p += ch[1]; continue; }
        if (ch[0] === 'F') { out.push(0x30 | (ch[1] - 3), data[p]); p += ch[1]; continue; }
        const [, L, d] = ch;
        if (L <= 9 && d <= 8) out.push(0x40 | ((d - 1) << 3) | (L - 2));
        else if (L <= 18) out.push(0x80 | (L - 3), d);
        else if (L <= 34 && d <= 128) { const v = L - 3; out.push(0x90 | (v >> 1), ((v & 1) << 7) | (d - 1)); }
        else if (L <= 66 && d <= 64) { const v = ((L - 3) << 6) | (d - 1); out.push(0xA0 | ((v >> 8) & 15), v & 255); }
        else { const v = ((L - 3) << 5) | (d - 1); out.push(0xB0 | ((v >> 8) & 15), v & 255); }
        p += L;
    }
    flush();
    out.push(0xE0, 0x00);
    return Buffer.from(out);
}

module.exports = { encode, decode };
