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
            io = []
            for _ in range(ncalls):
                cpc, depth, seq = struct.unpack_from('<3I', body, o); o += 12
                regs = struct.unpack_from(f'<{NREGS}I', body, o); o += NREGS * 4 * 2 + 16
                nd, = struct.unpack_from('<I', body, o); o += 4 + 4 * nd
                if cpc & (IO_R | IO_W):
                    io.append((seq, 'r' if cpc & IO_R else 'w', cpc & 0xFFFFFF, regs[1], regs[0]))
            io.sort()
            yield dict(pc=pc, frame=frame, flags=flags, rin=rin, rout=rout, ram_in=ram_in, ram_out=ram_out,
                       io=[x[1:] for x in io])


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
        # the routine returns into this stub, which stores the status register (Unicorn's own SR read
        # misses the lazily computed flags): move.w sr,($F00100).l ; nop
        uc.mem_map(STUB, 0x1000)
        uc.mem_write(STUB, bytes.fromhex('40F900F00100 4E71'))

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
    ap.add_argument('--cover', default='', help="the ROM's listing: report how much of the routine the calls ran")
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
            err = m.run(rec)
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
    sys.exit(0 if ok == n and n else 1)


if __name__ == '__main__':
    main()
