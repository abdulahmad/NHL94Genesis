;	mods/shotblock: the block pictures' tiles. Data only, laid after every other mod (it may pass 2 MB: with pcsprites
;	the VBlank's DMA list reads it with the ROM mapped, PcsDoDMAlist; without, the ROM stays under 2 MB). Within one
;	16 KB block, so a frame piece's DMA never crosses a 128 KB boundary (the VDP's DMA cannot)
	cnop	0,$4000
BlockTiles
	include	..\Extracted\NHL94\Block95\block95tiles.asm
	even
