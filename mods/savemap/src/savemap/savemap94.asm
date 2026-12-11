;	savemap mod (in every modded ROM): the battery save RAM mapped in only while it is used.
;	Past 2 MB a cartridge holds both ROM and the save RAM: the Sega mapper register $A130F1 picks one (bit 0 set:
;	the save RAM at $200000, writable while bit 1 is clear). Here the ROM stays mapped, so mod code and data may sit
;	anywhere up to 4 MB, and the save RAM comes in only around the code that reads or writes it:
;	- the stock save routines (InitSaveRAM, ClearSRAM, WriteSRAM, MakeSRAMChecksum, ReadSRAM): savemap.js renames
;	  them NAME_0 in modsrc/sram94.asm (calls inside sram94.asm too) and the wrappers below take their names;
;	- the season mod's save code (its routines that read save RAM call SramIn / SramOut, or are wrapped the same way).
;	Two counters (bytes in the unused stock lognametext, which Begin clears) say what the main code wants:
;	SramWanted (SramIn / SramOut) and MapRomWanted (readers of ROM data past 2 MB: pcsprites, organ, colourcards,
;	and VBlank, below). The save RAM is mapped only while SramWanted is set and MapRomWanted is not. Everything here
;	(and every routine that runs with the save RAM mapped) must sit below $200000: mod.json "saveRam" puts it there.
;	A ROM of 2 MB or less (header ROM end, tools/fixrom.js) never writes the mapper: its save RAM is always there.
SaveMapper	equ	$A130F1				;Sega mapper: bit 0 = save RAM at $200000, bit 1 = write protect
SaveMapRomEnd	equ	$1A4				;header: ROM end address
MapRomWanted	=	lognametext			;byte: readers of ROM past 2 MB (and VBlank) at work
SramWanted	=	lognametext+2			;byte: save RAM users at work (SramIn / SramOut)

SramIn								;the save RAM at $200000 for the main code. Keeps every register and the flags
	move	sr,-(sp)
	addq.b	#1,(SramWanted).w
	cmpi.l	#$200000,(SaveMapRomEnd).w
	blo.s	.x					;2 MB or less: always there
	tst.b	(MapRomWanted).w
	bne.s	.x					;(a ROM reader at work: its end maps the save RAM)
	move.b	#1,(SaveMapper).l
.x	move	(sp)+,sr
	rts

SramOut								;the ROM back when the last save RAM user is done. Keeps every register and the
									;flags (the save code's last result)
	move	sr,-(sp)
	subq.b	#1,(SramWanted).w
	bne.s	.x
	cmpi.l	#$200000,(SaveMapRomEnd).w
	blo.s	.x
	move.b	#0,(SaveMapper).l
	if	PCSPR
	jsr	(PcsWinRe).l		;the SSF2 windows again (pcs94.asm PcsMapRom: Genesis Plus GX 1.7.4)
	endif
.x	move	(sp)+,sr
	rts

SaveMapVB							;VBjsr (vector $78): on a ROM over 2 MB the handler runs with the ROM mapped
									;(MapRomWanted + 1) and returns through SaveMapVBExit, which puts back the save
									;RAM if the main code had it
	cmpi.l	#$200000,(SaveMapRomEnd).w
	blo.s	.small
	addq.b	#1,(MapRomWanted).w
	move.b	#0,(SaveMapper).l
	if	PCSPR
	jsr	(PcsWinRe).l		;the SSF2 windows again (pcs94.asm PcsMapRom: Genesis Plus GX 1.7.4)
	endif
	pea	(SaveMapVBExit).l		;an exception frame for the handler's rte: SaveMapVBExit, this sr
	move	sr,-(sp)
.small
	move.l	(VBint).w,-(sp)			;the stock VBjsr: "return" into the handler
	rts
SaveMapVBExit						;(the handler's rte lands here, then this rte returns to the interrupted code)
	subq.b	#1,(MapRomWanted).w
	bne.s	.x
	tst.b	(SramWanted).w
	beq.s	.x
	move.b	#1,(SaveMapper).l
.x	rte

;	the stock save routines (sram94.asm, renamed NAME_0 by savemap.js) with the save RAM mapped in
InitSaveRAM
	jsr	(SramIn).l
	jsr	(InitSaveRAM_0).l			;(its power-on save RAM tests never return: the save RAM stays in)
	jmp	(SramOut).l
ClearSRAM
	jsr	(SramIn).l
	jsr	(ClearSRAM_0).l
	jmp	(SramOut).l
WriteSRAM
	jsr	(SramIn).l
	jsr	(WriteSRAM_0).l
	jmp	(SramOut).l
MakeSRAMChecksum
	jsr	(SramIn).l
	jsr	(MakeSRAMChecksum_0).l
	jmp	(SramOut).l
ReadSRAM
	jsr	(SramIn).l
	jsr	(ReadSRAM_0).l
	jmp	(SramOut).l
