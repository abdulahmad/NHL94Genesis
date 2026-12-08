;	checkcx (engine/collide94.asm). The stock entry jumps here. Most calls end at one of the
;	early tests (no collision mode, not a player, too far in x): those run here on copies in d0/a2,
;	without the stock push and pop of twelve registers. When the tests pass, the stock code
;	runs from its start. Same RAM, registers and flags at return as the stock routine: the
;	tests are the stock ones, the asl sets X N V C as the stock asl does, and movem leaves the
;	flags alone.
FastCheckCx
	movem.l	d0/a2,-(sp)
	move.w	d4,d0
	asl.w	#6,d0
	movea.l	#SortCords,a2
	adda.w	d0,a2
	btst	#pfnc,pflags(a2)
	bne.w	.no
	btst	#pf2npc,pflags2(a2)
	bne.w	.no
	cmpi.w	#$B,SCnum(a2)
	bgt.w	.no
	move.w	(a2),d0
	btst	#sfhor,(sflags).w
	beq.w	.nhor
	move.w	Ypos(a2),d0
.nhor
	sub.w	d2,d0
	cmp.w	#-collrad*2,d0
	blt.w	.no
	cmp.w	#collrad*2,d0
	bgt.w	.no
	movem.l	(sp)+,d0/a2				;close in x: the stock routine
	bra.s	FastCheckCxFull
.no
	movem.l	(sp)+,d0/a2
	rts
FastCheckCxFull						;(also from FastCheckPlColl) the stock checkcx: its first two
	movem.l	d0-d7/a0-a3,-(sp)		;instructions (the jump took their place), then the rest
	asl.w	#6,d4
	jmp	(checkcx+6).l

;	checkplcoll (engine/collide94.asm). The stock entry jumps here. The same walk up and down the
;	OOlist; before calling checkcx for a neighbour close in y, the x distance is tested here (on
;	copies in d6/a4, saved once): a neighbour more than collrad*2 away in x is one checkcx would
;	leave at once, with no effect (it restores every register; the flags it leaves are overwritten
;	by the addq/subq after it). Horizontal mode and neighbours close in x go to the stock checkcx.
FastCheckPlColl
	btst	#pf2npc,pflags2(a3)
	bne.w	.ex
	cmpi.w	#$B,SCnum(a3)
	bgt.w	.ex
	movem.l	d6/a4,-(sp)
	move.w	SCnum(a3),d0
	asl.w	#1,d0
	movea.w	#(OOlistpos-M68K_RAM),a0
	movea.w	#(OOlist-M68K_RAM),a1
	movea.w	#(Ylist-M68K_RAM),a2
	move.w	0(a0,d0.w),d1
.0									;higher neighbours
	cmp.w	#$F,d1
	beq.w	.cl
	clr.w	d4
	move.b	1(a1,d1.w),d4
	move.w	0(a2,d4.w),d5
	sub.w	d3,d5
	cmp.w	#collrad*2,d5
	bgt.w	.cl
	bsr.w	.cx
	addq.w	#1,d1
	bra.s	.0
.cl
	move.w	0(a0,d0.w),d1
	beq.w	.x
.1									;lower neighbours
	clr.w	d4
	move.b	-1(a1,d1.w),d4
	move.w	d3,d5
	sub.w	0(a2,d4.w),d5
	cmp.w	#collrad*2,d5
	bgt.w	.x
	bsr.w	.cx
	subq.w	#1,d1
	bne.s	.1
.x
	movem.l	(sp)+,d6/a4				;no flag change
.ex
	rts
.cx									;checkcx for object d4, or nothing when it is far in x
	btst	#sfhor,(sflags).w
	bne.s	.full
	move.w	d4,d6
	lsl.w	#6,d6
	lea	(SortCords).w,a4
	move.w	0(a4,d6.w),d6			;its Xpos
	sub.w	d2,d6
	cmpi.w	#-collrad*2,d6
	blt.s	.far
	cmpi.w	#collrad*2,d6
	bgt.s	.far
.full
	movem.l	4(sp),d6/a4				;the caller's d6/a4 for the stock code
	bra.w	FastCheckCxFull
.far
	rts

;	checkcoll (engine/collide94.asm), whole routine. The stock entry jumps here.
;	The stock code saves d0-d7, runs checkwallcoll around the hot spot and (for a player) around
;	the end of the stick, and restores d0-d7 before checkplcoll: checkwallcoll's registers never
;	reach the caller. Here an object in the middle of the rink (away from the corner circles and
;	the goals) that touches no board is tested in a few compares on d0-d5 (saved with a1); any
;	other case calls the stock checkwallcoll with the registers the stock code would give it, and
;	keeps d6/d7 as the stock restore does. GetHot is inlined (same reads, same d0/d1).
FastCheckColl
	clr.w	(collflag).w
	btst	#sfhor,(sflags).w
	beq.w	.nhor1
	exg	d2,d3
