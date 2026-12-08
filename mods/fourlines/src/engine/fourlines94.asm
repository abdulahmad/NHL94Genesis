;	fourlines mod: NHL 95 PC's lines, picked on the game setup menu's Lines line (setuplines): 3 lines (the
;	cartridge's) or 4 lines. The same as the C port's Lines row (NHL94Genesis-C-Port mods/lines4.c), which traces
;	NHL 95 PC's code: with Line Changes On (or Auto) a team has four forward lines and three defence pairs, and
;	each forward line change puts the next pair on, so the pairs turn over on their own.
;
;	The cartridge keeps its 7 line sets (tmlines: Sc1 Sc2 Chk PP1 PP2 PK1 PK2). With 4 lines:
;	  - forward line k (0-2) is the forwards (LW C RW) of line set k; forward line 3, the fourth line, is kept in
;	    the spare 8th byte of line sets 1-3 (LW, C, RW: tmlines+7, +15, +23). The team data's line sets have that
;	    byte too (always 0 on the cartridge), so a league folder's F4 row reaches the game there (the C port's
;	    romleague writes it). With none, the fourth line is the three best forwards on none of lines 1-3.
;	  - pair d is the defence (LD RD) of line set d; the power play and penalty kill units are the cartridge's.
;	  - a forward line on the ice is tmline 8 + k (the cartridge's 3-6 stay for PP1 ... PK2). SetPlList puts on
;	    its forwards with the pair L4Side's lcnt names (L4Line).
;	  - the line change box offers at even strength the three forward lines not last on (A, B, C, in order) and
;	    names the pair that comes on next (" D2"); the computer picks its lines by NHL 95 PC's coach tables
;	    (L4CompLine) and a forward line's energy is its three forwards' (L4Energy).
;	  - the line editor shows the forward lines Ln1-Ln4 (LW C RW), the pairs D1-D3 (LD RD), then the power play
;	    and penalty kill units, each group apart.
;	When the cartridge's lines share a man (Boston's Sc1 and Sc2), lines 1-3 and the pairs are made distinct at
;	the start (L4Distinct), as the C port does.
;
;	The hooks (src.patch): CopyTeamLines (L4Init), SetPlList (L4Line), getlinee (L4Getlinee), getlchoice2
;	(L4Choice), SetLCmode2's last print (L4Box), CompLine (L4CompLine), the line names (L4linelist in place of
;	linelist), TeamRosterScreen's first page (L4RosterLine), and the line editor (L4EdMove, L4EdPlace, L4EdSet,
;	L4EdDraw). With 3 lines every hook does the cartridge's instructions it replaced.

L4Opt	equ	PALflag+$920		;word: the Lines line, 0 3 lines, 1 4 lines
L4Magic	equ	PALflag+$922		;word: L4KEY once L4Opt was set (RAM is not cleared at power on)
L4Period	equ	PALflag+$924		;byte: the period (gsp) the state was set up for, $FF none
L4Marks	equ	PALflag+$925		;byte: the clock's coach marks passed this period (bit per L4MarkAt)
L4Side	equ	PALflag+$926		;2 x 8 bytes: home's, then the visitors' state (l4...)
L4Buf	equ	PALflag+$936		;8 bytes: a forward line with its pair (L4Compose)
L4KEY	equ	$4C34

l4lcnt	equ	0					;byte: the pair on with a forward line (0-2)
l4last	equ	1					;byte: the tmline last put on (SetPlList)
l4lastf	equ	2					;byte: the forward line last on (0-3)
l4mode	equ	3					;byte: the coach's mode (coachlinetab row)
l4flags	equ	4					;byte: the coach's flags (bit 0 keep a fresh line on, 6 mode changed, 7 alternate)
l4elim	equ	6				;word: the coach's energy limit

L4Values							;the Lines line's values (setuplines)
	String	'3 lines             '
	String	'4 lines             '
	even

L4ChangeOption						;setuplines: the Lines line, d2 = the step (0: keep it in range). Keeps
									;every register
	move.w	d0,-(sp)
	cmpi.w	#L4KEY,(L4Magic).w
	beq.w	.ok
	clr.w	(L4Opt).w				;first time: 3 lines
	move.w	#L4KEY,(L4Magic).w
.ok									;step and wrap 0-1
	move.w	(L4Opt).w,d0
	add.w	d2,d0
	andi.w	#1,d0
	move.w	d0,(L4Opt).w
	move.w	(sp)+,d0
	rts

L4On								;eq: 4 lines play now (Line Changes On or Auto, the Lines line on 4 lines).
									;Keeps every register
	tst.w	(OptLine).w
	bne.w	.no
	cmpi.w	#L4KEY,(L4Magic).w
	bne.w	.no
	cmpi.w	#1,(L4Opt).w
	rts
.no									;ne
	andi	#$FB,ccr
	rts

L4State								;a0 = team a2's state (L4Side). Keeps the rest
	lea	(L4Side).w,a0
	cmpa.w	#(tmstruct-M68K_RAM),a2
	beq.w	.x
	addq.w	#8,a0
.x	rts

;	---- the lines ----

L4Init								;CopyTeamLines (line changes On; also Set Original lines): the state afresh, and
									;with 4 lines lines 1-3 made distinct and the fourth line made
	st	(L4Period).w
	bsr.w	L4On
	bne.w	.x
	bsr.w	L4Distinct
	bra.w	L4MakeFourth
.x	rts

