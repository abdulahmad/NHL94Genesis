;	mods/colourcards: the player photos in colour, 15 colours each, in place of the grey ones (a "CCLR" record: README.md;
;	a league's may sit past 2 MB, so they are read with the ROM mapped through $A130F1 and interrupts off).
;	The three places the game shows a photo, and the palette line each colour photo gets (checked in an emulator
;	with every colour of every line made distinct: these lines' other colours are not on screen there):
;	- the game setup screen's featured player (PlayerCardScreen part, cards94.asm): line 2, not line 1, whose colours
;	  1-4 the screen uses (CcSetupBitmap)
;	- the matchups (scout94.asm): visitors on line 1, home on line 2 (it shared line 1 with the visitors': its printa
;	  becomes $6000, so its map's line 1 turns into line 2) (CcMatchupPal)
;	- the player card (DrawPictureBox): line 2, as on the cartridge (CcCardPal)
;	UnpackPicture (CcUnpack) puts a colour photo's tiles, pixels 1-15, in picturebuf in place of the grey one's 5-12
;	and keeps which one it was, and gives the caller the plain 6 x 6 map (a grey picture's own map shares tiles);
;	a picture with no colour one stays grey (its eight greys go to the line it is on).

CcLast		equ	PALflag+$6A0		;the colour photo UnpackPicture made last, or 0
CcPrev		equ	PALflag+$6A4		;the one before it (the matchups' visitors)
CcMapper	equ	$A130F1				;Sega mapper: bit 0 = backup RAM at $200000
CcRomEnd	equ	$1A4				;header: ROM end address

CcUnpack							;UnpackPicture a2: a colour photo for it? ne: made in picturebuf, eq: do the grey
	movem.l	d0-d1/a0-a1,-(sp)
	move.l	(CcLast).w,(CcPrev).w
	clr.l	(CcLast).w
	move	sr,-(sp)
	move	#$2700,sr
	bsr.w	CcMapRom
	cmpi.l	#'CCLZ',-8(a2)			;a packed one (tools/photopack.js: every colour photo the build makes)
	beq.s	.lz
	cmpi.l	#'CCLR',-8(a2)			;a photo in colour itself (the build's: colourCards.js, romleague --photos cart):
	bne.s	.tab					;"CCLR", a 0 long, then its colours where a grey one has its tiles
	movea.l	a2,a0
	bra.s	.hit
.lz	movea.l	a2,a0					;"CCLZ": the same head ($24 after the colours), then the packed tiles
	move.l	a0,(CcLast).w
	movea.l	#picturebuf,a1
	move.w	30(a0),(a1)+
	lea	32(a0),a0
	if	LOADMUSIC
	move.l	#CcLmFix,(LmFix).w		;loadmusic: the music steps on while it unpacks (windows put back after the organ)
	pea	(CcInflate).l
	jsr	(LmRun).l
	else
	bsr.w	CcInflate
	endif
	bra.s	.done
.tab	lea	(CcTable).l,a0			;else a grey picture with a colour one (CcTable)
.find	move.l	(a0)+,d0
	beq.s	.none
	cmpa.l	d0,a2
	beq.s	.tabhit
	addq.l	#4,a0
	bra.s	.find
.tabhit	movea.l	(a0),a0
.hit	move.l	a0,(CcLast).w
	lea	30(a0),a0				;past the colours: $24, then the tiles
	movea.l	#picturebuf,a1
	move.w	#(2+36*32)/2-1,d1
.copy	move.w	(a0)+,(a1)+
	dbf	d1,.copy
.done	bsr.w	CcMapRam
	move	(sp)+,sr
	movea.l	#PicturePalette,a0		;the caller's map (a1): the plain 6 x 6 one, tiles 0-35 in order, as the colour
	adda.l	jimdata(a0),a0			;tiles are; a grey picture's own map reuses tiles (blanks, repeats)
	move.l	a0,12(sp)
	moveq	#1,d0					;ne
	bra.s	.x
.none	bsr.w	CcMapRam
	move	(sp)+,sr
	moveq	#0,d0					;eq
.x	movem.l	(sp)+,d0-d1/a0-a1
	rts

CcInflate							;a "CCLZ" photo's packed tiles (a0, word aligned) -> 1,152 bytes at a1 in tile order
								;(tools/photopack.js: screen order, LZ77, the shared Huffman codes in photopack.inc).
								;d7 = bit buffer, d6 = bits left in it, d5 = screen byte, a2 = PzMap (screen byte ->
								;its place in the tiles); about 15 ms a photo
	movem.l	d0-d7/a0-a5,-(sp)
	lea	(PzMap).l,a2
	moveq	#0,d5
	moveq	#0,d6
.next	cmpi.w	#1152,d5
	bhs.w	.out
	lea	(PzLitCnt).l,a3
	lea	(PzLitSym).l,a4
	bsr.w	.sym
	cmpi.w	#256,d0
	bhs.w	.match
	move.w	d5,d4					;a byte
	add.w	d4,d4
	move.w	(a2,d4.w),d4
	move.b	d0,(a1,d4.w)
	addq.w	#1,d5
	bra.w	.next
.match	subi.w	#256,d0					;a length code: its base + extra bits
	move.w	d0,d3
	lea	(PzLenExtra).l,a5
	moveq	#0,d4
	move.b	(a5,d3.w),d4
	bsr.w	.bits
	add.w	d3,d3
	lea	(PzLenBase).l,a5
	add.w	(a5,d3.w),d1
	move.w	d1,-(sp)
	lea	(PzDistCnt).l,a3			;then a distance code: its base + extra bits
	lea	(PzDistSym).l,a4
	bsr.w	.sym
	move.w	d0,d3
	lea	(PzDistExtra).l,a5
	moveq	#0,d4
	move.b	(a5,d3.w),d4
	bsr.w	.bits
	add.w	d3,d3
	lea	(PzDistBase).l,a5
	add.w	(a5,d3.w),d1			;d1 = distance
	move.w	(sp)+,d2				;d2 = length
	move.w	d5,d3
	sub.w	d1,d3
	add.w	d3,d3					;d3 = 2 x the byte it copies
	move.w	d5,d4
	add.w	d4,d4					;d4 = 2 x the byte it writes
	subq.w	#1,d2
.cp	move.w	(a2,d3.w),d0
	move.b	(a1,d0.w),d1
	move.w	(a2,d4.w),d0
	move.b	d1,(a1,d0.w)
	addq.w	#2,d3
	addq.w	#2,d4
	dbf	d2,.cp
	lsr.w	#1,d4
	move.w	d4,d5
	bra.w	.next
.out	movem.l	(sp)+,d0-d7/a0-a5
	rts
.sym								;a canonical Huffman code (a3: counts a length, 1-15; a4: its symbols) -> d0
	moveq	#0,d1					;d1 = the code so far, d2 = the first code of this length, d3 = its symbols' index
	moveq	#0,d2
	moveq	#0,d3
	lea	1(a3),a5
.sl	bsr.s	.bit
	addx.w	d1,d1
	moveq	#0,d0
	move.b	(a5)+,d0
	move.w	d1,d4
	sub.w	d2,d4
	cmp.w	d0,d4
	blo.s	.sf
	add.w	d0,d3
	add.w	d0,d2
	add.w	d2,d2
	bra.s	.sl
.sf	add.w	d4,d3
	add.w	d3,d3
	move.w	(a4,d3.w),d0
	rts
.bits								;d4 bits -> d1 (first bit highest)
	moveq	#0,d1
	subq.w	#1,d4
	bmi.s	.bx
.bl	bsr.s	.bit
	addx.w	d1,d1
	dbf	d4,.bl
.bx	rts
.bit								;the next bit -> X (and C)
	dbf	d6,.b1
	move.w	(a0)+,d7
	moveq	#15,d6
.b1	add.w	d7,d7
	rts

	include	colour\photopack.inc

CcMapRom							;the ROM past 2 MB in (interrupts off around it: the caller's). MapRomWanted +
									;1 (savemap94.asm: the save RAM stays out until the last ROM reader is done).
									;With PC sprites, SSF2 windows 6 and 7 home too: a league's colour photos may
									;sit at $300000-$3FFFFF (mod.json "includeWindow")
	if	PCSPR
	jsr	(PcsWinHome).l
	endif
	cmpi.l	#$200000,(CcRomEnd).w
	blo.s	.x
	addq.b	#1,(lognametext).w		;MapRomWanted
	move.b	#0,(CcMapper).l
.x	rts
	if	LOADMUSIC
CcLmFix								;LmVBlank after the music, while CcInflate reads: the organ's stream reader put windows 6 and 7
									;back to the templates' banks (PcsWinRe); a photo may sit there, so home again. The
									;ROM stays mapped (MapRomWanted is still counted for CcInflate)
	if	PCSPR
	jmp	(PcsWinHome).l
	else
	rts
	endif
	endif
CcMapRam							;the save RAM back if the main code wants it (SramWanted) and no other reader
									;wants the ROM; with PC sprites, windows 6 and 7 back to their templates' banks
	if	PCSPR
	jsr	(PcsWinBack).l
	endif
	cmpi.l	#$200000,(CcRomEnd).w
	blo.s	.x
	subq.b	#1,(lognametext).w		;MapRomWanted
	bne.s	.x
	tst.b	(lognametext+2).w		;SramWanted
	beq.s	.x
	move.b	#1,(CcMapper).l
.x	rts

CcLoadPal							;Colours of photo d0 (0: the grey one) into palette line a1 (its colour 0 left)
	movem.l	d0-d1/a0-a1,-(sp)
	tst.l	d0
	bne.s	.colour
	movea.l	#PicturePalette,a0		;the eight greys: PicturePalette's line 1, colours 5-12
	adda.l	(a0),a0
	lea	$20+10(a0),a0
	lea	10(a1),a1
	moveq	#7,d1
.grey	move.w	(a0)+,(a1)+
	dbf	d1,.grey
	bra.s	.x
.colour	movea.l	d0,a0
	addq.l	#2,a1
	moveq	#14,d1
	move	sr,-(sp)
	move	#$2700,sr
	bsr.w	CcMapRom
.c	move.w	(a0)+,(a1)+
	dbf	d1,.c
	bsr.w	CcMapRam
	move	(sp)+,sr
.x	movem.l	(sp)+,d0-d1/a0-a1
	rts

CcCardPal							;DrawPictureBox: PicturePalette's line 1 (a0 = its colours) into line 2, then the photo's
	movem.l	d0/a0-a1,-(sp)
	adda.w	#$20,a0
	movea.l	#palfadenew+$40,a1
	moveq	#7,d0
.loop	move.l	(a0)+,(a1)+
	dbf	d0,.loop
	move.l	(CcLast).w,d0
	beq.s	.x
	movea.l	#palfadenew+$40,a1
	bsr.w	CcLoadPal
.x	movem.l	(sp)+,d0/a0-a1
	rts

CcSetupBitmap						;the setup screen's featured photo: dobitmap on line 2, its colours there
	move.w	(printa).w,-(sp)
	eori.w	#$6000,(printa).w		;the map's line 1 -> line 2
	moveq	#0,d5					;no palette line from dobitmap
	jsr	(dobitmap).l
	move.w	(sp)+,(printa).w
	movem.l	d0/a1,-(sp)
	move.l	(CcLast).w,d0
	movea.l	#palfadenew+$40,a1
	bsr.w	CcLoadPal
	movem.l	(sp)+,d0/a1
	rts

CcMatchupPal						;the matchups: visitors' colours on line 1, home's on line 2, then the palette now
	movem.l	d0/a1,-(sp)
	move.l	(CcPrev).w,d0
	beq.s	.home					;(a grey visitors photo: dobitmap loaded its greys)
	movea.l	#palfadenew+$20,a1
	bsr.w	CcLoadPal
.home	move.l	(CcLast).w,d0
	movea.l	#palfadenew+$40,a1
	bsr.w	CcLoadPal
	movem.l	(sp)+,d0/a1
	move.w	#$64,(palcount).w
	rts

	include	colour\colourcardstable94.asm
