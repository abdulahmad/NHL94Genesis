# Hybrid icing (`nose4webhybridicing`)

Icing is decided as the puck crosses the goal line, by who is nearer the end zone dot: a skater of the team that iced it waves it off, the other team (or a tie) gets it called. The cartridge calls it when the other team touches the puck first. A league rule: a league folder's format.ini [rules] icing = hybrid ticks it.

**Not recommended**: never ticked by its parent; pick it by name.

Credits: An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webhybridicing`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here. A league can turn it on in its `format.ini` `[rules]` (leagues/README.md).

From `src/n4w/hybridicing94.asm`:

```text
nose4webhybridicing: hybrid icing (mods/nose4webhybridicing). Our own code.
When an iced puck crosses the goal line, the linesman looks at once: if a skater of the team that iced it is nearer
the end zone dot on the puck's side than every skater of the other team, icing is waved off; otherwise (a tie too)
it is called. Goalies and players off the ice are not in the race. The cartridge waits for a touch instead.
```

The whole change (`src.patch`):

```diff
diff --git a/src/engine/logic94.asm b/src/engine/logic94.asm
index a3249c5..cefb23c 100644
--- a/src/engine/logic94.asm
+++ b/src/engine/logic94.asm
@@ -6714,8 +6714,7 @@ PuckIChk							;check for icing of puck penalty. Called from pucknorm
 	bclr	#ifok,(iflags).w		;#ifok cleared
 	rts
 .set								;puck within the crease width: icing goes on to the goal line check
-	bset	#ifcgl,(iflags).w		;#ifcgl
-	rts
+	jmp	(N4WHybridIcing).l		;nose4webhybridicing: call it or wave it off now
 ; stop spinning puck
 ; a3 = puck
 puckunflip							;stop spinning puck. a3 = puck. Entered from
```

## Build

```
npm run build -- --mods nose4webhybridicing
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `nose4web` in the menu.
- Its code goes after the 1 MB fill: `n4w/hybridicing94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 1 hook into the stock code (below) |
| `src/n4w/hybridicing94.asm` | nose4webhybridicing: hybrid icing (mods/nose4webhybridicing). |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/logic94.asm` | `PuckIChk` |
