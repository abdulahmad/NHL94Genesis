;	mods/ticker: the score ticker's highlights from the pregame (the native port's Ticker highlights "from the pregame").
;	The cartridge's InitScores plays 0-2 periods of each other game before the pregame, and PeriodOver's UpdateScores one
;	more, so at the pregame no game is past its 3rd period and SetScore asks for a highlight only from the first
;	intermission on. With the mod InitScores plays 0-3 periods (src.patch): a game at its 3rd meets the pregame's
;	UpdateScores, which sends it to overtime when it is within a goal (gsfhl), and DoHiLights plays it at the Start
;	Game screen. And so that a pregame always has one: when no other game is then in its 3rd period within a goal, one
;	game not over (randomd0 picks it, on the game's own seed) is played on to its 3rd, and the losing side's score is
;	brought to one goal behind. A season game's ticker holds today's real results (gsflags bit 7): only a real game that
;	ended one goal apart can be played on, and its scores are left to TickerSetScore (the season mod), which stops it
;	tied at the end of its 3rd and asks for the highlight, which decides it (TickerHLResult). A season game the season
;	mod gave no highlight in this human game (gsflags bit 6, GSNoHL: another human game's, or a human game) is left out.
;	The same steps, in the same order, as the native port's mods/ticker.c.

TickerAfterInit						;the end of InitScores (gamelevel 0 or 1 only: InitScores returns before otherwise)
	movem.l	d0-d3/a0-a1,-(sp)
	lea	-32(sp),sp					;the candidates' game numbers, a byte each
	movea.l	sp,a1
	jsr	(GetShifter).l				;d1 = the last game's number
	move.w	d1,d3
	movea.w	#(gstruct-M68K_RAM),a0
	move.w	d1,d0
	moveq	#0,d2						;candidates
	move.w	d3,d1
	movea.w	#(gstruct-M68K_RAM),a0
	moveq	#gssize,d0
	mulu.w	d1,d0
	adda.w	d0,a0					;a0 = game d1, counting down
.top
	cmp.w	(gamenum).w,d1
	beq.s	.next					;not the game being played
	btst	#6,gsflags(a0)
	bne.s	.next					;(a season game with no highlight: the season mod's GSNoHL)
	btst	#gsfso,gsflags(a0)
	bne.s	.next					;series over
	cmpi.w	#3,gsper(a0)
	bne.s	.cand
	move.w	gss1(a0),d0
	sub.w	gss2(a0),d0
	addq.w	#1,d0
	cmpi.w	#2,d0
	bls.w	.ex						;in its 3rd within a goal: its highlight will come
.cand
	cmpi.w	#3,gsper(a0)
	bgt.s	.next
	btst	#7,gsflags(a0)
	beq.s	.cand2
	move.w	gspotwins(a0),d0		;a real game: only one that ended one goal apart
	sub.w	gspobwins(a0),d0
	addq.w	#1,d0
	cmpi.w	#2,d0
	bhi.s	.next
	tst.w	d0
	beq.s	.cand2					;(-1)
	cmpi.w	#1,d0
	beq.s	.next					;(0: a tie, no winner's goal to show)
.cand2
	cmpi.w	#32,d2
	bhs.s	.next
	move.b	d1,0(a1,d2.w)
	addq.w	#1,d2
.next
	suba.w	#gssize,a0
	dbf	d1,.top
	tst.w	d2
	beq.s	.ex
	move.w	d2,d0
	jsr	(randomd0).l				;d0 = 0 .. candidates - 1
	moveq	#0,d1
	move.b	0(a1,d0.w),d1
	movea.w	#(gstruct-M68K_RAM),a0
	moveq	#gssize,d0
	mulu.w	d1,d0
	adda.w	d0,a0
.play								;on to its 3rd period
	cmpi.w	#3,gsper(a0)
	bge.s	.close
	jsr	(SetScore).l
	bra.s	.play
.close								;within a goal: the losing side one goal behind
	btst	#7,gsflags(a0)
	bne.s	.ex						;(a real game: TickerSetScore keeps its scores)
	move.w	gss1(a0),d0
	sub.w	gss2(a0),d0
	cmpi.w	#1,d0
	ble.s	.away
	move.w	gss1(a0),d0
	subq.w	#1,d0
	move.w	d0,gss2(a0)
	bra.s	.ex
.away
	cmpi.w	#-1,d0
	bge.s	.ex
	move.w	gss2(a0),d0
	subq.w	#1,d0
	move.w	d0,gss1(a0)
.ex
	lea	32(sp),sp
	movem.l	(sp)+,d0-d3/a0-a1
	rts
