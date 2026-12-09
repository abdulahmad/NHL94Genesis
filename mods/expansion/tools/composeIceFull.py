#!/usr/bin/env python3
"""Compose art/ice/full/TEAM.png for romleague --ice full.

This first cartridge option is the stock upright crest: art/ice/TEAM.png, the 48x32 logo,
at the stock crest box. The arena ring (art/ice/text) is drawn around it. The six
centre-line rows are copied from the retail line tile, and those cells are drawn on the
rink palette, so the stock dashed line runs through the crest. A clear cell of the box
is still packed: off the line it is the home palette's ice colour, because the stock rink
has no ice tile there.

  python3 mods/expansion/tools/composeIceFull.py LEAGUE_SET [TEAM ...]
  python3 mods/expansion/tools/composeIceFull.py LEAGUE_SET --all

Does not fetch from the web; only reads files already in the set.
"""
import csv
import hashlib
import os
import sys

import numpy as np
from PIL import Image

LINE_H = 6
BOX_TW, BOX_TH = 6, 4
BOX_W, BOX_H = 48, 32
# art_ice_make_full: 65 rink tiles + 16 at $6F0 + 32 at $7C0.
TILE_CAP = 65 + 16 + 32
LEVEL = (0, 52, 87, 116, 144, 172, 206, 255)
USE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]


def rgb_of(word):
    v = int(word, 16)
    return [LEVEL[(v >> 1) & 7], LEVEL[(v >> 5) & 7], LEVEL[(v >> 9) & 7]]


def palettes(folder):
    out = {}
    with open(os.path.join(folder, 'colours.csv')) as f:
        for row in csv.DictReader(f):
            if row['palette'] == 'home':
                out[row['team']] = np.array([rgb_of(w) for w in row['colours'].split()], float)
    return out


def nearest(rgb, alpha, pal):
    q = pal[USE]
    c = rgb[..., None, :]
    rm = (c[..., 0] + q[..., 0]) / 2
    dr, dg, db = c[..., 0] - q[..., 0], c[..., 1] - q[..., 1], c[..., 2] - q[..., 2]
    d = (2 + rm / 256) * dr ** 2 + 4 * dg ** 2 + (2 + (255 - rm) / 256) * db ** 2
    grey = (rgb.max(-1) - rgb.min(-1) < 48)[..., None]
    d = np.where(grey & np.isin(np.array(USE), (6, 7, 14)), np.inf, d)
    idx = np.array(USE)[d.argmin(-1)]
    white = (rgb.min(-1) > 190) & (rgb.max(-1) - rgb.min(-1) < 48)
    neutral = [i for i in USE if i not in (6, 7, 14) and pal[i].min() >= 160 and pal[i].max() - pal[i].min() < 40]
    if not neutral:
        # No white in this crest. The lightest grey it does have, so a face is not a hole.
        neutral = [i for i in USE if pal[i].max() - pal[i].min() < 40]
    if neutral:
        idx = np.where(white, max(neutral, key=lambda i: pal[i].sum()), idx)
    return np.where(alpha < 0.5, 0, idx).astype(np.uint8)


def composite_rgba_text(rgba_path, text_path):
    base = Image.open(rgba_path).convert('RGBA')
    out = np.asarray(base).astype(float)
    if text_path and os.path.isfile(text_path):
        tex = np.asarray(Image.open(text_path).convert('RGBA').resize(base.size, Image.LANCZOS)).astype(float)
        a = tex[..., 3:4] / 255
        out[..., :3] = out[..., :3] * (1 - a) + tex[..., :3] * a
        out[..., 3] = np.maximum(out[..., 3], tex[..., 3])
    return out[..., :3], out[..., 3] / 255


