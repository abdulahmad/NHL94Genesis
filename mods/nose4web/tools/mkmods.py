#!/usr/bin/env python3
"""Write the nose4web mods into NHL94Genesis/mods/nose4web/<folder>/ (the mod nose4web<folder>): mod.json, src.patch (from edits to src/, then reverted), include files.
Our own code, written from the bug descriptions (NOSE4Web's, GPL, and the NHL94 Match Viewer project's, MIT); none of
NOSE4Web's bytes or code is copied."""
import json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(__file__))
from modspec import MODS, PARENT
R = os.environ.get('NHL94G_DIR') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
only = sys.argv[1:]
if subprocess.run(['git', 'status', '--porcelain', '--', 'src'], cwd=R, capture_output=True, text=True).stdout.strip():
    sys.exit('mkmods: src/ has uncommitted changes; commit or stash them first (this script edits src/ and then restores it with git checkout)')


def dump(o):
    # json.dumps with lists of numbers on one line, as tools/modcost.py writes them
    t = json.dumps(o, indent=2)
    return re.sub(r'\[\s*(-?[\d.]+(?:,\s*-?[\d.]+)*)\s*\]', lambda m: '[' + re.sub(r',\s*', ', ', m.group(1)) + ']', t) + '\n'


def sh(*a):
    return subprocess.run(a, cwd=R, check=True, capture_output=True, text=True).stdout


for m in MODS:
    if only and m['name'] not in only:
        continue
    d = os.path.join(R, 'mods', 'nose4web', m['name'][len('nose4web'):])  # (mods/nose4web/weightfix/ is the mod nose4webweightfix)
    os.makedirs(d, exist_ok=True)
    patch = ''
    if m.get('edits'):
        byfile = {}
        for f, l1, l2, anchor, newtext in m['edits']:
            byfile.setdefault(f, []).append((l1, l2, anchor, newtext))
        for f, eds in byfile.items():
            p = os.path.join(R, 'src', f)
            lines = open(p, encoding='latin1', newline='').read().split('\n')
            for l1, l2, anchor, newtext in sorted(eds, reverse=True):
                seg = '\n'.join(lines[l1 - 1:l2])
                if anchor not in seg:
                    sh('git', 'checkout', '--', 'src')
                    sys.exit(f"{m['name']}: {f}:{l1}-{l2} lacks {anchor!r}:\n{seg}")
                lines[l1 - 1:l2] = newtext.split('\n')
            open(p, 'w', encoding='latin1', newline='').write('\n'.join(lines))
        patch = sh('git', 'diff', '--', 'src')
        sh('git', 'checkout', '--', 'src')
    if patch:
        open(os.path.join(d, 'src.patch'), 'w', encoding='latin1', newline='').write(patch)
    elif os.path.exists(os.path.join(d, 'src.patch')):
        os.remove(os.path.join(d, 'src.patch'))
    for rel, text in m.get('files', {}).items():
        fp = os.path.join(d, 'src', rel)
        os.makedirs(os.path.dirname(fp), exist_ok=True)
        open(fp, 'w', encoding='latin1', newline='').write(text.replace('\n', '\r\n'))
    for rel, text in m.get('extra', {}).items():
        fp = os.path.join(d, rel)
        os.makedirs(os.path.dirname(fp), exist_ok=True)
        open(fp, 'w', encoding='utf8').write(text)
    j = {k: m[k] for k in ('title', 'section', 'about', 'credits', 'source', 'recommended', 'hidden', 'include', 'needs', 'defines', 'prebuild', 'conflicts', 'settings', 'values') if k in m}
    j['group'] = 'nose4web'
    old = os.path.join(d, 'mod.json')
    if os.path.exists(old):
        was = json.load(open(old))
        if 'section' not in j and 'section' in was:
            j = dict(j, section=was['section'])  # (a section set in mod.json by hand: kept)
        if 'cost' in was:
            j['cost'] = was['cost']  # measured by tools/modcost.py, kept as it is
    open(os.path.join(d, 'mod.json'), 'w').write(dump(j))
    print('wrote', m['name'], 'patch' if patch else '', ','.join(m.get('files', {})))
d = os.path.join(R, 'mods', 'nose4web', 'recommended')  # (the parent mod, named nose4web: it ticks the recommended ones)
os.makedirs(d, exist_ok=True)
PARENT = {'name': 'nose4web', **PARENT}
PARENT['needs'] = sorted(m['name'] for m in MODS if m.get('recommended'))
old = os.path.join(d, 'mod.json')
if os.path.exists(old):
    was = json.load(open(old))
    if 'section' in was:
        PARENT = dict(PARENT, section=was['section'])
    if 'cost' in was:
        PARENT = dict(PARENT, cost=was['cost'])
open(os.path.join(d, 'mod.json'), 'w').write(dump(PARENT))
