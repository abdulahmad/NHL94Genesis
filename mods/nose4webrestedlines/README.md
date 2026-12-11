# Computer's most rested line (`nose4webrestedlines`)

With line changes on, at even strength the computer sends out whichever of its three lines has the most energy (on a tie the lower line), whatever the other team has on. The cartridge's home team matches the other team's line and the visitors take Sc1, else Sc2, so the Chk line hardly plays. Power plays and penalty kills as before. A few bytes of code, at a line change.

Credits: An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), from a league's report and the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webrestedlines`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

From `src/n4w/rested94.asm`:

```text
nose4webrestedlines (mods/nose4webrestedlines): the computer's most rested line. Our own code.
CompLine at even strength: tmline(a2) = whichever of lines 0-2 has the most energy (getlinee), on a tie the lower.
a2 = the team. d0-d1 changed (CompLine saved them).
```

The whole change (`src.patch`):

```diff
diff --git a/src/engine/logic94.asm b/src/engine/logic94.asm
index a3249c5..23f2e8e 100644
--- a/src/engine/logic94.asm
+++ b/src/engine/logic94.asm
@@ -5917,8 +5917,8 @@ CompLine							;find good line for comp to switch to. a2 = team, a1 = other team
 	movem.l	(sp)+,d0-d2/a0
 	rts
 .nopwr								;d1 = 0
-	cmpa.w	#(tmstruct-M68K_RAM),a2	;find normal line
-	bne.w	.away					;visitors use the other table
+	jsr	(N4WRestedLine).l			;nose4webrestedlines: the most rested of lines 0-2
+	bra.w	.ex
 	moveq	#2,d1
 	lea	.hl1(pc),a0					;a0 = row of .hl1 (7 words, indexed by the other team's line)
 	cmpi.w	#2,(gsp).w
```

## Build

```
npm run build -- --mods nose4webrestedlines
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
| `src/n4w/rested94.asm` | nose4webrestedlines (mods/nose4webrestedlines): the computer's most rested line. Our own code. |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/logic94.asm` | `CompLine` |
