;	The league folder's own files (output/obj/league-files.bin, from getLeague.js: tools/league/files.js), so that a tool can
;	open this ROM again as the league it was built from. Data only, never read by the game: laid last
;	(mod.json includeLast), so it may pass 2 MB and $300000.
	even
LeagueFiles
	incbin	..\output\obj\league-files.bin
	even