L4Worth								;d0 = roster index of team a2's man, d1: 0 his worth as a forward (attack and
									;defence), else as a defenceman (defence and checking twice). Returns d0.
									;Keeps the rest
	movem.l	d1-d3/a0,-(sp)
	jsr	(GetPlayerNamePointer).l	;a0 = his name
	adda.w	(a0),a0					;a0 = his number; his ratings after it, two to a byte
	moveq	#0,d0
	moveq	#0,d2
	move.b	1(a0),d2
	andi.w	#$F,d2					;agility
	add.w	d2,d0
	moveq	#0,d2
	move.b	2(a0),d2
	move.w	d2,d3
	lsr.w	#4,d2					;speed
	add.w	d2,d0
	andi.w	#$F,d3					;offensive awareness
	add.w	d3,d0
	moveq	#0,d2
	move.b	3(a0),d2
	move.w	d2,d3
	andi.w	#$F,d2					;shot power
	add.w	d2,d0
	lsr.w	#4,d3					;defensive awareness
	moveq	#0,d2
	move.b	4(a0),d2
	lsr.w	#4,d2					;checking
	add.w	d2,d3
	add.w	d3,d0
	tst.w	d1
	beq.w	.x
	add.w	d3,d0					;a defenceman: defence and checking count twice
.x	movem.l	(sp)+,d1-d3/a0
	rts

L4Distinct							;lines 1-3 (their forwards and pairs) with no man twice: each man stays on the
									;first line set that has him; a later place he holds (or a place with no man of
									;that position) goes to the best forward (or defenceman) on none of them
	movem.l	d0-d7/a0-a1/a3-a4,-(sp)
	jsr	(GetGoalieCount).l
	move.w	d0,d3					;d3 = the first forward
	jsr	(GetForwardCount).l
	add.w	d3,d0
	move.w	d0,d4					;d4 = the first defenceman
	jsr	(GetPlayerCount).l
	move.w	d0,d5					;d5 = the players
	moveq	#0,d7					;d7 = the men placed (bit per roster index)
	lea	tmlines(a2),a1
	moveq	#0,d6					;d6 = the line set's offset (0, 8, 16)
.line								;each of lines 1-3
	lea	0(a1,d6.w),a0
	moveq	#1,d2					;d2 = the place (1 LD, 2 RD, 3 LW, 4 C, 5 RW)
.k									;each place
	moveq	#0,d0
	move.b	0(a0,d2.w),d0			;his roster number + 1
	beq.w	.bad
	cmp.w	d5,d0
	bhi.w	.bad
	subq.w	#1,d0
	btst	d0,d7					;placed already?
	bne.w	.bad
	cmpi.w	#2,d2
	bhi.w	.fwd
	cmp.w	d4,d0					;a defence place: a defenceman?
	bcs.w	.bad
	bra.w	.ok
.fwd								;a forward's place: a forward?
	cmp.w	d3,d0
	bcs.w	.bad
	cmp.w	d4,d0
	bcc.w	.bad
.ok									;he stays
	bset	d0,d7
	bra.w	.nextk
.bad								;the best man of the place's position on none of them
	movem.w	d2/d6,-(sp)
	moveq	#0,d1					;forwards: from the first forward to the first defenceman
	move.w	d3,d2
	move.w	d4,d6
	cmpi.w	#2,(sp)
	bhi.w	.range
	moveq	#1,d1					;defence: from the first defenceman to the last player
	move.w	d4,d2
	move.w	d5,d6
.range								;a3 = the best one's index, a4 = his worth
	movea.w	#-1,a3
	movea.w	#-1,a4
.scan
	cmp.w	d6,d2
	bcc.w	.found
	btst	d2,d7
	bne.w	.skip
	move.w	d2,d0
	bsr.w	L4Worth
	cmpa.w	d0,a4
	bge.w	.skip					;(the first of equals)
	movea.w	d0,a4
	movea.w	d2,a3
.skip
	addq.w	#1,d2
	bra.w	.scan
.found
	movem.w	(sp)+,d2/d6
	move.w	a3,d0
	bmi.w	.nextk					;none left: the set keeps him
	addq.w	#1,d0
	move.b	d0,0(a0,d2.w)
	subq.w	#1,d0
	bset	d0,d7
.nextk
	addq.w	#1,d2
	cmpi.w	#5,d2
	bls.w	.k
	addq.w	#8,d6
	cmpi.w	#16,d6
	bls.w	.line
	movem.l	(sp)+,d0-d7/a0-a1/a3-a4
	rts