def canvas_size(n, box):
    """Smallest multiple of 8 that holds n and that the packer centres on the crest box.

    The packer places the canvas with pad = (tiles - box_tiles) // 2. When that difference is
    odd the picture sits four pixels off the box, and the rink's faceoff circle shows past one
    edge. One extra tile makes the pad land on the box centre.
    """
    c = (n + 7) & ~7
    while (c // 8 - box) % 2 and c + 8 <= 128:
        c += 8
    return c


def pad_box(idx):
    """Place the picture so its centre is the crest box's centre."""
    h, w = idx.shape
    H, W = canvas_size(h, BOX_TH), canvas_size(w, BOX_TW)
    if H > 128 or W > 128 or H < h or W < w:
        raise SystemExit(f'centre ice {w}x{h} pads to {W}x{H}; the packer allows at most 128x128')
    out = np.zeros((H, W), np.uint8)
    x0 = ((W // 8 - BOX_TW) // 2) * 8 + BOX_W // 2 - w // 2
    y0 = ((H // 8 - BOX_TH) // 2) * 8 + BOX_H // 2 - h // 2
    if x0 < 0 or y0 < 0 or x0 + w > W or y0 + h > H:
        raise SystemExit(f'centre ice {w}x{h} does not sit on the {W}x{H} canvas')
    out[y0:y0 + h, x0:x0 + w] = idx
    return out


def ice_palette():
    """Retail rink palette line 0. The centre line is indices 8, 9 and 10 of this."""
    rom = retail_rom()
    if rom is None:
        return None
    pal = RINK_LIST + int.from_bytes(rom[RINK_LIST:RINK_LIST + 4], 'big')
    cols = []
    for i in range(16):
        word = int.from_bytes(rom[pal + 2 * i:pal + 2 * i + 2], 'big')
        cols.append(rgb_of(f'{word:04X}'))
    return np.array(cols, float)


def colour_distance(a, b):
    rm = (a[0] + b[0]) / 2
    dr, dg, db = a - b
    return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db


RETAIL_SHA1 = '7b1489ab501258133bf03e5f0892b77d04312580'
RINK_LIST = 0x5605A


def retail_rom():
    cands = []
    if os.environ.get('NHL94_ROM'):
        cands.append(os.environ['NHL94_ROM'])
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
    if os.path.isdir(root):
        for name in sorted(os.listdir(root)):
            if name.lower().endswith(('.bin', '.gen', '.md')):
                cands.append(os.path.join(root, name))
    for path in cands:
        if not path or not os.path.isfile(path) or os.path.getsize(path) != 0x100000:
            continue
        data = open(path, 'rb').read()
        if hashlib.sha1(data).hexdigest() == RETAIL_SHA1:
            return data
    return None


def rink_map(rom):
    """Rink nametable and the stock 48x32 crest box, as art_ice_make_full reads them."""
    def u16(o):
        return int.from_bytes(rom[o:o + 2], 'big')
    def u32(o):
        return int.from_bytes(rom[o:o + 4], 'big')
    mp = RINK_LIST + u32(RINK_LIST + 4)
    width, height = u16(mp), u16(mp + 2)
    words = np.zeros((height, width), np.uint16)
    for y in range(height):
        for x in range(width):
            words[y, x] = u16(mp + 4 + 2 * (y * width + x))
    tile = words & 0x7FF
    box = None
    for y in range(height - 3):
        for x in range(width - 5):
            flat = tile[y:y + 4, x:x + 6].reshape(-1)
            if flat[0] and np.all(flat == flat[0] + np.arange(24)):
                box = (x, y)
                break
        if box:
            break
    return words, box


RINK_TILES = 0x56062
_TILES = {}


def rink_tiles(rom):
    """Rinktiles, DecompressBytecode. Cached. Returns (count, bytes of 32 per tile)."""
    key = id(rom)
    if key in _TILES:
        return _TILES[key]
    n = int.from_bytes(rom[RINK_TILES:RINK_TILES + 2], 'big')
    count = n & 0x7FFF
    want = count * 32
    if not (n & 0x8000):
        data = rom[RINK_TILES + 2:RINK_TILES + 2 + want]
        _TILES[key] = (count, data)
        return count, data
    ring = [0] * 256
    idx = 0
    src = RINK_TILES + 2
    got = 0
    out = bytearray()

    def put(v):
        nonlocal idx, got
        ring[idx] = v & 255
        idx = (idx + 1) & 255
        if idx == 0:
            for q in range(256):
                if got >= want:
                    break
                out.append(ring[q])
                got += 1

    while got < want:
        op = rom[src]
        src += 1
        step = 1
        hi = op >> 4
        if hi <= 1:
            for _k in range((op & 0x1F) + 1):
                put(rom[src])
                src += 1
            continue
        if hi == 2:
            for _k in range((op & 0xF) + 1):
                put(0)
            continue
        if hi == 3:
            v = rom[src]
            src += 1
            for _k in range((op & 0xF) + 3):
                put(v)
            continue
        if 4 <= hi <= 7:
            c, dist = (op & 7) + 1, ((op >> 3) & 7) + 1
        elif hi == 8:
            c, dist = (op & 0xF) + 2, rom[src]
            src += 1
        elif hi == 9:
            b = rom[src]
            src += 1
            c, dist = (((op << 1) | (b >> 7)) & 0x1F) + 2, (b & 0x7F) + 1
        elif hi == 10:
            b = rom[src]
            src += 1
            c, dist = (((op << 8 | b) >> 6) & 0x3F) + 2, (b & 0x3F) + 1
        elif hi == 11:
            b = rom[src]
            src += 1
            c, dist = (((op << 8 | b) >> 5) & 0x7F) + 2, (b & 0x1F) + 1
        elif hi in (12, 13):
            c, dist, step = (op & 3) + 1, ((op >> 2) & 7) + 1, -1
        elif hi == 14:
            c, dist, step = (op & 0xF) + 2, rom[src], -1
            src += 1
            if dist == 0:
                for q in range(idx):
                    if got >= want:
                        break
                    out.append(ring[q])
                    got += 1
                break
        else:
            b = rom[src]
            src += 1
            c, dist, step = (((op << 1) | (b >> 7)) & 0x1F) + 2, (b & 0x7F) + 1, -1
        fr = (idx - dist) & 255
        for _k in range(c + 1):
            v = ring[fr]
            fr = (fr + step) & 255
            put(v)
    if got != want:
        raise SystemExit(f'rink tiles decompressed {got} bytes, expected {want}')
    _TILES[key] = (count, bytes(out))
    return count, bytes(out)


def cell_colour(tiles, count, word, x, y):
    """Visual colour 0-15 of map word `word` at a pixel of its cell."""
    ch = word & 0x7FF
    if ch < 0 or ch >= count:
        return 0
    sx = 7 - x if word & 0x800 else x
    sy = 7 - y if word & 0x1000 else y
    b = tiles[ch * 32 + sy * 4 + sx // 2]
    return (b & 15) if (sx & 1) else (b >> 4)


def _line_colour(c):
    return c in (8, 9, 10)


def _has_blue(tiles, count, word):
    for y in range(8):
        for x in range(8):
            if cell_colour(tiles, count, word, x, y) in (11, 13, 15):
                return True
    return False


def _has_line(tiles, count, word):
    for y in range(8):
        for x in range(8):
            if _line_colour(cell_colour(tiles, count, word, x, y)):
                return True
    return False


def line_cycle(rom, words):
    """The plain centre-line tile for each phase of a row, read from the rink beside the crest.

    The line is a 3-tile cycle (12C, 12D, 12E on the top half, and the matching flipped tiles
    below). The faceoff circle and the stock crest interrupt it. The phase is the map column
    mod 3, which is the same on both sides of the circle, so the line through the circle is
    that cycle and not a flat colour.
    """
    count, tiles = rink_tiles(rom)
    votes = {}
    for y in range(words.shape[0]):
        for x in range(words.shape[1]):
            word = int(words[y, x])
            ch = word & 0x7FF
            if (word >> 13) & 3:
                continue
            if count - 24 <= ch < count:
                continue
            if not _has_line(tiles, count, word) or _has_blue(tiles, count, word):
                continue
            votes.setdefault((y, x % 3), []).append(word)
    cycle = {}
    for key, ws in votes.items():
        cycle[key] = max(set(ws), key=ws.count)
    return count, tiles, cycle


def _ice_for_home(pal, ice):
    """Home index to rink index. The line's own reds stay reserved for the copied line pixels."""
    out = [0]
    for i in range(1, 16):
        best_i, best_d = 0, 1e300
        for j in range(1, 16):
            if j in (8, 9, 10):
                continue
            d = colour_distance(pal[i], ice[j])
            if d < best_d:
                best_d, best_i = float(d), j
        out.append(best_i)
    return out


def bake_line(idx, pal):
    """Copy the retail centre-line tile through every crest cell the line crosses.

    The centre box interrupts the line, so the pixels come from the line tile the rink uses
    on that row and column, not from the old crest tile. Those cells are drawn on the rink
    palette. Crest pixels off the six line rows stay, reindexed for that palette, so a face
    is not a clear pixel. A clear cell of the box on the line becomes that same line tile,
    not a flat ice fill.
    """
    rom = retail_rom()
    if rom is None:
        print('composeIceFull: no retail ROM; the centre line is left clear', file=sys.stderr)
        return idx
    words, box = rink_map(rom)
    if box is None:
        print('composeIceFull: no crest box in the rink map; the centre line is left clear', file=sys.stderr)
        return idx
    ice = ice_palette()
    if ice is None:
        print('composeIceFull: no rink palette; the centre line is left clear', file=sys.stderr)
        return idx
    count, tiles, cycle = line_cycle(rom, words)
    to_ice = _ice_for_home(pal, ice)
    h, w = idx.shape
    fcw, fch = w // 8, h // 8
    pad_x = (fcw - BOX_TW) // 2
    pad_y = (fch - BOX_TH) // 2
    line0 = pad_y * 8 + BOX_H // 2 - LINE_H // 2
    for icy in range(fch):
        if not any(line0 <= icy * 8 + y < line0 + LINE_H for y in range(8)):
            continue
        for icx in range(fcw):
            cy, cx = icy * 8, icx * 8
            in_box = pad_x <= icx < pad_x + BOX_TW and pad_y <= icy < pad_y + BOX_TH
            painted = bool(idx[cy:cy + 8, cx:cx + 8].any())
            if not painted and not in_box:
                continue
            my, mx = box[1] - pad_y + icy, box[0] - pad_x + icx
            word = cycle.get((my, mx % 3))
            if word is None:
                continue
            for y in range(8):
                for x in range(8):
                    py = cy + y
                    # The six line rows are the retail tile, through the crest and across a clear
                    # cell of the box. Crest pixels off those rows stay, in the rink palette.
                    if line0 <= py < line0 + LINE_H or not painted:
                        idx[py, cx + x] = cell_colour(tiles, count, word, x, y)
                    elif idx[py, cx + x]:
                        idx[py, cx + x] = to_ice[int(idx[py, cx + x])]
    return idx


def flipped(cell, word):
    """The 8x8 the packer stores after the rink cell's flip bits. Flip is its own inverse."""
    if word & 0x800:
        cell = cell[:, ::-1]
    if word & 0x1000:
        cell = cell[::-1, :]
    return np.ascontiguousarray(cell)


def fit_tiles(idx, cap=TILE_CAP):
    """Snap the rarest near-duplicate cells until the picture fits the cartridge's tile pools.

    The packer compares cells after the rink map's flip bits, so that is the count that has to
    fit in 113 tiles. Chicago and Florida run a few over. The cells that give way differ by a
    couple of pixels.
    """
    h, w = idx.shape
    rom = retail_rom()
    words, box = rink_map(rom) if rom is not None else (None, None)
    if box is None:
        print('composeIceFull: no retail rink map; fitting tiles without the map flips', file=sys.stderr)
    fcw, fch = w // 8, h // 8
    pad_x = (fcw - BOX_TW) // 2
    pad_y = (fch - BOX_TH) // 2
    groups = {}
    for icy in range(fch):
        for icx in range(fcw):
            cy, cx = icy * 8, icx * 8
            cell = idx[cy:cy + 8, cx:cx + 8]
            in_box = pad_x <= icx < pad_x + BOX_TW and pad_y <= icy < pad_y + BOX_TH
            if not cell.any() and not in_box:
                continue
            word = 0
            if box is not None:
                mx, my = box[0] - pad_x + icx, box[1] - pad_y + icy
                if not (0 <= my < words.shape[0] and 0 <= mx < words.shape[1]):
                    continue
                word = int(words[my, mx])
            groups.setdefault(flipped(cell, word).tobytes(), []).append((cy, cx, word))
    reps = {k: np.frombuffer(k, np.uint8).reshape(8, 8).copy() for k in groups}
    merged, farthest = 0, 0
    while len(reps) > cap:
        keys = list(reps)
        best = None
        for i in range(len(keys)):
            a = reps[keys[i]]
            for j in range(i + 1, len(keys)):
                d = int(np.count_nonzero(a != reps[keys[j]]))
                if best is None or d < best[0]:
                    best = (d, keys[i], keys[j])
        d, ka, kb = best
        if d > 6:
            raise SystemExit(f'centre ice has {len(reps)} tiles and the closest differ by {d} pixels; the cartridge holds {cap}')
        keep, drop = (ka, kb) if len(groups[ka]) >= len(groups[kb]) else (kb, ka)
        for cy, cx, word in groups[drop]:
            idx[cy:cy + 8, cx:cx + 8] = flipped(reps[keep], word)
            groups[keep].append((cy, cx, word))
        del groups[drop]
        del reps[drop]
        merged += 1
        farthest = max(farthest, d)
    return merged, farthest


CANVAS_W, CANVAS_H = 128, 96


def paste_centred(canvas, src):
    """Put src on the canvas so its centre is the stock crest box's centre."""
    h, w = src.shape[:2]
    H, W = canvas.shape
    x0, y0 = W // 2 - w // 2, H // 2 - h // 2
    x1, y1 = max(0, x0), max(0, y0)
    sx, sy = x1 - x0, y1 - y0
    x2, y2 = min(W, x0 + w), min(H, y0 + h)
    canvas[y1:y2, x1:x2] = src[sy:sy + (y2 - y1), sx:sx + (x2 - x1)]


def write_team(folder, team, pal):
    """Stock 48x32 upright crest, with the arena ring around it. Not the realistic picture."""
    ice = os.path.join(folder, 'art', 'ice')
    src = os.path.join(ice, f'{team}.png')
    if not os.path.isfile(src):
        return 'skip'
    logo = Image.open(src)
    if logo.mode != 'P':
        print(f'composeIceFull: {team} art/ice is not indexed; left as it was', file=sys.stderr)
        return 'skip'
    logo_i = np.asarray(logo)
    idx = np.zeros((CANVAS_H, CANVAS_W), np.uint8)
    text = os.path.join(ice, 'text', f'{team}.png')
    if os.path.isfile(text):
        tex = np.asarray(Image.open(text).convert('RGBA')).astype(float)
        paste_centred(idx, nearest(tex[..., :3], tex[..., 3] / 255, pal))
    paste_centred(idx, logo_i)
    idx = bake_line(idx, pal)
    merged, farthest = fit_tiles(idx)
    im = Image.fromarray(idx, 'P')
    im.putpalette([int(v) for v in pal.reshape(-1)] + [0] * (768 - 48))
    os.makedirs(os.path.join(ice, 'full'), exist_ok=True)
    im.save(os.path.join(ice, 'full', f'{team}.png'))
    note = f', {merged} tiles snapped (max {farthest} px)' if merged else ''
    return f'upright {idx.shape[1]}x{idx.shape[0]}{note}'


def main():
    if len(sys.argv) < 2:
        print(__doc__.strip())
        sys.exit(2)
    folder = sys.argv[1]
    pals = palettes(folder)
    teams = [t for t in sys.argv[2:] if t != '--all']
    if '--all' in sys.argv:
        ice_dir = os.path.join(folder, 'art', 'ice')
        teams = sorted(f[:-4] for f in os.listdir(ice_dir) if f.endswith('.png')) if os.path.isdir(ice_dir) else []
    for team in teams:
        if team not in pals:
            print(f'{team}: no home palette in colours.csv')
            continue
        r = write_team(folder, team, pals[team])
        print(f'{team}: {r}')


if __name__ == '__main__':
    main()
