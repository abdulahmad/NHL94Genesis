;	setuplines mod: the game setup menu's lines after Line Changes ($12 on), one for each mod that adds one.
;	optsetup94.asm's hooks (src.patch) call these; the line names are in OptionNames (IF MSU / IF FIGHT there).
;	A line's value is a word printed from its Strings list (On / Off lines: 0 On, 1 Off from UserRecValues),
;	and its mod's handler changes it. MSU, FIGHT and CPU are the msu, fight and cpu mods' defines (1 when
;	picked, 0 when not); FOURLINES the fourlines mod's (Lines).

SXCount	equ	MSU+FIGHT+CPU+FOURLINES	;the extra lines
SXEnd	equ	$12+2*SXCount			;the line after the last
SXFirstMax	equ	3+SXCount			;setupfirstline's most (6 lines shown)
	IF SXCount
SXShootDown	equ	8					;Shootout, down from Goalies ($A): to the first extra line
	ELSE
SXShootDown	equ	0					;(stay, as the cartridge)
	ENDIF

SXLines								;each extra line from $12: its handler (ChangeOption: d7 the line, d2 the
									;step, 0 = keep it in range; keeps every register), its value word and
									;its values' Strings
	IF MSU
	dc.l	MsuChangeOption,MsuMusic,UserRecValues
	ENDIF
	IF FIGHT
	dc.l	FightChangeOption,FightOpt,UserRecValues
	ENDIF
	IF CPU
	dc.l	CpuChangeOption,CpuLevel,CpuValues
	ENDIF
	IF FOURLINES
	dc.l	L4ChangeOption,L4Opt,L4Values
	ENDIF

SXChangeOption						;ChangeOption on extra line d7 (from its jmp): the line's handler
	movem.l	d0/a1,-(sp)
	move.w	d7,d0
	subi.w	#$12,d0
	add.w	d0,d0					;(d7 - $12) * 6 = the entry's offset (12 bytes a line)
	move.w	d0,-(sp)
	add.w	d0,d0
	add.w	(sp)+,d0
	lea	SXLines(pc),a1
	movea.l	0(a1,d0.w),a1
	jsr	(a1)
	movem.l	(sp)+,d0/a1
	rts

SXValue								;PrintOptionValue on extra line d7: d3 = its value, a0 = its Strings
	move.l	a1,-(sp)
	move.w	d7,d3
	subi.w	#$12,d3
	add.w	d3,d3					;(d7 - $12) * 6
	move.w	d3,-(sp)
	add.w	d3,d3
	add.w	(sp)+,d3
	lea	SXLines+4(pc),a1
	movea.l	4(a1,d3.w),a0			;the Strings
	movea.l	0(a1,d3.w),a1			;the value word
	move.w	(a1),d3
	movea.l	(sp)+,a1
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
