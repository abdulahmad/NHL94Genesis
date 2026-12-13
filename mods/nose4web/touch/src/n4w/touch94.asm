;	nose4webtouch: the touch list that credits the scorer and the assists, shared by the nose4web assist fixes
;	(mods/nose4web/touch). Our own code. With none of N4W_ASSIST2, N4W_REGAIN, N4W_ONETIMER set it does what the
;	cartridge does. d0 = the player's roster offset (word), a0 = his team's struct.

N4WTouchList							;a2touchpuck's list: a new last touch moves the others down
	cmp.w	tmtouch1(a0),d0		;already the last touch?
	bne.s	.new
	if N4W_REGAIN
	bclr	#tmflast,tmflags(a0)	;nose4webregainassist: he won the puck back himself, so his touch stands and the
	endif							;next one moves it down to the first assist
	rts
.new
	bclr	#tmflast,tmflags(a0)	;the first touch after a change of possession only replaces the last touch
	bne.s	.st
	if N4W_ASSIST2
	cmp.w	tmtouch2(a0),d0		;nose4webassist: the first assist taking it back (a give and go) keeps the
	beq.s	.keep					;second assist as it is
	endif
	move.w	tmtouch2(a0),tmtouch3(a0)	;first assist becomes second assist
.keep
	move.w	tmtouch1(a0),tmtouch2(a0)	;last touch becomes first assist
.st
	move.w	d0,tmtouch1(a0)		;this player is the last touch
	cmp.w	tmtouch3(a0),d0		;also the second assist?
	bne.s	.0
	st	tmtouch3(a0)				;then clear the second assist
.0
	rts

N4WOneTimerTouch						;onetimershot's list
	if N4W_ONETIMER
	bra.w	N4WTouchList			;nose4webonetimerassist: as any other touch, so a shooter whose stick already
	else							;touched the pass keeps his assists
	move.w	tmtouch2(a0),tmtouch3(a0)	;the cartridge: always move the list down
	move.w	tmtouch1(a0),tmtouch2(a0)
	move.w	d0,tmtouch1(a0)
	rts
	endif
