;	nose4webshootoutinj (mods/nose4web/shootoutinj): the injured sit out the shootout. Our own code.

N4WSoHealthy							;InitShooters: d1 = the roster index (0-based) for the list's slot d0 (5: the goalie, kept),
									;a1 just past its byte in the line sets, a0 the list so far (5 - d0 entries). A skater out
									;injured (tmpdst negative) gives way to the same place on the next line set that is healthy and
									;not on the list yet (up to 5 line sets on); none: he stays. Every other register kept
	cmpi.w	#5,d0
	beq.s	.ex
	movem.l	d2-d4/a2-a3,-(sp)
	movea.w	#(tmstruct-M68K_RAM),a2
	tst.w	(shootoutteam).w
	beq.s	.t
	adda.w	#tmsize,a2
.t	moveq	#0,d3						;the line set on from his
	move.w	d1,-(sp)					;his own, if no one is found
.try	move.w	d1,d2
	add.w	d2,d2
	tst.w	tmpdst(a2,d2.w)
	bpl.s	.dup						;healthy
.next	addq.w	#8,d3
	cmpi.w	#8*5,d3
	bhi.s	.none
	clr.w	d1
	move.b	-1(a1,d3.w),d1
	subq.w	#1,d1
	bmi.s	.next						;an empty place
	bra.s	.try
.dup	moveq	#4,d4
	sub.w	d0,d4						;the list's entries - 1
	bmi.s	.ok
	movea.l	a0,a3
.dl	cmp.w	(a3)+,d1
	beq.s	.next						;on the list already
	dbf	d4,.dl
.ok	addq.w	#2,sp
	movem.l	(sp)+,d2-d4/a2-a3
.ex	rts
.none	move.w	(sp)+,d1
	movem.l	(sp)+,d2-d4/a2-a3
	rts
