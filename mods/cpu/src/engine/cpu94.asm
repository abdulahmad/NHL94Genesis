;	cpu mod: a smarter computer opponent, picked on the game setup menu's CPU Opponent line (setuplines):
;	Original (the cartridge's computer) or Human-like. Only the computer's decisions change: how soon it
;	thinks again, where it steers, when it shoots, its face off swing and when it pulls its goalie. Each is done
;	through the cartridge's own routines (CompShoot, SetSPA, setpersonel), so the skating, the shots, the hits, the
;	saves and the rules stay the game's. Human-like also gives the computer's man on the puck and its goalie the
;	values the game gives a pad player (the three pfjoycon tests in collide94.asm).
;
;	Original: every hook does the cartridge's instruction it replaced and returns. A team with a pad on it keeps the
;	cartridge's computer for its team-mates; shootouts, penalty shots and highlights stay the cartridge's.
;
;	The hooks (src.patch) each replace one 6-byte instruction with a 6-byte jsr, so the mod moves no address in the
;	first megabyte and takes none of its free space (the setup line is setuplines', shared with msu and fight):
;	  periodicevents   jsr PenaltyManager            -> CpuFrame (then PenaltyManager)
;	  DoGameFrame      jsr setSlotBit                -> CpuLate (then setSlotBit)
;	  8 decision waits move.b aioff/aidef,temp1      -> CpuAioff / CpuAidef
;	  skateto          addi.b #$C,temp2               -> CpuSteer
;	  asspuckc         btst #pf3break (shot choice)   -> CpuCarrier
;	  assfaceoffpl     cmpi.w #$10,(puck temp1)       -> CpuFaceoff
;	  CPgoalie         cmpi.w #2,(gsp)                -> CpuPull
;	  CCStart, checkagr, chkgoalie  btst #pfjoycon    -> CpuPadA3 / CpuPadA2
;
;	Human-like follows the smarter computer on the C port's CPU hooks (cpu_ext): it waits 2 to 4 frames between
;	decisions and steers every 3 (the cartridge: 7 to 15, and 12), takes the good shots at once, never jumps a face
;	off and aims it back to a defenceman, pulls its goalie down 1 late, leans its defence toward the side you
;	shoot from most, and plays its puck carrier and goalie by the pad player's rule values. (The C port's Sharp
;	level, quicker decisions alone, played no better than Original on the ROM bench, so the ROM leaves it out;
;	CpuReact 1 is still handled.) The faster thinking only runs in frames with time to spare (CpuLate, CpuBusy): docs/cpu.md has the
;	measurements.

CpuBase	equ	PALflag+$700		;byte: the smarter teams (bits) before this frame's special times
CpuTick	equ	PALflag+$701		;byte: frames to the next look at the level and the pads
CpuLevel	equ	PALflag+$702		;word: the CPU Opponent line, 0 Original, 1 Human-like
CpuMagic	equ	PALflag+$704		;word: CPUKEY once CpuLevel was set (RAM is not cleared at power on)
CpuTeams	equ	PALflag+$706		;byte: bit 0 home, bit 1 visitors: the teams that play smarter this frame
CpuReact	equ	PALflag+$707		;byte: 1 half the cartridge's waits, 2 a human's (2 to 4 frames)
CpuFlags	equ	PALflag+$708		;byte: the level's choices (cf bits)
CpuShotOn	equ	PALflag+$709		;byte: a shot was on last frame
CpuShots	equ	PALflag+$70A		;6 bytes: each human team's shots by lane (home 3, visitors 3)
CpuGoals	equ	PALflag+$710		;6 bytes: their goals by lane
CpuLastLane	equ	PALflag+$716		;byte: the last shot's lane (0 left, 1 middle, 2 right)
CpuLastTeam	equ	PALflag+$717		;byte: its team (1 / 2, 0 none)
CpuLastScore	equ	PALflag+$718		;2 bytes: the scores last frame
CpuShift	equ	PALflag+$71A		;2 words: the x lean of home's / visitors' defenders
CpuBusy	equ	PALflag+$71E		;byte: frames left at the cartridge's pace (a frame ran late)
CpuDirty	equ	PALflag+$71F		;byte: a shot or goal was counted: work the leans out again
CpuBench	equ	PALflag+$720		;word: a bench harness's $B7xx: only teams xx (bits) play smarter

CPUKEY	equ	$C9A1
CPU_LATE_LINE	equ	170			;a frame whose logic ends past this line (or one that lagged) is a busy one
CPU_HOLD_FRAMES	equ	8		;then this many frames think at the cartridge's pace
cfattack	equ	0					;takes the good shots at once
cffo		equ	1					;never jumps the face off drop
cfaim		equ	2					;aims the face off back to a defenceman
cfpull		equ	3					;pulls the goalie down 1 (60 s) or 2 (90 s)
cfhabits	equ	4					;leans its defence toward your favourite lane
cfpad		equ	5					;the pad player's rule values for its carrier and goalie

CpuLevels							;each level: react, flags
	dc.b	2,(1<<cfattack)|(1<<cffo)|(1<<cfaim)|(1<<cfpull)|(1<<cfhabits)|(1<<cfpad)

CpuValues							;the CPU Opponent line's values (setuplines)
	String	'Original            '
	String	'Human-like          '
	even

CpuChangeOption						;setuplines: the CPU Opponent line, d2 = the step (0: keep it in range). Keeps
									;every register
	move.w	d0,-(sp)
	cmpi.w	#CPUKEY,(CpuMagic).w
	beq.s	.ok
	clr.w	(CpuLevel).w			;first time: Original
	move.w	#CPUKEY,(CpuMagic).w
.ok									;step and wrap 0-1
	move.w	(CpuLevel).w,d0
	add.w	d2,d0
	bpl.s	.1
	moveq	#1,d0
.1									;not below 0
	cmp.w	#1,d0
	ble.s	.2
	moveq	#0,d0
.2									;in range; the next game frame looks at it at once
	move.w	d0,(CpuLevel).w
	clr.b	(CpuBase).w
	clr.b	(CpuTick).w
	move.w	(sp)+,d0
	rts

;	---- once a frame ----

CpuFrame							;periodicevents: this frame's smarter teams (the level and the pads looked at
									;every 16 frames), then PenaltyManager
	subq.b	#1,(CpuTick).w
	bcs.s	.look
