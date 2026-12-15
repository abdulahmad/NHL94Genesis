;	fight mod: NHL Hockey 93's fighting in NHL 94, from NHLPA93Genesis (hockey93.asm checkfight / SetInst / FallDown,
;	logic93.asm fightinput / assfight / chkhit / assfwatch, frames93.asm the fight animations). The 94 cartridge kept
;	the fight's pieces (the pf2fight flag, the afight / afwatch assignments, the Fighting penalties $26 / $28 and the
;	instigator's $2A, the punch sounds, the fight frame numbers) and left rts in place of the code: the hooks in
;	src.patch put the 93 code back behind them. Not put back, as in the C port (mods/fight.c): the fighters' name
;	banner. The gloves on the ice: 94 kept 93's glove object (glovestruct, uppads) but not its picture (SPFgloves).
;	The game setup menu's Fighting line (the setuplines mod) picks who starts a fight (Hybrid, NHLPA 93, NHL 92) or turns
;	fighting off for a game (FightOpt 1).
;	The fight frames are NHLPA 93's own when the build found the cartridge (extractFight93.js), else the 94
;	cartridge's nearest frames (its own fight frames are a blank tile).

;	RAM, in the stack's far end (shared with the C port and the season mod's SEASON SETUP: docs in mods/fight/README.md)
FightAvail	equ	PALflag+$680		;word: nonzero = this game has fighting (the menus show a Fighting line)
FightOpt	equ	PALflag+$682		;word: the Fighting line, 0 On, 1 Off, 2 NHLPA 93, 3 NHL 92, 4 Arcade (0 was Hybrid)
FightHorn	equ	PALflag+$684		;word: after the final horn (FightStarsBox): bit 0 the Stars of the Game box is off, bit 1 a
									;fight that started after the horn has no loser yet (it holds the game)

	include	..\Extracted\NHL94\Fight93\fight93.asm

FIGHTSPA	equ	$7000				;fight animations' SPA values from here (94's own SPA values stay below)

FightRts							;the mod's shared rts
	rts

FightChangeOption					;setuplines: the Fighting line, d2 = the step (0: keep it in range). Keeps every
									;register. Also marks the game as one with fighting (FightAvail) for SEASON SETUP;
									;the first time, the line starts at the build's FIGHT_STYLE (FightStyleStart)
	move.w	d0,-(sp)
	tst.w	(FightAvail).w
	bne.s	.had
	move.w	#FightStyleStart,(FightOpt).w
.had	move.w	#1,(FightAvail).w
	move.w	(FightOpt).w,d0
	cmpi.w	#4,d0
	bls.s	.in
	clr.w	d0						;(out of range: On)
.in	add.w	d2,d0
	bpl.s	.pos
	moveq	#4,d0					;On / Off / NHLPA 93 / NHL 92 / Arcade: either way wraps
.pos	cmpi.w	#4,d0
	bls.s	.set
	clr.w	d0
.set	move.w	d0,(FightOpt).w
	move.w	(sp)+,d0
	rts

FightValues							;the Fighting line's values (FightOpt), as User Records' Strings
	String	'On                  '
	String	'Off                 '
	String	'NHLPA 93            '
	String	'NHL 92              '
	String	'Arcade              '

