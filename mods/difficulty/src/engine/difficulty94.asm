;	difficulty mod: the game setup menu's Difficulty line (setuplines; it takes the cpu mod's CPU Opponent line's
;	place): Original (the cartridge's computer), 1 Human-like (the cpu mod's), then steps 2 to 10 that add to the
;	computer team's ratings and take from the pad team's as each player comes on the ice. Step 1 and up think the
;	cpu mod's Human-like way.
;
;	The rating change rides the cartridge's own: setplayer copies a player's 12 roster ratings into his on-ice record
;	through AttributeCalc (rating * 5 + his hot / cold form / 3, kept to 0 ... $1E), the rating's number in TempWord2.
;	One hook there (src.patch: add.w d1,d3 / bmi.w .LowerLimit -> jsr DfAdd, the same 6 bytes) adds this team's
;	value for this rating's group, so a normal frame pays nothing and a player coming on pays a few dozen cycles a
;	rating. The groups (the proposal's): Offence = offensive awareness, shot power, stickhandling, shot accuracy,
;	passing; Defence = leg power, defensive awareness, checking; Speed = speed, endurance; Goalie = every rating of a
;	goalie. Shoot / pass odds and aggression are not boosted. A change shows at the next line change.
;
;	Which team is which: a team with a pad on it against one with none: the padless team is the computer's (the
;	boosts), the other yours (the nerfs). Two pad teams, or none: nothing changes. A bench harness's CpuBench ($B7xx):
;	teams xx are the computer's, the rest yours.

DfStep	equ	PALflag+$9C0		;word: the Difficulty line as shown (this play mode's step), 0 Original ... 10 All-Star
DfMagic	equ	PALflag+$9C2		;word: DFKEY once the steps were read from the battery (RAM is not cleared at power on)
DfExh	equ	PALflag+$9C4		;byte: the exhibition (Regular Season, Shootout) step, battery DfSave+0
DfPO	equ	PALflag+$9C5		;byte: the playoffs' step, battery DfSave+1 (set with New Playoffs, kept by Continue)
DfSea	equ	PALflag+$9C6		;byte: the season's step (season mod), battery DfSeaSave+0 (New Season: the line's
									;step; Continue Season changes it between games)
DfLow	equ	PALflag+$9C7		;byte: the lowest step a human season game was played on, $F none yet (DfSeaSave+1)
DfTxt	equ	PALflag+$9C8		;8 bytes: a record row's " S6", or a step's number (a String)
DfCatch	equ	PALflag+$9D0		;word: the Catch-up line, 0 Off, 1 On (battery DfSave+2 bit 0)
DfAuto	equ	PALflag+$9D2		;word: the Auto Level line (bit 1)
DfRef	equ	PALflag+$9D4		;word: the Ref Leans line (bit 2)
DfOptB	equ	PALflag+$9D6		;byte: the three as bits, for the battery (bit 3: DfFlat)
DfFlat	equ	PALflag+$9EA		;word: the Custom page's Scaling line, 0 Blended (DfCusCurve), 1 Flat (plain adds)
DfCus	equ	PALflag+$9D8		;16 bytes: the Custom page's values, -10 ... +10, laid out as a DfTable row (the
									;computer's Offence, Defence, Goalie, Speed, its leans Shoots, Hits, Reacts, Stars,
									;then your Offence, Defence, Goalie, Speed; 4 spare)
DfRow	equ	PALflag+$9E8		;word: the Difficulty page's cursor row
DfScroll	equ	PALflag+$9EC		;word: the Difficulty page's list scroll (lines), 0 ... 2

	IF SEASON
DfSave	equ	SRLineData+$100		;battery: 6 free bytes after the playoff block (rosters keeps +6, +7)
DfSeaSave	equ	SRSeasonMark+2		;battery: the season mark's free bytes 2, 3 (the season uses its first)
	IF SeasonHeaderSaveClear+SRSeasonHeaderSave>DfSeaSave
		inform	3,"difficulty: a new season's clear reaches the season step's bytes"
	ENDIF
DfCusMap							;battery: the Custom page's 12 values (DfCus +0 ... +11), as runs of (save RAM byte,
									;count): DfSave+4, the season mark's free bytes 4 ... 7 and the Cup winner's 1 ... 7
	dc.l	DfSave+4
	dc.w	1
	dc.l	SRSeasonMark+4
	dc.w	4
	dc.l	SRCupWinner+1
	dc.w	7
	dc.l	0
	ELSE
DfSave	equ	LineDataBase+$100
DfCusSave	equ	LineDataBase-$10	;battery: the Custom page's 12 values, in the free bytes below the line data
	IF DfCusSave<NameLogEnd
		inform	3,"difficulty: the Custom values' bytes reach the name log"
	ENDIF
DfCusMap
	dc.l	DfCusSave
	dc.w	12
	dc.l	0
	ENDIF

DFKEY	equ	$D1F5
DF_STEPS	equ	12				;0 ... 10, 11 Custom
DF_TOP	equ	10					;the top numbered step (10 All-Star)
DF_CUSTOM	equ	11				;Custom: the Difficulty page's values (plain adds, no curve); no Auto Level
DfLine	equ	$12+2*(MSU+FIGHT)	;the Difficulty line's own number on the setup menu (setuplines' SXLines)

DfValues							;the Difficulty line's values (setuplines); A on the line opens the Difficulty page
	String	'Original     A: Edit'
	String	'1 Human-like A: Edit'
	String	'2            A: Edit'
	String	'3            A: Edit'
	String	'4            A: Edit'
	String	'5            A: Edit'
	String	'6 Pro        A: Edit'
	String	'7            A: Edit'
	String	'8            A: Edit'
	String	'9            A: Edit'
	String	'10 All-Star  A: Edit'
	String	'Custom       A: Edit'
	even

DfOffOn								;the Catch-up, Auto Level and Ref Leans lines' values
	String	'Off                 '
	String	'On                  '
	even

DfCatchChange						;setuplines: the Catch-up line (d2 = the step, 0: keep it in range). Keeps every
									;register; a change goes to the battery
	move.l	a0,-(sp)
	lea	(DfCatch).w,a0
	bra.s	DfOnOff
DfAutoChange						;the Auto Level line
	move.l	a0,-(sp)
	lea	(DfAuto).w,a0
	bra.s	DfOnOff
DfRefChange							;the Ref Leans line
	move.l	a0,-(sp)
	lea	(DfRef).w,a0
	bra.s	DfOnOff
DfScaleChange						;the Difficulty page's Custom Scaling line (Blended / Flat)
	move.l	a0,-(sp)
	lea	(DfFlat).w,a0
DfOnOff
	bsr.w	DfLoad
	tst.w	d2
	beq.s	.x
	eori.w	#1,(a0)
	bsr.w	DfWrite
.x	movea.l	(sp)+,a0
	rts

