# The nose4web mods: our own source changes for the fixes NOSE4Web carries, written from the bug descriptions.
T = '\t'
BY = 'Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code.'
MV = 'the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer)'

PARENT = {
    'title': 'NOSE4Web recommended fixes',
    'about': "Not all of NOSE4Web: a switch that ticks only the fixes NOSE4Web's \"recommended fixes\" button turns on that are built here: bugs in the cartridge's "
             "own code, mostly found by the NHL94 Match Viewer project. Each one is also a mod of its own (mods/nose4web/<folder>/, named nose4web<folder>), "
             "so you can pick only some. NOSE4Web's options that are not recommended are separate mods marked "
             "\"not recommended\" and are never ticked by this. Our own code, written from the bug descriptions; "
             "credit to Tickenest (NOSE4Web) and each fix's finders (docs/NOSE4WEB.md).",
    'credits': 'NOSE4Web by Tickenest; fixes found by ' + MV + ', smozoma, CoachMac and others (docs/NOSE4WEB.md).',
    'parent': True,
    'recommended': True,
}

RUNAWAY_ASM = f""";{T}nose4webrunaway: the runaway speed fix (mods/nose4web/runaway). Our own code.
;{T}pfdoff (pflags bit 0) makes a skater slow by 1/512 of his speed a frame instead of 1/64. These clear it where the
;{T}cartridge forgets to: at the end of a fall, and when a one-timer ends (hit or miss).

N4WFallEnd{T}{T}{T}{T}{T}{T}{T};the end of a fall animation: pf3fall cleared as before, and pfdoff with it when
{T}{T}{T}{T}{T}{T}{T}{T}{T};a fall is what is ending (called from the animation code in place of its bclr)
{T}bclr{T}#pf3fall,pflags3(a3)
{T}beq.s{T}.0
{T}bclr{T}#pfdoff,pflags(a3){T};the slide after the fall is over
.0
{T}rts

N4WEndOneTimer{T}{T}{T}{T}{T}{T}{T};EndOneTimer's first bclr, and pfdoff with it: a one-timer that missed the puck
{T}{T}{T}{T}{T}{T}{T}{T}{T};never reaches puckstick, which clears it for one that hits
{T}bclr{T}#pf3onetimer,pflags3(a3)
{T}bclr{T}#pfdoff,pflags(a3)
{T}rts
"""

POWERPLAY_JS = r"""// nose4webpowerplay prebuild: the cartridge's teams play with the power play and penalty kill ratings EA gave them.
// Each team's scouting byte srpppk (the second byte of its .sr ratings) holds the power play rating in its high
// nibble and the penalty kill rating in its low one, as the rosters were written, but setplayer reads them the other
// way round (the disassembly marks it "(bug)"). Swapping the two nibbles of each cartridge team's byte makes the
// game read the ratings EA meant. League folders (the expansion mod) keep their pp and pk columns as written: those
// already mean what the game reads. Our own code; NOSE4Web fixes it in the code instead.
const fs = require('fs');
const path = require('path');
const mods = (process.env.NHL94_MODS || '').split(',');
const file = path.join(__dirname, '..', '..', '..', 'modsrc', 'teamdata94.asm');
let t = fs.readFileSync(file, 'latin1');
let n = 0;
t = t.replace(/(\n\.sr[^\n]*\n(?:;[^\n]*\n)*\s*dc\.w\s+\$[0-9A-Fa-f]{2})([0-9A-Fa-f])([0-9A-Fa-f])/g, (all, head, hi, lo) => { n++; return head + lo + hi; });
if (n !== 28) { console.error(`nose4webpowerplay: expected 28 teams' scouting bytes in modsrc/teamdata94.asm, found ${n}`); process.exit(1); }
fs.writeFileSync(file, t, 'latin1');
console.log(`nose4webpowerplay: power play / penalty kill nibbles swapped for ${n} teams${mods.includes('expansion') ? ' (the league folder\'s teams keep their own columns)' : ''}`);
"""

INSTIG_JS = r"""// nose4webinstigator prebuild: with the fight mod, the instigator's minor goes to the player who started the fight,
// not to a teammate who serves it (NHLPA 93's way, which the fight mod keeps). Edits the fight mod's FightSetInst in
// modsrc/engine/fight94.asm: after its roll for the penalty, AddPenalty2 $2A for a3 (the instigator) and return.
// Our own code.
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', '..', '..', 'modsrc', 'engine', 'fight94.asm');
let t = fs.readFileSync(file, 'latin1');
const at = t.indexOf('\nFightSetInst');
const roll = /\tbne\.w\tFightRts[^\r\n]*3 of 4 times no penalty[^\r\n]*\r?\n/.exec(t.slice(at));
if (at < 0 || !roll) { console.error('nose4webinstigator: FightSetInst\'s penalty roll not found in modsrc/engine/fight94.asm'); process.exit(1); }
const end = at + roll.index + roll[0].length;
t = t.slice(0, end) + '\tmove.l\t#$2A,d0\t\t\t\t\t;nose4webinstigator: the instigator minor to the fighter who started it (a3)\r\n\tjmp\t(AddPenalty2).l\r\n' + t.slice(end);
// NHL 92's and the hybrid fights (FIGHT_STYLE 92 / hybrid) go through FightInst92: the same, after its shoulder check test
const at92 = t.indexOf('\nFightInst92');
if (at92 >= 0) {
  const chk = /\n\.chk[^\r\n]*a3 started it[^\r\n]*\r?\n/.exec(t.slice(at92));
  if (!chk) { console.error('nose4webinstigator: FightInst92\'s .chk not found in modsrc/engine/fight94.asm'); process.exit(1); }
  const e92 = at92 + chk.index + chk[0].length;
  t = t.slice(0, e92) + '\tmove.l\t#$2A,d0\t\t\t\t\t;nose4webinstigator: the instigator minor to the fighter who started it (a3)\r\n\tjmp\t(AddPenalty2).l\r\n' + t.slice(e92);
}
fs.writeFileSync(file, t, 'latin1');
console.log('nose4webinstigator: the instigator serves his own minor');
"""

AWARE_JS = r"""// nose4webawareness prebuild: asswingo and asscentero reload their decision timer from Offensive Awareness (aioff),
// not Defensive (aidef). A prebuild, not a src.patch, because the cpu mod replaces the same lines with its own wait
// (jsr CpuAidef, which loads aidef and goes on to CpuReload): with it, the line becomes the aioff load and CpuReload.
// Our own code.
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', '..', '..', 'modsrc', 'engine', 'logic94.asm');
let t = fs.readFileSync(file, 'latin1');
const tag = ';nose4webawareness: OfA, as offence jobs read (was aidef)';
let n = 0;
for (const label of ['asswingo', 'asscentero']) {
    const at = t.search(new RegExp('^' + label + '\\b', 'm'));
    if (at < 0) { console.error(`nose4webawareness: no ${label} in modsrc/engine/logic94.asm`); process.exit(1); }
    const rest = t.slice(at);
    const m = /^\tmove\.b\taidef\(a3\),temp1\(a3\)[^\r\n]*|^\tjsr\t\(CpuAidef\)\.l[^\r\n]*/m.exec(rest);
    if (!m || m.index > 4000) { console.error(`nose4webawareness: ${label}'s timer reload not found`); process.exit(1); }
    const cpu = m[0].includes('CpuAidef');
    const line = cpu ? `\tmove.b\taioff(a3),temp1(a3)\t\t${tag}\r\n\tjsr\t(CpuReload).l\t\t\t;cpu mod: its decision wait` : `\tmove.b\taioff(a3),temp1(a3)\t\t${tag}`;
    t = t.slice(0, at + m.index) + line + t.slice(at + m.index + m[0].length);
    n++;
}
fs.writeFileSync(file, t, 'latin1');
console.log(`nose4webawareness: ${n} timer reloads read Offensive Awareness`);
"""

MODS = [
    dict(name='nose4webweightfix', recommended=True, title='Weight bug and C-then-B fix',
         about="Every bodycheck is judged from 120, as the computer's are. The cartridge starts a pad player's check from 240 "
               "and works the knockdown in one byte, which wraps when the man checked is 2+ weight steps heavier (light "
               "players flatten heavy ones: the weight bug). Pressing C then B just before contact made a pad player count "
               "as the computer (120), a much stronger check (C-then-B). From 120 nothing wraps and both are gone. Pad checks "
               "land more often than on the cartridge. In place, no ROM space.",
         credits='C-then-B found by smozoma; the all-from-120 fix by ' + MV + '. ' + BY,
         edits=[('engine/collide94.asm', 405, 407, 'asl.w',
                 f".PlayerControlled{T}{T}{T}{T}{T};(entry point inside CCStart). The cartridge doubles d0 to 240 here\n"
                 f"{T}{T}{T}{T}{T}{T}{T}{T}{T};nose4webweightfix: every check from 120, so the byte sum below never wraps\n"
                 f"{T}nop{T}{T}{T}{T}{T}{T}{T}{T};(was asl.w #1,d0)")]),
    dict(name='nose4webcomeback', recommended=True, title='Comeback bonus fix',
         about="A team tied or behind in the third period gets its comeback boost in the second half of the period, as meant. "
               "The cartridge tests the clock the wrong way round (bgt for blt), so the boost comes while more than half the "
               "period is left and goes for the rest. Overtime is not affected. In place, no ROM space.",
         credits='Found by ' + MV + '. ' + BY,
         edits=[('engine/collide94.asm', 2866, 2866, 'bgt.w',
                 f"{T}blt.w{T}.playdatamove{T}{T}{T};nose4webcomeback: no bonus while more than half the period is left (was bgt)")]),
    dict(name='nose4webaggression', recommended=True, title='Aggression bug fix',
         about="Penalties rise with the Aggression rating, 6 taking the most and 0 the fewest. The cartridge keeps only the low "
               "4 bits of the working value, so it wraps round and some low ratings take the most penalties. Clamped to 0-$1E "
               "and halved instead (0-15). In place, no ROM space.",
         credits='Found by ' + MV + '. ' + BY,
         edits=[('engine/collide94.asm', 2994, 2995, 'aggress',
                 f"{T}bsr.w{T}ClampNibble{T}{T}{T}{T};nose4webaggression: clamp to 0-$1E and halve, so Agr rises with\n"
                 f"{T}lsr.b{T}#1,d3{T}{T}{T}{T}{T};the rating instead of wrapping round at 16 (was move.b / andi.b #$F)\n"
                 f"{T}move.b{T}d3,aggress(a3)")]),
    dict(name='nose4webpowerplay', recommended=True, title='Power play and penalty kill fix',
         about="The cartridge's teams play with the power play and penalty kill ratings EA gave them. setplayer reads the two "
               "halves of each team's byte the wrong way round; this swaps the halves of the 28 cartridge teams' bytes so the game "
               "reads what was meant. League folders (expansion) keep their pp and pk columns as written. No code changes.",
         credits='Found by ' + MV + ' (the disassembly marks it a bug). ' + BY,
         prebuild='powerplay.js', extra={'powerplay.js': POWERPLAY_JS}),
    dict(name='nose4webbcheck', recommended=True, title='B-checks with penalties off',
         about="With penalties off, a pad player's B-check (the sweep) trips as it does with penalties on. The cartridge's "
               "Penalties Off adds an extra roll that makes most of them do nothing. Nothing changes with penalties on. "
               "In place, no ROM space.",
         credits='Found by CoachMac (NHL94 forums) and ' + MV + '. ' + BY,
         edits=[('engine/collide94.asm', 598, 599, '.checkdir',
                 f"{T}tst.w{T}(OptPen).w\n{T}bra.w{T}.checkdir{T}{T}{T}{T};nose4webbcheck: penalties off plays as penalties on (was bne)")]),
    dict(name='nose4webpstable', recommended=True, title='Penalty shot table fix',
         about="A penalty shot is named and recorded for the foul that caused it. The cartridge's table sits one entry early, "
               "so charging gets slashing's penalty shot, slashing roughing's and so on. Which fouls give a penalty shot does "
               "not change. In place, no ROM space.",
         credits='Found by ' + MV + '. ' + BY,
         edits=[('tables94.asm', 279, 282, 'PenShotPenalties',
                 f"PenShotPenalties{T}{T}{T}{T}{T};the penalty shot penalty number for penalty number d0 (word offset), -1\n"
                 f"{T}{T}{T}{T}{T}{T}{T}{T}{T};none. Used by PenShotChk. nose4webpstable: each foul's own penalty shot (the\n"
                 f"{T}{T}{T}{T}{T}{T}{T}{T}{T};cartridge's entries sit one word early)\n"
                 f"{T}dc.w{T}-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1{T};$00-$14\n"
                 f"{T}dc.w{T}PenChargingPS,PenSlashingPS,PenRoughingPS,PenCrossChkPS{T};$16-$1C\n"
                 f"{T}dc.w{T}PenHookingPS,PenTrippingPS,PenInterferencePS,-1{T};$1E-$24 (holding: none)\n"
                 f"{T}dc.w{T}-1,-1,-1,-1,-1{T}{T}{T}{T}{T};$26-$2E")]),
    dict(name='nose4webawareness', recommended=True, title="Computer forwards' awareness fix",
         about="Computer wingers and centres on offence time their decisions by their Offensive Awareness, as every other "
               "offence job does. The cartridge reloads their timer from Defensive Awareness. A small change (the timer runs "
               "7 to 15 frames). In place, no ROM space. With the cpu mod, its decision wait reads Offensive Awareness there too.",
         credits='Found by ' + MV + '. ' + BY,
         # a prebuild, not edits: the cpu mod replaces the same two lines (awareness.js handles both)
         prebuild='awareness.js', extra={'awareness.js': AWARE_JS}),
    dict(name='nose4webrunaway', recommended=False, title='Runaway speed fix',
         about="A skater no longer shoots off at up to twice top speed. The glide flag (pfdoff) that lets a pass receiver or a "
               "falling player slide is left on in three ways: a pad player taking over a pass receiver, getting up from a fall, "
               "and a one-timer that misses. Each now clears it. 22 bytes after the first MB.",
         credits='Found by ' + MV + '. ' + BY,
         include=['n4w\\runaway94.asm'], files={'n4w/runaway94.asm': RUNAWAY_ASM},
         edits=[('engine/logic94.asm', 5053, 5053, 'assexit',
                 f"{T}bne.w{T}.exit{T}{T}{T}{T}{T};nose4webrunaway: via the exit that clears pfdoff (was bne.w assexit)"),
                ('engine/logic94.asm', 400, 400, 'pf3fall',
                 f"{T}jsr{T}(N4WFallEnd).l{T}{T}{T};nose4webrunaway: clear the fall flag, and pfdoff when a fall ends"),
                ('helpers94.asm', 58, 58, 'pf3onetimer',
                 f"{T}jsr{T}(N4WEndOneTimer).l{T}{T};nose4webrunaway: clear pf3onetimer and pfdoff")]),
    dict(name='nose4webpenaltyshot', recommended=True, title='Penalty shot fixes',
         about="A penalty shot stopped by a whistle that is not its own (the puck over the glass, the net knocked off) is not "
               "taken all over again, and the puck can no longer float through the net and the boards (the ghost puck: a puck "
               "over the glass after the award whistle kept its no-collision mode). The stock code gets 12 bytes shorter.",
         credits='Found by ' + MV + '. ' + BY,
         edits=[('engine/logic94.asm', 5156, 5160, 'BA_PS_flags',
                 f".initflags{T}{T}{T}{T}{T}{T}{T};attempt counted: clear the penalty shot state flags. nose4webpenaltyshot:\n"
                 f"{T}andi.b{T}#%10000011,(BA_PS_flags).w{T};bits 2-6, so bit 3 (pending) too: no retake after an outside whistle"),
                ('engine/collide94.asm', 2672, 2673, 'movem.l',
                 f"{T}movem.l{T}d0-d5/a0-a3,-(sp)\n"
                 f"{T}bclr{T}#pfnc,(SortCords+(puckscnum*SCstruct)+pflags).w{T};nose4webpenaltyshot: the puck collides again (no ghost puck)\n"
                 f"{T}movea.w{T}tmsort(a2),a3")]),
    dict(name='nose4webrepeatcheck', recommended=True, title='Repeated checks fix',
         about="A player can knock down the same opponent again once he is back up. The cartridge ignores a checker on the "
               "player he last hit until some other pair's check lands, however long that takes. Now only while the man hit is "
               "still recovering. 8 bytes in place.",
         credits='Found by ' + MV + '. ' + BY,
         edits=[('engine/collide94.asm', 665, 665, 'rts',
                 f"{T}tst.w{T}nopuck(a2){T}{T}{T}{T};nose4webrepeatcheck: the same pair is ignored only while the man\n"
                 f"{T}beq.w{T}.cont{T}{T}{T}{T}{T};hit is still down or wobbling (nopuck / nopuckb counting)\n"
                 f"{T}rts{T}{T}{T}{T}{T}{T}{T}{T};exit if both players are the same as last Fall Down attempt")]),
    dict(name='nose4webbenchhop', recommended=True, title='Line change freeze fix',
         about="A penalty called while a player hops the boards for a line change no longer freezes the game. With the team "
               "short-handed by then, no one is named to come on (newpnum $FF) and setplayer looked for player $FF far past the "
               "roster. Now the skater just stays off. 6 bytes in place.",
         credits='Found by ' + MV + ' (2026-12-04). ' + BY,
         edits=[('engine/logic94.asm', 2337, 2337, 'setplayer',
                 f"{T}tst.b{T}d3{T}{T}{T}{T}{T}{T};nose4webbenchhop: no one to bring on (a penalty cleared newpnum)?\n"
                 f"{T}bmi.s{T}.n4wnobody\n"
                 f"{T}jmp{T}setplayer\n"
                 f".n4wnobody{T}{T}{T}{T}{T}{T}{T};nobody comes on: this object stays off the ice\n"
                 f"{T}move.b{T}d3,pnum(a3)\n"
                 f"{T}rts")]),
]

