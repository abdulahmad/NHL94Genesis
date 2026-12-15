#!/usr/bin/env python3
"""fomap.py: the face-off close-up part mapper. A page in your browser for painting which PC jersey part (helmet, yoke,
sleeves, arm / waist / sock stripes, socks, pants, crest ...) each pixel of the cartridge's face-off close-up players is, so
every jersey can colour the close-up the way NHL 95 PC's art colours the in-game players.

    python3 mods/pcsprites/tools/fomap.py [--port 8095]      (needs the same env as the pipeline: PCS_ROSTERS, PCS_WORK)
    python3 mods/pcsprites/tools/fomap.py --html OUT.html    the page on its own (data inside; Save downloads the file)

Left: NHL 95 PC's anthem skater (frame 369) in the jersey you pick; click one of its pixels to pick that part. Middle: the
close-up frame (tabs 1-6), painted with the part colours; paint with the mouse, right-click picks the part under the
pointer, Fill paints the connected pixels of the same cartridge colour. Right: the frame in the jersey as it would look,
3x then 4:3, beside the anthem skater. Save writes mods/pcsprites/faceoff-parts.json: only our own labels (frame, x, y,
part, shade), no game pixels, so it is kept in git. The pixels themselves come from your own cartridge and NHL 95 PC disc
(Extracted/ and PCS_WORK), read when the page starts, never written anywhere.
"""
import os, sys, json, struct, http.server, socketserver, webbrowser
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import paths, common
from base import LAY
sys.path.insert(0, os.path.join(paths.NHL94G, 'tools'))

ROOT = paths.NHL94G
OUTJ = os.path.join(ROOT, 'mods', 'pcsprites', 'faceoff-parts.json')
PORT = int(sys.argv[sys.argv.index('--port') + 1]) if '--port' in sys.argv else 8095

def eadecode(src, pos):
    """EA's tile byte code (DecompressBytecode) -> bytes (the same as the ROM's decoder)"""
    import eapack                                       # (our own decoder of EA's byte code, eapack.py)
    return bytes(eapack.decode(src, pos)[0])

