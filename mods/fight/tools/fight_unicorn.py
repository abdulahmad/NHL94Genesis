"""Run fight-mod 68000 routines in Unicorn against fight_ref.py (needs pip install unicorn)."""
from __future__ import annotations

import ctypes as C
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "tools" / "speedrig"))
from lst import Listing  # noqa: E402

from fight_ref import (  # noqa: E402
    RAM_BASE,
    RAM_OFF_ChkCnt,
    RAM_OFF_OptPen,
    RAM_OFF_SortCords,
    RAM_OFF_tmstruct,
    SCSTRUCT,
    SO_aggress,
    SO_fighting,
    SO_impact,
    SO_pflags,
    SO_pflags2,
    SO_pnum,
    TEAM_OFF_pchecks,
    Players,
    pfteam,
)

RAM_OFF_awtmstruct = 0xCA32

STUB = 0xF00000
RET = STUB + 6


def _import_unicorn():
    try:
        from unicorn import Uc, UcError, UC_ARCH_M68K, UC_HOOK_CODE, UC_MODE_BIG_ENDIAN
        from unicorn import m68k_const as K
    except ImportError as e:
        raise ImportError("pip install unicorn") from e
    return Uc, UcError, UC_ARCH_M68K, UC_HOOK_CODE, UC_MODE_BIG_ENDIAN, K


class Ram:
    def __init__(self):
        self.buf = bytearray(0x10000)

    def ptr(self):
        return (C.c_char * len(self.buf)).from_buffer(self.buf)

    def w16(self, off: int, v: int) -> None:
        struct.pack_into(">H", self.buf, off, v & 0xFFFF)

    def w8(self, off: int, v: int) -> None:
        self.buf[off] = v & 0xFF

    def r8(self, off: int) -> int:
        return self.buf[off]

    def fill_players(self, pl: Players, idx_a3: int = 5, idx_a2: int = 6) -> tuple[int, int]:
        base_a3 = RAM_OFF_SortCords + idx_a3 * SCSTRUCT
        base_a2 = RAM_OFF_SortCords + idx_a2 * SCSTRUCT

        self.w16(base_a3 + SO_impact, pl.impact_a3)
        self.w8(base_a3 + SO_fighting, pl.fighting_a3)
        self.w8(base_a3 + SO_aggress, pl.aggress_a3)
        self.w8(base_a3 + SO_pnum, pl.pnum_a3)
        self.w8(base_a3 + SO_pflags, (1 << pfteam) if pl.team_a3 else 0)
        self.w8(base_a3 + SO_pflags2, pl.pf2fight_a3)

        self.w16(base_a2 + SO_impact, pl.impact_a2)
        self.w8(base_a2 + SO_fighting, pl.fighting_a2)
        self.w8(base_a2 + SO_aggress, pl.aggress_a2)
        self.w8(base_a2 + SO_pnum, pl.pnum_a2)
        self.w8(base_a2 + SO_pflags, (1 << pfteam) if pl.team_a2 else 0)
        self.w8(base_a2 + SO_pflags2, pl.pf2fight_a2)

        for team, tbl, base_tm in (
            (0, pl.pchecks_home, RAM_OFF_tmstruct),
            (1, pl.pchecks_away, RAM_OFF_awtmstruct),
        ):
            off = base_tm + TEAM_OFF_pchecks
            for slot, cnt in (tbl or {}).items():
                if 0 <= slot < 26:
                    self.w8(off + slot, cnt)

        return RAM_BASE + base_a3, RAM_BASE + base_a2


