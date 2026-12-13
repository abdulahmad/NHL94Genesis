;	nose4weborgan: the organ song carries on after a pause (mods/nose4web/organ). Our own code.
;	The pause silences everything with p_turnoff, which frees every track slot of the music driver, and nothing
;	starts the song again. This keeps the song's slot (its event pointer and frames to the next event) and the
;	voices of its track before p_turnoff, and puts them back when the pause ends: in the same slot, or the first free
;	one. The driver then carries on from the song's next event. Interrupts are off while the slots are read and written.

N4WOrganSave	equ	PALflag+$A00	;word: the song's slot (-1 none), then its 6 bytes, then its voices (8 x 8 bytes)

N4WPauseOff							;Pausemode's jsr p_turnoff: keep the song, then p_turnoff
	movem.l	d0-d3/a0-a2,-(sp)
	move	sr,-(sp)
	move	#$2700,sr
	lea	(N4WOrganSave).l,a2
	move.w	#-1,(a2)
	lea	(fm_track_slots).w,a1
	movea.l	(SongPointerTable).l,a0	;first song stream: a slot at or past it holds the song
	moveq	#0,d3
.find
	cmpa.l	(a1),a0
	ble.s	.found					;(a free slot's pointer is -1: never a song)
	addq.w	#SlotSize,a1
	addq.w	#1,d3
	cmpi.w	#NumSlots,d3
	blt.s	.find
	bra.s	.done					;no song playing
.found
	move.w	d3,(a2)+
	move.l	(a1)+,(a2)+			;event pointer
	move.w	(a1),(a2)+			;frames to the next event
	lea	(fm_voice_usage_table).w,a1
	move.w	d3,d0
	lsl.w	#3,d0
	adda.w	d0,a1					;the track's 8 bytes in each MIDI channel's 64
	moveq	#7,d1
.v
	move.l	(a1),(a2)+
	move.l	4(a1),(a2)+
	lea	64(a1),a1
	dbf	d1,.v
.done
	move	(sp)+,sr
	movem.l	(sp)+,d0-d3/a0-a2
	jmp	(p_turnoff).l

N4WPauseOn							;the end of Pausemode: put the song back, then its last move
	movem.l	d0-d3/a0-a2,-(sp)
	lea	(N4WOrganSave).l,a2
	move.w	(a2)+,d3
	bmi.s	.done					;no song was playing
	move	sr,-(sp)
	move	#$2700,sr
	lea	(fm_track_slots).w,a1
	move.w	d3,d0
	mulu.w	#SlotSize,d0
	tst.w	0(a1,d0.w)			;its slot still free?
	bmi.s	.put
	moveq	#0,d3					;else the first free one
	moveq	#0,d0
.free
	tst.w	0(a1,d0.w)
	bmi.s	.put
	addq.w	#SlotSize,d0
	addq.w	#1,d3
	cmpi.w	#NumSlots,d3
	blt.s	.free
	bra.s	.sr						;no free slot: the song stays off
.put
	adda.w	d0,a1
	move.l	(a2)+,(a1)+
	move.w	(a2)+,(a1)
	lea	(fm_voice_usage_table).w,a1
	move.w	d3,d0
	lsl.w	#3,d0
	adda.w	d0,a1
	moveq	#7,d1
.v
	move.l	(a2)+,(a1)
	move.l	(a2)+,4(a1)
	lea	64(a1),a1
	dbf	d1,.v
.sr
	move	(sp)+,sr
.done
	move.w	#-1,(N4WOrganSave).l
	movem.l	(sp)+,d0-d3/a0-a2
	move.w	(Vcount).w,(OldVcount).w
	rts
