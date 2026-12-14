"""Base cart without SSF2: choose the base templates (within the ROM room) so that every jersey without its own template
falls back to the base template that shows it best, and the worst fallback is as good as it can be."""
from fam import *
import os, paths
os.makedirs(paths.WORK,exist_ok=True); os.chdir(paths.WORK)
import pickle, sys
BUDGET_MB=float(sys.argv[1]) if len(sys.argv)>1 else 1.6
G=pickle.load(open('groups4.pkl','rb'))
IW=collections.Counter()
for f in PF.values():
    u,c=np.unique(f,return_counts=True)
    for v,n in zip(u,c):
        it=tiles.LUTI[v]
        if it not in (None,'S'): IW[it]+=int(n)
for p in (0xA5,0xA6,0xA7,0xB4,0xB1,0xBE,0xBF): IW[p]*=2          # body, pants, helmet count double
# Abdul 2026-12-13: a jersey with a full contrasting yoke (EDM, BUF and CGY white) always falls back to a template that
# shows a yoke, above every other match. The yoke pixels (9F-A3) are about 7% of a player, so the plain error let a
# template that folds the yoke into the body win on the rest; YOKE_PEN puts any yoked template ahead of it.
YOKE=(0x9F,0xA0,0xA1,0xA2,0xA3); YOKE_FULL=0.75; YOKE_SHOWN=0.5; YOKE_PEN=100.0
def yoke_part(c):
    """the share of the yoke's pixels (by weight) in a colour of their own, not the body's (A6)"""
    tw=sum(IW[y] for y in YOKE if y in c)
    return sum(IW[y] for y in YOKE if y in c and dEl(c[y],c[0xA6])>20)/tw if tw and 0xA6 in c else 0.0
def err(cJ,P,j=None):
    cls=collections.defaultdict(list)
    for it,k in zip(ITEMS,P): cls[k].append(it)
    tot=0; worst=0; got={}
    for k,its in cls.items():
        cands={cJ[i] for i in its}
        best=min(cands,key=lambda q:sum(IW[i]*dEl(q,cJ[i]) for i in its))
        for i in its: e=dEl(best,cJ[i]); tot+=IW[i]*e; got[i]=best
    if j is not None:                      # broken-up parts: zones that were one colour now two families
        for p,zs in j['lay'].items():
            zs=[v for v in zs if W[v]]
            if len(zs)>1 and all(same_family(cJ[a],cJ[b]) for a in zs for b in zs) and not all(same_family(got[a],got[b]) for a in zs for b in zs):
                tot+=40*sum(IW[v] for v in zs)
    e=tot/sum(IW[i] for i in ITEMS)
    if yoke_part(cJ)>=YOKE_FULL and yoke_part(got)<YOKE_SHOWN: e+=YOKE_PEN   # its yoke would be lost
    return e
res={}
for S in ('93-94','current'):
    JS=load_set(S); classify(JS); by={j['name']:j for j in JS}
    T=[]
    for names,lv in G[S][4]:
        grp=[by[n] for n in names]; P=meet([part_of(at_level(j,lv)) for j in grp])
        T.append(dict(names=names,lv=lv,P=P,tiles=set(tiles.tiles_of(tiles.index_lut(P))),generic=all(by[n]['sup']=='universal' for n in names)))
    own={j['name']:at_level(j,level([j])[0]) for j in JS}
    E=np.array([[0.0 if j['name'] in t['names'] else err(own[j['name']],t['P'],j) for j in JS] for t in T])
    chosen=[]; seen=set()
    OWN=[i for i,j in enumerate(JS) if not j.get('extra')]   # (the choice is made for the league's own jerseys; other seasons' only fall back)
    def score(ch):
        e=E[ch][:,OWN].min(0); return (np.round(e.max(),1), e.mean())
    while True:
        best=None
        for ti in range(len(T)):
            if ti in chosen or not T[ti]['generic']: continue
            size=len(seen|T[ti]['tiles'])*32/2**20
            if size>BUDGET_MB: continue
            sc=score(chosen+[ti])
            if best is None or sc<best[0]: best=(sc,ti,size)
        if not best: break
        chosen.append(best[1]); seen|=T[best[1]]['tiles']
        print(S,len(chosen),'templates %.2f MB'%best[2],'worst fallback dE %.1f mean %.2f'%best[0], T[best[1]]['names']); sys.stdout.flush()
    e=E[chosen].min(0); pick=E[chosen].argmin(0)
    worst=sorted(range(len(JS)),key=lambda i:-e[i])[:8]
    print(' worst:',[(JS[i]['name'],round(float(e[i]),1),T[chosen[pick[i]]]['names'][0]) for i in worst])
    res[S]=dict(T=[(t['names'],t['lv']) for t in T],chosen=chosen,E=E,names=[j['name'] for j in JS])
pickle.dump(res,open(f'fallback2_{BUDGET_MB}.pkl','wb'))
