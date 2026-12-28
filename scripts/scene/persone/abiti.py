"""Canotta, maglietta e pantaloncini: due pezzi piani (davanti e dietro) cuciti sui bordi e lasciati cadere sul
corpo con una piccola simulazione di stoffa. Il disegno è quello di src/components/scene/shirt-art.ts: le
sagome qui sotto sono le stesse, così stampa e cuciture combaciano.
"""
import numpy as np
from scipy import ndimage
from scipy.spatial import ConvexHull, Delaunay, cKDTree


def bezier(a, b, c, d, n=24):
    t = np.linspace(0, 1, n + 1)[1:, None]
    a, b, c, d = map(np.array, (a, b, c, d))
    return a * (1 - t) ** 3 + 3 * b * t * (1 - t) ** 2 + 3 * c * t**2 * (1 - t) + d * t**3


def path(start, *parts):
    pts = [np.array([start], float)]
    for p in parts:
        last = pts[-1][-1]
        pts.append(np.array([p], float) if len(p) == 2 and np.isscalar(p[0]) else bezier(last, *p))
    return np.concatenate(pts)


def flip(p, w):
    return np.column_stack([w - p[:, 0], p[:, 1]])[::-1]


def outlines(kind, front):
    """il contorno, in senso orario da destra del collo: (tratto, cucito?)"""
    if kind == "canotta":
        w, h = 720, 980
        neck = path((246, 26), ((290, 120), (330, 168), (360, 178))) if front else path((246, 26), ((268, 66), (312, 80), (360, 80)))
        strap = path((474, 26), (578, 48))
        arm = path((578, 48), ((568, 150), (574, 262), (684, 336)))
        side = path((684, 336), ((680, 540), (686, 760), (696, 950)))
        hem = path((696, 950), ((590, 964), (460, 968), (360, 968)))
        half = [(strap, True), (arm, False), (side, True), (hem, False)]
    elif kind == "maglietta":
        w, h = 1080, 980
        # collo più stretto che nel disegno appeso: addosso la costina tira
        deep = 102 if front else 52
        neck = path((452, 28), ((464, deep), (500, deep + 6), (540, deep + 6)))
        top = path((628, 28), (656, 29), ((724, 44), (780, 58), (828, 78)), ((912, 124), (988, 246), (1050, 372)))
        cuff = path((1050, 372), ((1002, 412), (940, 440), (880, 452)))
        under = path((880, 452), ((866, 412), (856, 380), (848, 350)), ((842, 560), (850, 760), (858, 950)))
        hem = path((858, 950), ((750, 966), (640, 968), (540, 968)))
        half = [(top, True), (cuff, False), (under, True), (hem, False)]
    else:  # pantaloncini
        w, h = 800, 660
        neck = path((205, 10), (400, 14 if front else 6))
        side = path((595, 10), ((634, 160), (668, 380), (692, 580)))
        # più lungo all'interno coscia: a gambe chiuse l'orlo resta dritto
        hem = path((692, 580), ((610, 606), (510, 630), (418, 644)))
        inner = path((418, 644), ((414, 530), (408, 430), (400, 352)))
        half = [(side, True), (hem, False), (inner, True)]
    whole = [(np.concatenate([neck, flip(neck, w)[1:]]), False)] + half
    other = [(flip(p, w), s) for p, s in reversed(half)]
    return (w, h), whole + other


def resample(p, step):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    n = max(1, int(round(d[-1] / step)))
    s = np.linspace(0, d[-1], n + 1)
    return np.column_stack([np.interp(s, d, p[:, k]) for k in (0, 1)])


def inside(poly, q):
    x, y = q[:, 0], q[:, 1]
    c = np.zeros(len(q), bool)
    a, b = poly, np.roll(poly, -1, 0)
    for (x0, y0), (x1, y1) in zip(a, b):
        hit = (y0 > y) != (y1 > y)
        c ^= hit & (x < (x1 - x0) * (y - y0) / ((y1 - y0) or 1e-9) + x0)
    return c


