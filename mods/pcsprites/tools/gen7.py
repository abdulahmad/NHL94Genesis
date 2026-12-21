import os
"""Experiment 2 data: frames from PC pictures + PC-style gap pictures (XGAP, X94G, X93G fights/bleeding) + PC shot
blocks; 7 base templates linear (PcsPool) + SSF2 templates one per 512 KB bank."""
import sys, os, struct, pickle, collections, json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import paths
from gen import *
import ppv
OUT=paths.OUT; os.makedirs(OUT,exist_ok=True)
NEXTRA=int(os.environ.get('PCS_EXTRA','12'))
PB=paths.PPV+'/'
X93=ppv.load(PB+'X93G.PPV'); X94=ppv.load(PB+'X94G.PPV'); XG=ppv.load(paths.GAPS+'/XGAP.PPV')
REUSE={757:(773,0),789:(773,0),745:(777,0),753:(785,0),788:(756,0),786:(754,1),787:(755,1),816:(802,1)}
NONPLAYER=set(range(384,407))|set(range(563,577))
NFX=913                       # frames 1..912: 845-856 NHLPA 93 bleeding (fight mod), 857-912 NHL 95 PC shot blocks
def mirror(p):
    px,xo,yo=p; return (px[:,::-1].copy(), px.shape[1]-1-xo, yo)
# NHLPA 93's blood (its fights and bleeding, X93G): PC 76 and 78, which the teams' templates have no red for (they went to
# the stick's colour: Abdul 2026-12-14). They are the reds of palette line 1 (slots 13 and 12, as in NHLPA 93 and the
# cartridge's own line 1), so the blood is pieces of its own in line 1, laid out with the rest in the player's 20 chars
BLOOD={0x4C:13,0x4E:12,0x59:1}
# (+ the PC's ice chips, 89, a light grey the teams' templates have no colour for (tiles.item_of leaves it clear): in line 1
# slot 1, the cartridge's light grey (216), with the blood: Abdul 2026-12-17 "map 89 to a real colour"; 2026-12-20)
MAXPB=6                       # most pieces with the blood's (VRoffs: 8 bytes)
def x93key(k): return 'x93b' if np.isin(X93[k][0],list(BLOOD)).any() else 'x93'
CHIPS_OK=os.environ.get('PCS_CHIPS','1')!='0'
# The ice spray and the Stanley Cup (Abdul 2026-12-15: the spray was in the jersey's colours). The cartridge draws them as
# pieces of their own in palette line 0, the rink's (frameSprData: the scrape stops 145-160, the goalie's glove saves
# 535-538, the Cup 217-224); NHL 95 PC paints them in its fixed greys (spray 20-22, Cup 16-22), never a team colour. So
# those pixels leave the template's pieces and become line 0 pieces in the cartridge's own spray / Cup colours (white,
# ice blue, light grey; the Cup's greys), laid out with the rest in the player's 20 chars like the blood. The goalie's
# ready frames (539-562) get the same where the PC picture has a spray; a frame that doesn't fit keeps one layer.
ICE={0x16:1,0x15:2,0x14:3}    # PC 231 / 195 / 162 grey -> line 0 white, ice blue (216,252,252), light grey (216)
CUP={0x10:14,0x11:7,0x12:6,0x13:6,0x14:5,0x15:3,0x16:1}
RINKL={'ice':ICE,'cup':CUP}
def rinkkey(fr,px):
    if 217<=fr<=224 and np.isin(px,list(CUP)).any(): return 'cup'
    if (145<=fr<=160 or 535<=fr<=562) and np.isin(px,list(ICE)).sum()>=6: return 'ice'
    return None
def layer_of(key):
    """the frame's own-palette layer: (PC value -> slot, palette line bits) or None"""
    if key[0]=='x93b': return BLOOD,0x2000
    if key[0]=='pcr': return RINKL[key[2]],0x0000
    return None
def source(fr):
    """-> ('pic', key, (px,xo,yo)) or ('stock',)"""
    if fr in NONPLAYER: return ('stock',)
    if 845<=fr<=856: return ('pic',(x93key(633+fr-845),633+fr-845),X93[633+fr-845])
    if 857<=fr<=912: k=1072+fr-857; return ('pic',('pc',k),(PF[k],)+XY[k])
    if 353<=fr<=376 and fr in X93: return ('pic',(x93key(fr),fr),X93[fr])
    if fr in REUSE:
        s,m=REUSE[fr]
        if s in XG: return ('pic',('xg',s,m),mirror(XG[s]) if m else XG[s])
    if fr in XG: return ('pic',('xg',fr,0),XG[fr])
    if 641<=fr<=652 and fr in X94: return ('pic',('x94',fr),X94[fr])   # 94G's no-blood injury frames: their own art in PC colours (X94G.PPV), not 95 PC 632-643
    p=pc_frame(fr)
    if fr==290: p=926                                                # 94G 290 matches 95 PC 926, not 289 (the slot's frame)
    if p>=0 and p in PF:
        rk=None if os.environ.get('PCS_RINKLAYER','1')=='0' else rinkkey(fr,PF[p])
        return ('pic',('pcr',p,rk) if rk else ('pc',p),(PF[p],)+XY[p])
    if fr in X94: return ('pic',('x94',fr),X94[fr])
    return ('stock',)
def layout_blood(px,xo,yo,noshadow=False,layer=BLOOD):
    """a layout for the picture with its blood (or its rink-coloured layer) in pieces of its own: (.., Rc, noshadow, Rb),
    all within 20 chars"""
    b=np.isin(px,list(layer)); m=(px!=0xFF)&~b
    if noshadow:
        for v in SH: m&=(px!=v)
    h,w=m.shape; best=None
    for sy in range(8):
        for sx in range(8):
            H=(h+sy+7)//8; W=(w+sx+7)//8
            g=np.zeros((H*8,W*8),bool); g[sy:sy+h,sx:sx+w]=m
            gb=np.zeros((H*8,W*8),bool); gb[sy:sy+h,sx:sx+w]=b
            tm=g.reshape(H,8,W,8).any(axis=(1,3)); tb=gb.reshape(H,8,W,8).any(axis=(1,3))
            for lam in (0.25,0.5,1.0,2.0,4.0):
                Rc=cover(tm,lam)
                for lb in (0.25,0.5,1.0,2.0,4.0):
                    Rb=cover(tb,lb)
                    nt=sum(r[2]*r[3] for r in Rc+Rb)
                    if nt<=20 and len(Rc)+len(Rb)<=MAXPB:
                        k=(nt,len(Rc)+len(Rb))
                        if best is None or k<best[0]: best=(k,(sx,sy,Rc,Rb))
    if best is None: return None
    sx,sy,Rc,Rb=best[1]
    return (-xo-sx,-yo-sy,sx,sy,Rc,noshadow,Rb)
def layout_px(px,xo,yo,noshadow=False):
    m=(px!=0xFF)
    if noshadow:
        for v in SH: m&=(px!=v)
    h,w=m.shape; best=None
    for sy in range(8):
        for sx in range(8):
            H=(h+sy+7)//8; W=(w+sx+7)//8
            g=np.zeros((H*8,W*8),bool); g[sy:sy+h,sx:sx+w]=m
            tm=g.reshape(H,8,W,8).any(axis=(1,3))
            for lam in (0.25,0.5,1.0,2.0,4.0):
                Rc=cover(tm,lam); nt=sum(r[2]*r[3] for r in Rc)
                if nt<=20 and len(Rc)<=MAXP:
                    k=(nt,len(Rc))
                    if best is None or k<best[0]: best=(k,(sx,sy,Rc))
    if best is None: return None
    sx,sy,Rc=best[1]
    return (-xo-sx,-yo-sy,sx,sy,Rc,noshadow)
