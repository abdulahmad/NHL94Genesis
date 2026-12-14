;	soundtest mod: a sound test ROM. Begin goes to SoundTest after the boot screen (bootinfo) and never on to the game:
;	it plays songs $30-$7A one after another through the game's own song call and sound driver (with every sound mod
;	of the build, e.g. organ), shows the song's number, name and time, and takes the pad: Left/Right the song before or
;	after, Up/Down 10 back or on, A the song again from the start, B stop, Start auto next on or off, C the organ
;	(the in-game organ tunes $30-$77 as the cartridge plays them, as the organ mod's first echo fit, Organ v1, or as
;	the organ mod now, Organ v2: stsongs94.asm) and the song again. With auto next on, a song that has ended goes on to
;	the next 1.5 seconds later. The screen is bootinfo's (BiSetup, its 8x8 font at tiles $420-$47E and its 4 colour
;	lines). No RAM of its own: the loop keeps its state in registers.

StFirst		equ	$30					;the first song (the in-game organ tunes $30-$77, then $78-$7A)
StLast		equ	$7A
StGap		equ	90					;frames of quiet before auto next goes on
StCart		equ	0					;the organ (d6 bits 8-15): the cartridge's tunes and patch,
StV1		equ	1					;the organ mod's first echo fit on the Hammond patch,
StV2		equ	2					;the organ mod now (v2) on the Hammond patch
StWhite		equ	$0400				;8x8 font tiles ($400 + ASCII) on colour line 0
StGreen		equ	$2400
StYellow	equ	$4400
StRed		equ	$6400

SoundTest							;Begin (after BootInfo): never returns
	move	#$2700,sr
	jsr	(BiSetup).l				;blank 40-column screen, fonts, palette (screen black: faded in below)
	jsr	(printsmallz).l
	String	CC_SetMapAndPosition,0,1,3,1,'NHL 94 SOUND TEST'
	lea	StHelp(pc),a1				;the help rows
	moveq	#19,d2
.help	tst.b	(a1)
	beq.s	.hx
	movea.l	a1,a0
	moveq	#3,d1
	move.w	#StWhite,d3
	moveq	#36,d4
	bsr.w	StPut
.hn	tst.b	(a1)+
	bne.s	.hn
	addq.w	#1,d2
	bra.s	.help
.hx	moveq	#StFirst,d5				;d5 = the song
	move.w	#StV2<<8|1,d6			;d6 bit 0 = auto next, bit 1 = stopped, bits 8-15 = the organ (StCart/StV1/StV2)
	bsr.w	StPlay					;d7 = frames since it started, d4 = quiet frames after it ended
	move.w	#$18,(palcount).w		;fade in
.lp	bsr.w	StShow
	move	#$2500,sr
	moveq	#0,d0
	jsr	(waitx).l				;one frame (the vblank plays the music) or a new press: d1 (waitx 0 = one frame)
	move	#$2700,sr
	tst.w	d1
	bne.s	.key
	addq.w	#1,d7
	btst	#1,d6
	bne.s	.lp						;stopped
	bsr.w	StBusy
	bne.s	.busy
	btst	#0,d6
	beq.s	.lp
	addq.w	#1,d4
	cmpi.w	#StGap,d4
	blo.s	.lp
	moveq	#1,d0					;auto next
	bra.s	.go
.busy	moveq	#0,d4
	bra.s	.lp
.key	moveq	#1,d0
	btst	#3,d1					;Right
	bne.s	.go
	moveq	#-1,d0
	btst	#2,d1					;Left
	bne.s	.go
	moveq	#10,d0
	btst	#1,d1					;Down
	bne.s	.go
	moveq	#-10,d0
	btst	#0,d1					;Up
	bne.s	.go
	btst	#6,d1					;A: again
	bne.s	.again
	btst	#5,d1					;C: the next organ, and the song again
	beq.s	.nc
	addi.w	#1<<8,d6
	cmpi.w	#(StV2+1)<<8,d6			;(the high byte only: the low byte holds the flags)
	blo.s	.again
	andi.w	#$FF,d6					;(back to the cartridge)
	bra.s	.again
.nc
	btst	#4,d1					;B: stop
	beq.s	.nb
	movem.l	d4-d7,-(sp)
	jsr	(p_turnoff).l
	movem.l	(sp)+,d4-d7
	bset	#1,d6
	bra.w	.lp