TOUCH_ASM = f""";{T}nose4webtouch: the touch list that credits the scorer and the assists, shared by the nose4web assist fixes
;{T}(mods/nose4web/touch). Our own code. With none of N4W_ASSIST2, N4W_REGAIN, N4W_ONETIMER set it does what the
;{T}cartridge does. d0 = the player's roster offset (word), a0 = his team's struct.

N4WTouchList{T}{T}{T}{T}{T}{T}{T};a2touchpuck's list: a new last touch moves the others down
{T}cmp.w{T}tmtouch1(a0),d0{T}{T};already the last touch?
{T}bne.s{T}.new
{T}if N4W_REGAIN
{T}bclr{T}#tmflast,tmflags(a0){T};nose4webregainassist: he won the puck back himself, so his touch stands and the
{T}endif{T}{T}{T}{T}{T}{T}{T};next one moves it down to the first assist
{T}rts
.new
{T}bclr{T}#tmflast,tmflags(a0){T};the first touch after a change of possession only replaces the last touch
{T}bne.s{T}.st
{T}if N4W_ASSIST2
{T}cmp.w{T}tmtouch2(a0),d0{T}{T};nose4webassist: the first assist taking it back (a give and go) keeps the
{T}beq.s{T}.keep{T}{T}{T}{T}{T};second assist as it is
{T}endif
{T}move.w{T}tmtouch2(a0),tmtouch3(a0){T};first assist becomes second assist
.keep
{T}move.w{T}tmtouch1(a0),tmtouch2(a0){T};last touch becomes first assist
.st
{T}move.w{T}d0,tmtouch1(a0){T}{T};this player is the last touch
{T}cmp.w{T}tmtouch3(a0),d0{T}{T};also the second assist?
{T}bne.s{T}.0
{T}st{T}tmtouch3(a0){T}{T}{T}{T};then clear the second assist
.0
{T}rts

N4WOneTimerTouch{T}{T}{T}{T}{T}{T};onetimershot's list
{T}if N4W_ONETIMER
{T}bra.w{T}N4WTouchList{T}{T}{T};nose4webonetimerassist: as any other touch, so a shooter whose stick already
{T}else{T}{T}{T}{T}{T}{T}{T};touched the pass keeps his assists
{T}move.w{T}tmtouch2(a0),tmtouch3(a0){T};the cartridge: always move the list down
{T}move.w{T}tmtouch1(a0),tmtouch2(a0)
{T}move.w{T}d0,tmtouch1(a0)
{T}rts
{T}endif
"""

STICK_ASM = f""";{T}nose4webstickshots: a shot the goalie's stick knocks away counts as a shot (mods/nose4web/stickshots). Our own code.

N4WStickShot{T}{T}{T}{T}{T}{T}{T};a2 = the player whose stick the puck hit
{T}tst.w{T}position(a2){T}{T}{T};the goalie?
{T}bne.s{T}.0
{T}btst{T}#sf2shot,(sflags2).w{T};and a shot?
{T}beq.s{T}.0
{T}movem.l{T}d0-d7/a0-a6,-(sp)
{T}move.w{T}(Crowdlevel).w,-(sp){T};the shot is counted (team, shooter, goalie), but the crowd is left as it
{T}move.w{T}(CwdExciteLvl).w,-(sp){T};was: the crowd's level changes the skaters' speed, and this is a stats fix
{T}jsr{T}(ChkShotStat).l
{T}move.w{T}(sp)+,(CwdExciteLvl).w
{T}move.w{T}(sp)+,(Crowdlevel).w
{T}movem.l{T}(sp)+,d0-d7/a0-a6
.0
{T}rts
"""

PASS_ASM = f""";{T}nose4webrocketpass: the pass time in 1/64 s (mods/nose4web/rocketpass). Our own code.
;{T}passtoa0 works out when the puck meets the receiver in whole 1/8 s and then sends the puck at the speed that
;{T}covers the distance in that time; cutting a time of 1.9 eighths down to 1 sends the puck at nearly twice its speed.
;{T}This works the time out in 1/64 s, the same way, and passtoa0 uses it in 1/64 s.
;{T}In: d0 = square root of the discriminant, d4 = j, d5 = k. Out: d2 = time in 1/64 s (8 to 192: 1/8 s to 3 s,
;{T}the cartridge's limits), puckvz set from it as before. d1, d3, d5 changed.

N4WPassTime
{T}asr.w{T}#2,d5{T}{T}{T}{T}{T};k / 4, as the cartridge
{T}bne.s{T}.k
{T}moveq{T}#1,d5{T}{T}{T}{T}{T};no divide by zero
.k
{T}moveq{T}#1,d3{T}{T}{T}{T}{T};the two roots: + then - the square root
.try
{T}move.w{T}d0,d2
{T}sub.w{T}d4,d2{T}{T}{T}{T}{T};root - j
{T}beq.s{T}.min{T}{T}{T}{T}{T};no time: the shortest
{T}move.w{T}d2,d1
{T}eor.w{T}d5,d1
{T}bmi.s{T}.next{T}{T}{T}{T}{T};signs differ: this root's time is negative
{T}ext.l{T}d2
{T}asl.l{T}#3,d2{T}{T}{T}{T}{T};x 8: the time in 1/64 s, not 1/8
{T}divs.w{T}d5,d2
{T}bvs.s{T}.max
{T}cmpi.w{T}#8,d2
{T}blt.s{T}.min
{T}cmpi.w{T}#192,d2
{T}bgt.s{T}.max
{T}bra.s{T}.set
.next
{T}neg.w{T}d0{T}{T}{T}{T}{T}{T};the other root
{T}dbf{T}d3,.try
.max{T}{T}{T}{T}{T}{T}{T}{T};no positive time (as the cartridge, which falls to its 3 s limit) or past 3 s
{T}move.w{T}#192,d2
{T}bra.s{T}.set
.min
{T}moveq{T}#8,d2{T}{T}{T}{T}{T};at least 1/8 s, as the cartridge
.set
{T}move.w{T}d2,d1
{T}lsr.w{T}#3,d1{T}{T}{T}{T}{T};puckvz in 1/8 s as before, at most $C
{T}cmpi.w{T}#$C,d1
{T}bls.s{T}.vz
{T}moveq{T}#$C,d1
.vz
{T}move.b{T}d1,(puckvz).w
{T}rts
"""

CMV = 'Found by ' + MV + '. ' + BY
MODS += [
    dict(name='nose4webtouch', hidden=True, title='NOSE4Web assist fixes: the touch list',
         about="A part of the nose4web assist fixes: a2touchpuck's and onetimershot's touch lists go through one routine "
               "(N4WTouchList) that each assist fix switches a piece of. Alone it does what the cartridge does.",
         credits=BY,
         include=['n4w\\touch94.asm'], files={'n4w/touch94.asm': TOUCH_ASM},
         edits=[('engine/logic94.asm', 6634, 6644, 'tmtouch3',
                 f"{T}jsr{T}(N4WTouchList).l{T}{T}{T};nose4webtouch: the touch list (the cartridge's, unless an assist fix is picked)"),
                ('engine/onetimer94.asm', 455, 457, 'tmtouch1',
                 f"{T}jsr{T}(N4WOneTimerTouch).l{T}{T};nose4webtouch: the one-timer's touch list")]),
    dict(name='nose4webassist', recommended=True, title='Second assist fix',
         about="A give and go no longer loses the second assist. When the first assist takes the puck back from the scorer, "
               "the cartridge moved him down to second assist, found him there again as the scorer's teammate, and cleared it: "
               "C to B to A to B to A, goal by A, gave B one assist and no one the second. Now C keeps it.",
         credits=CMV, needs=['nose4webtouch'], defines={'N4W_ASSIST2': 1}),
    dict(name='nose4webregainassist', recommended=True, title='Regained puck assist fix',
         about="A player who wins the puck back himself and then passes to the scorer gets his assist. Winning the puck "
               "starts a new list in which the next touch only replaces the last one; when the player who won it was "
               "already the last touch, that state was never cleared, so his own pass wiped him off the list.",
         credits=CMV, needs=['nose4webtouch'], defines={'N4W_REGAIN': 1}),
    dict(name='nose4webonetimerassist', recommended=True, title='One-timer assist fix',
         about="A one-timer goal keeps its assists when the shooter's stick touched the pass first. The one-timer moved "
               "the touch list down without looking, so the shooter, already the last touch, became his own first assist "
               "(dropped) and pushed the real passer out. Now it uses the same list rules as every other touch.",
         credits=CMV, needs=['nose4webtouch'], defines={'N4W_ONETIMER': 1}),
    dict(name='nose4webstickshots', recommended=True, title='Stick saves count as shots',
         about="A shot the goalie's stick knocks away now counts as a shot on goal (team, shooter and goalie), as one he "
               "catches or that hits the post already does. Statistics only: the crowd is left as it was.",
         credits=CMV, include=['n4w\\stickshot94.asm'], files={'n4w/stickshot94.asm': STICK_ASM},
         edits=[('engine/collide94.asm', 2039, 2039, 'a2touchpuck',
                 f"{T}jsr{T}(N4WStickShot).l{T}{T}{T};nose4webstickshots: a shot off the goalie's stick is a shot\n"
                 f"{T}bsr.w{T}a2touchpuck{T}{T}{T}{T};deflect")]),
    dict(name='nose4webshorthanded', recommended=True, title='Short-handed lineup fix',
         about="A team always keeps at least three skaters, however many of its players go to the box. When no player on "
               "the ice was free for a change, setpersonel's search ran on through memory (its count wrapped) and put the "
               "player on a random object, and a penalty ending with six already on the ice searched past the team. "
               "Both searches now stop where they should.",
         credits=CMV,
         edits=[('engine/collide94.asm', 2561, 2569, 'dbpl',
                 f".4{T}{T}{T}{T}{T}{T}{T}{T}{T};nose4webshorthanded: the first sort obj with no requested player and a\n"
                 f"{T}adda.w{T}#SCstruct,a3{T}{T}{T};position wins; the count can no longer wrap\n"
                 f"{T}tst.b{T}newpnum(a3)\n"
                 f"{T}bpl.s{T}.n4wnext\n"
                 f"{T}movea.w{T}a3,a0\n"
                 f"{T}tst.w{T}position(a3)\n"
                 f"{T}bpl.s{T}.n4wfound\n"
                 f".n4wnext\n"
                 f"{T}dbf{T}d3,.4\n"
                 f".n4wfound"),
                ('engine/penalty94.asm', 867, 867, 'movem.l',
                 f"{T}movem.l{T}d0-d3/a0-a3,-(sp)\n"
                 f"{T}cmpi.w{T}#6,tmap(a2){T}{T}{T};nose4webshorthanded: six on the ice already? then no one is let out\n"
                 f"{T}bge.w{T}.n4wfull"),
                ('engine/penalty94.asm', 890, 890, 'movem.l',
                 f".n4wfull\n{T}movem.l{T}(sp)+,d0-d3/a0-a3")]),
    dict(name='nose4webrocketpass', recommended=True, title='Rocket pass fix',
         about="Passes travel at their proper speed. The cartridge works out the time to the receiver in whole eighths of a "
               "second, cut down, and then sends the puck fast enough to arrive in that time: a pass due in 1.9 eighths was "
               "sent at nearly twice its speed (the rocket pass). The time is now worked out in 1/64 s.",
         credits=CMV, include=['n4w\\pass94.asm'], files={'n4w/pass94.asm': PASS_ASM},
         edits=[('engine/logic94.asm', 1593, 1619, 'asl.w',
                 f"{T}jsr{T}(N4WPassTime).l{T}{T}{T};nose4webrocketpass: d2 = time in 1/64 s, puckvz set\n"
                 f"{T}move.w{T}d2,d0{T}{T}{T}{T}{T};receiver temp1(a0) = time - 10, puck lockout = that - 6"),
                ('engine/logic94.asm', 1626, 1626, 'asr.l', f"{T}asr.l{T}#4,d0{T}{T}{T}{T}{T};nose4webrocketpass: time in 1/64 s"),
                ('engine/logic94.asm', 1631, 1631, 'asr.l', f"{T}asr.l{T}#4,d1{T}{T}{T}{T}{T};nose4webrocketpass"),
                ('engine/logic94.asm', 1635, 1635, 'mulu.w', f"{T}mulu.w{T}#$F,d2{T}{T}{T}{T}{T};nose4webrocketpass: 60*2/8 for 1/64 s")]),
]

