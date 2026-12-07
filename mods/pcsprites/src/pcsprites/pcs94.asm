;	pcsprites mod (EXPERIMENTAL): NHL 95 PC player pictures in shared jersey templates.
;	Each of the 7 templates has a frame table in the cartridge's own format (word offsets per frame, then 8 byte
;	pieces: x, y, tile, attribute) whose tiles index PcsPool instead of Spritetiles. A team's home and away jerseys
;	each name a template and a 16 colour palette (PcsTeams): setplayercolors puts the palettes in lines 2 and 3 and
;	picks the two tables, and addframe2 reads a player's frame from his team's table (the 12 players: sort objects 0-5
;	home, 6-11 visitors). Anything else (the nets, the puck, the screen objects) keeps the cartridge's tables.
PcsMapper	equ	$A130F1				;Sega mapper: bit 0 = backup RAM at $200000
PcsRomEnd	equ	$1A4				;header: ROM end address
PcsTblH		equ	PALflag+$6C0		;long: the home team's frame table (0 = the cartridge's)
PcsTblV		equ	PALflag+$6C4		;long: the visitors' frame table

PcsSetColors						;setplayercolors: each team's palette from PcsTeams into line 2 (home) / 3
	movem.l	d0-d1/a0-a2,-(sp)
	move.w	(HomeTeam).w,d0
	moveq	#0,d1					;home jersey
	movea.w	#(palfadenew+$40-M68K_RAM),a1
	bsr.s	.one
	move.l	a2,(PcsTblH).w
	move.w	(VisTeam).w,d0
	moveq	#1,d1					;away jersey
	movea.w	#(palfadenew+$60-M68K_RAM),a1
	bsr.s	.one
	move.l	a2,(PcsTblV).w
	movem.l	(sp)+,d0-d1/a0-a2
	rts
.one								;d0 = team, d1 = 0 home / 1 away, a1 = palette line: a2 = its table
	add.w	d0,d0
	add.w	d1,d0					;jersey number
	mulu.w	#34,d0					;34 bytes a jersey: template word, 16 colours
	lea	PcsTeams,a0
	adda.w	d0,a0
	move.w	(a0)+,d0				;template
	moveq	#7,d1
.c	move.l	(a0)+,(a1)+
	dbf	d1,.c
	add.w	d0,d0
	add.w	d0,d0
	lea	PcsTables,a0
	movea.l	0(a0,d0.w),a2
	rts

PcsFrameTable						;addframe2: a2 = the frame table for object a3 (its team's, or the cartridge's)
	movea.w	a3,a1					;(a1 is free in addframe2: RAM addresses sign extended)
	cmpa.w	#(SortCords-M68K_RAM),a1
	blo.s	.stock
	cmpa.w	#(SortCords+6*SCstruct-M68K_RAM),a1
	blo.s	.home
	cmpa.w	#(SortCords+12*SCstruct-M68K_RAM),a1
	bhs.s	.stock
	movea.l	(PcsTblV).w,a2
	bra.s	.have
.home
	movea.l	(PcsTblH).w,a2
.have
	cmpa.w	#0,a2
	bne.s	.r
.stock
	movea.l	#Sprites,a2
	adda.l	jimdata(a2),a2
.r	rts

PcsTileAddr							;addframe2: d2 = tile word -> its address (a2 = the piece, in a table)
	cmpa.l	#PcsTablesStart,a2
	blo.s	.stock
	andi.l	#$FFFF,d2				;up to 65535 tiles in the pool
	asl.l	#5,d2
	addi.l	#PcsPool,d2
	rts
.stock
	ext.l	d2
	asl.l	#5,d2
	addi.l	#Spritetiles,d2
	rts

PcsDoDMAlist						;dodmalist with the ROM past 2 MB mapped in (the pool may sit there)
	cmpi.l	#$200000,(PcsRomEnd).w
	blo.s	.small
	move	sr,-(sp)
	move	#$2700,sr
	move.b	#0,(PcsMapper).l
	jsr	(dodmalist_0).l
	move.b	#1,(PcsMapper).l
	move	(sp)+,sr
	rts
.small
	jmp	(dodmalist_0).l

PcsTables
	dc.l	PcsTbl0,PcsTbl1,PcsTbl2,PcsTbl3,PcsTbl4,PcsTbl5,PcsTbl6
PcsTeams							;28 teams x (home, away): template word, 16 colours
	incbin	..\output\pcs\pcsteams.bin
	even
PcsTablesStart
PcsTbl0	incbin	..\output\pcs\pcstbl0.bin
	even
PcsTbl1	incbin	..\output\pcs\pcstbl1.bin
	even
PcsTbl2	incbin	..\output\pcs\pcstbl2.bin
	even
PcsTbl3	incbin	..\output\pcs\pcstbl3.bin
	even
PcsTbl4	incbin	..\output\pcs\pcstbl4.bin
	even
PcsTbl5	incbin	..\output\pcs\pcstbl5.bin
	even
PcsTbl6	incbin	..\output\pcs\pcstbl6.bin
	even
