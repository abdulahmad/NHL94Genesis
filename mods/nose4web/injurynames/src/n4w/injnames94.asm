;	nose4webinjurynames (mods/nose4web/injurynames): an injuring hit's penalty gets a name of its own. Our own code.

N4WInjuryPen							;FallDown: d0.l = the penalty for a hit that injured: Elbowing, Kneeing or Boarding at random
									;(the cartridge's: Roughing, $12). Every other register kept
	moveq	#3,d0
	jsr	(randomd0).l			;0-2
	add.w	d0,d0
	addi.w	#PenElbowing,d0
	ext.l	d0
	rts
