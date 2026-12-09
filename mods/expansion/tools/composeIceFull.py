#!/usr/bin/env python3
"""Compose art/ice/full/TEAM.png from art/ice/rgba + art/ice/text for romleague --ice full.

Uses each team's home palette from colours.csv (same colour rules as NHLClassic icecolours.py).
Run from a league folder that already has rgba/ (and optional text/) from centre.py.

  python3 mods/expansion/tools/composeIceFull.py LEAGUE_SET [TEAM ...]
  python3 mods/expansion/tools/composeIceFull.py LEAGUE_SET --all

Does not fetch from the web; only reads files already in the set.
"""
import csv
import os
import sys

import numpy as np
from PIL import Image

IW, IH = 48, 32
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
    h, w = out.shape[:2]
    y0, x0 = (h - IH) // 2, (w - IW) // 2
    crop = out[y0 : y0 + IH, x0 : x0 + IW]
    return crop[..., :3], crop[..., 3] / 255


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
    idx = nearest(rgb, al, pal)
    im = Image.fromarray(idx, 'P')
    im.putpalette([int(v) for v in pal.reshape(-1)] + [0] * (768 - 48))
    os.makedirs(os.path.join(ice, 'full'), exist_ok=True)
    im.save(os.path.join(ice, 'full', f'{team}.png'))
    return 'compose'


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