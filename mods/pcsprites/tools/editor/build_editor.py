"""build_editor.py OUT.html --base LOCK_REVIEW_DATA.json [--cut CUT4.json] [--cut6 CUT6.json]

The sprite editor (Abdul 2026-12-20): one page to look at and edit every player sprite the games draw, built on Geoff's
GEO-78 sprite lock review page (its editor, palettes, stock references and the NHLPA 93 reference fix). Sets:

  expanded   the cartridge's frames expanded to NHL 95 PC colours: X94G, X93G (EA-NHL-Tools ppv_banks) and XGAP (the C
             port's mods/pc-sprite-gaps), as the repos hold them now, beside the cartridge's own frame
  ours       other pictures we drew in NHL 95 PC colours: the face-off close-up (faceoff-map.json, beside the cartridge's
             close-up), the penalty box men (XBOX), the men standing up at the benches (benchup), the backup goalie
  pc         every NHL 95 PC picture from your disc (EA's own full-colour sprites), beside the cartridge frame drawn for
             it, or the backport where the cartridge has none
  backport   the NHL 95 PC pictures the cartridge never had, redrawn in its colours (EA-NHL-Tools
             pc_to_genesis_backport idx/), beside the PC picture they come from
  genesis    the cartridge's own frames 1-844, beside the NHL 95 PC picture drawn for that frame

PC-colour sprites are edited in NHL 95 PC colour numbers (shown through any team's PC palette), cartridge-colour sprites in
the cartridge's palette numbers (line x 16 + colour, shown through any team's Genesis palette). Each sprite can be shown
as edited, as its original (the bank / file as built) or as its counterpart, and every sprite can use the Anthem,
Celebrate and G ready stock references. --cut: cutaudit.py's results (MAXP 4 and 6) mark the frames the ROM draws with
pixels left out.

LOCK_REVIEW_DATA.json: the review page's data (agent-hub projects/exclusive-sprites-colour-expansion/review-tool/
lock_review_data.json): team palettes, colour-zone names, stock references, the NHLPA 93 cartridge frames.

Needs the pipeline's environment (PCS_WORK with pc95.pkl, PCS_ROSTERS, Extracted/ from your cartridge, EA-NHL-Tools and
the C port beside this repo). The page holds the games' pictures: keep it out of public repos (output/ only).
"""
import os, sys, json, base64, csv, pickle, argparse, collections, re
import numpy as np
from PIL import Image
T = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, T)
import paths, ppv, cartgfx

ap = argparse.ArgumentParser()
ap.add_argument('out'); ap.add_argument('--base', required=True)
ap.add_argument('--cut'); ap.add_argument('--cut6')
A = ap.parse_args()
BASE = json.load(open(A.base))
X = os.path.join(paths.TOOLS, 'NHL-exclusive-sprites-PC-colors')
BK = os.path.join(X, 'pc_to_genesis_backport')

def b64(a): return base64.b64encode(np.ascontiguousarray(a, np.uint8).tobytes()).decode()
def pic(px, ax, ay): h, w = px.shape; return dict(w=int(w), h=int(h), d=b64(px), ax=int(ax), ay=int(ay))
def cart_pic(cart):
    """{(x, y): line x 16 + colour} -> picture (255 clear), anchored at the frame's origin; line 3 is drawn as line 2"""
    if not cart: return None
    x0, y0, x1, y1 = cartgfx.box(list(cart))
    px = np.full((y1 - y0, x1 - x0), 255, np.uint8)
    for (x, y), v in cart.items(): px[y - y0, x - x0] = v - 16 if v >= 48 else v
    return pic(px, -x0, -y0)

# ---- labels: each frame's animations (EA-NHL-Tools docs/coverage spa_frame_lists.json)
SPA = json.load(open(os.path.join(X, 'docs', 'coverage', 'spa_frame_lists.json')))
LAB = {'pc': collections.defaultdict(list), 'g94': collections.defaultdict(list)}
for name, d in SPA.items():
    for f in d.get('PC_0based', []): LAB['pc'][f].append(name)
    for f in d.get('G94_1based', []): LAB['g94'][f].append(name)
def anim_of(names):
    n = sorted(set(names), key=len)
    return (n[0][3:] if n and n[0][:3] in ('SPA', 'SPF') else (n[0] if n else '')), ' '.join(n)

