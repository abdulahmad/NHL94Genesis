;	updatereplay (engine/replay94.asm), whole routine. The stock entry jumps here.
;	Same RAM, registers and flags at return as the stock code; only the packing of the 16 objects
;	is faster: each slot's long is built in d1 and stored once, instead of clearing the slot and
;	ORing four pieces into it in memory (about 170 cycles an object instead of 270).
;	Slot long: bits 0-9 x, 10-19 y, 20-27 frame (frame << 4 of the high word), 30-31 the flips.
FastUpdateReplay
	btst	#gmhl,(gmode).w
	bne.w	.x
	btst	#sf2drec,(sflags2).w	;replay record disabled?
	beq.w	.0
	tst.w	(replaydelay).w
	beq.w	.rec
	subq.w	#1,(replaydelay).w
	bpl.w	.0
	clr.w	(replaydelay).w
	bra.w	.rec
.0									;next slot
	addi.l	#replaysize,(recbpr).w
	cmpi.l	#replayend,(recbpr).w
	bne.w	.rec
	bset	#sfwrap,(sflags).w
	move.l	#M68K_RAM,(recbpr).w
.rec								;record into the slot
	movea.l	(recbpr).w,a0
	moveq	#$F,d2					;16 objects
	movea.w	#(SortCords-M68K_RAM),a3
.top								;one object: d1 = the slot's long
	move.w	Ypos(a3),d1
	andi.w	#$3FF,d1
	swap	d1
	clr.w	d1
	lsr.l	#6,d1					;y in bits 10-19
	move.w	(a3),d0
	andi.w	#$3FF,d0
	or.w	d0,d1					;x in bits 0-9
	swap	d1
	move.w	frame(a3),d0
	lsl.w	#4,d0
	or.w	d0,d1
	move.w	attribute(a3),d0
	andi.w	#$1800,d0				;flip bits
	lsl.w	#3,d0
	or.w	d0,d1
	swap	d1
	move.l	d1,(a0)+
	lea	SCstruct(a3),a3
	dbf	d2,.top
	move.w	Ypos-SCstruct(a3),d1	;d1 as the stock loop leaves it (last object): high word y >> 6,
	andi.w	#$3FF,d1				;low word the flip bits << 3
	lsr.w	#6,d1
	swap	d1
	move.w	attribute-SCstruct(a3),d1
	andi.w	#$1800,d1
	asl.w	#3,d1
	moveq	#5,d2					;6 pairs of players (stock code from here on)
	movea.w	#(SortCords-M68K_RAM),a3
.loop
	move.b	rostnum(a3),(a0)+
	move.w	position(a3),d0
	bpl.w	.n0
	moveq	#$F,d0
.n0
	andi.w	#$F,d0
	move.b	d0,(a0)
	adda.w	#SCstruct,a3
	move.b	rostnum(a3),d0
	asl.w	#4,d0
	or.b	d0,(a0)+
	move.b	rostnum(a3),d0
	lsr.b	#4,d0
	move.b	d0,(a0)
	move.w	position(a3),d0
	bpl.w	.n1
	moveq	#$F,d0
.n1
	asl.w	#4,d0
	or.b	d0,(a0)+
	adda.w	#SCstruct,a3
	dbf	d2,.loop
	move.b	(puckz+1).w,(a0)+
	move.b	(SortCords+((puckscnum+1)*SCstruct)+Zpos+1).w,(a0)+
	move.b	(lastsfx+1).w,(a0)+
	bset	#7,(lastsfx+1).w
	move.b	d7,(a0)+
	move.w	(PadControlBits).w,(a0)+
	move.w	(Crowdframe).w,(a0)+
	move.w	(glovecords).w,(a0)+
	move.b	(PBnum).w,(a0)+
	move.w	d0,-(sp)
	move.w	(PadControlBits34).w,d0
	lsr.w	#4,d0
	move.b	d0,(a0)+
	move.w	(sp)+,d0
	move.w	(Hpos).w,(a0)+
	move.w	(Vpos).w,(a0)+
.x
	rts
