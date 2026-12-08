;	mods/moves: the moves' shared part (the fakeshot, droppass and shotblock mods need it). NHL 95 Genesis (NHL95Genesis
;	src/engine): GameFlags bits 0 (a fake shot) and 1 (a drop pass), cleared by middle95.asm CheckNewCarrier whenever puckc
;	changes (the C port's mods/moves.c moves_frame). The animations: 95G's fake shot and drop pass, NHL 95 PC's shot blocks.

MovesFlags	equ	PALflag+$890		;byte: 95G's GameFlags bits 0-2
MovesLastPc	equ	PALflag+$892		;word: puckc last frame (95G lastpuckc)

PCBLOCKF	equ	857				;NHL 95 PC's shot block pictures 1072-1127 in pcsprites' frames (mods/shotblock)
MOVESPA		equ	$6000				;the moves' animations' SPA values from here (94's own below, the fight mod's from $7000)

; every hook takes the place of stock instructions of the same size (the stock code's bsr.w / bra.w reach no further)

MovesFrame							;DoGameFrame, in place of 'move.w (Vcount).w,(OldVcount).w': that, then 95G's
									;CheckNewCarrier
	move.w	(Vcount).w,(OldVcount).w
	move.w	d0,-(sp)
	move.w	(puckc).w,d0
	cmp.w	(MovesLastPc).w,d0
	beq.s	.x
	andi.b	#$FC,(MovesFlags).w		;someone else has the puck: no fake shot or drop pass under way
	move.w	d0,(MovesLastPc).w
.x	move.w	(sp)+,d0
	rts

MovesSPAfixU						;updateanim at .nhor, in place of 'btst #3,attribute(a3)' (a0 = the animation table
									;and d1 its attributes, from the cartridge's SPAlist or the fight mod's): one of the
									;moves' (SPA from MOVESPA) comes from MovesSPAlist, d1 too. Then the btst. Runs for
									;every animating player every frame: a 94 SPA (below MOVESPA) costs one compare
	cmpi.w	#MOVESPA,SPA(a3)
	bhs.s	.m
.x	btst	#3,attribute(a3)
	rts
.m	cmpi.w	#MOVESPA+$1000,SPA(a3)
	bhs.s	.x						;the fight mod's
	movea.l	#MovesSPAlist-MOVESPA,a0
	adda.w	SPA(a3),a0
	move.w	SPAattr(a0),d1
	btst	#3,attribute(a3)
	rts

MovesSPAfixH						;doinput .held at .1, in place of 'asl.w #1,d0 / adda.w 0(a0,d0.w),a0': a0 =
									;MovesSPAlist's table for a moves SPA(a3) first
	cmpi.w	#MOVESPA,SPA(a3)
	blo.s	.x
	cmpi.w	#MOVESPA+$1000,SPA(a3)
	bhs.s	.x
	movea.l	#MovesSPAlist-MOVESPA,a0
	adda.w	SPA(a3),a0
.x	asl.w	#1,d0
	adda.w	0(a0,d0.w),a0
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
;	NHL 95 PC's four shot blocks (frames.asm SPAblockleft, SPAblockright, SPAblockfront, SPAblockknee): its pictures 1072-1127
;	are cartridge frames PCBLOCKF.. with pcsprites (the shotblock mod needs it); SPFfallfwd, SPFduck and SPFskate as the PC's
;	(the PC counts frames from 0, the cartridge from 1: the same pictures)
SPAblockleftM	equ	MOVESPA+(*-MovesSPAlist)	;95 PC SPAblockleft: slide, lying down (the PC picks left or right by handedness and the slide's side)
SPAblockleftMtab
.t	dc.w	.0-.t,.1-.t,.2-.t,.3-.t,.4-.t,.5-.t,.6-.t,.7-.t,0
.0	dc.w	PCBLOCKF+0,8,PCBLOCKF+1,24,SPFfallfwd+11,8,SPFduck+2,8,SPFskate+5,-4
.1	dc.w	PCBLOCKF+2,8,PCBLOCKF+3,24,SPFfallfwd+15,8,SPFduck+3,8,SPFskate+10,-4
.2	dc.w	PCBLOCKF+4,8,PCBLOCKF+5,24,SPFfallfwd+19,8,SPFduck+4,8,SPFskate+15,-4
.3	dc.w	PCBLOCKF+6,8,PCBLOCKF+7,24,SPFfallfwd+23,8,SPFduck+5,8,SPFskate+20,-4
.4	dc.w	PCBLOCKF+8,8,PCBLOCKF+9,24,SPFfallfwd+27,8,SPFduck+6,8,SPFskate+25,-4
.5	dc.w	PCBLOCKF+10,8,PCBLOCKF+11,24,SPFfallfwd+31,8,SPFduck+7,8,SPFskate+30,-4
.6	dc.w	PCBLOCKF+12,8,PCBLOCKF+13,24,SPFfallfwd+3,8,SPFduck,8,SPFskate+35,-4
.7	dc.w	PCBLOCKF+14,8,PCBLOCKF+15,24,SPFfallfwd+7,8,SPFduck+1,8,SPFskate,-4
SPAblockrightM	equ	MOVESPA+(*-MovesSPAlist)	;95 PC SPAblockright: slide the other way
SPAblockrightMtab
.t	dc.w	.0-.t,.1-.t,.2-.t,.3-.t,.4-.t,.5-.t,.6-.t,.7-.t,0
.0	dc.w	PCBLOCKF+16,8,PCBLOCKF+17,24,SPFfallfwd+27,8,SPFduck+6,8,SPFskate+35,-4
.1	dc.w	PCBLOCKF+18,8,PCBLOCKF+19,24,SPFfallfwd+31,8,SPFduck+7,8,SPFskate,-4
.2	dc.w	PCBLOCKF+20,8,PCBLOCKF+21,24,SPFfallfwd+3,8,SPFduck,8,SPFskate+5,-4
.3	dc.w	PCBLOCKF+22,8,PCBLOCKF+23,24,SPFfallfwd+7,8,SPFduck+1,8,SPFskate+10,-4
.4	dc.w	PCBLOCKF+24,8,PCBLOCKF+25,24,SPFfallfwd+11,8,SPFduck+2,8,SPFskate+15,-4
.5	dc.w	PCBLOCKF+26,8,PCBLOCKF+27,24,SPFfallfwd+15,8,SPFduck+3,8,SPFskate+20,-4
.6	dc.w	PCBLOCKF+28,8,PCBLOCKF+29,24,SPFfallfwd+19,8,SPFduck+4,8,SPFskate+25,-4
.7	dc.w	PCBLOCKF+30,8,PCBLOCKF+31,24,SPFfallfwd+23,8,SPFduck+5,8,SPFskate+30,-4
SPAblockfrontM	equ	MOVESPA+(*-MovesSPAlist)	;95 PC SPAblockfront: standing block (a high shot)
SPAblockfrontMtab
.t	dc.w	.0-.t,.1-.t,.2-.t,.3-.t,.4-.t,.5-.t,.6-.t,.7-.t,0
.0	dc.w	PCBLOCKF+32,8,PCBLOCKF+33,20,PCBLOCKF+32,-8
.1	dc.w	PCBLOCKF+35,8,PCBLOCKF+36,20,PCBLOCKF+35,-8
.2	dc.w	PCBLOCKF+38,8,PCBLOCKF+39,20,PCBLOCKF+38,-8
.3	dc.w	PCBLOCKF+41,8,PCBLOCKF+42,20,PCBLOCKF+41,-8
.4	dc.w	PCBLOCKF+44,8,PCBLOCKF+45,20,PCBLOCKF+44,-8
.5	dc.w	PCBLOCKF+47,8,PCBLOCKF+48,20,PCBLOCKF+47,-8
.6	dc.w	PCBLOCKF+50,8,PCBLOCKF+50,20,PCBLOCKF+50,-8
.7	dc.w	PCBLOCKF+53,8,PCBLOCKF+54,20,PCBLOCKF+53,-8
SPAblockkneeM	equ	MOVESPA+(*-MovesSPAlist)	;95 PC SPAblockknee: kneeling block (a low, slow shot)
SPAblockkneeMtab
.t	dc.w	.0-.t,.1-.t,.2-.t,.3-.t,.4-.t,.5-.t,.6-.t,.7-.t,0
.0	dc.w	PCBLOCKF+33,8,PCBLOCKF+34,24,PCBLOCKF+33,-8
.1	dc.w	PCBLOCKF+36,8,PCBLOCKF+37,24,PCBLOCKF+36,-8
.2	dc.w	PCBLOCKF+39,8,PCBLOCKF+40,24,PCBLOCKF+39,-8
.3	dc.w	PCBLOCKF+42,8,PCBLOCKF+43,24,PCBLOCKF+42,-8
.4	dc.w	PCBLOCKF+45,8,PCBLOCKF+46,24,PCBLOCKF+45,-8
.5	dc.w	PCBLOCKF+48,8,PCBLOCKF+49,24,PCBLOCKF+48,-8
.6	dc.w	PCBLOCKF+50,8,PCBLOCKF+52,24,PCBLOCKF+50,-8
.7	dc.w	PCBLOCKF+53,8,PCBLOCKF+55,24,PCBLOCKF+53,-8
	even
