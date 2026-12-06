;	setuplines mod: the game setup menu's lines after Line Changes ($12 on), one for each mod that adds one.
;	optsetup94.asm's hooks (src.patch) call these; the line names are in OptionNames (IF MSU / IF FIGHT there).
;	A line is On / Off: its value is a word (0 On, 1 Off) printed from UserRecValues, and its mod's handler
;	changes it. MSU and FIGHT are the msu and fight mods' defines (1 when picked, 0 when not).

SXCount	equ	MSU+FIGHT				;the extra lines
SXEnd	equ	$12+2*SXCount			;the line after the last
SXFirstMax	equ	3+SXCount			;setupfirstline's most (6 lines shown)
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

SXChangeOption						;ChangeOption on extra line d7 (from its jmp): the line's handler
	movem.l	d0/a1,-(sp)
	move.w	d7,d0
	subi.w	#$12,d0
	add.w	d0,d0					;(d7 - $12) * 4 = the entry's offset (8 bytes a line)
	add.w	d0,d0
	lea	SXLines(pc),a1
	movea.l	0(a1,d0.w),a1
	jsr	(a1)
	movem.l	(sp)+,d0/a1
	rts

SXValue								;PrintOptionValue on extra line d7: d3 = its value, a0 = the On / Off Strings
	move.w	d7,d3
	subi.w	#$12,d3
	add.w	d3,d3
	add.w	d3,d3
	lea	SXLines+4(pc),a0
	movea.l	0(a0,d3.w),a0
	move.w	(a0),d3
	movea.l	#UserRecValues,a0
	rts

SXShootoutUp						;GameSetUp, moving up: from the first extra line in Shootout back to Goalies
	cmp.w	#$12,d7
	bne.s	.x
	cmpi.w	#4,(OptPlayMode).w
	bne.s	.x
	move.w	#$FFF8,d0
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
