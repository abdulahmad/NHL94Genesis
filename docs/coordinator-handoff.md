# Coordinator handoff

Updated Wednesday 9 Dec 2026, 1:08 PM America/Toronto. Update this file after every meaningful step, worker result, or decision Abdul makes. The store copy is the one to edit. The repo copy is `docs/coordinator-handoff.md` on `main` of `abdulahmad/NHL94Genesis` (landed in #417). Do not overwrite that repo's `docs/HANDOFF.md`; that file is the disasm unit log.

Claude picks this up on Friday if usage runs out.

## Standing rules

- One worker thread at a time, on Composer 2.5. Let a thread that is already mid-task finish, then do not start another until it is done. Do not start a thread for work nobody asked for. Usage has to last until midday Friday. Added 9 Dec 2026.
- Finished work lands on main with a normal merge. No force-push. No long-lived PR once CI is green, unless Abdul called it an experiment or said to keep the branch.
- No ROM or EXE in a public repo that does not already hold one. Private discs stay in the Project store under `private-roms/` and are never committed. The Classic bench builds the retail ROM from the NHL94Genesis disassembly and does not commit it.
- Disasm and C-port cleanup waits for Abdul to approve a short plan with "go".
- Do not merge `claude/project-thread-ggw7zu` or `claude/project-thread-4gad59` into main unless Abdul double-confirms. `ggw7zu` is asm, NHL94PC, NHL95PC, and the report. `4gad59` is the C ports. Ignore gens94-c.
- Patch, feature, and mod branches stay open. They are not meant to merge.
- Full preferences: Project store `preferences.md` (same store as this file).

## Where things live

- This handoff: Project store `internal/HANDOFF.md`. Repo copy: `docs/coordinator-handoff.md` in abdulahmad/NHL94Genesis.
- Preferences and the written queue: Project store `preferences.md`.
- Media: Project store `media/`. Current folders are `media/centre-ice-options-2026-12-09/`, `media/florida-pants-2026-12-09/`, and `media/kbd-mouse-native-sheet-v2/`.
- Store id for workers: `/cursor/stores/bc-61ad68d4-ef42-4ceb-8492-e96c50eb157f/`. The coordinator alias is `/cursor/stores/self/`.
- Per-repo disasm logs stay in each repo's own `docs/HANDOFF.md`. Those are not this file.

## Threads already running

When the one-worker rule landed, two threads were mid-task. The JIM thread has finished. Do not start another until the art thread is idle.

- Centre ice art regen (`bc-91d88395-69e6-5d5b-978c-a991865e2b4c`) died at 1:09 PM ET. The model rejected an image it tried to read. Six sheets are already in `media/centre-ice-options-2026-12-09/` (Ottawa is taller and includes a ROM row). A new thread is checking those files in code and must not open the PNGs.
- JIM compression discovery finished at 1:05 PM ET. The zlib-9 numbers are below. No ROM change. Do not start a second compression experiment.

## Work items

### Centre ice VRAM stress

- Status: done.
- Branch: `cursor/centre-ice-vram-stress-e9a0`. The remote ref is gone.
- PR: [NHL94Genesis #414](https://github.com/abdulahmad/NHL94Genesis/pull/414) merged 11:36 AM ET as `035cb8e4861613b6f494d82c16530fcdacf12f5c`.
- Verified: Geoff reviewed the penalty-box frames and the scroll-off-and-back frames in the same build (NHL 92 scoreboard and PC sprites on) and merged.
- Decision: the displaced rink copy sits between the penalty-box men and the NHL 92 logos. Discs stay private.
- Next: none.

### Centre ice palette options

- Status: in progress. This is the current goal.
- Branches: `cursor/centre-ice-art-2b4c` (Genesis), `cursor/centre-ice-line-2b4c` (C port, tip `e01c174`).
- PRs, both open and unmerged: [NHL94Genesis #415](https://github.com/abdulahmad/NHL94Genesis/pull/415), [NHL94Genesis-C-Port #527](https://github.com/abdulahmad/NHL94Genesis-C-Port/pull/527). Hold both until Abdul picks an option. Geoff reviews the sheet first.
- What it is: REALISTIC centre ice. Full-size crest filling the centre circle, with the ring text, from the current rgba and text layers, centred on the circle. Each 8×8 cell uses one 16-colour palette line, so a cell cannot mix the rink line with the home crest line.
- Options to show, about six teams (Ottawa plus blue, red, and neither, such as Toronto or NYR, Detroit or Montreal, Dallas or LA or Pittsburgh): A1–A3 line stops and the circle uses two or three home colours; B line stops and there is no circle; C rim cells on the rink line and the interior on the home line; D the whole crest on the rink line; E only if a real trick exists, with its cost. ROM capture only for Ottawa A1. No more native centre-ice captures.
- Decisions: names are the Studio titles. Team logo for the centre ice is the old upright and the default native version. Cartridge is the original. Realistic is the real design with no centre-ice text, filling the original circle. Realistic + arena text adds the ring text. Realistic, to scale is the bigger logo for NHL Classic’s new rink. Cartridge, turned as arena is the cartridge tile size in the arena orientation. Do not say upright. The current sheet is Realistic + arena text. Only the allocator is ROM-specific. Earlier circle shots failed review. Do not merge those.
- Verified at 1:30 PM ET by a label check, not by eye: all six sheets pass. Rows A1, A2, A3, B, C, D. No E. Ottawa’s file includes the ROM crop. Check writeup: `internal/centre-ice-options-check.md`. Sheets: `media/centre-ice-options-2026-12-09/` (`ott.png`, `tor.png`, `nyr.png`, `det.png`, `dal.png`, `pit.png`).
- Next: Abdul picks an option. Do not pick for him. Do not merge #415 or #527 until he does.
- Crest tiles, explained 1:39 PM ET. Stock is 24 raw tiles (6×4) at rink characters 430–453, map columns 21–26, rows 44–47, palette line 2. Anaheim render: `media/anaheim-centre-ice-tiles.png`. Full circle keeps that slot and adds the `$6F0` and `$7C0` bands plus name-table patches. No ROM or PR change. The short section is in the JIM report.
- VRAM, answered 1:32 PM ET in the JIM report section "The hole, tile by tile". Stock rink screens leave 96 tiles at `$D000`–`$DBFF`. Realistic centre ice adds nothing (the same 24-tile slot). Full circle’s worst pack is 65 main tiles. With the `$6F0` band in use it copies 41 tiles to `$680` and moves the sprite table into the hole (20 tiles). The PC-sprite box men are 28 tiles at that same `$680`. The NHL 92 scoreboard is 8 tiles at the top of the hole and does not share characters with either. Packed with no gaps the hole is 1 tile (32 bytes) short. As written, the box men are overwritten because both start at `$680`. If the crest does not use `$6F0`, 19 tiles are spare. Work RAM for these three does not overlap. The merged stress test (#414, copy at `$69C`) is a different parking spot. Abdul has already asked that same thread to show which tiles the crest uses. Do not start a second thread for it.

### White-versus-white pants

- Status: in review. Do not merge until Geoff says so.
- Branch: `cursor/faceoff-template-sprites-12f3`.
- PR: [NHL94Genesis #416](https://github.com/abdulahmad/NHL94Genesis/pull/416) open.
- Bug: in the faceoff window, white versus white used one shared slot table, so both teams' pants were wrong and the referee face on palette line 1 was remapped.
- Fix: each team gets its own character window. Home's current frame is copied to `faceoffvrcset+0` (32 chars) and remapped with his jersey `PcsLut`. The visitor's frame goes to `faceoffvrcset+32` and is drawn on line 3. The referee stays at `faceoffvrcset+64` (16 chars) on stock line 1.
- Handedness, from the code, answered 9 Dec 2026: one `FaceOff.anim` set. Left-handed centres are frames 1–3. Right-handed centres are frames 4–6, different tiles with the flip bit already set. They are not mirrors. Same handedness is one frame with one player flipped, so one faces the camera and one has his back turned. Opposite handedness is one player on 1–3 and the other on 4–6, so both face the camera or both have their backs turned. The palette follows the team, not the facing. The fix copies whichever frame is current, so this does not show the fix is wrong. #416 was not changed for the question.
- Verified: 3× before/after crops are in `media/florida-pants-2026-12-09/` (white versus white, and Ottawa home). At 1:15 PM ET Abdul asked for one frame with realistic centre ice, the NHL 92 scoreboard, PC sprites, and two same-handed players in the faceoff window. Ottawa (Dylan Cozens, right) at home against Colorado (Nathan MacKinnon, right). Both centres are on frame 4. Home attribute `$8800` (flipped, line 2), visitor `$A000` (not flipped, line 3). Referee frame 7, line 1. Clock 1st 10:00. The earlier Ottawa–Florida window was opposite hands, so it was not reused. Shots: `same-hand-rink-3x.png` and `same-hand-window-3x.png` in that same folder. #416 was not changed for this shot.
- Next: wait for Abdul’s look at that combined frame, and for Geoff before any merge. Do not merge.

### Native keyboard and mouse sheet

- Status: approved. At 1:16 PM ET Abdul said the mockups look good. No further visual changes from this pass.
- Branch: none. Overlay art, not a ROM change. Generator: store `internal/kbd-mouse-mockups/generate_native_sheet_v2.py`.
- PR: none.
- Frames: `media/kbd-mouse-native-sheet-v2/`. Native size, not a tile grid.
- Decisions, 9 Dec 2026: the middle replay key is **SPC** in the small font, and Abdul asked for the keycap outline. That outline is now on the same row as Z and X. He said the rest of what he was shown looks pretty good. Z and X stay. Name-entry keyboard says Enter, not Start. Name-entry mouse says button 4 to confirm and RMB to cancel. The roster Tab **a** sits on the same baseline as the rest of that line. LMB and RMB squares are wider, and the inside is the panel colour, not a black sticker. On Options and Reverse Angle the black rectangle is gone and the labels sit in the ovals. Line-change mouse stays as it was. He said that pair already looked right.
- Decision, 1:27 PM ET: mouse labels are LMB, RMB, 3MB, 4MB, and 5MB. A bare number reads as a keyboard key. Five is the usual mouse (left, right, middle, two side buttons). Past that there is no shared numbering.
- Relabeled at 1:33 PM ET. Replay and line change are LMB, 4MB, RMB. No 3 or 5 was on the frames. Name entry still says “Button four to confirm” in words, not as a chip. Frames: `replay_panel-mouse-native.png` and `line_change-mouse-native.png`.
- Next: wait for his look. Do not implement it in the game until he asks.

### ROM centre ice loader and home palette

- Status: done. These are the allocator, not the art.
- PRs: [NHL94Genesis #412](https://github.com/abdulahmad/NHL94Genesis/pull/412) merged 9:29 AM ET as `80f64c2fcb83275212faef73a306c7327b160f28`. [NHL94Genesis #413](https://github.com/abdulahmad/NHL94Genesis/pull/413) merged 10:03 AM ET as `4cc111cb9a5ed274deede75be8d2c1e4b1d88afb`.
- Next: none. Art and the options sheet are the item above.

### Native centre ice and Classic handoff label

- Status: done.
- [NHL94Genesis-C-Port #526](https://github.com/abdulahmad/NHL94Genesis-C-Port/pull/526) merged 8:46 AM ET. Restores logocolor and `--real-ice`.
- [NHLClassic #208](https://github.com/abdulahmad/NHLClassic/pull/208) merged 8:45 AM ET. Docs only.
- Next: none. Abdul already has the native centre-ice shot. Do not capture another.

### Classic full-game CPU sim

- Status: queued. Paused for the options sheet and the pants review.
- Branch: `cursor/cpu-sim-bench-98e3`.
- PR: [NHLClassic #209](https://github.com/abdulahmad/NHLClassic/pull/209) open, unmerged.
- Plan: build the byte-for-byte retail ROM from the NHL94Genesis disassembly, then run the 100-game bench. Do not commit that ROM. No cartridge file is required.
- Next: resume only when the options sheet and the pants review are done, and only one thread is free.

### JIM compression

- Status: discovery done, including the zlib-9 comparison Abdul asked for at 1:05 PM ET. The thread finished. No ROM or repo change. Do not start another compression experiment.
- Report: Project store `internal/jim-compression-discovery-2026-12-09.md`.
- Finding: retail 94 uses one bytecode packer (`DecompressBytecode` in `src/decompress94.asm`). It round-trips. Abdul said "gym". He means JIM. Do not RLE live sprite tiles. `addframe2` cannot use a packed sprite stream.
- Same tile bytes, bytecode versus zlib-9 versus raw: two rinks raw 28,992, JIM 15,903 (55%), zlib-9 12,201 (42%), extra 3,702 bytes. Both team-block sheets raw 28,768, JIM 13,097 (46%), zlib-9 7,533 (26%). All static screens, 28 logos, 27 crests: raw 210,592, JIM 112,293 (53%), zlib-9 81,568 (39%), zlib 30,725 bytes smaller. Spritetiles as one stream: raw 264,224, JIM 178,279 (67%), zlib-9 128,099 (48%), and neither stream is usable by addframe2. Four tiny images: the bytecode is a few bytes smaller because of zlib’s 6-byte wrapper.
- Speed, measured 9 Dec 2026 after Abdul asked if zlib is viable on the ROM. One rink is 14,528 bytes. Raw DMA is about 1 frame. The bytecode is about 9 frames of CPU plus 1 of DMA, about 0.15 s (both rinks about a third of a second). zlib inflate on a Genesis (miniz tinfl -O3, SpritesMind 19 Dec 2015) is 23.1 KB/s, 394 bytes a frame: one rink is 37 frames, about 0.6 s, and both rinks about 1.2 s plus DMA. The live decoder uses a 256-byte ring. A normal zlib window is 32 KB, and the only hole that big is the 45,056-byte replay log. A 512-byte window keeps most of the rink saving (12,720 vs 12,189 for the pair, against 15,903 for the bytecode) and does not make inflate faster.
- Decision: the 3.7 KB is not worth the hitch. The rink experiment stays the bytecode.
- Size, answered 1:20 PM ET. Report section "Size of a recommended ROM with today's teams". No ROM or PR change. Season plus 2026-27 teams is a 2 MB ROM ending at `$1F7327` (36,056 bytes under `$200000`). Organ makes it 4 MB. The pcsprites pool is about 735 KB of content (the 862,930 highBytes figure includes a 128 KB alignment gap from a pcsprites-only build) and must end before `$300000`. Seven base templates plus colour cards fit, with 52 KB spare, which is not another 128 KB block. Compressing the colour photos by at least 3.4 KB frees exactly one extra template slot. A second extra slot does not come from image compression with today's link order. Arenas and the Ron Barr script cannot ship with expansion. The EA logo and the opening pages are each bigger than the 36 KB left under 2 MB. Realistic centre ice is not packed. The worker’s full-circle build is the unmerged branch `cursor/centre-ice-le-vram-0c30` and shares VRAM with scorebox92 and pcsprites. The art PRs #415 and #527 are still the ones on hold.
- Next: none, unless he asks. Do not start a second compression thread.

### Speed across mods

- Status: paused. Abdul has not unpaused it.
- His recollection, not yet measured: stock about 7% frames dropped, the speed mod about 2%, the current org mod adds about 4%.
- Next: do not start it to fill a slot.

### Later queue, not started under the one-worker rule

- Overbar SNES and 95 PC launch fix. Task still open. [NHL94SNES-C-Port #9](https://github.com/abdulahmad/NHL94SNES-C-Port/pull/9) is the linked PR. Not the active thread.
- PortMaster RG35XX. Plan is in the store at `docs/portmaster-rg35xx.md`. [NHL95PC #353](https://github.com/abdulahmad/NHL95PC/pull/353) is linked. 95 PC is the handheld priority. Do not run device tests unless Abdul asks.
- 95 PC leftover functional match. Linked PRs [nhl95pc #348](https://github.com/abdulahmad/nhl95pc/pull/348) and [#347](https://github.com/abdulahmad/nhl95pc/pull/347). Plan: store `docs/95pc-functional-109.md`.
- NHL 96 PC modem, rollback, and menu. Last, per the Overbar queue. Store note: `docs/overbar-handoff.md`.

## Words that stay fixed

Studio titles only. Upright is retired. Team logo for the centre ice is that old name, and it is the default native version (`art/logos/centre/AAA.png`).

- Cartridge: the original (`art/ice/AAA.png`).
- Realistic: the real design, no centre-ice text, filling the original circle (`art/ice/rgba/AAA.png`).
- Realistic + arena text: Realistic plus the arena text (`art/ice/text/AAA.png`).
- Realistic, to scale: the bigger logo for NHL Classic’s new rink (`art/ice/big/AAA.png`). A true 30 ft circle.
- Cartridge, turned as arena: cartridge tile size, arena orientation (`art/ice/turned/AAA.png`).
- Red line: `art/ice/line/AAA.png`. Arena text, to scale: `art/ice/big/text/AAA.png`.
- Overbar is the shared SDL2 host. Never call it PulseMan.
