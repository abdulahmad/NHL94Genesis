;	mods/scorebox92colours: the NHL 92 score box logos in their own colours (Abdul 2026-12-14, "swap 7"). Each logo's 8 x 8
;	tile picks one palette line (scorebox92), and no line has Florida's navy and tan. On the rows of the score box
;	nothing uses the crowd line's slots 5, 6, 8, 10, 11, 14 and 15 but the crowd (the boxes and the EA logo take 1-4, 7,
;	12 and 13, the star marker 9), so a line interrupt puts the logos' own colours there (scoreBox92.js ownColours: the
;	home logo's in 5, 6, 8, 10, the visitors' in 11, 14, 15, picked at build) and puts the crowd's back after the logos.
;
;	The line interrupt (vector $70, this mod's src.patch) runs 3 times a frame on the rink (VBint = VBlank):
;	  line 90   counter to 25 (from the next count: line 181), reads the 7 crowd colours and the crowd's slot 2 from
;	            CRAM, and makes the 7 colours to show (faded as the crowd's slot 2 is while a fade runs)
;	  line 181  counter back to 90 (from the next count: line 207, then none this frame); the 7 colours into CRAM
;	  line 207  the crowd's 7 colours back into CRAM
;	Each colour has its own CRAM address (the auto increment may be anything the main code left). The main code writes
;	the VDP in play too (the clock, the scores): an interrupt between its address and its data would send its next
;	words to CRAM, so every pass that touched the control port leaves it pointed at VSRAM $50 (past the 40 scroll words
;	the VDP has: what the main code writes there is lost, not drawn in the wrong place).
;	Sb92ColOn (from Sb92Load, when the score box is drawn) takes the two teams' colours and turns the interrupt on.

Sb92CMagic	equ	PALflag+$9D0			;word: Sb92KeyVal once Sb92ColOn ran (RAM is not cleared at power-on)
Sb92Swap	equ	PALflag+$9D2			;7 words: the logos' colours for slots 5, 6, 8, 10 (home), 11, 14, 15 (visitors)
Sb92Orig	equ	PALflag+$9E0			;7 words: the crowd's colours in those slots, read at line 90
Sb92Out		equ	PALflag+$9EE			;7 words: the colours put in at line 181
Sb92Done	equ	PALflag+$9FC			;byte: nonzero from line 181 until the crowd's colours are back
Sb92Armed	equ	PALflag+$9FD			;byte: nonzero from a finished line 90 pass until line 181 (line 181 puts the
									;logos' colours in only after this frame's line 90 read the crowd's)
Sb92Ref		equ	PALflag+$9FE			;word: the crowd's slot 2 when no fade runs (the fade's reference)
Sb92KeyVal	equ	$5342
Sb92Line1	equ	90						;the first line interrupt (counter value)
Sb92Line2	equ	25						;lines from the second (181) to the third (207), less one
Sb92Vsram	equ	$40500010				;control word: VSRAM write at $50 (past the VDP's 40 scroll words)

Sb92ColOn							;from Sb92Load: the home team's and the visitors' colours, the line interrupt on
	movem.l	d0/a0-a1,-(sp)
	lea	(Sb92Swap).w,a1
	move.w	(HomeTeam).w,d0
	jsr	(Sb92Team).l
	move.l	Sb92Size-16(a0),(a1)+	;home: slots 5, 6
	move.l	Sb92Size-12(a0),(a1)+	;8, 10
	move.w	(VisTeam).w,d0
	jsr	(Sb92Team).l
	move.l	Sb92Size-8(a0),(a1)+	;visitors: 11, 14
	move.w	Sb92Size-4(a0),(a1)+	;15
	cmpi.w	#Sb92KeyVal,(Sb92CMagic).w
	beq.s	.on
	move.w	(palfadenew+$24).w,(Sb92Ref).w	;(the crowd's slot 2 as the rink fades to it; line 90 keeps it once no fade runs)
	clr.w	(Sb92Done).w
	move.w	#Sb92KeyVal,(Sb92CMagic).w
.on	move.w	#VDPR_HINT+Sb92Line1,(Vctrl).l
	move.w	#VDPR_MODE1+$14,(Vctrl).l	;the line interrupt on (mode 1 as the cartridge sets it, + $10)
	movem.l	(sp)+,d0/a0-a1
	rts

Sb92Slot	macro						;\1 = slot of palette line 1 -> its CRAM byte address in the high word of a control long
	dc.w	(16+\1)*2
	endm
Sb92Slots
	Sb92Slot	5
	Sb92Slot	6
	Sb92Slot	8
	Sb92Slot	10
	Sb92Slot	11
	Sb92Slot	14
	Sb92Slot	15

Sb92HInt							;the line interrupt (vector $70)
	cmpi.w	#Sb92KeyVal,(Sb92CMagic).w
	bne.w	.other
	movem.l	d0-d4/a0-a3,-(sp)
	btst	#dfng,(disflags).w		;the main code is using the VDP (DoDMApro, a screen or the centre ice loading):
	bne.w	.out					;leave it alone, as VBlank does (a DMA's command cut in two loses the DMA)
	lea	(Vdata).l,a0
	lea	(Sb92Slots).l,a2
	moveq	#6,d1
	move.b	(HVcount).l,d0			;the line now (V counter)
	cmpi.b	#150,d0
	bhs.w	.late
;	line 90: the crowd's colours, and the 7 to show
	cmpi.l	#VBlank,(VBint).w		;on the rink only
	bne.w	.out
	move.w	#VDPR_HINT+Sb92Line2,Vctrl-Vdata(a0)
	tst.b	(Sb92Done).w			;last frame's line 207 did not come (Sb92ColOn set the counter between 90 and 181,
	beq.s	.rd0					;or the VDP was busy): the crowd's colours back first, so they are what is read
	clr.b	(Sb92Done).w
	lea	(Sb92Orig).w,a1
	bsr.w	Sb92Put
	moveq	#6,d1
.rd0
	move.l	#$00240020,Vctrl-Vdata(a0)	;CRAM read: the crowd's slot 2 (line 1, byte $24)
	move.w	(a0),d2
	andi.w	#$EEE,d2
	tst.w	(palcount).w			;no fade: it is the reference
	bpl.s	.fade
	move.w	d2,(Sb92Ref).w
.fade
	lea	(Sb92Orig).w,a1
	lea	(Sb92Swap).w,a3
.rd	moveq	#0,d0
	move.w	(a2)+,d0
	swap	d0
	move.w	#$20,d0					;CRAM read
	move.l	d0,Vctrl-Vdata(a0)
	move.w	(a0),d0
	andi.w	#$EEE,d0
	move.w	d0,(a1)+				;(Sb92Orig)
	move.w	(a3)+,d0				;the logo's colour
	cmp.w	(Sb92Ref).w,d2
	beq.s	.as
	bsr.w	Sb92Fade
.as	move.w	d0,Sb92Out-Sb92Orig-2(a1)
	dbf	d1,.rd
	st	(Sb92Armed).w
	bra.s	.park
.late
	cmpi.b	#200,d0
	bhs.s	.back
;	line 181: the logos' colours in
	tst.b	(Sb92Armed).w			;line 90 skipped this frame (the VDP was busy): nothing (the counter stays 90)
	beq.s	.out
	clr.b	(Sb92Armed).w
	move.w	#VDPR_HINT+Sb92Line1,Vctrl-Vdata(a0)
	cmpi.l	#VBlank,(VBint).w
	bne.s	.park
	lea	(Sb92Out).w,a1
	st	(Sb92Done).w
	bsr.w	Sb92Put
	bra.s	.park
;	line 207: the crowd's back
.back
	tst.b	(Sb92Done).w
	beq.s	.out
	clr.b	(Sb92Done).w
	lea	(Sb92Orig).w,a1
	bsr.w	Sb92Put
.park
	move.l	#Sb92Vsram,Vctrl-Vdata(a0)	;(the main code's next data words, if it was between address and data, go nowhere)
.out
	movem.l	(sp)+,d0-d4/a0-a3
	rte
.other
	if	DELUXETITLE
	jmp	(DeluxeHInt).l
	else
	rte
	endif

Sb92Put								;a1 = 7 colours -> CRAM slots 5, 6, 8, 10, 11, 14, 15 of line 1 (a0 = Vdata). Uses d0-d2, a1
	movem.l	a2,-(sp)
	lea	(Sb92Slots).l,a2
	moveq	#6,d1
.wr	move.w	(a2)+,d0
	swap	d0
	clr.w	d0
	ori.l	#$C0000000,d0			;CRAM write
	move.l	d0,Vctrl-Vdata(a0)
	move.w	(a1)+,(a0)
	dbf	d1,.wr
	movem.l	(sp)+,a2
	rts

Sb92Fade							;d0 = a logo colour, d2 = the crowd's slot 2 now -> d0 as the fade has it: fading out
									;(the fade's target darker than the reference) each component less by what slot 2
									;lost; fading in, each at most slot 2's. Uses d3-d4
	movem.l	d1/d5-d6,-(sp)
	move.w	(Sb92Ref).w,d5
	move.w	(palfadenew+$24).w,d6
	moveq	#0,d1					;the result
	moveq	#2,d3					;3 components, $E << 0, 4, 8
.c	move.w	d3,d4
	lsl.w	#2,d4					;shift 8, 4, 0
	movem.l	d0/d2/d5-d6,-(sp)
	lsr.w	d4,d0
	lsr.w	d4,d2
	lsr.w	d4,d5
	lsr.w	d4,d6
	andi.w	#$E,d0
	andi.w	#$E,d2
	andi.w	#$E,d5
	andi.w	#$E,d6
	cmp.w	d5,d6					;target below the reference: fading out
	bhs.s	.in
	sub.w	d2,d5					;what slot 2 lost
	sub.w	d5,d0
	bpl.s	.put
	moveq	#0,d0
	bra.s	.put
.in	cmp.w	d2,d0					;fading in: at most slot 2's
	bls.s	.put
	move.w	d2,d0
.put
	lsl.w	d4,d0
	or.w	d0,d1
	movem.l	(sp)+,d0/d2/d5-d6
	dbf	d3,.c
	move.w	d1,d0
	movem.l	(sp)+,d1/d5-d6
	rts
