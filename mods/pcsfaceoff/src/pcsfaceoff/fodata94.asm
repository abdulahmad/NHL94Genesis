;	pcsfaceoff mod: the face-off close-up's tiles in the base jersey templates and the jerseys' crest pixels
;	(mods/pcsprites/tools/fo7.py, pcsfaceoff.js; an SSF2 template's tiles are in its bank at $7E000). mod.json "includeWindow":
;	laid past the PC sprites' pool, it may pass $300000, so it is read only with SSF2 windows 6 and 7 home (fo94.asm:
;	PcsFoCrest at load, PcsFoDma in VBlank). The tiles start on 32 bytes.
	cnop	0,32
PcsFoBlk							;per base template (TPL order) 151 tiles: frames 1-3 (75), then frames 4-6 (76), in its slots
	incbin	..\output\pcs\pcsfo.bin
PcsFoCrB							;the crest lists (PcsFoCrH points into them): word nibble number in a block, byte slot,
	incbin	..\output\pcs\pcsfocrb.bin	;byte 0; $FFFF ends
	even
