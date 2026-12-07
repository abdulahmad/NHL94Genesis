;	pcsprites mod: the tile pool (4bpp, 32 bytes a tile) every template's frame table points into. Data only, laid
;	after every other mod, so it may pass 2 MB: VBlank's dma list reads it with the ROM mapped (PcsDoDMAlist).
;	Aligned to 128 KB: the pool's maker keeps every frame piece inside one 128 KB block, which a VDP DMA cannot cross.
	cnop	0,$20000
PcsPool
	incbin	..\output\pcs\pcspool.bin
	even
	if	*>$300000
	inform	3,"pcsprites: the tile pool passes $300000 (the SSF2 windows): fewer base templates (PCS_NBASE)"
	endif