FODOTS_ASM = f""";{T}nose4webfodots: every faceoff on one of the nine dots (mods/nose4web/fodots). Our own code.
;{T}After a goal: centre ice (the cartridge's own). After a penalty: the end zone dot of the penalised player's own end,
;{T}on the side the puck was. Any other stoppage: the nearest of the four neutral zone dots or the four end zone dots.
;{T}Dots: end zones x +-70, y +-206; neutral zone x +-70, y +-65 (the cartridge's own .xspot/.yspot and .nux/.nuy).

N4WFoDots{T}{T}{T}{T}{T}{T}{T};Stop4Pen: d0/d1 = the cartridge's spot (x clamped, sign kept), a0 = entry +2.
{T}{T}{T}{T}{T}{T}{T}{T}{T};Stores fox/foy
{T}movem.l{T}d2/a1,-(sp)
{T}moveq{T}#0,d2
{T}move.b{T}-2(a0),d2{T}{T}{T};the stoppage
{T}cmpi.w{T}#PenGoal,d2
{T}beq.s{T}.store{T}{T}{T}{T}{T};a goal: centre ice, as the cartridge
{T}cmpi.w{T}#PenCharging,d2
{T}blt.s{T}.near
{T}cmpi.w{T}#PenDelay,d2
{T}bgt.s{T}.near
{T}move.b{T}-1(a0),d2{T}{T}{T};a penalty: the penalised player's own end
{T}ext.w{T}d2
{T}asl.w{T}#scsize,d2
{T}movea.w{T}#(SortCords-M68K_RAM),a1
{T}move.w{T}#$CE,d1
{T}btst{T}#pfgoal,pflags(a1,d2.w){T};shoots at the top goal: his own end is the bottom
{T}beq.s{T}.side
{T}neg.w{T}d1
{T}bra.s{T}.side
.near{T}{T}{T}{T}{T}{T}{T}{T};the nearest dot: by y the neutral zone (+-65) or the end zone (+-206)
{T}move.w{T}d1,d2
{T}bpl.s{T}.ay
{T}neg.w{T}d2
.ay
{T}cmpi.w{T}#136,d2{T}{T}{T}{T};halfway between 65 and 206
{T}blt.s{T}.nz
{T}move.w{T}#$CE,d2
{T}bra.s{T}.sy
.nz
{T}moveq{T}#$41,d2
.sy
{T}tst.w{T}d1
{T}bpl.s{T}.py
{T}neg.w{T}d2
.py
{T}move.w{T}d2,d1
.side{T}{T}{T}{T}{T}{T}{T}{T};x: the dot on the puck's side
{T}tst.w{T}d0
{T}bmi.s{T}.l
{T}moveq{T}#$46,d0
{T}bra.s{T}.store
.l
{T}moveq{T}#-$46,d0
.store
{T}move.w{T}d0,(fox).w
{T}move.w{T}d1,(foy).w
{T}movem.l{T}(sp)+,d2/a1
{T}rts
"""

HYBRID_ASM = f""";{T}nose4webhybridicing: hybrid icing (mods/nose4web/hybridicing). Our own code.
;{T}When an iced puck crosses the goal line, the linesman looks at once: if a skater of the team that iced it is nearer
;{T}the end zone dot on the puck's side than every skater of the other team, icing is waved off; otherwise (a tie too)
;{T}it is called. Goalies and players off the ice are not in the race. The cartridge waits for a touch instead.

N4WHybridIcing{T}{T}{T}{T}{T}{T};PuckIChk, the puck past the goal line outside the crease width
{T}movem.l{T}d0-d7/a0-a3,-(sp)
{T}move.w{T}#$46,d4{T}{T}{T}{T};the dot: x +-70 on the puck's side, y +-206 at this end
{T}tst.w{T}(puckx).w
{T}bpl.s{T}.dx
{T}neg.w{T}d4
.dx
{T}move.w{T}#$CE,d5
{T}tst.w{T}(pucky).w
{T}bpl.s{T}.dy
{T}neg.w{T}d5
.dy
{T}clr.w{T}d0
{T}move.b{T}(icingPlayer).w,d0
{T}asl.w{T}#scsize,d0
{T}movea.w{T}#(SortCords-M68K_RAM),a1
{T}adda.w{T}d0,a1{T}{T}{T}{T}{T};a1 = the player who iced it
{T}moveq{T}#-1,d6{T}{T}{T}{T}{T};nearest of his team (squared distance)
{T}moveq{T}#-1,d7{T}{T}{T}{T}{T};nearest of the other team
{T}movea.w{T}#(SortCords-M68K_RAM),a0
{T}moveq{T}#11,d3{T}{T}{T}{T}{T};the 12 players
.each
{T}tst.w{T}position(a0)
{T}ble.s{T}.next{T}{T}{T}{T}{T};a goalie or off the ice
{T}move.w{T}(a0),d0{T}{T}{T}{T};Xpos
{T}sub.w{T}d4,d0
{T}muls.w{T}d0,d0
{T}move.w{T}Ypos(a0),d1
{T}sub.w{T}d5,d1
{T}muls.w{T}d1,d1
{T}add.l{T}d1,d0
{T}move.b{T}pflags(a0),d1
{T}move.b{T}pflags(a1),d2
{T}eor.b{T}d2,d1
{T}btst{T}#pfteam,d1
{T}bne.s{T}.other
{T}cmp.l{T}d6,d0
{T}bhs.s{T}.next
{T}move.l{T}d0,d6
{T}bra.s{T}.next
.other
{T}cmp.l{T}d7,d0
{T}bhs.s{T}.next
{T}move.l{T}d0,d7
.next
{T}adda.w{T}#SCstruct,a0
{T}dbf{T}d3,.each
{T}cmp.l{T}d7,d6
{T}bhs.s{T}.call{T}{T}{T}{T}{T};the other team as near or nearer (or no one): icing
{T}bclr{T}#ifok,(iflags).w{T}{T};the icing team wins the race: waved off
{T}bra.s{T}.x
.call
{T}movea.l{T}a1,a3
{T}move.w{T}#PenIcing,d0
{T}jsr{T}(AddPenalty).l
{T}bclr{T}#ifok,(iflags).w{T}{T};called once: no second call from a later touch
.x
{T}movem.l{T}(sp)+,d0-d7/a0-a3
{T}rts
"""

MODS += [
    dict(name='nose4webfodots', recommended=False, title='Faceoffs on the dots',
         about="Every faceoff on one of the nine dots, as in today's NHL: centre ice after a goal, the penalised team's end "
               "after a penalty, and otherwise the nearest of the four neutral zone dots or the four end zone dots (the "
               "cartridge drops the puck near where play stopped). A league rule: a league folder's format.ini "
               "[rules] faceoff_dots = 1 ticks it.",
         credits='An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.',
         include=['n4w\\fodots94.asm'], files={'n4w/fodots94.asm': FODOTS_ASM},
         edits=[('engine/penalty94.asm', 494, 495, 'foy',
                 f"{T}jsr{T}(N4WFoDots).l{T}{T}{T};nose4webfodots: store a faceoff dot")]),
    dict(name='nose4webhybridicing', recommended=False, title='Hybrid icing',
         about="Icing is decided as the puck crosses the goal line, by who is nearer the end zone dot: a skater of the team "
               "that iced it waves it off, the other team (or a tie) gets it called. The cartridge calls it when the "
               "other team touches the puck first. A league rule: a league folder's format.ini [rules] icing = hybrid ticks it.",
         credits='An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.',
         include=['n4w\\hybridicing94.asm'], files={'n4w/hybridicing94.asm': HYBRID_ASM},
         edits=[('engine/logic94.asm', 6717, 6718, 'ifcgl',
                 f"{T}jmp{T}(N4WHybridIcing).l{T}{T};nose4webhybridicing: call it or wave it off now")]),
]

MODS += [
    dict(name='nose4webinstigator', recommended=False, title='Instigator minutes to the fighter',
         about="With the fight mod: the instigator's minor goes to the player who started the fight, as in today's NHL, "
               "not to a teammate who serves it (NHLPA 93's way, which the fight mod keeps).",
         credits='An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.',
         needs=['fight'], prebuild='instigator.js', extra={'instigator.js': INSTIG_JS}),
]

GREENFAN_JS = r"""// nose4webgreenfan prebuild: the fan in green in the crowd beside the rink (the side-on rink picture, IceRinkHor)
// gets his arm and leg back. Two cells of the picture's map (column 2, rows 13 and 14) point at tiles of other
// fans; the cells take his own tiles from the picture (palette line 1). Reads Extracted/NHL94/Graphics/IceRinkHor.map.jim
// (from your ROM) and writes IceRinkHormod.map.jim beside it, which this mod's src.patch includes in its place.
// Our own code.
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', '..', '..', 'Extracted', 'NHL94', 'Graphics');
const d = Buffer.from(fs.readFileSync(path.join(dir, 'IceRinkHor.map.jim')));
const mo = d.readUInt32BE(4), w = d.readUInt16BE(mo);
for (const [col, row, was, now] of [[2, 13, 0x0063, 0x206A], [2, 14, 0x006E, 0x2074]]) {
    const at = mo + 4 + 2 * (row * w + col);
    if (d.readUInt16BE(at) !== was) { console.error(`nose4webgreenfan: IceRinkHor map cell ${col},${row} is not the cartridge's`); process.exit(1); }
    d.writeUInt16BE(now, at);
}
fs.writeFileSync(path.join(dir, 'IceRinkHormod.map.jim'), d);
console.log('nose4webgreenfan: the fan in green redrawn (2 map cells)');
"""

MODS += [
    dict(name='nose4webgreenfan', recommended=True, section='n4w-looks', title='The fan in green',
         about="The fan in green in the crowd beside the rink gets his arm and leg back: two cells of the cartridge's "
               "picture show parts of other fans. Art only, from your ROM at build time; no code, no ROM space.",
         credits='Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.',
         prebuild='greenfan.js', extra={'greenfan.js': GREENFAN_JS},
         edits=[('graphics94.asm', 130, 130, 'IceRinkHor.map.jim',
                 f"{T}incbin{T}..\\Extracted\\NHL94\\Graphics\\IceRinkHormod.map.jim{T};nose4webgreenfan")]),
]

# ---- batch 1 (2026-12-11): NOSE4Web's number settings, as mods with settings (mod.json "settings" + "values", read by
# mods/nose4web/values.js at build time). Each choice's value is the number put in the cartridge's instruction; the first
# choice (empty) keeps the cartridge's own.
VALUES_JS = "// the nose4web values prebuild (mods/nose4web/values.js): this mod's mod.json \"values\". Our own code.\nrequire('../values.js')(__dirname);\n"
OPT = 'An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.'


def choice(v, title, about=''):
    return dict(value=v, title=title, about=about) if about else dict(value=v, title=title)


def val(env, f, find, to, count=1, vmap=None, optional=False):
    return dict(env=env, file=f, find=find, to=to, **({'count': count} if count > 1 else {}), **({'map': vmap} if vmap else {}),
                **({'optional': True} if optional else {}))


