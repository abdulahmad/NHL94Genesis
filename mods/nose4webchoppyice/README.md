# Choppy ice (`nose4webchoppyice`)

The ice wears through each period: the puck slows a little more as the period goes on, up to a quarter more at its end, and the ice is fresh after each intermission. Skaters as before. A few bytes of code, run each frame for each object on the ice.

Credits: An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webchoppyice`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

From `src/n4w/choppy94.asm`:

```text
nose4webchoppyice (mods/nose4webchoppyice): choppy ice. Our own code.
The ice wears through each period: the puck on the ice slows a little more as the period goes on, up to a quarter
more at its end, and fresh ice after each intermission. Called after updateplayers has slowed a3 by its speed >> d2.
For the puck on the ice only: Xvel and Yvel lose (their speed >> d2) x L / 16 more, L the quarters of the period gone
(0 to 4), rounded by the fraction of its position (so the game's random numbers are not touched). Every register kept.
```

The whole change (`src.patch`):

```diff
diff --git a/src/engine/logic94.asm b/src/engine/logic94.asm
index a3249c5..d649c58 100644
--- a/src/engine/logic94.asm
+++ b/src/engine/logic94.asm
@@ -181,6 +181,7 @@ updateplayers						;this routine calls all collision/animation/assignment code f
 .y1									;at least 1
 	sub.w	d0,Yvel(a3)				;sub d0 from Yvel
 .y2									;Yvel slowed
+	jsr	(N4WChoppyIce).l			;nose4webchoppyice: the puck a little more
 	move.w	Xvel(a3),d0
 	beq.w	.x3						;branch if d0 is 0
 	muls.w	d4,d0					;mult d0 by d4
```

## Build

```
npm run build -- --mods nose4webchoppyice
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
| `src/n4w/choppy94.asm` | nose4webchoppyice (mods/nose4webchoppyice): choppy ice. Our own code. |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/logic94.asm` | `updateplayers` |
