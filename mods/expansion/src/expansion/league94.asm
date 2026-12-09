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

XCrowdIce	;dodmalist's end (it jumps here for its rts): a centre ice in the crowd's colours. The rink map draws its
		;centre ice (the home team's TeamGfxList picture, the 24 tiles before EASNcset) in palette line 2, the
		;home team's colours. A picture whose header's first byte is 1 (the port's romleague: an art/ice PNG in
		;the crowd's palette, the All-Star Game's) is drawn in line 1, the crowd's: each rink map row the list
		;just put on plane B has its cells of those 24 tiles written again with line 1. Header 0 (every other
		;centre ice): nothing (the native port: mods/crowdice.c, the same)
	btst	#sfhor,(sflags).w		;the scoreboard screen's rink: none of it
	bne.w	.x
	movem.l	d0-d7/a0-a5,-(sp)
	movea.l	#TeamGfxList,a2
	move.w	(HomeTeam).w,d0
	asl.w	#2,d0
	movea.l	0(a2,d0.w),a2
	cmpi.b	#1,(a2)					;in the crowd's colours?
	bne.w	.done
	movea.l	#Rinktilelist,a3		;a3-a4 / a5-d7: the two rinks' map words
	adda.l	jimdata(a3),a3
	move.w	(a3),d0
	mulu.w	2(a3),d0
	addq.l	#mapwords,a3
	lea	(a3,d0.l),a4
	adda.l	d0,a4					;(words: twice the cells)
	movea.l	#RevRinkTilelist,a5
	adda.l	jimdata(a5),a5
	move.w	(a5),d0
	mulu.w	2(a5),d0
	addq.l	#mapwords,a5
	move.l	a5,d7
	add.l	d0,d7
	add.l	d0,d7
	move.w	(EASNcset).w,d5			;d4-d5: the centre ice's tiles
	move.w	d5,d4
	subi.w	#$18,d4
	movea.w	#(DMAList-M68K_RAM),a1
.ent							;each entry of the list
	cmpa.l	(DMAlistend).w,a1
	bcc.w	.done
	movea.l	(a1),a2					;source
	move.w	4(a1),d3				;words
	move.w	6(a1),d2				;vram
	addq.w	#8,a1
	cmpa.l	a3,a2
	bcs.s	.rev
	cmpa.l	a4,a2
	bcs.s	.row
.rev
	cmpa.l	a5,a2
	bcs.w	.ent
	cmpa.l	d7,a2
	bcc.w	.ent
.row							;a rink map row: its centre ice cells
	subq.w	#1,d3
	bmi.w	.ent
.w
	move.w	(a2)+,d1
	move.w	d1,d6
	andi.w	#$7FF,d6
	cmp.w	d4,d6
	bcs.s	.nw
	cmp.w	d5,d6
	bcc.s	.nw
	andi.w	#$9FFF,d1				;line 1: the crowd's
	ori.w	#$2000,d1
	moveq	#0,d0
	move.w	d2,d0
	jsr	(Vmaddr).l				;(a0 = Vdata)
	move.w	d1,(a0)
.nw
	addq.w	#2,d2
	dbf	d3,.w
	bra.w	.ent
.done
	movem.l	(sp)+,d0-d7/a0-a5
.x
	rts

XLoadHomeTeamGfx	;LoadHomeTeamGfx when byte 0(a2) is 2 (ART_ICE_FULL, docs/CENTRE_ICE_ROM.md): uncompressed tiles
		;to the main centre block, then $6F0 and $7C0, then name-table patches. a2 = header; d4 = EASNcset on entry.
		movem.l	d0-d7/a0-a6,-(sp)
		movea.l	a2,a3
		move.w	d4,-(sp)				;EASNcset: restore d4 after load
		move.w	2(a3),d5			;nMain
		sub.w	d5,d4					;first main char = EASNcset - nMain
		move.w	4(a3),d6			;n6F0
		move.w	6(a3),d7			;n7C0
		move.w	8(a3),d3			;forward patch count
		lea	10(a3),a2			;tile bytes
		tst.w	d5
		beq.s	.f6
.main
		move.w	d5,d0
		move.w	d4,d1
		asl.w	#5,d1
		asl.w	#4,d0
		movem.l	d4-d7/a2-a3,-(sp)
		movea.l	a2,a0
		jsr	(DoDMApro).l
		movem.l	(sp)+,d4-d7/a2-a3
		move.w	d5,d0
		mulu.w	#$20,d0
		lea	(a2,d0.l),a2
.f6
		tst.w	d6
		beq.s	.f7
		move.w	d6,d0
		move.w	#$6F0,d1
		asl.w	#5,d1
		asl.w	#4,d0
		movem.l	d4-d7/a2-a3,-(sp)
		movea.l	a2,a0
		jsr	(DoDMApro).l
		movem.l	(sp)+,d4-d7/a2-a3
		move.w	d6,d0
		mulu.w	#$20,d0
		lea	(a2,d0.l),a2
.f7
		tst.w	d7
		beq.s	.patches
		move.w	d7,d0
		move.w	#$7C0,d1
		asl.w	#5,d1
		asl.w	#4,d0
		movem.l	d4-d7/a2-a3,-(sp)
		movea.l	a2,a0
		jsr	(DoDMApro).l
		movem.l	(sp)+,d4-d7/a2-a3
		move.w	d7,d0
		mulu.w	#$20,d0
		lea	(a2,d0.l),a2
.patches
		btst	#4,(sflags4).w		;reverse-angle rink: skip forward patches
		bne.s	.rev
		bsr.s	.icePatch
		bra.s	.out
.rev
		move.w	d3,d0
		asl.w	#2,d0
		adda.w	d0,a2
		move.w	(a2)+,d3
		bsr.s	.icePatch
.out
		move.w	(sp)+,d4				;EASNcset again for setupice
		movem.l	(sp)+,d0-d7/a0-a6
		move.w	(sp)+,d0
		rts
.icePatch						;d3 patches at (a2)+: vram word address, map word
		tst.w	d3
		beq.s	.ipx
.ip
		move.w	(a2)+,d0
		move.w	(a2)+,d1
		movem.l	d1/d3/a2,-(sp)
		jsr	(Vmaddr).l
		move.w	d1,(a0)
		movem.l	(sp)+,d1/d3/a2
		subq.w	#1,d3
		bne.s	.ip
.ipx
		rts