class Pattern:
    """cartamodello: triangoli, coordinate del disegno, cuciture. Uguale per tutti: cambiano solo le taglie."""

    def __init__(self, kind, step):
        self.kind = kind
        self.uv, self.tri, self.side, self.rim = [], [], [], []
        seam = {}
        self.particle = []  # quale punto della stoffa è ogni vertice (i cuciti sono lo stesso punto)
        count = 0
        for front in (True, False):
            (w, h), parts = outlines(kind, front)
            ring, tags = [], []
            for k, (p, sewn) in enumerate(parts):
                q = resample(p, step)[:-1]
                for j, xy in enumerate(q):
                    # il primo punto di un tratto appartiene alla cucitura se lo è uno dei due tratti che si toccano
                    s = sewn or (j == 0 and parts[k - 1][1])
                    ring.append(xy)
                    tags.append(s)
            ring = np.array(ring)
            rows = []
            dy = step * 0.866
            for r, y in enumerate(np.arange(0, h + dy, dy)):
                rows.append(np.column_stack([np.arange(0, w + step, step) + (step / 2 if r % 2 else 0), np.full(len(np.arange(0, w + step, step)), y)]))
            # simmetrico rispetto al centro
            grid = np.concatenate(rows) + [(w / 2) % step, 0]
            ok = inside(ring, grid)
            far = cKDTree(np.concatenate([ring, (ring + np.roll(ring, 1, 0)) / 2])).query(grid)[0] > step * 0.62
            pts = np.concatenate([ring, grid[ok & far]])
            T = Delaunay(pts).simplices
            T = T[inside(ring, pts[T].mean(1))]
            area = np.cross(np.c_[pts[T[:, 1]] - pts[T[:, 0]], np.zeros(len(T))], np.c_[pts[T[:, 2]] - pts[T[:, 0]], np.zeros(len(T))])[:, 2]
            T = T[abs(area) > step * step * 0.02]
            area = area[abs(area) > step * step * 0.02] if len(area) != len(T) else area
            T = np.where((area > 0)[:, None], T, T[:, [0, 2, 1]])
            # y del disegno va verso il basso: visto dal suo lato il pezzo ha i triangoli in senso antiorario
            T = T[:, [0, 2, 1]]
            base = len(self.uv)
            for i, xy in enumerate(pts):
                x = xy[0] if front else w - xy[0]
                key = None
                if i < len(ring) and tags[i]:
                    key = (round(x, 1), round(xy[1], 1))
                if key is not None and not front:
                    # la cucitura del dietro cade sul punto più vicino di quella davanti
                    near = min(seam, key=lambda q: (q[0] - key[0]) ** 2 + (q[1] - key[1]) ** 2)
                    self.particle.append(seam[near])
                else:
                    if key is not None:
                        seam[key] = count
                    self.particle.append(count)
                    count += 1
                self.uv.append([xy[0] / w, xy[1] / h])
                self.side.append(0 if front else 1)
                self.rim.append(1 if i < len(ring) and not tags[i] else 0)
            self.tri.append(T + base)
        self.size = (w, h)
        self.uv = np.array(self.uv)
        self.particle = np.array(self.particle)
        self.side = np.array(self.side)
        self.rim = np.array(self.rim, bool)
        self.tri = np.concatenate(self.tri)
        self.count = count

    def flat(self, W, H):
        """il cartamodello in metri (x verso la sinistra di chi lo porta, y verso il basso)"""
        x = (self.uv[:, 0] - 0.5) * W
        return np.column_stack([np.where(self.side == 0, x, -x), self.uv[:, 1] * H])


