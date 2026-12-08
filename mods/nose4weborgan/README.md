# Organ music after a pause (`nose4weborgan`)

The organ carries on with its song after a pause, from where it was, instead of staying quiet until the next song starts. The pause frees every slot of the music driver and nothing started the song again. 74 bytes of RAM at PALflag+$A00, about 200 bytes after the first MB.

Credits: Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4weborgan`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

From `src/n4w/organ94.asm`:

```text
nose4weborgan: the organ song carries on after a pause (mods/nose4weborgan). Our own code.
The pause silences everything with p_turnoff, which frees every track slot of the music driver, and nothing
starts the song again. This keeps the song's slot (its event pointer and frames to the next event) and the
voices of its track before p_turnoff, and puts them back when the pause ends: in the same slot, or the first free
one. The driver then carries on from the song's next event. Interrupts are off while the slots are read and written.
```

The whole change (`src.patch`):

```diff
diff --git a/src/engine/hockey94.asm b/src/engine/hockey94.asm
index 61009d2..dd00676 100644
--- a/src/engine/hockey94.asm
+++ b/src/engine/hockey94.asm
@@ -428,7 +428,7 @@ Pausemode							;Game is in pause mode now
 .vb	cmp.w	(Vcount).w,d0			;Wait for the next vblank
 	beq.s	.vb
 	move.w	(sp)+,d0
-	jsr	(p_turnoff).l				;shut off sound
+	jsr	(N4WPauseOff).l			;nose4weborgan: keep the organ song, then shut off sound
 	move.w	(sflags).w,-(sp)
 	bsr.w	seta2					;a2 = team of pausing controller
 	movea.l	#Pausemode_mlist,a0		;menu item list
@@ -467,7 +467,7 @@ Pausemode							;Game is in pause mode now
 	move.w	#$18,(palcount).w
 .wait	tst.w	(palcount).w		;wait for the palette fade to finish
 	bpl.s	.wait
-	move.w	(Vcount).w,(OldVcount).w
+	jsr	(N4WPauseOn).l			;nose4weborgan: the organ song back, then OldVcount
 	rts
 
 Pausemode_pall						;Draw routine for the pause menu.
```

## Build

```
npm run build -- --mods nose4weborgan
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `nose4web` in the menu.
- Its code goes after the 1 MB fill: `n4w/organ94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 2 hooks into the stock code (below) |
| `src/n4w/organ94.asm` | nose4weborgan: the organ song carries on after a pause (mods/nose4weborgan). |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/hockey94.asm` | `Pausemode` (2 hunks) |

## RAM

`PALflag+$A00`-`$A49`. (docs/MODS.md "Mods and RAM" lists every mod's range.)

## Cost

Measured 2026-12-08 at `99af593` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 218 after it, 0 of high data; +0.0 raster lines a game loop; missed frames [7.2, 6.6, 5.7] % against the stock game's [7.2, 6.6, 5.7] %.
