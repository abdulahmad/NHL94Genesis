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
OTLBuf equ StandingsBuf+StandingsBufBytes	;(LEAGUE=32) each team's overtime losses (ReadOTLosses), then a scratch byte
OTLBufBytes equ LeaguePlayoffTeams+2

	IF OTLBuf+OTLBufBytes>CreatedPlayerBufMin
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
HalfRowFirst equ $FFFFE0C4			;first char of the screen's half-row chars (HalfRowMove: Games Today's scores and marks)
HalfRowNext equ $FFFFE0C6			;the next free one
; The highlight decides (ticker94.asm): a highlight whose winner is not the simulated one, queued for SeasonHLApply after
; the human game (the queue lives through the game: this block is past Opening2's clear)
HLQCount equ $FFFFE0C8				;byte: entries queued (SeasonTicker clears it)
HLQueue equ $FFFFE0CA				;HLQMax entries of HLQSize bytes: home, away, home goals, away goals, the scorer, his
HLQSize equ 6						;ScoreSum flags byte (bit 7 an away goal)
HLQMax equ 8
	IF HLQueue+HLQMax*HLQSize>CreatedPlayerBufMin
		inform	3,"HLQueue overlaps CreatedPlayerBuf"
	ENDIF
; gsflags of a season game's ticker slot (SeasonTicker): bit 7 a real game, 4 / 5 its GROT / GRSO, and
GSNoHL equ 6						;no highlight: final at the end of its 3rd (a human game, or another human game's highlight)
; The league's format (LEAGUE=32): SeasonFormat (season_divisions.inc), which the native port and romleague fill from the
; league folder's format.ini and divisions.csv. Its bytes:
SFTeams equ 0						;teams in the season: the first N (the playoff teams)
SFLast equ 1						;N - 1
SFDivisions equ 2					;divisions (1 to 6), in the standings' order: the first conference's, then the second's
SFConfDivs equ 3					;divisions of the first conference
SFSeeding equ 4						;the playoffs: 0 the top 8 of each conference, 1 division brackets, 2 the top 16 of the league
SFSpots equ 5						;places each division is sure of
SFWinnersFirst equ 6				;seeding 0: the division winners take the top seeds
SFReseed equ 7						;after each round the best left plays the worst left (in each conference; seeding 2: the league)
SFGames equ 8						;games a team plays
SFConferences equ 9					;conferences (1 or 2)
SFWins equ $A						;4 bytes: the wins a series needs, rounds 1 to 4 (4: best of 7, 3: 5, 2: 3, 1: one game)
SFGroups equ $E						;6 divisions: a count byte, then 8 team bytes
SFTitles equ $44					;6 Strings (the standings' titles, $FF,x,y,'CONFERENCE',$FF,x,y,'DIVISION'), SFTitleRoom bytes each
SFTitleRoom equ 44
SFOvertime equ SFTitles+6*SFTitleRoom	;a tie after regulation: 0 a tie (10:00 overtime, the cartridge's), 2 a 5:00 overtime, then
									;a shootout of 3 rounds; a loss in either is an overtime loss (the T byte of the W,T,L record);
									;1 a 5:00 overtime, then a tie; a loss in it is an overtime loss, a point (the L byte and
									;SROTLosses: ReadOTLosses)
SFBytes equ SFOvertime+2			;(and a spare byte)
; A season game's result flags byte (its 5th): bit 0 (inverted when saved), bit 1 played, bits 2 and 3 the native port's,
; and for a league with SFOvertime:
GROT equ 4							;decided in overtime (or went to it)
GRSO equ 5							;decided in a shootout
; SeasonLast / SeasonCount / SeasonCmp / SeasonCmpLast Dn: the season's last team, its team count, and cmp.w of Dn with
; them (LEAGUE=32: the league's, SeasonFormat; else the cartridge's LeaguePlayoffTeams, the same bytes as before)
SeasonLast MACRO
	IF LEAGUE=32
	moveq	#0,\1
	move.b	(SeasonFormat+SFLast).l,\1
	ELSE
	move.w	#LeaguePlayoffTeams-1,\1
	ENDIF
	ENDM
SeasonCount MACRO
	IF LEAGUE=32
	moveq	#0,\1
	move.b	(SeasonFormat+SFTeams).l,\1
	ELSE
	move.w	#LeaguePlayoffTeams,\1
	ENDIF
	ENDM
SeasonCmp MACRO
	IF LEAGUE=32
	cmp.b	(SeasonFormat+SFTeams).l,\1
	ELSE
	cmp.w	#LeaguePlayoffTeams,\1
	ENDIF
	ENDM
SeasonCmpLast MACRO
	IF LEAGUE=32
	cmp.b	(SeasonFormat+SFLast).l,\1
	ELSE
	cmp.w	#LeaguePlayoffTeams-1,\1
	ENDIF
	ENDM
