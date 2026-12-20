"""review_data.py OUT.html [GENPAL]: the colour review page (review.html) with every colour-expanded PC sprite set in it.

Every picture the pcsprites mod draws in NHL 95 PC's colour numbers that NHL 95 PC never drew itself (Abdul 2026-12-15:
"a mapping tool to go through all of the color expanded sprites and mark as correct or adjust mapping"):
  X94G     the cartridge's own frames the PC never had (EA-NHL-Tools ppv_banks/X94G.PPV)
  X93G     NHLPA 93's fights and bleeding (X93G.PPV)
  XGAP     the C port's PC-style gap frames (goalie ready / saves, board and bench falls, box side view: XGAP.PPV)
  XBOX     the penalty box men, also the benches' seated men (XBOX.PPV)
  benchup  the men standing up at the benches (arena animations 6 / 7: benchup.py)
  faceoff  the face-off close-up (faceoff-map.json; pixels it leaves out keep the cartridge's colour)
  goalie   the backup goalie on the bench (mods/benchstaff/benchGoalie.js, pose A; pose B is made from it)
The page shows each picture in NHL 95 PC colour numbers, through any jersey's palette (NHL 95 PC's 26 teams, every
roster set's PC jerseys) or Abdul's master palette, beside the cartridge's picture where there is one. Its Export button
saves pcs-review.json: put it in this folder (mods/pcsprites/tools/pcs-review.json) and run npm run pcs:data; ppv.py,
benchup.py, fo7.py and benchGoalie.js read it (docs/REVIEW.md).

Needs the pipeline's environment (PCS_WORK with pc95.pkl, PCS_ROSTERS, Extracted/ from the cartridge). GENPAL: optional
file of 16 big-endian Genesis colour words for the cartridge pictures (else a grey ramp). The page holds the cartridge's
and NHL 95 PC's pictures: never commit it (output/ only).
"""
import os, sys, json, base64, struct, re
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import paths, ppv
from common import load_jerseys, D

OUT = sys.argv[1]
GP = None
if len(sys.argv) > 2:
    b = open(sys.argv[2], 'rb').read()
    GP = [struct.unpack('>H', b[i * 2:i * 2 + 2])[0] for i in range(16)]
def g2rgb(w): return [((w >> 1) & 7) * 36, ((w >> 5) & 7) * 36, ((w >> 9) & 7) * 36]
genpal = [g2rgb(w) for w in GP] if GP else [[i * 17] * 3 for i in range(16)]

def b64(a): return base64.b64encode(np.asarray(a, np.uint8).tobytes()).decode()

from cartgfx import draw, cart_frame, anim, box, ref_at

def item(name, px, ref=None, x0=0, y0=0, note=''):
    h, w = px.shape
    it = dict(n=name, w=w, h=h, px=b64(px), x0=x0, y0=y0, about=note)
    if ref is not None: it['ref'] = b64(ref)
    return it
SETS = []
# the PPV banks: picture (x, y) = frame (x - xoff, y - yoff)
BANKS = [('X94G', paths.PPV + '/X94G.PPV', "The cartridge's frames NHL 95 PC never drew", 'cart'),
         ('X93G', paths.PPV + '/X93G.PPV', "NHLPA 93's fights and bleeding (the fight mod)", None),
         ('XGAP', paths.GAPS + '/XGAP.PPV', 'PC-style gap frames: goalie ready and saves, board and bench falls, the box side view', 'cart'),
         ('XBOX', paths.GAPS + '/XBOX.PPV', "The penalty box men (side and front view); the benches' seated men are picture 26", 'crowd')]
CROWD = None
for key, f, title, refk in BANKS:
    items = {}
    for num, (px, xo, yo) in sorted(ppv.load(f, review=False).items()):
        ref = None
        if refk == 'cart' and 1 <= num <= 844: ref = ref_at(cart_frame(num), xo, yo, *px.shape)
        if refk == 'crowd':
            CROWD = CROWD or anim('Crowd.anim')
            if num in CROWD[1]: ref = ref_at(draw(CROWD[1][num], CROWD[0]), xo, yo, *px.shape)
        items[str(num)] = item(f'{key} {num}', px, ref)
    SETS.append(dict(key=key, title=title, items=items))

