;	Season-only work RAM that scales with LeaguePlayoffTeams (league leaders / standings scratch).

LeaderTeamTblStride equ LeaguePlayoffTeams
LeaderTeamTblBytes equ 7*LeaderTeamTblStride
LeaderTeamTbls equ $FFFFDA1E
TeamLeaderValues equ LeaderTeamTbls+LeaderTeamTblBytes
TeamLeaderValuesBytes equ 7*LeaguePlayoffTeams*2
StandingsBufBytes equ LeaguePlayoffTeams*3
StandingsBuf equ TeamLeaderValues+TeamLeaderValuesBytes
StandingsRecs equ StandingsBuf
CreatedPlayerBufMin equ $FFFFE0FA

	IF StandingsBuf+StandingsBufBytes>CreatedPlayerBufMin
		inform	3,"StandingsBuf overlaps CreatedPlayerBuf; reduce LeaguePlayoffTeams or move season work RAM"
	ENDIF

CreatedPlayerBuf equ CreatedPlayerBufMin
; String control byte parts (the String macro takes -(parts)): TXMAP1-3 = map, TXPAL1-3 = palette, TXPRI = priority
TXMAP1 equ 1
TXMAP2 equ 2
TXMAP3 equ 3
TXPAL1 equ $10
TXPAL2 equ $20
TXPAL3 equ $30
TXPRI equ $40
; The 94 look (look94.asm): background chars and the panel of the screen on show
seasonbgchars equ $FFFFE0B0			;first char of the EA SPORTS background tiles
seasonpanel equ $FFFFE0B2			;x, y, width, height of the panel behind the text (words); width 0 = none
seasongap equ $FFFFE0BA				;first and last row left clear in the window plane (word -1: none)
starterbuf equ $FFFFE0BC			;8 bytes: SeasonStarterListPtr's copy of a team's saved first line set
