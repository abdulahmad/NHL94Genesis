"""apply_edits.py EXPORT.json [--write] : put the sprite editor's pixel edits where each set's pictures live.

  X94G, X93G   EA-NHL-Tools NHL-exclusive-sprites-PC-colors/ppv_banks/<bank>.PPV  (ROM, native port, NHL 95 PC style
  XGAP, XBOX   the C port's mods/pc-sprite-gaps/<bank>.PPV                          banks: read at build time)
  FACEOFF      faceoff-map.json (fo7.py; frame coordinates = picture x, y + the export's frame_x0, frame_y0)
  BENCHUP      pcs-review.json, set benchup (benchup.py reads it; the piece key is the frame with '-' for ':')
  GOALIE       pcs-review.json, set goalie (benchGoalie.js reads it)
  BACKPORT     EA-NHL-Tools NHL-exclusive-sprites-PC-colors/pc_to_genesis_backport/idx/pc_<n>_g94idx.png
  PC95         pcs-review.json, set PC95 (common.py applies it to NHL 95 PC's pictures for everything made from them)
  G94          not written: the cartridge's frames have no edit layer yet; their edits are listed so they can be turned
               into a mod

Each change [x, y, old, new] is applied only where the pixel still holds old (a file changed since the page was built
is reported, not overwritten). Without --write nothing is written: it says what would change. Paths as in paths.py
(EA_NHL_TOOLS, NHL94_CPORT). After writing: commit in each repo and rebuild (npm run pcs:data; the native port picks the
banks up at build time).
"""
import os, sys, json, argparse, collections
import numpy as np
from PIL import Image
T = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, T)
import paths
sys.path.insert(0, os.path.join(paths.TOOLS, 'NHL-exclusive-sprites-PC-colors', 'tools'))
import apply_lock_review as alr                       # (the PPV reader / writer that keeps an unchanged bank byte for byte)

ap = argparse.ArgumentParser(); ap.add_argument('export'); ap.add_argument('--write', action='store_true')
A = ap.parse_args()
EX = json.load(open(A.export))
assert EX.get('tool') in ('sprite-editor', 'sprite-lock-review'), 'not a sprite editor export'
BY = collections.defaultdict(list)
for e in EX['edits']: BY[e['bank']].append(e)
BANKF = {'X94G': os.path.join(paths.PPV, 'X94G.PPV'), 'X93G': os.path.join(paths.PPV, 'X93G.PPV'),
         'XGAP': os.path.join(paths.GAPS, 'XGAP.PPV'), 'XBOX': os.path.join(paths.GAPS, 'XBOX.PPV')}
report = []

def apply(px, w, changes):
    ok = miss = 0
    for x, y, o, v in changes:
        if px[y * w + x] == o: px[y * w + x] = v; ok += 1
        else: miss += 1
    return ok, miss

for bank, f in BANKF.items():
    if bank not in BY: continue
    b = open(f, 'rb').read(); n, ents = alr.parse(b); pics = {}; size = {}
    for tag, off in ents:
        w, h, px = alr.decode(b, off); k = int(tag.decode('latin1').strip('\0 ')); pics[k] = bytearray(px); size[k] = w
    tot = [0, 0]
    for e in BY[bank]:
        ok, miss = apply(pics[int(e['frame'])], size[int(e['frame'])], e['changes']); tot[0] += ok; tot[1] += miss
    new = alr.build(b, {k: bytes(p) for k, p in pics.items()})
    report.append(f'{bank}: {len(BY[bank])} pictures, {tot[0]} pixels changed, {tot[1]} not matching -> {f}')
    if A.write: open(f, 'wb').write(new)

