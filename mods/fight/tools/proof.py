#!/usr/bin/env python3
"""ROM vs native-port fight-start proof (parity-and-leagues hybrid fights §3).

  python3 mods/fight/tools/proof.py --ref-only
  FIGHT_STYLE=92 npm run build -- --mods fight
  python3 mods/fight/tools/proof.py --rom output/nhl94.bin --lst "output/obj/nhl94 .lst"

Needs: pip install unicorn (for --rom). NHLPA93_ROM and the retail NHL 94 ROM to build."""
from __future__ import annotations

import argparse
import copy
import random
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from fight_ref import Players, decide_start, random_players, roll92  # noqa: E402


def ref_smoke(cases: int, seed: int) -> None:
    rng = random.Random(seed)
    for mode in (1, 2, 3, 4):
        fights = 0
        for _ in range(cases):
            pl = random_players(rng)
            chk = rng.randint(0, 50)
            r = rng.randint(0, 0xFFFF)
            if decide_start(mode, pl, chk, rand_raw=r):
                fights += 1
        print(f"ref mode {mode}: {fights}/{cases} fights (sanity)")


def unicorn_proof(rom: Path, lst: Path, cases: int, seed: int, style: str) -> None:
    from fight_unicorn import load_rom_lst

    h = load_rom_lst(rom, lst)
    if style in ("92", "on", "arcade") and "FightRoll92" not in h.lst.by_name:
        print("listing has no FightRoll92 (wrong FIGHT_STYLE build?)", file=sys.stderr)
        sys.exit(1)
    mode = {"93": 1, "92": 2, "on": 3, "arcade": 4}[style]
    h.fight_opt = {"93": 2, "92": 3, "on": 0, "arcade": 4}[style]   # (FightOpt: FightRoll92 reads it for On's third)
    rng = random.Random(seed)
    diffs = 0
    for i in range(cases):
        pl = random_players(rng)
        chk = rng.randint(0, 50)
        r = rng.randint(0, 0xFFFF)
        pl_ref = copy.deepcopy(pl)
        expect = decide_start(mode, pl_ref, chk, rand_raw=r)
        pl_cpu = copy.deepcopy(pl)
        if style in ("on", "arcade"):
            got = h.hybrid_start(pl_cpu, chk, r)
        elif style == "92":
            got = h.run_roll92(pl_cpu, r)
        else:
            if pl.impact_a3 >= 10 and pl.impact_a2 >= 10:
                need = max(0, 0x28 - chk)
                need = (need >> 2) + 0xA
                got = h.run_setinst_pair(need, pl_cpu)
            else:
                got = False
        if bool(got) != bool(expect):
            diffs += 1
            if diffs <= 5:
                print(f"diff case {i}: expect {expect} got {got} pl={pl}", file=sys.stderr)
    if diffs:
        print(f"FAIL {diffs} differences in {cases} cases ({style})")
        sys.exit(1)
    print(f"ok unicorn {style}: {cases} cases")


def stops(rom: Path, lst: Path) -> None:
    from fight_unicorn import load_rom_lst, stop_cases

    res = stop_cases(load_rom_lst(rom, lst), lst)
    bad = [c for c, past in res.items() if past != (c == "plain")]
    for c, past in res.items():
        print(f"  {c}: {'goes on to the fight tests' if past else 'no fight'}")
    if bad:
        print(f"FAIL stop cases: {', '.join(bad)}")
        sys.exit(1)
    print("ok stop cases: no fight injured, in a penalty shot or a shootout")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ref-only", action="store_true", help="reference self-check only (no ROM)")
    ap.add_argument("--rom", type=Path)
    ap.add_argument("--lst", type=Path)
    ap.add_argument("--style", choices=("93", "92", "on", "arcade"), default="on")
    ap.add_argument("--cases", type=int, default=6000)
    ap.add_argument("--seed", type=int, default=0xF1B7)
    args = ap.parse_args()

    ref_smoke(min(500, args.cases), args.seed)

    if args.ref_only or not args.rom:
        if not args.ref_only and not args.rom:
            print("note: skipped unicorn (pass --rom and --lst after building fight mod)")
        print("ok ref smoke")
        return

    if not args.lst or not args.lst.is_file():
        print("need --lst listing from the same build as --rom", file=sys.stderr)
        sys.exit(1)
    unicorn_proof(args.rom, args.lst, args.cases, args.seed, args.style)
    stops(args.rom, args.lst)


if __name__ == "__main__":
    main()