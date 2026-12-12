# Goalie turning fix (`nose4webgoalieturn`)

A computer goalie turning toward the puck is meant never to turn round through his own net. The cartridge checks that only from the top goalie's side, so the bottom goalie, with the puck going behind his net, could turn the long way, through it. One number changed, in place.

Credits: Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webgoalieturn`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/logic94.asm b/src/engine/logic94.asm
index a3249c5..f19464d 100644
--- a/src/engine/logic94.asm
+++ b/src/engine/logic94.asm
@@ -3798,7 +3798,7 @@ AdjustFacingDirection				;Turn facedir one step toward direction d0
 	subq.w	#1,d0					;d0 = +1/-1
 	btst	#pfjoycon,pflags(a3)	;pfjoycon
 	bne.w	.add
-	btst	d1,#$42					;facing 1 or 6
+	btst	d1,#$44					;nose4webgoalieturn: facing 2 or 6 (was #$42, 1 or 6: the bottom goalie needs 2)
 	beq.w	.add					;no: plain single step
 	add.w	d0,d1					;step once and test the new facing
 	btst	#pfgoal,pflags(a3)		;pfgoal
```

## Build

```
npm run build -- --mods nose4webgoalieturn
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
| `src/engine/logic94.asm` | `AdjustFacingDirection` |
