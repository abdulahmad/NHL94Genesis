;	pcsprites mod (EXPERIMENTAL): NHL 95 PC player pictures in shared jersey templates.
;
;	Base cart: 7 templates. Their frames share one geometry table (PcsGeom, the cartridge's frame table format:
;	word offsets per frame, then 8 byte pieces x, y, tile, attribute) whose tile word is the piece's number; each
;	template has a list of tile numbers (PcsLists, one word a piece) into PcsPool. With the SSF2 mapper, 12 more
;	templates sit in 512 KB banks past the 4 MB (one template a bank, its own full table at +8 and its tiles from the
;	bank's start): the home team's bank is paged into $300000 (window 6), the visitors' into $380000 (window 7).
;	A jersey names its best template (an SSF2 one or none) and its best base template, each with its 16 colours
;	(PcsTeams); the SSF2 one is used only when its bank was found at boot (PcsDetect).
;
;	Frame numbers (one table for all templates): 1-844 the cartridge's frames (PC pictures, the PC-style pictures
;	made for the cartridge's own frames, NHLPA 93's fight frames), 845-856 NHLPA 93's bleeding frames (fight mod),
;	857-912 NHL 95 PC's shot blocks. The fight mod's own frame numbers are turned back into these.
PcsMapper	equ	$A130F1				;Sega mapper: bit 0 = backup RAM at $200000
PcsWin6		equ	$A130FD				;SSF2: the 512 KB bank at $300000
PcsWin7		equ	$A130FF				;SSF2: the 512 KB bank at $380000
PcsRomEnd	equ	$1A4				;header: ROM end address
PcsTblH		equ	PALflag+$6C0		;long: the home team's frame table (0 = the cartridge's)
PcsTblV		equ	PALflag+$6C4		;long: the visitors' frame table
PcsBanks	equ	PALflag+$6C8		;word: 512 KB banks reachable (8 = the 4 MB, no SSF2 banks)
PcsMapOK	equ	PALflag+$6CA		;word: nonzero = SSF2 mapper answered
PcsLstH		equ	PALflag+$6CC		;long: the home team's tile list (base templates)
PcsLstV		equ	PALflag+$6D0		;long: the visitors'
PcsBuf		equ	PALflag+$6D4		;16 bytes: a String built for the boot screen
PcsCLutH	equ	PALflag+$6E4		;long: the home jersey's crest cell -> colour slot table
PcsCLutV	equ	PALflag+$6E8		;long: the visitors'
PcsCartFL	equ	PALflag+$6EC		;long: the cartridge's frame list (Sprites + its jimdata), set at boot
PcsJTeam	equ	PALflag+$BE0		;2 words: the home / visitors team + 1 a jersey choice was made for (0 = none: each side
									;wears its own jersey). Cleared at boot (RAM past PALflag is not cleared at Begin)
PcsJSel		equ	PALflag+$BE4		;2 words: that side's jersey: 0 home, 1 away, 2 on = the team's alternates
PcsJBuf		equ	PALflag+$BE8		;String: the selector's name line (length word + 28 bytes)
PcsJFont	equ	$4E0				;controller setup: the white small font (line 1 colour 13, black shade)
PcsJChars	equ	$540				;controller setup: the home skater's 15 chars, the visitors' 16 later
PcsCrestBuf	equ	PALflag+$A60		;12 x 32 bytes: each player's crest tile (built at a frame change, sent by DMA)
MapRomWanted	=	lognametext		;byte: how many readers want the ROM at $200000 (an unused stock variable, cleared
									;at Begin; savemap94.asm: VBlank counts too). The save RAM is mapped only while
									;SramWanted is set and this is 0
SramWanted	=	lognametext+2		;byte: save RAM users at work (savemap94.asm: SramIn / SramOut)
PcsAF2		=	lognametext+1		;byte: addframe2 has the ROM mapped (PcsFrameTable -> PcsAF2Exit)
PcsFightInj	equ	25					;the fight mod's Fight93Inj (its first bleeding frame; 1 = SPFgloves 353, 2-24 = 354-376)
	include	..\output\pcs\pcsnum.inc		;PcsNumBase: the base templates (7, or 4 for a cart shared with other mods)
