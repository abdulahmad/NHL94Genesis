# No icing (`nose4webnoicing`)

Icing is never called. One branch changed, in place: no ROM space.

Credits: An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webnoicing`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/logic94.asm b/src/engine/logic94.asm
index a3249c5..224ed5d 100644
--- a/src/engine/logic94.asm
+++ b/src/engine/logic94.asm
@@ -6646,7 +6646,7 @@ a2touchpuck							;player a2 touches puck. Look for penalties/offsides/other jun
 	bclr	#sf2shot,(sflags2).w	;clear shot taken
 	bsr.w	a2offsides
 	btst	#ifok,(iflags).w		;check if icing
-	beq.w	.notice					;branch if not
+	bra.w	.notice					;nose4webnoicing: never called
 	btst	#ifcgl,(iflags).w		;test if crossed goalline
 	beq.w	.notice					;branch if not
 	tst.w	position(a2)			;check if goalie
```

## Build

```
npm run build -- --mods nose4webnoicing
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
| `src/engine/logic94.asm` | `a2touchpuck` |