FACEK = (0x85, 0x86, 0x49, 0x87, 0x8C)                 # (the face's shades in the page: build_editor.py FACEK)
if 'FACEOFF' in BY:
    mf = os.path.join(T, 'faceoff-map.json'); M = json.load(open(mf)); tot = [0, 0]
    ff = os.path.join(T, 'faceoff-face.json'); FF = json.load(open(ff))
    for e in BY['FACEOFF']:
        fr = str(e['frame']); L = {(x, y): v for x, y, v in M['frames'][fr]}
        FK = {(x, y): k for x, y, k in FF['frames'][fr]}; FK0 = dict(FK)
        for x, y, o, v in e['changes']:
            q = (x + e['frame_x0'], y + e['frame_y0'])
            if q in FK:                                # a face pixel (faceoff-face.json): a face shade stays one
                if FACEK[FK[q]] != o: tot[1] += 1; continue
                if v in FACEK: FK[q] = FACEK.index(v); tot[0] += 1; continue
                del FK[q]                              # (another colour: the map's, and the native face leaves it)
                o = L.get(q, o)
            # (a pixel the map leaves out shows its cartridge colour's PC number in the page: old matches then too)
            if q not in L or L[q] == o: L[q] = v; tot[0] += 1
            else: tot[1] += 1
        M['frames'][fr] = [[x, y, v] for (x, y), v in sorted(L.items())]
        if FK != FK0: FF['frames'][fr] = [[x, y, k] for (x, y), k in sorted(FK.items())]; FF['_changed'] = 1
    report.append(f'FACEOFF: {len(BY["FACEOFF"])} frames, {tot[0]} pixels changed, {tot[1]} not matching -> {mf}')
    if A.write: json.dump(M, open(mf, 'w'), separators=(',', ':')); FF.pop('_changed', 0) and json.dump(FF, open(ff, 'w'), separators=(',', ':'))

rv = {'BENCHUP': 'benchup', 'GOALIE': 'goalie', 'PC95': 'PC95'}
if any(k in BY for k in rv):
    import review
    rf = review.FILE; R = json.load(open(rf)) if os.path.exists(rf) else {'format': 'pcs-review', 'version': 1, 'sets': {}}
    for bank, sk in rv.items():
        for e in BY.get(bank, []):
            key = str(e['frame']).replace('-', ':') if bank == 'BENCHUP' else str(e['frame'])
            it = R['sets'].setdefault(sk, {}).setdefault(key, {'status': '', 'note': '', 'edits': {}})
            for x, y, o, v in e['changes']: it['edits']['%d,%d' % (x, y)] = None if v == 255 and bank in ('GOALIE', 'PC95') else v
        if BY.get(bank): report.append(f'{bank}: {len(BY[bank])} pictures -> {rf} (set {sk})')
    if A.write: json.dump(R, open(rf, 'w'), indent=1)

if 'BACKPORT' in BY:
    d = os.path.join(paths.TOOLS, 'NHL-exclusive-sprites-PC-colors', 'pc_to_genesis_backport', 'idx'); tot = [0, 0]
    for e in BY['BACKPORT']:
        f = os.path.join(d, 'pc_%d_g94idx.png' % int(e['frame'])); im = Image.open(f); a = np.array(im)
        flat = bytearray(np.where(a == 0, 255, a).astype(np.uint8).tobytes()); ok, miss = apply(flat, a.shape[1], e['changes'])
        tot[0] += ok; tot[1] += miss
        out = np.frombuffer(bytes(flat), np.uint8).reshape(a.shape); out = np.where(out == 255, 0, out).astype(np.uint8)
        if A.write: n = Image.fromarray(out, 'P'); n.putpalette(im.getpalette()); n.save(f)
    report.append(f'BACKPORT: {len(BY["BACKPORT"])} pictures, {tot[0]} pixels changed, {tot[1]} not matching -> {d}')

for bank in ('G94',):
    if bank in BY:
        report.append(f'{bank}: {len(BY[bank])} pictures edited ({sum(len(e["changes"]) for e in BY[bank])} pixels): not written, no edit layer yet: '
                      + ', '.join(str(e['frame']) for e in BY[bank]))
print('\n'.join(report) or 'no edits')
print('written' if A.write else '(dry run: --write to write)')
