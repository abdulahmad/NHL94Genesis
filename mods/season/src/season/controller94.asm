;	Controller setup before name entry and the scouting report. Ported from NHL 95 goal95.asm (new in 95).
;	Runs from Opening2 when SEASON=1. Practice Mode UI only appears when sflags9 bit 7 is set (never in this port).
;	Pad 1 starts on home, or in the playoffs on the user's playoff team (NHL 96 Genesis's SetContTeams).

SetContTeams	;Pick the team of each pad (cont1team ... cont4team). A demo or a timeout clears all pads
	if	PCSPR
	jsr	(PcsJsReset).l			;pcsprites: every game starts in home and away jerseys (no pick kept from the last game)
	endif
	tst.w	(demoflag).w
	bmi.w	.setup
.clear
	if	PCSPR
	jsr	(PcsJsEnd).l			;pcsprites' jersey selector: the skaters off
	endif
	clr.w	(cont1team).w
	clr.w	(cont2team).w
	clr.w	(cont3team).w
	clr.w	(cont4team).w
	rts
.setup
	clr.w	(setupvalues).w
	clr.w	(setupvalues+2).w
	move.w	#1,(cont1team).w
	bsr.w	PadOnPlayoffTeam
	clr.w	(cont2team).w
	clr.w	(cont3team).w
	clr.w	(cont4team).w
	bsr.w	ControllerSetupScreen
	bsr.w	PrintPracticeTitle
	bsr.w	DrawPadSetup
	btst	#7,(sflags9).w
	beq.w	.2
	bsr.w	PrintPracticePlayers
.2
	move.w	#$18,(palcount).w
	bclr	#2,(disflags).w
	clr.w	(carddelay).w
.frame
	move.w	(vcount).w,d0
.wait
	cmp.w	(vcount).w,d0
	beq.s	.wait
	addq.w	#1,(carddelay).w
	cmpi.w	#$5460,(carddelay).w
	bge.s	.clear
	bsr.w	ReadAllPads
	tst.w	(TempLegSpd).w
	beq.w	.keys
	clr.w	(carddelay).w
.keys
	btst	#7,(TempLegSpd+1).w
	bne.w	.exit
	btst	#1,(TempLegSpd+1).w
	beq.w	.up
	tst.w	(setupvalues).w
	bne.w	.up
	btst	#7,(sflags9).w
	beq.w	.up
	eori.w	#1,(setupvalues).w
	bsr.w	PrintPracticeTitle
.up
	btst	#0,(TempLegSpd+1).w
	beq.w	.pads
	tst.w	(setupvalues).w
	beq.w	.pads
	eori.w	#1,(setupvalues).w
	bsr.w	PrintPracticeTitle
.pads
	move.w	#1,d4
	tst.w	(FourWayPlay).w
	beq.w	.8
	btst	#0,(gmode2).w
	bne.w	.8
	move.w	#3,d4
.8
	movea.l	#cont1team,a0
	movea.l	#TempWord1+1,a3
.pad
	move.b	(a3),d1
	if	PCSPR					;pcsprites' jersey selector: up / down on a pad with a team picks that team's jersey
	move.w	(a0),d0
	beq.s	.nj						;on the CPU
	move.w	d1,-(sp)
	subq.w	#1,d0					;cont team 1 = home (side 0), 2 = visitors (side 1)
	move.w	d0,d1
	moveq	#-1,d0
	btst	#0,1(sp)
	bne.s	.js
	moveq	#1,d0
	btst	#1,1(sp)
	beq.s	.nj2
.js	jsr	(PcsJsStep).l
.nj2	move.w	(sp)+,d1
.nj
	endif
	btst	#2,d1
	beq.w	.right
	tst.w	(setupvalues).w
	bne.w	.fewer
	move.w	(a0),d0
	cmp.w	#2,d0
	beq.w	.right
	movea.l	#ContTeamOrder1,a4
	move.b	(a4,d0.w),d0
	move.w	d0,(a0)
	bsr.w	DrawPadSetup
	bra.w	.nextpad
.fewer
	subq.w	#1,(setupvalues+2).w
	bpl.w	.11
	move.w	#7,(setupvalues+2).l