# ---- NHL 95 PC (your disc) and the cartridge
import common; D = common.D                                  # (with pcs-review.json's PC95 edits: common.py)
PCF = D['frames']                                           # PC number (from 0) -> (picture, xoff, yoff)
def pc_frame(fr):                                           # (gen.py: the PC picture the ROM draws for cartridge frame fr)
    if fr < 1 or fr > 657 or 353 <= fr < 377 or fr in (381, 382): return -1
    if fr < 539: return fr - 1
    if fr < 563: return 538 + (fr - 539) // 3 * 2 + ((fr - 539) % 3 == 1)
    return fr - 9
ROM_OF_PC = {}
for fr in range(1, 845):
    p = 926 if fr == 290 else pc_frame(fr)
    if p >= 0: ROM_OF_PC.setdefault(p, fr)
CART = {fr: cart_pic(cartgfx.cart_frame(fr, line=True)) for fr in range(1, 845)}
def kind_of(px):
    if (px == 164).any(): return 'goalie'
    if ((px >= 144) & (px < 192)).any(): return 'player'
    return 'other'

# ---- backports: idx PNG value = cartridge palette number (line x 16 + colour), 0 clear
BKP = {}
for r in csv.DictReader(open(os.path.join(BK, 'frame_table.csv'))):
    n = int(r['pc_frame']); f = os.path.join(BK, 'idx', 'pc_%d_g94idx.png' % n)
    if not os.path.exists(f): continue
    a = np.array(Image.open(f)).astype(np.uint8); a = np.where(a == 0, 255, a)
    BKP[n] = pic(a, int(r['origin_x_in_image']), int(r['origin_y_in_image']))

# ---- what the ROM leaves out (cutaudit.py)
CUT = collections.defaultdict(list)
for path, lab in ((A.cut, 'with the 1993-94 rosters'), (A.cut6, 'with league sets')):
    if not path: continue
    for r in json.load(open(path))['frames']:
        t = []
        if 'shadow_px_lost' in r: t.append('ice shadow left out (%d px)' % r['shadow_px_lost'])
        if 'body_px_lost' in r: t.append('%d px left out (colours %s)' % (r['body_px_lost'], ', '.join(map(str, r['body_values']))))
        if 'crest_not_drawn_px' in r: t.append('crest not drawn')
        if not t: continue
        k, n = r['src'].split(':')
        bank = {'pc': 'PC95', 'pcr': 'PC95', 'x94': 'X94G', 'x93': 'X93G', 'x93b': 'X93G', 'xg': 'XGAP'}[k]
        msg = 'ROM frame %d %s: %s' % (r['frame'], lab, '; '.join(t))
        CUT['%s:%s' % (bank, n)].append(msg); CUT['G94:%d' % r['frame']].append(msg)

items = []
def add(**kw):
    kw.setdefault('plat', 'pc'); kw.setdefault('src', '94G'); kw.setdefault('category', ''); kw.setdefault('spa', '')
    kw['id'] = '%s:%s' % (kw['bank'], kw['frame'])
    if CUT.get(kw['id']): kw['cut'] = CUT[kw['id']]
    items.append(kw)

# 1. expanded: the base page's items (their cartridge / NHLPA 93 pictures), pixels from the banks as they are now
BANKF = {'X94G': os.path.join(paths.PPV, 'X94G.PPV'), 'X93G': os.path.join(paths.PPV, 'X93G.PPV'),
         'XGAP': os.path.join(paths.GAPS, 'XGAP.PPV')}
NOW = {b: ppv.load(f, review=False) for b, f in BANKF.items()}
banks_meta = []
import hashlib
for b, f in BANKF.items():
    raw = open(f, 'rb').read()
    banks_meta.append(dict(bank=b, file=os.path.basename(f), path=os.path.relpath(f, os.path.dirname(paths.NHL94G)),
                           sha256=hashlib.sha256(raw).hexdigest(), pictures=len(NOW[b])))
for it in BASE['items']:
    px, xo, yo = NOW[it['bank']][it['frame']]
    assert px.shape == (it['h'], it['w']), it['id']
    e = dict(it); e.update(set='expanded', d=b64(px), ax=int(xo), ay=int(yo), genPlat='gen',
                           genLabel=('NHLPA 93' if it['src'] == '93G' else 'Cartridge') + ' frame %d' % it['frame'],
                           sink='the bank %s (EA-NHL-Tools ppv_banks / C port mods/pc-sprite-gaps)' % it['bank'])
    e.pop('order', None); add(**e)

