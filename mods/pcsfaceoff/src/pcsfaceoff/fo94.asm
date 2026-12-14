;	pcsfaceoff mod: the face-off close-up's two takers each in his own jersey (Abdul 2026-12-12), as NHL 95 PC draws its
;	players: the cartridge's six player frames (FaceOff.anim 1-3: a left-handed centre, the one whose chest shows, 75 tiles;
;	4-6: right-handed, 76 tiles) drawn through every jersey template, the crest on frames 1-3. The pcsprites mod loads the
;	tiles once, in the pair's joint colours (PcsFoLoad), and calls PcsFoInit: each side's block of tiles and his crest tiles
;	(built in RAM). As checkfo draws the takers (PcsFoMen: they can change with a line change after the tiles are loaded)
;	each taker's set of tiles is sent in his own template when it changes, his crest tiles after it. When both are of one
;	hand the visitor's whole set is made once as the close-up opens (his pose of the moment first, then 4 tiles a frame) in
;	the other hand's chars, which no one shows, and in the chars past the cartridge's tiles up to plane B's map (the pcsprites
;	layout leaves 32 there; PcsFoPk3), and PcsFoTile moves his pieces there (Abdul 2026-12-14). Without that room his frame of
;	the moment is packed there as it changes (PcsFoPak). The referee keeps the cartridge's colours (PcsFoLoad). The native port does the same (NHL94Genesis-C-Port
;	mods/pcsprites.c pcs_fo_men).
;	Each taker in his own jersey's colours (Abdul 2026-12-13: his hand-painted map, each pixel an NHL 95 PC colour number):
;	the tiles are kept as logical colours (PcsFoLog, a byte a pixel) and made for a taker through his jersey's table
;	(PcsFoJtT: logical colour -> his slot; the half for the template his ROM draws him in) as they are sent: written to
;	VRAM a tile at a time, interrupts off (PcsFoQs), and his crest tiles made the same way into RAM at load. Both tables
;	are in fodata94.asm (mod.json "includeWindow": past the pool, it may pass $300000), read with SSF2 windows 6 and 7 home.

PcsFoRam	equ	PALflag+$F00		;to $191F
PcsFoBlk0	equ	PcsFoRam			;2 longs: each side's block of 151 tiles
PcsFoHome	equ	PcsFoRam+8			;2 bytes: nonzero = his block is read with the windows home (a base template)
PcsFoOK		equ	PcsFoRam+$A			;word: 'FO' once PcsFoInit set this up
PcsFoSet	equ	PcsFoRam+$10		;2 bytes: the set (0 frames 1-3, 1 frames 4-6) each side has in place, -1 none
PcsFoCopy	equ	PcsFoRam+$12		;byte: the set the visitor's packed frame is from, -1 none
PcsFoCopied	equ	PcsFoRam+$14		;word: that frame
PcsFoNP		equ	PcsFoRam+$16		;word: pieces in PcsFoPk
PcsFoPk		equ	PcsFoRam+$18		;16 x (word cartridge tile, word packed char): the visitor's packed pieces
PcsFoNT		equ	PcsFoRam+$58		;2 words: the crest tiles in each side's buffer
PcsFoPl		equ	PcsFoRam+$5C		;2 x 12 bytes: their places
PcsFoBuf	equ	PcsFoRam+$80		;2 x 12 tiles: each side's crest tiles (frames 1-3's tiles with the crest drawn in)
PcsFoDl		equ	PcsFoRam+$380		;48 DMA entries (source long, words, VRAM address): sent with the windows home
PcsFoDn		equ	PcsFoRam+$500		;word: entries in PcsFoDl for VBlank (PcsFoDma clears it)
PcsFoDb		equ	PcsFoRam+$502		;word: entries being added (PcsFoMen)
PcsFoJt0	equ	PcsFoRam+$504		;2 longs: each side's jersey table (PcsFoJtT + 128 x jersey, + 64 for a base template)
PcsFoRk0	equ	PcsFoRam+$50C		;2 longs: each side's rink crest tiles (PcsFoRkB: 3 frames x 4 tiles), 0 none
PcsFoRkF	equ	PcsFoRam+$514		;2 words: the frame (1-3) whose rink crest tiles each side has in VRAM, 0 none
PcsFoTmp	equ	PcsFoRam+$520		;32 bytes: a tile being made (PcsFoQs)
PcsFoBo		equ	PcsFoRam+$61E		;word: bytes used in PcsFoBt this frame
PcsFoBt		equ	PcsFoRam+$620		;32 tiles, to $191F: the visitor's packed frame, made here and sent in the vertical
									;blank with the sprite table that shows it (PcsFoPack)
PcsFoMaxBt	equ	32
PcsFoMaxCt	equ	12					;(pcsfaceoff.js checks every crest fits)
PcsFoMaxPk	equ	16
PcsFoMaxDl	equ	48
PcsFoRkV	equ	$F800				;VRAM: the rink crest sprites' tiles, 4 a side (chars $7C0-$7C7): the window's map past its
									;32 x 32 cells, unused in the close-up (Abdul 2026-12-14)

