;	mods/segacd/screens: the Sega CD's opening pages in place of the cartridge's.
;	- High Score Productions: the disc's page (STARTER.BIN) in HiScoreScreen, on the cartridge's timing.
;	- The title: the disc's ScreenSetupC (src/segacd/starter/starterscreen94cd.asm) in place of TitleScreen. The
;	  TitleCredits picture whole on the window plane, which covers rows 0-18; its rows 19-27 again on plane B; the
;	  credits on plane A in BootFont, centred on column 16 as the disc has them, each page brought up from below by
;	  plane A's vertical scroll. The first page stays 241 frames, then each page of the list comes up 64 lines, a line
;	  every 2 frames, and stays 121 frames, until two page ends in a row. Start ends it, as on the cartridge.
;	- Then the license page over the goalie (GRAPH2.BIN), as the disc shows it before the menus: 10 s or a button.
;	Data: cdmods/screensdata94.asm (cdScreens.js).

CdPlaneA	=	$C000					;title: plane A (64 x 32), plane B, window
CdPlaneB	=	$E000
CdWindow	=	$B000

	if	DELUXETITLE=0			;(with mods/deluxetitle the High Score Productions page is gone: HiScoreScreen only returns)
CdHspPicture						;HiScoreScreen: the disc's page on plane A (Map1col 7: 128 wide)
	movem.l	d0-d7/a0-a6,-(sp)
	lea	(CdPageHsp).l,a3
	move.w	#$C000,d6				;plane A
	move.w	#256,d7					;bytes a row
	bsr.w	CdLoadPage
	moveq	#0,d1					;rows 0-27
	moveq	#28,d2
	bsr.w	CdPageNames
	movem.l	(sp)+,d0-d7/a0-a6
	rts

	endif

CdLoadPage							;a3 = page (CdPage...): its tiles (packed) to VRAM tile 1, its colours to palfadenew
	movea.l	(a3),a2
	moveq	#1,d4
	jsr	(DecompressGraphicsPlain).l
	lea	10(a3),a0
	movea.w	#(palfadenew-M68K_RAM),a1
	moveq	#$1F,d0
.pal	move.l	(a0)+,(a1)+
	dbf	d0,.pal
	rts

CdPageNames							;a3 = page: its name table rows d1 to d1 + d2 - 1 (tiles + 1) to the plane at d6,
									;d7 bytes a row
	movea.l	6(a3),a1
	move.w	d1,d0
	mulu.w	#80,d0
	adda.w	d0,a1					;a1 = row d1
	subq.w	#1,d2
.row	move.w	d1,d0
	mulu.w	d7,d0
	add.w	d6,d0
	jsr	(Vmaddr).l				;a0 = Vdata
	moveq	#39,d3
