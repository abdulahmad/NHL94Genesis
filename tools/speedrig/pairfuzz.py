#!/usr/bin/env python3
"""Paths the recorded games never took: run recorded calls with changed inputs through the stock ROM and the
speed ROM (both in Unicorn) and compare everything at return: registers, condition codes, every RAM byte (less
the dead stack) and every hardware access. Hardware reads are answered with a value drawn per variant.

equiv.py proves the fast copy against Genesis Plus GX on real calls; this covers the branches those calls
did not reach (an option off, a flag set, a rare player state) by setting them on purpose.

usage: pairfuzz.py STOCK.bin STOCK.lst FAST.bin CAP [CAP...] --set NAME[+off]:size[:v1,v2,...] ... [--struct a3:N]
           [--regs d7:1,2,3] [--per 4] [--max 500] [--seed 1] [--cover FAST.lst --fast NAME]
  --set     a RAM variable (a label from the listing, an rs/equ line), its size 1/2/4 and values to try (none:
            random); several --set may be given
  --struct  REG:N: flip random bits in the N bytes at the register's address (the routine's object)
  --regs    REG:values to try at entry
"""
import argparse, os, random, re, struct, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from equiv import Machine, records, UREG, REGN, STUB, DEAD_STACK  # noqa: E402
from unicorn import UC_HOOK_CODE  # noqa: E402
from unicorn import m68k_const as K  # noqa: E402


def ram_syms(lst):
    out = {}
    for l in open(lst, encoding='latin-1'):
        m = re.match(r'^[0-9A-F]{8} =([0-9A-F]{8}) +([A-Za-z_]\w*)\b', l)
        if m:
            out.setdefault(m.group(2), int(m.group(1), 16))
    return out