.11
	bsr.w	PrintPracticePlayers
	bra.w	.nextpad
.right
	btst	#3,d1
	beq.w	.nextpad
	tst.w	(setupvalues).w
	bne.w	.more
	move.w	(a0),d0
	cmp.w	#1,d0
	beq.w	.nextpad
	movea.l	#ContTeamOrder2,a4
	move.b	(a4,d0.w),d0
	move.w	d0,(a0)
	bsr.w	DrawPadSetup
	bra.w	.nextpad
.more
	addq.w	#1,(setupvalues+2).w
	cmpi.w	#7,(setupvalues+2).l
	ble.w	.14
	move.w	#0,(setupvalues+2).w
.14
	bsr.w	PrintPracticePlayers
	bra.w	*+4
.nextpad
	addq.w	#2,a0
	addq.w	#2,a3
	dbf	d4,.pad
	bra.w	.frame
.exit
	if	PCSPR
	jmp	(PcsJsEnd).l
	endif
	rts

PadOnPlayoffTeam	;The playoffs (Play Mode 1-3, not a shootout): pad 1 starts on the user's playoff team
	;(potree at potreeteam), home or visitors, as NHL 96 Genesis's SetContTeams does (the cartridge's
	;FigureJoy put it there before this screen). Out of the playoffs, or the team not in this game: home
	movem.l	d0-d1/a0,-(sp)
	move.w	(OptPlayMode).w,d0
	beq.s	.x						;regular season (exhibition)
	cmpi.w	#3,d0
	bhi.s	.x						;shootout, the season modes
	btst	#0,(gmode2).w
	bne.s	.x
	move.w	(potreeteam).w,d1
	cmpi.w	#$F,d1
	bhi.s	.x						;no user team on the tree
	movea.w	#(potree-M68K_RAM),a0
	moveq	#0,d0
	move.b	(a0,d1.w),d0
	cmp.w	(VisTeam).w,d0
	bne.s	.x
	move.w	#2,(cont1team).w		;the user's team is the visitors
.x	movem.l	(sp)+,d0-d1/a0
	rts

ContTeamOrder1	;Pad team order tables for SetContTeams
	dc.b	2,0,2,$FF

ContTeamOrder2
	dc.b	1,1,0,$FF

PrintPracticePlayers	;Practice Mode is out of scope in the 94 season port
	rts

PrintPlayerCount
	rts

DrawPadSetup	;Draw the pads, their icons (DrawPadIcon) and the cursor (DrawPadCursor)
	if	PCSPR
	bra.w	JsPadSetup
	endif
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	#$A,(printy).w
	move.w	#1,d4
	tst.w	(FourWayPlay).w
	beq.w	.0
	btst	#0,(gmode2).w
	bne.w	.0
	move.w	#3,d4
.0
	movea.l	#cont1team,a0
	move.w	#0,d7
.loop
	move.w	(printy).w,-(sp)
	subq.w	#1,(printy).w
	movea.l	#BlankLineTxt,a1
	bsr.w	PrintSetupStr
	addq.w	#1,(printy).w
	bsr.w	PrintSetupStr
	addq.w	#1,(printy).w
	bsr.w	PrintSetupStr
	jsr	(printz).l
	String	-TXMAP1,0,0,0
	move.w	(sp)+,(printy).w
	move.w	#$F,(printx).w
	tst.w	(a0)
	beq.w	.draw
	move.w	#$1B,(printx).w
	cmpi.w	#1,(a0)
	beq.w	.draw
	move.w	#3,(printx).w
.draw
	bsr.w	DrawPadIcon
	bsr.w	DrawPadCursor
	addq.w	#2,a0
	addq.w	#3,(printy).w
	addq.w	#1,d7
	dbf	d4,.loop
	movem.l	(sp)+,d0-d7/a0-a6
	rts

DrawPadIcon	;Draw pad icon d7 (PadIconMaps at PadIconChars)
	movem.l	d0-d7/a0-a6,-(sp)
	movea.l	#PadIconMaps,a0
	asl.w	#2,d7
	movea.l	#PadIconChars,a1
	movea.l	(a1,d7.w),a1
	move.w	(a1),d4
	movea.l	(a0,d7.w),a0
	movea.l	a0,a1
	movea.l	a0,a2
	adda.l	(a2)+,a0
	adda.l	(a2)+,a1
	clr.w	d0
	clr.w	d1
	moveq	#2,d2
	moveq	#2,d3
	moveq	#4,d5
	jsr	(dobitmap).l
	movem.l	(sp)+,d0-d7/a0-a6
	rts

