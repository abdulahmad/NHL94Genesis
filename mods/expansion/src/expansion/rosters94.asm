;	The expansion mod with several rosters (LEAGUE_SET=A;B;..., tools/league/multi.js): every roster's league laid out
;	alike, roster 1 at $100000 (SSF2 window 2) and each other one in an SSF2 bank of its own: the whole of window 2 with
;	that roster's league in place of roster 1's. The boot screen (bootinfo mod) asks which one to play and pages its bank
;	into window 2 before the game reads any of it. tools/league/multi.js appendRosters() writes the bank numbers here.

LgRosterNow	equ	PALflag+$C80		;byte: the roster in window 2 (0 = the first)

	even
LgRosterTab	dc.b	'LGROSTER'			;(multi.js finds the table by this)
LgRosterN	dc.w	0					;rosters past the first that this file has (0: one roster, nothing to ask)
LgRosterBanks	dcb.b	16,0			;their SSF2 banks
LgRosterFix	dc.w	0					;(multi.js: the word sum of the 4 MB stays what fixrom made it)

LgRosterPick						;Begin (bootinfo, before its first page): the roster list, Up/Down and Start;
									;its bank paged into window 2 ($A130F5)
	movem.l	d0-d7/a0-a2,-(sp)
	clr.b	(LgRosterNow).w
	move.w	LgRosterN,d7			;d7 = the last roster's number
	beq.w	.x
	cmpi.w	#LgRostersBuilt-1,d7
	bls.s	.n
	move.w	#LgRostersBuilt-1,d7
.n	move.b	#$40,(IO_CT1_CTRL+1).l	;pads: TH as output (as bootinfo's BiWait)
	move.b	#$40,(IO_CT2_CTRL+1).l
	jsr	(BiSetup).l
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,3,1,'PICK THE ROSTER'
	lea	.help(pc),a0
	moveq	#38,d0
	moveq	#3,d1
	moveq	#26,d2
	moveq	#0,d3
	move.w	(smallfontchars).w,-(sp)
	move.w	#BiGrey,(smallfontchars).w
	jsr	(BiText).l
	move.w	(sp)+,(smallfontchars).w
	moveq	#0,d5					;d5 = the roster picked
	bsr.w	LgRosterRows
	move.w	#$18,(palcount).w		;fade in
.lp	move	#$2500,sr
	moveq	#4,d0
	jsr	(waitx).l
	move	#$2700,sr
	tst.w	d1
	beq.w	.lp
	move.b	d1,d0
	andi.b	#$F0,d0					;Start, A, B or C: play it
	bne.s	.go
	move.w	d5,d0
	btst	#0,d1					;Up
	beq.s	.d
	subq.w	#1,d0
	bpl.s	.d
	moveq	#0,d0
.d	btst	#1,d1					;Down
	beq.s	.s
	cmp.w	d7,d0
	bhs.s	.s
	addq.w	#1,d0
.s	cmp.w	d5,d0
	beq.w	.lp
	move.w	d0,d5
	bsr.w	LgRosterRows
	bra.w	.lp
.go	move	#$2500,sr
	jsr	(forceblack).l
	moveq	#$18,d0
	jsr	(waitx).l
	move	#$2700,sr
	moveq	#2,d0					;window 2's own bank: roster 1 (a reset after another roster puts it back)
	tst.w	d5
	beq.s	.pg
	lea	LgRosterBanks,a0
	move.b	-1(a0,d5.w),d0
.pg	move.b	d0,($A130F5).l
	move.b	d5,(LgRosterNow).w
.x	movem.l	(sp)+,d0-d7/a0-a2
	rts
.help	dc.b	'UP DOWN TO PICK      START TO PLAY',0
	even

LgRosterRows						;the rosters' names from row 4, every other row: d5's yellow with an arrow
	movem.l	d0-d7/a0-a2,-(sp)
	lea	LgRosterNames,a0
	moveq	#0,d4					;d4 = the roster's number
	moveq	#4,d6					;d6 = its row
.row	moveq	#' ',d0
	moveq	#0,d3					;white
	cmp.w	d5,d4
	bne.s	.c
	moveq	#'>',d0
	move.w	#$4000,d3
.c	move.w	d3,-(sp)
	lea	(BiBuf+2).w,a1
	move.b	d0,(a1)+
	move.b	#' ',(a1)+
.cp	move.b	(a0)+,(a1)+
	bne.s	.cp
	move.w	(sp)+,d3
	movem.l	d4/a0,-(sp)
	moveq	#36,d0
	moveq	#3,d1
	move.w	d6,d2
	jsr	(BiTextRam).l
	movem.l	(sp)+,d4/a0
	addq.w	#2,d6
	addq.w	#1,d4
	cmp.w	d7,d4
	bls.s	.row
	movem.l	(sp)+,d0-d7/a0-a2
	rts

	include	expansion\league_rosters.asm	;LgRostersBuilt, LgRosterNames (getLeague.js)
