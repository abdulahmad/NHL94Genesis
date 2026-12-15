;	pcsprites mod: the tile pool (4bpp, 32 bytes a tile) every template's frame table points into. Data only, laid
;	after every other mod, so it may pass 2 MB: VBlank's dma list reads it with the ROM mapped (PcsDoDMAlist).
;	Aligned to 128 KB: the pool's maker keeps every frame piece inside one 128 KB block, which a VDP DMA cannot cross.
	if	PcsTabHigh				;the jersey tables that fit in the room the alignment leaves (pcsprites.js)
	include	..\output\pcs\pcstabs1.asm
	endif
	cnop	0,$20000
PcsPool
	incbin	..\output\pcs\pcspool.bin
	even
	if	(*>$300000)&(MEASURE=0)&(PCS4MB=0)	;(not in tools/build.js lowFill's measuring assemble)
	inform	3,"pcsprites: the tile pool passes $300000 (the SSF2 windows): fewer base templates (PCS_NBASE)"
	endif
	include	pcsprites\pcsjs.asm		;the jersey selector's code (called with the ROM mapped)
	even
PcsBox								;the penalty box men: per template 14 chars (side view 2 x 4, front view 2 x 3)
	incbin	..\output\pcs\pcsbox.bin
PcsBoxC								;the front view's crest map: crest cell + 1 a pixel (0 = the template's pixel)
	incbin	..\output\pcs\pcsboxc.bin
	even
PcsBuJim							;the stand-up bench men's sprite list as a .map.jim header (PcsArenaAnim), then their
	dc.l	0,PcsBuS-PcsBuJim		;pieces per frame (tile = the load index), each frame's tile runs, and the tiles
PcsBuS								;per template (50 each): tools/benchup.py
	incbin	..\output\pcs\pcsbnups.bin
PcsBuL
	incbin	..\output\pcs\pcsbnupl.bin
	even
PcsBnup
	incbin	..\output\pcs\pcsbnup.bin
	even
	if	PcsTabHigh				;the jersey tables past the pool (a league cartridge: room below 2 MB is short)
	include	..\output\pcs\pcstabs2.asm
	if	(*>$300000)&(MEASURE=0)&(PCS4MB=0)	;(not in tools/build.js lowFill's measuring assemble)
	inform	3,"pcsprites: the jersey tables pass $300000 (the SSF2 windows): fewer base templates (PCS_NBASE)"
	endif
	endif
