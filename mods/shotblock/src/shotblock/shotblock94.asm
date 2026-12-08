;	mods/shotblock: NHL 95 PC's shot block in the 94 game, ported from the PC code (NHL95PC src/engine: checking/TryBlockShot.c,
;	input/CanBlockShot.c, checking/BlockShotDive.c, input/Holdplayer.c, pass/PassLaneChk.c puckstick, bodycheck.asm
;	FallDown; every compare as the EXE's input.asm / checking.asm / puckphys.asm). Three blocks: standing (SPAblockfrontM)
;	or kneeling (SPAblockkneeM) for a shot straight at the blocker, high or low, and the slide (SPAblockleftM /
;	SPAblockrightM) across the shot's path. A computer skater tries it where the PC does (check4check, nobody to check);
;	a pad player with the cartridge's button: hold (A) with nobody to hold. The pictures are the PC's (pcsprites frames
;	857-912), so the mod needs pcsprites; their hot spots are the PC's too (shotblock.js reads them from your NHL 95 PC
;	disc). Distances are exact (the PC's vecdist is a sine table's approximation of the same). Every hook takes the
;	place of stock instructions of the same size.

BlockFace	equ	PALflag+$900		;12 words: the PC's word at player +4Ah (the slide's facing, CanBlockShot), one per player

	include	..\Extracted\NHL94\BlockPC\blockhot.asm	;BlockHot: the PC's hot spots of its block frames (shotblock.js)

;	---- a computer skater (check4check)

BlockC4C							;check4check's loop end, in place of 'adda.w #SCstruct,a0 / dbf d2,.0 / rts': the
									;next opponent (NE: bne.w .0), or after the last one the PC's TryBlockShot, which
									;returns for check4check
	adda.w	#SCstruct,a0
	dbf	d2,.more
	addq.l	#4,sp
	bra.s	TryBlockPC
.more	andi	#$FB,ccr
	rts

TryBlockPC							;95 PC TryBlockShot: range 8 (4 while a3's team is short-handed: power play, sflags2
									;bit 6 the visitors' against pfteam), plus 15 less the defence rating, halved;
									;randomd0 of it at most 1 asks CanBlockShot, then the dive
	movem.l	d0-d1,-(sp)
	moveq	#8,d0
	btst	#sf2pwrplay,(sflags2).w
	beq.s	.n
	move.b	(sflags2).w,d1
	move.b	pflags(a3),d0
	eor.b	d0,d1
	moveq	#8,d0
	btst	#6,d1
	beq.s	.n
	moveq	#4,d0
.n	addi.w	#15,d0
	moveq	#0,d1
	move.b	aidef(a3),d1
	sub.w	d1,d0
	asr.w	#1,d0
	jsr	(randomd0).l
	cmpi.w	#1,d0
	bgt.s	.x
	bsr.s	CanBlockPC
	beq.s	.x
	bsr.w	BlockDive
.x	movem.l	(sp)+,d0-d1
	rts

;	---- a pad player (Holdplayer)

BlockHold							;Holdplayer, in place of 'tst.w impact(a3) / beq.w SetSPA' (d1 = SPAhook). Nobody to
									;hold (impact 0): the PC's order, an opponent in reach (OppInReach) is hooked, else
									;the dive when CanBlockShot allows, else the cartridge's hook; then Holdplayer
									;returns. Someone to hold: back to Holdplayer (Acheck)
	tst.w	impact(a3)
	bne.s	.x
	addq.l	#4,sp
	move.l	d0,-(sp)
	bsr.w	OppInReach
	bne.s	.hook
	bsr.s	CanBlockPC
	beq.s	.hook
	move.w	#$800,d0				;the PC passes its pad register here (pad number with the player flags above it:
	bsr.w	BlockDive				;never 3 or 10, never under 3), so a pad player always slides (BlockShotDive)
	move.l	(sp)+,d0
	rts
.hook	move.l	(sp)+,d0
	jmp	(SetSPA).l
.x	rts

;	---- CanBlockShot

