# Faceoffs on the dots (`nose4webfodots`)

Every faceoff on one of the nine dots, as in today's NHL: centre ice after a goal, the penalised team's end after a penalty, and otherwise the nearest of the four neutral zone dots or the four end zone dots (the cartridge drops the puck near where play stopped). A league rule: a league folder's format.ini [rules] faceoff_dots = 1 ticks it.

**Not recommended**: never ticked by its parent; pick it by name.

Credits: An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webfodots`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here. A league can turn it on in its `format.ini` `[rules]` (leagues/README.md).

From `src/n4w/fodots94.asm`:

```text
nose4webfodots: every faceoff on one of the nine dots (mods/nose4webfodots). Our own code.
After a goal: centre ice (the cartridge's own). After a penalty: the end zone dot of the penalised player's own end,
on the side the puck was. Any other stoppage: the nearest of the four neutral zone dots or the four end zone dots.
Dots: end zones x +-70, y +-206; neutral zone x +-70, y +-65 (the cartridge's own .xspot/.yspot and .nux/.nuy).
```

The whole change (`src.patch`):

```diff
diff --git a/src/engine/penalty94.asm b/src/engine/penalty94.asm
index 842569f..51d2af3 100644
--- a/src/engine/penalty94.asm
+++ b/src/engine/penalty94.asm
@@ -491,8 +491,7 @@ Stop4Pen							;a0 = penaltylist penalty +2. Stop the clock, set the face off sp
 	bpl.w	.3
 	neg.w	d0
 .3									;Y not past the bottom spot
-	move.w	d0,(fox).w				;store the face off spot
-	move.w	d1,(foy).w
+	jsr	(N4WFoDots).l			;nose4webfodots: store a faceoff dot
 	addq.w	#4,sp
 	bsr.w	limitfo					;pull it away from walls near any penalized player's end
 .skipfo								;faceoff spot set (or clock already stopped)
```

## Build

```
npm run build -- --mods nose4webfodots
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `nose4web` in the menu.
- Its code goes after the 1 MB fill: `n4w/fodots94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 1 hook into the stock code (below) |
| `src/n4w/fodots94.asm` | nose4webfodots: every faceoff on one of the nine dots (mods/nose4webfodots). |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/penalty94.asm` | `Stop4Pen` |
