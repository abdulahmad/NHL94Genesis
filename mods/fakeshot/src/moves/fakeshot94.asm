;	mods/fakeshot: NHL 95 Genesis's fake shot (input95.asm doinput, SetShotMode, doshot; GameFlags bit 0 = MovesFlags).
;	Every hook takes the place of stock instructions of the same size.

FakeShotRel							;doinput_ispc, A let go, in place of 'bset #3,(sflags5).w' (then 'bra.w setpassmode'):
									;in the attacking zone (|pucky| $56 on, on his side) a fake shot (or, with one under
									;way, nothing) and doinput_ispc returns; else the bset and on to the pass
	move.w	d0,-(sp)
	move.w	(pucky).w,d0
	bpl.s	.a
	neg.w	d0
.a	cmpi.w	#$56,d0
	blt.s	.pass
	move.w	(pucky).w,d0
	btst	#pfgoal,pflags(a3)
	bne.s	.g
	neg.w	d0
.g	tst.w	d0
	bmi.s	.pass
	move.w	(sp)+,d0
	addq.w	#4,sp					;(doinput_ispc returns from here)
	bset	#0,(MovesFlags).w
	bne.s	.x						;one under way: A does nothing
	jmp	(SetShotMode).l
.x	rts
.pass	move.w	(sp)+,d0
	bset	#3,(sflags5).w
	rts

FakeShotPS							;SetShotMode, in place of 'btst #2,(BA_PS_flags).w': NE for a penalty shot or
									;shootout, EQ otherwise and for a fake, which skips the penalty shot's start (95G)
	btst	#0,(MovesFlags).w
	bne.s	.eq
	btst	#2,(BA_PS_flags).w
	rts
.eq	move	#4,ccr
	rts

FakeShotHit							;SetShotMode, in place of 'move.w #SPAshotf,d1 / bsr.s Findhittype': the fake's
									;forehand swing for a fake; Findhittype's answer (Z) back
	move.w	#SPAshotf,d1
	btst	#0,(MovesFlags).w
	beq.s	.f
	move.w	#SPAfakeshotfM,d1
.f	jmp	(Findhittype).l

FakeShotB							;SetShotMode, in place of 'move.w #SPAshotb,d1 / move.w #$F,(passspeed).w'
	move.w	#SPAshotb,d1
	btst	#0,(MovesFlags).w
	beq.s	.f
	move.w	#SPAfakeshotbM,d1
.f	move.w	#$F,(passspeed).w
	rts

FakeShotEnd							;doshot, in place of 'bclr #4,(gmode2).w' (after its movem.l d0-d7/a0-a3,-(sp)): a fake
									;ends gliding with the puck, no shot (95G: SPAglidewp; the 94 cartridge's glide)
	bclr	#0,(MovesFlags).w
	bne.s	.fake
	bclr	#4,(gmode2).w
	rts
.fake	bclr	#sfssdir,(sflags).w
	move.w	#SPAglide,d1
	jsr	(SetSPA).l
	addq.w	#4,sp					;(this call's return)
	movem.l	(sp)+,d0-d7/a0-a3		;(doshot's) and back to doshot's caller
	rts
