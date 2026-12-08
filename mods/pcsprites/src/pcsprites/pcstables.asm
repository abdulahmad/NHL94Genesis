;	pcsprites mod: the jersey tables (made by the jersey-templates scripts in output/pcs/). Read by the main code
;	with PcsRomIn / PcsRomOut around it, so they may sit past 2 MB (PcsTabHigh).
PcsTeams							;PcsNumTeams teams x (home, away), then every team's alternates (PcsAlts): SSF2 template word (-1 none) + 16 colours, base template
	incbin	..\output\pcs\pcsteams.bin	;word + 16 colours
	even
PcsAlts								;per team: the jersey number of its first alternate, how many alternates (words)
	incbin	..\output\pcs\pcsalts.bin
PcsJName							;per jersey: its name for the controller setup's selector (length byte + 15 bytes)
	incbin	..\output\pcs\pcsjname.bin
	even
PcsALut								;per jersey: 16 bytes its own Genesis palette slot -> SSF2 template slot, 16 -> base (the
	incbin	..\output\pcs\pcsalut.bin	;anthem skater, drawn in the cartridge's slot roles)
PcsAnthem							;the controller setup's skater: NHL 95 PC's anthem frame backported to the cartridge's
	incbin	..\output\pcs\pcsanthem.bin	;slot roles, 3 x 4 tiles then 3 x 1 (column order)
PcsTpl								;per template: its bank (0 = base)
	incbin	..\output\pcs\pcstpl.bin
	even
PcsLut								;per jersey: 16 bytes stock slot -> SSF2 template slot, 16 -> base template slot
	incbin	..\output\pcs\pcslut.bin
	even
PcsFoLut							;home team x visitors x (home SSF2/base, visitors SSF2/base): 8 byte nibble remap table
	incbin	..\output\pcs\pcsfolut.bin
PcsCLut								;per jersey: 32 bytes crest cell + 1 -> SSF2 template slot, 32 -> base template slot
	incbin	..\output\pcs\pcsclut.bin
	even
PcsCrest							;crest maps, 8 x 8 bytes: crest cell + 1 (0 = clear). A frame's crest is its first
	incbin	..\output\pcs\pcscrest.bin	;piece, tile word $C000 + the map's number
	even
PcsGeom								;the base templates' frames: tile word = 16 x the piece's place in its frame (so
	incbin	..\output\pcs\pcsgeom.bin	;addframe2's shared-tiles test never pairs two pieces)
PcsGeomEnd
	even
PcsLists
	incbin	..\output\pcs\pcslst.bin
PcsListsEnd
	even
PcsPieces	equ	(PcsListsEnd-PcsLists)/(2*PcsNumBase)