PcsFoTabs							;the small tables (pcsfaceoff.js), read every frame: here with the code
PcsFoInv							;per place in a block the cartridge tile there (word)
	incbin	..\output\pcs\pcsfoinv.bin
PcsFoPak							;per cartridge tile starting a piece of frames 1-6 the char (from the first) it goes to
	incbin	..\output\pcs\pcsfopak.bin	;when both takers are of one hand ($FFFF none)
PcsFoPk3							;per cartridge tile of frames 1-6 its char (from the first) when both takers are of one hand
	incbin	..\output\pcs\pcsfopk3.bin	;and the visitor's whole set is in the other hand's chars ($FFFF none), then
									;per set the chars it needs
PcsFoRun							;each set's runs of chars: tile, tiles, place
	incbin	..\output\pcs\pcsforun.bin
PcsFoCrH							;per jersey two longs: its SSF2 half's crest list, its base half's (from PcsFoCrB)
	incbin	..\output\pcs\pcsfocrh.bin
PcsFoMap							;per cartridge tile its place in a block (255 the referee's)
	incbin	..\output\pcs\pcsfomap.bin
	even
PcsFoRkH							;per jersey two longs: its SSF2 half's rink crest tiles, its base half's (from PcsFoRkB,
	incbin	..\output\pcs\pcsforkh.bin	;$FFFFFFFF none)
PcsFoRkXY							;the rink crest sprite's place on frames 1-3: word x, word y (as a piece's seX, seY)
	incbin	..\output\pcs\pcsforkxy.bin
	even

PcsFoInit							;PcsFoLoad (pcs94.asm), the ROM mapped: the stock tiles were just loaded. Each side's block,
	movem.l	d0-d7/a0-a6,-(sp)		;his crest tiles; nothing in place
	move.w	#$FFFF,(PcsFoSet).w
	st	(PcsFoCopy).w
	clr.w	(PcsFoNP).w
	clr.w	(PcsFoDn).w
	clr.l	(PcsFoRkF).w
	move.w	(HomeTeam).w,d0
	moveq	#0,d1
	bsr.s	.side
	move.w	(VisTeam).w,d0
	moveq	#1,d1
	bsr.s	.side
	move.w	#'FO',(PcsFoOK).w
	movem.l	(sp)+,d0-d7/a0-a6
	rts
.side								;d0 = team, d1 = side: his jersey's table, his crest tiles
	move.w	d1,d5
	jsr	(PcsPick).l				;d2 = bank (0 = base template), d3 = jersey
	movea.w	#(PcsFoHome-M68K_RAM),a3
	st	0(a3,d5.w)				;(the tables are read with the windows home)
	moveq	#0,d4
	move.w	d3,d4
	lsl.l	#7,d4					;his jersey's 128 bytes
	tst.w	d2
	bne.s	.full
	addi.l	#64,d4					;the base template's half
.full	movea.l	#PcsFoJtT,a2
	adda.l	d4,a2
	move.w	d5,d0
	lsl.w	#2,d0
	movea.w	#(PcsFoJt0-M68K_RAM),a3
	move.l	a2,0(a3,d0.w)
	suba.l	a2,a2					;(a "block" address is now its place x 32)
	move.w	d5,d0
	lsl.w	#2,d0
	movea.w	#(PcsFoBlk0-M68K_RAM),a3
	move.l	a2,0(a3,d0.w)
	lsl.w	#3,d3
	tst.w	d2
	bne.s	.sc
	addq.w	#4,d3					;the base half's list
.sc	movea.l	#PcsFoRkH,a1			;his rink crest tiles
	move.l	0(a1,d3.w),d4
	bmi.s	.nr
	addi.l	#PcsFoRkB,d4
	bra.s	.rk
.nr	moveq	#0,d4
.rk	move.w	d5,d0
	lsl.w	#2,d0
	movea.w	#(PcsFoRk0-M68K_RAM),a3
	move.l	d4,0(a3,d0.w)
	movea.l	#PcsFoCrH,a1
	move.l	0(a1,d3.w),d4
	movea.l	#PcsFoCrB,a1
	adda.l	d4,a1					;his crest list
;	(fall into PcsFoCrest)

PcsFoCrest							;d5 = side, a1 = his crest list, a2 = his block: his crest drawn into the tiles it touches
	move	sr,-(sp)				;(PcsFoBuf), their places in PcsFoPl, how many in PcsFoNT. The list is read with the
	move	#$2700,sr				;windows home, an SSF2 block with his bank in his window
	movea.w	#(PcsFoPl-M68K_RAM),a3
	move.w	d5,d0
	mulu.w	#PcsFoMaxCt,d0
	adda.w	d0,a3
	movea.w	#(PcsFoBuf-M68K_RAM),a4
	move.w	d5,d0
	mulu.w	#PcsFoMaxCt*32,d0
	adda.w	d0,a4
	jsr	(PcsWinHome).l			;pass 1: the tiles it touches
	movea.l	a1,a0
	moveq	#-1,d3
	moveq	#0,d4