.nhor1
	btst	#pfnc,pflags(a3)
	bne.w	.ex
	movem.l	d0-d5/a1,-(sp)			;0 d0, 4 d1, 8 d2, 12 d3, 16 d4, 20 d5, 24 a1
	move.w	(a3),d2
	move.w	Ypos(a3),d3
	move.w	radiusx(a3),d0
	move.w	d0,(wcradiusx).w
	move.w	radiusy(a3),d1
	move.w	d1,(wcradiusy).w
	bsr.w	.wall
	beq.w	.w1
	movem.l	(sp),d0-d1				;the stock call: d0/d1/d4/d5 the caller's, d2/d3 the position
	movem.l	16(sp),d4-d5
	movem.l	d6-d7,-(sp)
	jsr	(checkwallcoll).l
	movem.l	(sp)+,d6-d7
.w1
	move.w	Wallcos(a3),d0
	or.w	Wallsin(a3),d0
	bne.w	.xx
	cmpi.w	#$B,SCnum(a3)
	bgt.w	.xx
	;@GetHot{ (from here to @GetHot}: mods/speed/speedHooks.js puts a call to GetHot here when it is not the stock one)
	movea.w	a3,a1					;GetHot inline: d0/d1 = the hot spot of a3's frame
	clr.w	d0
	clr.w	d1
	tst.w	frame(a1)
	ble.w	.hx
	move.w	frame(a1),d0
	movea.l	#HotList,a1
	add.w	d0,d0
	move.b	1(a1,d0.w),d1
	ext.w	d1
	move.b	0(a1,d0.w),d0
	ext.w	d0
	btst	#3,attribute(a3)
	beq.w	.nox
	neg.w	d0
.nox
	btst	#4,attribute(a3)
	bne.w	.noy
	neg.w	d1
.noy
	btst	#sfhor,(sflags).w
	beq.w	.hx
	exg	d0,d1
	neg.w	d1
	;@GetHot}
.hx
	move.w	(a3),d2
	move.w	Ypos(a3),d3
	add.w	d0,d2
	add.w	d1,d3
	move.w	#1,(wcradiusx).w
	move.w	#1,(wcradiusy).w
	movem.l	d0-d1,-(sp)
	moveq	#1,d0
	moveq	#1,d1
	bsr.w	.wall
	movem.l	(sp)+,d0-d1				;the hot spot (no flag change)
	beq.w	.xx
	movem.l	16(sp),d4-d5			;the stock call: d0/d1 the hot spot, d2/d3 the stick end,
	movem.l	d6-d7,-(sp)				;d4-d7 the caller's
	jsr	(checkwallcoll).l
	movem.l	(sp)+,d6-d7
.xx
	movem.l	(sp)+,d0-d5/a1
	bsr.w	FastCheckPlColl
.ex									;the stock sort order code from here on
	tst.w	(collflag).w
	bne.w	.restoreold
	move.w	SCnum(a3),d0
	asl.w	#1,d0
	movea.w	#(OOlistpos-M68K_RAM),a0
	movea.w	#(OOlist-M68K_RAM),a1
	movea.w	#(Ylist-M68K_RAM),a2
	move.w	0(a0,d0.w),d1
.2
	cmp.w	#$F,d1
	beq.w	.cl2
	clr.w	d4
	move.b	1(a1,d1.w),d4
	cmp.w	0(a2,d4.w),d3
	ble.w	.cl2
	addq.w	#1,0(a0,d0.w)
	subq.w	#1,0(a0,d4.w)
	move.b	d4,0(a1,d1.w)
	move.b	d0,1(a1,d1.w)
	addq.w	#1,d1
	bra.s	.2
.cl2
	move.w	0(a0,d0.w),d1
	beq.w	.ex2
.3
	clr.w	d4
	move.b	-1(a1,d1.w),d4
	cmp.w	0(a2,d4.w),d3
	bge.w	.ex2
	subq.w	#1,0(a0,d0.w)
	addq.w	#1,0(a0,d4.w)
	move.b	d4,0(a1,d1.w)
	move.b	d0,-1(a1,d1.w)
	subq.w	#1,d1
	bne.s	.3
.ex2
	move.w	d3,0(a2,d0.w)
	rts
.restoreold
	move.w	OldXpos(a3),(a3)
	move.w	OldYpos(a3),Ypos(a3)
	rts
;	checkwallcoll's outcome when it is a quick one: d2/d3 = x/y, d0/d1 = radius x/y. Clears
;	pf3wall as the stock code does. Z set: done (in the middle zone and touching no board, or a
;	wall already hit); Z clear: the stock checkwallcoll must run (a corner or goal zone, or a
;	board touched). Uses d4/d5.
.wall
	bclr	#pf3wall,pflags3(a3)
	move.w	d1,d5
	subi.w	#$EA,d5
	cmp.w	d5,d3
	ble.s	.slow					;bottom corner / goal zone
	neg.w	d5
	cmp.w	d5,d3
	bge.s	.slow					;top corner / goal zone
	move.w	Wallcos(a3),d4
	or.w	Wallsin(a3),d4
	bne.s	.done					;a wall already hit: the stock code stops there too
	move.w	#$12A,d5
	sub.w	d1,d5
	cmp.w	d5,d3
	bge.s	.slow
	neg.w	d5
	cmp.w	d5,d3
	ble.s	.slow
	move.w	#$88,d4
	sub.w	d0,d4
	cmp.w	d4,d2
	bge.s	.slow
	neg.w	d4
	cmp.w	d4,d2
	ble.s	.slow
.done
	moveq	#0,d4					;Z set
	rts
.slow
	moveq	#1,d4					;Z clear
	rts
