import json,os,glob,re
R=os.environ.get('NHL94G_DIR') or os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..','..'))
rows=[]
for d in sorted(glob.glob(R+'/mods/nose4web/*/mod.json')):
    j=json.load(open(d))
    if j.get('hidden') or j.get('parent'): continue
    rows.append(f"| `nose4web{os.path.basename(os.path.dirname(d))}` | {j['title']} | {'yes' if j.get('recommended') else 'no'} | {j['credits']} |")
p=R+'/docs/NOSE4WEB.md'; s=open(p).read()
s=re.sub(r"(\| --- \| --- \| --- \| --- \|\n)(\|.*\|\n)+", lambda m: m.group(1)+"\n".join(rows)+"\n", s)
open(p,'w').write(s)
