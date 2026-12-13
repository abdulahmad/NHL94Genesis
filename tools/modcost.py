#!/usr/bin/env python3
"""What each mod costs: speed (missed frames, raster lines a frame) and ROM space, each mod alone against the stock
game. Writes the numbers into each mod's mod.json as "cost", which npm run mods and NHL9X Studio show.

usage: python3 tools/modcost.py [--mods a,b] [--frames N] [--seeds 1,7] [--jobs N] [--dry]

For each mod: a build of perfprobe + the mod (with the mods it needs), and the baseline build of perfprobe alone.
- ROM space, from the listing's ModsLowEnd / ModsCodeEnd / ModsRomEnd labels (tools/mods.lib.js), less the
  baseline's: "low" = bytes the mod adds to the first MB (the stock code's own megabyte, ~5 KB free), "code" =
  its code and data after the first MB (all of it must stay under 2 MB), "high" = data past the code (may go up
  to 4 MB).
- Speed: tools/perfprobe.py plays the same scripted games (seeds) in Genesis Plus GX: missed frames (game loops
  that took 2 or more frames) in percent; and "lines": the 68000's work a game tick in raster lines (one frame =
  262), from the cycle profiler (tools/speedrig) over the first half of the same game, frames of play only (a game
  loop ended the frame before: no menus, intermissions or replays), wait loops left out, of the
  mod's build minus the baseline's (negative = faster); and "ownLines": the part of that work spent in the mod's own
  code (its include files, after the first MB's code), which is free of how each game went, but leaves out what its
  hooks change inside stock routines (and for speed, which replaces stock routines with its own, it is not a cost). Needs /tmp/speedrig/speedprof.so (make -C tools/speedrig).
Needs what the mods' builds need (NHLPA93_ROM, NHL95_ROM, SEGACD_DIR, COLORED_FACES_DIR, LEAGUE_DIR or LEAGUE_SET;
a mod whose build fails is reported and keeps its old numbers), wine for the assembler, and the C port's
Genesis Plus GX (ORACLE_DIR, as for perfprobe.py)."""
import argparse, json, os, re, shutil, statistics as st, subprocess, sys, time
os.environ.setdefault('ROM_SIZES', '4')   # (one 4 MB ROM a build: the other sizes' builds would replace its listing)
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))


def mod_json(name):
    """a mod's mod.json: mods/<name>/, or in a family (mods/<family>/group.json) mods/<family>/<folder>/ (tools/mods.lib.js list())"""
    top = os.path.join(ROOT, 'mods')
    for d in sorted(os.listdir(top)):
        p = os.path.join(top, d)
        if os.path.isfile(os.path.join(p, 'mod.json')):
            if d == name:
                return os.path.join(p, 'mod.json')
        elif os.path.isfile(os.path.join(p, 'group.json')):
            prefix = json.load(open(os.path.join(p, 'group.json'), encoding='utf-8')).get('prefix', '')
            for e in sorted(os.listdir(p)):
                q = os.path.join(p, e, 'mod.json')
                if os.path.isfile(q) and (json.load(open(q, encoding='utf-8')).get('name') or prefix + e) == name:
                    return q
    raise SystemExit(f'modcost: no mod {name} in mods/')
OUT = '/tmp/modcost'
ap = argparse.ArgumentParser()
ap.add_argument('--mods'); ap.add_argument('--frames', type=int, default=18000)
ap.add_argument('--seeds', default='1,7'); ap.add_argument('--jobs', type=int, default=os.cpu_count() or 2)
ap.add_argument('--dry', action='store_true', help='measure and print, do not write mod.json')
ap.add_argument('--work', nargs=2, help=argparse.SUPPRESS)   # (one profiler run, in its own process: ROM SEED)
a = ap.parse_args()
seeds = [int(s) for s in a.seeds.split(',')]

mods = json.loads(subprocess.check_output(['node', '-e', 'console.log(JSON.stringify(require("./tools/mods.lib.js").list().map(m=>({name:m.name,hidden:!!m.hidden}))))'], cwd=ROOT))
names = a.mods.split(',') if a.mods else [m['name'] for m in mods if not m['hidden'] and m['name'] not in ('perfprobe',)]


def labels(lst):
    got = {}
    for l in open(lst, encoding='latin-1'):
        m = re.match(r'^([0-9A-F]{8}) .{27}(ModsLowEnd|ModsCodeEnd|ModsRomEnd)\s*$', l.rstrip('\r\n'))
        if m: got[m.group(2)] = int(m.group(1), 16)
    return got


SPACE_ONLY = {'perf'}   # (perf's overlay conflicts with perfprobe: its ROM space is measured, its speed not)