class Solid:
    """distanza dal corpo su una griglia: negativa dentro"""

    def __init__(self, V, tri, lo, hi, h=0.005):
        self.lo, self.h = np.array(lo, float), h
        n = np.ceil((np.array(hi) - lo) / h).astype(int) + 1
        cols, zs = [], []
        P = (V - self.lo) / h
        P = P + [0.0137, 0.0071, 0]
        A = P[tri]
        keep = (A[:, :, 0].max(1) >= 0) & (A[:, :, 0].min(1) < n[0]) & (A[:, :, 1].max(1) >= 0) & (A[:, :, 1].min(1) < n[1])
        for a, b, c in A[keep]:
            x0, x1 = int(np.ceil(max(0, min(a[0], b[0], c[0])))), int(np.floor(min(n[0] - 1, max(a[0], b[0], c[0]))))
            y0, y1 = int(np.ceil(max(0, min(a[1], b[1], c[1])))), int(np.floor(min(n[1] - 1, max(a[1], b[1], c[1]))))
            if x1 < x0 or y1 < y0:
                continue
            d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(d) < 1e-12:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1), indexing="ij")
            u = ((b[1] - c[1]) * (gx - c[0]) + (c[0] - b[0]) * (gy - c[1])) / d
            v = ((c[1] - a[1]) * (gx - c[0]) + (a[0] - c[0]) * (gy - c[1])) / d
            m = (u >= 0) & (v >= 0) & (u + v <= 1)
            if m.any():
                cols.append((gx[m] * n[1] + gy[m]))
                zs.append(u[m] * a[2] + v[m] * b[2] + (1 - u[m] - v[m]) * c[2])
        cols, zs = np.concatenate(cols), np.concatenate(zs)
        o = np.lexsort((zs, cols))
        cols, zs = cols[o], zs[o]
        first = np.r_[True, cols[1:] != cols[:-1]]
        start = np.maximum.accumulate(np.where(first, np.arange(len(cols)), 0))
        odd = (np.arange(len(cols)) - start) % 2
        flips = np.zeros((n[0] * n[1], n[2] + 1), np.int8)
        k = np.clip(np.ceil(zs).astype(int), 0, n[2])
        np.add.at(flips, (cols, k), np.where(odd == 0, 1, -1))
        solid = np.cumsum(flips, 1)[:, : n[2]].reshape(n[0], n[1], n[2]) > 0
        self.solid = solid
        self.set()

    def wrapped(self, P, tri):
        """lo stesso corpo con addosso un altro indumento: la maglia sta sopra ai pantaloncini"""
        shell = np.zeros_like(self.solid)
        for a in np.linspace(0, 1, 6):
            for b in np.linspace(0, 1 - a, 6):
                q = P[tri[:, 0]] * a + P[tri[:, 1]] * b + P[tri[:, 2]] * (1 - a - b)
                k = np.round((q - self.lo) / self.h).astype(int)
                ok = ((k >= 0) & (k < shell.shape)).all(1)
                shell[tuple(k[ok].T)] = True
        both = ndimage.binary_closing(shell, iterations=1) | self.solid
        for y in range(both.shape[1]):
            both[:, y] = ndimage.binary_fill_holes(both[:, y])
        out = object.__new__(Solid)
        out.lo, out.h, out.solid = self.lo, self.h, both
        out.set()
        return out

    def set(self):
        solid, h = self.solid, self.h
        self.d = ((ndimage.distance_transform_edt(~solid) - ndimage.distance_transform_edt(solid)) * h).astype(np.float32)
        self.d = ndimage.gaussian_filter(self.d, 0.8)
        self.g = np.stack(np.gradient(self.d, h), 0).astype(np.float32)

    def at(self, p):
        q = ((p - self.lo) / self.h).T
        d = ndimage.map_coordinates(self.d, q, order=1, mode="nearest")
        g = np.stack([ndimage.map_coordinates(a, q, order=1, mode="nearest") for a in self.g], 1)
        return d, g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-6)


def girth(points):
    q = points[ConvexHull(points).vertices]
    return np.linalg.norm(q - np.roll(q, 1, 0), axis=1).sum()


