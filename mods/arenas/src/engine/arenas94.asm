;	arenas mod: the shorter rinks of 1993, when the home team is Boston (Boston Garden, 191 ft), Buffalo (the Aud,
;	196 ft) or Chicago (Chicago Stadium, 188 ft). Every other home team plays on the cartridge's rink.
;
;	No game constant moves. A strip of ice each side of the red line is left out: an object whose move takes it
;	onto the strip's near edge lands past its far edge instead (ArenaMoveY), and so does the camera (ArenaCam), so
;	nothing ever rests on the strip. The picture closes over it: the rink map of that arena has the strip's tile
;	rows left out (rinkArt.js; ArenaMap / ArenaMapRev hand it to updatescroll), and everything drawn by its place
;	on the rink is moved by as much (ArenaView for find3d, ArenaScrollY for the scroll, ArenaCrowdY for the crowd
;	and arena sprites, which sit in map coordinates). The far end and the near end can lose different lengths.
;	The horizontal (scoreboard) view is left alone.
;
;	An arena's record (Arenas.asm, written by rinkArt.js). Each arena has two, the second for the reverse angle
;	replay: the game turns the rink round there (x and y negated), so its far and near strips swap.
;	  +0  long 0, long offset of its map (updatescroll reads the map of a .map.jim through jimdata = 4)
;	  +8  word cut: the game's y where the left-out strips start (y >= cut far end, y <= -cut near end)
;	  +10 word far: the far strip's length in pixels   +12 word near: the near strip's
;	  +14 word: side stands' sprites above this map y move down by `far`
;	  +16 word: side stands' sprites at or below this map y move up by `near`
;	  +18 long: the arena's reverse angle record

ArenaRec	equ	PALflag+$8A0			;long: this game's arena record, 0 = the cartridge's rink
ArenaTmp	equ	PALflag+$8A4			;word: ArenaCrowdY's result

