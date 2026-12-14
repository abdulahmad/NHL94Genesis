;	mods/deluxetitle: the NHL 94 Deluxe Edition title in place of TitleScreen's picture and logos.
;	The stock title's layout and timing (src/front/title94.asm): the photo on the window plane (rows 0-22, low
;	priority) and on plane B (rows 23-27, under the credits), the logos on plane B (rows 0-22, high priority, over the
;	window) brought in by the line scroll table: after $50 frames, lines 0-DeluxeSplit 20 pixels a frame from the left,
;	the lines below them (to 182, the lock-up and its shadow) 20 a frame from the right, each line stopping at 0.
;	The logos' shadows are part of the logo plane, so they slide in with them. Once every line is at 0 the screen is
;	the finished title, pixel for pixel. Then the cartridge's credits, as TitleScreen runs them.
;	The picture: the 4 palette lines (line 1 has black at 1 and white at 13: the credits' shadow and face), the
;	tiles from VRAM tile 0 (0 blank), the small font after them. Data: deluxe/deluxedata94.asm (deluxeTitle.js).

	include	deluxe\deluxeequ94.asm		;DeluxeStrip (deluxeTitle.js), here so the ifs below see it in pass 1 wherever the build places this file

DeluxeTitleScreen					;TitleScreen jumps here (mods/deluxetitle src.patch); start returns from it
	move	#$2700,sr				;interrupts off
	IF MSU
	jsr	(MsuPrimeTitle).l		;msu: CD track 4 while the picture is drawn, as TitleScreen calls it
	ENDIF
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
	movea.l	#DeluxeWindowMap,a2		;the window's rows 0-22, packed, unpacked straight to $F000
	move.w	#$F000/32,d4
	jsr	(DecompressGraphicsPlain).l
	movea.l	#DeluxePlaneBMap,a2		;plane B's rows 0-27 whole, packed, to $A000
	move.w	#$A000/32,d4
	jsr	(DecompressGraphicsPlain).l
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
	if	DeluxeStrip
	bsr.w	DxInit					;no strip and no credits yet: the first page waits below the screen
	else
	jsr	(printz).l					;map 1 at the top left
	String	CC_Font1Pal1,0,0
	movea.l	#DeluxeCredits,a1		;the first credits page (deluxecredits94.asm: tools/credits.js's pages for this ROM's mods)
	jsr	(CreditsPrintRow).l
	addi.w	#$20,(Vscroll).w		;scroll down 32 lines
	endif
	move.w	#$104,(logoslide).w		;how long the first page stays
	move.w	#$120,(playoffspritex).w
	move.w	#$D0,(playoffspritey).w
	clr.w	(asv).w
	move.w	#$FFCE,(titlescrollspeed).w
	move.w	#$20,(palcount).w		;fade in
	move.w	#SngTitle,-(sp)			;the title song
	jsr	(song).l
	bsr.w	DeluxeLineScroll		;the line scroll table
	if	DeluxeStrip
	move	#$2300,sr				;interrupts on: vblank and the strip's line interrupt (level 4)
	bra.w	DxCredits
	else
	move	#$2500,sr				;interrupts on
	endif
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
	movea.l	#DeluxeCreditsPages,a1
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

	if	DeluxeStrip
;	The 1993-94 credits strip (Abdul 12-13): the photo is busy under the credits, so the rows they roll over (from DxStripY
;	down) are darkened by the VDP's own shadow (shadow/highlight mode, switched on at that line by the line interrupt,
;	DeluxeHInt, and off again at vblank). Both planes are low priority there, so the photo and the backdrop take the shadow;
;	the credits are high priority sprites, which it leaves as they are (white face, black shadow: palette line 1's 13 and
;	1). The screen starts without the strip; once the logos are in, the strip comes up from the bottom with the first page
;	on it, a line every 2 frames, as the pages roll. Then the pages roll as the cartridge's do: up $28 lines, a line every 2
;	frames, held $78 frames. Each text line is a row of 4 wide sprites over its own tiles (DxRender: the small font's
;	tiles for its letters, side by side); a page's lines take 4 slots of 32 tiles, the page rolling out the other 4. The
;	page rolling out is hidden above the strip by a masking sprite (X 0, after one at X 1) over the 32 lines above it.

