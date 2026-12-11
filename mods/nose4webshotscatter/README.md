# Bottom net shot aim fix (`nose4webshotscatter`)

A shot that is not dead on gets a random change to its aim. For shots at the bottom net the cartridge halved the up-and-down part, so they missed less than shots at the top net. Both nets now get the same. One instruction removed, in place.

Credits: Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webshotscatter`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/logic94.asm b/src/engine/logic94.asm
index a3249c5..947ce1f 100644
--- a/src/engine/logic94.asm
+++ b/src/engine/logic94.asm
@@ -2024,7 +2024,7 @@ doshot								;stick is at puck so launch puck toward goal
 .lessx								;Y adjust clamped
 	tst.w	4(sp)
 	bpl.w	.ycalc
-	lsr.w	#1,d0
+	;nose4webshotscatter: the bottom net's y scatter as the top net's (was lsr.w #1,d0)
 .ycalc								;d0 = random adjustment of the y aim
 	bsr.w	randomd0s				;RNG adjustment
 	add.w	d0,4(sp)				;add to y diff
```

## Build

```
npm run build -- --mods nose4webshotscatter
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

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/logic94.asm` | `doshot` |
