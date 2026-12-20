"""The cartridge's sprite pictures for the review and editor pages: its frames (frameSprData.bin / Spritetiles.bin) and
its .anim files (FaceOff.anim, Crowd.anim ...), drawn as {(x, y): colour 1-15} from Extracted/ (made from your cartridge)."""
import os, struct
import numpy as np
import paths

# the cartridge's frames (frameSprData / Spritetiles), for the reference picture
G94 = paths.G94
SD = open(G94 + '/frameSprData.bin', 'rb').read(); ST = open(G94 + '/Spritetiles.bin', 'rb').read()
def _w16(b, o): return struct.unpack('>H', b[o:o + 2])[0]
def _px(TB, t, x, y): b = TB[t * 32 + y * 4 + x // 2]; return b >> 4 if x % 2 == 0 else b & 15
def draw(pieces, TB, mask=0x7FF, line=False):
    """pieces (x, y, tile, attr) -> {(x, y): cartridge colour 1-15} (line: palette line x 16 + colour)"""
    out = {}
    for x0, y0, t, fl in pieces:
        wd, ht = ((fl >> 2) & 3) + 1, (fl & 3) + 1
        for cx in range(wd):
            for cy in range(ht):
                tn = (t & mask) + cx * ht + cy
                if (tn + 1) * 32 > len(TB): continue
                for py in range(8):
                    for px in range(8):
                        v = _px(TB, tn, px, py)
                        if not v: continue
                        sx, sy = cx * 8 + px, cy * 8 + py
                        if fl & 0x800: sx = wd * 8 - 1 - sx
                        if fl & 0x1000: sy = ht * 8 - 1 - sy
                        out[(x0 + sx, y0 + sy)] = ((fl >> 13) & 3) * 16 + v if line else v
    return out
def cart_frame(f, line=False):
    a, b = _w16(SD, f * 2), _w16(SD, f * 2 + 2)
    return draw([struct.unpack('>hhHH', SD[a + p * 8:a + p * 8 + 8]) for p in range((b - a) // 8)], ST, 0xFFFF, line)

def _unpack(R, src):
    """decompress94.asm DecompressBytecode (as fo7.py)"""
    ring = bytearray(256); st = {'i': 0}; out = bytearray()
    def put(b):
        ring[st['i']] = b; st['i'] = (st['i'] + 1) & 255
        if st['i'] == 0: out.extend(ring)
    def run(c, d, rev=False):
        f = (st['i'] - d) & 255
        for _ in range(c + 1):
            put(ring[f]); f = (f + (-1 if rev else 1)) & 255
    while True:
        op = R[src]; src += 1; h = op >> 4
        if h < 2:
            for _ in range((op & 31) + 1): put(R[src]); src += 1
        elif h == 2:
            for _ in range((op & 15) + 1): put(0)
        elif h == 3:
            b = R[src]; src += 1
            for _ in range((op & 15) + 3): put(b)
        elif h < 8: run((op & 7) + 1, ((op >> 3) & 7) + 1)
        elif h == 8: run((op & 15) + 2, R[src]); src += 1
        elif h in (9, 15): run(((op << 1 | R[src] >> 7) & 31) + 2, (R[src] & 127) + 1, h == 15); src += 1
        elif h == 10: run((((op << 8 | R[src]) >> 6) & 63) + 2, (R[src] & 63) + 1); src += 1
        elif h == 11: run((((op << 8 | R[src]) >> 5) & 127) + 2, (R[src] & 31) + 1); src += 1
        elif h in (12, 13): run((op & 3) + 1, ((op >> 2) & 7) + 1, True)
        else:
            c = (op & 15) + 2; d = R[src]; src += 1
            if d: run(c, d, True)
            else:
                if st['i']: out.extend(ring[:st['i']])
                return bytes(out)
def anim(name):
    """an .anim file: (tiles, {frame: pieces})"""
    A = open(os.path.join(G94, name), 'rb').read()
    w = lambda a: _w16(A, a)
    nt = w(8) & 0x7FFF
    TB = _unpack(A, 10)[:nt * 32] if w(8) & 0x8000 else A[10:10 + nt * 32]
    ft = struct.unpack('>I', A[4:8])[0]; fr = {}; f = 1
    while ft + 2 * f + 2 <= len(A) and f < 300:
        o, e = w(ft + 2 * f), w(ft + 2 * f + 2)
        if e < o or ft + e > len(A): break
        fr[f] = [struct.unpack('>hhHH', A[ft + o + 8 * k:ft + o + 8 * k + 8]) for k in range((e - o) // 8)]; f += 1
    return TB, fr

def box(pts):
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    return min(xs), min(ys), max(xs) + 1, max(ys) + 1
def ref_at(cart, ox, oy, h, w):
    """the drawn picture {(x, y): v} as an h x w array shifted by (ox, oy), 0 clear"""
    r = np.zeros((h, w), np.uint8)
    for (x, y), v in cart.items():
        if 0 <= x + ox < w and 0 <= y + oy < h: r[y + oy, x + ox] = v
    return r
