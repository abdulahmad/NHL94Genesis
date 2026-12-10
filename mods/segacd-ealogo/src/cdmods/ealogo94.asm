;	mods/segacd-ealogo: the Sega CD's EA SPORTS screen in place of the cartridge's still splash.
;	The disc's ScreenSetupA (src/segacd/starter/starterscreen94cd.asm): the logo's 17 pieces go up one at a time on a
;	light grey backdrop, the first at frame 11 with the "EA SPORTS, it's in the game" voice, then each 31 frames twice,
;	then 5, then each 7; with n pieces up it shows frames n down to 1 (frame n on top). $F0 + 1 frames in all; the disc has no skip,
;	here Start (pad 1 or 2) ends it.
;	The voice plays through the cartridge's own Z80 DAC loop (z80_snd_drv93.asm) like the game's PCM samples, at its
;	disc rate. Data: cdmods/ealogodata94.asm (eaLogo.js), mod.json includeBoot: read only at power-on, so it may sit
;	past $300000 (the SSF2 windows are as on the cartridge until a game pages them; pcsprites' PcsBoot sets them first).

CdEaStep	=	$C4						;Z80 DAC step: about 23.1 kHz of the loop's ~30 kHz

CdEASportsScreen					;Called from Begin in place of EASportsScreen
	move.l	#vb2,(VBint).w			;vblank handler: palette fades only
	bclr	#df32c,(disflags).w		;40 cells
	move.w	#5,(Map3col).w
	move.w	#$A000,(VmMAP2).w
	move.w	#7,(Map2col).w
	move.w	#$C000,(VmMAP1).w
	move.w	#7,(Map1col).w
	move.w	#$F000,(VmMAP3).w
	move.w	#$F800,(VSPRITES).w
	move.w	#$FC00,(VSCRLPM).w
	movea.w	#(palfadenew-M68K_RAM),a0
	moveq	#$1F,d1					;all 64 colours black
.clr	clr.l	(a0)+
	dbf	d1,.clr
	jsr	(CopyPaletteToCRAM).l
	jsr	(setVram_0).l				;clear VRAM, set the VDP
	lea	(CdEaTiles).l,a0			;the logo's tiles to tile 16
	move.w	#(CdEaTilesEnd-CdEaTiles)/2,d0
	move.w	#16*32,d1
	jsr	(DoDMA).l
	lea	(CdEaPalette).l,a0			;fade in to its colours
	movea.w	#(palfadenew-M68K_RAM),a1
	moveq	#$1F,d1
.pal	move.l	(a0)+,(a1)+
	dbf	d1,.pal
	move.w	#$18,(palcount).w
	move	#$2500,sr				;vblank on
	move.w	#-1,(Vcount).w			;a frame, then take the pads as they are: a Start still held
.wv0	tst.w	(Vcount).w				;from the screen before is not a new press
	bmi.s	.wv0
	jsr	(ReadJoy1).l
	jsr	(ReadJoy2).l
	moveq	#0,d7					;d7 = pieces up
	moveq	#10,d6					;d6 = frames to the next piece
	lea	CdEaScript(pc),a3			;a3 = the piece script
	move.w	#$F0,d5					;d5 = frames left
.frame	move.w	#-1,(Vcount).w			;wait a frame
.wv	tst.w	(Vcount).w
	bmi.s	.wv
	jsr	(ReadJoy1).l				;Start on pad 1 or 2 skips the screen (Abdul 2026-12-07)
	btst	#7,d1
	bne.s	.done
	jsr	(ReadJoy2).l
	btst	#7,d1
	bne.s	.done
	cmpi.w	#17,d7					;all up?
	beq.s	.next
	subq.w	#1,d6
	bpl.s	.next
	move.w	(a3)+,d6				;frames to the next one
	tst.w	(a3)+					;the first: the voice
	bne.s	.more
	bsr.w	CdEaVoiceOn
.more	tst.w	-2(a3)
	bpl.s	.piece
	subq.w	#4,a3					;hold the last step
.piece	addq.w	#1,d7
	bsr.w	CdEaSprites
.next	dbf	d5,.frame
.done	move	#$2700,sr
	jmp	(StopPCMChannel).l			;the voice off

CdEaScript							;the disc's AnimTick script: frames, 0 = the voice / 1 / -1 = repeat
	dc.w	$1E,0,$1E,1,$1E,1,4,1,6,-1

CdEaSprites							;Write the sprite table for d7 pieces: frames d7 down to 1
	movem.l	d0-d4/a0-a2,-(sp)
	move.w	#$F800,d0
	jsr	(Vmaddr).l					;a0 = Vdata
	move.w	d7,d1
	add.w	d1,d1
	lea	(CdEaTotals).l,a1
	move.w	-2(a1,d1.w),d4			;d4 = sprites in all
	moveq	#0,d3					;d3 = this sprite's number
	move.w	d7,d2					;d2 = frame
.fr	move.w	d2,d1
	add.w	d1,d1
	lea	(CdEaFrames).l,a1
	movea.l	a1,a2
	adda.w	-2(a1,d1.w),a2			;a2 = the frame's sprites
	move.w	(a2)+,d1				;sprites - 1
.sp	addq.w	#1,d3
	move.w	(a2)+,(a0)				;y
	move.w	(a2)+,d0				;size
	cmp.w	d4,d3					;the last?
	beq.s	.last
	move.b	d3,d0					;link to the next
.last	move.w	d0,(a0)
	move.w	(a2)+,(a0)				;tile and flags
	move.w	(a2)+,(a0)				;x
	dbf	d1,.sp
	subq.w	#1,d2
	bne.s	.fr
	movem.l	(sp)+,d0-d4/a0-a2
	rts

CdEaVoiceOn							;Play CdEaVoice through the Z80's DAC loop, then silence
	movem.l	d0-d1/a1,-(sp)
	move.l	#CdEaVoice,d0
	move.l	#CdEaSilence,d1
	move.w	#$100,(IO_Z80BUS).l		;request the Z80 bus
.bus	btst	#0,(IO_Z80BUS).l
	bne.s	.bus
	movea.l	#Z80_RAM,a1
	move.b	d0,z80_dac_start_addr+2(a1)	;high byte first
	lsr.w	#8,d0
	move.b	d0,z80_dac_start_addr+1(a1)
	swap	d0
	move.b	d0,z80_dac_start_addr(a1)
	move.b	d1,z80_dac_next_addr+2(a1)
	lsr.w	#8,d1
	move.b	d1,z80_dac_next_addr+1(a1)
	swap	d1
	move.b	d1,z80_dac_next_addr(a1)
	move.b	#$1F,z80_dac_vol_page(a1)	;full volume
	move.b	#CdEaStep,z80_dac_step(a1)
	move.b	#Z80Cmd_PCM,z80_cmd(a1)	;restart the Z80 at Z80_Init with it
	move.b	#0,z80_cmd_high(a1)
	clr.w	(IO_Z80BUS).l			;release the bus
	movem.l	(sp)+,d0-d1/a1
	rts