class M68kHarness:
    def __init__(self, rom: bytes, lst: Listing):
        Uc, _, UC_ARCH_M68K, UC_HOOK_CODE, UC_MODE_BIG_ENDIAN, K = _import_unicorn()
        self.K = K
        self.uc = uc = Uc(UC_ARCH_M68K, UC_MODE_BIG_ENDIAN)
        uc.ctl_set_cpu_model(K.UC_CPU_M68K_M68000)
        size = max(0x400000, (len(rom) + 0xFFFF) & ~0xFFFF)
        uc.mem_map(0, size)
        uc.mem_write(0, rom)
        self.ram = Ram()
        uc.mem_map_ptr(0xFF0000, 0x10000, 7, C.addressof(self.ram.ptr()))
        uc.mem_map_ptr(0xFFFF0000, 0x10000, 7, C.addressof(self.ram.ptr()))   # (absolute .w RAM addresses sign-extend: $FFFFxxxx)
        uc.mem_map(STUB, 0x1000)
        uc.mem_write(STUB, bytes.fromhex("4E714E714E71"))  # nops; stop at RET
        self.lst = lst
        self.fight_opt = 0                              # FightOpt for FightRoll92's FightNow (0 On, 3 NHL 92, 4 Arcade)
        self.fight_opt_addr = None                      # (RAM offset, set by load_rom_lst from the listing)
        self._rand = 0
        self._hook_rand = None
        rd = lst.by_name.get("randomd0")
        self.randomd0 = rd
        if rd is not None:
            def hook(uc, addr, size, _user):
                if addr != rd:
                    return
                rng = uc.reg_read(K.UC_M68K_REG_D0) & 0xFFFF
                val = self._rand % (rng + 1)
                uc.reg_write(K.UC_M68K_REG_D0, val)
                sp = uc.reg_read(K.UC_M68K_REG_A7)
                ret = struct.unpack(">I", uc.mem_read(sp, 4))[0]
                uc.reg_write(K.UC_M68K_REG_A7, sp + 4)
                uc.reg_write(K.UC_M68K_REG_PC, ret)

            self._hook_rand = uc.hook_add(UC_HOOK_CODE, hook)

    def _run_routine(self, name: str, a2: int, a3: int, d0: int = 0) -> tuple[bool, int, int]:
        UcError = _import_unicorn()[1]
        K = self.K
        uc = self.uc
        pc = self.lst.addr(name)
        sp = 0xFF9000
        uc.mem_write(sp, struct.pack(">I", STUB))
        uc.reg_write(K.UC_M68K_REG_A7, sp)
        uc.reg_write(K.UC_M68K_REG_A2, a2)
        uc.reg_write(K.UC_M68K_REG_A3, a3)
        uc.reg_write(K.UC_M68K_REG_D0, d0)
        try:
            uc.emu_start(pc, RET, count=50_000)
        except UcError as e:
            raise RuntimeError(f"{name} emu failed: {e}") from e
        sr = uc.reg_read(K.UC_M68K_REG_SR)
        z = (sr >> 2) & 1
        off_a3 = a3 - RAM_BASE + SO_pflags2
        off_a2 = a2 - RAM_BASE + SO_pflags2
        return z == 0, self.ram.r8(off_a3) & 1, self.ram.r8(off_a2) & 1

    def run_roll92(self, pl: Players, rand_raw: int) -> bool:
        self.ram.w16(RAM_OFF_OptPen, 0)
        a3, a2 = self.ram.fill_players(pl)
        if self.fight_opt_addr is not None:
            self.ram.w16(self.fight_opt_addr, self.fight_opt)
        self._rand = rand_raw & 0xFFFF
        _, p3, p2 = self._run_routine("FightRoll92", a2, a3)
        pl.pf2fight_a3, pl.pf2fight_a2 = p3, p2
        return p3 != 0                                  # (pf2fight set: Unicorn's SR flags after rts are not reliable)

    def run_setinst_pair(self, need: int, pl: Players) -> bool:
        self.ram.w16(RAM_OFF_OptPen, 0)
        pl.pf2fight_a3 = pl.pf2fight_a2 = 0
        a3, a2 = self.ram.fill_players(pl)
        self._run_routine("FightSetInst", a2, a3, need)
        self._run_routine("FightSetInst", a3, a2, need)
        off = a3 - RAM_BASE + SO_pflags2
        pl.pf2fight_a3 = self.ram.r8(off) & 1
        pl.pf2fight_a2 = self.ram.r8(a2 - RAM_BASE + SO_pflags2) & 1
        return pl.pf2fight_a3 != 0

    def hybrid_start(self, pl: Players, chk_cnt: int, rand_raw: int) -> bool:
        """On / Arcade ROM path: NHL 93 SetInst pair then FightRoll92 (port mode 3 / 4; set fight_opt 0 / 4)."""
        need = max(0, 0x28 - chk_cnt)
        need = (need >> 2) + 0xA
        pl.pf2fight_a3 = pl.pf2fight_a2 = 0
        if pl.impact_a3 >= 10 and pl.impact_a2 >= 10:
            if self.run_setinst_pair(need, pl):
                return True
        pl.pf2fight_a3 = pl.pf2fight_a2 = 0
        return self.run_roll92(pl, rand_raw)


