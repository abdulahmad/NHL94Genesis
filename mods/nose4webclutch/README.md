# Clutch time (`nose4webclutch`)

In the last 2:00 of a close third period (within a goal) everyone on the ice plays half a rating point better, Aggression aside. It starts and ends at the next faceoff or change. A few bytes of code, run as a player's ratings are set.

Credits: An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webclutch`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

From `src/n4w/clutch94.asm`:

```text
nose4webclutch (mods/nose4webclutch): clutch time. Our own code.
In the last 2:00 of the third period with the score within a goal, everyone on the ice plays half a rating point
better: +3 (of 0-30) to each working rating setplayer builds, but Aggression (attribute $F). setplayer runs at each
faceoff, change on the fly and return from the box, so the bonus comes and goes there.
In: d3 the rating (0-$1E), TempWord2 the attribute. Out: d3. Every other register kept.
```

The whole change (`src.patch`):

```diff
diff --git a/src/front/crowd94.asm b/src/front/crowd94.asm
index 10b71b0..489ddd6 100644
--- a/src/front/crowd94.asm
+++ b/src/front/crowd94.asm
@@ -241,6 +241,7 @@ AttributeCalc						;Attribute d3 of player a3 * 5 plus his hot / cold value / 3,
 .LowerLimit							;below 0
 	clr.w	d3						;if below lower limit (0), set to 0
 .MaskAttribMathResult				;value in range
+	jsr	(N4WClutch).l			;nose4webclutch: +3 in clutch time
 	andi.w	#$FF,d3					;pass only lower byte
 	movem.l	(sp)+,d0-d2/a1
 	rts
```

## Build

```
npm run build -- --mods nose4webclutch
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `nose4web` in the menu.
- Not recommended: `nose4web` does not tick it.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 1 hook into the stock code (below) |
| `src/n4w/clutch94.asm` | nose4webclutch (mods/nose4webclutch): clutch time. Our own code. |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/front/crowd94.asm` | `AttributeCalc` |
