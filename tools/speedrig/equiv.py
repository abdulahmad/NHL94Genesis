#!/usr/bin/env python3
"""Replay recorded calls (record.py) through a ROM in a 68000 interpreter (Unicorn) and compare
every register and every byte of work RAM at return with what the stock routine did in Genesis
Plus GX. Hardware reads are answered from the recording, in order; writes must match it.

Run it first with the stock ROM: every record must match, which proves the replay itself. Then
with the speed ROM: its routine (entered at the same stock address, which the mod patches to
jump to the fast copy) must give the same results bit for bit.

usage: equiv.py ROM CAPFILE [CAPFILE...] [--flags] [--allow d0,d1] [--max-show N]
  --no-flags  do not compare the condition codes (X N Z V C) at return
  --allow     registers whose value at return the callers never read (documented per routine)
"""
import argparse, ctypes as C, os, struct, sys
from unicorn import Uc, UcError, UC_ARCH_M68K, UC_MODE_BIG_ENDIAN, UC_HOOK_MEM_UNMAPPED, UC_HOOK_CODE
from unicorn import m68k_const as K

NREGS = 18
REGN = [f'd{i}' for i in range(8)] + [f'a{i}' for i in range(8)] + ['pc', 'sr']
UREG = [getattr(K, f'UC_M68K_REG_D{i}') for i in range(8)] + [getattr(K, f'UC_M68K_REG_A{i}') for i in range(8)]
MAGIC = 0x43434C48
IO_R, IO_W, IRQ = 0x80000000, 0x40000000, 0x20000000
STUB = 0xF00000
DEAD_STACK = 0x1000                   # bytes below the entry stack pointer: dead at return


def records(path):
    with open(path, 'rb') as f:
        while True:
            hdr = f.read(24)
            if len(hdr) < 24:
                return
            magic, total, pc, frame, flags, ncalls = struct.unpack('<6I', hdr)
            assert magic == MAGIC
            body = f.read(total - 24)
            o = 0
            rin = struct.unpack_from(f'<{NREGS}I', body, o); o += NREGS * 4
            rout = struct.unpack_from(f'<{NREGS}I', body, o); o += NREGS * 4
            ram_in = body[o:o + 0x10000]; o += 0x10000
            ram_out = body[o:o + 0x10000]; o += 0x10000
            io, calls = [], []
            for _ in range(ncalls):
                cpc, depth, seq = struct.unpack_from('<3I', body, o); o += 12
                regs = struct.unpack_from(f'<{NREGS}I', body, o); o += NREGS * 4 * 2 + 16
                nd, = struct.unpack_from('<I', body, o); o += 4 + 4 * nd
                if cpc & (IO_R | IO_W):
                    io.append((seq, 'r' if cpc & IO_R else 'w', cpc & 0xFFFFFF, regs[1], regs[0]))
                elif not cpc & IRQ:
                    calls.append((seq, cpc, regs))
            io.sort()
            yield dict(pc=pc, frame=frame, flags=flags, rin=rin, rout=rout, ram_in=ram_in, ram_out=ram_out,
                       io=[x[1:] for x in io], calls=[(c[1], c[0], c[2]) for c in sorted(calls)])