.nb	btst	#7,d1					;Start: auto next on / off
	beq.w	.lp
	bchg	#0,d6
	bra.w	.lp
.go	add.w	d0,d5					;the next song, round from the last to the first and back
.lo	cmpi.w	#StFirst,d5
	bge.s	.hi
	addi.w	#StLast-StFirst+1,d5
	bra.s	.lo
.hi	cmpi.w	#StLast,d5
	ble.s	.again
	subi.w	#StLast-StFirst+1,d5
	bra.s	.hi
.again	bsr.w	StPlay
	bra.w	.lp

StPlay								;song d5 from the start: all sound off, the organ's patch table, the game's song call
	movem.l	d5-d6,-(sp)				;with the organ's stream put in its slot, the name rows
	jsr	(p_turnoff).l
	movem.l	(sp),d5-d6
	bsr.w	StPatches
	move.w	d5,-(sp)
	jsr	(song).l				;(takes the word off the stack)
	movem.l	(sp)+,d5-d6
	bsr.w	StStream
	bclr	#1,d6
	movem.l	d0-d3/a0-a1,-(sp)
	lea	(BiBuf+2).w,a0			;row 6: SONG $XX   N OF 75
	move.l	#'SONG',(a0)+
	move.w	#' $',(a0)+
	move.w	d5,d0
	bsr.w	StHex2
	lea	StSp4(pc),a1
	bsr.w	StCat
	move.w	d5,d0
	subi.w	#StFirst-1,d0
	jsr	(BiNum).l
	lea	StOf(pc),a1
	bsr.w	StCat
	move.w	#StLast-StFirst+1,d0
	jsr	(BiNum).l
	clr.b	(a0)
	lea	(BiBuf+2).w,a0
	moveq	#3,d1
	moveq	#6,d2
	move.w	#StYellow,d3
	moveq	#36,d4
	bsr.w	StPut
	lea	StBlank(pc),a0			;rows 8-9 blank, then its name, cut at a space after 36 characters
	moveq	#3,d1
	moveq	#8,d2
	moveq	#36,d4
	bsr.w	StPut
	moveq	#9,d2
	bsr.w	StPut
	lea	StNames,a0
	move.w	d5,d0
	subi.w	#StFirst,d0
	bra.s	.sk1
.sk	tst.b	(a0)+
	bne.s	.sk
.sk1	dbf	d0,.sk
	movea.l	a0,a1					;where row 8 ends: the last space within 36, or 36
	moveq	#0,d0
	moveq	#36,d1
.ln	tst.b	(a1)
	beq.s	.all
	cmpi.b	#' ',(a1)
	bne.s	.ns
	move.w	d0,d1
.ns	addq.w	#1,a1
	addq.w	#1,d0
	cmpi.w	#36,d0
	blo.s	.ln
	bra.s	.cut
.all	move.w	d0,d1					;it all fits on row 8
.cut	move.w	d1,d4					;d4 = row 8's characters
	moveq	#3,d1
	moveq	#8,d2
	move.w	#StWhite,d3
	move.w	d4,-(sp)
	bsr.w	StPutN
	move.w	(sp)+,d0
	adda.w	d0,a0
	cmpi.b	#' ',(a0)
	bne.s	.r9
	addq.w	#1,a0
.r9	moveq	#9,d2
	moveq	#36,d4
	bsr.w	StPut
	bsr.w	StOrgRow
	movem.l	(sp)+,d0-d3/a0-a1
	moveq	#0,d7
	moveq	#0,d4
	rts

StOrgRow							;row 3: the organ d6 plays (bits 8-15), its colour
	moveq	#0,d0
	move.w	d6,d0
	lsr.w	#8,d0
	add.w	d0,d0
	lea	StOrgTxt(pc),a0
	adda.w	0(a0,d0.w),a0
	move.w	StOrgCol(pc,d0.w),d3
	moveq	#3,d1
	moveq	#3,d2
	moveq	#36,d4
	bra.w	StPut
StOrgCol	dc.w	StWhite,StYellow,StGreen
StOrgTxt	dc.w	StOrgCart-StOrgTxt,StOrgV1-StOrgTxt,StOrgV2-StOrgTxt

