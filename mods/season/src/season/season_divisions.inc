;	Standings division team lists (count byte, then team indices). DivisionTeamTotal must equal LeaguePlayoffTeams.

	IF LeaguePlayoffTeams=26
DivisionTeamTotal equ 6+6+7+7
StandingsGroup0
	dc.b	6,0,3,7,$A,$13,$17
StandingsGroup1
	dc.b	6,4,5,6,$14,$16,$19
StandingsGroup2
	dc.b	7,1,2,9,$B,$F,$11,$12
StandingsGroup3
	dc.b	7,8,$C,$D,$E,$10,$15,$18
	ENDIF

;	LEAGUE=32: the league's format (season_work_ram.inc SF*): its teams, divisions, titles and playoff format. The native
;	port fills it from the league folder (format.ini, divisions.csv); the expansion build's is romleague's (league.inc).
;	These bytes are today's NHL: 32 teams, four divisions of 8, the top 3 of each and 2 wild cards a conference.
	IF EXPANSION
SeasonFormat equ LgSeasonFormat
	ELSE
	IF LeaguePlayoffTeams=32
SeasonFormat
	dc.b	32,31,4,2,1,3,1,0,82,2		;teams, last, divisions, first conference's, seeding, spots, winners first, reseed, games, conferences
	dc.b	4,4,4,4						;wins a series needs, rounds 1-4
	dc.b	8,0,1,2,3,4,5,6,7
	dc.b	8,8,9,$A,$B,$C,$D,$E,$F
	dc.b	8,$10,$11,$12,$13,$14,$15,$16,$17
	dc.b	8,$18,$19,$1A,$1B,$1C,$1D,$1E,$1F
	dcb.b	18,0
	String	$FF,$3,$6,'WESTERN CONFERENCE',$FF,$17,$6,'PACIFIC DIV.  '
	dcb.b	SFTitleRoom-40,0
	String	$FF,$3,$6,'WESTERN CONFERENCE',$FF,$17,$6,'CENTRAL DIV.  '
	dcb.b	SFTitleRoom-40,0
	String	$FF,$3,$6,'EASTERN CONFERENCE',$FF,$17,$6,'ATLANTIC DIV. '
	dcb.b	SFTitleRoom-40,0
	String	$FF,$3,$6,'EASTERN CONFERENCE',$FF,$17,$6,'METROPOLITAN  '
	dcb.b	SFTitleRoom-40,0
	dcb.b	2*SFTitleRoom,0
	dc.b	0,0							;overtime (0: a tie), a spare byte
SeasonFormatEnd
	IF SeasonFormatEnd-SeasonFormat<>SFBytes
		inform	3,"SeasonFormat is not SFBytes long"
	ENDIF
	ENDIF
	ENDIF
	IF LeaguePlayoffTeams=32
DivisionTeamTotal equ 8+8+8+8		;(the most: the league's own are SeasonFormat's)
StandingsGroup0 equ SeasonFormat+SFGroups
StandingsGroup1 equ SeasonFormat+SFGroups+9
StandingsGroup2 equ SeasonFormat+SFGroups+18
StandingsGroup3 equ SeasonFormat+SFGroups+27
StandingsGroup4 equ SeasonFormat+SFGroups+36
StandingsGroup5 equ SeasonFormat+SFGroups+45
	ENDIF

	IF LeaguePlayoffTeams<>26
	IF LeaguePlayoffTeams<>32
		inform	3,"Add StandingsGroup0-3 for this LeaguePlayoffTeams in season_divisions.inc"
	ENDIF
	ENDIF

	IF LeaguePlayoffTeams<>DivisionTeamTotal
		inform	3,"Division team counts must sum to LeaguePlayoffTeams"
	ENDIF
