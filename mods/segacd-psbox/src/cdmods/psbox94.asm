;	mods/segacd-psbox: doinput's penalty-shot box check as the Sega CD has it (src/segacd/hockey/logic94cd.asm,
;	doinput .5). Called from doinput with the pad in d0 (directions), d1 (new buttons), d2 (changed), d3 (held).

CdPenaltyShotBox					;while the PENALTY SHOT / shootout box is up (gmode2 bit 7): A ignored, and a
									;d-pad press only shortens the box (no direction, no buttons)
	btst	#7,(gmode2).w			;box up?
	beq.s	.x
	bclr	#6,d0					;A ignored
	bclr	#6,d1
	bclr	#6,d2
	bclr	#6,d3
	cmp.b	#8,d0					;no direction?
	beq.s	.x
	jsr	(ShortenMsgTimer).l
	moveq	#8,d0					;no direction
	moveq	#0,d1					;no buttons
	moveq	#0,d2
	moveq	#0,d3
.x	rts