DxRam		equ	SortCords+$380		;past the line scroll table ($380 bytes)
DxStripY	equ	DxRam				;the strip's top line (224: none)
DxPageY		equ	DxRam+2				;the line of the page's first text line
DxOldY		equ	DxRam+4				;the same for the page rolling out ($7FFF: none)
DxGroup		equ	DxRam+6				;the page's first slot (0 or 4), the page rolling out has the other 4
DxSrc		equ	DxRam+8				;long: the next String to make tiles for (0: none)
DxSlot		equ	DxRam+$C			;its slot
DxPend		equ	DxRam+$E			;slot + 1 whose tiles wait in DxBuf for vblank (0: none)
DxPendN		equ	DxRam+$10			;their letter count
DxLen		equ	DxRam+$12			;8 words: each slot's letter count (0: nothing shown)
DxX			equ	DxRam+$22			;8 words: each slot's first letter's screen x
DxBuf		equ	SortCords+$400		;32 tiles: a text line's tiles, for the vblank DMA

DxWait	macro						;a frame (start leaves the title, as in CreditsWait), then the strip's sprites
	jsr	(CreditsWait).l
	bsr.w	DxFrame
	endm

DxCredits							;the credits, with the strip (DeluxeTitleScreen goes on here)
	move.w	#$50+$27,d3				;until the logos are in ($50 frames, then 39 steps)
.wait	DxWait
	dbf	d3,.wait
	moveq	#$27,d4					;the strip and the first page come up $28 lines, a line every 2 frames
.up	DxWait
	DxWait
	subq.w	#1,(DxStripY).w
	subq.w	#1,(DxPageY).w
	dbf	d4,.up
	movea.l	#DeluxeCreditsPages,a1
.page	moveq	#$77,d4					;the page held $78 frames
.hold	DxWait
	dbf	d4,.hold
	tst.w	2(a1)					;until the end marker
	bmi.s	.end
	bsr.w	DxNewPage				;the next page under it, a1 past it
	moveq	#$27,d4					;both up $28 lines, a line every 2 frames
.roll	DxWait
	DxWait
	subq.w	#1,(DxPageY).w
	subq.w	#1,(DxOldY).w
	dbf	d4,.roll
	move.w	(DxGroup).w,d0			;the page rolled out: gone
	eori.w	#4,d0
	bsr.w	DxClearGroup
	move.w	#$7FFF,(DxOldY).w
	bra.s	.page
.end	movea.l	#Vdata,a0			;as the cartridge leaves its title: no line interrupt, no shadow, interrupts level 5
	move.w	#VDPR_MODE1+$04,Vctrl-Vdata(a0)
	move.w	#VDPR_MODE4,Vctrl-Vdata(a0)
	move	#$2500,sr
	rts

DxInit								;no strip, no page shown, the first page (DeluxeCredits) to make tiles for in slots
									;0-3, below the screen. Line interrupt on (it waits at line $FF: none)
	move.w	#224,(DxStripY).w
	move.w	#224+8,(DxPageY).w
	move.w	#$7FFF,(DxOldY).w
	clr.w	(DxGroup).w
	clr.w	(DxPend).w
	moveq	#0,d0
	bsr.w	DxClearGroup
	moveq	#4,d0
	bsr.w	DxClearGroup
	move.l	#DeluxeCredits,(DxSrc).w
	clr.w	(DxSlot).w
	movea.l	#Vdata,a0
	move.w	#VDPR_HINT+$FF,Vctrl-Vdata(a0)
	move.w	#VDPR_MODE1+$14,Vctrl-Vdata(a0)	;the line interrupt on
	bra.w	DxSprites

DxClearGroup						;d0 = 0 or 4: those 4 slots show nothing
	movem.l	d0/a0,-(sp)
	add.w	d0,d0
	movea.w	#(DxLen-M68K_RAM),a0
	adda.w	d0,a0
	clr.l	(a0)+
	clr.l	(a0)
	movem.l	(sp)+,d0/a0
	rts

DxNewPage							;a1 = the next page: its tiles go in the other 4 slots, it sits $28 lines under this
									;one, which rolls out. Returns a1 past it (past its CC_PageEnd)
	move.w	(DxPageY).w,(DxOldY).w
	addi.w	#$28,(DxPageY).w
	eori.w	#4,(DxGroup).w
	move.w	(DxGroup).w,d0
	bsr.w	DxClearGroup
	move.w	d0,(DxSlot).w
	move.l	a1,(DxSrc).w