def closeup():
    d = open(os.path.join(paths.G94, 'FaceOff.anim'), 'rb').read()
    n = struct.unpack('>H', d[8:10])[0]
    T = eadecode(d, 10) if n & 0x8000 else d[10:10 + n * 32]
    fl = struct.unpack('>I', d[4:8])[0]; a = d[fl:]
    px = lambda t, x, y: (T[t*32 + y*4 + x//2] >> (4 if x % 2 == 0 else 0)) & 15
    frames = {}
    for f in range(1, 7):
        o0, o1 = struct.unpack('>HH', a[f*2:f*2+4]); img = {}
        for k in range((o1 - o0) // 8):
            x, y, tile, at = struct.unpack('>hhHH', a[o0+k*8:o0+k*8+8])
            w = ((at >> 2) & 3) + 1; h = (at & 3) + 1
            for cx in range(w):
                for cy in range(h):
                    for yy in range(8):
                        for xx in range(8):
                            c = px(tile + cx*h + cy, xx, yy)
                            if not c: continue
                            X = cx*8 + xx; Y = cy*8 + yy
                            if at & 0x800: X = w*8 - 1 - X
                            if at & 0x1000: Y = h*8 - 1 - Y
                            img[(x + X, y + Y)] = c
        frames[f] = [[x, y, c] for (x, y), c in sorted(img.items())]
    b = open(os.path.join(paths.G94, 'Pals', 'BOSh.pal'), 'rb').read()
    pal = [[((struct.unpack('>H', b[i*2:i*2+2])[0] >> s) & 7) * 36 for s in (1, 5, 9)] for i in range(16)]
    return frames, pal

# ---- a first guess, from the cartridge's colour slots and rough body areas (paint over it) ----
WH={12:0,10:0,11:1,13:2}; SE={5:0,4:1,3:2}; ST={9:0,8:1}
def inpoly(x,y,poly):
    c=False; n=len(poly)
    for i in range(n):
        x1,y1=poly[i]; x2,y2=poly[(i+1)%n]
        if (y1>y)!=(y2>y) and x < (x2-x1)*(y-y1)/(y2-y1)+x1: c=not c
    return c
F={'1':dict(helm=lambda x,y:x>=-19 and y<=-37, arm=[(-26,-45),(-19,-45),(-11,-32),(-11,-28),(-18,-27),(-23,-36)], armSplit=-37,
            pantsY=-27, sockY=-16, crest=(-31,-33,8,6), front=True),
   '4':dict(helm=lambda x,y:x>=-16 and y<=-30, arm=[(-24,-39),(-18,-39),(-14,-30),(-15,-25),(-19,-25),(-23,-33)], armSplit=-32,
            pantsY=-31, sockY=-13, crest=None, front=False)}
for a,b in (('2','1'),('3','1'),('5','4'),('6','4')): F[a]=F[b]
def guess(f, frame):
    p=F[f]; px={(x,y):c for x,y,c in frame}
    out={}
    # body top per column (for the yoke)
    top={}
    for (x,y),c in px.items():
        if (c in WH or c in SE or c in ST) and not p['helm'](x,y) and not inpoly(x,y,p['arm']): top[x]=min(top.get(x,99),y)
    for (x,y),c in px.items():
        jers = c in WH or c in SE
        if c in WH: sh=WH[c]
        elif c in SE: sh=SE[c]
        elif c in ST: sh=0 if c==9 else 2
        else: out[(x,y)]=None; continue
        if p['helm'](x,y): out[(x,y)]=('helmet',min(sh,1)); continue
        if inpoly(x,y,p['arm']):
            if c in ST: out[(x,y)]=('armStripe1',sh)
            else: out[(x,y)]=('armUpper' if y<p['armSplit'] else 'forearm',sh)
            continue
        if y>p['sockY']:
            out[(x,y)]=('socksStripe1',sh) if c in ST else ('socks',sh); continue
        if c in SE and y>=p['pantsY']: out[(x,y)]=('pants',min(sh,1)); continue
        if c in ST: out[(x,y)]=('waist1',sh); continue
        d=y-top.get(x,y)
        if d<=2: out[(x,y)]=('yolk1',sh)
        elif d==3: out[(x,y)]=('yolk2',sh)
        elif d==4: out[(x,y)]=('yolk3',sh)
        else: out[(x,y)]=('jersey',sh)
    # stripes 2/3: the pixel above / below a stripe-1 pixel in the same part family
    fam={'armStripe1':('armUpper','forearm'),'waist1':('jersey',),'socksStripe1':('socks',)}
    nxt={'armStripe1':('armStripe2','armStripe3'),'waist1':('waist2','waist3'),'socksStripe1':('socksStripe2','socksStripe2')}
    add={}
    for (x,y),l in out.items():
        if l and l[0] in fam:
            for dy,k in ((-1,0),(1,1)):
                q=out.get((x,y+dy))
                if q and q[0] in fam[l[0]]: add[(x,y+dy)]=(nxt[l[0]][k],q[1])
    out.update(add)
    return px,out

def data():
    frames, stock = closeup()
    J = common.load_jerseys()
    f, xo, yo = common.D['frames'][369]
    pc = [[int(x), int(y), int(f[y, x])] for y in range(f.shape[0]) for x in range(f.shape[1]) if f[y, x] != 255 and f[y, x] not in common.SH]
    parts = {p: vs for p, vs in LAY['universal'].items()}
    used = sorted({v for _, _, v in pc} | {v for vs in parts.values() for v in vs})
    jer = [{'name': j['name'], 'col': {str(v): [int(c) for c in j['col'][v]] for v in used}} for j in J]
    saved = json.load(open(OUTJ)) if os.path.exists(OUTJ) else None
    if not saved:                                       # (a first guess from the cartridge's own colour slots: pc2.py rules)
        saved = {'frames': {}}
        for fr in '123456':
            _, lab = guess(fr, frames[int(fr)])
            saved['frames'][fr] = [[x, y, l[0], l[1]] for (x, y), l in lab.items() if l]
    return {'frames': frames, 'stock': stock, 'pc': pc, 'parts': parts, 'jerseys': jer, 'labels': saved,
            'logos': sorted(x[:-4] for x in os.listdir(LOGOS) if x.endswith('.png') and len(x) > 4) if os.path.isdir(LOGOS) else []}

LOGOS = os.environ.get('FOMAP_LOGOS', os.path.join(ROOT, '..', 'NHL9XStudio', 'leagues', 'current', 'art', 'logos'))
PAGE = open(os.path.join(HERE, 'fomap.html'), encoding='utf-8').read()

class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, code, typ, body):
        self.send_response(code); self.send_header('Content-Type', typ); self.send_header('Cache-Control', 'no-store'); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        if self.path == '/': return self.send(200, 'text/html; charset=utf-8', PAGE.encode())
        if self.path == '/data': return self.send(200, 'application/json', json.dumps(DATA).encode())
        if self.path.startswith('/logo/'):
            n = os.path.basename(self.path[6:])
            p = os.path.join(LOGOS, n + '.png')
            if os.path.exists(p): return self.send(200, 'image/png', open(p, 'rb').read())
        self.send(404, 'text/plain', b'no')
    def do_POST(self):
        o = self.headers.get('Origin')
        if o and o not in (f'http://127.0.0.1:{PORT}', f'http://localhost:{PORT}'): return self.send(403, 'text/plain', b'origin')
        if self.path != '/save': return self.send(404, 'text/plain', b'no')
        b = json.loads(self.rfile.read(int(self.headers['Content-Length'])) or b'{}')
        b['about'] = 'The face-off close-up players (FaceOff.anim frames 1-6) by PC jersey part: [x, y, part, shade 0 light / 1 mid / 2 dark] per frame, crest per frame. Painted with mods/pcsprites/tools/fomap.py. Our own labels only.'
        with open(OUTJ, 'w') as f: json.dump(b, f, separators=(',', ':'))
        DATA['labels'] = b
        self.send(200, 'application/json', b'{"ok":true}')

if __name__ == '__main__':
    DATA = data()
    if '--html' in sys.argv:                            # (the page on its own, data inside: Save keeps it in the browser and downloads the file)
        import base64
        out = sys.argv[sys.argv.index('--html') + 1]
        DATA['logoData'] = {t: 'data:image/png;base64,' + base64.b64encode(open(os.path.join(LOGOS, t + '.png'), 'rb').read()).decode() for t in DATA['logos']}
        page = PAGE.replace('<script>', '<script>window.EMBED = ' + json.dumps(DATA, separators=(',', ':')) + ';</script><script>', 1)
        open(out, 'w', encoding='utf-8').write(page); print(out, len(page), 'bytes'); sys.exit(0)
    with socketserver.TCPServer(('127.0.0.1', PORT), H) as s:
        url = f'http://127.0.0.1:{PORT}/'
        print('Face-off part mapper:', url, '(Ctrl+C stops it)')
        if '--no-open' not in sys.argv:
            try: webbrowser.open(url)
            except Exception: pass
        s.serve_forever()
