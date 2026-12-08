;	setuplines mod: the game setup menu's lines after Line Changes ($12 on), one for each mod that adds one.
;	optsetup94.asm's hooks (src.patch) call these; the line names are in OptionNames (IF MSU / IF FIGHT there).
;	A line is On / Off: its value is a word (0 On, 1 Off) printed from UserRecValues, and its mod's handler
;	changes it. MSU and FIGHT are the msu and fight mods' defines (1 when picked, 0 when not).
;	Menu order (Abdul 2026-12-08: Fighting below Penalties): ..., Penalties ($E), Fighting, Line Changes, CD
;	Music. Menu line d7 -> the line's own number (SXReal): Line Changes stays $10, CD Music $12, Fighting
;	$12+2*MSU, so the option variables, SXLines and the cartridge's code keep their numbers.

SXCount	equ	MSU+FIGHT				;the extra lines
SXEnd	equ	$12+2*SXCount			;the line after the last
SXFirstMax	equ	3+SXCount			;setupfirstline's most (6 lines shown)
SXFight	equ	$12+2*MSU				;Fighting's own number
	IF FIGHT
SXFirst	equ	$10					;menu lines from here go through SXChangeOption / SXValue
	ELSE
SXFirst	equ	$12
	ENDIF
	IF SXCount
SXShootDown	equ	8					;Shootout, down from Goalies ($A): to the first extra line
	ELSE
SXShootDown	equ	0					;(stay, as the cartridge)
	ENDIF

SXLines								;each extra line from $12: its handler (ChangeOption: d7 the line, d2 the
									;step, 0 = keep it in range; keeps every register) and its value word
	IF MSU
	dc.l	MsuChangeOption,MsuMusic
	ENDIF
	IF FIGHT
	dc.l	FightChangeOption,FightOpt
	ENDIF

SXReal								;d0 = the own number of menu line d7 (Fighting moved up below Penalties)
	move.w	d7,d0
	IF FIGHT
	cmp.w	#$10,d0
	blt.s	.x
	bne.s	.1
	move.w	#SXFight,d0				;menu line $10 = Fighting
	rts
.1	cmp.w	#SXFight,d0
	bgt.s	.x
	subq.w	#2,d0					;Line Changes (and CD Music) one line lower
	ENDIF
.x	rts

SXChangeOption						;ChangeOption on menu line d7 >= SXFirst (from its jmp): Line Changes
	movem.l	d0/a1,-(sp)				;through the cartridge's code, an extra line through its handler
	bsr.s	SXReal
	cmp.w	#$10,d0
	bne.s	.sx
	movem.l	(sp)+,d0/a1
	move.w	d7,-(sp)
	move.w	#$10,d7
	jsr	(SXStockChange).l			;the cartridge's ChangeOption for Line Changes
	move.w	(sp)+,d7
	rts
.sx
	subi.w	#$12,d0
	add.w	d0,d0					;(d7 - $12) * 4 = the entry's offset (8 bytes a line)
	add.w	d0,d0
	lea	SXLines(pc),a1
	movea.l	0(a1,d0.w),a1
	jsr	(a1)
	movem.l	(sp)+,d0/a1
	rts

SXValue								;PrintOptionValue on menu line d7 >= SXFirst: d3 = its value, a0 = its Strings
	move.l	d0,-(sp)
	bsr.s	SXReal
	move.w	d0,d3
	move.l	(sp)+,d0
	cmp.w	#$10,d3
	bne.s	.sx
	move.w	(OptLine).w,d3			;Line Changes
	movea.l	#LineChangeValues,a0
	rts
.sx
	subi.w	#$12,d3
	add.w	d3,d3
	add.w	d3,d3
	lea	SXLines+4(pc),a0
	movea.l	0(a0,d3.w),a0
	move.w	(a0),d3
	movea.l	#UserRecValues,a0
	rts

SXShootoutMove						;GameSetUp, before MoveMenuFrame: in Shootout, moving from Goalies or an
									;extra line, d0 = the step to the next line Shootout lets you change (User
									;Records, Penalties, Line Changes and Fighting skipped), 0 when none
	cmpi.w	#4,(OptPlayMode).w
	bne.s	.x
	tst.w	d0
	beq.s	.x
	cmp.w	#$A,d7
	blt.s	.x
	bgt.s	.go
	tst.w	d0
	bmi.s	.x						;up from Goalies: the cartridge's way
.go	movem.l	d1-d2/d7,-(sp)
	moveq	#2,d2					;d2 = the step, d1 = the line we started on
	tst.w	d0
	bpl.s	.dn
	moveq	#-2,d2
.dn	move.w	d7,d1
.next
	add.w	d2,d7
	cmp.w	#$A,d7
	beq.s	.ok						;Goalies
	blt.s	.none
	cmp.w	#SXEnd,d7
	bge.s	.none					;past the last line: stay
	cmp.w	#$10,d7
	blt.s	.next					;User Records, Penalties
	bsr.w	SXReal
	cmp.w	#$10,d0
	beq.s	.next					;Line Changes
	IF FIGHT
	cmp.w	#SXFight,d0
	beq.s	.next					;Fighting: no fights in a shootout
	ENDIF
.ok	move.w	d7,d0
	sub.w	d1,d0
	bra.s	.r
.none
	moveq	#0,d0
.r	movem.l	(sp)+,d1-d2/d7
.x	rts

SXMenuScroll						;MoveMenuFrame, moving down: scroll so line d7 shows (at most 5 lines below
									;the first), the first line at most SXFirstMax. Uses d0
	bsr.s	.step
	bsr.s	.step
	cmpi.w	#SXFirstMax,(setupfirstline).w
	ble.s	.x
	move.w	#SXFirstMax,(setupfirstline).w
.x	rts
.step								;one line down when line d7 is more than 5 lines below the first
	move.w	d7,d0
	asr.w	#1,d0
	sub.w	(setupfirstline).w,d0
	cmp.w	#5,d0
	ble.s	.x
	addq.w	#1,(setupfirstline).w
	rts
