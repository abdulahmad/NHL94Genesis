;	nose4webfightrules (mods/nose4web/fightrules): fight options for the fight mod. Our own code.
;	The mod's values (mod.json "values") hook these in only for the settings that are not the fight mod's own.

N4WFightMax	equ	0						;N4W_FIGHT_LIMIT: fights a game a player may have (0: no limit)
N4WMomBonus	equ	0						;N4W_FIGHT_MOMENTUM: rating steps (of 0-6) the winner's team gains
N4WMomTeam	equ	PALflag+$9B0			;byte: 1 home, 2 visitors won the last fight (0 none)
N4WMomGsp	equ	PALflag+$9B2			;word: the period it was won in
N4WMomEnd	equ	PALflag+$9B4			;word: the game clock (seconds left) the boost ends at

N4WFightOk							;FightCheck, a2 / a3 the two players: Z set when either has had N4WFightMax fights
									;this game (fighting majors in the penalty log). Uses d0-d4, a0-a1 (FightCheck keeps them)
	movea.l	a3,a0
	bsr.s	N4WFights
	cmpi.w	#N4WFightMax,d0
	bhs.s	.no
	movea.l	a2,a0
	bsr.s	N4WFights
	cmpi.w	#N4WFightMax,d0
	bhs.s	.no
	moveq	#1,d0						;Z clear: they may fight
	rts
.no	moveq	#0,d0						;Z set: no fight
	rts

N4WFights							;d0 = the fighting majors (PenFighting, PenFighting2) the penalty log has for player a0
	moveq	#0,d0
	move.b	pnum(a0),d2
	moveq	#0,d3						;d3 = the log's team bit: 0 home, $80 visitors
	btst	#pfteam,pflags(a0)
	beq.s	.h
	move.b	#$80,d3
.h	movea.w	#(PenSum-M68K_RAM),a1
	move.w	(PenSumLength).w,d1
	lsr.w	#2,d1						;entries
	bra.s	.e
.l	move.b	pspen(a1),d4
	eor.b	d3,d4
	bmi.s	.n						;the other team's
	cmpi.b	#PenFighting,d4
	beq.s	.f
	cmpi.b	#PenFighting2,d4
	bne.s	.n
.f	cmp.b	psplayer(a1),d2
	bne.s	.n
	addq.w	#1,d0
.n	addq.w	#pssize,a1
.e	dbf	d1,.l
	rts

N4WMomStart							;a fight's end, a0 = the winner: his team gains N4WMomBonus Agility and Speed steps
									;for the next 90 seconds of game clock this period (setplayer: from the next faceoff or change)
	move.w	d0,-(sp)
	moveq	#1,d0
	btst	#pfteam,pflags(a0)
	beq.s	.h
	moveq	#2,d0
.h	move.b	d0,(N4WMomTeam).w
	move.w	(gsp).w,(N4WMomGsp).w
	move.w	(gameclock).w,d0
	subi.w	#90,d0
	move.w	d0,(N4WMomEnd).w
	move.w	(sp)+,d0
	rts

N4WMomentum							;setplayer, after AttributeCalc for Agility or Speed: d3 (0-$1E) of player a3 plus
									;N4WMomBonus * 5 while his team has the fight's momentum. Every other register kept
	tst.b	(N4WMomTeam).w
	beq.s	.ex
	move.w	d0,-(sp)
	move.w	(gsp).w,d0
	cmp.w	(N4WMomGsp).w,d0
	bne.s	.off						;another period
	move.w	(gameclock).w,d0
	cmp.w	(N4WMomEnd).w,d0
	ble.s	.off						;90 seconds gone
	moveq	#1,d0
	btst	#pfteam,pflags(a3)
	beq.s	.h
	moveq	#2,d0
.h	cmp.b	(N4WMomTeam).w,d0
	bne.s	.pop
	addi.w	#N4WMomBonus*5,d3
	cmpi.w	#$1E,d3
	bls.s	.pop
	moveq	#$1E,d3
	bra.s	.pop
.off	clr.b	(N4WMomTeam).w
.pop	move.w	(sp)+,d0
.ex	rts
