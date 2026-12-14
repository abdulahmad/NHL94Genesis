;	soundtest mod: the organ tunes $30-$77 three ways (C flips between them in the sound test): the cartridge's own
;	streams and FM patch table, Organ v1 (the organ mod's first echo fit) and Organ v2 (the organ mod now), both
;	on the Hammond patch table. stVariants.js writes the v1 / v2 streams and the Hammond table to
;	Extracted/NHL94/Sound/soundtest/. Every stream here is past the game's first song (stop_current_song compares
;	stream pointers with it). Each patch table is 1 KB aligned, so it never crosses the Z80's 32 KB bank window.
	cnop	0,1024
StPatCart							;the cartridge's 32 FM patches
	incbin	..\Extracted\NHL94\Sound\fm_instrument_patches.bin
	cnop	0,1024
StPatHam							;the same with patch 11 the organ mod's Hammond
	incbin	..\Extracted\NHL94\Sound\soundtest\fm_instrument_patches_hammond.bin
StSongTabs							;3 tables of 72 longs: songs $30-$77 as cartridge, Organ v1, Organ v2
	dc.l	st0_30
	dc.l	st0_31
	dc.l	st0_32
	dc.l	st0_33
	dc.l	st0_34
	dc.l	st0_35
	dc.l	st0_36
	dc.l	st0_37
	dc.l	st0_38
	dc.l	st0_39
	dc.l	st0_3A
	dc.l	st0_3B
	dc.l	st0_3C
	dc.l	st0_3D
	dc.l	st0_3E
	dc.l	st0_3F
	dc.l	st0_40
	dc.l	st0_41
	dc.l	st0_42
	dc.l	st0_43
	dc.l	st0_44
	dc.l	st0_45
	dc.l	st0_46
	dc.l	st0_47
	dc.l	st0_48
	dc.l	st0_49
	dc.l	st0_4A
	dc.l	st0_4B
	dc.l	st0_4C
	dc.l	st0_4D
	dc.l	st0_4E
	dc.l	st0_4F
	dc.l	st0_50
	dc.l	st0_51
	dc.l	st0_52
	dc.l	st0_53
	dc.l	st0_54
	dc.l	st0_55
	dc.l	st0_56
	dc.l	st0_57
	dc.l	st0_58
	dc.l	st0_59
	dc.l	st0_5A
	dc.l	st0_5B
	dc.l	st0_5C
	dc.l	st0_5D
	dc.l	st0_5E
	dc.l	st0_5F
	dc.l	st0_60
	dc.l	st0_61
	dc.l	st0_62
	dc.l	st0_63
	dc.l	st0_64
	dc.l	st0_65
	dc.l	st0_66
	dc.l	st0_67
	dc.l	st0_68
	dc.l	st0_69
	dc.l	st0_6A
	dc.l	st0_6B
	dc.l	st0_6C
	dc.l	st0_6D
	dc.l	st0_6E
	dc.l	st0_6F
	dc.l	st0_70
	dc.l	st0_71
	dc.l	st0_72
	dc.l	st0_73
	dc.l	st0_74
	dc.l	st0_75
	dc.l	st0_76
	dc.l	st0_77
	dc.l	st1_30
	dc.l	st1_31
	dc.l	st1_32
	dc.l	st1_33
	dc.l	st1_34
	dc.l	st1_35
	dc.l	st1_36
	dc.l	st1_37
	dc.l	st1_38
	dc.l	st1_39
	dc.l	st1_3A
	dc.l	st1_3B
	dc.l	st1_3C
	dc.l	st1_3D
	dc.l	st1_3E
	dc.l	st1_3F
	dc.l	st1_40
	dc.l	st1_41
	dc.l	st1_42
	dc.l	st1_43
	dc.l	st1_44
	dc.l	st1_45
	dc.l	st1_46
	dc.l	st1_47
	dc.l	st1_48
	dc.l	st1_49
	dc.l	st1_4A
	dc.l	st1_4B
	dc.l	st1_4C
	dc.l	st1_4D
	dc.l	st1_4E
	dc.l	st1_4F
	dc.l	st1_50
	dc.l	st1_51
	dc.l	st1_52
	dc.l	st1_53
	dc.l	st1_54
	dc.l	st1_55
	dc.l	st1_56
	dc.l	st1_57
	dc.l	st1_58
	dc.l	st1_59
	dc.l	st1_5A
	dc.l	st1_5B
	dc.l	st1_5C
	dc.l	st1_5D
	dc.l	st1_5E
	dc.l	st1_5F
	dc.l	st1_60
	dc.l	st1_61
	dc.l	st1_62
	dc.l	st1_63
	dc.l	st1_64
	dc.l	st1_65
	dc.l	st1_66
	dc.l	st1_67
	dc.l	st1_68
	dc.l	st1_69
	dc.l	st1_6A
	dc.l	st1_6B
	dc.l	st1_6C
	dc.l	st1_6D
	dc.l	st1_6E
	dc.l	st1_6F
	dc.l	st1_70
	dc.l	st1_71
	dc.l	st1_72
	dc.l	st1_73
	dc.l	st1_74
	dc.l	st1_75
	dc.l	st1_76
	dc.l	st1_77
	dc.l	st2_30
	dc.l	st2_31
	dc.l	st2_32
	dc.l	st2_33
	dc.l	st2_34
	dc.l	st2_35
	dc.l	st2_36
	dc.l	st2_37
	dc.l	st2_38
	dc.l	st2_39
	dc.l	st2_3A
	dc.l	st2_3B
	dc.l	st2_3C
	dc.l	st2_3D
	dc.l	st2_3E
	dc.l	st2_3F
	dc.l	st2_40
	dc.l	st2_41
	dc.l	st2_42
	dc.l	st2_43
	dc.l	st2_44
	dc.l	st2_45
	dc.l	st2_46
	dc.l	st2_47
	dc.l	st2_48
	dc.l	st2_49
	dc.l	st2_4A
	dc.l	st2_4B
	dc.l	st2_4C
	dc.l	st2_4D
	dc.l	st2_4E
	dc.l	st2_4F
	dc.l	st2_50
	dc.l	st2_51
	dc.l	st2_52
	dc.l	st2_53
	dc.l	st2_54
	dc.l	st2_55
	dc.l	st2_56
	dc.l	st2_57
	dc.l	st2_58
	dc.l	st2_59
	dc.l	st2_5A
	dc.l	st2_5B
	dc.l	st2_5C
	dc.l	st2_5D
	dc.l	st2_5E
	dc.l	st2_5F
	dc.l	st2_60
	dc.l	st2_61
	dc.l	st2_62
	dc.l	st2_63
	dc.l	st2_64
	dc.l	st2_65
	dc.l	st2_66
	dc.l	st2_67
	dc.l	st2_68
	dc.l	st2_69
	dc.l	st2_6A
	dc.l	st2_6B
	dc.l	st2_6C
	dc.l	st2_6D
	dc.l	st2_6E
	dc.l	st2_6F
	dc.l	st2_70
	dc.l	st2_71
	dc.l	st2_72
	dc.l	st2_73
	dc.l	st2_74
	dc.l	st2_75
	dc.l	st2_76
	dc.l	st2_77
