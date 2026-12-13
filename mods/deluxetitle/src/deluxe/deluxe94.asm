;	mods/deluxetitle: the NHL 94 Deluxe Edition title in place of TitleScreen's picture and logos.
;	The stock title's layout and timing (src/front/title94.asm): the photo on the window plane (rows 0-22, low
;	priority) and on plane B (rows 23-27, under the credits), the logos on plane B (rows 0-22, high priority, over the
;	window) brought in by the line scroll table: after $50 frames, lines 0-DeluxeSplit 20 pixels a frame from the left,
;	the lines below them (to 182, the lock-up and its shadow) 20 a frame from the right, each line stopping at 0.
;	The logos' shadows are part of the logo plane, so they slide in with them. Once every line is at 0 the screen is
;	the finished title, pixel for pixel. Then the cartridge's credits, as TitleScreen runs them.
;	The picture: the 4 palette lines (line 1 has black at 1 and white at 13: the credits' shadow and face), the
;	tiles from VRAM tile 0 (0 blank), the small font after them. Data: deluxe/deluxedata94.asm (deluxeTitle.js).

DeluxeTitleScreen					;TitleScreen jumps here (mods/deluxetitle src.patch); start returns from it
	move	#$2700,sr				;interrupts off
	move.w	(HVcount).l,(seed).w	;seed the random numbers from the beam position, as TitleScreen does
	move.w	(HVcount).l,(seed+2).w
	move.l	#DeluxeVBlank,(VBint).l
	bset	#df32c,(disflags).w		;32 cell mode
	move.w	#5,(Map3col).w
	move.w	#$A000,(VmMAP2).w
	move.w	#7,(Map2col).w
	move.w	#$C000,(VmMAP1).w
	move.w	#7,(Map1col).w
	move.w	#$F000,(VmMAP3).w
	move.w	#$F800,(VSPRITES).w
	move.w	#$FC00,(VSCRLPM).w
	move.w	#0,d0					;fade to colour 0, clear VRAM
	jsr	(setVram).l
	movea.l	#Vdata,a0
	move.w	#VDPR_WINX,Vctrl-Vdata(a0)
	move.w	#VDPR_WINY+$17,Vctrl-Vdata(a0)	;the window over rows 0-22
	move.w	#VDPR_MODE3+$03,Vctrl-Vdata(a0)	;line scroll
	clr.w	(Vscroll).w
	jsr	(printz).l					;map 1 (plane A, the credits) blank
	String	CC_Font1,0,0
	move.l	#$80,d0
	moveq	#$20,d1
	move.l	#$7FF,d2				;blank char
	jsr	(eraser).l
	movea.l	#DeluxeTiles,a2			;the tiles from tile 0
	moveq	#0,d4
	jsr	(DecompressGraphicsPlain).l	;d4 = past the last
	move.w	d4,-(sp)
	lea	(DeluxeWindowMap).l,a1		;the window: rows 0-22, 64 bytes a row
	move.w	#$F000,d6
	moveq	#64,d7
	moveq	#22,d2
	bsr.w	DeluxeMapRows
	lea	(DeluxePlaneBMap).l,a1		;plane B: rows 0-27, 256 bytes a row
	move.w	#$A000,d6
	move.w	#256,d7
	moveq	#27,d2
	bsr.w	DeluxeMapRows
	lea	(DeluxePalette).l,a0		;the colours to fade to
	movea.w	#(palfadenew-M68K_RAM),a1
	moveq	#$1F,d0
.pal	move.l	(a0)+,(a1)+
	dbf	d0,.pal
	move.w	(sp)+,d4
	move.w	d4,(smallfontchars).w	;the small font for the credits, after the picture
	movea.l	#SmallFontMap+8,a2
	jsr	(DecompressGraphicsWithRemap).l
	dc.l	$0D104567,$89ABCDEF		;font colour 1 (face) -> 13, 2 (shadow) -> 1: line 1's white and black
	jsr	(printz).l					;map 1 at the top left
	String	CC_Font1Pal1,0,0
	movea.l	#Credits,a1				;the first credits page
	jsr	(CreditsPrintRow).l
	addi.w	#$20,(Vscroll).w		;scroll down 32 lines
	move.w	#$104,(logoslide).w		;how long the first page stays
	move.w	#$120,(playoffspritex).w
	move.w	#$D0,(playoffspritey).w
	clr.w	(asv).w
	move.w	#$FFCE,(titlescrollspeed).w
	move.w	#$20,(palcount).w		;fade in
	move.w	#SngTitle,-(sp)			;the title song
	jsr	(song).l
	bsr.w	DeluxeLineScroll		;the line scroll table
	move	#$2500,sr				;interrupts on
.loop								;the first page
	jsr	(CreditsWait).l
	tst.w	(logoslide).w
	bne.s	.loop
	move.w	#$3C,d3
.loop2								;then $3C more frames
	jsr	(CreditsWait).l
	dbf	d3,.loop2
	jsr	(printz).l
	String	CC_Font1Pal1,0,0
	movea.l	#CreditsPages,a1
.loop3								;each credits entry
	jsr	(CreditsPrintRow).l
	adda.w	(a1),a1
	moveq	#$27,d4					;up $28 lines, a line every 2 frames
.loop4
	jsr	(CreditsWait).l
	jsr	(CreditsWait).l
	addq.w	#1,(Vscroll).w
	dbf	d4,.loop4
	moveq	#$78,d4					;held $78 frames
.loop5
	jsr	(CreditsWait).l
	dbf	d4,.loop5
	tst.w	2(a1)					;until the end marker
	bpl.s	.loop3
	rts

DeluxeMapRows						;a1 = name table (32 words a row), rows 0 to d2 to VRAM d6, d7 bytes a row
	moveq	#0,d1
.row	move.w	d1,d0
	mulu.w	d7,d0
	add.w	d6,d0
	jsr	(Vmaddr).l				;a0 = Vdata
	moveq	#31,d3
.col	move.w	(a1)+,(a0)
	dbf	d3,.col
	addq.w	#1,d1
	dbf	d2,.row
	rts

DeluxeVBlank						;VBlank_TitleScreen with DeluxeScrollStep
	movem.l	d0-d7/a0-a6,-(sp)
	btst	#dfng,(disflags).w		;screen off?
	bne.w	.1
	movea.w	#(SortCords-M68K_RAM),a0
	move.w	(VSCRLPM).w,d1
	move.w	#$1C0,d0				;the line scroll table
	jsr	(DoDMA).l
	movea.l	#Vdata,a0
	move.l	#VSRAM_W,Vctrl-Vdata(a0)
	move.w	(Vscroll).w,(a0)		;the credits' vertical scroll
	movea.w	#(Satt-M68K_RAM),a0
	move.w	(Sattsize).w,d0
	beq.w	.0
	clr.w	(Sattsize).w
	move.w	(VSPRITES).w,d1
	jsr	(DoDMA).l
.0	jsr	(cramfade).l
.1	addq.w	#1,(Vcount).w
	bsr.w	DeluxeScrollStep
	jsr	(p_music_vblank).l
	movem.l	(sp)+,d0-d7/a0-a6
	rte

DeluxeLineScroll					;the line scroll table at SortCords (plane A 0, plane B in the low word): lines
									;0-DeluxeSplit start -640 - (line + 1) / 2 (off the left), lines to 182 start
									;256 + 4 a line (off the right), the rest 0
	movem.l	d0-d2/a0,-(sp)
	move.w	#$14,(Hscroll).w		;20 pixels a step
	move.w	#$50,(TempWord2).w		;the first step after $50 frames
	movea.l	#SortCords,a0
	moveq	#0,d0					;d0 = line
.loop	moveq	#0,d1
	cmpi.w	#DeluxeSplit,d0
	bhi.s	.right
	move.w	d0,d2					;the top: -640 - (line + 1) / 2
	addq.w	#1,d2
	lsr.w	#1,d2
	move.w	#-640,d1
	sub.w	d2,d1
	bra.s	.put
.right	cmpi.w	#182,d0
	bhi.s	.put
	move.w	d0,d1					;256 + 4 * (line - split - 1)
	subi.w	#DeluxeSplit+1,d1
	lsl.w	#2,d1
	addi.w	#256,d1
.put	andi.l	#$FFFF,d1
	move.l	d1,(a0)+
	addq.w	#1,d0
	cmpi.w	#224,d0
	bcs.s	.loop
	movem.l	(sp)+,d0-d2/a0
	rts

DeluxeScrollStep					;each frame once TempWord2 runs out: the top lines 20 right, the others to 182
									;20 left, each stopping at 0
	subq.w	#1,(TempWord2).w
	bmi.s	.go
	rts
.go	clr.w	(TempWord2).w
	movem.l	d0-d2/a0,-(sp)
	movea.w	#(SortCords+2-M68K_RAM),a0	;plane B's word of line 0
	move.w	(Hscroll).w,d1
	moveq	#0,d0
.loop	move.w	(a0),d2
	beq.s	.next					;at 0: stays
	cmpi.w	#DeluxeSplit,d0
	bhi.s	.left
	add.w	d1,d2					;from the left
	bmi.s	.put
	moveq	#0,d2
	bra.s	.put
.left	sub.w	d1,d2					;from the right
	bpl.s	.put
	moveq	#0,d2
.put	move.w	d2,(a0)
.next	addq.l	#4,a0
	addq.w	#1,d0
	cmpi.w	#183,d0
	bcs.s	.loop
	movem.l	(sp)+,d0-d2/a0
	rts


