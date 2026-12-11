# Sega CD song timing (`segacd-songs`)

Songs start at once as on the Sega CD: the home goal song right away (the cartridge waits 120 frames) and the second-half faceoff song when the faceoff is set up (the cartridge queues it for the puck drop). The stock code gets 4 bytes shorter; 16 bytes after the first MB. Not recommended (Abdul 2026-12-07: a Sega CD-only difference); kept for completeness, off unless you pick it, and not ticked by the segacd mod.

**Not recommended**: never ticked by its parent; pick it by name.

## How it works

The Sega CD's code for this, as `docs/segacd_differences.md` gives it (with the code in both builds), in place of the cartridge's. The whole change is below.

From `src/cdmods/songs94.asm`:

```text
mods/segacd-songs: puckfaceoff's second-half faceoff song as the Sega CD plays it (src/segacd/hockey/logic94cd.asm,
puckfaceoff): the song starts now (the cartridge queues it with sflags8 bit 4 for the puck drop), and sf3fosong is
cleared only here. Called in place of the cartridge's bset #4,(sflags8).w, after ChooseSong set SongNum.
```

The whole change (`src.patch`):

```diff
diff --git a/src/engine/collide94.asm b/src/engine/collide94.asm
index 95bf474..7445ac7 100644
--- a/src/engine/collide94.asm
+++ b/src/engine/collide94.asm
@@ -1313,9 +1313,8 @@ Goal								;puck in goal. First: in a penalty shot or shootout (BA_PS_flags bit
 	move.w	(HomeTeam).w,(HmTeam).w
 	move.w	#SngGoal,(SongIndex).w
 	jsr	(ChooseSong).l
-	move.w	#$78,(songdelay).w
-	move.w	(SongNum).w,-(sp)
-	move.w	(sp)+,(delayedsong).w
+	move.w	(SongNum).w,-(sp)		;Sega CD: the goal song now (not 120 frames later)
+	jsr	(song).l
 .16									;score summary
 	cmpi.w	#$168,(ScoreSumbytes).w	;60 entries of 6 bytes full? (93 kept 30)
 	bne.w	.sum
diff --git a/src/engine/logic94.asm b/src/engine/logic94.asm
index a3249c5..17e726e 100644
--- a/src/engine/logic94.asm
+++ b/src/engine/logic94.asm
@@ -5681,7 +5681,7 @@ puckfaceoff							;puck controller for the face off: a3 = the face off controlle
 	bls.w	.returngoalies
 	cmpi.w	#$3C,(gameclock).w
 	blt.w	.returngoalies
-	bclr	#sf3fosong,(sflags3).w
+	btst	#sf3fosong,(sflags3).w	;Sega CD: cleared only when the song plays
 	beq.w	.returngoalies
 	btst	#gmclock,(gmode).w
 	beq.w	.returngoalies
@@ -5690,7 +5690,7 @@ puckfaceoff							;puck controller for the face off: a3 = the face off controlle
 	move.w	(HomeTeam).w,(HmTeam).w
 	move.w	#SngFaceoff,(SongIndex).w
 	jsr	(ChooseSong).l
-	bset	#4,(sflags8).w
+	jsr	(CdFaceoffSong).l		;Sega CD: the faceoff song now (mods/segacd-songs)
 .returngoalies						;return pulled goalies and start the faceoff timers
 	bsr.w	ReturnGoalies
 	st	temp1(a3)
```

## Build

```
npm run build -- --mods segacd-songs
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `segacd` in the menu.
- Its code goes after the 1 MB fill: `cdmods/songs94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 3 hooks into the stock code (below) |
| `src/cdmods/songs94.asm` | mods/segacd-songs: puckfaceoff's second-half faceoff song as the Sega CD plays it (src/segacd/hockey/logic94cd.asm, puckfaceoff): the song starts now (the cartridge queues it with sflags8 bit 4 for the puck drop), ... |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/collide94.asm` | `Goal` |
| `src/engine/logic94.asm` | `puckfaceoff` (2 hunks) |