class Machine:
    def __init__(self, rom):
        self.rom = rom
        self.uc = uc = Uc(UC_ARCH_M68K, UC_MODE_BIG_ENDIAN)
        uc.ctl_set_cpu_model(K.UC_CPU_M68K_M68000)
        size = max(0x400000, (len(rom) + 0xFFFF) & ~0xFFFF)
        uc.mem_map(0, size)
        uc.mem_write(0, rom)
        self.ram = C.create_string_buffer(0x10000)
        for base in (0xFF0000, 0xFFFF0000):          # 24-bit bus: $FFxxxx and $FFFFxxxx are the same RAM
            uc.mem_map_ptr(base, 0x10000, 7, C.addressof(self.ram))
        for base, size in ((0xA00000, 0x20000), (0xC00000, 0x10000)):
            uc.mmio_map(base, size, self._rd, base, self._wr, base)
        self.io, self.err = [], None
        # Unicorn (QEMU) decodes the memory forms of the shifts wrongly (asr.w d16(An) runs as lsr,
        # lsr.w (An) as asr): every memory shift and rotate (one bit, a word) is done here instead
        mem = [0xE0C0 | (t << 9) | (d << 8) | ea for t in range(4) for d in range(2) for ea in range(0x10, 0x3A)]
        self.shift_ops = set(mem)
        # divs/divu overflow: the 68000 (and Genesis Plus GX) sets N, Unicorn does not; both are done here
        self.div_ops = {0x80C0 | (r << 9) | (sgn << 8) | ea for r in range(8) for sgn in range(2)
                        for ea in list(range(0, 8)) + list(range(0x10, 0x3D))}
        uc.hook_add(UC_HOOK_CODE, self._shift)
        # the routine returns into this stub, which stores the status register (Unicorn's own SR read
        # misses the lazily computed flags): move.w sr,($F00100).l ; nop
        uc.mem_map(STUB, 0x1000)
        uc.mem_write(STUB, bytes.fromhex('40F900F00100 4E71'))

    def _ea(self, op, pc):
        uc = self.uc
        mode, reg = (op >> 3) & 7, op & 7
        an = lambda r: uc.reg_read(getattr(K, f'UC_M68K_REG_A{r}')) & 0xFFFFFFFF
        ext = lambda k: struct.unpack('>H', uc.mem_read(pc + 2 + 2 * k, 2))[0]
        sx = lambda v: v - 0x10000 if v & 0x8000 else v
        if mode == 2: return an(reg), 2
        if mode == 3:
            a = an(reg); uc.reg_write(getattr(K, f'UC_M68K_REG_A{reg}'), a + 2); return a, 2
        if mode == 4:
            a = an(reg) - 2; uc.reg_write(getattr(K, f'UC_M68K_REG_A{reg}'), a); return a, 2
        if mode == 5: return (an(reg) + sx(ext(0))) & 0xFFFFFFFF, 4
        if mode == 6:
            w = ext(0); r = (w >> 12) & 7
            x = uc.reg_read(getattr(K, f'UC_M68K_REG_{"A" if w & 0x8000 else "D"}{r}')) & 0xFFFFFFFF
            if not w & 0x800: x = sx(x & 0xFFFF)
            d8 = w & 0xFF; d8 = d8 - 0x100 if d8 & 0x80 else d8
            return (an(reg) + x + d8) & 0xFFFFFFFF, 4
        if mode == 7 and reg == 0: return sx(ext(0)) & 0xFFFFFFFF, 4
        if mode == 7 and reg == 1: return (ext(0) << 16) | ext(1), 6
        if mode == 7 and reg == 2: return (pc + 2 + sx(ext(0))) & 0xFFFFFFFF, 4
        if mode == 7 and reg == 3:
            w = ext(0); r = (w >> 12) & 7
            x = uc.reg_read(getattr(K, f'UC_M68K_REG_{"A" if w & 0x8000 else "D"}{r}')) & 0xFFFFFFFF
            if not w & 0x800: x = sx(x & 0xFFFF)
            d8 = w & 0xFF; d8 = d8 - 0x100 if d8 & 0x80 else d8
            return (pc + 2 + x + d8) & 0xFFFFFFFF, 4
        raise ValueError(f'memory shift with mode {mode}/{reg}')

    def _div(self, uc, pc, op):
        mode, reg = (op >> 3) & 7, op & 7
        if mode == 0:
            src, ln = uc.reg_read(getattr(K, f'UC_M68K_REG_D{reg}')) & 0xFFFF, 2
        elif mode == 7 and reg == 4:
            src, ln = struct.unpack('>H', uc.mem_read(pc + 2, 2))[0], 4
        else:
            a, ln = self._ea(op, pc)
            a &= 0xFFFFFF
            if a >= 0xFF0000: a |= 0xFFFF0000
            src = struct.unpack('>H', uc.mem_read(a, 2))[0]
        dreg = getattr(K, f'UC_M68K_REG_D{(op >> 9) & 7}')
        dst = uc.reg_read(dreg) & 0xFFFFFFFF
        sr = uc.reg_read(K.UC_M68K_REG_SR)
        if src == 0:
            raise ValueError('division by zero')
        x = sr & 0x10
        if op & 0x100:                                   # divs
            s16 = src - 0x10000 if src & 0x8000 else src
            d32 = dst - 0x100000000 if dst & 0x80000000 else dst
            if dst == 0x80000000 and s16 == -1:
                uc.reg_write(dreg, 0); ccr = x
            else:
                q = abs(d32) // abs(s16) * (1 if (d32 < 0) == (s16 < 0) else -1)
                r = d32 - q * s16
                if -0x8000 <= q <= 0x7FFF:
                    uc.reg_write(dreg, ((r & 0xFFFF) << 16) | (q & 0xFFFF))
                    ccr = x | (8 if q & 0x8000 else 0) | (4 if q & 0xFFFF == 0 else 0)
                else:
                    ccr = x | 8 | (sr & 4) | 2
        else:
            q, r = dst // src, dst % src
            if q < 0x10000:
                uc.reg_write(dreg, (r << 16) | q)
                ccr = x | (8 if q & 0x8000 else 0) | (4 if q == 0 else 0)
            else:
                ccr = x | 8 | (sr & 4) | 2
        uc.reg_write(K.UC_M68K_REG_SR, (sr & 0xFFE0) | ccr)
        uc.reg_write(K.UC_M68K_REG_PC, pc + ln)

    def _shift(self, uc, pc, size, user):
        op = struct.unpack('>H', uc.mem_read(pc, 2))[0]
        if op in self.div_ops:
            return self._div(uc, pc, op)
        if op == 0x4E77:                              # rtr: Unicorn raises an exception for it; done here
            sp = uc.reg_read(K.UC_M68K_REG_A7) & 0xFFFFFFFF
            a = sp & 0xFFFFFF
            if a >= 0xFF0000: a |= 0xFFFF0000
            ccr, ret = struct.unpack('>HI', uc.mem_read(a, 6))
            uc.reg_write(K.UC_M68K_REG_A7, sp + 6)
            uc.reg_write(K.UC_M68K_REG_SR, (uc.reg_read(K.UC_M68K_REG_SR) & 0xFFE0) | (ccr & 0x1F))
            uc.reg_write(K.UC_M68K_REG_PC, ret & 0xFFFFFF)
            return
        if op not in self.shift_ops:
            return
        a, ln = self._ea(op, pc)
        a &= 0xFFFFFF
        if a >= 0xFF0000: a |= 0xFFFF0000
        v = struct.unpack('>H', uc.mem_read(a, 2))[0]
        t, left = (op >> 9) & 3, (op >> 8) & 1
        sr = uc.reg_read(K.UC_M68K_REG_SR)
        x = (sr >> 4) & 1
        vflag = 0
        if left:
            c = v >> 15
            r = (v << 1) & 0xFFFF
            if t == 0: vflag = int((v >> 15) != ((v >> 14) & 1))
            elif t == 2: r |= x
            elif t == 3: r |= c
        else:
            c = v & 1
            r = v >> 1
            if t == 0: r |= v & 0x8000
            elif t == 2: r |= x << 15
            elif t == 3: r |= c << 15
        if t != 3: x = c
        ccr = (x << 4) | ((r >> 15) << 3) | (int(r == 0) << 2) | (vflag << 1) | c
        uc.mem_write(a, struct.pack('>H', r))
        uc.reg_write(K.UC_M68K_REG_SR, (sr & 0xFFE0) | ccr)
        uc.reg_write(K.UC_M68K_REG_PC, pc + ln)

    def _next(self, kind, addr, width, value=None):
        if not self.io:
            self.err = self.err or f'extra hardware {kind} ${addr:06X}'
            return 0
        k, a, w, v = self.io.pop(0)
        if k != kind or a != addr or (kind == 'w' and v != value):
            self.err = self.err or f'hardware {kind} ${addr:06X}={value} where the stock routine did {k} ${a:06X}={v}'
        return v

    def _rd(self, uc, off, size, base):
        return self._next('r', base + off, size)

    def _wr(self, uc, off, size, value, base):
        if 0xA13000 <= base + off < 0xA13100:      # the mapper registers (SSF2 banks, $A130F1 ROM/save RAM): not in
            return                                  # the recordings; this replay always sees the whole ROM
        self._next('w', base + off, size, value)

    def run(self, rec, limit=20_000_000):
        uc = self.uc
        C.memmove(self.ram, rec['ram_in'], 0x10000)
        uc.reg_write(K.UC_M68K_REG_SR, rec['rin'][17])      # first: S selects which stack pointer a7 is
        for r, v in zip(UREG, rec['rin'][:16]):
            uc.reg_write(r, v)
        sp = rec['rin'][15] & 0xFFFF
        self.ret = struct.unpack('>I', rec['ram_in'][sp:sp + 4])[0]
        struct.pack_into('>I', self.ram, sp, STUB)
        ret = STUB + 6
        self.io, self.err = list(rec['io']), None
        pc = rec['pc']
        while True:
            try:
                uc.emu_start(pc, ret, count=limit)
                break
            except UcError as e:
                pc = uc.reg_read(K.UC_M68K_REG_PC)
                if pc > 0xFFFFFF and (pc & 0xFFFFFF) < 0x400000:   # a jump through a pointer with flags in its top byte:
                    pc &= 0xFFFFFF                               # the 68000 has 24 address lines
                    continue
                return f'stopped: {e} at ${pc:06X}'
        if self.err:
            return self.err
        if uc.reg_read(K.UC_M68K_REG_PC) != ret:
            return f'did not return within {limit} instructions'
        if self.io:
            return f'{len(self.io)} hardware accesses the stock routine made were not made'
        return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('rom'); ap.add_argument('caps', nargs='+')
    ap.add_argument('--no-flags', action='store_true'); ap.add_argument('--allow', default='')
    ap.add_argument('--max-show', type=int, default=5)
    ap.add_argument('--trace', action='store_true', help='(stock ROM, a --nested recording) the first nested call whose registers at entry differ')
    ap.add_argument('--cover', default='', help="the ROM's listing: report how much of the routine the calls ran")
    ap.add_argument('--missed', action='store_true', help='with --cover: list the instructions no call ran')
    ap.add_argument('--fast', default='', help='with --cover: the routine to report on (the fast copy) instead of the recorded one')
    a = ap.parse_args()
    allow = set(filter(None, a.allow.split(',')))
    m = Machine(open(a.rom, 'rb').read())
    n = ok = skipped = 0
    hit, span = set(), None
    shown = 0
    for path in a.caps:
        for rec in records(path):
            if rec['flags'] & 7:                       # an interrupt broke in, or an odd exit
                skipped += 1
                continue
            n += 1
            if a.cover and span is None:
                sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
                from lst import Listing
                L = Listing(a.cover)
                start = L.addr(a.fast) if a.fast else rec['pc']
                i = L.addrs.index(start)
                span = (start, L.addrs[i + 1])
                insns = [x for x in L.lines if span[0] <= x < span[1]]
                m.uc.hook_add(UC_HOOK_CODE, lambda uc, ad, sz, u: hit.add(ad), None, span[0], span[1] - 1)
            if a.trace:
                ent = [(c[0], c[2]) for c in rec['calls']]
                seen = []
                h = m.uc.hook_add(UC_HOOK_CODE, lambda uc, ad, sz, u: seen.append((ad, [uc.reg_read(r) & 0xFFFFFFFF for r in UREG])) if ad in want else None)
                want = {pc for pc, _ in ent}
            err = m.run(rec)
            if a.trace:
                m.uc.hook_del(h)
                for i, ((pc, r1), (pc2, r2)) in enumerate(zip(ent, seen)):
                    if pc != pc2 or list(r1[:16]) != r2:
                        print(f'  frame {rec["frame"]}: nested call {i} ${pc:06X} (unicorn ${pc2:06X}): ' + ' '.join(f'{REGN[k]} {r1[k]:X}/{r2[k]:X}' for k in range(16) if r1[k] != r2[k]))
                        break
            if not err:
                bad = []
                for i, r in enumerate(UREG):
                    v = m.uc.reg_read(r) & 0xFFFFFFFF
                    if v != rec['rout'][i] and REGN[i] not in allow:
                        bad.append(f'{REGN[i]} {v:08X} (stock {rec["rout"][i]:08X})')
                if not a.no_flags:
                    f = struct.unpack('>H', m.uc.mem_read(STUB + 0x100, 2))[0] & 0x1F
                    if f != rec['rout'][17] & 0x1F:
                        bad.append(f'flags {f:02X} (stock {rec["rout"][17] & 0x1F:02X})')
                sp = rec['rin'][15] & 0xFFFF
                got, want = bytes(m.ram), rec['ram_out']
                diff = [i for i in range(0x10000) if got[i] != want[i] and not (sp - DEAD_STACK <= i < sp + 4)]
                if diff:
                    bad.append(f'{len(diff)} RAM bytes differ, first ' + ', '.join(f'$FF{i:04X} {got[i]:02X} (stock {want[i]:02X})' for i in diff[:6]))
                err = '; '.join(bad) or None
            if err:
                if shown < a.max_show:
                    print(f'  call ${rec["pc"]:06X} frame {rec["frame"]}: {err}')
                shown += 1
            else:
                ok += 1
    print(f'{ok}/{n} calls match ({n - ok} differ), {skipped} skipped (interrupted)')
    if span:
        print(f'the calls ran {len(hit)} of the routine\'s {len(insns)} instructions ({100 * len(hit) // max(1, len(insns))}%)')
        if a.missed:
            print('not run: ' + ' '.join(f'${x:06X}' for x in insns if x not in hit))
    sys.exit(0 if ok == n and n else 1)


if __name__ == '__main__':
    main()