L = 'engine/logic94.asm'
MODS += [
    dict(name='nose4webgoalie', recommended=False, section='n4w-goalies', title='Goalie limits',
         about="How long a goalie may hold the puck before the whistle (also after a dive catch), and how far a goalie you "
               "control may go: to either side of the net, out of the net without the puck, and up the ice with it before "
               "the whistle. Every setting's first choice is the cartridge's. Numbers only, in place: no ROM space.",
         credits=OPT, prebuild='values.js', extra={'values.js': VALUES_JS},
         settings=[
             dict(env='N4W_GOALIE_HOLD', title='Hold before the whistle', choices=[
                 choice('', '2.3 s', "the cartridge's 140 frames"), choice('90', '1.5 s'), choice('180', '3 s'), choice('300', '5 s')]),
             dict(env='N4W_GOALIE_DIVE', title='Hold after a dive catch', choices=[
                 choice('', 'At once', "the cartridge's 5 frames after he is up"), choice('60', '1 s'), choice('120', '2 s')]),
             dict(env='N4W_GOALIE_WIDTH', title='Pad goalie: to each side', choices=[
                 choice('', '36', "the cartridge's"), choice('24', '24 (less far)'), choice('48', '48 (wider)')]),
             dict(env='N4W_GOALIE_OUT', title='Pad goalie: out of the net', choices=[
                 choice('', '231', "the cartridge's (from centre ice)"), choice('245', '245 (not as far)'), choice('215', '215 (farther)'), choice('200', '200 (farther still)')]),
             dict(env='N4W_GOALIE_LINE', title='Pad goalie: carry the puck to', choices=[
                 choice('', '170', "the cartridge's (from centre ice; past it the whistle)"), choice('200', '200 (less far)'), choice('140', '140 (farther)')]),
             dict(env='N4W_GOALIE_DELAY', title='Hold B to take the goalie', choices=[
                 choice('', '17', "the cartridge's count"), choice('8', '8 (sooner)'), choice('12', '12'), choice('24', '24'), choice('34', '34 (later)')]),
         ],
         values=[
             val('N4W_GOALIE_HOLD', 'engine/collide94.asm', '\tmove.w\t#$8C,temp5(a2)', '\tmove.w\t#${h},temp5(a2)'),
             val('N4W_GOALIE_DIVE', 'engine/collide94.asm', '\tmove.w\t#5,temp5(a2)', '\tmove.w\t#${h},temp5(a2)'),
             val('N4W_GOALIE_WIDTH', L, '\tcmpi.w\t#$24,(a3)', '\tcmpi.w\t#${h},(a3)'),
             val('N4W_GOALIE_WIDTH', L, '\tcmpi.w\t#$FFDC,(a3)', '\tcmpi.w\t#${nh},(a3)'),
             val('N4W_GOALIE_OUT', L, '\tcmpi.w\t#$E7,Ypos(a3)', '\tcmpi.w\t#${h},Ypos(a3)'),
             val('N4W_GOALIE_OUT', L, '\tcmpi.w\t#$FF19,Ypos(a3)', '\tcmpi.w\t#${nh},Ypos(a3)'),
             val('N4W_GOALIE_LINE', L, '\tcmp.w\t#$AA,d1', '\tcmp.w\t#${h},d1'),
             val('N4W_GOALIE_LINE', L, '\tcmp.w\t#$FF56,d1', '\tcmp.w\t#${nh},d1'),
             val('N4W_GOALIE_DELAY', L, '\tmove.w\t#$1111,(bholdtimer', '\tmove.w\t#${h2}{h2},(bholdtimer', 2),
             val('N4W_GOALIE_DELAY', L, '\tmove.b\t#$11,(bholdtimer', '\tmove.b\t#${h2},(bholdtimer', 6),
         ]),
    dict(name='nose4webenergy', recommended=False, section='n4w-skating', title='Energy and skating',
         about="With line changes on: how fast players tire on the ice and get their energy back on the bench, what a C-button "
               "speed burst costs and gives, and how sharply a skater stops and turns. Every setting's first choice is the "
               "cartridge's. Numbers only, in place: no ROM space.",
         credits=OPT, prebuild='values.js', extra={'values.js': VALUES_JS},
         settings=[
             dict(env='N4W_DRAIN', title='Tiring on the ice', choices=[
                 choice('', '33', "the cartridge's: energy lost every 128 frames"), choice('24', '24 (slower)'), choice('48', '48 (faster)'), choice('16', '16 (the least)', 'below it a rested player\'s endurance bonus outgrows the loss')]),
             dict(env='N4W_RECOVERY', title='Rest on the bench', choices=[
                 choice('', '9', "the cartridge's: energy back a frame"), choice('6', '6 (slower)'), choice('14', '14 (faster)')]),
             dict(env='N4W_BURST_COST', title='Speed burst costs', choices=[
                 choice('', '5%', "the cartridge's 204 of 4096"), choice('102', '2.5%'), choice('0', 'Nothing')]),
             dict(env='N4W_BURST_PUSH', title='Speed burst gives', choices=[
                 choice('', 'By energy', "the cartridge's: up to 32, less when tired"), choice('32', '32, tired or not')]),
             dict(env='N4W_TURN', title='Stopping and turning', choices=[
                 choice('', '150', "the cartridge's"), choice('225', '225 (sharper)'), choice('100', '100 (longer slide)')]),
             dict(env='N4W_STAMINA', title='Unlimited stamina', choices=[
                 choice('', 'Off', "the cartridge's"), choice('1', 'On', 'no energy is ever lost: skating, hits and holds')]),
             dict(env='N4W_SKATE_DRAIN', title='Skating costs energy', choices=[
                 choice('', 'Yes', "the cartridge's"), choice('0', 'No', 'hits, holds and bursts still cost energy')]),
         ],
         values=[
             val('N4W_DRAIN', L, '\tsubi.w\t#$21,d0', '\tsubi.w\t#${h},d0'),
             val('N4W_RECOVERY', 'engine/hockey94.asm', '\taddi.w\t#9,tmpde(a2,d0.w)', '\taddi.w\t#{v},tmpde(a2,d0.w)'),
             val('N4W_BURST_COST', L, '\tsubi.w\t#$CC,d0', '\tsubi.w\t#${h},d0'),
             val('N4W_BURST_PUSH', L, '\tlsr.w\t#7,d0\t', '\tmoveq\t#${h},d0\t'),
             val('N4W_TURN', L, '\taddi.w\t#$96,Xvel(a3)', '\taddi.w\t#${h},Xvel(a3)'),
             val('N4W_TURN', L, '\tsubi.w\t#$96,Xvel(a3)', '\tsubi.w\t#${h},Xvel(a3)'),
             val('N4W_TURN', L, '\taddi.w\t#$96,Yvel(a3)', '\taddi.w\t#${h},Yvel(a3)'),
             val('N4W_TURN', L, '\tsubi.w\t#$96,Yvel(a3)', '\tsubi.w\t#${h},Yvel(a3)'),
             val('N4W_STAMINA', 'engine/collide94.asm', '\tmove.w\td0,tmpde(a2,d1.w)\n',
                 '\t;nose4webenergy N4W_STAMINA: the new energy is not kept (was move.w d0,tmpde(a2,d1.w))\n'),
             val('N4W_SKATE_DRAIN', L, '\ttst.w\t(OptLine).w\n\tbne.w\trtss2\n\tmove.w\t(HVcount).l,d0',
                 '\ttst.w\t(OptLine).w\n\tbra.w\trtss2\t\t\t\t\t;nose4webenergy N4W_SKATE_DRAIN: skating costs nothing (was bne.w)\n\tmove.w\t(HVcount).l,d0'),
         ]),
    dict(name='nose4webpenaltytime', recommended=False, section='n4w-penalties', title='Penalty time',
         about="How many seconds each penalty minute keeps a player in the box, for leagues that play shorter periods. The "
               "statistics still show the usual minutes. Number only, in place: no ROM space.",
         credits=OPT, prebuild='values.js', extra={'values.js': VALUES_JS},
         settings=[dict(env='N4W_PENALTY_SECONDS', title='A penalty minute', choices=[
             choice('', '60 s', "the cartridge's"), choice('45', '45 s'), choice('40', '40 s'), choice('30', '30 s'), choice('20', '20 s')])],
         values=[val('N4W_PENALTY_SECONDS', 'engine/penalty94.asm', '\tmulu.w\t#$3C,d2', '\tmulu.w\t#${h},d2')]),
    dict(name='nose4weblinebox', recommended=False, section='n4w-lines', title='Line change box time',
         about="How long the line change box before a faceoff stays open, the same for both teams (the cartridge gives the "
               "home team 10 seconds and the visitors 6). Numbers only, in place: no ROM space.",
         credits=OPT, prebuild='values.js', extra={'values.js': VALUES_JS},
         settings=[dict(env='N4W_LINE_BOX', title='The box stays open', choices=[
             choice('', 'Home 10 s, visitors 6 s', "the cartridge's"), choice('360', '6 s each'), choice('480', '8 s each'), choice('600', '10 s each')])],
         values=[val('N4W_LINE_BOX', L, '\tmove.w\t#$168,temp2(a2)', '\tmove.w\t#${h},temp2(a2)'),
                 val('N4W_LINE_BOX', L, '\tmove.w\t#$258,temp1(a2)', '\tmove.w\t#${h},temp1(a2)')]),
    dict(name='nose4webhotcold', recommended=False, section='n4w-teams', title='Hot and cold range',
         about="How far hot and cold swing a player's ratings each game: the cartridge rolls -9 to +8 for each. Number only, "
               "in place: no ROM space.",
         credits=OPT, prebuild='values.js', extra={'values.js': VALUES_JS},
         settings=[dict(env='N4W_HOT_COLD', title='Swing', choices=[
             choice('', '-9 to 8', "the cartridge's"), choice('6', '-6 to 5'), choice('3', '-3 to 2'), choice('1', '-1 to 0 (almost none)')])],
         values=[val('N4W_HOT_COLD', 'front/crowd94.asm', '\tmove.w\t#9,d0\t', '\tmove.w\t#{v},d0\t')]),
    dict(name='nose4webnoicing', recommended=False, section='n4w-league', title='No icing', conflicts=['nose4webhybridicing'],
         about="Icing is never called. One branch changed, in place: no ROM space.",
         credits=OPT,
         edits=[(L, 6648, 6649, 'ifok',
                 f"{T}btst{T}#ifok,(iflags).w{T}{T};check if icing\n{T}bra.w{T}.notice{T}{T}{T}{T}{T};nose4webnoicing: never called")]),
    dict(name='nose4webofflinesc1', recommended=False, section='n4w-lines', title='Line changes Off: Sc1',
         about="With line changes Off (or Auto), the teams play their Sc1 line all game, not the NLC (no line change) line. "
               "Six bytes more code.",
         credits=OPT,
         edits=[('engine/setup94.asm', 700, 702, 'skip line 2',
                 f"{T}move.l{T}8(a0),(a1)+{T}{T}{T};nose4webofflinesc1: Sc1 (line 2) in line 1's place\n"
                 f"{T}move.l{T}12(a0),(a1)+\n{T}lea{T}16(a0),a0{T}{T}{T}{T};lines 3-8 next")]),
]

# ---- group A (2026-12-11, Abdul picked "All of A, B and C"): the cartridge bugs NOSE4Web fixes that were not built yet.
# None is in NOSE4Web's recommended set, so none is in ours: each is a mod that is off until ticked. Sections as the native
# port's Game page has them (Fixes > NOSE4Web > ...).
FIXN = 'Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with ' + MV + '; our own code.'

BLADE_JS = r"""// nose4webgoalieblade prebuild: the bottom goalie's stick blade where the top goalie's is, mirrored. Each frame of the
// game has a hot spot (HotList: a signed x and y byte a frame), and a puck at the ice near it touches the stick. The
// goalie's facing-up frames (the bottom goalie's) do not mirror his facing-down ones: his blade sits nearer his body.
// This gives each facing-up frame the hot spot of its facing-down partner with y turned over (a glove frame takes the
// other hand's: facing up his right hand is on screen-right, facing down on screen-left). The sideways frames serve
// both nets and stay. Reads Extracted/NHL94/Graphics/Hotlist.bin (from your ROM) and writes Hotlistmod.bin beside it,
// which this mod's src.patch includes in its place. Our own code.
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', '..', '..', 'Extracted', 'NHL94', 'Graphics');
const name = fs.readdirSync(dir).find(f => f.toLowerCase() === 'hotlist.bin');
const d = Buffer.from(fs.readFileSync(path.join(dir, name)));
if (d.length !== 838 * 2) { console.error('nose4webgoalieblade: Hotlist.bin is not the cartridge\'s (838 frames)'); process.exit(1); }
// facing-up frame <- facing-down partner: ready, glove right, glove left for up, up-right, up-left
const pairs = [[407, 419], [408, 421], [409, 420], [410, 416], [411, 418], [412, 417], [428, 422], [429, 424], [430, 423]];
for (const [up, down] of pairs) {
    d.writeInt8(d.readInt8(2 * down), 2 * up);
    d.writeInt8(-d.readInt8(2 * down + 1), 2 * up + 1);
}
fs.writeFileSync(path.join(dir, 'Hotlistmod.bin'), d);
console.log('nose4webgoalieblade: the bottom goalie\'s stick blade (9 frames)');
"""

RING_ASM = f""";{T}nose4webblindring (mods/nose4web/blindring): the goalie's five-hole ring. Our own code, written fresh
;{T}from the bug's description (2026-12-13: an audit found the first version followed NOSE4Web's routine line for line).
;{T}checkpuckcoll hands a puck in a player's stick reach (14 from the blade) to puckstick and skips the body test. For a
;{T}goalie and a loose puck puckstick does nothing past 8 from the blade, so a puck 8 to 14 from it touched nothing: the
;{T}butterfly and kick saves put the blade 10 to 13 to the side, the goalie's middle in that ring. Such a puck now goes on
;{T}to the body test. In: a2 = the player, d0 = distance squared to the blade. Out: Z set = the body test, clear = done.

N4WBlindRing
{T}cmpi.l{T}#$40,d0{T}{T}{T}{T};8 or nearer: the blade has it, as on the cartridge
{T}bls.s{T}.blade
{T}btst{T}#gmhl,(gmode).w{T}{T};a highlight (the goalie lets it in) stays the cartridge's
{T}bne.s{T}.blade
{T}tst.w{T}position(a2){T}{T}{T};skaters too
{T}bne.s{T}.blade
{T}tst.w{T}(puckc).w{T}{T}{T}{T};a goalie in the ring with a loose puck (no carrier): his body
{T}bmi.s{T}.body
.blade
{T}jsr{T}(puckstick).l
{T}move{T}#0,ccr{T}{T}{T}{T}{T};Z clear: checkpuckcoll is done
{T}rts
.body
{T}move{T}#4,ccr{T}{T}{T}{T}{T};Z set: on to the body test
{T}rts
"""

