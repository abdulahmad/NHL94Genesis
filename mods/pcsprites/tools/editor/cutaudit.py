"""cutaudit.py OUT.json: which pixels the pcsprites mod leaves out of the cartridge's player frames, and why.

Every frame gen7.py draws from a picture (NHL 95 PC, X94G, X93G, XGAP) is built again the way the ROM and the native port
get it (gen7.py's own frame_entries: its layout, the 93/94 piece layouts, the blood and rink layers, the crest piece), drawn
back from its pieces and compared with its source picture pixel for pixel. Reported per frame:
  shadow_px_lost      ice shadow pixels left out (the layout did not fit 20 chars / MAXP pieces with them: 'noshadow')
  body_px_lost        other pixels the frame does not draw: no piece covers them, or the templates have no colour for
                      them (tiles.item_of: the PC's ice chips, colour 89)
  crest_not_drawn_px  the picture has crest pixels but the frame gets no crest piece (they show as plain jersey)
  over_original       the frame has more pieces or more tiles than the original game's frame (NHL 94's, NHLPA 93's
                      for its own frames; the crest piece not counted), with orig_pieces / orig_tiles: Abdul's rule is
                      the original's split wherever it holds the whole picture (gen7.py ORIGLAY), so these are frames
                      whose picture is bigger than the original's pieces
Run it once per piece limit: MAXP=4 (the 1993-94 rosters) and MAXP=6 (league sets). Needs the pipeline's environment
(PCS_WORK with pc95.pkl, PCS_ROSTERS, Extracted/ from your cartridge); writes no ROM data. A renderer that draws the PPV
pictures whole loses nothing of this.
"""
import os, sys, json
T = os.environ.get('CUT_TOOLS') or os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, T)
# (CUT_TOOLS: another checkout's tools folder, to audit its gen7.py; CUT_MASKS: also pickle each frame's picture, drawn
# pixels and crest for contact sheets)
full = open(os.path.join(T, 'gen7.py')).read()
top = full.split('# ---- templates')[0].replace("pickle.dump(LAY,open(LC,'wb'))", "")    # (layouts only: no template, no output)
mid = 'SZ=lambda' + full.split('\nSZ=lambda', 1)[1].split('\ndef table(')[0]          # (Pool, crest_of, the layouts, frame_entries)
g = {'__file__': os.path.join(T, 'gen7.py'), '__name__': 'gen7_cutaudit'}
exec(compile(top, 'gen7.py', 'exec'), g)
g['CV'] = [v for v in range(0xC0, 0xF5) if (v & 15) < 5]
exec(compile(mid, 'gen7.py', 'exec'), g)
np = g['np']; SRC = g['SRC']; SH = g['SH']; CV = g['CV']; SZ = g['SZ']
import tiles                                               # (which colour numbers the templates leave clear: tiles.item_of)
lut = np.array([0 if tiles.LUTI[v] is None else 1 for v in range(256)], np.uint8)
for v in SH: lut[v] = 15                                   # (a stand-in template: drawn 1, shadow 15, clear 0)
TPL = {'lut': lut, 'remap': list(range(16))}
pool = g['Pool'](1)
res = []; MASKS = {}
for fr in range(1, g['NFX']):
    s = SRC[fr]
    if s[0] != 'pic': continue
    px, xo, yo = s[2]; h, w = px.shape
    ent = g['frame_entries'](TPL, pool, fr)
    can = np.zeros((h + 64, w + 64), bool); crest = False; tiles = 0; pieces = 0
    for (x, y, tile, attr) in ent:
        if tile & 0xC000 == 0xC000: crest = True; tiles += 1; continue
        wd, ht = SZ(attr & 0xff); tiles += wd * ht; pieces += 1
        for c in range(wd):
            for r in range(ht):
                tb = pool.t[tile + c * ht + r]
                for yy in range(8):
                    for xx in range(8):
                        b = tb[yy * 4 + xx // 2]; v = (b >> 4) if xx % 2 == 0 else (b & 15)
                        if not v: continue
                        sx = c * 8 + xx
                        if attr & 0x800: sx = wd * 8 - 1 - sx
                        sy = r * 8 + yy
                        if attr & 0x1000: sy = ht * 8 - 1 - sy
                        X, Y = x + sx + xo + 32, y + sy + yo + 32
                        if 0 <= X < can.shape[1] and 0 <= Y < can.shape[0]: can[Y, X] = True
    drawn = can[32:32 + h, 32:32 + w]
    op = px != 255; shm = np.isin(px, list(SH)); cm = np.isin(px, CV); lost = op & ~drawn
    r = {'frame': fr, 'src': '%s:%s' % (s[1][0], s[1][1]), 'pieces': pieces, 'tiles': tiles}
    if (lost & shm).any(): r['shadow_px_lost'] = int((lost & shm).sum())
    if (lost & ~shm).any():
        r['body_px_lost'] = int((lost & ~shm).sum())
        r['body_values'] = sorted({int(v) for v in px[lost & ~shm]})
    if cm.any() and not crest: r['crest_not_drawn_px'] = int(cm.sum())
    ol = g['orig_layout'](fr)
    if ol:
        op_, ot_ = len(ol), sum(q[2] * q[3] for q in ol)
        r['orig_pieces'], r['orig_tiles'] = op_, ot_
        if pieces > op_ or tiles - crest > ot_: r['over_original'] = True
    res.append(r)
    MASKS[fr] = (px, drawn, crest)
bad = [r for r in res if any(k in r for k in ('shadow_px_lost', 'body_px_lost', 'crest_not_drawn_px'))]
if os.environ.get('CUT_MASKS'):
    import pickle; pickle.dump(MASKS, open(os.environ['CUT_MASKS'], 'wb'))
json.dump({'maxp': g['MAXP'], 'frames': res}, open(sys.argv[1], 'w'), indent=0)
for r in bad: print(r)
print('MAXP', g['MAXP'], 'frames', len(res), 'with pixels left out', len(bad), 'over the original', sum('over_original' in r for r in res))
