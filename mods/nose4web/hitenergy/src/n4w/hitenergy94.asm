;	nose4webhitenergy (mods/nose4web/hitenergy): energy lost when knocked down or held. Our own code.
;	The amounts are set at build time (mods/nose4web/values.js: N4W_HIT_ENERGY, N4W_HOLD_ENERGY); $1000 is full energy.

N4WHitEnergy						;FallDown: a2 knocked down
	movem.l	d0-d1/a2-a3,-(sp)
	movea.l	a2,a3
	move.w	#$CC,d1				;the knockdown's cost
	bra.s	N4WLoseEnergy
N4WHoldEnergy						;holdcheck: a3 held or hooked
	movem.l	d0-d1/a2-a3,-(sp)
	move.w	#$66,d1				;the hold's cost
N4WLoseEnergy						;a3 the player, d1 the cost (the registers on the stack)
	tst.w	position(a3)			;not a goalie
	beq.s	.ex
	move.w	d1,-(sp)
	jsr	(getpde).l				;d0 his energy, a2 his team, d1 his place * 2
	sub.w	(sp)+,d0
	jsr	(setpde).l				;(none below 0)
.ex
	movem.l	(sp)+,d0-d1/a2-a3
	rts
