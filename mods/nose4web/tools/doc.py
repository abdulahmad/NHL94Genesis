import json,os,glob,re
R=os.environ.get('NHL94G_DIR') or os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..','..'))
rows=[]
for d in sorted(glob.glob(R+'/mods/nose4web?*')):
    j=json.load(open(d+'/mod.json'))
    if j.get('hidden'): continue
    rows.append(f"| `{os.path.basename(d)}` | {j['title']} | {'yes' if j.get('recommended') else 'no'} | {j['credits']} |")
p=R+'/docs/NOSE4WEB.md'; s=open(p).read()
s=re.sub(r"(\| --- \| --- \| --- \| --- \|\n)(\|.*\|\n)+", lambda m: m.group(1)+"\n".join(rows)+"\n", s)
open(p,'w').write(s)
