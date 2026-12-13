;	nose4webrestedlines (mods/nose4web/restedlines): the computer's most rested line. Our own code.
;	CompLine at even strength: tmline(a2) = whichever of lines 0-2 has the most energy (getlinee), on a tie the lower.
;	a2 = the team. d0-d1 changed (CompLine saved them).

N4WRestedLine
	clr.w	-(sp)					;the best line so far
	moveq	#0,d0
	jsr	(getlinee).l
	move.w	d0,d1					;its energy
	moveq	#1,d0
	jsr	(getlinee).l
	cmp.w	d1,d0
	bls.s	.1
	move.w	d0,d1
	move.w	#1,(sp)
.1	moveq	#2,d0
	jsr	(getlinee).l
	cmp.w	d1,d0
	bls.s	.2
	move.w	#2,(sp)
.2	move.w	(sp)+,tmline(a2)
	rts
