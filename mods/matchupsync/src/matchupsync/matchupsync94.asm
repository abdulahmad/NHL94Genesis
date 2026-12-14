;	mods/matchupsync: the matchups' pictures change without a frame of wrong colours.
;	DrawMatchupBitmap (scout94.asm) draws a side's picture with dobitmap: the map and the tiles go to video memory at
;	once, but its colours only go to colour RAM in a later vertical blank (palcount $64 after both sides are drawn).
;	So the new picture shows in the old picture's colours until then: on the cartridge from the team logos to the
;	first players (the visitors' photo in the home logo's colours, about 3 frames), and with the colourcards mod at
;	every page (each photo has its own colours, about 5 frames a page).
;	MsBitmap, in place of DrawMatchupBitmap's jsr (dobitmap).l (src.patch), does that side's whole change in one
;	vertical blank instead, from the top of the vertical blank interrupt (MsVb, put in front of the screen's own
;	VBint routine while it waits): the map and the colours into palfadenew (with colourcards the photo's own,
;	CcLoadPal) and colour RAM. The tiles are too many for a vertical blank (a frame with the new map over the old
;	tiles shows garbage), so that side is blanked while they go in first, then its map and colours go in one
;	vertical blank. When the visitors' new colours change the palette line
;	the home picture is on (the cartridge's team logo to photo), the home side is blanked in the same vertical blank:
;	it is drawn next.
;	With interrupts off (ScoutingReport's first draw, before the screen fades in) it is the cartridge's dobitmap, and
;	while colour ram is all black (that first draw with interrupts on) MsDraw leaves colour ram to the screen's fade in.

MsJob		equ	PALflag+$6B6		;the waiting MsBitmap's frame (its sp), 0 when done
MsChain		equ	PALflag+$6BA		;the screen's own VBint routine, while MsVb is in front of it
MsLines		equ	PALflag+$6BE		;the palette line each side's picture is on (visitors, home), $FF none

;	MsBitmap's frame: 0 the char past the picture's tiles, 4 side (0 visitors, 1 home), 6 the picture's line, 8 logo (tiles already sent),
;	then the caller's d0-d7/a0-a6 at 12
MS_END		equ	0
MS_SIDE		equ	4
MS_LINE		equ	6
MS_LOGO		equ	8
MS_D0		equ	12
MS_D4		equ	MS_D0+16
MS_A0		equ	MS_D0+32

MsBitmap							;DrawMatchupBitmap's dobitmap: a0 palette, a1 map, a2 tiles, d0-d5 as dobitmap
	movem.l	d0-d7/a0-a6,-(sp)
	lea	-MS_D0(sp),sp
	moveq	#0,d6					;side: 0 visitors (x 2), 1 home (x $20)
	cmpi.w	#$14,(printx).w
	ble.s	.side
	moveq	#1,d6
.side	move.w	d6,MS_SIDE(sp)
	move.w	4(a1),d7				;the picture's palette line: its first map word, as dobitmap writes it
	add.w	d4,d7
	move.w	(printa).w,d0
	andi.w	#$F800,d0
	eor.w	d0,d7
	rol.w	#3,d7
	andi.w	#3,d7
	move.w	d7,MS_LINE(sp)
	clr.w	MS_LOGO(sp)
	move	sr,d0
	andi.w	#$0700,d0
	cmpi.w	#$0500,d0				;vertical blank interrupts off?
	bhi.s	.plain
	cmpa.l	#picturebuf,a2			;a photo (unpacked in picturebuf) or a team logo (packed)
	beq.s	.blank
	st	MS_LOGO(sp)
.blank	move.w	(disflags).w,-(sp)		;dfng: the vertical blank leaves the VDP to us meanwhile, as dobitmap
	bset	#dfng,(disflags).w
	move.w	(printy).w,-(sp)			;blank this side while its tiles go in (too many for a vertical blank)
	moveq	#6,d0
	moveq	#6,d1
	move.w	#$7FF,d2
	jsr	(eraser).l
	move.w	(sp)+,(printy).w
	move.l	MS_D4+2(sp),d4			;(+2: the disflags word on the stack)
	movea.l	MS_A0+2*4+2(sp),a2
	jsr	(DecompressGraphicsPlain).l
	move.l	d4,MS_END+2(sp)			;past the last char, which dobitmap returns in d4 (MS_D4 stays the start char for the map)
	move.w	(sp)+,(disflags).w
	move.l	(VBint).w,(MsChain).w
	move.l	sp,(MsJob).w
	move.l	#MsVb,(VBint).w
.wait	tst.l	(MsJob).w				;MsVb draws it at the top of the next vertical blank
	bne.s	.wait
	move.l	(MsChain).w,(VBint).w
	move.l	MS_END(sp),MS_D4(sp)
	bra.s	.x
.plain	movem.l	MS_D0(sp),d0-d5
	jsr	(dobitmap).l
	move.l	d4,MS_D4(sp)
	lea	(MsLines).w,a3
	move.w	MS_SIDE(sp),d0
	move.b	MS_LINE+1(sp),0(a3,d0.w)
.x	lea	MS_D0(sp),sp
	movem.l	(sp)+,d0-d7/a0-a6
	rts

MsVb								;VBint while MsBitmap waits: its picture first, then the screen's own routine
	movem.l	d0-d7/a0-a6,-(sp)
	move.l	(MsJob).w,d0
	beq.s	.chain
	movea.l	d0,a6
	bsr.s	MsDraw
	clr.l	(MsJob).w
.chain	movem.l	(sp)+,d0-d7/a0-a6
	move.l	(MsChain).w,-(sp)		;the screen's own routine (it ends with rte)
	rts

MsDraw								;a6 = MsBitmap's frame: draw its side now (in a vertical blank)
	lea	(MsLines).w,a3
	moveq	#-1,d7					;the home picture's line, if the visitors' colours may change it
	tst.w	MS_SIDE(a6)
	bne.s	.keep
	moveq	#0,d7
	move.b	1(a3),d7
	cmpi.b	#3,d7
	bls.s	.keep
	moveq	#-1,d7
.keep	lea	-32(sp),sp				;the home line's colours now
	tst.w	d7
	bmi.s	.draw
	movea.l	#palfadenew,a0
	move.w	d7,d0
	lsl.w	#5,d0
	adda.w	d0,a0
	movea.l	sp,a1
	moveq	#7,d0
.save	move.l	(a0)+,(a1)+
	dbf	d0,.save
.draw	move.b	(sflags6).w,-(sp)
	bset	#0,(sflags6).w			;dobitmap: map only (the tiles are in)
	movem.l	d7/a3,-(sp)
	movem.l	MS_D0(a6),d0-d5
	movem.l	MS_A0(a6),a0-a2
	jsr	(dobitmap).l
	movem.l	(sp)+,d7/a3
	move.b	(sp)+,(sflags6).w
	if	COLOURCARDS
	tst.w	MS_LOGO(a6)
	bne.s	.pal
	move.l	(CcLast).w,d0			;colourcards: the photo's own colours on its line (grey ones: the greys)
	movea.l	#palfadenew,a1
	move.w	MS_LINE(a6),d1
	lsl.w	#5,d1
	adda.w	d1,a1
	jsr	(CcLoadPal).l
	endif
.pal	tst.w	d7						;the home picture's colours changed?
	bmi.s	.line
	movea.l	#palfadenew,a0
	move.w	d7,d0
	lsl.w	#5,d0
	adda.w	d0,a0
	movea.l	sp,a1
	moveq	#7,d0
.cmp	cmpm.l	(a0)+,(a1)+
	dbne	d0,.cmp
	beq.s	.line
	move.l	(printx).w,-(sp)		;yes: blank it now (it is drawn next)
	move.w	#$20,(printx).w
	move.w	#$F,(printy).w
	moveq	#6,d0
	moveq	#6,d1
	move.w	#$7FF,d2
	jsr	(eraser).l
	move.l	(sp)+,(printx).w
	st	1(a3)
.line	lea	32(sp),sp
	move.w	MS_SIDE(a6),d0
	move.b	MS_LINE+1(a6),0(a3,d0.w)
	tst.w	(palcount).w			;colour ram now, unless a fade is running
	bmi.s	.lit
	cmpi.w	#$64,(palcount).w
	bne.s	.x
.lit	bsr.s	MsLit					;or the screen is faded out (ScoutingReport's first draw): its fade in shows the colours
	beq.s	.x
	jsr	(CopyPaletteToCRAM).l
.x	rts

MsLit								;Z set when every colour in colour ram is black (the screen faded out)
	movem.l	d0-d1/a0,-(sp)
	movea.l	#Vdata,a0
	move.l	#$00000020,Vctrl-Vdata(a0)	;colour ram read from 0
	moveq	#0,d1
	moveq	#$3F,d0
.rd	or.w	(a0),d1
	dbf	d0,.rd
	andi.w	#$0EEE,d1
	movem.l	(sp)+,d0-d1/a0			;(movem leaves the flags)
	rts
