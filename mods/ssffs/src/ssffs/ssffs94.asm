;	ssffs mod (the 32 MB ROM): krikzz's ssf-fs (github.com/krikzz/mega-ed-pub ssf-fs/ssf-fs.c and everdrive.c, MIT
;	licence: mods/ssffs/LICENSE-ssf-fs.txt), written in 68000 for this build, the same steps in the same order.
;	The ROM is 512 KB banks; bank N is at N x $80000 in the file. On a Mega EverDrive Pro that can open its ROM file on
;	the SD card (ROM mode FS), banks 0-15 (the first 8 MB) are in its PSRAM0 as always, and a bank of 16 or more is
;	loaded from the card into one of 14 cache banks (PSRAM1, banks 16-29) the first time it is paged in (about 100 ms),
;	the least recently used one giving way; a bank shown in a window is never replaced. Anywhere else (ROM mode STD:
;	emulators, other carts) SsfSetBank writes the bank number to the mapper as before.
;	This code and every interrupt handler sit in the first 8 MB (all the code is below 4 MB). A bank is loaded with
;	interrupts off (PSRAM1 is not readable while it is copied: VBlank's DMA could read a window there).
;	The save RAM mode (ssf_get_brm_mode) is found and kept (SsfBrmMode) but not used: the ROM keeps the plain
;	header, so the save RAM is the Sega mapper's ($A130F1, the savemap mod) everywhere.
;	RAM: PALflag+$C10-$C7B.

SsfMapMode	equ	PALflag+$C10		;word: 0 = STD (plain mapper), 1 = FS (banks past 8 MB from the SD card)
SsfBrmMode	equ	PALflag+$C12		;word: 0 = STD ($A130F1), 1 = extended SSF (bank 31, $A130F0)
SsfTick		equ	PALflag+$C14		;long: counts every request of a cached bank
SsfSlotMap	equ	PALflag+$C18		;8 words: the bank each window shows (a cache bank, 16-29, in FS mode)
SsfCacheMap	equ	PALflag+$C28		;14 words: the ROM bank in each cache bank (0 = empty)
SsfCacheTime	equ	PALflag+$C44		;14 longs: each cache bank's last use

SsfSlot		equ	$A130F0				;8 words: window N's bank at $A130F0+2N (window 0's: the control register)
EdFifo		equ	$A130D1				;EverDrive I/O: FIFO data (byte)
EdFifoStat	equ	$A130D2				;FIFO status: bits 0-10 = bytes the 68000 can read
EdSysStat	equ	$A130D4				;system status ($55Ax on a Mega EverDrive Pro / Core)
SsfCacheBase	equ	16
SsfCacheSize	equ	14

;	---- EverDrive I/O (everdrive.c)

EdWr								;a0 = bytes, d0.w = how many (0: none)
	bra.s	.c
.l	move.b	(a0)+,(EdFifo).l
.c	dbf	d0,.l
	rts

EdRd								;a0 = where, d0.w = how many: as they come in. Uses d1
.l	tst.w	d0
	beq.s	.x
	move.w	(EdFifoStat).l,d1
	andi.w	#$7FF,d1
	cmp.w	d0,d1
	bls.s	.n
	move.w	d0,d1
.n	sub.w	d1,d0
	bra.s	.c
.b	move.b	(EdFifo).l,(a0)+
.c	dbf	d1,.b
	bra.s	.l
.x	rts

EdCmd								;d0.b = command: '+', '+' ^ $FF, command, command ^ $FF
	move.b	#'+',(EdFifo).l
	move.b	#$D4,(EdFifo).l		;('+' ^ $FF)
	move.b	d0,(EdFifo).l
	not.b	d0
	move.b	d0,(EdFifo).l
	rts

EdStatus							;-> d0.w = 0 ok, else the error (ed_check_status). Uses d1 / a0
	moveq	#$10,d0					;CMD_STATUS
	bsr.w	EdCmd
	subq.l	#2,sp
	movea.l	sp,a0
	moveq	#2,d0
	bsr.w	EdRd
	move.w	(sp)+,d0
	move.w	d0,d1
	andi.w	#$FF00,d1
	cmpi.w	#$A500,d1
	beq.s	.ok
	moveq	#$40,d0					;ERR_UNXP_STAT
	rts
.ok	andi.w	#$FF,d0
	rts

EdPresent							;-> d0.w = 1 on a Mega EverDrive Pro, else 0 (ed_is_present). Uses d1 / a0
	move.w	(EdSysStat).l,d0
	andi.w	#$FFF0,d0
	cmpi.w	#$55A0,d0
	bne.s	.no
	moveq	#$40,d0					;CMD_STATUS2
	bsr.w	EdCmd
	subq.l	#4,sp
	movea.l	sp,a0
	moveq	#4,d0
	bsr.w	EdRd
	move.b	2(sp),d0
	addq.l	#4,sp
	cmpi.b	#$18,d0					;DEVID_MEGAPRO
	bne.s	.no
	moveq	#1,d0
	rts
