;	pcsprites mod: the controller setup's jersey selector, laid with the pool past 2 MB (includeHigh: the code
;	below 2 MB is short on a league cartridge). Called only through PcsJsStart / PcsJsStep (pcs94.asm), which map
;	the ROM at $200000 around the call (MapRomWanted keeps VBlank from mapping the backup RAM back meanwhile).

;	---- the controller setup's jersey selector (season mod's screen, when this mod is in: PCSPRITES). Visitors on the
;	left (their banner at x 3), home on the right (x $1A); each side's skater (frame PcsJFrame in the jersey) at the
;	screen edge (NHL 95 PC's anthem skater) in line 2 (home) / 3 (visitors), the jersey's name on row 9 under the banner between yellow arrows

PcsJsStartH							;the screen is set up (fonts, banners, backdrop): first choices, the white font, both sides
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
	rts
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

PcsJsStepH							;d1 = side (0 home, 1 visitors), d0 = +1 / -1: that side's next / previous jersey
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
	move.w	(a3),d2					;the selector's order: the side's own jersey, the alternates, the other one.
	cmp.w	d1,d2					;choice -> place: own 0, alternate k (choice 2 + k) 1 + k, the other last
	bne.s	.o1
	moveq	#0,d2
	bra.s	.o3
.o1	cmpi.w	#2,d2
	blo.s	.o2
	subq.w	#1,d2
	bra.s	.o3
.o2	move.w	d3,d2
	subq.w	#1,d2
.o3	add.w	d5,d2
	bpl.s	.lo
	move.w	d3,d2
	subq.w	#1,d2
.lo	cmp.w	d3,d2
	blo.s	.ok
	moveq	#0,d2
.ok	tst.w	d2						;place -> choice
	bne.s	.c1
	move.w	d1,d2
	bra.s	.c3
.c1	move.w	d3,d0
	subq.w	#1,d0
	cmp.w	d0,d2
	beq.s	.c2
	addq.w	#1,d2
	bra.s	.c3
.c2	moveq	#1,d2
	sub.w	d1,d2
.c3	move.w	d2,(a3)
	bsr.w	PcsJsSide
	move.w	#$64,(palcount).w		;the new colours now
	movem.l	(sp)+,d0-d7/a0-a6
	rts

PcsJsSide							;d1 = side (0 home, 1 visitors): its jersey's colours, skater and name. ROM mapped
	move.w	d1,d7
	move.w	(HomeTeam).w,d0
	tst.w	d7
	beq.s	.t
	move.w	(VisTeam).w,d0
.t	jsr	(PcsPick).l					;a0 = colours, a1 = tile list / 0, a2 = frame table, d2 = bank, d3 = jersey
	movea.w	#(palfadenew+$40-M68K_RAM),a3
	tst.w	d7
	beq.s	.p
	lea	$20(a3),a3
	PcsSetWin	#7,7
	tst.w	d2
	beq.s	.c
	PcsSetWin	d2,7
	bra.s	.c
.p
	PcsSetWin	#6,6
	tst.w	d2
	beq.s	.c
	PcsSetWin	d2,6
.c	moveq	#7,d0
.cp	move.l	(a0)+,(a3)+
	dbf	d0,.cp
	move.w	d3,-(sp)				;the jersey, for its name
	move.w	(disflags).w,-(sp)
	bset	#dfng,(disflags).w
;	the anthem skater: NHL 95 PC's anthem frame drawn through the jersey's template (PcsAnthem, 480 bytes a template;
;	PcsALut: per jersey the SSF2 half's and the base half's template) into PcsJChars (+16 for the visitors), sprites
;	0-1 (home) / 2-3 of the sprite table
	move.w	d2,-(sp)
	jsr	(PcsCLutOf).l				;a1 = the jersey's crest cell table for this half (d1 used)
	movea.l	a1,a3
	lea	PcsALut,a4
	move.w	d3,d0
	add.w	d0,d0
	add.w	d0,d0
	move.w	0(a4,d0.w),d5			;the SSF2 half's template
	tst.w	d2
	bne.s	.fu
	move.w	2(a4,d0.w),d5			;the base template
.fu	mulu.w	#480,d5
	lea	PcsAnthem,a1
	adda.l	d5,a1
	move.w	#PcsJChars,d4
	tst.w	d7
	beq.s	.ch
	addi.w	#16,d4
.ch	move.w	d4,d0
	lsl.w	#5,d0
	jsr	(Vmaddr).l				;a0 = Vdata
	lea	PcsACrest,a2				;15 tiles, a word at a time: the crest's nibbles in the jersey's colours
	moveq	#0,d5					;the word's first nibble
	move.w	#15*16-1,d1
.w	move.w	(a1)+,d0
.pt	move.w	(a2),d6
	sub.w	d5,d6
	cmpi.w	#3,d6
	bhi.s	.wo					;not in this word (the $FFFF end never is)
	neg.w	d6
	addq.w	#3,d6
	lsl.w	#2,d6					;the nibble's shift
	moveq	#15,d2
	lsl.w	d6,d2
	not.w	d2
	and.w	d2,d0
	moveq	#0,d2
	move.b	2(a2),d2
	move.b	0(a3,d2.w),d2
	andi.w	#15,d2
	lsl.w	d6,d2
	or.w	d2,d0
	addq.w	#4,a2
	bra.s	.pt
.wo	move.w	d0,(a0)
	addq.w	#4,d5
	dbf	d1,.w
	move.w	(sp)+,d2
	move.w	d7,d0					;the two sprites: slots side x 2, +1
	lsl.w	#4,d0
	add.w	(VSPRITES).w,d0
	jsr	(Vmaddr).l
	move.w	d7,d3
	add.w	d3,d3					;d3 = the first slot
	move.w	#$4000,d1				;line 2 (home) / 3 (visitors)
	tst.w	d7
	beq.s	.ln
	move.w	#$6000,d1
.ln	move.w	#296+128,d6				;x: home at the right edge, the visitors at the left
	tst.w	d7
	beq.s	.x
	move.w	#0+128,d6
.x	move.w	#48+128,(a0)			;top: 3 x 4 tiles from y 48
	move.w	d3,d0
	addq.w	#1,d0
	ori.w	#$B00,d0
	move.w	d0,(a0)
	move.w	d4,d0
	or.w	d1,d0
	move.w	d0,(a0)
	move.w	d6,(a0)
	move.w	#80+128,(a0)			;feet: 3 x 1 tiles at y 80, linked to the other side's (the last: 0)
	move.w	d3,d0
	addq.w	#2,d0
	cmpi.w	#4,d0
	blo.s	.k
	moveq	#0,d0
.k	ori.w	#$800,d0
	move.w	d0,(a0)
	move.w	d4,d0
	addi.w	#12,d0
	or.w	d1,d0
	move.w	d0,(a0)
	move.w	d6,(a0)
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

;	---- the boot page's cartridge check (bootinfo mod), called through PcsCheck / PcsHelp with the ROM mapped

PcsCheckH							;the cartridge check rows of the boot page (rows 13-23; bootinfo set the screen up)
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
	bsr.w	.cmp
	beq.s	.gr
	move.w	#$6000,(printa).w
.gr	jsr	(printsmall).l
	movea.w	#(PcsBuf+2-M68K_RAM),a0
	jsr	(PcsExtra).l
	addq.w	#PcsNumBase,d0
	bsr.w	PcsNum
	bsr.w	PcsBufEnd
	move.w	#28,(printx).w
	move.w	#17,(printy).w
	jsr	(printsmall).l
	bsr.w	.cmp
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
	jsr	(PcsWant).l				;(0 on the 4 MB ROM)
	bsr.w	PcsNum
	bsr.w	.tpl
	move.w	#23,(printy).w
	bsr.w	.cmp
	beq.s	.wh
	move.w	#$6000,(printa).w		;red: not reachable on this cart
.wh	jsr	(printsmall).l
	rts
.cmp	movem.l	d1/a0,-(sp)				;eq (and hs): the SSF2 templates this ROM file has are all reachable
	jsr	(PcsWant).l
	move.w	d0,d1
	jsr	(PcsExtra).l
	cmp.w	d1,d0
	movem.l	(sp)+,d1/a0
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

PcsHelpH								;bootinfo's extra page when the SSF2 banks are not all reachable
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

