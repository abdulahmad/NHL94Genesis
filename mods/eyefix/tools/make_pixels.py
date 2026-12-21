#!/usr/bin/env python3
"""mods/eyefix/pixels.txt from your cartridge's sprite frames (Extracted/NHL94/Graphics, made by a build).

The cartridge paints the eyes and mouths of its rink sprites in whatever colour sits there in the team's palette line:
mostly colour 13 (the darkest jersey / helmet shade: light grey on a white team, dark red on Chicago's away), sometimes
11, 8 or 10, and on some frames black (2). This finds them and lists them as black.

A face pixel = a pixel on palette line 2 that is not skin (6 light, 7 dark), with skin on both sides (left and right),
or skin on 3 of its 4 sides. Pixels already black are left out. Each is listed by its sprite tile pixel (the tile the
frame's piece draws there), and the script stops if any tile pixel it changes is shown by a frame where it is not a face
pixel (none is, on the US cartridge), so no other frame changes.

  python3 -I mods/eyefix/tools/make_pixels.py            (writes mods/eyefix/pixels.txt)
"""
import os
import struct
import sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'pcsprites', 'tools'))
import cartgfx  # noqa: E402  (the cartridge's frameSprData / Spritetiles)

SD, ST = cartgfx.SD, cartgfx.ST
SKIN = (6, 7)
BLACK = 2


def nframes():
    """frameSprData starts with one word offset a frame (frame 0's is 0); frame 1's data ends the table"""
    return cartgfx._w16(SD, 2) // 2 - 1


def frame(f):
    """{(x, y): (line * 16 + colour, (tile, tx, ty))} for frame f, as the game draws it"""
    a, b = cartgfx._w16(SD, f * 2), cartgfx._w16(SD, f * 2 + 2)
    out = {}
    for p in range((b - a) // 8):
        if a + p * 8 + 8 > len(SD): break
        x0, y0, t, fl = struct.unpack('>hhHH', SD[a + p * 8:a + p * 8 + 8])
        wd, ht = ((fl >> 2) & 3) + 1, (fl & 3) + 1
        for cx in range(wd):
            for cy in range(ht):
                tn = t + cx * ht + cy
                if (tn + 1) * 32 > len(ST): continue
                for py in range(8):
                    for px in range(8):
                        v = cartgfx._px(ST, tn, px, py)
                        if not v: continue
                        sx, sy = cx * 8 + px, cy * 8 + py
                        if fl & 0x800: sx = wd * 8 - 1 - sx
                        if fl & 0x1000: sy = ht * 8 - 1 - sy
                        out[(x0 + sx, y0 + sy)] = (((fl >> 13) & 3) * 16 + v, (tn, px, py))
    return out


def face_pixels(d):
    skin = lambda p: p in d and d[p][0] >> 4 == 2 and d[p][0] & 15 in SKIN
    for (x, y), (v, src) in d.items():
        if v >> 4 != 2 or v & 15 in SKIN: continue
        h = [skin((x - 1, y)), skin((x + 1, y))]
        n4 = sum(h) + skin((x, y - 1)) + skin((x, y + 1))
        if n4 >= 3 or all(h): yield (x, y), v & 15, src


def main():
    want = defaultdict(set)      # tile pixel -> frames where it is a face pixel
    shown = defaultdict(set)     # tile pixel -> every frame that shows it
    colour = {}
    for f in range(1, nframes()):
        d = frame(f)
        for _, src in d.values(): shown[src].add(f)
        for _, c, src in face_pixels(d):
            if c == BLACK: continue
            want[src].add(f); colour[src] = c
    bad = [k for k in want if shown[k] - want[k]]
    if bad: sys.exit('eyefix: %d tile pixels are also shown where they are not a face pixel (first %s)' % (len(bad), bad[0]))
    frames = sorted(set().union(*want.values()))
    out = os.path.join(HERE, '..', 'pixels.txt')
    with open(out, 'w', newline='\n') as fh:
        fh.write('# eyefix: the stock rink sprites\' eyes and mouths in black (Abdul 2026-12-21), made by tools/make_pixels.py.\n')
        fh.write('# One line a tile pixel: tile tx ty from to (as mods/glovefix/pixels.txt). tile = the sprite tile number\n')
        fh.write('# (Spritetiles + tile * 32, the numbers frameSprData uses), tx ty = the pixel in the 8 x 8 tile (tx 0 = the high\n')
        fh.write('# nibble), from = the cartridge\'s palette index there (checked before the change), to = 2 (black).\n')
        fh.write('# %d pixels in %d tiles, on %d frames: %s\n' % (len(want), len(set(k[0] for k in want)), len(frames), ' '.join(map(str, frames))))
        for k in sorted(want):
            fh.write('%d %d %d %d %d\n' % (k[0], k[1], k[2], colour[k], BLACK))
    print('eyefix: %d pixels in %d tiles on %d frames -> %s' % (len(want), len(set(k[0] for k in want)), len(frames), os.path.normpath(out)))


if __name__ == '__main__':
    main()
