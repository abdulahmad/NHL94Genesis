;	nose4webchoppyice (mods/nose4web/choppyice): choppy ice. Our own code.
;	The ice wears through each period: the puck on the ice slows a little more as the period goes on, up to a quarter
;	more at its end, and fresh ice after each intermission. Called after updateplayers has slowed a3 by its speed >> d2.
;	For the puck on the ice only: Xvel and Yvel lose (their speed >> d2) x L / 16 more, L the quarters of the period gone
;	(0 to 4), rounded by the fraction of its position (so the game's random numbers are not touched). Every register kept.

N4WChoppyIce
	cmpa.w	#(puckx-M68K_RAM),a3	;the puck
	bne.s	.ex
	tst.w	Zpos(a3)				;on the ice
	bne.s	.ex
	movem.l	d0-d1/d3,-(sp)
	move.w	(PerTimeTotal).w,d1		;L = (total - clock) * 4 / total
	beq.s	.pop
	move.w	d1,d3
	sub.w	(gameclock).w,d3
	bls.s	.pop
	lsl.w	#2,d3
	ext.l	d3
	divu.w	d1,d3					;d3 = L
	beq.s	.pop
	move.w	Xvel(a3),d0
	bsr.s	.more
	sub.w	d0,Xvel(a3)
	move.w	Yvel(a3),d0
	bsr.s	.more
	sub.w	d0,Yvel(a3)
.pop
	movem.l	(sp)+,d0-d1/d3
.ex
	rts
.more							;d0 = (d0 >> d2) * L / 16, rounded by the position's fraction
	asr.w	d2,d0
	muls.w	d3,d0
	moveq	#$F,d1
	and.w	2(a3),d1				;(Xpos's fraction: a different 0-15 each frame the puck moves)
	tst.w	d0
	bpl.s	.p
	neg.w	d1
.p	add.w	d1,d0
	asr.w	#4,d0
	rts
