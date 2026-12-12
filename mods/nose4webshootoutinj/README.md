# Injured sit out the shootout (`nose4webshootoutinj`)

A skater out injured is not one of his team's shootout shooters: the same place on the next line takes his turn. A few bytes of code, run as the shootout starts.

Credits: An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webshootoutinj`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

From `src/n4w/soinj94.asm`:

```text
nose4webshootoutinj (mods/nose4webshootoutinj): the injured sit out the shootout. Our own code.
```

The whole change (`src.patch`):

```diff
diff --git a/src/front/shootout94.asm b/src/front/shootout94.asm
index d7c65ba..30ad2ed 100644
--- a/src/front/shootout94.asm
+++ b/src/front/shootout94.asm
@@ -171,6 +171,7 @@ InitShooters						;Shootout: the 6 starters of the home (shootoutteam 0) or away
 	clr.w	d1
 	move.b	(a1)+,d1
 	subq.w	#1,d1					;roster index 0-based
+	jsr	(N4WSoHealthy).l			;nose4webshootoutinj: an injured skater gives way
 	move.w	d1,-(a0)				;store the roster index
 	dbf	d0,.loop
 	rts
```

## Build

```
npm run build -- --mods nose4webshootoutinj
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
| `src/n4w/soinj94.asm` | nose4webshootoutinj (mods/nose4webshootoutinj): the injured sit out the shootout. Our own code. |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/front/shootout94.asm` | `InitShooters` |