PadIconMaps	;Pad icon bitmaps, then (PadIconChars) the RAM words with their chars
	dc.l	PadIconMap1,PadIconMap2,PadIconMap3,PadIconMap4

PadIconChars
	dc.l	padiconchars1,padiconchars2,padiconchars3,padiconchars4

DrawPadCursor	;Draw the pad cursor (PadCursorMap, padcursorchars) beside printx / printy
	move.w	(printx).w,-(sp)
	move.w	(printy).w,-(sp)
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	(padcursorchars).w,d4
	movea.l	#PadCursorMap,a0
	movea.l	a0,a1
	movea.l	a0,a2
	adda.l	(a2)+,a0
	adda.l	(a2)+,a1
	clr.w	d0
	addq.w	#4,(printx).w
	clr.w	d1
	subq.w	#1,(printy).w
	moveq	#7,d2
	moveq	#3,d3
	moveq	#0,d5
	jsr	(dobitmap).l
	movem.l	(sp)+,d0-d7/a0-a6
	move.w	(sp)+,(printy).w
	move.w	(sp)+,(printx).w
	rts

BlankLineTxt	;A blank line
	String	$FD,$0,'                                        '

PrintPracticeTitle	;Practice Mode title (PrintSetupStrHi when setupvalues is not 0)
	btst	#7,(sflags9).w
	beq.w	.exit
	movea.l	#PracticePlayersTxt,a1
	tst.w	(setupvalues).w
	beq.w	.normal
	bsr.w	PrintSetupStrHi
	bra.w	.exit
.normal
	bsr.w	PrintSetupStr
.exit
	rts

PracticePlayersTxt
	String	$FD,$C,$FC,$16,'PRACTICE PLAYERS',$FD,$19,$FC,$17,'No. of Players',$FD,$2,'No. of Players'

	if	PCSPR
;	pcsprites' jersey selector: palette lines 2 and 3 hold the two skaters, so the pads and their numbers move into
;	colours the screen leaves free in lines 0 and 1 (their tiles loaded through a remap, their map words drawn here):
;	the pad, 2 and 3 in line 0 (entries 1, 3-9), 1 and 4 in line 1 (5, 6, 10, 11). Pads stack in their column from row 11
JsPadSetup
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	#$A,(printy).w			;clear rows 10-21
	movea.l	#BlankLineTxt,a1
.cl	bsr.w	PrintSetupStr
	addq.w	#1,(printy).w
	cmpi.w	#$16,(printy).w
	blo.s	.cl
	move.w	#1,d4
	tst.w	(FourWayPlay).w
	beq.w	.0
	btst	#0,(gmode2).w
	bne.w	.0
	move.w	#3,d4
.0	clr.l	-(sp)					;pads so far in each column (CPU, home, visitors)
	clr.w	-(sp)
	movea.l	#cont1team,a0
	moveq	#0,d7
.loop
	move.w	(a0),d0
	moveq	#$F,d1
	tst.w	d0
	beq.s	.c
	moveq	#$1B,d1
	cmpi.w	#1,d0
	beq.s	.c
	moveq	#3,d1
.c	move.w	d1,(printx).w
	add.w	d0,d0
	move.w	0(sp,d0.w),d1
	addq.w	#1,0(sp,d0.w)
	mulu.w	#3,d1
	addi.w	#11,d1
	move.w	d1,(printy).w
	bsr.s	JsDigit
	bsr.w	JsPad
	addq.w	#2,a0
	addq.w	#1,d7
	dbf	d4,.loop
	addq.w	#6,sp
	movem.l	(sp)+,d0-d7/a0-a6
	rts