.go	move.b	(CpuBase).w,(CpuTeams).w
	beq.s	.out					;Original, or every team a pad's
	btst	#cfhabits,(CpuFlags).w
	beq.s	.nh
	bsr.w	CpuHabits
.nh	cmp.w	#1,d7					;this loop came a frame late: a busy stretch
	bls.s	.sp
	move.b	#CPU_HOLD_FRAMES,(CpuBusy).w
.sp	btst	#0,(gmode2).w			;shootout, penalty shot, highlight: the cartridge's
	bne.s	.z
	btst	#2,(BA_PS_flags).w
	bne.s	.z
	btst	#gmhl,(gmode).w
	beq.s	.out
.z	clr.b	(CpuTeams).w
.out	jmp	(PenaltyManager).l
.look	move.b	#15,(CpuTick).w
	movem.l	d0-d2/a0,-(sp)
	moveq	#0,d2					;d2 = the computer teams
	cmpi.w	#CPUKEY,(CpuMagic).w
	bne.s	.set
	move.w	(CpuLevel).w,d0
	beq.s	.set
	cmp.w	#1,d0
	bhi.s	.set
	lea	CpuLevels(pc),a0
	add.w	d0,d0
	move.b	-2(a0,d0.w),(CpuReact).w
	move.b	-1(a0,d0.w),(CpuFlags).w
	moveq	#1,d1
	bsr.w	CpuHuman
	bne.s	.h1
	moveq	#1,d2
.h1	moveq	#2,d1
	bsr.w	CpuHuman
	bne.s	.h2
	addq.b	#2,d2
.h2	move.w	(CpuBench).w,d0			;a bench's teams
	move.w	d0,d1
	lsr.w	#8,d1
	cmp.w	#$B7,d1
	bne.s	.set
	and.b	d0,d2
.set	move.b	d2,(CpuBase).w
	movem.l	(sp)+,d0-d2/a0
	bra.w	.go

CpuHuman							;d1 = team (1 / 2): Z clear when a pad plays it
	cmp.w	(cont1team).w,d1
	beq.s	.y
	cmp.w	(cont2team).w,d1
	beq.s	.y
	cmp.w	(cont3team).w,d1
	beq.s	.y
	cmp.w	(cont4team).w,d1
	beq.s	.y
	ori	#4,ccr						;Z: the computer's
	rts
.y	andi	#$FB,ccr				;not Z: a pad's
	rts

CpuMine								;Z set when a3's team plays the cartridge's computer this frame. Keeps every
									;register
	btst	#pfteam,pflags(a3)
	bne.s	.v
	btst	#0,(CpuTeams).w
	rts
.v	btst	#1,(CpuTeams).w
	rts