# 2. ours: face-off close-up, box men, stand-up bench men, backup goalie
TB, FR = cartgfx.anim('FaceOff.anim')
MAP = json.load(open(os.path.join(T, 'faceoff-map.json')))['frames']
_SKIN = {6: 0x85, 7: 0x87}
# the face as the native port draws it (version D, faceoff-face.json: NHL 95 PC's own face shading, Abdul 2026-12-13; the
# cartridge keeps its two shades): k 0 light 85h, 1 mid 86h, 2 neck 49h (88h's colour; 88h is the stick here), 3 jaw 87h, 4 eye 8Ch
FACEK = (0x85, 0x86, 0x49, 0x87, 0x8C)
FACE = json.load(open(os.path.join(T, 'faceoff-face.json')))['frames']
for f in range(1, 7):
    cart = cartgfx.draw(FR[f], TB); lbl = {(x, y): v for x, y, v in MAP[str(f)]}
    blade = [(x, y) for (x, y), v in cart.items() if v == 14]; yb = max(y for x, y in blade)
    tape = (min(x for x, y in blade if y == yb) + 2, max(x for x, y in blade) - 2)
    x0, y0, x1, y1 = cartgfx.box(list(cart))
    px = np.full((y1 - y0, x1 - x0), 255, np.uint8)
    for (x, y), v in cart.items():                          # (fo7.py _pcof: what each pixel is drawn in)
        if (x, y) in lbl: c = lbl[(x, y)]
        elif v in _SKIN: c = _SKIN[v]
        elif v == 14: c = 0x00 if tape[0] <= x <= tape[1] else 0x88
        elif v in (1, 2): c = 0x00
        elif v == 15: c = 88
        else: c = 0x00
        px[y - y0, x - x0] = c
    for x, y, k in FACE[str(f)]: px[y - y0, x - x0] = FACEK[k]
    g = {(x, y): 32 + v for (x, y), v in cart.items()}
    add(set='ours', bank='FACEOFF', frame=f, kind='player', category='face-off', anim='face-off close-up %d (%s)' % (f, 'front' if f <= 3 else 'back'),
        w=int(px.shape[1]), h=int(px.shape[0]), d=b64(px), ax=-x0, ay=-y0, gen=cart_pic(g), genPlat='gen', genLabel='Cartridge close-up frame %d' % f,
        fx0=int(x0), fy0=int(y0), sink='faceoff-map.json + faceoff-face.json (the face, version D: native port; the cartridge keeps its 2 face shades)')
CROWD = cartgfx.anim('Crowd.anim')
for num, (px, xo, yo) in sorted(ppv.load(os.path.join(paths.GAPS, 'XBOX.PPV'), review=True).items()):
    g = None
    if num in CROWD[1]: g = cart_pic({k: 32 + v for k, v in cartgfx.draw(CROWD[1][num], CROWD[0]).items()})
    add(set='ours', bank='XBOX', frame=num, kind='player', category='penalty box', anim='box man %d' % num, w=int(px.shape[1]), h=int(px.shape[0]),
        d=b64(px), ax=int(xo), ay=int(yo), gen=g, genPlat='gen', genLabel='Cartridge crowd frame %d' % num, sink='XBOX.PPV (C port mods/pc-sprite-gaps)')
import benchup
tiles, frames = benchup.load(); pcp = benchup.pc_pieces(tiles, frames, review=True)   # (as the files hold them now: pcs-review.json's changes in)
for k, m in pcp.items():
    t, at = map(int, k.split(':')); ref = benchup.piece_img(tiles, t, at)
    g = np.where(ref > 0, 32 + ref, 255).astype(np.uint8)
    add(set='ours', bank='BENCHUP', frame=k.replace(':', '-'), kind='player', category='bench', anim='stand-up bench man piece ' + k,
        w=int(m.shape[1]), h=int(m.shape[0]), d=b64(m), ax=0, ay=0, gen=pic(g, 0, 0), genPlat='gen', genLabel='Cartridge piece',
        sink='pcs-review.json set benchup (benchup.py)')
src = open(os.path.join(T, '..', '..', 'benchstaff', 'benchGoalie.js')).read()
gs = src[src.index('const GOALIE = ['):]; gs = gs[:gs.index('].map')]
rows = re.findall(r"'([^']*)'", gs); gp = np.full((len(rows), 16), 255, np.uint8)
for y, r in enumerate(rows):
    for x, v in enumerate(r.split()):
        if v != '..': gp[y, x] = int(v, 16)
