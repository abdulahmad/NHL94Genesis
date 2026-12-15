# Colour review (every colour-expanded PC sprite)

Abdul 2026-12-15: one page to go through every picture the pcsprites mod draws in NHL 95 PC's colour numbers that NHL 95
PC never drew itself, mark each one correct or needing work, and fix its colour map by hand. It is a plain HTML file you
open in a browser (no server, no Claude): the review is kept in the browser and leaves it as a file, `pcs-review.json`.

## The sets

| set | pictures | made by | where a change goes |
| --- | --- | --- | --- |
| `X94G` | the cartridge's frames NHL 95 PC never drew (129) | EA-NHL-Tools `ppv_banks/X94G.PPV` | `ppv.load` (gen7.py) |
| `X93G` | NHLPA 93's fights and bleeding (36) | `X93G.PPV` | `ppv.load` (gen7.py) |
| `XGAP` | PC-style gap frames: goalie ready and saves, board and bench falls, the box side view (53) | the C port's `mods/pc-sprite-gaps/XGAP.PPV` | `ppv.load` (gen7.py) |
| `XBOX` | the penalty box men; picture 26 is also the benches' seated man (6) | `XBOX.PPV` | `ppv.load` (box.py) |
| `benchup` | the men standing up at the benches, one item a piece (33) | `benchup.py` (`pc_of`) | `benchup.pc_pieces` |
| `faceoff` | the face-off close-up, frames 1-6 | `faceoff-map.json` | fo7.py `_LBL` |
| `goalie` | the backup goalie on the bench, pose A (pose B is made from it) | `mods/benchstaff/benchGoalie.js` | benchGoalie.js |

## Make the page

From `mods/pcsprites/tools`, with the pipeline's environment (docs/PIPELINE.md: `PCS_WORK` holding `pc95.pkl`,
`PCS_ROSTERS`, `PCS_PALFIX`, and `Extracted/` from your cartridge):

    python3 review_data.py ../../../output/pcs-review.html [GENPAL]

GENPAL is optional: 32 bytes, 16 Genesis colour words, for the cartridge pictures (else a grey ramp). The page holds the
cartridge's and NHL 95 PC's pictures, so it lives in `output/` and is never committed. It starts from the
`pcs-review.json` already in this folder.

## Use it

- Left: the sets with their counts (correct / need work / to review), then every picture of the set (green border =
  correct, orange = needs work). Right: the palette (Abdul's master palette first, then NHL 95 PC's teams and every roster
  set's PC jerseys; filter by name) and the colours, those in the picture first.
- The "Now" picture: click paints the selected colour, shift+click fills the hovered zone, right-click picks the colour
  under the mouse. The yellow outline is the hovered zone (touching pixels of one colour), the magenta box the pixel. The
  Eraser clears a pixel (PPV pictures, the goalie) or gives it back to the generated colour (the stand-up men) or the
  cartridge's colour (the face-off close-up: those pixels show a dot).
- "Cartridge" is the cartridge's own picture at the same place (where there is one); "Generated map" is the picture
  before any change. Flip mirrors all three.
- C = correct, N = needs work, arrows = previous / next, Z = undo, F = flip, E = eraser. "Next unreviewed" skips the
  marked ones. A note per picture says what is wrong when it needs work.
- The browser keeps the review between visits (localStorage). Export saves `pcs-review.json`; Import loads one back
  (another computer, another browser, or someone else's review).

## Apply a review (Claude, Grok, or by hand)

1. Copy the exported file to `mods/pcsprites/tools/pcs-review.json` (replace the old one: the export holds the whole
   review, earlier changes included).
2. `npm run pcs:data` (needs the NHL 95 PC disc: `NHL95_ISO`). The file is one of the data's inputs (freshness.js), so a
   ROM build with pcsprites also remakes the data by itself when it changed.
3. Build (`npm run build -- --mods ...,pcsprites`) and look at the changed pictures in game. Commit `pcs-review.json`.

The file:

    {"format": "pcs-review", "version": 1, "sets": {
      "<set>": {"<picture>": {"status": "ok" | "fix" | "", "note": "...", "edits": {"x,y": colour number or null}}}}}

`x,y` count from the picture's top-left pixel, except the face-off close-up's, which are frame coordinates (as
faceoff-map.json's). Colour numbers are NHL 95 PC's (0x90-0xBF jersey parts, 0x85-0x87 skin, 0x88 stick, 0x00 black,
0x08 blade); `null` = clear, or back to the generated / cartridge colour as above. `tools/review.py` reads it
(`PCS_REVIEW` names another file). Pictures marked "fix" with a note and no edits are a request for whoever applies the
review: change the picture as the note says (in the PPV bank's source, `benchup.py pc_of`, `faceoff-map.json` or
`benchGoalie.js`), or paint the change in the page.

The native port draws the stand-up men from the same data (`NHL94_PCS`); its own copies of XGAP / XBOX pictures (the
C port's `mods/pc-sprite-gaps`) do not read this file yet.
