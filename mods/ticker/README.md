# Ticker highlights from the pregame (`ticker`)

The other games on the score ticker can already be in their 3rd period when your game starts (the cartridge plays 0 to 2 of their periods before it, this plays 0 to 3), so a close one shows its highlight at the Start Game screen; and when no game is close then, one game is played on to its 3rd within a goal, so the pregame always has a highlight. The native port's Ticker highlights 'from the pregame', step for step. Changes the other games' scores. 4 bytes in the first MB.

## How it works

The cartridge's `InitScores` plays 0-2 periods of each other game before the pregame, and `PeriodOver`'s `UpdateScores`
one more, so at the pregame no game is past its 3rd period and `SetScore` asks for a highlight only from the first
intermission on. The patch makes `InitScores` play 0-3 periods (`moveq #4`), so a game in its 3rd meets the pregame's
`UpdateScores`, which sends it to overtime when it is within a goal, and `DoHiLights` plays it at the Start Game screen.
`TickerAfterInit` makes sure a pregame always has one (see the notes from the source below). A season game
(`gsflags` bit 7) can be that game only when it ended one goal apart, and `.close` does not change its score, so
`TickerSetScore` keeps the real result. 4 bytes in the first MB.

From `src/ticker/ticker94.asm`:

```text
mods/ticker: the score ticker's highlights from the pregame (the native port's Ticker highlights "from the pregame").
The cartridge's InitScores plays 0-2 periods of each other game before the pregame, and PeriodOver's UpdateScores one
more, so at the pregame no game is past its 3rd period and SetScore asks for a highlight only from the first
intermission on. With the mod InitScores plays 0-3 periods (src.patch): a game at its 3rd meets the pregame's
UpdateScores, which sends it to overtime when it is within a goal (gsfhl), and DoHiLights plays it at the Start
Game screen. And so that a pregame always has one: when no other game is then in its 3rd period within a goal, one
game not over (randomd0 picks it, on the game's own seed) is played on to its 3rd, and the losing side's score is
brought to one goal behind. A season game's ticker holds today's real results (gsflags bit 7): only a real game that
ended one goal apart can be played on, and its scores are left to TickerSetScore (the season mod), which stops it
tied at the end of its 3rd and asks for the highlight, so the real result stays.
The same steps, in the same order, as the native port's mods/ticker.c.
```

## Build

```
npm run build -- --mods ticker
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Its code goes after the 1 MB fill: `ticker/ticker94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 2 hooks into the stock code (below) |
| `src/ticker/ticker94.asm` | mods/ticker: the score ticker's highlights from the pregame (the native port's Ticker highlights "from the pregame"). |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/scoreboard94.asm` | `InitScores` (2 hunks) |

## Checks

Proven against the native port's Ticker highlights row: 400 seeded pregames give the same games, scores and seed.
