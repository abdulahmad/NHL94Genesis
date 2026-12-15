;	mods/scorebox92: NHL 92's score box in NHL 94. The cartridge's squared frame stays (8 x 5 at x $17, y $17); inside it the
;	team logos take the place of the names: the visitors' at columns $18-$19, the home team's at $1C-$1D, rows $18-$19,
;	each team's score under its logo on row $1A.
;	Each logo is 4 tiles (16 x 16), made at build by scoreBox92.js from the league's logos: the home team's drawn in its
;	home colours (palette line 2), the visitors' in their away colours (line 3), a tile taking the crowd's line 1 or the
;	rink's line 0 where those draw it better.
;	The logos' 8 tiles live at VRAM tile Sb92Chars ($6D8-$6DF, VRAM $DB00-$DBFF). Plane B ends at $D000 and the
;	sprite table starts at $DC00. The full-circle crest copies displaced rink tiles to $69C-$6D7 ($D380-$DAFF);
;	the logos stay at $6D8, past that copy and past the penalty-box men at $680-$69B. They are not put after the team blocks:
;	that would push ExtraChars up, and the face-off close-up (FaceOffMap + FaceOffSprites from ExtraChars) already
;	runs to tile $5FF, the last before plane B, so its last tiles would land in plane B and show as garbage.
;	Sb92Draw DMAs the current teams' tiles each time it draws the box, so a highlight from another game (StartHL2
;	changes HomeTeam / VisTeam) and any screen that used that VRAM in between still get the right logos.

	include	..\output\obj\scorebox92.inc

Sb92Chars	equ	$6D8					;VRAM tile of the home logo; the visitors' at +4

Sb92Load							;the two teams' logo tiles (current HomeTeam / VisTeam) to Sb92Chars
	movem.l	d0-d2/a0,-(sp)
	move.w	(HomeTeam).w,d0
	moveq	#0,d1					;home: its home logo
	move.w	#Sb92Chars,d2
	bsr.s	Sb92Logo
	move.w	(VisTeam).w,d0
	moveq	#1,d1					;visitors: their away logo
	move.w	#Sb92Chars+4,d2
	bsr.s	Sb92Logo
	if	SB92COL
	jsr	(Sb92ColOn).l			;the logos' own colours on their rows (mods/scorebox92colours)
	endif
	movem.l	(sp)+,d0-d2/a0
	rts

Sb92Logo							;d0 = team, d1 = 0 home / 1 away, d2 = VRAM tile: its logo's 4 tiles there
	if	PCSPR
	bra.w	Sb92Pcs
	else
	bsr.s	Sb92Team
	lea	16(a0),a0					;the home logo's tiles
	tst.w	d1
	beq.s	.h
	lea	128(a0),a0					;the away logo's
.h	move.w	d2,d1
	lsl.w	#5,d1
	moveq	#64,d0					;words
	jmp	(DoDMApro).l
	endif

Sb92Team							;d0 = team number -> a0 = its record (Sb92Data); a team past the table: the first's
	cmpi.w	#Sb92Count,d0
	blo.s	.0
	moveq	#0,d0
.0
	mulu.w	#Sb92Size,d0
	movea.l	#Sb92Data,a0
	adda.l	d0,a0
	rts

Sb92Draw							;printscores1, after the score box's frame: the two logos and the scores (in place
									;of the names and scores the cartridge prints)
	movem.l	d0-d4/a0-a2,-(sp)
	move.w	(disflags).w,-(sp)
	bset	#dfng,(disflags).w
	clr.w	(printm).w				;map 1
	bsr.w	Sb92Load				;the logos' tiles, for the teams on the ice now
	move.w	#Sb92Chars,d3			;the home logo's first tile
	move.w	(VisTeam).w,d0			;visitors on the left: their away logo, tiles d3 + 4
	bsr.s	Sb92Team
	lea	8(a0),a1					;its attributes
	move.w	d3,d4
	addq.w	#4,d4
	moveq	#$18,d0
	bsr.s	.logo
	move.w	(HomeTeam).w,d0			;home on the right: its home logo, tiles d3
	bsr.s	Sb92Team
	movea.l	a0,a1
	move.w	d3,d4
	moveq	#$1C,d0
	bsr.s	.logo
	move.w	(sp)+,(disflags).w
	move.w	#$8000,(printa).w		;(as String CC_Font1Pri: palette 0, priority)
	move.w	#$1A,(printy).w
	move.w	#$18,(printx).w
	movea.w	#(awtmstruct-M68K_RAM),a2
	bsr.s	.score
	move.w	#$1A,(printy).w
	move.w	#$1C,(printx).w
	movea.w	#(tmstruct-M68K_RAM),a2
	bsr.s	.score
	movem.l	(sp)+,d0-d4/a0-a2
	rts
