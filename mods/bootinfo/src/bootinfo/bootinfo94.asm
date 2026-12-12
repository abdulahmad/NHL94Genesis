;	bootinfo mod: the boot screen every modded ROM shows (Begin, after KillCrowd and the pcsprites cartridge check):
;	the league, team count, build date and mods (output/obj/modinfo.inc, written by tools/build.js), then the NHL94.com
;	notice. Start skips a page. The mods list uses its own 8x8 font (bootfont94.asm, X11 misc-fixed 5x8, public
;	domain) at VRAM tiles $420-$47E (= $400 + the ASCII code). RAM: PALflag+$940-$99F (a String built for printsmall)

BiBuf		equ	PALflag+$940		;length word + up to 68 text bytes
BiExtra		equ	PALflag+$988		;long: a routine that adds rows to page 1 (pcsprites' PcsCheck), used only when
BiMagic		equ	PALflag+$98C		;long: 'ROWS' (Begin does not clear this RAM: power-on garbage must not be called)
BiPages		equ	PALflag+$990		;2 x ('PAGE', routine): extra pages after page 1 (pcsprites $990, msu $998)

BootInfo							;Begin: the two pages
	movem.l	d0-d7/a0-a6,-(sp)
	IF EXPANSION
	jsr	(LgRosterPick).l		;expansion with several rosters: which one to play (mods/expansion rosters94.asm)
	ENDIF
	bsr.w	BiSetup
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,3,1,'NHL HOCKEY 94'
	lea	ModName,a0
	moveq	#22,d0
	moveq	#18,d1
	moveq	#1,d2
	move.w	#$4000,d3
	bsr.w	BiText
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
	lea	ModList,a0
	moveq	#-1,d0
	moveq	#9,d1
	moveq	#7,d2
	move.w	#$4000+$400,d3			;yellow, the 8x8 font
	bsr.w	BiGrid
	jsr	(printsmallz).l			;(Abdul 2026-12-11: a button opens the list of every mod in the ROM)
	String	CC_SetMapAndPosition,0,1,3,9,'PRESS A TO SEE THE MODS'
	move.l	(sp)+,d0
	beq.s	.nox2
	movea.l	d0,a0
	jsr	(a0)					;pcsprites: the cartridge check rows (13-23)
.nox2
	moveq	#1,d4					;A opens the mods list
	bsr.w	BiWait
	lea	(BiPages).w,a2			;mods' help pages (pcsprites: SSF2 banks not reached; msu: no Mega CD)
	moveq	#1,d5
.pg	cmpi.l	#'PAGE',(a2)
	bne.s	.pn
	clr.l	(a2)
	movem.l	d5/a2,-(sp)				;(BiSetup's calls use a2)
	bsr.w	BiSetup
	movea.l	4(sp),a2
	movea.l	4(a2),a0
	jsr	(a0)
	moveq	#0,d4
	bsr.w	BiWait
	movem.l	(sp)+,d5/a2
.pn	addq.w	#8,a2
	dbf	d5,.pg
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
	moveq	#0,d4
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
	move.w	#BiGrey,d4				;the small font again in light grey (colour 3 of line 0, no shadow): the countdown
	movea.l	#SmallFontMap+8,a2
	jsr	(DecompressGraphicsWithRemap).l
	dc.b	$03,$03,$45,$67,$89,$AB,$CD,$EF	;(1 -> 3; its shadow pixels 2 left out)
	clr.l	(remapTablePtr).w		;(the next DecompressGraphics plain again)
	move.w	#1,(smallfontchars).w	;(the white font's, as AddSmallFont set it)
	clr.w	(printfontset).w
	move.l	#$44000002,(Vctrl).l	;VRAM write $8400 = tile $420: the mods list's 8x8 font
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

BiGrey	equ	$300						;the light grey small font's first tile (VRAM $6000: free on these pages)
BiSecs	equ	8							;seconds a page waits for Start (Abdul 2026-12-08: twice the first 4)

BiWait							;fade in, then a countdown on row 26: WAIT N SECONDS OR PRESS START, PRESS START
								;flashing from 2 seconds in; Start (any button) or the end of it: black
								;(interrupts off again). d4 <> 0: A opens the mods list (BiList) instead
	move.b	#$40,(IO_CT1_CTRL+1).l	;pads: TH as output (Detect4WayPlay, after this screen, sets the ports up; without
	move.b	#$40,(IO_CT2_CTRL+1).l	;this no button is read here)
	move.w	#$18,(palcount).w
	moveq	#BiSecs,d5				;d5 = seconds left
	moveq	#0,d6					;d6 = 4-frame ticks since the countdown began
.sec	moveq	#14,d7					;15 ticks = 1 second
.wait	bsr.s	BiCount
	move	#$2500,sr
	moveq	#4,d0
	jsr	(waitx).l
	move	#$2700,sr
	tst.w	d1
	beq.s	.nob
	tst.w	d4
	beq.s	.out
	btst	#6,d1					;A?
	beq.s	.out
	bsr.w	BiList					;the list, until Start: then on to the next page
	bra.s	.out
.nob	addq.w	#1,d6
	dbf	d7,.wait
	subq.w	#1,d5
	bne.s	.sec
.out	move	#$2500,sr
	jsr	(forceblack).l
	moveq	#$18,d0
	jsr	(waitx).l
	move	#$2700,sr
	rts

BiCount							;row 26: WAIT d5 SECOND(S) OR, then PRESS START (yellow) shown, or blank on the
								;off half of each 32 frames once d6 >= 30 ticks (2 seconds)
	movem.l	d0-d3/a0-a1,-(sp)
	lea	(BiBuf+2).w,a0
	move.l	#'WAIT',(a0)+
	move.b	#' ',(a0)+
	move.w	d5,d0
	bsr.w	BiNum
	lea	.many(pc),a1
	moveq	#23,d1					;PRESS START's column
	cmp.w	#1,d5
	bne.s	.c
	lea	.one(pc),a1
	moveq	#22,d1
.c	move.b	(a1)+,(a0)+
	bne.s	.c
	move.w	d1,-(sp)
	moveq	#5,d1
	moveq	#26,d2					;(a row below the pages' last lines)
	moveq	#0,d3					;light grey (Abdul 2026-12-08: apart from the list above)
	move.w	(smallfontchars).w,-(sp)
	move.w	#BiGrey,(smallfontchars).w
	bsr.w	BiTextRam
	move.w	(sp)+,(smallfontchars).w
	move.w	(sp)+,d1
	lea	.press(pc),a0
	cmp.w	#30,d6
	blt.s	.p
	btst	#3,d6
	beq.s	.p
	lea	.blank(pc),a0
.p	moveq	#12,d0
	move.w	#$4000,d3				;yellow
	bsr.w	BiText
	movem.l	(sp)+,d0-d3/a0-a1
	rts
.many	dc.b	' SECONDS OR ',0
.one	dc.b	' SECOND OR ',0
.press	dc.b	'PRESS START ',0
.blank	dc.b	'            ',0
	even

BiRows	equ	22							;the list's rows on screen (3-24)

BiList							;the mods list (ModMods, ModModsN lines): Up/Down a line (held: every 4 frames),
								;Left/Right a page, Start (or B) closes it; the screen black again on the way out
	movem.l	d0-d7/a0-a2,-(sp)
	move	#$2500,sr
	jsr	(forceblack).l
	moveq	#$18,d0
	jsr	(waitx).l
	move	#$2700,sr
	bsr.w	BiSetup
	lea	(BiBuf+2).w,a0				;row 1: MODS IN THIS ROM (N)
	move.w	#ModModsN,d0
	bsr.w	BiNum
	clr.b	(a0)
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,3,1,'MODS IN THIS ROM'
	lea	(BiBuf+2).w,a0
	moveq	#4,d0
	moveq	#20,d1
	moveq	#1,d2
	move.w	#$4000,d3
	bsr.w	BiTextRam
	moveq	#0,d5					;d5 = the first line shown
	bsr.w	BiLines
	lea	.help(pc),a0
	moveq	#38,d0
	moveq	#3,d1
	moveq	#26,d2
	moveq	#0,d3
	move.w	(smallfontchars).w,-(sp)
	move.w	#BiGrey,(smallfontchars).w
	bsr.w	BiText
	move.w	(sp)+,(smallfontchars).w
	move.w	#$18,(palcount).w		;fade in
	moveq	#0,d6					;d6 = frames a direction has been held
.lp	move	#$2500,sr
	moveq	#4,d0
	jsr	(waitx).l
	move	#$2700,sr
	move.w	d1,d7					;new presses
	bne.s	.new
	move.w	(waitxpad).w,d7			;none: a direction held for 12 frames repeats
	andi.w	#$F,d7
	beq.s	.lp0
	addq.w	#4,d6
	cmpi.w	#12,d6
	blo.s	.lp
	bra.s	.go
.lp0	moveq	#0,d6
	bra.s	.lp
.new	moveq	#0,d6
	move.b	d7,d0
	andi.b	#$90,d0					;Start or B: close
	bne.s	.out
.go	move.w	d5,d1					;d1 = the first line wanted
	btst	#0,d7
	beq.s	.n1
	subq.w	#1,d1
.n1	btst	#1,d7
	beq.s	.n2
	addq.w	#1,d1
.n2	btst	#2,d7
	beq.s	.n3
	subi.w	#BiRows,d1
.n3	btst	#3,d7
	beq.s	.n4
	addi.w	#BiRows,d1
.n4	move.w	#ModModsN-BiRows,d0		;the last first line
	bpl.s	.n5
	moveq	#0,d0
.n5	cmp.w	d0,d1
	ble.s	.n6
	move.w	d0,d1
.n6	tst.w	d1
	bpl.s	.n7
	moveq	#0,d1
.n7	cmp.w	d5,d1
	beq.s	.lp
	move.w	d1,d5
	bsr.w	BiLines
	bra.s	.lp
.out	movem.l	(sp)+,d0-d7/a0-a2
	rts
.help	dc.b	'UP DOWN TO SCROLL    START TO GO ON',0
	even

BiLines							;the list's rows 3-24 from line d5: code yellow, title white (8x8 font); the
	movem.l	d0-d4/a0,-(sp)			;arrows at column 38 of rows 3 / 24 when there is more above / below
	lea	ModMods,a0
	move.w	d5,d0
	bra.s	.sk1
.sk	tst.b	(a0)+
	bne.s	.sk
.sk1	dbf	d0,.sk
	move.w	d5,d4					;d4 = the line's number
	moveq	#3,d2
.row	moveq	#1,d1
	bsr.w	BiAt
	moveq	#37-1,d1				;37 columns (1-37)
	moveq	#0,d3					;d3 = column in the line
.ch	moveq	#' ',d0
	cmpi.w	#ModModsN,d4
	bhs.s	.put
	move.b	(a0),d0
	beq.s	.sp
	addq.w	#1,a0
	bra.s	.put
.sp	moveq	#' ',d0
.put	ori.w	#$400,d0
	cmpi.w	#8,d3
	bhs.s	.wh
	ori.w	#$4000,d0				;the code: yellow
.wh	move.w	d0,(Vdata).l
	addq.w	#1,d3
	dbf	d1,.ch
	cmpi.w	#ModModsN,d4
	bhs.s	.nx
.end	tst.b	(a0)+					;past the line's 0
	bne.s	.end
.nx	addq.w	#1,d4
	addq.w	#1,d2
	cmpi.w	#3+BiRows,d2
	blo.s	.row
	moveq	#38,d1					;the arrows
	moveq	#3,d2
	bsr.w	BiAt
	move.w	#$400+' ',d0
	tst.w	d5
	beq.s	.a1
	move.w	#$4400+'^',d0
.a1	move.w	d0,(Vdata).l
	moveq	#3+BiRows-1,d2
	bsr.w	BiAt
	move.w	#$400+' ',d0
	move.w	d5,d1
	addi.w	#BiRows,d1
	cmpi.w	#ModModsN,d1
	bhs.s	.a2
	move.w	#$4400+'v',d0
.a2	move.w	d0,(Vdata).l
	movem.l	(sp)+,d0-d4/a0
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


BiGrid								;a list (names split by ',', 0 ends it) in 3 columns of 10 from x = d1, row d2
	movem.l	d0-d1/d3-d7/a1,-(sp)		;and down, attribute d3; d0 = most names (-1 = all). A name of more than 9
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
.lx	cmpi.w	#9,d4
	bls.s	.fit
	tst.w	d7						;a long one: a row of its own
	beq.s	.fit
	moveq	#0,d7
	addq.w	#1,d2
.fit	move.w	d7,d1
	mulu.w	#10,d1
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
	cmpi.w	#9,d4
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


BiPal								;line 0 white, 1 green, 2 yellow, 3 red: the small font's pixels 1, its shadow pixels 2
									;black (no shadow); line 0's 3: the grey countdown font
	dc.w	0,$EEE,0,$AAA,0,0,0,0,0,0,0,0,0,0,0,0
	dc.w	0,$0E0,0,0,0,0,0,0,0,0,0,0,0,0,0,0
	dc.w	0,$0EE,0,0,0,0,0,0,0,0,0,0,0,0,0,0
	dc.w	0,$00E,0,0,0,0,0,0,0,0,0,0,0,0,0,0

	include	bootinfo\bootfont94.asm
	include	..\output\obj\modinfo.inc
