# The Sega CD's featured pictures (GRAPH2.BIN chunk 0, third long) in the cartridge's labels: src/front/cards94.asm's
# lists with the disc's pairs. A disc picture is named by the cartridge label at the same place in the same team's list.
import struct,sys,re
G=open(sys.argv[1],'rb').read(); cards=open(sys.argv[2],encoding='latin1').read().split('\n')
L=[struct.unpack('>I',G[4*i:4*i+4])[0] for i in range(3)]; fp=L[2]
names='ANH BOS BUF CGY CHI DAL DET EDM FLA HFD LA MTL NJ NYI NYR OTW PHI PIT QUE SJ STL TB TOR VAN WSH WPG ASE ASW'.split()
disc={}
for k,n in enumerate(names):
    p=struct.unpack('>I',G[fp+4*k:fp+4*k+4])[0]; i=fp+p if p<fp else p; o=[]
    while True:
        pic=struct.unpack('>I',G[i:i+4])[0]
        if not pic: break
        o.append((pic,struct.unpack('>H',G[i+4:i+6])[0])); i+=6
    disc[n]=o
cart={};team=None
for l in cards:
    h=re.match(r'^\.(\w+)\s+;\w+ featured pictures',l)
    if h: team=h.group(1); cart[team]=[]; continue
    p=re.match(r'^\s*dc\.l\s+(\w+)',l)
    if team and p:
        if p.group(1)=='0': team=None; continue
        cart[team].append([p.group(1),None])
    w=re.match(r'^\s*dc\.w\s+(\d+)',l)
    if team and w: cart[team][-1][1]=int(w.group(1))
m={}
for n in names:
    for (lab,ci),(pic,di) in zip(cart[n],disc[n]):
        m.setdefault(pic,set()).add(lab)
bad={hex(k):v for k,v in m.items() if len(v)>1}
print('ambiguous',bad,file=sys.stderr)
for n in names:
    if [(e[0]) for e in cart[n]]!=[next(iter(m[p])) for p,i in disc[n]][:len(cart[n])] or len(cart[n])!=len(disc[n]) or [e[1] for e in cart[n]]!=[i for p,i in disc[n]]:
        print(n,'cart',cart[n],'\n   disc',[(sorted(m.get(p,{'?'})),i) for p,i in disc[n]],file=sys.stderr)
lab={0xd76:'NoPicSkater2'}
# Abdul (2026-12-06): no generic picture in place of John Vanbiesbrouck's card, and the disc's slips are not copied.
# The disc's NYR list put a generic skater picture (on Adam Graves) where his card was: here Mike Richter, the
# Rangers' goalie now (roster index 0), heads the list with the cartridge's generic goalie picture (he has no card),
# and Vanbiesbrouck's card goes with him to Florida, the cartridge's FLA goalie (index 0, a generic picture there).
# The disc left Doug Weight's card (Card035) at EDM index 2, Todd Elik once Ron Tugnutt is gone: it is index 1.
fix={('NYR',0):('NoPicGoalie2',0),('FLA',0):('Card073',0),('EDM',4):('Card035',1)}
for k,v in m.items(): lab.setdefault(k,next(iter(v)))
out=[];team=None;pos=0
for l in cards:
    h=re.match(r'^\.(\w+)\s+;\w+ featured pictures',l)
    if h: team=h.group(1); pos=0; out.append(l); continue
    p=re.match(r'^(\s*dc\.l\s+)(\w+)(.*)$',l)
    if team and p:
        if p.group(2)=='0': team=None; out.append(l); continue
        l=p.group(1)+fix.get((team,pos),(lab[disc[team][pos][0]],))[0]+p.group(3)
    w=re.match(r'^(\s*dc\.w\s+)(\d+)(.*)$',l)
    if team and w: l=w.group(1)+str(fix[(team,pos)][1] if (team,pos) in fix else disc[team][pos][1])+w.group(3); pos+=1
    out.append(l)
open(sys.argv[3],'w',encoding='latin1',newline='').write('\n'.join(out))