.col	move.w	(a1)+,d0
	addq.w	#1,d0					;(tile 0 stays blank)
	move.w	d0,(a0)
	dbf	d3,.col
	addq.w	#1,d1
	dbf	d2,.row
	rts

	if	DELUXETITLE=0			;(only the disc's title waits on it)
CdWaitFrame							;wait for the next vblank (vb2 counts Vcount)
	move.w	(Vcount).w,d0
.w	cmp.w	(Vcount).w,d0
	beq.s	.w
	rts
	endif

CdTitleScreen						;Called from Opening in place of TitleScreen
	if	DELUXETITLE
	jsr	(TitleScreen).l			;with mods/deluxetitle: the Deluxe Edition title and the cartridge's credits in
	bclr	#df32c,(disflags).w		;place of the disc's title page (back to 40 cells), then the license page
	bra.w	CdLicenseScreen
	else						;(the disc's title, its frame, scroll and credits pages: not built with mods/deluxetitle)
	move	#$2700,sr
	move.w	(HVcount).l,(seed).w	;seed the random numbers from the beam position, as TitleScreen does
	move.w	(HVcount).l,(seed+2).w
	move.l	#vb2,(VBint).l			;palette fades only
	bclr	#df32c,(disflags).w		;40 cells
	move.w	#6,(Map1col).w			;64 x 32 planes
	move.w	#6,(Map2col).w
	move.w	#6,(Map3col).w
	move.w	#CdPlaneA,(VmMAP1).w
	move.w	#CdPlaneB,(VmMAP2).w
	move.w	#CdWindow,(VmMAP3).w
	move.w	#$F800,(VSPRITES).w
	move.w	#$FC00,(VSCRLPM).w
	jsr	(forceblack).l
	jsr	(setVram_0).l			;clear VRAM, set the VDP
	lea	(CdPageTitle).l,a3
	bsr.w	CdLoadPage
	move.w	#CdWindow,d6			;the whole picture on the window
	move.w	#128,d7
	moveq	#0,d1
	moveq	#28,d2
	bsr.w	CdPageNames
	move.w	#CdPlaneB,d6			;its rows 19-27 on plane B
	moveq	#19,d1
	moveq	#9,d2
	bsr.w	CdPageNames
	movea.l	#CdFontTiles,a2			;the font after the picture's tiles (packed)
	move.w	#CdTitleTiles+1,d4
	jsr	(DecompressGraphicsPlain).l
	movea.l	#Vdata,a0
	move.w	#VDPR_WINX,Vctrl-Vdata(a0)	;the window from the left edge
	move.w	#VDPR_WINY+$13,Vctrl-Vdata(a0)	;over rows 0-18, from the top
	moveq	#0,d5					;d5 = plane A's vertical scroll
	lea	(CdCreditsText).l,a3	;the first page, up at once
	bsr.w	CdCreditsPage
	moveq	#$40,d5
	bsr.w	CdSetVscroll
	lea	(CdCreditsList).l,a3	;a3 = the next page
	move.w	#$20,(palcount).w		;fade in
	move.w	#SngTitle,-(sp)			;the title song
	jsr	(song).l
	move	#$2500,sr
	move.w	#240,d4					;the first page: 241 frames
.first	bsr.w	CdTitleFrame
	bne.w	.start
	dbf	d4,.first
.page	bsr.w	CdCreditsPage			;the next page below the screen
	bmi.s	.done
	moveq	#63,d4					;up 64 lines, one every 2 frames
.up	bsr.w	CdTitleFrame
	bne.w	.start
	bsr.w	CdTitleFrame
	bne.w	.start
	addq.w	#1,d5
	andi.w	#$FF,d5
	bsr.w	CdSetVscroll
	dbf	d4,.up
	move.w	#120,d4					;stays 121 frames
.stay	bsr.w	CdTitleFrame
	bne.w	.start
	dbf	d4,.stay
	tst.b	2(a3)					;two page ends in a row: the end
	bpl.s	.page
.done
.start	move	#$2700,sr
	bra.w	CdLicenseScreen

CdTitleFrame						;One frame of the title: ne = Start pressed
	bsr.w	CdWaitFrame
	jsr	(orjoy).l
	btst	#7,d1					;Start?
	rts

CdSetVscroll						;plane A's vertical scroll = d5 (called just after a vblank)
	move.l	#VSRAM_W,(Vctrl).l
	move.w	d5,(Vdata).l
	rts

CdCreditsPage						;Print the page at a3 on the rows just below the screen (scroll d5); a3 = the next
									;page after it. mi: no page there (the text ran out)
	movem.l	d0-d4/d6/a0-a2,-(sp)
	move.w	d5,d6
	lsr.w	#3,d6
	addi.w	#$1C,d6
	andi.w	#$1F,d6					;d6 = the row
	moveq	#8,d3					;clear 9 rows
	move.w	d6,d4
.clr	move.w	d4,d0
	lsl.w	#7,d0					;128 bytes a row
	addi.w	#CdPlaneA,d0
	jsr	(Vmaddr).l
	moveq	#63,d1
.c	clr.w	(a0)
	dbf	d1,.c
	addq.w	#1,d4
	andi.w	#$1F,d4
	dbf	d3,.clr
	moveq	#31,d3					;at most 32 Strings
.str	cmpa.l	#CdCreditsTextEnd-4,a3
	bcc.w	.none
	move.w	(a3),d2					;length, counting itself
	cmpi.w	#2,d2
	blt.w	.none
	cmpi.w	#4,d2
	blt.s	.print
	cmpi.b	#$FF,2(a3)				;the page's end
	beq.s	.end
.print	move.w	d2,d0					;column $10 - length / 2
	lsr.w	#1,d0
	neg.w	d0
	addi.w	#$10,d0
	add.w	d0,d0
	move.w	d6,d1
	lsl.w	#7,d1
	add.w	d1,d0
	addi.w	#CdPlaneA,d0
	jsr	(Vmaddr).l
	lea	2(a3),a1				;the text
	move.w	d2,d1
	subq.w	#3,d1					;length - 2 characters
	bmi.s	.next
	lea	(CdFontMap).l,a2
.ch	moveq	#0,d0
	move.b	(a1)+,d0
	beq.s	.next					;0 ends the text
	bmi.s	.blank
	add.w	d0,d0
	move.w	0(a2,d0.w),d0			;BootFont's tile for it
	addi.w	#CdTitleTiles+1,d0
	move.w	d0,(a0)
	bra.s	.nc
.blank	clr.w	(a0)
.nc	dbf	d1,.ch
.next	adda.w	d2,a3
	addq.w	#1,d6
	andi.w	#$1F,d6
	dbf	d3,.str
.none	moveq	#-1,d0					;mi
	bra.s	.x
.end	adda.w	d2,a3					;past the end String
	moveq	#0,d0
.x	movem.l	(sp)+,d0-d4/d6/a0-a2
	rts

	endif

CdLicenseScreen						;The license page over the goalie, 10 s or a button, then a fade out
	move.l	#vb2,(VBint).l
	move.w	#7,(Map1col).w			;back to the cartridge's 128 x 32 layout
	move.w	#7,(Map2col).w
	move.w	#5,(Map3col).w
	move.w	#$C000,(VmMAP1).w
	move.w	#$A000,(VmMAP2).w
	move.w	#$F000,(VmMAP3).w
	jsr	(forceblack).l			;fade the title out first
	move	#$2700,sr
	if	LOADMUSIC
	pea	(CdLicensePage).l		;loadmusic: the title song steps on while the page is made
	jsr	(LmRun).l
	else
	bsr.w	CdLicensePage
	endif
	move.w	#$18,(palcount).w		;fade in
	move	#$2500,sr
	move.w	#$96,(seed).w			;$96 x 4 frames
.wait	moveq	#4,d0
	jsr	(waitx).l				;d1 = buttons
	tst.w	d1
	bne.s	.ex
	subq.w	#1,(seed).w
	bpl.s	.wait
.ex	jsr	(forceblack).l			;fade out
	move	#$2700,sr
	rts

CdLicensePage						;CdLicenseScreen: clear VRAM, the license page's tiles, colours (palfadenew) and names
	jsr	(setVram_0).l
	lea	(CdPageLicense).l,a3
	bsr.w	CdLoadPage
	move.w	#$C000,d6
	move.w	#256,d7
	moveq	#0,d1
	moveq	#28,d2
	bra.w	CdPageNames

	include	cdmods\screensdata94.asm
