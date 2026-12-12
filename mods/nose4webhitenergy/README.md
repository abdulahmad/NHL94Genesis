# Energy lost to hits (`nose4webhitenergy`)

With line changes on, a skater knocked down, or caught by a hold or hook, loses energy (the cartridge: none). For leagues that want hits to wear players down. A few bytes of code, run on a knockdown or a hold.

Credits: An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), amounts measured by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webhitenergy`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

From `src/n4w/hitenergy94.asm`:

```text
nose4webhitenergy (mods/nose4webhitenergy): energy lost when knocked down or held. Our own code.
The amounts are set at build time (mods/nose4web/values.js: N4W_HIT_ENERGY, N4W_HOLD_ENERGY); $1000 is full energy.
```

From `values.js`:

```text
the nose4web values prebuild (mods/nose4web/values.js): this mod's mod.json "values". Our own code.
```

The whole change (`src.patch`):

```diff
diff --git a/src/engine/collide94.asm b/src/engine/collide94.asm
index 95bf474..2a02449 100644
--- a/src/engine/collide94.asm
+++ b/src/engine/collide94.asm
@@ -557,6 +557,7 @@ holdcheck							;player a2 is in hold animation looking to hold opponent a3. Ent
 	move.w	d0,Yvel(a3)
 	move.w	d0,Yvel(a2)
 	bset	#pfalock,pflags(a3)
+	jsr	(N4WHoldEnergy).l			;nose4webhitenergy: a3 loses energy
 	move.w	#SPAflail,d1
 	bsr.w	SetSPA
 	exg	a2,a3
@@ -705,6 +706,7 @@ FallDown							;player a2 falls down, player a3 is the hitting player. Skips a2
 	bne.w	.chkpos					;jump if fight attribute not 0
 	addq.w	#2,(ChkCnt).w			;add 2 to ChkCnt
 .chkpos								;goalie hitters skip the stats: pick the fall by direction
+	jsr	(N4WHitEnergy).l			;nose4webhitenergy: a2 loses energy
 	move.b	#$78,nopuck(a2)
 	move.w	(a3),d0					;Xpos
 	sub.w	(a2),d0					;sub Xpos
```

## Build

```
npm run build -- --mods nose4webhitenergy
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
| `src.patch` | its 2 hooks into the stock code (below) |
| `src/n4w/hitenergy94.asm` | nose4webhitenergy (mods/nose4webhitenergy): energy lost when knocked down or held. Our own code. |
| `values.js` | run by the build before assembling (mod.json "prebuild") |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/collide94.asm` | `holdcheck`, `FallDown` |
