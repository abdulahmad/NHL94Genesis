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
	cmpi.l	#'CCLR',-8(a2)			;a photo in colour itself (the build's: colourCards.js, romleague --photos cart):
	bne.s	.tab					;"CCLR", a 0 long, then its colours where a grey one has its tiles
	movea.l	a2,a0
	bra.s	.hit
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
	bsr.w	CcMapRam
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
