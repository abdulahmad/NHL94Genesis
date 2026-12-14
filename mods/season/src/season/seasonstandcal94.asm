;	Standings and team schedule calendar (ported from NHL 95 season95.asm).

PrintListItem	;printz String d0 of the list a1
	jsr	(AdvanceStringPtr).l
	jmp	(print).l

CalendarScreen	;CALENDAR (team schedule): {} change team, [] change month, start exits
	movem.l	d0-d7/a0-a6,-(sp)
	clr.w	(CalTeam).w
	clr.w	(CalMonthIdx).w
	IF LEAGUE=32
	move.b	(SeasonFirstMonth).l,(CalMonthIdx+1).w
	ENDIF
	clr.w	(CalDay).w
	bsr.w	CountSeasonMonths
	bsr.w	CalendarGfx
	jsr	(printbigz).l
	String	-TXMAP1,$C,$2,'CALENDAR',$0
	jsr	(printz).l
	String	-(TXPRI+TXMAP1),$2,$7,$0
	jsr	(printsmallz).l
	String	CC_SetFont,$1,'[ ]',CC_SetX,$2,CC_AddY,$1,'Month',CC_SetX,$2,CC_AddY,$2,'{ }',CC_SetX,$2,CC_AddY,$1,'Team'
	jsr	(printsmallz).l
	String	CC_SetX,$2,CC_SetY,$15,'START',CC_SetX,$2,CC_AddY,$1,'Exit',CC_SetFont,$0,$0
	move.w	#$18,(palcount).w
	bclr	#2,(disflags).w
.draw
	bsr.w	CalendarBg
	bsr.w	DrawCalendar
.input
	bsr.w	ReadCalendarPad
	tst.w	d1
	beq.w	.nopad
	btst	#7,d1
	bne.w	.done
	btst	#2,d1
	beq.w	.2
	IF LEAGUE=32
	clr.w	d0
	move.b	(SeasonFirstMonth).l,d0
	cmp.w	(CalMonthIdx).w,d0
	bge.w	.input
	ELSE
	tst.w	(CalMonthIdx).w
	beq.w	.input
	ENDIF
	subq.w	#1,(CalMonthIdx).w
	bra.w	.draw
.2
	btst	#3,d1
	beq.w	.3
	move.w	(CalMonths).w,d0
	cmp.w	(CalMonthIdx).w,d0
	ble.w	.input
	addq.w	#1,(CalMonthIdx).w
	bra.w	.draw
.3
	btst	#1,d1
	beq.w	.4
	move.w	(CalTeam).w,d0
	subq.w	#1,d0
	bpl.w	.team
	SeasonLast	d0
	bra.w	.team
.4
	btst	#0,d1
	beq.w	.input
	move.w	(CalTeam).w,d0
	addq.w	#1,d0
	SeasonCmp	d0
	blt.w	.team
	clr.w	d0
.team
	move.w	d0,(CalTeam).w
	bra.w	.draw
.nopad
	jmp	(Opening2).l
.done
	movem.l	(sp)+,d0-d7/a0-a6
	rts

ReadCalendarPad	;As ReadAnyPad
	move.l	#$5460,d6
.wait
	move.w	#$64,d6
	move.w	(vcount).w,d1
	sub.w	(oldvcount).w,d1
	beq.s	.wait
	move.w	(vcount).w,(oldvcount).w
	jsr	(ReadJoy1).l
	jsr	(ProcessInputWithRepeat).l
	tst.w	d1
	beq.w	.1
	bra.w	.exit
.1
	jsr	(ReadJoy2).l
	jsr	(ProcessInputWithRepeat).l
	tst.w	d1
	beq.w	.2
	bra.w	.exit
.2
	tst.w	(FourWayPlay).w
	beq.w	.4
	jsr	(SeasonReadJoy3).l
	jsr	(ProcessInputWithRepeat).l
	tst.w	d1
	beq.w	.3
	bra.w	.exit
.3
	jsr	(SeasonReadJoy4).l
	jsr	(ProcessInputWithRepeat).l
	tst.w	d1
	beq.w	.4
	bra.w	.exit
.4
	dbf	d6,.wait
.exit
	rts

CalendarGfx	;Calendar screen video set up and graphics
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
	jsr	(DecompressGraphicsWithRemap).l
	dc.b	$09,$23,$45,$67,$89,$AB,$CD,$EF	;remap table
	move.l	#SmallFontMap,(smallfontptr).l
	move.w	d4,(smallfont2chars).w
	movea.l	#SmallFontMap+8,a2
	jsr	(DecompressGraphicsWithRemap).l
	dc.b	$0A,$23,$45,$67,$89,$AB,$CD,$EF	;remap table
	move.w	d4,(BigFontChars).w
	movea.l	#BigFontMap+8,a2
	jsr	(DecompressGraphicsWithRemap).l
	dc.b	$01,$23,$45,$67,$89,$AB,$CD,$EF	;remap table
	move.w	d4,(teamblocksmapptr).w
	movea.l	#SeasonTeamblocks+8,a2
	jsr	(DecompressGraphicsPlain).l
	move.w	d4,(padiconchars1).w
	movea.l	#CalOpponentMap+8,a2
	jsr	(DecompressGraphicsPlain).l
	move.w	d4,(padiconchars2).w
	movea.l	#CalDayMap+8,a2
	jsr	(DecompressGraphicsPlain).l
	move.w	d4,(padiconchars3).w
	movea.l	#CalMonthMap+8,a2
	jsr	(DecompressGraphicsPlain).l
	move.w	d4,(padiconchars4).w
	movea.l	#CalCheckMap,a2
	jsr	(DecompressGraphicsPlain).l
	move.w	d4,(calresultchars).w
	movea.l	#CalResultMap+8,a2
	jsr	(DecompressGraphicsWithRemap).l
	dc.b	$01,$21,$23,$45,$67,$89,$AB,$CD	;remap table
	moveq	#1,d0					;the 94 look: background and title box
	moveq	#5,d1
	moveq	#0,d2					;no panel: the 95 calendar grid goes on the blue background (Abdul)
	moveq	#$17,d3
	jsr	(SeasonBackdrop).l
	move.w	d4,(calbgchars).w
	movea.l	#CalendarBgMap+8,a2		;the grid tiles load with the first piece
	bsr.w	CalendarGrid
	lea	CalGridPal(pc),a0		;palette lines 2 and 3: the grid and the day text in 94 colours
	movea.l	#palfadenew+$40,a1
	moveq	#$1F,d0