def build(name, probe=True):
    """build perfprobe (+ name): (dir with rom.bin, labels) or (None, error)"""
    mods = ','.join(([] if not probe else ['perfprobe']) + ([name] if name else [])) or 'perfprobe'
    r = subprocess.run(['node', 'tools/build.js', '--mods', mods, '--no-color'], cwd=ROOT, capture_output=True, text=True, encoding='latin-1')
    if r.returncode:
        return None, (r.stdout + r.stderr).strip().splitlines()[-3:]
    rom = re.findall(r'(output/nhl94-[^ ]*\.bin) not verified', r.stdout)
    d = os.path.join(OUT, name or '_base'); os.makedirs(d, exist_ok=True)
    shutil.copy(os.path.join(ROOT, rom[-1]), os.path.join(d, 'rom.bin'))
    shutil.copy(os.path.join(ROOT, 'output', 'obj', 'nhl94 .lst'), os.path.join(d, 'rom.lst'))
    return d, labels(os.path.join(ROOT, 'output', 'obj', 'nhl94 .lst'))


def probe(d, seed):
    """missed %, raster lines of work a game tick (None when the game was not reached)"""
    out = os.path.join(d, f'pp{seed}')
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'perfprobe.py'), os.path.join(d, 'rom.bin'), out, str(a.frames), str(seed)],
                   cwd=ROOT, capture_output=True)
    try: L = json.load(open(os.path.join(out, 'loops.json')))['loops']
    except Exception: return None
    if len(L) < a.frames // 4: return None
    miss = 100 * sum(1 for x in L if x['gap'] >= 2) / len(L)
    r = subprocess.run([sys.executable, __file__, '--work', os.path.join(d, 'rom.bin'), str(seed), '--frames', str(a.frames)], capture_output=True, text=True)
    try: return miss, float(r.stdout.split()[-2]), float(r.stdout.split()[-1])
    except Exception: return miss, None, None


def work(rom, seed, frames):
    """raster lines of 68000 work a game tick (updateplayers call), the same scripted game as perfprobe.py, from the
    cycle profiler (tools/speedrig, speedprof.so): every cycle but those in tight wait loops (a short backward
    branch, 2 to 8 bytes back, and what it loops over: setvideo's wait for the last frame to be taken, fades)"""
    import ctypes as C, random, struct
    import numpy as np
    sys.path.insert(0, os.path.join(ROOT, 'tools', 'speedrig'))
    from drive import Core
    from lst import Listing
    SO = os.environ.get('SPEEDPROF_SO', '/tmp/speedrig/speedprof.so'); N = 0x200000
    core = Core(SO); core.load(rom); lib = C.CDLL(SO)
    rb = open(rom, 'rb').read()
    lib.prof_install(C.c_uint32(struct.unpack('>I', rb[0x78:0x7C])[0]))
    B = 0xFFDEF2 + 0x640
    lastn, seen, played = None, None, False
    presses = [900 + seed + 600 * k for k in range(10)]; T0 = presses[-1] + 600   # (as perfprobe.py: T0 = 600 frames after the first game loop)
    rng = random.Random(seed)
    f = -1
    while f + 1 < T0 + frames:
        f += 1
        if f in presses and seen is None: core.set_buttons(0, ['START'])
        if f - 10 in presses: core.set_buttons(0, [])
        if f >= T0 and seed and (f - T0) % 20 == 0:
            k = rng.random(); core.set_buttons(0, [rng.choice(['UP', 'DOWN', 'LEFT', 'RIGHT', 'UP', 'DOWN'])] + (['C'] if k < .08 else ['B'] if k < .2 else []))
        # count only frames of play: those after a frame in which a game loop ended (perfprobe's counter moved), so
        # menus, intermissions and replays (each game goes its own way) stay out
        lib.prof_enable(1 if f >= T0 and played else 0)
        core.run()
        n = core.ram_w(B + 6)
        played = lastn is not None and n != lastn
        if played and seen is None: T0 = f + 600
        if played: seen = f
        lastn = n
    tab = np.zeros(2 * N, dtype=np.uint32); lib.prof_get(tab.ctypes.data_as(C.c_void_p))
    cnt = np.zeros(N, dtype=np.uint32); lib.prof_counts(cnt.ctypes.data_as(C.c_void_p))
    idle = 0
    for i in np.nonzero(tab[:N])[0]:
        pc = int(i) * 2
        if pc + 1 < len(rb) and rb[pc] >> 4 == 6 and (rb[pc] & 15) >= 2 and 0xF8 <= rb[pc + 1] <= 0xFC:
            for q in range(pc + 2 + (rb[pc + 1] - 256), pc + 2, 2): idle += int(tab[q >> 1])
    L = Listing(rom[:-4] + '.lst')
    ticks = int(cnt[L.addr('updateplayers') >> 1])
    # the mods' own code: what their "include" files laid after the first MB's code (ModsLowEnd..ModsCodeEnd), less
    # perfprobe's Perf* routines; both halves of the table (play and vertical blank). Free of how each game went
    # (it is only the mod's code), but leaves out what its hooks change in stock routines.
    lo, hi = L.addr('ModsLowEnd'), L.addr('ModsCodeEnd')
    own = 0
    for i in np.nonzero(tab)[0]:
        pc = (int(i) % N) * 2
        if lo <= pc < hi and not L.name(pc).startswith('Perf'): own += int(tab[i])
    return (float(tab.astype(np.float64).sum()) - idle) / max(1, ticks) / 3420.0, own / max(1, ticks) / 3420.0