FightNow							;d0 = this game's fight style from the Fighting line: 0 NHL 93's, 1 NHL 92's, 2 On
									;(either way, NHL 92's a third as often), 3 Arcade (either way in full, NHL 92's
									;fights leave 93's check counts; what Hybrid was). Abdul 2026-12-15
	move.w	(FightOpt).w,d0			;(FightOpt 1, Off, gives 2: callers test Off first)
	cmpi.w	#4,d0
	bls.s	.in
	clr.w	d0
.in	move.b	.t(pc,d0.w),d0
	ext.w	d0
	rts
.t	dc.b	2,2,0,1,3
	even

;	---- the animations (frames93.asm), each: 8 direction offsets, the attribute word (0), the frame / time lists.
;	Directions 0-2 take the first list, 3-7 the second (one list: all of them)

FightSPAlist						;base of the fight animation tables (a SPA value is FIGHTSPA + the offset)
SPAfightM	equ	FIGHTSPA+(*-FightSPAlist)	;player throwing off gloves
SPAfightMtab							;(a label of its own: the .t / .r / .l below are local to it)
.t	dc.w	.r-.t,.r-.t,.r-.t,.l-.t,.l-.t,.l-.t,.l-.t,.l-.t,0
.r	dc.w	SPFfight,8,SPFfight+1,8,SPFfight+2,8,SPFfight+3,-6
.l	dc.w	SPFfight,8,SPFfight+1,8,SPFfight+2,8,SPFfight+8,-6
SPAfgrabM	equ	FIGHTSPA+(*-FightSPAlist)	;fighter grabbing
SPAfgrabMtab							;(a label of its own: the .t / .r / .l below are local to it)
.t	dc.w	.r-.t,.r-.t,.r-.t,.l-.t,.l-.t,.l-.t,.l-.t,.l-.t,0
.r	dc.w	SPFfight+3+1,28,SPFfight+3,-4
.l	dc.w	SPFfight+3+6,28,SPFfight+3+5,-4
SPAfheldM	equ	FIGHTSPA+(*-FightSPAlist)	;fighter being held
SPAfheldMtab							;(a label of its own: the .t / .r / .l below are local to it)
.t	dc.w	.r-.t,.r-.t,.r-.t,.l-.t,.l-.t,.l-.t,.l-.t,.l-.t,0
.r	dc.w	SPFfight+3+1,30,SPFfight+3,-4
.l	dc.w	SPFfight+3+6,30,SPFfight+3+5,-4
SPAfhighM	equ	FIGHTSPA+(*-FightSPAlist)	;high punch
SPAfhighMtab							;(a label of its own: the .t / .r / .l below are local to it)
.t	dc.w	.r-.t,.r-.t,.r-.t,.l-.t,.l-.t,.l-.t,.l-.t,.l-.t,0
.r	dc.w	SPFfight+3+2,6,SPFfight+3+3,16,SPFfight+3+2,4,SPFfight+3,-16
.l	dc.w	SPFfight+3+7,6,SPFfight+3+8,16,SPFfight+3+7,4,SPFfight+3+5,-16
SPAflowM	equ	FIGHTSPA+(*-FightSPAlist)	;low punch
SPAflowMtab							;(a label of its own: the .t / .r / .l below are local to it)
.t	dc.w	.r-.t,.r-.t,.r-.t,.l-.t,.l-.t,.l-.t,.l-.t,.l-.t,0
.r	dc.w	SPFfight+3+2,6,SPFfight+3+4,16,SPFfight+3+2,4,SPFfight+3,-16
.l	dc.w	SPFfight+3+7,6,SPFfight+3+9,16,SPFfight+3+7,4,SPFfight+3+5,-16
SPAfhithM	equ	FIGHTSPA+(*-FightSPAlist)	;hit by a high punch
SPAfhithMtab							;(a label of its own: the .t / .r / .l below are local to it)
.t	dc.w	.r-.t,.r-.t,.r-.t,.l-.t,.l-.t,.l-.t,.l-.t,.l-.t,0
.r	dc.w	SPFfight+3+11,16,SPFfight+3,-8
.l	dc.w	SPFfight+3+11,16,SPFfight+3+5,-8
SPAfhitlM	equ	FIGHTSPA+(*-FightSPAlist)	;hit by a low punch
SPAfhitlMtab							;(a label of its own: the .t / .r / .l below are local to it)
.t	dc.w	.r-.t,.r-.t,.r-.t,.l-.t,.l-.t,.l-.t,.l-.t,.l-.t,0
.r	dc.w	SPFfight+3+10,16,SPFfight+3,-8
.l	dc.w	SPFfight+3+10,16,SPFfight+3+5,-8
SPAffallM	equ	FIGHTSPA+(*-FightSPAlist)	;the loser falls
SPAffallMtab							;(a label of its own: the .t / .r / .l below are local to it)
.t	dc.w	.a-.t,.a-.t,.a-.t,.a-.t,.a-.t,.a-.t,.a-.t,.a-.t,0
.a	dc.w	SPFfight+14,8,SPFfight+15,8,SPFfight+16,200,SPFfight+16,-2
SPAfinjuryM	equ	FIGHTSPA+(*-FightSPAlist)	;the loser injured
SPAfinjuryMtab							;(a label of its own: the .t / .r / .l below are local to it)
.t	dc.w	.a-.t,.a-.t,.a-.t,.a-.t,.a-.t,.a-.t,.a-.t,.a-.t,0
.a	dc.w	SPFfight+14,8,SPFfight+15,8,SPFfight+16,20,SPFfinjury,8,SPFfinjury+1,8,SPFfinjury+2,8
	dc.w	SPFfinjury+3,10,SPFfinjury+4,10,SPFfinjury+5,10,SPFfinjury+3,10,SPFfinjury+4,10,SPFfinjury+5,10
	dc.w	SPFfinjury+3,10,SPFfinjury+4,10,SPFfinjury+5,10,SPFfinjury+3,10,SPFfinjury+4,10,SPFfinjury+5,-400
	even

SPAbleedMtab						;a player out for the game (FightGameInjury: SPAinjuryfall with pf2inj): NHLPA 93's
									;SPAinjury1, falling back then lying bleeding (its frames through FightFrameTable)
.t	dc.w	.r-.t,.r-.t,.r-.t,.l-.t,.l-.t,.l-.t,.l-.t,.r-.t,0
.r	dc.w	SPFfallback,6,SPFfallback+1,6,SPFfallback+2,30,SPFinjury1,10,SPFinjury1+1,10,SPFinjury1+2,10
	dc.w	SPFinjury1+3,8,SPFinjury1+4,8,SPFinjury1+5,8,SPFinjury1+3,8,SPFinjury1+4,8,SPFinjury1+5,8
	dc.w	SPFinjury1+3,8,SPFinjury1+4,8,SPFinjury1+5,8,SPFinjury1+3,8,SPFinjury1+4,8,SPFinjury1+5,-900
.l	dc.w	SPFfallback+16,6,SPFfallback+17,6,SPFfallback+18,30,SPFinjury1+6,10,SPFinjury1+7,10,SPFinjury1+8,10
	dc.w	SPFinjury1+9,8,SPFinjury1+10,8,SPFinjury1+11,8,SPFinjury1+9,8,SPFinjury1+10,8,SPFinjury1+11,8
	dc.w	SPFinjury1+9,8,SPFinjury1+10,8,SPFinjury1+11,8,SPFinjury1+9,8,SPFinjury1+10,8,SPFinjury1+11,-900
	even

FightSPAtable						;updateanim / doinput .held: a0 = the animation table of SPA(a3) (94's SPAlist,
									;the fight's above, or the bleeding one for a player out for the game). Keeps every
									;other register
	cmpi.w	#FIGHTSPA,SPA(a3)
	bhs.s	.f
	cmpi.w	#SPAinjuryfall,SPA(a3)
	bne.s	.94
	btst	#pf2inj,pflags2(a3)
	beq.s	.94
	movea.l	#SPAbleedMtab,a0
	rts
.94	movea.l	#SPAlist,a0
	adda.w	SPA(a3),a0
	rts
.f	movea.l	#FightSPAlist-FIGHTSPA,a0
	adda.w	SPA(a3),a0
	rts

;	---- the fight frames' pictures (addframe2)

FightFrameTable						;addframe2: d4 = the frame (11 bits) -> a2 = its frame table, d4 its number there.
									;A fight frame (SPFgloves..SPFPen-1, the gloves on the ice too) is NHLPA 93's (Fight93Frames,
									;as frames 1-24), and so are SPFinjury1..+11 for a player bleeding (SPAinjuryfall, pf2inj)
	movea.l	#Sprites,a2
	adda.l	jimdata(a2),a2
	cmpi.w	#SPFgloves,d4
	blo.s	.x
	cmpi.w	#SPFPen,d4
	bhs.s	.inj
	subi.w	#SPFgloves-1,d4
	movea.l	#Fight93Frames,a2
.x	rts
.inj	cmpi.w	#SPFinjury1,d4
	blo.s	.x
	cmpi.w	#SPFinjury1+12,d4
	bhs.s	.x
	cmpi.w	#SPAinjuryfall,SPA(a3)
	bne.s	.x
	btst	#pf2inj,pflags2(a3)
	beq.s	.x
	subi.w	#SPFinjury1-Fight93Inj,d4
	movea.l	#Fight93Frames,a2
	rts

FightTileAddr						;addframe2: d2.w = a sprite's tile word -> d2.l = its tiles' address. From $4000:
									;NHLPA 93's (Fight93Tiles, wherever the mod's code sits); else 94's from Spritetiles
	cmpi.w	#$4000,d2
	bhs.s	.f
	ext.l	d2
	asl.l	#5,d2
	addi.l	#Spritetiles,d2
	rts
.f	andi.l	#$3FFF,d2
	asl.l	#5,d2
	addi.l	#Fight93Tiles,d2
	rts

;	---- a player out for the game bleeds (FallDown)

FightGameInjury						;FallDown after setInjuryType, a2 = the injured player: with Fighting On, one out for
									;the game (sflags7 bit 5) is marked pf2inj, so his SPAinjuryfall is 93's bleeding
									;SPAinjury1 (FightSPAtable). Returns Z as 'btst #5,(sflags7).w'
	btst	#5,(sflags7).w
	beq.s	.c
	cmpi.w	#1,(FightOpt).w
	beq.s	.c
	bset	#pf2inj,pflags2(a2)
	bra.s	.x
