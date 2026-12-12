;	The expansion mod's league at $100000: the roster set's art and tables (output/obj/league.bin and league.inc, from the
;	port's build/romleague; mods/expansion/README.md). It must be the first thing after the cartridge's 1 MB.
	IF *<>$100000
		inform	3,"The expansion league must start at $100000: the code before it grew past the 1 MB (fewer mods with hooks)"
	ENDIF
	incbin	..\output\obj\league.bin
	IF *<>LgEnd
		inform	3,"league.bin is not where league.inc says"
	ENDIF
	include	expansion\league94.asm		;the code for a league of more teams
	include	expansion\rosters94.asm		;several rosters: the boot screen's pick (tools/league/multi.js)
