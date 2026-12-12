;	benchstaff mod: a coach behind each bench. The rink-art mod's benchstaff step (rinkArt.js) makes both benches one tile
;	deeper and gives each bench's coach five tiles of his own in the rink set (BenchStaff.asm: their numbers, the coach's
;	picture as roles, the looks). At the start of each game each team's coach gets a look (suit, tie, hair) at random,
;	and whenever the rink's tiles are loaded (setupice, ClrHor, the stats screens' return) his five tiles are written in
;	that look: each role nibble through the look's table to a slot of the crowd's palette line (line 1, the same in every
;	arena). Nothing per frame.

BnStfLook	equ	PALflag+$D40			;2 bytes: the home coach's look, the visitors'

BnStfNewGame						;StartGame's InitScores: a new game, so a new look for each coach. The game's own
	jsr	(InitScores).l				;random numbers are only read (seed), never moved on, so play is the same
	movem.l	d0-d1,-(sp)
	move.l	(seed).w,d0
	move.w	(Vcount).w,d1			;(and the frame count and where the beam is: the seed alone repeats from
	eor.w	d1,d0					;power-on)
	move.w	(HVcount).l,d1
	eor.w	d1,d0
	swap	d1
	move.w	d0,d1
	swap	d0
	eor.w	d1,d0					;d0.w: 16 bits
	andi.l	#$FFFF,d0
	divu.w	#BnStfLooksN,d0
	swap	d0
	move.b	d0,(BnStfLook).w		;home: remainder
	swap	d0
	andi.l	#$FFFF,d0
	divu.w	#BnStfLooksN,d0
	swap	d0
	move.b	d0,(BnStfLook+1).w		;visitors: the next digit
	movem.l	(sp)+,d0-d1
	rts

BnStfHook							;LoadHomeTeamGfx's first instruction: run the rest of it, then paint the coaches
	pea	BnStfAfter(pc)
	move.l	4(sp),-(sp)				;(sp) = the rest of LoadHomeTeamGfx, which returns to BnStfAfter
	rts
BnStfAfter
	addq.l	#4,sp					;(its address) -> back to LoadHomeTeamGfx's caller after the paint
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	(disflags).w,-(sp)
	bset	#dfng,(disflags).w
	lea	BnStfH(pc),a3				;home then visitors
	btst	#4,(sflags4).w			;reverse angle replay: the reverse rink's
	beq.s	.f
	lea	BnStfHR(pc),a3
.f	moveq	#0,d0
	move.b	(BnStfLook).w,d0
	bsr.s	BnStfList
	moveq	#0,d0
	move.b	(BnStfLook+1).w,d0
	bsr.s	BnStfList
	move.w	(sp)+,(disflags).w
	movem.l	(sp)+,d0-d7/a0-a6
	rts

BnStfList							;a3 = list (tile, cell; -1 ends; a3 left after it), d0 = look
	cmpi.w	#BnStfLooksN,d0
	bcs.s	.l
	moveq	#0,d0					;(before the first game: the first look)
.l	lsl.w	#4,d0
	lea	BnStfLooks(pc),a4
	adda.w	d0,a4					;a4 = the look: a slot for each role
.e	move.w	(a3)+,d2
	bmi.s	.x
	move.w	(a3)+,d3				;the coach's cell 0-4
	add.w	(rinkvrcset).w,d2
	if	EXPANSION
	bsr.w	BnStfHold
	endif
	moveq	#0,d0
	move.w	d2,d0
	lsl.l	#5,d0
	jsr	(Vmaddr).l				;a0 = Vdata
	lea	BnStfRoles(pc),a1
	lsl.w	#5,d3
	adda.w	d3,a1
	moveq	#7,d4					;8 rows
.r	moveq	#3,d5					;4 bytes
.b	move.b	(a1)+,d1
	moveq	#0,d6
	move.b	d1,d6
	lsr.b	#4,d6
	move.b	0(a4,d6.w),d6			;left pixel's slot
	lsl.b	#4,d6
	andi.w	#15,d1
	or.b	0(a4,d1.w),d6			;right pixel's
	lsl.l	#8,d7
	move.b	d6,d7
	dbf	d5,.b
	move.l	d7,(a0)
	dbf	d4,.r
	bra.s	.e
.x	rts

	if	EXPANSION
BnStfHold							;d2 = char: a full-circle crest overwrote it? Then its copy at XIceHold (as XIceIcon)
	movem.l	d0/a2,-(sp)
	tst.w	(XIceExtra).w
	beq.s	.x
	movea.l	#TeamGfxList,a2
	move.w	(HomeTeam).w,d0
	asl.w	#2,d0
	movea.l	0(a2,d0.w),a2
	cmpi.b	#2,(a2)					;XIceExtra is only this game's when the home crest is a full circle
	bne.s	.x
	move.w	d2,d0
	sub.w	(XIceFirst).w,d0
	bcs.s	.x
	cmp.w	(XIceExtra).w,d0
	bcc.s	.x
	addi.w	#XIceHold,d0
	move.w	d0,d2
.x	movem.l	(sp)+,d0/a2
	rts
	endif

	include	..\Extracted\NHL94\Graphics\BenchStaff.asm
	even
