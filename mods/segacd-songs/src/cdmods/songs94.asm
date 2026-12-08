;	mods/segacd-songs: puckfaceoff's second-half faceoff song as the Sega CD plays it (src/segacd/hockey/logic94cd.asm,
;	puckfaceoff): the song starts now (the cartridge queues it with sflags8 bit 4 for the puck drop), and sf3fosong is
;	cleared only here. Called in place of the cartridge's bset #4,(sflags8).w, after ChooseSong set SongNum.

CdFaceoffSong
	bclr	#sf3fosong,(sflags3).w	;once a half period
	move.w	(SongNum).w,-(sp)		;the faceoff song
	jsr	(song).l					;play it now (song drops the word)
	rts