def space(lb):
    low = lb['ModsLowEnd']
    code_start = max(low, 0x100000)
    return dict(low=low, code=lb['ModsCodeEnd'] - code_start, high=lb['ModsRomEnd'] - lb['ModsCodeEnd'], end=lb['ModsRomEnd'])


if a.work:
    print('%.2f %.2f' % work(a.work[0], int(a.work[1]), a.frames // 2)); sys.exit(0)
t0 = time.time()
built = {}
for n in [''] + names:
    d, lb = build(n, n not in SPACE_ONLY)
    if n in SPACE_ONLY and d is not None:   # (its space less perfprobe's own: the baseline's numbers are perfprobe's)
        built[n] = (d, space(lb), 'space'); continue
    if d is None: print(f'{n}: build failed: {" / ".join(lb)}'); continue
    built[n] = (d, space(lb), None)
print(f'{len(built)} builds in {time.time() - t0:.0f}s; probing {len(built) * len(seeds)} games of {a.frames} frames on {a.jobs} jobs')
jobs = [(n, s) for n in built for s in seeds if not built[n][2]]
with ThreadPoolExecutor(a.jobs) as ex:
    res = dict(zip(jobs, ex.map(lambda j: probe(built[j[0]][0], j[1]), jobs)))

base = built[''][1]
perfprobe_code = base['code']   # (the baseline is stock + perfprobe: perfprobe's own code is all of its code)
b = [res[('', s)] for s in seeds]
if any(x is None for x in b): sys.exit('the baseline build did not reach a game: nothing measured')
commit = subprocess.check_output(['git', 'rev-parse', '--short', 'HEAD'], cwd=ROOT, text=True).strip()
print(f'{"mod":28s} {"missed %":>16s} {"lines":>6s} {"own":>5s} {"low KB":>7s} {"code KB":>8s} {"high KB":>8s}')
print(f'{"(stock + perfprobe)":28s} {" / ".join(f"{x[0]:.1f}" for x in b):>16s} {st.mean(x[1] for x in b):6.1f} {st.mean(x[2] for x in b):5.1f}')
for n in names:
    if n not in built: continue
    sp = built[n][1]
    r = [res.get((n, s)) for s in seeds]
    if built[n][2]: sp = dict(sp, code=sp['code'] + perfprobe_code)
    cost = dict(lowBytes=sp['low'] - base['low'], codeBytes=sp['code'] - base['code'], highBytes=sp['high'] - base['high'],
                frames=a.frames, seeds=seeds, measured=time.strftime('%Y-%m-%d'), commit=commit)
    if all(x is not None for x in r):
        cost['missedPct'] = [round(x[0], 1) for x in r]
        cost['missedStockPct'] = [round(x[0], 1) for x in b]
        if all(x[1] is not None for x in r + b):
            cost['lines'] = round(st.mean(x[1] for x in r) - st.mean(x[1] for x in b), 1)
            cost['ownLines'] = round(st.mean(x[2] for x in r) - st.mean(x[2] for x in b), 1)
    else:
        cost['note'] = 'its overlay cannot be measured with perfprobe: speed not measured' if built[n][2] else 'the scripted game was not reached: speed not measured'
    print(f'{n:28s} {" / ".join(f"{x[0]:.1f}" for x in r if x) or "-":>16s} {cost.get("lines", float("nan")):6.1f} {cost.get("ownLines", float("nan")):5.1f} {cost["lowBytes"] / 1024:7.1f} {cost["codeBytes"] / 1024:8.1f} {cost["highBytes"] / 1024:8.1f}')
    if not a.dry:
        p = mod_json(n)
        j = json.load(open(p, encoding='utf-8'))
        j['cost'] = cost
        txt = re.sub(r'\[\s*([0-9.\-]+(?:,\s*[0-9.\-]+)*)\s*\]', lambda m: '[' + ', '.join(x.strip() for x in m.group(1).split(',')) + ']',
                     json.dumps(j, indent=2, ensure_ascii=False)) + '\n'   # (number lists on one line)
        open(p, 'w', encoding='utf-8').write(txt)
