;	nose4webovertime (mods/nose4webovertime): overtime 4 on 4 or 3 on 3. Our own code.
;	The mod's values hook these in only with N4W_OT_SKATERS set. A team's skaters in overtime: the fewer, less one for
;	each of its players in the box, never below 3 (the cartridge's floor): a penalty in 3 on 3 sends him off with no
;	power play. A player out of the box comes back on only while his team is under that count.

N4WOtSkaters	equ	0						;N4W_OT_SKATERS: skaters fewer in overtime (1: 4 on 4, 2: 3 on 3)

N4WOtTarget							;d1 = team a2's players on the ice in overtime (goalie too): 6 - N4WOtSkaters - its players
									;in the box (as InProgress_ap counts them), at least 4. Uses d0, d2
	moveq	#6-N4WOtSkaters,d1
	moveq	#(maxros-1)*2,d0
.l	move.w	tmpdst(a2,d0.w),d2
	ble.s	.n						;not in the box
	btst	#14,d2						;coincidental
	bne.s	.n
	btst	#12,d2
	bne.s	.n
	subq.w	#1,d1
.n	subq.w	#2,d0
	bpl.s	.l
	cmpi.w	#4,d1
	bge.s	.x
	moveq	#4,d1
.x	rts

N4WOtStart							;StartPer, overtime: both teams' tmap from N4WOtTarget. Every register kept
	movem.l	d0-d2/a2,-(sp)
	movea.w	#(tmstruct-M68K_RAM),a2
	bsr.s	N4WOtTarget
	move.w	d1,tmap(a2)
	adda.w	#tmsize,a2
	bsr.s	N4WOtTarget
	move.w	d1,tmap(a2)
	movem.l	(sp)+,d0-d2/a2
	rts

N4WOtAp								;InProgress_ap's end: tmap(a2) = d1, in overtime N4WOtTarget's count
	cmpi.w	#3,(gsp).w
	bne.s	.s
	movem.l	d0/d2,-(sp)
	bsr.s	N4WOtTarget
	movem.l	(sp)+,d0/d2
.s	move.w	d1,tmap(a2)
	rts

N4WOtRelease							;releasepl, a2 = the team: tmap + 1 and Z clear; in overtime only while under N4WOtTarget's
									;count, else Z set: he stays off (on the bench). Every register kept
	cmpi.w	#3,(gsp).w
	bne.s	.add
	movem.l	d0-d2,-(sp)
	bsr.s	N4WOtTarget
	cmp.w	tmap(a2),d1
	movem.l	(sp)+,d0-d2				;(the flags kept)
	bgt.s	.add
	cmp.w	d0,d0						;Z set
	rts
.add	addq.w	#1,tmap(a2)				;Z clear
	rts
