;	Season mod: the game setup menu as NHL 95 shows it (setup95.asm FixModeOptions: setuplines /
;	setupshown). Each Play Mode shows only the lines it uses, and the Players line is gone: the
;	Controller Setup after the menu (SetContTeams, controller94.asm) picks every pad's side, so OptNOP
;	stays One - Home (1), never Demo. From GameSetUpSeason in place of the cartridge's GameSetUpMenu,
;	whose routines it calls (ChangeOption, PrintOptionValue, SetFrameRect ...). Line d7 = 2 * the line,
;	the offset from OptPlayMode, as in optsetup94.asm; the menu's row of a line = the shown lines before
;	it. The lines (the extra ones from $12 are the msu / fight / cpu mods', setuplines94.asm):
;	  Trade Players (8): Play Mode, Team 1, Team 2.
;	  New / Continue Season, Create, Sign, Release (6, 7, 9, $A, $B): Play Mode alone.
;	  Shootout (4): no Per. Length, User Records, Penalties, Line Changes or Fighting.
;	  With the fight mod, Fighting is the line below Penalties (setuplines94.asm SXReal).
;	  No save RAM: no User Records.
;	The cursor also skips the lines a mode shows but does not let you change, as the cartridge does:
;	Continue Playoffs' teams, Team 2 in new playoffs (Team 1's frame holds both).

SMRows	equ	6							;menu rows on the screen
	IF ROSTERS
SMRoster	equ	$12+2*(MSU+FIGHT+CPU+FOURLINES)	;the rosters mod's Roster line (setuplines' last), in every Play Mode,
									;shown above Team 1 (SMKey)
SMLast	equ	SMRoster
	ELSE
SMLast	equ	$10+2*(MSU+FIGHT+CPU)	;the last line's d7 (Line Changes, or the last extra line)
	ENDIF