# the stand-up bench men: one item a piece (cartridge tile + flips), with the frames it is in
import benchup
tiles, frames = benchup.load()
pcp = benchup.pc_pieces(tiles, frames, review=False)
inf = {}
for fr, ps in frames.items():
    for x, y, t, at in ps: inf.setdefault(benchup.key(t, at), []).append(fr)
items = {}
for k, m in pcp.items():
    t, at = map(int, k.split(':'))
    fs = sorted(set(inf[k]))
    items[k] = item(f'piece {k} (frames {", ".join(map(str, fs))})', m, benchup.piece_img(tiles, t, at))
SETS.append(dict(key='benchup', title='The men standing up at the benches (a face-off by the benches, a check into one)', items=items))

# the face-off close-up: frame coordinates; pixels the map leaves out keep the cartridge's colour (254 here)
TB, FR = anim('FaceOff.anim')
MAP = json.load(open(os.path.join(HERE, 'faceoff-map.json')))['frames']
items = {}
for f in range(1, 7):
    cart = draw(FR[f], TB); lbl = {(x, y): v for x, y, v in MAP[str(f)]}
    X0, Y0, X1, Y1 = box(list(cart))
    px = np.full((Y1 - Y0, X1 - X0), 255, np.uint8)
    for (x, y), v in cart.items(): px[y - Y0, x - X0] = lbl.get((x, y), 254)
    items[str(f)] = item(f'close-up frame {f}', px, ref_at(cart, -X0, -Y0, Y1 - Y0, X1 - X0), X0, Y0,
                         'Pixels shown with a dotted mark keep the cartridge colour (skin, black, stick, shadow).')
SETS.append(dict(key='faceoff', title='The face-off close-up', items=items))

# the backup goalie (benchstaff), pose A
src = open(os.path.join(HERE, '..', '..', 'benchstaff', 'benchGoalie.js')).read()
g = src[src.index('const GOALIE = ['):]; g = g[:g.index('].map')]
rows = re.findall(r"'([^']*)'", g)
gp = np.full((len(rows), 16), 255, np.uint8)
for y, r in enumerate(rows):
    for x, v in enumerate(r.split()):
        if v != '..': gp[y, x] = int(v, 16)
SETS.append(dict(key='goalie', title="The backup goalie on the bench (AdamCatalyst's art; pose B is made from it)", items={'A': item('pose A', gp)}))

# palettes: NHL 95 PC's teams and every roster set's PC jerseys (value -> rgb), Abdul's master palette first
pals = []
act = os.path.join(paths.TOOLS, 'NHL-exclusive-sprites-PC-colors', 'abdul', 'act', 'abdul_palette_complete.act')
if os.path.exists(act):
    a = open(act, 'rb').read()
    pals.append(dict(n="Abdul's master palette (every colour unique)", c=a[:768].hex()))
seen = set()
for j in load_jerseys():
    c = bytes(int(max(0, min(255, v))) for v in np.asarray(j['col']).flatten()).hex()
    if c in seen: continue
    seen.add(c); pals.append(dict(n=j['name'] + ('' if j['src'] == '95pc' else '  [' + j['src'].split(':')[-1] + ']'), c=c))
import review
data = dict(sets=SETS, pals=pals, genpal=genpal, review=review.data())
page = open(os.path.join(HERE, 'review', 'page.html')).read()
open(OUT, 'w').write(page.replace('/*DATA*/null', json.dumps(data, separators=(',', ':'))))
print(OUT, sum(len(s['items']) for s in SETS), 'pictures in', len(SETS), 'sets,', len(pals), 'palettes')
