"""Reference for who starts a fight — mirrors NHL94Genesis-C-Port mods/fight.c checkfight (start decision only)."""
from __future__ import annotations

import random
from dataclasses import dataclass

# struct SortObj layout (NHL94Genesis-C-Port src/ram.h)
SCSTRUCT = 0x80
SO_impact = 0x32
SO_pflags = 0x62
SO_pflags2 = 0x63
SO_pnum = 0x66
SO_aggress = 0x73
SO_fighting = 0x74

RAM_BASE = 0xFF0000
RAM_OFF_SortCords = 0xB04A
RAM_OFF_ChkCnt = 0xC46E
RAM_OFF_tmstruct = 0xC6CE
RAM_OFF_OptPen = 0xD056
TEAM_OFF_pchecks = 0x11C

pf2fight = 0
pfteam = 6  # (ram94.asm: 0 home, 1 away)


@dataclass
class Players:
    """Two skaters a2 and a3 with team check counts (byte per pnum)."""

    impact_a3: int
    impact_a2: int
    fighting_a3: int
    fighting_a2: int
    aggress_a3: int
    aggress_a2: int
    pnum_a3: int = 3
    pnum_a2: int = 4
    team_a3: int = 0  # 0 home, 1 away
    team_a2: int = 1
    pchecks_home: dict[int, int] | None = None
    pchecks_away: dict[int, int] | None = None
    pf2fight_a3: int = 0
    pf2fight_a2: int = 0
    position_a3: int = 4  # 0 goalie, 1 l.def, 2 r.def, 3 l.wing, 4 centre, 5 r.wing
    position_a2: int = 4
    alock_a3: int = 0  # pfalock: knocked down
    alock_a2: int = 0
    clock_stopped: int = 0  # gmode gmclock

    def __post_init__(self):
        if self.pchecks_home is None:
            self.pchecks_home = {self.pnum_a3: 0}
        if self.pchecks_away is None:
            self.pchecks_away = {self.pnum_a2: 0}


def setinst(need: int, pl: Players, mov: str) -> None:
    """SetInst(need, a2, a3): mov is which player is a3 (the mover) for this call."""
    if mov == "a3":
        f_mov, f_other = pl.fighting_a3, pl.fighting_a2
        pnum_other, team_other = pl.pnum_a2, pl.team_a2
        had_mov = pl.pf2fight_a3
    else:
        f_mov, f_other = pl.fighting_a2, pl.fighting_a3
        pnum_other, team_other = pl.pnum_a3, pl.team_a3
        had_mov = pl.pf2fight_a2
    if f_mov < need:
        return
    if f_other < 2:
        return
    tbl = pl.pchecks_away if team_other else pl.pchecks_home
    d1 = 0x10 - 2 * tbl.get(pnum_other, 0)
    if d1 > f_other:
        return
    if mov == "a3":
        pl.pf2fight_a2 = 1
        if had_mov:
            return
        pl.pf2fight_a3 = 1
    else:
        pl.pf2fight_a3 = 1
        if had_mov:
            return
        pl.pf2fight_a2 = 1


def roll92(pl: Players, mode: int, rand_raw: int) -> bool:
    """Port 92 roll (mode 2, 3 or 4). rand_raw is randomd0(range) before +64. Mode 3 (On) then lets a won roll start a
    fight only when a second randomd0(3) is 0 (the harness's stub: the same draw reduced, rand_raw % 4)."""
    agg = (0x28 - pl.aggress_a3 - pl.aggress_a2) & 0xFFFF
    range_ = (agg << 7) & 0xFFFF
    r = rand_raw % (range_ + 1)  # (the harness's randomd0 stub: the same draw reduced to the range)
    roll = (r + 64) & 0xFFFF
    impact_sum = (pl.impact_a3 + pl.impact_a2) & 0xFFFF
    if roll <= impact_sum:
        if mode == 3 and rand_raw % 4 != 0:
            return False
        pl.pf2fight_a3 = 1
        pl.pf2fight_a2 = 1
        return True
    return False


def roll92_random(pl: Players, mode: int, rng: random.Random) -> bool:
    agg = (0x28 - pl.aggress_a3 - pl.aggress_a2) & 0xFFFF
    range_ = (agg << 7) & 0xFFFF
    if range_ <= 0:
        r = 0
    else:
        r = rng.randint(0, range_)
    return roll92(pl, mode, r)


def decide_start(
    mode: int,
    pl: Players,
    chk_cnt: int,
    rand_raw: int | None = None,
    *,
    rng: random.Random | None = None,
) -> bool:
    """mode 1 = NHL 93, 2 = NHL 92, 3 = On (92's a third as often), 4 = Arcade (port fight_mode() values)."""
    pl.pf2fight_a3 = 0
    pl.pf2fight_a2 = 0
    fight = False
    # each game's own tests (hockey93.asm / hockey.asm checkfight)
    ok93 = not pl.alock_a3 and not pl.alock_a2 and pl.position_a3 != 0 and pl.position_a2 != 0 and not pl.clock_stopped
    ok92 = (pl.position_a3 & pl.position_a2) != 0
    if mode != 2 and ok93 and pl.impact_a3 >= 10 and pl.impact_a2 >= 10:
        need = max(0, 0x28 - chk_cnt)
        need = (need >> 2) + 0xA
        setinst(need, pl, "a3")
        setinst(need, pl, "a2")
        fight = pl.pf2fight_a3 != 0
    if not fight and mode != 1 and ok92:
        if rand_raw is not None:
            fight = roll92(pl, mode, rand_raw)
        elif rng is not None:
            fight = roll92_random(pl, mode, rng)
        else:
            fight = roll92(pl, mode, 0)
    return fight


def random_players(rng: random.Random) -> Players:
    return Players(
        impact_a3=rng.randint(0, 140),
        impact_a2=rng.randint(0, 140),
        fighting_a3=rng.choice([0, 2, 4, 6, 8, 10, 20]),
        fighting_a2=rng.choice([0, 2, 4, 6, 8, 10, 20]),
        aggress_a3=rng.randint(0, 20),
        aggress_a2=rng.randint(0, 20),
        pnum_a3=rng.randint(0, 5),
        pnum_a2=rng.randint(0, 5),
        team_a3=rng.randint(0, 1),
        team_a2=rng.randint(0, 1),
        pchecks_home={i: rng.randint(0, 8) for i in range(6)},
        pchecks_away={i: rng.randint(0, 8) for i in range(6)},
    )