L4MakeFourth						;the fourth line (tmlines bytes 7 of line sets 1-3: LW C RW): kept when it is
									;all there (the league's F4), else the three best forwards on none of lines
									;1-3, the best at centre. Keeps every register
	movem.l	d0-d7/a0-a4,-(sp)
	lea	tmlines(a2),a0
	tst.b	7(a0)
	beq.w	.make
	tst.b	15(a0)
	beq.w	.make
	tst.b	23(a0)
	bne.w	.x
.make
	jsr	(GetGoalieCount).l
	move.w	d0,d3					;d3 = the first forward
	jsr	(GetForwardCount).l
	add.w	d3,d0
	move.w	d0,d4					;d4 = the first defenceman
	jsr	(GetPlayerCount).l
	move.w	d0,d5					;d5 = the players
	lea	-12(sp),sp				;the best three: their indexes (3 words), then their worths (3 words)
	movea.l	sp,a3
	moveq	#-1,d0
	move.l	d0,(a3)
	move.l	d0,4(a3)
	move.l	d0,8(a3)
	move.w	d3,d2					;d2 = each forward
.scan
	cmp.w	d4,d2
	bcc.w	.end
	cmp.w	d5,d2
	bcc.w	.end
	move.w	d2,d1
	addq.w	#1,d1					;his roster number + 1
	lea	tmlines(a2),a0
	moveq	#2,d6
.used								;on lines 1-3 already?
	cmp.b	3(a0),d1
	beq.w	.next
	cmp.b	4(a0),d1
	beq.w	.next
	cmp.b	5(a0),d1
	beq.w	.next
	addq.w	#8,a0
	dbf	d6,.used
	move.w	d2,d0
	moveq	#0,d1
	bsr.w	L4Worth
	moveq	#0,d6					;d6 = 2 x the rank tried
.ins
	cmp.w	6(a3,d6.w),d0
	ble.w	.nk						;not better than this one
	moveq	#4,d1					;move the ones below down
.sh
	cmp.w	d6,d1
	ble.w	.put
	move.w	4(a3,d1.w),6(a3,d1.w)
	move.w	-2(a3,d1.w),0(a3,d1.w)
	subq.w	#2,d1
	bra.w	.sh
.put
	move.w	d0,6(a3,d6.w)
	move.w	d2,0(a3,d6.w)
	bra.w	.next
.nk
	addq.w	#2,d6
	cmpi.w	#4,d6
	bls.w	.ins
.next
	addq.w	#1,d2
	bra.w	.scan
.end								;the best at C, then LW, then RW (none: line 3's man)
	lea	tmlines(a2),a0
	move.w	0(a3),d0
	moveq	#1,d1
	bsr.w	.set
	move.w	2(a3),d0
	moveq	#0,d1
	bsr.w	.set
	move.w	4(a3),d0
	moveq	#2,d1
	bsr.w	.set
	lea	12(sp),sp
.x	movem.l	(sp)+,d0-d7/a0-a4
	rts
.set								;place d1 (0 LW, 1 C, 2 RW) of the fourth line: index d0, -1 none
	tst.w	d0
	bmi.w	.fb
	addq.w	#1,d0
	bra.w	.w
.fb	move.b	16+3(a0,d1.w),d0
.w	move.w	d1,d2
	lsl.w	#3,d2
	move.b	d0,7(a0,d2.w)
	rts

L4Compose							;a1 = L4Buf: forward line d0 (0-3) with pair d1 (0-2) of team a2: line set d0's
									;(set 1's for the fourth line), its defence from set d1, the fourth line's
									;forwards from bytes 7. Keeps the rest
	movem.l	d0-d2/a0,-(sp)
	bsr.w	L4MakeFourth
	lea	tmlines(a2),a0
	move.w	d0,d2
	cmpi.w	#3,d2
	bcs.w	.k
	moveq	#0,d2
.k	lsl.w	#3,d2
	lea	(L4Buf).w,a1
	move.l	0(a0,d2.w),(a1)
	move.l	4(a0,d2.w),4(a1)
	lsl.w	#3,d1
	move.b	1(a0,d1.w),1(a1)
	move.b	2(a0,d1.w),2(a1)
	cmpi.w	#3,d0
	beq.w	.f4
	lsl.w	#3,d0
	move.b	3(a0,d0.w),3(a1)
	move.b	4(a0,d0.w),4(a1)
	move.b	5(a0,d0.w),5(a1)
	bra.w	.x
.f4	move.b	7(a0),3(a1)
	move.b	15(a0),4(a1)
	move.b	23(a0),5(a1)
.x	movem.l	(sp)+,d0-d2/a0
	rts

L4Energy							;d0 = NHL 95 PC's line (0-3 forward lines, 4-5 power play, 6-7 penalty kill) of
									;team a2: d0 = its energy, the average of its men's (a forward line's three
									;forwards, a power play unit's five, a penalty kill unit's four). Keeps the rest
	movem.l	d1-d3/a0-a1,-(sp)
	cmpi.w	#4,d0
	bcc.w	.unit
	moveq	#0,d1
	bsr.w	L4Compose
	addq.w	#3,a1
	moveq	#3,d2
	bra.w	.avg
.unit
	lea	tmlines(a2),a1
	move.w	d0,d1
	subq.w	#1,d1
	lsl.w	#3,d1
	adda.w	d1,a1
	addq.w	#1,a1					;from LD on
	moveq	#5,d2
	cmpi.w	#6,d0
	bcs.w	.avg
	moveq	#4,d2
.avg								;the average of d2 men's tmpde
	moveq	#0,d0
	move.w	d2,d3
	subq.w	#1,d2
.s	moveq	#0,d1
	move.b	(a1)+,d1
	add.w	d1,d1
	add.w	tmpde-2(a2,d1.w),d0
	dbf	d2,.s
	divu.w	d3,d0
	andi.l	#$FFFF,d0
	movem.l	(sp)+,d1-d3/a0-a1
	rts

L4PcOf								;d0 = a tmline: NHL 95 PC's line number (8 + k: k; Sc1-Chk 0-2; PP1 ... PK2 4-7)
	cmpi.w	#8,d0
	bcs.w	.c
	subq.w	#8,d0
	rts
.c	cmpi.w	#2,d0
	bls.w	.x
	addq.w	#1,d0
.x	rts

L4CartOf							;d0 = NHL 95 PC's line: its tmline
	cmpi.w	#4,d0
	bcc.w	.u
	addq.w	#8,d0
	rts
.u	subq.w	#1,d0
	rts

;	---- the coach (NHL 95 PC's InitCoachModes, SetCoachMode, UpdateCoachModes) ----

L4MarkAt	dc.w	600,300,180,120,60	;the clock's coach marks (10:00, 5:00, 3:00, 2:00, 1:00)

L4MarksNow							;d0 = the marks the clock is on or past (bit per L4MarkAt). Keeps the rest
	movem.l	d1-d2/a0,-(sp)
	moveq	#0,d0
	moveq	#0,d1
	lea	L4MarkAt(pc),a0
.m	move.w	(a0)+,d2
	cmp.w	(gameclock).w,d2
	blt.w	.n
	bset	d1,d0
.n	addq.w	#1,d1
	cmpi.w	#5,d1
	bcs.w	.m
	movem.l	(sp)+,d1-d2/a0
	rts

L4SetCoach							;SetCoachMode: side d0 (0 home, 1 visitors; a0 its state) by the score. Keeps
									;every register
	move.w	d1,-(sp)
	move.w	(tmstruct+tmscore).w,d1
	sub.w	(awtmstruct+tmscore).w,d1	;d1 = home's lead
	tst.w	d0
	bne.w	.away
	bclr	#0,l4flags(a0)
	cmpi.w	#-1,d1
	bge.w	.h1
	move.b	#5,l4mode(a0)			;behind by 2 or more
	bra.w	.x
.h1	cmpi.w	#3,d1
	ble.w	.h2
	move.w	#$D9A,l4elim(a0)		;ahead by 4 or more
	move.b	#4,l4mode(a0)
	bra.w	.x
.h2	move.w	#$CCC,l4elim(a0)
	clr.b	l4mode(a0)
	bra.w	.x
.away
	bset	#0,l4flags(a0)
	cmpi.w	#1,d1
	ble.w	.a1
	move.b	#8,l4mode(a0)			;behind by 2 or more
	bra.w	.x
.a1	move.w	#$CCC,l4elim(a0)
	cmpi.w	#-3,d1
	bge.w	.a2
	move.w	#$D9A,l4elim(a0)		;ahead by 4 or more
.a2	move.b	#1,l4mode(a0)
.x	move.w	(sp)+,d1
	rts

L4InitPeriod						;InitCoachModes: a period's start. Each side's pair 0 and line 1 (a computer
									;team: pair 3, and the visitors line 4)
	movem.l	d0-d2/a0-a2,-(sp)
	move.w	(gsp).w,d0
	move.b	d0,(L4Period).w
	lea	(L4Side).w,a0
	lea	8(a0),a1
	clr.b	l4flags(a0)
	clr.b	l4flags(a1)
	cmpi.w	#2,d0
	bls.w	.p3
	move.w	#$D9A,l4elim(a0)		;overtime
	move.w	#$D9A,l4elim(a1)
	move.b	#2,l4mode(a0)
	move.b	#1,l4flags(a1)
	move.b	#8,l4mode(a1)
	bra.w	.marks
.p3	bne.w	.p12
	moveq	#0,d0					;the third period: by the score
	bsr.w	L4SetCoach
	exg	a0,a1
	moveq	#1,d0
	bsr.w	L4SetCoach
	exg	a0,a1
	bra.w	.marks
.p12
	move.w	#$CCC,l4elim(a0)
	move.w	#$CCC,l4elim(a1)
	clr.b	l4mode(a0)
	move.b	#$81,l4flags(a1)
	move.b	#1,l4mode(a1)
.marks
	bsr.w	L4MarksNow
	move.b	d0,(L4Marks).w
	lea	(L4Side).w,a0
	movea.w	#(tmstruct-M68K_RAM),a2
	moveq	#0,d2					;d2 = the side
.side
	clr.b	l4lcnt(a0)
	clr.b	l4lastf(a0)
	move.w	tmline(a2),d0
	cmpi.w	#2,d0
	bls.w	.f
	cmpi.w	#8,d0
	bcs.w	.k
.f	move.w	#8,tmline(a2)			;an even strength line: Ln1
.k	move.w	d2,d1
	addq.w	#1,d1
	cmp.w	(cont1team).w,d1
	beq.w	.l
	cmp.w	(cont2team).w,d1
	beq.w	.l
	move.b	#2,l4lcnt(a0)			;the computer's
	tst.w	d2
	beq.w	.l
	move.w	tmline(a2),d0
	cmpi.w	#2,d0
	bls.w	.a3
	cmpi.w	#8,d0
	bcs.w	.l
.a3	move.w	#11,tmline(a2)
	move.b	#3,l4lastf(a0)
.l	move.b	tmline+1(a2),l4last(a0)
	addq.w	#8,a0
	adda.w	#tmsize,a2
	addq.w	#1,d2
	cmpi.w	#2,d2
	bcs.w	.side
	movem.l	(sp)+,d0-d2/a0-a2
	rts

L4KeepUp							;a new period's state; the coach's modes at the clock's marks (the second
									;period's 10:00, the third's 10:00, 5:00, 3:00, 2:00 and 1:00)
	movem.l	d0-d2,-(sp)
	move.b	(L4Period).w,d0
	cmp.b	(gsp+1).w,d0
	beq.w	.p
	bsr.w	L4InitPeriod
.p	bsr.w	L4MarksNow
	move.b	(L4Marks).w,d1
	not.b	d1
	move.b	d0,d2
	and.b	d1,d2					;d2 = the marks passed now
	beq.w	.x
	or.b	d2,(L4Marks).w
	cmpi.w	#2,(gsp).w
	beq.w	.due
	cmpi.w	#1,(gsp).w
	bne.w	.x
	btst	#0,d2
	beq.w	.x
.due
	bsr.w	L4UpdateCoach
.x	movem.l	(sp)+,d0-d2
	rts

L4UpdateCoach						;UpdateCoachModes: each side's mode by the score and the clock
	movem.l	d0-d5/a0,-(sp)
	move.w	(gameclock).w,d4		;d4 = the clock
	move.w	(tmstruct+tmscore).w,d5
	sub.w	(awtmstruct+tmscore).w,d5	;d5 = home's lead
	lea	(L4Side).w,a0
	moveq	#0,d0					;d0 = the side
	cmpi.w	#1,(gsp).w
	bne.w	.p3
.p2	move.b	l4mode(a0),d1			;the second period: by the score
	bsr.w	L4SetCoach
	cmp.b	l4mode(a0),d1
	beq.w	.p2n
	bset	#6,l4flags(a0)
.p2n
	addq.w	#8,a0
	addq.w	#1,d0
	cmpi.w	#2,d0
	bcs.w	.p2
	bra.w	.x
.p3	cmpi.w	#2,(gsp).w
	bne.w	.x
.s	move.b	l4mode(a0),d1			;d1 = the mode before
	move.w	d5,d2
	tst.w	d0
	beq.w	.own
	neg.w	d2						;d2 = the side's own lead
.own
	tst.w	d2
	bge.w	.notbehind
	cmpi.w	#-1,d2
	beq.w	.one
	moveq	#6,d3					;behind by 2 or more: late at 2:00, then from 5:00
	cmpi.w	#$78,d4
	ble.w	.lm
	moveq	#7,d3
	cmpi.w	#$12C,d4
	ble.w	.lm
	bra.w	.notbehind
.one								;behind by 1: late at 1:00, then from 3:00
	moveq	#6,d3
	cmpi.w	#$3C,d4
	ble.w	.lm
	moveq	#7,d3
	cmpi.w	#$B4,d4
	ble.w	.lm
	bra.w	.notbehind
.lm	move.w	#$B33,l4elim(a0)
	bset	#0,l4flags(a0)
	move.b	d3,l4mode(a0)
	bra.w	.chg
.notbehind
	cmpi.w	#$258,d4
	bgt.w	.cm
	cmpi.w	#-1,d2
	bge.w	.ld
	move.w	#$B33,l4elim(a0)		;10:00 on, behind by 2 or more
	bset	#0,l4flags(a0)
	move.b	#$A,l4mode(a0)
	bra.w	.chg
.ld	move.w	#$D9A,l4elim(a0)
	cmpi.w	#2,d2
	ble.w	.le
	move.w	#$CCC,l4elim(a0)
.le	tst.w	d0
	bne.w	.la
	bclr	#0,l4flags(a0)
	move.b	#3,l4mode(a0)
	bra.w	.chg
.la	bset	#0,l4flags(a0)
	move.b	#8,l4mode(a0)
	cmpi.w	#2,d2
	ble.w	.chg
	move.b	#9,l4mode(a0)
	bra.w	.chg
.cm	bsr.w	L4SetCoach
.chg
	cmp.b	l4mode(a0),d1
	beq.w	.nx
	bset	#6,l4flags(a0)
.nx	addq.w	#8,a0
	addq.w	#1,d0
	cmpi.w	#2,d0
	bcs.w	.s
.x	movem.l	(sp)+,d0-d5/a0
	rts

;	coachlinetab (NHL 95 PC): per mode, four rows (eight for mode 1) of the lines to try after each line
L4Rot4	dc.b	2,1,0,3,0,3,2,1,3,2,1,0,1,0,3,2
L4Rot3	dc.b	1,2,3,-1,2,0,3,-1,0,1,3,-1,0,1,2,-1,1,2,3,-1,2,0,3,-1,3,0,1,-1,0,1,2,-1
L4Rot3Top	dc.b	2,1,0,-1,0,2,1,-1,1,2,0,-1,1,0,2,-1
L4Rot4Even	dc.b	2,1,0,3,0,1,2,3,3,2,1,0,1,0,3,2
L4Rot4Mixed	dc.b	2,1,0,3,0,1,3,2,3,2,1,0,1,0,3,2
L4Rot3Even	dc.b	2,1,0,-1,0,1,2,-1,2,1,0,-1,1,0,2,-1
L4Special	dc.b	5,4,-1,-1,4,5,-1,-1,4,5,-1,-1,4,5,-1,-1
L4Rot2	dc.b	1,0,-1,-1,0,1,-1,-1,0,1,-1,-1,0,1,-1,-1
L4Rot2Deep	dc.b	1,2,-1,-1,2,0,-1,-1,0,1,-1,-1,0,1,2,-1
L4Rot4Short	dc.b	1,2,3,-1,2,3,0,-1,3,0,1,-1,0,1,2,-1
L4Rot3Short	dc.b	1,2,-1,-1,0,2,-1,-1,0,1,-1,-1,0,1,2,-1
	even
L4CoachTab	dc.l	L4Rot4,L4Rot3,L4Rot3Top,L4Rot4Even,L4Rot4Mixed,L4Rot3Even,L4Special,L4Rot2,L4Rot2Deep
	dc.l	L4Rot4Short,L4Rot3Short

;	---- the hooks ----

L4Line								;SetPlList: a1 = the line set to put on, the cartridge's (tmline's tmlines), or
									;with 4 lines a forward line with the pair on: a new forward line puts the next
									;pair on. Uses d0, keeps the rest
	bsr.w	L4On
	beq.w	.on
	lea	tmlines(a2),a1
	move.w	tmline(a2),d0
	asl.w	#3,d0
	adda.w	d0,a1
	rts
.on	movem.l	d1/a0,-(sp)
	bsr.w	L4KeepUp
	bsr.w	L4State
	move.w	tmline(a2),d0
	cmpi.w	#2,d0
	bhi.w	.1
	addq.w	#8,d0					;the cartridge's Sc1-Chk: the forward line
	move.w	d0,tmline(a2)
.1	cmp.b	l4last(a0),d0
	beq.w	.same
	cmpi.w	#8,d0
	bcs.w	.nf
	move.b	l4lcnt(a0),d1			;a new forward line: the next pair
	addq.b	#1,d1
	cmpi.b	#3,d1
	bcs.w	.p
	moveq	#0,d1
.p	move.b	d1,l4lcnt(a0)
	move.b	d0,l4lastf(a0)
	subq.b	#8,l4lastf(a0)
.nf	move.b	d0,l4last(a0)
.same
	cmpi.w	#8,d0
	bcc.w	.fw
	lea	tmlines(a2),a1			;a power play or penalty kill unit
	asl.w	#3,d0
	adda.w	d0,a1
	bra.w	.x
.fw	subq.w	#8,d0
	moveq	#0,d1
	move.b	l4lcnt(a0),d1
	bsr.w	L4Compose
.x	movem.l	(sp)+,d1/a0
	rts

L4Getlinee							;getlinee: a forward line (8 + k) is NHL 95 PC's (its three forwards' average),
									;else the cartridge's
	cmpi.w	#8,d0
	bcc.w	.mine
	jmp	(getlinee_c).l