;	PcsNumExtra: the SSF2 templates (pcsprites.js counts the data's 512 KB banks: 12 for a 10 MB ROM, 56 for 32 MB)
	include	..\output\pcs\pcsextra.inc
;	PcsSetWin source,slot: the SSF2 bank (a byte) into window 6 ($300000) or 7 ($380000). With the ssffs mod (the
;	32 MB ROM) through SsfSetBank, which loads a bank past 8 MB from the SD card on a Mega EverDrive Pro
PcsSetWin	macro
	move.b	\1,(PcsWinNow\2).l		;first (PcsWinRe in a VBlank between the two puts this bank back)
	if	SSFFS
	movem.l	d0-d1,-(sp)
	moveq	#0,d1
	move.b	\1,d1
	moveq	#\2,d0
	jsr	(SsfSetBank).l
	movem.l	(sp)+,d0-d1
	else
	move.b	\1,(PcsWin\2).l
	endif
	endm

;	PcsMapRom: the ROM at $200000-$3FFFFF (the backup RAM out), and windows 6 and 7 set again to the banks PcsSetWin
;	chose: Genesis Plus GX 1.7.4 (2022) puts $200000-$3FFFFF back to the plain ROM when the backup RAM goes out,
;	dropping the SSF2 windows (newer versions and the hardware keep them). Same on a cartridge, a few cycles more
PcsMapRom	macro
	move.b	#0,(PcsMapper).l
	PcsWinSet
	endm
PcsWinSet	macro
	if	SSFFS
	move.w	(SsfSlotMap+12).l,(SsfSlot+12).l
	move.w	(SsfSlotMap+14).l,(SsfSlot+14).l
	else
	move.b	(PcsWinNow6).l,(PcsWin6).l
	move.b	(PcsWinNow7).l,(PcsWin7).l
	endif
	endm
PcsWinRe							;the same for the other mods that map the ROM back (savemap, organ). Keeps every
	move	sr,-(sp)				;register and the flags
	PcsWinSet
	rtr

;	PcsWinHome / PcsWinBack: windows 6 and 7 home ($300000-$3FFFFF as the ROM is), then back to the banks PcsSetWin
;	set, for data laid there (mod.json "includeWindow": colourcards' CcMapRom / CcMapRam). Interrupts off: the caller's
PcsWinNow6	equ	PALflag+$C7C			;the bank PcsSetWin put in window 6 / 7
PcsWinNow7	equ	PALflag+$C7D
PcsWinHome
	cmpi.b	#6,(PcsWinNow6).l
	bne.s	.page
	cmpi.b	#7,(PcsWinNow7).l
	beq.s	.x
.page
	if	SSFFS
	movem.l	d0-d1,-(sp)
	moveq	#6,d0
	moveq	#6,d1
	jsr	(SsfSetBank).l
	moveq	#7,d0
	moveq	#7,d1
	jsr	(SsfSetBank).l
	movem.l	(sp)+,d0-d1
	else
	move.b	#6,(PcsWin6).l
	move.b	#7,(PcsWin7).l
	endif
.x	rts
PcsWinBack
	cmpi.b	#6,(PcsWinNow6).l
	bne.s	.page
	cmpi.b	#7,(PcsWinNow7).l
	beq.s	.x
.page
	if	SSFFS
	movem.l	d0-d1,-(sp)
	moveq	#6,d0
	moveq	#0,d1
	move.b	(PcsWinNow6).l,d1
	jsr	(SsfSetBank).l
	moveq	#7,d0
	moveq	#0,d1
	move.b	(PcsWinNow7).l,d1
	jsr	(SsfSetBank).l
	movem.l	(sp)+,d0-d1
	else
	move.b	(PcsWinNow6).l,(PcsWin6).l
	move.b	(PcsWinNow7).l,(PcsWin7).l
	endif
.x	rts

;	---- boot: find the SSF2 banks and say what was found

PcsDetect							;PcsBanks / PcsMapOK. Interrupts are off (Begin)
	movem.l	d0-d2/a0-a1,-(sp)
	if	SSFFS
	jsr	(SsfInit).l				;ssffs: the SD card's ROM file on a Mega EverDrive Pro, else the plain mapper
	endif
	clr.l	(PcsTblH).w
	clr.l	(PcsTblV).w
	move.w	#8,(PcsBanks).w
	clr.w	(PcsMapOK).w
	movea.l	#$380000,a0
	movea.l	#$080000,a1
	move.b	#1,(PcsWin7).l			;window 7 -> bank 1: $380000 must read as $080000
	moveq	#3,d0
.m	cmpm.l	(a0)+,(a1)+
	bne.s	.nomap
	dbf	d0,.m
	move.b	#7,(PcsWin7).l
	movea.l	#$380000,a0				;and back: bank 7 must differ from bank 1 again
	movea.l	#$080000,a1
	moveq	#3,d0
.m2	cmpm.l	(a0)+,(a1)+
	dbne	d0,.m2
	beq.s	.nomap
	st	(PcsMapOK).w
	moveq	#8,d1					;each bank past the 4 MB: 'PCSB' and its number
.bank
	move.b	d1,(PcsWin7).l
	cmpi.l	#'PCSB',($380000).l
	bne.s	.end
	cmp.w	($380004).l,d1
	bne.s	.end
	addq.w	#1,d1
	cmpi.w	#64,d1
	blo.s	.bank
.end
	if	SSFFS
	tst.w	(SsfMapMode).w			;banks past 8 MB come from the SD card: not probed (each would load), all there
	beq.s	.e2
	cmpi.w	#16,d1
	bne.s	.e2
	move.w	#8+PcsNumExtra,d1
.e2
	endif
	move.w	d1,(PcsBanks).w
.nomap
	move.b	#7,(PcsWin7).l			;identity again
	move.b	#6,(PcsWin6).l
	move.b	#6,(PcsWinNow6).l
	move.b	#7,(PcsWinNow7).l
	movem.l	(sp)+,d0-d2/a0-a1
	rts

PcsBoot								;Begin, before the boot screen (bootinfo mod): detect the SSF2 mapper and banks,
									;and give bootinfo the rows to add to its page (PcsCheck)
	movem.l	d0-d7/a0-a6,-(sp)
	movea.l	#Sprites,a0
	adda.l	jimdata(a0),a0
	move.l	a0,(PcsCartFL).w		;PcsFrameTable compares with it every addframe2
	clr.l	(PcsJTeam).w			;no jersey chosen yet
	bsr.w	PcsDetect
	move.l	#PcsCheck,(PALflag+$988).w	;bootinfo's BiExtra
	move.l	#'ROWS',(PALflag+$98C).w	;bootinfo's BiMagic
	bsr.w	PcsWant
	move.w	d0,d1
	bsr.w	PcsExtra
	cmp.w	d1,d0
	bhs.s	.full
	move.l	#PcsHelp,(PALflag+$994).w	;not every template reachable: bootinfo adds PcsHelp's page
	move.l	#'PAGE',(PALflag+$990).w
.full
	movem.l	(sp)+,d0-d7/a0-a6
	rts

PcsCheck							;the cartridge check rows of the boot page (rows 13-23; bootinfo set the screen up): code past 2 MB
	bsr.w	PcsRomIn
	jsr	(PcsCheckH).l
	bra.w	PcsRomOut

PcsHelp								;bootinfo's extra page when the SSF2 banks are not all reachable: code past 2 MB
	bsr.w	PcsRomIn
	jsr	(PcsHelpH).l
	bra.w	PcsRomOut

PcsWant								;d0 = SSF2 templates this ROM file has: 0 in the 4 MB ROM, PcsNumExtra in a
									;bigger one (ssf2.js sets PcsWantN; the header's ROM end says 4 MB in both)
	moveq	#0,d0
	move.w	(PcsWantN).l,d0
	rts
	dc.b	'PCSWANT',0				;ssf2.js finds PcsWantN here: the templates, then the same negated, so the
PcsWantN	dc.w	0,0					;word sum (the checksum) stays the same

PcsExtra							;d0 = SSF2 templates reachable
	move.w	(PcsBanks).w,d0
	subq.w	#8,d0
	cmpi.w	#PcsNumExtra,d0
	bls.s	.r
	moveq	#PcsNumExtra,d0
.r	rts

;	---- a team's jersey: template, colours, frame table

PcsPick								;d0 = team, d1 = 0 home / 1 away -> a0 = its 16 colours, a2 = frame table,
									;a1 = tile list (base) or 0, d2 = bank (0 = base template), d3 = jersey index
	bsr.s	PcsJersey
	move.w	d3,d2
	mulu.w	#68,d2
	lea	PcsTeams,a0
	adda.w	d2,a0
	move.w	(a0)+,d2				;SSF2 template
	bmi.s	.base
	lea	PcsTpl,a1
	add.w	d2,d2
	move.w	0(a1,d2.w),d2			;its bank
	cmp.w	(PcsBanks).w,d2
	bhs.s	.base
	movea.l	#$300000+8,a2			;home: window 6
	tst.w	d1
	beq.s	.h
	movea.l	#$380000+8,a2			;visitors: window 7
.h	suba.l	a1,a1
	rts
.base
	lea	PcsTeams+34,a0
	move.w	d3,d2
	mulu.w	#68,d2
	adda.w	d2,a0
	move.w	(a0)+,d2				;base template
	mulu.w	#PcsPieces*2,d2
	movea.l	#PcsLists,a1
	adda.l	d2,a1
	movea.l	#PcsGeom,a2
	moveq	#0,d2
	rts

;	Jersey numbers: team x 2 + 0 home / 1 away, then every team's alternates (PcsAlts: the first one's number, how
;	many). The controller setup's selector (PcsJsStart ...) picks one for each side, kept with its team in PcsJTeam
;	for that game only (PcsJsReset clears it at the next game's controller setup).
PcsJersey							;d0 = team, d1 = 0 home / 1 away -> d3 = the jersey that side wears. Uses d2 / a1
	move.w	d0,d3
	add.w	d3,d3
	add.w	d1,d3					;its own jersey
	move.w	d1,d2
	add.w	d2,d2
	movea.w	#(PcsJTeam-M68K_RAM),a1
	adda.w	d2,a1
	move.w	d0,d2
	addq.w	#1,d2
	cmp.w	(a1),d2					;a choice made for this team on this side?
	bne.s	.r
	move.w	PcsJSel-PcsJTeam(a1),d2
	cmpi.w	#2,d2
	bhs.s	.alt
	move.w	d0,d3					;its home or away
	add.w	d3,d3
	add.w	d2,d3
.r	rts
.alt	subq.w	#2,d2
	lea	PcsAlts,a1
	adda.w	d0,a1
	adda.w	d0,a1
	adda.w	d0,a1
	adda.w	d0,a1
	cmp.w	2(a1),d2				;past its alternates (stale RAM): its own jersey
	bhs.s	.r
	add.w	(a1),d2
	move.w	d2,d3
	rts

PcsSetColors						;setplayercolors: each team's palette into line 2 (home) / 3, its frame table
	bsr.w	PcsRomIn
	movem.l	d0-d3/a0-a2,-(sp)
	move.w	(HomeTeam).w,d0
	moveq	#0,d1
	bsr.w	PcsPick
	PcsSetWin	#6,6
	tst.w	d2
	beq.s	.h
	PcsSetWin	d2,6
.h	move.l	a2,(PcsTblH).w
	move.l	a1,(PcsLstH).w
	bsr.w	PcsCLutOf
	move.l	a1,(PcsCLutH).w
	movea.w	#(palfadenew+$40-M68K_RAM),a1
	moveq	#7,d1
.ch	move.l	(a0)+,(a1)+
	dbf	d1,.ch
	move.w	(VisTeam).w,d0
	moveq	#1,d1
	bsr.w	PcsPick
	PcsSetWin	#7,7
	tst.w	d2
	beq.s	.v
	PcsSetWin	d2,7
.v	move.l	a2,(PcsTblV).w
	move.l	a1,(PcsLstV).w
	bsr.w	PcsCLutOf
	move.l	a1,(PcsCLutV).w
	movea.w	#(palfadenew+$60-M68K_RAM),a1
	moveq	#7,d1
.cv	move.l	(a0)+,(a1)+
	dbf	d1,.cv
	movem.l	(sp)+,d0-d3/a0-a2
	bsr.w	PcsBoxLoad				;the penalty box men in the two templates
	bra.w	PcsRomOut

PcsCLutOf							;d3 = jersey, d2 = bank (0 = base template) -> a1 = its crest cell table
	lea	PcsCLut,a1
	move.w	d3,d1
	lsl.w	#6,d1
	adda.w	d1,a1
	tst.w	d2
	bne.s	.r
	lea	32(a1),a1
.r	rts

;	---- graphics drawn in a team's palette line with the cartridge's colour order: moved to the template's slots

PcsLutOf							;d0 = team, d1 = 0 home / 1 away -> a4 = its slot table (stock slot -> template slot)
	movem.l	d2-d3/a0-a2,-(sp)
	bsr.w	PcsPick					;d3 = jersey, d2 = bank (0 = base template)
	lsl.w	#5,d3
	lea	PcsLut,a4
	adda.w	d3,a4
	tst.w	d2
	bne.s	.r
	lea	16(a4),a4
.r	movem.l	(sp)+,d2-d3/a0-a2
	rts

PcsILutOf							;the same for the centre ice crest: the jersey's own table in PcsILut (iceLut.js), else
	movem.l	d1-d3/a0-a2,-(sp)		;PcsLut's (the crest's tiles are in the stock home order whatever jersey is worn)
	bsr.w	PcsPick					;d3 = jersey, d2 = bank (0 = base template)
	lea	PcsILut,a4
.s	move.w	(a4)+,d1
	bmi.s	.none
	cmp.w	d1,d3
	beq.s	.hit
	lea	32(a4),a4
	bra.s	.s
.hit	tst.w	d2
	bne.s	.r
	lea	16(a4),a4
.r	movem.l	(sp)+,d1-d3/a0-a2
	rts
.none	movem.l	(sp)+,d1-d3/a0-a2
	bra.w	PcsLutOf

PcsNibH		equ	PALflag+$6F0		;8 bytes: the home slot table as DecompressGraphics' nibble remap table
PcsNibV		equ	PALflag+$6F8		;8 bytes: the visitors'
PcsNib								;d0 = team, d1 = 0 home / 1 away, a1 = 8 bytes: its centre ice slot table packed as a
	movem.l	d0-d2/a1/a4,-(sp)		;remap table
	bsr.w	PcsILutOf
	moveq	#7,d2
.n	move.b	(a4)+,d0
	lsl.b	#4,d0
	or.b	(a4)+,d0
	move.b	d0,(a1)+
	dbf	d2,.n
	movem.l	(sp)+,d0-d2/a1/a4
	rts

PcsHomeGfx							;LoadHomeTeamGfx (the centre ice crest): a2 = tiles, d4 = first char. Decompressed
									;through the home jersey's slot table (DecompressGraphics' remap)
	bsr.w	PcsRomIn
	bsr.w	PcsBenchFix
	movem.l	d0-d1/a1,-(sp)
	move.w	(HomeTeam).w,d0
	moveq	#0,d1
	movea.w	#(PcsNibH-M68K_RAM),a1
	bsr.s	PcsNib
	move.l	a1,(remapTablePtr).w
	jsr	(DecompressGraphics).l
	clr.l	(remapTablePtr).w
	movem.l	(sp)+,d0-d1/a1
	bra.w	PcsRomOut

;	---- the benches: NHL 95 PC's seated men (as NHL Classic's benches and the PC's own), the box man's side view picture
;	(PcsBox, the template's first 8 chars, facing left) in each team's own template, nine of them 8 rows apart down each
;	bench (the cartridge's spacing), the lower one in front, mirrored on the forward rink to face the ice. The rink-art
;	mod's pcsprites step (rinkArt.js) clears the cartridge's painted men from the bench tiles and gives each bench its
;	own 13 (RinkBench.asm: tile, bench y, bench x); here each is built once at rink load: a man's pixel, else the
;	cleared tile's (the floor, the seat, the boards' edge) through the team's slot table (PcsLut). Nothing per frame.
;	The box doors (267, wood only) stay shared: through the pair's joint table.

PcsBenchFix							;called before the crest, right after the rink tiles load (PcsHomeGfx)
	if	LOADMUSIC
	clr.l	(LmFix).w				;loadmusic: the music steps on while the benches are drawn (about 8 frames, interrupts
	pea	(PcsBenchFix0).l		;off: the rink loads)
	jmp	(LmJump).l
PcsBenchFix0
	endif
	movem.l	d0-d7/a0-a5,-(sp)
	moveq	#0,d6					;no crest hold copies
	bra.s	PcsBenchGo
PcsBenchFixHold						;the same for the full-circle crest (expansion XLoadHomeTeamGfx), after XIceFree: a
	if	LOADMUSIC
	clr.l	(LmFix).w
	pea	(PcsBenchFixHold0).l
	jmp	(LmJump).l
PcsBenchFixHold0
	endif
	movem.l	d0-d7/a0-a5,-(sp)		;bench tile the crest overwrites lives on at its copy at char XIceHold
	moveq	#1,d6
PcsBenchGo
	move.w	#'BN',(PcsBnOK).w		;the benches' tiles are in VRAM: PcsBenchAnim may run, nobody moving yet
	move.w	d6,(PcsBnHold).w
	clr.b	(PcsBn+BnLive).w
	clr.b	(PcsBn+BnSize+BnLive).w
	clr.w	(PcsBn+BnChar).w
	clr.w	(PcsBn+BnSize+BnChar).w
	move.w	#50,(PcsBn+BnTimer).w	;(the PC's first waits: random 0-99)
	move.w	#80,(PcsBn+BnSize+BnTimer).w
	if	BENCHSTAFF
	clr.w	(PcsGkPose).w			;the goalies' pads: pose A, the cycle from its start, no tiles kept yet
	clr.w	(PcsGkFr).w
	clr.l	(PcsGkDst).w
	lea	(PcsGkT).w,a0
	move.l	a0,(PcsGkEnd).w
	endif
	move.w	(disflags).w,-(sp)
	bset	#dfng,(disflags).w
	movea.l	#Rinktiles+2,a2
	IF ROSTERRINKS
	lea	(RinkBenchH).l,a3		;(several rosters: each roster's own, in its league)
	ELSE
	lea	RinkBenchH(pc),a3
	ENDIF
	moveq	#-1,d7					;forward rink: the men mirrored (x from the right)
	btst	#4,(sflags4).w			;reverse angle replay: the reverse rink's tiles
	beq.s	.t
	movea.l	#RevRinkTiles+2,a2
	IF ROSTERRINKS
	lea	(RinkBenchHR).l,a3		;(several rosters: each roster's own, in its league)
	ELSE
	lea	RinkBenchHR(pc),a3
	ENDIF
	moveq	#1,d7
.t	move.w	(HomeTeam).w,d0
	moveq	#0,d1
	bsr.w	PcsLutOf
	bsr.w	PcsBoxOf
	bsr.w	PcsBenchComp			;home, then the visitors' list right after it
	move.w	(VisTeam).w,d0
	moveq	#1,d1
	bsr.w	PcsLutOf
	bsr.w	PcsBoxOf
	bsr.w	PcsBenchComp
	bsr.w	PcsFoTab				;the box doors: the pair's joint table
	lea	PcsBenchD(pc),a3
	bsr.w	PcsBenchRun
	move.w	(sp)+,(disflags).w
	movem.l	(sp)+,d0-d7/a0-a5
	rts

PcsBenchComp						;a3 = list (tile, bench y, bench x; -1 ends; a3 left after it), a2 = the rink's tiles,
									;a4 = slot table, a5 = man chars, d7 = -1 mirrored / 1, d6 = 1: XIceHold copies
	if	BENCHSTAFF					;the benchstaff mod: the last man (8) is the backup goalie, his picture in the same
	move.l	a6,-(sp)				;template (PcsGoal: 16 chars a template, pads pose A then B, 8 each as the man's 8 of
	move.l	a5,d0					;14 in PcsBox)
	subi.l	#PcsBox,d0
	divu.w	#14*32,d0
	andi.l	#$FFFF,d0
	lsl.l	#8,d0
	add.l	d0,d0
	movea.l	#PcsGoal,a6
	adda.l	d0,a6
	move.l	a3,-(sp)
	bsr.w	.go						;the bench (pads pose A)
	movea.l	(sp),a1					;then each tile of his pads (bench y 80 on) again, both poses, kept in RAM for
	move.l	a3,(sp)					;PcsGkAnim: char, pose A's 32 bytes, char, pose B's
.gl	tst.w	(a1)
	bmi.s	.gd
	cmpi.w	#80,2(a1)
	blo.s	.gn
	move.l	(PcsGkEnd).w,d0
	addi.l	#68,d0
	lea	(PcsGkT+PcsGkMax*68).w,a0	;(RAM addresses as .w: sign extended)
	cmp.l	a0,d0
	bhi.s	.gd
	move.l	(PcsGkEnd).w,(PcsGkDst).w
	move.w	#-1,-(sp)				;a list of this one tile
	move.w	4(a1),-(sp)
	move.w	2(a1),-(sp)
	move.w	(a1),-(sp)
	movem.l	a1/a6,-(sp)
	lea	8(sp),a3
	bsr.w	.go
	movea.l	4(sp),a6
	lea	256(a6),a6
	lea	8(sp),a3
	bsr.w	.go
	movem.l	(sp)+,a1/a6
	addq.l	#8,sp
	move.l	(PcsGkDst).w,(PcsGkEnd).w
	clr.l	(PcsGkDst).w
.gn	addq.l	#6,a1
	bra.s	.gl
.gd	movea.l	(sp)+,a3
	movea.l	(sp)+,a6
	rts
.go
	endif
	lea	-32(sp),sp
.e	move.w	(a3)+,d2
	bmi.w	.x
	movea.l	a2,a0					;a0 = the cleared tile
	move.w	d2,d0
	lsl.w	#5,d0
	adda.w	d0,a0
	add.w	(rinkvrcset).w,d2
	if	EXPANSION
	tst.w	d6
	beq.s	.v
	move.w	d2,d0
	sub.w	(XIceFirst).w,d0
	bcs.s	.v
	cmp.w	(XIceExtra).w,d0
	bcc.s	.v
	addi.w	#XIceHold,d0
	move.w	d0,d2
.v
	endif
	move.w	d2,-(sp)				;the char
	move.w	(a3)+,d2				;bench y
	move.w	(a3)+,d3				;bench x -> man x
	tst.w	d7
	bpl.s	.m
	neg.w	d3
	addi.w	#15,d3
.m	move.w	d3,d0
	swap	d3
	move.w	d0,d3					;(the row's first man x in the high word)
	lea	2(sp),a1
.row	swap	d3
	move.w	d3,d0
	swap	d3
	move.w	d0,d3					;d3 = the row's first man x (bench x is 0 or 8: the row is one man column's row)
	move.l	d6,-(sp)
	moveq	#0,d5					;d5 = the row's 8 pixels, the first in the top nibble: first the cleared tile's
	move.l	(a0),d1					;row through the slot table (the back)
	moveq	#7,d4
.bgl	rol.l	#4,d1
	move.w	d1,d0
	andi.w	#15,d0
	move.b	0(a4,d0.w),d0
	andi.w	#15,d0
	lsl.l	#4,d5
	or.b	d0,d5
	dbf	d4,.bgl
	moveq	#0,d1					;then the men this row crosses, from the back (the highest, k = 0) to the front
.ck	move.w	d1,d0					;man y = by - 8k
	lsl.w	#3,d0
	neg.w	d0
	add.w	d2,d0
	bmi.s	.cd						;below this man: so are all lower ones
	cmpi.w	#32,d0
	bhs.s	.cn						;(above this man)
	if	BENCHSTAFF
	cmpi.w	#30,d0					;(the benchstaff mod: the men's skate blades, their row 30, not drawn: Abdul
	bne.s	.nb						; 2026-12-13; the goalie's picture has none)
	cmpi.w	#8,d1
	bne.s	.cn
.nb
	endif
	lsl.w	#2,d0					;his row: man y * 4, + 128 in his right column (his chars go down, then across)
	btst	#3,d3
	beq.s	.c0
	addi.w	#128,d0
.c0
	if	BENCHSTAFF
	cmpi.w	#8,d1					;(the man 8: the goalie's picture)
	bne.s	.ps
	move.l	0(a6,d0.w),d0
	bra.s	.pg
.ps
	endif
	move.l	0(a5,d0.w),d0			;his 8 pixels
.pg	tst.w	d7
	bpl.s	.fw
	rol.w	#8,d0					;mirrored: the pixels' order reversed
	swap	d0
	rol.w	#8,d0
	move.l	d0,d4
	lsl.l	#4,d0
	andi.l	#$F0F0F0F0,d0
	lsr.l	#4,d4
	andi.l	#$0F0F0F0F,d4
	or.l	d4,d0
.fw	move.l	d0,d4					;d4 = $F in each pixel of his that is not see through
	lsr.l	#1,d4
	or.l	d0,d4
	move.l	d4,d6
	lsr.l	#2,d6
	or.l	d6,d4
	andi.l	#$11111111,d4
	move.l	d4,d6
	lsl.l	#4,d4
	sub.l	d6,d4
	not.l	d4						;over what is behind him
	and.l	d4,d5
	or.l	d0,d5
.cn	addq.w	#1,d1
	cmpi.w	#8,d1
	bls.s	.ck
.cd	move.l	(sp)+,d6
	move.l	d5,(a1)+
	addq.w	#4,a0
	addq.w	#1,d2
	move.l	a1,d0
	sub.l	sp,d0
	cmpi.w	#34,d0
	bne.w	.row
	if	BENCHSTAFF
	move.l	(PcsGkDst).w,d0			;(a goalie's pads tile kept for PcsGkAnim: to RAM)
	beq.s	.vr
	movea.l	d0,a0
	move.w	(sp)+,(a0)+
	movea.l	sp,a1
	moveq	#7,d0
.rw	move.l	(a1)+,(a0)+
	dbf	d0,.rw
	move.l	a0,(PcsGkDst).w
	bra.w	.e
.vr
	endif
	moveq	#0,d0
	move.w	(sp)+,d0
	lsl.l	#5,d0
	jsr	(Vmaddr).l				;a0 = Vdata
	movea.l	sp,a1
	moveq	#7,d0
.w	move.l	(a1)+,(a0)
	dbf	d0,.w
	bra.w	.e
.x	lea	32(sp),sp
	rts

;	---- the benches' men move (as NHL 95 PC's and NHL Classic's: DecayCrowdLevel's bench objects): every PC step (24 a
;	second, as the PC's game: 4 of every 5 two-frame ticks) each bench waits, then one of 17: nothing for 6 steps, a drink (the last man: 6 steps), a head turned back
;	or lowered (one of men 0-4 or the last: 3 steps), a sip (4); a step is 12 PC ticks, then a wait of 0-124. Only the start
;	and the end change a picture: the man's one tile (his head's, or the bottle's beside it) is read from VRAM, patched
;	and sent by the frame's DMA list, then the saved tile sent back. Run from setvideo (a5 = the DMA list) on the vertical
;	rink after PcsBenchFix; an instant replay holds still. Rows 0-4 and 8 of a bench have their own tiles
;	(rinkArt.js), so one man moves alone.

PcsBnRam	equ	PALflag+$C90		;168 bytes (to $D37): the benches' men
PcsBnRnd	equ	PcsBnRam			;long: the benches' own random numbers
PcsBnOK		equ	PcsBnRam+4			;word: 'BN' once PcsBenchFix built the benches
PcsBnHold	equ	PcsBnRam+6			;word: 1 = they were built at the full crest's XIceHold copies
PcsBn		equ	PcsBnRam+8			;two benches (home, visitors) of BnSize:
BnTimer		equ	0					;word: PC ticks to the next step
BnLive		equ	2					;byte: nonzero = an object runs
BnStep		equ	3					;byte
BnLen		equ	4					;byte
BnKind		equ	5					;byte: 0 still, 1 drink, 2 head back, 3 head down
BnMan		equ	6					;byte
BnTick		equ	7					;byte: bench 0's bit 0 flips every frame; bench 1's counts its ticks 0-4
BnChar		equ	8					;word: the VRAM char changed (0 = none)
BnOrig		equ	16					;32 bytes: that char as it was
BnWork		equ	48					;32 bytes: as it is now
BnSize		equ	80

	if	BENCHSTAFF
PcsBnMen	dc.b	1,1,2,3,4,3,2		;(the last man is the backup goalie: his head, under its cap, stays; man 3 turns for him)
	else
PcsBnMen	dc.b	1,1,2,3,4,8,2		;the man of each head turn (the PC's 7, by their row on its bench)
	endif
	even

PcsBenchAnim						;setvideo: a5 = the DMA list (advanced past what this adds)
	cmpi.w	#'BN',(PcsBnOK).w
	bne.s	.r
	btst	#sfhor,(sflags).w		;the vertical rink only
	bne.s	.r
	btst	#sf2replay,(sflags2).w	;an instant replay: still (the game counts one held at its end as playing; Abdul 2026-12-13)
	bne.s	.r
	bchg	#0,(PcsBn+BnTick).w		;a PC tick every two frames
	beq.s	.r
	movem.l	d0-d7/a0-a4/a6,-(sp)
	bsr.w	PcsRomIn
	addq.b	#1,(PcsBn+BnSize+BnTick).w	;the men: the PC's 24 steps a second, so 4 of every 5 of these 30 (the pads keep 30)
	cmpi.b	#5,(PcsBn+BnSize+BnTick).w
	blo.s	.mv
	clr.b	(PcsBn+BnSize+BnTick).w
	bra.s	.gk
.mv	movea.w	#(PcsBn-M68K_RAM),a6
	moveq	#0,d7
	bsr.s	.bench
	lea	BnSize(a6),a6
	moveq	#1,d7
	bsr.s	.bench
.gk
	if	BENCHSTAFF
	bsr.w	PcsGkAnim
	endif
	bsr.w	PcsRomOut
	movem.l	(sp)+,d0-d7/a0-a4/a6
.r	rts
.bench								;a6 = its state, d7 = 0 home / 1 visitors
	subq.w	#1,BnTimer(a6)
	bpl.s	.x
	tst.b	BnLive(a6)
	bne.s	.live
	moveq	#$11,d1					;a new object (the PC's randomd0(11h))
	bsr.w	PcsBnRand
	moveq	#6,d1
	moveq	#0,d2					;still
	moveq	#-1,d3
	tst.w	d0
	beq.s	.set
	moveq	#1,d2					;the drink: the last man
	moveq	#8,d3
	cmpi.w	#1,d0
	beq.s	.set
	moveq	#4,d1					;the sip (16): the same picture, shorter
	cmpi.w	#16,d0
	beq.s	.set
	moveq	#3,d1
	moveq	#2,d2					;2-8 head back, 9-15 head down
	subq.w	#2,d0
	cmpi.w	#7,d0
	blo.s	.m
	moveq	#3,d2
	subq.w	#7,d0
.m	lea	PcsBnMen(pc),a0
	move.b	0(a0,d0.w),d3
.set	move.b	d1,BnLen(a6)
	move.b	d2,BnKind(a6)
	move.b	d3,BnMan(a6)
	move.b	#1,BnStep(a6)
	move.b	#1,BnLive(a6)
	move.w	#$C,BnTimer(a6)
	tst.b	d2
	bne.w	PcsBnShow
.x	rts
.live	move.b	BnStep(a6),d0
	cmp.b	BnLen(a6),d0
	bhs.s	.end
	addq.b	#1,BnStep(a6)
	move.w	#$C,BnTimer(a6)
	rts								;(each object shows one picture all its steps)
.end	clr.b	BnLive(a6)
	moveq	#$7D,d1					;the wait: Crowdlevel's (3E8h / 8)
	bsr.s	PcsBnRand
	move.w	d0,BnTimer(a6)
	move.w	BnChar(a6),d0			;the saved tile back
	beq.s	.x
	clr.w	BnChar(a6)
	lea	BnOrig(a6),a0
	bra.w	PcsBnSend

	if	BENCHSTAFF
;	---- the backup goalies' pads shuffle (AdamCatalyst's goalie: his pads sprite flips between two poses over a cycle of
;	10 frames of 10 game frames, pose B a frame of 0, 3, 8). PcsBenchComp keeps each pads tile in both poses here; on a
;	change of pose each is sent by the frame's DMA list. Both benches together.
PcsGkRam	equ	PALflag+$D50		;420 bytes (to $EF3)
PcsGkPose	equ	PcsGkRam			;word: 0 pose A / 256 pose B (PcsBenchComp builds the bench in pose A)
PcsGkDst	equ	PcsGkRam+2			;long: nonzero = PcsBenchComp writes its tile here (char, 32 bytes), not to VRAM
PcsGkFr		equ	PcsGkRam+6			;byte: the cycle's frame 0-9
PcsGkTk		equ	PcsGkRam+7			;byte: PC ticks into it (5 = 10 game frames)
PcsGkEnd	equ	PcsGkRam+8			;long: after the last tile kept
PcsGkT		equ	PcsGkRam+12			;PcsGkMax tiles of 68 bytes: char, pose A, char, pose B
PcsGkMax	equ	6

PcsGkA	dc.b	0,1,1,0,1,1,1,1,0,1		;each frame's pose (Adam's: frames 0, 3 and 8 the narrow pads)
	even

PcsGkAnim							;from PcsBenchAnim, every PC tick: a5 = the DMA list
	addq.b	#1,(PcsGkTk).w
	cmpi.b	#5,(PcsGkTk).w
	blo.s	.x
	clr.b	(PcsGkTk).w
	moveq	#0,d0
	move.b	(PcsGkFr).w,d0
	addq.b	#1,d0
	cmpi.b	#10,d0
	blo.s	.f
	moveq	#0,d0
.f	move.b	d0,(PcsGkFr).w
	moveq	#0,d1
	move.b	PcsGkA(pc,d0.w),d1
	lsl.w	#8,d1
	cmp.w	(PcsGkPose).w,d1
	beq.s	.x
	move.w	d1,(PcsGkPose).w
	lea	(PcsGkT).w,a1
.t	cmpa.l	(PcsGkEnd).w,a1
	bhs.s	.x
	move.w	(a1),d0
	lea	2(a1),a0
	tst.w	d1
	beq.s	.s
	lea	36(a1),a0
.s	bsr.w	PcsBnSend
	lea	68(a1),a1
	bra.s	.t
.x	rts
	endif

PcsBnRand							;d1 = n -> d0.w = 0 ... n-1 (xorshift 13 / 17 / 5). Uses d2-d3
	move.l	(PcsBnRnd).w,d0
	bne.s	.s
	move.l	#$5EEDBE7C,d0
.s	move.l	d0,d2
	moveq	#13,d3
	lsl.l	d3,d2
	eor.l	d2,d0
	move.l	d0,d2
	moveq	#17,d3
	lsr.l	d3,d2
	eor.l	d2,d0
	move.l	d0,d2
	lsl.l	#5,d2
	eor.l	d2,d0
	move.l	d0,(PcsBnRnd).w
	swap	d0
	andi.l	#$FFFF,d0
	mulu.w	d1,d0
	clr.w	d0
	swap	d0
	rts

PcsBuFr		equ	PALflag+$D38		;word: the stand-up bench men's frame whose PC tiles are in VRAM (0 = the cartridge's)

PcsArenaAnim						;setvideo's jsr AddArenaAnimSprite (a5 = the DMA list, a6 = the sprites, d6 = the
									;link). With the PC benches built (PcsBnOK), arena animations 6 and 7 (the men
									;standing up at the benches: a face-off by the benches, a check into one) are
									;drawn in each bench's template colours (tools/benchup.py): arenaspritelist goes
									;to PcsBuJim (its pieces: PcsBuS) once RunArenaAnim loaded the cartridge's tiles,
									;and each new frame's tiles go from PcsBnup to arenaanimchars on the DMA list
									;(PcsBuL's runs: 44 tiles at most). Then the stock routine draws, the ROM mapped
	move.l	(arenaspritelist).w,d0
	beq.s	.stock
	cmpi.w	#'BN',(PcsBnOK).w
	bne.s	.off
	move.w	(arenaanim).w,d1
	subq.w	#6,d1
	cmpi.w	#1,d1
	bhi.s	.stock					;not 6 or 7
	cmpi.l	#PcsBuJim,d0
	beq.s	.ours
	cmpi.l	#NHLPALogoMap+$32DA,d0
	bne.s	.stock
	clr.w	(PcsBuFr).w				;just loaded: the cartridge's tiles are in VRAM
	move.l	#PcsBuJim,(arenaspritelist).w
.ours	bsr.w	PcsRomIn
	bsr.s	PcsBuLoad
	jsr	(AddArenaAnimSprite).l
	bra.w	PcsRomOut
.off	cmpi.l	#PcsBuJim,d0			;the benches gone mid-animation: RunArenaAnim loads it again
	bne.s	.stock
	clr.l	(arenaspritelist).w
	rts
.stock	jmp	(AddArenaAnimSprite).l

PcsBuLoad							;PcsArenaAnim: the frame's PC tiles onto the DMA list (a5) when it changed and the
									;stock routine draws it (not in a reverse angle replay, an instant replay or the
									;horizontal view)
	move.w	(arenaframe).w,d0
	beq.w	.r
	cmpi.w	#10,d0
	bhi.w	.r
	cmp.w	(PcsBuFr).w,d0
	beq.w	.r
	btst	#4,(sflags4).w
	bne.w	.r
	btst	#sf2replay,(sflags2).w
	bne.w	.r
	btst	#sfhor,(sflags).w
	bne.w	.r
	movem.l	d0-d5/a0-a4,-(sp)
	move.w	d0,(PcsBuFr).w
	move.w	(HomeTeam).w,d0
	moveq	#0,d1
	bsr.w	PcsBuOf
	movea.l	a0,a1					;a1 = the home bench's tiles
	move.w	(VisTeam).w,d0
	moveq	#1,d1
	bsr.w	PcsBuOf
	movea.l	a0,a2					;a2 = the visitors'
	move.w	(PcsBuFr).w,d0
	add.w	d0,d0
	lea	PcsBuL,a3
	lea	0(a3,d0.w),a4
	move.w	2(a4),d1
	lea	0(a3,d1.w),a4			;a4 = the frame's runs' end
	move.w	0(a3,d0.w),d1
	adda.w	d1,a3					;a3 = its runs: side, first tile, count, 0
	move.w	(arenaanimchars).w,d5
	lsl.w	#5,d5					;d5 = the VRAM address
.run	cmpa.l	a4,a3
	bhs.s	.x
	movea.l	a1,a0
	tst.b	(a3)+
	beq.s	.h
	movea.l	a2,a0
.h	moveq	#0,d2
	move.b	(a3)+,d2
	lsl.w	#5,d2
	adda.w	d2,a0
	moveq	#0,d3
	move.b	(a3)+,d3
	addq.w	#1,a3
	lsl.w	#4,d3					;words
	move.l	a0,d1					;a VDP DMA cannot cross a 128 KB block: split there
	move.l	d3,d2
	add.l	d2,d2
	add.l	d1,d2
	subq.l	#1,d2
	eor.l	d1,d2
	andi.l	#$FFFE0000,d2
	beq.s	.one
	move.l	d1,d2
	andi.l	#$1FFFF,d2
	neg.l	d2
	addi.l	#$20000,d2				;bytes to the block's end
	lsr.w	#1,d2
	move.l	a0,(a5)+
	move.w	d2,(a5)+
	move.w	d5,(a5)+
	sub.w	d2,d3
	add.w	d2,d2
	adda.w	d2,a0
	add.w	d2,d5
.one	move.l	a0,(a5)+
	move.w	d3,(a5)+
	move.w	d5,(a5)+
	add.w	d3,d3
	add.w	d3,d5
	bra.s	.run
.x	movem.l	(sp)+,d0-d5/a0-a4
.r	rts

PcsBuOf								;d0 = team, d1 = 0 home / 1 away -> a0 = its template's stand-up men (50 tiles; the
	movem.l	d0-d3/a1-a2,-(sp)		;same template as PcsBoxOf): an SSF2 template's are in its bank at PcsBuBankAt (the
	bsr.w	PcsPick					;side's window, as its players' tiles), a base template's in PcsBnup
	tst.w	d2
	beq.s	.b
	move.l	a2,d1
	andi.l	#$380000,d1
	addi.l	#PcsBuBankAt,d1
	movea.l	d1,a0
	bra.s	.x
.b	lea	PcsTeams+34,a1				;the base template's word
	move.w	d3,d1
	mulu.w	#68,d1
	adda.l	d1,a1
	move.w	(a1),d1
	mulu.w	#50*32,d1
	movea.l	#PcsBnup,a0
	adda.l	d1,a0
.x	movem.l	(sp)+,d0-d3/a1-a2
	rts

PcsBuBankAt	equ	$7D800				;benchup.py BU_BANK_AT (below the face-off block, fo7.py FO_BANK_AT $7E000)

PcsBnSend							;a0 = 32 bytes in RAM, d0 = char: onto the frame's DMA list (a5)
	move.l	a0,(a5)+
	move.w	#16,(a5)+
	lsl.w	#5,d0
	move.w	d0,(a5)+
	rts

PcsBnShow							;a6 = bench, d7 = 0 / 1: the object's picture. Finds the tile (by the man's row and the
									;column: his head's, or for the drink the bottle's), saves it, patches it, sends it
	moveq	#0,d4
	move.b	BnMan(a6),d4
	lsl.w	#3,d4					;bench y = man * 8
	moveq	#0,d5					;column: the head's is the one away from the ice (0 forward, 1 reverse)
	btst	#4,(sflags4).w
	sne	d6						;d6 = $FF reverse
	beq.s	.c
	moveq	#8,d5
