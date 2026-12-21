# Sprite editor (every player sprite, both platforms)

Abdul 2026-12-20: one tool to look at and edit every sprite: the expanded sprites, the face-off close-up, NHL 95 PC's own
full-colour sprites, the cartridge's frames and the backports, with the original of each one a key press away. It is
Geoff's GEO-78 sprite lock review page (the tool used for the expanded sprites: team palette strip, colour-zone
swatches, paint / fill / swap / eyedropper, four synced panes, stock references) grown to these sets:

| set | pictures | edited in | where an edit goes (`apply_edits.py`) |
| --- | --- | --- | --- |
| Expanded | X94G, X93G, XGAP as the repos hold them, beside the cartridge's / NHLPA 93's frame | NHL 95 PC colour numbers | EA-NHL-Tools `ppv_banks/`, the C port's `mods/pc-sprite-gaps/` |
| Face-off close-up + bench / box men | the close-up frames 1-6 (`faceoff-map.json`), XBOX, the stand-up bench men, the backup goalie | NHL 95 PC colour numbers | `faceoff-map.json`; XBOX bank; `pcs-review.json` (benchup, goalie) |
| NHL 95 PC (EA's) | every picture on your NHL 95 PC disc, beside the cartridge frame the ROM draws it in (or its backport) | NHL 95 PC colour numbers | not written yet (no edit layer for EA's pictures): listed by the apply step |
| Backports | NHL 95 PC poses the cartridge never had, in the cartridge's colours (EA-NHL-Tools `pc_to_genesis_backport`), beside their PC picture | cartridge palette numbers (line x 16 + colour) | `pc_to_genesis_backport/idx/` (Studio and the other readers of the backport) |
| Cartridge frames | the cartridge's frames 1-844, beside the NHL 95 PC picture drawn for each | cartridge palette numbers | not written (the vanilla game stays 1:1): listed by the apply step for a mod |

## Use it

- Pick a set at the top. Cards show the sprite (Show counterpart: the other platform's picture beside it); the palette menu
  and the strip in the editor switch teams, home / away, 95 PC / 94G.
- Status menu: Edited, and "Pixels left out in ROM" (frames `cutaudit.py` found the ROM draws incomplete: a red
  "cut in ROM" badge, the reason in the editor's bottom line).
- Editor: Show = Edited / Original (unedited) / Counterpart, `O` cycles. Original is the sprite as the bank or file holds it
  now, before your edits in the page; Counterpart is the non-expanded (or expanded) picture of it. Painting works on Edited.
- Stock references: Anthem, Celebrate or G ready for every sprite (goalies open on G ready, skaters on Celebrate), with
  the direction / frame buttons.
- Progress (statuses, notes, edits) stays in the browser. Statuses from the GEO-78 review page carry over the first time.
  Download JSON hands the review back.

## Make the page

From `mods/pcsprites/tools`, with the pipeline's environment (docs/PIPELINE.md: `PCS_WORK` with `pc95.pkl`,
`PCS_ROSTERS`, `Extracted/` from your cartridge, EA-NHL-Tools and the C port beside this repo), and the GEO-78 page's data
(`lock_review_data.json`, in the private agent hub: `projects/exclusive-sprites-colour-expansion/review-tool/`):

    MAXP=4 python3 editor/cutaudit.py ../../../output/cut4.json      # optional: frames the ROM draws incomplete
    MAXP=6 python3 editor/cutaudit.py ../../../output/cut6.json
    python3 editor/build_editor.py ../../../output/sprite-editor.html --base LOCK_REVIEW_DATA.json \
        --cut ../../../output/cut4.json --cut6 ../../../output/cut6.json

The page holds the games' pictures, so it lives in `output/` and is never committed. `tools/cartgfx.py` draws the
cartridge's frames and `.anim` files (FaceOff.anim, Crowd.anim) from `Extracted/` for this page and the colour review
(`review_data.py`); it has no command of its own.

## Apply an export

    python3 editor/apply_edits.py sprite-editor-YYYYMMDD-HHMM.json            # dry run: what would change
    python3 editor/apply_edits.py sprite-editor-YYYYMMDD-HHMM.json --write

Each change `[x, y, old, new]` is written only where the pixel still holds `old`, so a file changed since the page was
built is reported instead of overwritten. Then commit in each repo and rebuild (`npm run pcs:data`; the native port reads the
banks at build time).

## What the ROM leaves out (`cutaudit.py`)

Every frame `gen7.py` draws from a picture is built again with gen7's own layout code (the player's 20 chars, at most 8
pieces: VRoffs), drawn back from its pieces and compared with its picture pixel for pixel. It also flags `over_original`:
a frame with more pieces or tiles than the original game's frame (NHL 94's; NHLPA 93's for its own frames, v1.0 / Rev A,
the revision X93G is drawn from).

Abdul's rule (2026-12-20): a frame that has more pieces or tiles than the original, or leaves pixels out, is cut with the
original game's own split (`gen7.py` `ORIGLAY`, `orig_layout()`), wherever that split holds the whole picture; NHLPA 93's
ice chips go in its own line 0 piece (the rink's light grey). Since then (93-94 rosters and league sets): no frame leaves
out a shadow or chip pixel; 344 frames use the original split; 96 stay over the original because their picture is bigger
than the original's pieces (the original split would cut pixels); frame 856 has no room for its crest (the original
split fills all 20 chars). Before: ice shadow cut on 197, 330, 626, 743, 747, 751; chips cut on 373, 376, 846-856.
The face-off close-up, the bench men, the anthem skater and the box men stop the build rather than drop pixels.

## Fewest hardware sprites (`minsplit.py`, 2026-12-21)

Abdul 2026-12-20: optimize for hardware sprites, even unlike the original game, as long as no frame information is
dropped. After the layouts above, gen7.py looks up each picture frame's exact fewest-pieces splits (every pixel in a piece
of its own palette line, 20 chars, 8 pieces with the crest). Fewer pieces means bigger pieces holding empty tiles, and the
base pool must stay under 1.875 MB, so a frame takes a split with fewer pieces and no more tiles for free, then the splits
that save the most pieces per extra tile are taken until `PCS_MINSPLIT_TILES` extra tiles are spent (default 1000 for
93-94; 0 for a league set, whose pool ends about 16 KB short of $300000). `PCS_MINSPLIT=0` turns it off.

1993-94 rosters (cutaudit, one template's table): 2651 pieces / 9365 tiles before; 1778 / 10293 with 1000 (base pool
1.56 -> 1.80 MB); the fewest possible is 1368 / 11544 (pool over 2 MB: does not fit). 0 pixels lost either way.