.no	moveq	#0,d0
	rts

EdLong								;d1.l -> the FIFO, high byte first (ed_fifo_wr(&u32, 4)). Uses d0 / a0
	move.l	d1,-(sp)
	movea.l	sp,a0
	moveq	#4,d0
	bsr.w	EdWr
	addq.l	#4,sp
	rts

;	---- the modes (ssf-fs.c)

SsfGetBrmMode						;-> d0.w = 1 when the ROM takes writes with write protection off (extended SSF)
	move.w	#$A000,(SsfSlot).l		;CTRL_WLOCK | CTRL_WPOFF
	move.w	($110).w,d0
	move.w	d0,d1
	not.w	d1
	move.w	d1,($110).w
	move.w	($110).w,d1
	move.w	d0,($110).w
	move.w	#$8000,(SsfSlot).l		;CTRL_WLOCK
	not.w	d1
	cmp.w	d0,d1
	seq	d0
	andi.w	#1,d0
	rts

SsfGetMapMode						;-> d0.w = 1 when the ROM file on the SD card opens (FS), else 0. Uses d1-d2 / a0-a1
	bsr.w	EdPresent
	tst.w	d0
	beq.s	.std
	moveq	#$31,d0					;CMD_ROM_PATH: the path into picturebuf (free at boot; 1,154 bytes)
	bsr.w	EdCmd
	move.b	#0,(EdFifo).l			;PATH_TYPE_ROM
	subq.l	#2,sp
	movea.l	sp,a0
	moveq	#2,d0
	bsr.w	EdRd
	move.w	(sp)+,d2				;its length
	cmpi.w	#1024,d2
	bls.s	.len
	move.w	#1024,d2
.len	movea.w	#(picturebuf-M68K_RAM),a0
	move.w	d2,d0
	bsr.w	EdRd
	clr.b	(a0)
	bsr.w	EdStatus
	movea.w	#(picturebuf-M68K_RAM),a1
	tst.b	(a1)
	beq.s	.std					;ERR_NULL_PATH
	move.b	#$C9,d0					;CMD_F_FOPN, FA_READ, the path (length word, then its bytes)
	bsr.w	EdCmd
	move.b	#1,(EdFifo).l
	move.w	d2,-(sp)
	movea.l	sp,a0
	moveq	#2,d0
	bsr.w	EdWr
	addq.l	#2,sp
	movea.l	a1,a0
	move.w	d2,d0
	bsr.w	EdWr
	bsr.w	EdStatus
	tst.w	d0
	bne.s	.std
	moveq	#1,d0
	rts
.std	moveq	#0,d0
	rts

SsfInit								;ssf_init(1): once, at power-on, interrupts off. Keeps every register
	movem.l	d0-d2/a0-a1,-(sp)
	bsr.w	SsfGetBrmMode
	move.w	d0,(SsfBrmMode).w
	bsr.w	SsfGetMapMode
	move.w	d0,(SsfMapMode).w
	moveq	#0,d0					;every window shows its own bank
	movea.l	#SsfSlot,a0
	movea.w	#(SsfSlotMap-M68K_RAM),a1
.w	move.w	d0,(a1)+
	move.w	d0,(a0)+
	addq.w	#1,d0
	cmpi.w	#8,d0
	blo.s	.w
	movea.w	#(SsfCacheMap-M68K_RAM),a1	;the cache empty (cache_reset), every time 0
	moveq	#SsfCacheSize-1,d0
.c	clr.w	(a1)+
	dbf	d0,.c
	movea.w	#(SsfCacheTime-M68K_RAM),a1
	moveq	#SsfCacheSize-1,d0
.t	clr.l	(a1)+
	dbf	d0,.t
	clr.l	(SsfTick).w
	movem.l	(sp)+,d0-d2/a0-a1
	rts

;	---- paging (ssf_set_bank)

SsfSetBank							;d0 = window (0-7), d1 = ROM bank. Keeps every register
	movem.l	d0-d4/a0-a1,-(sp)
	andi.w	#7,d0
	cmpi.w	#SsfCacheBase,d1
	blo.s	.set					;the first 8 MB: always there
	tst.w	(SsfMapMode).w
	beq.s	.set					;STD: the mapper as it is
	addq.l	#1,(SsfTick).w
	bne.s	.find
	move.w	d0,-(sp)
	bsr.w	SsfRenorm
	move.w	(sp)+,d0
.find	movea.w	#(SsfCacheMap-M68K_RAM),a0
	moveq	#0,d2
