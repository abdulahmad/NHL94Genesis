#!/usr/bin/env python3
"""Step 1 of the scorebox92 logos (mods/scorebox92/README.md "Making the logos again"): each cartridge team's 1993-94 logo
from nhl.com's SVG, drawn full colour at 96 x 96, clear round it. Nothing here is committed: the SVGs and the PNGs go to OUT.

    pip install cairosvg pillow numpy
    python3 mods/scorebox92/tools/fetchLogos.py OUT        # writes OUT/1993-94_<TEAM>.png, caches downloads in OUT/svg/
    node mods/scorebox92/scoreBox92.js --logos OUT          # step 2: logos/<TEAM>.png, 16 x 16

How each logo is drawn: nhl.com's standings of 1994-03-01 name each team's logo of that season; the dark-background
version (_dark.svg) is taken where nhl.com has one in more than one colour, else the light one. The SVG is rendered
1024 wide (cairosvg), the small trademark marks in its lower right corner are cleared, it is cropped to what is drawn,
fitted (Lanczos) into 92 x 92 at 8 times the size, centred on 96 x 96, then averaged 8 x 8 to a pixel in linear light,
colour weighted by its cover. Needs network access to api-web.nhle.com and assets.nhle.com."""
import io, json, os, re, subprocess, sys
from collections import deque
import numpy as np
import cairosvg
from PIL import Image

S = 96
DATE = '1994-03-01'
# the cartridge's teams: nhl.com's code for each
TEAMS = {'ANH': 'ANA', 'BOS': 'BOS', 'BUF': 'BUF', 'CGY': 'CGY', 'CHI': 'CHI', 'DAL': 'DAL', 'DET': 'DET', 'EDM': 'EDM',
         'FLA': 'FLA', 'HFD': 'HFD', 'LA': 'LAK', 'MTL': 'MTL', 'NJ': 'NJD', 'NYI': 'NYI', 'NYR': 'NYR', 'OTW': 'OTT',
         'PHI': 'PHI', 'PIT': 'PIT', 'QUE': 'QUE', 'SJ': 'SJS', 'STL': 'STL', 'TB': 'TBL', 'TOR': 'TOR', 'VAN': 'VAN',
         'WSH': 'WSH', 'WPG': 'WIN'}


def dl(url, fn):
    if not os.path.exists(fn):
        subprocess.run(['curl', '-sS', '-m', '30', '-o', fn, url], check=True)
    return open(fn, 'rb').read()


def lin(c):
    c = np.asarray(c, float) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def unlin(a):
    return (np.where(a <= 0.0031308, a * 12.92, 1.055 * np.clip(a, 0, 1) ** (1 / 2.4) - 0.055) * 255).clip(0, 255)


def drop_marks(im):
    """the trademark marks (small separate pieces in the lower right, tiny beside the logo): cleared"""
    a = np.asarray(im)[..., 3] > 8
    f = 4
    a = a[:a.shape[0] // f * f, :a.shape[1] // f * f]
    H, W = a.shape
    sm = a.reshape(H // f, f, W // f, f).any((1, 3))
    h, w = sm.shape
    lab = np.zeros((h, w), int)
    sizes = [0]
    n = 0
    for y in range(h):
        for x in range(w):
            if sm[y, x] and not lab[y, x]:
                n += 1
                q = deque([(y, x)])
                lab[y, x] = n
                c = 0
                while q:
                    cy, cx = q.popleft()
                    c += 1
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            yy, xx = cy + dy, cx + dx
                            if 0 <= yy < h and 0 <= xx < w and sm[yy, xx] and not lab[yy, xx]:
                                lab[yy, xx] = n
                                q.append((yy, xx))
                sizes.append(c)
    tot = sum(sizes)
    big = max(sizes)
    ys, xs = np.nonzero(lab)
    y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()

    def corner(i):
        yy, xx = np.nonzero(lab == i)
        return yy.mean() > y0 + 0.6 * (y1 - y0) and xx.mean() > x0 + 0.6 * (x1 - x0)
    kill = [i for i in range(1, n + 1) if sizes[i] < 0.015 * tot and sizes[i] < big and corner(i)]
    if not kill:
        return im
    m = np.zeros(np.asarray(im).shape[:2], bool)
    m[:H, :W] = np.isin(lab, kill).repeat(f, 0).repeat(f, 1)
    arr = np.asarray(im).copy()
    arr[m] = 0
    return Image.fromarray(arr)


def average(big, W, H, f=8):
    """big (W*f x H*f RGBA) averaged down to W x H in linear light, colour weighted by its cover: RGBA"""
    a = np.asarray(big).astype(float)
    al = a[..., 3:] / 255
    c = lin(a[..., :3]) * al
    c = c.reshape(H, f, W, f, 3).mean((1, 3))
    al = al.reshape(H, f, W, f, 1).mean((1, 3))
    rgb = unlin(np.where(al > 0, c / np.maximum(al, 1e-9), 0))
    return Image.fromarray(np.dstack([rgb, al[..., 0] * 255]).round().astype(np.uint8), 'RGBA')


def rgba(svg, W=S, H=S, pad=2):
    png = cairosvg.svg2png(bytestring=svg, output_width=1024)
    im = drop_marks(Image.open(io.BytesIO(png)).convert('RGBA'))
    im = im.crop(im.getbbox())
    w, h = im.size
    f = 8
    sc = min((W - 2 * pad) * f / w, (H - 2 * pad) * f / h)
    im = im.resize((max(1, round(w * sc)), max(1, round(h * sc))), Image.LANCZOS)
    big = Image.new('RGBA', (W * f, H * f), (0, 0, 0, 0))
    big.alpha_composite(im, ((W * f - im.width) // 2, (H * f - im.height) // 2))
    return average(big, W, H, f)


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    out = sys.argv[1]
    os.makedirs(out + '/svg', exist_ok=True)
    st = json.loads(dl(f'https://api-web.nhle.com/v1/standings/{DATE}', f'{out}/svg/standings_{DATE}.json'))
    have = {s['teamAbbrev']['default']: s['teamLogo'] for s in st['standings']}
    for ab, code in TEAMS.items():
        url = have.get(code)
        if not url:
            print('none', ab)
            continue
        svg = None
        for u in (url.replace('_light.svg', '_dark.svg'), url):
            fn = f'{out}/svg/' + u.rsplit('/', 1)[1]
            svg = dl(u, fn)
            # (a dark one in one colour, an all-white wordmark: the light one instead)
            one = len(set(re.findall(rb'fill="([^"]*)"', svg)) - {b'none'}) < 2
            if b'<svg' in svg[:400] and not (one and u != url):
                url = u
                break
            os.remove(fn)
            svg = None
        if not svg:
            print('none', ab)
            continue
        rgba(svg).save(f'{out}/1993-94_{ab}.png', optimize=True)
        print(ab, url.rsplit('/', 1)[1])


if __name__ == '__main__':
    main()
