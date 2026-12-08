;	addframe2 hook (see speed94.asm, SpeedFast). Called in place of addframe2's subq d5 / adda a2 /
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