st0_30
	incbin	..\Extracted\NHL94\Sound\fmtune_id_30_cmdstream.bin
	even
st0_31
	incbin	..\Extracted\NHL94\Sound\fmtune_id_31_cmdstream.bin
	even
st0_32
	incbin	..\Extracted\NHL94\Sound\fmtune_id_32_cmdstream.bin
	even
st0_33
	incbin	..\Extracted\NHL94\Sound\fmtune_id_33_cmdstream.bin
	even
st0_34
	incbin	..\Extracted\NHL94\Sound\fmtune_id_34_cmdstream.bin
	even
st0_35
	incbin	..\Extracted\NHL94\Sound\fmtune_id_35_cmdstream.bin
	even
st0_36
	incbin	..\Extracted\NHL94\Sound\fmtune_id_36_cmdstream.bin
	even
st0_37
	incbin	..\Extracted\NHL94\Sound\fmtune_id_37_cmdstream.bin
	even
st0_38
	incbin	..\Extracted\NHL94\Sound\fmtune_id_38_cmdstream.bin
	even
st0_39
	incbin	..\Extracted\NHL94\Sound\fmtune_id_39_cmdstream.bin
	even
st0_3A
	incbin	..\Extracted\NHL94\Sound\fmtune_id_3A_cmdstream.bin
	even
