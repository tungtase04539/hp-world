# N1 — tiện ích toán chung (không phụ thuộc bpy để test được bằng python thường).
import math

def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x

def lerp(a, b, t):
    return a + (b - a) * t

def smoothstep(e0, e1, x):
    t = clamp((x - e0) / (e1 - e0)) if e1 != e0 else (1.0 if x >= e1 else 0.0)
    return t * t * (3 - 2 * t)

def smoother(t):
    t = clamp(t)
    return t * t * t * (t * (t * 6 - 15) + 10)

def catmull(p0, p1, p2, p3, t):
    t2, t3 = t * t, t * t * t
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)

def keys(t, kv, period=None):
    """Khoá (thời điểm, giá trị) nội suy Catmull-Rom (đường cong mượt, liên tục vận tốc).
    period: clip lặp — khoá cuối nối khoá đầu (không cần lặp lại khoá t=period)."""
    ts = [k[0] for k in kv]; vs = [k[1] for k in kv]
    n = len(kv)
    if n == 1:
        return vs[0]
    if period:
        t = ts[0] + ((t - ts[0]) % period)
        ext_t = ts + [ts[0] + period]
        i = n - 1
        for k in range(n):
            if ext_t[k] <= t < ext_t[k + 1]:
                i = k
                break
        t0, t1 = ext_t[i], ext_t[i + 1]
        u = (t - t0) / (t1 - t0) if t1 > t0 else 0.0
        p0 = vs[(i - 1) % n]; p1 = vs[i % n]; p2 = vs[(i + 1) % n]; p3 = vs[(i + 2) % n]
        return catmull(p0, p1, p2, p3, clamp(u))
    if t <= ts[0]:
        return vs[0]
    if t >= ts[-1]:
        return vs[-1]
    for i in range(n - 1):
        if ts[i] <= t <= ts[i + 1]:
            u = (t - ts[i]) / (ts[i + 1] - ts[i])
            p0 = vs[i - 1] if i > 0 else 2 * vs[0] - vs[1]
            p3 = vs[i + 2] if i + 2 < n else 2 * vs[-1] - vs[-2]
            return catmull(p0, vs[i], vs[i + 1], p3, u)
    return vs[-1]

def interp_rows(knots, s):
    """knots: [(s, v0, v1, ...)] tăng dần theo s → bộ giá trị nội suy Catmull-Rom tại s."""
    n = len(knots)
    if s <= knots[0][0]:
        return list(knots[0][1:])
    if s >= knots[-1][0]:
        return list(knots[-1][1:])
    for i in range(n - 1):
        if knots[i][0] <= s <= knots[i + 1][0]:
            u = (s - knots[i][0]) / (knots[i + 1][0] - knots[i][0])
            out = []
            for c in range(1, len(knots[0])):
                p1 = knots[i][c]; p2 = knots[i + 1][c]
                p0 = knots[i - 1][c] if i > 0 else 2 * p1 - p2
                p3 = knots[i + 2][c] if i + 2 < n else 2 * p2 - p1
                out.append(catmull(p0, p1, p2, p3, u))
            return out
    return list(knots[-1][1:])

def inverse_cdf(density, a, b, n, samples=4000):
    """n+1 điểm từ a tới b phân bố theo mật độ density(x) (lưới không đều: dày ở mắt/mũi/miệng)."""
    xs = [a + (b - a) * i / samples for i in range(samples + 1)]
    cdf = [0.0]
    for i in range(samples):
        cdf.append(cdf[-1] + 0.5 * (density(xs[i]) + density(xs[i + 1])) * (xs[i + 1] - xs[i]))
    tot = cdf[-1]
    out, j = [], 0
    for k in range(n + 1):
        target = tot * k / n
        while j < samples and cdf[j + 1] < target:
            j += 1
        c0, c1 = cdf[j], cdf[min(j + 1, samples)]
        u = (target - c0) / (c1 - c0) if c1 > c0 else 0.0
        out.append(xs[j] + (xs[min(j + 1, samples)] - xs[j]) * u)
    out[0], out[-1] = a, b
    return out

def hash01(i, seed=0):
    x = (i * 374761393 + seed * 668265263) & 0xffffffff
    x = ((x ^ (x >> 13)) * 1274126177) & 0xffffffff
    return ((x ^ (x >> 16)) & 0xffff) / 65535.0

def gauss(d2):
    return math.exp(-d2)
