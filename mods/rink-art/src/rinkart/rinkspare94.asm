;rink-art mod: the rink's tiles past the VRAM room before ExtraChars (rinkArt.js SPARE0/SPARE_MAX). They live in chars
;$7C8-$7DF ($F900-$FBFF): past the window's 32 x 32 map, never written on the rink screens (pcsfaceoff's crest sprites
;use $7C0-$7C7). RinkSpare runs first in LoadHomeTeamGfx, so at every rink load (setupice, ClrHor,
;ReloadRinkGraphics), before the full-circle centre ice crest's own $7C0 tiles (expansion; its builds get no spare).
;RinkSpare.asm (written by rinkArt.js): RinkSpareN / RinkSpareNR = the forward / reverse rink's count, RinkSpareT /
;RinkSpareTR their tiles. One DMA of at most 768 bytes, only at a rink load: no frame time.
RinkSpare
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	(RinkSpareN).l,d0
	lea	(RinkSpareT).l,a0
	btst	#4,(sflags4).w			;reverse angle replay: the reverse rink's
	beq.s	.f
	move.w	(RinkSpareNR).l,d0
	lea	(RinkSpareTR).l,a0
.f	tst.w	d0
	beq.s	.x
	asl.w	#4,d0					;words
	move.w	#$7C8*32,d1				;VRAM $F900
	jsr	(DoDMApro).l
.x	movem.l	(sp)+,d0-d7/a0-a6
	rts
	include	..\Extracted\NHL94\Graphics\RinkSpare.asm