st0_3B
	incbin	..\Extracted\NHL94\Sound\fmtune_id_3B_cmdstream.bin
	even
st0_3C
	incbin	..\Extracted\NHL94\Sound\fmtune_id_3C_cmdstream.bin
	even
st0_3D
	incbin	..\Extracted\NHL94\Sound\fmtune_id_3D_cmdstream.bin
	even
st0_3E
	incbin	..\Extracted\NHL94\Sound\fmtune_id_3E_cmdstream.bin
	even
st0_3F
	incbin	..\Extracted\NHL94\Sound\fmtune_id_3F_cmdstream.bin
	even
st0_40
	incbin	..\Extracted\NHL94\Sound\fmtune_id_40_cmdstream.bin
	even
st0_41
	incbin	..\Extracted\NHL94\Sound\fmtune_id_41_cmdstream.bin
	even
st0_42
	incbin	..\Extracted\NHL94\Sound\fmtune_id_42_cmdstream.bin
	even
st0_43
	incbin	..\Extracted\NHL94\Sound\fmtune_id_43_cmdstream.bin
	even
st0_44
	incbin	..\Extracted\NHL94\Sound\fmtune_id_44_cmdstream.bin
	even
st0_45
	incbin	..\Extracted\NHL94\Sound\fmtune_id_45_cmdstream.bin
	even
st0_46
	incbin	..\Extracted\NHL94\Sound\fmtune_id_46_cmdstream.bin
	even
st0_47
	incbin	..\Extracted\NHL94\Sound\fmtune_id_47_cmdstream.bin
	even
st0_48
	incbin	..\Extracted\NHL94\Sound\fmtune_id_48_cmdstream.bin
	even
st0_49
	incbin	..\Extracted\NHL94\Sound\fmtune_id_49_cmdstream.bin
	even
st0_4A
	incbin	..\Extracted\NHL94\Sound\fmtune_id_4A_cmdstream.bin
	even
st0_4B
	incbin	..\Extracted\NHL94\Sound\fmtune_id_4B_cmdstream.bin
	even
st0_4C
	incbin	..\Extracted\NHL94\Sound\fmtune_id_4C_cmdstream.bin
	even
st0_4D
	incbin	..\Extracted\NHL94\Sound\fmtune_id_4D_cmdstream.bin
	even
st0_4E
	incbin	..\Extracted\NHL94\Sound\fmtune_id_4E_cmdstream.bin
	even
st0_4F
	incbin	..\Extracted\NHL94\Sound\fmtune_id_4F_cmdstream.bin
	even
st0_50
	incbin	..\Extracted\NHL94\Sound\fmtune_id_50_cmdstream.bin
	even
st0_51
	incbin	..\Extracted\NHL94\Sound\fmtune_id_51_cmdstream.bin
	even
st0_52
	incbin	..\Extracted\NHL94\Sound\fmtune_id_52_cmdstream.bin
	even
st0_53
	incbin	..\Extracted\NHL94\Sound\fmtune_id_53_cmdstream.bin
	even
st0_54
	incbin	..\Extracted\NHL94\Sound\fmtune_id_54_cmdstream.bin
	even
st0_55
	incbin	..\Extracted\NHL94\Sound\fmtune_id_55_cmdstream.bin
	even
st0_56
	incbin	..\Extracted\NHL94\Sound\fmtune_id_56_cmdstream.bin
	even
