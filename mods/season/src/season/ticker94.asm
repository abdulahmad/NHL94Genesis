;	Season mod: the out-of-town scores of a human season game are today's other games with their real
;	results. When a human game is picked (SeasonMain .play) the day's computer games are simulated first
;	(SimDayGames), so their results are in when the game starts; the ticker (scoreboard94.asm) shows
;	those games, one period at a time, and ends each on its real score. A one-goal game reaches the end
;	of the 3rd tied, without the winner's last goal, and asks for a highlight as the cartridge's close
;	games do; after the highlight (or Start skipping it) the game ends on its real score.
;	gstruct for these games: gst1 / gst2 home / away, gspotwins / gspobwins the real home / away goals
;	(series wins: there are no cartridge playoffs in a season game), gsflags bit 7 set, bits 4 / 5 the
;	result's GROT / GRSO (the ticker's final reads F/OT or F/SO, TickerPerLabel).
;	The highlight decides (Abdul 2026-12-08, "A"): the one-goal computer games are shared out over the day's human games
;	(the k-th of them, in schedule order, is human game k mod H's: H the day's human games), the others are final at the
;	end of their 3rd (gsflags bit GSNoHL); after a highlight the side that scored in it wins: when that is not the
;	simulated winner the change is queued (HLQueue) and SeasonHLApply makes it the saved result after the human game
;	(standings, series, the goal moved in the team and player stats). Start skipping it keeps the simulated result.