class Pair(Machine):
    """A Machine whose hardware reads are answered from a list (cycled) and whose accesses are logged."""
    def run_free(self, rec, ram, regs, hw):
        uc = self.uc
        import ctypes as C
        C.memmove(self.ram, bytes(ram), 0x10000)
        uc.reg_write(K.UC_M68K_REG_SR, rec['rin'][17])
        for r, v in zip(UREG, regs):
            uc.reg_write(r, v)
        sp = regs[15] & 0xFFFF
        struct.pack_into('>I', self.ram, sp, STUB)
        self.log, self.hw, self.err = [], list(hw), None
        pc = rec['pc']
        while True:
            try:
                uc.emu_start(pc, STUB + 6, count=5_000_000)
                break
            except Exception as e:
                pc = uc.reg_read(K.UC_M68K_REG_PC)
                if pc > 0xFFFFFF and (pc & 0xFFFFFF) < 0x400000:
                    pc &= 0xFFFFFF
                    continue
                return f'stopped: {e} at ${pc:06X}'
        if uc.reg_read(K.UC_M68K_REG_PC) != STUB + 6:
            return 'did not return'
        f = struct.unpack('>H', uc.mem_read(STUB + 0x100, 2))[0] & 0x1F
        r = [uc.reg_read(x) & 0xFFFFFFFF for x in UREG]
        return (r, f, bytes(self.ram), list(self.log))

    def _next(self, kind, addr, width, value=None):
        if kind == 'r':
            v = self.hw.pop(0) if self.hw else 0
            self.hw.append(v)
            self.log.append(('r', addr))
            return v
        self.log.append(('w', addr, value))
        return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('stock'); ap.add_argument('stock_lst'); ap.add_argument('fast'); ap.add_argument('caps', nargs='+')
    ap.add_argument('--set', action='append', default=[])
    ap.add_argument('--struct', default='')
    ap.add_argument('--field', action='append', default=[], help='REG.NAME:size:values: a field (an equate) of the object a register points at')
    ap.add_argument('--regs', action='append', default=[])
    ap.add_argument('--per', type=int, default=4)
    ap.add_argument('--max', type=int, default=400)
    ap.add_argument('--seed', type=int, default=1)
    ap.add_argument('--hw', default='', help='hardware read values to draw from (comma list, hex ok)')
    ap.add_argument('--cover', default=''); ap.add_argument('--fast-name', default='')
    a = ap.parse_args()
    rnd = random.Random(a.seed)
    syms = ram_syms(a.stock_lst)
    sets = []
    for s in a.set:
        p = s.split(':')
        nm, off = (p[0].split('+') + ['0'])[:2]
        addr = (syms[nm] + int(off, 0)) & 0xFFFF
        vals = [int(v, 0) for v in p[2].split(',')] if len(p) > 2 and p[2] else None
        sets.append((addr, int(p[1]), vals))
    regs = []
    for s in a.regs:
        r, v = s.split(':')
        regs.append((REGN.index(r), [int(x, 0) for x in v.split(',')]))
    sreg, slen = (a.struct.split(':') + ['0'])[:2] if a.struct else (None, 0)
    hwvals = [int(x, 0) for x in a.hw.split(',')] if a.hw else [0, 0x40, 0x80, 0x1234, 0xFF00]
    S, F = Pair(open(a.stock, 'rb').read()), Pair(open(a.fast, 'rb').read())
    hit, span = set(), None
    if a.cover:
        from lst import Listing
        L = Listing(a.cover)
        st = L.addr(a.fast_name)
        i = L.addrs.index(st)
        span = (st, L.addrs[i + 1])
        F.uc.hook_add(UC_HOOK_CODE, lambda uc, ad, sz, u: hit.add(ad), None, span[0], span[1] - 1)
    n = bad = 0
    for cap in a.caps:
        for rec in records(cap):
            if rec['flags'] & 7:
                continue
            for _ in range(a.per):
                if n >= a.max:
                    break
                ram = bytearray(rec['ram_in'])
                rg = list(rec['rin'][:16])
                for addr, size, vals in sets:
                    if rnd.random() < 0.5:
                        v = rnd.choice(vals) if vals else rnd.getrandbits(8 * size)
                        ram[addr:addr + size] = v.to_bytes(size, 'big')
                for k, vals in regs:
                    if rnd.random() < 0.5:
                        rg[k] = (rg[k] & 0xFFFF0000) | rnd.choice(vals)
                for fl in a.field:
                    p = fl.split(':')
                    r, nm = p[0].split('.')
                    if rnd.random() < 0.5:
                        o = (rg[REGN.index(r)] + syms[nm]) & 0xFFFF
                        v = rnd.choice([int(x, 0) for x in p[2].split(',')])
                        ram[o:o + int(p[1])] = v.to_bytes(int(p[1]), 'big')
                if sreg:
                    base = rg[REGN.index(sreg)] & 0xFFFF
                    for _ in range(3):
                        o = base + rnd.randrange(int(slen, 0))
                        ram[o] ^= 1 << rnd.randrange(8)
                hw = [rnd.choice(hwvals) for _ in range(4)]
                r1 = S.run_free(rec, ram, rg, hw)
                r2 = F.run_free(rec, ram, rg, hw)
                n += 1
                if isinstance(r1, str):
                    n -= 1
                    continue
                if isinstance(r2, str):
                    bad += 1; print('  fast:', r2); continue
                sp = rg[15] & 0xFFFF
                d = [REGN[i] for i in range(16) if r1[0][i] != r2[0][i]]
                if r1[1] != r2[1]:
                    d.append(f'flags {r2[1]:02X}/{r1[1]:02X}')
                rd = [i for i in range(0x10000) if r1[2][i] != r2[2][i] and not (sp - DEAD_STACK <= i < sp + 4)]
                if rd:
                    d.append(f'{len(rd)} RAM bytes, first $FF{rd[0]:04X}')
                if r1[3] != r2[3]:
                    d.append('hardware accesses')
                if d:
                    bad += 1
                    if bad <= 10:
                        print(f'  frame {rec["frame"]}: ' + ', '.join(d) + ' | ' + ' '.join(f'{REGN[i]} {r2[0][i]:X}/{r1[0][i]:X}' for i in range(16) if r1[0][i] != r2[0][i]))
    print(f'{n - bad}/{n} variants match')
    if span:
        from lst import Listing
        insns = [x for x in L.lines if span[0] <= x < span[1]]
        print(f'the variants ran {len(hit)} of {len(insns)} instructions; not run: ' + ' '.join(f'${x:06X}' for x in insns if x not in hit))
    sys.exit(0 if bad == 0 and n else 1)


if __name__ == '__main__':
    main()
