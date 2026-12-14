# Long names fit the penalty line and goal box (`penname`)

When a penalty is called, the scoreboard's message line (the horizontal screen, row $B) shows the penalty, then the
penalized player's "NN First Last". The cartridge centres the name on column $11 and blanks only the 22 columns 5 to 26
before each print (`ClearPenaltyMessage`), so a name longer than 22 characters ran past the frame, and the letters it
drew outside those columns stayed on screen after the line changed. The cartridge's own rosters never reach 22
characters; a league's (`expansion`, today's rosters) can.

With the mod, a name that does not fit is shortened as NHL 95 PC's `FormatPlayerName` does (the native port's PC
scoreboard): "NN First Last", else "NN F. Last", else "NN Last", else "NN Last" cut to 22 characters. The line then
always lies inside the columns `ClearPenaltyMessage` blanks, so nothing is left behind. A name that already fits is
printed exactly as the cartridge prints it. No RAM, about 130 bytes of code.

## How it works

`src.patch` turns `UpdatePA`'s `bsr.w GetPlayerName` into `jsr (PenNameFit).l`. `PenNameFit`
(`src/penname/penname94.asm`) calls `GetPlayerName`; when the String's length word is over 24 (22 characters and the
word itself) it builds the shorter name in `TextBuffer` from the roster record (`GetPlayerNamePointer`,
`ConvertByteToDigits`) and ends with `FinalizeTextBuffer`, so `a1` is `mesarea` as before. Every other register is kept.

The whole change (`src.patch`):

```diff
@@ -557,7 +557,7 @@ UpdatePA							;animate ref in ref window. Runs ShowThreeStars for game over, an
 	bsr.w	ClearPenaltyMessage		;with the penalized player's name (TempPlOffset) at x $11, row $B
 	bsr.w	printz
 	String	CC_Font1Pri,$11,$B
-	bsr.w	GetPlayerName
+	jsr	(PenNameFit).l			;penname: the name shortened to fit the line (mods/penname)
 	move.w	(a1),d0
 	lsr.w	#1,d0
 	sub.w	d0,(printx).w			;center it
```

## The goal box

The goal box (`ShowGoalBox`) is framed $13 columns from column $B, so 17 columns ($C-$1C) lie inside. Each line is
`FormatPlayerName`'s "NN Last" at column $C, then " (n)", the goals (`PrintPlayerGoals`; a goalie scorer has none) or
assists (`PrintPlayerAssists`) of this game. A long last name (today's "93 Nugent-Hopkins (1)", 21 characters) ran past
the frame. With the mod, "NN Last" is cut to the columns " (n)" leaves (n 1 to 3 digits, as `PrintParenNumber` prints
it): "93 Nugent-Hop (1)". A line that fits is the cartridge's, byte for byte.

`src.patch` turns ShowGoalBox's three `bsr.w FormatPlayerName` into `jsr (GoalNameScorer).l` (the scorer) and
`jsr (GoalNameAssist).l` (each assist), in `src/penname/penname94.asm`. Every register but `a1` is kept.
