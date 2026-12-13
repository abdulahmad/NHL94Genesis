#!/usr/bin/env python3
"""Write mods/nose4web/<folder>/README.md for nose4web mods (the mod nose4web<folder>) from their mod.json, src.patch, src/ and prebuild files.
python3 mods/nose4web/tools/readme.py nose4webgreenfan [...]  (run mkmods.py first)."""
import json, os, re, sys
R = os.environ.get('NHL94G_DIR') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))


def first_comment(text):
    out = []
    for line in text.splitlines():
        if line.startswith(';') or line.startswith('//'):
            out.append(re.sub(r'^(;\s*|//\s?)', '', line).rstrip())
        elif out:
            break
    return '\n'.join(out)


for name in sys.argv[1:]:
    d = os.path.join(R, 'mods', 'nose4web', name[len('nose4web'):])
    j = json.load(open(os.path.join(d, 'mod.json')))
    patch = open(os.path.join(d, 'src.patch'), encoding='latin1').read() if os.path.exists(os.path.join(d, 'src.patch')) else ''
    src = []
    for root, _, files in os.walk(os.path.join(d, 'src')):
        for f in sorted(files):
            src.append(os.path.relpath(os.path.join(root, f), d).replace(os.sep, '/'))
    L = [f"# {j['title']} (`{name}`)", '', j['about'], '', f"Credits: {j['credits']}", '', '## How it works', '',
         "[docs/NOSE4WEB.md](../../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is "
         "written by the nose4web generator: its `mod.json`, `src.patch` and other files come from "
         f"[../tools/modspec.py](../tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py {name}`; "
         "[../README.md](../README.md)). Change the spec and run the generator, not the files here.", '']
    for f in src + ([j['prebuild']] if j.get('prebuild') else []):
        c = first_comment(open(os.path.join(d, f), encoding='latin1').read())
        if c:
            L += [f'From `{f}`:', '', '```text', c, '```', '']
    if patch:
        L += ['The whole change (`src.patch`):', '', '```diff', patch.rstrip('\n'), '```', '']
    L += ['## Build', '', '```', f'npm run build -- --mods {name}', '```', '',
          'or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM\'s name in `output/`).', '']
    if j.get('needs'):
        L += ['Needs: ' + ', '.join(f'`{n}`' for n in j['needs']) + '.', '']
    L += ['- Shown under `nose4web` in the menu.'] + (['- Brought in by: `nose4web`.'] if j.get('recommended') else
                                                    ['- Not recommended: `nose4web` does not tick it.'])
    L += ['', 'What the build reads:', '', '- your NHL \'94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by '
          'its content), as every build needs', '']
    hunks = re.findall(r'^\+\+\+ b/(\S+)', patch, re.M)
    rows = [('mod.json', 'title, about, and how the build treats it (docs/MODS.md "mod.json")')]
    if patch:
        n = len(re.findall(r'^@@', patch, re.M))
        rows.append(('src.patch', f"its {n} hook{'s' if n != 1 else ''} into the stock code (below)"))
    for f in src:
        rows.append((f, (first_comment(open(os.path.join(d, f), encoding='latin1').read()).split('\n') or [''])[0]))
    if j.get('prebuild'):
        rows.append((j['prebuild'], 'run by the build before assembling (mod.json "prebuild")'))
    L += ['## Files', '', '| File | What |', '| --- | --- |'] + [f'| `{a}` | {b} |' for a, b in rows] + ['']
    if patch:
        L += ['## Hooks into the stock code', '',
              'Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that '
              'every hunk still applies to `src/`):', '', '| File | Routine |', '| --- | --- |']
        for part in re.split(r'^diff --git ', patch, flags=re.M)[1:]:
            f = re.search(r'^\+\+\+ b/(\S+)', part, re.M).group(1)
            where = {}
            for h in re.findall(r'^@@[^@]*@@ ?(\S*)', part, re.M):
                where[h or '(top)'] = where.get(h or '(top)', 0) + 1
            L += [f"| `{f}` | " + ', '.join(f"`{k}`" + (f' ({v} hunks)' if v > 1 else '') for k, v in where.items()) + ' |']
        L += ['']
    open(os.path.join(d, 'README.md'), 'w').write('\n'.join(L))
    print('README', name)
