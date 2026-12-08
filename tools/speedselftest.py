# Plays a self-check ROM (mods/speed/test) and reads its counters: frames compared, frames that differed, pieces.
import sys, os, random
sys.path.insert(0,os.environ.get('ORACLE_DIR','/home/user/NHL94Genesis-C-Port/tools/oracle'))
from retro import Core
from run import CORE
rom,N,SEED=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
c=Core(str(CORE)); c.load(rom); rng=random.Random(SEED)
presses=[900+600*k for k in range(5)]; T0=presses[-1]+600
B=0xFFDEF2+0x8F0
def L(a): return (c.ram_w(a)<<16)|c.ram_w(a+2)
for f in range(T0+N):
    btn=None
    if f in presses: btn=['START']
    elif f-10 in presses: btn=[]
    elif f>=T0 and (f-T0)%20==0:
        k=rng.random(); btn=[rng.choice(['UP','DOWN','LEFT','RIGHT','UP','DOWN'])]+(['C'] if k<.08 else ['B'] if k<.2 else [])
    if btn is not None: c.set_buttons(0,btn)
    c.run()
c.screenshot(f'/tmp/perf/selftest_{SEED}.png')
print(os.path.basename(rom),'seed',SEED,'calls',L(B),'differed',L(B+4),'pieces',L(B+8))
