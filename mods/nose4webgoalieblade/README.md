# Bottom goalie's stick fix (`nose4webgoalieblade`)

The bottom goalie's stick blade now sits where the top goalie's does, mirrored. In the cartridge his facing-up frames keep the blade nearer his body (4 to the side where the top goalie's is 11), so low shots beat him differently. Data only, from your ROM at build time: no ROM space.

Credits: Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webgoalieblade`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

From `goalieblade.js`:

```text
nose4webgoalieblade prebuild: the bottom goalie's stick blade where the top goalie's is, mirrored. Each frame of the
game has a hot spot (HotList: a signed x and y byte a frame), and a puck at the ice near it touches the stick. The
goalie's facing-up frames (the bottom goalie's) do not mirror his facing-down ones: his blade sits nearer his body.
This gives each facing-up frame the hot spot of its facing-down partner with y turned over (a glove frame takes the
other hand's: facing up his right hand is on screen-right, facing down on screen-left). The sideways frames serve
both nets and stay. Reads Extracted/NHL94/Graphics/Hotlist.bin (from your ROM) and writes Hotlistmod.bin beside it,
which this mod's src.patch includes in its place. Our own code.
```

The whole change (`src.patch`):

```diff
diff --git a/src/graphics94.asm b/src/graphics94.asm
index 66adabf..777b40b 100644
--- a/src/graphics94.asm
+++ b/src/graphics94.asm
@@ -58,7 +58,7 @@ frameSprData						;sprite piece data of each frame
 	incbin	..\Extracted\NHL94\Graphics\frameSprData.bin
 	even
 HotList								;the hot spot byte pair of each frame
-	incbin	..\Extracted\NHL94\Graphics\HotList.bin
+	incbin	..\Extracted\NHL94\Graphics\Hotlistmod.bin	;nose4webgoalieblade
 	even
 CrowdSprites						;showcrowd
 	incbin	..\Extracted\NHL94\Graphics\Crowd.anim
```

## Build

```
npm run build -- --mods nose4webgoalieblade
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
| `goalieblade.js` | run by the build before assembling (mod.json "prebuild") |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/graphics94.asm` | `frameSprData` |
