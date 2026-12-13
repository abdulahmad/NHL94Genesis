;	nose4webblindring (mods/nose4webblindring): the goalie's five-hole ring. Our own code, written fresh
;	from the bug's description (2026-12-13: an audit found the first version followed NOSE4Web's routine line for line).
;	checkpuckcoll hands a puck in a player's stick reach (14 from the blade) to puckstick and skips the body test. For a
;	goalie and a loose puck puckstick does nothing past 8 from the blade, so a puck 8 to 14 from it touched nothing: the
;	butterfly and kick saves put the blade 10 to 13 to the side, the goalie's middle in that ring. Such a puck now goes on
;	to the body test. In: a2 = the player, d0 = distance squared to the blade. Out: Z set = the body test, clear = done.

N4WBlindRing
	cmpi.l	#$40,d0				;8 or nearer: the blade has it, as on the cartridge
	bls.s	.blade
	btst	#gmhl,(gmode).w		;a highlight (the goalie lets it in) stays the cartridge's
	bne.s	.blade
	tst.w	position(a2)			;skaters too
	bne.s	.blade
	tst.w	(puckc).w				;a goalie in the ring with a loose puck (no carrier): his body
	bmi.s	.body
.blade
	jsr	(puckstick).l
	move	#0,ccr					;Z clear: checkpuckcoll is done
	rts
.body
	move	#4,ccr					;Z set: on to the body test
	rts