.c	cmpi.b	#1,BnKind(a6)
	bne.s	.f
	eori.w	#8,d5					;the bottle: the ice's column
.f	movea.l	#Rinktiles+2,a2
	IF ROSTERRINKS
	lea	(RinkBenchH).l,a3		;(several rosters: each roster's own, in its league)
	ELSE
	lea	RinkBenchH(pc),a3
	ENDIF
	tst.b	d6
	beq.s	.l
	movea.l	#RevRinkTiles+2,a2
	IF ROSTERRINKS
	lea	(RinkBenchHR).l,a3		;(several rosters: each roster's own, in its league)
	ELSE
	lea	RinkBenchHR(pc),a3
	ENDIF
.l	tst.w	d7						;the visitors' list follows the home one
	beq.s	.find
.sk	tst.w	(a3)+
	bmi.s	.find
	addq.w	#4,a3
	bra.s	.sk
.find	move.w	(a3)+,d2
	bmi.w	.no
	movem.w	(a3)+,d0-d1
	cmp.w	d0,d4
	bne.s	.find
	cmp.w	d1,d5
	bne.s	.find
	movea.l	a2,a1					;a1 = the cleared rink tile
	move.w	d2,d0
	lsl.w	#5,d0
	adda.w	d0,a1
	add.w	(rinkvrcset).w,d2		;its char
	if	EXPANSION
	tst.w	(PcsBnHold).w
	beq.s	.v
	move.w	d2,d0
	sub.w	(XIceFirst).w,d0
	bcs.s	.v
	cmp.w	(XIceExtra).w,d0
	bcc.s	.v
	addi.w	#XIceHold,d0
	move.w	d0,d2
.v
	endif
	move.w	d2,BnChar(a6)
	move.w	d2,d0					;read it from VRAM
	lsl.w	#5,d0
	moveq	#0,d1
	move.w	d0,d1
	andi.w	#$3FFF,d1
	swap	d1
	rol.w	#2,d0
	andi.w	#3,d0
	move.w	d0,d1					;VRAM read command
	lea	BnOrig(a6),a0
	move	sr,-(sp)
	move	#$2700,sr
	move.l	d1,(Vctrl).l
	moveq	#15,d0
.rd	move.w	(Vdata).l,(a0)+
	dbf	d0,.rd
	move	(sp)+,sr
	lea	BnOrig(a6),a0			;the work copy
	lea	BnWork(a6),a4
	moveq	#7,d0
.cp	move.l	(a0)+,(a4)+
	dbf	d0,.cp
	move.w	(HomeTeam).w,d0			;this team's man and slot table
	tst.w	d7
	beq.s	.t
	move.w	(VisTeam).w,d0
.t	move.w	d7,d1
	move.l	a5,-(sp)
	bsr.w	PcsLutOf				;a4 = slot table
	bsr.w	PcsBoxOf				;a5 = man chars
	movea.l	a5,a3
	movea.l	(sp)+,a5
	lea	BnWork(a6),a0
	move.b	BnKind(a6),d0
	cmpi.b	#1,d0
	beq.w	PcsBnBottle
	cmpi.b	#2,d0
	beq.w	PcsBnBack
	bra.w	PcsBnDown
.no	clr.w	BnChar(a6)
	rts

;	the man's pixels: PcsBnPx d0 = column, d1 = row of his picture -> d0.w = colour (0 clear); a3 = his chars. Uses d1
PcsBnPx
	cmpi.w	#32,d1
	bhs.s	.z
	lsl.w	#2,d1
	move.w	d0,-(sp)
	andi.w	#8,d0
	lsl.w	#4,d0
	add.w	d0,d1
	move.w	(sp),d0
	andi.w	#7,d0
	lsr.w	#1,d0
	add.w	d0,d1
	move.b	0(a3,d1.w),d1
	btst	#0,1(sp)
	bne.s	.lo
	lsr.b	#4,d1
.lo	addq.w	#2,sp
	moveq	#15,d0
	and.w	d1,d0
	rts
.z	moveq	#0,d0
	rts
;	PcsBnPut: d0 = colour, d2 = x, d3 = y in the work tile (a0). Uses d1
PcsBnPut
	move.w	d3,d1
	lsl.w	#2,d1
	move.w	d2,-(sp)
	lsr.w	#1,d2
	add.w	d2,d1
	move.w	(sp)+,d2
	btst	#0,d2
	bne.s	.lo
	andi.b	#$0F,0(a0,d1.w)
	lsl.b	#4,d0
	or.b	d0,0(a0,d1.w)
	lsr.b	#4,d0
	rts
.lo	andi.b	#$F0,0(a0,d1.w)
	or.b	d0,0(a0,d1.w)
	rts
;	PcsBnTx: d0 = his picture's column -> d2 = x in his head's tile (forward: mirrored, 15 - c; reverse: c - 8)
PcsBnTx
	move.w	d0,d2
	tst.b	d6
	bne.s	.r
	neg.w	d2
	addi.w	#15,d2
	rts
.r	subq.w	#8,d2
	rts

PcsBnBack							;the head turned back (the PC's 101): his head (rows 2-7, columns 8-12) mirrored in place
	moveq	#2,d3
.y	moveq	#8,d5
.x	moveq	#20,d0
	sub.w	d5,d0
	move.w	d3,d1
	bsr.w	PcsBnPx
	tst.w	d0
	beq.s	.n
	move.w	d0,d4
	move.w	d5,d0
	bsr.w	PcsBnTx
	move.w	d4,d0
	bsr.s	PcsBnPut
.n	addq.w	#1,d5
	cmpi.w	#13,d5
	bne.s	.x
	addq.w	#1,d3
	cmpi.w	#8,d3
	bne.s	.y
	bra.w	PcsBnGo

PcsBnDown							;the head lowered (the PC's 102): rows 3-7 from 2-6; what it leaves open shows what is
	moveq	#7,d3					;behind (the men above him, else the bench); the top man keeps his first row
.y	moveq	#8,d5
.x	move.w	d5,d0
	move.w	d3,d1
	subq.w	#1,d1
	bsr.w	PcsBnPx					;the new pixel
	move.w	d0,d4
	bne.s	.put
	move.w	d5,d0
	move.w	d3,d1
	bsr.w	PcsBnPx					;open where he was: behind him
	tst.w	d0
	beq.s	.n
	cmpi.w	#2,d3
	bne.s	.b
	tst.b	BnMan(a6)
	beq.s	.n						;(the top man: his first row stays)
.b	bsr.w	PcsBnBehind
.put	move.w	d5,d0
	bsr.w	PcsBnTx
	move.w	d4,d0
	bsr.w	PcsBnPut
.n	addq.w	#1,d5
	cmpi.w	#13,d5
	bne.s	.x
	subq.w	#1,d3
	cmpi.w	#2,d3
	bhs.s	.y
	bra.w	PcsBnGo
PcsBnBehind							;d5 = column, d3 = row of his picture -> d4 = the colour behind: the men above (their
	moveq	#0,d4					;rows 8, 16, 24 lower), else the cleared rink tile (a1) through the slot table (a4)
	move.b	BnMan(a6),d4
	moveq	#8,d1
.m	subq.w	#1,d4
	bmi.s	.bg
	move.w	d5,d0
	move.w	d1,-(sp)
	add.w	d3,d1
	bsr.w	PcsBnPx
	move.w	(sp)+,d1
	addq.w	#8,d1
	tst.w	d0
	beq.s	.m
	move.w	d0,d4
	rts
.bg	move.w	d5,d0
	bsr.w	PcsBnTx					;the rink tile's pixel at x d2, y d3
	move.w	d3,d1
	lsl.w	#2,d1
	move.w	d2,d0
	lsr.w	#1,d0
	add.w	d0,d1
	move.b	0(a1,d1.w),d1
	btst	#0,d2
	bne.s	.lo
	lsr.b	#4,d1
.lo	andi.w	#15,d1
	move.b	0(a4,d1.w),d4
	andi.w	#15,d4
	rts

PcsBnBottle							;the drink (the PC's 103, the bottle at his mouth): its pixels beside his head in the
	lea	PcsBnBot(pc),a2			;team's lightest colour
	movea.w	#(palfadenew+$40-M68K_RAM),a3
	tst.w	d7
	beq.s	.p
	lea	32(a3),a3
.p	moveq	#2,d0					;the lightest slot (words: slot * 2)
	moveq	#-1,d4
	moveq	#0,d5
.c	move.w	0(a3,d0.w),d1			;(words: slot * 2)
	move.w	d1,d2
	andi.w	#$E,d2
	move.w	d1,d3
	lsr.w	#4,d3
	andi.w	#$E,d3
	add.w	d3,d2
	lsr.w	#8,d1
	andi.w	#$E,d1
	add.w	d1,d2
	cmp.w	d5,d2
	blo.s	.nx
	move.w	d2,d5
	move.w	d0,d4
.nx	addq.w	#2,d0
	cmpi.w	#32,d0
	blo.s	.c
	lsr.w	#1,d4
.b	move.b	(a2)+,d0				;the bottle's pixels: column, row of his picture
	bmi.s	PcsBnGo
	move.b	(a2)+,d3
	ext.w	d0
	ext.w	d3
	move.w	d0,d2					;x in the ice's tile: forward c - 8, reverse 15 - c
	subq.w	#8,d2
	tst.b	d6
	beq.s	.k
	moveq	#15,d2
	sub.w	d0,d2
.k	move.w	d4,d0
	bsr.w	PcsBnPut
	bra.s	.b
PcsBnBot	dc.b	13,3,14,3,11,4,12,4,13,4,14,4,8,5,11,5,12,5,14,5,8,6,9,6,9,7,10,7,-1
	even

PcsBnGo								;the work tile onto the DMA list
	lea	BnWork(a6),a0
	move.w	BnChar(a6),d0
	bra.w	PcsBnSend

PcsBoxOf							;d0 = team, d1 = 0 home / 1 away -> a5 = its template's box men (side view first)
	movem.l	d0-d3/a0-a2,-(sp)
	bsr.w	PcsPick					;d2 = bank (0 = base template), d3 = jersey
	lea	PcsTeams,a1
	move.w	d3,d1
	mulu.w	#68,d1
	adda.l	d1,a1
	tst.w	d2
	bne.s	.f
	lea	34(a1),a1				;the base template's word
.f	move.w	(a1),d1					;template number
	mulu.w	#14*32,d1
	movea.l	#PcsBox,a5
	adda.l	d1,a5
	movem.l	(sp)+,d0-d3/a0-a2
	rts

PcsBenchRun							;a3 = tile list (-1 ends), a2 = the rink's tiles, a1 = nibble table, d6 = 1: chars the
.l	move.w	(a3)+,d2				;full crest overwrote go to their copy at XIceHold
	bmi.s	.x
	movea.l	a2,a0
	move.w	d2,d3
	lsl.w	#5,d3
	adda.w	d3,a0
	add.w	(rinkvrcset).w,d2
	if	EXPANSION
	tst.w	d6
	beq.s	.v
	move.w	d2,d3
	sub.w	(XIceFirst).w,d3
	bcs.s	.v
	cmp.w	(XIceExtra).w,d3
	bcc.s	.v
	addi.w	#XIceHold,d3
	move.w	d3,d2
.v
	endif
	move.w	d2,d1
	lsl.w	#5,d1
	moveq	#16,d0
	jsr	(remap).l
	bra.s	.l
.x	rts

PcsBenchD	dc.w	267,-1
	IF ROSTERRINKS
	include	expansion\league_bench.asm	;(several rosters: each roster's rink's bench tiles, in its league: getLeague.js)
	ELSE
	include	..\Extracted\NHL94\Graphics\RinkBench.asm
	ENDIF

PcsFoMax	equ	192				;(PcsFoLoad: the close-up's tiles it marks, 179 in the cartridge)
PcsFoTab							;-> a1 = the home/visitor pair's joint slot table in PcsFoLut (8 byte nibble table)
	movem.l	d0-d3/a0/a2,-(sp)
	move.w	(VisTeam).w,d0
	moveq	#1,d1
	bsr.w	PcsPick
	tst.w	d2
	seq	d3
	andi.w	#1,d3					;1 = the visitors on their base template
	move.w	d3,-(sp)
	move.w	(HomeTeam).w,d0
	moveq	#0,d1
	bsr.w	PcsPick
	move.w	(sp)+,d3
	tst.w	d2
	bne.s	.hf
	addq.w	#2,d3					;home on its base template
.hf	move.w	(HomeTeam).w,d0
	mulu.w	#PcsNumTeams,d0
	add.w	(VisTeam).w,d0
	movea.l	#PcsFoLut,a1
	moveq	#0,d1
	move.b	(a1,d0.w),d1			;the pair's group
	lsl.w	#2,d1
	add.w	d3,d1
	lsl.w	#3,d1
	movea.l	#PcsFoGrp,a1
	adda.w	d1,a1
	movem.l	(sp)+,d0-d3/a0/a2
	rts

PcsFoLoad							;the face-off close-up's player tiles (FaceOffSprites+8 at d4): one copy, drawn in line 2
									;(home) and line 3 (visitors), so through the pair's joint slot table (PcsFoLut: best for
									;both palettes). The referee and the puck (frames 7-10, lines 1 and 0) keep the cartridge's
									;colours: the pair's slots are not theirs (the table's 14 -> 7 turned his skin black).
									;The native port does the same (NHL94Genesis-C-Port mods/pcsprites/pcsprites.c fo_referee)
	bsr.w	PcsRomIn
	move.w	d4,-(sp)				;the first char
	jsr	(DecompressGraphicsPlain).l	;all the tiles as the cartridge has them (d4 past the last)
	movem.l	d0-d7/a0-a3,-(sp)
	lea	-(PcsFoMax+32+256)(sp),sp	;a mark a tile, then a tile's buffer, then a byte table
	movea.l	sp,a3
	movea.l	a3,a0
	moveq	#PcsFoMax/4-1,d0
.c	clr.l	(a0)+
	dbf	d0,.c
	movea.l	#FaceOffSprites,a2
	move.w	8(a2),d6
	andi.w	#$7FFF,d6				;d6 = tiles
	cmpi.w	#PcsFoMax,d6
	bls.s	.nt
	move.w	#PcsFoMax,d6			;(more than the cartridge's 179: the rest left as they are)
.nt	adda.l	jimdata(a2),a2			;the frame table
	moveq	#7,d0					;frames 7-10: mark their tiles
.f	move.w	d0,d1
	add.w	d1,d1
	move.w	0(a2,d1.w),d2			;the frame's first piece
	move.w	2(a2,d1.w),d3			;the next frame's
.p	move.w	d2,d1
	addq.w	#8,d1
	cmp.w	d3,d1
	bhi.s	.nf
	lea	0(a2,d2.w),a0
	move.w	4(a0),d7
	andi.w	#$7FF,d7				;its first tile
	moveq	#0,d1
	move.b	7(a0),d1				;its size: (w+1) x (h+1) tiles
	move.w	d1,d4
	lsr.w	#2,d4
	andi.w	#3,d4
	addq.w	#1,d4
	andi.w	#3,d1
	addq.w	#1,d1
	mulu.w	d1,d4
	subq.w	#1,d4
.t	cmp.w	d6,d7
	bcc.s	.tn
	st	0(a3,d7.w)
.tn	addq.w	#1,d7
	dbf	d4,.t
	addq.w	#8,d2
	bra.s	.p
.nf	addq.w	#1,d0
	cmpi.w	#10,d0
	bls.s	.f
	bsr.w	PcsFoTab				;a1 = the pair's table
	lea	PcsFoMax+32(a3),a2		;a2 = it as a byte table: two pixels a look (the cartridge's remap takes one
	moveq	#0,d0					;pixel at a time: about 7 frames for the 179 tiles, this about 2)
.lb	move.w	d0,d1					;the high pixel: colour / 2 = byte / 32, its low nibble when the colour is odd
	lsr.w	#5,d1
	move.b	0(a1,d1.w),d2
	btst	#4,d0
	bne.s	.lh
	lsr.b	#4,d2
.lh	andi.b	#15,d2
	lsl.b	#4,d2
	move.w	d0,d1					;the low pixel
	andi.w	#$E,d1
	lsr.w	#1,d1
	move.b	0(a1,d1.w),d3
	btst	#0,d0
	bne.s	.ll
	lsr.b	#4,d3
.ll	andi.b	#15,d3
	or.b	d3,d2
	move.b	d2,0(a2,d0.w)
	addq.w	#1,d0
	cmpi.w	#256,d0
	bne.s	.lb
	moveq	#0,d7					;each unmarked tile: read back, through the table, written back
.r	cmp.w	d6,d7
	bcc.s	.x
	tst.b	0(a3,d7.w)
	bne.s	.s
	moveq	#0,d1
	move.w	PcsFoMax+32+256+12*4(a3),d1
	add.w	d7,d1
	lsl.w	#5,d1					;its VRAM address
	moveq	#0,d0
	move.w	d1,d0
	andi.w	#$3FFF,d0
	swap	d0
	move.w	d1,d2
	rol.w	#2,d2
	andi.w	#3,d2
	move.w	d2,d0					;VRAM read command
	lea	PcsFoMax(a3),a0
	move	sr,-(sp)
	move	#$2700,sr
	move.w	#$8F02,(Vctrl).l
	move.l	d0,(Vctrl).l
	moveq	#7,d0
.rd	move.l	(Vdata).l,(a0)+
	dbf	d0,.rd
	lea	PcsFoMax(a3),a1
	moveq	#0,d0
	moveq	#31,d2
.mp	move.b	(a1),d0
	move.b	0(a2,d0.w),(a1)+
	dbf	d2,.mp
	moveq	#0,d0
	move.w	d1,d0
	jsr	(Vmaddr).l				;a0 = Vdata
	lea	PcsFoMax(a3),a1
	moveq	#7,d0
.wr	move.l	(a1)+,(a0)
	dbf	d0,.wr
	move	(sp)+,sr
.s	addq.w	#1,d7
	bra.s	.r
.x	lea	PcsFoMax+32+256(sp),sp
	movem.l	(sp)+,d0-d7/a0-a3
	addq.l	#2,sp
	if	PCSFO
	jsr	(PcsFoInit).l			;the pcsfaceoff mod: each taker's tiles in his own template (from the next frame)
	endif
	bra.w	PcsRomOut

;	---- the penalty box men (crowd frames 1Ah-1Fh side view, 39h-3Eh front view on the penalty screens): the PC-style
;	pictures (NHL94Genesis-C-Port mods/pc-sprite-gaps XBOX.PPV) in each team's template, the front view with the
;	jersey's crest. Home at PcsBoxVram (side 0-7, front 8-13), visitors 14 chars later: VRAM $D000-$D37F
;	(chars $680-$69B), under plane B on the rink screens. The full-circle crest's copied rink tiles start at $69C.

PcsBoxVram	equ	$680

PcsBoxLoad							;both teams' box men into VRAM (setplayercolors, ReloadCrowdTiles)
	bsr.w	PcsRomIn
	movem.l	d0-d6/a0-a4,-(sp)
	move.w	(disflags).w,-(sp)
	bset	#dfng,(disflags).w
	move.w	#PcsBoxVram*32,d0
	jsr	(Vmaddr).l				;a0 = Vdata
	move.w	(HomeTeam).w,d0
	moveq	#0,d1
	bsr.s	.team
	move.w	(VisTeam).w,d0
	moveq	#1,d1
	bsr.s	.team
	move.w	(sp)+,(disflags).w
	movem.l	(sp)+,d0-d6/a0-a4
	bra.w	PcsRomOut
.team								;d0 = team, d1 = 0 home / 1 away; a0 = Vdata (kept)
	move.l	a0,-(sp)
	bsr.w	PcsPick					;d2 = bank (0 = base template), d3 = jersey
	bsr.w	PcsCLutOf
	movea.l	a1,a4					;a4 = its crest cell -> slot table
	lea	PcsTeams,a1
	move.w	d3,d1
	mulu.w	#68,d1
	adda.l	d1,a1
	tst.w	d2
	bne.s	.f
	lea	34(a1),a1				;the base template's word
.f	move.w	(a1),d1					;template number
	mulu.w	#14*32,d1
	movea.l	#PcsBox,a1
	adda.l	d1,a1
	movea.l	(sp)+,a0
	moveq	#8*8-1,d1				;side view: 8 chars as they are
.s	move.l	(a1)+,(a0)
	dbf	d1,.s
	movea.l	#PcsBoxC,a2				;front view: 6 chars, the crest's pixels through the jersey's table
	moveq	#6*16-1,d1
.w	move.w	(a1)+,d4
	moveq	#3,d5
.p	rol.w	#4,d4					;each pixel, left first, into the low nibble
	moveq	#0,d6
	move.b	(a2)+,d6
	beq.s	.k
	andi.w	#$FFF0,d4
	or.b	0(a4,d6.w),d4
.k	dbf	d5,.p
	move.w	d4,(a0)
	dbf	d1,.w
	rts

PcsCrowdReload						;ReloadCrowdTiles: the crowd tiles, then the box men's
	move.w	(crowdvrcset).w,d4
	movea.l	#CrowdSprites+8,a2
	jsr	(DecompressGraphicsPlain).l
	bra.w	PcsBoxLoad

PcsCrowdFr							;showcrowd, for 'add.w d0,d0 / movea.l a1,a0 / move.w 2(a0,d0.w),d1': d0 = frame;
									;the box men's frames from PcsBoxFT (one piece each, PC-style), others the cartridge's
	movea.l	a1,a0
	cmpi.w	#$1A,d0
	blo.s	.c
	cmpi.w	#$1F,d0
	bls.s	.b
	cmpi.w	#$39,d0
	blo.s	.c
	cmpi.w	#$3E,d0
	bhi.s	.c
.b	movea.l	#PcsBoxFT,a0
.c	add.w	d0,d0
	move.w	2(a0,d0.w),d1
	rts

PcsCrowdTile						;showcrowd, for 'andi.w #$F800,d5 / add.w seTile(a0),d5 / add.w (crowdvrcset).w,d5':
									;d5 = the piece's attribute word. A tile word with bit 15 set is a box man's char
	andi.w	#$F800,d5
	move.w	d0,-(sp)
	move.w	seTile(a0),d0
	bpl.s	.c
	andi.w	#$7FF,d0
	addi.w	#PcsBoxVram,d0
	bra.s	.a
.c	add.w	(crowdvrcset).w,d0
.a	add.w	d0,d5
	move.w	(sp)+,d0
	rts

PcsBoxFT							;Crowd.anim-shaped frame table with only the box men's frames (output/pcs, made from
	incbin	..\output\pcs\pcscrowd.bin	;the cartridge's Crowd.anim by the data scripts)
	even

;	---- addframe2

PcsFrameTable						;addframe2, for 'add.w d4,d4': a2 = the frame list (the cartridge's, or the fight
									;mod's), d4 = frame. A player of a team with a template: a2 = its table and d4 its
									;number there. Then d4 doubled. Uses d5 / a1 (free here). The fight's gloves on the ice
									;(glovestruct, palette line 2) are drawn from the home team's template too
	movea.w	a3,a1
	cmpa.w	#(glovestruct-M68K_RAM),a1
	beq.s	.gl
	cmpa.w	#(SortCords-M68K_RAM),a1
	blo.s	.x
	cmpa.w	#(SortCords+12*SCstruct-M68K_RAM),a1
	bhs.s	.x
	cmpa.w	#(SortCords+6*SCstruct-M68K_RAM),a1
	bhs.s	.v
.gl	move.l	(PcsTblH).w,d5
	bra.s	.h
.v	move.l	(PcsTblV).w,d5
.h	beq.s	.x
	cmpa.l	(PcsCartFL).w,a2
	beq.s	.s
	cmpi.w	#PcsFightInj,d4			;the fight mod's: 1-24 = 353-376 (1 the gloves on the ice), from 25 = 845 on
	bhs.s	.i
	addi.w	#352,d4
	bra.s	.s
.i	addi.w	#845-PcsFightInj,d4
.s	movea.l	d5,a2
	if	PcsTabHigh=0
	cmpa.l	#$200000,a2				;a base template's tables sit below 2 MB here: no mapping needed
	blo.s	.x
	endif
	tst.b	(PcsAF2).w				;the template's tables may sit past 2 MB: the ROM, until addframe2 ends
	bne.s	.x						;(already: this addframe2's, or PcsSetSort's for all 16 objects)
	st	(PcsAF2).w
	addq.b	#1,(MapRomWanted).w		;PcsRomIn, inline (every player's addframe2)
	PcsMapRom
.x	add.w	d4,d4
	rts
PcsTileFix							;addframe2, for 'asl.w #4,d4': d2 = the piece's tile address, from the template
									;when a2 (the piece) is in a template's table
	asl.w	#4,d4
	cmpi.w	#$C000,seTile(a2)		;a crest piece (only in the templates' tables): its tile is built in RAM
	bhs.s	.crest
	cmpa.l	#$300000,a2
	bhs.s	.bank
	cmpa.l	#PcsGeom,a2
	blo.s	.x
	cmpa.l	#PcsGeomEnd,a2
	bhs.s	.x
	move.l	a0,-(sp)
	move.l	a2,d2					;the piece's number = (a2 - the first piece) / 8: its list word
	subi.l	#PcsGeom,d2
	sub.w	(PcsGeom).l,d2
	lsr.l	#2,d2
	movea.w	a3,a0
	cmpa.w	#(glovestruct-M68K_RAM),a0
	beq.s	.lh						;(the gloves on the ice: the home template's, as PcsFrameTable)
	cmpa.w	#(SortCords+6*SCstruct-M68K_RAM),a0
	bhs.s	.lv
.lh	movea.l	(PcsLstH).w,a0
	bra.s	.l
.lv	movea.l	(PcsLstV).w,a0
.l	adda.l	d2,a0
	moveq	#0,d2
	move.w	(a0),d2					;tile in the pool
	lsl.l	#5,d2
	addi.l	#PcsPool,d2
	movea.l	(sp)+,a0
.x	rts
.bank								;a table in an SSF2 bank: tiles counted from the bank's start
	move.l	d0,-(sp)
	moveq	#0,d2
	move.w	seTile(a2),d2
	lsl.l	#5,d2
	move.l	a2,d0
	andi.l	#$380000,d0
	add.l	d0,d2
	move.l	(sp)+,d0
	rts

.crest								;the frame's crest map through the jersey's cell table (cell + 1 -> colour slot): the
									;tile cleared, then its non-clear bytes (PcsCrest: byte 0-31, left, right cell + 1; $FF)
	movem.l	d0-d1/a0-a1/a4,-(sp)
	move.w	seTile(a2),d2
	andi.w	#$3FFF,d2
	add.w	d2,d2
	lea	PcsCrest,a0
	adda.w	0(a0,d2.w),a0
	move.w	a3,d0
	subi.w	#(SortCords-M68K_RAM),d0
	movea.l	(PcsCLutH).w,a4
	cmpi.w	#6*SCstruct,d0
	blo.s	.ch
	movea.l	(PcsCLutV).w,a4
.ch	lsr.w	#scsize-5,d0			;the player's 32 bytes in PcsCrestBuf
	movea.w	#(PcsCrestBuf-M68K_RAM),a1
	adda.w	d0,a1
	moveq	#0,d0
	move.l	d0,(a1)
	move.l	d0,4(a1)
	move.l	d0,8(a1)
	move.l	d0,12(a1)
	move.l	d0,16(a1)
	move.l	d0,20(a1)
	move.l	d0,24(a1)
	move.l	d0,28(a1)
	moveq	#0,d1
	bra.s	.cn
.cb	move.b	(a0)+,d0
	move.b	0(a4,d0.w),d2
	lsl.b	#4,d2
	move.b	(a0)+,d0
	or.b	0(a4,d0.w),d2
	move.b	d2,0(a1,d1.w)
.cn	move.b	(a0)+,d1
	bpl.s	.cb
	move.l	a1,d2					;the DMA's source
	movem.l	(sp)+,d0-d1/a0-a1/a4
	rts

;	---- the controller setup's jersey selector (season mod's screen, when this mod is in: PCSPRITES). Visitors on the
;	left (their banner at x 3), home on the right (x $1A); each side's skater (frame PcsJFrame in the jersey) at the
;	screen edge (NHL 95 PC's anthem skater) in line 2 (home) / 3 (visitors), the jersey's name on row 9 under the banner between yellow arrows

PcsJsReset							;the start of each game's controller setup (SetContTeams), in every Play Mode: no jersey
									;picked, so the selector opens on home and away (a pick never carries into the next game)
	clr.l	(PcsJTeam).w
	rts

PcsJsStart							;the screen is set up: first choices, the white font, both sides (code past 2 MB)
	bsr.w	PcsRomIn
	jsr	(PcsJsStartH).l
	bra.w	PcsRomOut

PcsJsStep							;d1 = side (0 home, 1 visitors), d0 = +1 / -1: that side's next / previous jersey
	bsr.w	PcsRomIn
	jsr	(PcsJsStepH).l
	bra.w	PcsRomOut

PcsJsEnd							;leaving the screen: no skaters
	movem.l	d0/a0,-(sp)
	move.w	(disflags).w,-(sp)
	bset	#dfng,(disflags).w
	move.w	(VSPRITES).w,d0
	jsr	(Vmaddr).l
	clr.l	(a0)
	clr.l	(a0)
	move.w	(sp)+,(disflags).w
	movem.l	(sp)+,d0/a0
	rts

PcsRomIn							;the ROM at $200000 for the main code (the tables may sit past 2 MB). Interrupts stay
									;on: VBlank maps the backup RAM back only when nobody wants the ROM. Keeps all
	addq.b	#1,(MapRomWanted).w
	PcsMapRom
	rts
PcsRomOut							;the backup RAM back when no other reader wants the ROM. Keeps all but the flags
	subq.b	#1,(MapRomWanted).w
	bne.s	.r
	tst.b	(SramWanted).w		;the save RAM back only if the main code wants it (savemap94.asm)
	beq.s	.r
	move.b	#1,(PcsMapper).l
.r	rts

PcsSetSort							;setsortcords, in place of its first two lines (jmp): the stock loop (addframe for
									;the 16 objects in OOlist order), with the ROM mapped once around it for the players'
									;addframe2 (PcsAF2 = 1: PcsFrameTable and PcsAF2Exit leave the mapping alone)
	if	PcsTabHigh
	move.b	#1,(PcsAF2).w
	addq.b	#1,(MapRomWanted).w
	PcsMapRom
	endif
	movea.w	#(OOlist-M68K_RAM),a4
	move.w	#$F,d0
.top	clr.w	d1
	move.b	(a4)+,d1
	asl.w	#6,d1
	movea.w	#(SortCords-M68K_RAM),a3
	adda.w	d1,a3
	jsr	(addframe).l
	dbf	d0,.top
	if	PcsTabHigh
	clr.b	(PcsAF2).w
	subq.b	#1,(MapRomWanted).w
	bne.s	.r
	tst.b	(SramWanted).w		;the save RAM back only if the main code wants it (savemap94.asm)
	beq.s	.r
	move.b	#1,(PcsMapper).l
.r
	endif
	rts

PcsAF2Exit							;addframe2's end, in place of 'move.w (sp)+,attribute(a3) / rts': the backup RAM back
									;if PcsFrameTable mapped the ROM
	tst.b	(PcsAF2).w
	bpl.s	.r						;0: not mapped; 1: PcsSetSort's (it maps the backup RAM back after the loop)
	clr.b	(PcsAF2).w
	subq.b	#1,(MapRomWanted).w		;PcsRomOut, inline
	bne.s	.r
	tst.b	(SramWanted).w		;the save RAM back only if the main code wants it (savemap94.asm)
	beq.s	.r
	move.b	#1,(PcsMapper).l
.r	move.w	(sp)+,attribute(a3)
	rts

PcsDoDMAlist						;dodmalist with the ROM past 2 MB mapped in (the pool sits there)
	cmpi.l	#$200000,(PcsRomEnd).w
	blo.s	.small
	move	sr,-(sp)
	move	#$2700,sr
	addq.b	#1,(MapRomWanted).w
	PcsMapRom
	if	PCSFO
	jsr	(PcsFoDma).l			;the pcsfaceoff mod's DMA list (sent with SSF2 windows 6 and 7 home)
	endif
	jsr	(dodmalist_0).l
	subq.b	#1,(MapRomWanted).w		;the save RAM back only if the main code wants it and no other reader the ROM
	bne.s	.k
	tst.b	(SramWanted).w
	beq.s	.k
	move.b	#1,(PcsMapper).l
.k	move	(sp)+,sr
	rts
.small
	jmp	(dodmalist_0).l

	if	PcsTabHigh=0				;the tables: here, or with the pool past 2 MB (pcspool.asm) when the code
	include	pcsprites\pcstables.asm	;must leave room below 2 MB (PcsTabHigh, pcsnum.inc: a league cartridge)
	endif
