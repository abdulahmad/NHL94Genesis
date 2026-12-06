;	Season battery RAM map (SEASON=1). Low retail bands stay in equals.inc; from the season
;	header through SRChecksum sizes scale with LeagueTeams / LeaguePlayoffTeams. Stock 28-team
;	league must match the fixed offsets in the port plan.

SeasonHeaderMin equ $E22
	IF NameLogEnd<SeasonHeaderMin
SRSeasonHeader equ SeasonHeaderMin
	ELSE
SRSeasonHeader equ NameLogEnd
	ENDIF

SRGameResultsBytes equ LeaguePlayoffTeams*LeagueGames/2*3	; (3 bytes a game)
SRStandingsBytes equ LeaguePlayoffTeams*3
SRGoalTotalBytes equ 8
SRRosterBytes equ LeagueTeams*$38
SRRosterPad equ $38
SRPlayerStatBytes equ LeaguePlayoffTeams*54
SeasonPlayerStatsClear equ 5*SRPlayerStatBytes
SRTeamStatsBytes equ LeaguePlayoffTeams*10
SeasonPlayerStatSpan equ SRPlayerStatBytes
SRLineDataBytes equ $108

SRGameResults equ SRSeasonHeader+8
SRStandings equ SRGameResults+SRGameResultsBytes
SRGoalTotal equ SRStandings+LeaguePlayoffTeams*3
SRRosters equ SRGoalTotal+SRGoalTotalBytes
SRGoals equ SRRosters+SRRosterBytes+SRRosterPad
SRAssists equ SRGoals+SRPlayerStatBytes
SRShots equ SRAssists+SRPlayerStatBytes
SRGamesPlayed equ SRShots+SRPlayerStatBytes
SRPenMin equ SRGamesPlayed+SRPlayerStatBytes
SRTeamStats equ SRPenMin+SRPlayerStatBytes
SRLines equ SRTeamStats+SRTeamStatsBytes
SRSavedLines1 equ SRLines+LeagueTeams*$41
SRSavedLines2 equ SRSavedLines1+LeagueTeams*$39
SRSavedLines3 equ SRSavedLines2+LeaguePlayoffTeams*$39
SRJerseyNums equ SRSavedLines3+LeaguePlayoffTeams*$39
SRFreeAgentJerseys equ SRJerseyNums+LeagueTeams*$20
SRCreatedPlayers equ SRFreeAgentJerseys+$20
SRCreateCount equ SRCreatedPlayers+$281
SRFreeAgentList equ SRCreateCount+1
SRFreeAgentCount equ SRFreeAgentList+$35
SRTeamBlock2 equ SRFreeAgentCount+1
SRInjuries equ SRTeamBlock2+LeaguePlayoffTeams*10
SRInjuryBytes equ (LeaguePlayoffTeams+1)*14
SRSeasonHeaderSave equ SRInjuries+SRInjuryBytes
SRHighlights equ SRSeasonHeaderSave
SRPOPairings equ SRSeasonHeaderSave+$A
SRPORound equ SRPOPairings+$20
SRPODay equ SRPORound+2
SRPOSeries equ SRPODay+2
SRPOSchedule equ SRPOSeries+$80
SRPOStandings equ SRPOSchedule+$EF
SRPOGoals equ SRPOStandings+LeaguePlayoffTeams*3
SRPOAssists equ SRPOGoals+SRPlayerStatBytes
SRPOShots equ SRPOAssists+SRPlayerStatBytes
SRPOGamesPlayed equ SRPOShots+SRPlayerStatBytes
SRPOPenMin equ SRPOGamesPlayed+SRPlayerStatBytes
SRPOTeamStats equ SRPOPenMin+SRPlayerStatBytes
SeasonPostPlayoffBytes equ $7EE6-$7D2D
SRSeasonMark equ SRPOTeamStats+SeasonPostPlayoffBytes
SRCupWinner equ SRSeasonMark+8
SRLineData equ SRCupWinner+8
SRChecksum equ SRLineData+SRLineDataBytes
SeasonSaveEnd equ SRChecksum+2

	IF SeasonSaveEnd>SaveMirrorBytes
		inform	3,"Season save map exceeds SaveMirrorBytes; shrink the league or repack fixed SR tail"
	ENDIF

;	ClearSeasonData's clear from SRSeasonHeaderSave: NHL 95's $1110 bytes with its 26 teams; a bigger league clears all its
;	playoff data, to SRSeasonMark
	IF LeaguePlayoffTeams=26
SeasonHeaderSaveClear equ $1110
	ELSE
SeasonHeaderSaveClear equ SRSeasonMark-SRSeasonHeaderSave
	ENDIF

;	Work RAM buffers that are save RAM's copy (M68K_RAM + its place in the save map): the cartridge's numbers for its 26
;	teams, the copy's places for a bigger league
	IF LeaguePlayoffTeams=26
RosterTable equ $FFFF1B4C	;roster image ($38 bytes a team) written with the save RAM
RosterRatings equ $FFFF5700	;default roster ratings ($20 bytes a team)
CreatedList equ $FFFF5D22	;free-agent list ($36 bytes)
	ELSE
RosterTable equ $FFFF0000+SRRosters
RosterRatings equ $FFFF0000+SRJerseyNums
CreatedList equ $FFFF0000+SRFreeAgentList
	ENDIF
