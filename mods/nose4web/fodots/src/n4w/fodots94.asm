;	nose4webfodots: every faceoff on one of the nine dots (mods/nose4web/fodots). Our own code.
;	After a goal: centre ice (the cartridge's own). After a penalty: the end zone dot of the penalised player's own end,
;	on the side the puck was. Any other stoppage: the nearest of the four neutral zone dots or the four end zone dots.
;	Dots: end zones x +-70, y +-206; neutral zone x +-70, y +-65 (the cartridge's own .xspot/.yspot and .nux/.nuy); with
;	fospots the painted dots' (x +-72, y +-208 and +-72): FOSPOTS is 1.

N4WFoDots							;Stop4Pen: d0/d1 = the cartridge's spot (x clamped, sign kept), a0 = entry +2.
									;Stores fox/foy
	IF ROSTERS
	tst.b	(LgRuleDots).l			;(several rosters: this roster's rule; the cartridge's spot)
	bne.s	.dots
	move.w	d0,(fox).w
	move.w	d1,(foy).w
	rts
.dots
	ENDIF
	movem.l	d2/a1,-(sp)
	moveq	#0,d2
	move.b	-2(a0),d2			;the stoppage
	cmpi.w	#PenGoal,d2
	beq.s	.store					;a goal: centre ice, as the cartridge
	cmpi.w	#PenCharging,d2
	blt.s	.near
	cmpi.w	#PenDelay,d2
	bgt.s	.near
	move.b	-1(a0),d2			;a penalty: the penalised player's own end
	ext.w	d2
	asl.w	#scsize,d2
	movea.w	#(SortCords-M68K_RAM),a1
	move.w	#$CE+2*FOSPOTS,d1
	btst	#pfgoal,pflags(a1,d2.w)	;shoots at the top goal: his own end is the bottom
	beq.s	.side
	neg.w	d1
	bra.s	.side
.near								;the nearest dot: by y the neutral zone (+-65) or the end zone (+-206)
	move.w	d1,d2
	bpl.s	.ay
	neg.w	d2
.ay
	cmpi.w	#136+4*FOSPOTS,d2		;halfway between 65 and 206 (fospots: 72 and 208)
	blt.s	.nz
	move.w	#$CE+2*FOSPOTS,d2
	bra.s	.sy
.nz
	moveq	#$41+7*FOSPOTS,d2
.sy
	tst.w	d1
	bpl.s	.py
	neg.w	d2
.py
	move.w	d2,d1
.side								;x: the dot on the puck's side
	tst.w	d0
	bmi.s	.l
	moveq	#$46+2*FOSPOTS,d0
	bra.s	.store
.l
	moveq	#-$46-2*FOSPOTS,d0
.store
	move.w	d0,(fox).w
	move.w	d1,(foy).w
	movem.l	(sp)+,d2/a1
	rts