def drape(pat, flat, start, gap, solid, pinned=None, steps=200, rounds=44, gravity=1.6, bend=0.12, rib=None, snug=0.86):
    """flat: misure della stoffa; start: da dove parte ogni punto; gap: distanza minima dalla pelle"""
    n = pat.count
    tri = pat.particle[pat.tri]
    rest = {}
    opposite = {}
    for t, f in zip(tri, pat.tri):
        for a, b, c in ((0, 1, 2), (1, 2, 0), (2, 0, 1)):
            i, j = t[a], t[b]
            if i == j:
                continue
            key = (min(i, j), max(i, j))
            rest.setdefault(key, []).append(np.linalg.norm(flat[f[a]] - flat[f[b]]))
            opposite.setdefault(key, []).append((t[c], flat[f[c]], f[a], f[b]))
    E = np.array(list(rest))
    L = np.array([np.mean(v) for v in rest.values()])
    B, BL = [], []
    for key, o in opposite.items():
        if len(o) == 2 and o[0][0] != o[1][0]:
            same = o[0][2] in (o[1][2], o[1][3])
            if same:
                B.append((o[0][0], o[1][0]))
                BL.append(np.linalg.norm(o[0][1] - o[1][1]))
    B, BL = np.array(B), np.array(BL)
    if rib is not None:
        # coste elastiche: lungo quel bordo la stoffa è più corta e tiene la forma
        on = np.zeros(n, bool)
        on[pat.particle[rib]] = True
        L = np.where(on[E[:, 0]] & on[E[:, 1]], L * snug, L)
    I, J = np.r_[E[:, 0], B[:, 0]], np.r_[E[:, 1], B[:, 1]]
    R = np.r_[L, BL]
    K = np.r_[np.ones(len(E)), np.full(len(B), bend)]
    deg = np.maximum(np.bincount(I, K, n) + np.bincount(J, K, n), 1e-6)
    P = np.zeros((n, 3))
    cnt = np.bincount(pat.particle, minlength=n)[:, None]
    np.add.at(P, pat.particle, start)
    P /= cnt
    G = np.zeros(n)
    np.maximum.at(G, pat.particle, gap)
    Q = P.copy()
    dt = 1 / 60
    pin = pinned(P) if pinned else None
    for s in range(steps):
        vel = (P - Q) * (0.93 if s < steps * 0.7 else 0.8)
        Q = P.copy()
        P = P + vel
        P[:, 1] -= gravity * dt * dt * min(1, s / 40)
        for r in range(rounds):
            d = P[J] - P[I]
            l = np.linalg.norm(d, axis=1)
            c = (d * ((l - R) / np.maximum(l, 1e-6) * 0.5 * K)[:, None])
            for k in range(3):
                P[:, k] += (np.bincount(I, c[:, k], n) - np.bincount(J, c[:, k], n)) / deg * 1.7
            if pin:
                P = pin(P)
            if r % 5 == 4:
                # spesso, altrimenti il peso tira la stoffa attraverso le spalle
                dist, g = solid.at(P)
                m = dist < G
                P[m] += g[m] * (G - dist)[m][:, None]
        # attrito con la pelle
        Q[m] += (P[m] - Q[m]) * 0.7
    return P[pat.particle]


def torso(base, V, part):
    """i punti del corpo che appartengono soprattutto a certe ossa"""
    names = base.bones
    ids = base.body_ids
    own = np.array([names[k] for k in base.w[ids].argmax(1)])
    return ids[np.array([any(o.startswith(p) for p in part) for o in own])]


