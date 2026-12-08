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
PcsJTeam	equ	PALflag+$8B0		;2 words: the home / visitors team + 1 a jersey choice was made for (0 = none: each side
									;wears its own jersey). Cleared at boot (RAM past PALflag is not cleared at Begin)
PcsJSel		equ	PALflag+$8B4		;2 words: that side's jersey: 0 home, 1 away, 2 on = the team's alternates
PcsJBuf		equ	PALflag+$8B8		;String: the selector's name line (length word + 28 bytes)
PcsJFont	equ	$4E0				;controller setup: the white small font (line 1 colour 13, black shade)
PcsJChars	equ	$540				;controller setup: the home skater's chars, the visitors' 32 later
PcsJFrame	equ	21					;the skater shown: SPAglide facing the viewer (the anthem's)
PcsCrestBuf	equ	PALflag+$700		;12 x 32 bytes: each player's crest tile (built at a frame change, sent by DMA)
MapRomWanted	=	lognametext		;byte: how many of the main code's reads want the ROM at $200000 (an unused stock
									;variable, cleared at Begin): VBlank code that maps the backup RAM back (organ,
									;PcsDoDMAlist) leaves the ROM mapped while it is nonzero
PcsAF2		=	lognametext+1		;byte: addframe2 has the ROM mapped (PcsFrameTable -> PcsAF2Exit)
PcsFightInj	equ	24					;the fight mod's Fight93Inj (its first bleeding frame)
	include	..\output\pcs\pcsnum.inc		;PcsNumBase: the base templates (7, or 4 for a cart shared with other mods)
PcsNumExtra	equ	12					;SSF2 templates

;	---- boot: find the SSF2 banks and say what was found

PcsDetect							;PcsBanks / PcsMapOK. Interrupts are off (Begin)
	movem.l	d0-d2/a0-a1,-(sp)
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
	move.w	d1,(PcsBanks).w
.nomap
	move.b	#7,(PcsWin7).l			;identity again
	move.b	#6,(PcsWin6).l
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
	bsr.w	PcsExtra
	cmpi.w	#PcsNumExtra,d0
	beq.s	.full
	move.l	#PcsHelp,(PALflag+$994).w	;not every template reachable: bootinfo adds PcsHelp's page
	move.l	#'PAGE',(PALflag+$990).w
.full
	movem.l	(sp)+,d0-d7/a0-a6
	rts

PcsCheck							;the cartridge check rows of the boot page (rows 13-23; bootinfo set the screen up)
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,5,13,'SSF2 MAPPER ..........'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,5,15,'ROM REACHABLE ........'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,5,17,'JERSEY TEMPLATES .....'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,5,19,'SPRITE SET ...........'
	tst.w	(PcsMapOK).w
	beq.s	.nf
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,1,1,28,13,'FOUND'
	bra.s	.mb
.nf	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,3,1,28,13,'NOT FOUND'
.mb	movea.w	#(PcsBuf+2-M68K_RAM),a0	;'nn.n MB'
	move.w	(PcsBanks).w,d0
	lsr.w	#1,d0
	bsr.w	PcsNum
	move.b	#'.',(a0)+
	move.b	#'0',(a0)+
	btst	#0,(PcsBanks+1).w
	beq.s	.w
	move.b	#'5',-1(a0)
.w	move.b	#' ',(a0)+
	move.b	#'M',(a0)+
	move.b	#'B',(a0)+
	bsr.w	PcsBufEnd
	move.w	#28,(printx).w
	move.w	#15,(printy).w
	move.w	#$2000,(printa).w		;palette line 1 (green), 3 (red) when the banks are not all reachable
	bsr.w	PcsExtra
	cmpi.w	#PcsNumExtra,d0
	beq.s	.gr
	move.w	#$6000,(printa).w
.gr	jsr	(printsmall).l
	movea.w	#(PcsBuf+2-M68K_RAM),a0
	bsr.w	PcsExtra
	addq.w	#PcsNumBase,d0
	bsr.w	PcsNum
	bsr.w	PcsBufEnd
	move.w	#28,(printx).w
	move.w	#17,(printy).w
	jsr	(printsmall).l
	bsr.w	PcsExtra
	cmpi.w	#PcsNumExtra,d0
	bne.s	.base
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,1,1,28,19,'FULL'
	bra.s	.go