def _lst_ram_syms(lst_path: Path) -> dict:
    """RAM names from the listing's equate lines (00000000 =0000C2E8 name ...)."""
    import re
    out = {}
    for l in open(lst_path, encoding="latin-1"):
        m = re.match(r"^[0-9A-F]{8}\s+=\s*([0-9A-F]+)\s+(\w+)\s", l)
        if m:
            out[m.group(2)] = int(m.group(1), 16) & 0xFFFF
    return out


def stop_cases(h: M68kHarness, lst_path: Path) -> dict:
    """FightCheck's tests that come before any style's: for each case, does a hard check get past them to the
    fight tests? Out of play (pf2unav: injured, kept off a penalty shot), a penalty shot called (BA_PS_flags bit 3)
    or under way (bit 2), and a shootout (gmode2 bit 0) must not; a plain hard check must."""
    K, uc = h.K, h.uc
    S = _lst_ram_syms(lst_path)
    fc = h.lst.addr("FightCheck")
    past = min(a for a, src in h.lst.lines.items() if a > fc and src.startswith("btst\t#gmhl,(gmode).w"))
    a3 = RAM_BASE + RAM_OFF_SortCords + 5 * SCSTRUCT
    a2 = RAM_BASE + RAM_OFF_SortCords + 6 * SCSTRUCT
    res = {}
    for case in ("plain", "injured", "penalty shot called", "penalty shot attempt", "shootout"):
        h.ram.buf[:] = bytes(len(h.ram.buf))
        h.ram.w16(S["FightOpt"], 0)
        for b in (a3, a2):
            h.ram.w16(b - RAM_BASE + SO_impact, 0x7FFF)
        if case == "injured":
            h.ram.w8(a2 - RAM_BASE + SO_pflags2, 1 << 2)
        if case == "penalty shot called":
            h.ram.w16(S["BA_PS_flags"], 0x0800)
        if case == "penalty shot attempt":
            h.ram.w16(S["BA_PS_flags"], 0x0400)
        if case == "shootout":
            h.ram.w16(S["gmode2"], 0x0100)
        sp = 0xFF9000
        uc.mem_write(sp, struct.pack(">I", STUB))
        uc.reg_write(K.UC_M68K_REG_A7, sp)
        uc.reg_write(K.UC_M68K_REG_A2, a2)
        uc.reg_write(K.UC_M68K_REG_A3, a3)
        hit = []

        def stop(u, addr, size, _user):
            if addr == past:
                hit.append(1)
                u.emu_stop()

        hk = uc.hook_add(_import_unicorn()[3], stop)
        uc.emu_start(fc, RET, count=2000)
        uc.hook_del(hk)
        res[case] = bool(hit)
    return res


def load_rom_lst(rom_path: Path, lst_path: Path) -> M68kHarness:
    rom = rom_path.read_bytes()
    if len(rom) & 1:
        rom += b"\xff"
    h = M68kHarness(rom, Listing(lst_path))
    h.fight_opt_addr = _lst_ram_syms(lst_path).get("FightOpt")
    return h