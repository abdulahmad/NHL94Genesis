;	mods/shotblock: NHL 95 Genesis's shot block in the 94 game (NHL95Genesis src/engine replay95.asm chkblock and CanBlock,
;	logic95.asm check4check, control95.asm Holdplayer, input95.asm doshot; frames95.asm SPAblock). A computer skater in
;	his own zone, in the line from his goal to the other team's carrier while he winds up, facing the puck, goes down to
;	block (once a shot); a pad player who holds with nobody to hold blocks while the other team's carrier winds up or
;	just after its shot. The animation is the moves mod's SPAblockM; its 24 pictures are NHL 95's (extractBlock95.js),
;	numbered MOVESBLOCKF.. (BlockFrameTable, BlockTileFix, BlockHotList). With pcsprites a player with a template draws
;	the PC game's block pictures for them (PcsFrameTable). The C port's Shot blocking 2 is the same (classic moves_pc.c).
;	Every hook takes the place of stock instructions of the same size.

	include	..\Extracted\NHL94\Block95\block95.asm

;	---- the shot timer (doshot)

BlockShot							;doshot, in place of 'move.w SCnum(a3),(shotplayer).w' (a shot, not a fake): that,
									;and 95G's ShotTimer $1E and shotpflags for chkblock
	move.w	SCnum(a3),(shotplayer).w
	move.w	#$1E,(MovesShotTimer).w
	move.b	pflags(a3),(MovesShotPf).w
	rts

;	---- a pad player's block (Holdplayer)

BlockHold							;Holdplayer, in place of 'tst.w impact(a3) / beq.w SetSPA' (d1 = SPAhook): with
									;nobody to hold, 95G's chkblock may make it the block, then SetSPA (returning for
									;Holdplayer's caller); else back to Holdplayer
	tst.w	impact(a3)
	bne.s	.x
	bsr.s	chkblockM
	addq.l	#4,sp
	jmp	(SetSPA).l
.x	rts

chkblockM							;95G chkblock: d1 = SPAblockM when the puck carrier (shot direction mode) or the last
									;shooter (ShotTimer running) is on the other team, else d1 kept
	btst	#sfssdir,(sflags).w
	bne.s	.carrier
	tst.w	(MovesShotTimer).w
	bmi.s	.rts
	movem.l	d0/d2/a0,-(sp)
	move.b	pflags(a3),d0
	move.b	(MovesShotPf).w,d2
	eor.b	d2,d0
	btst	#pfteam,d0
	beq.s	.done
	bra.s	.start
.carrier
	tst.w	(puckc).w
	bmi.s	.rts
	movem.l	d0/d2/a0,-(sp)
	movea.l	#SortCords,a0
	move.w	(puckc).w,d0
	asl.w	#7,d0
	adda.w	d0,a0
	move.b	pflags(a0),d0
	move.b	pflags(a3),d2
	eor.b	d2,d0
	btst	#pfteam,d0
	beq.s	.done
.start
	move.w	#SPAblockM,d1
.done
	movem.l	(sp)+,d0/d2/a0
.rts
	rts

;	---- a computer skater's block (check4check)

BlockCpu							;check4check .player, in place of 'move.w #$28,d0 / sub.b checking(a3),d0': 95G's
									;block when CanBlock allows (not a pad player), check4check ends there; else that
	btst	#pfjoycon,pflags(a3)
	bne.s	.c
	bsr.s	CanBlockM
	beq.s	.c
	move.l	d1,-(sp)
	move.w	#SPAblockM,d1
	bset	#2,(MovesFlags).w
	jsr	(SetSPA).l
	bset	#pfalock,pflags(a3)
	move.l	(sp)+,d1
	addq.l	#4,sp					;check4check returns
	rts
.c	move.w	#$28,d0
	sub.b	checking(a3),d0
	rts

CanBlockM							;95G CanBlock: NE when a3 may block the shot: animation not locked, shot direction
									;mode on and no block yet this shot (MovesFlags bit 2, cleared while the mode is
									;off), a3 at y $56 or more toward the goal he defends... as replay95.asm
	movem.l	d0-d3/a0-a2,-(sp)
	btst	#pfalock,pflags(a3)
	bne.w	.no
	btst	#sfssdir,(sflags).w
	bne.s	.0
	bclr	#2,(MovesFlags).w