StPatches							;the FM patch table of the organ d6 plays (bits 8-15): the cartridge's or the
	movem.l	d0-d1/a0,-(sp)			;Hammond's, at the Z80 driver's bank window operands (Z80 $0278-$0279 the window
	lea	StPatCart,a0				;address, $027C the 32 KB bank; sound94.asm writes them from fm_instrument_patches),
	cmpi.w	#StV1<<8,d6				;and every FM channel's patch forgotten so the next note loads it again
	blo.s	.c
	lea	StPatHam,a0
.c	move.l	a0,d0
	move.w	#$100,(IO_Z80BUS).l		;request the Z80 bus
.w	btst	#0,(IO_Z80BUS).l		;granted?
	bne.s	.w
	move.b	d0,(Z80_RAM+$278).l		;window address, low
	move.w	d0,d1
	lsr.w	#8,d1
	ori.b	#$80,d1
	move.b	d1,(Z80_RAM+$279).l		;window address, high ($8000 up)
	lsr.l	#8,d0
	lsr.l	#7,d0
	move.b	d0,(Z80_RAM+$27C).l		;bank: address >> 15
	clr.w	(IO_Z80BUS).l			;release the Z80 bus
	lea	(fm_channel_structs).w,a0
	moveq	#5-1,d0					;the 5 FM channels (the 6th is the PCM's)
.ch	clr.b	ch_patch(a0)			;(patch 0 is the same in both tables)
	addq.w	#ChanSize,a0
	dbf	d0,.ch
	movem.l	(sp)+,d0-d1/a0
	rts

StStream							;songs $30-$77: the slot the song call gave song d5 plays the organ d6's stream
	cmpi.w	#$77,d5					;(bits 8-15) instead: its pointer and first delay. $78-$7A play as the game has them
	bhi.s	.x
	movem.l	d0-d1/a0-a2,-(sp)
	move.w	d5,d0
	add.w	d0,d0
	add.w	d0,d0
	lea	(SoundStreamTable).l,a1
	movea.l	0(a1,d0.w),a1			;the game's stream of song d5
	move.w	d5,d0
	subi.w	#StFirst,d0
	move.w	d6,d1
	lsr.w	#8,d1
	mulu.w	#72*4,d1				;72 longs a table
	add.w	d0,d0
	add.w	d0,d0
	add.w	d1,d0
	lea	StSongTabs,a0
	movea.l	0(a0,d0.w),a0			;the organ's stream
	lea	(fm_track_slots).w,a2
	moveq	#NumSlots-1,d1
.f	cmpa.l	(a2),a1
	beq.s	.put
	addq.w	#SlotSize,a2
	dbf	d1,.f
	bra.s	.r						;(not found: no free slot, the song call did nothing)
.put	move.l	a0,(a2)
	move.b	(a0),sl_delaybyte(a2)
.r	movem.l	(sp)+,d0-d1/a0-a2
.x	rts

StShow								;row 12: PLAYING / ENDED / STOPPED and the time m:ss.t; row 14: auto next
	movem.l	d0-d4/a0,-(sp)
	lea	StStop(pc),a0
	move.w	#StRed,d3
	btst	#1,d6
	bne.s	.st
	lea	StPlaying(pc),a0
	move.w	#StGreen,d3
	bsr.w	StBusy
	bne.s	.st
	lea	StEnded(pc),a0
	move.w	#StYellow,d3
.st	moveq	#3,d1
	moveq	#12,d2
	moveq	#9,d4
	bsr.w	StPut
	lea	(BiBuf+2).w,a0			;the time since the song started (60 frames a second; 50 on PAL)
	moveq	#60,d1
	btst	#0,(PALflag).w
	beq.s	.nt
	moveq	#50,d1