import review                                               # (benchGoalie.js applies pcs-review.json set goalie A the same way)
for x, y, v in review.edits('goalie', 'A'): gp[y, x] = 255 if v is None else v
add(set='ours', bank='GOALIE', frame='A', kind='goalie', category='bench', anim='backup goalie on the bench, pose A', w=16, h=len(rows),
    d=b64(gp), ax=8, ay=len(rows) - 1, sink='pcs-review.json set goalie (mods/benchstaff/benchGoalie.js)')

# 3. NHL 95 PC (EA's) pictures
for n in sorted(PCF):
    px, xo, yo = PCF[n]
    if px.size == 0: continue
    a, spa = anim_of(LAB['pc'].get(n, []))
    fr = ROM_OF_PC.get(n); g = CART.get(fr) if fr else None; gl = 'Cartridge frame %d (the ROM draws this picture there)' % fr if g else ''
    if g is None and n in BKP: g, gl = BKP[n], 'Backport (no cartridge frame)'
    add(set='pc', bank='PC95', frame=n, kind=kind_of(px), category='NHL 95 PC', anim=a, spa=spa, w=int(px.shape[1]), h=int(px.shape[0]),
        d=b64(px), ax=int(xo), ay=int(yo), gen=g, genPlat='gen', genLabel=gl, sink='none yet: NHL 95 PC picture edits are kept in the export')

# 4. backports
for n, b in sorted(BKP.items()):
    a, spa = anim_of(LAB['pc'].get(n, []))
    px = PCF.get(n)
    add(set='backport', bank='BACKPORT', frame=n, plat='gen', kind=kind_of(px[0]) if px is not None else 'other', category='backport',
        anim=a, spa=spa, w=b['w'], h=b['h'], d=b['d'], ax=b['ax'], ay=b['ay'],
        gen=pic(px[0], px[1], px[2]) if px is not None else None, genPlat='pc', genLabel='NHL 95 PC picture %d (the source)' % n,
        sink='pc_to_genesis_backport/idx/pc_%d_g94idx.png (Studio and other readers)' % n)

# 5. the cartridge's frames
G94CAT = {int(r['g94_frame']): r['category'] for r in csv.DictReader(open(os.path.join(X, 'docs', 'coverage', 'map_g94_frame_to_pc.csv')))}
for fr in range(1, 845):
    c = CART[fr]
    if c is None: continue
    a, spa = anim_of(LAB['g94'].get(fr, []))
    p = 926 if fr == 290 else pc_frame(fr)
    g = pic(*PCF[p]) if p >= 0 and p in PCF else None
    px = np.frombuffer(base64.b64decode(c['d']), np.uint8)
    add(set='genesis', bank='G94', frame=fr, plat='gen', kind={'goalie': 'goalie', 'player': 'player'}.get(G94CAT.get(fr, ''), 'other'), category='cartridge ' + G94CAT.get(fr, ''),
        anim=a, spa=spa, w=c['w'], h=c['h'], d=c['d'], ax=c['ax'], ay=c['ay'], gen=g, genPlat='pc',
        genLabel='NHL 95 PC picture %d (drawn for this frame)' % p if g else '',
        sink='none: the cartridge stays as it is (an edit here is kept in the export for a mod)')

SETS = [dict(k='expanded', n='Expanded (X94G / X93G / XGAP)'), dict(k='ours', n='Face-off close-up + bench / box men'),
        dict(k='pc', n="NHL 95 PC (EA's)"), dict(k='backport', n='Backports (PC poses in cartridge colours)'),
        dict(k='genesis', n='Cartridge frames')]
DATA = {k: v for k, v in BASE.items() if k not in ('items', 'banks', 'counts')}
# the skin's names (Abdul 2026-12-20: a Skin section; 140 is the eyes: 1-2 px a frame on the face in NHL 95 PC's pictures, 385
# frames, never a shadow; 73 is the neck's shade, 88h's colour, 932 px)
DATA['zones'] = dict(DATA['zones'], **{'133': 'Skin Light', '134': 'Skin Medium', '135': 'Skin Dark', '73': 'Skin Neck Shade', '140': 'Eyes'})
DATA.update(items=items, banks=banks_meta, sets=SETS, counts={s['k']: sum(1 for i in items if i['set'] == s['k']) for s in SETS},
            tool='sprite-editor', defaultApproved=BASE.get('defaultApproved', []))
page = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'template.html')).read()
open(A.out, 'w').write(page.replace('__DATA__', json.dumps(DATA, separators=(',', ':')).replace('</', '<\\/')))
print(A.out, len(items), 'sprites', DATA['counts'], 'cut-marked', sum(1 for i in items if i.get('cut')))
