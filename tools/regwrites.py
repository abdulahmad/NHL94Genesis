#!/usr/bin/env python3
# regwrites.py LST LABEL [LABEL...]: every data/address register the code reachable from LABEL may write, found by
# walking the assembler listing (branches, bsr/jsr to labels, fall-through; stops at rts/rte/jmp (An)/illegal).
# Per routine it also lists the registers the routine saves with a movem to -(sp) as its FIRST instruction and
# restores with movem (sp)+ before EVERY rts it reaches; those count as kept for its callers. A register written
# only inside such a save is not reported for the caller. Used by the speed mods to show that a stock movem can
# save fewer registers (every claim still gets a self-check build: mods/speed*/test).
import re, sys
from collections import defaultdict

lst, labels = sys.argv[1], sys.argv[2:]
rows = []                                   # (addr, label or None, mnemonic, operands)
glob = None
for l in open(lst, encoding='latin-1'):
    l = l.rstrip('\r\n')
    if len(l) < 37 or not re.match(r'^[0-9A-F]{8} ', l): continue
    addr = int(l[:8], 16); src = l[36:]
    code = src.split(';')[0]
    m = re.match(r'^([A-Za-z_.@][A-Za-z0-9_.@]*):?', code)
    lab = None
    if m and not code[:1].isspace():
        lab = m.group(1)
        if not lab.startswith('.'): glob = lab
        else: lab = f'{glob}{lab}'
        code = code[m.end():]
    parts = code.split(None, 1)
    if lab: rows.append((addr, lab, None, None))
    if parts:
        mn = parts[0].lower(); ops = parts[1].strip() if len(parts) > 1 else ''
        rows.append((addr, None, mn, ops))
labaddr = {}; gl = None
for i, (a, lab, mn, ops) in enumerate(rows):
    if lab: labaddr.setdefault(lab, i)

def scope_of(i):
    for j in range(i, -1, -1):
        lab = rows[j][1]
        if lab and '.' not in lab[1:]: return lab
    return ''

REG = r'(?:[da][0-7]|sp)'
def regs_in(s):
    out = set()
    for m in re.finditer(r'\b([da])([0-7])\s*-\s*([da])([0-7])\b|\b([da][0-7]|sp)\b', s.lower()):
        if m.group(1):
            k1, n1, k2, n2 = m.group(1), int(m.group(2)), m.group(3), int(m.group(4))
            seq = [f'{k}{n}' for k in 'da' for n in range(8)]
            a, b = seq.index(f'{k1}{n1}'), seq.index(f'{k2}{n2}')
            out |= set(seq[a:b + 1])
        else: out.add(m.group(5).replace('sp', 'a7'))
    return out

def split_ops(ops):
    depth = 0; cur = ''; out = []
    for ch in ops:
        if ch == '(' : depth += 1
        if ch == ')' : depth -= 1
        if ch == ',' and depth == 0: out.append(cur.strip()); cur = ''
        else: cur += ch
    if cur.strip(): out.append(cur.strip())
    return out

def writes(mn, ops):
    base = mn.split('.')[0]
    o = split_ops(ops)
    w = set()
    # address register post-increment / pre-decrement anywhere
    for x in o:
        m = re.match(r'^-?\((a[0-7]|sp)\)\+?$', x.lower())
        if m and (x.endswith('+') or x.startswith('-')): w.add(m.group(1).replace('sp', 'a7'))
    if base in ('cmp', 'cmpi', 'cmpa', 'cmpm', 'tst', 'btst', 'bra', 'bsr', 'jsr', 'jmp', 'rts', 'rte', 'nop', 'illegal', 'trap', 'stop', 'pea') or base.startswith('b') and base not in ('bchg', 'bclr', 'bset'):
        if base == 'pea': w.add('a7')
        return w
    if base == 'movem':
        if len(o) == 2 and not re.match(r'^-?\(', o[1]) and not re.match(r'^\$|^[A-Za-z(]', o[1].strip()) or (len(o) == 2 and regs_in(o[1]) and '(' not in o[1]):
            w |= regs_in(o[1])
        return w
    if base == 'exg': return w | regs_in(ops)
    if base.startswith('db'): return w | regs_in(o[0])
    if base in ('swap', 'ext', 'extb', 'neg', 'negx', 'not', 'clr', 'tas') or base.startswith('s') and base not in ('sub', 'suba', 'subi', 'subq', 'subx', 'swap', 'sbcd'):
        d = o[-1] if o else ''
        return w | ({d.lower()} if re.match(r'^[da][0-7]$', d.lower()) else set())
    if base in ('lea', 'movea', 'adda', 'suba') or (base == 'move' and o and re.match(r'^a[0-7]$|^sp$', o[-1].lower())):
        d = o[-1].lower().replace('sp', 'a7')
        return w | {d}
    if o:
        d = o[-1].lower()
        if re.match(r'^[da][0-7]$', d): w.add(d)
        if d == 'sp': w.add('a7')
    return w

def target(i, opnd):
    t = opnd.split(',')[-1].strip()
    t = re.sub(r'^\((.*)\)(\.[lw])?$', r'\1', t)
    if t.startswith('.'): t = scope_of(i) + t
    return labaddr.get(t)

memo = {}
def routine(start, stack=()):
    """(written registers, saved registers) of the routine at row start"""
    if start in memo: return memo[start]
    if start in stack: return set(), set()
    memo[start] = (set(), set())
    w = set(); saved = set(); first = True; seen = set(); work = [start]; rts_ok = True; save_used = False
    j = start
    while j < len(rows) and rows[j][2] is None: j += 1
    if j < len(rows) and rows[j][2].startswith('movem') and split_ops(rows[j][3])[-1].strip().lower() == '-(sp)':
        saved = regs_in(split_ops(rows[j][3])[0])
    while work:
        i = work.pop()
        while i < len(rows):
            if i in seen: break
            seen.add(i)
            a, lab, mn, ops = rows[i]
            if mn is None: i += 1; continue
            base = mn.split('.')[0]
            if base in ('rts', 'rte', 'rtr'):
                k = i - 1
                while k >= 0 and rows[k][2] is None: k -= 1
                if saved and not (rows[k][2].startswith('movem') and split_ops(rows[k][3])[0].strip().lower() == '(sp)+' and saved <= regs_in(split_ops(rows[k][3])[1])):
                    rts_ok = False
                break
            if base in ('bsr', 'jsr'):
                t = target(i, ops)
                if t is None:
                    print(f'  ?? unknown call target at {a:06X}: {mn} {ops}', file=sys.stderr)
                else:
                    cw, cs = routine(t, stack + (start,))
                    w |= cw
                i += 1; continue
            if base == 'jmp' or base == 'bra':
                t = target(i, ops)
                if t is None: print(f'  ?? unknown jump at {a:06X}: {mn} {ops}', file=sys.stderr); break
                work.append(t); break
            if base.startswith('b') and base not in ('bchg', 'bclr', 'bset', 'btst'):
                t = target(i, ops)
                if t is not None: work.append(t)
                i += 1; continue
            if base.startswith('db'):
                t = target(i, ops)
                if t is not None: work.append(t)
            w |= writes(mn, ops)
            if base == 'illegal': break
            i += 1
    if saved and rts_ok: w -= saved
    else: saved = set()
    w.discard('a7')
    memo[start] = (w, saved)
    return w, saved

for L in labels:
    if L not in labaddr: print(L, 'not found'); continue
    w, s = routine(labaddr[L])
    print(f'{L}: writes {" ".join(sorted(w))}' + (f'  (keeps {" ".join(sorted(s))})' if s else ''))
