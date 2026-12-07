;	mods/droppass: NHL 95 Genesis's drop pass (input95.asm doinput, dopass, passtoa0; GameFlags bit 1 = MovesFlags).
;	Every hook takes the place of stock instructions of the same size.

DropPassA							;doinput_ispc, in place of 'btst #6,d1' (then beq.s .ahold): A pressed with the pad
									;pulled back (d3 bit 1 down when he attacks the top goal, bit 0 up for the bottom
									;one) starts a drop pass and doinput_ispc returns. Else Z = A not pressed
	btst	#6,d1
	beq.s	.x
	btst	#pfgoal,pflags(a3)
	bne.s	.top
	btst	#0,d3
	bra.s	.t
.top	btst	#1,d3
.t	beq.s	.a
	bset	#1,(MovesFlags).w
	addq.w	#4,sp					;(doinput_ispc returns from here)
	jmp	(setpassmode).l
.a	move	#0,ccr					;NE: A pressed, the cartridge's A
.x	rts

DropPassNopuck						;dopass, in place of 'move.b #$10,nopuck(a3)': a drop pass $18
	move.b	#$10,nopuck(a3)
	btst	#1,(MovesFlags).w
	beq.s	.x
	move.b	#$18,nopuck(a3)
.x	rts

DropPassLoose						;dopass with no receiver, in place of 'bsr.w randomd0 / move.w d0,(puckvz).w': a drop
									;pass along the ice, a quarter of the speed
	jsr	(randomd0).l
	move.w	d0,(puckvz).w
	btst	#1,(MovesFlags).w
	beq.s	.x
	clr.w	(puckvz).w
	move.w	(puckvx).w,d0
	asr.w	#2,d0
	move.w	d0,(puckvx).w
	move.w	(puckvy).w,d0
	asr.w	#2,d0
	move.w	d0,(puckvy).w
.x	rts

DropPassSPA							;dopass, in place of 'bsr.w SetSPA / bset #pfalock,pflags(a3)': the drop pass's swing
	btst	#1,(MovesFlags).w
	beq.s	.s
	cmpi.w	#SPApassf,d1
	bne.s	.b
	move.w	#SPAdroppassM,d1
	bra.s	.s
.b	cmpi.w	#SPApassb,d1
	bne.s	.s
	move.w	#SPAdroppassbM,d1
.s	jsr	(SetSPA).l
	bset	#pfalock,pflags(a3)
	rts

DropPassSfx							;dopass, in place of 'move.w d0,-(sp) / bsr.w sfx': no pass sound for a drop pass
	btst	#1,(MovesFlags).w
	bne.s	.x
	move.w	d0,-(sp)
	jsr	(sfx).l					;(sfx pops its own word)
.x	rts

DropPassTime						;passtoa0, in place of 'move.b d2,(puckvz).w / cmp.w #$C,d2': 4 times as long
	btst	#1,(MovesFlags).w
	beq.s	.c
	asl.w	#2,d2
.c	move.b	d2,(puckvz).w
	cmp.w	#$C,d2
	rts

DropPassFlat						;passtoa0, in place of 'move.b #$C,(puckvz).w': a drop pass stays on the ice
	move.b	#$C,(puckvz).w
	btst	#1,(MovesFlags).w
	beq.s	.x
	clr.w	(puckvz).w
.x	rts