.base	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,3,1,28,19,'BASE CART'
.go	jsr	(printsmallz).l				;what the 4 MB cart holds and what only the SSF2 banks add
	String	CC_SetMapAndPosition,0,1,5,21,'IN THE 4 MB CART .....'
	movea.w	#(PcsBuf+2-M68K_RAM),a0
	moveq	#PcsNumBase,d0
	bsr.w	PcsNum
	bsr.w	.tpl
	move.w	#21,(printy).w
	jsr	(printsmall).l
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,5,23,'IN THE SSF2 BANKS ....'
	movea.w	#(PcsBuf+2-M68K_RAM),a0
	moveq	#PcsNumExtra,d0
	bsr.w	PcsNum
	bsr.w	.tpl
	move.w	#23,(printy).w
	bsr.w	PcsExtra
	cmpi.w	#PcsNumExtra,d0
	beq.s	.wh
	move.w	#$6000,(printa).w		;red: not reachable on this cart
.wh	jsr	(printsmall).l
	rts
.tpl	move.b	#' ',(a0)+				;' TEMPLATES' after the number, white, at x 28
	lea	.tpt(pc),a1
.tc	move.b	(a1)+,(a0)+
	bne.s	.tc
	subq.w	#1,a0
	bsr.w	PcsBufEnd
	move.w	#28,(printx).w
	move.w	#0,(printa).w
	rts
.tpt	dc.b	'TEMPLATES',0
	even

