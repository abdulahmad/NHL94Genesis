;	Playoff seeding, schedule, series tracking, and PlayoffTreeScreen. Ported from NHL 95 awards95.asm.
	IF LEAGUE=32
InitPlayoffs	;InitPlayoffs_0 with the save RAM mapped in (mods/savemap: a ROM over 2 MB keeps the ROM at $200000 otherwise)
	jsr	(SramIn).l
	bsr.w	InitPlayoffs_0
	jmp	(SramOut).l		;(keeps the flags)
InitPlayoffs_0	;LEAGUE=32: the league's format (SeasonFormat). SFSeeding 1: each division's bracket (SeedConference: the top 3 of each
	;division and 2 wild cards, or the top 4); 0: the top 8 of each conference, 2: the top 16 of the league (SeedOrder, PairSeeds)
	movem.l	d0-d7/a0-a6,-(sp)
	movea.l	#StandingsBuf,a0
	jsr	(ReadStandings).l
	bsr.w	CalcSeedPoints
	movea.l	#SaveRAM+2*SRPOPairings,a3
	cmpi.b	#1,(SeasonFormat+SFSeeding).l
	bne.w	.seeds
	movea.l	#SeasonFormat+SFGroups,a5	;(the first conference's two divisions, then the second's: 9 bytes each)
	bsr.w	SeedConference
	bsr.w	SeedConference
	bra.w	.done
.seeds
	bsr.w	SeedOrder
	bsr.w	PairSeeds
.done
	jsr	(MakeSRAMChecksum).l
	movem.l	(sp)+,d0-d7/a0-a6
	rts

