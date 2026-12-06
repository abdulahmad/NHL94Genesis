// unpack.js: the games' packed tiles (decompress94.asm's bytecode, a 256 byte ring). unpack(buf, start, want) -> Buffer of want bytes.
// Same as NHL94Genesis-C-Port native/segacd_pics.c unpack().
module.exports = function unpack(inp, start, want) {
    const ring = new Uint8Array(256), out = Buffer.alloc(want);
    let idx = 0, pos = start, made = 0;
    const n = inp.length;
    const put = (v) => {
        ring[idx] = v; idx = (idx + 1) & 255;
        if (!idx) { const k = Math.min(want - made, 256); if (k > 0) Buffer.from(ring.subarray(0, k)).copy(out, made); made += 256; }
    };
    const fwd = (cnt, d) => { let s = (idx - d) & 255; for (let i = 0; i < cnt; i++) { put(ring[s]); s = (s + 1) & 255; } };
    const rev = (cnt, d) => { let s = (idx - d) & 255; for (let i = 0; i < cnt; i++) { put(ring[s]); s = (s - 1) & 255; } };
    while (pos < n && made < want) {
        const c = inp[pos++], hi = c >> 4, lo = c & 15;
        if (hi <= 1) { const k = (c & 0x1F) + 1; for (let i = 0; i < k; i++) put(inp[pos++]); }
        else if (hi === 2) { for (let i = 0; i <= lo; i++) put(0); }
        else if (hi === 3) { const f = inp[pos++]; for (let i = 0; i < lo + 3; i++) put(f); }
        else if (hi <= 7) fwd((c & 7) + 2, ((c >> 3) & 7) + 1);
        else if (hi === 8) { const d = inp[pos++]; fwd(lo + 3, d); }
        else if (hi === 9 || hi === 0xF) {
            const nx = inp[pos++], cnt = (((c << 1) | (nx >> 7)) & 0x1F) + 3, d = (nx & 0x7F) + 1;
            if (hi === 9) fwd(cnt, d); else rev(cnt, d);
        } else if (hi === 0xA || hi === 0xB) {
            const nx = inp[pos++], p = (c << 8) | nx;
            if (hi === 0xA) fwd(((p >> 6) & 0x3F) + 3, (nx & 0x3F) + 1); else fwd(((p >> 5) & 0x7F) + 3, (nx & 0x1F) + 1);
        } else if (hi === 0xC || hi === 0xD) rev((c & 3) + 2, ((c >> 2) & 7) + 1);
        else {
            const d = inp[pos++];
            if (!d) { const k = Math.min(idx, want - made); if (k > 0) Buffer.from(ring.subarray(0, k)).copy(out, made); made += idx; break; }
            rev(lo + 3, d);
        }
    }
    if (made < want) throw new Error(`unpack: ${made} of ${want} bytes`);
    return out;
};
