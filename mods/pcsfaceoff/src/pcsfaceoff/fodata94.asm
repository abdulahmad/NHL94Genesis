;	pcsfaceoff mod: the face-off close-up's tiles as logical colours, each jersey's table and the jerseys' crest pixels
;	(mods/pcsprites/tools/fo7.py, pcsfaceoff.js). mod.json "includeWindow": laid past the PC sprites' pool, it may pass
;	$300000, so it is read only with SSF2 windows 6 and 7 home (fo94.asm: PcsFoMk, PcsFoCrest).
PcsFoLog							;the block (151 tiles: frames 1-3, then 4-6) a byte a pixel: 0 blank, 1 shadow, 2+ a PC colour
	incbin	..\output\pcs\pcsfologx.bin	;(pcsfolog.bin with the PC face, setting "Close-up faces": pcsfaceoff.js)
PcsFoJtT							;per jersey 2 x 64 bytes: logical colour -> slot (his SSF2 template's half, then his base one's)
	incbin	..\output\pcs\pcsfojt.bin
PcsFoJtS							;the same tables, each slot x 16 (the high nibble: PcsFoMk)
	incbin	..\output\pcs\pcsfojts.bin
PcsFoCrB							;the crest lists (PcsFoCrH points into them): word nibble number in a block, byte slot,
	incbin	..\output\pcs\pcsfocrb.bin	;byte 0; $FFFF ends
	even
PcsFoRkB							;the rink crest sprites' tiles (PcsFoRkH points into them): per jersey half 3 frames x 4 chars
	incbin	..\output\pcs\pcsforkb.bin	;(2 x 2, column first), palette line 0
	even