JsCell								;d0 = map word at printx + d1, printy + d2 (map 1)
	movem.l	d0-d2/a0,-(sp)
	add.w	(printx).w,d1
	add.w	(printy).w,d2
	lsl.w	#6,d2
	add.w	d2,d1
	add.w	d1,d1
	move.w	d0,-(sp)
	moveq	#0,d0
	move.w	(VmMap1).w,d0
	add.w	d1,d0
	jsr	(Vmaddr).l
	move.w	(sp)+,(a0)
	movem.l	(sp)+,d0-d2/a0
	rts

JsDigit								;number d7 + 1 (2 x 2) at printx / printy
	movem.l	d0-d4/a1,-(sp)
	move.w	d7,d0
	add.w	d0,d0
	lea	JsDigitAttr(pc),a1
	move.w	0(a1,d0.w),d4			;its line
	add.w	d0,d0
	movea.l	#PadIconChars,a1
	movea.l	0(a1,d0.w),a1
	add.w	(a1),d4					;its first char
	move.w	(disflags).w,-(sp)
	bset	#dfng,(disflags).w
	moveq	#0,d3
.r	move.w	d3,d2
	lsr.w	#1,d2
	move.w	d3,d1
	andi.w	#1,d1
	move.w	d4,d0
	add.w	d3,d0
	bsr.s	JsCell
	addq.w	#1,d3
	cmpi.w	#4,d3
	blo.s	.r
	move.w	(sp)+,(disflags).w
	movem.l	(sp)+,d0-d4/a1
	rts
JsDigitAttr	dc.w	$2000,0,0,$2000		;1 and 4 in line 1, 2 and 3 in line 0

JsPad								;the pad (7 x 3, line 0) at printx + 4, printy - 1
	movem.l	d0-d4,-(sp)
	move.w	(disflags).w,-(sp)
	bset	#dfng,(disflags).w
	move.w	(padcursorchars).w,d4
	moveq	#0,d3
.r	moveq	#0,d1
	move.w	d3,d1
	divu.w	#7,d1
	move.w	d1,d2					;row
	subq.w	#1,d2
	swap	d1						;column
	addq.w	#4,d1
	move.w	d4,d0
	add.w	d3,d0
	bsr.w	JsCell
	addq.w	#1,d3
	cmpi.w	#21,d3
	blo.s	.r
	move.w	(sp)+,(disflags).w
	movem.l	(sp)+,d0-d4
	rts

JsColours							;the pads' colours (PadCursorMap's line 2) into the free entries of lines 0 and 1
	movem.l	a0-a1,-(sp)
	movea.l	#PadCursorMap,a0
	adda.l	(a0),a0
	lea	$40(a0),a0
	movea.w	#(palfadenew-M68K_RAM),a1
	move.w	2*10(a0),2*1(a1)		;3's blue
	move.w	2*2(a0),2*3(a1)			;the pad's greys
	move.w	2*3(a0),2*4(a1)
	move.w	2*4(a0),2*5(a1)
	move.w	2*5(a0),2*6(a1)
	move.w	2*11(a0),2*7(a1)
	move.w	2*14(a0),2*8(a1)		;its buttons' reds (and 2's)
	move.w	2*15(a0),2*9(a1)
	move.w	2*8(a0),$20+2*5(a1)		;1's
	move.w	2*9(a0),$20+2*6(a1)
	move.w	2*12(a0),$20+2*10(a1)	;4's
	move.w	2*13(a0),$20+2*11(a1)
	movem.l	(sp)+,a0-a1
	rts
	endif

