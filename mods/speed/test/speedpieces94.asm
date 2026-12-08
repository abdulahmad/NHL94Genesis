;	SELF-CHECK build of the addframe2 hook (tools/speedcheck.py swaps this in for
;	src/speed/speedpieces94.asm; never a play ROM). For an unchanged frame it runs SpeedFast into
;	a scratch table, then the stock loop's own code (copied from addframe2, .noref path) into the
;	real sprite table, and counts the frames whose entries differ.
spt_buf		equ	PALflag+$8A0		;64 bytes: SpeedFast's entries (8 pieces at most)
spt_calls	equ	PALflag+$8F0		;long: frames compared
spt_bad		equ	PALflag+$8F4		;long: frames whose entries differed
spt_pieces	equ	PALflag+$8F8		;long: pieces compared

SpeedPieces
	subq.w	#1,d5
	adda.w	0(a2,d4.w),a2
	clr.w	d3
	clr.w	d4
	move.w	frame(a3),d2
	andi.w	#$7FF,d2
	cmp.w	oldframe(a3),d2
	bne.w	.stock
	movem.l	d0-d6/a2/a6,-(sp)
	lea	(spt_buf).w,a6
	bsr.w	SpeedFast				;into the scratch table
	movem.l	(sp)+,d0-d6/a2/a6		;back as we came in
	movea.l	a6,a1					;stock entries start here
.sloop								;--- addframe2's stock loop, frame unchanged (every piece .noref)
	move.w	d0,-(sp)
	move.w	frame(a3),d0
	andi.w	#$7FF,d0
	cmp.w	oldframe(a3),d0
	beq.w	.noref
	illegal							;cannot happen: the frame was checked above
.noref
	move.w	(sp)+,d0
	movem.w	d0-d2,-(sp)
	move.w	seY(a2),d2
	btst	#4,attribute(a3)
	beq.w	.noyflip
	move.b	seSize(a2),d2
	andi.w	#3,d2
	addq.w	#1,d2
	asl.w	#3,d2
	neg.w	d2
	sub.w	seY(a2),d2
.noyflip
	add.w	d2,d1
	move.w	d1,(a6)
	move.w	(a2),d2
	btst	#3,attribute(a3)
	beq.w	.noxflip
	move.b	seSize(a2),d2
	andi.w	#$C,d2
	addq.w	#4,d2
	asl.w	#1,d2
	neg.w	d2
	sub.w	(a2),d2
.noxflip
	add.w	d2,d0
	move.w	d0,satX(a6)
	move.b	seSize(a2),satSize(a6)
	move.b	d6,satLink(a6)
	move.w	seAttr(a2),d2
	move.w	attribute(a3),d0
	eor.w	d0,d2
	andi.w	#$F800,d2
	btst	#0,attribute+1(a3)
	beq.w	.nospec
	btst	#$E,d2
	beq.w	.nospec
	bset	#$D,d2
.nospec
	or.b	VRoffs(a3,d5.w),d2
	add.w	VRchar(a3),d2
	move.w	d2,satTile(a6)
	movem.w	(sp)+,d0-d2
	addq.w	#1,d6
	addq.w	#8,a6
	addq.w	#8,a2
	dbf	d5,.sloop
									;--- compare the entries
	addq.l	#1,(spt_calls).w
	move.l	a6,d3
	sub.l	a1,d3					;bytes the stock loop wrote
	move.l	d3,d2
	lsr.l	#3,d2
	add.l	d2,(spt_pieces).w
	lea	(spt_buf).w,a0
	subq.w	#1,d3
.cmp	cmpm.b	(a0)+,(a1)+
	bne.s	.bad
	dbf	d3,.cmp
	bra.s	.done
.bad	addq.l	#1,(spt_bad).w
.done								;the stock loop's results stand (a6, d6)
	ori	#1,ccr
	rts
.stock
	andi	#$FE,ccr
	rts