def lost_px(px,L,chips):
    """pixels a layout leaves out of picture px: shadow outside its pieces, the chips (if not in its layer), the crest
    (no room when the pieces take all 20 chars)"""
    gx,gy,sx,sy,Rc,nosh=L[:6]; R=Rc+(L[6] if len(L)>6 else [])
    cov=set((tx+i,ty+j) for tx,ty,w,h in R for i in range(w) for j in range(h)); n=0
    if nosh:
        ys,xs=np.nonzero(np.isin(px,list(SH))); n+=sum((( x+sx)//8,(y+sy)//8) not in cov for y,x in zip(ys,xs))
    if not chips: n+=int((px==0x59).sum())
    if sum(r[2]*r[3] for r in R)>=20: n+=int(np.isin(px,[v for v in range(0xC0,0xF5) if (v&15)<5]).sum())
    return n
LC=os.environ.get("LC",paths.work("layout4_%s.pkl"%MAXP))   # (layout4: the chips in the blood layer, 2026-12-20)
LAY=pickle.load(open(LC,'rb')) if os.path.exists(LC) else {}
SRC={}
for fr in range(1,NFX):
    s=source(fr); SRC[fr]=s
    if s[0]=='pic' and s[1] not in LAY:
        px,xo,yo=s[2]; ly=layer_of(s[1])
        lay=(lambda *a: layout_blood(*a,layer=ly[0])) if ly else layout_px
        LAY[s[1]]=lay(px,xo,yo) or lay(px,xo,yo,True)
        if ly and 0x59 in ly[0] and (px==0x59).any():
            # the chips cost room: lay the picture out without them too (chips clear, as before 2026-12-20) and keep the
            # layout that leaves the fewest pixels out (shadow outside the pieces, chips, a crest with no room)
            nb={k:v for k,v in ly[0].items() if k!=0x59}; p0=np.where(px==0x59,0xFF,px).astype(np.uint8)
            alt=layout_blood(p0,xo,yo,layer=nb) or layout_blood(p0,xo,yo,True,layer=nb)
            if LAY[s[1]] is None or (alt is not None and lost_px(px,alt,False)<lost_px(px,LAY[s[1]],True)): LAY[s[1]]=alt
    if s[0]=='pic' and s[1][0]=='pcr' and LAY[s[1]] is None:   # no room for the layer: the picture as one layer
        print('frame',fr,'rink layer does not fit: one layer'); s=SRC[fr]=('pic',('pc',s[1][1]),s[2])
        if s[1] not in LAY: LAY[s[1]]=layout_px(*s[2]) or layout_px(*s[2],True)
pickle.dump(LAY,open(LC,'wb'))
cnt=collections.Counter(s[1][0] if s[0]=='pic' else 'stock' for s in SRC.values())
nofit=[fr for fr,s in SRC.items() if s[0]=='pic' and LAY[s[1]] is None]
print('sources',dict(cnt),'no fit',nofit)
# ---- templates
os.makedirs(paths.WORK,exist_ok=True); os.chdir(paths.WORK); SET=os.environ.get('PCS_SET','93-94')
G=pickle.load(open('groups4.pkl','rb'))
R=pickle.load(open('fallback2_1.6.pkl','rb'))[SET]
JS=load_set(SET); classify(JS); by={j['name']:j for j in JS}
exec(open(paths.here('gen2.py')).read().split("TEAMS=")[0].split("by={j['name']:j for j in JS}")[1])   # IW, assign
exec(open(paths.here('setcfg.py')).read())   # SET, TEAMS, stockpal
_stockpal=stockpal
COLS=[R['names'].index(f'{t} {sd}') for t in TEAMS for sd in ('home','away')]
E=R['E']; EY=R.get('EY',E); NBASE=int(os.environ.get('PCS_NBASE','7')); base=list(R['chosen'])[:NBASE]
CHO=json.load(open(os.environ['PCS_CHOICES']))['choices'] if os.environ.get('PCS_CHOICES') else {}
_CJ=json.load(open(os.environ['PCS_CHOICES'])) if os.environ.get('PCS_CHOICES') else {}
# the league's own picks (Studio's Cartridge jerseys tab, PCS_ROSTERS/pcsprites.csv: team,jersey,base_template,ssf2_template):
# a jersey's fallback on a plain cartridge (base_template) and with the SSF2 banks (ssf2_template: any of the base AND the
# SSF2 templates, Abdul 2026-12-09); they win over PCS_CHOICES. A pick that is not one of the ROM's templates is ignored.
CHO2={}
_psv=os.path.join(os.environ.get('PCS_ROSTERS',''),'pcsprites.csv')
if os.environ.get('PCS_ROSTERS') and os.path.exists(_psv):
    import csv as _csv
    for _r in _csv.DictReader(open(_psv,encoding='latin1')):
        _n=(_r.get('team') or '').strip()+' '+(_r.get('jersey') or '').strip()
        if (_r.get('base_template') or '').strip(): CHO[_n]=_r['base_template'].strip()
        if (_r.get('ssf2_template') or '').strip(): CHO2[_n]=_r['ssf2_template'].strip()
    print('pcsprites.csv picks:',len(CHO),'base,',len(CHO2),'ssf2')
def _pick(names,want):
    w=want.lower(); return next((k for k,n in enumerate(names) if n.lower()==w),None)
if _CJ.get('base'): base=[[n[0] for n,_ in R['T']].index(b) for b in _CJ['base']]   # Abdul's 2-base picker (current set)
extra=[]
while len(extra)<NEXTRA:
    best=None
    for t in range(len(R['T'])):
        if t in base or t in extra: continue
        e=E[base+extra+[t]][:,COLS].min(0); k=(round(float(e.max()),1),float(e.mean()))
        if best is None or k<best[0]: best=(k,t)
    if best is None: break
    extra.append(best[1]); print('ssf2 +',R['T'][best[1]][0],'worst %.1f mean %.2f'%best[0])
def hungarian(C):
    n=len(C); INF=float('inf'); u=[0]*(n+1); v=[0]*(n+1); p=[0]*(n+1); way=[0]*(n+1)
    for i in range(1,n+1):
        p[0]=i; j0=0; minv=[INF]*(n+1); used=[False]*(n+1)
        while True:
            used[j0]=True; i0=p[j0]; d=INF; j1=0
            for j in range(1,n+1):
                if not used[j]:
                    cur=C[i0-1][j-1]-u[i0]-v[j]
                    if cur<minv[j]: minv[j]=cur; way[j]=j0
                    if minv[j]<d: d=minv[j]; j1=j
            for j in range(n+1):
                if used[j]: u[p[j]]+=d; v[j]-=d
                else: minv[j]-=d
            j0=j1
            if p[j0]==0: break
        while True:
            j1=way[j0]; p[j0]=p[j1]; j0=j1
            if j0==0: break
    r=[0]*n
    for j in range(1,n+1): r[p[j]-1]=j-1
    return r
# Abdul 2026-12-07 8:58 AM: same colours, but each template's colours sit in the cartridge's slots (stick in 14, body
# 11-13, pants 3-5, trim 8-10) so stock-ordered art (face-off close-up, benches, box doors) needs no recolour table.
ROLE={0xA5:12,0xA6:11,0xA7:13,0xB1:3,0xB4:4,0xBE:5,0xBF:5}
def role_share(it_list,k):
    tot=sum(W[v] for v in it_list if isinstance(v,int)) or 1
    if k in (3,4,5,11,12,13): return sum(W[v] for v in it_list if isinstance(v,int) and ROLE.get(v)==k)/tot
    if k in (8,9,10): return sum(W[v] for v in it_list if isinstance(v,int) and v not in ROLE)/tot
    return 0.0
SLOTCOST={1:30,6:60,7:60,14:100}
def perm_of(P,names=None,lv=None,teamsides=None):
    cls=dict(zip(ITEMS,P)); order=[]
    for it in tiles.PRI:
        if cls[it] not in order: order.append(cls[it])
    perm=[0]*16; perm[1]=15; used={15}
    for it,slot in (('K',2),('BL',1),('SM',6),('SD',7)):
        o=2+order.index(cls[it])
        if perm[o]==0 and slot not in used: perm[o]=slot; used.add(slot)
    free=[s for s in (3,4,5,8,9,10,11,12,13,14,1,6,7) if s not in used]
    todo=[o for o in range(2,2+len(order)) if perm[o]==0]
    if os.environ.get('PCS_ALIGN','1')!='1' or names is None:
        for o in todo: perm[o]=free.pop(0)
        return perm,order,cls
    members=[o_ for o_ in range(len(order))]
    its={c:[it for it in ITEMS if cls[it]==c] for c in order}
    cols=[]
    for n in names:
        j=by[n]; a=assign(at_level(j,lv),P); cols.append((n,{c:a[its[c][0]] for c in order}))
    def stockof(n):
        t,sd=n.split(' '); return stockpal(t,sd)
    N=max(len(todo),len(free)); C=[[1e3]*N for _ in range(N)]
    for i,o in enumerate(todo):
        c=order[o-2]
        for jx,k in enumerate(free):
            dc=sum(dEl(g2rgb(stockof(n)[k]),tuple(int(x) for x in cc[c])) for n,cc in cols)/len(cols)
            C[i][jx]=float(os.environ.get('PCS_RW','80'))*(1-role_share(its[c],k))+dc+SLOTCOST.get(k,0)
    for i in range(len(todo),N):
        for jx,k in enumerate(free): C[i][jx]=0
    asg=hungarian(C)
    for i,o in enumerate(todo): perm[o]=free[asg[i]]
    return perm,order,cls
stockpal=_stockpal
def g2rgb(v): return ((v&15)//2*36,(v>>4&15)//2*36,(v>>8&15)//2*36)
# Abdul 2026-12-07 10:15 AM (option A): a template whose helmet mid shade shares a class with pants/stripes (not the
# body mid) while the light shade is elsewhere gives other teams two-colour helmets: split it out if a slot is free
def helmfix(P):
    P=list(P); iBF=ITEMS.index(0xBF); iBE=ITEMS.index(0xBE); iA6=ITEMS.index(0xA6)
    if P[iBE]!=P[iBF] and P[iBE]!=P[iA6] and len(set(P))<14 and sum(1 for q in P if q==P[iBE])>1: P[iBE]=max(P)+1
    return P
exec(open(paths.here('purify.py')).read())
TPL=[]
for t in base+extra:
    names,lv=R['T'][t]
    _keep=[names[0]]                         # Abdul 12-07 6 PM shades fitted per jersey: a stale group may no longer share 15 colours;
    for n in names[1:]:                      # members that no longer fit leave (they take their best other template)
        if len(set(meet([part_of(at_level(by[m],lv)) for m in _keep+[n]])))<=14: _keep.append(n)
    if len(_keep)<len(names): print('template',names[0],'drops',[n for n in names if n not in _keep])
    names=_keep; R['T'][t]=(names,lv)
    P=helmfix(purify(meet([part_of(at_level(by[n],lv)) for n in names]),ITEMS,[at_level(by[n],lv) for n in names],IW,dEl))   # Abdul 12-07: no slot shared by two shaded parts
    perm,order,cls=perm_of(P,names,lv)
    lut=np.array([perm[v] for v in tiles.index_lut(P)],np.uint8)
    print('template',names[0],'perm',perm[2:2+len(order)],'14 team' if 14 in perm[2:2+len(order)] else '14 stick'); TPL.append(dict(t=t,names=names,lv=lv,P=P,perm=perm,order=order,cls=cls,lut=lut))
# Each jersey's pick is checked on the template AS BUILT (Abdul 2026-12-14, Edmonton's away socks). fallback2's E/EY are
# measured on the templates' classes before purify/helmfix above, which can put parts into one slot (TBL away: the yoke,
# the bottom waist line and the socks share a slot). The yoke rule then moved EDM away onto TBL away for its blue yoke,
# and the shared slot painted its white socks blue on the ice. So a pick whose built template paints one of the big
# parts (body, pants, socks, helmet) in another colour family is dropped for the best EY template that shows them all
# right; every other pick stays as it was (Abdul checked them row by row on the anthem skater).
_fb={**globals()}
exec(open(paths.here('fallback2.py')).read().split("IW=collections.Counter()",1)[1].split("def err(",1)[0].join(["IW=collections.Counter()",""]), _fb)
BIG=(0xA5,0xB4,0xB5,0xBF); BIG_OFF=float(os.environ.get('PCS_BIG_OFF','25'))
_own={}; _bad={}
def big_wrong(k,i):
    """the big parts jersey R['names'][i] shows in a wrong colour on TPL[k] with the template's final classes"""
    if (k,i) not in _bad:
        n=R['names'][i]; T=TPL[k]
        if n in T['names']: _bad[(k,i)]=[]
        else:
            if n not in _own: _own[n]=at_level(by[n],level([by[n]])[0])
            cJ=_own[n]; IWf=_fb['IW']; cls=collections.defaultdict(list)
            for it,q in zip(ITEMS,T['P']): cls[q].append(it)
            got={}
            for q,its in cls.items():
                best=min({cJ[x] for x in its},key=lambda c:sum(IWf[x]*dEl(c,cJ[x]) for x in its))
                for x in its: got[x]=best
            _bad[(k,i)]=[v for v in BIG if v in cJ and v in got and dEl(got[v],cJ[v])>BIG_OFF]
    return _bad[(k,i)]
def pick_ok(ks,i,k0):
    """k0 unless it paints a big part wrong and another of ks doesn't: then the lowest EY of those"""
    if not big_wrong(k0,i): return k0
    ok=[k for k in ks if not big_wrong(k,i)]
    if not ok: return k0
    return min(ok,key=lambda k:EY[(base+extra)[k],i])
def gpal(c): return (int(round(c[2]/36))*2<<8)|(int(round(c[1]/36))*2<<4)|(int(round(c[0]/36))*2)
stockpal=_stockpal
def g2rgb(v): return ((v&15)//2*36,(v>>4&15)//2*36,(v>>8&15)//2*36)
CV=[v for v in range(0xC0,0xF5) if (v&15)<5]
def jersey_pal(j,T,team,side,crest=None):
    # a jersey on another jersey's template takes that template's level too (flat stripes = its team colours' flats)
    cc=at_level(j,T['lv']) if (j['name'] in T['names'] or os.environ.get('PCS_GREYS','1')=='1') else at_level(j,level([j])[0])
    a=assign(cc,T['P']); pal=list(stockpal(team,side))
    used={0,15}
    for it in ITEMS: pal[T['perm'][2+T['order'].index(T['cls'][it])]]=gpal(a[it]); used.add(T['perm'][2+T['order'].index(T['cls'][it])])
    # spare slots: the crest colours shown worst (cells x distance to the nearest entry)
    want=collections.Counter(gpal(j['col'][v]) for v in CV)
    if 14 not in used and os.environ.get('PCS_ALIGN','1')=='1': used.add(14)   # keeps the cartridge's stick/wood brown
    spare=[q for q in range(1,15) if q not in used]
    for q in spare:
        have=[pal[u] for u in range(1,15) if u in used]
        gain={c:n*min(dEl(g2rgb(c),g2rgb(h)) for h in have) for c,n in want.items()}
        c=max(gain,key=gain.get)
        if gain[c]<=0: break
        pal[q]=c; used.add(q)
    clut=[0]+[min(sorted(used-{0,15}),key=lambda q:dEl(g2rgb(gpal(j['col'][v])),g2rgb(pal[q]))) for v in CV]
    return pal,clut+[0]*(32-len(clut))
# Abdul 2026-12-07 8:13 AM (LA away stripes should be white-grey-white): two greys of different lightness are two team
# colours (white and silver), not one shaded family. Only the palettes use this; the templates' part classes stay as grouped.
import fam as _F, sub2 as _S2
_lab=lambda c: lab(np.asarray(c,float))
def _same(a,c):
    if dEl(a,c)>=28: return False
    if max(a)-min(a)<24 and max(c)-min(c)<24 and abs(float(_lab(a)[0])-float(_lab(c)[0]))>=15: return False
    return True
def _families(j):
    fd,lb=_S2.flatdef_pc(j); cols=[]; famof={}
    for p in sorted(fd,key=lambda p:-sum(W[v] for v in j['lay'][p])):
        c=fd[p]; hit=next((i for i,(rep,_) in enumerate(cols) if _same(rep,c)),None)
        if hit is None: cols.append((c,p)); hit=len(cols)-1
        famof[p]=hit
    return {p:g3(cols[famof[p]][0]) for p in fd},lb,famof
_tf=_F.team_flat
def _team_flat(j):
    t=_tf(j); fd,lb,fam=_F.families(j)
    for p in t:      # a grey/white team colour stays the shade the PC paints it (white stays white)
        if p in fd and max(fd[p])-min(fd[p])<24: t[p]=fd[p]
    return t
if os.environ.get('PCS_GREYS','1')=='1': _F.families=_F.fitwrap(_families); _F.team_flat=_team_flat

# Abdul 9:15 AM: pants/helmet looked corrupt where a cartridge slot holds no pants/body colour in the template (a spare
# with a crest colour, or a trim class). Per template: stock slot -> the template slot of the same role (pcsfold.bin).
BODYV={0xA5,0xA6,0xA7}; PANTV={0xB1,0xB4,0xBE,0xBF}
def fold_of(T):
    cls,perm,order=T['cls'],T['perm'],T['order']
    sl=lambda it: perm[2+order.index(cls[it])]
    at={}
    for it in ITEMS: at.setdefault(sl(it),set()).add(it)
    stripes=collections.Counter()
    for it in ITEMS:
        if isinstance(it,int) and it not in BODYV|PANTV: stripes[sl(it)]+=W[it]
    main=max(stripes,key=stripes.get) if stripes else sl(0xA6)
    f=list(range(16))
    for k in (3,4,5):
        if not (at.get(k,set())&PANTV): f[k]={3:sl(0xB1),4:sl(0xB4),5:sl(0xB4)}[k]
    for k in (11,12,13):
        if not (at.get(k,set())&BODYV): f[k]={11:sl(0xA6),12:sl(0xA5),13:sl(0xA7)}[k]
    for k in (8,9,10):
        if not any(isinstance(it,int) and it not in BODYV|PANTV for it in at.get(k,set())): f[k]=main
    if 14 in at: f[14]=sl('ST')
    return f
for T in TPL: T['fold']=fold_of(T)
JREC={}
for team in TEAMS:
    for side in ('home','away'):
        j=by[f'{team} {side}']; i=R['names'].index(j['name'])
        bi=min(range(len(base)),key=lambda k:EY[base[k],i]); bi=pick_ok(list(range(len(base))),i,bi)
        if j['name'] in CHO and _pick([TPL[k]['names'][0] for k in range(len(base))],CHO[j['name']]) is not None: bi=_pick([TPL[k]['names'][0] for k in range(len(base))],CHO[j['name']])   # Abdul's picker choice
        ei=min(range(len(base)+len(extra)),key=lambda k:EY[(base+extra)[k],i]); ei=pick_ok(list(range(len(base)+len(extra))),i,ei)
        if j['name'] in CHO2 and _pick([TPL[k]['names'][0] for k in range(len(base)+len(extra))],CHO2[j['name']]) is not None: ei=_pick([TPL[k]['names'][0] for k in range(len(base)+len(extra))],CHO2[j['name']])
        pb,cb=jersey_pal(j,TPL[bi],team,side); pf,cf=jersey_pal(j,TPL[ei],team,side)
        JREC[(team,side)]=dict(base=bi,full=ei if ei>=len(base) else -1,pb=pb,pf=pf,cb=cb,cf=cf,
            eb=float(E[base[bi],i]),ef=float(E[(base+extra)[ei],i]))
# Abdul 2026-12-08 6:13 AM: the ROM's jersey selector. Each team's alternates after all home/away jerseys, each on the
# template Abdul picked for it (else the nearest), its palette from the team's home palette for the slots it leaves alone
ALTS={}
for team in TEAMS:
    ALTS[team]=sorted([j['name'].split(' ')[1] for j in JS if j['name'].startswith(team+' alt')],key=lambda a:int(a[3:]))
    for alt in ALTS[team]:
        j=by[f'{team} {alt}']; i=R['names'].index(j['name'])
        bi=min(range(len(base)),key=lambda k:EY[base[k],i]); bi=pick_ok(list(range(len(base))),i,bi)
        if j['name'] in CHO and _pick([TPL[k]['names'][0] for k in range(len(base))],CHO[j['name']]) is not None: bi=_pick([TPL[k]['names'][0] for k in range(len(base))],CHO[j['name']])   # Abdul's picker choice
        ei=min(range(len(base)+len(extra)),key=lambda k:EY[(base+extra)[k],i]); ei=pick_ok(list(range(len(base)+len(extra))),i,ei)
        if j['name'] in CHO2 and _pick([TPL[k]['names'][0] for k in range(len(base)+len(extra))],CHO2[j['name']]) is not None: ei=_pick([TPL[k]['names'][0] for k in range(len(base)+len(extra))],CHO2[j['name']])
        pb,cb=jersey_pal(j,TPL[bi],team,'home'); pf,cf=jersey_pal(j,TPL[ei],team,'home')
        JREC[(team,alt)]=dict(base=bi,full=ei if ei>=len(base) else -1,pb=pb,pf=pf,cb=cb,cf=cf,
            eb=float(E[base[bi],i]),ef=float(E[(base+extra)[ei],i]))
KEYS=[(t,s) for t in TEAMS for s in ('home','away')]+[(t,a) for t in TEAMS for a in ALTS[t]]
for k,T in enumerate(TPL):
    users=[(kk,v['pb'] if v['base']==k else v['pf']) for kk,v in JREC.items() if kk[1] in ('home','away') and (v['base']==k or v['full']==k)]
    m=[0]*16
    for s in range(1,16):
        if s==15: m[s]=15; continue
        m[s]=min(range(1,15),key=lambda q:sum(dEl(g2rgb(stockpal(*kk)[s]),g2rgb(p[q])) for kk,p in users)) if users else s
    T['remap']=m
SZ=lambda s:(((s>>2)&3)+1,(s&3)+1)
class Pool:
    def __init__(s,start): s.t=[b'\0'*32]*start; s.ix={}
    def put(s,b):
        if b in s.ix: return s.ix[b]
        n=len(b)//32
        if (len(s.t)*32)//0x20000 != ((len(s.t)+n)*32-1)//0x20000:
            while (len(s.t)*32)%0x20000: s.t.append(b'\0'*32)
        k=len(s.t); s.ix[b]=k; s.t+= [b[i*32:i*32+32] for i in range(n)]; return k
PCACHE={}
CREST={}; CMAPS=[]
def crest_of(fr):
    if fr in CREST: return CREST[fr]
    r=None; s_=SRC[fr]
    if s_[0]=='pic' and LAY[s_[1]] is not None:
        px,xo,yo=s_[2]; gx,gy,sx,sy,Rc,nosh=LAY[s_[1]][:6]; Rc=Rc+(LAY[s_[1]][6] if len(LAY[s_[1]])>6 else [])
        m=np.isin(px,CV)
        # (the room left in the player's 20 chars by the pieces the frame is drawn with: its own layout, or the 93/94
        # layout it is drawn with since 2026-12-17, which can be leaner: before 2026-12-20 those frames were checked
        # against their own layout and lost the crest though it fitted)
        lay=ORIGLAY.get(fr)
        if lay is not None: used={k for _,_,k,*_ in split_px(fr,lay)[0]}; lay=[q for k,q in enumerate(lay) if k in used]
        nt=sum(q[2]*q[3] for q in lay) if lay is not None else sum(q[2]*q[3] for q in Rc)
        np_=len(lay) if lay is not None else len(Rc)
        if m.any() and nt<20 and np_<8:
            ys,xs=np.nonzero(m); r0,c0=ys.min(),xs.min()
            cm=bytearray(64)
            for y_,x_ in zip(ys,xs):
                if y_-r0<8 and x_-c0<8: v=int(px[y_,x_]); cm[(y_-r0)*8+(x_-c0)]=((v-0xC0)>>4)*5+(v&15)+1
            cm=bytes(cm)
            if cm not in CMAPS: CMAPS.append(cm)
            r=(gx+sx+int(c0),gy+sy+int(r0),CMAPS.index(cm))
    CREST[fr]=r; return r
# NHLPA 93's gloves on the ice (SPFgloves 353, the fight mod's glovestruct): its own frame has 6 pieces in 5 tiles (one
# glove tile 4 times, one 4x1 stick tile twice, flipped), and glovestruct has room for just those 5 chars. So the PC-colour
# picture (X93G, same place) is cut into that glove and that stick and laid out as 93's frame: (x, y, piece, flips)
GLOVES93=[(-33,-9,0,0),(-37,0,0,0x800),(47,-1,0,0x800),(32,5,0,0),(-45,6,1,0),(13,0,1,0x800)]
def gloves_entries(T,pool):
    px,xo,yo=SRC[353][2]; idx=T['lut'][px]
    cut=lambda x,y,w:idx[y+yo:y+yo+8,x+xo:x+xo+w*8]   # (the unflipped glove at -33,-9 and stick at -45,6)
    pieces=[(pool.put(tilebytes(cut(-33,-9,1))),0),(pool.put(b''.join(tilebytes(cut(-45,6,4)[:,c*8:c*8+8]) for c in range(4))),0xC)]
    return [(x,y,pieces[k][0],0x4000|f|pieces[k][1]) for x,y,k,f in GLOVES93]
# The original games' own piece split (Abdul 2026-12-20: "if what we're putting out there has more sprites or more tiles
# per frame than what's in the original ROM, we need to go back and ... split up the tiles and sprites like the original
# ROM"; and a frame must lose no pixel: no shadow, no ice chips). Pieces (x, y, w, h tiles, palette line), anchor coords.
# NHLPA 93's frames (fights 353-376, bleeding 845-856 = 93's 633-644), from NHLPA 93 v1.0 / Rev A, the revision X93G.PPV
# is drawn from (Rev B's frames 633 on are one frame later). 93 draws the ice chips as a line 0 piece (the rink's light
# grey); before 2026-12-20 those were left out, and two layouts (847, 853, and N93LAYOUT 852/855) were taken from Rev B.
ORIG93={
  353:[(-33, -9, 1, 1, 2), (-37, 0, 1, 1, 2), (47, -1, 1, 1, 2), (32, 5, 1, 1, 2), (-45, 6, 4, 1, 2), (13, 0, 4, 1, 2)],
  354:[(-9, -30, 2, 4, 2), (7, -30, 1, 1, 2), (-17, -6, 1, 1, 2), (-6, 2, 1, 1, 2)],
  355:[(-11, -22, 2, 4, 2), (5, 3, 1, 1, 2), (13, 1, 1, 1, 2), (-19, -11, 1, 1, 2), (-3, -30, 1, 1, 2)],
  356:[(-8, -31, 2, 4, 2), (-8, 1, 2, 1, 2)],
  357:[(-10, -29, 2, 4, 2), (6, -5, 1, 1, 2), (6, -23, 1, 1, 2), (-7, 3, 1, 1, 2)],
  358:[(-8, -29, 2, 4, 2), (-16, -5, 1, 1, 2), (8, -5, 1, 1, 2), (8, -23, 1, 1, 2)],
  359:[(-12, -3, 3, 1, 2), (-12, -27, 2, 3, 2), (-4, -35, 1, 1, 2), (4, -24, 2, 1, 2)],
  360:[(-8, -4, 3, 1, 2), (-9, -28, 2, 3, 2), (7, -28, 1, 1, 2), (-1, -36, 1, 1, 2)],
  361:[(-5, -30, 2, 4, 2), (-13, -6, 1, 1, 2), (-7, 2, 2, 1, 2)],
  362:[(-5, -24, 2, 4, 2), (-2, -32, 1, 1, 2), (-13, -8, 1, 2, 2)],
  363:[(-10, 0, 3, 1, 2), (-10, -16, 2, 2, 2), (-9, -24, 3, 1, 2), (-1, -32, 1, 1, 2)],
  364:[(-8, -27, 2, 4, 2), (-16, -3, 1, 1, 2), (8, -3, 1, 1, 2), (-16, -27, 1, 1, 2), (0, -35, 1, 1, 2), (8, -21, 1, 1, 2)],
  365:[(7, -3, 1, 1, 2), (-9, -11, 2, 2, 2), (-2, -26, 2, 2, 2), (14, -26, 1, 1, 2), (4, -34, 2, 1, 2)],
  366:[(-9, -9, 2, 2, 2), (7, -1, 1, 1, 2), (-2, -25, 2, 2, 2), (3, -33, 1, 1, 2)],
  367:[(-6, -30, 2, 3, 2), (-10, -6, 2, 1, 2)],
  368:[(-9, -29, 2, 4, 2), (7, -23, 1, 1, 2), (7, -7, 1, 1, 2)],
  369:[(-11, -5, 3, 1, 2), (6, -13, 1, 1, 2), (-10, -29, 2, 3, 2), (-18, -27, 1, 1, 2)],
  370:[(-14, -12, 4, 2, 2), (-13, -20, 2, 1, 2), (-13, -28, 1, 1, 2)],
  371:[(-23, -9, 1, 1, 1), (-20, -12, 4, 2, 2), (12, -12, 1, 1, 2), (-20, -20, 1, 1, 2)],
  372:[(-26, -8, 2, 1, 1), (6, 0, 1, 1, 0), (-17, -11, 4, 2, 2), (-25, -11, 1, 1, 2), (-17, -19, 1, 1, 2)],
  373:[(-25, -8, 2, 1, 1), (14, -12, 1, 1, 0), (-17, -12, 4, 2, 2), (-25, -12, 1, 1, 2), (-25, -20, 2, 1, 2)],
  374:[(-25, -8, 2, 1, 1), (-20, -13, 4, 2, 2), (12, -13, 1, 1, 2), (-20, -21, 1, 1, 2)],
  375:[(-25, -8, 2, 1, 1), (6, -1, 1, 1, 0), (-17, -12, 4, 2, 2), (-25, -12, 1, 1, 2), (-17, -20, 1, 1, 2)],
  376:[(-25, -8, 2, 1, 1), (14, -12, 1, 1, 0), (-17, -12, 4, 2, 2), (-25, -12, 1, 1, 2), (-25, -20, 2, 1, 2)],
  845:[(0, 3, 1, 1, 1), (3, 13, 1, 2, 2), (-2, 25, 1, 1, 2), (-12, -18, 3, 4, 2)],
  846:[(-8, 5, 2, 1, 1), (8, -18, 1, 1, 0), (-11, -17, 3, 4, 2), (3, 13, 1, 2, 2), (-13, 5, 1, 1, 1), (-2, 25, 1, 1, 2)],
  847:[(-17, -22, 1, 1, 0), (-11, 6, 3, 1, 1), (3, 13, 1, 2, 2), (-10, -18, 3, 4, 2), (-2, 25, 1, 1, 2), (-18, 5, 1, 1, 2)],
  848:[(-17, -22, 1, 1, 0), (3, 13, 1, 2, 2), (-11, 6, 3, 1, 1), (-2, 25, 1, 1, 2), (-12, -18, 3, 4, 2)],
  849:[(8, -18, 1, 1, 0), (-2, 25, 1, 1, 2), (-11, 6, 3, 1, 1), (-11, -17, 3, 4, 2), (-13, 5, 1, 1, 1), (3, 13, 1, 2, 2)],
  850:[(-17, -22, 1, 1, 0), (-11, 6, 3, 1, 1), (-10, -18, 3, 4, 2), (-18, 5, 1, 1, 2), (3, 13, 1, 2, 2), (-2, 25, 1, 1, 2)],
  851:[(-2, -16, 1, 1, 1), (-10, -30, 2, 1, 2), (-10, -22, 1, 1, 2), (-12, -14, 3, 4, 2)],
  852:[(-6, -16, 2, 1, 1), (-18, 3, 1, 1, 0), (-10, -30, 2, 1, 2), (-10, -22, 1, 1, 2), (-12, -14, 3, 4, 2)],
  853:[(-3, -16, 2, 1, 1), (10, 6, 1, 1, 0), (-10, -30, 2, 1, 2), (-10, -22, 1, 1, 2), (-12, -14, 3, 4, 2)],
  854:[(-3, -16, 2, 1, 1), (-10, -30, 2, 1, 2), (-10, -22, 1, 1, 2), (-12, -14, 3, 4, 2)],
  855:[(-3, -16, 2, 1, 1), (-18, 3, 1, 1, 0), (-10, -30, 2, 1, 2), (-10, -22, 1, 1, 2), (-12, -14, 3, 4, 2)],
  856:[(-3, -19, 2, 2, 1), (10, 6, 1, 1, 0), (-10, -30, 2, 1, 2), (-10, -22, 1, 1, 2), (-12, -14, 3, 4, 2)],
}
def orig_layout(fr):
    """the original game's pieces for frame fr: NHLPA 93's for its exclusive frames, else NHL 94's (frameSprData)"""
    if fr in ORIG93: return ORIG93[fr]
    if fr>=845: return None
    return [(x,y)+SZ(a&0xff)+((a>>13)&3,) for x,y,t,a in stock_pieces(fr)]
def px_lines(fr,v):
    """palette line(s) a picture value is drawn in, first choice first, with its colour slot: ice chips (89) in line 0
    light grey (the rink's, as 93 draws them), else line 1 light grey; blood line 1; the rink layer (spray, Cup) line 0;
    the rest (shadow too) the template's line 2. [] = clear"""
    k=SRC[fr][1]
    if v==0x59: return [(0,3),(1,1)]
    if k[0]=='x93b' and v in BLOOD: return [(1,BLOOD[v])]
    if k[0]=='pcr' and v in RINKL[k[2]]: return [(0,RINKL[k[2]][v])]
    if tiles.LUTI[v] is None: return []
    # (a black or light grey pixel no line 2 piece covers, inside one of the original's line 1 pieces: that line's black
    # (slot 7) or light grey (slot 1), as 93's own pieces draw them; 846 and 849's 5 px edge, 2026-12-20)
    if v in (0x00,0x0F): return [(2,None),(1,7)]
    if v in (0x14,0x15,0x16): return [(2,None),(1,1)]
    return [(2,None)]
def split_px(fr,lay):
    """each drawn pixel of frame fr's picture -> (piece index in lay, line, slot or None, anchor x, y); and the pixels no
    piece of the right line covers. A pixel goes to the first (top) piece of its line whose rectangle covers it."""
    px,xo,yo=SRC[fr][2]; ys,xs=np.nonzero(px!=0xFF); got=[]; left=[]
    for y,x in zip(ys,xs):
        ax,ay=int(x)-xo,int(y)-yo; hit=None
        for ln,slot in px_lines(fr,int(px[y,x])):
            for k,(X,Y,w,h,pl) in enumerate(lay):
                if pl==ln and X<=ax<X+w*8 and Y<=ay<Y+h*8: hit=(k,ln,slot,ax,ay); break
            if hit: break
        if hit: got.append((int(y),int(x))+hit)
        elif px_lines(fr,int(px[y,x])): left.append((ax,ay))
    return got,left
ORIGLAY={
  560:[(-10, -27, 1, 4, 2), (-2, -27, 1, 4, 2), (-18, -16, 1, 1, 2)],   # 94G 560: 3p/10t -> 3p/9t
  562:[(-10, -27, 1, 4, 2), (-2, -27, 1, 4, 2), (-18, -17, 1, 1, 2)],   # 94G 562: 3p/10t -> 3p/9t
  662:[(2, -26, 1, 1, 2), (-9, -18, 3, 3, 2)],   # 94G 662: 3p/10t -> 2p/10t
  664:[(-3, -24, 1, 1, 2), (-11, -17, 3, 3, 2), (-19, -19, 1, 1, 2)],   # 94G 664: 3p/12t -> 3p/11t
  675:[(-4, -30, 1, 1, 2), (-7, -22, 3, 3, 2), (11, -30, 1, 1, 2)],   # 94G 675: 4p/11t -> 3p/11t
  677:[(-1, -29, 1, 1, 2), (-14, -21, 3, 3, 2), (10, -19, 1, 1, 2)],   # 94G 677: 3p/12t -> 3p/11t
  691:[(-11, -21, 3, 3, 2), (-19, -13, 1, 3, 2)],   # 94G 691: 3p/12t -> 2p/12t
  693:[(-3, -25, 1, 1, 2), (-9, -17, 3, 3, 2), (15, 0, 2, 1, 2)],   # 94G 693: 3p/13t -> 3p/12t
  694:[(-11, -26, 1, 1, 2), (-14, -18, 3, 3, 2)],   # 94G 694: 2p/11t -> 2p/10t
  702:[(-4, -32, 1, 1, 2), (-10, -24, 2, 4, 2), (6, -26, 1, 1, 2)],   # 94G 702: 3p/11t -> 3p/10t
  706:[(-8, -28, 2, 4, 2), (8, -27, 1, 1, 2), (3, -43, 1, 2, 2)],   # 94G 706: 3p/12t -> 3p/11t
  709:[(-7, -29, 2, 4, 2), (9, -20, 1, 1, 2), (-15, -23, 1, 1, 2)],   # 94G 709: 4p/11t -> 3p/10t
  732:[(-6, -29, 1, 4, 2), (2, -22, 1, 4, 2)],   # 94G 732: 2p/9t -> 2p/8t
  748:[(-13, -19, 3, 3, 2), (-16, -7, 1, 2, 2)],   # 94G 748: 3p/12t -> 2p/11t
  749:[(-11, -10, 3, 3, 2), (4, 19, 1, 1, 2), (-4, 14, 1, 1, 2)],   # 94G 749: 3p/12t -> 3p/11t
  764:[(-11, -20, 3, 3, 2), (1, 4, 1, 2, 2)],   # 94G 764: 3p/12t -> 2p/11t
  765:[(-11, -15, 3, 3, 2), (4, 14, 1, 1, 2), (-4, 9, 1, 1, 2)],   # 94G 765: 3p/12t -> 3p/11t
  769:[(-12, -20, 2, 3, 2), (-20, -17, 1, 3, 2), (-36, -18, 2, 1, 2)],   # 94G 769: 3p/12t -> 3p/11t
  772:[(-9, -26, 2, 4, 2), (-17, -20, 1, 1, 2), (-17, -30, 1, 1, 2)],   # 94G 772: 4p/10t -> 3p/10t
  779:[(-18, -25, 4, 1, 2), (-10, -17, 2, 3, 2), (-31, -11, 3, 1, 2)],   # 94G 779: 4p/15t -> 3p/13t
  780:[(-13, -21, 3, 1, 2), (-8, -13, 2, 3, 2), (-32, -13, 3, 1, 2)],   # 94G 780: 4p/13t -> 3p/12t
  781:[(-14, -14, 3, 3, 2), (-38, -2, 3, 1, 2)],   # 94G 781: 3p/14t -> 2p/12t
  785:[(-11, -18, 3, 1, 2), (-12, -10, 4, 2, 2), (-36, -4, 3, 1, 2)],   # 94G 785: 4p/16t -> 3p/14t
  791:[(-9, -34, 1, 1, 2), (-8, -26, 2, 4, 2), (3, -31, 2, 1, 2)],   # 94G 791: 3p/12t -> 3p/11t
  796:[(-12, -20, 3, 3, 2), (0, 4, 1, 2, 2)],   # 94G 796: 3p/12t -> 2p/11t
  797:[(-11, -15, 3, 3, 2), (4, 14, 1, 1, 2), (-4, 9, 1, 1, 2)],   # 94G 797: 3p/12t -> 3p/11t
  801:[(-12, -19, 2, 3, 2), (-20, -16, 1, 3, 2), (-36, -17, 2, 1, 2)],   # 94G 801: 3p/12t -> 3p/11t
  803:[(-25, -28, 3, 3, 2), (-13, -4, 3, 1, 2), (-1, -16, 1, 1, 2)],   # 94G 803: 3p/15t -> 3p/13t
  808:[(-31, -11, 1, 1, 2), (-23, -24, 1, 2, 2), (-15, -25, 2, 2, 2), (-7, -12, 2, 2, 2)],   # 94G 808: 4p/13t -> 4p/11t
  810:[(-25, -24, 4, 2, 2), (7, -22, 1, 1, 2), (-15, -8, 1, 1, 2)],   # 94G 810: 4p/11t -> 3p/10t
  811:[(1, -25, 1, 1, 2), (-7, -30, 1, 4, 2), (-23, -19, 2, 3, 2)],   # 94G 811: 4p/12t -> 3p/11t
  813:[(-15, -29, 1, 1, 2), (2, -28, 1, 1, 2), (-20, -21, 4, 2, 2)],   # 94G 813: 4p/11t -> 3p/10t
  815:[(-22, -29, 3, 3, 2), (-10, -5, 3, 1, 2), (2, -17, 1, 1, 2)],   # 94G 815: 3p/15t -> 3p/13t
  817:[(-1, -28, 3, 3, 2), (-13, -4, 3, 1, 2), (-9, -16, 1, 1, 2)],   # 94G 817: 3p/15t -> 3p/13t
  822:[(18, -11, 1, 1, 2), (10, -24, 1, 2, 2), (-6, -25, 2, 2, 2), (-14, -12, 2, 2, 2)],   # 94G 822: 4p/13t -> 4p/11t
  823:[(-6, -31, 3, 3, 2), (-18, -7, 3, 1, 2), (-14, -19, 1, 1, 2)],   # 94G 823: 3p/15t -> 3p/13t
  826:[(7, -31, 3, 1, 2), (0, -23, 2, 2, 2), (-16, -29, 2, 2, 2)],   # 94G 826: 4p/12t -> 3p/11t
  827:[(-14, -29, 1, 1, 2), (-6, -36, 1, 4, 2), (2, -21, 3, 2, 2)],   # 94G 827: 3p/12t -> 3p/11t
  829:[(-17, -32, 1, 2, 2), (-9, -25, 3, 2, 2), (10, -33, 2, 1, 2)],   # 94G 829: 3p/11t -> 3p/10t
  833:[(-4, -24, 4, 1, 2), (-11, -16, 4, 1, 2), (-13, -8, 3, 1, 2), (-2, 0, 3, 1, 2)],   # 94G 833: 4p/15t -> 4p/14t
}
# Every other frame drawn from a picture: the original's split wherever our layout has more pieces or tiles than the
# original frame, or leaves pixels out, and the original's split draws every pixel of the picture (2026-12-20). A frame
# whose picture is bigger than the original's pieces keeps its own layout (cutaudit.py lists them: over_original).
def ours_lost(fr):
    """pixels frame fr's own layout leaves out: no piece of its layer (blood, chips, rink colours: Rb) or of the body
    (Rc) covers them, or the templates have no colour for them"""
    s=SRC[fr]; px,xo,yo=s[2]; L=LAY[s[1]]; gx,gy,sx,sy,Rc,nosh=L[:6]; Rb=L[6] if len(L)>6 else []
    ly=layer_of(s[1]); lm=ly[0] if (ly and Rb) else {}
    cc=set((tx+i,ty+j) for tx,ty,w,h in Rc for i in range(w) for j in range(h))
    cb=set((tx+i,ty+j) for tx,ty,w,h in Rb for i in range(w) for j in range(h))
    n=0
    for y,x in zip(*np.nonzero(px!=0xFF)):
        v=int(px[y,x]); t=((x+sx)//8,(y+sy)//8)
        if v in lm: n+=t not in cb
        elif tiles.LUTI[v] is None: n+=v==0x59
        else: n+=t not in cc
    return n
ORIGLAY_AUTO=set()
for _fr in range(1,857):
    _s=SRC.get(_fr)
    if _fr==353 or _fr in ORIGLAY or not _s or _s[0]!='pic' or LAY.get(_s[1]) is None: continue
    _o=orig_layout(_fr)
    if not _o: continue
    _L=LAY[_s[1]]; _R=_L[4]+(_L[6] if len(_L)>6 else [])
    _over=len(_R)>len(_o) or sum(r[2]*r[3] for r in _R)>sum(q[2]*q[3] for q in _o)
    _lost=ours_lost(_fr)
    if not (_over or _lost): continue
    if split_px(_fr,_o)[1]: continue
    ORIGLAY[_fr]=_o; ORIGLAY_AUTO.add(_fr)
def trim_layout(fr,lay):
    """lay with each piece cut down to the 8 x 8 tiles its pixels use (the original's pieces can hold empty rows or
    columns of tiles for our picture) and empty pieces left out: the same split, never more tiles, room for the crest"""
    got,_=split_px(fr,lay); out=[]
    for k,(X,Y,w,h,pl) in enumerate(lay):
        pts=[(ax,ay) for _,_,kk,_,_,ax,ay in got if kk==k]
        if not pts: continue
        c0=min((ax-X)//8 for ax,_ in pts); c1=max((ax-X)//8 for ax,_ in pts); r0=min((ay-Y)//8 for _,ay in pts); r1=max((ay-Y)//8 for _,ay in pts)
        out.append((X+c0*8,Y+r0*8,c1-c0+1,r1-r0+1,pl))
    return out
for _fr in list(ORIGLAY):
    if SRC.get(_fr,('',))[0]=='pic' and LAY.get(SRC[_fr][1]) is not None:
        _t=trim_layout(_fr,ORIGLAY[_fr])
        if not split_px(_fr,_t)[1] and len(split_px(_fr,_t)[0])==len(split_px(_fr,ORIGLAY[_fr])[0]): ORIGLAY[_fr]=_t
def full_layout(fr,maxt,maxp):
    """our own layout of frame fr's whole picture (shadow and layer kept) in at most maxt tiles and maxp pieces, or None"""
    s=SRC[fr]; px,xo,yo=s[2]; ly=layer_of(s[1]); lm=ly[0] if ly else {}
    b=np.isin(px,list(lm)) if lm else np.zeros(px.shape,bool)
    m=(px!=0xFF)&~b&np.array([tiles.LUTI[int(v)] is not None for v in px.flat]).reshape(px.shape); h,w=m.shape; best=None
    for sy in range(8):
        for sx in range(8):
            H=(h+sy+7)//8; W=(w+sx+7)//8
            gm=np.zeros((H*8,W*8),bool); gm[sy:sy+h,sx:sx+w]=m; gb=np.zeros_like(gm); gb[sy:sy+h,sx:sx+w]=b
            tm=gm.reshape(H,8,W,8).any(axis=(1,3)); tb=gb.reshape(H,8,W,8).any(axis=(1,3))
            for lam in (0.1,0.25,0.5,1.0,2.0,4.0,8.0):
                for lb in ((0.25,1.0,4.0) if b.any() else (None,)):
                    Rc=cover(tm,lam); Rb=cover(tb,lb) if lb else []
                    k=(sum(r[2]*r[3] for r in Rc+Rb),len(Rc)+len(Rb))
                    if k[0]<=maxt and k[1]<=maxp and (best is None or k<best[0]): best=(k,(sx,sy,Rc,Rb))
    if best is None: return None
    sx,sy,Rc,Rb=best[1]
    return (-xo-sx,-yo-sy,sx,sy,Rc,False,Rb) if ly else (-xo-sx,-yo-sy,sx,sy,Rc,False)
# The crest (our own piece, one more piece and one more char) where the original's split leaves it no room: two pieces
# of one line that make an exact rectangle become one piece (same tiles); else our own layout of the whole picture with
# no more pieces or tiles than the original's, if one leaves the crest room (2026-12-20)
def merge_once(lay):
    for i in range(len(lay)):
        for j in range(i+1,len(lay)):
            a,b=lay[i],lay[j]
            if a[4]!=b[4]: continue
            x0=min(a[0],b[0]); y0=min(a[1],b[1]); x1=max(a[0]+a[2]*8,b[0]+b[2]*8); y1=max(a[1]+a[3]*8,b[1]+b[3]*8)
            if (x1-x0)%8 or (y1-y0)%8: continue
            W,H=(x1-x0)//8,(y1-y0)//8
            if W<=4 and H<=4 and W*H==a[2]*a[3]+b[2]*b[3]:
                return [q for k,q in enumerate(lay) if k not in (i,j)]+[(x0,y0,W,H,a[4])]
    return None
CREST_OWN=set()
for _fr in sorted(ORIGLAY):
    _s=SRC.get(_fr)
    if not _s or _s[0]!='pic' or LAY.get(_s[1]) is None or not np.isin(_s[2][0],CV).any(): continue
    _lay=ORIGLAY[_fr]; _nt=sum(q[2]*q[3] for q in _lay)
    if _nt<20 and len(_lay)<8: continue
    if _nt<20:
        _m=merge_once(_lay)
        if _m and not split_px(_fr,_m)[1]: ORIGLAY[_fr]=_m; continue
    _own=full_layout(_fr,min(19,_nt),min(7,len(_lay)))
    if _own is not None and _fr not in REUSE:
        LAY[_s[1]]=_own; del ORIGLAY[_fr]; ORIGLAY_AUTO.discard(_fr); CREST_OWN.add(_fr)
    else: print('frame',_fr,'the original split uses all %d chars / %d pieces: no room for the crest'%(_nt,len(_lay)))
# Fewest hardware sprites (Abdul 2026-12-20: "optimize for the hardware sprites... as long as we aren't dropping any frame
# information"): a frame drawn from a picture can get a split with fewer pieces that still draws every pixel in a piece
# of its own palette line (minsplit.py, exact search), in 20 chars and 8 pieces with the crest piece where the picture
# has a crest. Fewer pieces usually means bigger pieces with empty tiles, and the base pool must stay under its limit
# (1.875 MB, 16-bit tile numbers), so: every frame takes any split with fewer pieces and no more tiles (or room for a
# crest it had none for); then the splits that save the most pieces per extra tile, until PCS_MINSPLIT_TILES extra tiles
# (summed over the frames, one template's table) are spent.
# RULE (Abdul 2026-12-21, docs/SPRITE-LAYOUT.md): the number of base templates comes first, then fewest sprites. The
# budget is not a fixed number: PCS_MINSPLIT_TILES=auto (the default for the 4 MB file's data, makeData --base4) spends
# exactly the pool room the base templates leave under the pool limit (PCS_POOLMAX, default 1.875 MB) -- if a change makes
# the templates bigger the budget shrinks by itself, and if one fewer template is chosen the freed room goes to fewer
# sprites. Never drop a base template to buy fewer sprites. A number = that many extra tiles; 0 = only the free splits.
# PCS_MINSPLIT=0 = off.
MINSPLIT=set()
if os.environ.get('PCS_MINSPLIT','1')!='0':
    import minsplit, hashlib, heapq
    _MC=paths.work('minsplit_v2.pkl'); _mcache=pickle.load(open(_MC,'rb')) if os.path.exists(_MC) else {}
    # (the data for builds with SSF2 banks and the league sets: 0, their pool must end below $300000 whatever mods the
    # build has, and a league set's ends ~16 KB short of it; 2026-12-21)
    _BUDGET=os.environ.get('PCS_MINSPLIT_TILES','0')
    def _cur_split(fr):
        s=SRC[fr]
        if fr in ORIGLAY:
            used={k for _,_,k,*_ in split_px(fr,ORIGLAY[fr])[0]}; lay=[q for k,q in enumerate(ORIGLAY[fr]) if k in used]
            return len(lay),sum(q[2]*q[3] for q in lay)
        L=LAY[s[1]]; R=L[4]+(L[6] if len(L)>6 else [])
        return len(R),sum(r[2]*r[3] for r in R)
    _opts={}; _cur={}
    for _fr in range(1,NFX):
        _s=SRC.get(_fr)
        if _fr==353 or not _s or _s[0]!='pic' or LAY.get(_s[1]) is None: continue
        _px,_xo,_yo=_s[2]; _pts={}
        for _y,_x in zip(*np.nonzero(_px!=0xFF)):
            _l=px_lines(_fr,int(_px[_y,_x]))
            if _l: _pts.setdefault(_l[0][0],[]).append((int(_x)-_xo,int(_y)-_yo))
        _hasc=bool(np.isin(_px,CV).any()); _cp,_ct=_cur_split(_fr); _curc=_hasc and _ct<20 and _cp<8
        _key=hashlib.sha1(repr(sorted((k,sorted(v)) for k,v in _pts.items())).encode()+bytes([_hasc])).hexdigest()
        if _key not in _mcache:
            _f=minsplit.min_front(_pts,19,7) if _hasc else {}
            _mcache[_key]=(_f,True) if _f else (minsplit.min_front(_pts,20,8),False)
        _f,_crest=_mcache[_key]
        if _crest and not _curc and _f:        # room for the crest: the fewest tiles first (pieces after)
            _k=min(_f,key=lambda k:(_f[k][0],k)); _f={k:v for k,v in _f.items() if k<=_k}
            _cp,_ct=_k,_f[_k][0]; _cur[_fr]=[_f[_k][1]]
        elif _crest!=_curc: continue
        _o=sorted((k,t,lay) for k,(t,lay) in _f.items() if k<_cp or (k==_cp and t<_ct))
        if _o: _opts[_fr]=_o
        _cur.setdefault(_fr,[None]); _cur[_fr]=[_cur[_fr][0],_cp,_ct]
    pickle.dump(_mcache,open(_MC,'wb'))
    def _best_step(fr):
        _,cp,ct=_cur[fr]; best=None
        for k,t,lay in _opts.get(fr,()):
            if k>cp or (k==cp and t>=ct): continue
            sv=cp-k; c=t-ct; r=(c/sv if sv else -1e9+c)
            if best is None or (r,k)<best[:2]: best=(r,k,t,lay)
        return best
    _CUR0={fr:list(v) for fr,v in _cur.items()}; _ORIG0=dict(ORIGLAY)
    def apply_minsplit(budget):
        """the splits for a budget of extra tiles (from the layouts before any minsplit): sets ORIGLAY, MINSPLIT; -> tiles spent"""
        global _cur
        _cur={fr:list(v) for fr,v in _CUR0.items()}; ORIGLAY.clear(); ORIGLAY.update(_ORIG0); MINSPLIT.clear()
        CREST.clear(); del CMAPS[:]
        spent=0; h=[]
        for fr in _opts:
            b_=_best_step(fr)
            if b_: heapq.heappush(h,(b_[0],fr))
        while h:
            r,fr=heapq.heappop(h); b_=_best_step(fr)
            if not b_: continue
            if b_[0]!=r: heapq.heappush(h,(b_[0],fr)); continue
            c=b_[2]-_cur[fr][2]
            if c>0 and spent+c>budget: continue
            spent+=max(0,c); _cur[fr]=[b_[3],b_[1],b_[2]]
            n_=_best_step(fr)
            if n_: heapq.heappush(h,(n_[0],fr))
        for fr,(lay,_,_) in _cur.items():
            if lay is None: continue
            lay=[tuple(q) for q in lay]
            if not split_px(fr,lay)[1]: ORIGLAY[fr]=lay; MINSPLIT.add(fr)
        return spent
    def sprites_per_frame():
        """hardware sprites per player frame drawn from a picture, the crest piece too (the average the cap is on)"""
        n=k=0
        for fr in range(1,857):
            s_=SRC.get(fr)
            if not s_ or s_[0]!='pic' or LAY.get(s_[1]) is None: continue
            if fr==353: p_=len(GLOVES93)
            elif fr in ORIGLAY: p_=len({kk for _,_,kk,*_ in split_px(fr,ORIGLAY[fr])[0]})
            else: L=LAY[s_[1]]; p_=len(L[4])+len(L[6] if len(L)>6 else [])
            n+=p_+(1 if crest_of(fr) else 0); k+=1
        return n/k
    MINSPLIT_MAX=sum(max((t for k,t,_ in o),default=0)-_CUR0[fr][2] for fr,o in _opts.items())   # (more buys nothing)
    # CEILING (Abdul 2026-12-21: "there should be a threshold on sprites per frame"): never more hardware sprites per frame
    # on average than the original game (3.50, NHL 94's and NHLPA 93's own frames). A budget below what the ceiling needs
    # is raised to it; if the base templates then do not fit the pool, rom.py stops with exit 3 and makeData makes the data
    # again with one base template fewer. PCS_MAXSPF sets another ceiling.
    MAXSPF=float(os.environ.get('PCS_MAXSPF','3.50'))
    _floor=0
    if (apply_minsplit(0),sprites_per_frame())[1]>MAXSPF:
        lo,hi=1,MINSPLIT_MAX
        while lo<hi:
            mid=(lo+hi)//2; apply_minsplit(mid)
            if sprites_per_frame()<=MAXSPF: hi=mid
            else: lo=mid+1
        _floor=lo
    _spent=apply_minsplit(_floor if _BUDGET=='auto' else max(_floor,int(_BUDGET)))
    print('minsplit: %d frames get fewer pieces (%d extra tiles of %s; the %.2f sprites a frame ceiling needs %d): %.2f sprites a frame'%(
        len(MINSPLIT),_spent,_BUDGET,MAXSPF,_floor,sprites_per_frame()))
def origlay_entries(T,pool,fr):
    """frame fr cut into its ORIGLAY pieces (the original's split): each piece a rectangle of the picture's pixels of its
    palette line; pieces that end up empty are left out"""
    s=SRC[fr]; px,xo,yo=s[2]; idx=T['lut'][px]; lay=ORIGLAY[fr]
    got,_=split_px(fr,lay); cuts={}
    for y,x,k,ln,slot,ax,ay in got:
        X,Y,w,h,pl=lay[k]
        c=cuts.setdefault(k,np.zeros((h*8,w*8),np.uint8)); c[ay-Y,ax-X]=slot if slot is not None else idx[y,x]
    sp=stock_pieces(fr) if fr<845 else []
    hi=(sp[0][3]&0x8000) if sp else 0
    out=[]
    cr=crest_of(fr)
    if cr: out.append((cr[0],cr[1],0xC000|cr[2],hi|0x4000))
    for k,(x,y,wd,ht,pl) in enumerate(lay):
        if k not in cuts or not cuts[k].any(): continue
        cut=cuts[k]
        b=b''.join(tilebytes(cut[r*8:r*8+8,c*8:c*8+8]) for c in range(wd) for r in range(ht))
        out.append((x,y,pool.put(b),hi|(pl<<13)|((wd-1)<<2)|(ht-1)))
    return out

def frame_entries(T,pool,fr):
    s=SRC[fr]
    if fr in ORIGLAY and s[0]=='pic' and LAY[s[1]] is not None: return origlay_entries(T,pool,fr)
    if fr==353 and s[0]=='pic': return gloves_entries(T,pool)
    if s[0]=='pic' and LAY[s[1]] is not None:
        px,xo,yo=s[2]; gx,gy,sx,sy,Rc,nosh=LAY[s[1]][:6]; Rb=LAY[s[1]][6] if len(LAY[s[1]])>6 else []; idx=T['lut'][px]
        # (nosh: the layout was found without the shadow; its pixels inside the pieces are still drawn, 2026-12-20)
        bl=np.zeros(idx.shape,np.uint8); lmap,lpal=layer_of(s[1]) or (BLOOD,0x2000)
        for v,q in lmap.items(): bl[px==v]=q
        if Rb: idx=np.where(bl>0,0,idx)
        h,w=idx.shape; H=max(r[1]+r[3] for r in Rc+Rb); W_=max(r[0]+r[2] for r in Rc+Rb)
        g=np.zeros((max(H*8,h+sy),max(W_*8,w+sx)),np.uint8); g[sy:sy+h,sx:sx+w]=idx
        sp=stock_pieces(fr) if fr<845 else []
        hi=(sp[0][3]&0x8000) if sp else 0
        out=[]
        cr=crest_of(fr)
        if cr: out.append((cr[0],cr[1],0xC000|cr[2],hi|0x4000))
        if Rb:
            gb=np.zeros(g.shape,np.uint8); gb[sy:sy+h,sx:sx+w]=bl
            for (tx,ty,wd,ht) in Rb:
                b=b''.join(tilebytes(gb[(ty+r)*8:(ty+r)*8+8,(tx+c)*8:(tx+c)*8+8]) for c in range(wd) for r in range(ht))
                out.append((gx+tx*8,gy+ty*8,pool.put(b),hi|lpal|((wd-1)<<2)|(ht-1)))
        for (tx,ty,wd,ht) in Rc:
            b=b''.join(tilebytes(g[(ty+r)*8:(ty+r)*8+8,(tx+c)*8:(tx+c)*8+8]) for c in range(wd) for r in range(ht))
            out.append((gx+tx*8,gy+ty*8,pool.put(b),hi|0x4000|((wd-1)<<2)|(ht-1)))
        return out
    out=[]
    for (x,y,tile,attr) in (stock_pieces(fr) if fr<845 else []):
        W_,H_=SZ(attr&0xff); raw=ST[tile*32:(tile+W_*H_)*32]
        if (attr>>13)&3==2 and fr not in NONPLAYER:
            m=T['remap']; raw=bytes((m[b>>4]<<4)|m[b&15] for b in raw)
        out.append((x,y,pool.put(raw),attr))
    return out
def table(T,pool):
    fe=[frame_entries(T,pool,fr) for fr in range(1,NFX)]
    off=[]; data=b''; b0=(NFX+1)*2
    for ent in [[]]+fe:
        off.append(b0+len(data)); data+=b''.join(struct.pack('>hhHH',*e) for e in ent)
    off.append(b0+len(data))
    return b''.join(struct.pack('>H',o) for o in off[:NFX+1])+data
# base: linear pool
POOLMAX=float(os.environ.get('PCS_POOLMAX','1.875'))*2**20
def _base_pool():
    bp=Pool(1); return bp,[table(T,bp) for T in TPL[:len(base)]]
bp,btab=_base_pool()
if 'apply_minsplit' in globals() and _BUDGET=='auto':
    # the most extra tiles that keep these base templates under the pool limit (bisection: each try lays the frames out
    # and builds the base tables again); the templates were picked first and are never dropped for it (Abdul 2026-12-21)
    if len(bp.t)*32>POOLMAX: pass
    else:
        lo,hi,best=_floor,MINSPLIT_MAX,(_floor,bp,btab)
        while lo<hi and hi-lo>8:
            mid=(lo+hi+1)//2; apply_minsplit(mid)
            try: p_,t_=_base_pool()
            except struct.error: p_=None                 # (past 64K tiles: the tile numbers overflow)
            if p_ is not None and len(p_.t)*32<=POOLMAX: lo=mid; best=(mid,p_,t_)
            else: hi=mid-1
        _spent=apply_minsplit(best[0]); bp,btab=_base_pool()
        print('minsplit auto: %d base templates, %d extra tiles (%d frames get fewer pieces), pool %.3f of %.3f MB'%(
            len(base),_spent,len(MINSPLIT),len(bp.t)*32/2**20,POOLMAX/2**20))
if 'apply_minsplit' in globals() and len(bp.t)*32>POOLMAX:
    # (the base templates do not fit with the extra tiles the sprites-per-frame ceiling needs: one template fewer)
    print('minsplit: %d base templates need %.3f MB at %.2f sprites a frame (limit %.3f MB): make the data with one base '
          'template fewer (makeData does that by itself)'%(len(base),len(bp.t)*32/2**20,MAXSPF,POOLMAX/2**20)); sys.exit(3)
print('base pool %.3f MB (limit %.3f)'%(len(bp.t)*32/2**20,POOLMAX/2**20),'tables',len(btab[0]))
open(f'{OUT}/pcspool.bin','wb').write(b''.join(bp.t)); open(f'{OUT}/pcsnum.inc','w').write(f'PcsNumBase\tequ\t{len(base)}\t\t\t\t\t;base templates (made by the data scripts)\nPcsNumTeams\tequ\t{len(TEAMS)}\t\t\t\t\t;teams in the jersey tables\nPcsTabHigh\tequ\t{int(os.environ.get("PCS_TABHIGH","0"))}\t\t\t\t\t;1 = the jersey tables past 2 MB with the pool (a league cartridge)\n')
for k,t in enumerate(btab): open(f'{OUT}/pcstbl{k}.bin','wb').write(t)
# pcsfrpc.bin (native port and NHL Classic only, never in a ROM: Abdul 2026-12-21 "native port should definitely default to full
# color rendering for everything"): each frame's NHL 95 PC picture as the templates were cut from it, so the native port can draw
# every jersey pixel in the jersey's own NHL 95 PC colour (pcsfocol.bin) where the template merged it into one of its 16 slots.
# 'PCFR', word frames (NFX), then NFX+1 longs: each frame's record from the file's start (frame 0 none), each record: word xo,
# word yo (the picture's pixel at the frame's hotspot), word w, word h, w*h bytes NHL 95 PC colour numbers (0xFF clear);
# w = h = 0 for a frame the templates keep stock (the referee, the crowd's men)
_fr=[b'']
for _f in range(1,NFX):
    _s=SRC.get(_f,('stock',))
    if _s[0]!='pic': _fr.append(struct.pack('>hhHH',0,0,0,0)); continue
    _px,_xo,_yo=_s[2]; _px=np.asarray(_px,np.uint8); _h,_w=_px.shape
    _fr.append(struct.pack('>hhHH',int(_xo),int(_yo),_w,_h)+_px.tobytes())
_b0=6+(NFX+1)*4; _off=[]; _o=_b0
for _r in _fr: _off.append(_o); _o+=len(_r)
_off.append(_o)
open(f'{OUT}/pcsfrpc.bin','wb').write(b'PCFR'+struct.pack('>H',NFX)+b''.join(struct.pack('>I',o) for o in _off)+b''.join(_fr))
# ssf2 banks: "PCSB", bank word, table offset word (8), table, tiles (indices from the bank's start)
banks=[]
for n,T in enumerate(TPL[len(base):]):
    bank=8+n
    # table size is fixed by the layout: build once with a dummy pool to get its length
    tl=len(table(T,Pool(1)))
    start=(8+tl+31)//32
    p=Pool(start); tb=table(T,p)
    blob=bytearray(b''.join(p.t)); blob[0:8]=b'PCSB'+struct.pack('>HH',bank,8); blob[8:8+len(tb)]=tb
    assert len(blob)<=0x80000, (n,len(blob))
    blob+=b'\xff'*(0x80000-len(blob)); banks.append(bytes(blob))
    print('bank',bank,T['names'][0],'%.0f KB used'%((len(p.t))*32/1024))
open(f'{OUT}/pcsbanks.bin','wb').write(b''.join(banks))
# teams: per jersey 68 bytes: full template (word, -1 none), its 16 colours; base template word, its 16 colours
with open(f'{OUT}/pcsteams.bin','wb') as f:
    for team,side in KEYS:
            r=JREC[(team,side)]
            f.write(struct.pack('>h',r['full'])); f.write(b''.join(struct.pack('>H',v) for v in r['pf']))
            f.write(struct.pack('>h',r['base'])); f.write(b''.join(struct.pack('>H',v) for v in r['pb']))
with open(f'{OUT}/pcsfold.bin','wb') as f:
    for team,side in KEYS:
            r=JREC[(team,side)]; f.write(bytes(TPL[r['full'] if r['full']>=0 else r['base']]['fold'])); f.write(bytes(TPL[r['base']]['fold']))
for T in TPL: print('fold',T['names'][0],[ (k,v) for k,v in enumerate(T['fold']) if k!=v])
with open(f'{OUT}/pcsclut.bin','wb') as f:
    for team,side in KEYS:
            r=JREC[(team,side)]; f.write(bytes(r['cf'])); f.write(bytes(r['cb']))
open(f'{OUT}/pcscrest.bin','wb').write(b''.join(CMAPS))
print('crest frames',sum(1 for v in CREST.values() if v),'maps',len(CMAPS))
# template list: base k -> 0, ssf2 -> bank
with open(f'{OUT}/pcstpl.bin','wb') as f:
    for k,T in enumerate(TPL): f.write(struct.pack('>H',0 if k<len(base) else 8+k-len(base)))
# the selector: per team its first alternate's jersey number and how many; per jersey its name (length byte + 15)
NM={}
LS=paths.LEAGUE
for l in open(LS+'/colours.csv').read().splitlines()[1:]:
    c=l.split(',')
    if len(c)>=4: NM[(c[0],c[1])]=c[3].strip()
with open(f'{OUT}/pcsalts.bin','wb') as f:
    for team in TEAMS: f.write(struct.pack('>HH',KEYS.index((team,ALTS[team][0])) if ALTS[team] else 0,len(ALTS[team])))
import base as _base
def jname(team,side):
    if (team,side) in _base.EXTRA: return _base.EXTRA[(team,side)]['label']   # (another season's: "Away 2025-26", base.other_seasons)
    if side=='home': return 'Home'
    if side=='away': return 'Away'
    n=NM.get((team,side),'')
    if n=='Hometown Remix': n='Remix'          # Abdul 12-08: the short name
    if not n:                                 # Alternate, Alternate 2 ... counting only the unnamed ones
        k=sum(1 for a in ALTS[team][:ALTS[team].index(side)] if not NM.get((team,a),'') and (team,a) not in _base.EXTRA)
        n='Alternate' if k==0 else f'Alternate {k+1}'
    n=''.join(ch for ch in n if 32<=ord(ch)<127)[:14].rstrip()
    return n
with open(f'{OUT}/pcsjname.bin','wb') as f:
    for team,side in KEYS:
        n=jname(team,side).encode(); f.write(bytes([len(n)])+n+b' '*(15-len(n)))
json.dump([' '.join(k)+' = '+jname(*k) for k in KEYS],open(f'{OUT}/pcsjkeys.json','w'),indent=0)
pickle.dump(dict(KEYS=KEYS,JREC=JREC,TPL=[dict(names=T['names'],lv=T['lv'],perm=T['perm']) for T in TPL],nbase=len(base)),open(f'{OUT}/meta3.pkl','wb'))
import subprocess; subprocess.run(['python3',paths.here('names.py'),OUT])   # pcsnames.inc (boot screen)
for kk,v in sorted(JREC.items()): print(kk, 'base',TPL[v['base']]['names'][0],'%.1f'%v['eb'],'full',TPL[v['full']]['names'][0] if v['full']>=0 else '-','%.1f'%v['ef'])