MODS += [
    dict(name='nose4websniping', recommended=False, section='n4w-scoring', title='Pulled-goalie sniping fix',
         about="With a team's own goalie off the ice (a delayed penalty, or pulled late in the game), its shots from close in "
               "were always dead on target. They now take the usual accuracy roll. Some leagues like the sniping, so it is "
               "off in every preset. One instruction removed, in place: no ROM space.",
         credits=FIXN,
         edits=[(L, 1989, 1989, 'bmi.w',
                 f"{T};nose4websniping: no sure shot with our own goalie off (was bmi.w .perf): the accuracy roll as ever")]),
    dict(name='nose4webshotscatter', recommended=False, section='n4w-scoring', title='Bottom net shot aim fix',
         about="A shot that is not dead on gets a random change to its aim. For shots at the bottom net the cartridge halved "
               "the up-and-down part, so they missed less than shots at the top net. Both nets now get the same. One "
               "instruction removed, in place.",
         credits=FIXN,
         edits=[(L, 2027, 2027, 'lsr.w',
                 f"{T};nose4webshotscatter: the bottom net's y scatter as the top net's (was lsr.w #1,d0)")]),
    dict(name='nose4webcentredefence', recommended=False, section='n4w-skating', title="Computer centre's defence fix",
         about="Outside its own zone a computer centre on defence skates to between the puck and its own slot. For the team "
               "shooting at the bottom net the cartridge worked that out mirrored, so the centre backed in as the puck went "
               "up the ice and came out as it came at him. Teams change ends each period, so each team had it in turn. "
               "One instruction changed, in place.",
         credits='Found by chaos (NHL94 forums); fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.',
         edits=[(L, 3134, 3134, '(pucky).w,d1',
                 f"{T}add.w{T}d2,d1{T}{T}{T}{T}{T};nose4webcentredefence: the puck's y turned for his end (was (pucky).w)")]),
    dict(name='nose4webgoalieturn', recommended=False, section='n4w-goalies', title='Goalie turning fix',
         about="A computer goalie turning toward the puck is meant never to turn round through his own net. The cartridge "
               "checks that only from the top goalie's side, so the bottom goalie, with the puck going behind his net, "
               "could turn the long way, through it. One number changed, in place.",
         credits=FIXN,
         edits=[(L, 3801, 3801, '#$42',
                 f"{T}btst{T}d1,#$44{T}{T}{T}{T}{T};nose4webgoalieturn: facing 2 or 6 (was #$42, 1 or 6: the bottom goalie needs 2)")]),
    dict(name='nose4webgoalieblade', recommended=False, section='n4w-goalies', title="Bottom goalie's stick fix",
         about="The bottom goalie's stick blade now sits where the top goalie's does, mirrored. In the cartridge his facing-up "
               "frames keep the blade nearer his body (4 to the side where the top goalie's is 11), so low shots beat him "
               "differently. Data only, from your ROM at build time: no ROM space.",
         credits=FIXN, prebuild='goalieblade.js', extra={'goalieblade.js': BLADE_JS},
         edits=[('graphics94.asm', 61, 61, 'HotList.bin',
                 f"{T}incbin{T}..\\Extracted\\NHL94\\Graphics\\Hotlistmod.bin{T};nose4webgoalieblade")]),
    dict(name='nose4webblindring', recommended=False, section='n4w-goalies', title='Five-hole blind spot fix',
         about="A loose puck 8 to 14 from a goalie's blade touched nothing: in reach of the stick, so the body was never "
               "tested, but too far for the stick to play it. Butterfly and kick saves put the blade just that far to the "
               "side, so pucks went through the five-hole. The goalie's body now stops them. A few bytes of code, run only "
               "when the puck is in a stick's reach.",
         credits=FIXN, include=['n4w\\blindring94.asm'], files={'n4w/blindring94.asm': RING_ASM},
         edits=[('engine/collide94.asm', 1778, 1779, 'puckstick',
                 f"{T}jsr{T}(N4WBlindRing).l{T}{T}{T};nose4webblindring: puckstick, or a goalie's body for a loose puck\n"
                 f"{T}bne.w{T}.exit{T}{T}{T}{T}{T};else (Z) on to the body test below")]),
    dict(name='nose4webcrowd', recommended=False, section='n4w-skating', title='Crowd bonus fix',
         about="When the crowd meter passes its record, skaters are meant to get +2 Agility and Speed while it lasts. A "
               "flag the cartridge always sets gave the bonus all game. It now comes only while the crowd is past its "
               "record (about 3/4 of play). With Sega CD skating its doubled bonus follows the meter too. In place: no ROM space.",
         credits=FIXN,
         edits=[('helpers94.asm', 7, 7, 'bra.w',
                 f"{T};nose4webcrowd: the bclr below runs (was bra.w .set): the bonus follows the crowd meter")]),
]

# ---- group B batch 1 (2026-12-11): more numbers in place.
MODS += [
    dict(name='nose4webpuckfriction', recommended=False, section='n4w-skating', title='Puck friction',
         about="How fast the puck slows on the ice: it loses 1/512 of its speed a frame in the cartridge (a pass receiver "
               "and a sliding skater the same). Nothing in the air. Number only, in place: no ROM space.",
         credits='An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), from chaos\'s forum post; our own code.',
         prebuild='values.js', extra={'values.js': VALUES_JS},
         settings=[dict(env='N4W_PUCK_FRICTION', title='The puck slides', choices=[
             choice('', 'As the cartridge', '1/512 of its speed lost a frame'), choice('8', 'Less far', '1/256 a frame'),
             choice('10', 'Farther', '1/1024 a frame'), choice('11', 'Much farther', '1/2048 a frame')])],
         values=[val('N4W_PUCK_FRICTION', L, '\tmoveq\t#9,d2\t\t\t\t\t;this value used when player receiving pass',
                     '\tmoveq\t#{v},d2\t\t\t\t\t;this value used when player receiving pass')]),
    dict(name='nose4webbaseweight', recommended=False, section='n4w-teams', title='Base weight',
         about="The weight in pounds a player's lightest weight value stands for: the screens show it plus 8 lb a step "
               "(140 to 260 in the cartridge). For rosters of another era. The screens only: play uses the steps as ever. "
               "Number only, in place.",
         credits=OPT, prebuild='values.js', extra={'values.js': VALUES_JS},
         settings=[dict(env='N4W_BASE_WEIGHT', title='Lightest weight', choices=[
             choice('', '140 lb', "the cartridge's"), choice('150', '150 lb'), choice('160', '160 lb'), choice('170', '170 lb')])],
         values=[val('N4W_BASE_WEIGHT', 'front/stats94.asm', '\taddi.w\t#$8C,d0\t\t\t\t\t;add 140 lbs (minimum weight)',
                     '\taddi.w\t#${h},d0\t\t\t\t\t;nose4webbaseweight: the lightest weight')]),
]

# ---- group B batch 2 (2026-12-11): referees, calls on a delayed penalty, shootout shooters, energy lost to hits and holds.
C = 'engine/collide94.asm'
ENERGY_ASM = f""";{T}nose4webhitenergy (mods/nose4web/hitenergy): energy lost when knocked down or held. Our own code.
;{T}The amounts are set at build time (mods/nose4web/values.js: N4W_HIT_ENERGY, N4W_HOLD_ENERGY); $1000 is full energy.

N4WHitEnergy{T}{T}{T}{T}{T}{T};FallDown: a2 knocked down
{T}movem.l{T}d0-d1/a2-a3,-(sp)
{T}movea.l{T}a2,a3
{T}move.w{T}#$CC,d1{T}{T}{T}{T};the knockdown's cost
{T}bra.s{T}N4WLoseEnergy
N4WHoldEnergy{T}{T}{T}{T}{T}{T};holdcheck: a3 held or hooked
{T}movem.l{T}d0-d1/a2-a3,-(sp)
{T}move.w{T}#$66,d1{T}{T}{T}{T};the hold's cost
N4WLoseEnergy{T}{T}{T}{T}{T}{T};a3 the player, d1 the cost (the registers on the stack)
{T}tst.w{T}position(a3){T}{T}{T};not a goalie
{T}beq.s{T}.ex
{T}move.w{T}d1,-(sp)
{T}jsr{T}(getpde).l{T}{T}{T}{T};d0 his energy, a2 his team, d1 his place * 2
{T}sub.w{T}(sp)+,d0
{T}jsr{T}(setpde).l{T}{T}{T}{T};(none below 0)
.ex
{T}movem.l{T}(sp)+,d0-d1/a2-a3
{T}rts
"""
MODS += [
    dict(name='nose4webreferees', recommended=False, section='n4w-penalties', title='Referees',
         about="How strict the referee is with holding, hooking, tripping, charging, roughing and goalie interference "
               "(every player's Aggression counting as before), and whether a team can be called while the other team's "
               "penalty is delayed (the cartridge never calls it: a known bug). Numbers and one branch, in place.",
         credits='Options in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); the delayed penalty bug found by ' + MV + '; our own code.',
         prebuild='values.js', extra={'values.js': VALUES_JS},
         settings=[
             dict(env='N4W_REFEREES', title='Referee', choices=[
                 choice('', 'As the cartridge'), choice('26', 'Very lenient', 'about half the calls'), choice('17', 'Lenient'),
                 choice('9', 'Strict'), choice('6', 'Very strict', 'about twice the calls')]),
             dict(env='N4W_DELAYED_CALLS', title='Calls on a delayed penalty', choices=[
                 choice('', 'Never', "the cartridge's: the other team cannot be called"), choice('1', 'As at any time')]),
         ],
         values=[
             val('N4W_REFEREES', C, '\tmulu.w\t#$D,d0\t\t\t\t\t;multiply d0 with 13 decimal', '\tmulu.w\t#{v},d0\t\t\t\t\t;nose4webreferees: the penalty roll\'s range'),
             val('N4W_REFEREES', C, '\tcmp.w\t#4,d0\t\t\t\t\t;d0 = RNG(28-aggres)', '\tcmp.w\t#{m},d0\t\t\t\t\t;nose4webreferees: goalie interference',
                 vmap={'26': '2', '17': '3', '9': '6', '6': '10'}),
             val('N4W_DELAYED_CALLS', C, '.teamchk\t\t\t\t\t\t\t;penalty check by team\n\tbtst\t#pfteam,pflags(a3)\t\t;checks if home or away team\n',
                 '.teamchk\t\t\t\t\t\t\t;penalty check by team\n\tbra.w\t.end\t\t\t\t\t\t;nose4webreferees: calls on a delayed penalty as at any time\n'),
         ]),
    dict(name='nose4webshootoutsc1', recommended=False, section='n4w-lines', title='Shootout shooters from Sc1',
         about="A shootout's shooters come from each team's Sc1 line (the roster's, as Set Original Lines gives it), not "
               "the NLC line. Two bytes more code, in place.",
         credits=OPT,
         edits=[('front/shootout94.asm', 169, 169, '#5,d0',
                 f"{T}moveq{T}#5,d0{T}{T}{T}{T}{T};6 starters\n{T}addq.w{T}#8,a1{T}{T}{T}{T}{T};nose4webshootoutsc1: line 2, Sc1 (was line 1, NLC)")]),
    dict(name='nose4webhitenergy', recommended=False, section='n4w-skating', title='Energy lost to hits',
         about="With line changes on, a skater knocked down, or caught by a hold or hook, loses energy (the cartridge: "
               "none). For leagues that want hits to wear players down. A few bytes of code, run on a knockdown or a hold.",
         credits='An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), amounts measured by ' + MV + '; our own code.',
         include=['n4w\\hitenergy94.asm'], files={'n4w/hitenergy94.asm': ENERGY_ASM},
         prebuild='values.js', extra={'values.js': VALUES_JS},
         settings=[
             dict(env='N4W_HIT_ENERGY', title='A knockdown costs', choices=[
                 choice('', '5% of full', "a speed burst's cost"), choice('410', '10%'), choice('1365', 'A third'), choice('0', 'Nothing')]),
             dict(env='N4W_HOLD_ENERGY', title='A hold or hook costs', choices=[
                 choice('', '2.5% of full'), choice('204', '5%'), choice('682', 'A sixth'), choice('0', 'Nothing')]),
         ],
         values=[
             val('N4W_HIT_ENERGY', 'n4w/hitenergy94.asm', '#$CC,d1', '#${h},d1'),
             val('N4W_HOLD_ENERGY', 'n4w/hitenergy94.asm', '#$66,d1', '#${h},d1'),
         ],
         edits=[(C, 708, 708, '#$78,nopuck(a2)',
                 f"{T}jsr{T}(N4WHitEnergy).l{T}{T}{T};nose4webhitenergy: a2 loses energy\n{T}move.b{T}#$78,nopuck(a2)"),
                (C, 560, 560, '#SPAflail,d1',
                 f"{T}jsr{T}(N4WHoldEnergy).l{T}{T}{T};nose4webhitenergy: a3 loses energy\n{T}move.w{T}#SPAflail,d1")]),
]

# ---- group B batch 3 (2026-12-11): injuries.
def when(e, choices):
    e['when'] = choices
    return e