arCut	equ	8
arFar	equ	10
arNear	equ	12
arSTop	equ	14
arSBot	equ	16
arRev	equ	18

	IF ROSTERRINKS
	include	expansion\league_arenas.asm	;(several rosters: each one's arena rinks, in its league: getLeague.js)
	ELSE
	include	..\Extracted\NHL94\Graphics\Arenas.asm
	ENDIF

ArenaSetup							;setupice: st (Zamx).w and move.w #$800,d0, and this game's arena from the
									;home team
	st	(Zamx).w
	movem.l	d1/a0-a1,-(sp)
	suba.l	a1,a1					;no arena
	movea.l	#ArenaTeams,a0
	IF ROSTERS
	tst.b	(LgRuleArenas).l		;(several rosters: this roster's rule, and its own BOS, BUF and CHI: LgArenaTeams)
	beq.s	.set
	movem.l	d2/a2,-(sp)
	lea	(LgArenaTeams).l,a2
.rloop
	tst.w	(a0)+
	bmi.s	.rset
	moveq	#0,d2
	move.b	(a2)+,d2
	cmp.w	(HomeTeam).w,d2
	bne.s	.rnext
	movea.l	(a0),a1
.rnext
	addq.w	#4,a0
	bra.s	.rloop
.rset
	movem.l	(sp)+,d2/a2
	bra.s	.set
	ENDIF
.loop								;each arena's home team
	move.w	(a0)+,d1
	bmi.s	.set
	cmp.w	(HomeTeam).w,d1
	bne.s	.next
	movea.l	(a0),a1
.next								;next arena
	addq.w	#4,a0
	bra.s	.loop
.set								;a1 = the record or 0
	move.l	a1,(ArenaRec).w
	movem.l	(sp)+,d1/a0-a1
	move.w	#$800,d0				;$800 cells
	rts

ArenaGet							;a1 = the record of the view: the arena's, or its reverse angle record in a
									;reverse angle replay. Only with an arena set
	movea.l	(ArenaRec).w,a1
	btst	#4,(sflags4).w			;reverse angle replay
	beq.s	.x
	IF ROSTERRINKS
	adda.l	arRev(a1),a1			;(several rosters: an offset, getLeague.js)
	ELSE
	movea.l	arRev(a1),a1
	ENDIF
.x									;done
	rts

ArenaF								;d1 = a y of the game -> the y it is drawn at (a1 = the arena record).
									;Keeps every other register
	move.w	d2,-(sp)
	move.w	d1,d2
	sub.w	arCut(a1),d2			;how far past the far cut
	blt.s	.low
	cmp.w	arFar(a1),d2
	ble.s	.in						;on the strip: its near edge
	move.w	arFar(a1),d2
.in									;d2 = what is left out before it
	sub.w	d2,d1
	bra.s	.x
.low								;below the far cut
	move.w	d1,d2
	add.w	arCut(a1),d2
	bgt.s	.x						;between the cuts: as it is
	neg.w	d2						;how far past the near cut
	cmp.w	arNear(a1),d2
	ble.s	.inb
	move.w	arNear(a1),d2
.inb								;d2 = what is left out before it
	add.w	d2,d1
.x									;done
	move.w	(sp)+,d2
	rts

ArenaJump							;d1 = a y before a move, d2 = after it (a1 = the arena record) -> d1 = what
									;to add so the move crosses the left-out strip (0 when it crosses no edge)
	move.w	d3,-(sp)
	move.w	arCut(a1),d3
	cmp.w	d3,d1
	bge.s	.t2
	cmp.w	d3,d2
	blt.s	.bot
	move.w	arFar(a1),d1			;onto the far strip from the centre side: past it
	bra.s	.x
.t2									;was at or past the far cut
	add.w	arFar(a1),d3
	cmp.w	d3,d1
	blt.s	.none					;(was on the strip)
	cmp.w	d3,d2
	bge.s	.none
	move.w	arFar(a1),d1			;onto the far strip from the end side: back over it
	neg.w	d1
	bra.s	.x
.bot								;the near strip
	neg.w	d3
	cmp.w	d3,d1
	ble.s	.b2
	cmp.w	d3,d2
	bgt.s	.none
	move.w	arNear(a1),d1			;onto the near strip from the centre side: past it
	neg.w	d1
	bra.s	.x
.b2									;was at or past the near cut
	sub.w	arNear(a1),d3
	cmp.w	d3,d1
	bgt.s	.none					;(was on the strip)
	cmp.w	d3,d2
	ble.s	.none
	move.w	arNear(a1),d1			;onto the near strip from the end side: back over it
	bra.s	.x
.none								;no edge crossed
	moveq	#0,d1
.x									;done
	move.w	(sp)+,d3
	rts

ArenaMoveY							;the position update's muls.w d4,d0 and add.l d0,Ypos(a3), over the strips
	muls.w	d4,d0
	tst.l	(ArenaRec).w
	bne.s	.cut
	add.l	d0,Ypos(a3)
	rts
.cut								;an arena rink
	movem.l	d1-d2/a1,-(sp)
	movea.l	(ArenaRec).w,a1
	move.w	Ypos(a3),d1
	add.l	d0,Ypos(a3)
	move.w	Ypos(a3),d2
	bsr.w	ArenaJump
	add.w	d1,Ypos(a3)
	movem.l	(sp)+,d1-d2/a1
	rts

ArenaCam							;checkwindow's asr.w #4,d1 and bne.w .v2 (the addq.w #1,d1 after the hook
									;always runs now, so the step comes back one less), over the strips
	asr.w	#4,d1
	bne.s	.step
	moveq	#1,d1					;at least 1
.step								;d1 = the camera's step
	tst.l	(ArenaRec).w
	beq.s	.x
	movem.l	d2/a1,-(sp)
	movea.l	(ArenaRec).w,a1
	move.w	d1,-(sp)
	move.w	(Vpos).w,d2
	add.w	d1,d2
	move.w	(Vpos).w,d1
	bsr.w	ArenaJump
	add.w	(sp)+,d1
	movem.l	(sp)+,d2/a1
.x									;one less for the addq
	subq.w	#1,d1
	rts

ArenaView							;find3d's (and the off-screen arrows') sub.w (Hpos).w,d0 and
									;sub.w (Vpos).w,d1: where the object and the camera are drawn
	sub.w	(Hpos).w,d0
	tst.l	(ArenaRec).w
	bne.s	.cut
	sub.w	(Vpos).w,d1
	rts
