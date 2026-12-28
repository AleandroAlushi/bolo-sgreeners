"""I capelli: ciocche che crescono dalla testa di ciascuno, con taglio, direzione e ricci presi dalle foto.

Ogni ciocca è una linea di punti; il disegno (persons.ts) la trasforma in un nastro sottile.
Le lunghezze sono in centimetri.
"""
import numpy as np
from scipy import ndimage
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

from corpo import HEAD, normals, scalp, smooth

# un taglio di partenza: ogni persona cambia solo quello che la distingue
CUT = dict(
    top=5.0,  # sopra
    front=5.0,  # ciuffo o frangia
    side=2.0,  # lati, in alto
    edge=0.6,  # lati, in basso (sfumatura)
    back=2.5,  # dietro
    nape=0.8,  # nuca
    comb=(0.0, 0.5),  # verso dove va il sopra: (verso la sua sinistra, in avanti)
    fringe=None,  # se diverso dal resto, verso dove va il ciuffo davanti
    lift=0.5,  # quanto parte dritto dalla testa
    weight=0.5,  # quanto ricade
    curl=0.0,  # raggio del riccio
    pitch=3.0,  # passo del riccio
    messy=0.25,  # quanto è spettinato
    clump=0.4,  # quanto si riunisce in ciocche
    part=None,  # riga: a che x (cm dal centro); i capelli vanno dai due lati
    count=3000,
    points=7,
    wide=2.5,  # larghezza di una ciocca in millimetri
)


def noise(p, k, seed):
    """rumore morbido nello spazio: ciocche vicine si somigliano"""
    r = np.random.default_rng(seed)
    out = 0
    for _ in range(5):
        a = r.normal(size=3)
        out = out + np.sin(p @ (a / np.linalg.norm(a)) * k * r.uniform(0.7, 1.5) + r.uniform(0, 6.28))
    return out / 2.4