PcsHelp								;bootinfo's extra page when the SSF2 banks are not all reachable
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,3,1,9,2,'SSF2 BANKS NOT REACHED'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,2,5,'THIS SYSTEM ONLY READS THE 4 MB BASE.'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,2,7,'TEAMS WITHOUT A BASE TEMPLATE WEAR'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,2,9,'THE NEAREST ONE.'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,2,1,2,12,'FOR MORE ACCURATE JERSEYS:'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,2,14,'THE 10 MB ROM, ON A SYSTEM WITH THE'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,2,16,'SEGA (SSF2) MAPPER:'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,1,1,3,18,'GENESIS PLUS GX, PICODRIVE,'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,1,1,3,20,'BLASTEM 2022+, MISTER, EVERDRIVE PRO'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,3,1,2,22,'NOT: GENS, MAME, BLASTEM 0.6.2'
	rts							;(bootinfo's BiWait prints the countdown on row 25)

PcsExtra							;d0 = SSF2 templates reachable
	move.w	(PcsBanks).w,d0
	subq.w	#8,d0
	cmpi.w	#PcsNumExtra,d0
	bls.s	.r
	moveq	#PcsNumExtra,d0
.r	rts

PcsNum								;d0 = 0-99 as text at (a0)+
	ext.l	d0
	divu.w	#10,d0
	tst.w	d0
	beq.s	.u
	addi.b	#'0',d0
	move.b	d0,(a0)+
.u	swap	d0
	addi.b	#'0',d0
	move.b	d0,(a0)+
	rts

PcsBufEnd							;a0 = past the text in PcsBuf: pad and set its length, a1 = the String
	move.l	a0,d0
	btst	#0,d0
	beq.s	.e
	clr.b	(a0)+
.e	move.l	a0,d0
	subi.w	#(PcsBuf-M68K_RAM),d0
	move.w	d0,(PcsBuf).w
	movea.w	#(PcsBuf-M68K_RAM),a1
	rts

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
	move.b	#6,(PcsWin6).l
	tst.w	d2
	beq.s	.h
	move.b	d2,(PcsWin6).l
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
	move.b	#7,(PcsWin7).l
	tst.w	d2
	beq.s	.v
	move.b	d2,(PcsWin7).l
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

PcsBenchFix							;the team-line rink tiles (benches, box doors, bench ends: one copy drawn in line 2 for
									;the home bench and line 3 for the visitors') through the pair's joint slot table,
									;like the face-off close-up. Called before the crest, right after the rink tiles load
	movem.l	d0-d3/a0-a3,-(sp)
	bsr.w	PcsFoTab				;a1 = the pair's table
	lea	PcsBenchN(pc),a3
	movea.l	#Rinktiles+2,a2
	btst	#4,(sflags4).w			;reverse angle replay: the reverse rink's tiles
	beq.s	.l
	lea	PcsBenchR(pc),a3
	movea.l	#RevRinkTiles+2,a2
.l	move.w	(a3)+,d2
	bmi.s	.x
	movea.l	a2,a0
	move.w	d2,d3
	lsl.w	#5,d3
	adda.w	d3,a0
	add.w	(rinkvrcset).w,d2
	move.w	d2,d1
	lsl.w	#5,d1
	moveq	#16,d0
	jsr	(remap).l
	bra.s	.l
.x	movem.l	(sp)+,d0-d3/a0-a3
	rts
PcsBenchN	dc.w	257,258,259,260,261,262,263,267,268,269,270,271,274,-1
PcsBenchR	dc.w	257,258,259,260,261,262,263,267,268,269,270,271,277,-1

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
	lsl.w	#2,d0
	add.w	d3,d0
	lsl.w	#3,d0
	movea.l	#PcsFoLut,a1
	adda.l	d0,a1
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
;	jersey's crest. Home at PcsBoxVram (side 0-7, front 8-13), visitors 14 chars later: VRAM $D000-$D37F, free
;	under plane B (64 x 32 at $C000) on the rink screens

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
	move.b	#0,(PcsMapper).l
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

.crest								;the frame's crest map (a cell + 1 a pixel, 0 = clear) through the jersey's cell table
	movem.l	d0-d1/a0-a1/a4,-(sp)
	move.w	seTile(a2),d2
	andi.w	#$3FFF,d2
	lsl.w	#6,d2
	lea	PcsCrest,a0
	adda.w	d2,a0
	moveq	#0,d0
	move.w	a3,d0
	subi.w	#(SortCords-M68K_RAM),d0
	divu.w	#SCstruct,d0
	movea.l	(PcsCLutH).w,a4
	cmpi.w	#6,d0
	blo.s	.ch
	movea.l	(PcsCLutV).w,a4
.ch	lsl.w	#5,d0
	movea.w	#(PcsCrestBuf-M68K_RAM),a1
	adda.w	d0,a1
	move.l	a1,d2					;the DMA's source
	moveq	#31,d1
.cb	moveq	#0,d0
	move.b	(a0)+,d0
	move.b	0(a4,d0.w),d0
	lsl.b	#4,d0
	move.b	d0,(a1)
	moveq	#0,d0
	move.b	(a0)+,d0
	move.b	0(a4,d0.w),d0
	or.b	d0,(a1)+
	dbf	d1,.cb
	movem.l	(sp)+,d0-d1/a0-a1/a4
	rts

;	---- the controller setup's jersey selector (season mod's screen, when this mod is in: PCSPRITES). Visitors on the
;	left (their banner at x 3), home on the right (x $1A); each side's skater (frame PcsJFrame in the jersey) at the
;	screen edge in line 2 (home) / 3 (visitors), the jersey's name on row 9 under the banner between yellow arrows

PcsJsStart							;the screen is set up (fonts, banners, backdrop): first choices, the white font, both sides
	bsr.w	PcsRomIn
	movem.l	d0-d7/a0-a6,-(sp)
	moveq	#0,d1
	move.w	(HomeTeam).w,d0
	bsr.s	.keep
	moveq	#1,d1
	move.w	(VisTeam).w,d0
	bsr.s	.keep
	move.w	#PcsJFont,d4			;the white font: pixel 1 -> colour 13, the shade (2) -> 7 (black) in line 1
	movea.l	#SmallFontMap+8,a2
	jsr	(DecompressGraphicsWithRemap).l
	dc.b	$0D,$73,$45,$67,$89,$AB,$CD,$EF
	clr.l	(remapTablePtr).w
	move.w	#$0EEE,(palfadenew+$20+2*13).w
	moveq	#0,d1
	bsr.w	PcsJsSide
	moveq	#1,d1
	bsr.w	PcsJsSide
	movem.l	(sp)+,d0-d7/a0-a6
	bra.w	PcsRomOut
.keep								;d0 = team, d1 = side: a choice made for another team: back to its own jersey
	move.w	d1,d2
	add.w	d2,d2
	movea.w	#(PcsJTeam-M68K_RAM),a1
	adda.w	d2,a1
	addq.w	#1,d0
	cmp.w	(a1),d0
	beq.s	.k
	move.w	d0,(a1)
	move.w	d1,PcsJSel-PcsJTeam(a1)
.k	rts

PcsJsStep							;d1 = side (0 home, 1 visitors), d0 = +1 / -1: that side's next / previous jersey
	bsr.w	PcsRomIn
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	d0,d5
	move.w	d1,d2
	add.w	d2,d2
	movea.w	#(PcsJSel-M68K_RAM),a3
	adda.w	d2,a3
	move.w	(HomeTeam).w,d0
	tst.w	d1
	beq.s	.t
	move.w	(VisTeam).w,d0
.t	lea	PcsAlts,a1
	lsl.w	#2,d0
	move.w	2(a1,d0.w),d3
	addq.w	#2,d3					;home, away, the alternates
	move.w	(a3),d2
	add.w	d5,d2
	bpl.s	.lo
	move.w	d3,d2
	subq.w	#1,d2
.lo	cmp.w	d3,d2
	blo.s	.ok
	moveq	#0,d2
.ok	move.w	d2,(a3)
	bsr.w	PcsJsSide
	move.w	#$64,(palcount).w		;the new colours now
	movem.l	(sp)+,d0-d7/a0-a6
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

PcsJsSide							;d1 = side (0 home, 1 visitors): its jersey's colours, skater and name. ROM mapped
	move.w	d1,d7
	move.w	(HomeTeam).w,d0
	tst.w	d7
	beq.s	.t
	move.w	(VisTeam).w,d0
.t	bsr.w	PcsPick					;a0 = colours, a1 = tile list / 0, a2 = frame table, d2 = bank, d3 = jersey
	movea.w	#(palfadenew+$40-M68K_RAM),a3
	tst.w	d7
	beq.s	.p
	lea	$20(a3),a3
	move.b	#7,(PcsWin7).l
	tst.w	d2
	beq.s	.c
	move.b	d2,(PcsWin7).l
	bra.s	.c
.p	move.b	#6,(PcsWin6).l
	tst.w	d2
	beq.s	.c
	move.b	d2,(PcsWin6).l
.c	moveq	#7,d0
.cp	move.l	(a0)+,(a3)+
	dbf	d0,.cp
	move.w	d3,-(sp)				;the jersey, for its name
	move.w	(disflags).w,-(sp)
	bset	#dfng,(disflags).w
;	the frame's pieces: tiles to PcsJChars (+32 for the visitors), sprites 0-7 (home) / 8-15 of the sprite table
	movea.l	a1,a4					;the tile list (base template) or 0
	move.w	#PcsJFrame*2,d0
	move.w	0(a2,d0.w),d5			;the first piece
	move.w	2(a2,d0.w),d6			;past the last
	movea.l	a2,a5
	adda.w	d5,a5					;a5 = the piece
	sub.w	d5,d6
	lsr.w	#3,d6					;d6 = pieces
	move.w	#PcsJChars,d4			;d4 = the next char
	tst.w	d7
	beq.s	.ch
	addi.w	#32,d4
.ch	moveq	#0,d5					;d5 = sprite slot in this side's 8
.piece
	subq.w	#1,d6
	bmi.w	.pad
	move.w	4(a5),d0				;the tile word
	cmpi.w	#$C000,d0				;a crest piece: left out on this screen
	bhs.w	.skip
	moveq	#0,d1
	move.w	6(a5),d1
	andi.w	#$F,d1					;VDP size: width - 1 in bits 2-3, height - 1 in bits 0-1
	move.w	d1,d2
	lsr.w	#2,d2
	addq.w	#1,d2
	move.w	d1,d3
	andi.w	#3,d3
	addq.w	#1,d3
	mulu.w	d3,d2					;d2 = tiles
	movea.l	a4,a0
	cmpa.l	#0,a0
	beq.s	.bank
	move.l	a5,d0					;base template: the piece's number -> its tile in the pool
	subi.l	#PcsGeom,d0
	sub.w	(PcsGeom).l,d0
	lsr.l	#2,d0
	moveq	#0,d3
	move.w	0(a0,d0.l),d3
	lsl.l	#5,d3
	addi.l	#PcsPool,d3
	bra.s	.src
.bank	moveq	#0,d3					;SSF2 bank: tiles from the bank's start
	move.w	4(a5),d3
	lsl.l	#5,d3
	move.l	a5,d0
	andi.l	#$380000,d0
	add.l	d0,d3
.src	movea.l	d3,a1
	move.w	d4,d0
	lsl.w	#5,d0
	jsr	(Vmaddr).l				;a0 = Vdata
	move.w	d2,d3
	lsl.w	#3,d3
	subq.w	#1,d3
.tl	move.l	(a1)+,(a0)
	dbf	d3,.tl
	move.w	d7,d0					;the sprite: slot (side x 8 + d5) of the table
	lsl.w	#3,d0
	add.w	d5,d0
	move.w	d0,d3
	lsl.w	#3,d0
	add.w	(VSPRITES).w,d0
	jsr	(Vmaddr).l
	move.w	2(a5),d0				;y
	addi.w	#128+69,d0				;the frame's origin on y 69 (the skater on rows 6-10)
	move.w	d0,(a0)
	move.w	d1,d0					;size, link to the next slot (the last of the 16: 0)
	lsl.w	#8,d0
	addq.w	#1,d3
	cmpi.w	#16,d3
	blo.s	.ln
	moveq	#0,d3
.ln	or.w	d3,d0
	move.w	d0,(a0)
	move.w	6(a5),d0				;priority and flips of the piece, this side's line, the char
	andi.w	#$9800,d0
	ori.w	#$4000,d0
	tst.w	d7
	beq.s	.ln2
	ori.w	#$6000,d0
.ln2	add.w	d4,d0
	move.w	d0,(a0)
	move.w	(a5),d0					;x: the visitors' skater centred on x 12, the home one on 308
	addi.w	#128+308,d0
	tst.w	d7
	beq.s	.x
	subi.w	#308-12,d0
.x	move.w	d0,(a0)
	add.w	d2,d4
	addq.w	#1,d5
.skip	addq.w	#8,a5
	cmpi.w	#8,d5
	blo.w	.piece
.pad								;this side's other slots: off screen, still linked
	cmpi.w	#8,d5
	bhs.s	.nm
	move.w	d7,d0
	lsl.w	#3,d0
	add.w	d5,d0
	move.w	d0,d3
	lsl.w	#3,d0
	add.w	(VSPRITES).w,d0
	jsr	(Vmaddr).l
	clr.w	(a0)
	addq.w	#1,d3
	cmpi.w	#16,d3
	blo.s	.ln3
	moveq	#0,d3
.ln3	move.w	d3,(a0)
	clr.l	(a0)
	addq.w	#1,d5
	bra.s	.pad
.nm	move.w	(sp)+,(disflags).w
	move.w	(sp)+,d3
	bra.w	PcsJsName

PcsJsName							;d7 = side, d3 = jersey: '< name >' on row 9 under the side's banner
	movea.l	#PcsJName,a2			;its name: length byte + 15
	lsl.w	#4,d3
	adda.w	d3,a2
	moveq	#0,d6
	move.b	(a2)+,d6				;d6 = length
	moveq	#0,d5					;d5 = 1 space each side when it fits the banner (11)
	move.w	d6,d0
	addq.w	#4,d0
	cmpi.w	#11,d0
	bhi.s	.w
	moveq	#1,d5
.w	move.w	d6,d4
	addq.w	#2,d4
	add.w	d5,d4
	add.w	d5,d4					;d4 = width
	moveq	#17,d3					;the visitors: centred on the banner (x 3-13), at least x 3, at most to x 18
	tst.w	d7
	bne.s	.v
	moveq	#63,d3					;home: on x $1A-$24, from x 21, to x 36
.v	sub.w	d4,d3
	asr.w	#1,d3					;d3 = x
	tst.w	d7
	beq.s	.h
	cmpi.w	#3,d3
	bge.s	.cl
	moveq	#3,d3
	bra.s	.cl
.h	move.w	d3,d0
	add.w	d4,d0
	cmpi.w	#37,d0
	ble.s	.cl
	moveq	#37,d3
	sub.w	d4,d3
.cl	movea.w	#(PcsJBuf+2-M68K_RAM),a0	;clear the field: 16 spaces from x 3 (visitors) or 21
	move.b	#CC_SetMapAndPosition,(a0)+
	move.b	#1,(a0)+
	move.b	#1,(a0)+
	moveq	#3,d0
	tst.w	d7
	bne.s	.f
	moveq	#21,d0
.f	move.b	d0,(a0)+
	move.b	#9,(a0)+
	moveq	#15,d0
.sp	move.b	#' ',(a0)+
	dbf	d0,.sp
	bsr.w	.out
	movea.w	#(PcsJBuf+2-M68K_RAM),a0	;the left arrow, yellow (font 1, line 0)
	move.b	#CC_SetMapAndPosition,(a0)+
	clr.b	(a0)+
	move.b	#1,(a0)+
	move.b	d3,(a0)+
	move.b	#9,(a0)+
	move.b	#CC_SetFont,(a0)+
	move.b	#1,(a0)+
	move.b	#'[',(a0)+
	bsr.w	.out
	move.w	(smallfontchars).w,-(sp)	;the name: white font (in font 0's place), line 1
	move.w	#PcsJFont,(smallfontchars).w
	movea.w	#(PcsJBuf+2-M68K_RAM),a0
	move.b	#CC_SetMapAndPosition,(a0)+
	move.b	#1,(a0)+
	move.b	#1,(a0)+
	move.w	d3,d0
	addq.w	#1,d0
	add.w	d5,d0
	move.b	d0,(a0)+
	move.b	#9,(a0)+
	move.b	#CC_SetFont,(a0)+
	clr.b	(a0)+
	subq.w	#1,d6
	bmi.s	.e
.nc	move.b	(a2)+,(a0)+
	dbf	d6,.nc
.e	bsr.s	.out
	move.w	(sp)+,(smallfontchars).w
	movea.w	#(PcsJBuf+2-M68K_RAM),a0	;the right arrow
	move.b	#CC_SetMapAndPosition,(a0)+
	clr.b	(a0)+
	move.b	#1,(a0)+
	add.w	d4,d3
	subq.w	#1,d3
	move.b	d3,(a0)+
	move.b	#9,(a0)+
	move.b	#CC_SetFont,(a0)+
	move.b	#1,(a0)+
	move.b	#']',(a0)+
	bsr.s	.out
	rts
.out								;a0 = past the text in PcsJBuf: pad, length, print
	move.l	a0,d0
	btst	#0,d0
	beq.s	.ev
	clr.b	(a0)+
.ev	move.l	a0,d0
	subi.w	#(PcsJBuf-M68K_RAM),d0
	move.w	d0,(PcsJBuf).w
	movea.w	#(PcsJBuf-M68K_RAM),a1
	jmp	(printsmall).l

PcsRomIn							;the ROM at $200000 for the main code (the tables may sit past 2 MB). Interrupts stay
									;on: VBlank maps the backup RAM back only when nobody wants the ROM. Keeps all
	addq.b	#1,(MapRomWanted).w
	move.b	#0,(PcsMapper).l
	rts
PcsRomOut							;the backup RAM back when no other reader wants the ROM. Keeps all but the flags
	subq.b	#1,(MapRomWanted).w
	bne.s	.r
	move.b	#1,(PcsMapper).l
.r	rts

PcsSetSort							;setsortcords, in place of its first two lines (jmp): the stock loop (addframe for
									;the 16 objects in OOlist order), with the ROM mapped once around it for the players'
									;addframe2 (PcsAF2 = 1: PcsFrameTable and PcsAF2Exit leave the mapping alone)
	if	PcsTabHigh
	move.b	#1,(PcsAF2).w
	addq.b	#1,(MapRomWanted).w
	move.b	#0,(PcsMapper).l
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
	move.b	#1,(PcsMapper).l
.r	move.w	(sp)+,attribute(a3)
	rts

PcsDoDMAlist						;dodmalist with the ROM past 2 MB mapped in (the pool sits there)
	cmpi.l	#$200000,(PcsRomEnd).w
	blo.s	.small
	move	sr,-(sp)
	move	#$2700,sr
	move.b	#0,(PcsMapper).l
	jsr	(dodmalist_0).l
	tst.b	(MapRomWanted).w		;the main code was reading past 2 MB: keep the ROM
	bne.s	.k
	move.b	#1,(PcsMapper).l
.k	move	(sp)+,sr
	rts
.small
	jmp	(dodmalist_0).l

	if	PcsTabHigh=0				;the tables: here, or with the pool past 2 MB (pcspool.asm) when the code
	include	pcsprites\pcstables.asm	;must leave room below 2 MB (PcsTabHigh, pcsnum.inc: a league cartridge)
	endif
