;	mods/penname: the penalized player's name fits the scoreboard's message line (horizontal mode, row $B).
;	UpdatePA prints GetPlayerName's "NN First Last" centred on column $11, and ClearPenaltyMessage blanks only the
;	22 columns 5-26 before each print. A name longer than 22 characters ran past the frame, and what it drew outside
;	those columns stayed on screen. The cartridge's own rosters never reach 22; a league's can. As NHL 95 PC's
;	FormatPlayerName (the native port's PC scoreboard): "NN First Last", else "NN F. Last", else "NN Last", else
;	"NN Last" cut to 22. The line then always lies inside the columns ClearPenaltyMessage blanks, so nothing is left.

PNRoom	equ	22						;columns ClearPenaltyMessage blanks (5-26); centred on $11, 22 or fewer stay inside

PenNameFit							;UpdatePA, for bsr GetPlayerName: a1 = mesarea, the name shortened to PNRoom
									;characters when it is longer. Every other register kept
	jsr	(GetPlayerName).l			;a1 = mesarea "NN First Last" (length word counts itself, made even)
	cmpi.w	#PNRoom+2,(a1)
	bls.w	.ex						;fits: the cartridge's line
	movem.l	d0-d2/a0/a2-a3,-(sp)
	movea.w	#(tmstruct-M68K_RAM),a2
	move.w	(TempPlOffset).w,d0
	bpl.s	.team
	andi.w	#$FF,d0
	adda.w	#tmsize,a2				;away team
.team
	jsr	(GetPlayerNamePointer).l	;a0 = his name String
	move.w	(a0),d2
	lea	0(a0,d2.w),a2				;a2 = the end of the name (the number byte)
	move.b	(a2),d0					;d0 = his number (bcd)
	addq.w	#2,a0					;a0 = the name's first letter
.trim								;a 0 at the end pads the String: not a letter
	cmpa.l	a0,a2
	bls.s	.trimd
	tst.b	-1(a2)
	bne.s	.trimd
	subq.w	#1,a2
	bra.s	.trim
.trimd
	movea.l	a0,a3					;a3 = the last name: after the first space, else the whole name
.space
	cmpa.l	a3,a2
	bls.s	.nosp
	cmpi.b	#' ',(a3)+
	bne.s	.space
	bra.s	.sp
.nosp
	movea.l	a0,a3					;one name only
.sp
	move.l	a2,d1
	sub.l	a3,d1					;d1 = the last name's length
	movea.w	#(TextBuffer-M68K_RAM),a1
	jsr	(ConvertByteToDigits).l		;"NN"
	move.b	#' ',(a1)+
	cmpa.l	a0,a3
	beq.s	.last					;one name: no initial
	cmpi.w	#PNRoom-6,d1
	bhi.s	.last					;"NN F. Last" too long
	move.b	(a0),(a1)+				;"F. "
	move.b	#'.',(a1)+
	move.b	#' ',(a1)+
	bra.s	.copy
.last
	cmpi.w	#PNRoom-3,d1
	bls.s	.copy
	moveq	#PNRoom-3,d1			;"NN Last" cut to the room
.copy
	subq.w	#1,d1
	bmi.s	.done
.cp
	move.b	(a3)+,(a1)+
	dbf	d1,.cp
.done
	jsr	(FinalizeTextBuffer).l		;a1 = mesarea, its length word set (even)
	movem.l	(sp)+,d0-d2/a0/a2-a3
.ex
	rts
