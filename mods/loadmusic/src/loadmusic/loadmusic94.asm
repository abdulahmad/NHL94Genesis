;	mods/loadmusic: the music keeps its tempo while a screen's pictures unpack.
;	The music and sound effects move on only in the vertical blank (p_music_vblank: one step a frame), and the game
;	builds its screens with interrupts off, so while packed tiles unpack (DecompressGraphics, colourcards' CcInflate) or
;	VRAM clears (setVram_0) the song stops, then carries on late: you hear it slow down. LmRun runs such a routine with only the music's own
;	vertical blank (LmVBlank) let in, so the song steps on every frame as it does on any other screen. It touches
;	nothing else: no VDP, no Vcount, no fades, no line interrupt (the mask stays at 5), the screen's own vblank handler
;	back in VBint afterwards. A routine called with interrupts already on runs as it is.

LmFix		equ	PALflag+$9A4		;long: a routine LmVBlank calls after the music (0 = none), set by the caller
									;of LmRun (colourcards: windows 6 and 7 home again after the organ's PcsWinRe)

LmDecompress						;DecompressGraphics jumps here (src.patch): a2 = graphics data, d4 = start char
	clr.l	(LmFix).w
	pea	(LmDecompBody).l
	bra.s	LmJump
LmDecompBody						;DecompressGraphics' first two lines, then the rest of it
	movem.l	d0-d1/a0-a6,-(sp)
	movea.l	a2,a0					;a0 = compressed data
	jmp	(DecompressGraphicsBody).l

LmSetVram							;setVram_0 jumps here (src.patch): the VRAM clear by the 68000 (64 KB, about 8 frames
									;with the display on)
	clr.l	(LmFix).w
	pea	(LmSetVramBody).l
	bra.s	LmJump
LmSetVramBody						;setVram_0's first two lines, then the rest of it
	move.w	(disflags).w,-(sp)
	bset	#dfng,(disflags).w
	jmp	(setVram_0Body).l

LmJump								;LmRun for a routine pushed and then jumped to (pea Routine / jmp LmJump: in place of a
									;routine's first lines): 0 = routine, 4 = return, swapped to LmRun's order
	movem.l	d0,-(sp)
	move.l	4(sp),d0
	move.l	8(sp),4(sp)
	move.l	d0,8(sp)
	movem.l	(sp)+,d0
LmRun								;Run the routine pushed before the call (pea Routine / jsr LmRun), every register
									;as the caller had them both ways; with interrupts off (mask 6 or 7) the music's
									;vblank runs meanwhile. Pops the routine's address. Keeps the routine's flags
	move	sr,-(sp)				;0 = sr, 2 = return, 6 = routine
	btst	#2,(sp)					;mask bit 2 (sr bit 10)
	beq.s	.plain
	btst	#1,(sp)					;and bit 1: 6 or 7, no vblank now
	beq.s	.plain
	move.l	(VBint).w,-(sp)			;0 = VBint, 4 = sr, 6 = return, 10 = routine
	move.l	#LmVBlank,(VBint).w
	move	#$2500,sr				;the vblank (level 6) only
	pea	(.back).l				;0 = .back, 4 = VBint, 8 = sr, 10 = return, 14 = routine
	move.l	14(sp),-(sp)
	rts								;the routine, back to .back
.back	ori	#$0700,sr				;no interrupts (the routine's flags kept)
	move	sr,-(sp)				;0 = flags, 2 = VBint, 6 = sr, 8 = return, 12 = routine
	move.l	2(sp),(VBint).w			;the screen's own vblank handler back
	clr.l	(LmFix).w
	move.l	8(sp),12(sp)			;the return over the routine's address
	move.b	1(sp),7(sp)				;the caller's mask, the routine's flags
	move.w	6(sp),10(sp)
	lea	10(sp),sp				;0 = sr, 2 = return
	move	(sp)+,sr
	rts
.plain	addq.l	#2,sp					;0 = return, 4 = routine: swap them, then go to the routine
	movem.l	d0,-(sp)
	move.l	4(sp),d0
	move.l	8(sp),4(sp)
	move.l	d0,8(sp)
	movem.l	(sp)+,d0
	rts

LmVBlank							;VBint while LmRun's routine works: the music and sound effects one step
	movem.l	d0-d7/a0-a6,-(sp)
	jsr	(p_music_vblank).l
	move.l	(LmFix).w,d0
	beq.s	.x
	movea.l	d0,a0
	jsr	(a0)
.x	movem.l	(sp)+,d0-d7/a0-a6
	rte