.c	bclr	#pf2inj,pflags2(a2)
.x	btst	#5,(sflags7).w
	rts

;	---- fight ratings (setplayer)

FightRating							;setplayer: a0 = a player's 8 rating bytes, a3 = his struct: fighting(a3) = his Chk/Hnd
									;byte's bits 1-3, or with Fighting On his rating on NHLPA 93's scale: the build's
									;FightRateTable by the hash of his name (the String before a0: a 0, its length, the
									;name), else the cartridge's value mapped (FightCart; the C port's fight_rating).
									;Keeps every register
	movem.l	d0-d5/a1,-(sp)
	moveq	#0,d0
	move.b	pldcheck(a0),d0
	andi.w	#$E,d0
	cmpi.w	#1,(FightOpt).w
	beq.w	.set					;Fighting Off: the cartridge's
	lsr.w	#1,d0
	move.b	FightCart(pc,d0.w),d0
	moveq	#4,d1					;find the name: a 0 and the length L at a0-L
.find	cmpi.w	#42,d1
	bhi.w	.set
	movea.l	a0,a1
	suba.w	d1,a1
	tst.b	(a1)
	bne.s	.nx
	cmp.b	1(a1),d1
	beq.s	.name
.nx	addq.w	#2,d1
	bra.s	.find
.name	addq.l	#2,a1				;the hash: h = h * 31 + each byte up to the pad
	subq.w	#2,d1
	moveq	#0,d2
	moveq	#0,d3
	bra.s	.hn
.hl	move.b	(a1)+,d3
	beq.s	.hd
	move.w	d2,d4
	lsl.w	#5,d2
	sub.w	d4,d2
	add.w	d3,d2
.hn	dbf	d1,.hl
.hd
	IF FightRateCount
	movea.l	#FightRateTable,a1		;binary search (sorted by hash)
	moveq	#0,d3					;lo
	move.w	#FightRateCount-1,d4	;hi
.bs	cmp.w	d4,d3
	bgt.s	.set
	move.w	d3,d5
	add.w	d4,d5
	lsr.w	#1,d5
	move.w	d5,d1
	add.w	d1,d1
	add.w	d1,d1
	cmp.w	0(a1,d1.w),d2
	beq.s	.hit
	bhi.s	.up
	move.w	d5,d4
	subq.w	#1,d4
	bra.s	.bs
.up	move.w	d5,d3
	addq.w	#1,d3
	bra.s	.bs
.hit	move.w	2(a1,d1.w),d0
	ENDIF
.set	move.b	d0,fighting(a3)
	movem.l	(sp)+,d0-d5/a1
	rts
FightCart							;the cartridge's fighting (bits 1-3) on NHLPA 93's scale (fightrate.c CART)
	dc.b	0,2,2,6,10,12,12,14

;	---- hockey93.asm

FightFallDown						;FallDown's first test: Z / N as 'cmpi.w #$B,SCnum(a2)' (bgt: not a player), and a
									;fighter is never knocked down (93's FallDown: btst #pf2fight / bne rtss): gt then too
	btst	#pf2fight,pflags2(a2)
	bne.s	.gt
	cmpi.w	#$B,SCnum(a2)
	rts
.gt	andi	#$F0,ccr				;N Z V C clear: gt
	rts

FightCheck							;checkfight: look for the start of a fight between players a2 & a3 (from checkcx).
									;Needs impact >= 10 on both, no anim lock, no penalty, no goalie, clock running, no
									;highlight and the puck not fighting or on a faceoff. In every style: neither player
									;unavailable (an injured one, those kept off a penalty shot) and no penalty shot (from
									;its call to its end) or shootout: the fight took the puck off its penalty shot job,
									;so play never came back, and an injured player got up to fight. FightSetInst (both ways)
									;decides, with d0 = 10 + max(0, 40 - ChkCnt)/4. If a3 then has pf2fight, both
									;players start fighting and everyone else watches. Not with the Fighting line Off
									;Style (FightNow, the Fighting line) NHL 92's: 92's own tests (hockey.asm checkfight:
									;positions ANDed, knocked down players and a stopped clock allowed), FightRoll92.
									;Hybrid (the default): 93's way, else 92's way, each with its own
									;game's tests. Matches the port's checkfight
	cmpi.w	#1,(FightOpt).w
	beq.w	FightRts				;Fighting Off
	btst	#pf2pen,pflags2(a3)		;caused a penalty
	bne.w	FightRts
	btst	#pf2pen,pflags2(a2)
	bne.w	FightRts
	btst	#pf2unav,pflags2(a3)		;out of play: injured, or kept off a penalty shot
	bne.w	FightRts
	btst	#pf2unav,pflags2(a2)
	bne.w	FightRts
	btst	#2,(BA_PS_flags).w		;a penalty shot under way
	bne.w	FightRts
	btst	#3,(BA_PS_flags).w		;a penalty shot called
	bne.w	FightRts
	btst	#0,(gmode2).w			;a shootout
	bne.w	FightRts
	btst	#gmhl,(gmode).w
	bne.w	FightRts
	btst	#pf2fight,(puckx+pflags2).w
	bne.w	FightRts
	movem.l	d0-d4/a0-a3,-(sp)
	moveq	#0,d4					;d4 = 1: the fight is NHL 92's roll's (Arcade keeps 93's check counts then)
	movea.w	#(puckx-M68K_RAM),a0
	move.w	assnum(a0),d0
	cmpi.b	#pfaceoff,asslist(a0,d0.w)
	beq.w	.ex
	movea.l	a3,a0					;(NOSE4Web N46: no fight with a player going to or from the bench or the
	bsr.w	.away					;box, an injured one skating off among them)
	beq.w	.ex
	movea.l	a2,a0
	bsr.w	.away
	beq.w	.ex
	bsr.w	FightNow
	cmpi.w	#1,d0
	beq.w	.no93					;NHL 92's only
	btst	#pfalock,pflags(a3)		;NHL 93's tests: no one knocked down, no goalie, the clock running,
	bne.w	.no93					;impact >= 10 on both
	btst	#pfalock,pflags(a2)
	bne.w	.no93
	tst.w	position(a3)
	beq.w	.no93					;no fights with goalies
	tst.w	position(a2)
	beq.w	.no93
	btst	#gmclock,(gmode).w
	bne.w	.no93
	cmpi.w	#$A,impact(a3)
	blt.w	.no93					;a3 impact < 10
	cmpi.w	#$A,impact(a2)
	blt.w	.no93					;a2 impact < 10
	moveq	#$28,d0					;40 - ChkCnt
	sub.w	(ChkCnt).w,d0
	bpl.w	.pos
	clr.w	d0
.pos	lsr.w	#2,d0				;d0 = (40 - ChkCnt)/4
	addi.w	#$A,d0					;d0 = fight rating needed by FightSetInst
	bsr.w	FightSetInst
	exg	a2,a3
	bsr.w	FightSetInst
	exg	a2,a3
	btst	#pf2fight,pflags2(a3)	;set by FightSetInst?
	bne.w	.fight
.no93
	bsr.w	FightNow
	tst.w	d0
	beq.w	.ex						;NHL 93's only
	move.w	position(a3),d0			;NHL 92's only test: the two positions ANDed (0: a goalie, or 92's pairs
	and.w	position(a2),d0			;such as a centre and a defenceman). Knocked down players and the checks
	beq.w	.ex						;after the whistle ($100 each) start most of 92's fights
	bsr.w	FightRoll92
	beq.w	.ex
	moveq	#1,d4
