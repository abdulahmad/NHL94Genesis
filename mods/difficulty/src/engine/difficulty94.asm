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
DfOptB	equ	PALflag+$9D6		;byte: the three as bits, for the battery

	IF SEASON
DfSave	equ	SRLineData+$100		;battery: 6 free bytes after the playoff block (rosters keeps +6, +7)
DfSeaSave	equ	SRSeasonMark+2		;battery: the season mark's free bytes 2, 3 (the season uses its first)
	IF SeasonHeaderSaveClear+SRSeasonHeaderSave>DfSeaSave
		inform	3,"difficulty: a new season's clear reaches the season step's bytes"
	ENDIF
	ELSE
DfSave	equ	LineDataBase+$100
	ENDIF

DFKEY	equ	$D1F5
DF_STEPS	equ	11				;0 ... 10

DfValues							;the Difficulty line's values (setuplines)
	String	'Original            '
	String	'1 Human-like        '
	String	'2                   '
	String	'3                   '
	String	'4                   '
	String	'5                   '
	String	'6 Pro               '
	String	'7                   '
	String	'8                   '
	String	'9                   '
	String	'10 All-Star         '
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
	cmp.b	#7,d0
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
	move.w	#DFKEY,(DfMagic).w
	movem.l	(sp)+,d0-d1/a0
.x	rts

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
.r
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
	bne.s	.c
.cu0	tst.w	(DfCatch).w
	beq.s	.c						;Original and Human-like, no Catch-up: the cartridge's ratings
.go	bsr.w	DfSide					;d2 = 0 the computer's, 8 yours, -1 neither
	tst.w	d2
	bmi.s	.c
	moveq	#3,d1					;a goalie's every rating: Goalie (its group + 1)
	tst.w	position(a3)
	beq.s	.g
	move.w	(TempWord2).w,d1
	subq.w	#3,d1
	cmp.w	#$C,d1
	bhi.s	.c
	lea	DfGroup(pc),a1
	move.b	0(a1,d1.w),d1
.g	lsl.w	#4,d0
	lea	DfTable(pc),a1
	adda.w	d0,a1					;this step's row
	moveq	#$F,d0
	and.b	d1,d0					;the group + 1 (0: none)
	beq.s	.lean
	bsr.w	DfCurve					;the computer's lift or your drop
	tst.w	d2
	bne.s	.c						;yours: no leans, no Catch-up
	tst.w	(DfCatch).w
	beq.s	.lean
	move.w	(HmGoals).w,d0			;Catch-up: the computer 2 or more down -> +2
	sub.w	(AwGoals).w,d0			;the home lead
	btst	#pfteam,pflags(a3)
	bne.s	.aw
	neg.w	d0						;home: the visitors' lead
.aw	cmp.w	#2,d0
	blt.s	.lean
	addq.w	#2,d3
.lean	tst.w	d2
	bne.s	.c
	lsr.b	#4,d1					;the computer's lean + 1
	andi.w	#$F,d1
	beq.s	.c
	move.b	3(a1,d1.w),d0
	ext.w	d0
	add.w	d0,d3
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
	bne.s	.x
	tst.w	(DfAuto).w
	beq.s	.x
	cmpi.w	#4,(OptPlayMode).w
	beq.s	.x						;Shootout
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
	add.w	d1,d0
	bmi.s	.done
	cmp.w	#DF_STEPS-1,d0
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
	cmp.w	#10,d0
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

DfPrintStep							;print step d0 at printx / printy: Original, or its number. Keeps d0
	tst.w	d0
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