MODS += [
    dict(name='nose4webinjuries', recommended=False, section='n4w-checking', title='Injuries',
         about="What a hit that would injure does: the cartridge's (the checker's Fighting rating picks the period or the "
               "game), never an injury (just a fall), every injury for the period, every injury for the game, or the "
               "penalty with no injury (the player lies down a while and skates on). Branches only, in place.",
         credits='An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), from chaos (NHL94 forums) and ' + MV + '; our own code.',
         prebuild='values.js', extra={'values.js': VALUES_JS},
         settings=[dict(env='N4W_INJURIES', title='Injuries', choices=[
             choice('', 'As the cartridge'), choice('never', 'Never'), choice('period', 'For the period'),
             choice('game', 'For the game'), choice('penalty', 'Penalty, no injury')])],
         values=[
             when(val('N4W_INJURIES', C, '\tbtst\t#gmclock,(gmode).w\t\t;check if clock running\n\tbne.w\t.22\n',
                      '\tbtst\t#gmclock,(gmode).w\t\t;check if clock running\n\tbra.w\t.22\t\t\t\t\t\t;nose4webinjuries: never an injury\n'), ['never']),
             when(val('N4W_INJURIES', C, '\tbne.w\t.not0\t\t\t\t\t;branch if H/F was more than 3\n',
                      '\t\t\t\t\t\t\t\t;nose4webinjuries: every injury for the period (was bne.w .not0)\n'), ['period']),
             when(val('N4W_INJURIES', C, '\tbne.w\t.not0\t\t\t\t\t;branch if H/F was more than 3\n',
                      '\tbra.w\t.injurygame\t\t\t\t;nose4webinjuries: every injury for the game\n'), ['game']),
             when(val('N4W_INJURIES', C, '\tbsr.w\tsetInjuryType\n',
                      '\t\t\t\t\t\t\t\t;nose4webinjuries: the penalty with no injury (was bsr.w setInjuryType)\n'), ['penalty']),
             when(val('N4W_INJURIES', C, '\tmove.w\t#4,(InjCntDown).w\n',
                      '\t\t\t\t\t\t\t\t;nose4webinjuries: no injury box (was move.w #4,(InjCntDown).w)\n'), ['penalty']),
         ]),
]

# ---- group B batch 4 (2026-12-11): the computer's most rested line, clutch time, choppy ice.
CLUTCH_ASM = f""";{T}nose4webclutch (mods/nose4web/clutch): clutch time. Our own code.
;{T}In the last 2:00 of the third period with the score within a goal, everyone on the ice plays half a rating point
;{T}better: +3 (of 0-30) to each working rating setplayer builds, but Aggression (attribute $F). setplayer runs at each
;{T}faceoff, change on the fly and return from the box, so the bonus comes and goes there.
;{T}In: d3 the rating (0-$1E), TempWord2 the attribute. Out: d3. Every other register kept.

N4WClutch
{T}cmpi.w{T}#2,(gsp).w{T}{T}{T}{T};the third period (not overtime)
{T}bne.s{T}.ex
{T}cmpi.w{T}#$78,(gameclock).w{T}{T};the last 2:00
{T}bhi.s{T}.ex
{T}cmpi.w{T}#$F,(TempWord2).w{T}{T};not Aggression
{T}beq.s{T}.ex
{T}move.w{T}d0,-(sp)
{T}move.w{T}(tmstruct+tmscore).l,d0
{T}sub.w{T}(awtmstruct+tmscore).l,d0
{T}addq.w{T}#1,d0{T}{T}{T}{T}{T};-1, 0 or 1 -> 0 to 2
{T}cmpi.w{T}#2,d0
{T}bhi.s{T}.pop{T}{T}{T}{T}{T};not close
{T}addq.w{T}#3,d3
{T}cmpi.w{T}#$1E,d3
{T}bls.s{T}.pop
{T}moveq{T}#$1E,d3
.pop
{T}move.w{T}(sp)+,d0
.ex
{T}rts
"""

RESTED_ASM = f""";{T}nose4webrestedlines (mods/nose4web/restedlines): the computer's most rested line. Our own code.
;{T}CompLine at even strength: tmline(a2) = whichever of lines 0-2 has the most energy (getlinee), on a tie the lower.
;{T}a2 = the team. d0-d1 changed (CompLine saved them).

N4WRestedLine
{T}clr.w{T}-(sp){T}{T}{T}{T}{T};the best line so far
{T}moveq{T}#0,d0
{T}jsr{T}(getlinee).l
{T}move.w{T}d0,d1{T}{T}{T}{T}{T};its energy
{T}moveq{T}#1,d0
{T}jsr{T}(getlinee).l
{T}cmp.w{T}d1,d0
{T}bls.s{T}.1
{T}move.w{T}d0,d1
{T}move.w{T}#1,(sp)
.1{T}moveq{T}#2,d0
{T}jsr{T}(getlinee).l
{T}cmp.w{T}d1,d0
{T}bls.s{T}.2
{T}move.w{T}#2,(sp)
.2{T}move.w{T}(sp)+,tmline(a2)
{T}rts
"""

CHOPPY_ASM = f""";{T}nose4webchoppyice (mods/nose4web/choppyice): choppy ice. Our own code.
;{T}The ice wears through each period: the puck on the ice slows a little more as the period goes on, up to a quarter
;{T}more at its end, and fresh ice after each intermission. Called after updateplayers has slowed a3 by its speed >> d2.
;{T}For the puck on the ice only: Xvel and Yvel lose (their speed >> d2) x L / 16 more, L the quarters of the period gone
;{T}(0 to 4), rounded by the fraction of its position (so the game's random numbers are not touched). Every register kept.

N4WChoppyIce
{T}cmpa.w{T}#(puckx-M68K_RAM),a3{T};the puck
{T}bne.s{T}.ex
{T}tst.w{T}Zpos(a3){T}{T}{T}{T};on the ice
{T}bne.s{T}.ex
{T}movem.l{T}d0-d1/d3,-(sp)
{T}move.w{T}(PerTimeTotal).w,d1{T}{T};L = (total - clock) * 4 / total
{T}beq.s{T}.pop
{T}move.w{T}d1,d3
{T}sub.w{T}(gameclock).w,d3
{T}bls.s{T}.pop
{T}lsl.w{T}#2,d3
{T}ext.l{T}d3
{T}divu.w{T}d1,d3{T}{T}{T}{T}{T};d3 = L
{T}beq.s{T}.pop
{T}move.w{T}Xvel(a3),d0
{T}bsr.s{T}.more
{T}sub.w{T}d0,Xvel(a3)
{T}move.w{T}Yvel(a3),d0
{T}bsr.s{T}.more
{T}sub.w{T}d0,Yvel(a3)
.pop
{T}movem.l{T}(sp)+,d0-d1/d3
.ex
{T}rts
.more{T}{T}{T}{T}{T}{T}{T};d0 = (d0 >> d2) * L / 16, rounded by the position's fraction
{T}asr.w{T}d2,d0
{T}muls.w{T}d3,d0
{T}moveq{T}#$F,d1
{T}and.w{T}2(a3),d1{T}{T}{T}{T};(Xpos's fraction: a different 0-15 each frame the puck moves)
{T}tst.w{T}d0
{T}bpl.s{T}.p
{T}neg.w{T}d1
.p{T}add.w{T}d1,d0
{T}asr.w{T}#4,d0
{T}rts
"""

MODS += [
    dict(name='nose4webrestedlines', recommended=False, section='n4w-lines', title="Computer's most rested line",
         about="With line changes on, at even strength the computer sends out whichever of its three lines has the most "
               "energy (on a tie the lower line), whatever the other team has on. The cartridge's home team matches the "
               "other team's line and the visitors take Sc1, else Sc2, so the Chk line hardly plays. Power plays and "
               "penalty kills as before. A few bytes of code, at a line change.",
         credits='An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), from a league\'s report and ' + MV + '; our own code.',
         include=['n4w\\rested94.asm'], files={'n4w/rested94.asm': RESTED_ASM},
         edits=[(L, 5920, 5921, 'tmstruct-M68K_RAM',
                 f"{T}jsr{T}(N4WRestedLine).l{T}{T}{T};nose4webrestedlines: the most rested of lines 0-2\n{T}bra.w{T}.ex")]),
    dict(name='nose4webclutch', recommended=False, section='n4w-skating', title='Clutch time',
         about="In the last 2:00 of a close third period (within a goal) everyone on the ice plays half a rating point "
               "better, Aggression aside. It starts and ends at the next faceoff or change. A few bytes of code, run as "
               "a player's ratings are set.",
         credits='An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with ' + MV + '; our own code.',
         include=['n4w\\clutch94.asm'], files={'n4w/clutch94.asm': CLUTCH_ASM},
         edits=[('front/crowd94.asm', 243, 244, 'andi.w',
                 f".MaskAttribMathResult{T}{T}{T}{T};value in range\n{T}jsr{T}(N4WClutch).l{T}{T}{T};nose4webclutch: +3 in clutch time\n"
                 f"{T}andi.w{T}#$FF,d3{T}{T}{T}{T}{T};pass only lower byte")]),
    dict(name='nose4webchoppyice', recommended=False, section='n4w-skating', title='Choppy ice',
         about="The ice wears through each period: the puck slows a little more as the period goes on, up to a quarter "
               "more at its end, and the ice is fresh after each intermission. Skaters as before. A few bytes of code, "
               "run each frame for each object on the ice.",
         credits='An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with ' + MV + '; our own code.',
         include=['n4w\\choppy94.asm'], files={'n4w/choppy94.asm': CHOPPY_ASM},
         edits=[(L, 183, 183, 'Yvel slowed',
                 f".y2{T}{T}{T}{T}{T}{T}{T}{T}{T};Yvel slowed\n{T}jsr{T}(N4WChoppyIce).l{T}{T}{T};nose4webchoppyice: the puck a little more")]),
]

# ---- group B batch 5 (2026-12-11): the real-time clock.
MODS += [
    dict(name='nose4webrealtime', recommended=False, section='n4w-league', title='Real-time clock',
         about="The game clock, the penalty clocks and the shootout clock count true seconds (60 frames a second), not "
               "the cartridge's 2.5 times as fast: a 20-minute period takes 20 minutes. Numbers only, in place.",
         credits='An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), from the NHL94 forums; our own code.',
         edits=[('engine/video94.asm', 31, 31, '#jiffy',
                 f"{T}subi.w{T}#$444,(gameclock+2).w{T};nose4webrealtime: 1/60 s a frame (was #jiffy, 1/24 s)"),
                ('engine/video94.asm', 49, 49, '#$AAA',
                 f"{T}subi.w{T}#$444,(shootoutjiffy).w{T};nose4webrealtime: 1/60 s a frame (was #$AAA)"),
                ('engine/penalty94.asm', 774, 774, '#jps',
                 f"{T}addi.w{T}#60,(Penaltytimer).w{T};nose4webrealtime: 60 a second (was #jps, 24)")]),
]

