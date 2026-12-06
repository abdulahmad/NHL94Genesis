# Writes the Sega CD rosters as a change to src/teamdata94.asm: per team, the cartridge's player rows the disc
# keeps (matched by name length and ratings, in order), and the disc's .sr, .godds and .ls rows.
import re,sys,difflib
cart=open(sys.argv[1],encoding='latin1').read().split('\n'); disc=open(sys.argv[2],encoding='latin1').read().split('\n')
def teams(lines):
    out=[];cur=None
    for i,l in enumerate(lines):
        m=re.match(r'^(\w+)\s+;team record: .*team (\d+)',l)
        if m: cur={'name':m.group(1),'start':i,'rows':{}};out.append(cur)
        if cur is None: continue
        cur['end']=i
    return out
def parse(lines,t):
    body=lines[t['start']:t['end']+1]; sec=None; d={'sr':[],'godds':[],'ls':[],'pld':[]}
    for k,l in enumerate(body):
        m=re.match(r'^\.(sr|godds|ls|pld)\b',l)
        if m: sec=m.group(1); continue
        if re.match(r'^\.\w',l): sec=None; continue
        if sec and re.match(r'^\s+(dc\.[bw]|Player)\b',l) and not ('end of player data' in l):
            d[sec].append((t['start']+k,l))
    return d
key=lambda l: re.sub(r"'P\d+(_*)'",lambda m:"'"+'x'*(len(m.group(0))-2)+"'",l.split(';')[0].strip())
ct,dt=teams(cart),teams(disc); assert [t['name'] for t in ct]==[t['name'] for t in dt],'team order'
repl={};drop=set();removed=0
for a,b in zip(ct,dt):
    pa,pb=parse(cart,a),parse(disc,b)
    for s in ('sr','godds','ls'):
        assert len(pa[s])==len(pb[s]),(a['name'],s)
        for (i,l),(j,m) in zip(pa[s],pb[s]):
            if l.split(';')[0].strip()!=m.split(';')[0].strip(): repl[i]=m
    ka=[key(l) for i,l in pa['pld']]; kb=[key(l) for i,l in pb['pld']]
    sm=difflib.SequenceMatcher(None,ka,kb,autojunk=False)
    gone=[]
    for op,i1,i2,j1,j2 in sm.get_opcodes():
        assert op in ('equal','delete'),(a['name'],op,ka[i1:i2],kb[j1:j2])
        if op=='delete':
            for i in range(i1,i2): drop.add(pa['pld'][i][0]); gone.append(i+1)
    removed+=len(gone)
    if gone: print(a['name'],'removes roster',gone,file=sys.stderr)
print('removed',removed,'changed rows',len(repl),file=sys.stderr)
out=[repl.get(i,l) for i,l in enumerate(cart) if i not in drop]
open(sys.argv[3],'w',encoding='latin1',newline='').write('\n'.join(out))
# the featured pictures (src/front/cards94.asm): roster indexes past a removed player move up; print the ones that point at one
if len(sys.argv)>4:
    abbr={}
    for l in cart:
        m=re.match(r'^\s*dc\.l\s+(\w+)\s*;\d+ (\w+)',l)
        if m: abbr[m.group(1)]=m.group(2)
    gone={}
    for a,b in zip(ct,dt):
        pa=parse(cart,a); idx=[k for k,(i,l) in enumerate(pa['pld']) if i in drop]
        if idx: gone[abbr[a['name']]]=idx
    cl=open(sys.argv[4],encoding='latin1').read().split('\n'); team=None; out=[]; prevpic=None
    for l in cl:
        h=re.match(r'^\.(\w+)\s+;\w+ featured pictures',l)
        if h: team=h.group(1)
        p=re.match(r'^\s*dc\.l\s+(\w+)',l)
        if p: prevpic=p.group(1)
        m=re.match(r'^(\s*dc\.w\s+)(\d+)(.*)$',l)
        if team in gone and m:
            n=int(m.group(2))
            if n in gone[team]: print('FEATURED REMOVED',team,n,prevpic,file=sys.stderr)
            n2=n-sum(1 for g in gone[team] if g<n)
            if n2!=n: l=f'{m.group(1)}{n2}{m.group(3)}'
        out.append(l)
    open(sys.argv[5],'w',encoding='latin1',newline='').write('\n'.join(out))