SeasonTicker						;After maketree for a human season game (SeasonGameStart): up to 8 of today's
									;other games that are played, with their results; slots left over are series
									;over (gsfso), which the ticker, InitScores, UpdateScores and DoHiLights skip
	movem.l	d0-d5/a0-a1,-(sp)
	clr.b	(HLQCount).w			;(no highlight result queued yet)
	jsr	(BuildSeasonTeamList).l
	movea.l	#SeasonTeams+1,a1		;d3 = the day's human games (H), d4 = this one's number: the human games before
	clr.w	d1						;the first one not played (its place in the day, not a count of those played: a
	move.b	(a1)+,d1				;league copy's games played elsewhere are marked played ahead, so each computer's
	moveq	#0,d3					;game keeps its own highlights)
	moveq	#0,d4
	moveq	#0,d0					;(d0 = the game to play found)
	bra.s	.hn
.hl
	btst	#0,4(a1)
	bne.s	.hc						;(a computer game)
	addq.w	#1,d3
	tst.b	d0
	bne.s	.hc
	btst	#1,4(a1)
	seq	d0						;(not played: this one)
	beq.s	.hc
	addq.w	#1,d4
.hc
	addq.w	#5,a1
.hn
	dbf	d1,.hl
	tst.w	d3
	bne.s	.h1
	moveq	#1,d3
.h1
	moveq	#0,d5					;d5 = the one-goal computer games so far (k)
	movea.l	#SeasonTeams+1,a1
	clr.w	d1
	move.b	(a1)+,d1				;today's games
	movea.w	#(gstruct-M68K_RAM),a0
	moveq	#7,d2					;8 slots
	bra.w	.next
.game
	btst	#1,4(a1)				;played (this game is not yet)?
	beq.w	.skip
	btst	#3,4(a1)				;(a game waiting for its players elsewhere: no result)
	bne.w	.skip
	clr.w	d0
	move.b	(a1),d0
	move.w	d0,gst1(a0)				;home
	move.b	1(a1),d0
	move.w	d0,gst2(a0)				;away
	move.b	2(a1),d0
	move.w	d0,gspotwins(a0)		;the real goals
	move.b	3(a1),d0
	move.w	d0,gspobwins(a0)
	clr.w	gsper(a0)
	clr.w	gss1(a0)
	clr.w	gss2(a0)
	move.b	4(a1),d0
	andi.b	#(1<<GROT)|(1<<GRSO),d0	;(went to overtime / a shootout: TickerPerLabel's final)
	ori.b	#$80,d0
	move.w	d1,-(sp)				;(the games left)
	btst	#0,4(a1)
	beq.s	.nohl					;a human game: its own result, never a highlight
	move.b	2(a1),d1				;a one-goal computer game: this human game's highlight when k mod H is its number
	sub.b	3(a1),d1
	addq.b	#1,d1
	cmpi.b	#2,d1
	bhi.s	.flags
	cmpi.b	#1,d1
	beq.s	.flags					;(a tie)
	move.w	d5,d1
	addq.w	#1,d5
	ext.l	d1
	divu.w	d3,d1
	swap	d1						;k mod H
	cmp.w	d4,d1
	beq.s	.flags
.nohl
	bset	#GSNoHL,d0
.flags
	move.w	(sp)+,d1
	move.b	d0,gsflags(a0)			;a real game
	adda.w	#gssize,a0
	subq.w	#1,d2
	bmi.w	.done					;8 games
.skip
	addq.w	#5,a1
.next
	dbf	d1,.game
.rest								;the slots left: over, never shown
	move.b	#1<<gsfso,gsflags(a0)
	move.w	#5,gsper(a0)
	adda.w	#gssize,a0
	dbf	d2,.rest
.done
	movem.l	(sp)+,d0-d5/a0-a1
	rts

TickerSetScore						;SetScore's first instruction (cmpi.w #4,gsper(a0)), its bge next. A real game
									;(gsflags bit 7) moves on one period here and returns GE, so SetScore returns:
									;periods 1-3 show the score at the end of regulation times the periods / 3,
									;then the real result is final, or a one-goal game stays in the 3rd tied with
									;a highlight asked (gsfhl)
	btst	#7,gsflags(a0)
	bne.w	.real
	cmpi.w	#4,gsper(a0)
	rts
.real
	cmpi.w	#4,gsper(a0)
	bge.w	.ge
	movem.l	d0-d2,-(sp)
	cmpi.w	#3,gsper(a0)
	bne.w	.period
	bsr.w	.target					;end of the 3rd
	btst	#GSNoHL,gsflags(a0)
	bne.s	.fin					;(another human game's highlight, or none)
	cmp.w	#1,d2
	beq.w	.hl
	cmp.w	#-1,d2
	beq.w	.hl
.fin
	move.w	#5,gsper(a0)			;final: the real score
	move.w	gspotwins(a0),gss1(a0)
	move.w	gspobwins(a0),gss2(a0)
	bra.w	.done
.hl									;one goal: the highlight decides when it goes in
	move.w	d0,gss1(a0)
	move.w	d1,gss2(a0)
	bset	#gsfhl,gsflags(a0)
	bra.w	.done
.period
	addq.w	#1,gsper(a0)
	bsr.w	.target
	move.w	gsper(a0),d2
	mulu.w	d2,d0
	divu.w	#3,d0
	move.w	d0,gss1(a0)
	mulu.w	d2,d1
	divu.w	#3,d1
	move.w	d1,gss2(a0)
.done
	movem.l	(sp)+,d0-d2
.ge
	move	#0,ccr					;GE
	rts
.target								;d0 / d1 = the score at the end of the 3rd: the real one, a one-goal game's
									;without the winner's last goal; d2 = home - away of the real one
	move.w	gspotwins(a0),d0
	move.w	gspobwins(a0),d1
	move.w	d0,d2
	sub.w	d1,d2
	cmp.w	#1,d2
	bne.s	.t0
	subq.w	#1,d0
.t0
	cmp.w	#-1,d2
	bne.s	.t1
	subq.w	#1,d1
.t1
	rts

TickerHLResult						;StartHL2 after a highlight: the score it ended on into the game (the
									;cartridge's two moves). A real game: the side that scored in the highlight wins
									;(a winner other than the simulated one is queued for SeasonHLApply); with no
									;goal in it, tied: another highlight (the cartridge's), else (C or Start gave a
									;random winner) the real result
	move.w	(HmGoals).w,gss1(a0)
	move.w	(AwGoals).w,gss2(a0)
	btst	#7,gsflags(a0)
	bne.s	.realgame
	rts
.realgame
	movem.l	d0-d2/a1,-(sp)
	move.w	(ScoreSumbytes).w,d0
	cmp.w	(M68K_RAM+2*$5BE).l,d0	;(StartHL2's .sv kept the game's ScoreSumbytes there)
	bls.s	.nogoal
	move.w	(HmGoals).w,d0			;d0 = the highlight's winner (home - away), d1 = the simulated one's
	sub.w	(AwGoals).w,d0
	beq.s	.out					;(tied: another highlight)
	move.w	gspotwins(a0),d1
	sub.w	gspobwins(a0),d1
	eor.w	d1,d0
	bpl.s	.out					;the same winner: the same score
	moveq	#0,d0
	move.b	(HLQCount).w,d0
	cmpi.b	#HLQMax,d0
	bhs.s	.real					;(full: cannot happen, 8 games a ticker)
	addq.b	#1,(HLQCount).w
	mulu.w	#HLQSize,d0
	movea.l	#HLQueue,a1
	adda.w	d0,a1
	move.b	gst1+1(a0),(a1)+		;home, away
	move.b	gst2+1(a0),(a1)+
	move.b	(HmGoals+1).w,(a1)+		;the highlight's score
	move.b	(AwGoals+1).w,(a1)+
	movea.l	#ScoreSum-sssize,a1		;its goal's scorer
	adda.w	(ScoreSumbytes).w,a1
	move.b	ssscorer(a1),d0
	move.b	ssflags(a1),d1
	movea.l	#HLQueue-HLQSize+4,a1
	moveq	#0,d2
	move.b	(HLQCount).w,d2
	mulu.w	#HLQSize,d2
	adda.w	d2,a1
	move.b	d0,(a1)+
	move.b	d1,(a1)					;(bit 7: an away goal)
	bra.s	.out
.nogoal
	move.w	(HmGoals).w,d0
	cmp.w	(AwGoals).w,d0
	beq.s	.out					;tied: another highlight
.real
	move.w	gspotwins(a0),gss1(a0)
	move.w	gspobwins(a0),gss2(a0)
.out
	movem.l	(sp)+,d0-d2/a1
	rts

TickerReal							;a real game (gsflags bit 7): its real result. Keeps the flags
	btst	#7,gsflags(a0)
	beq.s	.x
	move.w	gspotwins(a0),gss1(a0)
	move.w	gspobwins(a0),gss2(a0)
.x	rts

TickerFinal							;StartHL2 .ranres (Start skipped the highlight): final (the cartridge's move),
									;a real game on its real result, not a random one
	move.w	#5,gsper(a0)
	bra.s	TickerReal

TickerPerLabel						;NewTicker3's movea.l #PerLabels,a1 (d0 = gsper - 1, the period name's
									;index): a real game's final that went to overtime reads F/OT, a shootout's
									;F/SO (d0 = 0, a1 = that name). Else PerLabels, as the cartridge
	movea.l	#PerLabels,a1
	btst	#7,gsflags(a0)
	beq.s	.x
	cmpi.w	#4,d0					;final?
	bne.s	.x
	btst	#GRSO,gsflags(a0)
	bne.s	.so
	btst	#GROT,gsflags(a0)
	beq.s	.x
	movea.l	#TickerOTName,a1
	clr.w	d0
.x	rts
.so
	movea.l	#TickerSOName,a1
	clr.w	d0
	rts

TickerOTName	String	'F/OT'
TickerSOName	String	'F/SO'
