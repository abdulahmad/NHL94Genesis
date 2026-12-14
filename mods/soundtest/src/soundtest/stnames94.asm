;	soundtest mod: each song's name, $30-$7A (the 72 in-game organ tunes by their tune, key and teams, as NHL9XStudio
;	data/audio/nhl94.json names them; then the three menu songs). Up to 2 rows of 38 characters, 0 ends it.
StNames
	dc.b	'Go Team Go [E-flat] (BOS)',0	;$30
	dc.b	'Here We Go [E-flat] (BOS)',0	;$31
	dc.b	'Charge [E-flat] (BOS)',0	;$32
	dc.b	'Rally Time [F] (BUF)',0	;$33
	dc.b	'Sabre Dance (BUF)',0	;$34
	dc.b	'O',$27,'Malley',$27,'s Steps [G] (CGY)',0	;$35
	dc.b	'Kalinka [Em] (CGY)',0	;$36
	dc.b	'You Say It',$27,'s Your Birthday {Claps} (CGY)',0	;$37
	dc.b	'Here Come the Hawks (CHI)',0	;$38
	dc.b	'Gypsy Spain [G, rising] (CHI)',0	;$39
	dc.b	'Las Chiapanecas {Mexican Hat Dance} [C] (CHI)',0	;$3A
	dc.b	'La Raspa [C] (DET)',0	;$3B
	dc.b	'O',$27,'Malleys Steps / Charge [C] (DET)',0	;$3C
	dc.b	'Las Chiapanecas {Mexican Hat Dance} [F] (DET)',0	;$3D
	dc.b	'O',$27,'Malleys Steps [F] (EDM)',0	;$3E
	dc.b	'Here We Go [C] (EDM)',0	;$3F
	dc.b	'Brass Bonanza (HFD)',0	;$40
	dc.b	'Let',$27,'s Go [C] (HFD)',0	;$41
	dc.b	'William Tell Overture (HFD)',0	;$42
	dc.b	'O',$27,'Malley',$27,'s Steps [C] (LA)',0	;$43
	dc.b	'You Say It',$27,'s Your Birthday (LA)',0	;$44
	dc.b	'Las Chiapanecas {Mexican Hat Dance} [G] (LA)',0	;$45
	dc.b	'Go Team Go [C] (LA)',0	;$46
	dc.b	'Rally Time [C] (NYI)',0	;$47
	dc.b	'Charge [B-flat only] (NYI)',0	;$48
	dc.b	'?Islanders? / Charge [B-flat] (NYI)',0	;$49
	dc.b	'Here We Go [G] (DAL)',0	;$4A
	dc.b	'Charge [C] (DAL)',0	;$4B
	dc.b	'Let',$27,'s Go Claps [C only] (MTL)',0	;$4C
	dc.b	'Halte la Les Canadiens sont la (MTL)',0	;$4D
	dc.b	'Gypsy Spain [E] (MTL)',0	;$4E
	dc.b	'O',$27,'Malley',$27,'s Steps [F] (MTL)',0	;$4F
	dc.b	'Let',$27,'s Go [F] (NJ)',0	;$50
	dc.b	'Buildup [C] (NJ)',0	;$51
	dc.b	'La Raspa [F] (NJ)',0	;$52
	dc.b	'Let',$27,'s Go [F] {Shorter} (NYR, ASE, ASW)',0	;$53
	dc.b	'Here We Go [C] {Slower} (NYR, ASE, ASW)',0	;$54
	dc.b	'Charge [C] {Slower} (NYR)',0	;$55
	dc.b	'Let',$27,'s Go [C] {Alternate} (PHI)',0	;$56
	dc.b	'Buildup [F] (PHI)',0	;$57
	dc.b	'Zorba the Greek / Charge [C] (PHI)',0	;$58
	dc.b	'O',$27,'Malley',$27,'s Steps [G] {Faster} (PIT)',0	;$59
	dc.b	'Defense [C] (all but CGY, PHI and SJ)',0	;$5A
	dc.b	'Let',$27,'s Go / Rally Time [G] (PIT)',0	;$5B
	dc.b	'What Do You Do With A Drunken Sailor? (PIT)',0	;$5C
	dc.b	'Let',$27,'s Go Claps [C] (QUE)',0	;$5D
	dc.b	'Kalinka [Em] {Alternate} (QUE)',0	;$5E
	dc.b	'Charge [C] (SJ)',0	;$5F
	dc.b	'Jaws Theme (SJ)',0	;$60
	dc.b	'Let',$27,'s Go Claps [F] (SJ)',0	;$61
	dc.b	'Go Team Go [C] (Longer)',0	;$62
	dc.b	'Blue Danube Waltz [C] (SJ)',0	;$63
	dc.b	'Buildup / Charge [F only] (SJ)',0	;$64
	dc.b	'Hava Nagila (CHI, SJ)',0	;$65
	dc.b	'Tarantella Napoletana [Cm] / O',$27,'Malley',$27,'s Steps [F]',0	;$66
	dc.b	'When the Saints Go Marching In [C] (STL)',0	;$67
	dc.b	'Buildup / O',$27,'Malley',$27,'s Steps [F] (STL)',0	;$68
	dc.b	'Let',$27,'s Go Claps [C] {Alternate} (STL)',0	;$69
	dc.b	'Here We Go [F] (TB)',0	;$6A
	dc.b	'Cavalry Charge [C] (TB)',0	;$6B
	dc.b	'O',$27,'Malley',$27,'s Steps [C] {Slower} (TOR)',0	;$6C
	dc.b	'?Quick Buildup? [F] (TOR)',0	;$6D
	dc.b	'Let',$27,'s Go Claps [C] {Shorter} (VAN)',0	;$6E
	dc.b	'Buildup [D-flat] (VAN)',0	;$6F
	dc.b	'Charge Fanfare [C] (VAN)',0	;$70
	dc.b	'O',$27,'Malley',$27,'s Steps [F] {Alternate} (WSH)',0	;$71
	dc.b	'Go Team Go [C] {Alternate}',0	;$72
	dc.b	'Rally Time [F] {Alternate} (WSH)',0	;$73
	dc.b	'Charge / O',$27,'Malley',$27,'s Steps [F] (WSH)',0	;$74
	dc.b	'O',$27,'Malley',$27,'s Steps [G] {Alternate} (ANA, FLA, OTT, WPG)',0	;$75
	dc.b	'Gypsy Spain [E] / Charge [F-sharp] (ANA, FLA, OTT, WPG)',0	;$76
	dc.b	'Rally Time [F] {Longer} (ANA, FLA, OTT, WPG)',0	;$77
	dc.b	'Title and menus (loops)',0	;$78
	dc.b	'Intermission / highlights',0	;$79
	dc.b	'Scouting report',0	;$7A
	even
