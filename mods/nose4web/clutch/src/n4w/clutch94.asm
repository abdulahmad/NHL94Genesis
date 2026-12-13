;	nose4webclutch (mods/nose4web/clutch): clutch time. Our own code.
;	In the last 2:00 of the third period with the score within a goal, everyone on the ice plays half a rating point
;	better: +3 (of 0-30) to each working rating setplayer builds, but Aggression (attribute $F). setplayer runs at each
;	faceoff, change on the fly and return from the box, so the bonus comes and goes there.
;	In: d3 the rating (0-$1E), TempWord2 the attribute. Out: d3. Every other register kept.

N4WClutch
	cmpi.w	#2,(gsp).w				;the third period (not overtime)
	bne.s	.ex
	cmpi.w	#$78,(gameclock).w		;the last 2:00
	bhi.s	.ex
	cmpi.w	#$F,(TempWord2).w		;not Aggression
	beq.s	.ex
	move.w	d0,-(sp)
	move.w	(tmstruct+tmscore).l,d0
	sub.w	(awtmstruct+tmscore).l,d0
	addq.w	#1,d0					;-1, 0 or 1 -> 0 to 2
	cmpi.w	#2,d0
	bhi.s	.pop					;not close
	addq.w	#3,d3
	cmpi.w	#$1E,d3
	bls.s	.pop
	moveq	#$1E,d3
.pop
	move.w	(sp)+,d0
.ex
	rts
