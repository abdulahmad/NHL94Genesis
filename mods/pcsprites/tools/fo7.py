# The face-off close-up in NHL 95 PC's jersey parts (Abdul 2026-12-12): every pixel of the cartridge's six player frames
# (FaceOff.anim frames 1-6) is given an NHL 95 PC colour number (jersey, yoke, arm stripes, waist lines, pants, socks,
# helmet, each shade its own: faceoff-map.json, the map Abdul painted in the mapper, 2026-12-13) and drawn in each jersey's
# own colours: each colour number goes to the nearest of that jersey's 16 (pcsfolog.bin, pcsfojt.bin). Frames 1-3 (the front player) wear the jersey's crest: the league's logo for that
# jersey, fitted to 10 x 8, turned 40 degrees clockwise, drawn only on jersey and yoke pixels and one pixel clear of the arm.
# Exec'd after gen7.py (needs TPL, JREC, KEYS, OUT, np, struct, paths).
#   pcsfomap.bin : 180 bytes: per cartridge tile of FaceOff.anim (179) its place in a template's block (0-74 frames 1-3,
#                  75-150 frames 4-6), 255 for the referee's tiles (they keep the pair's table)
#   pcsfopak.bin : 179 words: per cartridge tile that starts a piece of frames 1-6, the char (from the first) it goes to when both
#                  takers are of one hand: the visitors' man's frame packed into the other hand's chars ($FFFF none)
#   pcsfo.bin    : per base template (TPL order) its block: 151 tiles (4832 bytes) in the template's slots; an SSF2 template's
#                  block is in its own bank of pcsbanks.bin at $7E000 (its window: $300000 home, $380000 visitors)
#   pcsfolog.bin : the block (151 tiles) as logical colours, a byte a pixel: 0 blank, 1 shadow, 2 + n the n-th of _PCV
#   pcsfojt.bin  : per jersey (KEYS order) 2 x 64 bytes: logical colour -> slot, its SSF2 half (its full template) then its base
#   pcsfocr.bin  : the crest: per jersey (KEYS order) two longs, the file offset of its SSF2 half's list and its base half's;
#                  a list is word nibble number in the block (2 x byte + 1 for an odd x), byte slot, byte 0, ended by $FFFF
import json as _json, os as _os, os
from PIL import Image as _Image

def _rd(n):
    return open(_os.path.join(paths.G94, n), 'rb').read()

def _unpack(R, src):
    """decompress94.asm DecompressBytecode: the tiles' bytes"""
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