.f	cmp.w	(a0)+,d1
	beq.s	.hit
	addq.w	#1,d2
	cmpi.w	#SsfCacheSize,d2
	blo.s	.f
	move.w	d0,-(sp)
	bsr.w	SsfLoad					;not cached: d1 = ROM bank -> d1 = cache bank
	move.w	(sp)+,d0
	bra.s	.set
.hit	move.w	d2,d3				;cached: its time now
	lsl.w	#2,d3
	movea.w	#(SsfCacheTime-M68K_RAM),a0
	move.l	(SsfTick).w,0(a0,d3.w)
	move.w	d2,d1
	addi.w	#SsfCacheBase,d1
.set	add.w	d0,d0
	movea.w	#(SsfSlotMap-M68K_RAM),a0
	move.w	d1,0(a0,d0.w)
	movea.l	#SsfSlot,a0
	move.w	d1,0(a0,d0.w)
	movem.l	(sp)+,d0-d4/a0-a1
	rts

SsfLoad								;d1 = ROM bank -> d1 = the cache bank it is loaded into (sst_cache_load). Uses d2-d4 / a0-a1
	move.l	(SsfTick).w,d4
	movea.w	#(SsfSlotMap-M68K_RAM),a0	;banks in a window are in use: their time now, so they stay
	movea.w	#(SsfCacheTime-M68K_RAM),a1
	moveq	#7,d2
.w	move.w	(a0)+,d3
	subi.w	#SsfCacheBase,d3
	cmpi.w	#SsfCacheSize,d3
	bhs.s	.wn
	lsl.w	#2,d3
	move.l	d4,0(a1,d3.w)
.wn	dbf	d2,.w
	moveq	#0,d2					;the least recently used cache bank -> d2
	move.l	(a1),d3
	moveq	#1,d0
.m	move.w	d0,-(sp)
	lsl.w	#2,d0
	cmp.l	0(a1,d0.w),d3
	bls.s	.mn
	move.l	0(a1,d0.w),d3
	move.w	(sp),d2
.mn	move.w	(sp)+,d0
	addq.w	#1,d0
	cmpi.w	#SsfCacheSize,d0
	blo.s	.m
	movea.w	#(SsfCacheMap-M68K_RAM),a0
	move.w	d2,d3
	add.w	d3,d3
	move.w	d1,0(a0,d3.w)			;cache_map[slot] = bank
	add.w	d3,d3
	move.l	d4,0(a1,d3.w)			;cache_time[slot] = tick
	move.w	d2,-(sp)				;the cache bank's number, for the end
	move	sr,-(sp)
	move	#$2700,sr				;(PSRAM1 is not readable while the bank is copied)
	move.b	#$CF,d0					;CMD_F_FPTR: the file at bank x $80000
	bsr.w	EdCmd
	andi.l	#$FFFF,d1
	swap	d1
	lsl.l	#3,d1
	bsr.w	EdLong
	bsr.w	EdStatus
	move.b	#$CB,d0					;CMD_F_FRD_MEM: 512 KB to the cache bank's address on the FCI bus, then the start
	bsr.w	EdCmd
	moveq	#0,d1
	move.w	2(sp),d1
	addi.w	#SsfCacheBase,d1
	swap	d1
	lsl.l	#3,d1
	bsr.w	EdLong
	move.l	#$80000,d1
	bsr.w	EdLong
	move.b	#0,(EdFifo).l
	bsr.w	EdStatus
	move	(sp)+,sr
	move.w	(sp)+,d1
	addi.w	#SsfCacheBase,d1
	rts

SsfRenorm							;the tick counter wrapped: each time becomes its rank (sst_cache_renorm). Uses d2-d4 / a0-a1
	movea.w	#(SsfCacheTime-M68K_RAM),a0
	lea	-SsfCacheSize*2(sp),sp		;the ranks
	moveq	#0,d2
.i	move.w	d2,d3
	lsl.w	#2,d3
	move.l	0(a0,d3.w),d3			;time
	moveq	#0,d4					;pos
	movea.l	a0,a1
	moveq	#SsfCacheSize-1,d0
.u	cmp.l	(a1)+,d3
	bls.s	.un
	addq.w	#1,d4
.un	dbf	d0,.u
	move.w	d2,d0
	add.w	d0,d0
	move.w	d4,0(sp,d0.w)
	addq.w	#1,d2
	cmpi.w	#SsfCacheSize,d2
	blo.s	.i
	moveq	#SsfCacheSize-1,d0
.r	moveq	#0,d3
	move.w	(sp)+,d3
	move.l	d3,(a0)+
	dbf	d0,.r
	move.l	#SsfCacheSize,(SsfTick).w
	rts