.pal
	move.w	(a0)+,(a1)+
	dbf	d0,.pal
	rts

CalendarGrid	;The grid of the 95 calendar background (tabs, month bar, days) on map 2 at its 95 place, over the
	;94 background. a2 = the tiles (CalendarBgMap+8) or ZeroLong when they are loaded already
	lea	CalGridParts(pc),a3
.part
	move.w	(a3)+,d0
	bmi.w	.x
	move.w	(a3)+,d1
	move.w	(a3)+,d2
	move.w	(a3)+,d3
	move.w	d0,(printx).w
	move.w	d1,(printy).w
	move.w	#4,(printm).w		;map 2
	clr.w	(printa).w
	movea.l	#CalendarBgMap,a0
	movea.l	a0,a1
	adda.l	(a0),a0
	adda.l	4(a1),a1
	move.w	(calbgchars).w,d4
	moveq	#0,d5
	movem.l	a3,-(sp)
	jsr	(dobitmap).l
	movem.l	(sp)+,a3
	movea.l	#ZeroLong,a2
	bra.s	.part
.x
	rts

CalGridParts	;x, y, width, height of each piece of the 95 calendar background map
	dc.w	$9,$5,$6,$2				;left tab
	dc.w	$19,$5,$5,$2			;right tab
	dc.w	$9,$7,$16,$13			;month bar and the weeks
	dc.w	$A,$1B-1,$15,$1			;bottom row
	dc.w	-1

CalGridPal	;Palette line 2 for the grid: 1 home game fill, 3-9 the result marks, 7 shadow, 12 lines, 14 days, 15 dark edge
	dc.w	$000,$A42,$22A,$0CE,$08A,$0C0,$080,$000,$88C,$C0C,$24E,$006,$C64,$660,$600,$200
CalTextPal	;Palette line 3 for the day numbers, opponents and month name (95 drew them in line 0): 1 game day fill,
	;2 month shading, 5 text
	dc.w	$000,$A42,$C64,$000,$000,$EEE,$000,$000,$888,$000,$000,$000,$000,$000,$000,$000

CountSeasonMonths	;CalMonths = last month of the season
	clr.w	d0
	movea.l	#MonthDays,a0
	clr.w	d1
	move.b	(SeasonLength).w,d1
	IF LEAGUE=32
	clr.w	d2
	move.b	(SeasonDayBase).l,d2
	add.w	d2,d1
	ELSE
	addq.w	#4,d1
	ENDIF
.loop
	clr.w	d2
	move.b	(a0,d0.w),d2
	addq.w	#1,d2
	sub.w	d2,d1
	bmi.w	.1
	beq.w	.1
	addq.w	#1,d0
	bra.s	.loop
.1
	move.w	d0,(CalMonths).w
	rts

DrawCalendar	;Draw the month of CalTeam: day numbers, opponents, results
	move.w	#$16,d0
	move.w	#$16,d1
	move.w	#$7FF,d2
	jsr	(printz).l
	String	-TXMAP1,$9,$5,$0
	jsr	(eraser).l
	bsr.w	DrawCalendarTeam
	bsr.w	DrawCalendarMonth
	bsr.w	CalendarFirstDay
	bsr.w	CalendarFirstX
	clr.w	(CalFirst).w
	IF LEAGUE=32
	move.w	(CalMonthIdx).w,d0
	clr.w	d1
	move.b	(SeasonFirstMonth).l,d1
	cmp.w	d0,d1
	bne.w	.0
	add.w	d0,d0
	movea.l	#CalendarFirstDayTbl,a0
	move.w	(a0,d0.w),d0
	neg.w	d0
	move.w	d0,(CalFirst).w
	ELSE
	tst.w	(CalMonthIdx).w
	bne.w	.0
	move.w	#4,(CalFirst).w
	ENDIF
.0
	clr.w	d0
	move.b	(SeasonLength).w,d0
	movea.l	#MonthDays,a0
	move.w	(CalMonthIdx).w,d1
	cmp.w	(CalMonths).w,d1
	beq.w	.1
	clr.w	(CalLast).w
	move.b	(a0,d1.w),(CalLast+1).w
	bra.w	.4
.1
	IF LEAGUE=32
	add.w	d1,d1
	movea.l	#CalendarFirstDayTbl,a0
	subq.w	#1,d0
	sub.w	(a0,d1.w),d0
	move.w	d0,(CalLast).w
	bra.w	.4
	ENDIF
	clr.w	d1
