;	addframe2 hook (SpeedFast below; one file, so lowFill moving it into the first MB keeps the bsr.w in range). Called in place of addframe2's subq d5 / adda a2 /
;	clr d3 / clr d4 (same size, so no stock address moves), which it does first. Carry clear: the
;	frame changed, run the stock loop (it queues the tiles). Carry set: every piece is written,
;	addframe2 goes to its exit (which restores d0-d5/a0-a2).
SpeedPieces
	subq.w	#1,d5					;the four stock lines this call replaces
	adda.w	0(a2,d4.w),a2
	clr.w	d3
	clr.w	d4
	move.w	frame(a3),d2
	andi.w	#$7FF,d2
	cmp.w	oldframe(a3),d2
	bne.s	.stock					;frame changed: the stock loop queues the tiles
	bsr.w	SpeedFast
	ori	#1,ccr
	rts
.stock
	andi	#$FE,ccr
	rts

;	Speed-ups (mods/speed). Each routine here gives the same result as the stock code it
;	short-cuts, bit for bit; only the time differs.

;	addframe2's sprite loop for a frame that has not changed since the last call (no tiles to
;	queue: every piece goes through the stock loop's .noref part). In: a2 = the frame's sprite
;	list, d5 = pieces - 1, d0/d1 = screen x/y, d6 = link counter, a6 = sprite table, a3 = object.
;	Out: a6 and d6 advanced as the stock loop leaves them. Uses d2-d5/a0/a2 (addframe2's exit
;	restores them). The stock loop pushes and pops d0-d2 and tests the flip bits in memory for
;	every piece; here the flips are tested once per frame.
SpeedFast
	movea.w	VRchar(a3),a0
	move.w	attribute(a3),d3		;flip and palette bits (already EORed with the frame's)
	move.w	d3,d4
	andi.w	#$1801,d4				;bit 12 = y flip, bit 11 = x flip (stock tests bits 4 and 3 of the
									;high byte), bit 0 = team 2 colour test
	bne.w	.flip
.lp									;no flips, no team 2 colour test
	move.w	seY(a2),d2
	add.w	d1,d2
	move.w	d2,(a6)+				;y
	move.b	seSize(a2),(a6)+		;size
	move.b	d6,(a6)+				;link
	move.w	seAttr(a2),d2
	eor.w	d3,d2
	andi.w	#$F800,d2
	move.b	VRoffs(a3,d5.w),d2
	add.w	a0,d2
	move.w	d2,(a6)+				;tile
	move.w	(a2),d2
	add.w	d0,d2
	move.w	d2,(a6)+				;x
	addq.w	#1,d6
	addq.w	#8,a2
	dbf	d5,.lp
	rts
.flip								;any flip or the team 2 colour test
	move.w	seY(a2),d2
	btst	#12,d3
	beq.s	.ny
	moveq	#3,d2
	and.b	seSize(a2),d2
	addq.w	#1,d2
	asl.w	#3,d2
	neg.w	d2
	sub.w	seY(a2),d2
.ny	add.w	d1,d2
	move.w	d2,(a6)+				;y
	move.b	seSize(a2),(a6)+		;size
	move.b	d6,(a6)+				;link
	move.w	seAttr(a2),d2
	eor.w	d3,d2
	andi.w	#$F800,d2
	btst	#0,d3
	beq.s	.ns
	btst	#$E,d2
	beq.s	.ns
	bset	#$D,d2
.ns	move.b	VRoffs(a3,d5.w),d2
	add.w	a0,d2
	move.w	d2,(a6)+				;tile
	move.w	(a2),d2
	btst	#11,d3
	beq.s	.nx
	moveq	#$C,d2
	and.b	seSize(a2),d2
	addq.w	#4,d2
	asl.w	#1,d2
	neg.w	d2
	sub.w	(a2),d2
.nx	add.w	d0,d2
	move.w	d2,(a6)+				;x
	addq.w	#1,d6
	addq.w	#8,a2
	dbf	d5,.flip
	rts
