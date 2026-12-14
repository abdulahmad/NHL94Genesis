# pausebanners: team banners only on the horizontal screens

The cartridge keeps both teams' banners (`TeamBlockMap`, 2 x 22 chars) in VRAM all game, right before `ExtraChars`. It
only draws them on the horizontal rink screens: pause, a player's walk to the penalty box and the intermission
(`SetHor`, `printscores1` .sbscreen). Never in play.

With this mod:
- `setupice` (after `setupTeamBlocksMap`, `PbSetup`): the banners' map words point at `rinkvrcset` + the horizontal
  rink's tile count (212), and `ExtraChars` starts where the banners were, so the face-off close-up ends 44 chars sooner
  and the rink may grow 44 more tiles (rinkArt.js `opts.banners`, `BANNER_TILES`).
- `SetHor` (after the horizontal rink's tiles, `PbLoad`): each team's 22 chars are DMA'd straight from the ROM's
  `TeamBlocks.map.jim` tiles (read raw, so packpics leaves that picture unpacked: about 8.7 KB of ROM) into vertical rink
  chars the horizontal screen does not use. The way back (`ClrHor`, `setupice`) loads the rink tiles again, as before.

Cost: 44 DMAs of 32 bytes when the screen turns horizontal (under a frame). With the expansion mod the banners come from the league
(`XsetupTeamBlocksMap`, called again with the new home). Emulator check (Recommended current): pause screen banners, face-off close-up, play after unpause.
