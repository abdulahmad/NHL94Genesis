#!/usr/bin/env python3
"""bench.py: N games per ROM and level in parallel (mods/cpu/bench/README.md); totals: the away team's record, goals,
shots, lag frames per game loop (with its standard error), idle spins per loop.
usage: bench.py GAMES NAME=ROM:MASK:LEVEL[:POKES] ...   (LEVEL empty for a ROM without the mod; POKES off=val,... hex words
at PALflag+off, e.g. 9C0=6,9C2=D1F5 for the difficulty mod's step 6)"""
import subprocess, sys, re, os
from concurrent.futures import ThreadPoolExecutor
C=os.environ.get('GPGX_CORE','/usr/lib/x86_64-linux-gnu/libretro/genesis_plus_gx_libretro.so')
H=os.path.join(os.path.dirname(os.path.abspath(__file__)),'harness')
LINE=re.compile(r'period (\d+): score (\d+)-(\d+) shots (\d+)-(\d+) idle (\d+) loops (\d+) lag (\d+) frames (\d+) zeroidle (\d+)')
def game(rom, mask, level, k, poke=''):
    args=[H,C,rom,'75000',str(mask),str(k),'300']+([str(level)] if level is not None else [])
    out=subprocess.run(args,capture_output=True,text=True,env=dict(os.environ,POKE=poke) if poke else None).stdout
    per=[tuple(int(x) for x in m.groups()) for m in LINE.finditer(out)]
    return per
def main():
    games=int(sys.argv[1]); specs=sys.argv[2:]   # spec: name=rom:mask:level
    jobs=[]
    with ThreadPoolExecutor(os.cpu_count()) as ex:
        for sp in specs:
            name,rest=sp.split('=',1); parts=rest.split(':'); rom,mask,level=parts[:3]; poke=parts[3] if len(parts)>3 else ''
            lv=None if level=='' else int(level)
            for k in range(games): jobs.append((name,k,ex.submit(game,rom,int(mask),lv,k,poke)))
        tot={}
        for name,k,f in jobs:
            per=f.result()
            t=tot.setdefault(name,dict(per=[],g=0,hg=0,ag=0,hs=0,as_=0,hw=0,aw=0,ti=0,loops=0,lag=0,idle=0,bad=0))
            fin=[p for p in per if p[0]>=3]
            if not fin: t['bad']+=1; continue
            last=fin[-1]
            t['g']+=1; t['hg']+=last[1]; t['ag']+=last[2]; t['hs']+=last[3]; t['as_']+=last[4]
            if last[1]>last[2]: t['hw']+=1
            elif last[2]>last[1]: t['aw']+=1
            else: t['ti']+=1
            for p in per: t['loops']+=p[6]; t['lag']+=p[7]; t['idle']+=p[5]
            t['per'].append(100*sum(p[7] for p in per)/max(1,sum(p[6] for p in per)))
        for name,t in tot.items():
            g=max(t['g'],1)
            print(f"{name:12s} games {t['g']} (bad {t['bad']}) away W-L-T {t['aw']}-{t['hw']}-{t['ti']} goals {t['hg']/g:.2f}-{t['ag']/g:.2f} shots {t['hs']/g:.1f}-{t['as_']/g:.1f} lag/loop {100*t['lag']/max(t['loops'],1):.2f}% idle/loop {t['idle']/max(t['loops'],1):.1f} se {(__import__('statistics').stdev(t['per'])/len(t['per'])**0.5) if len(t['per'])>1 else 0:.2f}")
main()