.fight
	tst.w	d4						;Arcade: a fight NHL 92's way leaves NHLPA 93's check counts (Abdul 2026-12-15: "in
	beq.s	.reset					;Arcade, 92 fights shouldn't reset the 93 check count")
	bsr.w	FightNow
	cmpi.w	#3,d0
	beq.s	.kept
.reset	clr.w	(ChkCnt).w
	moveq	#$19,d0					;26 players per team
	movea.w	#(tmstruct+pchecks-M68K_RAM),a0	;check count per player
.clr	clr.b	tmsize(a0)			;away team
	clr.b	(a0)+					;home team
	dbf	d0,.clr
.kept
	addi.w	#$3E8,(Crowdlevel).w	;add 1000
	addi.w	#$23,(CwdExciteLvl).w
	bclr	#sfspdir,(sflags).w
	bclr	#sfssdir,(sflags).w
	move.w	SCnum(a3),(puckc).w
	move.w	Ypos(a3),d1				;sets only yc1
	add.w	Ypos(a2),d1
	asr.w	#1,d1
	move.w	d1,(yc1).w
	bset	#sfslock,(sflags).w
	moveq	#2,d1					;make the players face each other
	move.w	(a3),d0
	cmp.w	(a2),d0
	blt.w	.1
	eori.w	#7,d1					;d1 = 5
.1	move.w	d1,facedir(a3)			;a3 faces d1, a2 the opposite way
	eori.w	#7,d1
	move.w	d1,facedir(a2)
	move.l	a3,-(sp)
	bsr.w	.sf
	exg	a2,a3
	bsr.w	.sf
	movea.w	#(SortCords-M68K_RAM),a3
	move.l	#afight+1,d0			;(afwatch: the assignment after afight, as asstab has them)
	moveq	#$B,d1
.0	btst	#pf2fight,pflags2(a3)	;loop over the 12 players
	bne.w	.next
	tst.w	position(a3)			;goalie
	beq.w	.next
	btst	#pf2unav,pflags2(a3)	;unavailable
	bne.w	.next
	jsr	(assinsert).l
.next	adda.w	#SCstruct,a3		;next player
	dbf	d1,.0
	movea.w	#(puckx-M68K_RAM),a3
	bset	#pf2fight,pflags2(a3)
	move.l	#pnothing,d0
	jsr	(assinsert).l
	st	(collflag).w
	clr.w	(FightHorn).w
	btst	#gmeog,(gmode).w		;after the final horn no fighting major holds the game: the fight does, until the
	beq.w	.nh						;loser falls (FightChkHit: PenCntDwn 60), then the game's end goes on as before
	move.w	#2,(FightHorn).w
	move.w	#$7FFF,(PenCntDwn).w
.nh
	movea.l	(sp)+,a3
.ex	movem.l	(sp)+,d0-d4/a0-a3		;restore registers
	rts

.away	move.w	assnum(a0),d0			;Z when a0's job is going to or from the bench or the penalty box
	move.b	asslist(a0,d0.w),d0
	cmpi.b	#abench,d0
	beq.s	.aw
	cmpi.b	#aeben,d0
	beq.s	.aw
	cmpi.b	#apenalty,d0
	beq.s	.aw
	cmpi.b	#adopen,d0
	beq.s	.aw
	cmpi.b	#aepen,d0
.aw	rts

.sf	move.w	SCnum(a2),impactp(a3)	;start fight for a3 against a2
	move.l	#PenFighting,d0			;penalty $26
	jsr	(FightPen).l			;(after the final horn: no call; logged in a season / playoff game)
	move.w	SCnum(a3),d0
	bsr.w	FightSetPlayer
	move.l	#afight,d0
	jsr	(assinsert).l
	bclr	#3,attribute(a3)
	move.w	#$FC00,d1				;Xvel -$400
	cmpi.w	#2,facedir(a3)			;facedir 2?
	beq.w	.sf2
	bset	#3,attribute(a3)		;flip the other way
	neg.w	d1
.sf2	move.w	d1,Xvel(a3)			;store the Xvel
	bset	#pf2unav,pflags2(a3)	;unavailable
	bset	#pf2aip,pflags2(a3)
	bset	#pf2npc,pflags2(a3)		;no player coll
	bclr	#pfalock,pflags(a3)
	move.w	#SPAfightM,d1
	jmp	(SetSPA).l

FightSetInst						;hockey93.asm SetInst. d0 = fight rating a3 needs. Returns unless a3's fighting
									;rating >= d0, a2's >= 2 and a2's >= $10 - 2 * a2's pchecks. Then sets pf2fight on
									;a2 and a3. If a3 was not already fighting, OptPen is not 0 and HV counter & 3 is 0,
									;penalty $2A (instigator) to the first skater on a3's team (not a3) that has no
									;penalty and is available. a3 is restored
	cmp.b	fighting(a3),d0
	bhi.w	FightRts				;a3 fight rating < d0
	cmpi.b	#2,fighting(a2)
	blt.w	FightRts				;a2 fight rating < 2
	clr.w	d1
	move.b	pnum(a2),d1
	movea.w	#(tmstruct-M68K_RAM),a0
	btst	#pfteam,pflags(a2)
	beq.w	.tm
	adda.w	#tmsize,a0
.tm	adda.w	d1,a0					;a0 = a2's slot in its team struct
	move.b	pchecks(a0),d1			;a2 check count
	asl.b	#1,d1
	neg.b	d1
	addi.b	#$10,d1					;d1 = $10 - 2 * check count
	cmp.b	fighting(a2),d1
	bgt.w	FightRts				;a2 fight rating < d1
	bset	#pf2fight,pflags2(a2)
	bset	#pf2fight,pflags2(a3)
	bne.w	FightRts				;a3 was already fighting
	tst.w	(OptPen).w
	beq.w	FightRts
	bsr.w	FightHornNoPen			;after the final horn: no penalty (a season / playoff game logs it)
	bne.w	FightRts
	move.w	(HVcount).l,d0			;HV counter
	andi.w	#3,d0
	bne.w	FightRts				;3 of 4 times no penalty
	movea.l	a3,a4
	moveq	#5,d0
	movea.w	#(SortCords-M68K_RAM),a3
	btst	#pfteam,pflags(a4)
	beq.w	.1
	adda.w	#6*SCstruct,a3
.1	cmpa.w	a3,a4					;loop: skater on a3's team that is not a4
	beq.w	.next
	tst.w	position(a3)
	ble.w	.next
	btst	#pf2pen,pflags2(a3)		;caused a penalty
	bne.w	.next
	btst	#pf2unav,pflags2(a3)	;unavailable
	bne.w	.next
	move.l	#$2A,d0					;penalty $2A
	jsr	(FightPen).l
	movea.l	a4,a3
	rts
.next	adda.w	#SCstruct,a3		;next skater
	dbf	d0,.1
	movea.l	a4,a3
	rts

FightRoll92							;NHL 92's start of a fight (hockey.asm checkfight; the C port's checkfight, mode 2/3).
									;The roll (any fight ratings): random(range) + 64,
									;range = (40 - a3's aggression - a2's) * 128; a fight when it is <= the two impacts
									;added. Then pf2fight on both and, with OptPen, FightInst92 for each. Returns Z set:
									;no fight, Z clear: a fight. Uses d0-d1, a4
	moveq	#$28,d0
	move.b	aggress(a3),d1
	ext.w	d1
	sub.w	d1,d0
	move.b	aggress(a2),d1
	ext.w	d1
	sub.w	d1,d0
	lsl.w	#7,d0					;d0 = range
	jsr	(randomd0).l
	addi.w	#64,d0					;d0 = the roll
	move.w	impact(a3),d1
	add.w	impact(a2),d1
	cmp.w	d1,d0
	bhi.w	.no						;roll > the two impacts: no fight
	bsr.w	FightNow				;On: a third as often (Abdul 2026-12-15: "reduce 92 fights to about 1/3rd as often")
	cmpi.w	#2,d0
	bne.s	.go
	moveq	#3,d0
	jsr	(randomd0).l
	tst.w	d0
	bne.w	.no
