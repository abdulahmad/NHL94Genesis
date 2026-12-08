// png.js: a small PNG reader for the scorebox92 mod (8-bit grey, RGB, palette 1/2/4/8-bit with tRNS, grey+alpha, RGBA;
// not interlaced). readPng(buffer) -> { width, height, rgba: Uint8Array of width*height*4 }.
const zlib = require('zlib');

function readPng(buf) {
    if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
    let pos = 8, w = 0, h = 0, depth = 0, type = 0, inter = 0, plte = null, trns = null;
    const idat = [];
    while (pos < buf.length) {
        const len = buf.readUInt32BE(pos), kind = buf.toString('latin1', pos + 4, pos + 8), data = buf.subarray(pos + 8, pos + 8 + len);
        if (kind === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; type = data[9]; inter = data[12]; }
        else if (kind === 'PLTE') plte = data;
        else if (kind === 'tRNS') trns = data;
        else if (kind === 'IDAT') idat.push(data);
        else if (kind === 'IEND') break;
        pos += 12 + len;
    }
    if (inter) throw new Error('interlaced PNGs are not read');
    const chans = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
    if (!chans || (type !== 3 && depth !== 8) || (type === 3 && ![1, 2, 4, 8].includes(depth))) throw new Error(`PNG colour type ${type}, ${depth}-bit: not read`);
    const raw = zlib.inflateSync(Buffer.concat(idat));
    const stride = Math.ceil(w * chans * depth / 8), bpp = Math.max(1, chans * depth / 8);
    const px = Buffer.alloc(stride * h);
    let prev = Buffer.alloc(stride);
    for (let y = 0; y < h; y++) {
        const f = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), out = px.subarray(y * stride, (y + 1) * stride);
        for (let x = 0; x < stride; x++) {
            const a = x >= bpp ? out[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
            let v = line[x];
            if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
            else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
            out[x] = v & 255;
        }
        prev = out;
    }
    const rgba = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const o = (y * w + x) * 4, r = px.subarray(y * stride);
            if (type === 3) {
                const i = (r[(x * depth) >> 3] >> (8 - depth - ((x * depth) & 7))) & ((1 << depth) - 1);
                rgba[o] = plte[i * 3]; rgba[o + 1] = plte[i * 3 + 1]; rgba[o + 2] = plte[i * 3 + 2];
                rgba[o + 3] = trns && i < trns.length ? trns[i] : 255;
            } else {
                const p = r.subarray(x * chans);
                if (chans <= 2) { rgba[o] = rgba[o + 1] = rgba[o + 2] = p[0]; rgba[o + 3] = chans === 2 ? p[1] : 255; }
                else { rgba[o] = p[0]; rgba[o + 1] = p[1]; rgba[o + 2] = p[2]; rgba[o + 3] = chans === 4 ? p[3] : 255; }
                if (trns && chans === 1 && p[0] === trns.readUInt16BE(0)) rgba[o + 3] = 0;
                if (trns && chans === 3 && p[0] === trns.readUInt16BE(0) && p[1] === trns.readUInt16BE(2) && p[2] === trns.readUInt16BE(4)) rgba[o + 3] = 0;
            }
        }
    return { width: w, height: h, rgba };
}

// writePng(width, height, rgba) -> Buffer (RGBA, filter 0): for previews
function writePng(w, h, rgba) {
    const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
    const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (k, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const kd = Buffer.concat([Buffer.from(k, 'latin1'), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(kd)); return Buffer.concat([l, kd, c]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
    const raw = Buffer.alloc((w * 4 + 1) * h);
    for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
    return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

module.exports = { readPng, writePng };
