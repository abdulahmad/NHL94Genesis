# Writes src/bootinfo/bootfont94.asm: the boot screen's 8x8 font (ASCII $20-$7E, one tile a character, pixels in
# colour 1), from the X11 "misc-fixed" 5x8 font (koi5x8.pcf: "Public domain font. Share and enjoy.").
# Usage: python3 font.py [koi5x8.pcf(.gz)]   (Debian/Ubuntu: xfonts-cyrillic, /usr/share/fonts/X11/cyrillic/koi5x8.pcf.gz)
import sys, os, gzip, io
from PIL import PcfFontFile
src = sys.argv[1] if len(sys.argv) > 1 else '/usr/share/fonts/X11/cyrillic/koi5x8.pcf.gz'
data = gzip.open(src).read() if src.endswith('.gz') else open(src, 'rb').read()
f = PcfFontFile.PcfFontFile(io.BytesIO(data))
# the font's '.' and ',' come out as small diamonds in this cell: plain 2x2 dots instead
FIX = {'.': [0, 0, 0, 0, 0, 0x30, 0x30, 0], ',': [0, 0, 0, 0, 0, 0x30, 0x30, 0x20]}
out = [';\tbootfont94.asm: written by mods/bootinfo/tools/font.py. The X11 misc-fixed 5x8 font (public domain), ASCII $20-$7E,',
       ';\t8x8 tiles, pixels in colour 1', 'BiFont']
for ch in range(0x20, 0x7F):
    g = f.glyph[ch]
    rows = [0] * 8
    if g:
        (dx, dy), (x0, y0, x1, y1), (bx0, by0, bx1, by1), im = g
        # baseline at row 6 of the cell (5x8 font: ascent 7, descent 1)
        for y in range(im.size[1]):
            for x in range(im.size[0]):
                if im.getpixel((x, y)):
                    cy = 8 - by1 + y            # one blank row on top, caps on rows 1-6, descenders on 7
                    cx = 1 + bx0 + x
                    if 0 <= cy < 8 and 0 <= cx < 8: rows[cy] |= 1 << (7 - cx)
    if chr(ch) in FIX: rows = FIX[chr(ch)]
    words = []
    for r in rows:
        v = 0
        for x in range(8): v = (v << 4) | (1 if r >> (7 - x) & 1 else 0)
        words.append('$%08X' % v)
    out.append('\tdc.l\t' + ','.join(words) + '\t;' + (chr(ch) if ch not in (0x27, 0x3B) else '%02X' % ch))
out.append('')
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'bootinfo', 'bootfont94.asm'), 'w', newline='\r\n').write('\n'.join(out))
