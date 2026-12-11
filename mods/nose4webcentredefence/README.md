# Computer centre's defence fix (`nose4webcentredefence`)

Outside its own zone a computer centre on defence skates to between the puck and its own slot. For the team shooting at the bottom net the cartridge worked that out mirrored, so the centre backed in as the puck went up the ice and came out as it came at him. Teams change ends each period, so each team had it in turn. One instruction changed, in place.

Credits: Found by chaos (NHL94 forums); fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webcentredefence`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/logic94.asm b/src/engine/logic94.asm
index a3249c5..43b04c2 100644
--- a/src/engine/logic94.asm
+++ b/src/engine/logic94.asm
@@ -3131,7 +3131,7 @@ asscenterd							;player a3 is center on defense
 	moveq	#$FFFFFF80,d1			;-128 - own high slot
 	cmp.w	#$FFA8,d2				;-88 - own blue line
 	blt.w	.chkgoal				;branch if puck in defensive zone
-	add.w	(pucky).w,d1			;add pucky position to d1
+	add.w	d2,d1					;nose4webcentredefence: the puck's y turned for his end (was (pucky).w)
 	asr.w	#1,d1					;divide by 2
 .chkgoal							;puck in our zone: use its y as is
 	btst	#pfgoal,pflags(a3)		;pfgoal - check which net to shoot at
```

## Build

```
npm run build -- --mods nose4webcentredefence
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
| `src/engine/logic94.asm` | `asscenterd` |