_A = _rd('FaceOff.anim')
_w = lambda a: struct.unpack('>H', _A[a:a + 2])[0]
_NT = _w(8) & 0x7FFF
_TB = _unpack(_A, 10)[:_NT * 32] if _w(8) & 0x8000 else _A[10:10 + _NT * 32]
assert len(_TB) == _NT * 32 == 179 * 32, 'FaceOff.anim: not the cartridge\'s 179 tiles'
_ft = struct.unpack('>I', _A[4:8])[0]
_FR = {}
for _f in range(1, 11):
    _o, _e = _w(_ft + 2 * _f), _w(_ft + 2 * _f + 2)
    _FR[_f] = [struct.unpack('>hhHH', _A[_ft + _o + 8 * k:_ft + _o + 8 * k + 8]) for k in range((_e - _o) // 8)]

def _px(t, x, y):
    b = _TB[t * 32 + y * 4 + x // 2]; return b >> 4 if x % 2 == 0 else b & 15

def _where(f):
    """frame f: {(x, y): (stock value, tile, tile x, tile y)} as the frame draws it"""
    out = {}
    for x0, y0, t, fl in _FR[f]:
        wd, ht = ((fl >> 2) & 3) + 1, (fl & 3) + 1
        for cx in range(wd):
            for cy in range(ht):
                tn = (t & 0x7FF) + cx * ht + cy
                for py in range(8):
                    for px in range(8):
                        v = _px(tn, px, py)
                        if not v: continue
                        sx, sy = cx * 8 + px, cy * 8 + py
                        if fl & 0x800: sx = wd * 8 - 1 - sx
                        if fl & 0x1000: sy = ht * 8 - 1 - sy
                        out[(x0 + sx, y0 + sy)] = (v, tn, px, py)
    return out

_W = {f: _where(f) for f in range(1, 7)}
_SETA = sorted({t for f in (1, 2, 3) for (_v, t, _x, _y) in _W[f].values()})
_SETB = sorted({t for f in (4, 5, 6) for (_v, t, _x, _y) in _W[f].values()})
# (every tile of a set, blank pixels too: the pieces' own tiles)
def _tiles_of(fs):
    s = set()
    for f in fs:
        for x0, y0, t, fl in _FR[f]:
            s |= set(range(t & 0x7FF, (t & 0x7FF) + (((fl >> 2) & 3) + 1) * ((fl & 3) + 1)))
    return sorted(s)
_SETA, _SETB = _tiles_of((1, 2, 3)), _tiles_of((4, 5, 6))
assert len(_SETA) == 75 and len(_SETB) == 76 and not set(_SETA) & set(_SETB), (len(_SETA), len(_SETB))
_PLACE = {t: k for k, t in enumerate(_SETA + _SETB)}
open(f'{OUT}/pcsfomap.bin', 'wb').write(bytes(_PLACE.get(t, 255) for t in range(179)) + b'\xff')

# both takers of one hand: the visitors' man is drawn from the other hand's tiles, which no one shows. Only his frame of the moment
# is there: each frame's pieces packed into the other set's runs of chars (a piece's chars in a row), frame by frame
def _pack(fs, other):
    runs = []
    for t in other:
        if runs and runs[-1][0] + runs[-1][1] == t: runs[-1][1] += 1
        else: runs.append([t, 1])
    out = {}
    for f in fs:
        free = [list(r) for r in runs]
        for x0, y0, t, fl in sorted(_FR[f], key=lambda p: -(((p[3] >> 2) & 3) + 1) * ((p[3] & 3) + 1)):
            n = (((fl >> 2) & 3) + 1) * ((fl & 3) + 1)
            r = next(r for r in free if r[1] >= n)          # (StopIteration: a frame that does not fit)
            out[t & 0x7FF] = r[0]; r[0] += n; r[1] -= n
    return out
_PAK = {**_pack((1, 2, 3), _SETB), **_pack((4, 5, 6), _SETA)}
open(f'{OUT}/pcsfopak.bin', 'wb').write(b''.join(struct.pack('>H', _PAK.get(t, 0xFFFF)) for t in range(179)))

_MAP = _json.load(open(paths.here('faceoff-map.json')))['frames']
_LBL = {f: {(x, y): v for x, y, v in _MAP[str(f)]} for f in range(1, 7)}
_CRESTV = {0xA1, 0xA2, 0xA3, 0xA5, 0xA6, 0xA7}          # (the crest goes on the body and the yoke lines)
_ARMV = set(range(0x90, 0x9F))                         # (forearm, arm stripes, upper arm: the crest stays 1 px clear)
_SKIN, _STICK, _BLACK = {6: 0x85, 7: 0x86}, 0x88, 0x00
_TAPE = {}
for _f in range(1, 7):
    _E = [(x, y) for (x, y), (v, *_r) in _W[_f].items() if v == 14]
    _yb = max(y for x, y in _E); _TAPE[_f] = (min(x for x, y in _E if y == _yb) + 2, max(x for x, y in _E) - 2)

def _pcof(f, q, v):
    """the PC colour number a pixel is drawn in"""
    if q in _LBL[f]: return _LBL[f][q]
    if v in _SKIN: return _SKIN[v]
    if v == 14: return _BLACK if _TAPE[f][0] <= q[0] <= _TAPE[f][1] else _STICK   # (the blade taped black, as the PC's)
    if v in (1, 2): return _BLACK
    return None                                                                       # (15: the shadow, slot 15 in every template)

_blocks = []
for T in TPL:
    blk = np.zeros((151, 8, 8), np.uint8)
    for f in range(1, 7):
        for q, (v, tn, px, py) in _W[f].items():
            pv = _pcof(f, q, v)
            blk[_PLACE[tn], py, px] = 15 if pv is None else int(T['lut'][pv])
    _blocks.append(b''.join(bytes(((int(t[r, c]) << 4) | int(t[r, c + 1])) for r in range(8) for c in range(0, 8, 2)) for t in blk))
# the base templates' blocks in pcsfo.bin (the main ROM); each SSF2 template's in its own bank at FO_BANK_AT (the side's window
# holds that bank while he wears it: $300000 / $380000 + FO_BANK_AT), so the main ROM carries only the base templates'
_NB = len(base)
open(f'{OUT}/pcsfo.bin', 'wb').write(b''.join(_blocks[:_NB]))
FO_BANK_AT = 0x7E000
_bk = bytearray(open(f'{OUT}/pcsbanks.bin', 'rb').read()) if os.path.exists(f'{OUT}/pcsbanks.bin') else bytearray()
for _k, _b in enumerate(_blocks[_NB:]):
    _at = _k * 0x80000 + FO_BANK_AT
    if _at + len(_b) > len(_bk): break                  # (a set made for fewer banks: its templates past them have none)
    assert set(_bk[_at:_at + len(_b)]) <= {0xFF} or bytes(_bk[_at:_at + len(_b)]) == _b, 'bank %d: no room at $%X for the face-off tiles' % (8 + _k, FO_BANK_AT)
    _bk[_at:_at + len(_b)] = _b
if _bk: open(f'{OUT}/pcsbanks.bin', 'wb').write(bytes(_bk))

# ---- the crest --------------------------------------------------------------------------------------------------------
_CREST = {1: (-27 + 6, -37 + 4 + 2), 2: (-23 + 6 - 1, -36 + 4 + 3), 3: (-24 + 6 - 1, -36 + 4 + 3)}   # (centres: Abdul 12-12)
_ANG = 40
def _logo_dirs():
    lg = paths.LEAGUE and _os.path.join(paths.LEAGUE, 'art', 'logos')
    if _os.environ.get('PCS_SET') != '93-94' and lg and _os.path.isdir(lg): return ('league', lg)
    cr = _os.environ.get('PCS_CRESTS') or _os.path.join(paths.ROSTERS or '', '..', 'look', 'art', 'crests')
    return ('season', cr) if _os.path.isdir(cr) else (None, None)
_KIND, _LDIR = _logo_dirs()

def _rgb(gw): return ((gw & 15) // 2 * 36, (gw >> 4 & 15) // 2 * 36, (gw >> 8 & 15) // 2 * 36)
def _logo_of(team, side, light):
    """the picture of a jersey's crest (RGBA), None when there is none"""
    if _KIND == 'season':
        # (a jersey's own crest first: crests/jersey/1993-94_<TEAM>_<side>.png, then _<TEAM>.png: PIT away and NYR's diagonal
        # wordmarks, the All-Stars' 1994 conference logos (Abdul 2026-12-13); then the team's crest)
        tries = [_os.path.join(_LDIR, 'jersey', '1993-94_%s_%s.png' % (team, side)), _os.path.join(_LDIR, 'jersey', '1993-94_%s.png' % team),
                 _os.path.join(_LDIR, '1993-94_%s.png' % team)]
        return next((p for p in tries if _os.path.exists(p)), None)
    tries = [_os.path.join(_LDIR, 'source', 'jersey', '%s_%s.png' % (team, side))]          # (the jersey's own crest: a wordmark ...)
    if side.startswith('alt'): tries.append(_os.path.join(_LDIR, 'dark', '%s_%s.png' % (team, side)))
    tries += [_os.path.join(_LDIR, 'rgba' if light else 'dark', team + '.png'), _os.path.join(_LDIR, 'rgba', team + '.png')]
    return next((p for p in tries if _os.path.exists(p)), None)

# a jersey's own diagonal wordmark (season crests/jersey/<season>_<TEAM>_<side>.png: PIT away, NYR; Abdul 2026-12-13): the art is
# already slanted, so it is not turned again (FO_WM_ANG), and it spans the chest (FO_WM_W x FO_WM_H, not the crest's 10 x 8)
_WM = (int(_os.environ.get('FO_WM_W', '20')), int(_os.environ.get('FO_WM_H', '18')), float(_os.environ.get('FO_WM_ANG', '0')))
def _is_wordmark(path): return _KIND == 'season' and _os.path.basename(_os.path.dirname(path)) == 'jersey' and _os.path.basename(path).count('_') >= 2
def _turned(path):
    im = _Image.open(path).convert('RGBA'); bb = im.getbbox()
    if not bb: return None
    im = im.crop(bb); big = 16
    fw, fh, ang, cell = (_WM[0], _WM[1], _WM[2], 24) if _is_wordmark(path) else (10, 8, _ANG, 16)
    s = min(fw / im.width, fh / im.height); W_, H_ = max(1, int(round(im.width * s * big))), max(1, int(round(im.height * s * big)))
    N = cell * big; cv = _Image.new('RGBA', (N, N), (0, 0, 0, 0)); cv.alpha_composite(im.resize((W_, H_), _Image.LANCZOS), ((N - W_) // 2, (N - H_) // 2))
    return cv.rotate(-ang, _Image.BICUBIC).resize((cell, cell), _Image.BOX)

def _lab(c):
    def f(u):
        u /= 255; return ((u + 0.055) / 1.055) ** 2.4 if u > 0.04045 else u / 12.92
    r, g, b = map(f, c); X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505; Y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089
    h = lambda t: t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116
    return (116 * h(Y) - 16, 500 * (h(X) - h(Y)), 200 * (h(Y) - h(Z)))

# ---- each jersey's own colours (Abdul 2026-12-12: a template's slots hold no yoke, upper arm or pants of their own) ------
_PCV = [0x00, 0x85, 0x86, 0x88] + list(range(0x90, 0xC0))
_LID = {v: 2 + k for k, v in enumerate(_PCV)}; _LID[None] = 1
assert 2 + len(_PCV) <= 64
_lg = np.zeros((151, 8, 8), np.uint8)
for f in range(1, 7):
    for q, (v, tn, px, py) in _W[f].items(): _lg[_PLACE[tn], py, px] = _LID[_pcof(f, q, v)]
open(f'{OUT}/pcsfolog.bin', 'wb').write(_lg.tobytes())
def _jt(j, T, pal):
    """logical colour -> slot for one half: a jersey colour number to the nearest of the jersey's slots 1-14, skin, stick and
    black to the template's own slots"""
    labs = {k: _lab(_rgb(pal[k])) for k in range(1, 15)}
    out = [0, 15] + [0] * 62
    for v in _PCV:
        if v < 0x90: out[_LID[v]] = int(T['lut'][v]); continue
        lc = _lab(tuple(int(x) for x in j['col'][v]))
        out[_LID[v]] = min(range(1, 15), key=lambda k: sum((a - b) ** 2 for a, b in zip(lc, labs[k])))
    return out
_JT = {}
for k in KEYS:
    r = JREC[k]; j = by[f'{k[0]} {k[1]}']
    _JT[k] = (_jt(j, TPL[r['full'] if r['full'] >= 0 else r['base']], r['pf'] if r['full'] >= 0 else r['pb']), _jt(j, TPL[r['base']], r['pb']))
open(f'{OUT}/pcsfojt.bin', 'wb').write(b''.join(bytes(a) + bytes(b) for a, b in (_JT[k] for k in KEYS)))

def _crest_list(T, pal, turned, jt):
    """one half's crest pixels: (nibble number, slot), in nibble order"""
    cols = [_rgb(c) for c in pal]; labs = [_lab(c) for c in cols]
    # (never the skin's or the stick's slots unless a jersey colour shares them: a light crest on a dark jersey went pink, ASW 12-13)
    skin = {jt[_LID[v]] for v in (0x85, 0x86, 0x88)} - {jt[_LID[v]] for v in range(0x90, 0xC0)}
    cand = [k for k in range(1, 15) if k not in skin]
    out = []
    for f in (1, 2, 3):
        lab = _LBL[f]; cx, cy = _CREST[f]
        n = turned.width
        for yy in range(n):
            for xx in range(n):
                r, g, b, a = turned.getpixel((xx, yy)); q = (cx - n // 2 + xx, cy - n // 2 + yy)
                if a < 24 or q not in _W[f]: continue
                if lab.get(q) not in _CRESTV: continue                                         # (behind the arm, glove, stick, waist)
                if any(lab.get((q[0] + d, q[1])) in _ARMV for d in (-1, 1)): continue          # (clear of the arm)
                v, tn, px, py = _W[f][q]; us = jt[_LID[_pcof(f, q, v)]]; under = cols[us]
                c = tuple((k * a + u * (255 - a)) / 255 for k, u in zip((r, g, b), under)); lc = _lab(c)
                s = min(cand, key=lambda k: sum((x - y) ** 2 for x, y in zip(lc, labs[k])))
                if s == us: continue                                 # (the jersey's own colour: nothing to put in)
                out.append(((_PLACE[tn] * 32 + py * 4 + px // 2) * 2 + (px & 1), s))
    return sorted(out)

_cr_head = b''; _cr_lists = []; _seen = {}; _ncrest = 0
_base_off = len(KEYS) * 8
for k in KEYS:
    r = JREC[k]; offs = []
    for hi, (half, ti, pal) in enumerate((('full', r['full'] if r['full'] >= 0 else r['base'], r['pf'] if r['full'] >= 0 else r['pb']), ('base', r['base'], r['pb']))):
        T = TPL[ti]; light = sum(_rgb(pal[int(T['lut'][0xA5])])) > 380
        p = _logo_of(k[0], k[1], light) if _KIND else None
        lst = _crest_list(T, pal, _turned(p), _JT[k][hi]) if p else []
        if p: _ncrest += 1
        key = tuple(lst)
        if key not in _seen:
            _seen[key] = _base_off + sum(len(x) for x in _cr_lists)
            _cr_lists.append(b''.join(struct.pack('>HBB', n, s, 0) for n, s in lst) + b'\xff\xff')
        offs.append(_seen[key])
    _cr_head += struct.pack('>II', *offs)
open(f'{OUT}/pcsfocr.bin', 'wb').write(_cr_head + b''.join(_cr_lists))
print('face-off close-up: %d templates x 151 tiles (%d in the main ROM), crests %d halves (%s), %d bytes' % (len(TPL), _NB, _ncrest, _LDIR, len(_cr_head) + sum(len(x) for x in _cr_lists)))