.go
	bset	#pf2fight,pflags2(a3)
	bset	#pf2fight,pflags2(a2)
	tst.w	(OptPen).w
	beq.w	.yes
	bsr.w	FightInst92
	exg	a2,a3
	bsr.w	FightInst92
	exg	a2,a3
.yes	moveq	#1,d0				;Z clear
	rts
.no	moveq	#0,d0					;Z set
	rts

FightInst92							;NHL 92's SetInst (hockey.asm): a3 in a shoulder check started the fight: the instigator's
									;penalty ($2A) to the first skater on a3's team (not a3) with no penalty, available.
									;a3 is kept. Uses d0, a4
	bsr.w	FightHornNoPen			;after the final horn: no penalty (a season / playoff game logs it)
	bne.w	FightRts
	cmpi.w	#SPAshoulderchkl,SPA(a3)
	beq.w	.chk
	cmpi.w	#SPAshoulderchkr,SPA(a3)
	bne.w	FightRts				;not in a shoulder check
.chk								;a3 started it
	movea.l	a3,a4
	moveq	#5,d0
	movea.w	#(SortCords-M68K_RAM),a3
	btst	#pfteam,pflags(a4)
	beq.w	.1
	adda.w	#6*SCstruct,a3
.1	cmpa.w	a3,a4					;loop: skater on a3's team that is not a4
	beq.w	.next
	tst.w	position(a3)
	ble.w	.next
	btst	#pf2pen,pflags2(a3)		;caused a penalty
	bne.w	.next
	btst	#pf2unav,pflags2(a3)	;unavailable
	bne.w	.next
	move.l	#$2A,d0					;penalty $2A (instigator): NHL 92's teammate
	jsr	(FightPen).l
	movea.l	a4,a3
	rts
.next	adda.w	#SCstruct,a3		;next skater
	dbf	d0,.1
	movea.l	a4,a3
	rts

