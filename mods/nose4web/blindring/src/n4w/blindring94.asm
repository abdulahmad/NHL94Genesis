;	nose4webblindring (mods/nose4web/blindring): the goalie's five-hole ring. Our own code.
;	checkpuckcoll hands a puck in a player's stick reach (14 from the blade) to puckstick and skips the body test. For a
;	goalie and a loose puck puckstick does nothing past 8 from the blade, so a puck 8 to 14 from it touched nothing: the
;	butterfly and kick saves put the blade 10 to 13 to the side, the goalie's middle in that ring. Such a puck now goes on
;	to the body test. In: a2 = the player, d0 = distance squared to the blade. Out: Z set = the body test, clear = done.

N4WBlindRing
	tst.w	position(a2)			;a goalie,
	bne.s	.stick
	tst.w	(puckc).w				;a loose puck,
	bpl.s	.stick
	btst	#gmhl,(gmode).w		;not a highlight (the goalie lets it in),
	bne.s	.stick
	cmpi.l	#$40,d0				;past 8 from the blade:
	bls.s	.stick
	ori	#4,ccr					;Z: the body test
	rts
.stick
	jsr	(puckstick).l
	andi	#$FB,ccr				;not Z: done
	rts
