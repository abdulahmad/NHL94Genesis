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
PcsFightInj	equ	24					;the fight mod's Fight93Inj (its first bleeding frame)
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
;	many). The controller setup's selector (PcsJsStart ...) picks one for each side, kept with its team in PcsJTeam.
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

PcsNibH		equ	PALflag+$6F0		;8 bytes: the home slot table as DecompressGraphics' nibble remap table
PcsNibV		equ	PALflag+$6F8		;8 bytes: the visitors'
PcsNib								;d0 = team, d1 = 0 home / 1 away, a1 = 8 bytes: its slot table packed as a remap table
	movem.l	d0-d2/a1/a4,-(sp)
	bsr.w	PcsLutOf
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
	movem.l	d0-d7/a0-a5,-(sp)
	moveq	#0,d6					;no crest hold copies
	bra.s	PcsBenchGo
PcsBenchFixHold						;the same for the full-circle crest (expansion XLoadHomeTeamGfx), after XIceFree: a
	movem.l	d0-d7/a0-a5,-(sp)		;bench tile the crest overwrites lives on at its copy at char XIceHold
	moveq	#1,d6
PcsBenchGo
	move.w	(disflags).w,-(sp)
	bset	#dfng,(disflags).w
	movea.l	#Rinktiles+2,a2
	lea	RinkBenchH(pc),a3
	moveq	#-1,d7					;forward rink: the men mirrored (x from the right)
	btst	#4,(sflags4).w			;reverse angle replay: the reverse rink's tiles
	beq.s	.t
	movea.l	#RevRinkTiles+2,a2
	lea	RinkBenchHR(pc),a3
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
	move.w	d0,d3
	moveq	#0,d5
	moveq	#7,d4
.pix	move.w	d2,d1					;k = the lowest man here (by / 8, at most 8)
	lsr.w	#3,d1
	cmpi.w	#8,d1
	bls.s	.k
	moveq	#8,d1
.k	move.w	d1,d0					;man y = by - 8k
	lsl.w	#3,d0
	neg.w	d0
	add.w	d2,d0
	cmpi.w	#32,d0
	bhs.s	.bg						;(above this man: so are all higher ones)
	move.w	d1,-(sp)
	lsl.w	#2,d0					;man y * 4 + (x & 8) * 16 + (x & 7) / 2: his chars go down, then across
	move.w	d3,d1
	andi.w	#8,d1
	lsl.w	#4,d1
	add.w	d1,d0
	move.w	d3,d1
	andi.w	#7,d1
	lsr.w	#1,d1
	add.w	d1,d0
	move.b	0(a5,d0.w),d0
	btst	#0,d3
	bne.s	.lo
	lsr.b	#4,d0
.lo	andi.w	#15,d0
	move.w	(sp)+,d1
	tst.w	d0
	bne.s	.got
	subq.w	#1,d1
	bpl.s	.k
.bg	moveq	#7,d0					;no man: the cleared tile's pixel through the slot table
	sub.w	d4,d0
	move.w	d0,d1
	lsr.w	#1,d1
	move.b	0(a0,d1.w),d1
	btst	#0,d0
	bne.s	.bl
	lsr.b	#4,d1
.bl	andi.w	#15,d1
	move.b	0(a4,d1.w),d0
	andi.w	#15,d0
.got	lsl.l	#4,d5
	or.b	d0,d5
	add.w	d7,d3
	dbf	d4,.pix
	move.l	d5,(a1)+
	addq.w	#4,a0
	addq.w	#1,d2
	move.l	a1,d0
	sub.l	sp,d0
	cmpi.w	#34,d0
	bne.w	.row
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
	include	..\Extracted\NHL94\Graphics\RinkBench.asm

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
									;both palettes)
	bsr.w	PcsRomIn
	move.l	a1,-(sp)
	bsr.w	PcsFoTab
	move.l	a1,(remapTablePtr).w
	movea.l	(sp)+,a1
	jsr	(DecompressGraphics).l
	clr.l	(remapTablePtr).w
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
									;number there. Then d4 doubled. Uses d5 / a1 (free here)
	movea.w	a3,a1
	cmpa.w	#(SortCords-M68K_RAM),a1
	blo.s	.x
	cmpa.w	#(SortCords+12*SCstruct-M68K_RAM),a1
	bhs.s	.x
	cmpa.w	#(SortCords+6*SCstruct-M68K_RAM),a1
	bhs.s	.v
	move.l	(PcsTblH).w,d5
	bra.s	.h
.v	move.l	(PcsTblV).w,d5
.h	beq.s	.x
	cmpa.l	(PcsCartFL).w,a2
	beq.s	.s
	cmpi.w	#PcsFightInj,d4			;the fight mod's: 1-23 = 354-376, from 24 = 845 on
	bhs.s	.i
	addi.w	#353,d4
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
	cmpa.w	#(SortCords+6*SCstruct-M68K_RAM),a0
	bhs.s	.lv
	movea.l	(PcsLstH).w,a0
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
