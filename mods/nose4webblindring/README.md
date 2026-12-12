# Five-hole blind spot fix (`nose4webblindring`)

A loose puck 8 to 14 from a goalie's blade touched nothing: in reach of the stick, so the body was never tested, but too far for the stick to play it. Butterfly and kick saves put the blade just that far to the side, so pucks went through the five-hole. The goalie's body now stops them. A few bytes of code, run only when the puck is in a stick's reach.

Credits: Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webblindring`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

From `src/n4w/blindring94.asm`:

```text
nose4webblindring (mods/nose4webblindring): the goalie's five-hole ring. Our own code.
checkpuckcoll hands a puck in a player's stick reach (14 from the blade) to puckstick and skips the body test. For a
goalie and a loose puck puckstick does nothing past 8 from the blade, so a puck 8 to 14 from it touched nothing: the
butterfly and kick saves put the blade 10 to 13 to the side, the goalie's middle in that ring. Such a puck now goes on
to the body test. In: a2 = the player, d0 = distance squared to the blade. Out: Z set = the body test, clear = done.
```

The whole change (`src.patch`):

```diff
diff --git a/src/engine/collide94.asm b/src/engine/collide94.asm
index 95bf474..ee4ca1b 100644
--- a/src/engine/collide94.asm
+++ b/src/engine/collide94.asm
@@ -1775,8 +1775,8 @@ checkpuckcoll						;look for puck coll with players. a3 = puck. Clears Yvel past
 .lo									;stick reach check
 	cmp.l	d1,d0					;compare d1 to d0
 	bhi.w	.chkbody
-	bsr.w	puckstick
-	bra.w	.exit
+	jsr	(N4WBlindRing).l			;nose4webblindring: puckstick, or a goalie's body for a loose puck
+	bne.w	.exit					;else (Z) on to the body test below
 .chkbody							;body check
 	tst.w	position(a2)
 	beq.w	.chkgoalie
```

## Build

```
npm run build -- --mods nose4webblindring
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
| `src/n4w/blindring94.asm` | nose4webblindring (mods/nose4webblindring): the goalie's five-hole ring. Our own code. |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/collide94.asm` | `checkpuckcoll` |
