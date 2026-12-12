# Frame timing from a ROM built with mods/perfprobe, in Genesis Plus GX (the C port oracle's libretro core).
# usage: probe.py ROM OUTDIR FRAMES [SEED]   (SEED = extra frames idled before the first menu press: a different game)
import sys, os, json, statistics as st
sys.path.insert(0,os.environ.get('ORACLE_DIR','../NHL94Genesis-C-Port/tools/oracle'))   # Genesis Plus GX libretro core of the C port oracle
from run import Core, CORE
rom, out, N = sys.argv[1], sys.argv[2], int(sys.argv[3]); SEED=int(sys.argv[4]) if len(sys.argv)>4 else 0
os.makedirs(out, exist_ok=True)
core=Core(str(CORE)); core.load(rom)
import random; rng=random.Random(SEED)
B=0xFFDEF2+0x640
def line(r): return r if r<=0xEA else r-0xE5+235
# START every 600 frames through the boot pages and menus until the game is on (a game loop ended in the last 30
# frames: perfprobe's counter moved), up to 10 presses; the measured part starts 600 frames after the first loop
L=[]; lastn=None; seen=None; presses=[900+SEED+600*k for k in range(10)]
T0=presses[-1]+600; f=0
while f<T0+N:
    if f in presses and seen is None: core.set_buttons(0,['START'])
    if f-10 in presses: core.set_buttons(0,[])
    if f>=T0 and SEED and (f-T0)%20==0:                            # a different game per seed: player 1 skates about, passes and shoots
        k=rng.random()
        core.set_buttons(0,[rng.choice(['UP','DOWN','LEFT','RIGHT','UP','DOWN'])]+(['C'] if k<.08 else ['B'] if k<.2 else []))
    core.run()
    n=core.ram_w(B+6)
    if n!=lastn and lastn is not None:
        if seen is None: T0=f+600
        seen=f
    if f>=T0 and n!=lastn and lastn is not None:
        w=[core.ram_w(B+o) for o in range(0,18,2)]
        vs,ve,he,_,hs,_,_,vb,hb=w
        L.append(dict(f=f,vs=vs,vb=vb,ve=ve,ls=line(hs>>8),lb=line(hb>>8),le=line(he>>8)))
    lastn=n
    if f>=T0 and (f-T0)%6000==0: core.screenshot(f'{out}/f{f}.png')
    f+=1
for a,b in zip(L,L[1:]): a['gap']=(b['vs']-a['vs'])&0xFFFF
L=[x for x in L[:-1] if x['gap']<5 and (x['ve']-x['vs'])&0xFFFF<5]
for x in L:
    x['isr']=(x['ls']-224)%262                                  # vertical blank code: interrupt at line 224 until Vcount goes up
    x['logic']=(x['lb']-x['ls'])%262+262*max(0,((x['vb']-x['vs'])&0xFFFF)-1)
    x['late']=int(x['logic']+x['isr']>=262)                       # logic still running when the next blank came
E0=0
json.dump(dict(E0=E0,loops=L),open(f'{out}/loops.json','w'))
q=lambda v,p: sorted(v)[int(p*(len(v)-1))]
miss=sum(1 for x in L if x['gap']>=2)
lg=[x['logic'] for x in L]; ir=[x['isr'] for x in L]; late=sum(x['late'] for x in L)
ir=[b['isr'] for a,b in zip(L,L[1:]) if not a['late'] and a['gap']==1]
print(f"{os.path.basename(rom):16s} seed {SEED:3d} loops {len(L):6d} missed {miss:5d} ({100*miss/len(L):4.1f}%) | vblank code med {st.median(ir):.0f} p90 {q(ir,.9)} p99 {q(ir,.99)} | logic med {st.median(lg):.0f} p90 {q(lg,.9)} p99 {q(lg,.99)} | logic past next blank {100*late/len(L):.1f}%")