.p1	move.w	(a0),d0
	cmpi.w	#$FFFF,d0
	beq.s	.p1e
	addq.w	#4,a0
	lsr.w	#6,d0					;its tile's place
	cmp.w	d3,d0
	beq.s	.p1
	cmpi.w	#PcsFoMaxCt,d4
	bhs.s	.p1e
	move.w	d0,d3
	move.b	d0,0(a3,d4.w)
	addq.w	#1,d4
	bra.s	.p1
.p1e	movea.w	#(PcsFoHome-M68K_RAM),a0
	tst.b	0(a0,d5.w)
	bne.s	.home
	jsr	(PcsWinBack).l			;(an SSF2 block: his own bank)
.home	move.w	d4,d6					;the tiles from his block
	movea.l	a4,a0
	movea.l	a3,a5
	bra.s	.cn
.cl	moveq	#0,d0
	move.b	(a5)+,d0
	bsr.w	PcsFoMk					;the tile at that place in his colours -> (a0)+
.cn	dbf	d6,.cl
	jsr	(PcsWinHome).l			;pass 2: the crest's pixels into them
	moveq	#-1,d3					;(the place of the tile being drawn into)
	moveq	#-1,d6					;(its number)
.l	move.w	(a1)+,d0				;nibble number
	cmpi.w	#$FFFF,d0
	beq.s	.e
	move.b	(a1)+,d1				;slot
	addq.w	#1,a1
	move.w	d0,d2
	lsr.w	#6,d2
	cmp.w	d3,d2
	beq.s	.px
	move.w	d2,d3
	addq.w	#1,d6
	cmp.w	d4,d6
	bhs.s	.e
	move.w	d6,d7
	lsl.w	#5,d7
	lea	0(a4,d7.w),a0
.px	move.w	d0,d7
	andi.w	#63,d7
	lsr.w	#1,d7					;its byte; carry: the right pixel
	bcs.s	.odd
	andi.b	#$0F,0(a0,d7.w)
	lsl.b	#4,d1
	or.b	d1,0(a0,d7.w)
	bra.s	.l
.odd	andi.b	#$F0,0(a0,d7.w)
	or.b	d1,0(a0,d7.w)
	bra.s	.l
.e	jsr	(PcsWinBack).l
	move.w	d5,d0
	add.w	d0,d0
	movea.w	#(PcsFoNT-M68K_RAM),a0
	move.w	d4,0(a0,d0.w)
	move	(sp)+,sr
	rts