CpuLate								;DoGameFrame, in place of jsr (setSlotBit).l, the end of the frame's logic: a
									;frame that ran late (or lagged) holds the next CPU_HOLD_FRAMES frames to the
									;cartridge's pace, so the extra thinking only runs in frames with time to spare
	tst.b	(CpuTeams).w
	beq.s	.x
	move.w	d0,-(sp)
	move.b	(HVcount).l,d0			;the line now
	cmp.b	#CPU_LATE_LINE,d0
	bhi.s	.busy
	tst.b	(CpuBusy).w
	beq.s	.r
	subq.b	#1,(CpuBusy).w
	bra.s	.r
.busy	move.b	#CPU_HOLD_FRAMES,(CpuBusy).w
.r	move.w	(sp)+,d0
.x	jmp	(setSlotBit).l

;	---- your habits (the human teams' shots and goals by lane) ----

CpuHabits							;once a frame (Human-like): count each human team's shots and goals by lane,
									;then each computer team's defensive lean. Keeps every register
	movem.l	d0-d3/a0-a1,-(sp)
	bsr.s	.habits
	movem.l	(sp)+,d0-d3/a0-a1
	rts
.habits								;nothing new (no shot starting or ending, the scores as they were): done
	btst	#sf2shot,(sflags2).w
	sne	d0
	cmp.b	(CpuShotOn).w,d0
	bne.s	.slow
	move.b	(tmstruct+tmscore+1).w,d0
	cmp.b	(CpuLastScore).w,d0
	bne.s	.slow
	move.b	(awtmstruct+tmscore+1).w,d0
	cmp.b	(CpuLastScore+1).w,d0
	bne.s	.slow
	rts
.slow	tst.w	(gsp).w
	bne.s	.go
	move.w	(tmstruct+tmscore).w,d0
	or.w	(awtmstruct+tmscore).w,d0
	or.w	(tmstruct+tmshots).w,d0
	or.w	(awtmstruct+tmshots).w,d0
	bne.s	.go
	movea.w	#(CpuShotOn-M68K_RAM),a0	;a new game: nothing known yet
	moveq	#(CpuBusy-CpuShotOn)-1,d0
.clr	clr.b	(a0)+
	dbf	d0,.clr
	rts
.go									;a new shot by a human team: its lane
	btst	#sf2shot,(sflags2).w
	sne	d0
	move.b	(CpuShotOn).w,d1
	move.b	d0,(CpuShotOn).w
	tst.b	d0
	beq.s	.goals
	tst.b	d1
	bne.s	.goals
	move.w	(shotplayer).w,d0
	bmi.s	.goals
	cmp.w	#12,d0
	bge.s	.goals
	lsl.w	#scsize,d0
	movea.w	#(SortCords-M68K_RAM),a0
	adda.w	d0,a0
	moveq	#1,d1
	btst	#pfteam,pflags(a0)
	beq.s	.st
	moveq	#2,d1
.st	bsr.w	CpuHuman
	beq.s	.goals
	bsr.w	CpuLaneOf				;d0 = the puck's lane
	move.b	d0,(CpuLastLane).w
	move.b	d1,(CpuLastTeam).w
	subq.w	#1,d1					;(team - 1) * 3 + lane
	move.w	d1,d2
	add.w	d1,d1
	add.w	d2,d1
	add.w	d0,d1
	movea.w	#(CpuShots-M68K_RAM),a0
	cmpi.b	#200,0(a0,d1.w)
	bcc.s	.goals
	addq.b	#1,0(a0,d1.w)
	st	(CpuDirty).w
.goals								;a goal for the team that shot last, in that lane
	moveq	#1,d1
	movea.w	#(tmstruct+tmscore-M68K_RAM),a0
	bsr.s	.goal
	moveq	#2,d1
	movea.w	#(awtmstruct+tmscore-M68K_RAM),a0
	bsr.s	.goal
	tst.b	(CpuDirty).w			;then, after a new shot or goal, the leans: home's defenders read the
	beq.s	.nl						;visitors, and back
	clr.b	(CpuDirty).w
	moveq	#1,d1
	bsr.w	.lean
	move.w	d0,(CpuShift).w
	moveq	#2,d1
	bsr.w	.lean
	move.w	d0,(CpuShift+2).w
.nl	rts
.goal								;d1 = team, a0 = its score: count a new goal
	movea.w	#(CpuLastScore-1-M68K_RAM),a1
	adda.w	d1,a1					;its last score
	move.b	1(a0),d0				;(the score's low byte)
	cmp.b	(a1),d0
	bls.s	.g1
	cmp.b	(CpuLastTeam).w,d1
	bne.s	.g1
	bsr.w	CpuHuman
	beq.s	.g1
	move.w	d1,d2					;(team - 1) * 3 + last lane
	subq.w	#1,d2
	move.w	d2,d3
	add.w	d2,d2
	add.w	d3,d2
	moveq	#0,d3
	move.b	(CpuLastLane).w,d3
	add.w	d3,d2
	movea.w	#(CpuGoals-M68K_RAM),a1
	cmpi.b	#200,0(a1,d2.w)
	bcc.s	.g0
	addq.b	#1,0(a1,d2.w)
	st	(CpuDirty).w
.g0	movea.w	#(CpuLastScore-1-M68K_RAM),a1
	adda.w	d1,a1
.g1	move.b	1(a0),(a1)
	rts
.lean								;d1 = the computer's team: d0 = its defenders' x lean (the other team's
									;favourite lane: -$10 left, $10 right, else 0)
	moveq	#3,d0
	sub.w	d1,d0					;the other team
	move.w	d1,-(sp)
	move.w	d0,d1
	bsr.w	CpuHuman
	beq.s	.l0
	subq.w	#1,d1					;its 3 lanes: shots + 3 * goals
	move.w	d1,d2
	add.w	d1,d1
	add.w	d2,d1
	movea.w	#(CpuShots-M68K_RAM),a0
	adda.w	d1,a0
	moveq	#0,d1					;d1 = total, d2 = best value, d3 = best lane
	moveq	#0,d2
	moveq	#-1,d3
	moveq	#0,d0					;lane
.ll	movem.l	d1,-(sp)
	moveq	#0,d1
	move.b	6(a0,d0.w),d1			;goals
	move.w	d1,-(sp)
	add.w	d1,d1
	add.w	(sp)+,d1
	movem.l	d4,-(sp)
	moveq	#0,d4
	move.b	0(a0,d0.w),d4			;shots
	add.w	d4,d1					;d1 = this lane's value
	movem.l	(sp)+,d4
	cmp.w	d2,d1
	bls.s	.ln
	move.w	d1,d2
	move.w	d0,d3
.ln	add.l	(sp)+,d1				;total
	addq.w	#1,d0
	cmp.w	#3,d0
	blt.s	.ll
	cmp.w	#4,d1					;too little to go on
	blt.s	.l0
	add.w	d2,d2
	cmp.w	d1,d2					;the best lane more than half of it
	bls.s	.l0
	moveq	#-$10,d0
	tst.w	d3
	beq.s	.lx
	moveq	#$10,d0
	cmp.w	#2,d3
	beq.s	.lx
.l0	moveq	#0,d0
.lx	move.w	(sp)+,d1
	rts

CpuLaneOf							;d0 = the puck's lane: 0 left (x < -$18), 2 right (x > $18), else 1
	move.w	(puckx).w,d0
	cmp.w	#-$18,d0
	blt.s	.l
	cmp.w	#$18,d0
	bgt.s	.r
	moveq	#1,d0
	rts
.l	moveq	#0,d0
	rts
.r	moveq	#2,d0
	rts

;	---- the decision waits ----

CpuAioff							;in place of move.b aioff(a3),temp1(a3)
	move.b	aioff(a3),temp1(a3)
	bra.s	CpuReload
CpuAidef							;in place of move.b aidef(a3),temp1(a3)
	move.b	aidef(a3),temp1(a3)
CpuReload							;the wait just loaded: half (2 at least), or a human's 2 + (v - 7) / 4, 2 to 4.
									;Not the goalie's. Keeps every register
	tst.b	(CpuTeams).w
	beq.s	.x
	tst.b	(CpuBusy).w				;a busy stretch: the cartridge's
	bne.s	.x
	tst.b	(CpuReact).w
	beq.s	.x
	bsr.w	CpuMine
	beq.s	.x
	tst.w	position(a3)
	beq.s	.x
	move.w	d0,-(sp)
	moveq	#0,d0
	move.b	temp1(a3),d0
	cmpi.b	#1,(CpuReact).w
	bne.s	.h
	lsr.w	#1,d0					;half
	cmp.w	#2,d0
	bge.s	.set
	moveq	#2,d0
	bra.s	.set
.h	subq.w	#7,d0					;a human's
	asr.w	#2,d0
	addq.w	#2,d0
	cmp.w	#2,d0
	bge.s	.h1
	moveq	#2,d0
.h1	cmp.w	#4,d0
	ble.s	.set
	moveq	#4,d0
.set	move.b	d0,temp1(a3)
.r	move.w	(sp)+,d0
.x	rts

;	---- skating ----

CpuSteer							;skateto, in place of addi.b #$C,temp2(a3): steer again in 6 or 3 frames, and
									;lean the defence (d0 = the target x) toward the side you shoot from. Keeps
									;every other register
	tst.b	(CpuTeams).w
	bne.s	.chk
.stock	addi.b	#$C,temp2(a3)
	rts
.chk	bsr.w	CpuMine
	beq.s	.stock
	tst.b	(CpuBusy).w				;a busy stretch: the cartridge's pace (still the lean)
	bne.s	.slow
	tst.b	(CpuReact).w
	bne.s	.fast
.slow
	addi.b	#$C,temp2(a3)
	bra.s	.lean
.fast	cmpi.b	#1,(CpuReact).w
	bne.s	.3
	addq.b	#6,temp2(a3)
	bra.s	.lean
.3	addq.b	#3,temp2(a3)
.lean								;a defender (LD, RD, LW) on defence: the team's lean
	btst	#cfhabits,(CpuFlags).w
	beq.s	.x
	move.w	d2,-(sp)
	move.w	position(a3),d2
	beq.s	.x2
	cmp.w	#3,d2
	bhi.s	.x2
	move.w	assnum(a3),d2
	move.b	asslist(a3,d2.w),d2
	cmp.b	#2,d2					;adefd
	beq.s	.sh
	cmp.b	#3,d2					;awingd
	beq.s	.sh
	cmp.b	#5,d2					;acenterd
	bne.s	.x2
.sh	move.w	(CpuShift).w,d2
	btst	#pfteam,pflags(a3)
	beq.s	.s1
	move.w	(CpuShift+2).w,d2
.s1	tst.w	d2
	beq.s	.x2
	add.w	d2,d0
	cmp.w	#$70,d0
	ble.s	.s2
	moveq	#$70,d0
.s2	cmp.w	#-$70,d0
	bge.s	.x2
	moveq	#-$70,d0
.x2	move.w	(sp)+,d2
.x	rts

;	---- the puck carrier ----

CpuCarrier							;asspuckc's shot choice, in place of btst #pf3break,pflags3(a3) (Z = not on a
									;breakaway): a good shot is taken at once (CompShoot ends the assignment as
									;chk4shot's does); else the cartridge's dice
	tst.b	(CpuTeams).w
	beq.s	.stock
	btst	#cfattack,(CpuFlags).w
	beq.s	.stock
	bsr.w	CpuMine
	beq.s	.stock
	tst.w	position(a3)
	beq.s	.stock
	movem.l	d0-d6/a0-a1,-(sp)
	move.w	(puckx).w,d0
	move.w	(pucky).w,d1
	bsr.w	CpuShotQ				;d0 = the shot's quality
	move.w	#$70,d1					;a very good chance (pressed: a good one)
	tst.w	(threat).w
	beq.s	.n
	move.w	#$50,d1
.n	cmp.w	d1,d0
	bge.s	.shoot
	tst.w	d0						;on a breakaway in close: any chance
	ble.s	.no
	btst	#pf3break,pflags3(a3)
	beq.s	.no
	move.w	(pucky).w,d1
	btst	#pfgoal,pflags(a3)
	bne.s	.u
	neg.w	d1
.u	cmp.w	#$A0,d1
	ble.s	.no
.shoot	movem.l	(sp)+,d0-d6/a0-a1
	jmp	(CompShoot).l
.no	movem.l	(sp)+,d0-d6/a0-a1
.stock	btst	#pf3break,pflags3(a3)
	rts

CpuShotQ							;d0/d1 = x/y, a3 = the shooter: d0 = the shot's quality (0 none, more the better).
									;Uses d0-d6/a0-a1
	move.w	#$108,d2				;d2 = the goal line he attacks, d3 = y toward it
	move.w	d1,d3
	btst	#pfgoal,pflags(a3)
	bne.s	.g
	neg.w	d2
	neg.w	d3
.g	cmp.w	#$58,d3					;in the zone, in front of the line
	blt.w	.zero
	cmp.w	#$104,d3
	bge.w	.zero
	move.w	d0,d4					;d4 = |x|, d5 = |line - y|
	bpl.s	.1
	neg.w	d4
.1	move.w	d2,d5
	sub.w	d1,d5
	bpl.s	.2
	neg.w	d5
.2	move.w	d5,d6					;no angle
	addi.w	#$20,d6
	cmp.w	d6,d4
	bgt.w	.zero
	move.w	d4,d6				;d6 = the distance
	bsr.w	CpuDist
	cmp.w	#$C0,d6
	bgt.w	.zero
	move.w	#$C0,d3					;d3 = q
	sub.w	d6,d3
	bsr.w	CpuTheirGoalie			;a0
	bne.s	.gk
	addi.w	#$80,d3					;an empty net
	move.w	d3,d0
	rts
.gk	btst	#1,pflags2(a0)			;he is down, in a save
	beq.s	.3
	addi.w	#$50,d3
.3	move.w	d2,d6					;how far he is off the line from the puck to the net's middle, at his depth
	sub.w	Ypos(a0),d6
	bpl.s	.4
	neg.w	d6
.4	moveq	#0,d4					;d4 = the line's x at his depth
	tst.w	d5
	beq.s	.5
	move.w	d0,d4
	muls.w	d6,d4
	divs.w	d5,d4
.5	move.w	(a0),d6					;d6 = his x - the line's
	sub.w	d4,d6
	move.w	d6,d4					;keep the sign: the open side is away from him
	bpl.s	.6
	neg.w	d6
.6	add.w	d6,d3
	add.w	d6,d3
	add.w	d6,d3
	move.b	Xvel(a0),d6				;moving across
	ext.w	d6
	bpl.s	.7
	neg.w	d6
.7	cmp.w	#2,d6
	blt.s	.8
	addi.w	#$18,d3
.8	move.w	d3,-(sp)				;a defender in the lane to the open side
	move.w	d2,d3					;ty = the line
	moveq	#$10,d2					;tx = $10 to the side away from him
	tst.w	d4
	bmi.s	.9
	moveq	#-$10,d2
	tst.w	d4
	bne.s	.9
	moveq	#0,d2
.9	bsr.w	CpuLane
	move.w	(sp)+,d0
	tst.w	d2
	beq.s	.x
	subi.w	#$50,d0
.x	rts
.zero	moveq	#0,d0
	rts

CpuDist								;d6 = |x|, d5 = |y| (both 0 to $7FFF): d6 = about the distance, max + 3/8 min
									;(within 7%, no root). Keeps every other register
	move.w	d5,-(sp)
	cmp.w	d5,d6
	bcc.s	.0
	exg	d5,d6					;d6 = the larger
.0	lsr.w	#2,d5				;+ min/4
	add.w	d5,d6
	lsr.w	#1,d5				;+ min/8
	add.w	d5,d6
	move.w	(sp)+,d5
	rts

CpuTheirGoalie						;a0 = the goalie of a3's opponents (Z set when there is none)
	move.l	d0,-(sp)
	movea.w	#(SortCords-M68K_RAM),a0
	cmpi.w	#6,SCnum(a3)
	bge.s	.0
	adda.w	#6*SCstruct,a0
.0	moveq	#5,d0
.l	tst.w	position(a0)
	beq.s	.y
	adda.w	#SCstruct,a0
	dbf	d0,.l
	move.l	(sp)+,d0
	ori	#4,ccr
	rts
.y	move.l	(sp)+,d0
	andi	#$FB,ccr
	rts

CpuLane								;d0/d1 = from x/y, d2/d3 = to x/y, a3 = the shooter: d2 = 1 when an opposing
									;skater (not the goalie) stands within 6 of the lane between them, else 0
	movem.l	d0-d1/d3-d7/a0-a2,-(sp)
	lea	-16(sp),sp				;0 len2, 4 width * length, 8 min x, 10 max x, 12 min y, 14 max y
	move.w	d0,d4				;the box round the lane, 6 wider each side
	move.w	d2,d5
	cmp.w	d4,d5
	bge.s	.b1
	exg	d4,d5
.b1	subq.w	#6,d4
	addq.w	#6,d5
	move.w	d4,8(sp)
	move.w	d5,10(sp)
	move.w	d1,d4
	move.w	d3,d5
	cmp.w	d4,d5
	bge.s	.b2
	exg	d4,d5
.b2	subq.w	#6,d4
	addq.w	#6,d5
	move.w	d4,12(sp)
	move.w	d5,14(sp)
	sub.w	d0,d2					;dx
	sub.w	d1,d3					;dy
	movea.w	d2,a0
	movea.w	d3,a2
	move.w	d2,d4					;len2
	muls.w	d4,d4
	move.w	d3,d5
	muls.w	d5,d5
	add.l	d5,d4
	beq.w	.clear
	move.l	d4,(sp)
	move.w	d2,d6					;the length (CpuDist), times the width
	bpl.s	.l1
	neg.w	d6
.l1	move.w	d3,d5
	bpl.s	.l2
	neg.w	d5
.l2	bsr.w	CpuDist
	mulu.w	#6,d6
	move.l	d6,4(sp)
	movea.w	#(SortCords-M68K_RAM),a1
	cmpi.w	#6,SCnum(a3)
	bge.s	.0
	adda.w	#6*SCstruct,a1
.0	moveq	#5,d7
.lp	tst.w	position(a1)			;skaters only
	ble.w	.nx
	move.w	(a1),d6					;in the box
	cmp.w	8(sp),d6
	blt.w	.nx
	cmp.w	10(sp),d6
	bgt.w	.nx
	move.w	Ypos(a1),d2
	cmp.w	12(sp),d2
	blt.w	.nx
	cmp.w	14(sp),d2
	bgt.w	.nx
	sub.w	d0,d6					;ax
	sub.w	d1,d2					;ay
	move.w	a0,d3					;t = ax * dx + ay * dy: between the two
	muls.w	d6,d3
	move.w	a2,d4
	muls.w	d2,d4
	add.l	d4,d3
	ble.w	.nx
	cmp.l	(sp),d3
	bge.w	.nx
	move.w	a2,d3					;cross = ax * dy - ay * dx: how far off the lane, times the length
	muls.w	d6,d3
	move.w	a0,d4
	muls.w	d2,d4
	sub.l	d4,d3
	bpl.s	.p
	neg.l	d3
.p	cmp.l	4(sp),d3
	blt.s	.blk
.nx	adda.w	#SCstruct,a1
	dbf	d7,.lp
.clear	moveq	#0,d2
	lea	16(sp),sp
	movem.l	(sp)+,d0-d1/d3-d7/a0-a2
	rts
.blk	moveq	#1,d2
	lea	16(sp),sp
	movem.l	(sp)+,d0-d1/d3-d7/a0-a2
	rts

;	---- the face off ----

CpuFaceoff							;assfaceoffpl, in place of cmpi.w #$10,(the puck's temp1).w before bls (d1 =
									;SPAfaceoff): the cartridge's stance until 16 frames are left, then the swing,
									;without its one time in eight that he jumps the drop; Human-like aims it back
	tst.b	(CpuTeams).w
	beq.s	.stock
	btst	#cffo,(CpuFlags).w
	beq.s	.stock
	bsr.w	CpuMine
	beq.s	.stock
	move.w	d0,-(sp)
	cmpi.w	#$10,(SortCords+(puckscnum*SCstruct)+temp1).w
	bls.s	.k
	move.w	#SPAfaceoffr,d1
.k	btst	#cfaim,(CpuFlags).w
	beq.s	.z
	bsr.s	CpuAim
.z	move.w	(sp)+,d0
	ori	#4,ccr					;Z: bls to the stance (d1)
	rts
.st2	move.w	(sp)+,d0
.stock	cmpi.w	#$10,(SortCords+(puckscnum*SCstruct)+temp1).w
	rts

CpuAim								;the face off's direction (fodir1 / fodir2, as a pad's) back to the defenceman
									;nearest the dot across. Keeps every register
	movem.l	d0-d3/a0-a1,-(sp)
	movea.w	#(SortCords-M68K_RAM),a0	;a1 = that defenceman
	cmpi.w	#6,SCnum(a3)
	blt.s	.0
	adda.w	#6*SCstruct,a0