;	each step (16 bytes): the computer's lift for forwards, for defencemen and goalies; your share cut for forwards,
;	for defencemen and goalies (all /64); its leans (Shoots: shoot / pass odds, Hits: checking, Reacts: offensive and
;	defensive awareness, Stars: endurance, so its best lines stay on longer); your curve k; 7 spare. DfCurve: a lift g
;	takes a rating g / 64 of the way up to the top ($1E), so the low ratings rise most and the stars stay the best; yours
;	first drop k * (5 - v / 10) / 16 (k 8: about a quarter off the lowest, a tenth off the top), then lose c / 64 of what
;	is left. Defencemen and goalies change more than forwards. Steps 2 to 5 grow to the curve's full drop; 6 to 10 add
;	more (Abdul, 2026-12-14: 10 hard, McDavid still McDavid)
DfTable
	dc.b	0,0,0,0,	0,0,0,0,	0,0,0,0,	0,0,0,0	;0 Original
	dc.b	0,0,0,0,	0,0,0,0,	0,0,0,0,	0,0,0,0	;1 Human-like
	dc.b	14,17,1,3,	0,0,0,0,	3,0,0,0,	0,0,0,0	;2
	dc.b	21,25,2,4,	2,0,0,0,	5,0,0,0,	0,0,0,0	;3 shoots a little more
	dc.b	28,33,3,5,	2,0,0,0,	6,0,0,0,	0,0,0,0	;4
	dc.b	35,42,3,6,	2,0,2,0,	8,0,0,0,	0,0,0,0	;5 reacts quicker
	dc.b	38,45,4,8,	2,3,2,0,	8,0,0,0,	0,0,0,0	;6 Pro: hits more
	dc.b	42,48,6,10,	4,3,2,0,	8,0,0,0,	0,0,0,0	;7 shoots more
	dc.b	45,51,7,12,	4,3,3,0,	8,0,0,0,	0,0,0,0	;8
	dc.b	48,54,8,14,	4,4,3,2,	8,0,0,0,	0,0,0,0	;9 pulls its goalie earlier (DfPullTime)
	dc.b	51,58,10,16,	8,5,6,4,	8,0,0,0,	0,0,0,0	;10 All-Star: a gunner, instant reactions, rides its stars

DfCusCurve							;the Custom page's Blended values 1 ... 10, as DfTable rows (DfCurve reads the lifts
									;g, the cuts c and k): +v lifts a rating as row v, -v cuts it as row v. Rows 2 ... 10
									;are the steps' own, 1 half of 2
	dc.b	7,9,0,1,	0,0,0,0,	1,0,0,0,	0,0,0,0	;1
	dc.b	14,17,1,3,	0,0,0,0,	3,0,0,0,	0,0,0,0	;2
	dc.b	21,25,2,4,	0,0,0,0,	5,0,0,0,	0,0,0,0	;3
	dc.b	28,33,3,5,	0,0,0,0,	6,0,0,0,	0,0,0,0	;4
	dc.b	35,42,3,6,	0,0,0,0,	8,0,0,0,	0,0,0,0	;5
	dc.b	38,45,4,8,	0,0,0,0,	8,0,0,0,	0,0,0,0	;6
	dc.b	42,48,6,10,	0,0,0,0,	8,0,0,0,	0,0,0,0	;7
	dc.b	45,51,7,12,	0,0,0,0,	8,0,0,0,	0,0,0,0	;8
	dc.b	48,54,8,14,	0,0,0,0,	8,0,0,0,	0,0,0,0	;9
	dc.b	51,58,10,16,	0,0,0,0,	8,0,0,0,	0,0,0,0	;10

DfGroup								;TempWord2 3 ... $F: low nibble its group + 1 (1 Offence, 2 Defence, 4 Speed, 0
									;none), high nibble the computer's lean + 1 (1 Shoots, 2 Hits, 3 Reacts, 4 Stars)
	dc.b	$02,$04,$31,$32,$01,$22,$00,$01,$01,$44,$10,$01,$00,0
									;3 leg power, 4 speed, 5 off aware, 6 def aware, 7 shot power, 8 checking,
									;9 -, $A stickhandling, $B shot accuracy, $C endurance, $D shoot / pass,
									;$E passing, $F aggression
	even

DfChangeOption						;setuplines: the Difficulty line, d2 = the step (0: keep it in range). Keeps
									;every register. The step is this play mode's: Regular Season and Shootout the
									;exhibition one, New Playoffs the new run's; Continue Playoffs shows the run's and
									;keeps it. A change goes to the battery. Also sets the cpu mod's CPU Opponent level
	movem.l	d0-d2/a0,-(sp)
	bsr.w	DfRefresh				;d0 = the step shown, a0 = its byte
	cmpi.w	#1,(OptPlayMode).w
	beq.s	.x						;Continue Playoffs: the run's step stays
	move.w	d0,d1
	add.w	d2,d0
	bpl.s	.1
	moveq	#DF_STEPS-1,d0
.1									;not below 0
	cmp.w	#DF_STEPS-1,d0
	ble.s	.2
	moveq	#0,d0
.2									;in range
	move.w	d0,(DfStep).w
	move.b	d0,(a0)
	cmp.w	d0,d1
	beq.s	.c
	bsr.w	DfWrite					;changed: to the battery
.c	bsr.s	DfSetCpu
.x	movem.l	(sp)+,d0-d2/a0
	rts

DfRefresh							;the line shows this play mode's step (setuplines' SXValue, before it prints, and
									;DfChangeOption): d0.w = DfStep = the step, a0 = its byte. Reads the battery the
									;first time
	bsr.s	DfLoad
	lea	(DfExh).w,a0
	move.w	(OptPlayMode).w,d0
	beq.s	.e
	IF SEASON
	cmp.w	#7,d0
	bne.s	.ns
	lea	(DfSea).w,a0				;Continue Season: the season's (New Season, 6: the line's, DfSeasonNew)
	bra.s	.e
.ns
	ENDIF
	cmp.w	#3,d0
	bhi.s	.e						;Shootout (4): the exhibition step
	lea	(DfPO).w,a0				;1 ... 3: the playoffs
.e	moveq	#0,d0
	move.b	(a0),d0
	move.w	d0,(DfStep).w
DfSetCpu							;d0 = the step: the cpu mod's level 0 Original, 1 Human-like for step 1 and up.
									;Keeps every register
	move.w	d0,-(sp)
	beq.s	.0
	moveq	#1,d0
.0	cmp.w	(CpuLevel).w,d0
	bne.s	.set
	cmpi.w	#CPUKEY,(CpuMagic).w
	beq.s	.x
.set	move.w	d0,(CpuLevel).w
	move.w	#CPUKEY,(CpuMagic).w
	clr.b	(CpuBase).w
	clr.b	(CpuTick).w				;the next game frame looks at it at once
.x	move.w	(sp)+,d0
	rts

DfLoad								;the first time (DfMagic not set): DfExh, DfPO from the battery, a step past 10 -> 0
	cmpi.w	#DFKEY,(DfMagic).w
	beq.w	.x
	movem.l	d0-d1/a0,-(sp)
	lea	(DfExh).w,a0
	move.l	#DfSave,d0
	moveq	#2,d1
	jsr	(ReadSRAM).l
	moveq	#1,d1
.chk	cmpi.b	#DF_STEPS-1,(a0)+
	bls.s	.ok
	clr.b	-1(a0)
.ok	dbf	d1,.chk
	IF SEASON
	lea	(DfSea).w,a0
	move.l	#DfSeaSave,d0
	moveq	#2,d1
	jsr	(ReadSRAM).l
	cmpi.b	#DF_STEPS-1,(a0)
	bls.s	.sok
	clr.b	(a0)					;(a save from before the mod: Original)
.sok	cmpi.b	#$F,1(a0)
	bls.s	.lok
	move.b	#$F,1(a0)