# ---- group B batch 6 (2026-12-11): fight options for the fight mod.
FIGHTRULES_ASM = f""";{T}nose4webfightrules (mods/nose4web/fightrules): fight options for the fight mod. Our own code.
;{T}The mod's values (mod.json "values") hook these in only for the settings that are not the fight mod's own.

N4WFightMax{T}equ{T}0{T}{T}{T}{T}{T}{T};N4W_FIGHT_LIMIT: fights a game a player may have (0: no limit)
N4WMomBonus{T}equ{T}0{T}{T}{T}{T}{T}{T};N4W_FIGHT_MOMENTUM: rating steps (of 0-6) the winner's team gains
N4WMomTeam{T}equ{T}PALflag+$9B0{T}{T}{T};byte: 1 home, 2 visitors won the last fight (0 none)
N4WMomGsp{T}equ{T}PALflag+$9B2{T}{T}{T};word: the period it was won in
N4WMomEnd{T}equ{T}PALflag+$9B4{T}{T}{T};word: the game clock (seconds left) the boost ends at

N4WFightOk{T}{T}{T}{T}{T}{T}{T};FightCheck, a2 / a3 the two players: Z set when either has had N4WFightMax fights
{T}{T}{T}{T}{T}{T}{T}{T}{T};this game (fighting majors in the penalty log). Uses d0-d4, a0-a1 (FightCheck keeps them)
{T}movea.l{T}a3,a0
{T}bsr.s{T}N4WFights
{T}cmpi.w{T}#N4WFightMax,d0
{T}bhs.s{T}.no
{T}movea.l{T}a2,a0
{T}bsr.s{T}N4WFights
{T}cmpi.w{T}#N4WFightMax,d0
{T}bhs.s{T}.no
{T}moveq{T}#1,d0{T}{T}{T}{T}{T}{T};Z clear: they may fight
{T}rts
.no{T}moveq{T}#0,d0{T}{T}{T}{T}{T}{T};Z set: no fight
{T}rts

N4WFights{T}{T}{T}{T}{T}{T}{T};d0 = the fighting majors (PenFighting, PenFighting2) the penalty log has for player a0
{T}moveq{T}#0,d0
{T}move.b{T}pnum(a0),d2
{T}moveq{T}#0,d3{T}{T}{T}{T}{T}{T};d3 = the log's team bit: 0 home, $80 visitors
{T}btst{T}#pfteam,pflags(a0)
{T}beq.s{T}.h
{T}move.b{T}#$80,d3
.h{T}movea.w{T}#(PenSum-M68K_RAM),a1
{T}move.w{T}(PenSumLength).w,d1
{T}lsr.w{T}#2,d1{T}{T}{T}{T}{T}{T};entries
{T}bra.s{T}.e
.l{T}move.b{T}pspen(a1),d4
{T}eor.b{T}d3,d4
{T}bmi.s{T}.n{T}{T}{T}{T}{T}{T};the other team's
{T}cmpi.b{T}#PenFighting,d4
{T}beq.s{T}.f
{T}cmpi.b{T}#PenFighting2,d4
{T}bne.s{T}.n
.f{T}cmp.b{T}psplayer(a1),d2
{T}bne.s{T}.n
{T}addq.w{T}#1,d0
.n{T}addq.w{T}#pssize,a1
.e{T}dbf{T}d1,.l
{T}rts

N4WMomStart{T}{T}{T}{T}{T}{T}{T};a fight's end, a0 = the winner: his team gains N4WMomBonus Agility and Speed steps
{T}{T}{T}{T}{T}{T}{T}{T}{T};for the next 90 seconds of game clock this period (setplayer: from the next faceoff or change)
{T}move.w{T}d0,-(sp)
{T}moveq{T}#1,d0
{T}btst{T}#pfteam,pflags(a0)
{T}beq.s{T}.h
{T}moveq{T}#2,d0
.h{T}move.b{T}d0,(N4WMomTeam).w
{T}move.w{T}(gsp).w,(N4WMomGsp).w
{T}move.w{T}(gameclock).w,d0
{T}subi.w{T}#90,d0
{T}move.w{T}d0,(N4WMomEnd).w
{T}move.w{T}(sp)+,d0
{T}rts

N4WMomentum{T}{T}{T}{T}{T}{T}{T};setplayer, after AttributeCalc for Agility or Speed: d3 (0-$1E) of player a3 plus
{T}{T}{T}{T}{T}{T}{T}{T}{T};N4WMomBonus * 5 while his team has the fight's momentum. Every other register kept
{T}tst.b{T}(N4WMomTeam).w
{T}beq.s{T}.ex
{T}move.w{T}d0,-(sp)
{T}move.w{T}(gsp).w,d0
{T}cmp.w{T}(N4WMomGsp).w,d0
{T}bne.s{T}.off{T}{T}{T}{T}{T}{T};another period
{T}move.w{T}(gameclock).w,d0
{T}cmp.w{T}(N4WMomEnd).w,d0
{T}ble.s{T}.off{T}{T}{T}{T}{T}{T};90 seconds gone
{T}moveq{T}#1,d0
{T}btst{T}#pfteam,pflags(a3)
{T}beq.s{T}.h
{T}moveq{T}#2,d0
.h{T}cmp.b{T}(N4WMomTeam).w,d0
{T}bne.s{T}.pop
{T}addi.w{T}#N4WMomBonus*5,d3
{T}cmpi.w{T}#$1E,d3
{T}bls.s{T}.pop
{T}moveq{T}#$1E,d3
{T}bra.s{T}.pop
.off{T}clr.b{T}(N4WMomTeam).w
.pop{T}move.w{T}(sp)+,d0
.ex{T}rts
"""
FR = 'n4w/fightrules94.asm'
FA = 'engine/fight94.asm'
MODS += [
    dict(name='nose4webfightrules', recommended=False, section='fighting', title='Fight rules',
         about="With the fight mod: who gets the instigator's minor, how many fights a player may have in a game, how often "
               "the loser is hurt, how long fighters sit, whether fights leave the teams 4 on 4, and a lift for the "
               "winner's team. Every setting's first choice is the fight mod's own, and nothing changes then.",
         credits='Options in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.',
         needs=['fight'], prebuild='values.js', extra={'values.js': VALUES_JS},
         include=['n4w\\fightrules94.asm'], files={FR: FIGHTRULES_ASM},
         settings=[
             dict(env='N4W_INSTIGATOR', title='Instigator minor', choices=[
                 choice('', 'Sometimes', "the fight mod's: 1 fight in 4 (NHL 93), or the shoulder checker who starts it (NHL 92)"),
                 choice('always', 'Every fight', 'the player who started it'), choice('never', 'Never')]),
             dict(env='N4W_FIGHT_LIMIT', title='Fights a game', choices=[
                 choice('', 'No limit', "the fight mod's"), choice('1', 'One', 'a player who has fought fights no more that game'),
                 choice('2', 'Two'), choice('3', 'Three')]),
             dict(env='N4W_FIGHT_INJURIES', title='Loser hurt', choices=[
                 choice('', 'By checking', "the fight mod's: the winner's Checking out of 60"),
                 choice('often', 'Twice as often'), choice('always', 'Always'), choice('never', 'Never')]),
             dict(env='N4W_FIGHT_SECONDS', title='Fighters sit', choices=[
                 choice('', '5 minutes', "the fight mod's major"), choice('180', '3 minutes'), choice('120', '2 minutes'),
                 choice('60', '1 minute')]),
             dict(env='N4W_FIGHTS_FOUR', title='While they sit', choices=[
                 choice('', 'Full teams', "the fight mod's: the majors cancel out"),
                 choice('1', '4 on 4', 'each team a skater short while its fighter is in the box')]),
             dict(env='N4W_FIGHT_MOMENTUM', title='Winner\'s team', choices=[
                 choice('', 'As before', "the fight mod's"), choice('1', '+1 Agility and Speed', 'for 90 seconds of game clock'),
                 choice('2', '+2 Agility and Speed', 'for 90 seconds (NOSE4Web\'s)')]),
         ],
         values=[
             when(val('N4W_INSTIGATOR', FA, '\tandi.w\t#3,d0\n\tbne.w\tFightRts',
                      '\tandi.w\t#0,d0\t\t\t\t\t;nose4webfightrules N4W_INSTIGATOR: every fight (was #3)\n\tbne.w\tFightRts'), ['always']),
             when(val('N4W_INSTIGATOR', FA, '\tbsr.w\tFightInst92\n\texg\ta2,a3\n\tbsr.w\tFightInst92\n',
                      '\tbsr.w\tFightInst92\t\t\t;nose4webfightrules N4W_INSTIGATOR: the one who started it, every fight\n\texg\ta2,a3\n\tnop\n'), ['always']),
             when(val('N4W_INSTIGATOR', FA, '\tbne.w\tFightRts\t\t\t\t;not in a shoulder check\n',
                      '\t\t\t\t\t\t\t\t\t;nose4webfightrules N4W_INSTIGATOR: shoulder check or not\n'), ['always']),
             when(val('N4W_INSTIGATOR', FA, '\tandi.w\t#3,d0\n\tbne.w\tFightRts',
                      '\tori.w\t#1,d0\t\t\t\t\t;nose4webfightrules N4W_INSTIGATOR: never (was andi.w #3)\n\tbne.w\tFightRts'), ['never']),
             when(val('N4W_INSTIGATOR', FA, '\tcmpi.w\t#SPAshoulderchkl,SPA(a3)\n',
                      '\tbra.w\tFightRts\t\t\t\t;nose4webfightrules N4W_INSTIGATOR: never\n\tcmpi.w\t#SPAshoulderchkl,SPA(a3)\n'), ['never']),
             val('N4W_FIGHT_LIMIT', FR, 'N4WFightMax\tequ\t0', 'N4WFightMax\tequ\t{v}'),
             val('N4W_FIGHT_LIMIT', FA, '\tmovea.l\ta2,a0\n\tbsr.w\t.away\n\tbeq.w\t.ex\n',
                 '\tmovea.l\ta2,a0\n\tbsr.w\t.away\n\tbeq.w\t.ex\n\tjsr\t(N4WFightOk).l\t\t\t;nose4webfightrules N4W_FIGHT_LIMIT\n\tbeq.w\t.ex\n'),
             when(val('N4W_FIGHT_INJURIES', FA, '\tmoveq\t#$3C,d0\n\tjsr\t(randomd0).l\n\tcmp.b\tchecking(a0),d0\n',
                      '\tmoveq\t#$1E,d0\t\t\t\t\t;nose4webfightrules N4W_FIGHT_INJURIES: out of 30 (was 60)\n\tjsr\t(randomd0).l\n\tcmp.b\tchecking(a0),d0\n'), ['often']),
             when(val('N4W_FIGHT_INJURIES', FA, '\tmoveq\t#$3C,d0\n\tjsr\t(randomd0).l\n\tcmp.b\tchecking(a0),d0\n\tbgt.w\t.noinj\n',
                      '\t\t\t\t\t\t\t\t\t;nose4webfightrules N4W_FIGHT_INJURIES: always\n'), ['always']),
             when(val('N4W_FIGHT_INJURIES', FA, '\tmoveq\t#$3C,d0\n\tjsr\t(randomd0).l\n\tcmp.b\tchecking(a0),d0\n\tbgt.w\t.noinj\n',
                      '\tbra.w\t.noinj\t\t\t\t\t;nose4webfightrules N4W_FIGHT_INJURIES: never\n'), ['never']),
             val('N4W_FIGHT_SECONDS', 'engine/penalty94.asm', '\tbset\t#$D,d2',
                 '\tbtst\t#5,(sflags5).w\t\t\t;nose4webfightrules N4W_FIGHT_SECONDS: a major (a fight)\n\tbeq.s\t.n4wfs\n'
                 '\tmove.w\t#{v},d2\t\t\t\t;sits this many seconds\n.n4wfs\n\tbset\t#$D,d2'),
             val('N4W_FIGHTS_FOUR', 'engine/penalty94.asm', '\tbtst\t#5,(sflags5).w\t\t\t;coincidental for a 5 minute penalty only\n\tbeq.s\t.ctop\n',
                 '\tbra.s\t.ctop\t\t\t\t\t;nose4webfightrules N4W_FIGHTS_FOUR: majors never cancel out (4 on 4)\n'),
             val('N4W_FIGHT_MOMENTUM', FR, 'N4WMomBonus\tequ\t0', 'N4WMomBonus\tequ\t{v}'),
             val('N4W_FIGHT_MOMENTUM', FA, '.nf\tmovem.l\t(sp)+,a1\n',
                 '.nf\tmovem.l\t(sp)+,a1\n\tjsr\t(N4WMomStart).l\t\t\t;nose4webfightrules N4W_FIGHT_MOMENTUM: a0 won\n'),
             val('N4W_FIGHT_MOMENTUM', 'engine/collide94.asm', '\tmove.b\td3,legstr(a3)',
                 '\tjsr\t(N4WMomentum).l\t\t\t;nose4webfightrules N4W_FIGHT_MOMENTUM\n\tmove.b\td3,legstr(a3)'),
             val('N4W_FIGHT_MOMENTUM', 'engine/collide94.asm', '\tmove.b\td3,legspd(a3)',
                 '\tjsr\t(N4WMomentum).l\t\t\t;nose4webfightrules N4W_FIGHT_MOMENTUM\n\tmove.b\td3,legspd(a3)'),
             val('N4W_FIGHT_MOMENTUM', 'engine/hockey94.asm', '\tclr.w\t(PenSumLength).w\n',
                 '\tclr.w\t(PenSumLength).w\n\tclr.b\t(N4WMomTeam).w\t\t\t;nose4webfightrules: no fight won yet\n'),
         ]),
]

# ---- group B batch 7 (2026-12-11): injury penalty names, the injured sit out the shootout.
INJNAMES_ASM = f""";{T}nose4webinjurynames (mods/nose4web/injurynames): an injuring hit's penalty gets a name of its own. Our own code.

N4WInjuryPen{T}{T}{T}{T}{T}{T}{T};FallDown: d0.l = the penalty for a hit that injured: Elbowing, Kneeing or Boarding at random
{T}{T}{T}{T}{T}{T}{T}{T}{T};(the cartridge's: Roughing, $12). Every other register kept
{T}moveq{T}#3,d0
{T}jsr{T}(randomd0).l{T}{T}{T};0-2
{T}add.w{T}d0,d0
{T}addi.w{T}#PenElbowing,d0
{T}ext.l{T}d0
{T}rts
"""
SOINJ_ASM = f""";{T}nose4webshootoutinj (mods/nose4web/shootoutinj): the injured sit out the shootout. Our own code.

N4WSoHealthy{T}{T}{T}{T}{T}{T}{T};InitShooters: d1 = the roster index (0-based) for the list's slot d0 (5: the goalie, kept),
{T}{T}{T}{T}{T}{T}{T}{T}{T};a1 just past its byte in the line sets, a0 the list so far (5 - d0 entries). A skater out
{T}{T}{T}{T}{T}{T}{T}{T}{T};injured (tmpdst negative) gives way to the same place on the next line set that is healthy and
{T}{T}{T}{T}{T}{T}{T}{T}{T};not on the list yet (up to 5 line sets on); none: he stays. Every other register kept
{T}cmpi.w{T}#5,d0
{T}beq.s{T}.ex
{T}movem.l{T}d2-d4/a2-a3,-(sp)
{T}movea.w{T}#(tmstruct-M68K_RAM),a2
{T}tst.w{T}(shootoutteam).w
{T}beq.s{T}.t
{T}adda.w{T}#tmsize,a2
.t{T}moveq{T}#0,d3{T}{T}{T}{T}{T}{T};the line set on from his
{T}move.w{T}d1,-(sp){T}{T}{T}{T}{T};his own, if no one is found
.try{T}move.w{T}d1,d2
{T}add.w{T}d2,d2
{T}tst.w{T}tmpdst(a2,d2.w)
{T}bpl.s{T}.dup{T}{T}{T}{T}{T}{T};healthy
.next{T}addq.w{T}#8,d3
{T}cmpi.w{T}#8*5,d3
{T}bhi.s{T}.none
{T}clr.w{T}d1
{T}move.b{T}-1(a1,d3.w),d1
{T}subq.w{T}#1,d1
{T}bmi.s{T}.next{T}{T}{T}{T}{T}{T};an empty place
{T}bra.s{T}.try
.dup{T}moveq{T}#4,d4
{T}sub.w{T}d0,d4{T}{T}{T}{T}{T}{T};the list's entries - 1
{T}bmi.s{T}.ok
{T}movea.l{T}a0,a3
.dl{T}cmp.w{T}(a3)+,d1
{T}beq.s{T}.next{T}{T}{T}{T}{T}{T};on the list already
{T}dbf{T}d4,.dl
.ok{T}addq.w{T}#2,sp
{T}movem.l{T}(sp)+,d2-d4/a2-a3
.ex{T}rts
.none{T}move.w{T}(sp)+,d1
{T}movem.l{T}(sp)+,d2-d4/a2-a3
{T}rts
"""
MODS += [
    dict(name='nose4webinjurynames', recommended=False, section='n4w-penalties', title='Injury penalty names',
         about="A hit that injures a player is called Elbowing, Kneeing or Boarding, at random, not always Roughing. The "
               "same 2 minutes; the statistics show the name. A few bytes of code and three penalty texts.",
         credits='An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.',
         include=['n4w\\injnames94.asm'], files={'n4w/injnames94.asm': INJNAMES_ASM},
         edits=[('tables94.asm', 231, 231, 'PenDatarough2',
                 f"PenDataelbow{T}dc.w{T}$0a02{T}{T};nose4webinjurynames: as PenDatarough2, its own name\n{T}String{T}'Elbowing'\n"
                 f"{T}dc.w{T}$0004,$0d01,$0e01,$0d01,$0e01,$0d01,$0e01,$0d01,$0e01,-$0101\n"
                 f"PenDataknee{T}dc.w{T}$0a02\n{T}String{T}'Kneeing'\n"
                 f"{T}dc.w{T}$0004,$0d01,$0e01,$0d01,$0e01,$0d01,$0e01,$0d01,$0e01,-$0101\n"
                 f"PenDataboard{T}dc.w{T}$0a02\n{T}String{T}'Boarding'\n"
                 f"{T}dc.w{T}$0004,$0d01,$0e01,$0d01,$0e01,$0d01,$0e01,$0d01,$0e01,-$0101\n"
                 f"PenDatarough2{T}dc.w{T}$0a02{T}{T};ttmm: slow down $0a, 2 minutes"),
                ('tables94.asm', 168, 168, 'PenDataslashps',
                 f"{T}dc.w{T}PenDataslashps-Penaltylist\n"
                 f"PenElbowing{T}equ{T}(*-Penaltylist){T};$3E nose4webinjurynames: an injuring hit\n{T}dc.w{T}PenDataelbow-Penaltylist\n"
                 f"PenKneeing{T}equ{T}(*-Penaltylist){T};$40\n{T}dc.w{T}PenDataknee-Penaltylist\n"
                 f"PenBoarding{T}equ{T}(*-Penaltylist){T};$42\n{T}dc.w{T}PenDataboard-Penaltylist"),
                ('engine/collide94.asm', 941, 941, '#$12,d0',
                 f"{T}jsr{T}(N4WInjuryPen).l{T}{T}{T};nose4webinjurynames: Elbowing, Kneeing or Boarding (was Roughing, $12)")]),
    dict(name='nose4webshootoutinj', recommended=False, section='n4w-scoring', title='Injured sit out the shootout',
         about="A skater out injured is not one of his team's shootout shooters: the same place on the next line takes his "
               "turn. A few bytes of code, run as the shootout starts.",
         credits='An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.',
         include=['n4w\\soinj94.asm'], files={'n4w/soinj94.asm': SOINJ_ASM},
         edits=[('front/shootout94.asm', 173, 173, 'roster index 0-based',
                 f"{T}subq.w{T}#1,d1{T}{T}{T}{T}{T};roster index 0-based\n{T}jsr{T}(N4WSoHealthy).l{T}{T}{T};nose4webshootoutinj: an injured skater gives way")]),
]