.0	suba.l	a1,a1
	move.w	#$7FFF,d2
	moveq	#5,d3
.l	move.w	position(a0),d0
	cmp.w	#1,d0
	beq.s	.d
	cmp.w	#2,d0
	bne.s	.n
.d	move.w	(a0),d0
	sub.w	(puckx).w,d0
	bpl.s	.a
	neg.w	d0
.a	cmp.w	d2,d0
	bge.s	.n
	move.w	d0,d2
	movea.l	a0,a1
.n	adda.w	#SCstruct,a0
	dbf	d3,.l
	move.l	a1,d0
	beq.s	.none
	move.w	(a1),d0
	sub.w	(puckx).w,d0
	move.w	Ypos(a1),d1
	sub.w	(pucky).w,d1
	bra.s	.v
.none	moveq	#0,d0					;none: straight back
	move.w	#-$108,d1
	btst	#pfgoal,pflags(a3)
	bne.s	.v
	neg.w	d1
.v	jsr	(vtoa).l
	cmp.w	#8,d0
	bcc.s	.x
	btst	#pfgoal,pflags(a3)
	bne.s	.2
	move.w	d0,(fodir1).w
	bra.s	.x
.2	move.w	d0,(fodir2).w
.x	movem.l	(sp)+,d0-d3/a0-a1
	rts

