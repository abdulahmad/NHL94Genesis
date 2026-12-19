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
	cmpi.b	#2,(a2)					;full circle: keep its patches, and the rink tiles it displaced
	bne.s	.kind
	bsr.w	XIceRows
	bra.w	.done
.kind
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

XIceFirst	equ	PALflag+$9A0		;first rink char a full crest overwrites past the 24-tile hole
XIceExtra	equ	PALflag+$9A2		;how many of those chars were copied to XIceHold
XIceHold	equ	$69C			;char of that copy ($D380). Penalty-box men are $680-$69B
					;and the score-box logos are $6D8-$6DF, so the copy is the
					;60 chars between them. 32-column play's sprite table is 64
					;entries at $DC00 (chars $6E0-$6EF); char $6F0 is the next tile.
XIceHoldMax	equ	$3C			;$6D8 - $69C. A full crest's extra tiles stay under 41.
XIceNib		equ	PALflag+$6F0		;pcsprites PcsNibH: stock home slot to the jersey actually in CRAM line 2

XIceLe	;little-endian word at (a2)+ into d0. romleague stores the crest counts and the map patches
		;this way (docs/CENTRE_ICE_ROM.md). move.w would read them backwards. Clobbers d1.
	moveq	#0,d0
	move.b	(a2)+,d0
	andi.l	#$FF,d0
	moveq	#0,d1
	move.b	(a2)+,d1
	andi.l	#$FF,d1
	lsl.w	#8,d1
	or.w	d1,d0
	rts

XLoadHomeTeamGfx	;LoadHomeTeamGfx when byte 0(a2) is 2 (ART_ICE_FULL, docs/CENTRE_ICE_ROM.md): uncompressed tiles
		;to the main centre block, then $6F0 and $7C0, then name-table patches. a2 = header; d4 = EASNcset on entry.
		movem.l	d0-d7/a0-a6,-(sp)
		movea.l	a2,a3
		move.w	d4,-(sp)				;EASNcset: restore d4 after load
		lea	2(a3),a2
		bsr.w	XIceLe
		move.w	d0,d5				;nMain
		bsr.w	XIceLe
		move.w	d0,d6				;n6F0
		bsr.w	XIceLe
		move.w	d0,d7				;n7C0
		bsr.w	XIceLe
		move.w	d0,d3				;forward patch count
		lea	10(a3),a2			;tile bytes
		bsr.w	XIceFree
		if	PCSPR
		jsr	(PcsRomIn).l			;the full path never enters PcsHomeGfx, which is where the
		jsr	(PcsBenchFixHold).l		;bench tiles get each team's slots (after XIceFree: a bench
		jsr	(PcsRomOut).l			;tile the crest overwrites is redone at its XIceHold copy)
		endif
		sub.w	d5,d4				;first main char = EASNcset - nMain
		tst.w	d5
		beq.s	.f6
.main
		move.w	d5,d0
		move.w	d4,d1
		asl.w	#5,d1
		asl.w	#4,d0
		movem.l	d4-d7/a2-a3,-(sp)
		movea.l	a2,a0
		bsr.w	XIceDma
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
		bsr.w	XIceDma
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
		btst	#1,1(a3)			;header bit 1: the $7C0 tiles are the rink line's (line 0),
		beq.s	.f7home				;never through the jersey's slot table
		jsr	(DoDMApro).l
		bra.s	.f7done
.f7home
		bsr.w	XIceDma
.f7done
		movem.l	(sp)+,d4-d7/a2-a3
		move.w	d7,d0
		mulu.w	#$20,d0
		lea	(a2,d0.l),a2
.patches
		btst	#4,(sflags4).w		;reverse-angle rink: skip forward patches
		bne.s	.rev
		bsr.w	XIcePatch
		bra.s	.out
.rev
		move.w	d3,d0
		asl.w	#2,d0
		adda.w	d0,a2
		bsr.w	XIceLe
		move.w	d0,d3
		bsr.w	XIcePatch