.nt	moveq	#0,d0
	move.w	d7,d0
	divu.w	d1,d0					;seconds, frames left
	move.l	d0,d2
	swap	d2
	mulu.w	#10,d2
	divu.w	d1,d2					;tenths
	ext.l	d0
	divu.w	#60,d0					;minutes, seconds
	addi.b	#'0',d0
	move.b	d0,(a0)+
	move.b	#':',(a0)+
	swap	d0
	ext.l	d0
	divu.w	#10,d0
	addi.b	#'0',d0
	move.b	d0,(a0)+
	swap	d0
	addi.b	#'0',d0
	move.b	d0,(a0)+
	move.b	#'.',(a0)+
	addi.b	#'0',d2
	move.b	d2,(a0)+
	clr.b	(a0)
	lea	(BiBuf+2).w,a0
	moveq	#13,d1
	moveq	#12,d2
	move.w	#StWhite,d3
	moveq	#8,d4
	bsr.w	StPut
	lea	StAutoOff(pc),a0
	btst	#0,d6
	beq.s	.ao
	lea	StAutoOn(pc),a0
.ao	moveq	#3,d1
	moveq	#14,d2
	move.w	#StWhite,d3
	moveq	#20,d4
	bsr.w	StPut
	movem.l	(sp)+,d0-d4/a0
	rts

StBusy								;d0 = 1 (Z clear) when a track slot still plays (a free slot's first word is
	move.l	a0,-(sp)				;negative), 0 (Z set) when all are quiet
	lea	(fm_track_slots).w,a0
	moveq	#NumSlots-1,d0
.l	tst.w	(a0)
	bpl.s	.yes
	addq.w	#SlotSize,a0
	dbf	d0,.l
	movea.l	(sp)+,a0
	moveq	#0,d0
	rts
.yes	movea.l	(sp)+,a0
	moveq	#1,d0
	rts

StCat								;the text at a1 (0 ends it) at (a0)+
.c	move.b	(a1)+,(a0)+
	bne.s	.c
	subq.w	#1,a0
	rts

StPut								;a0 = text (0 ends it) at x = d1, y = d2 on map 1, attribute d3 (8x8 font tile base and
	movem.l	d0-d4/a0,-(sp)			;colour line), padded with spaces to d4 characters
	jsr	(BiAt).l
	bra.s	StCh
StPutN								;the same, but d4 characters of the text exactly (no padding past a 0)
	movem.l	d0-d4/a0,-(sp)
	jsr	(BiAt).l
	subq.w	#1,d4
	bmi.s	StOut
.c	moveq	#0,d0
	move.b	(a0)+,d0
	or.w	d3,d0
	move.w	d0,(Vdata).l
	dbf	d4,.c
	bra.s	StOut
StCh	subq.w	#1,d4
	bmi.s	StOut
.c	moveq	#0,d0
	move.b	(a0),d0
	beq.s	.sp
	addq.w	#1,a0
	bra.s	.put
.sp	moveq	#' ',d0
.put	or.w	d3,d0
	move.w	d0,(Vdata).l
	dbf	d4,.c
StOut	movem.l	(sp)+,d0-d4/a0
	rts

StHex2								;d0 = $00-$FF as 2 hex digits at (a0)+
	move.w	d0,-(sp)
	lsr.b	#4,d0
	bsr.s	.d
	move.w	(sp)+,d0
.d	andi.w	#$F,d0
	addi.b	#'0',d0
	cmpi.b	#'9',d0
	bls.s	.o
	addq.b	#'A'-'9'-1,d0
.o	move.b	d0,(a0)+
	rts

StBlank	dc.b	0
StSp4	dc.b	'    ',0
StOf	dc.b	' OF ',0
StOrgCart	dc.b	'ORGAN: CARTRIDGE',0
StOrgV1	dc.b	'ORGAN: REALISTIC MOD V1 (OLD)',0
StOrgV2	dc.b	'ORGAN: REALISTIC MOD V2 (NEW)',0
StPlaying	dc.b	'PLAYING',0
StEnded	dc.b	'ENDED',0
StStop	dc.b	'STOPPED',0
StAutoOn	dc.b	'AUTO NEXT: ON',0
StAutoOff	dc.b	'AUTO NEXT: OFF',0
StHelp	dc.b	'LEFT / RIGHT   SONG BEFORE / AFTER',0
	dc.b	'UP / DOWN      10 SONGS BACK / ON',0
	dc.b	'A              PLAY IT AGAIN',0
	dc.b	'C              ORGAN: CART / V1 / V2',0
	dc.b	'B              STOP',0
	dc.b	'START          AUTO NEXT ON / OFF',0
	dc.b	0
	even

	include	soundtest\stnames94.asm