ControllerSetupScreen	;VRAM, fonts, team blocks, pad tiles, ControllerBgMap and title, then team blocks for VisTeam / HomeTeam
	move.l	#VBlank_SetOptions,(vbint).w
	move	#$2500,sr
	bclr	#0,(disflags).w
	bset	#2,(disflags).w
	bclr	#1,(disflags).w
	move.w	#0,(VSCRLPM).w
	move.w	#$B400,(VSPRITES).w
	move.w	#$B800,(VmMap3).w
	move.w	#5,(Map3col1).w
	move.w	#$C000,(VmMap2).w
	move.w	#6,(Map2col1).w
	move.w	#$E000,(VmMap1).w
	move.w	#6,(Map1col1).w
	move.w	#0,d0
	jsr	(setVram).l
	jsr	(orjoy).l
	move.w	#1,d4
	move.w	d4,(smallfontchars).w
	movea.l	#SmallFontMap+8,a2
	jsr	(DecompressGraphicsPlain).l
	move.w	d4,(smallfont2chars).w
	movea.l	#SmallFontMap+8,a2
	jsr	(DecompressGraphicsWithRemap).l
	dc.b	$0A,$23,$45,$67,$89,$AB,$CD,$EF
	move.w	d4,(smallfont3chars).w
	movea.l	#SmallFontMap+8,a2
	jsr	(DecompressGraphicsWithRemap).l
	dc.b	$0D,$23,$45,$67,$89,$AB,$CD,$EF
	move.l	#SmallFontMap,(smallfontptr).l
	move.w	d4,(BigFontChars).w
	movea.l	#BigFontMap+8,a2
	jsr	(DecompressGraphicsPlain).l
	move.w	d4,(teamblocksmapptr).w
	movea.l	#SeasonTeamblocks+8,a2
	jsr	(DecompressGraphicsPlain).l
	if	PCSPR				;the jersey selector: the pad and numbers in lines 0 / 1 (JsColours)
	move.w	d4,(padcursorchars).w
	movea.l	#PadCursorMap+8,a2
	jsr	(DecompressGraphicsWithRemap).l
	dc.b	$02,$34,$56,$00,$00,$07,$00,$89
	move.w	d4,(padiconchars1).w
	movea.l	#PadIconMap1+8,a2
	jsr	(DecompressGraphicsWithRemap).l
	dc.b	$07,$00,$00,$00,$56,$00,$00,$00
	move.w	d4,(padiconchars2).w
	movea.l	#PadIconMap2+8,a2
	jsr	(DecompressGraphicsWithRemap).l
	dc.b	$02,$00,$00,$00,$00,$00,$00,$89
	move.w	d4,(padiconchars3).w
	movea.l	#PadIconMap3+8,a2
	jsr	(DecompressGraphicsWithRemap).l
	dc.b	$02,$00,$50,$00,$00,$10,$00,$00
	move.w	d4,(padiconchars4).w
	movea.l	#PadIconMap4+8,a2
	jsr	(DecompressGraphicsWithRemap).l
	dc.b	$07,$00,$00,$00,$00,$00,$AB,$00
	clr.l	(remapTablePtr).w
	else
	move.w	d4,(padcursorchars).w
	movea.l	#PadCursorMap+8,a2
	jsr	(DecompressGraphicsPlain).l
	move.w	d4,(padiconchars1).w
	movea.l	#PadIconMap1+8,a2
	jsr	(DecompressGraphicsPlain).l
	move.w	d4,(padiconchars2).w
	movea.l	#PadIconMap2+8,a2
	jsr	(DecompressGraphicsPlain).l
	move.w	d4,(padiconchars3).w
	movea.l	#PadIconMap3+8,a2
	jsr	(DecompressGraphicsPlain).l
	move.w	d4,(padiconchars4).w
	movea.l	#PadIconMap4+8,a2
	jsr	(DecompressGraphicsPlain).l
	endif
	move.w	(VisTeam).w,d1
	if	PCSPR				;the jersey selector: banners a row up and in, the skaters beside them
	jsr	(printz).l
	String	-(TXPRI+TXMAP1),3,6,0
	else
	jsr	(printz).l
	String	-(TXPRI+TXMAP1),2,7,0
	endif
	bsr.w	DrawSetupTeamBlock
	move.w	(HomeTeam).w,d1
	if	PCSPR
	jsr	(printz).l
	String	-(TXPRI+TXMAP1),$1A,6,0
	else
	jsr	(printz).l
	String	-(TXPRI+TXMAP1),$1B,7,0
	endif
	bsr.w	DrawSetupTeamBlock
	moveq	#1,d0					;the 94 look: background, title box, panel
	moveq	#6,d1
	moveq	#0,d2					;no panel: text on the blue background (Abdul)
	moveq	#$16,d3
	jsr	(SeasonBackdrop).l
	if	PCSPR
	jsr	(printsmallz).l			;the jersey selector: CPU a row up, Up / Down in the help line
	String	CC_SetAttribute,0,CC_SetMap,1,CC_SetFont,1,CC_SetX,$15,CC_SetY,7,'CPU',CC_SetX,2,CC_SetY,$19,'[ ] Move pad',CC_SetX,$F,'{ } Jersey',CC_SetX,$1A,'START Play',CC_SetFont,0
	else
	jsr	(printsmallz).l			;the 94 look: CPU column name and the help line, small font
	String	CC_SetAttribute,0,CC_SetMap,1,CC_SetFont,1,CC_SetX,$15,CC_SetY,8,'CPU',CC_SetX,2,CC_SetY,$19,'[ ] Move pad',CC_SetX,$1A,'START Play',CC_SetFont,0
	endif
	jsr	(printbigz).l
	String	-(TXPRI+TXMAP1),5,2,'Controller SetUp'
	if	PCSPR
	bsr.w	JsColours				;after the backdrop's palette
	jmp	(PcsJsStart).l
	endif
	rts

