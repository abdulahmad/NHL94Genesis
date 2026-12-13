;	nose4webrunaway: the runaway speed fix (mods/nose4web/runaway). Our own code.
;	pfdoff (pflags bit 0) makes a skater slow by 1/512 of his speed a frame instead of 1/64. These clear it where the
;	cartridge forgets to: at the end of a fall, and when a one-timer ends (hit or miss).

N4WFallEnd							;the end of a fall animation: pf3fall cleared as before, and pfdoff with it when
									;a fall is what is ending (called from the animation code in place of its bclr)
	bclr	#pf3fall,pflags3(a3)
	beq.s	.0
	bclr	#pfdoff,pflags(a3)	;the slide after the fall is over
.0
	rts

N4WEndOneTimer							;EndOneTimer's first bclr, and pfdoff with it: a one-timer that missed the puck
									;never reaches puckstick, which clears it for one that hits
	bclr	#pf3onetimer,pflags3(a3)
	bclr	#pfdoff,pflags(a3)
	rts
