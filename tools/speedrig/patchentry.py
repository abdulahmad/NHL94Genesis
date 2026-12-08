#!/usr/bin/env python3
"""Add a speed mod entry jump to mods/speed/src.patch: the first N instructions after LABEL become `jmp (FAST).l` plus a comment.
The replaced lines must be exactly 6 bytes long (the jump's size) so no stock address moves:
check with the build listing. usage: patchentry.py FILE LABEL N FAST"""
import subprocess, sys
f, label, n, fast = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
subprocess.run(['git', 'apply', 'mods/speed/src.patch'], check=True)
try:
    lines = open(f, newline='').read().split('\n')
    i = next(k for k, l in enumerate(lines) if l.split(';')[0].strip() == label or l.startswith(label + '\t') or l.startswith(label + ' '))
    j = i + 1
    while lines[j].split(';')[0].strip() == '':           # comment lines under the label stay
        j += 1
    gone = [l.strip() for l in lines[j:j + n]]
    lines[j:j + n] = [f'\tjmp\t({fast}).l\t\t;speed mod: the whole routine (6 bytes, as: {" / ".join(x.split(";")[0].strip() for x in gone)})']
    open(f, 'w', newline='').write('\n'.join(lines))
    d = subprocess.run(['git', 'diff', 'src'], check=True, capture_output=True, text=True).stdout
    open('mods/speed/src.patch', 'w').write(d)
finally:
    subprocess.run(['git', 'checkout', 'src'], check=True)
print('replaced:', gone)
