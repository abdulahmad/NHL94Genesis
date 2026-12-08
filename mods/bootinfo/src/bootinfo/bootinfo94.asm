;	bootinfo mod: the boot screen every modded ROM shows (Begin, after KillCrowd and pcsprites' PcsBoot): the ROM's
;	name, league, team count, build date and mods (output/obj/modinfo.inc, written by tools/build.js), with the
;	pcsprites cartridge check on the same page when that mod is in; then the NHL94.com notice. Start skips a page.
;	Its own 8x8 font (bootfont94.asm, X11 misc-fixed 5x8, public domain) at VRAM tiles $20-$7E = the ASCII codes, so a
;	character's map entry is attribute + code. RAM: PALflag+$988-$98F

BiExtra		equ	PALflag+$988		;long: a routine that adds rows to page 1 (pcsprites' PcsCheck), used only when
BiMagic		equ	PALflag+$98C		;long: 'ROWS' (Begin does not clear this RAM: power-on garbage must not be called)
BiWhite		equ	$0000				;map attributes: palette lines 0-3
BiGreen		equ	$2000
BiYellow	equ	$4000
BiRed		equ	$6000


BootInfo							;Begin: the two pages
	movem.l	d0-d7/a0-a6,-(sp)
	moveq	#0,d6					;the extra rows' routine, if pcsprites gave one
	cmpi.l	#'ROWS',(BiMagic).w
	bne.s	.nox
	move.l	(BiExtra).w,d6
	clr.l	(BiMagic).w
.nox	bsr.w	BiSetup
	bsr.w	BiPz
	dc.b	3,1,0,'NHL HOCKEY 94',0
	even
	lea	ModName,a0
	moveq	#18,d1
	moveq	#1,d2
	move.w	#BiYellow,d3
	bsr.w	BiPrint
	bsr.w	BiPz
	dc.b	3,3,0,'LEAGUE',0
	even
	lea	ModLeague,a0
	moveq	#11,d1
	moveq	#3,d2
	move.w	#BiGreen,d3
	bsr.w	BiPrint
	bsr.w	BiPz
	dc.b	3,4,0,'TEAMS',0
	even
	lea	-8(sp),sp				;the team count as text
	movea.l	sp,a0
	move.w	#ModTeams,d0
	bsr.w	BiNum
	clr.b	(a0)
	movea.l	sp,a0
	moveq	#11,d1
	moveq	#4,d2
	move.w	#BiGreen,d3
	bsr.w	BiPrint
	lea	8(sp),sp
	bsr.w	BiPz
	dc.b	20,4,0,'BUILT',0
	even
	lea	ModDate,a0
	moveq	#27,d1
	moveq	#4,d2
	move.w	#BiGreen,d3
	bsr.w	BiPrint
	bsr.w	BiPz
	dc.b	3,6,0,'MODS',0
	even
	lea	ModList,a0
	moveq	#-1,d0
	moveq	#3,d1
	moveq	#7,d2
	move.w	#BiYellow,d3
	bsr.w	BiGrid					;d2 = the row after the mods
	tst.l	d6
	beq.s	.nox2
	addq.w	#1,d2
	movea.l	d6,a0
	jsr	(a0)					;pcsprites: the cartridge check rows from row d2
.nox2	bsr.w	BiPz
	dc.b	14,26,0,'PRESS START',0
	even
	bsr.w	BiWait
	bsr.w	BiSetup
	bsr.w	BiPz
	dc.b	11,6,2,'THIS ROM IS FREE.',0
	even
	bsr.w	BiPz
	dc.b	5,10,0,'IT IS MADE FREELY AVAILABLE IN',0
	even
	bsr.w	BiPz
	dc.b	5,12,0,'THE NHL94.COM COMMUNITY.',0
	even
	bsr.w	BiPz
	dc.b	5,16,3,'IF YOU PAID FOR IT,',0
	even
	bsr.w	BiPz
	dc.b	5,18,3,'YOU WERE SCAMMED.',0
	even
	bsr.w	BiPz
	dc.b	5,22,1,'GET IT FREE AT NHL94.COM',0
	even
	bsr.w	BiWait
	movem.l	(sp)+,d0-d7/a0-a6
	rts

BiSetup								;a blank 40-column screen, the font in VRAM and 4 text colours (screen off,
	move.l	#vb2,(VBint).w			;interrupts off until BiWait)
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
	move.l	#$44000000,(Vctrl).l	;VRAM write $0400 = tile $20
	lea	BiFont(pc),a0
	move.w	#(($7F-$20)*8)-1,d1
.font	move.l	(a0)+,(Vdata).l
	dbf	d1,.font
	movea.l	#BiPal,a0
	movea.w	#(palfadenew-M68K_RAM),a1
	moveq	#$3F,d1
.cp	move.w	(a0)+,(a1)+
	dbf	d1,.cp
	rts

BiWait								;pads set up, fade in, about 4 seconds or a button, then black (interrupts off)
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

BiAt								;the VDP writes to map 1 at x = d1, y = d2 (128-cell rows: setVram_0's 128x32)
	movem.l	d0-d1,-(sp)
	move.w	d2,d0
	lsl.w	#8,d0
	add.w	d1,d1
	add.w	d1,d0
	add.w	(VmMAP1).w,d0
	moveq	#0,d1
	move.w	d0,d1
	andi.w	#$3FFF,d1
	ori.w	#$4000,d1
	swap	d1
	rol.w	#2,d0
	andi.w	#3,d0
	move.w	d0,d1
	move.l	d1,(Vctrl).l
	movem.l	(sp)+,d0-d1
	rts

BiPz								;the text after the call: dc.b x, y, palette line, 'TEXT', 0 (then even)
	movea.l	(sp),a0
	moveq	#0,d1
	move.b	(a0)+,d1
	moveq	#0,d2
	move.b	(a0)+,d2
	moveq	#0,d3
	move.b	(a0)+,d3
	ror.w	#3,d3					;palette line to bits 13-14
	bsr.s	BiPrint
	move.l	a0,d0
	addq.l	#1,d0
	andi.w	#$FFFE,d0
	move.l	d0,(sp)					;return past the text
	rts

BiPrint								;a0 = text (0 ends it) at x = d1, y = d2 in attribute d3. Out: a0 past the 0
	bsr.s	BiAt
	move.l	d0,-(sp)
.c	moveq	#0,d0
	move.b	(a0)+,d0
	beq.s	.x
	or.w	d3,d0
	move.w	d0,(Vdata).l
	bra.s	.c
.x	move.l	(sp)+,d0
	rts

BiGrid								;a list (names split by ',', 0 ends it) in 3 columns of 12 from x = d1, row d2
	movem.l	d0-d1/d3-d7/a1,-(sp)		;and down, attribute d3; d0 = most names (-1 = all). A name of more than 11
	move.w	d1,d6					;takes a whole row. Out: a0 at the next name (or the 0), d2 = the row after
	moveq	#0,d7					;the column (0-2)
.item	tst.w	d0
	beq.s	.done
	tst.b	(a0)
	beq.s	.done
	movea.l	a0,a1					;its length
	moveq	#0,d4
.ln	move.b	(a1)+,d5
	beq.s	.lx
	cmpi.b	#',',d5
	beq.s	.lx
	addq.w	#1,d4
	bra.s	.ln
.lx	cmpi.w	#11,d4
	bls.s	.fit
	tst.w	d7						;a long one: a row of its own
	beq.s	.fit
	moveq	#0,d7
	addq.w	#1,d2
.fit	move.w	d7,d1
	mulu.w	#12,d1
	add.w	d6,d1
	bsr.w	BiAt
.ch	moveq	#0,d5
	move.b	(a0)+,d5
	beq.s	.end
	cmpi.b	#',',d5
	beq.s	.sep
	or.w	d3,d5
	move.w	d5,(Vdata).l
	bra.s	.ch
.end	subq.w	#1,a0					;(stay on the 0)
.sep	subq.w	#1,d0
	addq.w	#1,d7
	cmpi.w	#11,d4
	bls.s	.col
	moveq	#3,d7					;a long name filled the row
.col	cmpi.w	#3,d7
	blo.s	.item
	moveq	#0,d7
	addq.w	#1,d2
	bra.s	.item
.done	tst.w	d7
	beq.s	.r
	addq.w	#1,d2					;a part row
.r	movem.l	(sp)+,d0-d1/d3-d7/a1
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

BiPal								;line 0 white, 1 green, 2 yellow, 3 red (font colour 1)
	dc.w	0,$EEE,0,0,0,0,0,0,0,0,0,0,0,0,0,0
	dc.w	0,$0E0,0,0,0,0,0,0,0,0,0,0,0,0,0,0
	dc.w	0,$0EE,0,0,0,0,0,0,0,0,0,0,0,0,0,0
	dc.w	0,$00E,0,0,0,0,0,0,0,0,0,0,0,0,0,0

	include	bootinfo\bootfont94.asm
	include	..\output\obj\modinfo.inc