.mine
	subq.w	#8,d0
	bra.w	L4Energy

L4Choice							;getlchoice2 (d0 = the choice 0-2, d2 = the other team's tmap; getlchoice
									;pushed d1-d2): with 4 lines at even strength the forward lines but the last one
									;on, in order (8 + k; -1 none); else the cartridge's table (a forward line on:
									;its row for Sc1)
	bsr.w	L4On
	beq.w	.on
	sub.w	tmap(a2),d2
	jmp	(getlchoice2_c).l
.on	sub.w	tmap(a2),d2
	bne.w	.pp
	bsr.w	L4State
	moveq	#0,d1
	move.b	l4lastf(a0),d1
	move.b	(L4Period).w,d2
	cmp.b	(gsp+1).w,d2
	beq.w	.k
	moveq	#0,d1					;(a new period: none yet)
.k	cmp.w	d1,d0
	bcs.w	.lt
	addq.w	#1,d0
.lt	cmpi.w	#4,d0
	bcs.w	.ok
	moveq	#-1,d0
	bra.w	.r
.ok	addq.w	#8,d0
.r	movem.l	(sp)+,d1-d2
	rts
.pp	addi.w	#$15,d0
	tst.w	d2
	bmi.w	.n
	addi.w	#$15,d0
.n	move.w	tmline(a2),d1
	cmpi.w	#8,d1
	bcs.w	.c
	moveq	#0,d1
