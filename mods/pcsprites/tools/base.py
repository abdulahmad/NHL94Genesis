import paths
from common import *
import json, itertools
J=load_jerseys()
PARTS = {0x9C: ('upper', 1), 0x9D: ('upper', .87), 0x9E: ('upper', .7),
         0x99: ('sA', 1), 0x9A: ('sA', .85), 0x9B: ('sA', .7), 0x96: ('sB', .63), 0x97: ('sB', .8), 0x98: ('sB', 1),
         0x93: ('sC', 1), 0x94: ('sC', .87), 0x95: ('sC', .7), 0x90: ('cuff', .7), 0x91: ('cuff', .86), 0x92: ('cuff', 1),
         0x9F: ('yoke', .9), 0xA0: ('yoke', .8), 0xA1: ('yoke', .88), 0xA2: ('yoke', 1), 0xA3: ('yoke', .8),
         0xA4: ('body', .9), 0xA5: ('body', 1), 0xA6: ('body', .87), 0xA7: ('body', .7),
         0xA8: ('wA', 1), 0xA9: ('wA', .86), 0xAA: ('wA', .7), 0xAB: ('wB', 1), 0xAC: ('wB', .83), 0xAD: ('wB', .7),
         0xAE: ('wC', 1), 0xAF: ('wC', .87), 0xB0: ('wC', .7),
         0xB1: ('pants', .75), 0xB4: ('pants', 1), 0xB2: ('ps2', 1), 0xB3: ('ps1', 1),
         0xB5: ('sock', 1), 0xB6: ('sock', .86), 0xB7: ('sock', .7), 0xB8: ('kA', 1), 0xB9: ('kA', .85), 0xBA: ('kA', .7),
         0xBB: ('kB', 1), 0xBC: ('kB', .8), 0xBD: ('kB', .8), 0xBE: ('helmet', .83), 0xBF: ('helmet', 1)}
K={v:k for v,(p,k) in PARTS.items()}
ZZ=[v for v in range(0x90,0xC0) if W[v]>0]
def lum(c): return 0.299*c[0]+0.587*c[1]+0.114*c[2]
def unshade(c,k):
    c=np.asarray(c,float)
    if lum(c)<60+52*max(0,k-.7)/.3: return np.clip(c-52*max(0,k-.7)/.3,0,255)
    return np.clip(c/k,0,255)
def bases(j): return {v:unshade(j['col'][v],K[v]) for v in ZZ}
d=json.load(open(paths.here('tdef.json')))
LAY={tn:{p:[v for v in d['M'][p][0] if v in ZZ] for p in comps} for tn,comps in d['T']}
_RC={}
def _setdir(name):
    # 'current' = the league the data is made for (PCS_LEAGUE, makeData.js: any set's folder), not always sets/current
    # (2025-26 sets failed: their extra national teams are not in sets/current; laptop run 2026-12-13)
    if name == 'current' and paths.LEAGUE and os.path.isdir(paths.LEAGUE): return os.path.basename(os.path.normpath(paths.LEAGUE))
    return name
def _romcrests(name):
    name = _setdir(name)
    if name in _RC: return _RC[name]
    R=paths.rosters(); d={}
    ini=open(f'{R}/sets/{name}/rosters.ini').read().split('\n')
    season=[l for l in ini if l.startswith('name')][0].split('=')[1].split()[0]
    for l in open(f'{R}/romcrests.txt'):
        p=l.split()
        if len(p)<4 or l.startswith('#') or p[0]!=season: continue
        for f in p[3:]:
            if f.startswith('crestpx='): d[(p[1],p[2])]=f[8:].split(',')
    _RC[name]=d; return d
