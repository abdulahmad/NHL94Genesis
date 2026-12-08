"""Labels and source lines from a SNASM listing (output/obj/"nhl94 .lst")."""
import bisect, re


class Listing:
    def __init__(self, path):
        self.labels, self.lines = [], {}
        for l in open(path, encoding='latin-1'):
            l = l.rstrip('\r\n')
            if not re.match(r'^[0-9A-F]{8} ', l):
                continue
            a, code, src = int(l[:8], 16), l[9:36].strip(), l[36:]
            if code and a not in self.lines and not code.startswith('='):
                self.lines[a] = src.strip()
            lm = re.match(r'^([A-Za-z_][A-Za-z0-9_@]*)\b', src)
            if lm and ' equ ' not in src.lower() and ' rs.' not in src.lower() and '=' not in src.split(';')[0] \
                    and ' macro' not in src.lower() and a < 0x1000000:
                self.labels.append((a, lm.group(1)))
        self.labels.sort()
        self.addrs = [a for a, _ in self.labels]
        self.by_name = {}
        for a, n in self.labels:
            self.by_name.setdefault(n, a)

    def name(self, pc):
        i = bisect.bisect_right(self.addrs, pc) - 1
        return self.labels[i][1] if i >= 0 else '?'

    def addr(self, name):
        return self.by_name[name]