.cut								;an arena rink
	move.l	a1,-(sp)
	bsr.w	ArenaGet
	bsr.w	ArenaF
	move.w	d1,-(sp)
	move.w	(Vpos).w,d1
	bsr.w	ArenaF
	sub.w	d1,(sp)
	move.w	(sp)+,d1
	movea.l	(sp)+,a1
	rts

ArenaScrollY						;updatescroll's move.w (Vpos).w,d1 and move.w d0,(Hscroll).w: the camera
									;where it is drawn
	move.w	d0,(Hscroll).w
	move.w	(Vpos).w,d1
	tst.l	(ArenaRec).w
	beq.s	.x
	move.l	a1,-(sp)
	bsr.w	ArenaGet
	bsr.w	ArenaF
	movea.l	(sp)+,a1
.x									;done
	rts

ArenaCrowdView						;showcrowd's and AddArenaAnimSprite's move.w (Hpos).w,d4 and
									;move.w (Vpos).w,d5: the camera where it is drawn
	move.w	(Hpos).w,d4
	move.w	(Vpos).w,d5
	tst.l	(ArenaRec).w
	beq.s	.x
	move.l	a1,-(sp)
	bsr.w	ArenaGet
	exg	d1,d5
	bsr.w	ArenaF
	exg	d1,d5
	movea.l	(sp)+,a1
.x									;done
	rts

ArenaMap							;updatescroll's movea.l #Rinktilelist,a0: the arena's map. Keeps the flags
									;(updatescroll branches on an earlier cmp after it)
	move.w	sr,-(sp)
	movea.l	#Rinktilelist,a0
	tst.l	(ArenaRec).w
	beq.s	.x
	movea.l	(ArenaRec).w,a0
.x									;done
	move.w	(sp)+,ccr
	rts

ArenaMapRev							;updatescroll's movea.l #RevRinkTilelist,a0: the arena's reverse map
	move.w	sr,-(sp)
	movea.l	#RevRinkTilelist,a0
	tst.l	(ArenaRec).w
	beq.s	.x
	movea.l	(ArenaRec).w,a0
	IF ROSTERRINKS
	adda.l	arRev(a0),a0			;(several rosters: an offset)
	ELSE
	movea.l	arRev(a0),a0
	ENDIF
.x									;done
	move.w	(sp)+,ccr
	rts

ArenaCrowdY							;the crowd / arena sprite loops' cmp.w seY(a0),d2: the sprite's map y where
									;it is drawn, in ArenaTmp (the loop's next lines read it there), then the
									;cmp. A sprite over the ice columns moves with the ice, one over the side
									;stands with the stands' rows. Not in the horizontal view
	move.w	seY(a0),(ArenaTmp).w
	tst.l	(ArenaRec).w
	beq.s	.x
	btst	#sfhor,(sflags).w
	bne.s	.x
	movem.l	d1/a1,-(sp)
	bsr.w	ArenaGet
	move.w	seY(a0),d1
	cmpi.w	#48,(a0)
	blt.s	.st
	cmpi.w	#336,(a0)
	bge.s	.st
	neg.w	d1						;ice columns: map y 368 is the game's 0
	addi.w	#368,d1
	bsr.w	ArenaF
	neg.w	d1
	addi.w	#368,d1
	bra.s	.set
.st									;side stands
	cmp.w	arSTop(a1),d1
	bge.s	.s2
	add.w	arFar(a1),d1
	cmp.w	arSTop(a1),d1
	ble.s	.set
	move.w	arSTop(a1),d1
	bra.s	.set
.s2									;not above the stands' far cut
	cmp.w	arSBot(a1),d1
	blt.s	.set
	sub.w	arNear(a1),d1
	cmp.w	arSBot(a1),d1
	bge.s	.set
	move.w	arSBot(a1),d1
.set								;d1 = where it is drawn
	move.w	d1,(ArenaTmp).w
	movem.l	(sp)+,d1/a1
.x									;the loop's compare
	cmp.w	(ArenaTmp).w,d2
	rts