.skip	adda.w	(a1),a1				;past its Strings, as CreditsPrintRow prints them
	tst.w	2(a1)
	bpl.s	.skip
	adda.w	(a1),a1					;and its CC_PageEnd
	rts

DxFrame								;each frame: tiles for the next line in DxBuf (once the last went), then the sprites
	movem.l	d0-d7/a0-a5,-(sp)
	tst.l	(DxSrc).w
	beq.s	.spr
	tst.w	(DxPend).w
	bne.s	.spr
	movea.l	(DxSrc).w,a1
	bsr.w	DxRender
	tst.w	2(a1)					;the page's last line?
	bpl.s	.more
	suba.l	a1,a1
.more	move.l	a1,(DxSrc).w
	addq.w	#1,(DxSlot).w
.spr	bsr.w	DxSprites
	movem.l	(sp)+,d0-d7/a0-a5
	rts

DxRender							;a1 = a String: its letters' tiles side by side in DxBuf, its x in DxX (centred as
									;CreditsPrintRow centres it: column $11 - length / 2), DxPend/DxPendN set for vblank.
									;Returns a1 past it
	move.w	(DxSlot).w,d7
	add.w	d7,d7
	movea.w	#(DxX-M68K_RAM),a0
	move.w	(a1),d0
	lsr.w	#1,d0
	neg.w	d0
	addi.w	#$11,d0
	lsl.w	#3,d0
	move.w	d0,(a0,d7.w)
	move.w	(a1)+,d3				;the bytes after the length word
	subq.w	#2,d3
	movea.w	#(DxBuf-M68K_RAM),a0
	movea.l	#SmallFontMap,a2		;the font's map (ASCII order) and tiles, as print reads them
	movea.l	a2,a3
	adda.l	jimdata(a2),a2
	addq.l	#8,a3
	addq.l	#2,a3					;a3 = the tiles (past the JIM header and the tile count)
	lea	(DxNibbles).l,a4
	moveq	#0,d5					;letters
	bra.s	.next
.char	moveq	#0,d0
	move.b	(a1)+,d0
	beq.s	.next					;the pad byte
	addq.w	#1,d5
	cmpi.b	#$40,d0					;'@': blank
	beq.s	.blank
	add.w	d0,d0
	move.w	mapwords(a2,d0.w),d0
	andi.w	#$7FF,d0
	lsl.w	#5,d0
	lea	(a3,d0.w),a5
	moveq	#31,d1					;its 32 bytes in the sprite's colours
.byte	moveq	#0,d2
	move.b	(a5)+,d2
	move.b	(a4,d2.w),(a0)+
	dbf	d1,.byte
	bra.s	.next
.blank	moveq	#7,d1
.clr	clr.l	(a0)+
	dbf	d1,.clr
.next	dbf	d3,.char
	cmpi.w	#32,d5					;a line is 32 letters at most
	bls.s	.n
	moveq	#32,d5
.n	move.w	d5,(DxPendN).w
	move.w	(DxSlot).w,d0
	addq.w	#1,d0
	move.w	d0,(DxPend).w
	rts

DxSlotVram							;d0 = slot: d1 = its tiles' VRAM address (slots 0-3 at $E000, past plane A; 4-7 at
									;$C000, plane A's rows 0-15, which the window covers)
	move.w	d0,d1
	andi.w	#3,d1
	lsl.w	#8,d1					;32 tiles = $400 bytes a slot
	lsl.w	#2,d1
	addi.w	#$E000,d1
	btst	#2,d0
	beq.s	.x
	subi.w	#$2000,d1
.x	rts

DxSprites							;the sprite table in Satt: the mask over the 32 lines above the strip while a page
									;rolls out, then each slot's line as 4 wide sprites (high priority, palette line 1)
	movea.w	#(Satt-M68K_RAM),a0
	moveq	#0,d7					;sprites
	cmpi.w	#$7FFF,(DxOldY).w
	beq.s	.pages
	move.w	(DxStripY).w,d0			;y: 32 lines above the strip (+128)
	addi.w	#128-32,d0
	move.w	d0,(a0)+				;one at X 1 (off the screen: masking needs a sprite at X > 0 first on the line)
	move.w	#$0301,(a0)+			;1 wide, 4 tall, link 1
	move.w	#$8000,(a0)+			;tile 0 (blank)
	move.w	#1,(a0)+
	move.w	d0,(a0)+				;then one at X 0: the sprites after it are not drawn on its lines
	move.w	#$0302,(a0)+
	move.w	#$8000,(a0)+
	clr.w	(a0)+
	moveq	#2,d7