SeasonSetupMenu						;GameSetUpMenu with the shown lines. Jumped to from GameSetUpSeason
	jsr	(ReadLineData).l
	movea.l	#passbits,a3
	jsr	(ReadPassBits).l
	move.w	(TmpOptLine2).w,(OptLine).w	;undo SetupStart's changes
	move.w	(TempOptPlayMode).w,(OptPlayMode).w
	bclr	#1,(sflags7).w
	jsr	(ClearGameStats).l
	jsr	(ReadNameLog).l
	jsr	(setoptions).l
	clr.w	(setupfirstline).w
	clr.w	(setupprevline).w
	tst.w	(demoflag).w			;after a demo: random teams
	bne.w	.teams
	IF ROSTERS
	move.w	(LgFacts).l,d0			;(rosters: this roster's teams)
	ELSE
	moveq	#NumTeams,d0
	ENDIF
	jsr	(randomd0).l
	move.w	d0,(Opt1team).w
	IF ROSTERS
	move.w	(LgFacts).l,d0			;(rosters: this roster's teams)
	ELSE
	moveq	#NumTeams,d0
	ENDIF
	jsr	(randomd0).l
	move.w	d0,(Opt2team).w
.teams
	st	(demoflag).w
	bsr.w	SMPlayers
	cmpi.w	#4,(OptPlayMode).w
	beq.w	.reggame
	cmpi.w	#2,(OptPlayMode).w
	blt.w	.contplay
	cmpi.w	#4,(OptPlayMode).w
	bgt.w	.reggame				;the season's modes have no playoff tree
	jsr	(GoNewPlayoffs).l
.contplay
	cmpi.w	#1,(OptPlayMode).w
	bne.w	.reggame
	jsr	(GoContinuePlayoffs).l
	bsr.w	SMPlayers				;(its saved pad layout can give 0)
.reggame
	clr.w	d7						;line 0
	clr.w	d0
	bsr.w	SMMove
	bsr.w	SMFix
	move.w	(HomeTeam).w,(setuphome).w
	move.w	(HomeTeam).w,(logoteam).w
	jsr	(DrawHomeBlock).l
	move.w	(VisTeam).w,(setupvis).w
	move.w	(VisTeam).w,(logoteam).w
	jsr	(DrawVisBlock).l
	move.w	#$18,(palcount).w
	bclr	#dfng,(disflags).w		;fade in
.loop
	bsr.w	SMPlayers
	cmpi.w	#4,(OptPlayMode).w		;Shootout: line changes, penalties and user records off
	bne.w	.0
	move.w	#1,(OptLine).w
	clr.w	(OptPen).w
	move.w	#1,(OptUserRec).w
.0
	jsr	(ReadSetupPads).l			;d1 = new presses, 0 after $5460 frames
	tst.w	d1
	bne.w	.1
	jmp	(SetupDemo).l
.1
	btst	#sbut,d1
	beq.w	.2
	jmp	(SetupStart).l
.2
	moveq	#2,d0					;down: the next line
	btst	#dbut,d1
	bne.w	.move
	moveq	#-2,d0					;up: the line before
	btst	#ubut,d1
	beq.w	.lr
.move
	bsr.w	SMMove
	bsr.w	SMFix
	bra.w	.loop
.lr									;left / right: change the option (as GameSetUp)
	IF DIFFICULTY
	btst	#abut,d1				;(the difficulty mod: A on its Difficulty line opens its page)
	beq.s	.lra
	jsr	(DfIsLine).l
	bne.s	.lra
	jsr	(DfPage).l
	jsr	(setoptions).l			;then this menu built again, on the same line
	moveq	#0,d0
	bsr.w	SMMove
	bsr.w	SMFix
	move.w	(HomeTeam).w,(setuphome).w
	move.w	(HomeTeam).w,(logoteam).w
	jsr	(DrawHomeBlock).l
	move.w	(VisTeam).w,(setupvis).w
	move.w	(VisTeam).w,(logoteam).w
	jsr	(DrawVisBlock).l
	move.w	#$18,(palcount).w
	bclr	#dfng,(disflags).w		;fade in
	bra.w	.loop
.lra
	ENDIF
	moveq	#1,d2
	btst	#rbut,d1
	bne.w	.change
	btst	#lbut,d1
	beq.w	.loop
	moveq	#-1,d2
.change
	cmpi.w	#4,(OptPlayMode).w
	beq.w	.nojoy
	jsr	(FigureJoy).l
.nojoy
	jsr	(ChangeOption).l
	cmpi.w	#4,(OptPlayMode).w
	beq.w	.menuteams
	cmpi.w	#5,(OptPlayMode).w
	bge.w	.menuteams				;Game With Trades and the season modes use the menu teams
	tst.w	(OptPlayMode).w
	bne.w	.blocks
.menuteams
	move.w	(Opt1team).w,(HomeTeam).w
	move.w	(Opt2team).w,(VisTeam).w
.blocks
	move.w	(HomeTeam).w,(logoteam).w
	btst	#6,(setupcardflags).w
	beq.w	.home
	move.w	(setuphome).w,d0
	cmp.w	(HomeTeam).w,d0
	beq.w	.vis
.home
	move.w	(HomeTeam).w,(setuphome).w
	jsr	(DrawHomeBlock).l
.vis
	btst	#7,(setupcardflags).w
	beq.w	.vis2
	move.w	(setupvis).w,d0
	cmp.w	(VisTeam).w,d0
	beq.w	.fix
.vis2
	move.w	(VisTeam).w,(setupvis).w
	move.w	(VisTeam).w,(logoteam).w
	jsr	(DrawVisBlock).l
	move.w	(HomeTeam).w,(logoteam).w
.fix
	clr.w	d0						;(the mode can change the lines: keep the frame's row)
	bsr.w	SMMove
	bsr.w	SMFix
	bra.w	.loop

SMPlayers							;No Players line: never Demo (OptNOP 0 skips Goalies and User Records and
									;plays no playoffs). The Controller Setup picks the sides
	tst.w	(OptNOP).w
	bne.s	.x
	move.w	#1,(OptNOP).w			;One - Home
.x	rts

SMShown								;d0 = 1 when line d7 is in the menu in this Play Mode, else 0
	tst.w	d7
	beq.w	.yes					;Play Mode
	cmp.w	#2,d7
	beq.w	.no						;Players
	IF ROSTERS
	cmp.w	#SMRoster,d7
	beq.w	.yes					;Roster: every Play Mode
	IF FOURLINES
	cmp.w	#SMRoster-2,d7
	beq.w	.no						;(Lines: not in this menu, as before the Roster line)
	ENDIF
	ENDIF
	cmp.w	#SMLast,d7
	bgt.w	.no
	move.w	(OptPlayMode).w,d0
	cmp.w	#8,d0					;Trade Players: the two teams
	bne.w	.0
	cmp.w	#4,d7
	beq.w	.yes
	cmp.w	#6,d7
	beq.w	.yes
	bra.w	.no
.0
	IF DIFFICULTY
	cmp.w	#6,d0					;New / Continue Season: also the difficulty mod's Difficulty line (the season's step; A
									;opens its page, with the add-ons)
	blt.s	.nd
	cmp.w	#7,d0
	bgt.s	.nd
	move.w	d0,-(sp)
	jsr	(SXReal).l
	cmp.w	#$12+2*(MSU+FIGHT),d0	;the Difficulty line
	movem.w	(sp)+,d0				;(keeps the flags)
	beq.w	.yes
.nd
	ENDIF
	cmp.w	#5,d0
	bgt.w	.no						;New / Continue Season, Create, Sign, Release: Play Mode alone
	cmp.w	#4,d0
	bne.w	.sram
	cmp.w	#8,d7					;Shootout: no period
	beq.w	.no
	cmp.w	#$C,d7
	blt.w	.yes					;the teams and Goalies
	cmp.w	#$10,d7
	blt.w	.no						;User Records, Penalties
	IF MSU+FIGHT
	jsr	(SXReal).l				;the line's own number (setuplines: Fighting sits above Line Changes)
	cmp.w	#$10,d0
	beq.w	.no						;Line Changes
	IF FIGHT
	cmp.w	#SXFight,d0				;no fights in a shootout
	beq.w	.no
	ENDIF
	bra.w	.yes
	ELSE
	bra.w	.no						;Line Changes
	ENDIF
.sram
	cmp.w	#$C,d7					;User Records without save RAM
	bne.w	.yes
	tst.w	(ValidSRAM).w
	bmi.w	.no
.yes
	moveq	#1,d0
	rts
.no
	moveq	#0,d0
	rts

SMSelectable						;d0 = 1 when the cursor can stop on line d7: shown, and not Continue
									;Playoffs' teams or Team 2 in new playoffs
	bsr.w	SMShown
	tst.w	d0
	beq.s	.x
	cmp.w	#6,d7
	bgt.s	.x
	cmpi.w	#1,(OptPlayMode).w
	bne.s	.1
	tst.w	d7
	beq.s	.x
	bra.s	.no
.1
	cmp.w	#6,d7
	bne.s	.x
	cmpi.w	#2,(OptPlayMode).w
	beq.s	.no
	cmpi.w	#3,(OptPlayMode).w
	bne.s	.x
.no
	moveq	#0,d0
.x	rts

SMKey								;d0 = line d7's place in the menu's order: its number, the Roster line's 3
	move.w	d7,d0					;(rosters mod: above Team 1, Abdul 2026-12-12)
	IF ROSTERS
	cmp.w	#SMRoster,d0
	bne.s	.x
	moveq	#3,d0
	ENDIF
.x	rts

SMPos								;d0 = line d7's row in the whole menu: the shown lines before it (SMKey)
	movem.l	d1-d2/d7,-(sp)
	bsr.s	SMKey
	move.w	d0,d1
	moveq	#0,d2
	moveq	#0,d7
.loop
	cmp.w	#SMLast,d7
	bgt.s	.x
	bsr.s	SMKey
	cmp.w	d1,d0
	bge.s	.n
	bsr.w	SMShown
	add.w	d0,d2
.n	addq.w	#2,d7
	bra.s	.loop
.x
	move.w	d2,d0
	movem.l	(sp)+,d1-d2/d7
	rts

SMNext								;d7 = the next line the cursor can stop on from line d7, down (d4 > 0) or up,
									;in SMKey's order; none: d7 stays
	movem.l	d0-d3/d6,-(sp)
	move.w	d7,d6
	bsr.s	SMKey
	move.w	d0,d1					;d1 = the line's place
	moveq	#-1,d2					;d2 = the best line, d3 its place
	moveq	#0,d7
.l	bsr.w	SMSelectable
	tst.w	d0
	beq.s	.n
	bsr.s	SMKey
	tst.w	d4
	bmi.s	.up
	cmp.w	d1,d0
	ble.s	.n
	tst.w	d2
	bmi.s	.take
	cmp.w	d3,d0
	bge.s	.n
	bra.s	.take
.up	cmp.w	d1,d0
	bge.s	.n
	tst.w	d2
	bmi.s	.take
	cmp.w	d3,d0
	ble.s	.n
.take	move.w	d7,d2
	move.w	d0,d3
.n	addq.w	#2,d7
	cmp.w	#SMLast,d7
	ble.s	.l
	move.w	d6,d7
	tst.w	d2
	bmi.s	.x
	move.w	d2,d7
.x	movem.l	(sp)+,d0-d3/d6
	rts

SMMaxFirst							;d0 = setupfirstline's most: the shown lines - SMRows, at least 0
	move.w	d7,-(sp)
	move.w	#SMLast+2,d7
	bsr.w	SMPos
	move.w	(sp)+,d7
	subq.w	#SMRows,d0
	bpl.s	.x
	clr.w	d0
.x	rts

SMMove								;Move the cursor from line d7 by d0 (2 down, -2 up, 0 stay) to the next line
									;it can stop on (none: it stays), scroll so it shows, then redraw the
									;frame (MoveMenuFrame's way: the menu background, then SetFrameRect and
									;Framer). sflags5 bit 2 = scrolled
	bclr	#2,(sflags5).w
	move.w	(setupfirstline).w,(setupprevline).w
	tst.w	d0
	beq.w	.view
	move.w	d0,d4
	move.w	d7,d5
	bsr.w	SMNext					;(none above or below: it stays)
.view								;first line: the row shows, at most SMMaxFirst
	bsr.w	SMPos
	cmp.w	(setupfirstline).w,d0
	bge.s	.0
	move.w	d0,(setupfirstline).w
.0
	subq.w	#SMRows-1,d0
	cmp.w	(setupfirstline).w,d0
	ble.s	.1
	move.w	d0,(setupfirstline).w
.1
	bsr.w	SMMaxFirst
	cmp.w	(setupfirstline).w,d0
	bge.s	.2
	move.w	d0,(setupfirstline).w
.2
	move.w	(setupfirstline).w,d0
	cmp.w	(setupprevline).w,d0
	beq.s	.3
	bset	#2,(sflags5).w
.3
	jsr	(SetMenuArea).l				;printx $10, printy $E, 23 x 13
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	(setupmenuchars).w,d4
	movea.l	#SetupMenuMap,a0		;the menu background over the old frame
	movea.l	a0,a1
	movea.l	a0,a2
	adda.l	(a2)+,a0
	adda.l	(a2)+,a1
	move.w	(printx).w,d0
	subq.w	#1,d0
	move.w	d1,d3
	move.w	(printy).w,d1
	subi.w	#$E,d1
	moveq	#$17,d2
	moveq	#0,d5
	bset	#0,(sflags6).w
	jsr	(dobitmap).l
	bclr	#0,(sflags6).w
	movem.l	(sp)+,d0-d7/a0-a6
	bsr.w	SMFirstFor				;SetFrameRect's row: setupfirstline as it reads it
	move.w	d7,d3
	jsr	(SetFrameRect).l
	move.w	(sp)+,(setupfirstline).w
	move.w	#$6000,(printa).w
	jmp	(Framer).l

SMFirstFor							;Push setupfirstline, then set it so that the cartridge's routines, which put
									;line d7 at row d7 / 2 - setupfirstline, put it at its menu row (SMPos -
									;the first line). Pop it back with move.w (sp)+,(setupfirstline).w
	move.l	(sp)+,a0
	move.w	(setupfirstline).w,-(sp)
	move.l	a0,-(sp)
	movem.l	d0-d1,-(sp)
	bsr.w	SMPos
	sub.w	(setupfirstline).w,d0	;the row
	move.w	d7,d1
	asr.w	#1,d1
	sub.w	d0,d1
	move.w	d1,(setupfirstline).w
	movem.l	(sp)+,d0-d1
	rts

SMFix								;FixModeOptions with the shown lines: Shootout user records off, every
									;option limited (ChangeOption with d2 = 0), the names and values of the rows
									;on screen (blank rows past the last line), the scroll marks, the team
									;logos and the card timer
	movem.l	d0-d7/a0-a6,-(sp)
	cmpi.w	#4,(OptPlayMode).w
	bne.s	.0
	move.w	#1,(OptUserRec).w
.0
	moveq	#0,d7
.limit
	movem.l	d0-d7/a0-a6,-(sp)
	clr.w	d2
	jsr	(ChangeOption).l
	movem.l	(sp)+,d0-d7/a0-a6
	addq.w	#2,d7
	cmp.w	#SMLast,d7
	ble.s	.limit
	bset	#3,(sflags6).w			;print all (the setup font)
	moveq	#0,d6					;rows printed
	moveq	#0,d7
.line
	bsr.w	SMShown
	tst.w	d0
	beq.w	.nextline
	bsr.w	SMPos
	sub.w	(setupfirstline).w,d0	;its row on the screen
	bmi.w	.nextline
	cmp.w	#SMRows,d0
	bge.w	.nextline
	add.w	d0,d0
	addi.w	#$F,d0
	move.w	d0,(printy).w
	movea.l	#OptionNames,a1			;its name
	move.w	d7,d0
	bra.s	.nm1
.nm0
	adda.w	(a1),a1
.nm1
	subq.w	#2,d0
	bpl.s	.nm0
	move.w	#3,(printx).w
	clr.w	(printa).w
	clr.w	(printm).w
	jsr	(printsmall).l
	bsr.w	SMFirstFor				;its value
	movem.l	d0-d7/a0-a6,-(sp)
	jsr	(PrintOptionValue).l
	movem.l	(sp)+,d0-d7/a0-a6
	move.w	(sp)+,(setupfirstline).w
	addq.w	#1,d6
.nextline
	addq.w	#2,d7
	cmp.w	#SMLast,d7
	ble.w	.line
.blank								;rows past the last line: blank name and value
	cmp.w	#SMRows,d6
	bge.s	.marks
	move.w	d6,d0
	add.w	d0,d0
	addi.w	#$F,d0
	move.w	d0,(printy).w
	move.w	#3,(printx).w
	clr.w	(printa).w
	clr.w	(printm).w
	movea.l	#SMBlankName,a1
	jsr	(printsmall).l
	jsr	(printz).l
	String	CC_Font1Pri,$11,$10
	move.w	d6,d0
	add.w	d0,d0
	addi.w	#$F,d0
	move.w	d0,(printy).w
	move.w	#$11,(printx).w
	movea.l	#BlankValueTxt,a1
	jsr	(print).l
	addq.w	#1,d6
	bra.s	.blank
.marks								;PrintScrollMarks: '}' while lines follow, '{' while lines are above
	move.w	#$19,(printy).w			;(still in the setup font, as the cartridge prints them: the small font
	movea.l	#ScrollClearTxt,a1		;has other tiles at these characters)
	bsr.w	SMMaxFirst
	cmp.w	(setupfirstline).w,d0
	ble.s	.m0
	movea.l	#ScrollDownTxt,a1
.m0
	move.w	#2,(printx).w
	jsr	(print).l
	move.w	#$F,(printy).w
	movea.l	#ScrollClearTxt,a1
	tst.w	(setupfirstline).w
	beq.s	.m1
	movea.l	#ScrollUpTxt,a1
.m1
	move.w	#2,(printx).w
	jsr	(print).l
	bclr	#3,(sflags6).w			;normal
	jsr	(TeamIcons).l
	btst	#0,(setupcardflags).w	;card up?
	bne.s	.x
	jsr	(ResetCardTimer).l
.x
	movem.l	(sp)+,d0-d7/a0-a6
	rts

SMBlankName	String	'             '	;a blank option name (OptionNames are 13 wide)
	even