st0_57
	incbin	..\Extracted\NHL94\Sound\fmtune_id_57_cmdstream.bin
	even
st0_58
	incbin	..\Extracted\NHL94\Sound\fmtune_id_58_cmdstream.bin
	even
st0_59
	incbin	..\Extracted\NHL94\Sound\fmtune_id_59_cmdstream.bin
	even
st0_5A
	incbin	..\Extracted\NHL94\Sound\fmtune_id_5A_cmdstream.bin
	even
st0_5B
	incbin	..\Extracted\NHL94\Sound\fmtune_id_5B_cmdstream.bin
	even
st0_5C
	incbin	..\Extracted\NHL94\Sound\fmtune_id_5C_cmdstream.bin
	even
st0_5D
	incbin	..\Extracted\NHL94\Sound\fmtune_id_5D_cmdstream.bin
	even
st0_5E
	incbin	..\Extracted\NHL94\Sound\fmtune_id_5E_cmdstream.bin
	even
st0_5F
	incbin	..\Extracted\NHL94\Sound\fmtune_id_5F_cmdstream.bin
	even
st0_60
	incbin	..\Extracted\NHL94\Sound\fmtune_id_60_cmdstream.bin
	even
st0_61
	incbin	..\Extracted\NHL94\Sound\fmtune_id_61_cmdstream.bin
	even
st0_62
	incbin	..\Extracted\NHL94\Sound\fmtune_id_62_cmdstream.bin
	even
st0_63
	incbin	..\Extracted\NHL94\Sound\fmtune_id_63_cmdstream.bin
	even
st0_64
	incbin	..\Extracted\NHL94\Sound\fmtune_id_64_cmdstream.bin
	even
st0_65
	incbin	..\Extracted\NHL94\Sound\fmtune_id_65_cmdstream.bin
	even
st0_66
	incbin	..\Extracted\NHL94\Sound\fmtune_id_66_cmdstream.bin
	even
st0_67
	incbin	..\Extracted\NHL94\Sound\fmtune_id_67_cmdstream.bin
	even
st0_68
	incbin	..\Extracted\NHL94\Sound\fmtune_id_68_cmdstream.bin
	even
st0_69
	incbin	..\Extracted\NHL94\Sound\fmtune_id_69_cmdstream.bin
	even
st0_6A
	incbin	..\Extracted\NHL94\Sound\fmtune_id_6A_cmdstream.bin
	even
st0_6B
	incbin	..\Extracted\NHL94\Sound\fmtune_id_6B_cmdstream.bin
	even
st0_6C
	incbin	..\Extracted\NHL94\Sound\fmtune_id_6C_cmdstream.bin
	even
st0_6D
	incbin	..\Extracted\NHL94\Sound\fmtune_id_6D_cmdstream.bin
	even
st0_6E
	incbin	..\Extracted\NHL94\Sound\fmtune_id_6E_cmdstream.bin
	even
st0_6F
	incbin	..\Extracted\NHL94\Sound\fmtune_id_6F_cmdstream.bin
	even
st0_70
	incbin	..\Extracted\NHL94\Sound\fmtune_id_70_cmdstream.bin
	even
st0_71
	incbin	..\Extracted\NHL94\Sound\fmtune_id_71_cmdstream.bin
	even
st0_72
	incbin	..\Extracted\NHL94\Sound\fmtune_id_72_cmdstream.bin
	even
st0_73
	incbin	..\Extracted\NHL94\Sound\fmtune_id_73_cmdstream.bin
	even
st0_74
	incbin	..\Extracted\NHL94\Sound\fmtune_id_74_cmdstream.bin
	even
st0_75
	incbin	..\Extracted\NHL94\Sound\fmtune_id_75_cmdstream.bin
	even
st0_76
	incbin	..\Extracted\NHL94\Sound\fmtune_id_76_cmdstream.bin
	even
st0_77
	incbin	..\Extracted\NHL94\Sound\fmtune_id_77_cmdstream.bin
	even
st1_30
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_30_cmdstream.bin
	even
