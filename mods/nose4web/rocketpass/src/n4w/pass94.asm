;	nose4webrocketpass: the pass time in 1/64 s (mods/nose4web/rocketpass). Our own code.
;	passtoa0 works out when the puck meets the receiver in whole 1/8 s and then sends the puck at the speed that
;	covers the distance in that time; cutting a time of 1.9 eighths down to 1 sends the puck at nearly twice its speed.
;	This works the time out in 1/64 s, the same way, and passtoa0 uses it in 1/64 s.
;	In: d0 = square root of the discriminant, d4 = j, d5 = k. Out: d2 = time in 1/64 s (8 to 192: 1/8 s to 3 s,
;	the cartridge's limits), puckvz set from it as before. d1, d3, d5 changed.
;	With droppass (DROPPASS), a drop pass's time is 4 times as long and its puckvz as droppass sets it: that mod's
;	passtoa0 hooks sit in the lines this replaces, so with both the build uses src.droppass.patch (mod.json
;	"patchWith") and this does their work.

N4WPassTime
	asr.w	#2,d5					;k / 4, as the cartridge
	bne.s	.k
	moveq	#1,d5					;no divide by zero
.k
	moveq	#1,d3					;the two roots: + then - the square root
.try
	move.w	d0,d2
	sub.w	d4,d2					;root - j
	beq.s	.min					;no time: the shortest
	move.w	d2,d1
	eor.w	d5,d1
	bmi.s	.next					;signs differ: this root's time is negative
	ext.l	d2
	asl.l	#3,d2					;x 8: the time in 1/64 s, not 1/8
	divs.w	d5,d2
	bvs.s	.max
	cmpi.w	#8,d2
	blt.s	.min
	cmpi.w	#192,d2
	bgt.s	.max
	bra.s	.set
.next
	neg.w	d0						;the other root
	dbf	d3,.try
.max								;no positive time (as the cartridge, which falls to its 3 s limit) or past 3 s
	move.w	#192,d2
	bra.s	.set
.min
	moveq	#8,d2					;at least 1/8 s, as the cartridge
.set
	move.w	d2,d1
	lsr.w	#3,d1					;puckvz in 1/8 s as before, at most $C
	cmpi.w	#$C,d1
	bls.s	.vz
	moveq	#$C,d1
.vz
	IF DROPPASS
	btst	#1,(MovesFlags).w		;a drop pass (droppass mod, its DropPassTime + DropPassFlat in 1/64 s):
	beq.s	.nodrop
	asl.w	#2,d2					;4 times as long
	move.w	d2,d1
	lsr.w	#3,d1					;in 1/8 s
	cmpi.w	#$C,d1
	blt.s	.setvz					;short: puckvz from it, as DropPassTime
	clr.w	(puckvz).w				;else on the ice, as DropPassFlat
	rts
.nodrop
	ENDIF
.setvz
	move.b	d1,(puckvz).w
	rts