def dress(base, V, joints, shirt, shorts, staff, solid=None):
    """veste una persona: posizioni dei vertici di maglia e pantaloncini"""
    J = dict(zip(base.bones, joints))
    tri = base.body[:, :, 0]
    lo, hi = [-0.52, J["calf_l"][1] - 0.02, V[base.body_ids][:, 2].min() - 0.14], [0.52, J["head"][1], 0.42]
    solid = solid or Solid(V, tri, lo, hi)
    trunk = V[torso(base, V, ("spine", "pelvis", "clavicle", "thigh"))]
    level = lambda y, r=0.02: trunk[abs(trunk[:, 1] - y) < r]

    # ---- pantaloncini: elastico in vita, larghi sulla coscia, orlo appena sopra il ginocchio
    hipY = J["thigh_l"][1]
    waistY = hipY + 0.085
    hips = max(girth(level(hipY - d)[:, [0, 2]]) for d in (0.02, 0.05, 0.08))
    W = (hips / 2 + 0.075) * 800 / 470
    H = (waistY - (J["calf_l"][1] + 0.07)) * 660 / 600
    flat = shorts.flat(W, H)
    c = level(waistY).mean(0)
    # il cavallo sta un po' sotto a quello del corpo
    y = waistY + H * 10 / 660 - flat[:, 1]
    wide = np.interp(shorts.uv[:, 1] * 660, [0, 200, 600], [0.36, 0.6, 0.85]) * W / 2
    bulge = np.sqrt(np.clip(1 - (flat[:, 0] / wide) ** 2, 0, 1))
    legs = np.clip(abs(flat[:, 0]) / (0.05 * W), 0, 1) ** 0.5
    low = smoothstep(260, 380, shorts.uv[:, 1] * 660)
    depth = 0.17 * bulge * (1 - low * (1 - legs))
    start = np.column_stack([flat[:, 0] * 0.86, y, c[2] + np.where(shorts.side == 0, 1, -1) * depth + 0.01])
    waist = np.unique(shorts.particle[shorts.uv[:, 1] < 0.03])

    def hold(P0):
        at = level(waistY, 0.015)
        cx, cz = (at[:, 0].min() + at[:, 0].max()) / 2, (at[:, 2].min() + at[:, 2].max()) / 2
        rx, rz = np.ptp(at[:, 0]) / 2 + 0.006, np.ptp(at[:, 2]) / 2 + 0.006
        a = np.arctan2((P0[waist, 2] - cz) / rz, (P0[waist, 0] - cx) / rx)
        ring = np.column_stack([cx + rx * np.cos(a), np.full(len(a), waistY), cz + rz * np.sin(a)])

        def pin(P):
            P[waist] = ring
            return P
        return pin

    flat2 = flat.copy()
    S = drape(shorts, flat2, start, np.full(len(start), 0.007), solid, pinned=hold, bend=0.1)

    # ---- maglia: aderisce a spalle e petto, poi scende dritta oltre la vita
    armpit = J["upperarm_l"][1] - 0.11
    chest = max(girth(level(armpit - d)[:, [0, 2]]) for d in (0.0, 0.03, 0.06))
    belly = max(girth(level(J["spine_01"][1] + d)[:, [0, 2]]) for d in (-0.06, 0, 0.06))
    half = max(chest / 2 + (0.05 if not staff else 0.075), belly / 2 + 0.045)
    W = half * (720 / 648 if not staff else 1080 / 624)
    H = (J["neck_01"][1] - J["thigh_l"][1] + 0.115) * 980 / 940
    flat = shirt.flat(W, H)
    ridge = J["neck_01"][1] + 0.035
    v = shirt.uv[:, 1] * 980
    x = flat[:, 0]
    unit = W / shirt.size[0]
    if staff:
        # la manica segue il braccio, che a riposo scende di lato
        out = np.clip((abs(x) - 0.27 * half / 0.5) / 0.2, 0, 1)
    drop = np.interp(abs(x) / unit, [0, 114, 218, 288], [0, 0, 22, 78]) * unit
    y = ridge - v * H / 980 + 0.02
    seamV = np.interp(abs(x) / unit, [0, 114, 218, 288, 380, 450, 510], [28, 28, 48, 78, 160, 262, 372])
    over = np.sqrt(np.clip((v - seamV) / 110, 0, 1))
    edge = np.interp(v, [0, 336, 968], [330, 326, 338]) * unit
    if staff:
        edge = np.where(v < 452, np.interp(v, [28, 78, 246, 372, 452], [120, 290, 450, 512, 345]), 318) * unit
    round_ = np.sqrt(np.clip(1 - (x / np.maximum(edge, abs(x) + 1e-6)) ** 2, 0, 1))
    mid = level(armpit)[:, 2]
    cz = (mid.min() + mid.max()) / 2 - 0.005
    deep = np.ptp(mid) / 2 + 0.05
    z = cz + np.where(shirt.side == 0, 1, -1) * deep * over * round_
    start = np.column_stack([x * 0.93, y, z])
    neck = shirt.rim & (shirt.uv[:, 1] * 980 < 200) & (abs(x) / unit < 118)
    M = drape(shirt, flat, start, np.full(len(start), 0.009), solid.wrapped(S, shorts.tri), bend=0.1, rib=neck, snug=0.72 if staff else 0.86)
    return M, S, solid


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def carry(base, V, points, bones, pat, rounds=6, k=10):
    """quali ossa trascinano la stoffa: quelle della pelle che c'è sotto"""
    ids = base.body_ids
    on = np.array([any(b.startswith(p) for p in bones) for b in base.bones])
    w = base.w[ids] * on
    ok = w.sum(1) > 0.6
    ids, w = ids[ok], w[ok] / w[ok].sum(1, keepdims=True)
    d, i = cKDTree(V[ids]).query(points, k=k)
    q = 1 / (d + 0.01) ** 2
    out = (w[i] * q[:, :, None]).sum(1) / q.sum(1)[:, None]
    n = pat.count
    P = np.zeros((n, out.shape[1]))
    np.add.at(P, pat.particle, out)
    P /= np.bincount(pat.particle, minlength=n)[:, None]
    e = pat.particle[np.concatenate([pat.tri[:, [0, 1]], pat.tri[:, [1, 2]], pat.tri[:, [2, 0]]])]
    for _ in range(rounds):
        s = np.zeros_like(P)
        np.add.at(s, e[:, 0], P[e[:, 1]])
        np.add.at(s, e[:, 1], P[e[:, 0]])
        P = 0.4 * P + 0.6 * s / np.maximum(np.bincount(e.ravel(), minlength=n), 1)[:, None]
    return (P / P.sum(1, keepdims=True))[pat.particle]