.lok
	ENDIF
	lea	(DfOptB).w,a0				;the add-ons' bits
	move.l	#DfSave+2,d0
	moveq	#1,d1
	jsr	(ReadSRAM).l
	moveq	#0,d0
	move.b	(a0),d0
	cmp.b	#$F,d0
	bls.s	.bok
	moveq	#0,d0					;(not ours: all off)
.bok	lea	(DfCatch).w,a0
	moveq	#2,d1
.bit	clr.w	(a0)
	lsr.b	#1,d0
	bcc.s	.b0
	move.w	#1,(a0)
.b0	addq.w	#2,a0
	dbf	d1,.bit
	andi.w	#1,d0					;(bit 3: Custom Scaling Flat)
	move.w	d0,(DfFlat).w
	moveq	#0,d0
	bsr.w	DfCusIO					;the Custom values
	lea	(DfCus).w,a0
	moveq	#11,d1
.cv	move.b	(a0),d0
	addi.b	#10,d0
	cmp.b	#20,d0
	bls.s	.cok
	clr.b	(a0)					;(not ours: 0)
.cok	addq.w	#1,a0
	dbf	d1,.cv
	clr.l	(DfCus+12).w
	move.w	#DFKEY,(DfMagic).w
	movem.l	(sp)+,d0-d1/a0
.x	rts

DfCusIO								;d0 = 0: read the Custom values (DfCus) from the battery, else write them (no
									;checksum). Keeps every register
	movem.l	d0-d2/a0-a2,-(sp)
	move.w	d0,d2
	lea	DfCusMap(pc),a1
	lea	(DfCus).w,a2
.run	move.l	(a1)+,d0
	beq.s	.x
	moveq	#0,d1
	move.w	(a1)+,d1
	movea.l	a2,a0
	adda.w	d1,a2
	movem.l	d1-d2/a1-a2,-(sp)
	tst.w	d2
	bne.s	.w
	jsr	(ReadSRAM).l
	bra.s	.n
.w	jsr	(WriteSRAM).l
.n	movem.l	(sp)+,d1-d2/a1-a2
	bra.s	.run
.x	movem.l	(sp)+,d0-d2/a0-a2
	rts

DfWrite								;DfExh, DfPO (and DfSea, DfLow) to the battery and its checksum. Keeps every register
	movem.l	d0-d7/a0-a6,-(sp)
	lea	(DfExh).w,a0
	move.l	#DfSave,d0
	moveq	#2,d1
	jsr	(WriteSRAM).l
	moveq	#0,d0					;the add-ons' bits
	tst.w	(DfCatch).w
	beq.s	.c
	bset	#0,d0
.c	tst.w	(DfAuto).w
	beq.s	.a
	bset	#1,d0
.a	tst.w	(DfRef).w
	beq.s	.r
	bset	#2,d0
.r	tst.w	(DfFlat).w
	beq.s	.f
	bset	#3,d0
.f
	lea	(DfOptB).w,a0
	move.b	d0,(a0)
	move.l	#DfSave+2,d0
	moveq	#1,d1
	jsr	(WriteSRAM).l
	IF SEASON
	lea	(DfSea).w,a0
	move.l	#DfSeaSave,d0
	moveq	#2,d1
	jsr	(WriteSRAM).l
	ENDIF
	moveq	#1,d0
	bsr.w	DfCusIO					;the Custom values
	jsr	(MakeSRAMChecksum).l
	movem.l	(sp)+,d0-d7/a0-a6
	rts

DfNow								;d0.w = the step this game plays at (0 until the steps were read): the
									;playoffs' in a playoff game, else the exhibition one
	moveq	#0,d0
	cmpi.w	#DFKEY,(DfMagic).w
	bne.s	.x
	IF SEASON
	move.b	(DfSea).w,d0
	btst	#3,(GameFlags).w		;a season's game (it plays as Regular Season, OptPlayMode 0)
	bne.s	.x
	ENDIF
	move.b	(DfExh).w,d0
	tst.w	(OptPlayMode).w
	beq.s	.x
	cmpi.w	#3,(OptPlayMode).w
	bhi.s	.x
	move.b	(DfPO).w,d0
.x	rts

DfAdd								;AttributeCalc, in place of add.w d1,d3 / bmi.w .LowerLimit: d3 = rating * 5, d1 =
									;the hot / cold part; adds both and this team's values for rating TempWord2 (its
									;group's, the computer's lean, Catch-up's +2), below 0 -> 0. d0-d2 / a1 are
									;AttributeCalc's to use (it puts them back); a0 is setplayer's
	add.w	d1,d3
	bsr.w	DfNow					;d0 = the step
	cmp.w	#2,d0
	bhs.s	.go
	tst.w	d0
	bne.s	.cu0
	cmpi.w	#DFKEY,(DfMagic).w
	bne.w	.c
.cu0	tst.w	(DfCatch).w
	beq.w	.c						;Original and Human-like, no Catch-up: the cartridge's ratings
.go	bsr.w	DfSide					;d2 = 0 the computer's, 8 yours, -1 neither
	tst.w	d2
	bmi.w	.c
	moveq	#3,d1					;a goalie's every rating: Goalie (its group + 1)
	tst.w	position(a3)
	beq.s	.g
	move.w	(TempWord2).w,d1
	subq.w	#3,d1
	cmp.w	#$C,d1
	bhi.w	.c
	lea	DfGroup(pc),a1
	move.b	0(a1,d1.w),d1
.g	cmp.w	#DF_CUSTOM,d0
	beq.w	.cus					;Custom: the page's values
	lsl.w	#4,d0
	lea	DfTable(pc),a1
	adda.w	d0,a1					;this step's row
	moveq	#$F,d0
	and.b	d1,d0					;the group + 1 (0: none)
	beq.w	.lean
	bsr.w	DfCurve					;the computer's lift or your drop
	tst.w	d2
	bne.w	.c						;yours: no leans, no Catch-up
	tst.w	(DfCatch).w
	beq.w	.lean
	move.w	(HmGoals).w,d0			;Catch-up: the computer 2 or more down -> +2
	sub.w	(AwGoals).w,d0			;the home lead
	btst	#pfteam,pflags(a3)
	bne.s	.aw
	neg.w	d0						;home: the visitors' lead
.aw	cmp.w	#2,d0
	blt.w	.lean
	addq.w	#2,d3
.lean	tst.w	d2
	bne.w	.c
	lsr.b	#4,d1					;the computer's lean + 1
	andi.w	#$F,d1
	beq.w	.c
	move.b	3(a1,d1.w),d0
	ext.w	d0
	add.w	d0,d3
	bra.w	.c
