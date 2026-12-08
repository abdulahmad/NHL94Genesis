;	Frame timing probe (mods/perfprobe). Same hooks as mods/perf, but nothing is drawn:
;	each game loop leaves its start and end in RAM for an emulator script to read
;	(tools/perfprobe.py). Vcount goes up at the END of the vertical blank code, so a loop starts
;	when that code (sprite and tile transfers) is done, and must end before the next blank's
;	interrupt at line 224 to make the next frame.

probe_vs	equ	PALflag+$640		;last finished loop: Vcount when it started
probe_ve	equ	PALflag+$640+2		;  Vcount when it finished (after setvideo)
probe_hv	equ	PALflag+$640+4		;  HV counter when it finished
probe_n		equ	PALflag+$640+6		;loops counted
probe_hs	equ	PALflag+$640+8		;  HV counter when it started (the vertical blank code has run)
probe_vs0	equ	PALflag+$640+10		;the running loop's start (copied to probe_vs/hs when it ends)
probe_hs0	equ	PALflag+$640+12
probe_vb	equ	PALflag+$640+14		;last finished loop: Vcount when its game logic was done (setvideo next)
probe_hb	equ	PALflag+$640+16		;  HV counter then
probe_vb0	equ	PALflag+$640+18
probe_hb0	equ	PALflag+$640+20

PerfDeactivate
PerfReset
PerfActivate
	rts

PerfOnFrame
	move.w	(HVcount).l,(probe_hs0).w
	move.w	(Vcount).w,(probe_vs0).w
	rts

PerfBeforeVideo
	move.w	(HVcount).l,(probe_hb0).w
	move.w	(Vcount).w,(probe_vb0).w
	rts

PerfAfterVideo
	move.w	(HVcount).l,(probe_hv).w
	move.w	(Vcount).w,(probe_ve).w
	move.w	(probe_vs0).w,(probe_vs).w
	move.w	(probe_hs0).w,(probe_hs).w
	move.w	(probe_vb0).w,(probe_vb).w
	move.w	(probe_hb0).w,(probe_hb).w
	addq.w	#1,(probe_n).w
	rts
