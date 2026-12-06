;	The 94 look for the season screens: the EA SPORTS background of the matchups and playoff screens,
;	a framed title box and a framed panel behind the text, the 94 frame and fonts.
;	Palette lines: 0 = the background's first line (black, greys, white, yellow, cyan, blues: fonts,
;	frames, titles), 1 = its second line (team blocks); 2 and 3 are left to the screen (logos).

SeasonBackdrop	;Load the frame tiles and the background (tiles and palette) at d4 and draw map 2: the background,
	;the title box and the panel (d0 = x, d1 = y, d2 = width, d3 = height; width 0 = no panel).
	;d4 = next free char
	movem.l	d0-d3/d5/a0-a3,-(sp)
	movem.w	d0-d3,(seasonpanel).w
	movea.l	#FramerMap+8,a2			;the 94 frame
	move.l	#FramerMap,(framermapptr).l
	move.w	d4,(framercset).w
	jsr	(DecompressGraphicsPlain).l
	move.w	d4,(seasonbgchars).w
	movea.l	#EASportsBGMap,a0
	movea.l	a0,a1
	movea.l	a0,a2
	adda.l	(a2)+,a0
	adda.l	(a2)+,a1
	jsr	(printz).l
	String	-TXMAP2,0,0,0
	clr.w	d0
	clr.w	d1
	moveq	#$28,d2
	moveq	#$1C,d3
	moveq	#3,d5					;palette lines 0 and 1
	jsr	(dobitmap).l			;d4 = past the background tiles
	bsr.w	SeasonFrames
	movem.l	(sp)+,d0-d3/d5/a0-a3
	rts

SeasonRedraw	;Draw map 2 again (background, title box, panel) with the tiles already loaded
	movem.l	d0-d5/a0-a3,-(sp)
	move.w	(seasonbgchars).w,d4
	movea.l	#EASportsBGMap,a1
	adda.l	4(a1),a1
	movea.l	#ZeroLong,a2
	jsr	(printz).l
	String	-TXMAP2,0,0,0
	clr.w	d0
	clr.w	d1
	moveq	#$28,d2
	moveq	#$1C,d3
	moveq	#0,d5
	jsr	(dobitmap).l
	bsr.w	SeasonFrames
	movem.l	(sp)+,d0-d5/a0-a3
	rts

SeasonFrames	;The title box (rows 0-4) and the panel in seasonpanel, on map 2
	jsr	(printz).l
	String	-TXMAP2,1,0,0
	moveq	#$26,d0
	moveq	#5,d1
	jsr	(Framer).l
	tst.w	(seasonpanel+4).w
	beq.w	.x
	jsr	(printz).l
	String	-TXMAP2,0,0,0
	movem.w	(seasonpanel).w,d0-d3
	move.w	d0,(printx).w
	move.w	d1,(printy).w
	move.w	d2,d0
	move.w	d3,d1
	jsr	(Framer).l
.x
	rts

SeasonBackdropWin	;SeasonBackdrop for the screens that draw in the window plane (map 3): the background, title box and
	;panel go in the window, rows d5-d6 are left clear for the list on map 2 (d5 < 0: no gap), and the
	;backdrop colour is black, so text over the panel and the list keep a black ground. d4 = next free char
	movem.l	d0-d3/d5-d6/a0-a3,-(sp)
	movem.w	d0-d3,(seasonpanel).w
	movem.w	d5-d6,(seasongap).w
	movea.l	#FramerMap+8,a2
	move.l	#FramerMap,(framermapptr).l
	move.w	d4,(framercset).w
	jsr	(DecompressGraphicsPlain).l
	move.w	d4,(seasonbgchars).w
	movea.l	#EASportsBGMap,a0
	movea.l	a0,a1
	movea.l	a0,a2
	adda.l	(a2)+,a0
	adda.l	(a2)+,a1
	jsr	(printz).l
	String	-TXMAP3,0,0,0
	clr.w	d0
	clr.w	d1
	moveq	#$28,d2
	moveq	#$1C,d3
	moveq	#3,d5
	jsr	(dobitmap).l
	move.w	#$0A00,(palfadenew).w	;backdrop = the background's main blue: text cells and the list rows blend in
	bsr.w	SeasonFramesWin
	movem.l	(sp)+,d0-d3/d5-d6/a0-a3
	rts

SeasonFramesWin	;Title box, panel and list gap in the window plane
	jsr	(printz).l
	String	-TXMAP3,1,0,0
	moveq	#$26,d0
	moveq	#5,d1
	jsr	(Framer).l
	tst.w	(seasonpanel+4).w
	beq.w	.gap
	jsr	(printz).l
	String	-TXMAP3,0,0,0
	movem.w	(seasonpanel).w,d0-d3
	move.w	d0,(printx).w
	move.w	d1,(printy).w
	move.w	d2,d0
	move.w	d3,d1
	jsr	(Framer).l
.gap
	tst.w	(seasongap).w
	bmi.w	.x
	jsr	(printz).l
	String	-TXMAP3,1,0,0
	move.w	(seasongap).w,(printy).w
	moveq	#$26,d0
	move.w	(seasongap+2).w,d1
	sub.w	(seasongap).w,d1
	addq.w	#1,d1
	clr.w	d2						;char 0: clear, the list on map 2 shows through
	jsr	(eraser).l
.x
	rts

SeasonReadJoy3	;ReadJoy3 with the 4 way adaptor; without it nothing (PadRaw3 stays 0, which reads as every button)
	tst.w	(FourWayPlay).w
	beq.s	SeasonNoPad
	jmp	(ReadJoy3).l
SeasonReadJoy4	;ReadJoy4 with the 4 way adaptor; without it nothing
	tst.w	(FourWayPlay).w
	beq.s	SeasonNoPad
	jmp	(ReadJoy4).l
SeasonNoPad	;No pad: d0-d3 = 0
	moveq	#0,d0
	moveq	#0,d1
	moveq	#0,d2
	moveq	#0,d3
	rts

GMCutoutMap	;The GM Decision picture (mods/season/seasonGMCutout.js), last so no branch has to reach past it
	incbin	..\Extracted\NHL94\Season\GMCutoutMap.map.jim
	even
