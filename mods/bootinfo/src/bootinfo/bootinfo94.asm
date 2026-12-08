;	bootinfo mod: the boot screen every modded ROM shows (Begin, after KillCrowd and the pcsprites cartridge check):
;	the league, team count, build date and mods (output/obj/modinfo.inc, written by tools/build.js), then the NHL94.com
;	notice. Start skips a page. RAM: PALflag+$940-$98F (a String built for printsmall)

BiBuf		equ	PALflag+$940		;length word + up to 68 text bytes
BiExtra		equ	PALflag+$988		;long: a routine that adds rows to page 1 (pcsprites' PcsCheck), used only when
BiMagic		equ	PALflag+$98C		;long: 'ROWS' (Begin does not clear this RAM: power-on garbage must not be called)

BootInfo							;Begin: the two pages
	movem.l	d0-d7/a0-a6,-(sp)
	bsr.w	BiSetup
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,7,1,'NHL HOCKEY 94'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,2,1,22,1,'MODDED ROM'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,3,3,'LEAGUE'
	lea	ModLeague,a0
	moveq	#29,d0
	moveq	#10,d1
	moveq	#3,d2
	move.w	#$2000,d3
	bsr.w	BiText
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,3,5,'TEAMS'
	movea.w	#(BiBuf+2-M68K_RAM),a0
	move.w	#ModTeams,d0
	bsr.w	BiNum
	clr.b	(a0)
	lea	(BiBuf+2).w,a0
	moveq	#4,d0
	moveq	#10,d1
	moveq	#5,d2
	move.w	#$2000,d3
	bsr.w	BiTextRam
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,18,5,'BUILT'
	lea	ModDate,a0
	moveq	#10,d0
	moveq	#25,d1
	moveq	#5,d2
	move.w	#$2000,d3
	bsr.w	BiText
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,3,7,'MODS'
	moveq	#0,d6					;the extra rows' routine, if one was given
	cmpi.l	#'ROWS',(BiMagic).w
	bne.s	.nox
	move.l	(BiExtra).w,d6
	clr.l	(BiMagic).w
.nox	moveq	#24,d7					;mods down to row 23, or 11 when the cartridge check shares the page
	tst.l	d6
	beq.s	.nox1
	moveq	#13,d7
.nox1	move.l	d6,-(sp)
	bsr.w	BiMods
	move.l	(sp)+,d0
	beq.s	.nox2
	movea.l	d0,a0
	jsr	(a0)					;pcsprites: the cartridge check rows (13-23)
.nox2
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,14,25,'PRESS START'
	bsr.w	BiWait
	bsr.w	BiSetup
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,2,1,10,6,'THIS ROM IS FREE.'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,4,10,'IT IS MADE FREELY AVAILABLE IN'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,4,12,'THE NHL94.COM COMMUNITY.'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,3,1,4,16,'IF YOU PAID FOR IT,'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,3,1,4,18,'YOU WERE SCAMMED.'
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,1,1,4,22,'GET IT FREE AT NHL94.COM'
	bsr.w	BiWait
	movem.l	(sp)+,d0-d7/a0-a6
	rts

BiSetup							;a blank 40-column screen with the small font and 4 text colours (screen off)
	move.l	#vb2,(VBint).w
	bclr	#df32c,(disflags).w
	move.w	#5,(Map3col).w
	move.w	#$A000,(VmMAP2).w
	move.w	#7,(Map2col).w
	move.w	#$C000,(VmMAP1).w
	move.w	#7,(Map1col).w
	move.w	#$F000,(VmMAP3).w
	move.w	#$F800,(VSPRITES).w
	move.w	#$FC00,(VSCRLPM).w
	movea.w	#(palfadenew-M68K_RAM),a0
	moveq	#$1F,d1
.clr	clr.l	(a0)+
	dbf	d1,.clr
	jsr	(CopyPaletteToCRAM).l
	jsr	(setVram_0).l
	moveq	#1,d4
	jsr	(AddSmallFont).l
	clr.w	(printfontset).w
	movea.l	#BiPal,a0
	movea.w	#(palfadenew-M68K_RAM),a1
	moveq	#$3F,d1
.cp	move.w	(a0)+,(a1)+
	dbf	d1,.cp
	rts

BiWait							;fade in, about 4 seconds or Start, then black (interrupts off again)
	move.b	#$40,(IO_CT1_CTRL+1).l	;pads: TH as output (Detect4WayPlay, after this screen, sets the ports up; without
	move.b	#$40,(IO_CT2_CTRL+1).l	;this no button is read here)
	move.w	#$18,(palcount).w
	move	#$2500,sr
	moveq	#60,d7
.wait	moveq	#4,d0
	jsr	(waitx).l
	tst.w	d1
	bne.s	.out
	dbf	d7,.wait
.out	jsr	(forceblack).l
	moveq	#$18,d0
	jsr	(waitx).l
	move	#$2700,sr
	rts

BiText							;a0 = text (0 ends it), d0 = most chars, d1/d2 = x/y, d3 = attribute (palette line)
	movem.l	d0-d4/a0-a1,-(sp)
	movea.w	#(BiBuf+2-M68K_RAM),a1
	bra.s	BiCopy
BiTextRam							;the text is already in BiBuf+2: find its 0
	movem.l	d0-d4/a0-a1,-(sp)
	movea.w	#(BiBuf+2-M68K_RAM),a1
.f	tst.b	(a1)
	beq.s	BiEnd
	addq.w	#1,a1
	bra.s	.f
BiCopy
	subq.w	#1,d0
.c	move.b	(a0)+,d4
	beq.s	BiEnd
	move.b	d4,(a1)+
	dbf	d0,.c
BiEnd								;a1 = past the text: pad even, set the length, print
	move.l	a1,d4
	btst	#0,d4
	beq.s	.e
	clr.b	(a1)+
.e	move.l	a1,d4
	subi.w	#(BiBuf-M68K_RAM),d4
	move.w	d4,(BiBuf).w
	move.w	d1,(printx).w
	move.w	d2,(printy).w
	move.w	d3,(printa).w
	move.w	#0,(printm).w
	movea.w	#(BiBuf-M68K_RAM),a1
	jsr	(printsmall).l
	movem.l	(sp)+,d0-d4/a0-a1
	rts

BiNum								;d0 = 0-999 as text at (a0)+
	ext.l	d0
	divu.w	#100,d0
	tst.w	d0
	beq.s	.t
	addi.b	#'0',d0
	move.b	d0,(a0)+
	clr.w	d0
	swap	d0
	divu.w	#10,d0
	bra.s	.d
.t	swap	d0
	ext.l	d0
	divu.w	#10,d0
	tst.w	d0
	beq.s	.u
.d	addi.b	#'0',d0
	move.b	d0,(a0)+
.u	swap	d0
	addi.b	#'0',d0
	move.b	d0,(a0)+
	rts

BiMods							;ModList's names, comma separated, wrapped at 30 columns from row 7, every 2nd row below d7
	lea	ModList,a0
	moveq	#7,d2					;(a row is 8 pixels, the font 10: every 2nd row)
.line	movea.w	#(BiBuf+2-M68K_RAM),a1
	moveq	#0,d5					;chars on this line
.name	movea.l	a0,a2					;the next name's length
	moveq	#0,d6
.ln	move.b	(a2)+,d4
	beq.s	.lend
	cmpi.b	#',',d4
	beq.s	.lend
	addq.w	#1,d6
	bra.s	.ln
.lend	move.w	d5,d4
	add.w	d6,d4
	tst.w	d5
	beq.s	.fits					;a name longer than a line still goes on its own
	addq.w	#2,d4
	cmpi.w	#30,d4
	bhi.s	.flush
	move.b	#',',(a1)+
	move.b	#' ',(a1)+
	addq.w	#2,d5
.fits	subq.w	#1,d6
	bmi.s	.nx
.cp	move.b	(a0)+,(a1)+
	addq.w	#1,d5
	dbf	d6,.cp
.nx	move.b	(a0)+,d4				;',' or the end
	bne.s	.name
	bsr.s	.print
	rts
.flush	bsr.s	.print
	addq.w	#2,d2
	cmp.w	d7,d2
	bhs.s	.r
	bra.s	.line
.print	clr.b	(a1)
	movem.l	d0-d3/a0,-(sp)
	lea	(BiBuf+2).w,a0
	moveq	#40,d0
	moveq	#9,d1
	move.w	#$4000,d3				;palette line 2 (yellow)
	bsr.w	BiTextRam
	movem.l	(sp)+,d0-d3/a0
.r	rts

BiPal								;line 0 white, 1 green, 2 yellow, 3 red (font pixels 1 main, 4/6 shade)
	dc.w	0,$EEE,0,0,$888,0,$444,0,0,0,0,0,0,0,0,0
	dc.w	0,$0E0,0,0,$080,0,$040,0,0,0,0,0,0,0,0,0
	dc.w	0,$0EE,0,0,$088,0,$044,0,0,0,0,0,0,0,0,0
	dc.w	0,$00E,0,0,$008,0,$004,0,0,0,0,0,0,0,0,0

	include	..\output\obj\modinfo.inc