FightSetPlayer						;a fighter's pad (hockey93.asm setd0player, changed Abdul 2026-12-15: "if you are player 3
									;or player 4 and you start the fight, that it remains as your player ... if the computer
									;starts a fight on your team and you have multiple players, it should probably randomize
									;between who gets to actually fight"). d0 = the fighter. A pad that plays him keeps him
									;(pads 3 and 4 too). Else every pad on his team (1-4; 93's gave him to pad 1 or 2 only)
									;is a candidate, pads not playing their goalie first, and randomd0 picks one when there
									;are several (with one, no number is drawn, as 93). The port's fight_give_pad. Keeps
									;every register
	movem.l	d0-d6/a0-a1,-(sp)
	move.w	d0,d5					;d5 = the fighter
	cmp.w	(c1playernum).w,d5
	beq.w	.ex
	cmp.w	(c2playernum).w,d5
	beq.w	.ex
	tst.w	(cont3team).w
	beq.w	.c4
	cmp.w	(c3playernum).w,d5
	beq.w	.ex
.c4	tst.w	(cont4team).w
	beq.w	.team
	cmp.w	(c4playernum).w,d5
	beq.w	.ex
.team	cmp.w	#6,d5
	slt	d1
	ext.w	d1
	addq.w	#2,d1					;d1 = 1 home (SCnum < 6), 2 visitors
	moveq	#0,d4					;d4 = the pass: 0 pads not on their goalie, 1 any
.pass	moveq	#0,d2				;d2 = the candidates (bit k: pad k+1)
	moveq	#0,d3					;d3 = how many
	moveq	#0,d0					;d0 = k
	lea	FightPads(pc),a1
.k	movea.w	(a1)+,a0				;the pad's team
	move.w	(a1)+,d6				;the pad's player word
	cmp.w	(a0),d1
	bne.w	.nx
	tst.w	d4
	bne.w	.add
	movea.w	d6,a0
	move.w	(a0),d6					;the pad's player
	cmpi.w	#$B,d6
	bhi.w	.add					;none
	asl.w	#7,d6
	movea.l	#SortCords,a0
	tst.w	position(a0,d6.w)
	beq.w	.nx						;on his goalie: not on the first pass
.add	bset	d0,d2
	addq.w	#1,d3
.nx	addq.w	#1,d0
	cmpi.w	#4,d0
	blt.w	.k
	tst.w	d3
	bne.w	.pick
	addq.w	#1,d4
	cmpi.w	#2,d4
	blt.w	.pass
	bra.w	.ex						;no pad on his team: the computer fights
.pick	moveq	#0,d0
	cmpi.w	#1,d3
	beq.w	.one
	move.w	d3,d0
	jsr	(randomd0).l			;d0 = 0 .. count - 1
.one	moveq	#-1,d4
.f	addq.w	#1,d4				;d4 = the d0-th candidate's k
	btst	d4,d2
	beq.s	.f
	subq.w	#1,d0
	bpl.s	.f
	lea	FightPads(pc),a1
	add.w	d4,d4
	add.w	d4,d4
	movea.w	2(a1,d4.w),a1			;a1 = his new pad's player word
	move.w	(a1),d1					;the pad's old player
	move.w	d5,d0
	jsr	(restorepl).l			;the old one back to the computer, the fighter to the pad
	move.w	d0,(a1)
.ex	movem.l	(sp)+,d0-d6/a0-a1
	rts

FightPads							;FightSetPlayer: each pad's team and player words
	dc.w	(cont1team-M68K_RAM),(c1playernum-M68K_RAM)
	dc.w	(cont2team-M68K_RAM),(c2playernum-M68K_RAM)
	dc.w	(cont3team-M68K_RAM),(c3playernum-M68K_RAM)
	dc.w	(cont4team-M68K_RAM),(c4playernum-M68K_RAM)

;	---- logic93.asm

FightPadInput							;fightinput: controller processing for fighting. d0 = the pad's direction bits,
									;d1 = its new buttons, a3 = the fighter
	tst.w	temp3(a3)
	bmi.w	FightRts				;exit if fight is over
	tst.w	(PenCntDwn).w
	bmi.w	FightRts				;exit if fight is over
	cmpi.w	#SPAfightM,SPA(a3)
	beq.w	FightRts				;exit if this player is not in ready position
	move.w	d0,d2					;dpad input
	move.w	d1,-(sp)				;new button presses
	btst	#3,d2
	bne.w	.noa
	andi.w	#7,d2
	jsr	(playeracc).l				;move player
.noa	move.w	(xc1).w,d0			;keep the players face to face and in range of xc1
	addi.w	#$C,d0
	cmpi.w	#2,facedir(a3)
	bne.w	.0
	subi.w	#$18,d0					;xc1 - 12
.0	sub.w	(a3),d0					;d0 = target x - own x
	move.w	Xvel(a3),d1
	eor.w	d0,d1
	bpl.w	.ind
	tst.w	d0
	bpl.w	.1
	neg.w	d0
.1	muls.w	Xvel(a3),d0				;opposite signs: Xvel -= |dx| * Xvel / 16
	asr.l	#4,d0
	sub.w	d0,Xvel(a3)
.ind	move.w	(sp)+,d1			;d1 = new button presses again
	bset	#pf2aip,pflags2(a3)		;start a punch if none is running: C high, B low, A grab
	bne.w	FightRts
	move.w	d1,d2
	move.w	#SPAfhighM,d1
	btst	#cbut,d2
	bne.w	.spa
	move.w	#SPAflowM,d1
	btst	#bbut,d2
	bne.w	.spa
	move.w	#SPAfgrabM,d1
	btst	#abut,d2
	bne.w	.spa
	bclr	#pf2aip,pflags2(a3)		;clear anim in prog if none
	rts
.spa	jmp	(SetSPA).l

FightAss							;assfight (asstab afight): fighting logic. a3 = player, d7 = frames elapsed
	btst	#pfalock,pflags(a3)		;check if animation lock
	bne.w	FightRts
	btst	#gmeog,(gmode).w		;after the final horn: the stars box off while they fight, back after
	beq.w	.nhorn
	bsr.w	FightStarsBox
.nhorn
	tst.w	(PenCntDwn).w			;fight over?
	bmi.w	.nothing
	bclr	#pfna,pflags(a3)		;clear new assignment
	beq.w	.nna					;not first time through
	jsr	(getpde).l					;strength = energy * fighting / 4096, min 5
	move.b	fighting(a3),d1
	ext.w	d1
	mulu.w	d1,d0
	lsr.w	#8,d0
	lsr.w	#4,d0
	cmp.w	#5,d0
	bgt.w	.s
	moveq	#5,d0					;min strength is 5
.s	move.w	d0,temp3(a3)			;temp3 = strength
	clr.w	temp2(a3)
	move.w	#$FFFF,temp4(a3)		;temp4 = banner timer (no banner in 94)
	cmpi.w	#2,facedir(a3)
	bne.w	.nna
	move.w	#$5A,temp4(a3)
.nna	sub.w	d7,temp4(a3)		;frames elapsed from temp4
	tst.w	temp3(a3)				;temp3 < 0: fight over for this player
	bmi.w	FightRts
	move.w	impactp(a3),d0			;a0 = opponent; scroll lock x = midpoint of both
	asl.w	#scsize,d0
	movea.w	#(SortCords-M68K_RAM),a0
	adda.w	d0,a0
	move.w	(a3),d0
	add.w	(a0),d0
	asr.w	#1,d0
	move.w	d0,(xc1).w
	btst	#pfjoycon,pflags(a3)	;computer fighter: punch when the opponent is within 20 px
	bne.w	.j
	bset	#pf2aip,pflags2(a3)
	bne.w	.j
	move.w	(a3),d0
	sub.w	(a0),d0
	move.w	Xvel(a3),d1
	asr.w	#8,d1
	add.w	d1,d0
	move.w	Xvel(a0),d1
	asr.w	#8,d1
	sub.w	d1,d0
	cmp.w	#20,d0
	bgt.w	.j
	cmp.w	#-20,d0
	blt.w	.j
	moveq	#8,d0					;random: grab 1/8, else high or low punch
	jsr	(randomd0).l
	cmp.w	#2,d0
	bls.w	.p
	andi.w	#1,d0
.p	asl.w	#1,d0
	lea	.al(pc),a1
	move.w	(a1,d0.w),d1
	jsr	(SetSPA).l
.j	bsr.w	FightChkHit				;check whether this punch connected
	cmpi.w	#SPAfheldM,SPA(a3)		;pull toward the fight x unless in ready stance or human (held: always)
	beq.w	.njc
	cmpi.w	#SPAfightM,SPA(a3)
	beq.w	.jc
	btst	#pfjoycon,pflags(a3)
	bne.w	.jc
.njc	move.w	(xc1).w,d0			;target x = xc1 + 10 (-10 when facing 2); Xvel += dx * 32
	addi.w	#$A,d0
	cmpi.w	#2,facedir(a3)
	bne.w	.0
	subi.w	#$14,d0
.0	sub.w	(a3),d0
	asl.w	#5,d0
	add.w	d0,Xvel(a3)
.jc	move.w	(yc1).w,d1				;Yvel = (yc1 - Ypos) * 256, clamped +-$1000
	sub.w	Ypos(a3),d1
	asl.w	#8,d1
	cmp.w	#$1000,d1
	blt.w	.y1
	move.w	#$1000,d1
.y1	cmp.w	#-$1000,d1
	bgt.w	.y2
	move.w	#$F000,d1
.y2	move.w	d1,Yvel(a3)
	rts
.nothing	jmp	(donothing).l
.al	dc.w	SPAfhighM				;punch animations: high, low, grab
	dc.w	SPAflowM
	dc.w	SPAfgrabM

FightChkHit							;chkhit: a3 = player, a0 = opponent. When a3's frame changed: the gloves dropped, or
									;a punch frame with the opponent in reach hits
	movem.l	d0/a0-a3,-(sp)
	move.w	frame(a3),d0
	cmp.w	oldframe(a3),d0
	beq.w	.ex
	cmp.w	#SPFfight+2,d0			;gloves dropped
	beq.w	.dropped
	move.w	(a3),d0					;opponent within 22 px in x and 8 px in y
	sub.w	(a0),d0
	cmp.w	#22,d0
	bgt.w	.ex
	cmp.w	#-22,d0
	blt.w	.ex
	move.w	Ypos(a3),d0
	sub.w	Ypos(a0),d0
	cmp.w	#8,d0
	bgt.w	.ex
	cmp.w	#-8,d0
	blt.w	.ex
	move.w	frame(a3),d0			;+6 (+11) high hit, +7 (+12) low hit, +4 (+9) grab
	cmp.w	#SPFfight+6,d0
	beq.w	.hithigh
	cmp.w	#SPFfight+6+5,d0
	beq.w	.hithigh
	cmp.w	#SPFfight+7,d0
	beq.w	.hitlow
	cmp.w	#SPFfight+7+5,d0
	beq.w	.hitlow
	cmp.w	#SPFfight+4,d0
	beq.w	.grab
	cmp.w	#SPFfight+4+5,d0
	beq.w	.grab
.ex	movem.l	(sp)+,d0/a0-a3
	rts
.dropped	bclr	#pf2npc,pflags2(a3)	;gloves dropped: player collisions again
	move.w	(xc1).w,d0				;glovecords = (xc1 clamped to +-90, /4, never 0 ; yc1/4)
	cmp.w	#90,d0
	blt.w	.chkneg
	moveq	#$5A,d0
.chkneg	cmp.w	#-90,d0
	bgt.w	.drcont
	moveq	#-$5A,d0
.drcont	asr.w	#2,d0
	bne.w	.dr0
	addq.w	#1,d0
.dr0	move.b	d0,(glovecords).w
	move.w	(yc1).w,d0
	asr.w	#2,d0
	move.b	d0,(glovecords+1).w
	bra.s	.ex
.grab	exg	a0,a3					;a3 = victim: held
	bset	#pf2aip,pflags2(a3)
	move.w	#SPAfheldM,d1
	jsr	(SetSPA).l
	bra.s	.ex
.hithigh	exg	a0,a3				;a3 = victim; crowd + knock back; temp3 -1 (<0: lost the fight)
	bsr.w	.cwd
	bset	#pf2aip,pflags2(a3)
	subq.w	#1,temp3(a3)
	bmi.w	.fall
	move.w	#SPAfhithM,d1
	jsr	(SetSPA).l
	move.w	#SFXhithigh,-(sp)
	jsr	(sfx).l
	bra.w	.ex
.hitlow	exg	a0,a3
	bsr.w	.cwd
	bset	#pf2aip,pflags2(a3)
	subq.w	#1,temp3(a3)
	bmi.w	.fall
	move.w	#SPAfhitlM,d1
	jsr	(SetSPA).l
	move.w	#SFXhitlow,-(sp)
	jsr	(sfx).l
	bra.w	.ex
.cwd	addi.w	#$50,(Crowdlevel).w		;crowd reacts; push the hit player (a3) back by the puncher's (a0) strength
	addi.w	#$A,(CwdExciteLvl).w
	moveq	#5,d0
	add.w	temp3(a0),d0
	mulu.w	#$1F4,d0				;500
	cmpi.w	#2,facedir(a3)
	bne.w	.xveladj
	neg.w	d0
.xveladj	add.w	d0,Xvel(a3)
	rts
.fall	movem.l	a1,-(sp)			;a3 lost: the puncher's (a0) penalty becomes the fighting major, maybe an injury
	movea.w	#(PenBuf-2-M68K_RAM),a1	;(93 searched on from the scoring summary's end, the word before PenBuf)
.loop	addq.w	#2,a1
	cmpa.w	#(PenBuf+2*MaxPen-M68K_RAM),a1	;(not found: none to change)
	bhi.s	.nf
	cmpi.b	#PenFighting,(a1)
	bne.s	.loop
	move.b	1(a1),d0
	andi.w	#$F,d0
	cmp.w	SCnum(a0),d0
	bne.s	.loop
	move.b	#PenFighting2,(a1)
.nf	movem.l	(sp)+,a1
	move.w	#$3C,(PenCntDwn).w		;60
	bclr	#1,(FightHorn+1).w		;a loser: a fight after the horn no longer holds the game
	move.w	#$FFFF,temp3(a0)
	addi.w	#$258,(Crowdlevel).w	;600
	addi.w	#$1E,(CwdExciteLvl).w
	moveq	#$3C,d0
	jsr	(randomd0).l
	cmp.b	checking(a0),d0
	bgt.w	.noinj
	btst	#gmeog,(gmode).w		;after the final horn: no injury, the loser falls
	bne.w	.noinj
	move.w	#$B4,(PenCntDwn).w		;180: player is injured
	bset	#pf2inj,pflags2(a3)
	move.w	#SPAfinjuryM,d1
	jsr	(SetSPA).l
	bsr.w	FightClearMessageLine
	movea.w	a3,a2
	jsr	(setInjuryType).l
	move.w	#$112C,tmpdst(a0,d1.w)	;over setInjuryType's result
	move.w	#3,(InjCntDown).w
	bra.w	.ex
.noinj	move.w	#SPAffallM,d1		;no injury: loser falls, crowd cheers if loser is visitors, boos if home
	jsr	(SetSPA).l
	move.w	#SFXcrowdcheer,-(sp)
	btst	#pfteam,pflags(a3)
	bne.w	.snd
	move.w	#SFXcrowdboo,(sp)
.snd	jsr	(song).l
	bra.w	.ex

FightPen							;the fight's AddPenalty2 (d0 = penalty, a3 = player). After the final horn (gmeog) no call
									;(no referee, box or penalty screen); in a season or playoff game the penalty still goes
									;into the game's stats (Abdul 2026-12-15: "in season/playoff mode for end of game fights
									;the penalties should be tracked, but again shouldn't have the penalty scene play out"):
									;InProgress's log (PenSum), the team's penalties and minutes and his PIM
	btst	#gmeog,(gmode).w
	bne.s	.horn
	jmp	(AddPenalty2).l
.horn	bsr.w	FightHornTracked
	beq.w	FightRts				;not a season / playoff game: dropped
	movem.l	d0-d2/a0-a4,-(sp)
	movea.l	#Penaltylist,a1
	adda.w	0(a1,d0.w),a1
	clr.w	d2
	move.b	penmins(a1),d2
	ble.w	.ex						;no minutes
	move.w	d0,d1					;d1 = penalty
	jsr	(GetPeriodTimeRemaining).l
	movea.w	#(PenSum-M68K_RAM),a4
	adda.w	(PenSumLength).w,a4
	cmpi.w	#$EC,(PenSumLength).w	;log full: the last entry again (as InProgress)
	beq.s	.full
	addq.w	#4,(PenSumLength).w
.full	move.w	d0,(a4)+			;time
	move.b	d1,(a4)+				;penalty
	movea.w	#(tmstruct-M68K_RAM),a2
	btst	#pfteam,pflags(a3)
	beq.s	.home
	bset	#7,-1(a4)				;visitors
	lea	tmsize(a2),a2
.home	move.b	pnum(a3),(a4)			;player
	addq.w	#1,tmPenalties(a2)
	add.w	d2,tmPenmin(a2)
	move.b	pnum(a3),d0
	ext.w	d0
	addi.w	#$102,d0				;his penalty minutes (byte at $102+pnum)
	add.b	d2,0(a2,d0.w)
.ex	movem.l	(sp)+,d0-d2/a0-a4
	rts

FightHornTracked					;Z clear: a season's game, or a playoff game (Play Mode 1-3). Keeps all registers
	IF SEASON
	btst	#3,(GameFlags).w		;a season's game (it plays as Regular Season, OptPlayMode 0)
	bne.s	.y
	ENDIF
	tst.w	(OptPlayMode).w
	beq.s	.n
	cmpi.w	#3,(OptPlayMode).w
	bhi.s	.n
.y	andi	#$FB,ccr				;Z clear
	rts
.n	ori	#4,ccr					;Z set
	rts

FightHornNoPen						;Z clear: after the final horn and not a season / playoff game (no penalty at all)
	btst	#gmeog,(gmode).w
	beq.s	.r						;Z set: before the horn
	bsr.w	FightHornTracked
	eori	#4,ccr					;tracked -> Z set
.r	rts

FightStarsBox						;FightAss after the final horn (gmeog). A fight then is for fun (Abdul 2026-12-15: "you can
									;get into a fight after the game, its actually fun and i want to leave it in, but the 3 stars
									;banner has to disappear or be out of the way, and there should be no penalty called"): no
									;fighting major or instigator minor, no injury, and the Stars of the Game box (ShowThreeStars)
									;is taken off while the fight goes on (PenCntDwn >= 0) and put back, with the same three stars
									;(no song), once it is over. FightHorn: bit 0 while it is off; bit 1 (a fight that started
									;after the horn, no loser yet) keeps PenCntDwn up: the end of game's own call can set it
									;lower after the fight started
	movem.l	d0-d5/a0-a4,-(sp)
	btst	#1,(FightHorn+1).w
	beq.w	.nhold
	move.w	#$7FFF,(PenCntDwn).w	;no loser yet: the game waits
.nhold	tst.w	(PenCntDwn).w
	bmi.w	.back					;the fight is over
	btst	#0,(FightHorn+1).w
	bne.w	.ex						;already off
	btst	#gmstars,(gmode).w
	beq.w	.ex						;not up (yet: when ShowThreeStars draws it, the next frame takes it off)
	bset	#0,(FightHorn+1).w
	jsr	(printz).l				;where ShowThreeStars put it: blank tiles
	String	CC_Font1Pri,2,$E
	moveq	#$1C,d0
	moveq	#9,d1
	move.w	#$7FF,d2
	jsr	(eraser).l
	bra.w	.ex
.back	bclr	#0,(FightHorn+1).w
	beq.w	.ex						;not taken off
	jsr	(printz).l				;ShowThreeStars' box again (setup94.asm), without its song
	String	CC_Font1Pri,2,$E
	moveq	#$1C,d0
	moveq	#9,d1
	jsr	(Framer).l
	jsr	(printz).l
	String	CC_Font1Pri,9,$10,'Stars of the Game',CC_Font1Pri,3,$F
	movea.l	#Rinktilelist,a1
	movea.w	#null,a2
	adda.l	jimdata(a1),a1
	moveq	#$D,d0
	moveq	#$5B,d1
	moveq	#6,d2
	moveq	#4,d3
	move.w	(rinkvrcset).w,d4
	clr.w	d5
	jsr	(dobitmap).l
	jsr	(CalcStarScores).l
	move.w	#$12,(printy).w
	moveq	#2,d2					;3 stars
.loop	jsr	(TakeTopStarScore).l	;a2 = team, d0 = player
	move.w	#$1A,(printx).w
	addq.w	#1,(printy).w
	movea.l	tmdata(a2),a1
	adda.w	Teamname(a1),a1
	adda.w	(a1),a1
	jsr	(print).l
	jsr	(getname).l				;a1 = number and name of player d0
	move.w	#3,(printx).w
	jsr	(print).l
	dbf	d2,.loop
.ex	movem.l	(sp)+,d0-d5/a0-a4
	rts

FightClearMessageLine				;logic93.asm ClearMessageLine
	jsr	(printz).l
	String	CC_Font1Pri,0,1,0
	moveq	#$28,d0
	moveq	#5,d1
	move.w	#$7FF,d2
	jmp	(eraser).l

FightWatch							;assfwatch (asstab afwatch): a player watching the fight skates to a spot 80 px
									;from it, a new one every second. a3 = player, d7 = frames elapsed
	btst	#pfalock,pflags(a3)
	bne.w	FightRts
	btst	#pfjoycon,pflags(a3)
	bne.w	FightRts
	bclr	#pfna,pflags(a3)
	beq.w	.nna
	clr.w	temp1(a3)
.nna	sub.w	d7,temp1(a3)		;every 60 frames pick a new spot
	bpl.w	.go
	addi.w	#$3C,temp1(a3)
	move.w	(a3),d0					;spot = 80 px from the fight (xc1,yc1) along the line to the player
	sub.w	(xc1).w,d0
	move.w	Ypos(a3),d1
	sub.w	(yc1).w,d1
	movem.w	d0-d1,-(sp)
	muls.w	d0,d0
	muls.w	d1,d1
	add.l	d1,d0
	jsr	(Sroot).l
	move.w	d0,d2
	bne.w	.d
	moveq	#1,d2
.d	movem.w	(sp)+,d0-d1
	muls.w	#$50,d0
	divs.w	d2,d0
	add.w	(xc1).w,d0
	move.w	#$7E,d3
	cmp.w	d3,d0
	blt.w	.x0
	move.w	d3,d0
.x0	neg.w	d3
	cmp.w	d3,d0
	bgt.w	.x1
	move.w	d3,d0
.x1	move.w	d0,temp3(a3)			;temp3 = target x
	muls.w	#$50,d1
	divs.w	d2,d1
	add.w	(yc1).w,d1
	move.w	d1,temp4(a3)
.go	move.w	temp3(a3),d0			;skate to the spot
	move.w	temp4(a3),d1
	lea	FightRts(pc),a0
	jsr	(skateto).l
	jmp	(check4check).l