CanBlockPC							;95 PC CanBlockShot: d0 = 0 (no), 10 (straight at him: stand or kneel) or the slide's
									;code (direction + 1, the slide's facing in BlockFace), flags by d0. Not when his
									;team has the puck; the puck 4E-E8 from centre and within 50 of him, coming at his
									;goal (puckcross of his end 10 frames or more), the shooter (carrier, or the last
									;shooter of the other team with the puck moving at his goal) in a shot; he between
									;the puck and his goal, facing it, nearer the net than the puck; a computer player
									;not straight sideways of the net, 80 deep and within 64 of the middle
	movem.l	d1-d7/a0-a2,-(sp)
	move.w	(puckc).w,d0
	bmi.s	.loose
	cmpi.w	#6,d0
	slt	d1
	cmpi.w	#6,SCnum(a3)
	slt	d2
	cmp.b	d1,d2
	beq.w	.no						;his own team has the puck
.loose	move.w	(pucky).w,d0
	bpl.s	.1
	neg.w	d0
.1	cmpi.w	#$E8,d0
	bgt.w	.no
	cmpi.w	#$4E,d0
	blt.w	.no
	move.w	(puckx).w,d0			;the PC's puckdist and puckdir (updateplayers): puck less player
	sub.w	Xpos(a3),d0
	move.w	(pucky).w,d1
	sub.w	Ypos(a3),d1
	movem.w	d0-d1,-(sp)
	bsr.w	BlockDist
	move.w	d0,d7					;d7 = puckdist
	movem.w	(sp)+,d0-d1
	jsr	(vtoa).l
	move.w	d0,d6					;d6 = puckdir (e)
	cmpi.w	#$50,d7
	bgt.w	.no
	moveq	#0,d5					;d5 = side: 1 = he defends the -y goal (pfgoal), net 13
	movea.l	#SortCords+12*SCstruct,a1	;a1 = the net he defends
	move.w	(puckcross2).w,d0
	btst	#pfgoal,pflags(a3)
	beq.s	.2
	moveq	#1,d5
	adda.w	#SCstruct,a1
	move.w	(puckcross6).w,d0
.2	cmpi.w	#10,d0
	blt.w	.no
	move.w	(puckc).w,d0			;the shooter
	bpl.s	.shooter
	move.w	(puckvy).w,d1
	tst.w	d5
	beq.s	.3
	tst.w	d1
	bgt.w	.no
	bra.s	.4
.3	tst.w	d1
	blt.w	.no
.4	move.w	(shotplayer).w,d0
	bmi.w	.no
	cmpi.w	#6,d0
	slt	d1
	cmpi.w	#6,SCnum(a3)
	slt	d2
	cmp.b	d1,d2
	beq.w	.no						;his own team's shot
.shooter
	asl.w	#7,d0
	movea.l	#SortCords,a0
	move.w	SPA(a0,d0.w),d0
	cmpi.w	#SPAshotf,d0			;the PC's shots and one-timers (the cartridge's one-timer is a shot) and fakes
	beq.s	.shooting
	cmpi.w	#SPAshotb,d0
	beq.s	.shooting
	cmpi.w	#SPAfakeshotfM,d0
	beq.s	.shooting
	cmpi.w	#SPAfakeshotbM,d0
	bne.w	.no
.shooting
	move.w	(puckx).w,d0			;the puck from the net: d4 = distance, d3 = direction (dir)
	sub.w	Xpos(a1),d0
	move.w	(pucky).w,d1
	sub.w	Ypos(a1),d1
	movem.w	d0-d1,-(sp)
	bsr.w	BlockDist
	move.w	d0,d4
	movem.w	(sp)+,d0-d1
	jsr	(vtoa).l
	move.w	d0,d3
	move.w	Ypos(a3),d2				;between the puck and his goal
	tst.w	d5
	beq.s	.5
	cmpi.w	#-$4E,d2
	bge.s	.5
	cmpi.w	#-$E8,d2
	ble.s	.5
	cmp.w	(pucky).w,d2
	blt.s	.between
.5	tst.w	d5
	bne.w	.no
	cmpi.w	#$4E,d2
	ble.w	.no
	cmpi.w	#$E8,d2
	bge.w	.no
	cmp.w	(pucky).w,d2
	ble.w	.no
.between
	move.w	Xpos(a3),d0				;he from the net: d2 = distance, d1 = direction (a)
	sub.w	Xpos(a1),d0
	move.w	Ypos(a3),d1
	sub.w	Ypos(a1),d1
	movem.w	d0-d1,-(sp)
	bsr.w	BlockDist
	move.w	d0,d2
	movem.w	(sp)+,d0-d1
	jsr	(vtoa).l
	move.w	d0,d1
	btst	#pfjoycon,pflags(a3)
	bne.s	.facing
	cmpi.w	#2,d1
	beq.w	.no
	cmpi.w	#6,d1
	beq.w	.no
	move.w	Ypos(a3),d0
	bpl.s	.6
	neg.w	d0
.6	cmpi.w	#$80,d0
	blt.w	.no
	move.w	Xpos(a3),d0
	bpl.s	.7
	neg.w	d0
.7	cmpi.w	#$64,d0
	bgt.w	.no
.facing								;b = (e - facedir + 2) & 7 (d5), a = (dir - a + 2) & 7 (d1)
	move.w	d6,d5
	sub.w	facedir(a3),d5
	addq.w	#2,d5
	andi.w	#7,d5
	move.w	d3,d0
	sub.w	d1,d0
	addq.w	#2,d0
	andi.w	#7,d0
	move.w	d0,d1
	move.w	d6,d0					;(e - dir + 1) & 7 over 2: the puck not toward the net from him
	sub.w	d3,d0
	addq.w	#1,d0
	andi.w	#7,d0
	cmpi.w	#2,d0
	bgt.s	.no
	btst	#pfjoycon,pflags(a3)
	beq.s	.8
	cmpi.w	#4,d5
	bgt.s	.8
	cmpi.w	#4,d1
	ble.s	.near
.8	btst	#pfjoycon,pflags(a3)
	bne.s	.no
	cmpi.w	#1,d5
	blt.s	.no
	cmpi.w	#1,d1
	blt.s	.no
	cmpi.w	#3,d5
	bgt.s	.no
	cmpi.w	#3,d1
	bgt.s	.no
.near	cmp.w	d4,d2					;nearer the net than the puck, and his way to the puck short enough
	bge.s	.no
	add.w	d7,d2
	move.w	d4,d0
	add.w	d0,d0
	cmp.w	d0,d2
	bge.s	.no
	cmpi.w	#2,d5
	bne.s	.slide
	cmp.w	d5,d1
	bne.s	.slide
	moveq	#10,d0
	bra.s	.x
.slide	movea.l	#BlockFace,a0
	move.w	SCnum(a3),d0
	add.w	d0,d0
	move.w	d3,0(a0,d0.w)
	move.w	d1,d0
	addq.w	#1,d0
	bra.s	.x
.no	moveq	#0,d0
.x	movem.l	(sp)+,d1-d7/a0-a2
	tst.w	d0
	rts

OppInReach							;95 PC OppInReach: NE when one of the six opponents is in the front half of a3's facing
									;and under 1E away; the PC takes both offsets from Xpos (the y offset is the x one
									;again), kept
	movem.l	d0-d3/a0,-(sp)
	movea.l	#SortCords,a0
	cmpi.w	#6,SCnum(a3)
	bge.s	.0
	adda.w	#6*SCstruct,a0
.0	moveq	#5,d3
.l	move.w	Xpos(a0),d2
	sub.w	Xpos(a3),d2
	move.w	d2,d0
	move.w	d2,d1
	jsr	(vtoa).l
	sub.w	facedir(a3),d0
	addq.w	#2,d0
	andi.w	#7,d0
	cmpi.w	#4,d0
	bgt.s	.n
	tst.w	d2
	bpl.s	.1
	neg.w	d2
.1	cmpi.w	#$1E,d2
	blt.s	.yes
.n	adda.w	#SCstruct,a0
	dbf	d3,.l
	moveq	#0,d0
	bra.s	.x
.yes	moveq	#1,d0
.x	movem.l	(sp)+,d0-d3/a0
	rts

;	---- BlockShotDive

BlockSpd							;95 PC blockspd / blockspd_y (game_saveload.asm): x, y speed of the slide by facing
	dc.w	4242,0, 3000,-3000, 0,-4242, -3000,-3000, -4242,0, -3000,3000, 0,4242, 3000,3000

BlockDive							;95 PC BlockShotDive: a3 dives, d0 = CanBlockShot's code. Locked, facing the puck.
									;3 or 10: SPAblockkneeM for a puck under 3 high and not rising at 7D0, else
									;SPAblockfrontM. Else the slide: facing BlockFace, speed by that facing (the other
									;way for a code under 3) on top of the old speed (an eighth of it when the new one
									;turns him round or is the faster, else half), SPAblockleftM when "right-handed"
									;and "code under 3" disagree, else SPAblockrightM
	movem.l	d0-d4/a0-a1,-(sp)
	move.w	d0,d2					;d2 = the code
	bset	#pfalock,pflags(a3)
	move.w	(puckx).w,d0			;facedir = puckdir
	sub.w	Xpos(a3),d0
	move.w	(pucky).w,d1
	sub.w	Ypos(a3),d1
	jsr	(vtoa).l
	move.w	d0,facedir(a3)
	cmpi.w	#10,d2
	beq.s	.high
	cmpi.w	#3,d2
	bne.s	.slide
.high	move.w	#SPAblockfrontM,d1
	cmpi.w	#3,(puckz).w
	bge.s	.set
	cmpi.w	#$7D0,(puckvz).w
	bge.s	.set
	move.w	#SPAblockkneeM,d1
	bra.s	.set
.slide	movea.l	#BlockFace,a0
	move.w	SCnum(a3),d0
	add.w	d0,d0
	move.w	0(a0,d0.w),d0
	move.w	d0,facedir(a3)
	andi.w	#7,d0
	asl.w	#2,d0
	movea.l	#BlockSpd,a0
	adda.w	d0,a0
	move.w	2(a0),d0				;y
	cmpi.w	#3,d2
	bge.s	.1
	neg.w	d0
.1	lea	Yvel(a3),a1
	bsr.s	.damp
	move.w	(a0),d0					;x
	cmpi.w	#3,d2
	bge.s	.2
	neg.w	d0
.2	lea	Xvel(a3),a1
	bsr.s	.damp
	tst.b	handed(a3)
	seq	d3
	cmpi.w	#3,d2
	slt	d4
	move.w	#SPAblockleftM,d1
	cmp.b	d3,d4
	bne.s	.set
	move.w	#SPAblockrightM,d1
.set	jsr	(SetSPA).l
	movem.l	(sp)+,d0-d4/a0-a1
	rts
.damp								;(a1) = velocity, d0 = the new speed: damp, then add
	move.w	(a1),d1
	move.w	d0,d3
	eor.w	d1,d3
	bmi.s	.e
	tst.w	d1
	bpl.s	.d1
	neg.w	d1
.d1	move.w	d0,d3
	bpl.s	.d2
	neg.w	d3
.d2	cmp.w	d3,d1
	ble.s	.e
	move.w	(a1),d1
	asr.w	#1,d1
	bra.s	.a
.e	move.w	(a1),d1
	asr.w	#3,d1
.a	add.w	d0,d1
	move.w	d1,(a1)
	rts

BlockDist							;d0 = the distance of offset d0, d1 (words)
	muls.w	d0,d0
	muls.w	d1,d1
	add.l	d1,d0
	movem.l	d1-d3,-(sp)
	moveq	#0,d1					;integer square root
	move.l	#$40000000,d2
.a	cmp.l	d0,d2
	bls.s	.b
	lsr.l	#2,d2
	bne.s	.a
	bra.s	.x
.b	move.l	d1,d3
	add.l	d2,d3
	cmp.l	d3,d0
	blo.s	.c
	sub.l	d3,d0
	lsr.l	#1,d1
	add.l	d2,d1
	bra.s	.d
.c	lsr.l	#1,d1
.d	lsr.l	#2,d2
	bne.s	.b
.x	move.l	d1,d0
	movem.l	(sp)+,d1-d3
	rts

;	---- the puck on a blocker (puckstick) and the falls (FallDown)

BlockStick							;puckstick, in place of 'bclr #pfdoff,pflags(a2)': that, then the PC's two tests for a
									;blocker (SPA blockleft..blockknee): with a carrier no steal (puckstick ends); a loose
									;puck is never caught: it bounces off (nopuck 8, the stick deflect)
	bclr	#pfdoff,pflags(a2)
	cmpi.w	#SPAblockleftM,SPA(a2)
	blo.s	.x
	cmpi.w	#SPAblockkneeM,SPA(a2)
	bhi.s	.x
	addq.l	#4,sp
	tst.w	(puckc).w
	bpl.s	.x
	move.b	#8,nopuck(a2)
	move.w	#SFXstdef,-(sp)
	jsr	(sfx).l
	jsr	(a2touchpuck).l
	jmp	(deflect).l
.x	rts

BlockFall							;FallDown, in place of 'cmpi.w #SPAflip,SPA(a2)' (then beq.w rtss2): EQ for that, and as
									;the PC's FallDown for a sliding blocker too
	cmpi.w	#SPAflip,SPA(a2)
	beq.s	.x
	cmpi.w	#SPAblockleftM,SPA(a2)
	beq.s	.x
	cmpi.w	#SPAblockrightM,SPA(a2)
.x	rts

;	---- the hot spots

BlockHotList						;GetHot, in place of 'movea.l #HotList,a1': a PC block frame's hot spot is the PC's
	movea.l	#HotList,a1
	cmpi.w	#PCBLOCKF,frame(a0)
	blo.s	.x
	cmpi.w	#PCBLOCKF+56,frame(a0)
	bhs.s	.x
	movea.l	#BlockHot-PCBLOCKF*2,a1
.x	rts
