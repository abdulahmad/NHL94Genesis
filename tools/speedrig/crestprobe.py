"""pcsprites crests in the scripted perfprobe games (play frames only): crest builds a frame (count, raster lines,
which map), crest pieces drawn (which map; a build without speed: addframe2 .noref), and with CHECK=1 SORTC=hex
(SortCords) each built tile against the maps and the jersey cell tables.
usage: crest.py ROM SEED FRAMES OUT.json"""
import ctypes as C, json, os, random, re, struct, sys
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'speedrig'))
from drive import Core
rom, seed, frames, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
lst = [l.rstrip('\r\n') for l in open(rom[:-4] + '.lst', encoding='latin-1')]
rows = []
for l in lst:
    if re.match(r'^[0-9A-F]{8} ', l): rows.append((int(l[:8], 16), l[9:36].strip(), l[36:].strip()))
def glob(name):
    for a, c, s in rows:
        if re.match(re.escape(name) + r'\b', s) and not c.startswith('='): return a
def local(after, name):
    a0 = glob(after); seen = False
    for i, (a, c, s) in enumerate(rows):
        if a == a0 and s.startswith(after): seen = True
        if seen and s.startswith(name) and (len(s) == len(name) or not s[len(name)].isalnum()): return a, i
crest, ci = local('PcsTileFix', '.crest')
cend = next(a for a, c, s in rows[ci:] if s.split()[:1] == ['rts'])
noref, _ = local('addframe2', '.noref')
sortc = None
for l in lst:
    m = re.match(r'^([0-9A-F]{8}) .{27}SortCords\s+rs\.', l)
    if m: sortc = int(m.group(1), 16)
print(hex(crest), hex(cend), hex(noref), sortc and hex(sortc))
SO = os.environ.get('SPEEDWATCH_SO', '/tmp/speedrig/speedwatch.so')   # (make OUT=... : the profiler .so has the watch log)
core = Core(SO); core.load(rom); lib = C.CDLL(SO)
rb = open(rom, 'rb').read()
lib.prof_install(C.c_uint32(struct.unpack('>I', rb[0x78:0x7C])[0]))
w = (C.c_uint32 * 3)(crest, cend, noref); lib.prof_watch(3, w)
buf = np.zeros((0x100000, 5), dtype=np.uint32)
B = 0xFFDEF2 + 0x640
lastn, seen, played = None, None, False
presses = [900 + seed + 600 * k for k in range(10)]; T0 = presses[-1] + 600
rng = random.Random(seed)
builds, shown, perframe = {}, {}, []
CHECK = os.environ.get('CHECK'); checks = [0, 0]
CM = open(os.path.join(ROOT, 'output', 'pcs', 'pcscrest.bin'), 'rb').read()
SC = int(os.environ.get('SORTC', '0'), 16)
f = -1
while f + 1 < T0 + frames:
    f += 1
    if f in presses and seen is None: core.set_buttons(0, ['START'])
    if f - 10 in presses: core.set_buttons(0, [])
    if f >= T0 and seed and (f - T0) % 20 == 0:
        k = rng.random(); core.set_buttons(0, [rng.choice(['UP', 'DOWN', 'LEFT', 'RIGHT', 'UP', 'DOWN'])] + (['C'] if k < .08 else ['B'] if k < .2 else []))
    on = f >= T0 and played
    lib.prof_enable(1 if on else 0); lib.prof_frame(f)
    core.run()
    n = lib.prof_watch_get(buf.ctypes.data_as(C.c_void_p), 0x100000)
    nn = core.ram_w(B + 6); played = lastn is not None and nn != lastn
    if played and seen is None: T0 = f + 600
    if played: seen = f
    lastn = nn
    if not on: continue
    E = buf[:n]; cyc = 0; nb = 0; st = None; ncs = 0
    for wi, fr, a2, a3, c in E:
        if wi == 0:
            st = c; t = struct.unpack('>H', rb[a2 + 4:a2 + 6])[0] & 0x3FFF
            builds[t] = builds.get(t, 0) + 1; nb += 1
        elif wi == 1 and st is not None:
            cyc += (int(c) - int(st)) if c >= st else 0; st = None
        elif wi == 2 and a2 < len(rb) - 6:
            t = struct.unpack('>H', rb[a2 + 4:a2 + 6])[0]
            if t >= 0xC000: t &= 0x3FFF; shown[t] = shown.get(t, 0) + 1; ncs += 1
    perframe.append((nb, cyc, ncs))
    if CHECK:
        R = core.ram(); P0 = 0xFFDEF2 + 0xA60 - 0xFF0000
        luts = {0: struct.unpack('>I', bytes(R[0xFFDEF2 + 0x6E4 - 0xFF0000:][:4]))[0], 1: struct.unpack('>I', bytes(R[0xFFDEF2 + 0x6E8 - 0xFF0000:][:4]))[0]}
        slots = {}
        for wi, fr, a2, a3, c in E:
            if wi == 0: slots[(int(a3) & 0xFFFF)] = int(a2)
        for a3, a2 in slots.items():
            k = (a3 - SC) // 128; t = struct.unpack('>H', rb[a2 + 4:a2 + 6])[0] & 0x3FFF
            lut = rb[luts[1 if k >= 6 else 0]:][:32]; mp = CM[64 * t:64 * t + 64]
            want = bytes(((lut[mp[2 * i]] << 4) | lut[mp[2 * i + 1]]) & 0xFF for i in range(32))
            got = bytes(R[P0 + 32 * k:P0 + 32 * k + 32])
            checks[0] += 1
            if want != got: checks[1] += 1
json.dump(dict(builds=builds, shown=shown, perframe=perframe, crest=crest), open(out, 'w'))
P = np.array(perframe) if perframe else np.zeros((1, 3))
print('checked', checks)
print('play frames', len(perframe), 'builds/frame %.2f' % P[:, 0].mean(), 'max', P[:, 0].max(),
      'lines/frame %.2f' % (P[:, 1].mean() / 3420), 'max %.1f' % (P[:, 1].max() / 3420), 'crest pieces shown/frame %.2f' % P[:, 2].mean())
