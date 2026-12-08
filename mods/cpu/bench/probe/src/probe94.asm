;	probe mod: idle spins (long), loops (long), lag frames (long) at PALflag+$6E0
probe_idle	equ	PALflag+$6E0
probe_loops	equ	PALflag+$6E4
probe_lag	equ	PALflag+$6E8
ProbeLoop
	addq.l	#1,(probe_loops).w
	move.l	d0,-(sp)
	moveq	#0,d0
	move.w	d7,d0
	subq.l	#1,d0
	add.l	d0,(probe_lag).w
	move.l	(sp)+,d0
	rts