.0	btst	#2,(MovesFlags).w
	bne.w	.no
	move.w	Ypos(a3),d0
	btst	#pfgoal,pflags(a3)
	beq.s	.1
	neg.w	d0
.1	cmp.w	#$56,d0
	blt.w	.no
	tst.w	(puckc).w
	bmi.w	.no
	movea.l	#SortCords,a0
	move.w	(puckc).w,d0
	asl.w	#7,d0
	adda.w	d0,a0
	move.b	pflags(a0),d0
	move.b	pflags(a3),d1
	eor.b	d1,d0
	btst	#pfteam,d0
	beq.w	.no
	btst	#sfssdir,(sflags).w
	beq.w	.no
	move.w	(puckx).w,d0			;the direction from a3 to the puck
	sub.w	Xpos(a3),d0
	move.w	(pucky).w,d1
	sub.w	Ypos(a3),d1
	jsr	(vtoa).l
	move.w	d0,-(sp)
	move.w	(puckx).w,d0			;the direction from the goal at y $10B to the puck
	move.w	#$10B,d1
	btst	#pfgoal,pflags(a3)
	beq.s	.2
	neg.w	d1
.2	sub.w	(pucky).w,d1
	neg.w	d1
	jsr	(vtoa).l
	cmp.w	(sp)+,d0
	bne.s	.no
	movem.w	d0,-(sp)
	move.w	Xpos(a3),d1
	move.w	(puckx).w,d0
	eor.w	d0,d1
	movem.w	(sp)+,d0
	bmi.s	.no
	move.w	(pucky).w,d1
	sub.w	Ypos(a3),d1
	bpl.s	.3
	neg.w	d1
.3	cmp.w	#$B2,d1
	bgt.s	.no
	cmp.w	facedir(a3),d0
	beq.s	.yes
	addq.w	#1,d0
	andi.w	#3,d0
	cmp.w	facedir(a3),d0
	beq.s	.yes
	subq.w	#2,d0
	andi.w	#3,d0
	cmp.w	facedir(a3),d0
	bne.s	.no
.yes	move.w	#1,d0
	bra.s	.out
.no	clr.w	d0
.out	movem.l	(sp)+,d0-d3/a0-a2
	rts

;	---- the pictures

BlockFrameTable						;addframe2, in place of 'cmp.w 2(a2),d4 / bge.w .exit / move.w 2(a2,d4.w),d5' (then
									;bge.w .exit, nop): d4 = frame x 2. One of the block's (MOVESBLOCKF..) in the
									;cartridge's list -> a2 = BlockFrames, d4 its number there. Then the bound test (the
									;flags for the bge) and d5 = the next frame's offset (movem keeps the flags)
	cmpi.w	#MOVESBLOCKF*2,d4
	blo.s	.t
	move.l	a1,-(sp)
	movea.l	#Sprites,a1
	adda.l	jimdata(a1),a1
	cmpa.l	a1,a2
	movea.l	(sp)+,a1
	bne.s	.t
	subi.w	#(MOVESBLOCKF-1)*2,d4
	movea.l	#BlockFrames,a2
.t	cmp.w	2(a2),d4
	bge.s	.x
	movem.w	2(a2,d4.w),d5
.x	rts

BlockTileFix						;addframe2, in place of 'asl.w #5,d3 / move.l d2,(a5)+ / move.w d4,(a5)+': a piece
									;of a block frame takes its tiles from BlockTiles. Then those
	asl.w	#5,d3
	cmpa.l	#BlockFrames,a2
	blo.s	.s
	cmpa.l	#BlockFramesEnd,a2
	bhs.s	.s
	moveq	#0,d2
	move.w	seTile(a2),d2
	asl.l	#5,d2
	addi.l	#BlockTiles,d2
.s	move.l	d2,(a5)+
	move.w	d4,(a5)+
	rts

BlockHotList						;GetHot, in place of 'movea.l #HotList,a1': a block frame's hot spot is NHL 95's
	movea.l	#HotList,a1
	cmpi.w	#MOVESBLOCKF,frame(a0)
	blo.s	.x
	cmpi.w	#MOVESBLOCKF+24,frame(a0)
	bhs.s	.x
	movea.l	#BlockHot-MOVESBLOCKF*2,a1
.x	rts