class Sagoma:
    """I capelli della foto, visti dalla stessa posizione: dove arrivano, dove comincia la pelle."""

    def __init__(self, volto, V, kit):
        c = volto["cam"]
        self.c, self.R = c[:3], Rotation.from_rotvec(c[3:6]).as_matrix()
        self.tx, self.ty, self.d, self.f, self.cx, self.cy = c[6:]
        self.mask = volto["mask"].astype(float) / 255
        self.cute = volto["cute"]
        self.box = volto["box"]
        # la testa della persona è quella misurata, spostata sulle sue spalle
        base = kit.base
        A = base.average[base.body_ids]
        top = base.body_ids[A[:, 1] > 8.0]
        face = base.body_ids[(A[:, 1] > 7.2) & (A[:, 1] < 7.9) & (A[:, 2] > 0.8)]
        self.move = (V[face] - (kit.head + volto["d"])[face]).mean(0)
        # la testa nuda, da davanti: quanto è larga e alta in ogni direzione
        self.mid = self.see(V[top].mean(0)[None])[0]
        # (senza le orecchie, che sporgono)
        bare = base.body_ids[(A[:, 1] > 7.45) & ((abs(A[:, 0]) < 0.79) | (A[:, 1] > 8.35))]
        a, r = self.polar(self.see(V[bare]))
        self.skull = self.edge(a, r, 100)
        # fin dove arrivano i capelli nella foto: si cammina dal centro in fuori
        n = self.mask.shape[0]
        self.hair = np.zeros(self.BINS)
        for k in range(self.BINS):
            t = (k + 0.5) / self.BINS * 2 * np.pi - np.pi
            # si cammina dal centro in fuori finché c'è testa, viso o capelli: quel che ricomincia più in là è lo sfondo
            s = np.arange(self.skull[k] * 0.6, 0.5, 0.002)
            x, y = self.mid[0] + s * np.cos(t), self.mid[1] + s * np.sin(t)
            at = [(y * n).clip(0, n - 1), (x * n).clip(0, n - 1)]
            hair, skin = (ndimage.map_coordinates(self.mask[..., c], at, order=1) for c in (0, 1))
            gap = np.convolve(hair + skin < 0.5, np.ones(5), "valid") >= 5
            self.hair[k] = s[gap.argmax()] if gap.any() else self.skull[k]
        self.hair = np.maximum(ndimage.median_filter(self.hair, 5, mode="wrap"), self.skull)
        self.hair = ndimage.gaussian_filter1d(self.hair, 0.8, mode="wrap")
        # di quanto la chioma sporge dalla testa, in metri, girando attorno; sotto le orecchie non si misura
        self.thick = (ndimage.gaussian_filter1d(self.hair, 1.5, mode="wrap") - self.skull) * self.metres
        t = (np.arange(self.BINS) + 0.5) / self.BINS * 2 * np.pi - np.pi
        self.good = np.sin(t) < 0.5
        self.thick = self.thick * smooth(0.6, 0.35, np.sin(t))
        self.mean = float(np.median(self.thick[np.sin(t) < 0].clip(0.002, 0.08)))

    def widen(self, V, avg, side, top):
        """Il cranio: sotto capelli di cui si sa la lunghezza (cm, ai lati e sopra) la testa dev'essere larga di conseguenza."""
        t = (np.arange(self.BINS) + 0.5) / self.BINS * 2 * np.pi - np.pi
        up = smooth(0.35, 0.95, -np.sin(t))
        under = (side * 0.62 * (1 - up) + top * 0.72 * up) / 100
        more = (self.thick - under).clip(0, 0.016) * smooth(0.12, -0.12, np.sin(t))
        more = ndimage.gaussian_filter1d(more, 2.5, mode="wrap")
        a, r = self.polar(self.see(V))
        x = (a + np.pi) / (2 * np.pi) * self.BINS - 0.5
        pick = lambda e: np.interp(x, np.arange(self.BINS), e, period=self.BINS)
        k = (r / np.maximum(pick(self.skull), 1e-3)).clip(0, 1.1) ** 2.5 * smooth(7.7, 8.2, avg[:, 1])
        # le orecchie si spostano intere, con la testa
        return V + np.column_stack([np.cos(a), -np.sin(a), 0 * a]) @ self.R * (pick(more) * k)[:, None]

    def depth(self, N):
        """quanto è spessa la chioma dove la testa guarda verso N: misurata di profilo, supposta davanti e dietro"""
        n = N @ self.R.T
        a = np.arctan2(-n[:, 1], n[:, 0])
        x = (a + np.pi) / (2 * np.pi) * self.BINS - 0.5
        side = np.interp(x, np.arange(self.BINS), self.thick, period=self.BINS)
        k = (n[:, 0] ** 2 + n[:, 1] ** 2).clip(0, 1)
        top = float(np.median(self.thick[(np.arange(self.BINS) > self.BINS * 0.19) & (np.arange(self.BINS) < self.BINS * 0.31)]))
        return (side * k + (0.55 * top + 0.35 * self.mean) * (1 - k)).clip(0.002, 0.085)

    BINS = 90

    def see(self, P):
        """dove cade un punto nel riquadro della maschera (0…1, y verso il basso)"""
        q = (P - self.move - self.c) @ self.R.T
        z = self.d - q[:, 2]
        u, v = self.cx + self.f * (q[:, 0] + self.tx) / z, self.cy - self.f * (q[:, 1] + self.ty) / z
        return np.column_stack([(u - self.box[0]) / self.box[2], (v - self.box[1]) / self.box[2]])

    @property
    def metres(self):
        """quanti metri vale tutto il riquadro, alla distanza della testa"""
        return self.box[2] * self.d / self.f

    def polar(self, q):
        d = q - self.mid
        return np.arctan2(d[:, 1], d[:, 0]), np.hypot(*d.T)

    def edge(self, a, r, pct):
        k = ((a + np.pi) / (2 * np.pi) * self.BINS).astype(int) % self.BINS
        e = np.array([np.percentile(r[k == i], pct) if (k == i).sum() > 2 else np.nan for i in range(self.BINS)])
        bad = np.isnan(e)
        e[bad] = np.interp(np.where(bad)[0], np.where(~bad)[0], e[~bad], period=self.BINS)
        return ndimage.gaussian_filter1d(e, 1.0, mode="wrap")

    def at(self, q, layer):
        n = self.mask.shape[0]
        return ndimage.map_coordinates(self.mask[..., layer], [(q[:, 1] * n).clip(0, n - 1), (q[:, 0] * n).clip(0, n - 1)], order=1)

    def scalp(self, uv):
        """dove volti.py ha dipinto i capelli sulla pelle distesa: le ciocche crescono lì, e solo lì"""
        h, w = self.cute.shape
        x, y = (uv[:, 0] - HEAD[0]) / (HEAD[2] - HEAD[0]) * w, (1 - (uv[:, 1] - HEAD[1]) / (HEAD[3] - HEAD[1])) * h
        return ndimage.map_coordinates(self.cute, [y - 0.5, x - 0.5], order=1, mode="nearest")

    def swell(self, P, N):
        """gli ultimi ritocchi: gonfia o schiaccia la chioma finché, da davanti, arriva dove arriva nella foto. N: dove guarda la testa lì sotto"""
        shape = P.shape
        # solo le ciocche di profilo: quelle davanti e dietro non fanno la sagoma
        near = smooth(0.6, 0.9, np.hypot(*(N @ self.R.T)[:, :2].T))
        P = P.reshape(-1, 3).copy()
        for _ in range(3):
            a, r = self.polar(self.see(P))
            now = self.edge(a, r, 98.5)
            x = (a + np.pi) / (2 * np.pi) * self.BINS - 0.5
            pick = lambda e: np.interp(x, np.arange(self.BINS), e, period=self.BINS)
            skull = pick(self.skull)
            want = np.maximum(self.hair, self.skull + 0.004)
            grow = pick(want - now)
            w = ((r - skull * 0.9) / np.maximum(pick(now) - skull * 0.9, 2e-3)).clip(0, 1.05)
            grow = grow.clip(-0.06, 0.012 if len(P) else 0)
            # solo sopra e ai lati: in basso c'è il viso
            w = w * smooth(0.5, 0.2, np.sin(a)) * near
            move = np.column_stack([np.cos(a), -np.sin(a), 0 * a]) * (grow * w * self.metres)[:, None]
            P += move @ self.R
        return P.reshape(shape)

    def fringe(self, P, front):
        """il ciuffo arriva sulla fronte fin dove arriva nella foto; dove si vede la pelle non ci sono ciocche"""
        n, K = P.shape[:2]
        size = self.mask.shape[0]
        for _ in range(2):
            root, tip = self.see(P[:, 0]), self.see(P[:, -1])
            col = (tip[:, 0] * size).astype(int).clip(0, size - 1)
            # il bordo basso dei capelli in quella colonna, sopra gli occhi
            low = np.zeros(size)
            for x in range(size):
                y = np.where(self.mask[: int(size * 0.56), x, 0] > 0.5)[0]
                low[x] = y.max() / size if len(y) else 0
            low = ndimage.median_filter(low, 9)
            # solo sulla fronte: più in là i capelli scendono davanti alle orecchie
            wide = self.skull[[0, self.BINS // 2]].mean() * 0.72
            low[abs(np.arange(size) / size - self.mid[0]) > wide] = 0
            reach = (low[col] - 0.008 - root[:, 1]) / np.maximum(tip[:, 1] - root[:, 1], 0.004)
            g = np.where(front & (tip[:, 1] > root[:, 1] + 0.004) & (low[col] > 0), reach.clip(1, 1.4), 1)
            P = P[:, :1] + (P - P[:, :1]) * g[:, None, None]
        return P

    def trim(self, P, front):
        """taglia le ciocche dove cominciano a coprire la pelle che nella foto si vede"""
        n, K = P.shape[:2]
        q = self.see(P.reshape(-1, 3))
        bare = ((self.at(q, 0) < 0.55) & (self.at(q, 1) > 0.4)).reshape(n, K) & front[:, None]
        stop = np.where(bare.any(1), bare.argmax(1), K)
        for i in np.where(stop < K)[0]:
            k = max(stop[i], 1)
            # si ridistribuiscono i punti sulla parte che resta
            t = np.linspace(0, k - 0.5, K)
            P[i] = np.column_stack([np.interp(t, np.arange(K), P[i, :, c]) for c in range(3)])
        # e nessuna scappa fuori dalla sagoma
        q = P.reshape(-1, 3)
        a, r = self.polar(self.see(q))
        x = (a + np.pi) / (2 * np.pi) * self.BINS - 0.5
        far = np.interp(x, np.arange(self.BINS), self.hair, period=self.BINS) + np.repeat(np.random.default_rng(4).uniform(0, 0.014, n), K)
        over = (r - far).clip(0) * (np.sin(a) < 0.85) * self.metres
        q = q - np.column_stack([np.cos(a), -np.sin(a), 0 * a]) @ self.R * over[:, None]
        return q.reshape(P.shape), stop >= 1


def grow(base, V, style, seed, foto=None):
    s = {**CUT, **style}
    # ogni punto vale due vertici, e il disegno ne conta al massimo 65536 (indici a due byte)
    s["count"], s["wide"] = min(3100, 32700 // s["points"]), min(s["wide"], 2.6)
    r = np.random.default_rng(seed)
    T = base.body[:, :, 0]
    A = base.average
    mask = scalp(A)
    pickable = ((mask[T].max(1) > 0.02) & (A[T][:, :, 1].min(1) > 7.0)) | ((A[T][:, :, 1].min(1) > 8.25) & (A[T][:, :, 2].min(1) > 0.5))
    T, S = T[pickable], base.body[pickable][:, :, 1]
    # l'interno della bocca e del naso non c'entra
    N = normals(V, base.body[:, :, 0])
    a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    n = int(s["count"] * 2.6)
    pick = r.choice(len(T), n, p=area / area.sum())
    u, v = r.random(n), r.random(n)
    f = u + v > 1
    u[f], v[f] = 1 - u[f], 1 - v[f]
    mix = lambda q: q[T[pick, 0]] * (1 - u - v)[:, None] + q[T[pick, 1]] * u[:, None] + q[T[pick, 2]] * v[:, None]
    root, avg, out = mix(V), mix(A), mix(N)
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    ok = scalp(avg) + r.normal(0, 0.12, n) > 0.5
    if foto is not None:
        # stempiature: davanti, dove la foto mostra la pelle, non cresce niente
        q = foto.see(root)
        ok &= ~((avg[:, 2] > 0.55) & (foto.at(q, 0) < 0.3) & (foto.at(q, 1) > 0.5))
        # la frangia: dove nella foto copre la fronte, qualche ciocca parte da lì e ci resta appoggiata
        ok |= (avg[:, 2] > 0.6) & (avg[:, 1] > 8.25) & (foto.at(q, 0) > 0.7) & (r.random(n) < 0.8)
        # e mai dove il viso è dipinto di pelle: sarebbero trattini sulle tempie
        ok &= foto.scalp(base.vt[S[pick, 0]] * (1 - u - v)[:, None] + base.vt[S[pick, 1]] * u[:, None] + base.vt[S[pick, 2]] * v[:, None]) > 0.6
    root, avg, out = root[ok][: s["count"]], avg[ok][: s["count"]], out[ok][: s["count"]]
    n = len(root)
    x, y, z = avg.T
    crown = smooth(8.62, 9.02, y)  # 1 sopra, 0 di lato
    fore = smooth(0.72, 1.3, z) * smooth(8.5, 8.75, y)
    behind = smooth(0.25, -0.15, z)
    low = smooth(8.3, 7.5, y) * behind
    down = smooth(8.62, 7.95, y) * (1 - behind)
    side = s["side"] + (s["edge"] - s["side"]) * down
    rear = s["back"] + (s["nape"] - s["back"]) * low
    length = (side * (1 - behind) + rear * behind) * (1 - crown) + s["top"] * crown
    length = length * (1 - fore) + s["front"] * fore
    length *= r.uniform(0.78, 1.08, n) * (1 + 0.1 * noise(root, 90, seed + 5))
    length = np.maximum(length, 0.25) / 100
    if foto is not None:
        # la chioma è spessa quanto nella foto: le ciocche devono almeno arrivarci
        thick = foto.depth(out)
        # la nuca nella foto non si vede: vale la lunghezza detta in tratti.py
        thick = thick + (np.minimum(thick, 0.002 + 0.0035 * s["nape"] + 0.022 * smooth(7.6, 8.7, y)) - thick) * smooth(0.55, -0.45, z) * smooth(9.0, 8.6, y)
        # chi li porta lisci e lunghi li ha adagiati, chi li porta ritti ha ciocche lunghe quanto la chioma è alta
        # (non le basette e la nuca, dove qualche ciocca resterebbe da sola)
        length = np.maximum(length, thick * (1.25 + 1.7 * (1 - s["lift"])) * (1 - 0.85 * np.maximum((1 - behind) * smooth(8.2, 7.9, y), low)))
        # sulla fronte la frangia sta vicina alla pelle
        thick = thick * (1 - 0.6 * smooth(0.75, 1.25, z) * smooth(8.95, 8.45, y))

    # verso dove vanno: sopra secondo il pettine, ai lati e dietro verso il basso
    lateral = np.sign(x) * smooth(0, 0.25, abs(x))
    comb = np.tile([s["comb"][0], 0, s["comb"][1]], (n, 1)).astype(float)
    if s["part"] is not None:
        d = x - s["part"] / 10
        # vicino alla riga le ciocche partono dritte in avanti: se no in mezzo resta un solco
        comb[:, 0] = np.tanh(d / 0.16) * (abs(s["comb"][0]) + 0.35)
    if s["fringe"] is not None:
        comb = comb * (1 - fore[:, None]) + np.array([s["fringe"][0], 0, s["fringe"][1]]) * fore[:, None]
        if s["part"] is not None:
            comb[:, 0] = np.where(x - s["part"] / 10 > 0, 1, -1) * abs(comb[:, 0])
    fall = np.column_stack([lateral * 0.1, -np.ones(n), np.where(behind > 0.5, -0.05, -0.12)])
    way = comb * crown[:, None] + fall * (1 - crown)[:, None] + comb * (1 - crown)[:, None] * 0.25
    # vortice sulla cima
    way += np.column_stack([noise(root, 26, seed + 1), 0 * x, noise(root, 26, seed + 2)]) * s["messy"]
    way -= out * (way * out).sum(1, keepdims=True)
    way /= np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-6)
    lift = np.clip(s["lift"] * (0.35 + 0.65 * crown) + r.normal(0, 0.1, n) + 0.18 * s["messy"] * noise(root, 60, seed + 3), 0.03, 1)
    d = out * lift[:, None] + way * (1 - lift)[:, None] + r.normal(0, 0.12 * (0.4 + s["messy"]), (n, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)

    skull = base.body_ids[(A[base.body_ids][:, 1] > 6.6)]
    tree = cKDTree(V[skull])
    K = s["points"]
    step = length / (K - 1)
    P = np.zeros((n, K, 3))
    P[:, 0] = root - out * 0.002
    layer = r.uniform(0.1, 1, n)
    for k in range(1, K):
        t = k / (K - 1)
        d = d + np.array([0, -1, 0]) * (s["weight"] * step[:, None] * 26) * (0.4 + t) + way * 0.16
        d += np.column_stack([noise(P[:, k - 1], 70, seed + 7), noise(P[:, k - 1], 70, seed + 8), noise(P[:, k - 1], 70, seed + 9)]) * 0.16 * s["messy"]
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        p = P[:, k - 1] + d * step[:, None]
        # non entra nella testa; le ciocche di sopra restano più staccate
        _, i = tree.query(p)
        i = skull[i]
        deep = ((p - V[i]) * N[i]).sum(1)
        need = (0.0015 + 0.011 * layer * min(1, t * 2)) * np.clip(length / 0.035, 0.25, 1.5)
        if foto is not None:
            # le ciocche salgono fino alla loro altezza e poi scorrono; le punte ricadono
            need = 0.0015 + thick * layer**0.6 * 0.95 * min(1, t * 2.6) * (1 - s["weight"] * 0.6 * max(0, t - 0.5) / 0.5)
        push = np.clip(need - deep, 0, 0.03)
        if foto is not None:
            push -= np.clip(deep - thick * 1.05, 0, 0.02)
        p = p + N[i] * push[:, None]
        d = p - P[:, k - 1]
        d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
        P[:, k] = P[:, k - 1] + d * step[:, None]

    t = np.linspace(0, 1, K)[None, :, None]
    if s["clump"] > 0:
        # ciocche: ognuna si avvicina a una guida
        guide = r.choice(n, max(24, n // (7 if s["curl"] < 0.2 else 5)), replace=False)
        near = guide[cKDTree(root[guide]).query(root)[1]]
        P += (P[near] + (root - root[near])[:, None] * 0.35 - P) * s["clump"] * t**1.3 * (length[near] > 0.012)[:, None, None]
        turn = near
    else:
        turn = np.arange(n)
    if s["curl"] > 0:
        # riccio: un'elica attorno alla ciocca, la stessa per quelle della stessa guida
        along = P[:, 1:] - P[:, :-1]
        along = np.concatenate([along, along[:, -1:]], 1)
        along /= np.maximum(np.linalg.norm(along, axis=2, keepdims=True), 1e-6)
        e1 = np.cross(along, np.array([0.3, 1, 0.2]))
        e1 /= np.maximum(np.linalg.norm(e1, axis=2, keepdims=True), 1e-6)
        e2 = np.cross(along, e1)
        phase = (np.sin(turn * 12.9898) * 43758.5) % 6.283 + r.normal(0, 0.35, n)
        spin = np.where(np.sin(turn * 78.233) > 0, 1, -1)
        a = phase[:, None] + spin[:, None] * np.linspace(0, 1, K)[None] * length[:, None] * 100 / s["pitch"] * 6.283
        rad = s["curl"] / 100 * np.minimum(1, np.linspace(0, 1, K)[None] * length[:, None] * 100 / 1.4) * np.clip(length / 0.03, 0.2, 1)[:, None]
        P += e1 * (np.cos(a) * rad)[..., None] + e2 * (np.sin(a) * rad)[..., None]
        _, i = tree.query(P.reshape(-1, 3))
        i = skull[i]
        q = P.reshape(-1, 3)
        q = q + N[i] * np.clip(0.002 - ((q - V[i]) * N[i]).sum(1), 0, 0.02)[:, None]
        P = q.reshape(P.shape)
        P[:, 0] = root - out * 0.002
    if foto is not None:
        front = z > 0.35
        P = foto.fringe(P, front & (y > 8.3))
        _, i = tree.query(P.reshape(-1, 3))
        P = foto.swell(P, N[skull[i]])
        P, _ = foto.trim(P, z > -0.15)
        # le orecchie che nella foto si vedono restano scoperte
        E = base.body_ids[(abs(A[base.body_ids][:, 0]) > 0.8) & (A[base.body_ids][:, 1] < 8.42) & (A[base.body_ids][:, 1] > 7.4) & (A[base.body_ids][:, 2] > -0.3) & (A[base.body_ids][:, 2] < 0.5)]
        for sign in (-1, 1):
            e = E[np.sign(A[E][:, 0]) == sign]
            if np.median(foto.at(foto.see(V[e]), 1)) < 0.5:
                continue
            near, _ = cKDTree(V[e]).query(P.reshape(-1, 3))
            touch = (near.reshape(n, K) < 0.0065).argmax(1) * (near.reshape(n, K) < 0.0065).any(1)
            for i in np.where(near.reshape(n, K).min(1) < 0.0065)[0]:
                P[i, touch[i] :] = P[i, touch[i]] if touch[i] else P[i, 0]
        q = P.reshape(-1, 3)
        _, i = tree.query(q)
        i = skull[i]
        # un filo staccate dalla pelle: fra un punto e l'altro la testa è curva, e a tratti le coprirebbe
        high = np.repeat(0.0025 + 0.0035 * smooth(0.006, 0.02, length), K)
        q = q + N[i] * np.clip(high - ((q - V[i]) * N[i]).sum(1), 0, 0.03)[:, None]
        P = q.reshape(P.shape)
        P[:, 0] = root - out * 0.002
    # quanto è in superficie ogni punto: in fondo alla chioma arriva meno luce
    _, i = tree.query(P.reshape(-1, 3))
    i = skull[i]
    height = ((P.reshape(-1, 3) - V[i]) * N[i]).sum(1).reshape(n, K)
    q = P.reshape(-1, 3)
    around = cKDTree(q[:: 2])
    hull = np.array([np.max(height.reshape(-1)[:: 2][j]) if len(j) else 0 for j in around.query_ball_point(q, 0.014)]).reshape(n, K)
    open_ = np.clip(0.25 + 0.75 * height / np.maximum(hull, 0.004), 0.2, 1)
    return P, open_, s
