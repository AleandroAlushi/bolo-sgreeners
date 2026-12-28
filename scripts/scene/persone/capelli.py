"""I capelli: ciocche che crescono dalla testa di ciascuno, con taglio, direzione e ricci presi dalle foto.

Ogni ciocca è una linea di punti; il disegno (persons.ts) la trasforma in un nastro sottile.
Le lunghezze sono in centimetri.
"""
import numpy as np
from scipy.spatial import cKDTree

from corpo import normals, scalp, smooth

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
    count=2100,
    points=7,
    wide=3.4,  # larghezza di una ciocca in millimetri
)


def noise(p, k, seed):
    """rumore morbido nello spazio: ciocche vicine si somigliano"""
    r = np.random.default_rng(seed)
    out = 0
    for _ in range(5):
        a = r.normal(size=3)
        out = out + np.sin(p @ (a / np.linalg.norm(a)) * k * r.uniform(0.7, 1.5) + r.uniform(0, 6.28))
    return out / 2.4


def grow(base, V, style, seed):
    s = {**CUT, **style}
    r = np.random.default_rng(seed)
    T = base.body[:, :, 0]
    A = base.average
    mask = scalp(A)
    T = T[(mask[T].max(1) > 0.02) & (A[T][:, :, 1].min(1) > 7.0)]
    # l'interno della bocca e del naso non c'entra
    N = normals(V, base.body[:, :, 0])
    a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    n = int(s["count"] * 1.9)
    pick = r.choice(len(T), n, p=area / area.sum())
    u, v = r.random(n), r.random(n)
    f = u + v > 1
    u[f], v[f] = 1 - u[f], 1 - v[f]
    mix = lambda q: q[T[pick, 0]] * (1 - u - v)[:, None] + q[T[pick, 1]] * u[:, None] + q[T[pick, 2]] * v[:, None]
    root, avg, out = mix(V), mix(A), mix(N)
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    ok = scalp(avg) + r.normal(0, 0.12, n) > 0.5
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

    # verso dove vanno: sopra secondo il pettine, ai lati e dietro verso il basso
    lateral = np.sign(x) * smooth(0, 0.25, abs(x))
    comb = np.tile([s["comb"][0], 0, s["comb"][1]], (n, 1)).astype(float)
    if s["part"] is not None:
        d = x - s["part"] / 10
        comb[:, 0] = np.where(d > 0, 1, -1) * (abs(s["comb"][0]) + 0.35)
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
        push = np.clip(need - deep, 0, 0.03)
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
    # quanto è in superficie ogni punto: in fondo alla chioma arriva meno luce
    _, i = tree.query(P.reshape(-1, 3))
    i = skull[i]
    height = ((P.reshape(-1, 3) - V[i]) * N[i]).sum(1).reshape(n, K)
    q = P.reshape(-1, 3)
    around = cKDTree(q[:: 2])
    hull = np.array([np.max(height.reshape(-1)[:: 2][j]) if len(j) else 0 for j in around.query_ball_point(q, 0.014)]).reshape(n, K)
    open_ = np.clip(0.25 + 0.75 * height / np.maximum(hull, 0.004), 0.2, 1)
    return P, open_, s