;	---- the goalie pulled ----

CpuPull								;CPgoalie, in place of cmpi.w #2,(gsp).w (a2 = the team, a1 = the other, d1 =
									;the puck's or face off's y): 1 down with a minute left or 2 down with 90
									;seconds, the play in the attack half (the cartridge: 2 down, a minute)
	tst.b	(CpuTeams).w
	beq.s	.stock
	btst	#cfpull,(CpuFlags).w
	beq.s	.stock
	move.w	d0,-(sp)
	moveq	#1,d0
	cmpa.w	#(tmstruct-M68K_RAM),a2
	beq.s	.t
	moveq	#2,d0
.t	and.b	(CpuTeams).w,d0
	beq.s	.st2
	move.w	(sp)+,d0
	addq.w	#4,sp					;decided here: return from CPgoalie
	cmpi.w	#2,(gsp).w
	bne.s	.no
	movem.l	d0/a0,-(sp)
	move.w	tmscore(a1),d0
	sub.w	tmscore(a2),d0
	cmp.w	#1,d0
	bne.s	.two
	move.w	#$3C,d0
	bra.s	.t2
.two	cmp.w	#2,d0
	bne.s	.no2
	move.w	#$5A,d0
.t2
	IF DIFFICULTY
	jsr	(DfPullTime).l			;(the difficulty mod: step 9 and up, 30 seconds earlier)
	ENDIF
	cmp.w	(gameclock).w,d0
	blt.s	.no2					;more on the clock
