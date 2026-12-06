;	mods/segacd-script: the Sega CD's Ron Barr script on the MATCHUPS screen, as text (the disc's voice is not on a
;	cartridge). The disc's paragraph list (scout94cd.asm ScoutingReport): Ron Barr, the arena's own welcome, "Let's take
;	a look at tonight's matchups", each team's paragraph, then each position's player, home then visitors (the team's
;	paragraphs are $26 + team * 7: the team, then +1 centre, +5, +6, +3, +2, +4), then "Hit the start button". As on
;	the disc, each home player's paragraph turns the matchup page to his position, and the page holds while the script
;	types (CdScoutTimer); A / C still page by hand. The paragraphs are written for the
;	disc's rosters (the segacd-rosters mod), the cartridge's own matchup pictures stay.
;	Data: cdmods/scriptdata94.asm (cdScript.js).

CdScoutBase	equ	PALflag+$6B0			;the paragraph being typed (UpdateScoutingDisplay's text start)
CdScoutPage	equ	PALflag+$6B4			;the matchup page a home player's paragraph asks for, or -1

CdScoutList							;ScoutingReport: the disc's paragraph list at a0 (after InitScoutingDisplay)
	movem.l	d0-d2,-(sp)
	move.w	#-1,(CdScoutPage).l
	move.w	#$1B,(a0)+				;'Hi, I'm Ron Barr for EA Sports.'
	move.w	#$1D,(a0)+
	move.w	#$1A,(a0)+				;the arena's welcome (CdScoutPara)
	move.w	#$1D,(a0)+
	move.w	#$24,(a0)+				;'Let's take a look at tonight's matchups.'
	move.w	#$1D,(a0)+
	move.w	(HomeTeam).w,d1
	mulu.w	#7,d1
	addi.w	#$26,d1					;d1 = the home team's paragraphs
	move.w	(VisTeam).w,d0
	mulu.w	#7,d0
	addi.w	#$26,d0					;d0 = the visitors'
	move.w	d1,(a0)+
	move.w	#$1D,(a0)+
	move.w	#$1D,(a0)+
	move.w	d0,(a0)+
	move.w	#$1D,(a0)+
	move.w	#$1D,(a0)+
	lea	.pos(pc),a1
	moveq	#5,d2
.p	move.w	(a1)+,-(sp)
	move.w	d1,(a0)
	move.w	(sp),d0					;(the position's paragraph)
	add.w	d0,(a0)+
	move.w	#$1D,(a0)+
	move.w	(VisTeam).w,d0
	mulu.w	#7,d0
	addi.w	#$26,d0
	add.w	(sp)+,d0
	move.w	d0,(a0)+
	move.w	#$1D,(a0)+
	dbf	d2,.p
	move.w	#$21,(a0)+				;'Hit the start button to begin. ...'
	move.w	#$FFFF,(a0)
	movem.l	(sp)+,d0-d2
	rts
.pos	dc.w	1,5,6,3,2,4				;centre, left wing, right wing, left defence, right defence, goalie

CdScoutPara							;UpdateScoutingDisplay: start paragraph d0. a1 = its text, d0 = 0 (the offset in it)
	movem.l	d1-d2,-(sp)
	cmpi.w	#$1A,d0					;the welcome: the home arena's ($EA + team; all-stars: the visitors', or MSG)
	bne.s	.page
	move.w	#$EA,d1
	move.w	(HomeTeam).w,d2
	cmpi.w	#$1A,d2
	blt.s	.w
	move.w	#$1A,d2
	cmpi.w	#$1A,(VisTeam).w
	blt.s	.w
	moveq	#$1B,d2
.w	add.w	d2,d1
	move.w	d1,d0
	bra.s	.find
.page	cmpi.w	#$26,d0					;a home player's paragraph: page the matchup (next frame)
	blt.s	.find
	cmpi.w	#$EA,d0
	bge.s	.find
	move.w	d0,d1
	subi.w	#$26,d1
	ext.l	d1
	divu.w	#7,d1					;d1 = team, high word = which paragraph
	cmp.w	(HomeTeam).w,d1
	bne.s	.find
	swap	d1
	tst.w	d1
	beq.s	.find					;(the team's own)
	move.b	.pages-1(pc,d1.w),d1		;the matchup page of that position, less 1 (PageMatchup adds 1)
	ext.w	d1
	move.w	d1,(CdScoutPage).l
.find	cmpi.w	#CdScoutParaCount,d0
	blo.s	.ok
	moveq	#$1D,d0					;(past the end: a blank line)
.ok	lea	(CdScoutParas).l,a1
	add.w	d0,d0
	add.w	d0,d0
	movea.l	0(a1,d0.w),a1
	move.l	a1,(CdScoutBase).l
	clr.w	(PlayerScrollCtr).w		;(a special character first goes on from 1)
	moveq	#0,d0
	movem.l	(sp)+,d1-d2
	rts
.pages	dc.b	0,4,3,5,1,2				;paragraph +1 centre (page 1), +2 right defence (5), +3 left defence (4), +4 goalie
	even							;(6), +5 left wing (2), +6 right wing (3): each less 1

CdScoutTimer						;ScoutingReport's page timer, each frame. While the script types, the page holds and
									;turns only to the position a home player's paragraph is about (as the disc's voice
									;does); after it, every $10E frames as on the cartridge. matchuptimer = $10E: page now
	move.w	(CdScoutPage).l,d0
	bmi.s	.hold
	move.w	d0,(matchup).w
	move.w	#-1,(CdScoutPage).l
	move.w	#$10E,(matchuptimer).w
	rts
.hold	cmpi.w	#$1000,(ScoutingReportTimer).w	;script still typing?
	bgt.s	.free
	move.w	#$10D,(matchuptimer).w
	rts
.free	subq.w	#1,(matchuptimer).w
	bpl.s	.x
	move.w	#$10E,(matchuptimer).w
.x	rts

	include	cdmods\scriptdata94.asm
