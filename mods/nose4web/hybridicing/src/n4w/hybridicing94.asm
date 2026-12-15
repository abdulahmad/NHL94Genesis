;	nose4webhybridicing: hybrid icing (mods/nose4web/hybridicing). Our own code.
;	When an iced puck crosses the goal line, the linesman looks at once: if a skater of the team that iced it is nearer
;	the end zone dot on the puck's side than every skater of the other team, icing is waved off; otherwise (a tie too)
;	it is called. Goalies and players off the ice are not in the race. The cartridge waits for a touch instead.

N4WHybridIcing						;PuckIChk, the puck past the goal line outside the crease width
	IF ROSTERS
	tst.b	(LgRuleIcing).l			;(several rosters: this roster's rule; touch icing, the cartridge's)
	bne.s	.hybrid
	bset	#ifcgl,(iflags).w
	rts
.hybrid
	ENDIF
	movem.l	d0-d7/a0-a3,-(sp)
	move.w	#$46+2*FOSPOTS,d4		;the dot: x +-70 on the puck's side, y +-206 at this end (fospots: 72, 208)
	tst.w	(puckx).w
	bpl.s	.dx
	neg.w	d4
.dx
	move.w	#$CE+2*FOSPOTS,d5
	tst.w	(pucky).w
	bpl.s	.dy
	neg.w	d5
.dy
	clr.w	d0
	move.b	(icingPlayer).w,d0
	asl.w	#scsize,d0
	movea.w	#(SortCords-M68K_RAM),a1
	adda.w	d0,a1					;a1 = the player who iced it
	moveq	#-1,d6					;nearest of his team (squared distance)
	moveq	#-1,d7					;nearest of the other team
	movea.w	#(SortCords-M68K_RAM),a0
	moveq	#11,d3					;the 12 players
.each
	tst.w	position(a0)
	ble.s	.next					;a goalie or off the ice
	move.w	(a0),d0				;Xpos
	sub.w	d4,d0
	muls.w	d0,d0
	move.w	Ypos(a0),d1
	sub.w	d5,d1
	muls.w	d1,d1
	add.l	d1,d0
	move.b	pflags(a0),d1
	move.b	pflags(a1),d2
	eor.b	d2,d1
	btst	#pfteam,d1
	bne.s	.other
	cmp.l	d6,d0
	bhs.s	.next
	move.l	d0,d6
	bra.s	.next
.other
	cmp.l	d7,d0
	bhs.s	.next
	move.l	d0,d7
.next
	adda.w	#SCstruct,a0
	dbf	d3,.each
	cmp.l	d7,d6
	bhs.s	.call					;the other team as near or nearer (or no one): icing
	bclr	#ifok,(iflags).w		;the icing team wins the race: waved off
	bra.s	.x
.call
	movea.l	a1,a3
	move.w	#PenIcing,d0
	jsr	(AddPenalty).l
	bclr	#ifok,(iflags).w		;called once: no second call from a later touch
.x
	movem.l	(sp)+,d0-d7/a0-a3
	rts