.cus								;Custom: the page's value for the group (d2 = 0 the computer's, 8 yours) added as it
									;is (no curve, as the C port's Custom), Catch-up's +2, then the lean (DfCus keeps its
									;leans where a step's row does)
	lea	(DfCus).w,a1
	adda.w	d2,a1
	moveq	#$F,d0
	and.b	d1,d0
	beq.w	.lean
	move.b	-1(a1,d0.w),d0
	ext.w	d0
	tst.w	(DfFlat).w
	bne.s	.cfl
	tst.w	d0						;Blended: +v lifts as DfCusCurve row v, -v cuts as it
	beq.s	.cdo
	movem.l	d2/a1,-(sp)
	moveq	#0,d2
	tst.w	d0
	bpl.s	.cpo
	neg.w	d0
	moveq	#8,d2
.cpo	subq.w	#1,d0
	lsl.w	#4,d0
	lea	DfCusCurve(pc),a1
	adda.w	d0,a1
	bsr.w	DfCurve
	movem.l	(sp)+,d2/a1
	bra.s	.cdo
.cfl	add.w	d0,d3					;Flat: added as it is
.cdo	tst.w	d2
	bne.w	.c						;yours: no leans, no Catch-up
	tst.w	(DfCatch).w
	beq.w	.lean
	move.w	(HmGoals).w,d0
	sub.w	(AwGoals).w,d0
	btst	#pfteam,pflags(a3)
	bne.s	.caw
	neg.w	d0
.caw	cmp.w	#2,d0
	blt.w	.lean
	addq.w	#2,d3
	bra.w	.lean
.c	tst.w	d3
	bpl.s	.x
	clr.w	d3
.x	rts

DfCurve								;d3 = a rating (0 ... $1E scale), a1 = this step's row, a3 = the player, d2 = 0 the
									;computer's: d3 + (($1E - d3) * g + 32) / 64 (at the top or over: as it is); 8
									;yours: d3 - (k * ($96 - 3 * d3) + $50) / $A0, then minus (d3 * c + 32) / 64. g and
									;c: the forwards' (position 3 ... 5) or the defencemen's and goalies' (0 ... 2).
									;Keeps every other register
	movem.l	d0-d1,-(sp)
	moveq	#1,d0
	cmpi.w	#2,position(a3)
	bls.s	.cl
	moveq	#0,d0					;a forward
.cl	tst.w	d2
	bne.s	.you
	move.b	0(a1,d0.w),d0
	andi.w	#$FF,d0
	moveq	#$1E,d1
	sub.w	d3,d1
	ble.s	.x
	muls	d0,d1
	addi.w	#32,d1
	asr.w	#6,d1
	add.w	d1,d3
	bra.s	.x
.you	move.w	d0,-(sp)
	moveq	#0,d0
	move.b	8(a1),d0				;k
	move.w	d3,d1
	add.w	d1,d1
	add.w	d3,d1
	neg.w	d1
	addi.w	#$96,d1
	bpl.s	.k
	moveq	#0,d1
.k	muls	d0,d1
	addi.l	#$50,d1
	divs	#$A0,d1
	sub.w	d1,d3
	move.w	(sp)+,d0
	tst.w	d3
	bmi.s	.x
	move.b	2(a1,d0.w),d0
	andi.w	#$FF,d0
	move.w	d3,d1
	muls	d0,d1
	addi.w	#32,d1
	asr.w	#6,d1
	sub.w	d1,d3
.x	movem.l	(sp)+,d0-d1
	rts

DfSide								;a3 = a player: d2.w = 0 his team is the computer's, 8 yours, -1 neither (no
									;change). A team with a pad on it against one with none: the padless team is the
									;computer's. A bench harness's CpuBench ($B7xx): teams xx are the computer's.
									;Keeps every other register
	move.l	d0,-(sp)
	moveq	#0,d0					;d0 = bit 0 home, 1 visitors
	btst	#pfteam,pflags(a3)
	beq.s	.h
	moveq	#1,d0
.h	move.w	(CpuBench).w,d2
	lsr.w	#8,d2
	cmp.w	#$B7,d2
	bne.s	.pads
	move.w	(CpuBench).w,d2
	btst	d0,d2
	bne.s	.cpu
	bra.s	.you
.pads	addq.w	#1,d0				;the team, 1 / 2
	bsr.w	DfPad
	sne	d2						;d2: a pad on this team
	eori.w	#3,d0
	bsr.w	DfPad					;and on the other?
	beq.s	.otherno
	tst.b	d2
	bne.s	.none					;both: no change
	bra.s	.cpu					;the other's: this team is the computer's
.otherno
	tst.b	d2
	beq.s	.none					;neither: no change
.you	moveq	#8,d2
	bra.s	.x
.cpu	moveq	#0,d2
	bra.s	.x
.none	moveq	#-1,d2
.x	move.l	(sp)+,d0
	rts

DfRefAgr							;checkagr, in place of move.w #$28,d0 / sub.b aggress(a3),d0: d0 = $28 - the
									;checker's aggression (the penalty roll's range: higher, fewer penalties). Ref
									;leans on: the computer's checker +8, yours -4
	move.w	#$28,d0
	sub.b	aggress(a3),d0
	cmpi.w	#DFKEY,(DfMagic).w
	bne.s	.x
	tst.w	(DfRef).w
	beq.s	.x
	move.l	d2,-(sp)
	bsr.s	DfSide
	tst.w	d2
	bmi.s	.r
	bne.s	.you
	addq.b	#8,d0
	bra.s	.r
.you	subq.b	#4,d0				;(the range is 25 or more: aggression is 0 ... $F here)
.r	move.l	(sp)+,d2
.x	rts

DfGameEnd							;setup94, after Intermission, in place of cmpi.w #4,(gsp).w (beq GameOver next):
									;at the game's end with Auto level on, a pad team's win by 3 or more moves this
									;play mode's step up one, a loss by 3 or more down one (not in Shootout, and
									;only pad against computer). Ends with that compare
	cmpi.w	#4,(gsp).w
	bne.w	.x
	cmpi.w	#DFKEY,(DfMagic).w
	bne.w	.x
	tst.w	(DfAuto).w
	beq.w	.x
	cmpi.w	#4,(OptPlayMode).w
	beq.w	.x						;Shootout
	movem.l	d0-d2/a0,-(sp)
	moveq	#1,d0
	bsr.w	DfPad
	sne	d2						;d2: a pad on the home team
	moveq	#2,d0
	bsr.w	DfPad
	sne	d1						;d1: on the visitors
	cmp.b	d1,d2
	beq.s	.done					;both or neither
	move.w	(HmGoals).w,d0
	sub.w	(AwGoals).w,d0			;the home margin
	tst.b	d2
	bne.s	.h
	neg.w	d0						;the pad's the visitors: theirs
.h	moveq	#1,d1
	cmp.w	#3,d0
	bge.s	.mv
	moveq	#-1,d1
	cmp.w	#-3,d0
	bgt.s	.done
.mv	lea	(DfExh).w,a0			;a0 = this play mode's step
	IF SEASON
	btst	#3,(GameFlags).w
	beq.s	.ns
	lea	(DfSea).w,a0
	bra.s	.go
.ns
	ENDIF
	move.w	(OptPlayMode).w,d0
	beq.s	.go
	cmp.w	#3,d0
	bhi.s	.go
	lea	(DfPO).w,a0
.go	moveq	#0,d0
	move.b	(a0),d0
	cmp.w	#DF_CUSTOM,d0
	beq.s	.done					;Custom takes no Auto Level
	add.w	d1,d0
	bmi.s	.done
	cmp.w	#DF_TOP,d0
	bhi.s	.done
	move.b	d0,(a0)
	bsr.w	DfWrite
.done	movem.l	(sp)+,d0-d2/a0
.x	cmpi.w	#4,(gsp).w
	rts