# ---- group B batch 8 (2026-12-11): overtime skaters and length.
OT_ASM = f""";{T}nose4webovertime (mods/nose4web/overtime): overtime 4 on 4 or 3 on 3. Our own code.
;{T}The mod's values hook these in only with N4W_OT_SKATERS set. A team's skaters in overtime: the fewer, less one for
;{T}each of its players in the box, never below 3 (the cartridge's floor): a penalty in 3 on 3 sends him off with no
;{T}power play. A player out of the box comes back on only while his team is under that count.

N4WOtSkaters{T}equ{T}0{T}{T}{T}{T}{T}{T};N4W_OT_SKATERS: skaters fewer in overtime (1: 4 on 4, 2: 3 on 3)
N4WOtLeague{T}equ{T}0{T}{T}{T}{T}{T}{T};N4W_OT_LEAGUE (tools/build.js: format.ini [rules] overtime_skaters): only a regular season's
{T}{T}{T}{T}{T}{T}{T}{T}{T};overtime has fewer (the playoffs' stays 5 on 5); several rosters: each roster's own (LgRuleOT)

{T}IF{T}N4WOtLeague
N4WOtFewer{T}{T}{T}{T}{T}{T}{T};d1 = 6 less the skaters fewer this overtime: none in the playoffs (OptPlayMode 1-3, a season's
{T}{T}{T}{T}{T}{T}{T}{T}{T};playoffs: SeasonFlags bit 5), else the league's. Keeps every other register
{T}moveq{T}#6,d1
{T}tst.w{T}(OptPlayMode).w
{T}bne.s{T}.x
{T}IF{T}SEASON
{T}btst{T}#3,(GameFlags).w
{T}beq.s{T}.r
{T}btst{T}#5,(SeasonFlags).w
{T}bne.s{T}.x
.r
{T}ENDIF
{T}IF{T}ROSTERS
{T}sub.b{T}(LgRuleOT).l,d1
{T}ELSE
{T}subq.w{T}#N4WOtSkaters,d1
{T}ENDIF
.x{T}rts
{T}ENDIF

N4WOtTarget{T}{T}{T}{T}{T}{T}{T};d1 = team a2's players on the ice in overtime (goalie too): 6 - N4WOtSkaters - its players
{T}{T}{T}{T}{T}{T}{T}{T}{T};in the box (as InProgress_ap counts them), at least 4. Uses d0, d2
{T}IF{T}N4WOtLeague
{T}bsr.s{T}N4WOtFewer
{T}ELSE
{T}moveq{T}#6-N4WOtSkaters,d1
{T}ENDIF
{T}moveq{T}#(maxros-1)*2,d0
.l{T}move.w{T}tmpdst(a2,d0.w),d2
{T}ble.s{T}.n{T}{T}{T}{T}{T}{T};not in the box
{T}btst{T}#14,d2{T}{T}{T}{T}{T}{T};coincidental
{T}bne.s{T}.n
{T}btst{T}#12,d2
{T}bne.s{T}.n
{T}subq.w{T}#1,d1
.n{T}subq.w{T}#2,d0
{T}bpl.s{T}.l
{T}cmpi.w{T}#4,d1
{T}bge.s{T}.x
{T}moveq{T}#4,d1
.x{T}rts

N4WOtStart{T}{T}{T}{T}{T}{T}{T};StartPer, overtime: both teams' tmap from N4WOtTarget. Every register kept
{T}movem.l{T}d0-d2/a2,-(sp)
{T}movea.w{T}#(tmstruct-M68K_RAM),a2
{T}bsr.s{T}N4WOtTarget
{T}move.w{T}d1,tmap(a2)
{T}adda.w{T}#tmsize,a2
{T}bsr.s{T}N4WOtTarget
{T}move.w{T}d1,tmap(a2)
{T}movem.l{T}(sp)+,d0-d2/a2
{T}rts

N4WOtAp{T}{T}{T}{T}{T}{T}{T}{T};InProgress_ap's end: tmap(a2) = d1, in overtime N4WOtTarget's count
{T}cmpi.w{T}#3,(gsp).w
{T}bne.s{T}.s
{T}movem.l{T}d0/d2,-(sp)
{T}bsr.s{T}N4WOtTarget
{T}movem.l{T}(sp)+,d0/d2
.s{T}move.w{T}d1,tmap(a2)
{T}rts

N4WOtRelease{T}{T}{T}{T}{T}{T}{T};releasepl, a2 = the team: tmap + 1 and Z clear; in overtime only while under N4WOtTarget's
{T}{T}{T}{T}{T}{T}{T}{T}{T};count, else Z set: he stays off (on the bench). Every register kept
{T}cmpi.w{T}#3,(gsp).w
{T}bne.s{T}.add
{T}movem.l{T}d0-d2,-(sp)
{T}bsr.s{T}N4WOtTarget
{T}cmp.w{T}tmap(a2),d1
{T}movem.l{T}(sp)+,d0-d2{T}{T}{T}{T};(the flags kept)
{T}bgt.s{T}.add
{T}cmp.w{T}d0,d0{T}{T}{T}{T}{T}{T};Z set
{T}rts
.add{T}addq.w{T}#1,tmap(a2){T}{T}{T}{T};Z clear
{T}rts
"""
MODS += [
    dict(name='nose4webovertime', recommended=False, section='n4w-league', title='Overtime',
         about="Overtime with fewer skaters (4 on 4 or 3 on 3; a penalty takes one more off, never below 3) and how long a "
               "regular season overtime lasts (the cartridge's 10:00; playoff overtime stays a full period). Every "
               "setting's first choice is the cartridge's, and nothing changes then.",
         credits='Options in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.',
         prebuild='values.js', extra={'values.js': VALUES_JS},
         include=['n4w\\overtime94.asm'], files={'n4w/overtime94.asm': OT_ASM},
         settings=[
             dict(env='N4W_OT_SKATERS', title='Overtime skaters', choices=[
                 choice('', '5 on 5', "the cartridge's"), choice('4', '4 on 4'), choice('3', '3 on 3', 'a penalty gives no power play: 3 is the fewest')]),
             dict(env='N4W_OT_LENGTH', title='Regular season overtime', choices=[
                 choice('', '10:00', "the cartridge's"), choice('300', '5:00'), choice('180', '3:00'), choice('1200', '20:00')]),
         ],
         values=[
             val('N4W_OT_SKATERS', 'n4w/overtime94.asm', 'N4WOtSkaters\tequ\t0', 'N4WOtSkaters\tequ\t{m}', vmap={'4': 1, '3': 2}),
             val('N4W_OT_SKATERS', 'engine/hockey94.asm', '\tbset\t#1,(sflags7).w\t\t\t;overtime\n',
                 '\tbset\t#1,(sflags7).w\t\t\t;overtime\n\tjsr\t(N4WOtStart).l\t\t\t;nose4webovertime: fewer skaters\n'),
             # (the start hook's 6 bytes, with the msu mod's MsuPrimeFaceoff, put ResetClock out of StartPer's bsr.s reach (-132):
             # a word branch, 2 bytes)
             val('N4W_OT_SKATERS', 'engine/hockey94.asm', '\tbsr.s\tResetClock\n',
                 '\tbsr.w\tResetClock\t\t\t;nose4webovertime: .s is out of reach with the start hook\n'),
             val('N4W_OT_SKATERS', 'engine/penalty94.asm', '\tmove.w\td1,tmap(a2)\t\t\t\t;tmap\n\trts\n',
                 '\tjmp\t(N4WOtAp).l\t\t\t\t;nose4webovertime: tmap, in overtime fewer\n'),
             val('N4W_OT_SKATERS', 'engine/penalty94.asm', '\taddq.w\t#1,tmap(a2)\t\t\t\t;one more on the ice\n',
                 '\tjsr\t(N4WOtRelease).l\t\t\t;nose4webovertime: one more on the ice, in overtime only under the count\n\tbeq.w\t.n4wx\n'),
             val('N4W_OT_SKATERS', 'engine/penalty94.asm', '\tmovem.l\t(sp)+,d0-d3/a0-a3\n\trts\nGetLowestPen',
                 '.n4wx\n\tmovem.l\t(sp)+,d0-d3/a0-a3\n\trts\nGetLowestPen'),
             val('N4W_OT_LENGTH', 'engine/hockey94.asm', '\tmove.w\t#$258,d0', '\tmove.w\t#${h},d0'),
             val('N4W_OT_LEAGUE', 'n4w/overtime94.asm', 'N4WOtLeague\tequ\t0', 'N4WOtLeague\tequ\t1'),
             # (the release hook's 6 bytes put assignment's rtss2 out of a .w branch's reach with the season and expansion mods:
             # the rts at rtss21, as the fight mod does; left alone when the fight mod has done it)
             val('N4W_OT_SKATERS', 'engine/logic94.asm', '\tbtst\t#pfalock,pflags(a3)\t\t;check if anim lock\n\tbne.w\trtss2\t\t\t\t\t;exit if so\n\tbsr.w\tcheck4bench\n',
                 '\tbtst\t#pfalock,pflags(a3)\t\t;check if anim lock\n\tbne.w\trtss21\t\t\t\t\t;exit if so (nose4webovertime: rtss2 is out of reach)\n\tbsr.w\tcheck4bench\n', optional=True),
         ]),
]

# ---- menu sections and the one-line "source" each row shows (the mod build flow, 2026-12-11): set here for every mod.
MV1 = 'Found by the NHL94 Match Viewer project; brought to ROMs by NOSE4Web (Tickenest)'
OPT1 = 'Option in NOSE4Web (Tickenest)'
FIX1 = 'Found and fixed in NOSE4Web (Tickenest)'
PLACE = {
    'n4w-scoring': ['comeback', 'assist', 'regainassist', 'onetimerassist', 'stickshots', 'sniping', 'shotscatter', 'shootoutinj'],
    'n4w-checking': ['aggression', 'bcheck', 'repeatcheck', 'injuries'],
    'n4w-penalties': ['pstable', 'penaltyshot', 'benchhop', 'shorthanded', 'penaltytime', 'referees', 'injurynames'],
    'n4w-skating': ['awareness', 'rocketpass', 'runaway', 'centredefence', 'puckfriction'],
    'n4w-energy': ['energy', 'hitenergy', 'clutch', 'crowd', 'choppyice'],
    'n4w-teams': ['powerplay', 'hotcold', 'baseweight'],
    'n4w-goalies': ['goalie', 'goalieturn', 'goalieblade', 'blindring'],
    'n4w-lines': ['linebox', 'offlinesc1', 'shootoutsc1', 'restedlines'],
    'n4w-league': ['noicing', 'realtime', 'overtime'],
    'n4w-looks': ['greenfan'],
    'rosterpack': ['fodots', 'hybridicing'],
    'fighting': ['instigator', 'fightrules'],
    'cartbugs': ['weightfix'],
}
SOURCE = {
    'weightfix': 'C-then-B found by smozoma; fix by the NHL94 Match Viewer project',
    'bcheck': 'Found by CoachMac and the NHL94 Match Viewer project; brought to ROMs by NOSE4Web',
    'touch': 'Brought to ROMs by NOSE4Web (Tickenest)',
    'centredefence': 'Found by chaos (NHL94 forums); fixed in NOSE4Web (Tickenest)',
    'puckfriction': 'Option in NOSE4Web (Tickenest), from chaos (NHL94 forums)',
    'injuries': 'Option in NOSE4Web (Tickenest), from chaos (NHL94 forums)',
    'realtime': 'Option in NOSE4Web (Tickenest), from the NHL94 forums',
}
PARENT['source'] = 'NOSE4Web (Tickenest); fixes found by the NHL94 Match Viewer project and others'
for _m in MODS:
    _n = _m['name'][len('nose4web'):]
    for _s, _ns in PLACE.items():
        if _n in _ns:
            _m['section'] = _s
    _c = _m.get('credits', '')
    _m['source'] = SOURCE.get(_n) or (MV1 if _c.startswith('Found by the NHL94 Match Viewer') else
                                      FIX1 if _c.startswith('Found and fixed in NOSE4Web') else OPT1)
    assert len(_m['source']) <= 90, _m['name']