.c	jmp	(getlchoice2_t).l

L4Box								;SetLCmode2's last print (the team's name, a1), then with 4 lines at even
									;strength the pair that comes on next (" D2")
	jsr	(print).l
	bsr.w	L4On
	bne.w	.x
	movem.l	d0-d1/a0-a1,-(sp)
	move.w	tmap(a2),d0
	movea.w	#(tmstruct-M68K_RAM),a1
	cmpa.w	a1,a2
	bne.w	.o
	adda.w	#tmsize,a1
.o	cmp.w	tmap(a1),d0
	bne.w	.y
	bsr.w	L4State
	move.b	l4lcnt(a0),d0
	addq.b	#1,d0
	cmpi.b	#3,d0
	bcs.w	.n
	moveq	#0,d0
.n	move.b	(L4Period).w,d1
	cmp.b	(gsp+1).w,d1
	beq.w	.p
	moveq	#0,d0
.p	movea.w	#(mesarea-M68K_RAM),a1
	move.l	#$00062044,(a1)			;length 6, ' D'
	addi.b	#'1',d0
	move.b	d0,4(a1)
	clr.b	5(a1)
	jsr	(printsmall).l
.y	movem.l	(sp)+,d0-d1/a0-a1
.x	rts

L4linelist							;linelist (Sc1 ... PK2), a blank (7), and the forward lines Ln1-Ln4 (8-11):
									;SetLCmode2's and the face off's names
	String	'Sc1'
	String	'Sc2'
	String	'Chk'
	String	'PP1'
	String	'PP2'
	String	'PK1'
	String	'PK2'
	String	'   '
	String	'Ln1'
	String	'Ln2'
	String	'Ln3'
	String	'Ln4'
	even

