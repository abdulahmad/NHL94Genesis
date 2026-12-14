;pausebanners mod: the two team banners (22 chars each, TeamBlockMap) are only drawn on the horizontal rink screens
;(pause, the penalty walk to the box, the intermission: SetHor, printscores1 .sbscreen), never in play. So in play their
;44 chars go to the rink (rinkArt.js room +44: ExtraChars moves down 44), and SetHor puts the banners in the vertical
;rink's chars past the horizontal rink's (rinkvrcset + IceRinkHorMap's tile count): chars that SetHor has just given up
;anyway, and that the rink load on the way back (ClrHor, setupice) writes again. Abdul 2026-12-14.
PbSetup								;after setupTeamBlocksMap in setupice: d4 = its end. Map words moved to the new
									;home, the old one freed: return d4 = basetileoffset as it was (ExtraChars)
	movem.l	d0-d2/a0-a1,-(sp)
	movea.l	#IceRinkHorMap,a0
	move.w	jimtilecount(a0),d0
	andi.w	#$7FFF,d0
	add.w	(rinkvrcset).w,d0		;new home: past the horizontal rink's chars
	move.w	d0,d1
	sub.w	(basetileoffset).w,d1	;how far the chars move
	movea.w	#(TeamBlockMap-M68K_RAM),a1
	moveq	#$2B,d2					;44 map words
.w	add.w	d1,(a1)+
	dbf	d2,.w
	move.w	(basetileoffset).w,d4
	move.w	d0,(basetileoffset).w
	movem.l	(sp)+,d0-d2/a0-a1
	rts
PbLoad								;in SetHor, after the horizontal rink's tiles: each team's 22 chars straight from
									;the ROM's TeamBlocks tiles (unpacked, 32 bytes each) to basetileoffset (+$16)
	movem.l	d0-d4/a0-a3,-(sp)
	move.w	(basetileoffset).w,d4
	if	EXPANSION
	jsr	(XsetupTeamBlocksMap).l	;(the league's banners: the same chars, map words written again the same)
	movem.l	(sp)+,d0-d4/a0-a3
	rts
	endif
	move.w	(HomeTeam).w,d3
	bsr.s	.team
	move.w	(VisTeam).w,d3
	bsr.s	.team
	movem.l	(sp)+,d0-d4/a0-a3
	rts
.team								;d3 = team, d4 = 1st char (advanced 22)
	movea.l	#Teamblocksmap,a2
	lea	jimtiles(a2),a3		;the tiles (read raw: packpics keeps TeamBlocks unpacked)
	adda.l	jimdata(a2),a2
	mulu.w	#$2C,d3
	lea	mapwords(a2,d3.w),a2	;the team's 22 map words
	moveq	#$15,d3
.c	move.w	(a2)+,d2
	andi.w	#$7FF,d2
	asl.w	#5,d2
	lea	0(a3,d2.w),a0
	moveq	#16,d0					;words
	move.w	d4,d1
	asl.w	#5,d1					;vram address
	jsr	(DoDMApro).l
	addq.w	#1,d4
	dbf	d3,.c
	rts
