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
	movem.l	d0-d7/a0-a3,-(sp)		;its first two instructions (the jump took their place)
	asl.w	#6,d4
	jmp	(checkcx+6).l
.no
	movem.l	(sp)+,d0/a2
	rts