DrawSetupTeamBlock	;Draw team block d1 (Teamblocksmap) at printx / printy
	movem.l	d0-d7/a0-a6,-(sp)
	clr.w	d0
	asl.w	#1,d1
	move.w	(teamblocksmapptr).w,d4
	movea.l	#SeasonTeamblocks,a0
	movea.l	a0,a1
	adda.l	(a0),a0
	adda.l	4(a1),a1
	movea.l	#ZeroLong,a2
	move.w	(a1),d2
	moveq	#2,d3
	moveq	#0,d5
	jsr	(dobitmap).l
	movem.l	(sp)+,d0-d7/a0-a6
	rts

PrintSetupStr	;Print String a1 (printsmallz $FE,5,$FF,1,$F9,0, then printsmall)
	movem.l	d0-d7/a0-a6,-(sp)
	move.l	a1,-(sp)
	jsr	(printsmallz).l
	String	CC_SetAttribute,5,CC_SetMap,1,CC_SetFont,0
	movea.l	(sp)+,a1
	jsr	(printsmall).l
	movem.l	(sp)+,d0-d7/a0-a6
	rts

PrintSetupStrHi	;The same highlighted ($F9,1)
	movem.l	d0-d7/a0-a6,-(sp)
	move.l	a1,-(sp)
	jsr	(printsmallz).l
	String	CC_SetAttribute,5,CC_SetMap,1,CC_SetFont,1
	movea.l	(sp)+,a1
	jsr	(printsmall).l
	movem.l	(sp)+,d0-d7/a0-a6
	rts

ReadAllPads	;Read the 4 pads into TempWord1 ... TempMaxSpd; or them in TempLegSpd
	jsr	(ReadJoy1).l
	jsr	(nodiag).l
	move.w	d1,(TempWord1).w
	jsr	(ReadJoy2).l
	jsr	(nodiag).l
	move.w	d1,(TempWord2).w
	clr.w	(TempRawSpd).w			;pads 3 and 4 only with the 4 way adaptor: without it PadRaw3/4
	clr.w	(TempMaxSpd).w			;stay 0, which ReadJoy reads as every button held
	tst.w	(FourWayPlay).w
	beq.w	.or
	jsr	(SeasonReadJoy3).l
	jsr	(nodiag).l
	move.w	d1,(TempRawSpd).w
	jsr	(SeasonReadJoy4).l
	jsr	(nodiag).l
	move.w	d1,(TempMaxSpd).w
.or
	move.w	(TempWord1).w,d1
	or.w	(TempWord2).w,d1
	or.w	(TempRawSpd).w,d1
	or.w	(TempMaxSpd).w,d1
	move.w	d1,(TempLegSpd).w
	rts

ControllerTitleMap
	incbin	..\Extracted\NHL94\Season\ControllerTitleMap.map.jim
PadCursorMap
	incbin	..\Extracted\NHL94\Season\PadCursorMap.map.jim
PadIconMap1
	incbin	..\Extracted\NHL94\Season\PadIconMap1.map.jim
PadIconMap2
	incbin	..\Extracted\NHL94\Season\PadIconMap2.map.jim
PadIconMap3
	incbin	..\Extracted\NHL94\Season\PadIconMap3.map.jim
PadIconMap4
	incbin	..\Extracted\NHL94\Season\PadIconMap4.map.jim