.pages	move.w	(DxGroup).w,d4			;the page
	move.w	(DxPageY).w,d5
	bsr.s	.group
	move.w	(DxOldY).w,d5			;the page rolling out
	cmpi.w	#$7FFF,d5
	beq.s	.done
	move.w	(DxGroup).w,d4
	eori.w	#4,d4
	bsr.s	.group
.done	tst.w	d7
	bne.s	.end
	clr.l	(a0)+					;no sprites: one off the screen (y 0), link 0
	clr.l	(a0)+
	moveq	#1,d7
.end	clr.b	-5(a0)					;the last sprite's link: 0
	add.w	d7,d7
	add.w	d7,d7
	move.w	d7,(Sattsize).w			;words for vblank's DMA
	rts
.group								;d4 = first slot, d5 = the line of its first text line
	moveq	#3,d6
.line	move.w	d4,d0
	add.w	d0,d0
	movea.w	#(DxLen-M68K_RAM),a1
	move.w	(a1,d0.w),d3			;letters
	beq.s	.nl
	cmpi.w	#224,d5					;below the screen
	bge.s	.nl
	move.w	d5,d1					;all of it above the strip (the mask hides that): skip
	addq.w	#8,d1
	cmp.w	(DxStripY).w,d1
	ble.s	.nl
	movea.w	#(DxX-M68K_RAM),a1
	move.w	(a1,d0.w),d2			;x
	addi.w	#128,d2
	move.w	d4,d0
	bsr.w	DxSlotVram
	lsr.w	#5,d1					;the slot's first tile
	ori.w	#$A000,d1				;high priority, palette line 1
.spr	cmpi.w	#64,d7					;64 sprites at most
	bcc.s	.nl
	move.w	d5,d0
	addi.w	#128,d0
	move.w	d0,(a0)+				;y
	moveq	#4,d0					;up to 4 letters a sprite
	cmp.w	d0,d3
	bcc.s	.w
	move.w	d3,d0
.w	sub.w	d0,d3
	subq.w	#1,d0
	lsl.w	#2,d0					;width - 1 in bits 2-3, 1 tall
	lsl.w	#8,d0
	addq.w	#1,d7
	move.b	d7,d0					;link: the next
	move.w	d0,(a0)+
	move.w	d1,(a0)+				;tile
	move.w	d2,(a0)+				;x
	addq.w	#4,d1					;next 4 letters
	addi.w	#32,d2
	tst.w	d3
	bne.s	.spr
.nl	addq.w	#1,d4
	addq.w	#8,d5
	dbf	d6,.line
	rts
	endif

DeluxeHInt							;the line interrupt (vector $70, mods/deluxetitle src.patch): the 1993-94 credits
									;strip's shadow on from this line (DxStripY; vblank turns it off). Only the title
									;enables it, and only it runs with interrupts below level 5
	if	DeluxeStrip
	move.w	#VDPR_MODE4+$08,(Vctrl).l
	endif
	rte

DeluxeVBlank						;the stock VBlank_TitleScreen (not built with this mod) with DeluxeScrollStep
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
	if	DeluxeStrip
	move.w	(DxPend).w,d0			;a text line's tiles for the strip's sprites
	beq.s	.0b
	subq.w	#1,d0
	move.w	d0,d6
	bsr.w	DxSlotVram
	movea.w	#(DxBuf-M68K_RAM),a0
	move.w	(DxPendN).w,d0
	beq.s	.0a
	lsl.w	#4,d0					;16 words a tile
	jsr	(DoDMA).l
.0a	add.w	d6,d6
	movea.w	#(DxLen-M68K_RAM),a0
	move.w	(DxPendN).w,(a0,d6.w)	;now shown
	clr.w	(DxPend).w
.0b
	endif
.1
	if	DeluxeStrip
	movea.l	#Vdata,a0				;the top of the frame: no shadow; the line interrupt at the line before the strip
	move.w	#VDPR_MODE4,Vctrl-Vdata(a0)
	move.w	(DxStripY).w,d0
	subq.w	#1,d0
	cmpi.w	#223,d0
	bcs.s	.h
	move.w	#$FF,d0					;no strip: never in the frame
.h	ori.w	#VDPR_HINT,d0
	move.w	d0,Vctrl-Vdata(a0)
	endif
	addq.w	#1,(Vcount).w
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


