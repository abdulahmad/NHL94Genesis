# Pulled-goalie sniping fix (`nose4websniping`)

With a team's own goalie off the ice (a delayed penalty, or pulled late in the game), its shots from close in were always dead on target. They now take the usual accuracy roll. Some leagues like the sniping, so it is off in every preset. One instruction removed, in place: no ROM space.

Credits: Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4websniping`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/logic94.asm b/src/engine/logic94.asm
index a3249c5..10e9228 100644
--- a/src/engine/logic94.asm
+++ b/src/engine/logic94.asm
@@ -1986,7 +1986,7 @@ doshot								;stick is at puck so launch puck toward goal
 	cmp.w	#$C8,d3					;C8 = 200 decimal
 	bhi.w	.notperf				;too far away from perfect shot
 	jsr	(ReadGoaliePulled).l		;checks if shooting team's G pulled
-	bmi.w	.perf					;perfect shot with pulled goalie
+	;nose4websniping: no sure shot with our own goalie off (was bmi.w .perf): the accuracy roll as ever
 	btst	#0,(gmode2).w			;check if shootout
 	bne.w	.perf					;perfect shot in shootout
 	moveq	#$10,d0					;start value for ShA calc
```

## Build

```
npm run build -- --mods nose4websniping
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
