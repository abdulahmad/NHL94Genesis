"""Music stall sweep (mods/loadmusic): plays a pad script in Genesis Plus GX and lists every run of 2 or more frames in
which p_music_vblank never ran (the song stood still), whether a sound slot was playing, and which routines took those
frames (the speed rig's cycle profiler, by label).
usage: musicstall.py DIR SCRIPT.json FRAMES [tag]   (DIR/rom.bin + DIR/rom.lst: tools/speedrig/build.sh makes both)
  SNAP=f1,f2 also saves DIR/snap-<tag>-<frame>.png; writes DIR/stalls-<tag>.json
Needs the speed rig's profiler (tools/speedrig/README.md: /tmp/speedrig/speedprof.so)."""
import ctypes as C, json, os, re, struct, sys, bisect
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'tools', 'speedrig'))
from drive import Core
d, script, frames = sys.argv[1], sys.argv[2], int(sys.argv[3]); tag = sys.argv[4] if len(sys.argv) > 4 else 'run'
rom = os.path.join(d, 'rom.bin'); lstf = os.path.join(d, 'rom.lst')
labs = []; sym = {}
for l in open(lstf, encoding='latin-1'):
    m = re.match(r'^([0-9A-F]{8}) (.{27})([A-Za-z_]\w*)', l)
    if m and not m.group(2).startswith('='):
        labs.append((int(m.group(1), 16), m.group(3))); sym.setdefault(m.group(3), int(m.group(1), 16))
    m = re.match(r'^[0-9A-F]{8} =([0-9A-F]{8}) +(\w+)\s', l)
    if m: sym.setdefault(m.group(2), int(m.group(1), 16))
labs.sort(); ka = [a for a, _ in labs]
def name(pc):
    k = bisect.bisect_right(ka, pc) - 1
    return labs[k][1] if k >= 0 else '?'
SO = os.environ.get('SPEEDPROF_SO', '/tmp/speedrig/speedprof.so')
core = Core(SO); core.load(rom); lib = C.CDLL(SO)
rb = open(rom, 'rb').read()
lib.prof_install(C.c_uint32(struct.unpack('>I', rb[0x78:0x7C])[0]))
mv = sym['p_music_vblank']; lib.prof_watch(1, (C.c_uint32 * 1)(mv))
slots = sym['fm_track_slots'] & 0xFFFF
buf = np.zeros((0x10000, 5), dtype=np.uint32)
tab = np.zeros(0x400000, dtype=np.uint32)
ev = {}
for f, b in json.load(open(script)): ev[f] = b
SNAP = set(int(x) for x in os.environ.get('SNAP', '').split(',') if x)
runs = []; cur = None; shots = os.environ.get('SHOTDIR')
for f in range(frames):
    if f in ev: core.set_buttons(0, ev[f])
    lib.prof_clear(); lib.prof_enable(1); lib.prof_frame(f); core.run()
    if f in SNAP: core.screenshot(os.path.join(d, 'snap-%s-%05d.png' % (tag, f)))
    n = lib.prof_watch_get(buf.ctypes.data_as(C.c_void_p), 0x10000)
    r = core.ram()
    active = any(((r[slots + 6 * i] << 8) | r[slots + 6 * i + 1]) < 0x8000 for i in range(8))
    if n == 0:
        lib.prof_get(tab.ctypes.data_as(C.c_void_p))
        if cur is None: cur = {'start': f, 'len': 0, 'active': active, 'prof': {}}
        cur['len'] += 1; cur['active'] |= active
        for i in np.nonzero(tab)[0]:
            k = name(int(i % 0x200000) * 2); cur['prof'][k] = cur['prof'].get(k, 0) + int(tab[i])
    elif cur is not None:
        cur['activeAfter'] = active; runs.append(cur)
        if shots and cur['len'] > 1: core.screenshot(os.path.join(shots, '%s-%05d.png' % (tag, f)))
        cur = None
out = []
for c in runs:
    if c['len'] < 2: continue
    top = sorted(c['prof'].items(), key=lambda x: -x[1])[:5]
    tot = sum(c['prof'].values()) or 1
    out.append({'start': c['start'], 'frames': c['len'], 'sound': c['active'] or c.get('activeAfter'),
                'top': [(k, round(v / tot * 100)) for k, v in top]})
json.dump(out, open(os.path.join(d, 'stalls-%s.json' % tag), 'w'), indent=0)
print(tag, 'stalls >= 2 frames:', len(out))
for o in out:
    print('  f%5d %3d frames %s  %s' % (o['start'], o['frames'], 'SOUND' if o['sound'] else 'quiet', ' '.join('%s:%d%%' % t for t in o['top'])))