.out
		move.w	(sp)+,d4				;EASNcset again for setupice
		movem.l	(sp)+,d0-d7/a0-a6
		move.w	(sp)+,d0
		rts
XIcePatch						;d3 patches at (a2)+: little-endian vram address, map word. a3 = header.
		bsr.w	XIceLine
		tst.w	d3
		beq.s	.ipx
.ip
		bsr.w	XIceLe
		move.w	d0,-(sp)
		bsr.w	XIceLe
		move.w	d0,d1
		move.w	(sp)+,d0
		bsr.w	XIcePut
		subq.w	#1,d3
		bne.s	.ip
.ipx
		rts
XIceLine	;d6 = the crest's palette line bits: line 2 (the home jersey in CRAM), line 1 for a crowd crest. a3 = header.
		move.w	#$4000,d6
		btst	#0,1(a3)
		beq.s	.ln
		move.w	#$2000,d6
.ln
		rts
XIcePut	;one patch: d0 = romleague's vram address (the rink map's row), d1 = map word; d6 = line bits, a3 = header.
		;Keeps d3/d6/a2/a3.
		btst	#1,1(a3)			;header bit 1: cells romleague put on line 0 (the rink's
		beq.s	.home				;colours: the red line through a crest whose jersey has no
		move.w	d1,d2				;red) keep it
		andi.w	#$6000,d2
		beq.s	.kept
.home
		andi.w	#$9FFF,d1			;drop the cell's old line. The 24 centre cells are already
		or.w	d6,d1				;line 2; the ring around them is line 0 (the ice). The tiles
								;are indexed for the home palette, not the ice.
.kept
		move.w	d0,d2				;romleague's address uses the rink map's row, and plane B is
		sub.w	(VmMAP2).w,d2			;only 32 rows (updatescroll puts map row y on plane row y&$1F).
		bmi.s	.abs				;An address past the plane lands in the tiles and the sprites.
		cmpi.w	#$1000,d2
		bcs.s	.abs
		move.w	d2,d0
		andi.w	#$7F,d0
		lsr.w	#7,d2
		andi.w	#$1F,d2
		lsl.w	#7,d2
		or.w	d2,d0
		add.w	(VmMAP2).w,d0
