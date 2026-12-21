"""Fewest hardware sprites for a frame (Abdul 2026-12-20: optimize for the hardware sprites; do it unlike the game where
that is better, as long as no frame information is dropped).

min_split(pixels) finds, for a picture whose drawn pixels are grouped by palette line, the split into pieces (rectangles
of 1-4 x 1-4 tiles, one palette line each) with the fewest pieces, then the fewest tiles, within a tile budget. Every
pixel lands in a piece of its own line, so nothing is dropped. Each line gets its own 8 x 8 grid offset (pieces are
placed per pixel, so lines need not share one). Exact search: for every offset and piece count, a depth-first cover of
the line's tile mask (anchor = first uncovered tile, column-major; rectangles with an empty edge are skipped, since a
smaller one covers the same tiles)."""
import functools


def _rects(H, W, mask):
    """candidate rectangles by anchor cell: bit index (x*H+y) -> [(bits, tiles, (x, y, w, h))], tight to the mask"""
    out = {}
    for x0 in range(W):
        for y0 in range(H):
            for w in range(1, 5):
                for h in range(1, 5):
                    if x0 + w > W or y0 + h > H: continue
                    cells = [(x, y) for x in range(x0, x0 + w) for y in range(y0, y0 + h)]
                    bits = 0
                    for x, y in cells: bits |= 1 << (x * H + y)
                    m = bits & mask
                    if not m: continue
                    # tight: every edge row / column holds a mask tile
                    def has(xs, ys): return any(mask >> (x * H + y) & 1 for x in xs for y in ys)
                    if not (has([x0], range(y0, y0 + h)) and has([x0 + w - 1], range(y0, y0 + h))
                            and has(range(x0, x0 + w), [y0]) and has(range(x0, x0 + w), [y0 + h - 1])): continue
                    b = m
                    while b:
                        lo = b & -b; i = lo.bit_length() - 1
                        out.setdefault(i, []).append((bits, w * h, (x0, y0, w, h)))
                        b ^= lo
    for i in out: out[i].sort(key=lambda r: -r[1])
    return out


def _best_cover(H, W, mask, kmax, tmax):
    """{k: (tiles, rects)} the fewest tiles for each piece count k <= kmax within tmax tiles"""
    R = _rects(H, W, mask); res = {}
    for k in range(1, kmax + 1):
        best = [tmax + 1, None]

        def dfs(rem, cov, kl, used, chosen):
            if not rem:
                if used < best[0]: best[0] = used; best[1] = list(chosen)
                return
            n = bin(rem).count('1')
            if kl == 0 or n > 16 * kl or used + n >= best[0]: return
            i = (rem & -rem).bit_length() - 1
            for bits, t, r in R.get(i, ()):
                if bits & cov or used + t >= best[0]: continue
                chosen.append(r); dfs(rem & ~bits, cov | bits, kl - 1, used + t, chosen); chosen.pop()
        dfs(mask, 0, k, 0, [])
        if best[1] is not None:
            res[k] = (best[0], best[1])
            if best[0] == bin(mask).count('1'): break   # no more pieces can lower the tiles
    return res


def min_front(pts, tmax, kmax=8):
    """pts: {line: [(ax, ay), ...]} anchor-relative pixels; -> {pieces: (fewest tiles, [(X, Y, w, h, line)])}, {} = none"""
    fronts = {}
    for ln, P in pts.items():
        if not P: continue
        x0 = min(p[0] for p in P); y0 = min(p[1] for p in P)
        fr = {}
        for sy in range(8):
            for sx in range(8):
                cells = {((ax - x0 + sx) // 8, (ay - y0 + sy) // 8) for ax, ay in P}
                W = max(c[0] for c in cells) + 1; H = max(c[1] for c in cells) + 1
                mask = 0
                for cx, cy in cells: mask |= 1 << (cx * H + cy)
                for k, (t, rs) in _best_cover(H, W, mask, kmax, tmax).items():
                    if k not in fr or t < fr[k][0]:
                        fr[k] = (t, [(x0 - sx + x * 8, y0 - sy + y * 8, w, h, ln) for x, y, w, h in rs])
        if not fr: return {}
        fronts[ln] = fr
    # lines combined: for each total piece count, the fewest tiles (within tmax / kmax)
    front = {0: (0, [])}
    for ln in sorted(fronts):
        nf = {}
        for k0, (t0, l0) in front.items():
            for kk, (tt, rs) in fronts[ln].items():
                k, t = k0 + kk, t0 + tt
                if k <= kmax and t <= tmax and (k not in nf or t < nf[k][0]): nf[k] = (t, l0 + rs)
        front = nf
    return {k: v for k, v in front.items() if k}


def min_split(pts, tmax, kmax=8):
    """pts: {line: [(ax, ay), ...]} anchor-relative pixels; -> (pieces, tiles, [(X, Y, w, h, line)]) or None"""
    f = min_front(pts, tmax, kmax)
    if not f: return None
    k = min(f); return (k, f[k][0], f[k][1])
