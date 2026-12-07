;	The organ mod's stream readers. Its streams (organ94.asm, an includeHigh file) are laid after every other
;	mod, so with big mods (expansion and season) they pass 2 MB. Past 2 MB the cartridge holds both ROM and the
;	backup RAM: the Sega mapper register $A130F1 picks one (bit 0 set: backup RAM at $200000, writable while bit 1
;	is clear). A ROM over 2 MB starts with the ROM mapped, so the first p_music_vblank (Begin, before InitSaveRAM)
;	maps the backup RAM in, and the game keeps it mapped as on a 2 MB cartridge. Only the song events (vblank)
;	and a song's first delay byte (play_sfx_or_music_track) are read with the ROM mapped. On a 1.5 or 2 MB ROM
;	(header ROM end below $200000) nothing touches the mapper.
OrganMapper	equ	$A130F1		;Sega mapper: bit 0 = backup RAM at $200000, bit 1 = write protect
OrganRomEnd	equ	$1A4		;header: ROM end address (tools/fixrom.js)
MapRomWanted	=	lognametext	;byte: nonzero = the main code wants the ROM at $200000 (an unused stock variable, so cleared at
				;Begin; pcsprites sets it): interrupt code that maps the backup RAM back leaves the ROM then
OrganMapBack	;the backup RAM back at $200000, unless the main code has the ROM mapped for itself (MapRomWanted
		;nonzero: pcsprites reads its tables past 2 MB between interrupts). Keeps every register
	tst.b	(MapRomWanted).w
	bne.s	.r
	move.b	#1,(OrganMapper).l
.r	rts
OrganTrack	;ProcessOneMusicTrack (slot a5, track d7) with the ROM mapped at $200000, then the backup RAM again.
		;Called from p_music_vblank
	cmpi.l	#$200000,(OrganRomEnd).w
	blo.s	.small				;ROM of 2 MB or less: no mapper
	move.b	#0,(OrganMapper).l	;ROM at $200000-$3FFFFF
	jsr	(ProcessOneMusicTrack).l
	bsr.s	OrganMapBack		;backup RAM back, writable (unless the main code has the ROM mapped)
	rts
.small
	jmp	(ProcessOneMusicTrack).l
OrganFirstDelay	;move.b (a0),sl_delaybyte(a2) for play_sfx_or_music_track: the first delay of stream a0, read with
		;the ROM mapped and no interrupts (vblank maps the backup RAM back on its way out)
	cmpi.l	#$200000,(OrganRomEnd).w
	blo.s	.small
	move	sr,-(sp)
	move	#$2700,sr
	move.b	#0,(OrganMapper).l
	move.b	(a0),sl_delaybyte(a2)
	bsr.s	OrganMapBack
	move	(sp)+,sr
	rts
.small
	move.b	(a0),sl_delaybyte(a2)
	rts