.y	movea.w	tmsort(a2),a0			;the play in his attack half
	btst	#pfgoal,pflags(a0)
	bne.s	.g
	neg.w	d1
.g	tst.w	d1
	bmi.s	.no2
	movem.l	(sp)+,d0/a0
	st	tmgoalie(a2)
	jmp	(setpersonel).l
.no2	movem.l	(sp)+,d0/a0
.no	rts
.st2	move.w	(sp)+,d0
.stock	cmpi.w	#2,(gsp).w
	rts

;	---- the pad player's rule values ----

CpuPadA3							;CCStart and checkagr, in place of btst #pfjoycon,pflags(a3): Z clear when a3
									;plays by a pad player's values
	btst	#pfjoycon,pflags(a3)
	bne.s	.x
	tst.b	(CpuTeams).w
	beq.s	.x
	btst	#cfpad,(CpuFlags).w
	beq.s	.x
	move.l	a0,-(sp)
	movea.l	a3,a0
	bsr.s	CpuPadLike
	movea.l	(sp)+,a0				;(no flags changed)
.x	rts
CpuPadA2							;chkgoalie, in place of btst #pfjoycon,pflags(a2)
	btst	#pfjoycon,pflags(a2)
	bne.s	.x
	tst.b	(CpuTeams).w
	beq.s	.x
	btst	#cfpad,(CpuFlags).w
	beq.s	.x
	move.l	a0,-(sp)
	movea.l	a2,a0
	bsr.s	CpuPadLike
	movea.l	(sp)+,a0
.x	rts

CpuPadLike							;a0 = a player of a smarter team: Z clear when he is its goalie or its man on
									;the puck (or going for it). Keeps every register
	move.l	d0,-(sp)
	cmpi.w	#12,SCnum(a0)
	bcc.s	.no
	moveq	#1,d0
	btst	#pfteam,pflags(a0)
	beq.s	.t
	moveq	#2,d0
.t	and.b	(CpuTeams).w,d0
	beq.s	.no
	tst.w	position(a0)
	beq.s	.yes
	move.w	assnum(a0),d0
	move.b	asslist(a0,d0.w),d0
	cmp.b	#$10,d0					;apuckc
	beq.s	.yes
	cmp.b	#$11,d0					;anearest
	beq.s	.yes
	cmp.b	#$12,d0					;ashoot
	beq.s	.yes
	cmp.b	#$21,d0					;achkpuckc
	beq.s	.yes
	cmp.b	#$22,d0					;abreakaway
	beq.s	.yes
.no	moveq	#0,d0
	bra.s	.r
.yes	moveq	#1,d0
.r	tst.w	d0
	movem.l	(sp)+,d0				;(no flags changed)
	rts