st1_31
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_31_cmdstream.bin
	even
st1_32
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_32_cmdstream.bin
	even
st1_33
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_33_cmdstream.bin
	even
st1_34
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_34_cmdstream.bin
	even
st1_35
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_35_cmdstream.bin
	even
st1_36
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_36_cmdstream.bin
	even
st1_37
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_37_cmdstream.bin
	even
st1_38
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_38_cmdstream.bin
	even
st1_39
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_39_cmdstream.bin
	even
st1_3A
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_3A_cmdstream.bin
	even
st1_3B
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_3B_cmdstream.bin
	even
st1_3C
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_3C_cmdstream.bin
	even
st1_3D
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_3D_cmdstream.bin
	even
st1_3E
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_3E_cmdstream.bin
	even
st1_3F
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_3F_cmdstream.bin
	even
st1_40
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_40_cmdstream.bin
	even
st1_41
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_41_cmdstream.bin
	even
st1_42
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_42_cmdstream.bin
	even
st1_43
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_43_cmdstream.bin
	even
st1_44
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_44_cmdstream.bin
	even
st1_45
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_45_cmdstream.bin
	even
st1_46
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_46_cmdstream.bin
	even
st1_47
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_47_cmdstream.bin
	even
st1_48
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_48_cmdstream.bin
	even
st1_49
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_49_cmdstream.bin
	even
st1_4A
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_4A_cmdstream.bin
	even
st1_4B
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_4B_cmdstream.bin
	even
st1_4C
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_4C_cmdstream.bin
	even
st1_4D
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_4D_cmdstream.bin
	even
st1_4E
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_4E_cmdstream.bin
	even
st1_4F
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_4F_cmdstream.bin
	even
st1_50
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_50_cmdstream.bin
	even
st1_51
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_51_cmdstream.bin
	even
st1_52
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_52_cmdstream.bin
	even
st1_53
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_53_cmdstream.bin
	even
st1_54
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_54_cmdstream.bin
	even
st1_55
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_55_cmdstream.bin
	even
st1_56
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_56_cmdstream.bin
	even
st1_57
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_57_cmdstream.bin
	even
st1_58
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_58_cmdstream.bin
	even
st1_59
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_59_cmdstream.bin
	even
st1_5A
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_5A_cmdstream.bin
	even
st1_5B
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_5B_cmdstream.bin
	even
st1_5C
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_5C_cmdstream.bin
	even
st1_5D
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_5D_cmdstream.bin
	even
st1_5E
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_5E_cmdstream.bin
	even
st1_5F
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_5F_cmdstream.bin
	even
st1_60
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_60_cmdstream.bin
	even
st1_61
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_61_cmdstream.bin
	even
st1_62
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_62_cmdstream.bin
	even
st1_63
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_63_cmdstream.bin
	even
st1_64
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_64_cmdstream.bin
	even
st1_65
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_65_cmdstream.bin
	even
st1_66
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_66_cmdstream.bin
	even
st1_67
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_67_cmdstream.bin
	even
st1_68
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_68_cmdstream.bin
	even
st1_69
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_69_cmdstream.bin
	even
st1_6A
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_6A_cmdstream.bin
	even
st1_6B
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_6B_cmdstream.bin
	even
st1_6C
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_6C_cmdstream.bin
	even
st1_6D
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_6D_cmdstream.bin
	even
st1_6E
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_6E_cmdstream.bin
	even
st1_6F
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_6F_cmdstream.bin
	even
st1_70
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_70_cmdstream.bin
	even
st1_71
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_71_cmdstream.bin
	even
st1_72
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_72_cmdstream.bin
	even
st1_73
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_73_cmdstream.bin
	even
st1_74
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_74_cmdstream.bin
	even
st1_75
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_75_cmdstream.bin
	even
st1_76
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_76_cmdstream.bin
	even
st1_77
	incbin	..\Extracted\NHL94\Sound\soundtest\v1\fmtune_id_77_cmdstream.bin
	even
