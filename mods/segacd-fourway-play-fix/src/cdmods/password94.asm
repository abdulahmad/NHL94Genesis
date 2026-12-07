;	mods/segacd-fourway-play-fix: ReadPassBits' pad layout remap as the Sega CD has it (src/segacd/hockey/setup94cd.asm,
;	ReadPassBits): only with the 4-way adaptor, layout 1 becomes 3 and 2 becomes 4 (the cartridge: without the
;	adaptor, 1 or 2 becomes 4). Called in place of the cartridge's remap, with the layout in pojoy.

CdPassLayout
	tst.w	(FourWayPlay).w			;4-way play?
	beq.s	.x						;no: the layout stays
	cmpi.w	#1,(pojoy).w			;layout 1?
	bne.s	.0
	move.w	#3,(pojoy).w			;becomes 3
	rts
.0									;not 1: layout 2 becomes 4
	cmpi.w	#2,(pojoy).w			;layout 2?
	bne.s	.x
	move.w	#4,(pojoy).w
.x	rts
