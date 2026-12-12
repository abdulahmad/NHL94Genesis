; speed mod: playeracc (engine/logic94.asm), the same result register for register and byte for byte. Hooked
; by speedHooks.js only while playeracc is the stock code. Faster: a muls by d7 = 1 (frames elapsed, nearly
; always 1) is an ext.l; getpde inline; the Temp* values read back from registers; short branches.

FastPlayerAcc						;d2 = direction of acc
	asl.w	#2,d2					;4 bytes per dirtab entry
	lea	(dirtab).l,a0
	move.w	2(a0,d2.w),d1			;Y Inc
	move.w	0(a0,d2.w),d0			;x Inc
	move.w	Wallsin(a3),d2			;don't push into the wall
	beq.s	.nox
	eor.w	d0,d2
	bpl.s	.nox
	clr.w	d0
.nox
	move.w	Wallcos(a3),d2
	beq.s	.noy
	eor.w	d1,d2
	bmi.s	.noy
	clr.w	d1
.noy								;acceleration scaled by weight
	clr.w	d2
	move.b	weight(a3),d2
	lsr.w	#2,d2
	neg.w	d2
	addi.w	#$40,d2
	add.b	legstr(a3),d2
	btst	#1,(sflags8).w
	bne.s	.incagl
	btst	#6,(sflags7).w
	beq.s	.incaglg
.incagl
	addq.b	#2,d2
.incaglg
	tst.w	position(a3)
	bne.s	.noy2
	add.b	legstr(a3),d2			;goalie: double agility
	addi.w	#$10,d2
.noy2
	asr.w	#1,d2
	muls.w	d2,d0
	muls.w	d2,d1
	asr.l	#5,d0
	asr.l	#5,d1
	cmpi.w	#1,d7					;frames elapsed: muls.w by 1 = the low word sign-extended
	bne.s	.d7
	ext.l	d0
	ext.l	d1
	bra.s	.d7d
.d7
	muls.w	d7,d0
	muls.w	d7,d1
.d7d
	tst.w	position(a3)
	bne.s	.noy3
	btst	#pfjoycon,pflags(a3)
	beq.s	.noy3
	move.w	(puckc).w,d2
	cmp.w	SCnum(a3),d2
	bne.s	.noy3
	asr.w	#1,d0					;puck carrier on the joystick: half the acceleration
	asr.w	#1,d1
.noy3
	add.w	Xvel(a3),d0
	add.w	Yvel(a3),d1
	move.w	d0,d2
	move.w	d1,d3
	muls.w	d2,d2
	muls.w	d3,d3
	add.l	d2,d3
	movem.w	d0-d1,-(sp)
	movea.w	#(tmstruct-M68K_RAM),a2	;getpde, inline: d0 = energy, d1 = pnum*2, a2 = team struct
	btst	#pfteam,pflags(a3)
	beq.s	.tm
	adda.w	#tmsize,a2
.tm
	move.b	pnum(a3),d1
	ext.w	d1
	add.w	d1,d1
	move.w	tmpde(a2,d1.w),d0
	btst	#4,(sflags7).w
	beq.s	.noy4
	move.w	#$1000,d0
.noy4
	clr.w	d2
	move.b	legspd(a3),d2
	btst	#1,(sflags8).w
	bne.s	.incspd
	btst	#6,(sflags7).w
	beq.s	.noy5
.incspd
	addq.b	#2,d2
	cmp.b	#$1E,d2
	ble.s	.noy5
	move.b	#$1E,d2
.noy5
	move.w	d2,(TempRawSpd).w
	move.w	d2,d1					;d1 = raw speed (TempRawSpd)
	lsr.w	#1,d2
	mulu.w	d0,d2
	asl.l	#4,d2
	swap	d2
	asl.w	#2,d2
	andi.w	#$3F,d2
	lea	(MaxSpeed).l,a2
	move.w	d2,(TempEnergySpd).w
	move.w	d2,d0					;d0 = TempEnergySpd
	move.l	0(a2,d2.w),d2
	move.l	d2,(TempMaxSpd).w
	cmpi.w	#$3C,d0
	bge.s	.fgtinj
	btst	#0,d1
	beq.s	.fgtinj
	move.l	d2,d1					;d1 = TempMaxSpd
	move.l	4(a2,d0.w),d2			;the next step: halve the difference
	sub.l	d1,d2
	asr.l	#1,d2
	add.l	d1,d2
.fgtinj
	btst	#pf2inj,pflags2(a3)
	beq.s	.puckc
	lsr.l	#3,d2
.puckc
	tst.w	position(a3)
	bne.s	.noy6
	move.w	(puckc).w,d0
	cmp.w	SCnum(a3),d0
	bne.s	.noy6
	asr.l	#1,d2
.noy6
	movem.w	(sp)+,d0-d1
	cmp.l	d2,d3
	bhi.s	.sube
	move.w	d0,Xvel(a3)
	move.w	d1,Yvel(a3)
.sube								;energy drain
	tst.w	(OptLine).w
	bne.s	.rts
	move.w	(HVcount).l,d0
	andi.w	#$7F,d0
	bne.s	.rts
	jsr	(getpde).l
	subi.w	#$21,d0
	cmp.w	#$C00,d0
	bge.s	.end
	jmp	(setpde).l
.end
	move.b	endurance(a3),d2
	ext.w	d2
	lsr.w	#1,d2
	add.w	d2,d0
	jsr	(setpde).l
	btst	#0,endurance(a3)
	beq.s	.rts
	btst	#0,(Vcount+1).w
	beq.s	.rts
	addq.w	#1,d0
	jmp	(setpde).l
.rts
	rts