.lastday
	sub.b	(a0,d1.w),d0
	subq.w	#1,d0
	cmp.w	#$1C,d0
	blt.w	.3
	addq.w	#1,d1
	bra.s	.lastday
.3
	subq.w	#1,d0
	addq.w	#4,d0
	move.w	d0,(CalLast).w
.4
	movea.l	#MonthDays,a0
	move.w	(CalMonthIdx).w,d1
	clr.w	d7
	move.b	(a0,d1.w),d7
	clr.w	d6
.day
	cmp.w	(CalFirst).w,d6
	blt.w	.plain
	cmp.w	(CalLast).w,d6
	bgt.w	.plain
	movea.l	#CalGames,a2
	move.w	(CalDay).w,d1
	clr.w	d2
	move.b	(SeasonStartDay).w,d2
	jsr	(ReadDayGames).l
	movea.l	#CalGames,a0
	clr.w	d0
	move.b	1(a0),d0
	move.w	(CalTeam).w,d1
	addq.w	#2,a0
	move.w	#$FFFF,(TempWord1).w
	bra.w	.9
.find
	cmp.b	(a0),d1
	bne.w	.8
.found
	clr.w	(TempWord1).w
	bra.w	.10
.8
	cmp.b	1(a0),d1
	beq.s	.found
	addq.w	#5,a0
.9
	dbf	d0,.find
.10
	tst.w	(TempWord1).w
	bmi.w	.plain
	move.l	a0,(CalGamePtr).w
	movea.l	(CalGamePtr).w,a0
	move.w	(CalTeam).w,d0
	cmp.b	(a0),d0
	bne.w	.11
	jsr	(printz).l
	String	-TXMAP2,$0,$0,$0
	move.w	(CalX).w,(printx).w
	move.w	(CalY).w,(printy).w
	move.w	#$403A,d2				;home game: the 95 cell fill in palette line 2 (CalGridPal 1)
	add.w	(calbgchars).w,d2
	move.w	#3,d0
	move.w	#3,d1
	jsr	(eraser).l
.11
	bsr.w	DrawCalendarDay
	movea.l	(CalGamePtr).w,a0
	btst	#0,4(a0)
	bne.w	.12
	move.w	(CalX).w,(printx).w
	addq.w	#2,(printx).w
	move.w	(CalY).w,(printy).w
	move.w	(padiconchars4).w,d2
	move.w	#1,d0
	move.w	#1,d1
	jsr	(eraser).l
.12
	movea.l	(CalGamePtr).w,a0
	clr.w	d0
	move.b	(a0),d0
	cmp.w	(CalTeam).w,d0
	bne.w	.13
	move.b	1(a0),d0
.13
	bsr.w	DrawCalendarOpponent
	movea.l	(CalGamePtr).w,a0
	btst	#1,4(a0)
	beq.w	.18
	move.w	#2,d1
	move.w	(CalTeam).w,d0
	cmp.b	(a0),d0
	beq.w	.home
	move.b	3(a0),d0
	cmp.b	2(a0),d0
	beq.w	.result
	bgt.w	.win
	bra.w	.loss
.home
	move.b	2(a0),d0
	cmp.b	3(a0),d0
	beq.w	.result
	bgt.w	.win
.loss
	move.w	#0,d1
	bra.w	.result
.win
	move.w	#1,d1
.result
	bsr.w	DrawCalendarResult
.18
	bra.w	.next
.plain
	bsr.w	DrawCalendarDay
.next
	cmpi.w	#$1C,(CalX).w
	blt.w	.21
	move.w	#$A,(CalX).w
	addq.w	#3,(CalY).w
	bra.w	.22
.21
	addq.w	#3,(CalX).w
.22
	addq.w	#1,(CalDay).w
	addq.w	#1,d6
	dbf	d7,.day
	rts

CalendarFirstX	;CalX / CalY of the first day of CalMonth
	move.w	(CalMonthIdx).w,d0
	add.w	d0,d0
	movea.l	#CalendarFirstXTbl,a0
	move.w	#9,(CalY).w
	move.w	(a0,d0.w),(CalX).w
	rts

	IF EXPANSION
