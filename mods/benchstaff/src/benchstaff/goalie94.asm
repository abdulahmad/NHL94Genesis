;	benchstaff mod: the backup goalie on each bench (the pcsprites mod's last seated man): his picture in every jersey
;	template, 8 chars a template laid out as the box man's side view (benchGoalie.js makes it in output/obj/ from output/pcs/pcsbox.bin).
;	PcsBenchComp (pcsprites\pcs94.asm, if BENCHSTAFF) draws man 8 of each bench from it. Data only, read with the ROM mapped.
	if	PCSPR
PcsGoal
	incbin	..\output\obj\pcsgoal.bin
	even
	endif
