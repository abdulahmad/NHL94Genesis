;	mods/fadehold: after a whistle the screen stays black until the face-off is drawn, then fades in.
;	puckfaceoff2 fades the screen to black, builds the face-off (rink rows, players, the close-up box) and starts the
;	fade-in (palcount $18) before any of it has reached the screen: the first frames of the fade show the last play's
;	picture, half a rink or no players, and the colour ram changing in the middle of the picture. Through the rest of
;	the fade the camera pans about 50 pixels (yleader is set to $3C after the camera has settled) and the players take
;	their first poses. FadeHold settles the camera in the black and puts the fade on hold, and FadeHoldVB (in the
;	game's vertical blank) starts it once six finished frames have been sent to video memory, the first step a
;	vertical blank after the sixth, so the fade shows a picture already set: nothing loads, pans or changes pose
;	while it fades in (the close-up's centres still move with the pads). The fade itself is the cartridge's, at its
;	speed. With pcsfaceoff, its visitor's whole set is made in the held black too (PcsFoAll reads the hold).
;
;	The hold lives in palcount itself, so no RAM of its own: $8xxx is negative, which cramfade and every wait for the
;	end of a fade take as "no fade", and no code of the cartridge or another mod writes $8xxx. Bits 8-11 hold the
;	frames still to send and bits 0-7 the vertical blanks left before it gives up waiting (63, about a second; a
;	vertical blank that sends a frame doesn't count). Anything that writes palcount in the meantime (a new fade,
;	forceblack, StartPer's $FFFF) ends the hold, as it would end the cartridge's fade.

FH_FRAMES	equ	6					;frames to send before the fade starts (1-15)
FH_HOLD		equ	$8000+(FH_FRAMES<<8)+63	;palcount while held: the frames to send (bits 8-11), the vertical
									;blanks it still waits without one (bits 0-7, 63: about a second)
FH_FADE		equ	$1A					;palcount to start the fade: cramfade takes 1 off now (no step above $18),
									;its first step is in the next vertical blank

FadeHold							;puckfaceoff2 calls this in place of its two move.w #$18,(palcount).w (src.patch).
									;Its camera first: the cartridge settles it on the spot (101 checkwindows), then
									;sets yleader to $3C, so the picture pans about 50 pixels, a pixel a frame, through
									;the whole fade in. Here checkwindow runs on, in the black, until the camera stops
									;(64 at most), so the fade in shows it where it would have stopped. The puck has no
									;carrier (puckc -1), so checkwindow reads no d7 and moves only Vpos, Hpos, yc1, xc1
	move.w	#FH_HOLD,(palcount).w
	movem.l	d0-d5/a3,-(sp)
	moveq	#63,d4
.cw	move.w	(Vpos).w,d5
	swap	d5
	move.w	(Hpos).w,d5
	jsr	(checkwindow).l
	cmp.w	(Hpos).w,d5
	bne.s	.nx
	swap	d5
	cmp.w	(Vpos).w,d5
	beq.s	.st
.nx	dbf	d4,.cw
.st	movem.l	(sp)+,d0-d5/a3
	rts

FadeHoldVB							;VBlank calls this in place of its bclr #dfok,(disflags).w (src.patch) and branches
									;on the Z flag it leaves (the bclr is the last thing here; rts keeps the flags).
									;d0-d1 are free: VBlank saved every register
	move.w	(palcount).w,d0
	move.w	d0,d1
	andi.w	#$F000,d1
	cmpi.w	#$8000,d1				;held?
	bne.s	.out
	btst	#dfok,(disflags).w		;a finished frame goes to video memory in this vertical blank?
	beq.s	.wait
	subi.w	#$100,d0				;one sent
	move.w	d0,d1
	andi.w	#$F00,d1
	bne.s	.store
.go									;the frames sent (or no frame came in time): start the fade
	move.w	#FH_FADE,(palcount).w
	bra.s	.out
.wait								;no frame this vertical blank
	tst.b	d0
	beq.s	.go						;waited long enough
	subq.w	#1,d0
.store
	move.w	d0,(palcount).w
.out
	bclr	#dfok,(disflags).w		;the cartridge's line: Z set when there is no frame to send
	rts