def load_set(name):
    name = _setdir(name)
    if name=='93-94':
        return [dict(name=f"{PCN[t]} {'home' if s==0 else 'away'}", team=PCN[t], side=s, rec=RECS[s][t], col=colours(RECS[s][t])) for s in (0,1) for t in range(28)]
    out=[]; seen=set()
    for r in csv.DictReader(open(f'{paths.rosters()}/sets/{name}/pcjerseys.csv')):
        cs=[[int(h[i:i+2],16) for i in (0,2,4)] for h in r['colours'].split()]
        rc=_romcrests(name).get((r['team'],r['jersey']))
        if rc:                                   # Genesis-only crests (romcrests.txt) win over pcjerseys.csv's cells 0xC0-0xF3
            for k,h in enumerate(rc):
                cs[0x30+16*(k//5)+k%5]=list(cs[0xA5-0x90]) if h=='-' else [int(h[i:i+2],16) for i in (0,2,4)]
        key=tuple(map(tuple,cs[:48]))
        if key in seen: continue
        seen.add(key); s=0 if r['record']=='home' else 1; rec=RECS[s][0]
        out.append(dict(name=f"{r['team']} {r['jersey']}", team=r['team'], side=s, rec=rec, col=colours(rec,cs)))
    return out
def dEl(a,b): return float(np.sqrt(((lab(np.asarray(a,float))-lab(np.asarray(b,float)))**2).sum()))
T_=14
def part_ok(B,zs):
    zs=[v for v in zs if v in B]
    return all(dEl(B[a],B[b])<T_ for a,b in itertools.combinations(zs,2))
def fits(j,L):
    B=bases(j); return [p for p,zs in L.items() if not part_ok(B,zs)]
def lch(c):
    L,a,b=lab(np.asarray(c,float)); return L,float(np.hypot(a,b)),float(np.degrees(np.arctan2(b,a))%360)
def same_family(c1,c2):
    L1,C1,h1=lch(c1); L2,C2,h2=lch(c2); dh=min(abs(h1-h2),360-abs(h1-h2))
    if C1>14 and C2>14: return dh<32 and abs(L1-L2)<45
    if C1<=14 and C2<=14: return abs(L1-L2)<45
    lo,hi=(c1,c2) if C1<C2 else (c2,c1); Lh=L2 if C2>C1 else L1; Ll=L1 if C2>C1 else L2
    return max(C1,C2)<26 and abs(L1-L2)<30
def part_ok(B,zs,j=None):
    cs=[j['col'][v] for v in zs if W[v]>0]
    return all(same_family(a,b) for a,b in itertools.combinations(cs,2))
def fits(j,L): return [p for p,zs in L.items() if not part_ok(None,zs,j)]
_sf=same_family
def same_family(c1,c2):
    L1,C1,h1=lch(c1); L2,C2,h2=lch(c2)
    if L1<22 and L2<22: return True
    if min(L1,L2)<22 and abs(L1-L2)<22: return True
    return _sf(c1,c2)
def split(j,zs):
    groups=[]
    for v in sorted(zs,key=lambda v:-W[v]):
        g=next((g for g in groups if all(same_family(j['col'][v],j['col'][u]) for u in g)),None)
        if g is None: groups.append([v])
        else: g.append(v)
    return groups
def classify(JS):
    """each jersey: its super template: the first of Abdul's 8 that is 1:1, else a new one = the closest of his with its mixed parts split"""
    new={}
    for j in JS:
        b={tn:fits(j,L) for tn,L in LAY.items()}; ok=[tn for tn in LAY if not b[tn]]
        if ok: j['sup']=ok[0]; j['lay']=LAY[ok[0]]; continue
        tn=min(LAY,key=lambda t:(sum(W[v] for p in b[t] for v in LAY[t][p]),list(LAY).index(t)))
        L={}
        for p,zs in LAY[tn].items():
            if p in b[tn]:
                for i,g in enumerate(split(j,zs)): L[f'{p}.{i+1}']=sorted(g)
            else: L[p]=zs
        key=(tn,tuple(sorted(tuple(z) for z in L.values())))
        new.setdefault(key,[]).append(j); j['sup']=key; j['lay']=L; j['from']=tn; j['split']={p:split(j,LAY[tn][p]) for p in b[tn]}
    return new
UNIV=set(LAY['universal'])
for tn,L in LAY.items():
    spec={v for p,zs in L.items() if p not in UNIV for v in zs}
    for p in list(L):
        if p in UNIV: L[p]=[v for v in L[p] if v not in spec]
        if not L[p]: del L[p]
for tn,L in LAY.items():
    cov={v for zs in L.values() for v in zs}
    for p,zs in LAY['universal'].items():
        rest=[v for v in zs if v not in cov]
        if rest and p not in L: L[p]=rest
        elif rest: L[p+'.x']=rest
