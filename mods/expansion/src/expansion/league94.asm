;	The expansion build (EXPANSION=1, mods/expansion/README.md): the cartridge's code with a roster set's league, every team's
;	tables and art in league.bin (the port's tools/romleague.c) at $100000. The cartridge's first 1 MB keeps every
;	address: each routine below is reached from a same-size jmp or jsr put in the cartridge's code in place.

XsetupTeamBlocksMap	;setupTeamBlocksMap: the home and visitor teams' 22 banner chars each, straight from the ROM tiles
	;(LgTeamblocksmap's, unpacked) to basetileoffset and basetileoffset+$16; their map words at TeamBlockMap. Nothing
	;else loaded (the cartridge loaded all its teams' tiles past them). d4 = 1st char; returns d4 = basetileoffset+$2C
	move.w	d4,(basetileoffset).w
	movea.w	#(TeamBlockMap-M68K_RAM),a1
	move.w	(HomeTeam).w,d0
	move.w	d4,d1
	bsr.s	XTeamBlockChars
	move.w	(VisTeam).w,d0
	move.w	(basetileoffset).w,d1
	addi.w	#$16,d1
	bsr.s	XTeamBlockChars
	move.w	(basetileoffset).w,d4
	addi.w	#$2C,d4
	rts

XTeamBlockChars	;Team d0's 22 banner chars to vram char d1 (DoDMApro, a char at a time from the ROM), their map words
	;(the map's flip and palette bits, priority) at (a1)+
	movea.l	#LgBlockRow,a2
	clr.w	d2
	move.b	(a2,d0.w),d2			;its row pair in the map
	mulu.w	#$2C,d2
	movea.l	#LgTeamblocksmap,a3
	movea.l	a3,a2
	adda.l	jimdata(a2),a2
	lea	4(a2,d2.l),a2				;its 22 map words
	moveq	#$15,d3
.char
	move.w	(a2)+,d2
	move.w	d2,d0
	andi.w	#$7800,d0
	or.w	d1,d0
	ori.w	#$8000,d0
	move.w	d0,(a1)+
	andi.l	#$7FF,d2
	asl.l	#5,d2
	lea	jimtilecount+2(a3,d2.l),a0	;its tile
	movem.l	d1/d3/a1-a3,-(sp)
	asl.w	#5,d1
	moveq	#$10,d0
	jsr	(DoDMApro).l
	movem.l	(sp)+,d1/d3/a1-a3
	addq.w	#1,d1
	dbf	d3,.char
	rts

XPlayoffBlockMap	;PlayoffScreen_doteam: a1 = LgTeamblocksmap, d1 (team * 2) its row pair * 2 (LgBlockRow)
	movea.l	#LgBlockRow,a1
	lsr.w	#1,d1
	move.b	(a1,d1.w),d1
	andi.w	#$FF,d1
	add.w	d1,d1
	movea.l	#LgTeamblocksmap,a1
	rts

XDrawTeamBitmap	;DrawTeamBitmap: team d1's setup screen banner, its 22 tiles (LgBannerTiles) to char d4 (char 2: as they
	;are; else the visitors', colours 1-2 and 3-4 swapped as LoadSetupTiles' second set), drawn by LgBannerSlotMap
	move.w	d1,d0
	add.w	d0,d0
	add.w	d0,d0
	movea.l	#LgBannerTiles,a0
	movea.l	(a0,d0.w),a0
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	d4,d1
	asl.w	#5,d1
	move.w	#$16*16,d0
	cmpi.w	#2,d4
	bne.s	.remap
	jsr	(DoDMApro).l
	bra.s	.drawn
.remap
	lea	XSetupRemap(pc),a1
	jsr	(remap).l
.drawn
	movem.l	(sp)+,d0-d7/a0-a6
	movea.l	#TeamBitmaps,a0
	adda.l	(a0),a0					;the palette
	movea.l	#LgBannerSlotMap,a1
	movea.w	#null,a2
	clr.w	d0
	clr.w	d1
	move.w	(a1),d2
	moveq	#2,d3
	moveq	#0,d5
	jmp	(dobitmap).l
XSetupRemap	dc.l	$03412567,$89ABCDEF	;(LoadSetupTiles' remap: colours 1-2 and 3-4 swapped)

XCrowdRecord	;CrowdRecordIO: d0 (team d1 * 16) to team d1's crowd record in save RAM
	cmpi.w	#CartTeams,d1
	bcc.s	.past
	addi.l	#CrowdRecBase,d0
	rts
.past
	addi.l	#XCrowdRecBase-CartTeams*CrowdRecBytes,d0
	rts

XNextCrowdRecord	;records94: d0 on to the next team's crowd record
	addi.l	#CrowdRecBytes,d0
	cmpi.l	#CrowdRecEnd,d0
	bne.s	.0
	move.l	#XCrowdRecBase,d0
.0
	rts

XPrintOptTeamName	;PrintOptTeamName: print team d3's Team line name (LgOptionTeamNames)
	movea.l	#LgOptionTeamNames,a1
	asl.w	#2,d3
	movea.l	(a1,d3.w),a1
	jmp	(print).l
