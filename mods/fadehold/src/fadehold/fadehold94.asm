;	mods/fadehold: after a whistle the screen stays black until the face-off is drawn, then fades in.
;	puckfaceoff2 fades the screen to black, builds the face-off (rink rows, players, the close-up box) and starts the
;	fade-in (palcount $18) before any of it has reached the screen: the first frames of the fade show the last play's
;	picture, half a rink or no players, and the colour ram changing in the middle of the picture. The cartridge shows
;	that for about 4 frames; with the PC sprites' face-off close-up and the arena rinks it is about 8. FadeHold puts
;	the fade on hold instead, and FadeHoldVB (in the game's vertical blank) starts it once two finished frames have
;	been sent to video memory, the first step a vertical blank after the second, so the first colours to show are of
;	a whole picture. The fade itself is the cartridge's, at its speed.
;
;	The hold lives in palcount itself, so no RAM of its own: $80xx is negative, which cramfade and every wait for the
;	end of a fade take as "no fade", and no code of the cartridge or another mod writes $80xx. Its low byte holds the
;	frames still to send (bits 0-1) and the vertical blanks left before it gives up waiting (bits 2-7: 63, about a
;	second; a vertical blank that sends a frame doesn't count). Anything that writes palcount in the meantime (a new
;	fade, forceblack, StartPer's $FFFF) ends the hold, as it would end the cartridge's fade.

FH_HOLD		equ	$8000+(63<<2)+2		;palcount while held: 2 frames to send, 63 vertical blanks at most
FH_FADE		equ	$1A					;palcount to start the fade: cramfade takes 1 off now (no step above $18),
									;its first step is in the next vertical blank

FadeHold							;puckfaceoff2 calls this in place of its two move.w #$18,(palcount).w (src.patch)
	move.w	#FH_HOLD,(palcount).w
	rts

FadeHoldVB							;VBlank calls this in place of its bclr #dfok,(disflags).w (src.patch) and branches
									;on the Z flag it leaves (the bclr is the last thing here; rts keeps the flags).
									;d0-d1 are free: VBlank saved every register
	move.w	(palcount).w,d0
	move.w	d0,d1
	andi.w	#$FF00,d1
	cmpi.w	#$8000,d1				;held?
	bne.s	.out
	btst	#dfok,(disflags).w		;a finished frame goes to video memory in this vertical blank?
	beq.s	.wait
	subq.w	#1,d0					;one sent
	move.w	d0,d1
	andi.w	#3,d1
	bne.s	.store
.go									;two frames sent (or no frame came in time): start the fade
	move.w	#FH_FADE,(palcount).w
	bra.s	.out
.wait								;no frame this vertical blank
	move.w	d0,d1
	andi.w	#$FC,d1
	beq.s	.go						;waited long enough
	subq.w	#4,d0
.store
	move.w	d0,(palcount).w
.out
	bclr	#dfok,(disflags).w		;the cartridge's line: Z set when there is no frame to send
	rts
