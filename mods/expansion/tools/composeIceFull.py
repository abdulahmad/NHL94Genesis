#!/usr/bin/env python3
"""Compose art/ice/full/TEAM.png from art/ice/rgba + art/ice/text for romleague --ice full.

Those two layers are what the native port draws (NHLClassic centre.py). This keeps that
picture at its own size, centre-padded to a multiple of 8, and quantizes it to the team's
home palette (the same colour rules as NHLClassic icecolours.py). Index 0 stays clear, so
a cell with no paint is left as a rink tile.

A crest tile replaces the rink tile. Its index 0 is the backdrop, not the line that was
under it, and the loader draws the cell in the home palette. The six rows of the centre
line (centred on the stock 48x32 box, which is where the packer places this picture) are
therefore filled, in any cell that carries paint, with the home colour nearest the rink
line. Unpainted cells stay clear and keep the rink's own line beside the circle.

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
# Rink palette index 9, $088E. The line's body colour (retail jim, palette at the rink).
RINK_LINE = np.array([255.0, 144.0, 144.0])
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
    if neutral:
        idx = np.where(white, max(neutral, key=lambda i: pal[i].sum()), idx)
    else:
        idx = np.where(white, 0, idx)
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


def pad_box(idx):
    """Centre the picture on a multiple-of-8 canvas the packer can place on the 48x32 box."""
    h, w = idx.shape
    H, W = (h + 7) & ~7, (w + 7) & ~7
    if H > 128 or W > 128:
        raise SystemExit(f'centre ice {w}x{h} pads to {W}x{H}; the packer allows at most 128x128')
    if H == h and W == w:
        return idx
    out = np.zeros((H, W), np.uint8)
    y0, x0 = (H - h) // 2, (W - w) // 2
    out[y0:y0 + h, x0:x0 + w] = idx
    return out


def line_slot(pal):
    best_i, best_d = 1, 1e300
    for i in range(1, 16):
        c = pal[i]
        rm = (RINK_LINE[0] + c[0]) / 2
        dr, dg, db = RINK_LINE - c
        d = (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db
        if d < best_d:
            best_d, best_i = float(d), i
    return best_i


def stamp_line(idx, pal):
    """Fill the rink line's rows inside any cell that has paint. Clear cells stay clear."""
    h, w = idx.shape
    if h <= BOX_H and w <= BOX_W:
        return idx
    fcw, fch = w // 8, h // 8
    box_cy = ((fch - BOX_TH) // 2) * 8 + BOX_H // 2
    y0 = box_cy - LINE_H // 2
    rows = [y for y in range(y0, y0 + LINE_H) if 0 <= y < h]
    slot = line_slot(pal)
    for cy in range(0, h, 8):
        for cx in range(0, w, 8):
            if not idx[cy:cy + 8, cx:cx + 8].any():
                continue
            for y in rows:
                if cy <= y < cy + 8:
                    idx[y, cx:cx + 8] = slot
    return idx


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
            if not cell.any():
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


def write_team(folder, team, pal):
    ice = os.path.join(folder, 'art', 'ice')
    rgba = os.path.join(ice, 'rgba', f'{team}.png')
    if not os.path.isfile(rgba):
        src = os.path.join(ice, f'{team}.png')
        if os.path.isfile(src):
            import shutil
            os.makedirs(os.path.join(ice, 'full'), exist_ok=True)
            shutil.copy2(src, os.path.join(ice, 'full', f'{team}.png'))
            return 'copy'
        return 'skip'
    text = os.path.join(ice, 'text', f'{team}.png')
    rgb, al = composite_rgba_text(rgba, text)
    idx = stamp_line(pad_box(nearest(rgb, al, pal)), pal)
    merged, farthest = fit_tiles(idx)
    im = Image.fromarray(idx, 'P')
    im.putpalette([int(v) for v in pal.reshape(-1)] + [0] * (768 - 48))
    os.makedirs(os.path.join(ice, 'full'), exist_ok=True)
    im.save(os.path.join(ice, 'full', f'{team}.png'))
    note = f', {merged} tiles snapped (max {farthest} px)' if merged else ''
    return f'compose {idx.shape[1]}x{idx.shape[0]}{note}'


def main():
    if len(sys.argv) < 2:
        print(__doc__.strip())
        sys.exit(2)
    folder = sys.argv[1]
    pals = palettes(folder)
    teams = [t for t in sys.argv[2:] if t != '--all']
    if '--all' in sys.argv:
        rgba_dir = os.path.join(folder, 'art', 'ice', 'rgba')
        teams = sorted({f[:-4] for f in os.listdir(rgba_dir) if f.endswith('.png')}) if os.path.isdir(rgba_dir) else []
    for team in teams:
        if team not in pals:
            print(f'{team}: no home palette in colours.csv')
            continue
        r = write_team(folder, team, pals[team])
        print(f'{team}: {r}')


if __name__ == '__main__':
    main()
