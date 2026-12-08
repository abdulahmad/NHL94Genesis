# 4-way play bug fix (`segacd-fourway-play-fix`)

Fixes how a playoff password brings back which pads control which teams when you play without the 4-way adaptor: the cartridge turns pad layout 1 or 2 into layout 4, so a continued playoff can hand the pads to the wrong teams. Read the way the Sega CD reads it (ReadPassBits remaps layouts only with the adaptor: 1 to 3, 2 to 4; ContinuePlayoffs subtracts 2 only above layout 2). With the adaptor nothing changes. The stock code gets 28 bytes shorter; 44 bytes after the first MB.

## How it works

The Sega CD's code for this, as `docs/segacd_differences.md` gives it (with the code in both builds), in place of the cartridge's. The whole change is below.

From `src/cdmods/password94.asm`:

```text
mods/segacd-fourway-play-fix: ReadPassBits' pad layout remap as the Sega CD has it (src/segacd/hockey/setup94cd.asm,
ReadPassBits): only with the 4-way adaptor, layout 1 becomes 3 and 2 becomes 4 (the cartridge: without the
adaptor, 1 or 2 becomes 4). Called in place of the cartridge's remap, with the layout in pojoy.
```

The whole change (`src.patch`):

```diff
diff --git a/src/engine/setup94.asm b/src/engine/setup94.asm
index cdbde75..49db5d6 100644
--- a/src/engine/setup94.asm
+++ b/src/engine/setup94.asm
@@ -1571,8 +1571,8 @@ ContinuePlayoffs					;Continue playoffs:
 .0									;pad layouts: 8, or $C with the adaptor
 	tst.w	(FourWayPlay).w			;4-way play?
 	bne.w	.1
-	cmpi.w	#2,(pojoy).w			;layout 2 or more?
-	blt.w	.set
+	cmpi.w	#2,(pojoy).w			;layout more than 2? (Sega CD: ble)
+	ble.w	.set
 	subq.w	#2,(pojoy).w
 	bra.w	.set
 .1									;FourWayPlay <> 0
@@ -1902,14 +1902,7 @@ ReadPassBits						;Translate the saved bits at a3 (5 words) to the playoff varia
 	move.w	#8,d0					;8 layouts
 	bsr.w	SuperDiv
 	move.w	d0,(pojoy).w
-	tst.w	(FourWayPlay).w			;4-way play?
-	bne.w	.1
-	cmpi.w	#1,(pojoy).w			;layout 1?
-	beq.w	.0
-	cmpi.w	#2,(pojoy).w			;layout 2?
-	bne.w	.1
-.0									;without the adaptor pojoy 1 or 2 becomes 4
-	move.w	#4,(pojoy).w
+	jsr	(CdPassLayout).l		;Sega CD: remap only with the adaptor (mods/segacd-fourway-play-fix)
 .1									;pojoy fixed
 	moveq	#$10,d0					;set POTreeTeam
 	bsr.w	SuperDiv
```

## Build

```
npm run build -- --mods segacd-fourway-play-fix
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `segacd` in the menu.
- Brought in by: `segacd`.
- Its code goes after the 1 MB fill: `cdmods/password94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 2 hooks into the stock code (below) |
| `src/cdmods/password94.asm` | mods/segacd-fourway-play-fix: ReadPassBits' pad layout remap as the Sega CD has it (src/segacd/hockey/setup94cd.asm, ReadPassBits): only with the 4-way adaptor, layout 1 becomes 3 and 2 becomes 4 (the cartridge: ... |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/setup94.asm` | `ContinuePlayoffs` |
| `src/engine/setup94.asm` | `ReadPassBits` |

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): -28 bytes in the first MB, 38 after it, 0 of high data; +0.0 raster lines a game loop; missed frames [6.7, 6.7, 5.7] % against the stock game's [6.7, 6.7, 5.7] %.