DfPullTime							;cpu mod's CpuPull: d0 = the clock (seconds) a goalie is pulled at; step 9 and up
									;30 seconds earlier. Keeps every other register
	move.l	d1,-(sp)
	move.w	d0,d1
	bsr.w	DfNow
	cmp.w	#9,d0
	blo.s	.s
	cmp.w	#DF_TOP,d0
	bhi.s	.s						;(Custom: the cpu mod's clock)
	addi.w	#30,d1
.s	move.w	d1,d0
	move.l	(sp)+,d1
	rts

DfPad								;d0 = team (1 / 2): Z clear when a pad plays it. Keeps every register
	cmp.w	(cont1team).w,d0
	beq.s	.y
	cmp.w	(cont2team).w,d0
	beq.s	.y
	cmp.w	(cont3team).w,d0
	beq.s	.y
	cmp.w	(cont4team).w,d0
	beq.s	.y
	ori	#4,ccr
	rts
.y	andi	#$FB,ccr
	rts

;	---- the user records: each record keeps the step it was set on ----
;	A user's 16-byte record block (TeamRecBase + user * 16) uses bytes 0 ... $D; byte urstep ($E) keeps the step of
;	the goals record (high nibble) and of the saves record (low). The Record Holders' rows add " S6" after a record
;	set on step 6 (none on Original, so the cartridge's records read as before).

urstep	equ	$E

DfRecGoals							;UpdateTeamRecord, a new goals record, in place of move.b d4,urgoalsopp(a0) /
									;move.b d2,urgoalsoppuser(a0)
	move.b	d4,urgoalsopp(a0)
	move.b	d2,urgoalsoppuser(a0)
	move.l	d0,-(sp)
	bsr.w	DfNow
	lsl.b	#4,d0
	andi.b	#$F,urstep(a0)
	or.b	d0,urstep(a0)
	move.l	(sp)+,d0
	rts

DfRecSaves							;the same for a new saves record (move.b d4,ursavesopp(a0) / move.b d2,ursavesoppuser(a0))
	move.b	d4,ursavesopp(a0)
	move.b	d2,ursavesoppuser(a0)
	move.l	d0,-(sp)
	bsr.w	DfNow
	andi.b	#$F0,urstep(a0)
	or.b	d0,urstep(a0)
	move.l	(sp)+,d0
	rts

DfRecOpp							;PrintPlayerRecords, in place of andi.w #$FF,d0 / bsr.w AppendTeamName: append the
									;opponent d0 to a1, then " S" and the step the record was set on (a0 = past this
									;row's user byte, a2 = recordbuf, TempWord1 = 1 goals page, else saves)
	andi.w	#$FF,d0
	jsr	(AppendTeamName).l
	movem.l	d0-d1/a1/a3,-(sp)
	moveq	#0,d0
	move.b	-1(a0),d0				;this row's user
	lsl.w	#4,d0
	move.b	urstep(a2,d0.w),d0
	cmpi.w	#1,(TempWord1).w
	bne.s	.s
	lsr.b	#4,d0
.s	andi.w	#$F,d0
	beq.s	.x						;Original: nothing
	cmp.w	#DF_STEPS-1,d0
	bhi.s	.x
	lea	(DfTxt).w,a3
	move.w	#6,(a3)					;String: its length (2 + the letters + the 0)
	move.l	#$20530000,2(a3)		;" S"
	cmp.w	#DF_CUSTOM,d0
	bne.s	.n10
	move.b	#'C',4(a3)				;" SC": Custom
	clr.b	5(a3)
	bra.s	.app
.n10	cmp.w	#10,d0
	blo.s	.one
	move.w	#7,(a3)					;" S10"
	move.b	#'1',4(a3)
	move.b	#'0',5(a3)
	clr.b	6(a3)
	bra.s	.app
.one	addi.b	#'0',d0
	move.b	d0,4(a3)
	clr.b	5(a3)
.app	movea.l	a3,a1				;append it to the row's text (a1 at the call)
	movea.l	8(sp),a3
	jsr	(appstring).l
.x	movem.l	(sp)+,d0-d1/a1/a3
	rts

	IF SEASON
DfSeasonNew							;season mod, a new season (SeasonMain, after ClearSeasonData): it plays on the
									;Difficulty line's step (New Season shows the exhibition one), lowest none yet.
									;Keeps every register
	move.w	d0,-(sp)
	bsr.w	DfLoad
	move.b	(DfExh).w,(DfSea).w
	move.b	#$F,(DfLow).w
	bsr.w	DfWrite
	move.w	(sp)+,d0
	rts

DfSeasonGame						;season mod, a human season game starts (SeasonGameStart; no setup menu before
									;it): the cpu mod's level from the season's step, and the lowest step played.
									;Keeps every register
	move.w	d0,-(sp)
	bsr.w	DfLoad
	moveq	#0,d0
	move.b	(DfSea).w,d0
	bsr.w	DfSetCpu
	cmp.w	#DF_CUSTOM,d0
	beq.s	.x						;(Custom: not a step of the ladder)
	cmp.b	(DfLow).w,d0
	bhs.s	.x						;not lower
	move.b	d0,(DfLow).w
	bsr.w	DfWrite
.x	move.w	(sp)+,d0
	rts
DfStandText							;season mod, NHL STANDINGS (after its title): "Difficulty 6   Lowest played 4" under
									;the title (the lowest once a human game was played). Keeps every register
	movem.l	d0-d7/a0-a6,-(sp)
	bsr.w	DfLoad
	jsr	(printz).l
	String	-(TXPRI+StandHead),$3,$5,'Difficulty ',0
	moveq	#0,d0
	move.b	(DfSea).w,d0
	bsr.s	DfPrintStep
	moveq	#0,d0
	move.b	(DfLow).w,d0
	cmp.w	#DF_STEPS-1,d0
	bhi.s	.x						;no human game yet
	jsr	(printz).l
	String	'   Lowest played ',0
	bsr.s	DfPrintStep
.x	movem.l	(sp)+,d0-d7/a0-a6
	rts

DfPrintStep							;print step d0 at printx / printy: Original, Custom, or its number. Keeps d0
	cmp.w	#DF_CUSTOM,d0
	bne.s	.nc
	jsr	(printz).l
	String	'Custom',0
	rts
.nc	tst.w	d0
	bne.s	.n
	jsr	(printz).l
	String	'Original',0
	rts
.n	movem.l	d0/a1,-(sp)
	lea	(DfTxt).w,a1
	move.w	#4,(a1)					;String: 2 + the letters + the 0
	cmp.w	#10,d0
	blo.s	.one
	move.w	#5,(a1)
	move.b	#'1',2(a1)
	move.b	#'0',3(a1)
	clr.b	4(a1)
	bra.s	.p
.one	addi.b	#'0',d0
	move.b	d0,2(a1)
	clr.b	3(a1)
.p	jsr	(print).l
	movem.l	(sp)+,d0/a1
	rts
	ENDIF

;	---- the Difficulty page (Abdul 2026-12-14: a Custom difficulty menu, with Catch-up, Auto Level and Ref Leans in it
;	in place of their own setup lines) ----
;	A on the setup menu's Difficulty line opens it: the Difficulty step, the Custom values (each -10 ... +10, used
;	while the step is Custom; changing one picks Custom) and the three add-ons, which count on every step. Up / Down a
;	row, Left / Right change it, Start or B back to the setup menu. Drawn in the game's own look (DfScreen: the
;	name entry's EA Sports background, frames and fonts; bootinfo's BiText prints the rows), then the setup screen
;	is built again.

DfSetupKey							;GameSetUp, in place of moveq #1,d2 / btst #rbut,d1 (left / right next): A on
									;the Difficulty line opens the page. Ends with that btst
	btst	#abut,d1
	beq.s	.k
	bsr.s	DfIsLine
	bne.s	.k
	bsr.w	DfPage
	bsr.w	DfSetupAgain
	moveq	#0,d1					;(nothing more for this press)
.k	moveq	#1,d2
	btst	#rbut,d1
	rts

DfIsLine							;Z set when menu line d7 is the Difficulty line (GameSetUp's, the season mod's menu).
									;Keeps every register
	move.l	d0,-(sp)
	jsr	(SXReal).l				;d0 = this line's own number
	cmp.w	#DfLine,d0
	movem.l	(sp)+,d0				;(the flags kept)
	rts

DF_ROWS	equ	17
DF_YTOP	equ	8					;the scrolling rows' window (lines)
DF_YBOT	equ	22
DF_SCMAX	equ	2					;the most it scrolls: the last row's line (24) - DF_YBOT
DF_YINFO	equ	24				;the info lines; the controls at 27
DfMark	equ	$A000				;the scroll marks: white, as the setup menu's
DfInfoA	equ	$A000				;the info lines: white

DfRows								;each row: its y, its kind (0 the step, 1 a Custom value: its DfCus byte, 2 an
									;add-on: its handler number), its label
	dc.b	6,0,0,0
	dc.b	'Difficulty',0,0,0,0,0,0,0,0,0,0,0,0,0,0
	dc.b	8,2,3,0
	dc.b	'Custom Scaling',0,0,0,0,0,0,0,0,0,0
	dc.b	9,1,0,0
	dc.b	'CPU Offence',0,0,0,0,0,0,0,0,0,0,0,0,0
	dc.b	10,1,1,0
	dc.b	'CPU Defence',0,0,0,0,0,0,0,0,0,0,0,0,0
	dc.b	11,1,2,0
	dc.b	'CPU Goalie',0,0,0,0,0,0,0,0,0,0,0,0,0,0
	dc.b	12,1,3,0
	dc.b	'CPU Speed',0,0,0,0,0,0,0,0,0,0,0,0,0,0,0
	dc.b	13,1,8,0
	dc.b	'Your Offence',0,0,0,0,0,0,0,0,0,0,0,0
	dc.b	14,1,9,0
	dc.b	'Your Defence',0,0,0,0,0,0,0,0,0,0,0,0
	dc.b	15,1,10,0
	dc.b	'Your Goalie',0,0,0,0,0,0,0,0,0,0,0,0,0
	dc.b	16,1,11,0
	dc.b	'Your Speed',0,0,0,0,0,0,0,0,0,0,0,0,0,0
	dc.b	17,1,4,0
	dc.b	'CPU Shoots More',0,0,0,0,0,0,0,0,0
	dc.b	18,1,5,0
	dc.b	'CPU Hits More',0,0,0,0,0,0,0,0,0,0,0
	dc.b	19,1,6,0
	dc.b	'CPU Reacts Quicker',0,0,0,0,0,0
	dc.b	20,1,7,0
	dc.b	'CPU Rides Its Stars',0,0,0,0,0
	dc.b	22,2,0,0
	dc.b	'Catch-up',0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0
	dc.b	23,2,1,0
	dc.b	'Auto Level',0,0,0,0,0,0,0,0,0,0,0,0,0,0
	dc.b	24,2,2,0
	dc.b	'Ref Leans',0,0,0,0,0,0,0,0,0,0,0,0,0,0,0
DF_ROWB	equ	28					;bytes a row

DfStepNames							;the steps on the page (the small font has no lower case), 12 bytes each
	dc.b	'Original   ',0
	dc.b	'1 Human    ',0
	dc.b	'2          ',0
	dc.b	'3          ',0
	dc.b	'4          ',0
	dc.b	'5          ',0
	dc.b	'6 Pro      ',0
	dc.b	'7          ',0
	dc.b	'8          ',0
	dc.b	'9          ',0
	dc.b	'10 All-Star',0
	dc.b	'Custom     ',0

DfPage								;the Difficulty page, until Start or B (the screen black on the way out: the caller
									;builds its menu again). Keeps every register
	movem.l	d0-d7/a0-a6,-(sp)
	bsr.w	DfRefresh
	move	#$2500,sr
	jsr	(forceblack).l
	moveq	#$18,d0
	jsr	(waitx).l
	bsr.w	DfScreen				;the game's own look: the EA Sports background, frames, big title
	lea	.t2(pc),a0				;the headings
	moveq	#38,d0
	moveq	#3,d1
	moveq	#7,d2
	move.w	#DfHead,d3
	bsr.w	DfText
	lea	.t4(pc),a0				;the controls, at the bottom
	moveq	#3,d1
	moveq	#27,d2
	bsr.w	DfText
	clr.w	(DfRow).w
	clr.w	(DfScroll).w
	bsr.w	DfPageRows
	move.w	#$18,(palcount).w		;fade in
	bclr	#dfng,(disflags).w
	moveq	#0,d6					;d6 = frames a direction has been held
.lp	moveq	#4,d0
	jsr	(waitx).l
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
	andi.b	#$90,d0					;Start or B: back
	bne.s	.out
.go	move.w	(DfRow).w,d0
	btst	#ubut,d7
	beq.s	.n1
	subq.w	#1,d0
	bpl.s	.mv
	moveq	#DF_ROWS-1,d0
	bra.s	.mv
.n1	btst	#dbut,d7
	beq.s	.n2
	addq.w	#1,d0
	cmp.w	#DF_ROWS,d0
	blo.s	.mv
	moveq	#0,d0
.mv	move.w	d0,(DfRow).w
	bsr.w	DfPageRows
	bra.s	.lp
.n2	moveq	#1,d2
	btst	#rbut,d7
	bne.s	.ch
	moveq	#-1,d2
	btst	#lbut,d7
	beq.w	.lp
.ch	bsr.w	DfPageChange
	bsr.w	DfPageRows
	bra.w	.lp
.out	move	#$2500,sr
	jsr	(forceblack).l
	moveq	#$18,d0
	jsr	(waitx).l
	movem.l	(sp)+,d0-d7/a0-a6
	rts
.t1	dc.b	'DIFFICULTY',0
.t2	dc.b	'Custom (changing one picks Custom)',0
.t4	dc.b	'Left/Right: change    Start/B: back',0
	even

DfPageChange						;the page's row DfRow by d2 (+1 / -1)
	move.w	(DfRow).w,d0
	mulu	#DF_ROWB,d0
	lea	DfRows(pc),a0
	adda.w	d0,a0
	moveq	#0,d1
	move.b	2(a0),d1				;its byte / handler
	move.b	1(a0),d0
	bne.s	.nstep
	bra.w	DfChangeOption			;the step (and the battery)
.nstep	cmp.b	#1,d0
	bne.w	.addon
	cmpi.w	#DF_CUSTOM,(DfStep).w	;from a step: Custom starts from that step's values (Blended)
	beq.s	.sd
	movem.l	d0-d1/a1,-(sp)
	lea	(DfCus).w,a1
	moveq	#11,d1
.sl	move.w	d1,d0
	bsr.w	DfShown
	move.b	d0,0(a1,d1.w)
	dbf	d1,.sl
	clr.w	(DfFlat).w
	movem.l	(sp)+,d0-d1/a1
.sd	lea	(DfCus).w,a1			;a Custom value: -10 ... +10, and the step Custom
	move.b	0(a1,d1.w),d0
	add.b	d2,d0
	cmp.b	#10,d0
	bgt.s	.x
	cmp.b	#-10,d0
	blt.s	.x
	move.b	d0,0(a1,d1.w)
	bsr.w	DfRefresh				;a0 = this play mode's step byte
	cmpi.w	#1,(OptPlayMode).w
	beq.s	.w						;(Continue Playoffs: the run's step stays)
	bsr.w	DfMatch					;Custom, or the step these values are (Blended)
	move.b	d0,(a0)
	move.w	d0,(DfStep).w
	bsr.w	DfSetCpu
.w	bra.w	DfWrite
.addon	moveq	#1,d2					;an add-on: On / Off
	tst.w	d1
	beq.w	DfCatchChange
	subq.w	#1,d1
	beq.w	DfAutoChange
	subq.w	#1,d1
	beq.w	DfRefChange
	bra.w	DfScaleChange
.x	rts

DfShown								;d0.w = a Custom row's DfCus byte number: d0.b = its value as shown: Custom: the page's;
									;a step 2 ... 10: what the step is in Custom's Blended terms (the computer's groups
									;+step, yours -step, its leans the step's own: DfCusCurve row v is step v's); else
									;0. Keeps every other register
	movem.l	d1/a1,-(sp)
	move.w	(DfStep).w,d1
	cmp.w	#DF_CUSTOM,d1
	bne.s	.st
	lea	(DfCus).w,a1
	move.b	0(a1,d0.w),d0
	bra.s	.x
.st	bsr.s	DfEquiv
.x	movem.l	(sp)+,d1/a1
	rts
DfEquiv								;d0.w = a Custom row's DfCus byte number, d1.w = a step 0 ... 10: d0.b = that row's
									;value for the step (DfShown). Keeps every other register
	movem.l	d1/a1,-(sp)
	cmp.w	#2,d1
	bhs.s	.go
	moveq	#0,d0
	bra.s	.x
.go	cmp.w	#4,d0
	blo.s	.cpu
	cmp.w	#8,d0
	bhs.s	.you
	lsl.w	#4,d1
	lea	DfTable(pc),a1
	adda.w	d1,a1
	move.b	0(a1,d0.w),d0
	bra.s	.x
.cpu	move.b	d1,d0
	bra.s	.x
.you	move.b	d1,d0
	neg.b	d0
.x	movem.l	(sp)+,d1/a1
	rts

DfMatch								;d0.w = the step the Custom values stand for: 1 Human-like if all 0, a step 2 ... 10
									;whose DfEquiv values they are (Blended only), else DF_CUSTOM
	movem.l	d1-d2/a1,-(sp)
	lea	(DfCus).w,a1
	moveq	#1,d1
.st	moveq	#11,d2
.v	move.w	d2,d0
	bsr.w	DfEquiv
	cmp.b	0(a1,d2.w),d0
	bne.s	.no
	dbf	d2,.v
	cmp.w	#1,d1
	beq.s	.hit
	tst.w	(DfFlat).w
	beq.s	.hit
.no	addq.w	#1,d1
	cmp.w	#DF_TOP,d1
	bls.s	.st
	moveq	#DF_CUSTOM,d0
	bra.s	.x
.hit	move.w	d1,d0
.x	movem.l	(sp)+,d1-d2/a1
	rts

DfInfo								;the Difficulty page's info lines, by row (2 x 36 chars)
	dc.b	'Steps 2-10 raise the CPU and lower  ',0
	dc.b	'your team. Custom: your own numbers.',0
	dc.b	'Blended: values work like the steps.',0
	dc.b	'Flat: values are added as they are. ',0
	dc.b	'CPU shooting, passing, stickhandling',0
	dc.b	'and offensive awareness.            ',0
	dc.b	'CPU checking, agility and defensive ',0
	dc.b	'awareness.                          ',0
	dc.b	'Every rating of the CPU goalie.     ',0
	dc.b	'                                    ',0
	dc.b	'CPU skating speed and endurance.    ',0
	dc.b	'                                    ',0
	dc.b	'Your shooting, passing, stick-      ',0
	dc.b	'handling and offensive awareness.   ',0
	dc.b	'Your checking, agility and          ',0
	dc.b	'defensive awareness.                ',0
	dc.b	'Every rating of your goalie.        ',0
	dc.b	'                                    ',0
	dc.b	'Your skating speed and endurance.   ',0
	dc.b	'                                    ',0
	dc.b	'CPU shoots more often instead of    ',0
	dc.b	'passing.                            ',0
	dc.b	'CPU throws more body checks.        ',0
	dc.b	'                                    ',0
	dc.b	'CPU reads plays faster (higher      ',0
	dc.b	'offensive and defensive awareness). ',0
	dc.b	'CPU keeps its best lines on longer  ',0
	dc.b	'(higher endurance).                 ',0
	dc.b	'CPU gets +2 to its ratings while    ',0
	dc.b	'it is 2 or more goals behind.       ',0
	dc.b	'Win by 3: next game a step harder.  ',0
	dc.b	'Lose by 3: a step easier.           ',0
	dc.b	'Fewer penalties called on the CPU''s ',0
	dc.b	'checks, more on yours.              ',0
	even

DfPageRows							;every row of the page: its label and value cyan, the cursor's row yellow. The
									;Difficulty row stays put; the rows under the heading scroll in lines DF_YTOP ...
									;DF_YBOT so the cursor's row shows (Abdul 2026-12-14: room for the info and controls)
	movem.l	d0-d7/a0-a2,-(sp)
	move.w	(DfScroll).w,d4			;d4 = the scroll as it was
	moveq	#0,d5					;d5 = the scroll the cursor needs
	move.w	(DfRow).w,d0
	beq.s	.sc
	mulu	#DF_ROWB,d0
	lea	DfRows(pc),a0
	moveq	#0,d1
	move.b	0(a0,d0.w),d1			;its line
	move.w	d4,d5
	move.w	d1,d2
	sub.w	d5,d2
	cmp.w	#DF_YBOT,d2
	ble.s	.s1
	move.w	d1,d5					;below the window: its line the last
	subi.w	#DF_YBOT,d5
	bra.s	.sc
.s1	cmp.w	#DF_YTOP,d2
	bge.s	.sc
	move.w	d1,d5					;above it: its line the first
	subi.w	#DF_YTOP,d5
.sc	move.w	d5,(DfScroll).w
	cmp.w	d4,d5
	beq.s	.drw
	lea	DfBlank(pc),a0			;a new scroll: the window cleared
	moveq	#38,d0
	moveq	#2,d1
	moveq	#DF_YTOP,d2
	move.w	#DfLab,d3
.clr	bsr.w	DfText
	addq.w	#1,d2
	cmp.w	#DF_YBOT,d2
	bls.s	.clr
.drw	lea	DfRows(pc),a2
	moveq	#0,d7					;d7 = the row
.row	moveq	#0,d6					;d6 = its line on screen
	move.b	(a2),d6
	tst.w	d7
	beq.s	.vis
	sub.w	d5,d6
	cmp.w	#DF_YTOP,d6
	blt.w	.nx
	cmp.w	#DF_YBOT,d6
	bgt.w	.nx
.vis	move.w	#DfLab,d3
	cmp.w	(DfRow).w,d7
	bne.s	.nc
	move.w	#DfCur,d3				;the cursor
.nc	lea	4(a2),a0
	moveq	#24,d0
	moveq	#3,d1
	move.w	d6,d2
	bsr.w	DfText
	cmp.w	#DfCur,d3
	beq.s	.vc
	move.w	#DfVal,d3
.vc	lea	(DfTxt).w,a0			;the value
	moveq	#0,d0
	move.b	2(a2),d0
	move.b	1(a2),d1
	bne.s	.v1
	lea	DfStepNames(pc),a0		;the step
	move.w	(DfStep).w,d0
	mulu	#12,d0
	adda.w	d0,a0
	bra.s	.pr
.v1	cmp.b	#1,d1
	bne.s	.v2
	bsr.w	DfShown					;a Custom value (or the step's own): "+3", "-10", "0", padded
	ext.w	d0
	move.b	#' ',d1
	tst.w	d0
	beq.s	.s
	move.b	#'+',d1
	tst.w	d0						;(the move above set the flags on '+')
	bpl.s	.s
	move.b	#'-',d1
	neg.w	d0
.s	move.b	d1,(a0)+
	cmp.w	#10,d0
	blo.s	.one
	move.b	#'1',(a0)+
	subi.w	#10,d0
.one	addi.b	#'0',d0
	move.b	d0,(a0)+
	move.b	#' ',(a0)+
	clr.b	(a0)
	lea	(DfTxt).w,a0
	bra.s	.pr
.v2	cmp.w	#3,d0
	bne.s	.v3
	lea	.ble(pc),a0				;Custom Scaling
	tst.w	(DfFlat).w
	beq.s	.pr
	lea	.fla(pc),a0
	bra.s	.pr
.v3	lea	(DfCatch).w,a1			;an add-on
	add.w	d0,d0
	lea	.off(pc),a0
	tst.w	0(a1,d0.w)
	beq.s	.pr
	lea	.on(pc),a0
.pr	moveq	#12,d0
	moveq	#27,d1
	move.w	d6,d2
	bsr.w	DfText
.nx	lea	DF_ROWB(a2),a2
	addq.w	#1,d7
	cmp.w	#DF_ROWS,d7
	blo.w	.row
	lea	DfUpMk(pc),a0			;the scroll marks, as the setup menu's (PrintScrollMarks): '{' at the
	tst.w	d5						;window's top line when rows are above, '}' at its bottom line when
	bne.s	.mu						;rows are below, else a blank
	lea	DfNoMk(pc),a0
.mu	moveq	#1,d0
	moveq	#2,d1
	moveq	#DF_YTOP,d2
	move.w	#DfMark,d3
	bsr.w	DfText
	lea	DfDnMk(pc),a0
	cmp.w	#DF_SCMAX,d5
	blo.s	.md
	lea	DfNoMk(pc),a0
.md	moveq	#DF_YBOT,d2
	bsr.w	DfText
	lea	DfInfo(pc),a0			;the cursor row's info lines
	move.w	(DfRow).w,d0
	mulu	#74,d0
	adda.w	d0,a0
	moveq	#36,d0
	moveq	#2,d1
	moveq	#DF_YINFO,d2
	move.w	#DfInfoA,d3
	bsr.w	DfText
	lea	37(a0),a0
	moveq	#DF_YINFO+1,d2
	bsr.w	DfText
	movem.l	(sp)+,d0-d7/a0-a2
	rts
.off	dc.b	'Off',0
.ble	dc.b	'Blended',0
.fla	dc.b	'Flat   ',0
.on	dc.b	'On ',0
	even
DfUpMk	dc.b	'{',0
DfDnMk	dc.b	'}',0
DfNoMk	dc.b	' ',0
DfBlank	dc.b	'                                      ',0
	even

DfLab	equ	$8000				;the page's colours, as the stats screens (printsmall attribute, priority): the
DfVal	equ	$8000				;labels and values cyan (line 0), headings and the cursor row yellow (line 2)
DfHead	equ	$C000
DfCur	equ	$C000				;(the cursor: its label yellow too, as the stats screens highlight)

DfText								;BiText (the game's small font) in the attribute d3. Keeps every register
	jmp	(BiText).l

DfScreen							;the page's screen, built as the user records' name entry builds its own (the setup
									;screens' vblank and maps): the EA Sports background, a frame with DIFFICULTY in
									;the big font, a frame round the rows, the small font (screen faded in later)
	move	#$2700,sr
	move.w	#2,d4					;first free tile
	move.l	#VBlank_SetOptions,(VBint).w
	bclr	#dfok,(disflags).w
	bset	#dfng,(disflags).w
	bclr	#df32c,(disflags).w
	move.w	#0,(VSCRLPM).w
	move.w	#$B400,(VSPRITES).w
	move.w	#$B800,(VmMAP3).w
	move.w	#5,(Map3col).w
	move.w	#$C000,(VmMAP2).w
	move.w	#6,(Map2col).w
	move.w	#$E000,(VmMAP1).w
	move.w	#6,(Map1col).w
	move.w	#0,d0
	jsr	(setVram).l
	move	#$2500,sr
	jsr	(orjoy).l
	move.w	d4,(framercset).w
	movea.l	#FramerMap+8,a2
	jsr	(DecompressGraphicsWithRemap).l	;frame tiles
	dc.l	$91234567,$89ABCDEF
	move.w	d4,(smallfontchars).w
	jsr	(AddSmallFont).l
	jsr	(printz).l
	String	CC_Font1,0,0
	moveq	#$28,d0					;clear the text map
	moveq	#$1C,d1
	move.w	#$7FF,d2
	jsr	(eraser).l
	jsr	(setupIceRinkPal).l
	jsr	(printz).l
	String	CC_Font2,0,0
	movea.l	#EASportsBGMap,a0		;the background picture
	movea.l	a0,a1
	movea.l	a0,a2
	adda.l	(a2)+,a0
	adda.l	(a2)+,a1
	clr.w	d0
	clr.w	d1
	moveq	#$28,d2
	moveq	#$1C,d3
	moveq	#$D,d5
	jsr	(dobitmap).l
	move.w	d4,(BigFontchars).w		;the big font for the title
	movea.l	#BigFontMap+8,a2
	jsr	(DecompressGraphicsWithRemap).l
	dc.l	$71234567,$89ABCDEF
	clr.l	(remapTablePtr).w
	jsr	(printz).l
	String	CC_Font1Pri,2,0
	move.w	#$24,d0					;the title's frame
	move.w	#5,d1
	jsr	(Framer).l
	jsr	(printbigz).l
	String	CC_Font1Pri,$B,1,'DIFFICULTY'
	rts

DfSetupAgain						;the setup screen built again after the page, on the same line (d7): GameSetUp's
									;own steps
	jsr	(setoptions).l
	jsr	(PrintOptionNames).l
	moveq	#0,d0
	jsr	(MoveMenuFrame).l
	jsr	(FixModeOptions).l
	move.w	(HomeTeam).w,(setuphome).w
	move.w	(HomeTeam).w,(logoteam).w
	jsr	(DrawHomeBlock).l
	move.w	(VisTeam).w,(setupvis).w
	move.w	(VisTeam).w,(logoteam).w
	jsr	(DrawVisBlock).l
	move.w	#$18,(palcount).w
	bclr	#dfng,(disflags).w		;fade in
	rts
