;	mods/moves: NHL 95 Genesis's moves in the 94 game, the shared part (the fakeshot, droppass and shotblock mods need it).
;	95G (NHL95Genesis src/engine): GameFlags bits 0 (a fake shot), 1 (a drop pass), 2 (a shot blocked), cleared by
;	middle95.asm CheckNewCarrier whenever puckc changes; ShotTimer and shotpflags, set by doshot (replay95.asm chkblock).
;	The C port has the same in mods/moves.c (moves_frame).

MovesFlags	equ	PALflag+$890		;byte: 95G's GameFlags bits 0-2
MovesLastPc	equ	PALflag+$892		;word: puckc last frame (95G lastpuckc)
MovesShotTimer	equ	PALflag+$894	;word: 95G ShotTimer (frames since the last shot, counting down from $1E)
MovesShotPf	equ	PALflag+$896		;byte: 95G shotpflags (the shooter's pflags)

MOVESBLOCKF	equ	913				;the shot block's 24 frames (NHL 95's SPFblock): mods/shotblock draws them, pcsprites as PC's
MOVESPA		equ	$6000				;the moves' animations' SPA values from here (94's own below, the fight mod's from $7000)

; every hook takes the place of stock instructions of the same size (the stock code's bsr.w / bra.w reach no further)

MovesFrame							;DoGameFrame, in place of 'move.w (Vcount).w,(OldVcount).w': that, then 95G's
									;CheckNewCarrier and ShotTimer (d7 = the frames since the last)
	move.w	(Vcount).w,(OldVcount).w
	move.w	d0,-(sp)
	move.w	(MovesShotTimer).w,d0
	bmi.s	.t
	sub.w	d7,d0
	move.w	d0,(MovesShotTimer).w
.t	move.w	(puckc).w,d0
	cmp.w	(MovesLastPc).w,d0
	beq.s	.x
	andi.b	#$FC,(MovesFlags).w		;someone else has the puck: no fake shot or drop pass under way
	move.w	d0,(MovesLastPc).w
.x	move.w	(sp)+,d0
	rts

MovesSPAfixU						;updateanim at .nhor, in place of 'btst #3,attribute(a3)' (a0 = the animation table
									;and d1 its attributes, from the cartridge's SPAlist or the fight mod's): one of the
									;moves' (SPA from MOVESPA) comes from MovesSPAlist, d1 too. Then the btst
	bsr.s	MovesSPAfix
	bcc.s	.x
	move.w	SPAattr(a0),d1
.x	btst	#3,attribute(a3)
	rts

MovesSPAfixH						;doinput .held at .1, in place of 'asl.w #1,d0 / adda.w 0(a0,d0.w),a0'
	bsr.s	MovesSPAfix
	asl.w	#1,d0
	adda.w	0(a0,d0.w),a0
	rts

MovesSPAfix							;a0 = MovesSPAlist's table for a moves SPA(a3) (carry set), else a0 kept (carry clear)
	cmpi.w	#MOVESPA,SPA(a3)
	blo.s	.no
	cmpi.w	#MOVESPA+$1000,SPA(a3)
	bhs.s	.no
	movea.l	#MovesSPAlist-MOVESPA,a0
	adda.w	SPA(a3),a0
	ori	#1,ccr
	rts
.no	andi	#$FE,ccr
	rts

;	---- the animations: NHL 95 Genesis's (frames95.asm), with the 94 cartridge's own swing frames (95 has the same ones)

MovesSPAlist
SPAfakeshotfM	equ	MOVESPA+(*-MovesSPAlist)	;95G SPAfakeshotf: the whole swing, faster, the puck never leaves
SPAfakeshotfMtab
.t	dc.w	.0-.t,.1-.t,.2-.t,.3-.t,.4-.t,.5-.t,.6-.t,.7-.t,0
.0	dc.w	SPFswing+2,3,SPFswing+1,3,SPFswing,3,SPFswing,3,SPFswing+1,3,SPFswing+2,3,SPFswing+3,3,SPFswing+4,3,SPFswing+5,-8
.1	dc.w	SPFswing+8,3,SPFswing+7,3,SPFswing+6,3,SPFswing+6,3,SPFswing+7,3,SPFswing+8,3,SPFswing+9,3,SPFswing+10,3,SPFswing+11,-8
.2	dc.w	SPFswing+14,3,SPFswing+13,3,SPFswing+12,3,SPFswing+12,3,SPFswing+13,3,SPFswing+14,3,SPFswing+15,3,SPFswing+16,3,SPFswing+17,-8
.3	dc.w	SPFswing+20,3,SPFswing+19,3,SPFswing+18,3,SPFswing+18,3,SPFswing+19,3,SPFswing+20,3,SPFswing+21,3,SPFswing+22,3,SPFswing+23,-8
.4	dc.w	SPFswing+26,3,SPFswing+25,3,SPFswing+24,3,SPFswing+24,3,SPFswing+25,3,SPFswing+26,3,SPFswing+27,3,SPFswing+28,3,SPFswing+29,-8
.5	dc.w	SPFswing+32,3,SPFswing+31,3,SPFswing+30,3,SPFswing+30,3,SPFswing+31,3,SPFswing+32,3,SPFswing+33,3,SPFswing+34,3,SPFswing+35,-8
.6	dc.w	SPFswing+38,3,SPFswing+37,3,SPFswing+36,3,SPFswing+36,3,SPFswing+37,3,SPFswing+38,3,SPFswing+39,3,SPFswing+40,3,SPFswing+41,-8
.7	dc.w	SPFswing+44,3,SPFswing+43,3,SPFswing+42,3,SPFswing+42,3,SPFswing+43,3,SPFswing+44,3,SPFswing+45,3,SPFswing+46,3,SPFswing+47,-8
SPAfakeshotbM	equ	MOVESPA+(*-MovesSPAlist)	;95G SPAfakeshotb: the backhand fake
SPAfakeshotbMtab
.t	dc.w	.0-.t,.1-.t,.2-.t,.3-.t,.4-.t,.5-.t,.6-.t,.7-.t,0
.0	dc.w	SPFswing+3,3,SPFswing+4,3,SPFswing+5,3,SPFswing+5,3,SPFswing+5,3,SPFswing+4,3,SPFswing+3,3,SPFswing+2,3,SPFswing+1,-8
.1	dc.w	SPFswing+9,3,SPFswing+10,3,SPFswing+11,3,SPFswing+11,3,SPFswing+11,3,SPFswing+10,3,SPFswing+9,3,SPFswing+8,3,SPFswing+7,-8
.2	dc.w	SPFswing+15,3,SPFswing+16,3,SPFswing+17,3,SPFswing+17,3,SPFswing+17,3,SPFswing+16,3,SPFswing+15,3,SPFswing+14,3,SPFswing+13,-8
.3	dc.w	SPFswing+21,3,SPFswing+22,3,SPFswing+23,3,SPFswing+23,3,SPFswing+23,3,SPFswing+22,3,SPFswing+21,3,SPFswing+20,3,SPFswing+19,-8
.4	dc.w	SPFswing+27,3,SPFswing+28,3,SPFswing+29,3,SPFswing+29,3,SPFswing+29,3,SPFswing+28,3,SPFswing+27,3,SPFswing+26,3,SPFswing+25,-8
.5	dc.w	SPFswing+33,3,SPFswing+34,3,SPFswing+35,3,SPFswing+35,3,SPFswing+35,3,SPFswing+34,3,SPFswing+33,3,SPFswing+32,3,SPFswing+31,-8
.6	dc.w	SPFswing+39,3,SPFswing+40,3,SPFswing+41,3,SPFswing+41,3,SPFswing+41,3,SPFswing+40,3,SPFswing+39,3,SPFswing+38,3,SPFswing+37,-8
.7	dc.w	SPFswing+45,3,SPFswing+46,3,SPFswing+47,3,SPFswing+47,3,SPFswing+47,3,SPFswing+46,3,SPFswing+45,3,SPFswing+44,3,SPFswing+43,-8
SPAdroppassM	equ	MOVESPA+(*-MovesSPAlist)	;95G SPAdroppass: the forehand drop pass
SPAdroppassMtab
.t	dc.w	.0-.t,.1-.t,.2-.t,.3-.t,.4-.t,.5-.t,.6-.t,.7-.t,0
.0	dc.w	SPFswing+2,4,SPFswing+3,-20
.1	dc.w	SPFswing+8,4,SPFswing+9,-20
.2	dc.w	SPFswing+14,4,SPFswing+15,-20
.3	dc.w	SPFswing+20,4,SPFswing+21,-20
.4	dc.w	SPFswing+26,4,SPFswing+27,-20
.5	dc.w	SPFswing+32,4,SPFswing+33,-20
.6	dc.w	SPFswing+38,4,SPFswing+39,-20
.7	dc.w	SPFswing+44,4,SPFswing+45,-20
SPAdroppassbM	equ	MOVESPA+(*-MovesSPAlist)	;95G SPApassb2, the backhand drop pass: 95 has its own backhand swing
SPAdroppassbMtab							;frames, the 94 cartridge draws its backhand with the forehand's back
.t	dc.w	.0-.t,.1-.t,.2-.t,.3-.t,.4-.t,.5-.t,.6-.t,.7-.t,0	;to front (as SPApassb): the C port's the same
.0	dc.w	SPFswing+3,4,SPFswing+2,4,SPFswing+2,-10
.1	dc.w	SPFswing+9,4,SPFswing+8,4,SPFswing+8,-10
.2	dc.w	SPFswing+15,4,SPFswing+14,4,SPFswing+14,-10
.3	dc.w	SPFswing+21,4,SPFswing+20,4,SPFswing+20,-10
.4	dc.w	SPFswing+27,4,SPFswing+26,4,SPFswing+26,-10
.5	dc.w	SPFswing+33,4,SPFswing+32,4,SPFswing+32,-10
.6	dc.w	SPFswing+39,4,SPFswing+38,4,SPFswing+38,-10
.7	dc.w	SPFswing+45,4,SPFswing+44,4,SPFswing+44,-10
SPAblockM	equ	MOVESPA+(*-MovesSPAlist)	;95G SPAblock: down, lower, held 40, then up through the fall forward (the shotblock
SPAblockMtab							;mod: frames MOVESBLOCKF.. are 95's SPFblock pictures; 94 has 4 fall forward frames a
.t	dc.w	.0-.t,.1-.t,.2-.t,.3-.t,.4-.t,.5-.t,.6-.t,.7-.t,0	;direction to 95's 6, so the get up is the C port's)
.0	dc.w	MOVESBLOCKF+0,4,MOVESBLOCKF+1,4,MOVESBLOCKF+2,40,SPFfallfwd+31,8,SPFduck+0,-8
.1	dc.w	MOVESBLOCKF+3,4,MOVESBLOCKF+4,4,MOVESBLOCKF+5,40,SPFfallfwd+3,8,SPFduck+1,-8
.2	dc.w	MOVESBLOCKF+6,4,MOVESBLOCKF+7,4,MOVESBLOCKF+8,40,SPFfallfwd+7,8,SPFduck+2,-8
.3	dc.w	MOVESBLOCKF+9,4,MOVESBLOCKF+10,4,MOVESBLOCKF+11,40,SPFfallfwd+11,8,SPFduck+3,-8
.4	dc.w	MOVESBLOCKF+12,4,MOVESBLOCKF+13,4,MOVESBLOCKF+14,40,SPFfallfwd+15,8,SPFduck+4,-8
.5	dc.w	MOVESBLOCKF+15,4,MOVESBLOCKF+16,4,MOVESBLOCKF+17,40,SPFfallfwd+27,8,SPFduck+5,-8
.6	dc.w	MOVESBLOCKF+18,4,MOVESBLOCKF+19,4,MOVESBLOCKF+20,40,SPFfallfwd+31,8,SPFduck+6,-8
.7	dc.w	MOVESBLOCKF+21,4,MOVESBLOCKF+22,4,MOVESBLOCKF+23,40,SPFfallfwd+3,8,SPFduck+7,-8
	even