SeedList equ AwardIds+$100				;(LEAGUE=32 seeding scratch, in the award candidates' room) the 16 seeds
SeedWin equ AwardIds+$110				;a conference's division winners
SeedRest equ AwardIds+$118				;its other sure places, then the best of the pool
SeedPool equ AwardIds+$140				;the rest of its teams (or the league's)
SeedDiv equ AwardIds+$160				;a division, sorted
SeedTeams equ AwardIds+$170				;ReseedRound: a group's teams
SeedRanks equ AwardIds+$180				;and their places in SeedList

SeedOrder	;SeedList = the 16 playoff teams in seed order: the first conference's 1 to 8, then the second's (SFSeeding 2: the
	;league's 1 to 16), from SeedPoints / SeedGames (CalcSeedPoints)
	movem.l	d0-d7/a0-a6,-(sp)
	cmpi.b	#2,(SeasonFormat+SFSeeding).l
	bne.w	.conf
	SeasonCount	d0
	move.w	d0,(SeedCount).w
	movea.l	#SeedPool,a0
	clr.w	d1
.all
	move.b	d1,(a0)+
	addq.w	#1,d1
	cmp.w	d0,d1
	blt.s	.all
	movea.l	#SeedPool,a0
	bsr.w	SortSeedsKeep
	movea.l	#SeedList,a0
	movea.l	#SeedPool,a1
	moveq	#15,d0
	bsr.w	CopyBytes
	bra.w	.exit
.conf
	movea.l	#SeedList,a4
	moveq	#0,d6
	moveq	#0,d7
	move.b	(SeasonFormat+SFConfDivs).l,d7
	bsr.w	SeedConf8
	movea.l	#SeedList+8,a4
	move.w	d7,d6
	moveq	#0,d7
	move.b	(SeasonFormat+SFDivisions).l,d7
	sub.w	d6,d7
	bsr.w	SeedConf8
.exit
	movem.l	(sp)+,d0-d7/a0-a6
	rts

SeedConf8	;The conference of divisions d6 (the first) to d6 + d7 - 1: its 8 seeds to a4. Each division's top SFSpots are in, the
	;rest of the 8 the pool's best; SFWinnersFirst (and SFSpots): the division winners take the top seeds
	movem.l	d0-d7/a0-a6,-(sp)
	movea.l	#SeedWin,a3				;a3, a5, a6: the winners, the other sure places, the pool
	movea.l	#SeedRest,a5
	movea.l	#SeedPool,a6
	move.w	d6,d3					;d3 = the division, d2 = past the last
	move.w	d6,d2
	add.w	d7,d2
.div
	cmp.w	d2,d3
	bge.w	.divsdone
	move.w	d3,d0
	mulu.w	#9,d0
	movea.l	#SeasonFormat+SFGroups,a0
	adda.w	d0,a0
	movea.l	#SeedDiv,a1
	movem.l	d2-d3/a3,-(sp)
	bsr.w	SeedDivision			;SeedDiv = the division by points, d0 = its teams
	movem.l	(sp)+,d2-d3/a3
	moveq	#0,d1
	move.b	(SeasonFormat+SFSpots).l,d1	;d1 = its sure places
	cmp.w	d0,d1
	ble.w	.spots
	move.w	d0,d1
.spots
	movea.l	#SeedDiv,a1
	clr.w	d4
.team
	cmp.w	d0,d4
	bge.w	.nextdiv
	move.b	(a1,d4.w),d5
	tst.w	d4
	bne.w	.notfirst
	tst.w	d1
	beq.w	.pool
	move.b	d5,(a3)+				;the winner
	bra.w	.nextteam
.notfirst
	cmp.w	d1,d4
	bge.w	.pool
	move.b	d5,(a5)+				;a sure place
	bra.w	.nextteam
.pool
	move.b	d5,(a6)+
.nextteam
	addq.w	#1,d4
	bra.s	.team
.nextdiv
	addq.w	#1,d3
	bra.w	.div
.divsdone
	move.l	a6,d0					;the pool by points, its best to SeedRest until 8 are in
	sub.l	#SeedPool,d0
	cmpi.w	#2,d0
	blt.w	.poolsorted
	move.w	d0,(SeedCount).w
	movea.l	#SeedPool,a0
	bsr.w	SortSeedsKeep
.poolsorted
	move.l	a3,d5					;d5 = the winners
	sub.l	#SeedWin,d5
	movea.l	#SeedPool,a1
.fill
	move.l	a5,d0
	sub.l	#SeedRest,d0
	add.w	d5,d0
	cmpi.w	#8,d0
	bge.w	.full
	move.b	(a1)+,(a5)+
	bra.s	.fill
.full
	moveq	#1,d4					;d4 1: all 8 by points
	tst.b	(SeasonFormat+SFWinnersFirst).l
	beq.w	.join
	tst.b	(SeasonFormat+SFSpots).l
	beq.w	.join
	clr.w	d4						;the winners first, by points, then the rest by points
	cmpi.w	#2,d5
	blt.w	.w1
	move.w	d5,(SeedCount).w
	movea.l	#SeedWin,a0
	bsr.w	SortSeedsKeep
.w1
	moveq	#8,d0
	sub.w	d5,d0
	cmpi.w	#2,d0
	blt.w	.join
	move.w	d0,(SeedCount).w
	movea.l	#SeedRest,a0
	bsr.w	SortSeedsKeep
.join
	movea.l	#SeedWin,a0				;the rest after the winners (SeedWin has room for 8)
	adda.w	d5,a0
	movea.l	#SeedRest,a1
	moveq	#7,d0
	sub.w	d5,d0
	bsr.w	CopyBytes
	tst.w	d4
	beq.w	.out
	move.w	#8,(SeedCount).w
	movea.l	#SeedWin,a0
	bsr.w	SortSeedsKeep
.out
	movea.l	a4,a0
	movea.l	#SeedWin,a1
	moveq	#7,d0
	bsr.w	CopyBytes
.exit
	movem.l	(sp)+,d0-d7/a0-a6
	rts

SortSeedsKeep	;SortSeeds, every register kept
	movem.l	d0-d7/a0-a6,-(sp)
	bsr.w	SortSeeds
	movem.l	(sp)+,d0-d7/a0-a6
	rts

PairSeeds	;The first round's pairings (a3, save RAM SRPOPairings) from SeedList: each conference 1 v 8, 4 v 5, 2 v 7, 3 v 6 (the
	;fixed bracket's order: the winners of each two series next to each other meet); SFSeeding 2: 1 v 16, 8 v 9 ... over the league
	movem.l	d0-d2/a0-a1,-(sp)
	movea.l	#SeedPositions,a0
	cmpi.b	#2,(SeasonFormat+SFSeeding).l
	bne.w	.1
	adda.w	#16,a0
.1
	movea.l	#SeedList,a1
	moveq	#15,d1
.pair
	clr.w	d2
	move.b	(a0)+,d2
	clr.w	d0
	move.b	(a1,d2.w),d0
	move.w	d0,(a3)+
	dbf	d1,.pair
	movem.l	(sp)+,d0-d2/a0-a1
	rts

SeedPositions	;the seed (SeedList place) at each first-round pairing place: by conference, then over the league
	dc.b	0,7,3,4,1,6,2,5,8,15,11,12,9,14,10,13
	dc.b	0,15,7,8,3,12,4,11,1,14,6,9,2,13,5,10

SeedIndex	;d0 = the team d0's place in SeedList (16: none)
	movem.l	d1/a0,-(sp)
	movea.l	#SeedList,a0
	clr.w	d1
.find
	cmp.b	(a0,d1.w),d0
	beq.w	.found
	addq.w	#1,d1
	cmpi.w	#16,d1
	blt.s	.find
.found
	move.w	d1,d0
	movem.l	(sp)+,d1/a0
	rts

ReseedRound	;ReseedRound_0 with the save RAM mapped in (mods/savemap: a ROM over 2 MB keeps the ROM at $200000 otherwise)
	jsr	(SramIn).l
	bsr.w	ReseedRound_0
	jmp	(SramOut).l		;(keeps the flags)
ReseedRound_0	;LEAGUE=32, SFReseed: the round's pairings (SRPORound, CollectSeriesWinners') again, in each conference (SFSeeding 2:
	;over the league) the best seed left v the worst left, the second best v the second worst. Seeds as the playoffs began:
	;the regular season's standings (SeedOrder)
	movem.l	d0-d7/a0-a6,-(sp)
	tst.b	(SeasonFormat+SFReseed).l
	beq.w	.exit
	cmpi.b	#1,(SeasonFormat+SFSeeding).l
	beq.w	.exit
	move.b	(SeasonDay+1).w,-(sp)
	bclr	#5,(SeasonDay+1).w
	movea.l	#StandingsBuf,a0
	jsr	(ReadStandings).l
	move.b	(sp)+,(SeasonDay+1).w
	bsr.w	CalcSeedPoints
	bsr.w	SeedOrder
	move.w	(SaveRAM+2*(SRPORound+1)).l,d0
	andi.w	#$FF,d0
	add.w	d0,d0
	movea.l	#SaveRAM+2*SRPOPairings,a0
	movea.l	#RoundSeriesOffsets,a1
	adda.w	(a1,d0.w),a0
	movea.l	#SeriesCountTbl,a1
	move.w	(a1,d0.w),d5
	add.w	d5,d5					;d5 = the round's teams
	move.w	d5,d6					;d6 = a group's
	cmpi.b	#2,(SeasonFormat+SFSeeding).l
	beq.w	.size
	lsr.w	#1,d6
.size
	cmpi.w	#4,d6
	blt.w	.exit
.group
	clr.w	d1
.rank
	move.w	d1,d2
	add.w	d2,d2
	move.w	(a0,d2.w),d0
	movea.l	#SeedTeams,a1
	move.b	d0,(a1,d1.w)
	bsr.w	SeedIndex
	movea.l	#SeedRanks,a1
	move.b	d0,(a1,d1.w)
	addq.w	#1,d1
	cmp.w	d6,d1
	blt.s	.rank
.pass
	clr.w	d4						;(bubble sort by place in SeedList: the best first)
	clr.w	d1
.cmp
	movea.l	#SeedRanks,a1
	move.b	(a1,d1.w),d2
	cmp.b	1(a1,d1.w),d2
	bls.w	.inorder
	move.b	1(a1,d1.w),(a1,d1.w)
	move.b	d2,1(a1,d1.w)
	movea.l	#SeedTeams,a1
	move.b	(a1,d1.w),d2
	move.b	1(a1,d1.w),(a1,d1.w)
	move.b	d2,1(a1,d1.w)
	moveq	#1,d4
.inorder
	addq.w	#1,d1
	move.w	d6,d2
	subq.w	#1,d2
	cmp.w	d2,d1
	blt.s	.cmp
	tst.w	d4
	bne.s	.pass
	clr.w	d1
.write
	movea.l	#SeedTeams,a1
	clr.w	d0
	move.b	(a1,d1.w),d0
	move.w	d0,(a0)+
	move.w	d6,d2
	subq.w	#1,d2
	sub.w	d1,d2
	move.b	(a1,d2.w),d0
	move.w	d0,(a0)+
	addq.w	#1,d1
	move.w	d6,d2
	lsr.w	#1,d2
	cmp.w	d2,d1
	blt.s	.write
	sub.w	d6,d5
	bgt.w	.group
	jsr	(MakeSRAMChecksum).l
.exit
	movem.l	(sp)+,d0-d7/a0-a6
	rts

RoundWins32	;RoundWins32_0 with the save RAM mapped in (mods/savemap: a ROM over 2 MB keeps the ROM at $200000 otherwise)
	jsr	(SramIn).l
	bsr.w	RoundWins32_0
	jmp	(SramOut).l		;(keeps the flags)
RoundWins32_0	;d6 = the wins a series of the round (SRPORound) needs: the league's (SFWins), 1 without best of seven (SeasonFlags bit 1)
	movem.l	d0/a0,-(sp)
	moveq	#1,d6
	btst	#1,(SeasonDay+1).w
	beq.w	.exit
	move.w	(SaveRAM+2*(SRPORound+1)).l,d0
	andi.w	#3,d0
	movea.l	#SeasonFormat+SFWins,a0
	move.b	(a0,d0.w),d6
.exit
	movem.l	(sp)+,d0/a0
	rts

SeedConference	;a5 = the conference's two divisions in SeasonFormat (count, 8 teams each; advanced), a3 = its 4 pairings (advanced).
	;AwardIds: +0 and +8 the divisions by points, +$10 the wild card pool, +$20 the two division winners, +$22 / +$23 the
	;divisions' counts
	movea.l	a5,a0
	lea	9(a5),a5
	movea.l	#AwardIds,a1
	bsr.w	SeedDivision
	move.b	d0,(AwardIds+$22).l
	movea.l	a5,a0
	lea	9(a5),a5
	movea.l	#AwardIds+8,a1
	bsr.w	SeedDivision
	move.b	d0,(AwardIds+$23).l
	movea.l	#AwardIds+$10,a0			;the wild card pool: the rest of both divisions
	movea.l	#AwardIds+3,a1
	clr.w	d0
	move.b	(AwardIds+$22).l,d0
	subq.w	#4,d0
	bmi.w	.1
	bsr.w	CopyBytes
.1
	movea.l	#AwardIds+$B,a1
	clr.w	d0
	move.b	(AwardIds+$23).l,d0
	subq.w	#4,d0
	bmi.w	.2
	bsr.w	CopyBytes
.2
	clr.w	d0
	move.b	(AwardIds+$22).l,d0
	add.b	(AwardIds+$23).l,d0
	subq.w	#6,d0
	move.w	d0,(SeedCount).w
	movea.l	#AwardIds+$10,a0
	bsr.w	SortSeeds
	move.b	(AwardIds).l,(AwardIds+$20).l		;the division winners
	move.b	(AwardIds+8).l,(AwardIds+$21).l
	move.w	#2,(SeedCount).w
	movea.l	#AwardIds+$20,a0
	bsr.w	SortSeeds
	clr.w	d2
	clr.w	d3
	cmpi.b	#4,(SeasonFormat+SFSpots).l
	bne.w	.wild
	move.b	(AwardIds+3).l,d2			;(the top 4 of each division: 1 v 4, 2 v 3)
	move.b	(AwardIds+$B).l,d3
	bra.w	.3
.wild
	move.b	(AwardIds+$11).l,d2			;the second wild card: the first division's, if its winner has more points
	move.b	(AwardIds+$10).l,d3
	move.b	(AwardIds+$20).l,d0
	cmp.b	(AwardIds).l,d0
	beq.w	.3
	exg	d2,d3
.3
	movea.l	#AwardIds,a1
	move.w	d2,d4
	bsr.w	DivisionPairs
	movea.l	#AwardIds+8,a1
	move.w	d3,d4
	bra.w	DivisionPairs

SeedDivision	;Copy the division a0 (count, teams) to a1 and sort it by points (SortSeeds); d0 = its count
	clr.w	d0
	move.b	(a0)+,d0
	move.w	d0,-(sp)
	exg	a0,a1
	subq.w	#1,d0
	bsr.w	CopyBytes
	move.w	(sp),d0
	move.w	d0,(SeedCount).w
	suba.w	d0,a0
	bsr.w	SortSeeds
	move.w	(sp)+,d0
	rts

DivisionPairs	;The division a1's pairings to a3: its first v d4, its second v its third
	clr.w	d0
	move.b	(a1),d0
	move.w	d0,(a3)+
	move.w	d4,(a3)+
	move.b	1(a1),d0
	move.w	d0,(a3)+
	move.b	2(a1),d0
	move.w	d0,(a3)+
	rts

SpotCodes equ AwardIds+$1C0				;PlayoffSpots: a byte a team (LEAGUE=32 teams 0-33)
SpotText equ AwardIds+$1E4				;PrintSpotMark: a print string (length word, 3 characters, pad)

PlayoffSpots	;SpotCodes = each team's playoff place by the regular season's standings now (the league's format, as InitPlayoffs
	;seeds it): 0 none; SFSeeding 1: $10 * (division + 1) + its place (1 to SFSpots), $F1 / $F2 the conference's wild cards;
	;SFSeeding 0: the conference seed 1 to 8; 2: the league seed 1 to 16
	movem.l	d0-d7/a0-a6,-(sp)
	movea.l	#SpotCodes,a0
	moveq	#33,d0
.clr
	clr.b	(a0)+
	dbf	d0,.clr
	move.b	(SeasonDay+1).w,-(sp)		;(the regular season's standings, in the playoffs too: ReseedRound)
	bclr	#5,(SeasonDay+1).w
	movea.l	#StandingsBuf,a0
	jsr	(ReadStandings).l
	move.b	(sp)+,(SeasonDay+1).w
	bsr.w	CalcSeedPoints
	cmpi.b	#1,(SeasonFormat+SFSeeding).l
	beq.w	.divs
	bsr.w	SeedOrder
	movea.l	#SeedList,a0
	movea.l	#SpotCodes,a1
	clr.w	d1
.seed
	clr.w	d0
	move.b	(a0,d1.w),d0
	move.w	d1,d2
	addq.w	#1,d2
	cmpi.b	#2,(SeasonFormat+SFSeeding).l
	beq.w	.put
	cmpi.w	#8,d2
	ble.w	.put
	subq.w	#8,d2
.put
	cmpi.w	#34,d0
	bcc.w	.nextseed
	move.b	d2,(a1,d0.w)
.nextseed
	addq.w	#1,d1
	cmpi.w	#16,d1
	blt.s	.seed
	bra.w	.exit
.divs
	clr.w	d6						;d6 = the conference's first division, d7 = its divisions
	clr.w	d7
	move.b	(SeasonFormat+SFConfDivs).l,d7
	bsr.w	SpotsConference
	move.w	d7,d6
	clr.w	d7
	move.b	(SeasonFormat+SFDivisions).l,d7
	sub.w	d6,d7
	ble.w	.exit
	bsr.w	SpotsConference
.exit
	movem.l	(sp)+,d0-d7/a0-a6
	rts

SpotsConference	;PlayoffSpots, SFSeeding 1: the conference of divisions d6 to d6 + d7 - 1: each division's top SFSpots, then wild
	;cards from the rest by points until 8 are in
	movem.l	d0-d7/a0-a6,-(sp)
	movea.l	#SeedPool,a6
	clr.w	d5						;d5 = places taken
	move.w	d6,d3
	add.w	d6,d7					;d7 = past the last division
.div
	cmp.w	d7,d3
	bge.w	.wild
	move.w	d3,d0
	mulu.w	#9,d0
	movea.l	#SeasonFormat+SFGroups,a0
	adda.w	d0,a0
	movea.l	#SeedDiv,a1
	movem.l	d1-d7/a2-a6,-(sp)
	bsr.w	SeedDivision
	movem.l	(sp)+,d1-d7/a2-a6
	clr.w	d1
	move.b	(SeasonFormat+SFSpots).l,d1
	cmp.w	d0,d1
	ble.w	.1
	move.w	d0,d1
.1
	movea.l	#SeedDiv,a1
	movea.l	#SpotCodes,a2
	clr.w	d4
.team
	cmp.w	d0,d4
	bge.w	.nextdiv
	clr.w	d2
	move.b	(a1,d4.w),d2
	cmp.w	d1,d4
	bge.w	.pool
	move.w	d3,d6					;$10 * (division + 1) + place
	addq.w	#1,d6
	lsl.w	#4,d6
	add.w	d4,d6
	addq.w	#1,d6
	move.b	d6,(a2,d2.w)
	addq.w	#1,d5
	bra.w	.nextteam
.pool
	move.b	d2,(a6)+
.nextteam
	addq.w	#1,d4
	bra.s	.team
.nextdiv
	addq.w	#1,d3
	bra.w	.div
.wild
	move.l	a6,d0
	sub.l	#SeedPool,d0				;d0 = the pool
	cmpi.w	#2,d0
	blt.w	.2
	move.w	d0,(SeedCount).w
	movea.l	#SeedPool,a0
	bsr.w	SortSeedsKeep
.2
	moveq	#8,d1
	sub.w	d5,d1					;d1 = the wild cards
	cmp.w	d0,d1
	ble.w	.3
	move.w	d0,d1
.3
	movea.l	#SeedPool,a0
	movea.l	#SpotCodes,a2
	clr.w	d4
.card
	cmp.w	d1,d4
	bge.w	.exit
	clr.w	d2
	move.b	(a0,d4.w),d2			;$F1, $F2 ...
	move.w	d4,d6
	addi.w	#$F1,d6
	move.b	d6,(a2,d2.w)
	addq.w	#1,d4
	bra.s	.card
.exit
	movem.l	(sp)+,d0-d7/a0-a6
	rts

PrintSpotMark	;Print team d1's playoff place (SpotCodes, PlayoffSpots) at printx / printy, 3 characters: P1 (the division's first
	;letter, from its standings title), WC1, a seed 1 to 16, or blanks. Division places and seeds in the help line's colour
	movem.l	d0-d7/a0-a6,-(sp)
	movea.l	#SpotText,a1
	move.w	#6,(a1)
	move.l	#$20202000,2(a1)			;(3 blanks and the pad)
	movea.l	#SpotCodes,a0
	clr.w	d0
	move.b	(a0,d1.w),d0
	beq.w	.print
	cmpi.w	#$F0,d0
	bcs.w	.notwild
	move.b	#'W',2(a1)
	move.b	#'C',3(a1)
	subi.b	#$F0-'0',d0
	move.b	d0,4(a1)
	bra.w	.white
.notwild
	cmpi.w	#$10,d0
	bcs.w	.seed
	move.w	d0,d2					;the division's letter: past its title's conference part ($FF,x,y,'...',$FF,x,y,'D...')
	lsr.w	#4,d2
	subq.w	#1,d2
	mulu.w	#SFTitleRoom,d2
	movea.l	#SeasonFormat+SFTitles+5,a0	;(past the length word and $FF,x,y)
	adda.w	d2,a0
	moveq	#SFTitleRoom-6,d3
.find
	cmpi.b	#$FF,(a0)+
	beq.w	.found
	dbf	d3,.find
	bra.w	.letter
.found
	addq.l	#2,a0
.letter
	move.b	(a0),2(a1)
	andi.b	#$F,d0
	addi.b	#'0',d0
	move.b	d0,3(a1)
	bra.w	.yellow
.seed
	cmpi.w	#10,d0
	bcs.w	.one
	move.b	#'1',2(a1)
	subi.b	#10-'0',d0
	move.b	d0,3(a1)
	bra.w	.yellow
.one
	addi.b	#'0',d0
	move.b	d0,2(a1)
.yellow
	move.w	(smallfontchars).w,-(sp)
	move.w	(smallfont2chars).w,(smallfontchars).w
	jsr	(print).l
	move.w	(sp)+,(smallfontchars).w
	bra.w	.exit
.white
.print
	jsr	(print).l
.exit
	movem.l	(sp)+,d0-d7/a0-a6
	rts


	ELSE
InitPlayoffs	;InitPlayoffs_0 with the save RAM mapped in (mods/savemap: a ROM over 2 MB keeps the ROM at $200000 otherwise)
	jsr	(SramIn).l
	bsr.w	InitPlayoffs_0
	jmp	(SramOut).l		;(keeps the flags)
InitPlayoffs_0	;Seed the playoffs: the two conferences (ConferenceTeams1 / 2) sorted by points (SortSeeds), 1 v 8 ... 4 v 5 to save RAM SRPOPairings
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	#$B,d0
	movea.l	#AwardIds,a0
	movea.l	#ConferenceTeams1,a1
	bsr.w	CopyBytes
	move.w	#$D,d0
	movea.l	#AwardIds+$14,a0
	movea.l	#ConferenceTeams2,a1
	bsr.w	CopyBytes
	movea.l	#StandingsBuf,a0
	jsr	(ReadStandings).l
	bsr.w	CalcSeedPoints
	move.w	#$C,(SeedCount).w
	movea.l	#AwardIds,a0
	bsr.w	SortSeeds
	move.w	#$E,(SeedCount).w
	movea.l	#AwardIds+$14,a0
	bsr.w	SortSeeds
	movea.l	#SaveRAM+2*SRPOPairings,a0
	movea.l	#AwardIds,a1
	movea.l	#AwardIds+$14,a2
	bsr.w	SeedPairings
	exg	a1,a2
	bsr.w	SeedPairings
	jsr	(MakeSRAMChecksum).l
	movem.l	(sp)+,d0-d7/a0-a6
	rts

	ENDIF

SeedPairings	;Write the pairings 1 v 8, 2 v 7, 3 v 6, 4 v 5 of the sorted teams a1 to a0
	clr.w	d0
	move.b	(a1),d0
	move.w	d0,(a0)+
	move.b	7(a1),d0
	move.w	d0,(a0)+
	move.b	1(a1),d0
	move.w	d0,(a0)+
	move.b	6(a1),d0
	move.w	d0,(a0)+
	move.b	2(a1),d0
	move.w	d0,(a0)+
	move.b	5(a1),d0
	move.w	d0,(a0)+
	move.b	3(a1),d0
	move.w	d0,(a0)+
	move.b	4(a1),d0
	move.w	d0,(a0)+
	rts

SortSeeds	;Bubble sort the SeedCount team bytes at a0 by SeedPoints, then SeedGames, highest first
	movea.l	#SeedPoints,a1
	movea.l	#SeedGames,a2
.pass
	bclr	#6,(sflags6).w
	clr.w	d7
.cmp
	clr.w	d6
	move.b	(a0,d7.w),d6
	move.b	(a1,d6.w),d0
	move.b	1(a0,d7.w),d6
	cmp.b	(a1,d6.w),d0
	bhi.w	.next
	blo.w	.swap
	move.b	(a0,d7.w),d6
	move.b	(a2,d6.w),d0
	move.b	1(a0,d7.w),d6
	cmp.b	(a2,d6.w),d0
	bls.w	.next
.swap
	bset	#6,(sflags6).w
	move.b	(a0,d7.w),d5
	move.b	1(a0,d7.w),d4
	move.b	d5,1(a0,d7.w)
	move.b	d4,(a0,d7.w)
.next
	addq.w	#2,d7
	cmp.w	(SeedCount).w,d7
	bge.w	.chk
	subq.w	#1,d7
	bra.s	.cmp
.chk
	btst	#6,(sflags6).w
	bne.s	.pass
	rts

CalcSeedPoints	;SeedPoints = 2 * wins + ties and SeedGames = wins + losses + ties of the playoff teams (StandingsBuf)
	;(LEAGUE=32: + overtime losses, ReadOTLosses)
	move.w	#LeaguePlayoffTeams,d0
	movea.l	#StandingsBuf,a1
	movea.l	#SeedPoints,a2
	movea.l	#SeedGames,a3
	IF LEAGUE=32
	jsr	(ReadOTLosses).l
	move.l	a6,-(sp)
	movea.l	#OTLBuf,a6
	ENDIF
	clr.w	d2
	bra.w	.next
.team
	move.w	d2,d5
	mulu.w	#3,d2
	clr.w	d3
	move.b	(a1,d2.w),d3
	add.b	d3,d3
	add.b	1(a1,d2.w),d3
	IF LEAGUE=32
	add.b	(a6,d5.w),d3
	ENDIF
	move.b	d3,(a2,d5.w)
	move.b	(a1,d2.w),d3
	add.b	1(a1,d2.w),d3
	add.b	2(a1,d2.w),d3
	move.b	d3,(a3,d5.w)
	move.w	d5,d2
	addq.w	#1,d2
.next
	dbf	d0,.team
	IF LEAGUE=32
	movea.l	(sp)+,a6
	ENDIF
	rts

CopyBytes	;Copy d0 + 1 bytes from a1 to a0
	move.b	(a1)+,(a0)+
	dbf	d0,CopyBytes
	rts

ConferenceTeams1	;The 12 teams of the first conference
	dc.b	0,3,7,$A,$13,$17,4,5,6,$14,$16,$19

ConferenceTeams2	;The 14 teams of the second conference
	dc.b	1,2,9,$B,$F,$11,$12,8,$C,$D,$E,$10,$15,$18

SetupPlayoffs	;SetupPlayoffs_0 with the save RAM mapped in (mods/savemap: a ROM over 2 MB keeps the ROM at $200000 otherwise)
	jsr	(SramIn).l
	bsr.w	SetupPlayoffs_0
	jmp	(SramOut).l		;(keeps the flags)
SetupPlayoffs_0	;Start the playoffs: save the season header (SRSeasonHeaderSave), reset it for the playoffs (SeasonFlags bit 5), clear the playoff stats, round 1 (NextPlayoffRound)
	movem.l	d0-d7/a0-a6,-(sp)
	movea.l	#SaveRAM+2*SRSeasonHeader,a0
	movea.l	#SaveRAM+2*SRSeasonHeaderSave,a1
	move.w	#8,d0
	subq.w	#1,d0
.save
	move.w	(a0)+,(a1)+
	dbf	d0,.save
	movea.l	#SaveRAM+2*SRSeasonHeader,a0
	clr.w	(a0)
	move.w	#1,d0
	btst	#1,(SeasonDay+1).w
	beq.w	.games
	move.w	#7,d0
.games
	move.w	d0,2(a0)
	clr.w	4(a0)
	jsr	(ReadSeasonHeader).l
	bset	#5,(SeasonDay+1).w
	jsr	(WriteSeasonHeader).l
	movea.l	#SaveRAM+2*SRGameResults,a0
	move.l	#SRGameResultsBytes,d0
	subq.l	#1,d0
.clrres
	clr.w	(a0)+
	dbf	d0,.clrres
	movea.l	#SaveRAM+2*SRPOStandings,a0
	move.l	#SRStandingsBytes,d0
	subq.l	#1,d0
.clrpost
	clr.w	(a0)+
	dbf	d0,.clrpost
	movea.l	#SaveRAM+2*SRPOGoals,a0
	move.l	#SeasonPlayerStatsClear,d0
	subq.l	#1,d0
.clrgoals
	clr.w	(a0)+
	dbf	d0,.clrgoals
	movea.l	#SaveRAM+2*SRPOTeamStats,a0
	move.l	#SRTeamStatsBytes,d0
	subq.l	#1,d0
.clrteam
	clr.w	(a0)+
	dbf	d0,.clrteam
	clr.l	(SaveRAM+2*(SRSeasonHeaderSave+8)).l
	move.l	#0,(SaveRAM+2*SRPORound).l
	bsr.w	NextPlayoffRound
	jsr	(MakeSRAMChecksum).l
	movem.l	(sp)+,d0-d7/a0-a6
	rts

RestoreSeasonHeader	;RestoreSeasonHeader_0 with the save RAM mapped in (mods/savemap: a ROM over 2 MB keeps the ROM at $200000 otherwise)
	jsr	(SramIn).l
	bsr.w	RestoreSeasonHeader_0
	jmp	(SramOut).l		;(keeps the flags)
RestoreSeasonHeader_0	;Put back the season header saved by SetupPlayoffs. Nothing calls it
	movem.l	d0-d7/a0-a6,-(sp)
	movea.l	#SaveRAM+2*SRSeasonHeader,a0
	movea.l	#SaveRAM+2*SRSeasonHeaderSave,a1
	move.w	#8,d0
	subq.w	#1,d0
.copy
	move.w	(a1)+,(a0)+
	dbf	d0,.copy
	jsr	(ReadSeasonHeader).l
	jsr	(MakeSRAMChecksum).l
	movem.l	(sp)+,d0-d7/a0-a6
	rts

NextPlayoffRound	;NextPlayoffRound_0 with the save RAM mapped in (mods/savemap: a ROM over 2 MB keeps the ROM at $200000 otherwise)
	jsr	(SramIn).l
	bsr.w	NextPlayoffRound_0
	jmp	(SramOut).l		;(keeps the flags)
NextPlayoffRound_0	;Next playoff round: the winners of the last round (CollectSeriesWinners), the series (InitPlayoffSeries) and the games (BuildPlayoffDayGames)
	movem.l	d0-d7/a0-a6,-(sp)
	clr.l	(SaveRAM+2*SRPODay).l
	move.l	(SaveRAM+2*SRPORound).l,d0
	tst.b	d0
	beq.w	.first
	bsr.w	CollectSeriesWinners
	IF LEAGUE=32
	bsr.w	ReseedRound
	ENDIF
.first
	bsr.w	InitPlayoffSeries
	bsr.w	BuildPlayoffDayGames
	movem.l	(sp)+,d0-d7/a0-a6
	rts

InitPlayoffSeries	;InitPlayoffSeries_0 with the save RAM mapped in (mods/savemap: a ROM over 2 MB keeps the ROM at $200000 otherwise)
	jsr	(SramIn).l
	bsr.w	InitPlayoffSeries_0
	jmp	(SramOut).l		;(keeps the flags)
InitPlayoffSeries_0	;The series of the round at save RAM SRPOSeries ($20 bytes each: the two teams, wins cleared)
	movem.l	d0-d7/a0-a6,-(sp)
	bsr.w	GetRoundPairings
	movea.l	#SaveRAM+2*SRPOSeries,a0
	bsr.w	SeriesInRound
	move.w	d0,d5
	subq.w	#1,d5
.series
	move.w	(a1)+,d0
	andi.w	#$FF,d0
	ext.l	d0
	move.l	d0,(a0)
	move.w	(a1)+,d0
	andi.w	#$FF,d0
	ext.l	d0
	move.l	d0,4(a0)
	move.l	#$10000,$1C(a0)
	clr.l	8(a0)
	clr.l	$C(a0)
	adda.w	#$20,a0
	dbf	d5,.series
	jsr	(MakeSRAMChecksum).l
	movem.l	(sp)+,d0-d7/a0-a6
	rts

BuildPlayoffDayGames	;BuildPlayoffDayGames_0 with the save RAM mapped in (mods/savemap: a ROM over 2 MB keeps the ROM at $200000 otherwise)
	jsr	(SramIn).l
	bsr.w	BuildPlayoffDayGames_0
	jmp	(SramOut).l		;(keeps the flags)
BuildPlayoffDayGames_0	;The games of day SeasonDay: the series of the round not yet won (4 wins, 1 without SeasonFlags bit 1); d0 = the count (0 = round over)
	movem.l	d0-d7/a0-a6,-(sp)
	movea.l	#SaveRAM+2*(SRPOSchedule+1),a0
	clr.w	d0
	move.b	(SeasonDay).w,d0
	bra.w	.day
.skipday
	move.w	(a0)+,d1
	andi.w	#$FF,d1
	asl.w	#2,d1
	adda.w	d1,a0
.day
	dbf	d0,.skipday
	bsr.w	GetRoundPairings
	movea.l	a0,a2
	clr.w	(a0)
	addq.w	#2,a2
	bsr.w	SeriesInRound
	subq.w	#1,d0
	movea.l	#SaveRAM+2*(SRPOSeries+4),a4
.series
	move.w	2(a4),d1
	IF LEAGUE=32
	bsr.w	RoundWins32				;(the league's series lengths)
	ELSE
	move.b	#4,d6
	btst	#1,(SeasonDay+1).w
	bne.w	.3
	move.b	#1,d6
.3
	ENDIF
	cmp.b	d6,d1
	bge.w	.next
	move.w	6(a4),d1
	IF LEAGUE=32
	ELSE
	move.b	#4,d6
	btst	#1,(SeasonDay+1).w
	bne.w	.4
	move.b	#1,d6
.4
	ENDIF
	cmp.b	d6,d1
	bge.w	.next
	move.w	(a1),(a2)+
	move.w	2(a1),(a2)+
	addq.w	#1,(a0)
.next
	addq.w	#4,a1
	adda.w	#$20,a4
	dbf	d0,.series
	move.l	a0,-(sp)
	jsr	(MakeSRAMChecksum).l
	movea.l	(sp)+,a0
	move.w	(a0),d0
	tst.b	d0
	movem.l	(sp)+,d0-d7/a0-a6
	rts

SeriesInRound	;SeriesInRound_0 with the save RAM mapped in (mods/savemap: a ROM over 2 MB keeps the ROM at $200000 otherwise)
	jsr	(SramIn).l
	bsr.w	SeriesInRound_0
	jmp	(SramOut).l		;(keeps the flags)
SeriesInRound_0	;d0 = the series in the round (SeriesCountTbl)
	movem.l	a3,-(sp)
	movea.l	#SeriesCountTbl,a3
	move.w	(SaveRAM+2*(SRPORound+1)).l,d0
	andi.w	#$FF,d0
	add.w	d0,d0
	move.w	(a3,d0.w),d0
	movem.l	(sp)+,a3
	rts

SeriesCountTbl	;Series per round
	dc.w	8,4,2,1

GetRoundPairings	;GetRoundPairings_0 with the save RAM mapped in (mods/savemap: a ROM over 2 MB keeps the ROM at $200000 otherwise)
	jsr	(SramIn).l
	bsr.w	GetRoundPairings_0
	jmp	(SramOut).l		;(keeps the flags)
GetRoundPairings_0	;a1 = the pairings of the round in save RAM SRPOPairings
	movem.l	d0/a0,-(sp)
	movea.l	#SaveRAM+2*SRPOPairings,a1
	move.w	(SaveRAM+2*(SRPORound+1)).l,d0
	andi.w	#$FF,d0
	movea.l	#RoundPairOffsets,a0
	move.b	(a0,d0.w),d0
	andi.w	#$FF,d0
	adda.w	d0,a1
	movem.l	(sp)+,d0/a0
	rts

RoundPairOffsets	;GetRoundPairings offset of each round
	dc.b	0,$20,$30,$38,$3C,$FF

ReadPlayoffSchedule	;ReadPlayoffSchedule_0 with the save RAM mapped in (mods/savemap: a ROM over 2 MB keeps the ROM at $200000 otherwise)
	jsr	(SramIn).l
	bsr.w	ReadPlayoffSchedule_0
	jmp	(SramOut).l		;(keeps the flags)
ReadPlayoffSchedule_0	;PlayoffSchedule = the low bytes of the $EF words at save RAM SRPOSchedule
	movem.l	d4-d5/a5-a6,-(sp)
	movea.l	#SaveRAM+2*SRPOSchedule,a5
	move.w	#$EF,d4
	subq.w	#1,d4
	movea.l	#PlayoffSchedule,a6
.copy
	move.w	(a5)+,d5
	move.b	d5,(a6)+
	dbf	d4,.copy
	movem.l	(sp)+,d4-d5/a5-a6
	rts

RecordPlayoffGame	;RecordPlayoffGame_0 with the save RAM mapped in (mods/savemap: a ROM over 2 MB keeps the ROM at $200000 otherwise)
	jsr	(SramIn).l
	bsr.w	RecordPlayoffGame_0
	jmp	(SramOut).l		;(keeps the flags)
RecordPlayoffGame_0	;In the playoffs (SeasonFlags bit 5): add the game a0 (teams, scores) to its series wins
	btst	#5,(SeasonDay+1).w
	beq.w	.exit
	movem.l	d0-d7/a0-a6,-(sp)
	clr.w	d0
	move.b	(a0),d0
	movea.l	#SaveRAM+2*SRPOSeries,a1
.find
	move.l	(a1),d1
	cmp.b	d0,d1
	beq.w	.found
	move.l	4(a1),d1
	cmp.b	d0,d1
	beq.w	.found
	adda.w	#$20,a1
	bra.s	.find
.found
	move.b	3(a0),d1
	cmp.b	2(a0),d1
	blt.w	.winner
	move.b	1(a0),d0
.winner
	move.l	(a1),d1
	cmp.b	d0,d1
	beq.w	.team1
	move.l	$C(a1),d1
	addq.b	#1,d1
	move.l	d1,$C(a1)
	bra.w	.done
.team1
	move.l	8(a1),d1
	addq.b	#1,d1
	move.l	d1,8(a1)
.done
	jsr	(MakeSRAMChecksum).l
	movem.l	(sp)+,d0-d7/a0-a6
.exit
	rts

UnrecordPlayoffGame	;RecordPlayoffGame's opposite (SeasonHLApply: a highlight changed the winner): the game a0's win out of its series
	jsr	(SramIn).l
	bsr.w	UnrecordPlayoffGame_0
	jmp	(SramOut).l		;(keeps the flags)
UnrecordPlayoffGame_0
	btst	#5,(SeasonDay+1).w
	beq.w	.exit
	movem.l	d0-d7/a0-a6,-(sp)
	clr.w	d0
	move.b	(a0),d0
	movea.l	#SaveRAM+2*SRPOSeries,a1
.find
	move.l	(a1),d1
	cmp.b	d0,d1
	beq.w	.found
	move.l	4(a1),d1
	cmp.b	d0,d1
	beq.w	.found
	adda.w	#$20,a1
	bra.s	.find
.found
	move.b	3(a0),d1
	cmp.b	2(a0),d1
	blt.w	.winner
	move.b	1(a0),d0
.winner
	move.l	(a1),d1
	cmp.b	d0,d1
	beq.w	.team1
	move.l	$C(a1),d1
	subq.b	#1,d1
	move.l	d1,$C(a1)
	bra.w	.done
.team1
	move.l	8(a1),d1
	subq.b	#1,d1
	move.l	d1,8(a1)
.done
	jsr	(MakeSRAMChecksum).l
	movem.l	(sp)+,d0-d7/a0-a6
.exit
	rts

CollectSeriesWinners	;CollectSeriesWinners_0 with the save RAM mapped in (mods/savemap: a ROM over 2 MB keeps the ROM at $200000 otherwise)
	jsr	(SramIn).l
	bsr.w	CollectSeriesWinners_0
	jmp	(SramOut).l		;(keeps the flags)
CollectSeriesWinners_0	;The winners of the round series to the next round pairings (RoundSeriesOffsets, RoundSeriesCounts)
	movem.l	d0-d7/a0-a6,-(sp)
	movea.l	#SaveRAM+2*SRPOPairings,a0
	move.l	(SaveRAM+2*SRPORound).l,d0
	andi.w	#$FF,d0
	move.w	d0,-(sp)
	add.w	d0,d0
	movea.l	#RoundSeriesOffsets,a1
	move.w	(a1,d0.w),d0
	adda.w	d0,a0
	movea.l	#RoundSeriesCounts,a1
	move.w	(sp)+,d0
	move.b	(a1,d0.w),d0
	move.w	d0,d1
	asr.w	#1,d1
	subq.w	#1,d1
	movea.l	#SaveRAM+2*SRPOSeries,a1
.pair
	move.l	(a1),d2
	move.l	8(a1),d3
	move.l	$C(a1),d4
	cmp.b	d4,d3
	bgt.w	.1
	move.l	4(a1),d2
.1
	move.w	d2,-(sp)
	adda.w	#$20,a1
	move.l	(a1),d2
	move.l	8(a1),d3
	move.l	$C(a1),d4
	cmp.b	d4,d3
	bgt.w	.2
	move.l	4(a1),d2
.2
	adda.w	#$20,a1
	move.w	(sp)+,(a0)+
	move.w	d2,(a0)+
	dbf	d1,.pair
	jsr	(MakeSRAMChecksum).l
	movem.l	(sp)+,d0-d7/a0-a6
	rts

RoundSeriesOffsets	;CollectSeriesWinners pairing offset of each round
	dc.w	0,$20,$30,$38

RoundSeriesCounts	;CollectSeriesWinners series of each round
	dc.b	0,8,4,2,1,$FF

PlayoffTreeScreen	;Playoff tree: the series (gstruct), bosgames, gamelevel and the pairings (potree) from save RAM, then PlayoffScreen (sflags11 bit 2)
	movem.l	d0-d7/a0-a6,-(sp)
	move.w	#7,d0
	movea.l	#gstruct,a0
	jsr	(SramIn).l			;(mods/savemap: the save RAM in for the next lines)
	movea.l	#SaveRAM+2*SRPOSeries,a1
	move.w	#$40,d1
.series
	move.l	(a1)+,d2
	andi.w	#$FF,d2
	move.w	d2,(a0)+
	dbf	d1,.series
	move.l	(SaveRAM+2*SRPODay).l,d0
	andi.w	#$FF,d0
	move.w	d0,(bosgames).w
	btst	#1,(SeasonDay+1).w
	bne.w	.1
	move.w	#7,(bosgames).w
.1
	IF LEAGUE=32
	move.l	d6,-(sp)
	bsr.w	RoundWins32
	cmpi.b	#1,d6
	bne.w	.bestof
	move.w	#7,(bosgames).w			;(a one-game round: no series)
.bestof
	move.l	(sp)+,d6
	ENDIF
	move.l	(SaveRAM+2*SRPORound).l,d0
	andi.w	#$FF,d0
	move.w	d0,(gamelevel).w
	bset	#2,(sflags11).w
	move.w	#$20,d0
	subq.w	#1,d0
	movea.l	#SaveRAM+2*SRPOPairings,a0
	movea.l	#potree,a1
.pairs
	move.w	(a0)+,d1
	move.b	d1,(a1)+
	dbf	d0,.pairs
	jsr	(SramOut).l			;(the ROM back; keeps the flags)
	move.b	#$FF,(potree+$1F).w			;no team highlighted as the user's (95: none with sflags11 bit 2): potreeteam on
	move.w	#$1F,(potreeteam).w			;the tree's unused last entry, which matches no team
	jsr	(PlayoffScreen).l
	bclr	#2,(sflags11).w
	movem.l	(sp)+,d0-d7/a0-a6
	rts
