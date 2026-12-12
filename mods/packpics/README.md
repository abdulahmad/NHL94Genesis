# packpics

Packs the tiles of the menu and season screen pictures with EA's own tile bytecode, the packed form the cartridge's
`DecompressGraphics` already unpacks (bit 15 of a picture's tile count word: `DecompressBytecode`, src/decompress94.asm).
The ROM gains no code; the pictures look the same; only the room below 1 MB grows, so the build's lowFill can move
more mods' code there (Recommended 93/94: room for a 6th PC sprites base template, 2026-12-12).

`packPics.js` runs after every other mod's prebuild (`"prebuildLast": true`, tools/build.js), so it packs the files the
other mods left in the build's source (modsrc/). For each picture it writes `output/packpics/<label>.jim` (same palette
and map, packed tiles, the palette and map offsets moved down) and points the incbin at it. `output/packpics/packed.txt`
lists what it packed and what it skipped. The encoder is `tools/eapack.js` (an optimal parse over the same ops the
68000 unpacker reads; every picture is unpacked again and compared before it is used).

Which pictures: the stock list in `packPics.js` (title, setup, team logos and blocks, stats, cards screen, fonts the
menus load) and every season screen picture (Extracted\NHL94\Season\). A picture is left alone when any source line
uses its label with an offset other than +8, in an equate (an alias is followed), or next to a raw tile read
(`jimtiles`). The pictures the game reads in play or reads raw are never packed: the rinks, the small font (the pad
display reads its tiles), the NHLPA logo set, refs, face-off, energy bar, replay banner.

| Recommended 93/94 | Bytes |
| --- | --- |
| Pictures packed | 87 |
| Before / after | 266,282 / 174,730 (91,552 saved) |

Checks (2026-12-12):

- The ROM's own `DecompressGraphicsPlain` run in a 68000 emulator on all 87 packed pictures: the VRAM it writes equals
  the unpacked tiles, byte for byte.
- Genesis Plus GX walk (boot, title, credits, setup, matchups, intermission, game): the same pictures as the unpacked build.

Time: a packed picture takes longer to appear. Measured in Genesis Plus GX on the game-start set (64 KB of tiles, 10
rounds): straight DMA 0.20 s, EA bytecode 0.70 s, zlib (a 68000 inflater, for comparison only) 0.92 s. About 8 ms more
per KB of tiles with EA bytecode: the title picture about 0.14 s, a game start (big font and team blocks) about 0.16 s.
Play itself never unpacks anything new.
