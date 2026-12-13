;	nose4webstickshots: a shot the goalie's stick knocks away counts as a shot (mods/nose4web/stickshots). Our own code.

N4WStickShot							;a2 = the player whose stick the puck hit
	tst.w	position(a2)			;the goalie?
	bne.s	.0
	btst	#sf2shot,(sflags2).w	;and a shot?
	beq.s	.0
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	(Crowdlevel).w,-(sp)	;the shot is counted (team, shooter, goalie), but the crowd is left as it
	move.w	(CwdExciteLvl).w,-(sp)	;was: the crowd's level changes the skaters' speed, and this is a stats fix
	jsr	(ChkShotStat).l
	move.w	(sp)+,(CwdExciteLvl).w
	move.w	(sp)+,(Crowdlevel).w
	movem.l	(sp)+,d0-d7/a0-a6
.0
	rts
