# the controller setup's skater (the jersey selector): NHL 95 PC's anthem frame 369 drawn through each template, the
# same way as every in-game frame (the template's PC colour -> slot table), so it shows each jersey as its in-game
# sprites do. Exec'd after gen7.py (needs TPL, JREC, KEYS, PF, tilebytes, OUT, np, struct).
#   pcsanthem.bin : per template (TPL order) 24 x 40: 3 x 4 tiles then 3 x 1, column order (480 bytes)
#   pcsalut.bin   : per jersey (KEYS order) two words: the anthem of its SSF2 half's template, of its base half's
_ANF = 369
_out = b''
for T in TPL:
    idx = T['lut'][PF[_ANF]]; h, w = idx.shape
    g = np.zeros((40, 24), np.uint8); g[4:4+h, 2:2+w] = idx
    _out += b''.join(tilebytes(g[r*8:r*8+8, c*8:c*8+8]) for c in range(3) for r in range(4))
    _out += b''.join(tilebytes(g[32:40, c*8:c*8+8]) for c in range(3))
assert len(_out) == 480*len(TPL)
open(f'{OUT}/pcsanthem.bin', 'wb').write(_out)
with open(f'{OUT}/pcsalut.bin', 'wb') as f:
    for k in KEYS:
        r = JREC[k]; f.write(struct.pack('>HH', r['full'] if r['full'] >= 0 else r['base'], r['base']))
print('anthem', len(_out), 'bytes,', len(KEYS), 'jerseys')