L4RosterLine						;TeamRosterScreen: d0 + the page of the current line (a forward line: its line
									;set, the third for the fourth)
	move.w	d1,-(sp)
	move.w	tmline(a2),d1
	cmpi.w	#8,d1
	bcs.w	.a
	subq.w	#8,d1
	cmpi.w	#2,d1
	bls.w	.a
	moveq	#2,d1
.a	add.w	d1,d0
	move.w	(sp)+,d1
	rts

L4CompLine							;CompLine (a2 the team, a1 the other): with 4 lines NHL 95 PC's computer line
									;(a power play or penalty kill unit, else by the coach's table: the first line
									;on its row over the coach's energy, else the most rested), else the cartridge's
	bsr.w	L4On
	beq.w	.on
	jmp	(CompLine_c).l		;(the cartridge's, from its movem)
.on	movem.l	d0-d5/a0/a3,-(sp)
	bsr.w	L4KeepUp
	bsr.w	L4State
	move.w	tmap(a2),d1
	sub.w	tmap(a1),d1
	beq.w	.even
	moveq	#6,d0					;fewer men: the penalty kill
	tst.w	d1
	bmi.w	.u
	moveq	#4,d0					;more: the power play
.u	move.w	d0,d2
	bsr.w	L4Energy
	cmpi.w	#$F33,d0
	bcc.w	.set
	move.w	d0,d3
	move.w	d2,d0
	addq.w	#1,d0
	bsr.w	L4Energy
	cmp.w	d0,d3
	bcc.w	.set
	addq.w	#1,d2					;the second unit: the first is tired and the second fresher
.set
	move.w	d2,d0
	bsr.w	L4CartOf
	move.w	d0,tmline(a2)
	bra.w	.x
.even
	btst	#0,l4flags(a0)
	beq.w	.other
	move.w	tmline(a2),d0			;its own line's row
	bsr.w	L4PcOf
	move.w	d0,d2
	btst	#gmclock,(gmode).w
	beq.w	.cap
	cmpi.w	#4,d2
	bcc.w	.cap
	btst	#6,l4flags(a0)
	bne.w	.cap
	jsr	(AvgCline).l
	cmp.w	l4elim(a0),d0
	bhi.w	.x						;fresh enough: stays on
.cap
	cmpi.w	#3,d2
	bls.w	.tab
	moveq	#3,d2
	bra.w	.tab
.other								;the other team's line's row
	move.w	tmline(a1),d0
	bsr.w	L4PcOf
	move.w	d0,d2
	cmpi.w	#6,d2
	bcs.w	.o4
	subq.w	#6,d2
	bra.w	.tab
.o4	cmpi.w	#4,d2
	bcs.w	.tab
	subq.w	#4,d2
.tab
	cmpi.b	#1,l4mode(a0)
	bne.w	.t1
	btst	#7,l4flags(a0)
	beq.w	.t1
	addq.w	#4,d2					;mode 1's other four rows
.t1	moveq	#0,d0
	move.b	l4mode(a0),d0
	cmpi.w	#11,d0
	bcs.w	.t2
	moveq	#0,d0
.t2	add.w	d0,d0
	add.w	d0,d0
	lea	L4CoachTab(pc),a3
	movea.l	0(a3,d0.w),a3
	add.w	d2,d2
	add.w	d2,d2
	adda.w	d2,a3					;a3 = the row
	move.w	tmline(a2),d0
	bsr.w	L4PcOf
	move.w	d0,d4					;d4 = the line kept (the one on)
	bsr.w	L4Energy
	move.w	d0,d5					;d5 = its energy
	moveq	#3,d2
.try
	move.b	(a3)+,d1
	ext.w	d1
	bmi.w	.none
	move.w	d1,d0
	bsr.w	L4Energy
	cmp.w	l4elim(a0),d0
	bhi.w	.pick					;over the coach's energy: this one
	cmp.w	d5,d0
	bls.w	.nb
	move.w	d0,d5					;the most rested so far
	move.w	d1,d4
.nb	dbf	d2,.try
.none
	move.w	d4,d1
.pick
	move.w	d1,d0
	move.w	d0,d3
	bsr.w	L4CartOf
	cmp.w	tmline(a2),d0
	beq.w	.clr
	move.w	d0,tmline(a2)
	cmpi.b	#1,l4mode(a0)
	bne.w	.clr
	cmpi.w	#2,d3
	bne.w	.clr
	bchg	#7,l4flags(a0)
.clr
	bclr	#6,l4flags(a0)
.x	movem.l	(sp)+,d0-d5/a0/a3
	rts

;	---- the line editor with 4 lines ----

;	each line: x, places, group (the lines shown together), its first place's offset in tmlines, the step to the
;	next place (8: the fourth line, bytes 7), the cartridge place of its first (1 LD ... 5 RW), its name
L4EdLines
	dc.b	4,3,0,3,1,3
	dc.l	L4NLn1
	dc.b	$10,3,0,11,1,3
	dc.l	L4NLn2
	dc.b	$1C,3,0,19,1,3
	dc.l	L4NLn3
	dc.b	4,3,1,7,8,3
	dc.l	L4NLn4
	dc.b	4,2,2,1,1,1
	dc.l	L4ND1
	dc.b	$10,2,2,9,1,1
	dc.l	L4ND2
	dc.b	$1C,2,2,17,1,1
	dc.l	L4ND3
	dc.b	4,5,3,25,1,1
	dc.l	L4NPP1
	dc.b	$10,5,3,33,1,1
	dc.l	L4NPP2
	dc.b	4,4,4,41,1,1
	dc.l	L4NPK1
	dc.b	$10,4,4,49,1,1
	dc.l	L4NPK2
L4EdCount	equ	11

L4NLn1	String	'Ln1 Line'
L4NLn2	String	'Ln2 Line'
L4NLn3	String	'Ln3 Line'
L4NLn4	String	'Ln4 Line'
L4ND1	String	'D1 Pair'
L4ND2	String	'D2 Pair'
L4ND3	String	'D3 Pair'
L4NPP1	String	'PP1 Line'
L4NPP2	String	'PP2 Line'
L4NPK1	String	'PK1 Line'
L4NPK2	String	'PK2 Line'
L4HeadF	String	CC_SetAttribute,4,CC_AddX,$FD,CC_AddY,2,'LW',CC_AddX,$FE,CC_AddY,2,'C ',CC_AddX,$FE,CC_AddY,2,'RW'
L4HeadD	String	CC_SetAttribute,4,CC_AddX,$FD,CC_AddY,2,'LD',CC_AddX,$FE,CC_AddY,2,'RD'
L4HeadPP	String	CC_SetAttribute,4,CC_AddX,$FD,CC_AddY,2,'LD',CC_AddX,$FE,CC_AddY,2,'RD',CC_AddX,$FE,CC_AddY,2,'LW',CC_AddX,$FE,CC_AddY,2,'C ',CC_AddX,$FE,CC_AddY,2,'RW'
L4HeadPK	String	CC_SetAttribute,4,CC_AddX,$FD,CC_AddY,2,'LD',CC_AddX,$FE,CC_AddY,2,'RD',CC_AddX,$FE,CC_AddY,2,'LW',CC_AddX,$FE,CC_AddY,2,'C '
	even
L4EdHeads	dc.l	L4HeadF,L4HeadF,L4HeadD,L4HeadPP,L4HeadPK

L4EdOf								;d0 = an editor slot (line << 3 | place): a0 = its line's entry, d1 = the line,
									;d2 = the place (1 to the line's count). Keeps the rest
	move.w	d0,d1
	lsr.w	#3,d1
	cmpi.w	#L4EdCount,d1
	bcs.w	.1
	moveq	#0,d1
.1	move.w	d1,d2
	mulu.w	#10,d2
	lea	L4EdLines(pc),a0
	adda.w	d2,a0
	move.w	d0,d2
	andi.w	#7,d2
	bne.w	.2
	moveq	#1,d2
.2	cmp.b	1(a0),d2
	bls.w	.x
	move.b	1(a0),d2
.x	rts

L4EdAt								;a1 = where place d2 of editor line a0 keeps its man (in team a2's tmlines).
									;Keeps the rest
	movem.l	d0/d2,-(sp)
	subq.w	#1,d2
	moveq	#0,d0
	move.b	4(a0),d0
	mulu.w	d0,d2
	move.b	3(a0),d0
	add.w	d0,d2
	lea	tmlines(a2),a1
	adda.w	d2,a1
	movem.l	(sp)+,d0/d2
	rts

L4EdMove							;LineEditorMenu (d0 = the move: 1 down, -1 up, 8 right, -8 left): eq, d0 + the
									;slot (the cartridge's); with 4 lines the cursor moved here (ne)
	bsr.w	L4On
	beq.w	.on
	add.w	(TestList).w,d0
	ori	#4,ccr
	rts
.on	movem.l	d0-d3/a0,-(sp)
	move.w	d0,d3
	move.w	(TestList).w,d0
	bsr.w	L4EdOf
	cmpi.w	#1,d3
	beq.w	.v
	cmpi.w	#-1,d3
	bne.w	.h
.v	add.w	d3,d2					;up / down: within the line
	beq.w	.no
	cmp.b	1(a0),d2
	bhi.w	.no
	bra.w	.go
.h	tst.w	d3						;left / right: the line before or after, the same place or its last
	bmi.w	.l
	addq.w	#1,d1
	cmpi.w	#L4EdCount,d1
	bcc.w	.no
	bra.w	.cl
.l	subq.w	#1,d1
	bmi.w	.no
.cl	move.w	d1,d0
	mulu.w	#10,d0
	lea	L4EdLines(pc),a0
	cmp.b	1(a0,d0.w),d2
	bls.w	.go
	move.b	1(a0,d0.w),d2
.go	lsl.w	#3,d1
	or.w	d2,d1
	move.w	d1,(TestList).w
	jsr	(DrawLineIcons).l
.no	movem.l	(sp)+,d0-d3/a0
	andi	#$FB,ccr
	rts

L4EdPlace							;SelectLinePlayer (d2 = the slot): d2 = its cartridge place (1-2 defence, 3-5
									;forwards)
	bsr.w	L4On
	beq.w	.on
	andi.w	#7,d2
	rts
.on	movem.l	d0-d1/a0,-(sp)
	move.w	d2,d0
	bsr.w	L4EdOf
	moveq	#0,d0
	move.b	5(a0),d0
	add.w	d0,d2
	subq.w	#1,d2
	movem.l	(sp)+,d0-d1/a0
	rts

L4EdSet								;SelectLinePlayer's pick: player d0 (1 based) into slot d2 (SetLineSlot); with 4
									;lines the editor line's place, a man already on that line taking the place's man
	bsr.w	L4On
	beq.w	.on
	jmp	(SetLineSlot).l
.on	movem.l	d0-d4/a0-a1/a3,-(sp)
	move.w	d0,d3					;d3 = the player
	bsr.w	L4MakeFourth
	move.w	d2,d0
	bsr.w	L4EdOf
	bsr.w	L4EdAt
	movea.l	a1,a3					;a3 = the place
	move.w	d2,d4
	moveq	#1,d2
.f	cmp.w	d4,d2
	beq.w	.nf
	bsr.w	L4EdAt
	cmp.b	(a1),d3
	bne.w	.nf
	move.b	(a3),(a1)				;he is on this line: he swaps with the place's man
	bra.w	.put
.nf	addq.w	#1,d2
	cmp.b	1(a0),d2
	bls.w	.f
.put
	move.b	d3,(a3)
	movem.l	(sp)+,d0-d4/a0-a1/a3
	rts

L4EdDraw							;DrawLineIcons: d5 = 6 and a0 = LineIconGroups (the cartridge's); with 4 lines
									;the lines of the cursor's group here (d6 = the cursor place's man, d7 his
									;colour), then the cartridge's selected player box (DrawLineIconsTail)
	bsr.w	L4On
	beq.w	.on
	moveq	#6,d5
	lea	(LineIconGroups).l,a0
	rts
.on	bsr.w	L4MakeFourth
	move.w	(TestList).w,d0
	bsr.w	L4EdOf
	move.w	d1,d3					;d3 = the cursor's line
	move.w	d2,d4					;d4 = its place
	moveq	#0,d5
	move.b	2(a0),d5				;d5 = its group
	move.b	d5,d0
	ori.b	#$80,d0					;(the cartridge's masks are below $80)
	cmp.b	(redrawicons).w,d0
	beq.w	.lines
	move.b	d0,(redrawicons).w
	bsr.w	L4EdHeader
.lines
	moveq	#L4EdCount-1,d1
.l	move.w	d1,d0
	mulu.w	#10,d0
	lea	L4EdLines(pc),a0
	adda.w	d0,a0
	cmp.b	2(a0),d5
	bne.w	.nl
	bsr.w	L4EdLine
.nl	dbf	d1,.l
	addq.l	#4,sp
	jmp	(DrawLineIconsTail).l

L4EdHeader							;group d5's line area cleared (ClearLineArea's) and its places' names down the left
	movem.l	d0-d2/a1,-(sp)
	jsr	(printsmallz).l
	String	CC_SetMap,2,CC_SetX,0,CC_SetY,$A
	moveq	#$28,d0
	moveq	#$12,d1
	move.w	#$7FF,d2				;blank char
	jsr	(eraser).l
	move.w	(LineIconPosTable+lipy).l,(printy).w
	move.w	#4,(printx).w
	move.w	d5,d0
	add.w	d0,d0
	add.w	d0,d0
	lea	L4EdHeads(pc),a1
	movea.l	0(a1,d0.w),a1
	jsr	(printsmall).l
	movem.l	(sp)+,d0-d2/a1
	rts

L4EdLine							;editor line a0 (number d1): its name, then each place's man (the cursor at line
									;d3 place d4: bold, d6 = the man, d7 = his colour)
	movem.l	d0-d2/d5/a0-a1,-(sp)
	moveq	#0,d0
	move.b	(a0),d0
	move.w	d0,(printx).w
	move.w	(LineIconPosTable+lipy).l,(printy).w
	move.w	#$8000,(printa).w		;priority
	movea.l	6(a0),a1
	jsr	(printsmall).l
	moveq	#1,d2
.k	moveq	#0,d0
	move.b	(a0),d0
	move.w	d0,(printx).w
	jsr	(printsmallz).l
	String	CC_AddX,$FF,CC_AddY,2,CC_SetAttribute,6
	bsr.w	L4EdAt
	moveq	#0,d0
	move.b	(a1),d0
	subq.w	#1,d0					;0-based
	move.w	d0,d5
	jsr	(FormatPlayerNameShort).l
	cmp.w	d3,d1
	bne.w	.p
	cmp.w	d4,d2
	bne.w	.p
	move.w	d5,d6					;the cursor's place
	move.w	(printa).w,d7
	move.w	#2,(printfontset).w		;highlight while printing
.p	jsr	(printsmall).l
	clr.w	(printfontset).w
	addq.w	#1,d2
	cmp.b	1(a0),d2
	bls.w	.k
	movem.l	(sp)+,d0-d2/d5/a0-a1
	rts
