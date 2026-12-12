;	The organ mod's stream readers. Its streams (organ94.asm, an includeHigh file) are laid after every other
;	mod, so with big mods (expansion and season) they pass 2 MB. Past 2 MB the cartridge holds both ROM and the
;	backup RAM: the Sega mapper register $A130F1 picks one (bit 0 set: backup RAM at $200000). The savemap mod
;	keeps the ROM mapped except while the save code works (SramWanted), and VBlank always runs with the ROM. These
;	readers map the ROM for the read anyway (MapRomWanted + 1) and put back the save RAM only when the main code
;	wants it and no other reader does. On a 1.5 or 2 MB ROM (header ROM end below $200000) nothing touches the mapper.
OrganMapper	equ	$A130F1		;Sega mapper: bit 0 = backup RAM at $200000, bit 1 = write protect
OrganRomEnd	equ	$1A4		;header: ROM end address (tools/fixrom.js)
MapRomWanted	=	lognametext	;byte: readers of the ROM past 2 MB at work (savemap94.asm)
SramWanted	=	lognametext+2	;byte: save RAM users at work (savemap94.asm)
OrganMapBack	;the end of a read: MapRomWanted - 1, and the save RAM back if the main code wants it and no other
		;reader wants the ROM. Keeps every register
	subq.b	#1,(MapRomWanted).w
	bne.s	.r
	tst.b	(SramWanted).w
	beq.s	.r
	move.b	#1,(OrganMapper).l
.r	rts
OrganTracks	;p_music_vblank's track loop (a5 = the first slot, d7 = NumSlots-1): ProcessOneMusicTrack for each slot,
		;with the ROM mapped at $200000 once around the loop (it was once per track: 8 mappings a frame)
	cmpi.l	#$200000,(OrganRomEnd).w
	blo.s	.loop				;ROM of 2 MB or less: no mapper
	addq.b	#1,(MapRomWanted).w
	move.b	#0,(OrganMapper).l	;ROM at $200000-$3FFFFF
	if	PCSPR
	jsr	(PcsWinRe).l		;the SSF2 windows again (pcs94.asm PcsMapRom: Genesis Plus GX 1.7.4)
	endif
.mloop
	jsr	(ProcessOneMusicTrack).l
	addq.w	#SlotSize,a5
	dbf	d7,.mloop
	bra.s	OrganMapBack
.loop
	jsr	(ProcessOneMusicTrack).l
	addq.w	#SlotSize,a5
	dbf	d7,.loop
	rts
OrganFirstDelay	;move.b (a0),sl_delaybyte(a2) for play_sfx_or_music_track: the first delay of stream a0, read with
		;the ROM mapped and no interrupts
	cmpi.l	#$200000,(OrganRomEnd).w
	blo.s	.small
	move	sr,-(sp)
	move	#$2700,sr
	addq.b	#1,(MapRomWanted).w
	move.b	#0,(OrganMapper).l
	if	PCSPR
	jsr	(PcsWinRe).l		;the SSF2 windows again (pcs94.asm PcsMapRom: Genesis Plus GX 1.7.4)
	endif
	move.b	(a0),sl_delaybyte(a2)
	bsr.s	OrganMapBack
	move	(sp)+,sr
	rts
.small
	move.b	(a0),sl_delaybyte(a2)
	rts