CalendarFirstXTbl equ LgCalendarFirstX	;(the expansion build: the roster set's, league.inc)
	ELSE
CalendarFirstXTbl	;Column of the first day of each month (1993-94; LEAGUE=32: September through June, the port's from the roster set)
	IF LEAGUE=32
	dc.w	$13
	ENDIF
	dc.w	$19,$D,$13,$1C,$10,$10,$19
	IF LEAGUE=32
	dc.w	$A,$13
	ENDIF
	ENDIF

DrawCalendarTeam	;Draw the CalTeam name
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	(CalTeam).w,d1
	jsr	(printz).l
	String	-TXMAP1,$F,$5,$0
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

DrawCalendarMonth	;Draw the CalMonth name
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	(CalMonthIdx).w,d1
	IF LEAGUE=32
	movea.l	#CalMonthFrames,a0
	move.b	(a0,d1.w),d1				;(the art's frame of the month, $FF: none)
	bmi.w	.none
	andi.w	#$FF,d1
	ENDIF
	jsr	(printz).l
	String	-TXMAP1,$10,$7,$0
	clr.w	d0
	asl.w	#1,d1
	move.w	(padiconchars3).w,d4
	movea.l	#CalMonthMap,a0
	movea.l	a0,a1
	adda.l	(a0),a0
	adda.l	4(a1),a1
	movea.l	#ZeroLong,a2
	move.w	#$6000,(printa).w		;palette line 3: the 94 colours in CalTextPal
	move.w	(a1),d2
	moveq	#2,d3
	moveq	#0,d5
	jsr	(dobitmap).l
	clr.w	(printa).w
	IF LEAGUE=32
.none
	ENDIF
	movem.l	(sp)+,d0-d7/a0-a6
	rts

	IF LEAGUE=32
CalMonthFrames	;LEAGUE=32: CalMonthMap's frame of each month, September through June ($FF: none; the port's art has them all)
	dc.b	$FF,0,1,2,3,4,5,6,$FF,$FF
	ENDIF

DrawCalendarDay	;Draw day number d6 at CalX / CalY
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	d6,d1
	jsr	(printz).l
	String	-TXMAP1,$0,$0,$0
	move.w	(CalX).w,(printx).w
	move.w	(CalY).w,(printy).w
	clr.w	d0
	move.w	(padiconchars2).w,d4
	movea.l	#CalDayMap,a0
	movea.l	a0,a1
	adda.l	(a0),a0
	adda.l	4(a1),a1
	movea.l	#ZeroLong,a2
	move.w	#$6000,(printa).w		;palette line 3: the 94 colours in CalTextPal
	move.w	(a1),d2
	moveq	#1,d3
	moveq	#0,d5
	jsr	(dobitmap).l
	clr.w	(printa).w
	movem.l	(sp)+,d0-d7/a0-a6
	rts

DrawCalendarOpponent	;Draw opponent d0
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	d0,d1
	move.w	(CalX).w,(printx).w
	move.w	(CalY).w,(printy).w
	addq.w	#1,(printy).w
	clr.w	d0
	move.w	(padiconchars1).w,d4
	movea.l	#CalOpponentMap,a0
	movea.l	a0,a1
	adda.l	(a0),a0
	adda.l	4(a1),a1
	movea.l	#ZeroLong,a2
	move.w	#$6000,(printa).w		;palette line 3: the 94 colours in CalTextPal
	move.w	(a1),d2
	moveq	#1,d3
	moveq	#0,d5
	jsr	(dobitmap).l
	clr.w	(printa).w
	movem.l	(sp)+,d0-d7/a0-a6
	rts

DrawCalendarResult	;Draw result d1 (0 loss, 1 win, 2 tie)
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	(CalX).w,(printx).w
	move.w	(CalY).w,(printy).w
	addq.w	#2,(printy).w
	clr.w	d0
	move.w	(calresultchars).w,d4
	movea.l	#CalResultMap,a0
	movea.l	a0,a1
	adda.l	(a0),a0
	adda.l	4(a1),a1
	movea.l	#ZeroLong,a2
	move.w	(a1),d2
	moveq	#1,d3
	moveq	#0,d5
	jsr	(dobitmap).l
	movem.l	(sp)+,d0-d7/a0-a6
	rts

CalendarFirstDay	;CalDay = schedule day of the 1st of CalMonth
	movea.l	#CalendarFirstDayTbl,a0
	move.w	(CalMonthIdx).w,d0
	add.w	d0,d0
	move.w	(a0,d0.w),(CalDay).w
	rts

	IF EXPANSION
CalendarFirstDayTbl equ LgCalendarFirstDay	;(the expansion build: the roster set's, league.inc)
	ELSE
CalendarFirstDayTbl	;Schedule day of the 1st of each month (LEAGUE=32: September through June)
	IF LEAGUE=32
	dc.w	$FFDE
	ENDIF
	dc.w	$FFFC,$1B,$39,$58,$77,$93,$B2
	IF LEAGUE=32
	dc.w	$D0,$EF
	ENDIF
	ENDIF

CalendarBg	;Draw the calendar background
	jsr	(SeasonRedraw).l		;the 94 background and title box again
	movea.l	#ZeroLong,a2
	bsr.w	CalendarGrid			;and the 95 grid
	rts

	IF LEAGUE=32
StandCol equ 3						;(the columns three places right: the playoff places beside the banners, PrintSpotMark, a cell
	;clear each side: Abdul 2026-12-08 "no pixel space between the banner and the text ... center that column")
StandHead equ TXMAP3				;the titles and the column heads in the window (rows 0-8), the lines on map 1 4 pixels up
	;and the banners on map 2: the text in the middle of its banner (StandingsCentre)
	ELSE
StandCol equ 0
StandHead equ TXMAP1
	ENDIF

StandingsScreen	;NHL STANDINGS: {} conference / division, [] the other group; start exits
	movem.l	d0-d7/a0-a6,-(sp)
	move.l	#ControllerBgMap,(screenarg).l
	bsr.w	StandingsGfx
	move.w	#$18,(palcount).w
	bclr	#2,(disflags).w
	jsr	(PrintStandingsHelp).l
	jsr	(printbigz).l
	String	-(TXPRI+StandHead),$8,$2,'NHL STANDINGS'
	IF DIFFICULTY
	jsr	(DfStandText).l			;(the difficulty mod: the season's step and the lowest one played)
	ENDIF
	IF LEAGUE=32						;(8 teams a division: a row higher, the help a row lower)
	cmpi.b	#1,(SeasonFormat+SFOvertime).l	;ties and overtime losses: both, no games remaining
	bne.s	.notot
	jsr	(printz).l
	String	-(TXPRI+StandHead),$10+StandCol,$8,'W  L  T OTL Pts  GP',$0
	bra.s	.head
.notot
	cmpi.b	#2,(SeasonFormat+SFOvertime).l	;a shootout league: the T column is its overtime losses
	beq.s	.otl
	jsr	(printz).l
	String	-(TXPRI+StandHead),$10+StandCol,$8,'W  L  T  Pts  GP  GR',$0
	bra.s	.head
.otl
	jsr	(printz).l
	String	-(TXPRI+StandHead),$10+StandCol,$8,'W  L OT  Pts  GP  GR',$0
.head
	ELSE
	jsr	(printz).l
	String	-(TXPRI+TXMAP1),$10,$9,'W  L  T  Pts  GP  GR',$0
	ENDIF
	clr.w	(StandingsMode).w
.draw
	bsr.w	StandingsGroups
	movea.l	#StandingsBuf,a0
	bsr.w	ReadStandings
	bsr.w	StandingsPoints
	bsr.w	SortStandings
	bsr.w	DrawStandings
.input
	bsr.w	ReadStandingsPad
	tst.w	d1
	beq.w	.nopad
	btst	#7,d1
	beq.w	.2
	jsr	(forceblack).l
	bra.w	.done
.2
	IF LEAGUE=32
	bsr.w	StandingsNav32				;(the league's divisions)
	bne.w	.draw
	bra.w	.input
	ENDIF
	btst	#2,d1
	beq.w	.3
	eori.w	#1,(StandingsMode).w
	bra.s	.draw
.3
	btst	#3,d1
	beq.w	.4
	eori.w	#1,(StandingsMode).w
	bra.s	.draw
.4
	btst	#0,d1
	beq.w	.5
	eori.w	#2,(StandingsMode).w
	bra.s	.draw
.5
	btst	#1,d1
	beq.s	.input
	eori.w	#2,(StandingsMode).w
	bra.s	.draw
.nopad
	jmp	Opening2
.done
	movem.l	(sp)+,d0-d7/a0-a6
	rts

	IF LEAGUE=32
StandingsNav32	;LEAGUE=32 standings keys d1: left / right the conference's divisions in turn, up / down the other conference's (the
	;same place in it, or its last). NE (d0 1) when StandingsMode changed
	movem.l	d1-d4,-(sp)
	move.w	(StandingsMode).w,d2		;d2 = the division on show
	moveq	#0,d3
	move.b	(SeasonFormat+SFConfDivs).l,d3	;d3 = the first conference's divisions
	moveq	#0,d4
	move.b	(SeasonFormat+SFDivisions).l,d4
	clr.w	d0						;d0 = the first division of d2's conference, d4 its divisions
	cmp.w	d3,d2
	blt.w	.c0
	move.w	d3,d0
	sub.w	d3,d4
	bra.w	.c1
.c0
	move.w	d3,d4
.c1
	btst	#2,d1
	bne.w	.left
	btst	#3,d1
	bne.w	.right
	andi.w	#3,d1
	bne.w	.updown
	bra.w	.none
.left
	subq.w	#1,d2
	cmp.w	d0,d2
	bge.w	.set
	add.w	d4,d2
	bra.w	.set
.right
	addq.w	#1,d2
	add.w	d0,d4
	cmp.w	d4,d2
	blt.w	.set
	move.w	d0,d2
	bra.w	.set
.updown
	moveq	#0,d1
	move.b	(SeasonFormat+SFDivisions).l,d1
	cmp.w	d1,d3					;one conference: no other
	bge.w	.none
	sub.w	d0,d2					;d2 = the place in its conference
	tst.w	d0
	bne.w	.tofirst
	add.w	d3,d2
	cmp.w	d1,d2
	blt.w	.set
	move.w	d1,d2
	subq.w	#1,d2
	bra.w	.set
.tofirst
	cmp.w	d3,d2
	blt.w	.set
	move.w	d3,d2
	subq.w	#1,d2
.set
	cmp.w	(StandingsMode).w,d2
	beq.w	.none
	move.w	d2,(StandingsMode).w
	moveq	#1,d0
	bra.w	.exit
.none
	moveq	#0,d0
.exit
	movem.l	(sp)+,d1-d4
	tst.w	d0
	rts
	ENDIF

ReadStandingsPad	;As ReadAnyPad
	move.l	#$5460,d6
.wait
	move.w	#$64,d6
	move.w	(vcount).w,d1
	sub.w	(oldvcount).w,d1
	beq.s	.wait
	move.w	(vcount).w,(oldvcount).w
	jsr	(ReadJoy1).l
	jsr	(ProcessInputWithRepeat).l
	tst.w	d1
	beq.w	.1
	bra.w	.exit
.1
	jsr	(ReadJoy2).l
	jsr	(ProcessInputWithRepeat).l
	tst.w	d1
	beq.w	.2
	bra.w	.exit
.2
	tst.w	(FourWayPlay).w
	beq.w	.4
	jsr	(SeasonReadJoy3).l
	jsr	(ProcessInputWithRepeat).l
	tst.w	d1
	beq.w	.3
	bra.w	.exit
.3
	jsr	(SeasonReadJoy4).l
	jsr	(ProcessInputWithRepeat).l
	tst.w	d1
	beq.w	.4
	bra.w	.exit
.4
	dbf	d6,.wait
.exit
	rts

SortStandings	;Sort StandingsList by points, then by fewer games played
	movea.l	#StandingsList,a0
	movea.l	#CalMonth,a1
	movea.l	#StandingsOrder,a2
.pass
	bclr	#6,(sflags6).w
	clr.w	d7
.cmp
	clr.w	d6
	move.b	(a0,d7.w),d6
	move.b	(a1,d6.w),d0
	move.b	1(a0,d7.w),d6
	cmp.b	(a1,d6.w),d0
	bhi.w	.next
	blo.w	.swap
	move.b	(a0,d7.w),d6
	move.b	(a2,d6.w),d0
	move.b	1(a0,d7.w),d6
	cmp.b	(a2,d6.w),d0
	bls.w	.next
.swap
	bset	#6,(sflags6).w
	move.b	(a0,d7.w),d5
	move.b	1(a0,d7.w),d4
	move.b	d5,1(a0,d7.w)
	move.b	d4,(a0,d7.w)
.next
	addq.w	#2,d7
	clr.w	d5
	move.b	(StandTeamCount).w,d5	;(stop once the pair would run past the last team: NHL 95 compares with CalTeam, the count;
	cmp.w	d5,d7			; count+2 took the byte after the list in, and a team showed up twice)
	bge.w	.4
	subq.w	#1,d7
	bra.s	.cmp
.4
	btst	#6,(sflags6).w
	bne.s	.pass
	rts

StandingsPoints	;Points and games of the playoff teams from StandingsBuf (LEAGUE=32: + overtime losses, ReadOTLosses)
	move.w	#LeaguePlayoffTeams,d0
	movea.l	#StandingsBuf,a1
	movea.l	#CalMonth,a2
	movea.l	#StandingsOrder,a3
	IF LEAGUE=32
	jsr	(ReadOTLosses).l
	move.l	a6,-(sp)
	movea.l	#OTLBuf,a6
	ENDIF
	clr.w	d2
	bra.w	.1
.loop
	move.w	d2,d5
	mulu.w	#3,d2
	clr.w	d3
	move.b	(a1,d2.w),d3
	add.b	d3,d3
	add.b	1(a1,d2.w),d3
	IF LEAGUE=32
	add.b	(a6,d5.w),d3
	ENDIF
	move.b	d3,(a2,d5.w)
	move.b	(a1,d2.w),d3
	add.b	1(a1,d2.w),d3
	add.b	2(a1,d2.w),d3
	move.b	d3,(a3,d5.w)
	move.w	d5,d2
	addq.w	#1,d2
.1
	dbf	d0,.loop
	IF LEAGUE=32
	movea.l	(sp)+,a6
	ENDIF
	rts

StandingsGroups	;StandingsList = the teams of group StandingsMode
	IF LEAGUE=32
	movea.l	#SeasonFormat+SFGroups,a5		;(the league's divisions: 9 bytes each)
	move.w	(StandingsMode).w,d0
	mulu.w	#9,d0
	adda.w	d0,a5
	ELSE
	movea.l	#StandingsGroupTbl,a5
	move.w	(StandingsMode).w,d0
	asl.w	#2,d0
	movea.l	(a5,d0.w),a5
	ENDIF
	move.b	(a5)+,d0
	move.b	d0,(StandTeamCount).w
	subq.w	#1,d0
	movea.l	#StandingsList,a4
.loop
	move.b	(a5)+,(a4)+
	dbf	d0,.loop
	rts

StandingsGroupTbl	;Team lists of the 4 divisions (count, teams)
	dc.l	StandingsGroup0,StandingsGroup1,StandingsGroup2,StandingsGroup3

	include	season\season_divisions.inc

StandingsGfx	;Standings screen video set up and graphics
	move.l	#VBlank_SetOptions,(vbint).w
	move	#$2500,sr
	bclr	#0,(disflags).w
	bset	#2,(disflags).w
	bclr	#1,(disflags).w
	move.w	#0,(VSCRLPM).w
	IF LEAGUE=32
	move.w	#$BC00,(VSPRITES).w		;(the window at $B000: in 40 columns its table starts on a $1000 boundary, StandingsCentre;
	move.w	#$B000,(VmMap3).w		;as the cup screen's)
	ELSE
	move.w	#$B400,(VSPRITES).w
	move.w	#$B800,(VmMap3).w
	ENDIF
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
	jsr	(DecompressGraphicsWithRemap).l
	dc.b	$09,$23,$45,$67,$89,$AB,$CD,$EF	;remap table
	move.w	d4,(smallfont2chars).w
	movea.l	#SmallFontMap+8,a2
	jsr	(DecompressGraphicsWithRemap).l
	dc.b	$0A,$23,$45,$67,$89,$AB,$CD,$EF	;remap table
	move.l	#SmallFontMap,(smallfontptr).l
	move.w	d4,(BigFontChars).w
	movea.l	#BigFontMap+8,a2
	jsr	(DecompressGraphicsPlain).l
	move.w	d4,(teamblocksmapptr).w
	movea.l	#SeasonTeamblocks+8,a2
	jsr	(DecompressGraphicsPlain).l
	moveq	#1,d0					;the 94 look: background, title box, panel
	moveq	#6,d1
	moveq	#0,d2					;no panel: text on the blue background (Abdul)
	moveq	#$16,d3
	jsr	(SeasonBackdrop).l
	IF LEAGUE=32
	bsr.w	StandingsCentre
	ENDIF
	rts

	IF LEAGUE=32
StandingsCentre	;LEAGUE=32: the standings' lines in the middle of their banners (Abdul 2026-12-08: "vertically align the text ... in
	;the center of the banners"): the window over rows 0-8 holds the titles and the column heads (StandHead), map 1 (the lines,
	;the places, the help) is scrolled 4 pixels up and the banners go on map 2 (DrawStandingsLogo). setVram puts it all back
	move.w	(disflags).w,-(sp)
	bset	#2,(disflags).w
	movea.l	#Vdata,a0
	move.w	#VDPR_WINX,Vctrl-Vdata(a0)
	move.w	#VDPR_WINY+9,Vctrl-Vdata(a0)	;the window: rows 0-8, from the top
	move.l	#VSRAM_W,Vctrl-Vdata(a0)		;map 1's vertical scroll (VSRAM 0)
	move.w	#4,(a0)
	move.w	#6,(Map3col1).w			;(the window: 64 cells a row)
	move.w	(sp)+,(disflags).w
	rts
	ENDIF

DrawStandings	;Draw the group title and the standings lines
	move.w	#$28,d0
	move.w	#2,d1
	move.w	#$7FF,d2
	jsr	(printz).l
	String	-TXMAP1,$0,$16,$0
	jsr	(eraser).l
	IF LEAGUE=32
	movea.l	#SeasonFormat+SFTitles,a1		;(the league's titles: SFTitleRoom bytes each)
	move.w	(StandingsMode).w,d0
	mulu.w	#SFTitleRoom,d0
	adda.w	d0,a1
	movea.l	#SpotText+8,a0				;(a copy for the window, StandHead: each $FF (map 1) a $FD (map 3))
	move.w	(a1),d0
	cmpi.w	#SFTitleRoom,d0
	bls.w	.tlen
	moveq	#SFTitleRoom,d0
.tlen
	move.w	d0,(a0)+
	subq.w	#3,d0
	addq.l	#2,a1
.tcopy
	move.b	(a1)+,d1
	cmpi.b	#$FF,d1
	bne.w	.tbyte
	move.b	#-StandHead,d1
.tbyte
	move.b	d1,(a0)+
	dbf	d0,.tcopy
	movea.l	#SpotText+8,a1
	jsr	(print).l
	jsr	(SeasonRedraw).l			;(map 2 again: the last group's banners off)
	ELSE
	movea.l	#StandingsTitles,a1
	move.w	(StandingsMode).w,d0
	jsr	(PrintListItem).l
	ENDIF
	clr.w	d7
	move.b	(StandTeamCount).w,d7
	clr.w	d6
	movea.l	#StandingsList,a4
	jsr	(printz).l
	IF LEAGUE=32						;(8 teams a division: a row higher, the help a row lower)
	String	-TXMAP1,$2,$9,$0
	ELSE
	String	-TXMAP1,$2,$A,$0
	ENDIF
	IF LEAGUE=32
	jsr	(PlayoffSpots).l			;(the playoff places beside the banners: P1, WC1, a seed)
	ENDIF
	bra.w	.1
.loop
	clr.w	d1
	move.b	(a4,d6.w),d1
	bsr.w	DrawStandingsLogo
	bsr.w	PrintStandingsLine
	IF LEAGUE=32
	move.w	(printy).w,-(sp)
	addq.w	#1,(printy).w
	move.w	#$E,(printx).w			;(a cell past the banner)
	jsr	(PrintSpotMark).l
	move.w	(sp)+,(printy).w
	ENDIF
	addq.w	#2,(printy).w
	move.w	#2,(printx).w
	addq.w	#1,d6
.1
	dbf	d7,.loop
	rts

PrintStandingsLine	;Print W, L, T, Pts, GP and games remaining of team d1 on line d6
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	(printy).w,-(sp)
	move.w	d1,d2
	jsr	(printz).l
	IF LEAGUE=32						;(8 teams a division: a row higher, the help a row lower)
	String	-TXMAP1,$0,$A,$0
	ELSE
	String	-TXMAP1,$0,$B,$0
	ENDIF
	move.w	d6,d1
	add.w	d1,d1
	add.w	d1,(printy).w
	movea.l	#StandingsBuf,a4
	move.w	d2,d5
	mulu.w	#3,d5
	IF LEAGUE=32
	cmpi.b	#1,(SeasonFormat+SFOvertime).l
	beq.w	PrintStandingsLineOTL
	ENDIF
	clr.w	d0
	move.w	#2,d1
	move.b	(a4,d5.w),d0
	jsr	(PushNumberWidth).l
	move.w	#$F+StandCol,(printx).w
	jsr	(print).l
	move.b	2(a4,d5.w),d0
	jsr	(PushNumberWidth).l
	move.w	#$12+StandCol,(printx).w
	jsr	(print).l
	move.b	1(a4,d5.w),d0
	jsr	(PushNumberWidth).l
	move.w	#$15+StandCol,(printx).w
	jsr	(print).l
	clr.w	d0
	move.b	(a4,d5.w),d0
	add.w	d0,d0
	clr.w	d1
	move.b	1(a4,d5.w),d1
	add.w	d1,d0
	move.w	#3,d1
	jsr	(PushNumberWidth).l
	move.w	#$19+StandCol,(printx).w
	jsr	(print).l
	clr.w	d0
	move.b	(a4,d5.w),d0
	clr.w	d1
	move.b	1(a4,d5.w),d1
	add.w	d1,d0
	clr.w	d1
	move.b	2(a4,d5.w),d1
	add.w	d1,d0
	move.w	#2,d1
	jsr	(PushNumberWidth).l
	move.w	#$1E+StandCol,(printx).w
	jsr	(print).l
	move.w	d0,-(sp)
	move.w	d0,d1
	move.w	d2,d0
	jsr	(CountTeamGames).l
	sub.w	(sp)+,d1
	move.w	d1,d0
	move.w	#2,d1
	jsr	(PushNumberWidth).l
	move.w	#$22+StandCol,(printx).w
	jsr	(print).l
	move.w	(sp)+,(printy).w
	movem.l	(sp)+,d0-d7/a0-a6
	rts

	IF LEAGUE=32
PrintStandingsLineOTL	;PrintStandingsLine in a league of ties and overtime losses (d2 the team, a4 + d5 its W,T,L, the L byte all its
	;losses): W, L (in regulation), T, OTL, Pts (2 a win, 1 a tie or an overtime loss), GP
	movea.l	#OTLBuf,a3					;(StandingsPoints read it)
	clr.w	d0
	move.w	#2,d1
	move.b	(a4,d5.w),d0
	jsr	(PushNumberWidth).l
	move.w	#$F+StandCol,(printx).w
	jsr	(print).l
	clr.w	d0
	move.b	2(a4,d5.w),d0
	sub.b	(a3,d2.w),d0
	move.w	#2,d1
	jsr	(PushNumberWidth).l
	move.w	#$12+StandCol,(printx).w
	jsr	(print).l
	clr.w	d0
	move.b	1(a4,d5.w),d0
	move.w	#2,d1
	jsr	(PushNumberWidth).l
	move.w	#$15+StandCol,(printx).w
	jsr	(print).l
	clr.w	d0
	move.b	(a3,d2.w),d0
	move.w	#2,d1
	jsr	(PushNumberWidth).l
	move.w	#$19+StandCol,(printx).w
	jsr	(print).l
	clr.w	d0
	move.b	(a4,d5.w),d0
	add.w	d0,d0
	clr.w	d1
	move.b	1(a4,d5.w),d1
	add.w	d1,d0
	move.b	(a3,d2.w),d1
	add.w	d1,d0
	move.w	#3,d1
	jsr	(PushNumberWidth).l
	move.w	#$1C+StandCol,(printx).w
	jsr	(print).l
	clr.w	d0
	move.b	(a4,d5.w),d0
	clr.w	d1
	move.b	1(a4,d5.w),d1
	add.w	d1,d0
	move.b	2(a4,d5.w),d1
	add.w	d1,d0
	move.w	#2,d1
	jsr	(PushNumberWidth).l
	move.w	#$21+StandCol,(printx).w
	jsr	(print).l
	move.w	(sp)+,(printy).w
	movem.l	(sp)+,d0-d7/a0-a6
	rts
	ENDIF

DrawStandingsLogo	;Draw team d1's block (LEAGUE=32: on map 2, StandingsCentre)
	movem.l	d0-d7/a0-a6,-(sp)
	IF LEAGUE=32
	move.w	(printm).w,-(sp)
	move.w	#(TXMAP2-1)*4,(printm).w
	ENDIF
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
	IF LEAGUE=32
	move.w	(sp)+,(printm).w
	ENDIF
	movem.l	(sp)+,d0-d7/a0-a6
	rts

StandingsTitles	;Conference / division titles
	IF LEAGUE=32						;(today's NHL, a row higher: 8 teams a division)
	String	$FF,$3,$6,'WESTERN CONFERENCE',$FF,$17,$6,'PACIFIC DIV.  '
	String	$FF,$3,$6,'WESTERN CONFERENCE',$FF,$17,$6,'CENTRAL DIV.  '
	String	$FF,$3,$6,'EASTERN CONFERENCE',$FF,$17,$6,'ATLANTIC DIV. '
	String	$FF,$3,$6,'EASTERN CONFERENCE',$FF,$17,$6,'METROPOLITAN  '
	ELSE
	String	$FF,$3,$7,'WESTERN CONFERENCE',$FF,$17,$7,'PACIFIC DIV.  '
	String	$FF,$3,$7,'WESTERN CONFERENCE',$FF,$17,$7,'CENTRAL DIV.  '
	String	$FF,$3,$7,'EASTERN CONFERENCE',$FF,$17,$7,'NORTHEAST DIV.'
	String	$FF,$3,$7,'EASTERN CONFERENCE',$FF,$17,$7,'ATLANTIC DIV. '
	ENDIF

PrintStandingsHelp	;Standings help line
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	(smallfontchars).w,-(sp)
	move.w	(smallfont2chars).w,(smallfontchars).w
	jsr	(printz).l
	IF LEAGUE=32						;(8 teams a division: a row higher, the help a row lower)
	String	-TXMAP1,$2,$1A,'{} For Conference',-TXMAP1,$18,$1A,'[] For Division'
	ELSE
	String	-TXMAP1,$2,$19,'{} For Conference',-TXMAP1,$18,$19,'[] For Division'
	ENDIF
	move.w	(sp)+,(smallfontchars).w
	movem.l	(sp)+,d0-d7/a0-a6
	rts

CalendarBgMap
	incbin	..\Extracted\NHL94\Season\CalendarBgMap.map.jim

CalOpponentMap
	incbin	..\Extracted\NHL94\Season\CalOpponentMap.map.jim

CalDayMap
	incbin	..\Extracted\NHL94\Season\CalDayMap.map.jim

CalMonthMap
	incbin	..\Extracted\NHL94\Season\CalMonthMap.map.jim

CalCheckMap
	incbin	..\Extracted\NHL94\Season\CalCheckMap.map.jim

CalResultMap
	incbin	..\Extracted\NHL94\Season\CalResultMap.map.jim

