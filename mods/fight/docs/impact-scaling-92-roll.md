# NHL 92 fight roll vs NHL 94 impact (research)

Doc-only note for handoff `parity-and-leagues.md` §1. No game-byte changes proposed here.

**Status (2026-12-11):** answered. The 92 roll rarely won because style 92/Hybrid used 93's tests (no fights with a
player down or the clock stopped). 92's main sources are hits after the whistle (impact $100) and players down.
Style 92 now uses 92's own tests, Hybrid = 93's way or 92's way; counts in `mods/fight/README.md`.

## Question

Hybrid fight style runs NHL 93’s `FightSetInst` when both impacts ≥ 10, then NHL 92’s `FightRoll92` if still no fight. Measured headless counts barely move after the either-or change because the 92 roll almost never wins. Is NHL 94’s impact scale too small for the 92 threshold?

## Collision impact increment (92 vs 94)

Both games use the same sequence in `checkcoll` after a team-on-team hit:

1. Compute normal velocity `v1n` along the separation vector; exit if `v1n < 0`.
2. `asr.l #4` on `v1n` (same shift).
3. `d4 = v1n >> 8` (`lsr #8` / `lsr.w #8`), floor `d4 = max(d4, 5)`.
4. Add `d4` to `impact` on both players.

References:

- NHL92Genesis `src/hockey.asm` (~lines 1205–1220).
- NHL94Genesis `src/engine/collide94.asm` (~lines 174–186).

The **algorithm is the same**; per-check increments depend on relative velocity and geometry, not a retuned formula in 94.

## Impact decay (per skater per logic frame)

Both reduce impact when the skater has moved:

- `d0 = 2 * d7` where `d7` is elapsed frames since last logic tick for that object.
- `impact -= d0`, clamp at 0.

References:

- NHL92Genesis `hockey.asm` (~lines 923–927).
- NHL94Genesis `logic94.asm` (~lines 347–351).

Same decay rule. Any systematic “smaller impacts at fight time” in 94 is more likely from **timing** (how often big hits stack before `checkfight`) or from **paths that never reach the roll**, not from a different `d4` formula.

## FightRoll92 (identical roll)

From `mods/fight/src/engine/fight94.asm` (`FightRoll92`) and NHL92Genesis `checkfight`:

```
range = (40 - aggress(a3) - aggress(a2)) * 128
roll  = random(range) + 64
fight if roll <= impact(a3) + impact(a2)
```

Hybrid adds a **fighting ≥ 2** gate on both players (style 2 only). Style 1 (pure 92) skips the impact ≥ 10 gate at `FightCheck` entry; hybrid and 93 do not.

## Why the roll rarely fires (parity measurements)

From `NHLClassic/docs/handoff/parity-and-leagues.md`:

- ~1,900 `checkfight` calls/game; ~740 reach `FightRoll92` on hybrid.
- Impact sums at the roll are mostly **under 64**, max ~130.
- With `roll = 64 + U(0, range)` and `range` often thousands, `P(roll ≤ sum)` is well under **2%** when `sum < 64`.
- Hard hits that would knock down the carrier often set **`pfalock`** first; `FightCheck` bails before any roll.
- NHL 93 path with `ChkCnt = 0` needs fight rating **20** via `FightSetInst` (`d0 = 10 + (40 - ChkCnt)/4`).

So the bottleneck is **probability math + locks**, not necessarily a missing scale factor in `d4`.

## If Abdul wants more 92-style fights on hybrid

Options to simulate or implement later (needs fight-count harness + Abdul OK before ROM bytes):

| Knob | Effect | Risk |
|------|--------|------|
| Lower roll floor | e.g. `addi #32` instead of `#64` in `FightRoll92` | More random fights unrelated to hit severity |
| Scale impacts at compare only | e.g. `d1 = (impact0 + impact1) * K / 8` before `cmp` | Tunable; does not change check physics |
| Use 92-style roll without impact ≥ 10 on hybrid fallback only | Already skipped for style 1; hybrid still requires ≥ 10 before 93/92 | Small; may still rarely trigger |
| Drop fighting ≥ 2 gate on hybrid roll | Abdul asked whether to drop this | Changes recommended hybrid semantics |

**Not recommended without measurement:** changing collide impact increments (touches vanilla physics).

## Counting fights (temporary)

See `parity-and-leagues.md`: `FIGHTLOG=1` in the C port, headless 55k frames, `grep -c ^FIGHT`. Re-run per candidate knob.

## Status

- ROM hybrid either-or, default Style hybrid, proof ref harness: merged (#405, #406).
- This note: research only; no scale constant chosen.