.abs
		movem.l	d1/d3/a2,-(sp)
		move.w	(disflags).w,-(sp)		;(dfng: a line interrupt that writes the VDP, as scorebox92colours'
		bset	#dfng,(disflags).w		;Sb92HInt, waits until the cell is written)
		jsr	(Vmaddr).l
		move.w	d1,(a0)
		move.w	(sp)+,(disflags).w
		movem.l	(sp)+,d1/d3/a2
		rts
XIcePatchRow	;the patches of rink map row d5 only (d4 = 0 the forward rink, 1 the reverse-angle one), after the
		;scroll code has just copied that row from the ROM onto plane B. Plane B holds 32 of the rink's rows
		;(row y on plane row y&$1F): writing every patch after every copy put the crest over the end zones,
		;whose rows share those plane rows. a6 = header. Keeps a1/a3-a6/d7.
		movem.l	d0-d6/a0/a2-a3,-(sp)
		movea.l	a6,a3
		lea	2(a3),a2
		bsr.w	XIceLe
		move.w	d0,d6
		bsr.w	XIceLe
		add.w	d0,d6
		bsr.w	XIceLe
		add.w	d0,d6
		bsr.w	XIceLe
		move.w	d0,d3				;forward patches
		lea	10(a3),a2
		mulu.w	#$20,d6
		adda.l	d6,a2
		tst.w	d4
		beq.s	.go
		move.w	d3,d0
		asl.w	#2,d0
		adda.w	d0,a2
		bsr.w	XIceLe
		move.w	d0,d3				;reverse-angle patches
.go
		bsr.w	XIceLine
		tst.w	d3
		beq.s	.x
.p
		bsr.w	XIceLe
		move.w	d0,-(sp)
		bsr.w	XIceLe
		move.w	d0,d1
		move.w	(sp)+,d0
		move.w	d0,d2
		sub.w	(VmMAP2).w,d2
		lsr.w	#7,d2				;the patch's rink map row
		cmp.w	d5,d2
		bne.s	.n
		bsr.w	XIcePut
.n
		subq.w	#1,d3
		bne.s	.p
.x
		movem.l	(sp)+,d0-d6/a0/a2-a3
		rts

XIceDma	;a0 = crest tiles, d0 = words, d1 = vram address. Plain DMA, or through the home jersey's slot
		;table when the PC sprites are in. The tiles are the stock home order (the indexed PNG's own
		;0-15, colours.csv home). That is CRAM line 2 with the sprites off. A base template and an SSF2
		;template each put a different order in line 2 (PcsSetColors); PcsNib is that jersey's table,
		;home or the one the selector picked. A crowd crest stays in line 1's order. a3 = the header.
	if	PCSPR
	btst	#0,1(a3)
	bne.s	.plain
	movem.l	d0-d2/a0-a1,-(sp)
	jsr	(PcsRomIn).l
	move.w	(HomeTeam).w,d0
	moveq	#0,d1
	movea.w	#(XIceNib-M68K_RAM),a1
	jsr	(PcsNib).l
	jsr	(PcsRomOut).l
	movem.l	(sp)+,d0-d2/a0-a1
	movea.w	#(XIceNib-M68K_RAM),a1
	jsr	(remap).l
	rts
.plain
	endif
	jmp	(DoDMApro).l

XIceRows	;after dodmalist, for a full-circle crest (a2 = its header). The scroll code copies rink rows from
		;the ROM, which still names the old tiles. Write the crest's patches again, and point any cell
		;that still names a tile the crest overwrote at the copy at char XIceHold.
	movea.l	a2,a6
	movea.l	#Rinktilelist,a3
	adda.l	jimdata(a3),a3
	move.w	(a3),d0
	mulu.w	2(a3),d0
	addq.l	#mapwords,a3
	lea	(a3,d0.l),a4
	adda.l	d0,a4
	movea.l	#RevRinkTilelist,a5
	adda.l	jimdata(a5),a5
	move.w	(a5),d0
	mulu.w	2(a5),d0
	addq.l	#mapwords,a5
	move.l	a5,d7
	add.l	d0,d7
	add.l	d0,d7
	movea.w	#(DMAList-M68K_RAM),a1
.ent
	cmpa.l	(DMAlistend).w,a1
	bcc.w	.patched
	movea.l	(a1),a2
	move.w	4(a1),d3
	move.w	6(a1),d2
	addq.w	#8,a1
	cmpa.l	a3,a2
	bcs.s	.rev
	cmpa.l	a4,a2
	bcs.s	.fwd
.rev
	cmpa.l	a5,a2
	bcs.w	.ent
	cmpa.l	d7,a2
	bcc.w	.ent
	moveq	#1,d4				;the reverse-angle rink's row: (a2 - a5) / (2 * width)
	move.l	a2,d5
	sub.l	a5,d5
	move.w	-4(a5),d0
	bra.s	.rown
.fwd
	moveq	#0,d4
	move.l	a2,d5
	sub.l	a3,d5
	move.w	-4(a3),d0
.rown
	add.w	d0,d0
	divu.w	d0,d5				;(the map row this entry copied)
.row
	subq.w	#1,d3
	bmi.s	.pr
	tst.w	(XIceExtra).w
	beq.s	.pr
.w
	move.w	(a2)+,d1
	move.w	d1,d6
	andi.w	#$7FF,d6
	sub.w	(XIceFirst).w,d6
	bmi.s	.nw
	cmp.w	(XIceExtra).w,d6
	bcc.s	.nw
	addi.w	#XIceHold,d6
	andi.w	#$F800,d1
	or.w	d6,d1
	move.w	d2,d0
	movem.l	d1/d3/a2,-(sp)
	jsr	(Vmaddr).l
	move.w	d1,(a0)
	movem.l	(sp)+,d1/d3/a2
.nw
	addq.w	#2,d2
	dbf	d3,.w
.pr
	bsr.w	XIcePatchRow			;then the row's crest cells written again (only its own: see XIcePatchRow)
	bra.w	.ent
.patched
	rts

XIceIcon	;ShowReplayIcon's end (it jumps here for its dobitmap): the replay icon is the rink map's 8 x 4 cells at
		;column $20, row $55, drawn at printx/printy 2,2. A full-circle crest overwrote some of the chars
		;those cells name: name the copies at XIceHold instead (the native port: mods/icefull.c ice_full_icon)
	jsr	(dobitmap).l
	movem.l	d0-d7/a0-a2,-(sp)
	tst.w	(XIceExtra).w
	beq.w	.out
	movea.l	#TeamGfxList,a2
	move.w	(HomeTeam).w,d0
	asl.w	#2,d0
	movea.l	0(a2,d0.w),a2
	cmpi.b	#2,(a2)					;XIceExtra is only this game's when the home crest is a full circle
	bne.w	.out
	move.w	(disflags).w,-(sp)
	bset	#dfng,(disflags).w
	move.w	(printy).w,-(sp)
	movea.l	#Rinktilelist,a1
	btst	#4,(sflags4).w			;the same map ShowReplayIcon drew from
	beq.s	.0
	movea.l	#RevRinkTilelist,a1
.0
	adda.l	jimdata(a1),a1
	move.w	(printa).w,d5
	andi.w	#$F800,d5
	moveq	#$55,d6
	moveq	#3,d2
.row
	jsr	(xyVmMap).l
	move.w	d6,d0
	mulu.w	(a1),d0
	addi.w	#$20,d0
	add.w	d0,d0
	moveq	#7,d1
.c
	move.w	4(a1,d0.w),d3
	add.w	(rinkvrcset).w,d3
	move.w	d3,d4
	andi.w	#$7FF,d4
	sub.w	(XIceFirst).w,d4
	bmi.s	.k
	cmp.w	(XIceExtra).w,d4
	bcc.s	.k
	addi.w	#XIceHold,d4
	andi.w	#$F800,d3
	or.w	d4,d3
.k
	eor.w	d5,d3
	move.w	d3,(a0)
	addq.w	#2,d0
	dbf	d1,.c
	addq.w	#1,(printy).w
	addq.w	#1,d6
	dbf	d2,.row
	move.w	(sp)+,(printy).w
	move.w	(sp)+,(disflags).w
.out
	movem.l	(sp)+,d0-d7/a0-a2
	rts

XIceFree	;make the crest's VRAM actually spare. d4 = EASNcset, d5 = nMain, d6 = n6F0. Keeps d3-d7/a2-a3/d4/d5.
		;Play is 32 columns, so the sprite table is 64 entries: $DC00 through $DDFF. Char $6F0
		;($DE00) is the next tile, and the crest's 16 tiles fill $DE00-$DFFF up to plane A.
		;Tiles past the rink's own 24-tile hole are still used by the rink map, so copy them to
		;char XIceHold first (60 tiles, between the penalty-box men and the score-box logos).
	clr.w	(XIceExtra).w
	move.w	d5,d0
	subi.w	#$18,d0				;tiles past the hole the crest will overwrite
	ble.s	.x
	cmpi.w	#XIceHoldMax,d0
	bls.s	.n
	move.w	#XIceHoldMax,d0
.n
	move.w	d4,d2
	sub.w	d5,d2				;first char the crest takes
	move.w	d2,(XIceFirst).w
	move.w	d0,(XIceExtra).w
	mulu.w	#$20,d2
	movea.l	#Rinktiles+2,a0
	btst	#4,(sflags4).w			;a reverse-angle replay's rink: its own tiles (setupice loaded those)
	beq.s	.f
	movea.l	#RevRinkTiles+2,a0
.f
	adda.l	d2,a0
	move.w	#XIceHold,d1
	asl.w	#5,d1				;char XIceHold
	asl.w	#4,d0				;words
	movem.l	d3-d7/a2-a3,-(sp)
	jsr	(DoDMApro).l
	movem.l	(sp)+,d3-d7/a2-a3
.x
	rts
