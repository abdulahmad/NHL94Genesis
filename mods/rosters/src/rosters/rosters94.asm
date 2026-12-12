;	rosters mod: several rosters in one ROM (LEAGUE_SET=A;B;..., with the expansion mod; tools/build.js ticks it). Every
;	roster's league is laid out alike (tools/league/multi.js): roster 1 at $100000 (SSF2 window 2), each other one in an
;	SSF2 bank of its own, the whole of window 2 with that roster's league in place of roster 1's. This code is in window 2
;	too ("saveRam": right after the league), the same in every bank, so it runs on through a swap ($A130F5).
;	The game setup menu's Roster line (setuplines) swaps the roster. The save belongs to one roster (LgSaveRoster: $A5 and
;	the roster, inside the checksum); the game boots on that roster. Another roster plays without the save's lines and
;	playoffs and never writes them, and before it starts anything that writes the save (User Records On, the playoffs,
;	the season's modes) a page asks: A erase the save's season, playoffs, lines and player records and make the save this
;	roster's, B back to the menu. Team records, crowd records and the name log stay. ROM only (Abdul 2026-12-12): the
;	native port keeps a save file per roster.

LgRosterNow	equ	PALflag+$C80		;word: the roster in window 2 (0 = the first): the Roster line's value
LgRosterSave	equ	PALflag+$C82		;word: the save's roster
LgSaveRoster	equ	SaveMirrorBytes-4	;save RAM: LgSaveMagic, then the roster
LgSaveMagic	equ	$A5
	IF NumTeams>CartTeams
LgXPlayers	equ	XCrowdRecBase+(NumTeams-CartTeams)*CrowdRecBytes	;the players' records of the teams past the 28
	ELSE
LgXPlayers	equ	XCrowdRecBase
	ENDIF
	IF LineDataBase+$100>LgSaveRoster
		inform	3,"rosters: the line data runs into the save's roster bytes"
	ENDIF
	IF SEASON
	IF SeasonSaveEnd>LgSaveRoster
		inform	3,"rosters: the season save runs into the save's roster bytes"
	ENDIF
	IF LEAGUE=32
	IF SROTLosses+LeaguePlayoffTeams>LgSaveRoster
		inform	3,"rosters: the overtime losses run into the save's roster bytes"
	ENDIF
	ENDIF
	ENDIF

	even
LgRosterTab	dc.b	'LGROSTER'			;(multi.js finds the table by this)
LgRosterN	dc.w	0					;rosters past the first that this file has (0: one roster)
LgRosterBanks	dcb.b	16,0			;their SSF2 banks
LgRosterFix	dc.w	0					;(multi.js: the word sum of the 4 MB stays what fixrom made it)

; Each roster's own numbers, in its league (tools/league/multi.js LgFacts: window 2 follows the roster). The code is built
; for the most teams of any roster; these say this roster's
LgNowTeams	equ	LgFacts			;word: its teams (the all-star and other teams past the playoff teams included)
LgNowPlayoff	equ	LgFacts+2		;word: its playoff teams (the season's)
LgNowRules	equ	LgFacts+8		;its rules, a byte each (format.ini [rules]: mods.lib.js rulesBytes)
LgRuleDots	equ	LgNowRules		;faceoff dots
LgRuleIcing	equ	LgNowRules+1	;hybrid icing
LgRuleRink	equ	LgNowRules+2	;rink markings: 0 the cartridge's, 1 solid, 2 modern
LgRuleArenas	equ	LgNowRules+3	;arena rinks
LgRuleLines	equ	LgNowRules+4	;four lines
LgRuleOT	equ	LgNowRules+5	;overtime skaters fewer in the regular season (0, 1: 4 on 4, 2: 3 on 3)
LgArenaTeams	equ	LgNowRules+6	;3 bytes: the arenas' home teams (BOS, BUF, CHI; $FF none)

LgTeamLimit							;ChangeOption, d4 = the limit of line d7: the team lines' is this roster's teams
	cmpi.w	#4,d7
	beq.s	.t
	cmpi.w	#6,d7
	bne.s	.x
.t	move.w	(LgNowTeams).l,d4
.x	rts

LgPlayoffClamp						;NewPO: d2 (Team 1) clamped to this roster's last playoff team (the all-stars and
									;the teams past them play the last one's tree)
	move.w	d0,-(sp)
	move.w	(LgNowPlayoff).l,d0
	subq.w	#1,d0
	cmp.w	d0,d2
	bls.s	.x
	move.w	d0,d2
.x	move.w	(sp)+,d0
	rts

LgRosterLast						;d0 = the last roster's number (the rosters this file has)
	move.w	LgRosterN(pc),d0
	cmpi.w	#LgRostersBuilt-1,d0
	bls.s	.x
	move.w	#LgRostersBuilt-1,d0
.x	rts

LgRosterPage						;roster d0's bank into window 2 (roster 1: bank 2). Keeps every register
	movem.l	d0/a0,-(sp)
	tst.w	d0
	bne.s	.b
	moveq	#2,d0
	bra.s	.w
.b	lea	LgRosterBanks(pc),a0
	move.b	-1(a0,d0.w),d0
.w	move.b	d0,($A130F5).l			;(the next instruction comes from that bank: the same code)
	movem.l	(sp)+,d0/a0
	rts

LgSramDone							;as ReadLineData after the SRAM routines (they leave these set)
	bclr	#sfwrap,(sflags).w
	move.w	#$FFFF,(lastsfx).w
	move.l	#M68K_RAM,(recbpr).w
	rts

LgRosterBoot						;Begin, after InitSaveRAM: the save's roster in window 2
	movem.l	d0-d2/a0-a1,-(sp)
	clr.l	-(sp)
	movea.l	sp,a0
	move.l	#LgSaveRoster,d0
	moveq	#2,d1
	jsr	(ReadSRAM).l
	bsr.s	LgSramDone
	moveq	#0,d2
	cmpi.b	#LgSaveMagic,(sp)
	bne.s	.r
	move.b	1(sp),d2
	bsr.s	LgRosterLast
	cmp.w	d0,d2
	bls.s	.r
	moveq	#0,d2					;(a roster this file does not have: the first)
.r	addq.l	#4,sp
	move.w	d2,(LgRosterSave).w
	move.w	d2,(LgRosterNow).w
	move.w	d2,d0
	bsr.s	LgRosterPage
	bsr.w	LgRosterRules
	movem.l	(sp)+,d0-d2/a0-a1
	rts

LgRosterRules						;the menu lines this roster's rules set (format.ini [rules]): Lines (fourlines)
	IF FOURLINES
	move.w	d0,-(sp)
	moveq	#0,d0
	move.b	(LgRuleLines).l,d0
	move.w	d0,(L4Opt).w
	move.w	#L4KEY,(L4Magic).w
	move.w	(sp)+,d0
	ENDIF
	rts

LgRosterMine						;eq: the roster in window 2 is the save's. Keeps every register
	move.w	d0,-(sp)
	move.w	(LgRosterNow).w,d0
	cmp.w	(LgRosterSave).w,d0
	movem.w	(sp)+,d0				;(keeps the flags)
	rts

LgLinesRead							;ReadLineData, after its read: another roster than the save's plays without the
									;save's lines and playoffs (zeros: a new save's). Keeps every register
	bsr.s	LgRosterMine
	beq.s	.x
	movem.l	d0/a0,-(sp)
	movea.l	#databuffer,a0
	moveq	#($100/4)-1,d0
.z	clr.l	(a0)+
	dbf	d0,.z
	movem.l	(sp)+,d0/a0
.x	rts

LgRosterChange						;setuplines: the Roster line, d2 = the step (0: keep it in range). Keeps every
									;register
	movem.l	d0-d1,-(sp)
	bsr.w	LgRosterLast
	move.w	d0,d1					;d1 = the last
	move.w	(LgRosterNow).w,d0
	add.w	d2,d0
	bpl.s	.lo
	move.w	d1,d0					;left of the first: the last
.lo	cmp.w	d1,d0
	bls.s	.in
	moveq	#0,d0					;right of the last: the first
.in	cmp.w	(LgRosterNow).w,d0
	beq.s	.x
	bsr.s	LgRosterSet
.x	movem.l	(sp)+,d0-d1
	rts

LgRosterSet							;play roster d0: its bank, the lines and playoffs it may use, and the team
									;blocks drawn again (setuphome / setupvis -1)
	movem.l	d0-d7/a0-a6,-(sp)
	bsr.w	LgRosterPage
	move.w	d0,(LgRosterNow).w
	jsr	(ReadLineData).l
	movea.l	#passbits,a3
	jsr	(ReadPassBits).l
	cmpi.w	#1,(OptPlayMode).w		;Continue Playoffs: this roster's tree
	bne.s	.t
	jsr	(ContinuePlayoffs).l
.t	move.w	(LgNowTeams).l,d1		;a team past this roster's: its first
	cmp.w	(Opt1team).w,d1
	bhi.s	.1
	clr.w	(Opt1team).w
.1	cmp.w	(Opt2team).w,d1
	bhi.s	.2
	clr.w	(Opt2team).w
.2	bsr.w	LgRosterRules
	move.w	#-1,(setuphome).w
	move.w	#-1,(setupvis).w
	movem.l	(sp)+,d0-d7/a0-a6
	rts

LgSaveNeeded						;ne: the game about to start writes the save (User Records On, the playoffs,
									;the season's modes)
	move.w	d0,-(sp)
	move.w	(OptPlayMode).w,d0
	beq.s	.rec
	cmp.w	#4,d0					;Shootout: nothing saved
	beq.s	.no
	bra.s	.yes					;the playoffs (1-3), the season's modes (5 on)
.rec	tst.w	(OptUserRec).w			;0 = On
	bne.s	.no
	tst.w	(ValidSRAM).w
	bmi.s	.no
.yes	move.w	(sp)+,d0
	andi	#$FB,ccr				;ne
	rts
.no	move.w	(sp)+,d0
	ori	#4,ccr					;eq
	rts

LgSaveAsk							;SetupStart, first: with another roster than the save's, before a game that
									;writes the save, a pop-up over the setup screen: A erase and start, B back to
									;the menu
	bsr.w	LgRosterMine
	beq.s	.x
	bsr.w	LgSaveNeeded
	beq.s	.x
	movem.l	d0-d7/a0-a6,-(sp)
	move	sr,-(sp)
	move	#$2500,sr
	moveq	#0,d5					;d5 1: only User Records would write the save (Regular Game): C plays without
	tst.w	(OptPlayMode).w			;them (Abdul 2026-12-12)
	bne.s	.pop
	moveq	#1,d5
.pop	bsr.w	LgPopup
.lp	moveq	#4,d0
	jsr	(waitx).l
	btst	#abut,d1
	bne.s	.a
	tst.w	d5
	beq.s	.b
	btst	#cbut,d1
	beq.s	.b
	move.w	#1,(OptUserRec).w		;C: User Records Off, the save left as it is
	bra.s	.go
.b
	btst	#bbut,d1
	beq.s	.lp
	jsr	(forceblack).l			;B: back to the menu
	moveq	#$18,d0
	jsr	(waitx).l
	move	(sp)+,sr
	movem.l	(sp)+,d0-d7/a0-a6
	addq.l	#4,sp					;(SetupStart was branched to from GameSetUp's loop: its caller's return is next)
	move.w	(OptLine).w,(TmpOptLine2).w	;(GameSetUp puts these back)
	move.w	(OptPlayMode).w,(TempOptPlayMode).w
	jmp	(GameSetUp).l
.a	bsr.w	LgSaveErase
.go	move	(sp)+,sr
	movem.l	(sp)+,d0-d7/a0-a6
.x	rts

LgPopX	equ	1						;the pop-up: a framed box over the screen's middle (Framer and printsmall: map 1)
LgPopY	equ	6
LgPopW	equ	38
LgPopH	equ	19

LgPopup								;(d5 1: the C line too) the pop-up: a framed box (the menu's frame) filled with the setup font's
									;background, its lines in the setup font (the menu's look)
	jsr	(printz).l
	String	CC_Font1,LgPopX,LgPopY
	moveq	#LgPopW,d0
	moveq	#LgPopH,d1
	jsr	(Framer).l
	moveq	#LgPopY+1,d2			;the inside: the setup font's blank cells (the menu panel's hatching)
.cl	lea	.blank(pc),a0
	bsr.w	LgPopText
	addq.w	#1,d2
	cmp.w	#LgPopY+LgPopH-1,d2
	blt.s	.cl
	lea	.t0(pc),a0
	moveq	#LgPopY+2,d2
	bsr.w	LgPopText
	move.w	(LgRosterSave).w,d0
	moveq	#LgPopY+4,d2
	bsr.w	LgPopName
	lea	.t1(pc),a0
	moveq	#LgPopY+7,d2
	bsr.w	LgPopText
	move.w	(LgRosterNow).w,d0
	moveq	#LgPopY+9,d2
	bsr.w	LgPopName
	lea	.t2(pc),a0
	moveq	#LgPopY+11,d2
	bsr.w	LgPopText
	lea	.t3(pc),a0
	moveq	#LgPopY+13,d2
	bsr.w	LgPopText
	lea	.t4(pc),a0
	moveq	#LgPopY+15,d2
	bsr.w	LgPopText
	tst.w	d5
	beq.s	.x
	lea	.t5(pc),a0
	moveq	#LgPopY+17,d2
	bsr.w	LgPopText
.x	rts
.blank	dc.b	'                                    ',0
.t0	dc.b	' The save is for',0
.t1	dc.b	' Playing this roster',0
.t2	dc.b	' erases the saved season, playoffs,',0
.t3	dc.b	' lines and player records.',0
.t4	dc.b	' A  Erase and start        B  Back',0
.t5	dc.b	' C  Play without User Records',0
	even

LgPopName							;roster d0's title on row d2, indented
	lea	LgRosterTitles,a0
	bra.s	.n1
.n0	tst.b	(a0)+
	bne.s	.n0
.n1	dbf	d0,.n0
	movem.l	a0,-(sp)
	lea	(BiBuf+2).w,a1
	move.l	#'    ',(a1)+
	bra.s	LgPopCopy
LgPopText							;text a0 (0 ends it) on row d2 inside the box, in the setup font (the menu's names' map)
	movem.l	a0,-(sp)
	lea	(BiBuf+2).w,a1
LgPopCopy
	move.b	(a0)+,(a1)+
	bne.s	LgPopCopy
	subq.w	#1,a1
	move.l	a1,d0
	btst	#0,d0
	beq.s	.ev
	clr.b	(a1)+					;(even)
.ev	move.l	a1,d0
	sub.l	#BiBuf,d0
	move.w	d0,(BiBuf).w			;String: its length word (with itself)
	move.w	#LgPopX+1,(printx).w
	move.w	d2,(printy).w
	clr.w	(printa).w
	clr.w	(printm).w
	bset	#3,(sflags6).w			;the setup font
	lea	(BiBuf).w,a1
	jsr	(printsmall).l
	bclr	#3,(sflags6).w
	movem.l	(sp)+,a0
	rts

LgSaveErase							;the save becomes this roster's: its player records, lines, playoffs and season
									;cleared (as a new save: ClearSRAM's, the season's defaults with it), team and
									;crowd records and the name log kept. Then this roster's lines read
	movem.l	d0-d7/a0-a6,-(sp)
	lea	(M68K_RAM).l,a0
	moveq	#0,d0
	move.l	#SaveMirrorBytes,d1
	jsr	(ReadSRAM).l
	lea	(M68K_RAM).l,a0			;the players' records of the cartridge's 28 teams
	move.w	#CrowdRecBase-1,d0
.z1	clr.b	(a0)+
	dbf	d0,.z1
	lea	(M68K_RAM+LgXPlayers).l,a0	;the rest's players' records, the lines, the playoffs, the season
	move.w	#LgSaveRoster-LgXPlayers-1,d0
.z2	clr.b	(a0)+
	dbf	d0,.z2
	IF SEASON
	jsr	(DefaultRosters).l
	jsr	(DefaultLineData).l
	jsr	(ClearCreatedPlayers).l
	ELSE
	move.b	#1,(M68K_RAM+1).l		;(ClearSRAM's save RAM byte 1)
	ENDIF
	move.b	#LgSaveMagic,(M68K_RAM+LgSaveRoster).l
	move.b	(LgRosterNow+1).w,(M68K_RAM+LgSaveRoster+1).l
	lea	(M68K_RAM).l,a0
	moveq	#0,d0
	move.l	#SaveMirrorBytes,d1
	jsr	(WriteSRAM).l
	jsr	(MakeSRAMChecksum).l
	bsr.w	LgSramDone
	move.w	(LgRosterNow).w,(LgRosterSave).w
	jsr	(ReadLineData).l
	movea.l	#passbits,a3
	jsr	(ReadPassBits).l
	movem.l	(sp)+,d0-d7/a0-a6
	rts

	include	expansion\league_rosters.asm	;LgRostersBuilt, LgRosterNames, LgRosterStrings, LgRosterTitles (getLeague.js)