st2_30
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_30_cmdstream.bin
	even
st2_31
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_31_cmdstream.bin
	even
st2_32
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_32_cmdstream.bin
	even
st2_33
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_33_cmdstream.bin
	even
st2_34
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_34_cmdstream.bin
	even
st2_35
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_35_cmdstream.bin
	even
st2_36
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_36_cmdstream.bin
	even
st2_37
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_37_cmdstream.bin
	even
st2_38
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_38_cmdstream.bin
	even
st2_39
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_39_cmdstream.bin
	even
st2_3A
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_3A_cmdstream.bin
	even
st2_3B
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_3B_cmdstream.bin
	even
st2_3C
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_3C_cmdstream.bin
	even
st2_3D
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_3D_cmdstream.bin
	even
st2_3E
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_3E_cmdstream.bin
	even
st2_3F
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_3F_cmdstream.bin
	even
st2_40
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_40_cmdstream.bin
	even
st2_41
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_41_cmdstream.bin
	even
st2_42
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_42_cmdstream.bin
	even
st2_43
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_43_cmdstream.bin
	even
st2_44
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_44_cmdstream.bin
	even
st2_45
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_45_cmdstream.bin
	even
st2_46
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_46_cmdstream.bin
	even
st2_47
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_47_cmdstream.bin
	even
st2_48
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_48_cmdstream.bin
	even
st2_49
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_49_cmdstream.bin
	even
st2_4A
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_4A_cmdstream.bin
	even
st2_4B
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_4B_cmdstream.bin
	even
st2_4C
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_4C_cmdstream.bin
	even
st2_4D
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_4D_cmdstream.bin
	even
st2_4E
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_4E_cmdstream.bin
	even
st2_4F
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_4F_cmdstream.bin
	even
st2_50
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_50_cmdstream.bin
	even
st2_51
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_51_cmdstream.bin
	even
st2_52
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_52_cmdstream.bin
	even
st2_53
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_53_cmdstream.bin
	even
st2_54
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_54_cmdstream.bin
	even
st2_55
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_55_cmdstream.bin
	even
st2_56
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_56_cmdstream.bin
	even
st2_57
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_57_cmdstream.bin
	even
st2_58
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_58_cmdstream.bin
	even
st2_59
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_59_cmdstream.bin
	even
st2_5A
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_5A_cmdstream.bin
	even
st2_5B
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_5B_cmdstream.bin
	even
st2_5C
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_5C_cmdstream.bin
	even
st2_5D
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_5D_cmdstream.bin
	even
st2_5E
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_5E_cmdstream.bin
	even
st2_5F
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_5F_cmdstream.bin
	even
st2_60
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_60_cmdstream.bin
	even
st2_61
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_61_cmdstream.bin
	even
st2_62
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_62_cmdstream.bin
	even
st2_63
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_63_cmdstream.bin
	even
st2_64
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_64_cmdstream.bin
	even
st2_65
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_65_cmdstream.bin
	even
st2_66
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_66_cmdstream.bin
	even
st2_67
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_67_cmdstream.bin
	even
st2_68
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_68_cmdstream.bin
	even
st2_69
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_69_cmdstream.bin
	even
st2_6A
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_6A_cmdstream.bin
	even
st2_6B
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_6B_cmdstream.bin
	even
st2_6C
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_6C_cmdstream.bin
	even
st2_6D
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_6D_cmdstream.bin
	even
st2_6E
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_6E_cmdstream.bin
	even
st2_6F
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_6F_cmdstream.bin
	even
st2_70
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_70_cmdstream.bin
	even
st2_71
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_71_cmdstream.bin
	even
st2_72
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_72_cmdstream.bin
	even
st2_73
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_73_cmdstream.bin
	even
st2_74
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_74_cmdstream.bin
	even
st2_75
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_75_cmdstream.bin
	even
st2_76
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_76_cmdstream.bin
	even
st2_77
	incbin	..\Extracted\NHL94\Sound\soundtest\v2\fmtune_id_77_cmdstream.bin
	even
