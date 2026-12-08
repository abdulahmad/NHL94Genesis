#!/usr/bin/env python3
"""Cycle profile of a ROM during scripted play (drive.py), per routine (self time) in raster lines a
frame, and optionally the hottest instructions of chosen routines.
usage: prof.py ROM LISTING [--frames N] [--seed S] [--hot NAME,NAME] [--top N]
Build speedprof.so first: make -C tools/speedrig (README.md)."""
import argparse, ctypes as C, os, struct, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drive import Core, PLAY, play  # noqa: E402
from lst import Listing  # noqa: E402

SO = os.environ.get('SPEEDPROF_SO', '/tmp/speedrig/speedprof.so')
N = 0x200000
LINE = 3420.0                         # master cycles in one raster line


def profile(rom, frames, seed):
    core = Core(SO); core.load(rom); lib = C.CDLL(SO)
    vb = struct.unpack('>I', open(rom, 'rb').read(0x7C)[0x78:0x7C])[0]
    lib.prof_install(C.c_uint32(vb))
    play(core, frames, seed, lambda f: lib.prof_enable(1) if f == PLAY - 1 else None)
    tab = np.zeros(2 * N, dtype=np.uint32)
    lib.prof_get(tab.ctypes.data_as(C.c_void_p))
    cnt = np.zeros(N, dtype=np.uint32)
    lib.prof_counts(cnt.ctypes.data_as(C.c_void_p))
    return tab, cnt


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('rom'); ap.add_argument('lst')
    ap.add_argument('--frames', type=int, default=6000); ap.add_argument('--seed', type=int, default=1)
    ap.add_argument('--hot', default=''); ap.add_argument('--top', type=int, default=30)
    ap.add_argument('--group', default='', help='routines (prefix match) whose self time is summed per game tick (updateplayers call)')
    a = ap.parse_args()
    tab, cnt = profile(a.rom, a.frames, a.seed)
    tab = tab.astype(np.float64)
    L = Listing(a.lst)
    tot = {}
    for i in np.nonzero(tab)[0]:
        k = ('[vblank] ' if i >= N else '') + L.name((i % N) * 2)
        tot[k] = tot.get(k, 0) + tab[i]
    T = sum(tot.values())
    print(f'{a.frames} frames, {T / a.frames / LINE:.1f} lines a frame busy (262 = all)')
    for k, v in sorted(tot.items(), key=lambda x: -x[1])[:a.top]:
        print(f'{100 * v / T:5.1f}%  {v / a.frames / LINE:6.2f} lines  {k}')
    if a.group:
        ticks = int(cnt[L.addr('updateplayers') >> 1])
        g = [p for p in a.group.split(',')]
        sel = {k: v for k, v in tot.items() if any(k.replace('[vblank] ', '').startswith(p) for p in g)}
        print(f'group {a.group}: {sum(sel.values()) / 7 / ticks:.0f} cycles a game tick ({ticks} ticks): ' +
              ', '.join(f'{k} {v / 7 / ticks:.0f}' for k, v in sorted(sel.items(), key=lambda x: -x[1])))
    for name in filter(None, a.hot.split(',')):
        ent = L.addr(name)
        calls = int(cnt[ent >> 1])
        cyc = sum(tab[i] + tab[N + i] for i in range(N) if (tab[i] or tab[N + i]) and L.name(i * 2) == name)
        print(f'\n-- {name}: {calls} calls, {cyc / 7 / max(1, calls):.0f} cycles a call (self); hottest instructions (lines a frame)')
        rows = [(tab[i] + tab[N + i], i * 2) for i in range(N) if (tab[i] or tab[N + i]) and L.name(i * 2) == name]
        for v, pc in sorted(rows, reverse=True)[:a.top]:
            print(f'{v / a.frames / LINE:6.3f}  {pc:06X}  {L.lines.get(pc, "")[:90]}')


if __name__ == '__main__':
    main()