.score								;team a2's score, 2 digits, at printx / printy
	move.w	tmscore(a2),d0
	moveq	#2,d1
	jsr	(PushNumberWidth).l
	jmp	(print).l
.logo								;d0 = column, d4 = first tile, a1 = the 4 attribute words (rows $18-$19)
	move.w	d0,(printx).w
	move.w	#$18,(printy).w
	bsr.s	.row
	addq.w	#1,(printy).w
.row
	jsr	(xyVmMap).l				;a0 = the VDP's data port
	moveq	#1,d1
.cell
	move.w	(a1)+,d2
	or.w	d4,d2
	move.w	d2,(a0)
	addq.w	#1,d4
	dbf	d1,.cell
	rts

	if	PCSPR
;	With the PC sprites mod (pcsprites) the team's palette lines hold its jersey template's 16 colours, not the team's own
;	colours the logo was drawn in (Florida's came out red and pink, Abdul 2026-12-14). So a tile on the team's line (2 or
;	3: attribute bit 14) has each pixel mapped through that jersey's slot table (PcsLutOf: team colour -> the template's
;	nearest, the table the centre ice crest is drawn through) into a buffer on the stack, and the buffer is DMAed (the
;	cartridge's DoDMApro copies at once). Tiles on the crowd's or the rink's line go as they are.
Sb92Pcs								;d0 = team, d1 = 0 home / 1 away, d2 = VRAM tile. Keeps d2, uses d0-d1 / a0
	movem.l	d2-d6/a1-a2/a4,-(sp)
	lea	-128(sp),sp
	move.w	d0,d5
	bsr.w	Sb92Team				;a0 = its record
	move.w	d5,d0					;(the team again: Sb92Team spends d0)
	movea.l	a0,a1					;its home attributes
	lea	16(a0),a0					;its home tiles
	tst.w	d1
	beq.s	.h
	addq.l	#8,a1
	lea	128(a0),a0
.h	jsr	(PcsRomIn).l			;(the slot tables may sit past 2 MB)
	jsr	(PcsLutOf).l			;a4 = the jersey's slot table
	movea.l	sp,a2
	moveq	#3,d3					;4 tiles
.t	moveq	#31,d4					;32 bytes
	btst	#6,(a1)					;attribute bit 14: line 2 or 3, the team's
	addq.l	#2,a1
	bne.s	.m
.c	move.b	(a0)+,(a2)+
	dbf	d4,.c
	bra.s	.n
.m	moveq	#0,d5
	move.b	(a0)+,d5
	move.w	d5,d6
	lsr.w	#4,d6
	move.b	0(a4,d6.w),d6			;the left pixel
	lsl.b	#4,d6
	andi.w	#$F,d5
	or.b	0(a4,d5.w),d6			;the right
	move.b	d6,(a2)+
	dbf	d4,.m
.n	dbf	d3,.t
	jsr	(PcsRomOut).l
	movea.l	sp,a0
	move.w	d2,d1
	lsl.w	#5,d1
	moveq	#64,d0					;words
	jsr	(DoDMApro).l
	lea	128(sp),sp
	movem.l	(sp)+,d2-d6/a1-a2/a4
	rts
	endif

	even
Sb92Data
	incbin	..\output\obj\scorebox92.bin
	even