PcsFoMen							;checkfo, before it draws: a5 = the DMA list (advanced past what this adds)
	cmpi.w	#'FO',(PcsFoOK).w
	bne.w	.x						;(not set up yet)
	cmpa.w	#(DMAList+1120-8*40-M68K_RAM),a5	;room for 40 entries, else next frame
	bhs.w	.x
	movem.l	d0-d7/a0-a4/a6,-(sp)
	jsr	(PcsRomIn).l
	clr.w	(PcsFoDb).w
	move.w	(fofdata2).w,d0			;home's set
	bsr.w	PcsFoWant
	move.w	d0,d6
	move.w	(fofdata2+4).w,d0		;the visitors'
	bsr.w	PcsFoWant
	move.w	d0,d7
	moveq	#0,d5
	move.w	d6,d4
	bsr.w	PcsFoPlace				;d0 = 1: sent
	cmp.w	d6,d7
	beq.s	.same
	tst.w	d0
	bne.s	.done					;(one set a frame: the vertical blank's time)
	moveq	#1,d5
	move.w	d7,d4
	bsr.w	PcsFoPlace
	bra.s	.done
.same	tst.w	d7
	bmi.s	.none
	bsr.w	PcsFoPack				;one hand: the visitor's frame in the other hand's chars
	bra.s	.done
.none	st	(PcsFoCopy).w
.done	bsr.w	PcsFoRink
	move.w	(PcsFoDb).w,(PcsFoDn).w	;(VBlank sends them with this frame's list)
	jsr	(PcsRomOut).l
	movem.l	(sp)+,d0-d7/a0-a4/a6
.x	rts

PcsFoRink							;the rink crest sprites (Abdul 2026-12-13: the crest may take the rink's colours, palette line
	moveq	#0,d5					;0): each taker's tiles for his frame (1-3) onto PcsFoDl when his frame changed (VBlank
.l	move.w	d5,d0					;sends them with SSF2 windows home: PcsFoRkB may pass $300000)
	add.w	d0,d0
	move.w	d0,d1
	add.w	d1,d1
	movea.w	#(PcsFoRk0-M68K_RAM),a0
	move.l	0(a0,d1.w),d2			;his tiles, 0 none
	beq.s	.no
	movea.w	#(fofdata2-M68K_RAM),a0
	move.w	0(a0,d1.w),d3			;his frame
	subq.w	#1,d3
	cmpi.w	#3,d3
	blo.s	.ok						;(frames 1-3: his chest shows)
.no	moveq	#-1,d3
.ok	addq.w	#1,d3					;-> 1-3, 0 none
	movea.w	#(PcsFoRkF-M68K_RAM),a0
	cmp.w	0(a0,d0.w),d3
	beq.s	.n						;(in VRAM already)
	tst.w	d3
	beq.s	.set
	move.w	(PcsFoDb).w,d1
	cmpi.w	#PcsFoMaxDl,d1
	bhs.s	.n						;(no room: the next frame)
	addq.w	#1,(PcsFoDb).w
	lsl.w	#3,d1
	movea.w	#(PcsFoDl-M68K_RAM),a1
	adda.w	d1,a1
	move.w	d3,d1
	subq.w	#1,d1
	lsl.w	#7,d1					;his frame's 4 tiles
	ext.l	d1
	add.l	d1,d2
	move.l	d2,(a1)+				;source
	move.w	#64,(a1)+				;words
	move.w	d5,d1
	lsl.w	#7,d1
	addi.w	#PcsFoRkV,d1
	move.w	d1,(a1)					;VRAM
.set	move.w	d3,0(a0,d0.w)
.n	addq.w	#1,d5
	cmpi.w	#2,d5
	blo.w	.l
	rts

PcsFoRkSpr							;checkfo, a taker's frame (d4 = frame x 2, a3 = his entry, a2 = his first piece, a6 = the
	cmpa.w	#(fofdata2+8-M68K_RAM),a3	;sprite table, d6 = link): his rink crest sprite, before his pieces (over them), on
	bhs.w	.x						;palette line 0 with his flip and priority, when his rink tiles for this frame are in
	movem.l	d0-d2/a0,-(sp)			;VRAM (PcsFoRink sent them in this frame's vertical blank). Not the referee
	move.w	a3,d0
	subi.w	#(fofdata2-M68K_RAM),d0
	lsr.w	#1,d0					;side x 2
	movea.w	#(PcsFoRkF-M68K_RAM),a0
	move.w	0(a0,d0.w),d1
	beq.s	.r
	add.w	d1,d1
	cmp.w	d4,d1
	bne.s	.r
	add.w	d1,d1
	lea	(PcsFoRkXY-4).l,a0
	adda.w	d1,a0
	move.w	2(a0),d2				;Y
	addi.w	#$80,d2
	add.w	(fodropy).w,d2
	move.w	d2,(a6)
	move.w	(a0),d2					;X (flipped: -16 - x)
	btst	#3,foattr(a3)
	beq.s	.0
	neg.w	d2
	subi.w	#16,d2
.0	addi.w	#$80,d2
	add.w	(fodropx).w,d2
	move.w	d2,satX(a6)
	move.b	#5,satSize(a6)			;2 x 2 chars
	move.b	d6,satLink(a6)
	move.w	seAttr(a2),d2
	andi.w	#$8000,d2
	move.w	foattr(a3),d1
	andi.w	#$8800,d1
	eor.w	d1,d2					;his priority and flip, palette line 0
	add.w	d0,d0
	addi.w	#PcsFoRkV/32,d0
	or.w	d0,d2
	move.w	d2,satTile(a6)
	addq.w	#1,d6
	addq.w	#8,a6
.r	movem.l	(sp)+,d0-d2/a0
.x	rts

PcsFoWant							;d0 = a taker's frame -> d0 = 0 (frames 1-3), 1 (4-6), -1 none
	subq.w	#1,d0
	bmi.s	.n
	cmpi.w	#6,d0
	bhs.s	.n
	cmpi.w	#3,d0
	scc	d0
	andi.w	#1,d0
	rts
.n	moveq	#-1,d0
	rts

PcsFoPlace							;d5 = side, d4 = the set he draws (-1 none): it in place in his template when not there.
	moveq	#0,d0					;-> d0 = 1 when sent
	tst.w	d4
	bmi.s	.r
	movea.w	#(PcsFoSet-M68K_RAM),a0
	cmp.b	0(a0,d5.w),d4
	beq.s	.r
	tst.w	d4
	bne.s	.runs
	bsr.w	PcsFoCrSend				;frames 1-3: his crest tiles, sent after the runs (a list is sent from its end;
.runs	move.w	d5,d0					;the windows-home list before the frame's list)
	lsl.w	#2,d0
	movea.w	#(PcsFoBlk0-M68K_RAM),a1
	movea.l	0(a1,d0.w),a2			;his block
	lea	PcsFoRun,a3
	tst.w	d4
	beq.s	.r0
	adda.w	(a3),a3
	subq.w	#2,a3
.r0	addq.w	#2,a3
	move.w	(a3)+,d3				;runs
	bra.s	.rn
.rl	move.w	(a3)+,d1				;first tile
	add.w	(faceoffvrcset).w,d1
	move.w	(a3)+,d0				;tiles
	move.w	(a3)+,d2				;place
	lsl.w	#5,d2
	lea	0(a2,d2.w),a0
	bsr.w	PcsFoQs
.rn	dbf	d3,.rl
	movea.w	#(PcsFoSet-M68K_RAM),a0
	move.b	d4,0(a0,d5.w)
	move.w	d5,d0
	eori.w	#1,d0
	cmp.b	0(a0,d0.w),d4			;(the other side's copy of these chars is gone)
	bne.s	.o
	st	0(a0,d0.w)
.o	move.b	(PcsFoCopy).w,d0
	bmi.s	.s
	cmp.b	d0,d4					;the packed frame sat in these chars (it is from the other set)
	beq.s	.s
	st	(PcsFoCopy).w
.s	moveq	#1,d0
.r	rts

PcsFoCrSend							;d5 = side: his crest tiles (RAM) to their own chars, on the frame's list
	movem.l	d0-d3/a0-a3,-(sp)
	bsr.s	PcsFoCrRegs
	bra.s	.n
.l	moveq	#0,d1
	move.b	(a3)+,d1				;place
	add.w	d1,d1
	move.w	0(a1,d1.w),d1			;its cartridge tile
	add.w	(faceoffvrcset).w,d1
	moveq	#1,d0
	bsr.w	PcsFoQ
	lea	32(a0),a0
.n	dbf	d3,.l
	movem.l	(sp)+,d0-d3/a0-a3
	rts

PcsFoCrRegs							;d5 = side -> d3 = his crest tiles, a3 = their places, a0 = the first, a1 = PcsFoInv
	move.w	d5,d0
	add.w	d0,d0
	movea.w	#(PcsFoNT-M68K_RAM),a0
	move.w	0(a0,d0.w),d3
	movea.w	#(PcsFoPl-M68K_RAM),a3
	move.w	d5,d0
	mulu.w	#PcsFoMaxCt,d0
	adda.w	d0,a3
	movea.w	#(PcsFoBuf-M68K_RAM),a0
	move.w	d5,d0
	mulu.w	#PcsFoMaxCt*32,d0
	adda.w	d0,a0
	movea.l	#PcsFoInv,a1
	rts

PcsFoPack							;both takers of one hand (d7 = the set): the visitor's whole set in the other hand's chars
	movea.l	#PcsFoPk3+179*2,a0		;and past the cartridge's tiles, made once (Abdul 2026-12-14: as the close-up opens, so
	move.w	d0,d4					;his frame changes make nothing; PcsFoTile looks his tiles up), when they are below plane
	move.w	d7,d0					;B's map; else his frame of the moment there, made as it changes
	add.w	d0,d0
	move.w	0(a0,d0.w),d0
	add.w	(faceoffvrcset).w,d0
	cmpi.w	#$600,d0
	bls.w	PcsFoAll
	move.w	(fofdata2+4).w,d3
	cmp.b	(PcsFoCopy).w,d7
	bne.s	.go
	cmp.w	(PcsFoCopied).w,d3
	beq.w	.r
.go	movea.w	#(PcsFoSet-M68K_RAM),a0	;(whoever had the other hand's set in place has it no more)
	move.w	d7,d0
	eori.w	#1,d0
	cmp.b	(a0),d0
	bne.s	.a
	st	(a0)
.a	cmp.b	1(a0),d0
	bne.s	.b
	st	1(a0)
.b	clr.w	(PcsFoBo).w				;(the packed chars show the old frame until the vertical blank: made in RAM, sent then)
	movea.l	(PcsFoBlk0+4).w,a2		;the visitor's block
	moveq	#1,d5
	movea.l	#FaceOffSprites,a4
	adda.l	jimdata(a4),a4
	move.w	d3,d0
	add.w	d0,d0
	move.w	2(a4,d0.w),d6
	sub.w	0(a4,d0.w),d6
	lsr.w	#3,d6					;pieces
	adda.w	0(a4,d0.w),a4			;the first
	movea.w	#(PcsFoPk-M68K_RAM),a6
	clr.w	(PcsFoNP).w
	bra.s	.n1
.l1	move.w	seTile(a4),d2			;each piece: its packed char, its crest tiles there, then the piece from his block
	andi.w	#$7FF,d2
	cmpi.w	#179,d2
	bhs.s	.x1
	movea.l	#PcsFoPak,a1
	move.w	d2,d0
	add.w	d0,d0
	move.w	0(a1,d0.w),d1			;its packed char
	cmpi.w	#$FFFF,d1
	beq.s	.x1
	cmpi.w	#PcsFoMaxPk,(PcsFoNP).w
	bhs.s	.x1
	move.w	d2,(a6)+
	move.w	d1,(a6)+
	addq.w	#1,(PcsFoNP).w
	moveq	#0,d4					;its tiles
	move.b	seSize(a4),d4
	move.w	d4,d0
	lsr.w	#2,d0
	andi.w	#3,d0
	addq.w	#1,d0
	andi.w	#3,d4
	addq.w	#1,d4
	mulu.w	d0,d4
	tst.w	d7
	bne.s	.nc
	bsr.w	PcsFoPkCr				;frames 1-3: his crest tiles to their packed chars
.nc	add.w	(faceoffvrcset).w,d1
	movea.l	#PcsFoMap,a1
	moveq	#0,d0
	move.b	0(a1,d2.w),d0			;the place of its first tile
	lsl.w	#5,d0
	lea	0(a2,d0.w),a0
	move.w	d4,d0
	bsr.w	PcsFoBq
.x1	addq.w	#8,a4
.n1	dbf	d6,.l1
	move.b	d7,(PcsFoCopy).w
	move.w	d3,(PcsFoCopied).w
.r	rts

PcsFoAll							;d4 nonzero: a set was sent this frame. The visitor's whole set (d7) in the other hand's chars
	cmp.b	(PcsFoCopy).w,d7		;(PcsFoPk3), written at once (no one shows those chars): his frame of the moment's tiles
	bne.s	.go						;first, then 4 more a frame (all at once took five frames in the fade-in), his crest
	cmpi.w	#$FFFF,(PcsFoCopied).w	;tiles (frames 1-3) with theirs. PcsFoPk (16 longs, unused now) marks the tiles made,
	bne.s	.go						;PcsFoNP is the next tile to look at
	cmpi.w	#179,(PcsFoNP).w
	bhs.w	.r
	bra.s	.more
.go	movea.w	#(PcsFoSet-M68K_RAM),a0	;(whoever had the other hand's set in place has it no more)
	move.w	d7,d0
	eori.w	#1,d0
	cmp.b	(a0),d0
	bne.s	.a
	st	(a0)
.a	cmp.b	1(a0),d0
	bne.s	.b
	st	1(a0)
.b	movea.w	#(PcsFoPk-M68K_RAM),a0
	moveq	#5,d0
.z	clr.l	(a0)+
	dbf	d0,.z
	clr.w	(PcsFoNP).w
	move.b	d7,(PcsFoCopy).w
	move.w	#$FFFF,(PcsFoCopied).w
	moveq	#1,d4					;(the first frame: his frame of the moment only)
.more	movea.l	(PcsFoBlk0+4).w,a2		;the visitor's block
	moveq	#1,d5
	movea.l	#FaceOffSprites,a4		;his frame of the moment: its pieces' tiles
	adda.l	jimdata(a4),a4
	move.w	(fofdata2+4).w,d0
	add.w	d0,d0
	move.w	2(a4,d0.w),d6
	sub.w	0(a4,d0.w),d6
	lsr.w	#3,d6
	adda.w	0(a4,d0.w),a4
	bra.s	.n1
.l1	move.w	seTile(a4),d2
	andi.w	#$7FF,d2
	moveq	#0,d3
	move.b	seSize(a4),d3
	move.w	d3,d0
	lsr.w	#2,d0
	andi.w	#3,d0
	addq.w	#1,d0
	andi.w	#3,d3
	addq.w	#1,d3
	mulu.w	d0,d3
	bra.s	.tn
.tl	bsr.w	PcsFoW1
	addq.w	#1,d2
.tn	dbf	d3,.tl
	addq.w	#8,a4
.n1	dbf	d6,.l1
	move.w	(palcount).w,d0			;the fade held, black (fadehold's $8xxx): the rest of his set now,
	andi.w	#$F000,d0				;no one sees the frame it takes
	cmpi.w	#$8000,d0
	bne.s	.nh
	move.w	#179,d6
	bra.s	.l2
.nh	tst.w	d4
	bne.s	.r
	moveq	#4,d6					;then the rest of his set
.l2	move.w	(PcsFoNP).w,d2
	cmpi.w	#179,d2
	bhs.s	.r
	addq.w	#1,(PcsFoNP).w
	bsr.s	PcsFoW1
	sub.w	d0,d6
	bne.s	.l2
.r	rts

PcsFoW1								;d2 = a cartridge tile, d7 = the visitor's set, a2 = his block: when it is of his set and
	movem.l	d1-d6/a0-a3,-(sp)		;not made yet, made at once in its char (PcsFoPk3), his crest tile there after it on the
	moveq	#0,d0					;frame's list -> d0 = 1 when made
	cmpi.w	#179,d2
	bhs.s	.r
	movea.w	#(PcsFoPk-M68K_RAM),a0
	move.w	d2,d5
	lsr.w	#3,d5
	btst	d2,0(a0,d5.w)
	bne.s	.r
	movea.l	#PcsFoMap,a1
	moveq	#0,d4
	move.b	0(a1,d2.w),d4			;its place
	cmpi.w	#151,d4
	bhs.s	.r
	cmpi.w	#75,d4
	scc	d1
	andi.w	#1,d1
	cmp.w	d7,d1
	bne.s	.r
	movea.l	#PcsFoPk3,a1
	move.w	d2,d1
	add.w	d1,d1
	move.w	0(a1,d1.w),d1			;its char
	cmpi.w	#$FFFF,d1
	beq.s	.r
	bset	d2,0(a0,d5.w)
	add.w	(faceoffvrcset).w,d1
	moveq	#1,d5
	move.w	d4,d3
	lsl.w	#5,d3
	movea.l	a2,a0
	adda.w	d3,a0
	moveq	#1,d0
	bsr.w	PcsFoQs
	tst.w	d7
	bne.s	.m
	bsr.w	PcsFoCrRegs				;frames 1-3: his crest tile at this place, if any
	bra.s	.cn
.cl	moveq	#0,d0
	move.b	(a3)+,d0
	cmp.w	d4,d0
	bne.s	.cs
	moveq	#1,d0
	bsr.w	PcsFoQ
	bra.s	.m
.cs	lea	32(a0),a0
.cn	dbf	d3,.cl
.m	moveq	#1,d0
.r	movem.l	(sp)+,d1-d6/a0-a3
	rts

PcsFoPkCr							;a visitor's piece packed: d2 = its first tile, d1 = its packed char, d4 = its tiles; his crest
	movem.l	d0-d5/a0-a3,-(sp)		;tiles among them to their packed chars
	moveq	#1,d5
	bsr.w	PcsFoCrRegs
	movea.l	#PcsFoMap,a1
	adda.w	d2,a1					;its tiles' places
	bra.s	.n
.l	move.b	(a3)+,d0				;a crest tile's place: one of the piece's?
	moveq	#0,d5
.i	cmp.w	d4,d5
	bhs.s	.nx
	cmp.b	0(a1,d5.w),d0
	beq.s	.hit
	addq.w	#1,d5
	bra.s	.i
.hit	movem.l	d0-d1,-(sp)
	add.w	d5,d1
	add.w	(faceoffvrcset).w,d1
	moveq	#1,d0
	bsr.w	PcsFoQ
	movem.l	(sp)+,d0-d1
.nx	lea	32(a0),a0
.n	dbf	d3,.l
	movem.l	(sp)+,d0-d5/a0-a3
	rts

PcsFoBq								;a0 = place x 32 in side d5's block, d0 = tiles, d1 = char: made in his colours into PcsFoBt
	movem.l	d0-d7/a0-a1,-(sp)		;and put on the frame's DMA list (a5), so they reach VRAM in the vertical blank that shows
	move.w	(PcsFoBo).w,d2			;them (written at once they tore the frame on screen: the old frame's sprites use these
	move.w	d0,d3					;chars, Abdul 2026-12-13). No room: written at once (PcsFoQs)
	lsl.w	#5,d3
	add.w	d2,d3
	cmpi.w	#PcsFoMaxBt*32,d3
	bls.s	.ok
	movem.l	(sp)+,d0-d7/a0-a1
	bra.s	PcsFoQs
.ok	move.w	d3,(PcsFoBo).w
	move.l	a0,d6
	lsr.l	#5,d6					;the first tile's place
	move.w	d0,d7
	movea.w	#(PcsFoBt-M68K_RAM),a0
	adda.w	d2,a0
	movea.l	a0,a1
	bra.s	.n
.l	move	sr,-(sp)
	move	#$2700,sr
	move.w	d6,d0
	bsr.w	PcsFoMk					;-> (a0)+
	jsr	(PcsWinBack).l
	move	(sp)+,sr
	addq.w	#1,d6
.n	dbf	d7,.l
	movea.l	a1,a0
	movem.l	(sp),d0-d1
	bsr.w	PcsFoQ
	movem.l	(sp)+,d0-d7/a0-a1
	rts

PcsFoQs								;a0 = place x 32 in side d5's block, d0 = tiles, d1 = char: made in his colours and written
	movem.l	d0-d7/a0-a1,-(sp)		;to VRAM a tile at a time, interrupts off for each (the SSF2 windows home while it is made)
	move.l	a0,d6
	lsr.l	#5,d6					;the first tile's place
	move.w	d0,d7
	move.w	d1,d2
	lsl.w	#5,d2					;its VRAM address
	bra.s	.n
.l	move	sr,-(sp)
	move	#$2700,sr
	movea.w	#(PcsFoTmp-M68K_RAM),a0
	move.w	d6,d0
	bsr.s	PcsFoMk
	moveq	#0,d1
	move.w	d2,d1
	andi.w	#$3FFF,d1
	ori.w	#$4000,d1
	swap	d1
	move.w	d2,d0
	rol.w	#2,d0
	andi.w	#3,d0
	move.w	d0,d1					;VRAM write command
	move.w	#$8F02,(Vctrl).l		;(a word at a time)
	move.l	d1,(Vctrl).l
	movea.w	#(PcsFoTmp-M68K_RAM),a0
	moveq	#7,d0
.w	move.l	(a0)+,(Vdata).l
	dbf	d0,.w
	jsr	(PcsWinBack).l
	move	(sp)+,sr
	addq.w	#1,d6
	addi.w	#32,d2
.n	dbf	d7,.l
	movem.l	(sp)+,d0-d7/a0-a1
	rts

PcsFoMk								;d0 = a place, d5 = side, a0 = where: the tile there in his jersey's colours -> (a0)+
	movem.l	d0-d2/a1-a3,-(sp)		;(32 bytes). Windows 6 and 7 home here, interrupts off by the caller. A byte from two
	jsr	(PcsWinHome).l				;table reads and an or (PcsFoJtS: his slots in the high nibble), four bytes a pass, so
	movea.l	#PcsFoLog,a1			;the visitor's packed frame (about 25 tiles) is made within the frame it changes in
	lsl.w	#6,d0					;(a pixel at a time with shifts and masks it took two: Abdul 2026-12-14)
	adda.w	d0,a1					;its 64 logical colours (pcsfaceoff.js: each at most 63)
	move.w	d5,d0
	lsl.w	#2,d0
	movea.w	#(PcsFoJt0-M68K_RAM),a2
	movea.l	0(a2,d0.w),a2			;his table: the low nibble
	movea.l	a2,a3
	adda.l	#(PcsFoJtS-PcsFoJtT),a3	;the same place in PcsFoJtS: the high nibble
	moveq	#0,d1
	moveq	#7,d2
.b	move.b	(a1)+,d1
	move.b	0(a3,d1.w),d0
	move.b	(a1)+,d1
	or.b	0(a2,d1.w),d0
	move.b	d0,(a0)+
	move.b	(a1)+,d1
	move.b	0(a3,d1.w),d0
	move.b	(a1)+,d1
	or.b	0(a2,d1.w),d0
	move.b	d0,(a0)+
	move.b	(a1)+,d1
	move.b	0(a3,d1.w),d0
	move.b	(a1)+,d1
	or.b	0(a2,d1.w),d0
	move.b	d0,(a0)+
	move.b	(a1)+,d1
	move.b	0(a3,d1.w),d0
	move.b	(a1)+,d1
	or.b	0(a2,d1.w),d0
	move.b	d0,(a0)+
	dbf	d2,.b
	movem.l	(sp)+,d0-d2/a1-a3
	rts

PcsFoQ								;a0 = source, d0 = tiles, d1 = char: onto the DMA list at a5 (DoDMA splits it at a
	move.l	a0,(a5)+				;64 KB boundary of the source)
	lsl.w	#4,d0
	move.w	d0,(a5)+
	lsr.w	#4,d0
	lsl.w	#5,d1
	move.w	d1,(a5)+
	lsr.w	#5,d1
	rts

PcsFoDma							;PcsDoDMAlist (VBlank, interrupts off, the ROM mapped), before the frame's list: PcsFoDl
	tst.w	(PcsFoDn).w				;with SSF2 windows 6 and 7 home (the base templates' blocks may pass $300000)
	beq.s	.x
	movem.l	d0-d2/a0-a1,-(sp)
	jsr	(PcsWinHome).l
	movea.w	#(PcsFoDl-M68K_RAM),a1
	move.w	(PcsFoDn).w,d2
	subq.w	#1,d2
.l	movea.l	(a1)+,a0
	move.w	(a1)+,d0
	move.w	(a1)+,d1
	jsr	(DoDMA).l
	dbf	d2,.l
	jsr	(PcsWinBack).l
	clr.w	(PcsFoDn).w
	movem.l	(sp)+,d0-d2/a0-a1
.x	rts

PcsFoTile							;checkfo: d2 = a piece's tile word, a3 = its taker's entry -> d2 + faceoffvrcset; the
	cmpa.w	#(fofdata2+4-M68K_RAM),a3	;visitor's pieces in their packed chars when both takers are of one hand
	bne.s	.a
	tst.b	(PcsFoCopy).w
	bmi.s	.a
	movem.l	d0-d1/a0,-(sp)
	move.w	d2,d0
	andi.w	#$7FF,d0
	cmpi.w	#$FFFF,(PcsFoCopied).w	;his whole set: looked up
	bne.s	.pk
	cmpi.w	#179,d0
	bhs.s	.r
	add.w	d0,d0
	movea.l	#PcsFoPk3,a0
	move.w	0(a0,d0.w),d1
	cmpi.w	#$FFFF,d1
	beq.s	.r
	andi.w	#$F800,d2
	or.w	d1,d2
	bra.s	.r
.pk	movea.w	#(PcsFoPk-M68K_RAM),a0
	move.w	(PcsFoNP).w,d1
	bra.s	.c
.lp	cmp.w	(a0)+,d0
	beq.s	.f
	addq.w	#2,a0
.c	dbf	d1,.lp
	bra.s	.r
.f	andi.w	#$F800,d2
	or.w	(a0),d2
.r	movem.l	(sp)+,d0-d1/a0
.a	add.w	(faceoffvrcset).w,d2
	rts
