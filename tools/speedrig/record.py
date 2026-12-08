#!/usr/bin/env python3
"""Record real calls of stock routines during scripted play, for equiv.py.
Each record: registers and all 64 KB of work RAM at entry and at return, and every hardware
read/write in between (the C port's oracle capture format). Calls the vertical blank interrupt
broke into are marked and skipped by equiv.py.
usage: record.py ROM LISTING --fn NAME[,NAME] --out FILE [--frames N] [--seed S] [--max N] [--stride N]"""
import argparse, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drive import CPORT, PLAY, play  # noqa: E402
from lst import Listing  # noqa: E402
sys.path.insert(0, os.path.join(CPORT, 'tools', 'hybrid'))
from oracle import Oracle  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('rom'); ap.add_argument('lst')
    ap.add_argument('--fn', required=True); ap.add_argument('--out', required=True)
    ap.add_argument('--frames', type=int, default=3000); ap.add_argument('--seed', type=int, default=1)
    ap.add_argument('--max', type=int, default=2000); ap.add_argument('--stride', type=int, default=1)
    ap.add_argument('--nested', action='store_true', help='also log every routine called inside (registers at entry and return), for equiv.py --trace')
    ap.add_argument('--frame', type=int, default=0, help='record only from this frame of play on')
    a = ap.parse_args()
    L = Listing(a.lst)
    pcs = [L.addr(n) for n in a.fn.split(',')]
    o = Oracle()
    o.load(a.rom)
    o.capture_open(a.out, a.max, a.stride)

    if a.nested:
        import ctypes as C
        pcs_all = sorted({ad for ad, _ in L.labels if ad < 0x400000})
        arr = (C.c_uint32 * len(pcs_all))(*pcs_all)
        o.lib.oracle_fn_set_many(arr, len(pcs_all))

    def ev(f):
        if f == PLAY - 1 + a.frame:
            for pc in pcs:
                o.bp(pc)
    play(o, a.frames, a.seed, ev)
    n = o.capture_close()
    for name, pc in zip(a.fn.split(','), pcs):
        print(f'{name} ${pc:X}: {o.hits(pc)} calls, {o.captured(pc)} recorded')
    print(f'{n} records -> {a.out} ({os.path.getsize(a.out) >> 20} MB)')


if __name__ == '__main__':
    main()
